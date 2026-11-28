import { prisma, type ApplicationStatus } from "@ysb/db";
import { audit } from "../audit";
import { AppError, ForbiddenError, NotFoundError } from "../errors";
import { notify } from "../notify";
import { assertCan, requireActor, scopedDistrictIds, type Actor } from "../rbac";
import { slugify, uniqueSlug } from "../util";
import { activityReportSchema, campusApplicationSchema, ideaSchema, marketSchema, parse, saleSchema, stallSchema } from "../validation";

// ───────── Campus applications ─────────

export async function submitCampusApplication(actorIn: Actor | null, input: unknown) {
  const actor = requireActor(actorIn);
  const v = parse(campusApplicationSchema, input);
  const district = await prisma.district.findUnique({ where: { id: v.districtId } });
  if (!district || district.divisionId !== v.divisionId) throw new AppError("Select a district in the chosen division", 422, "validation_error", { districtId: "Select a district" });
  const existing = await prisma.institution.findFirst({ where: { name: { equals: v.institutionName, mode: "insensitive" }, districtId: v.districtId } });
  if (existing) {
    if (await prisma.club.findFirst({ where: { institutionId: existing.id, status: "ACTIVE" } })) throw new AppError("This institution already has an active YSB club. Ask to join it instead.");
    if (await prisma.campusApplication.findFirst({ where: { institutionId: existing.id, status: "PENDING" } })) throw new AppError("A club application for this institution is already under review.");
  }
  const app = await prisma.campusApplication.create({
    data: {
      institutionId: existing?.id,
      institutionName: v.institutionName,
      institutionType: v.institutionType,
      districtId: v.districtId,
      clubName: v.clubName,
      organiserId: actor.id,
      organiserName: v.organiserName,
      facultyAdvisorName: v.facultyAdvisorName,
      facultyAdvisorEmail: v.facultyAdvisorEmail,
      safeguardingLeadName: v.safeguardingLeadName,
      proposedActivities: v.proposedActivities,
      institutionalApproval: v.institutionalApproval,
    },
  });
  await audit({ actor, action: "campus.apply", summary: `Submitted campus application for ${v.institutionName}`, targetType: "campus_application", targetId: app.id });
  return app;
}

export async function listCampusApplications(actor: Actor, status: ApplicationStatus | "ALL" = "PENDING") {
  assertCan(actor, "campus.view");
  const scope = await scopedDistrictIds(actor);
  return prisma.campusApplication.findMany({
    where: { ...(status === "ALL" ? {} : { status }), ...(scope === "all" ? {} : { districtId: { in: scope } }) },
    orderBy: { createdAt: "asc" },
    include: { organiser: { select: { email: true } } },
  });
}

/** Approve → creates/links the institution, provisions the club, adds the organiser as president. */
export async function decideCampusApplication(actor: Actor, id: string, decision: "APPROVED" | "REJECTED" | "MORE_INFO", note?: string) {
  assertCan(actor, "campus.manage");
  const app = await prisma.campusApplication.findUniqueOrThrow({ where: { id } });
  if (app.status === "APPROVED" || app.status === "REJECTED") throw new AppError("Already decided");
  if (decision !== "APPROVED" && !note) throw new AppError("Add a note for the applicant", 422, "validation_error", { note: "Required" });
  let clubSlug: string | null = null;
  await prisma.$transaction(async (tx) => {
    await tx.campusApplication.update({ where: { id }, data: { status: decision, reviewerId: actor.id, reviewNote: note, decidedAt: new Date() } });
    if (decision === "APPROVED") {
      const inst =
        (app.institutionId && (await tx.institution.findUnique({ where: { id: app.institutionId } }))) ||
        (await tx.institution.create({
          data: { name: app.institutionName, type: app.institutionType, districtId: app.districtId, verified: true, slug: await uniqueSlug(slugify(app.institutionName), (s) => tx.institution.findUnique({ where: { slug: s } }).then(Boolean)) },
        }));
      await tx.institution.update({ where: { id: inst.id }, data: { verified: true } });
      await tx.campusApplication.update({ where: { id }, data: { institutionId: inst.id } });
      clubSlug = await uniqueSlug(slugify(app.clubName), (s) => tx.club.findUnique({ where: { slug: s } }).then(Boolean));
      const club = await tx.club.create({ data: { slug: clubSlug, name: app.clubName, institutionId: inst.id, applicationId: id, status: "ACTIVE", facultyAdvisorName: app.facultyAdvisorName } });
      const member = await tx.clubMember.create({ data: { clubId: club.id, userId: app.organiserId, status: "APPROVED", joinedAt: new Date() } });
      await tx.clubExecutiveMember.create({ data: { clubId: club.id, clubMemberId: member.id, position: "President", approved: true } });
      const role = await tx.role.findUnique({ where: { key: "club_executive" } });
      if (role) await tx.userRole.create({ data: { userId: app.organiserId, roleId: role.id, clubId: club.id, grantedById: actor.id } });
      await tx.profile.update({ where: { userId: app.organiserId }, data: { institutionId: inst.id } });
    }
    await audit({ actor, action: "campus.decide", summary: `${decision === "APPROVED" ? "Approved" : decision === "REJECTED" ? "Rejected" : "Requested more info on"} club application: ${app.clubName}`, targetType: "campus_application", targetId: id }, tx);
  });
  await notify(
    app.organiserId,
    "application_status",
    decision === "APPROVED" ? "Campus club approved" : decision === "REJECTED" ? "Campus application not approved" : "More information needed for your club application",
    decision === "APPROVED" ? `${app.clubName} is approved. Your club dashboard is ready.` : `${app.clubName}: ${note}`,
    decision === "APPROVED" ? "/dashboard/club" : "/campus/apply",
  );
  return clubSlug;
}

