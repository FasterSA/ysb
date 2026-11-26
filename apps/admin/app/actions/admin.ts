"use server";
import { prisma } from "@ysb/db";
import { awards, business, campus, content, events, learning, members, mentorship, network, settings, putFile, IMAGE_TYPES, MAX_IMAGE_BYTES, AppError, audit, type SettingKey, type ContentStatus, type NominationStatus, type UserStatus } from "@ysb/core";
import { act, formObj, run, type ActionState } from "@/lib/action";
import { requireAdmin } from "@/lib/session";

const s = (fd: FormData, k: string) => String(fd.get(k) ?? "");
const A = () => requireAdmin();

// ───────── Members & roles ─────────
export async function memberStatus(_: ActionState, fd: FormData) {
  const a = await A();
  return act(() => members.setMemberStatus(a, s(fd, "id"), s(fd, "status") as UserStatus, s(fd, "reason")), { success: "Status updated", revalidate: ["/members"] });
}
export async function memberRoles(_: ActionState, fd: FormData) {
  const a = await A();
  return act(() => members.setMemberRoles(a, s(fd, "id"), fd.getAll("roles").map(String)), { success: "Roles updated", revalidate: [`/members/${s(fd, "id")}`] });
}
export async function memberEdit(_: ActionState, fd: FormData) {
  const a = await A();
  return act(() => members.adminEditMember(a, s(fd, "id"), { fullName: s(fd, "fullName"), headline: s(fd, "headline"), showInDirectory: fd.get("showInDirectory") === "on" }), { success: "Saved", revalidate: [`/members/${s(fd, "id")}`] });
}
export async function memberVerification(_: ActionState, fd: FormData) {
  const a = await A();
  return act(async () => {
    if (!a.permissions.has("verification.decide")) throw new AppError("Not allowed", 403);
    const status = s(fd, "status") as "VERIFIED" | "REJECTED" | "NOT_SUBMITTED";
    await prisma.profile.update({ where: { userId: s(fd, "id") }, data: { verificationStatus: status } });
    await audit({ actor: a, action: "verification.member", summary: `Member identity verification → ${status}`, targetType: "user", targetId: s(fd, "id") });
  }, { success: "Verification updated", revalidate: [`/members/${s(fd, "id")}`] });
}
export async function saveRole(_: ActionState, fd: FormData) {
  const a = await A();
  return act(() => members.saveRole(a, s(fd, "id") || null, { name: s(fd, "name"), description: s(fd, "description"), isStaff: fd.get("isStaff") === "on", permissions: fd.getAll("permissions").map(String) }), { success: "Role saved", revalidate: ["/roles"] });
}
export async function deleteRole(_: ActionState, fd: FormData) {
  const a = await A();
  return act(() => members.deleteRole(a, s(fd, "id")), { success: "Role deleted", revalidate: ["/roles"] });
}

// ───────── Verification & startups ─────────
export async function decideVerification(_: ActionState, fd: FormData) {
  const a = await A();
  return run(fd, (i) => business.decideVerification(a, String(i.id), i), { success: "Decision recorded and the applicant was notified.", revalidate: ["/verification", "/startups"] });
}
export async function businessFlag(_: ActionState, fd: FormData) {
  const a = await A();
  return act(() => business.adminSetBusinessFlag(a, s(fd, "id"), s(fd, "flag") as "featured", fd.get("on") === "1", s(fd, "reason")), { success: "Updated", revalidate: ["/startups"] });
}
export async function saveCategory(_: ActionState, fd: FormData) {
  const a = await A();
  return act(() => business.saveCategory(a, s(fd, "id") || null, s(fd, "name"), fd.get("active") !== "0"), { success: "Category saved", revalidate: ["/startups"] });
}

