"use server";
import { revalidatePath } from "next/cache";
import { awards, business, campus, events, learning, members, mentorship, network, putFile, IMAGE_TYPES, MAX_IMAGE_BYTES, AppError, type SavedItemType } from "@ysb/core";
import { act, run, type ActionState } from "@/lib/action";
import { getActor } from "@/lib/session";

const id = (fd: FormData, k = "id") => String(fd.get(k) ?? "");
const here = (fd: FormData) => String(fd.get("path") ?? "/dashboard");

// ───────── Network ─────────
export async function followAction(_: ActionState, fd: FormData) {
  const a = await getActor();
  const on = fd.get("on") === "1";
  return act(() => (on ? network.follow(a, id(fd, "userId")) : network.unfollow(a, id(fd, "userId"))), { success: on ? "Following" : "Unfollowed", revalidate: [here(fd)] });
}
export async function connectAction(_: ActionState, fd: FormData) {
  const a = await getActor();
  return act(() => network.requestConnection(a, id(fd, "userId"), String(fd.get("message") ?? "")), { success: "Request sent. They'll see it in their network inbox.", revalidate: [here(fd)] });
}
export async function respondConnectionAction(_: ActionState, fd: FormData) {
  const a = await getActor();
  return act(() => network.respondConnection(a, id(fd), fd.get("accept") === "1"), { success: "Done", revalidate: ["/dashboard/network"] });
}
export async function withdrawConnectionAction(_: ActionState, fd: FormData) {
  const a = await getActor();
  return act(() => network.withdrawConnection(a, id(fd)), { success: "Removed", revalidate: ["/dashboard/network"] });
}
export async function collaborationAction(_: ActionState, fd: FormData) {
  const a = await getActor();
  return run(fd, (i) => network.sendCollaboration(a, String(i.userId), i), { success: "Request sent", revalidate: [here(fd)] });
}
export async function respondCollabAction(_: ActionState, fd: FormData) {
  const a = await getActor();
  return act(() => network.respondCollaboration(a, id(fd), fd.get("accept") === "1"), { success: "Done", revalidate: ["/dashboard/network"] });
}
export async function respondIntroAction(_: ActionState, fd: FormData) {
  const a = await getActor();
  return act(() => mentorship.respondIntroduction(a, id(fd), fd.get("accept") === "1"), { success: "Done", revalidate: ["/dashboard/network"] });
}
export async function saveItemAction(_: ActionState, fd: FormData) {
  const a = await getActor();
  let saved = false;
  const r = await act(
    async () => {
      saved = await network.toggleSaved(a, String(fd.get("type")) as SavedItemType, id(fd, "itemId"));
    },
    { revalidate: [here(fd), "/dashboard/saved"] },
  );
  return r?.ok ? { ok: true, message: saved ? "Saved to your dashboard" : "Removed from saved" } : r;
}

// ───────── Profile & settings ─────────
export async function updateProfileAction(_: ActionState, fd: FormData) {
  const a = await getActor();
  return run(fd, (i) => members.updateMyProfile(a, i), { success: "Profile saved. Changes are visible on your public profile.", revalidate: ["/dashboard/profile"] });
}
export async function uploadPhotoAction(_: ActionState, fd: FormData) {
  const a = await getActor();
  const f = fd.get("photo");
  return act(async () => {
    if (!(f instanceof File) || f.size === 0) throw new AppError("Choose an image");
    const stored = await putFile({ data: Buffer.from(await f.arrayBuffer()), visibility: "public", folder: "profiles", allowed: IMAGE_TYPES, maxBytes: MAX_IMAGE_BYTES });
    await members.setProfilePhoto(a, stored.key);
  }, { success: "Photo updated", revalidate: ["/dashboard/profile"] });
}
export async function notificationPrefsAction(_: ActionState, fd: FormData) {
  const a = await getActor();
  const keys = ["connections", "events", "mentorship", "awards", "opportunities", "announcements", "email"];
  return act(() => members.updateNotificationPrefs(a, Object.fromEntries(keys.map((k) => [k, fd.get(k) === "on"]))), { success: "Preferences saved", revalidate: ["/dashboard/settings"] });
}
export async function markReadAction(_: ActionState, fd: FormData) {
  const a = await getActor();
  return act(() => members.markNotificationsRead(a, id(fd) || undefined), { success: "Marked as read", revalidate: ["/dashboard/notifications", "/dashboard"] });
}
export async function deleteAccountAction(_: ActionState, fd: FormData) {
  const a = await getActor();
  if (fd.get("confirm") !== "DELETE") return { ok: false, message: "Type DELETE to confirm", fields: { confirm: "Type DELETE" } };
  return act(() => members.requestAccountDeletion(a), { redirectTo: "/?account=deleted" });
}

