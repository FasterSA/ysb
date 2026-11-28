import { prisma } from "@ysb/db";
import { audit } from "../audit";
import { assertCan, type Actor } from "../rbac";
import { csv } from "../util";

export async function adminOverview(actor: Actor) {
  assertCan(actor, "dashboard.view");
  const [
    members,
    founders,
    startups,
    verified,
    pendingVerification,
    institutions,
    clubs,
    mentors,
    investors,
    events,
    registrations,
    nominations,
    pendingReports,
    pendingCampus,
    newInquiries,
    recent,
  ] = await Promise.all([
    prisma.user.count({ where: { deletedAt: null } }),
    prisma.founder.count(),
    prisma.business.count({ where: { deletedAt: null } }),
    prisma.business.count({ where: { deletedAt: null, verificationStatus: "VERIFIED" } }),
    prisma.verificationApplication.count({ where: { status: "PENDING" } }),
    prisma.institution.count(),
    prisma.club.count({ where: { status: "ACTIVE" } }),
    prisma.mentor.count({ where: { approvalStatus: "APPROVED" } }),
    prisma.investor.count({ where: { approvalStatus: "APPROVED" } }),
    prisma.event.count({ where: { deletedAt: null, status: "PUBLISHED" } }),
    prisma.eventRegistration.count({ where: { status: "CONFIRMED" } }),
    prisma.nomination.count({ where: { status: { not: "WITHDRAWN" } } }),
    prisma.moderationReport.count({ where: { status: { in: ["OPEN", "ESCALATED", "REVIEWING"] } } }),
    prisma.campusApplication.count({ where: { status: "PENDING" } }),
    prisma.contactInquiry.count({ where: { status: "NEW" } }),
    actor.permissions.has("audit.view") ? prisma.auditLog.findMany({ orderBy: { createdAt: "desc" }, take: 8 }) : Promise.resolve([]),
  ]);
  return { members, founders, startups, verified, pendingVerification, institutions, clubs, mentors, investors, events, registrations, nominations, pendingReports, pendingCampus, newInquiries, recent };
}

/** Monthly registrations for the last N months (from real createdAt values). */
export async function growthSeries(months = 12) {
  const rows = await prisma.$queryRaw<{ m: string; users: bigint; businesses: bigint }[]>`
    WITH months AS (
      SELECT to_char(date_trunc('month', now()) - (n || ' months')::interval, 'YYYY-MM') AS m
      FROM generate_series(0, ${months - 1}::int) n
    )
    SELECT months.m,
      (SELECT count(*) FROM "User" u WHERE to_char(u."createdAt", 'YYYY-MM') = months.m) AS users,
      (SELECT count(*) FROM "Business" b WHERE to_char(b."createdAt", 'YYYY-MM') = months.m AND b."deletedAt" IS NULL) AS businesses
    FROM months ORDER BY months.m`;
  return rows.map((r) => ({ month: r.m, users: Number(r.users), businesses: Number(r.businesses) }));
}

export async function divisionStats() {
  const rows = await prisma.$queryRaw<{ id: string; name: string; members: bigint; businesses: bigint; clubs: bigint }[]>`
    SELECT d.id, d.name,
      (SELECT count(*) FROM "Profile" p WHERE p."divisionId" = d.id) AS members,
      (SELECT count(*) FROM "Business" b JOIN "District" ds ON ds.id = b."districtId" WHERE ds."divisionId" = d.id AND b."deletedAt" IS NULL) AS businesses,
      (SELECT count(*) FROM "Club" c JOIN "Institution" i ON i.id = c."institutionId" JOIN "District" ds ON ds.id = i."districtId" WHERE ds."divisionId" = d.id AND c.status = 'ACTIVE') AS clubs
    FROM "Division" d ORDER BY d.name`;
  return rows.map((r) => ({ id: r.id, name: r.name, members: Number(r.members), businesses: Number(r.businesses), clubs: Number(r.clubs) }));
}