// ───────── Club membership ─────────

/** Clubs the actor can manage (executive committee, faculty advisor, ambassador, or campus staff). */
export async function managedClubIds(actor: Actor): Promise<string[] | "all"> {
  if (actor.permissions.has("campus.manage")) return "all";
  const ids = new Set<string>();
  for (const r of actor.roles) if (r.clubId && ["club_executive", "faculty_advisor", "campus_ambassador"].includes(r.key)) ids.add(r.clubId);
  const execs = await prisma.clubExecutiveMember.findMany({ where: { approved: true, member: { userId: actor.id } }, select: { clubId: true } });
  execs.forEach((e) => ids.add(e.clubId));
  const adv = await prisma.club.findMany({ where: { facultyAdvisorId: actor.id }, select: { id: true } });
  adv.forEach((c) => ids.add(c.id));
  const amb = await prisma.campusAmbassador.findMany({ where: { userId: actor.id, active: true, clubId: { not: null } }, select: { clubId: true } });
  amb.forEach((a) => a.clubId && ids.add(a.clubId));
  return [...ids];
}

async function assertManagesClub(actor: Actor, clubId: string) {
  const ids = await managedClubIds(actor);
  if (ids !== "all" && !ids.includes(clubId)) throw new ForbiddenError("You don't manage this club");
}

export async function requestToJoinClub(actorIn: Actor | null, clubId: string, note?: string) {
  const actor = requireActor(actorIn);
  const club = await prisma.club.findFirst({ where: { id: clubId, status: "ACTIVE" } });
  if (!club) throw new NotFoundError("Club");
  const existing = await prisma.clubMember.findUnique({ where: { clubId_userId: { clubId, userId: actor.id } } });
  if (existing && existing.status !== "REJECTED" && existing.status !== "WITHDRAWN") throw new AppError("You've already requested to join");
  await prisma.clubMember.upsert({ where: { clubId_userId: { clubId, userId: actor.id } }, create: { clubId, userId: actor.id, note: note?.slice(0, 500) }, update: { status: "PENDING", note: note?.slice(0, 500) } });
  const execs = await prisma.clubExecutiveMember.findMany({ where: { clubId, approved: true }, include: { member: true } });
  for (const e of execs) await notify(e.member.userId, "application_status", "New club membership request", `${actor.name} asked to join ${club.name}.`, "/dashboard/club/members");
}

export async function decideClubMember(actor: Actor, memberId: string, decision: "APPROVED" | "REJECTED") {
  const m = await prisma.clubMember.findUniqueOrThrow({ where: { id: memberId }, include: { club: true } });
  await assertManagesClub(actor, m.clubId);
  await prisma.clubMember.update({ where: { id: memberId }, data: { status: decision, joinedAt: decision === "APPROVED" ? new Date() : null } });
  if (decision === "APPROVED") await prisma.profile.update({ where: { userId: m.userId }, data: { institutionId: m.club.institutionId } });
  await audit({ actor, action: "club.member_decide", summary: `${decision === "APPROVED" ? "Approved" : "Declined"} club member`, targetType: "club", targetId: m.clubId });
  await notify(m.userId, "application_status", decision === "APPROVED" ? `Welcome to ${m.club.name}` : "Club membership request declined", decision === "APPROVED" ? "Your membership was approved by the executive committee." : `Your request to join ${m.club.name} was not approved.`, "/dashboard/club");
}

