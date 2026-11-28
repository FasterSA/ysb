import { prisma, Prisma, type BusinessStage } from "@ysb/db";
import type { Actor } from "../rbac";
import { paginate, toPage } from "../util";

/**
 * Public directories. Privacy rules applied here (server-side):
 *  - Minors never appear in public search, and private profiles never appear.
 *  - MEMBERS-visibility profiles appear only to logged-in members.
 *  - Email / phone / date of birth are never selected for directory output.
 */
function profileVisibilityWhere(viewer: Actor | null): Prisma.ProfileWhereInput {
  return {
    isMinor: false,
    showInDirectory: true,
    visibility: viewer ? { in: ["PUBLIC", "MEMBERS"] } : "PUBLIC",
    user: { status: "ACTIVE", deletedAt: null },
  };
}

const publicProfileSelect = {
  id: true,
  userId: true,
  slug: true,
  fullName: true,
  headline: true,
  photoKey: true,
  districtId: true,
  divisionId: true,
  district: { select: { name: true, division: { select: { name: true } } } },
  skills: true,
  interests: true,
  languages: true,
  verificationStatus: true,
  primaryRole: true,
} satisfies Prisma.ProfileSelect;

export type FounderFilters = {
  q?: string;
  division?: string;
  district?: string;
  founderType?: string;
  stage?: string;
  industry?: string;
  availability?: string;
  verified?: string;
  cofounder?: string;
  sort?: string;
  page?: string | number;
};

export async function searchFounders(viewer: Actor | null, f: FounderFilters) {
  const { skip, take, page, pageSize } = paginate(f.page, 24);
  const where: Prisma.ProfileWhereInput = {
    ...profileVisibilityWhere(viewer),
    user: { status: "ACTIVE", deletedAt: null, founder: { isNot: null, ...(f.founderType ? { is: { founderType: f.founderType } } : {}) } },
    ...(f.division ? { divisionId: f.division } : {}),
    ...(f.district ? { districtId: f.district } : {}),
    ...(f.verified === "1" ? { verificationStatus: "VERIFIED" } : {}),
  };
  const founderWhere: Prisma.FounderWhereInput = {
    ...(f.founderType ? { founderType: f.founderType } : {}),
    ...(f.stage ? { ventureStage: f.stage as BusinessStage } : {}),
    ...(f.availability ? { availability: f.availability } : {}),
    ...(f.cofounder === "1" ? { openToCofounder: true } : {}),
  };
  where.user = { status: "ACTIVE", deletedAt: null, founder: { is: founderWhere } };
  if (f.industry) (where.user as Prisma.UserWhereInput).businessesOwned = { some: { category: { slug: f.industry }, deletedAt: null } };
  if (f.q) {
    const q = f.q.trim().slice(0, 80);
    where.OR = [
      { fullName: { contains: q, mode: "insensitive" } },
      { headline: { contains: q, mode: "insensitive" } },
      { skills: { has: q } },
      { district: { name: { contains: q, mode: "insensitive" } } },
    ];
  }
  const orderBy: Prisma.ProfileOrderByWithRelationInput[] =
    f.sort === "name" ? [{ fullName: "asc" }] : f.sort === "newest" ? [{ createdAt: "desc" }] : [{ verificationStatus: "desc" }, { updatedAt: "desc" }];
  const [items, total] = await Promise.all([
    prisma.profile.findMany({
      where,
      orderBy,
      skip,
      take,
      select: { ...publicProfileSelect, user: { select: { founder: true, businessesOwned: { where: { deletedAt: null, isPublished: true }, select: { name: true, slug: true }, take: 2 } } } },
    }),
    prisma.profile.count({ where }),
  ]);
  return toPage(items, total, page, pageSize);
}