// ───────── Moderation & inquiries ─────────
export async function resolveReport(_: ActionState, fd: FormData) {
  const a = await A();
  return act(() => network.resolveReport(a, s(fd, "id"), s(fd, "action") as "ACTIONED", s(fd, "resolution") || "—", fd.get("suspend") === "on"), { success: "Report updated", revalidate: ["/moderation"] });
}
export async function updateInquiry(_: ActionState, fd: FormData) {
  const a = await A();
  return act(() => members.updateInquiry(a, s(fd, "id"), s(fd, "status") as "RESOLVED", s(fd, "note")), { success: "Inquiry updated", revalidate: ["/inquiries"] });
}

// ───────── Campus ─────────
export async function decideCampus(_: ActionState, fd: FormData) {
  const a = await A();
  return act(() => campus.decideCampusApplication(a, s(fd, "id"), s(fd, "decision") as "APPROVED", s(fd, "note")), { success: "Decision recorded. The organiser was notified.", revalidate: ["/campus"] });
}
async function userByEmail(email: string) {
  const u = await prisma.user.findUnique({ where: { email: email.trim().toLowerCase() } });
  if (!u) throw new AppError("No member with that email", 422, "validation_error", { email: "Not found" });
  return u.id;
}
export async function assignCoordinator(_: ActionState, fd: FormData) {
  const a = await A();
  return act(async () => campus.assignCoordinator(a, await userByEmail(s(fd, "email")), s(fd, "kind") as "district", s(fd, "regionId")), { success: "Coordinator assigned", revalidate: ["/campus"] });
}
export async function assignClubRole(_: ActionState, fd: FormData) {
  const a = await A();
  return act(async () => {
    const uid = await userByEmail(s(fd, "email"));
    if (s(fd, "role") === "ambassador") await campus.assignAmbassador(a, uid, s(fd, "clubId"));
    else await campus.assignFacultyAdvisor(a, uid, s(fd, "clubId"));
  }, { success: "Assigned", revalidate: ["/campus"] });
}
export async function clubStatus(_: ActionState, fd: FormData) {
  const a = await A();
  return act(() => campus.setClubStatus(a, s(fd, "id"), s(fd, "status") as "ACTIVE"), { success: "Club updated", revalidate: ["/campus"] });
}
export async function approveExec(_: ActionState, fd: FormData) {
  const a = await A();
  return act(() => campus.approveExecutive(a, s(fd, "id")), { success: "Approved", revalidate: ["/campus"] });
}
export async function reviewClubReport(_: ActionState, fd: FormData) {
  const a = await A();
  return act(() => campus.reviewActivityReport(a, s(fd, "id"), s(fd, "decision") === "RETURNED" ? "RETURNED" : "REVIEWED", s(fd, "note")), { success: "Saved", revalidate: ["/campus"] });
}
export async function saveInstitution(_: ActionState, fd: FormData) {
  const a = await A();
  return act(async () => {
    if (!a.permissions.has("campus.manage")) throw new AppError("Not allowed", 403);
    const data = { name: s(fd, "name"), type: s(fd, "type") as "UNIVERSITY", districtId: s(fd, "districtId"), website: s(fd, "website") || null, verified: fd.get("verified") === "on" };
    if (!data.name || !data.districtId) throw new AppError("Name and district are required");
    if (s(fd, "id")) await prisma.institution.update({ where: { id: s(fd, "id") }, data });
    else await prisma.institution.create({ data: { ...data, slug: `${data.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 50)}-${Date.now().toString(36)}` } });
    await audit({ actor: a, action: "campus.institution_save", summary: `Saved institution ${data.name}` });
  }, { success: "Institution saved", revalidate: ["/campus"] });
}