export async function setExecutive(actor: Actor, clubMemberId: string, position: string | null) {
  const m = await prisma.clubMember.findUniqueOrThrow({ where: { id: clubMemberId }, include: { executive: true } });
  await assertManagesClub(actor, m.clubId);
  if (m.status !== "APPROVED") throw new AppError("Only approved members can join the committee");
  const role = await prisma.role.findUniqueOrThrow({ where: { key: "club_executive" } });
  if (!position) {
    if (m.executive) await prisma.clubExecutiveMember.delete({ where: { id: m.executive.id } });
    await prisma.userRole.deleteMany({ where: { userId: m.userId, roleId: role.id, clubId: m.clubId } });
  } else {
    // Executive positions need approval by campus staff or the faculty advisor.
    const autoApprove = actor.permissions.has("campus.manage") || actor.roles.some((r) => r.key === "faculty_advisor" && r.clubId === m.clubId);
    await prisma.clubExecutiveMember.upsert({ where: { clubMemberId }, create: { clubId: m.clubId, clubMemberId, position: position.slice(0, 60), approved: autoApprove }, update: { position: position.slice(0, 60), approved: autoApprove } });
    if (autoApprove && !(await prisma.userRole.findFirst({ where: { userId: m.userId, roleId: role.id, clubId: m.clubId } })))
      await prisma.userRole.create({ data: { userId: m.userId, roleId: role.id, clubId: m.clubId, grantedById: actor.id } });
  }
  await audit({ actor, action: "club.executive_set", summary: position ? `Set committee position: ${position}` : "Removed committee member", targetType: "club", targetId: m.clubId });
}

export async function approveExecutive(actor: Actor, execId: string) {
  const e = await prisma.clubExecutiveMember.findUniqueOrThrow({ where: { id: execId }, include: { member: true } });
  if (!actor.permissions.has("campus.manage") && !actor.roles.some((r) => r.key === "faculty_advisor" && r.clubId === e.clubId)) throw new ForbiddenError("Executive approvals need the faculty advisor or campus staff");
  await prisma.clubExecutiveMember.update({ where: { id: execId }, data: { approved: true } });
  const role = await prisma.role.findUniqueOrThrow({ where: { key: "club_executive" } });
  if (!(await prisma.userRole.findFirst({ where: { userId: e.member.userId, roleId: role.id, clubId: e.clubId } })))
    await prisma.userRole.create({ data: { userId: e.member.userId, roleId: role.id, clubId: e.clubId, grantedById: actor.id } });
  await audit({ actor, action: "club.executive_approve", summary: `Approved committee position ${e.position}`, targetType: "club", targetId: e.clubId });
  await notify(e.member.userId, "application_status", "Committee position approved", `You are now ${e.position} of your campus club.`, "/dashboard/club");
}

export async function clubForDashboard(actor: Actor) {
  const ids = await managedClubIds(actor);
  const memberOf = await prisma.clubMember.findFirst({ where: { userId: actor.id }, orderBy: { createdAt: "desc" } });
  const clubId = ids === "all" ? memberOf?.clubId : (ids[0] ?? memberOf?.clubId);
  if (!clubId) return null;
  const club = await prisma.club.findUnique({
    where: { id: clubId },
    include: {
      institution: { include: { district: { include: { division: true } } } },
      members: { orderBy: { createdAt: "desc" }, include: { user: { select: { email: true, profile: { select: { fullName: true, isMinor: true, slug: true } } } }, executive: true } },
      executives: { include: { member: { include: { user: { select: { profile: { select: { fullName: true } } } } } } } },
      markets: { orderBy: { date: "desc" }, include: { stalls: { include: { sales: true } } } },
      reports: { orderBy: { month: "desc" } },
      ideas: { orderBy: { createdAt: "desc" }, include: { user: { select: { profile: { select: { fullName: true } } } } } },
    },
  });
  const canManage = ids === "all" || (ids as string[]).includes(clubId);
  return club ? { club, canManage, myMembership: memberOf } : null;
}