export async function getPublicProfile(viewer: Actor | null, slug: string) {
  const p = await prisma.profile.findUnique({
    where: { slug },
    select: {
      ...publicProfileSelect,
      bio: true,
      education: true,
      website: true,
      linkedin: true,
      visibility: true,
      isMinor: true,
      showInDirectory: true,
      showConnections: true,
      institution: { select: { name: true, slug: true } },
      user: {
        select: {
          id: true,
          status: true,
          founder: true,
          mentor: true,
          businessesOwned: { where: { deletedAt: null, isPublished: true, suspendedAt: null }, include: { category: true } },
          _count: { select: { followers: true, following: true } },
        },
      },
    },
  });
  if (!p || p.user.status !== "ACTIVE") return null;
  const isSelf = viewer?.id === p.userId;
  const staff = viewer?.permissions.has("members.view");
  if (!isSelf && !staff) {
    if (p.isMinor || p.visibility === "PRIVATE") return null;
    if (p.visibility === "MEMBERS" && !viewer) return { restricted: true as const, fullName: p.fullName, slug: p.slug };
  }
  let relation: { following: boolean; connection: string | null } = { following: false, connection: null };
  if (viewer && !isSelf) {
    const [f, c] = await Promise.all([
      prisma.follow.findUnique({ where: { followerId_targetId: { followerId: viewer.id, targetId: p.userId } } }),
      prisma.connection.findFirst({ where: { OR: [{ requesterId: viewer.id, addresseeId: p.userId }, { requesterId: p.userId, addresseeId: viewer.id }] } }),
    ]);
    relation = { following: !!f, connection: c ? (c.status === "PENDING" && c.requesterId === viewer.id ? "sent" : c.status === "PENDING" ? "received" : c.status) : null };
  }
  return { restricted: false as const, profile: p, isSelf, relation };
}

export type StartupFilters = { q?: string; category?: string; stage?: string; division?: string; district?: string; verified?: string; sort?: string; page?: string | number };

export async function searchStartups(f: StartupFilters) {
  const { skip, take, page, pageSize } = paginate(f.page, 24);
  const where: Prisma.BusinessWhereInput = {
    deletedAt: null,
    isPublished: true,
    suspendedAt: null,
    verificationStatus: f.verified === "1" ? "VERIFIED" : { in: ["VERIFIED", "PENDING", "MORE_INFO"] },
    owner: { status: "ACTIVE", profile: { isMinor: false } },
    ...(f.category ? { category: { slug: f.category } } : {}),
    ...(f.stage ? { stage: f.stage as BusinessStage } : {}),
    ...(f.district ? { districtId: f.district } : {}),
    ...(f.division ? { district: { divisionId: f.division } } : {}),
  };
  if (f.q) {
    const q = f.q.trim().slice(0, 80);
    where.OR = [
      { name: { contains: q, mode: "insensitive" } },
      { tagline: { contains: q, mode: "insensitive" } },
      { description: { contains: q, mode: "insensitive" } },
      { industry: { contains: q, mode: "insensitive" } },
    ];
  }
  const orderBy: Prisma.BusinessOrderByWithRelationInput[] =
    f.sort === "name" ? [{ name: "asc" }] : f.sort === "newest" ? [{ createdAt: "desc" }] : f.sort === "founded" ? [{ foundedYear: "desc" }] : [{ featured: "desc" }, { verificationStatus: "desc" }, { updatedAt: "desc" }];
  const [items, total] = await Promise.all([
    prisma.business.findMany({ where, orderBy, skip, take, include: { category: true, district: { include: { division: true } } } }),
    prisma.business.count({ where }),
  ]);
  return toPage(items, total, page, pageSize);
}

export async function getPublicBusiness(slug: string, viewer: Actor | null) {
  const b = await prisma.business.findFirst({
    where: { slug, deletedAt: null },
    include: {
      category: true,
      district: { include: { division: true } },
      team: { orderBy: { sortOrder: "asc" }, include: { user: { select: { profile: { select: { slug: true, isMinor: true, visibility: true } } } } } },
      owner: { select: { id: true, profile: { select: { fullName: true, slug: true, isMinor: true, visibility: true } } } },
      nominations: { where: { status: { in: ["FINALIST", "WINNER", "SHORTLISTED"] } }, include: { category: { include: { programme: true } } } },
    },
  });
  if (!b) return null;
  const isOwner = viewer?.id === b.ownerId;
  const staff = viewer?.permissions.has("business.manage") || viewer?.permissions.has("verification.view");
  if (!isOwner && !staff && (!b.isPublished || b.suspendedAt || b.owner.profile?.isMinor)) return null;
  return { business: b, isOwner };
}