export async function districtStats(divisionId?: string) {
  const rows = await prisma.$queryRaw<{ id: string; name: string; division: string; members: bigint; businesses: bigint; clubs: bigint; registrations: bigint }[]>`
    SELECT ds.id, ds.name, dv.name AS division,
      (SELECT count(*) FROM "Profile" p WHERE p."districtId" = ds.id) AS members,
      (SELECT count(*) FROM "Business" b WHERE b."districtId" = ds.id AND b."deletedAt" IS NULL) AS businesses,
      (SELECT count(*) FROM "Club" c JOIN "Institution" i ON i.id = c."institutionId" WHERE i."districtId" = ds.id AND c.status = 'ACTIVE') AS clubs,
      (SELECT count(*) FROM "EventRegistration" r JOIN "Profile" p ON p."userId" = r."userId" WHERE p."districtId" = ds.id AND r.status = 'CONFIRMED') AS registrations
    FROM "District" ds JOIN "Division" dv ON dv.id = ds."divisionId"
    WHERE (${divisionId ?? null}::text IS NULL OR ds."divisionId" = ${divisionId ?? null}::text)
    ORDER BY members DESC, ds.name`;
  return rows.map((r) => ({ id: r.id, name: r.name, division: r.division, members: Number(r.members), businesses: Number(r.businesses), clubs: Number(r.clubs), registrations: Number(r.registrations) }));
}

export async function analytics(actor: Actor) {
  assertCan(actor, "reports.view");
  const [growth, divisions, byCategory, byRole, attendance] = await Promise.all([
    growthSeries(12),
    divisionStats(),
    prisma.business.groupBy({ by: ["categoryId"], where: { deletedAt: null }, _count: true }),
    prisma.userRole.groupBy({ by: ["roleId"], _count: true }),
    prisma.$queryRaw<{ confirmed: bigint; attended: bigint }[]>`SELECT count(*) FILTER (WHERE r.status='CONFIRMED') AS confirmed, count(a.id) AS attended FROM "EventRegistration" r LEFT JOIN "Attendance" a ON a."registrationId" = r.id JOIN "Event" e ON e.id = r."eventId" WHERE e."startsAt" < now()`,
  ]);
  const cats = await prisma.businessCategory.findMany();
  const roles = await prisma.role.findMany();
  const a = attendance[0];
  return {
    growth,
    divisions,
    byCategory: byCategory.map((c) => ({ label: cats.find((x) => x.id === c.categoryId)?.name ?? "—", value: c._count })).sort((x, y) => y.value - x.value),
    byRole: byRole.map((r) => ({ label: roles.find((x) => x.id === r.roleId)?.name ?? "—", value: r._count })).sort((x, y) => y.value - x.value),
    attendanceRate: a && Number(a.confirmed) ? Math.round((Number(a.attended) / Number(a.confirmed)) * 100) : null,
  };
}

export const REPORT_TYPES = {
  monthly: "Monthly activity report",
  quarterly: "Quarterly activity report",
  annual: "Annual impact report",
  membership: "Membership growth report",
  founders: "Founder ecosystem report",
  startups: "Startup growth report",
  districts: "District participation report",
  divisions: "Division participation report",
  clubs: "Club performance report",
  programmes: "Programme delivery report",
  events: "Events participation report",
  awards: "Award participation report",
} as const;
export type ReportType = keyof typeof REPORT_TYPES;

function periodFor(type: ReportType, ref = new Date()) {
  const y = ref.getFullYear();
  const m = ref.getMonth();
  if (type === "monthly") return { from: new Date(y, m, 1), to: new Date(y, m + 1, 1), label: ref.toLocaleString("en-GB", { month: "long", year: "numeric" }) };
  if (type === "quarterly") {
    const q = Math.floor(m / 3);
    return { from: new Date(y, q * 3, 1), to: new Date(y, q * 3 + 3, 1), label: `Q${q + 1} ${y}` };
  }
  return { from: new Date(y, 0, 1), to: new Date(y + 1, 0, 1), label: String(y) };
}