// ───────── Events & opportunities ─────────
export async function saveEvent(_: ActionState, fd: FormData) {
  const a = await A();
  let id = s(fd, "id");
  const r = await run(fd, async (i) => {
    id = (await events.saveEvent(a, id || null, i)).id;
  }, { revalidate: ["/events"] });
  if (r?.ok && !s(fd, "id")) {
    const { redirect } = await import("next/navigation");
    redirect(`/events/${id}?created=1`);
  }
  return r?.ok ? { ok: true, message: "Event saved" } : r;
}
export async function eventStatus(_: ActionState, fd: FormData) {
  const a = await A();
  return act(() => events.setEventStatus(a, s(fd, "id"), s(fd, "status") as ContentStatus), { success: "Updated", revalidate: [`/events/${s(fd, "id")}`, "/events"] });
}
export async function deleteEvent(_: ActionState, fd: FormData) {
  const a = await A();
  return act(() => events.deleteEvent(a, s(fd, "id")), { redirectTo: "/events" });
}
export async function checkIn(_: ActionState, fd: FormData) {
  const a = await A();
  let code = "";
  const r = await act(async () => {
    code = (await events.markAttendance(a, s(fd, "eventId"), s(fd, "ticket"))).ticketCode;
  }, { revalidate: [`/events/${s(fd, "eventId")}`] });
  return r?.ok ? { ok: true, message: `Checked in ${code}` } : r;
}
export async function eventReminders(_: ActionState, fd: FormData) {
  const a = await A();
  let n = 0;
  const r = await act(async () => {
    n = await events.sendEventReminders(a, s(fd, "id"));
  });
  return r?.ok ? { ok: true, message: `Reminder sent to ${n} registrants` } : r;
}
export async function saveOpportunity(_: ActionState, fd: FormData) {
  const a = await A();
  return run(fd, (i) => learning.saveOpportunity(a, s(fd, "id") || null, i), { success: "Opportunity saved", revalidate: ["/opportunities"] });
}
export async function opportunityStatus(_: ActionState, fd: FormData) {
  const a = await A();
  return act(() => learning.setOpportunityStatus(a, s(fd, "id"), s(fd, "status") as ContentStatus), { success: "Updated", revalidate: ["/opportunities"] });
}

// ───────── Mentors & investors ─────────
export async function decideMentor(_: ActionState, fd: FormData) {
  const a = await A();
  return act(() => mentorship.decideMentor(a, s(fd, "id"), s(fd, "decision") as "APPROVED"), { success: "Updated", revalidate: ["/mentors"] });
}
export async function featureMentor(_: ActionState, fd: FormData) {
  const a = await A();
  return act(() => mentorship.setMentorFeatured(a, s(fd, "id"), fd.get("on") === "1"), { success: "Updated", revalidate: ["/mentors"] });
}
export async function decideInvestor(_: ActionState, fd: FormData) {
  const a = await A();
  return act(() => mentorship.decideInvestor(a, s(fd, "id"), s(fd, "decision") as "APPROVED"), { success: "Updated", revalidate: ["/mentors"] });
}

// ───────── Awards & jury ─────────
export async function saveAwardProgramme(_: ActionState, fd: FormData) {
  const a = await A();
  return run(fd, (i) => awards.saveProgramme(a, s(fd, "id") || null, i), { success: "Programme saved", revalidate: ["/awards"] });
}
export async function awardProgrammeStatus(_: ActionState, fd: FormData) {
  const a = await A();
  return act(() => awards.setProgrammeStatus(a, s(fd, "id"), s(fd, "status") as "PUBLISHED"), { success: "Updated", revalidate: ["/awards"] });
}
export async function saveAwardCategory(_: ActionState, fd: FormData) {
  const a = await A();
  return run(fd, (i) => awards.saveCategory(a, s(fd, "programmeId"), s(fd, "id") || null, i), { success: "Category saved", revalidate: ["/awards"] });
}
export async function deleteAwardCategory(_: ActionState, fd: FormData) {
  const a = await A();
  return act(() => awards.deleteCategory(a, s(fd, "id")), { success: "Deleted", revalidate: ["/awards"] });
}
export async function nominationStatus(_: ActionState, fd: FormData) {
  const a = await A();
  return act(() => awards.setNominationStatus(a, s(fd, "id"), s(fd, "status") as NominationStatus, s(fd, "note") || undefined), { success: "Status updated", revalidate: ["/awards"] });
}
export async function addJury(_: ActionState, fd: FormData) {
  const a = await A();
  return act(() => awards.addJuryMember(a, s(fd, "email"), s(fd, "expertise")), { success: "Jury member added", revalidate: ["/jury"] });
}
export async function assignJury(_: ActionState, fd: FormData) {
  const a = await A();
  return act(() => awards.assignJury(a, s(fd, "nominationId"), s(fd, "juryMemberId")), { success: "Jury assigned. The jury member must declare conflicts before scoring.", revalidate: ["/jury"] });
}
export async function computeResults(_: ActionState, fd: FormData) {
  const a = await A();
  return act(() => awards.computeResults(a, s(fd, "id")), { success: "Final scores computed from locked jury scores", revalidate: ["/awards"] });
}
export async function publishResults(_: ActionState, fd: FormData) {
  const a = await A();
  return act(() => awards.publishResults(a, s(fd, "id")), { success: "Results published. Winners received certificates.", revalidate: ["/awards"] });
}