export async function searchMentors(f: { q?: string; expertise?: string; stage?: string; availability?: string; page?: string | number }) {
  const { skip, take, page, pageSize } = paginate(f.page, 24);
  const where: Prisma.MentorWhereInput = {
    approvalStatus: "APPROVED",
    user: { status: "ACTIVE", deletedAt: null },
    ...(f.availability ? { availability: f.availability } : {}),
    ...(f.stage ? { preferredStages: { has: f.stage as BusinessStage } } : {}),
    ...(f.expertise ? { OR: [{ expertise: { has: f.expertise } }, { sectors: { has: f.expertise } }] } : {}),
  };
  if (f.q) {
    const q = f.q.trim().slice(0, 80);
    where.AND = [{ OR: [{ title: { contains: q, mode: "insensitive" } }, { organisation: { contains: q, mode: "insensitive" } }, { user: { profile: { fullName: { contains: q, mode: "insensitive" } } } }, { expertise: { has: q } }] }];
  }
  const [items, total] = await Promise.all([
    prisma.mentor.findMany({
      where,
      skip,
      take,
      orderBy: [{ featured: "desc" }, { availability: "asc" }, { yearsExperience: "desc" }],
      include: { user: { select: { profile: { select: { fullName: true, slug: true, photoKey: true, headline: true, bio: true, district: { select: { name: true } } } } } } },
    }),
    prisma.mentor.count({ where }),
  ]);
  return toPage(items, total, page, pageSize);
}

/** Investor directory — visible to logged-in members only; contact details are never exposed. */
export async function searchInvestors(viewer: Actor | null, f: { sector?: string; stage?: string; page?: string | number }) {
  if (!viewer) return toPage([], 0, 1, 24);
  const { skip, take, page, pageSize } = paginate(f.page, 24);
  const where: Prisma.InvestorWhereInput = {
    approvalStatus: "APPROVED",
    user: { status: "ACTIVE" },
    ...(f.sector ? { sectors: { has: f.sector } } : {}),
    ...(f.stage ? { stages: { has: f.stage as BusinessStage } } : {}),
  };
  const [items, total] = await Promise.all([
    prisma.investor.findMany({ where, skip, take, select: { id: true, firmName: true, investorType: true, sectors: true, stages: true, thesis: true, ticketMinBdt: true, ticketMaxBdt: true, user: { select: { profile: { select: { fullName: true, slug: true, photoKey: true } } } } } }),
    prisma.investor.count({ where }),
  ]);
  return toPage(items, total, page, pageSize);
}

export async function searchInstitutions(f: { q?: string; division?: string; district?: string; type?: string; clubStatus?: string; page?: string | number }) {
  const { skip, take, page, pageSize } = paginate(f.page, 30);
  const where: Prisma.InstitutionWhereInput = {
    ...(f.district ? { districtId: f.district } : {}),
    ...(f.division ? { district: { divisionId: f.division } } : {}),
    ...(f.type ? { type: f.type as Prisma.EnumInstitutionTypeFilter["equals"] } : {}),
    ...(f.q ? { name: { contains: f.q.trim().slice(0, 80), mode: "insensitive" } } : {}),
    ...(f.clubStatus === "active" ? { clubs: { some: { status: "ACTIVE" } } } : f.clubStatus === "review" ? { applications: { some: { status: "PENDING" } }, clubs: { none: { status: "ACTIVE" } } } : f.clubStatus === "none" ? { clubs: { none: {} }, applications: { none: { status: "PENDING" } } } : {}),
  };
  const [items, total] = await Promise.all([
    prisma.institution.findMany({
      where,
      skip,
      take,
      orderBy: { name: "asc" },
      include: {
        district: { include: { division: true } },
        clubs: { where: { status: "ACTIVE" }, include: { _count: { select: { members: { where: { status: "APPROVED" } } } } } },
        applications: { where: { status: "PENDING" }, select: { id: true } },
      },
    }),
    prisma.institution.count({ where }),
  ]);
  return toPage(items, total, page, pageSize);
}

