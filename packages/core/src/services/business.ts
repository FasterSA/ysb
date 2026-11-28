import { prisma, Prisma, type VerificationStatus } from "@ysb/db";
import { audit } from "../audit";
import { AppError, ForbiddenError, NotFoundError } from "../errors";
import { notify } from "../notify";
import { assertCan, requireActor, type Actor } from "../rbac";
import { DOC_TYPES, MAX_DOC_BYTES, putFile } from "../storage";
import { slugify, uniqueSlug } from "../util";
import { businessSchema, decisionSchema, parse, teamMemberSchema } from "../validation";

export const listCategories = () => prisma.businessCategory.findMany({ where: { active: true }, orderBy: { sortOrder: "asc" } });

export async function myBusinesses(actor: Actor) {
  return prisma.business.findMany({
    where: { deletedAt: null, OR: [{ ownerId: actor.id }, { team: { some: { userId: actor.id } } }] },
    include: { category: true, district: true, team: { orderBy: { sortOrder: "asc" } }, verificationApps: { orderBy: { createdAt: "desc" }, take: 1, include: { documents: { where: { deletedAt: null }, select: { id: true, docType: true, fileName: true } } } } },
    orderBy: { createdAt: "desc" },
  });
}

async function ownBusiness(actor: Actor, id: string) {
  const b = await prisma.business.findFirst({ where: { id, deletedAt: null } });
  if (!b) throw new NotFoundError("Business");
  if (b.ownerId !== actor.id) throw new ForbiddenError("Only the business owner can do this");
  return b;
}

function businessData(v: ReturnType<typeof businessSchema.parse>) {
  return {
    name: v.name,
    tagline: v.tagline ?? null,
    description: v.description,
    categoryId: v.categoryId,
    industry: v.industry ?? null,
    businessModel: v.businessModel ?? null,
    products: v.products,
    targetMarket: v.targetMarket ?? null,
    foundedYear: typeof v.foundedYear === "number" ? v.foundedYear : null,
    website: v.website ?? null,
    socialLinks: { facebook: v.facebook ?? null, linkedin: v.linkedin ?? null },
    stage: v.stage,
    districtId: v.districtId,
    upazila: v.upazila ?? null,
    traction: v.traction ?? null,
    investorVisible: v.investorVisible,
  };
}

/**
 * Step 3–5 of the business registration workflow: save the business, mark it Pending
 * Verification, open a verification application that appears in the admin queue.
 */
export async function createBusiness(actorIn: Actor | null, input: unknown) {
  const actor = requireActor(actorIn);
  const v = parse(businessSchema, input);
  if (!(await prisma.businessCategory.findUnique({ where: { id: v.categoryId } }))) throw new AppError("Choose a category", 422, "validation_error", { categoryId: "Choose a category" });
  const me = await prisma.profile.findUnique({ where: { userId: actor.id } });
  const slug = await uniqueSlug(slugify(v.name), (s) => prisma.business.findUnique({ where: { slug: s } }).then(Boolean));
  const b = await prisma.$transaction(async (tx) => {
    const b = await tx.business.create({
      data: {
        ...businessData(v),
        slug,
        ownerId: actor.id,
        verificationStatus: "PENDING",
        team: { create: { userId: actor.id, name: me?.fullName ?? actor.name, role: "Founder", isFounder: true } },
      },
    });
    await tx.verificationApplication.create({ data: { subject: "BUSINESS", applicantId: actor.id, businessId: b.id, status: "PENDING" } });
    await tx.founder.upsert({ where: { userId: actor.id }, create: { userId: actor.id, founderType: "Founder", ventureStage: v.stage }, update: {} });
    await audit({ actor, action: "business.create", summary: `Registered business “${b.name}” (pending verification)`, targetType: "business", targetId: b.id }, tx);
    return b;
  });
  return b;
}

export async function updateBusiness(actorIn: Actor | null, id: string, input: unknown) {
  const actor = requireActor(actorIn);
  await ownBusiness(actor, id);
  const v = parse(businessSchema, input);
  const b = await prisma.business.update({ where: { id }, data: businessData(v) });
  await audit({ actor, action: "business.update", summary: `Updated business “${b.name}”`, targetType: "business", targetId: id });
  return b;
}

export async function setBusinessImage(actorIn: Actor | null, id: string, field: "logoKey" | "coverKey", key: string) {
  const actor = requireActor(actorIn);
  await ownBusiness(actor, id);
  await prisma.business.update({ where: { id }, data: { [field]: key } });
}