// ───────── Learning ─────────
export async function saveCourse(_: ActionState, fd: FormData) {
  const a = await A();
  let id = s(fd, "id");
  const r = await run(fd, async (i) => {
    id = (await learning.saveCourse(a, id || null, i)).id;
  }, { revalidate: ["/learning"] });
  if (r?.ok && !s(fd, "id")) {
    const { redirect } = await import("next/navigation");
    redirect(`/learning/${id}`);
  }
  return r?.ok ? { ok: true, message: "Course saved" } : r;
}
export async function courseStatus(_: ActionState, fd: FormData) {
  const a = await A();
  return act(() => learning.setCourseStatus(a, s(fd, "id"), s(fd, "status") as ContentStatus), { success: "Updated", revalidate: [`/learning/${s(fd, "id")}`, "/learning"] });
}
export async function saveLesson(_: ActionState, fd: FormData) {
  const a = await A();
  return run(fd, (i) => learning.saveLesson(a, s(fd, "courseId"), s(fd, "id") || null, i), { success: "Lesson saved", revalidate: [`/learning/${s(fd, "courseId")}`] });
}
export async function deleteLesson(_: ActionState, fd: FormData) {
  const a = await A();
  return act(() => learning.deleteLesson(a, s(fd, "id")), { success: "Lesson deleted", revalidate: [`/learning/${s(fd, "courseId")}`] });
}
export async function savePath(_: ActionState, fd: FormData) {
  const a = await A();
  return act(() => learning.savePath(a, s(fd, "id") || null, { title: s(fd, "title"), summary: s(fd, "summary") }), { success: "Path saved", revalidate: ["/learning"] });
}