export async function getInstitution(slug: string) {
  return prisma.institution.findUnique({
    where: { slug },
    include: {
      district: { include: { division: true } },
      clubs: {
        include: {
          executives: { where: { approved: true }, include: { member: { include: { user: { select: { profile: { select: { fullName: true, isMinor: true, slug: true } } } } } } } },
          markets: { orderBy: { date: "desc" }, take: 5, include: { _count: { select: { stalls: { where: { status: "APPROVED" } } } } } },
          _count: { select: { members: { where: { status: "APPROVED" } } } },
        },
      },
      applications: { where: { status: "PENDING" }, select: { id: true } },
    },
  });
}

/** Site-wide search used by the header search dialog and /search page. */
export async function globalSearch(viewer: Actor | null, q: string) {
  const term = q.trim().slice(0, 80);
  if (term.length < 2) return { founders: [], startups: [], mentors: [], events: [], opportunities: [], stories: [] };
  const ci = { contains: term, mode: "insensitive" as const };
  const [founders, startups, mentors, events, opportunities, stories] = await Promise.all([
    prisma.profile.findMany({ where: { ...profileVisibilityWhere(viewer), OR: [{ fullName: ci }, { headline: ci }, { district: { name: ci } }] }, take: 6, select: { slug: true, fullName: true, headline: true } }),
    prisma.business.findMany({ where: { deletedAt: null, isPublished: true, suspendedAt: null, owner: { profile: { isMinor: false } }, OR: [{ name: ci }, { tagline: ci }, { industry: ci }, { district: { name: ci } }] }, take: 6, select: { slug: true, name: true, tagline: true } }),
    prisma.mentor.findMany({ where: { approvalStatus: "APPROVED", OR: [{ title: ci }, { user: { profile: { fullName: ci } } }] }, take: 6, select: { title: true, user: { select: { profile: { select: { fullName: true, slug: true } } } } } }),
    prisma.event.findMany({ where: { status: "PUBLISHED", deletedAt: null, OR: [{ title: ci }, { venue: ci }] }, take: 6, select: { slug: true, title: true, startsAt: true } }),
    prisma.opportunity.findMany({ where: { status: "PUBLISHED", deletedAt: null, OR: [{ title: ci }, { organiser: ci }] }, take: 6, select: { slug: true, title: true, organiser: true } }),
    prisma.story.findMany({ where: { publishedAt: { not: null }, status: { not: "ARCHIVED" }, deletedAt: null, title: ci }, take: 6, select: { slug: true, title: true } }),
  ]);
  return { founders, startups, mentors, events, opportunities, stories };
}

/** Live counts for CMS "stats" sections (no fake numbers). */
export async function liveStats() {
  const [members, founders, businesses, verifiedBusinesses, districtRows, clubs, institutions, mentors, events] = await Promise.all([
    prisma.user.count({ where: { status: "ACTIVE", deletedAt: null } }),
    prisma.founder.count({ where: { user: { status: "ACTIVE" } } }),
    prisma.business.count({ where: { deletedAt: null, isPublished: true } }),
    prisma.business.count({ where: { deletedAt: null, verificationStatus: "VERIFIED" } }),
    prisma.profile.groupBy({ by: ["districtId"], where: { districtId: { not: null }, user: { status: "ACTIVE" } } }),
    prisma.club.count({ where: { status: "ACTIVE" } }),
    prisma.institution.count(),
    prisma.mentor.count({ where: { approvalStatus: "APPROVED" } }),
    prisma.event.count({ where: { status: "PUBLISHED", startsAt: { lt: new Date() } } }),
  ]);
  return { members, founders, businesses, verifiedBusinesses, districts: districtRows.length, clubs, institutions, mentors, events };
}