export async function deleteBusiness(actorIn: Actor | null, id: string) {
  const actor = requireActor(actorIn);
  const b = await ownBusiness(actor, id);
  await prisma.business.update({ where: { id }, data: { deletedAt: new Date(), isPublished: false } });
  await audit({ actor, action: "business.delete", summary: `Deleted business “${b.name}”`, targetType: "business", targetId: id });
}

export async function addTeamMember(actorIn: Actor | null, businessId: string, input: unknown) {
  const actor = requireActor(actorIn);
  await ownBusiness(actor, businessId);
  const v = parse(teamMemberSchema, input);
  const count = await prisma.businessTeamMember.count({ where: { businessId } });
  if (count >= 50) throw new AppError("Team size limit reached");
  return prisma.businessTeamMember.create({ data: { businessId, name: v.name, role: v.role, isFounder: v.isFounder, sortOrder: count } });
}

export async function removeTeamMember(actorIn: Actor | null, memberId: string) {
  const actor = requireActor(actorIn);
  const m = await prisma.businessTeamMember.findUniqueOrThrow({ where: { id: memberId } });
  await ownBusiness(actor, m.businessId);
  if (m.userId === actor.id) throw new AppError("You can't remove yourself as the owner");
  await prisma.businessTeamMember.delete({ where: { id: memberId } });
}

/** Upload a verification document to private storage and attach it to the open application. */
export async function uploadVerificationDocument(actorIn: Actor | null, businessId: string, docType: string, file: { name: string; data: Buffer }) {
  const actor = requireActor(actorIn);
  const b = await ownBusiness(actor, businessId);
  let app = await prisma.verificationApplication.findFirst({ where: { businessId, status: { in: ["PENDING", "MORE_INFO"] } }, orderBy: { createdAt: "desc" } });
  if (!app) {
    if (b.verificationStatus === "VERIFIED") throw new AppError("This business is already verified");
    app = await prisma.verificationApplication.create({ data: { subject: "BUSINESS", applicantId: actor.id, businessId, status: "PENDING" } });
    await prisma.business.update({ where: { id: businessId }, data: { verificationStatus: "PENDING" } });
  }
  const count = await prisma.verificationDocument.count({ where: { applicationId: app.id, deletedAt: null } });
  if (count >= 10) throw new AppError("Maximum 10 documents per application");
  const stored = await putFile({ data: file.data, visibility: "private", folder: "verification", allowed: DOC_TYPES, maxBytes: MAX_DOC_BYTES });
  await prisma.verificationDocument.create({
    data: { applicationId: app.id, docType: docType.slice(0, 80) || "Supporting document", storageKey: stored.key, fileName: file.name.replace(/[^\w.\- ]/g, "").slice(0, 120) || "document", mimeType: stored.mime, sizeBytes: stored.size },
  });
  // Re-submission after "more info required" moves it back into the queue.
  if (app.status === "MORE_INFO") {
    await prisma.verificationApplication.update({ where: { id: app.id }, data: { status: "PENDING" } });
    await prisma.business.update({ where: { id: businessId }, data: { verificationStatus: "PENDING" } });
  }
  await audit({ actor, action: "verification.document_upload", summary: `Uploaded ${docType} for “${b.name}”`, targetType: "verification", targetId: app.id });
}

// ───────── Admin ─────────

export async function verificationQueue(actor: Actor, status: VerificationStatus | "ALL" = "PENDING") {
  assertCan(actor, "verification.view");
  return prisma.verificationApplication.findMany({
    where: status === "ALL" ? {} : { status },
    orderBy: { createdAt: "asc" },
    include: {
      applicant: { select: { email: true, profile: { select: { fullName: true, slug: true } } } },
      business: { include: { category: true, district: true } },
      documents: { where: { deletedAt: null }, select: { id: true, docType: true, fileName: true, sizeBytes: true, mimeType: true, createdAt: true } },
    },
  });
}

export async function getVerificationDocument(actor: Actor, docId: string) {
  assertCan(actor, "verification.view");
  const d = await prisma.verificationDocument.findFirst({ where: { id: docId, deletedAt: null } });
  if (!d) throw new NotFoundError("Document");
  await audit({ actor, action: "verification.document_view", summary: `Viewed document ${d.fileName}`, targetType: "verification", targetId: d.applicationId });
  return d;
}