// ───────── Businesses ─────────
export async function createBusinessAction(_: ActionState, fd: FormData) {
  const a = await getActor();
  let newId = "";
  const r = await run(
    fd,
    async (i) => {
      newId = (await business.createBusiness(a, i)).id;
    },
    { revalidate: ["/dashboard/businesses"] },
  );
  if (r?.ok) {
    const { redirect } = await import("next/navigation");
    redirect(`/dashboard/businesses/${newId}?created=1`);
  }
  return r;
}
export async function updateBusinessAction(_: ActionState, fd: FormData) {
  const a = await getActor();
  return run(fd, (i) => business.updateBusiness(a, id(fd), i), { success: "Business updated", revalidate: [`/dashboard/businesses/${id(fd)}`] });
}
export async function businessImageAction(_: ActionState, fd: FormData) {
  const a = await getActor();
  const f = fd.get("file");
  const field = fd.get("field") === "coverKey" ? "coverKey" : "logoKey";
  return act(async () => {
    if (!(f instanceof File) || f.size === 0) throw new AppError("Choose an image");
    const stored = await putFile({ data: Buffer.from(await f.arrayBuffer()), visibility: "public", folder: "business", allowed: IMAGE_TYPES, maxBytes: MAX_IMAGE_BYTES });
    await business.setBusinessImage(a, id(fd), field, stored.key);
  }, { success: "Image updated", revalidate: [`/dashboard/businesses/${id(fd)}`] });
}
export async function uploadDocAction(_: ActionState, fd: FormData) {
  const a = await getActor();
  const f = fd.get("file");
  return act(async () => {
    if (!(f instanceof File) || f.size === 0) throw new AppError("Choose a file (PDF, JPG or PNG, max 5 MB)");
    await business.uploadVerificationDocument(a, id(fd), String(fd.get("docType") ?? ""), { name: f.name, data: Buffer.from(await f.arrayBuffer()) });
  }, { success: "Document uploaded to encrypted private storage. It's visible only to authorised reviewers.", revalidate: [`/dashboard/businesses/${id(fd)}`] });
}
export async function deleteBusinessAction(_: ActionState, fd: FormData) {
  const a = await getActor();
  return act(() => business.deleteBusiness(a, id(fd)), { redirectTo: "/dashboard/businesses" });
}
export async function addTeamAction(_: ActionState, fd: FormData) {
  const a = await getActor();
  return run(fd, (i) => business.addTeamMember(a, String(i.businessId), i), { success: "Team member added", revalidate: ["/dashboard/team"] });
}
export async function removeTeamAction(_: ActionState, fd: FormData) {
  const a = await getActor();
  return act(() => business.removeTeamMember(a, id(fd)), { success: "Removed", revalidate: ["/dashboard/team"] });
}

// ───────── Events & opportunities ─────────
export async function registerEventAction(_: ActionState, fd: FormData) {
  const a = await getActor();
  let status = "";
  const r = await act(
    async () => {
      status = (await events.registerForEvent(a, id(fd), String(fd.get("teamName") ?? ""))).status;
    },
    { revalidate: [here(fd), "/dashboard/events"] },
  );
  return r?.ok ? { ok: true, message: status === "CONFIRMED" ? "Registration confirmed. Your QR ticket is in your dashboard." : "This event is full — you've been added to the waitlist. You'll be notified if a seat opens." } : r;
}
export async function cancelEventAction(_: ActionState, fd: FormData) {
  const a = await getActor();
  return act(() => events.cancelRegistration(a, id(fd)), { success: "Registration cancelled", revalidate: [here(fd), "/dashboard/events"] });
}
export async function trackOpportunityAction(_: ActionState, fd: FormData) {
  const a = await getActor();
  return act(() => learning.trackApplication(a, id(fd), String(fd.get("status") ?? "applied")), { success: "Application tracker updated", revalidate: [here(fd), "/dashboard/opportunities"] });
}