// ───────── CMS ─────────
export async function createPage(_: ActionState, fd: FormData) {
  const a = await A();
  let id = "";
  const r = await run(fd, async (i) => {
    id = (await content.createPage(a, i)).id;
  });
  if (r?.ok) {
    const { redirect } = await import("next/navigation");
    redirect(`/content/pages/${id}`);
  }
  return r;
}
export async function pageMeta(_: ActionState, fd: FormData) {
  const a = await A();
  return act(() => content.updatePageMeta(a, s(fd, "id"), { title: s(fd, "title"), seoTitle: s(fd, "seoTitle"), seoDescription: s(fd, "seoDescription"), ogImageKey: s(fd, "ogImageKey") }), { success: "Page settings saved", revalidate: [`/content/pages/${s(fd, "id")}`] });
}
export async function pageStatus(_: ActionState, fd: FormData) {
  const a = await A();
  return act(() => content.setPageStatus(a, s(fd, "id"), s(fd, "status") as ContentStatus), { success: "Updated", revalidate: [`/content/pages/${s(fd, "id")}`, "/content"] });
}
export async function deletePage(_: ActionState, fd: FormData) {
  const a = await A();
  return act(() => content.deletePage(a, s(fd, "id")), { redirectTo: "/content" });
}
export async function addSection(_: ActionState, fd: FormData) {
  const a = await A();
  return act(() => content.addSection(a, s(fd, "pageId"), s(fd, "type")), { success: "Section added as a draft", revalidate: [`/content/pages/${s(fd, "pageId")}`] });
}
/** Section form fields are encoded as JSON in a hidden input by the client editor. */
export async function saveSection(_: ActionState, fd: FormData) {
  const a = await A();
  const publish = fd.get("publish") === "1";
  return act(async () => {
    let data: Record<string, unknown>;
    try {
      data = JSON.parse(s(fd, "data"));
    } catch {
      throw new AppError("Invalid section data");
    }
    await content.saveSectionDraft(a, s(fd, "id"), data);
    if (publish) await content.publishSection(a, s(fd, "id"));
  }, { success: publish ? "Published — the website now shows this content." : "Draft saved. Use Preview to check it, then Publish.", revalidate: [`/content/pages/${s(fd, "pageId")}`] });
}
export async function sectionOp(_: ActionState, fd: FormData) {
  const a = await A();
  const id = s(fd, "id");
  const op = s(fd, "op");
  return act(async () => {
    if (op === "up" || op === "down") await content.moveSection(a, id, op);
    else if (op === "show" || op === "hide") await content.setSectionVisibility(a, id, op === "show");
    else if (op === "publish") await content.publishSection(a, id);
    else if (op === "discard") await content.discardSectionDraft(a, id);
    else if (op === "delete") await content.deleteSection(a, id);
  }, { success: "Updated", revalidate: [`/content/pages/${s(fd, "pageId")}`] });
}
export async function saveNav(_: ActionState, fd: FormData) {
  const a = await A();
  return run(fd, (i) => content.saveNavItem(a, s(fd, "menuId"), s(fd, "id") || null, i), { success: "Saved", revalidate: ["/content/navigation"] });
}
export async function navOp(_: ActionState, fd: FormData) {
  const a = await A();
  const op = s(fd, "op");
  return act(() => (op === "delete" ? content.deleteNavItem(a, s(fd, "id")) : content.moveNavItem(a, s(fd, "id"), op as "up")), { success: "Updated", revalidate: ["/content/navigation"] });
}
export async function saveArticle(_: ActionState, fd: FormData) {
  const a = await A();
  const kind = s(fd, "kind") === "news" ? "news" : "story";
  let id = s(fd, "id");
  const r = await run(fd, async (i) => {
    id = (await content.saveArticle(a, kind, id || null, i)).id;
    if (s(fd, "publish") === "1") await content.setArticleStatus(a, kind, id, "PUBLISHED");
  }, { revalidate: ["/content/stories"] });
  if (r?.ok && !s(fd, "id")) {
    const { redirect } = await import("next/navigation");
    redirect(`/content/stories/${kind}/${id}?saved=1`);
  }
  return r?.ok ? { ok: true, message: s(fd, "publish") === "1" ? "Published" : "Draft saved" } : r;
}
export async function articleStatus(_: ActionState, fd: FormData) {
  const a = await A();
  const kind = s(fd, "kind") === "news" ? "news" : "story";
  return act(() => (s(fd, "status") === "DELETE" ? content.deleteArticle(a, kind, s(fd, "id")) : content.setArticleStatus(a, kind, s(fd, "id"), s(fd, "status") as ContentStatus)), { success: "Updated", revalidate: ["/content/stories"] });
}
export async function saveTeam(_: ActionState, fd: FormData) {
  const a = await A();
  return run(fd, (i) => content.saveTeamMember(a, s(fd, "id") || null, i), { success: "Saved", revalidate: ["/content/team"] });
}
export async function deleteTeam(_: ActionState, fd: FormData) {
  const a = await A();
  return act(() => content.deleteTeamMember(a, s(fd, "id")), { success: "Removed", revalidate: ["/content/team"] });
}
export async function saveProgrammeContent(_: ActionState, fd: FormData) {
  const a = await A();
  return act(() => content.saveProgramme(a, s(fd, "id") || null, { title: s(fd, "title"), summary: s(fd, "summary"), body: s(fd, "body"), ctaLabel: s(fd, "ctaLabel"), ctaHref: s(fd, "ctaHref"), status: (s(fd, "status") || "PUBLISHED") as ContentStatus }), { success: "Programme saved", revalidate: ["/content/team"] });
}
export async function savePolicy(_: ActionState, fd: FormData) {
  const a = await A();
  return run(fd, (i) => content.savePolicy(a, s(fd, "id"), i, s(fd, "publish") === "1"), { success: s(fd, "publish") === "1" ? "Policy published" : "Draft saved", revalidate: ["/content/policies"] });
}
export async function saveAnnouncement(_: ActionState, fd: FormData) {
  const a = await A();
  return run(fd, (i) => content.saveAnnouncement(a, s(fd, "id") || null, i, s(fd, "publish") === "1"), { success: s(fd, "publish") === "1" ? "Announcement published" : "Draft saved", revalidate: ["/content/announcements"] });
}
export async function archiveAnnouncement(_: ActionState, fd: FormData) {
  const a = await A();
  return act(() => content.unpublishAnnouncement(a, s(fd, "id")), { success: "Archived", revalidate: ["/content/announcements"] });
}
export async function uploadMedia(_: ActionState, fd: FormData) {
  const a = await A();
  const f = fd.get("file");
  return act(async () => {
    if (!a.permissions.has("media.upload")) throw new AppError("Not allowed", 403);
    if (!(f instanceof File) || f.size === 0) throw new AppError("Choose an image");
    const stored = await putFile({ data: Buffer.from(await f.arrayBuffer()), visibility: "public", folder: "cms", allowed: IMAGE_TYPES, maxBytes: MAX_IMAGE_BYTES });
    await prisma.mediaAsset.create({ data: { key: stored.key, fileName: f.name.slice(0, 200), mimeType: stored.mime, sizeBytes: stored.size, alt: s(fd, "alt") || null, uploadedById: a.id } });
    await audit({ actor: a, action: "media.upload", summary: `Uploaded ${f.name}` });
  }, { success: "Uploaded", revalidate: ["/media"] });
}