// ───────── Startup ideas ─────────

export async function submitIdea(actorIn: Actor | null, input: unknown) {
  const actor = requireActor(actorIn);
  const v = parse(ideaSchema, input);
  const membership = await prisma.clubMember.findFirst({ where: { userId: actor.id, status: "APPROVED" } });
  return prisma.startupIdea.create({ data: { ...v, userId: actor.id, clubId: membership?.clubId } });
}
export async function deleteIdea(actorIn: Actor | null, id: string) {
  const actor = requireActor(actorIn);
  const idea = await prisma.startupIdea.findUniqueOrThrow({ where: { id } });
  if (idea.userId !== actor.id) throw new ForbiddenError();
  await prisma.startupIdea.delete({ where: { id } });
}
export const myIdeas = (actor: Actor) => prisma.startupIdea.findMany({ where: { userId: actor.id }, orderBy: { createdAt: "desc" } });

// ───────── Startup Market ─────────

export async function createMarket(actor: Actor, clubId: string | null, input: unknown) {
  if (clubId) await assertManagesClub(actor, clubId);
  else assertCan(actor, "events.manage");
  const v = parse(marketSchema, input);
  const m = await prisma.startupMarket.create({ data: { ...v, clubId, status: "open" } });
  await audit({ actor, action: "market.create", summary: `Created Startup Market “${v.title}”`, targetType: "market", targetId: m.id });
  return m;
}

export async function applyForStall(actorIn: Actor | null, marketId: string, input: unknown) {
  const actor = requireActor(actorIn);
  const v = parse(stallSchema, input);
  const m = await prisma.startupMarket.findUniqueOrThrow({ where: { id: marketId } });
  if (m.status !== "open") throw new AppError("Stall applications are closed for this market");
  if (m.clubId && !(await prisma.clubMember.findFirst({ where: { clubId: m.clubId, userId: actor.id, status: "APPROVED" } }))) throw new ForbiddenError("Only club members can apply for a stall at this market");
  if (v.businessId && !(await prisma.business.findFirst({ where: { id: v.businessId, ownerId: actor.id } }))) throw new ForbiddenError();
  if (await prisma.stallApplication.findUnique({ where: { marketId_applicantId: { marketId, applicantId: actor.id } } })) throw new AppError("You've already applied for a stall");
  return prisma.stallApplication.create({ data: { marketId, applicantId: actor.id, ventureName: v.ventureName, products: v.products, businessId: v.businessId } });
}

export async function decideStall(actor: Actor, stallId: string, decision: "APPROVED" | "REJECTED", stallNumber?: string) {
  const s = await prisma.stallApplication.findUniqueOrThrow({ where: { id: stallId }, include: { market: true } });
  if (s.market.clubId) await assertManagesClub(actor, s.market.clubId);
  else assertCan(actor, "events.manage");
  if (decision === "APPROVED") {
    const approved = await prisma.stallApplication.count({ where: { marketId: s.marketId, status: "APPROVED" } });
    if (approved >= s.market.capacity) throw new AppError("All stalls are allocated");
  }
  await prisma.stallApplication.update({ where: { id: stallId }, data: { status: decision, stallNumber: stallNumber?.slice(0, 10) } });
  await audit({ actor, action: "market.stall_decide", summary: `${decision === "APPROVED" ? "Approved" : "Declined"} stall: ${s.ventureName}`, targetType: "market", targetId: s.marketId });
  await notify(s.applicantId, "application_status", decision === "APPROVED" ? "Stall approved" : "Stall application declined", `${s.ventureName} at ${s.market.title}${decision === "APPROVED" && stallNumber ? ` — stall ${stallNumber}` : ""}.`, "/dashboard/club/market");
}

export async function recordSale(actor: Actor, stallId: string, input: unknown) {
  const s = await prisma.stallApplication.findUniqueOrThrow({ where: { id: stallId }, include: { market: true } });
  const isOwner = s.applicantId === actor.id;
  if (!isOwner) {
    if (s.market.clubId) await assertManagesClub(actor, s.market.clubId);
    else assertCan(actor, "events.manage");
  }
  if (s.status !== "APPROVED") throw new AppError("Sales can only be recorded for approved stalls");
  const v = parse(saleSchema, input);
  await prisma.salesRecord.create({ data: { stallId, amountBdt: v.amountBdt, itemsSold: v.itemsSold, note: v.note, recordedById: actor.id } });
  await prisma.stallApplication.update({ where: { id: stallId }, data: { attended: true } });
}