// ───────── Mentorship ─────────
export async function requestMentorAction(_: ActionState, fd: FormData) {
  const a = await getActor();
  return run(fd, (i) => mentorship.requestMentorship(a, String(i.mentorId), i), { success: "Mentorship request sent. You'll be notified when they respond.", revalidate: [here(fd)] });
}
export async function withdrawMentorAction(_: ActionState, fd: FormData) {
  const a = await getActor();
  return act(() => mentorship.withdrawMentorship(a, id(fd)), { success: "Request withdrawn", revalidate: ["/dashboard/mentorship"] });
}
export async function respondMentorAction(_: ActionState, fd: FormData) {
  const a = await getActor();
  return act(() => mentorship.respondMentorship(a, id(fd), fd.get("accept") === "1", String(fd.get("note") ?? "")), { success: "Response sent", revalidate: ["/dashboard/requests"] });
}
export async function scheduleSessionAction(_: ActionState, fd: FormData) {
  const a = await getActor();
  return run(fd, (i) => mentorship.scheduleSession(a, String(i.requestId), i), { success: "Session scheduled. The founder has been notified.", revalidate: ["/dashboard/requests", "/dashboard/sessions"] });
}
export async function completeSessionAction(_: ActionState, fd: FormData) {
  const a = await getActor();
  return act(() => mentorship.completeSession(a, id(fd), String(fd.get("notes") ?? "")), { success: "Session marked complete", revalidate: ["/dashboard/sessions"] });
}
export async function cancelSessionAction(_: ActionState, fd: FormData) {
  const a = await getActor();
  return act(() => mentorship.cancelSession(a, id(fd)), { success: "Session cancelled", revalidate: ["/dashboard/sessions", "/dashboard/mentorship"] });
}
export async function feedbackAction(_: ActionState, fd: FormData) {
  const a = await getActor();
  return run(fd, (i) => mentorship.giveFeedback(a, String(i.id), i), { success: "Thanks — feedback helps mentors improve.", revalidate: ["/dashboard/mentorship"] });
}
export async function mentorProfileAction(_: ActionState, fd: FormData) {
  const a = await getActor();
  return act(
    () =>
      mentorship.applyAsMentor(a, {
        title: String(fd.get("title") ?? ""),
        organisation: String(fd.get("organisation") ?? ""),
        expertise: String(fd.get("expertise") ?? ""),
        sectors: String(fd.get("sectors") ?? ""),
        stages: fd.getAll("stages").map(String),
        yearsExperience: String(fd.get("yearsExperience") ?? ""),
        monthlyCapacity: String(fd.get("monthlyCapacity") ?? ""),
      }),
    { success: "Mentor profile saved. New applications are reviewed by the mentor team.", revalidate: ["/dashboard/expertise"] },
  );
}
export async function availabilityAction(_: ActionState, fd: FormData) {
  const a = await getActor();
  return act(() => mentorship.setMentorAvailability(a, String(fd.get("availability")) as "open"), { success: "Availability updated", revalidate: ["/dashboard/expertise", "/dashboard"] });
}
export async function investorProfileAction(_: ActionState, fd: FormData) {
  const a = await getActor();
  return act(
    () =>
      mentorship.applyAsInvestor(a, {
        firmName: String(fd.get("firmName") ?? ""),
        investorType: String(fd.get("investorType") ?? ""),
        sectors: String(fd.get("sectors") ?? ""),
        stages: fd.getAll("stages").map(String),
        thesis: String(fd.get("thesis") ?? ""),
        ticketMinBdt: String(fd.get("ticketMinBdt") ?? ""),
        ticketMaxBdt: String(fd.get("ticketMaxBdt") ?? ""),
      }),
    { success: "Investor profile saved. Applications are reviewed before discovery is enabled.", revalidate: ["/dashboard"] },
  );
}
export async function introRequestAction(_: ActionState, fd: FormData) {
  const a = await getActor();
  return run(fd, (i) => mentorship.requestIntroduction(a!, i), { success: "Introduction requested. The founder decides whether to accept.", revalidate: ["/dashboard/discover"] });
}

// ───────── Awards ─────────
export async function nominateAction(_: ActionState, fd: FormData) {
  const a = await getActor();
  return run(fd, (i) => awards.submitNomination(a, i), { redirectTo: "/dashboard/awards?submitted=1" });
}
export async function withdrawNominationAction(_: ActionState, fd: FormData) {
  const a = await getActor();
  return act(() => awards.withdrawNomination(a, id(fd)), { success: "Nomination withdrawn", revalidate: ["/dashboard/awards"] });
}
export async function juryCoiAction(_: ActionState, fd: FormData) {
  const a = await getActor();
  return act(() => awards.declareConflict(a!, id(fd), fd.get("conflict") === "1", String(fd.get("note") ?? "")), { success: "Declaration recorded", revalidate: ["/dashboard/jury"] });
}
export async function juryScoreAction(_: ActionState, fd: FormData) {
  const a = await getActor();
  const scores: Record<string, string> = {};
  for (const [k, v] of fd.entries()) if (k.startsWith("score_") && v) scores[k.slice(6)] = String(v);
  const submit = fd.get("submit") === "1";
  return act(() => awards.saveScore(a!, id(fd), { scores, comment: String(fd.get("comment") ?? "") }, submit), { success: submit ? "Score submitted and locked." : "Draft saved", revalidate: ["/dashboard/jury"] });
}