// ───────── Settings & notifications ─────────
export async function saveSettings(_: ActionState, fd: FormData) {
  const a = await A();
  const key = s(fd, "section") as SettingKey;
  const obj = formObj(fd);
  delete obj.section;
  // Unchecked checkboxes are absent from FormData — treat declared booleans as false.
  for (const b of fd.getAll("__bool").map(String)) obj[b] = fd.get(b) === "on";
  delete obj.__bool;
  return act(() => settings.updateSetting(a, key, obj as never), { success: "Settings saved", revalidate: ["/settings"] });
}
export async function sendAnnouncement(_: ActionState, fd: FormData) {
  const a = await A();
  let n = 0;
  const r = await act(async () => {
    if (!a.permissions.has("notifications.send")) throw new AppError("Not allowed", 403);
    const title = s(fd, "title").slice(0, 120);
    const body = s(fd, "body").slice(0, 1000);
    if (title.length < 3 || body.length < 5) throw new AppError("Title and message are required", 422, "validation_error", { title: "Required", body: "Required" });
    const audience = s(fd, "audience");
    const users = await prisma.user.findMany({ where: { status: "ACTIVE", deletedAt: null, ...(audience !== "all" ? { roles: { some: { role: { key: audience } } } } : {}) }, select: { id: true } });
    const { notify } = await import("@ysb/core");
    for (const u of users) await notify(u.id, "announcement", title, body, s(fd, "href") || undefined);
    n = users.length;
    await audit({ actor: a, action: "notifications.broadcast", summary: `Sent “${title}” to ${n} members (${audience})` });
  });
  return r?.ok ? { ok: true, message: `Sent to ${n} members` } : r;
}