/** Step 7–11: admin decision → DB status → notification → public verified badge. */
export async function decideVerification(actor: Actor, applicationId: string, input: unknown) {
  assertCan(actor, "verification.decide");
  const v = parse(decisionSchema, input);
  if (v.decision !== "VERIFIED" && !v.reason) throw new AppError("Give the applicant a reason", 422, "validation_error", { reason: "Required for this decision" });
  const app = await prisma.verificationApplication.findUniqueOrThrow({ where: { id: applicationId }, include: { business: true } });
  if (app.status === "VERIFIED" || app.status === "REJECTED") throw new AppError("This application has already been decided");
  const purgeAfter = v.decision === "MORE_INFO" ? null : new Date(Date.now() + 90 * 86400_000);
  await prisma.$transaction(async (tx) => {
    await tx.verificationApplication.update({
      where: { id: applicationId },
      data: { status: v.decision, reviewerId: actor.id, reviewerNote: v.internalNote, decisionReason: v.reason, decidedAt: v.decision === "MORE_INFO" ? null : new Date() },
    });
    if (purgeAfter) await tx.verificationDocument.updateMany({ where: { applicationId }, data: { purgeAfter } });
    if (app.businessId) {
      await tx.business.update({
        where: { id: app.businessId },
        data: { verificationStatus: v.decision, verifiedAt: v.decision === "VERIFIED" ? new Date() : null },
      });
    }
    if (app.subject === "USER") await tx.profile.update({ where: { userId: app.applicantId }, data: { verificationStatus: v.decision } });
    await audit(
      { actor, action: "verification.decide", summary: `${v.decision === "VERIFIED" ? "Approved" : v.decision === "REJECTED" ? "Rejected" : "Requested more info for"} ${app.business?.name ?? "application"}`, targetType: "verification", targetId: applicationId, meta: { decision: v.decision, reason: v.reason ?? null } },
      tx,
    );
  });
  const label = app.business?.name ?? "your profile";
  const msg =
    v.decision === "VERIFIED"
      ? `${label} is now verified and shows the verified badge in the public directory.`
      : v.decision === "REJECTED"
        ? `${label} was not approved. Reason: ${v.reason}. You can update your details and resubmit.`
        : `The reviewer needs more information for ${label}: ${v.reason}`;
  await notify(app.applicantId, "application_status", v.decision === "VERIFIED" ? "Verification approved" : v.decision === "REJECTED" ? "Verification not approved" : "More information required", msg, "/dashboard/businesses");
}

export async function adminListBusinesses(actor: Actor, f: { q?: string; status?: string; page?: string | number }) {
  assertCan(actor, "verification.view");
  const where: Prisma.BusinessWhereInput = {
    deletedAt: null,
    ...(f.status ? { verificationStatus: f.status as VerificationStatus } : {}),
    ...(f.q ? { name: { contains: f.q, mode: "insensitive" } } : {}),
  };
  const page = Math.max(1, Number(f.page) || 1);
  const [items, total] = await Promise.all([
    prisma.business.findMany({ where, skip: (page - 1) * 25, take: 25, orderBy: { createdAt: "desc" }, include: { category: true, district: true, owner: { select: { email: true, profile: { select: { fullName: true } } } } } }),
    prisma.business.count({ where }),
  ]);
  return { items, total, page, pages: Math.max(1, Math.ceil(total / 25)) };
}

export async function adminSetBusinessFlag(actor: Actor, id: string, flag: "featured" | "suspended" | "removed", on: boolean, reason?: string) {
  assertCan(actor, "business.manage");
  const data: Prisma.BusinessUpdateInput =
    flag === "featured" ? { featured: on } : flag === "suspended" ? { suspendedAt: on ? new Date() : null } : { deletedAt: on ? new Date() : null, isPublished: !on };
  const b = await prisma.business.update({ where: { id }, data });
  await audit({ actor, action: `business.${flag}`, summary: `${on ? "" : "Un-"}${flag} “${b.name}”${reason ? ` — ${reason}` : ""}`, targetType: "business", targetId: id });
  if (flag !== "featured") await notify(b.ownerId, "application_status", on ? "Listing restricted" : "Listing restored", on ? `“${b.name}” has been ${flag} by a moderator.${reason ? " Reason: " + reason : ""}` : `“${b.name}” is visible again.`, "/dashboard/businesses");
}

export async function saveCategory(actor: Actor, id: string | null, name: string, active = true) {
  assertCan(actor, "business.manage");
  const clean = name.trim().slice(0, 80);
  if (clean.length < 2) throw new AppError("Name is required", 422, "validation_error", { name: "Required" });
  if (id) await prisma.businessCategory.update({ where: { id }, data: { name: clean, active } });
  else await prisma.businessCategory.create({ data: { name: clean, slug: slugify(clean), sortOrder: await prisma.businessCategory.count() } });
  await audit({ actor, action: "business.category_save", summary: `Saved business category “${clean}”` });
}