// ───────── Campus ─────────
export async function campusApplyAction(_: ActionState, fd: FormData) {
  const a = await getActor();
  return run(fd, (i) => campus.submitCampusApplication(a, i), { redirectTo: "/dashboard/club?applied=1" });
}
export async function joinClubAction(_: ActionState, fd: FormData) {
  const a = await getActor();
  return act(() => campus.requestToJoinClub(a, id(fd), String(fd.get("note") ?? "")), { success: "Request sent. The club executive committee approves new members.", revalidate: [here(fd)] });
}
export async function clubMemberDecisionAction(_: ActionState, fd: FormData) {
  const a = await getActor();
  return act(() => campus.decideClubMember(a!, id(fd), fd.get("decision") === "APPROVED" ? "APPROVED" : "REJECTED"), { success: "Updated", revalidate: ["/dashboard/club/members"] });
}
export async function setExecutiveAction(_: ActionState, fd: FormData) {
  const a = await getActor();
  return act(() => campus.setExecutive(a!, id(fd), String(fd.get("position") ?? "") || null), { success: "Committee updated", revalidate: ["/dashboard/club/committee"] });
}
export async function approveExecutiveAction(_: ActionState, fd: FormData) {
  const a = await getActor();
  return act(() => campus.approveExecutive(a!, id(fd)), { success: "Approved", revalidate: ["/dashboard/club/committee"] });
}
export async function ideaAction(_: ActionState, fd: FormData) {
  const a = await getActor();
  return run(fd, (i) => campus.submitIdea(a, i), { success: "Idea logged", revalidate: ["/dashboard/ideas"] });
}
export async function deleteIdeaAction(_: ActionState, fd: FormData) {
  const a = await getActor();
  return act(() => campus.deleteIdea(a, id(fd)), { success: "Idea deleted", revalidate: ["/dashboard/ideas"] });
}
export async function createMarketAction(_: ActionState, fd: FormData) {
  const a = await getActor();
  return run(fd, (i) => campus.createMarket(a!, String(i.clubId), i), { success: "Startup Market created", revalidate: ["/dashboard/club/market"] });
}
export async function stallApplyAction(_: ActionState, fd: FormData) {
  const a = await getActor();
  return run(fd, (i) => campus.applyForStall(a, String(i.marketId), i), { success: "Stall application submitted", revalidate: ["/dashboard/club/market"] });
}
export async function stallDecisionAction(_: ActionState, fd: FormData) {
  const a = await getActor();
  return act(() => campus.decideStall(a!, id(fd), fd.get("decision") === "APPROVED" ? "APPROVED" : "REJECTED", String(fd.get("stallNumber") ?? "")), { success: "Updated", revalidate: ["/dashboard/club/market"] });
}
export async function saleAction(_: ActionState, fd: FormData) {
  const a = await getActor();
  return run(fd, (i) => campus.recordSale(a!, String(i.stallId), i), { success: "Sale recorded", revalidate: ["/dashboard/club/market"] });
}
export async function winnersAction(_: ActionState, fd: FormData) {
  const a = await getActor();
  const w = [fd.get("first"), fd.get("second"), fd.get("third")].map((x) => String(x ?? "")).filter(Boolean);
  return act(() => campus.closeMarketWithWinners(a!, id(fd), w, String(fd.get("note") ?? "")), { success: "Winners announced", revalidate: ["/dashboard/club/market"] });
}
export async function activityReportAction(_: ActionState, fd: FormData) {
  const a = await getActor();
  return run(fd, (i) => campus.saveActivityReport(a!, String(i.clubId), i, i.submit === "1"), { success: fd.get("submit") === "1" ? "Report submitted to your district coordinator" : "Draft saved", revalidate: ["/dashboard/club/reports"] });
}
export async function reviewReportAction(_: ActionState, fd: FormData) {
  const a = await getActor();
  return act(() => campus.reviewActivityReport(a!, id(fd), fd.get("decision") === "RETURNED" ? "RETURNED" : "REVIEWED", String(fd.get("note") ?? "")), { success: "Review saved", revalidate: ["/dashboard/region/reports"] });
}

// ───────── Learning ─────────
export async function completeLessonAction(_: ActionState, fd: FormData) {
  const a = await getActor();
  let res = { done: 0, total: 0 };
  const r = await act(
    async () => {
      res = await learning.completeLesson(a, id(fd));
    },
    { revalidate: [here(fd)] },
  );
  return r?.ok ? { ok: true, message: res.done >= res.total ? "Course complete! Your certificate is in your dashboard." : `Lesson complete (${res.done}/${res.total})` } : r;
}

export async function revalidateDashboard() {
  revalidatePath("/dashboard", "layout");
}