export async function closeMarketWithWinners(actor: Actor, marketId: string, winners: string[], note?: string) {
  const m = await prisma.startupMarket.findUniqueOrThrow({ where: { id: marketId } });
  if (m.clubId) await assertManagesClub(actor, m.clubId);
  else assertCan(actor, "events.manage");
  await prisma.$transaction([
    prisma.stallApplication.updateMany({ where: { marketId }, data: { rank: null } }),
    ...winners.slice(0, 3).map((id, i) => prisma.stallApplication.update({ where: { id }, data: { rank: i + 1 } })),
    prisma.startupMarket.update({ where: { id: marketId }, data: { status: "completed", winnersNote: note?.slice(0, 1000) } }),
  ]);
  await audit({ actor, action: "market.winners", summary: `Announced winners for ${m.title}`, targetType: "market", targetId: marketId });
}

export async function marketSummary(marketId: string) {
  const stalls = await prisma.stallApplication.findMany({ where: { marketId }, include: { sales: true } });
  const totalSales = stalls.reduce((a, s) => a + s.sales.reduce((b, x) => b + x.amountBdt, 0), 0);
  return { stalls: stalls.length, approved: stalls.filter((s) => s.status === "APPROVED").length, attended: stalls.filter((s) => s.attended).length, totalSales };
}

// ───────── Activity reports (club → district coordinator) ─────────

export async function saveActivityReport(actor: Actor, clubId: string, input: unknown, submit: boolean) {
  await assertManagesClub(actor, clubId);
  const v = parse(activityReportSchema, input);
  const existing = await prisma.activityReport.findUnique({ where: { clubId_month: { clubId, month: v.month } } });
  if (existing && (existing.status === "SUBMITTED" || existing.status === "REVIEWED")) throw new AppError("This month's report has already been submitted");
  const r = await prisma.activityReport.upsert({
    where: { clubId_month: { clubId, month: v.month } },
    create: { ...v, clubId, submittedById: actor.id, status: submit ? "SUBMITTED" : "DRAFT" },
    update: { ...v, status: submit ? "SUBMITTED" : "DRAFT" },
  });
  if (submit) {
    const club = await prisma.club.findUniqueOrThrow({ where: { id: clubId }, include: { institution: true } });
    const coords = await prisma.districtCoordinator.findMany({ where: { districtId: club.institution.districtId, active: true } });
    for (const c of coords) await notify(c.userId, "application_status", "Club report submitted", `${club.name} submitted its ${v.month} activity report.`, "/dashboard/region/reports");
    await audit({ actor, action: "club.report_submit", summary: `Submitted ${v.month} activity report`, targetType: "club", targetId: clubId });
  }
  return r;
}

export async function regionalReports(actor: Actor) {
  assertCan(actor, "region.reports");
  const scope = await scopedDistrictIds(actor);
  return prisma.activityReport.findMany({
    where: { status: { in: ["SUBMITTED", "REVIEWED", "RETURNED"] }, ...(scope === "all" ? {} : { club: { institution: { districtId: { in: scope } } } }) },
    orderBy: [{ status: "asc" }, { month: "desc" }],
    include: { club: { include: { institution: { include: { district: true } } } } },
  });
}

export async function reviewActivityReport(actor: Actor, id: string, decision: "REVIEWED" | "RETURNED", note?: string) {
  assertCan(actor, "region.reports");
  const r = await prisma.activityReport.findUniqueOrThrow({ where: { id }, include: { club: { include: { institution: true } } } });
  const scope = await scopedDistrictIds(actor);
  if (scope !== "all" && !scope.includes(r.club.institution.districtId)) throw new ForbiddenError("Outside your region");
  await prisma.activityReport.update({ where: { id }, data: { status: decision, reviewerId: actor.id, reviewNote: note } });
  await audit({ actor, action: "region.report_review", summary: `${decision === "REVIEWED" ? "Accepted" : "Returned"} ${r.club.name} ${r.month} report`, targetType: "activity_report", targetId: id });
  await notify(r.submittedById, "application_status", decision === "REVIEWED" ? "Activity report accepted" : "Activity report returned", `${r.month}: ${note ?? (decision === "REVIEWED" ? "Thank you." : "Please revise.")}`, "/dashboard/club/reports");
}