/** Builds a report as a table (header + rows) from live data. Rendered as CSV, or printable HTML → PDF. */
export async function buildReport(actor: Actor, type: ReportType, ref?: Date): Promise<{ title: string; period: string; summary: [string, string | number][]; header: string[]; rows: (string | number)[][] }> {
  assertCan(actor, "reports.view");
  const { from, to, label } = periodFor(type, ref);
  const inRange = { gte: from, lt: to };
  const title = REPORT_TYPES[type];
  let out: Awaited<ReturnType<typeof buildReport>>;
  switch (type) {
    case "monthly":
    case "quarterly":
    case "annual":
    case "programmes": {
      const [newMembers, newBusinesses, verified, events, regs, attended, clubsNew, reports, mentorSessions, nominations] = await Promise.all([
        prisma.user.count({ where: { createdAt: inRange } }),
        prisma.business.count({ where: { createdAt: inRange, deletedAt: null } }),
        prisma.verificationApplication.count({ where: { decidedAt: inRange, status: "VERIFIED" } }),
        prisma.event.count({ where: { startsAt: inRange, status: "PUBLISHED" } }),
        prisma.eventRegistration.count({ where: { createdAt: inRange, status: "CONFIRMED" } }),
        prisma.attendance.count({ where: { checkedInAt: inRange } }),
        prisma.club.count({ where: { createdAt: inRange } }),
        prisma.activityReport.count({ where: { createdAt: inRange, status: { in: ["SUBMITTED", "REVIEWED"] } } }),
        prisma.mentorshipSession.count({ where: { completedAt: inRange } }),
        prisma.nomination.count({ where: { createdAt: inRange } }),
      ]);
      const evs = await prisma.event.findMany({ where: { startsAt: inRange, status: "PUBLISHED" }, include: { _count: { select: { registrations: { where: { status: "CONFIRMED" } } } }, district: true }, orderBy: { startsAt: "asc" } });
      out = {
        title,
        period: label,
        summary: [
          ["New members", newMembers],
          ["New startups registered", newBusinesses],
          ["Businesses verified", verified],
          ["Events held", events],
          ["Event registrations", regs],
          ["Attendance check-ins", attended],
          ["New campus clubs", clubsNew],
          ["Club activity reports", reports],
          ["Mentorship sessions completed", mentorSessions],
          ["Award nominations", nominations],
        ],
        header: ["Event", "Type", "Date", "District", "Capacity", "Registered"],
        rows: evs.map((e) => [e.title, e.type, e.startsAt.toISOString().slice(0, 10), e.district?.name ?? "Online", e.capacity, e._count.registrations]),
      };
      break;
    }
    case "membership": {
      const g = await growthSeries(12);
      out = { title, period: "Last 12 months", summary: [["Total members", await prisma.user.count({ where: { deletedAt: null } })]], header: ["Month", "New members", "New startups"], rows: g.map((r) => [r.month, r.users, r.businesses]) };
      break;
    }
    case "founders":
    case "startups": {
      const cats = await prisma.businessCategory.findMany({ include: { businesses: { where: { deletedAt: null }, select: { verificationStatus: true, stage: true } } } });
      out = {
        title,
        period: "All time",
        summary: [["Founders", await prisma.founder.count()], ["Businesses", await prisma.business.count({ where: { deletedAt: null } })], ["Verified", await prisma.business.count({ where: { deletedAt: null, verificationStatus: "VERIFIED" } })]],
        header: ["Category", "Businesses", "Verified", "Verification rate %", "Growth/Established"],
        rows: cats.map((c) => {
          const v = c.businesses.filter((b) => b.verificationStatus === "VERIFIED").length;
          return [c.name, c.businesses.length, v, c.businesses.length ? Math.round((v / c.businesses.length) * 100) : 0, c.businesses.filter((b) => b.stage === "GROWTH" || b.stage === "ESTABLISHED").length];
        }),
      };
      break;
    }
    case "districts": {
      const d = await districtStats();
      out = { title, period: "All time", summary: [["Districts with members", d.filter((x) => x.members > 0).length + " / 64"]], header: ["District", "Division", "Members", "Businesses", "Active clubs", "Event registrations"], rows: d.map((x) => [x.name, x.division, x.members, x.businesses, x.clubs, x.registrations]) };
      break;
    }
    case "divisions": {
      const d = await divisionStats();
      out = { title, period: "All time", summary: [["Divisions", 8]], header: ["Division", "Members", "Businesses", "Active clubs"], rows: d.map((x) => [x.name, x.members, x.businesses, x.clubs]) };
      break;
    }
    case "clubs": {
      const clubs = await prisma.club.findMany({ include: { institution: { include: { district: true } }, _count: { select: { members: { where: { status: "APPROVED" } }, markets: true, reports: { where: { status: { in: ["SUBMITTED", "REVIEWED"] } } }, ideas: true } } }, orderBy: { name: "asc" } });
      out = { title, period: "All time", summary: [["Active clubs", clubs.filter((c) => c.status === "ACTIVE").length]], header: ["Club", "Institution", "District", "Status", "Members", "Startup Markets", "Reports submitted", "Ideas"], rows: clubs.map((c) => [c.name, c.institution.name, c.institution.district.name, c.status, c._count.members, c._count.markets, c._count.reports, c._count.ideas]) };
      break;
    }
    case "events": {
      const evs = await prisma.event.findMany({ where: { deletedAt: null, status: "PUBLISHED" }, include: { registrations: { include: { attendance: true } }, district: true }, orderBy: { startsAt: "desc" } });
      out = {
        title,
        period: "All time",
        summary: [["Events", evs.length]],
        header: ["Event", "Date", "District", "Capacity", "Confirmed", "Waitlisted", "Attended", "Attendance %"],
        rows: evs.map((e) => {
          const c = e.registrations.filter((r) => r.status === "CONFIRMED").length;
          const a = e.registrations.filter((r) => r.attendance).length;
          return [e.title, e.startsAt.toISOString().slice(0, 10), e.district?.name ?? "Online", e.capacity, c, e.registrations.filter((r) => r.status === "WAITLISTED").length, a, c ? Math.round((a / c) * 100) : 0];
        }),
      };
      break;
    }
    case "awards": {
      const cats = await prisma.awardCategory.findMany({ include: { programme: true, nominations: { select: { status: true } } }, orderBy: [{ programme: { year: "desc" } }, { sortOrder: "asc" }] });
      out = { title, period: "All programmes", summary: [["Nominations", cats.reduce((s, c) => s + c.nominations.length, 0)]], header: ["Programme", "Category", "Nominations", "Eligible+", "Finalists", "Winners"], rows: cats.map((c) => [c.programme.title, c.name, c.nominations.length, c.nominations.filter((n) => !["SUBMITTED", "INELIGIBLE", "WITHDRAWN", "ELIGIBILITY_CHECK"].includes(n.status)).length, c.nominations.filter((n) => n.status === "FINALIST" || n.status === "WINNER").length, c.nominations.filter((n) => n.status === "WINNER").length]) };
      break;
    }
  }
  return out!;
}

export async function reportCsv(actor: Actor, type: ReportType) {
  assertCan(actor, "reports.export");
  const r = await buildReport(actor, type);
  await audit({ actor, action: "export.report", summary: `Exported ${r.title} (${r.period}) as CSV` });
  return csv([[r.title], [r.period], [], ...r.summary.map(([k, v]) => [k, v]), [], r.header, ...r.rows]);
}