export async function regionalCampuses(actor: Actor) {
  assertCan(actor, "campus.view");
  const scope = await scopedDistrictIds(actor);
  return prisma.institution.findMany({
    where: scope === "all" ? {} : { districtId: { in: scope } },
    orderBy: { name: "asc" },
    include: {
      district: true,
      clubs: { include: { _count: { select: { members: { where: { status: "APPROVED" } }, markets: true } }, reports: { orderBy: { month: "desc" }, take: 1 } } },
      applications: { where: { status: "PENDING" }, select: { id: true } },
    },
  });
}

// ───────── Admin: coordinators & ambassadors ─────────

export async function assignCoordinator(actor: Actor, userId: string, kind: "district" | "division", regionId: string) {
  assertCan(actor, "campus.manage");
  const role = await prisma.role.findUniqueOrThrow({ where: { key: kind === "district" ? "district_coordinator" : "divisional_coordinator" } });
  if (kind === "district") {
    await prisma.districtCoordinator.upsert({ where: { userId_districtId: { userId, districtId: regionId } }, create: { userId, districtId: regionId }, update: { active: true } });
    if (!(await prisma.userRole.findFirst({ where: { userId, roleId: role.id, districtId: regionId } }))) await prisma.userRole.create({ data: { userId, roleId: role.id, districtId: regionId, grantedById: actor.id } });
  } else {
    await prisma.divisionalCoordinator.upsert({ where: { userId_divisionId: { userId, divisionId: regionId } }, create: { userId, divisionId: regionId }, update: { active: true } });
    if (!(await prisma.userRole.findFirst({ where: { userId, roleId: role.id, divisionId: regionId } }))) await prisma.userRole.create({ data: { userId, roleId: role.id, divisionId: regionId, grantedById: actor.id } });
  }
  await audit({ actor, action: "campus.coordinator_assign", summary: `Assigned ${kind} coordinator for ${regionId}`, targetType: "user", targetId: userId });
  await notify(userId, "application_status", "You're now a coordinator", `You have been assigned as ${kind} coordinator. Your dashboard has been updated.`, "/dashboard");
}

export async function assignAmbassador(actor: Actor, userId: string, clubId: string) {
  assertCan(actor, "campus.manage");
  const club = await prisma.club.findUniqueOrThrow({ where: { id: clubId }, include: { institution: true } });
  await prisma.campusAmbassador.upsert({ where: { userId_clubId: { userId, clubId } }, create: { userId, clubId, districtId: club.institution.districtId }, update: { active: true } });
  const role = await prisma.role.findUniqueOrThrow({ where: { key: "campus_ambassador" } });
  if (!(await prisma.userRole.findFirst({ where: { userId, roleId: role.id, clubId } }))) await prisma.userRole.create({ data: { userId, roleId: role.id, clubId, grantedById: actor.id } });
  await audit({ actor, action: "campus.ambassador_assign", summary: `Assigned campus ambassador for ${club.name}`, targetType: "user", targetId: userId });
}

export async function assignFacultyAdvisor(actor: Actor, userId: string, clubId: string) {
  assertCan(actor, "campus.manage");
  await prisma.club.update({ where: { id: clubId }, data: { facultyAdvisorId: userId } });
  const role = await prisma.role.findUniqueOrThrow({ where: { key: "faculty_advisor" } });
  if (!(await prisma.userRole.findFirst({ where: { userId, roleId: role.id, clubId } }))) await prisma.userRole.create({ data: { userId, roleId: role.id, clubId, grantedById: actor.id } });
  await audit({ actor, action: "campus.advisor_assign", summary: "Assigned faculty advisor", targetType: "club", targetId: clubId });
}

export async function setClubStatus(actor: Actor, clubId: string, status: "ACTIVE" | "SUSPENDED") {
  assertCan(actor, "campus.manage");
  const c = await prisma.club.update({ where: { id: clubId }, data: { status } });
  await audit({ actor, action: "campus.club_status", summary: `${status === "ACTIVE" ? "Reactivated" : "Suspended"} club ${c.name}`, targetType: "club", targetId: clubId });
}
