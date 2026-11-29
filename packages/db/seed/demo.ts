/**
 * Fictional demo data taken from the original prototype. For staging, QA and end-to-end tests only.
 * Every demo account uses an @demo.ysb.invalid address and the password in DEMO_PASSWORD.
 */
import { hash } from "@node-rs/argon2";
import { prisma, Prisma, type BusinessStage, type EventMode, type EventType } from "../src";
import data from "./demo-data.json";

export const DEMO_PASSWORD = process.env.DEMO_PASSWORD ?? "DemoPass!2026";
const J = (v: unknown) => v as Prisma.InputJsonValue;
const slug = (s: string) => s.toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

type F = { id: string; slug: string; name: string; headline: string; bio: string; districtId: string; institution?: string; education?: string; founderType: string; skills: string[]; interests: string[]; languages: string[]; businessIds: string[]; achievements: string[]; verification: string; joined: string };
type B = { id: string; slug: string; name: string; tagline: string; description: string; category: string; industry: string; model: string; stage: string; districtId: string; founded: number; founderIds: string[]; team: { name: string; role: string }[]; products: string[]; targetMarket: string; achievements: string[]; verification: string; website?: string; featured?: boolean };
type M = { id: string; slug: string; name: string; title: string; org: string; expertise: string[]; industries: string[]; years: number; bio: string; topics: string[]; availability: string; preferredStages: string[]; districtId: string };
type I = { id: string; slug: string; name: string; type: string; districtId: string; website?: string; clubStatus: string };
type C = { id: string; slug: string; name: string; institutionId: string; facultyAdvisor: string };
type E = { id: string; slug: string; title: string; type: string; date: string; time: string; venue: string; districtId?: string; mode: string; organizer: string; capacity: number; deadline?: string; summary: string; agenda?: { time: string; title: string }[]; eligibility?: string; externalUrl?: string };
type O = { id: string; slug: string; title: string; org: string; type: string; description: string; eligibility: string; deadline?: string; location?: string };
type L = { id: string; slug: string; title: string; topic: string; format: string; minutes: number; level: string; summary: string };
type S = { id: string; slug: string; title: string; category: string; author: string; date: string; excerpt: string; body: string[] };
type N = { id: string; slug: string; title: string; date: string; category: string; excerpt: string };

const STAGE: Record<string, BusinessStage> = { idea: "IDEA", validation: "VALIDATION", pre_seed: "EARLY", seed: "EARLY", early: "EARLY", growth: "GROWTH", established: "ESTABLISHED" };
const VER = (v: string) => (v === "verified" ? "VERIFIED" : v === "under_review" || v === "pending" ? "PENDING" : "NOT_SUBMITTED") as "VERIFIED" | "PENDING" | "NOT_SUBMITTED";
const ETYPE: Record<string, EventType> = {
  "National Youth Startup Summit": "SUMMIT",
  "Founder Meet & Connect": "MEETUP",
  "Women Founder Meetup": "WOMEN_MEETUP",
  "Campus Startup Day": "CAMPUS_DAY",
  "Pitch Competition": "PITCH",
  "Investor Connect": "INVESTOR_CONNECT",
  Bootcamp: "BOOTCAMP",
  "Online Webinar": "WEBINAR",
  "Business Expo": "EXPO",
  "Startup Market": "STARTUP_MARKET",
};
const EMODE: Record<string, EventMode> = { Hybrid: "HYBRID", "In person": "IN_PERSON", Online: "ONLINE" };
const ITYPE: Record<string, "UNIVERSITY" | "COLLEGE" | "SCHOOL" | "POLYTECHNIC"> = { University: "UNIVERSITY", College: "COLLEGE", School: "SCHOOL", Polytechnic: "POLYTECHNIC" };

async function user(email: string, name: string, opts: { roles?: string[]; districtId?: string; profile?: Partial<Prisma.ProfileCreateWithoutUserInput>; primaryRole?: string } = {}) {
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) return existing;
  const roles = await prisma.role.findMany({ where: { key: { in: opts.roles ?? [] } } });
  const d = opts.districtId ? await prisma.district.findUnique({ where: { id: opts.districtId } }) : null;
  const pSlug = slug(name);
  return prisma.user.create({
    data: {
      email,
      passwordHash: await hash(DEMO_PASSWORD, { memoryCost: 19456, timeCost: 2, parallelism: 1 }),
      status: "ACTIVE",
      emailVerifiedAt: new Date(),
      profile: {
        create: {
          slug: (await prisma.profile.findUnique({ where: { slug: pSlug } })) ? `${pSlug}-${Date.now().toString(36)}` : pSlug,
          fullName: name,
          ...(d ? { district: { connect: { id: d.id } } } : {}),
          divisionId: d?.divisionId,
          visibility: "PUBLIC",
          primaryRole: opts.primaryRole ?? opts.roles?.[0] ?? "founder",
          dateOfBirth: new Date("1999-05-01"),
          onboardedAt: new Date(),
          ...opts.profile,
        },
      },
      notificationPref: { create: {} },
      roles: { create: roles.map((r) => ({ roleId: r.id })) },
    },
  });
}

export async function seedDemo() {
  const d = data as unknown as { qa: F[]; Ja: B[]; Ya: M[]; Xa: I[]; Za: C[]; Qa: E[]; $a: O[]; eo: L[]; to: S[]; no: N[] };
  const cats = await prisma.businessCategory.findMany();
  const catId = (name: string) => (cats.find((c) => c.name === name) ?? cats.find((c) => c.name === "Other")!).id;

  // Institutions
  const inst: Record<string, string> = {};
  for (const i of d.Xa) {
    const row = await prisma.institution.upsert({ where: { slug: i.slug }, create: { slug: i.slug, name: i.name, type: ITYPE[i.type] ?? "OTHER", districtId: i.districtId, website: i.website, verified: i.clubStatus === "active" }, update: {} });
    inst[i.id] = row.id;
  }

  // Founders
  const founderUser: Record<string, string> = {};
  for (const [idx, f] of d.qa.entries()) {
    const u = await user(`${f.slug}@demo.ysb.invalid`, f.name, {
      roles: ["founder"],
      districtId: f.districtId,
      profile: {
        headline: f.headline,
        bio: f.bio,
        education: f.education,
        skills: f.skills,
        interests: f.interests,
        languages: f.languages,
        verificationStatus: VER(f.verification),
        institution: f.institution ? { connect: { id: Object.entries(inst).find(([k]) => d.Xa.find((x) => x.id === k)?.name === f.institution)?.[1] ?? "none" } } : undefined,
      },
    }).catch(async () => user(`${f.slug}@demo.ysb.invalid`, f.name, { roles: ["founder"], districtId: f.districtId, profile: { headline: f.headline, bio: f.bio, skills: f.skills, interests: f.interests, languages: f.languages, verificationStatus: VER(f.verification) } }));
    founderUser[f.id] = u.id;
    await prisma.founder.upsert({
      where: { userId: u.id },
      create: { userId: u.id, founderType: f.founderType, achievements: f.achievements, featured: [0, 3, 10, 12].includes(idx), openToCofounder: idx % 3 === 0, availability: idx % 4 === 3 ? "limited" : "open" },
      update: {},
    });
  }

  // Businesses
  for (const b of d.Ja) {
    if (await prisma.business.findUnique({ where: { slug: b.slug } })) continue;
    const ownerId = founderUser[b.founderIds[0]];
    const ver = VER(b.verification);
    const biz = await prisma.business.create({
      data: {
        slug: b.slug,
        name: b.name,
        tagline: b.tagline,
        description: b.description,
        categoryId: catId(b.category),
        industry: b.industry,
        businessModel: b.model,
        products: b.products,
        targetMarket: b.targetMarket,
        foundedYear: b.founded,
        website: b.website ? `https://${b.website}` : null,
        stage: STAGE[b.stage] ?? "EARLY",
        districtId: b.districtId,
        achievements: b.achievements,
        ownerId,
        verificationStatus: ver,
        verifiedAt: ver === "VERIFIED" ? new Date() : null,
        featured: !!b.featured,
        investorVisible: ver === "VERIFIED",
        team: {
          create: [
            ...b.founderIds.map((fid, i) => ({ userId: founderUser[fid], name: d.qa.find((x) => x.id === fid)!.name, role: i === 0 ? "Founder & CEO" : "Co-founder", isFounder: true, sortOrder: i })),
            ...b.team.map((t, i) => ({ name: t.name, role: t.role, sortOrder: 10 + i })),
          ],
        },
      },
    });
    if (ver !== "NOT_SUBMITTED") await prisma.verificationApplication.create({ data: { subject: "BUSINESS", applicantId: ownerId, businessId: biz.id, status: ver, decidedAt: ver === "VERIFIED" ? new Date() : null } });
    for (const fid of b.founderIds) await prisma.founder.update({ where: { userId: founderUser[fid] }, data: { ventureStage: STAGE[b.stage] ?? "EARLY" } });
  }

  // Mentors
  for (const [i, m] of d.Ya.entries()) {
    const u = await user(`${m.slug}@demo.ysb.invalid`, m.name, { roles: ["mentor"], districtId: m.districtId, profile: { headline: `${m.title}, ${m.org}`, bio: m.bio, skills: m.topics, languages: ["Bangla", "English"] } });
    await prisma.mentor.upsert({
      where: { userId: u.id },
      create: { userId: u.id, title: m.title, organisation: m.org, expertise: m.expertise, sectors: m.industries, preferredStages: [...new Set(m.preferredStages.map((s) => STAGE[s] ?? "EARLY"))], yearsExperience: m.years, availability: m.availability === "unavailable" ? "closed" : m.availability, approvalStatus: "APPROVED", featured: i < 3 },
      update: {},
    });
  }

  // Clubs
  for (const c of d.Za) {
    if (await prisma.club.findUnique({ where: { slug: c.slug } })) continue;
    await prisma.club.create({ data: { slug: c.slug, name: c.name, institutionId: inst[c.institutionId], status: "ACTIVE", facultyAdvisorName: c.facultyAdvisor } });
  }
  // Pending campus applications for institutions marked "pending" in the prototype
  const organiser = founderUser["f13"];
  for (const i of d.Xa.filter((x) => x.clubStatus === "pending")) {
    if (await prisma.campusApplication.findFirst({ where: { institutionId: inst[i.id] } })) continue;
    await prisma.campusApplication.create({
      data: { institutionId: inst[i.id], institutionName: i.name, institutionType: ITYPE[i.type] ?? "OTHER", districtId: i.districtId, clubName: `${i.name.split(" ")[0]} Entrepreneurs Club`, organiserId: organiser, organiserName: "Tasnim Ferdous", facultyAdvisorName: "To be confirmed", facultyAdvisorEmail: "advisor@demo.ysb.invalid", safeguardingLeadName: i.type === "School" ? "Head teacher (demo)" : null, proposedActivities: "Monthly Startup Market, idea workshops and a pitch night each semester.", institutionalApproval: true },
    });
  }

  // Role demo accounts (one per dashboard + staff roles)
  const firstClub = await prisma.club.findFirstOrThrow({ orderBy: { createdAt: "asc" }, include: { institution: true } });
  const student = await user("student@demo.ysb.invalid", "Demo Student", { roles: ["student"], districtId: firstClub.institution.districtId, primaryRole: "student" });
  const exec = await user("club.exec@demo.ysb.invalid", "Sadia Afrin", { roles: [], districtId: firstClub.institution.districtId, primaryRole: "student" });
  const faculty = await user("faculty@demo.ysb.invalid", "Prof. Mizanur Rahman", { roles: [], districtId: firstClub.institution.districtId, primaryRole: "faculty" });
  const amb = await user("ambassador@demo.ysb.invalid", "Demo Ambassador", { roles: [], districtId: firstClub.institution.districtId, primaryRole: "student" });
  const dc = await user("district.coord@demo.ysb.invalid", "Demo District Coordinator", { roles: [], districtId: firstClub.institution.districtId, primaryRole: "coordinator" });
  const vc = await user("division.coord@demo.ysb.invalid", "Demo Division Coordinator", { roles: [], districtId: firstClub.institution.districtId, primaryRole: "coordinator" });
  const jury = await user("jury@demo.ysb.invalid", "Demo Jury Member", { roles: ["jury_member"], primaryRole: "jury" });
  const investor = await user("investor@demo.ysb.invalid", "Demo Angel Investor", { roles: ["investor"], primaryRole: "investor" });
  for (const [email, role] of [
    ["content@demo.ysb.invalid", "content_manager"],
    ["programmes@demo.ysb.invalid", "programme_manager"],
    ["membership@demo.ysb.invalid", "membership_manager"],
    ["campus.manager@demo.ysb.invalid", "campus_manager"],
    ["mentor.manager@demo.ysb.invalid", "mentor_manager"],
    ["awards@demo.ysb.invalid", "awards_manager"],
    ["moderator@demo.ysb.invalid", "moderator"],
    ["analyst@demo.ysb.invalid", "report_analyst"],
    ["webadmin@demo.ysb.invalid", "website_admin"],
    ["editor@demo.ysb.invalid", "editor"],
    ["reviewer@demo.ysb.invalid", "reviewer"],
    ["media@demo.ysb.invalid", "media_manager"],
  ])
    await user(email, `Demo ${role.replace(/_/g, " ")}`, { roles: [role], primaryRole: "staff", profile: { visibility: "PRIVATE", showInDirectory: false } });

  const roleId = async (k: string) => (await prisma.role.findUniqueOrThrow({ where: { key: k } })).id;
  const grant = async (userId: string, key: string, scope: { clubId?: string; districtId?: string; divisionId?: string } = {}) => {
    const rid = await roleId(key);
    if (!(await prisma.userRole.findFirst({ where: { userId, roleId: rid, ...scope } }))) await prisma.userRole.create({ data: { userId, roleId: rid, ...scope } });
  };
  for (const [u, status] of [[student.id, "APPROVED"], [exec.id, "APPROVED"], [amb.id, "APPROVED"]] as const)
    await prisma.clubMember.upsert({ where: { clubId_userId: { clubId: firstClub.id, userId: u } }, create: { clubId: firstClub.id, userId: u, status, joinedAt: new Date() }, update: {} });
  const execMember = await prisma.clubMember.findUniqueOrThrow({ where: { clubId_userId: { clubId: firstClub.id, userId: exec.id } } });
  await prisma.clubExecutiveMember.upsert({ where: { clubMemberId: execMember.id }, create: { clubId: firstClub.id, clubMemberId: execMember.id, position: "President", approved: true }, update: {} });
  await grant(exec.id, "club_executive", { clubId: firstClub.id });
  await prisma.club.update({ where: { id: firstClub.id }, data: { facultyAdvisorId: faculty.id } });
  await grant(faculty.id, "faculty_advisor", { clubId: firstClub.id });
  await prisma.campusAmbassador.upsert({ where: { userId_clubId: { userId: amb.id, clubId: firstClub.id } }, create: { userId: amb.id, clubId: firstClub.id, districtId: firstClub.institution.districtId }, update: {} });
  await grant(amb.id, "campus_ambassador", { clubId: firstClub.id });
  await prisma.districtCoordinator.upsert({ where: { userId_districtId: { userId: dc.id, districtId: firstClub.institution.districtId } }, create: { userId: dc.id, districtId: firstClub.institution.districtId }, update: {} });
  await grant(dc.id, "district_coordinator", { districtId: firstClub.institution.districtId });
  const div = (await prisma.district.findUniqueOrThrow({ where: { id: firstClub.institution.districtId } })).divisionId;
  await prisma.divisionalCoordinator.upsert({ where: { userId_divisionId: { userId: vc.id, divisionId: div } }, create: { userId: vc.id, divisionId: div }, update: {} });
  await grant(vc.id, "divisional_coordinator", { divisionId: div });
  await prisma.juryMember.upsert({ where: { userId: jury.id }, create: { userId: jury.id, expertise: "Technology, social impact" }, update: {} });
  await prisma.investor.upsert({ where: { userId: investor.id }, create: { userId: investor.id, firmName: "Demo Angels Network", investorType: "Angel", sectors: ["Agriculture", "Financial Technology"], stages: ["EARLY", "GROWTH"], thesis: "Early-stage ventures outside Dhaka.", approvalStatus: "APPROVED" }, update: {} });

  // Events
  for (const e of d.Qa) {
    if (await prisma.event.findUnique({ where: { slug: e.slug } })) continue;
    const tm = /(\d{1,2})(?::(\d{2}))?\s*(AM|PM)?/i.exec(e.time ?? "") ;
    let hh = tm ? Number(tm[1]) : 10;
    if (tm?.[3]?.toUpperCase() === "PM" && hh < 12) hh += 12;
    const startsAt = new Date(`${e.date}T${String(hh).padStart(2, "0")}:${tm?.[2] ?? "00"}:00+06:00`);
    await prisma.event.create({
      data: {
        slug: e.slug,
        title: e.title,
        summary: e.summary,
        description: `${e.summary}\n\n**Time:** ${e.time}${e.agenda?.length ? "\n\n### Agenda\n" + e.agenda.map((a) => `- **${a.time}** — ${a.title}`).join("\n") : ""}${e.eligibility ? `\n\n### Who can attend\n${e.eligibility}` : ""}`,
        type: ETYPE[e.type] ?? "OTHER",
        mode: EMODE[e.mode] ?? "IN_PERSON",
        startsAt,
        registrationDeadline: e.deadline ? new Date(`${e.deadline}T23:59:00+06:00`) : null,
        venue: e.venue,
        districtId: e.districtId ?? null,
        organizer: e.organizer,
        capacity: e.capacity,
        status: "PUBLISHED",
        featured: e.id === "e1",
        certificateEnabled: true,
      },
    });
  }

  for (const o of d.$a) {
    if (await prisma.opportunity.findUnique({ where: { slug: o.slug } })) continue;
    await prisma.opportunity.create({ data: { slug: o.slug, title: o.title, organiser: o.org, type: ["Grant", "Fellowship", "Accelerator", "Competition", "Programme", "Scholarship"].includes(o.type) ? o.type : o.type === "Incubation" ? "Accelerator" : "Programme", summary: o.description, description: `${o.description}${o.location ? `\n\n**Location:** ${o.location}` : ""}`, eligibility: o.eligibility, deadline: o.deadline ? new Date(`${o.deadline}T23:59:00+06:00`) : null, status: "PUBLISHED" } });
  }

  // Learning
  const path = await prisma.learningPath.upsert({ where: { slug: "first-time-founder" }, create: { slug: "first-time-founder", title: "First-time founder", summary: "From idea to first customers.", status: "PUBLISHED" }, update: {} });
  const lessons7 = ["Why validation matters", "Writing your assumptions", "Finding people to interview", "Running a customer interview", "Smoke tests and landing pages", "Reading the signals", "Go, pivot or stop"];
  for (const l of d.eo) {
    if (await prisma.course.findUnique({ where: { slug: l.slug } })) continue;
    const titles = l.slug === "idea-validation-in-7-days" ? lessons7 : [l.title];
    await prisma.course.create({
      data: {
        slug: l.slug,
        title: l.title,
        summary: l.summary,
        level: l.level,
        format: l.format,
        durationMin: l.minutes,
        status: "PUBLISHED",
        pathId: l.level === "Beginner" ? path.id : null,
        lessons: { create: titles.map((t, i) => ({ title: t, body: `${l.summary}\n\n(Lesson content to be written by the Learning team.)`, sortOrder: i, durationMin: Math.max(5, Math.round(l.minutes / titles.length)) })) },
      },
    });
  }

  for (const s of d.to) {
    if (await prisma.story.findUnique({ where: { slug: s.slug } })) continue;
    await prisma.story.create({ data: { slug: s.slug, title: s.title, excerpt: s.excerpt, body: s.body.join("\n\n"), category: s.category, authorName: s.author, status: "PUBLISHED", publishedAt: new Date(s.date), featured: s.id === "s1" } });
  }
  for (const n of d.no) {
    if (await prisma.newsArticle.findUnique({ where: { slug: n.slug } })) continue;
    await prisma.newsArticle.create({ data: { slug: n.slug, title: n.title, excerpt: n.excerpt, body: n.excerpt, category: n.category, authorName: "YSB Communications (demo)", status: "PUBLISHED", publishedAt: new Date(n.date) } });
  }

  // CMS modules (fictional, clearly marked; staging only)
  if (!(await prisma.faq.count())) {
    const faqs: [string, string, string][] = [
      ["Is YSB membership free?", "Yes. Joining Youth Startup Bangladesh and using the platform is free for young people.", "Membership"],
      ["Can school students join?", "Yes, with a parent or guardian's consent. Members under 18 are private by default and never appear in public search.", "Membership"],
      ["How do I start a club on my campus?", "A student organiser and a faculty advisor apply together from the [Campus Network](/campus/apply) page. District coordinators review every application.", "Campus clubs"],
      ["What does the verified badge mean?", "An authorised YSB administrator reviewed the venture's documents. It does not certify financial performance. See [Verification & trust](/trust).", "Startups"],
    ];
    await prisma.faq.createMany({ data: faqs.map(([question, answer, category], i) => ({ question, answer, category, sortOrder: i, status: "PUBLISHED" as const })) });
  }
  if (!(await prisma.testimonial.count())) {
    const t: [string, string, string][] = [
      ["The mentor I met through YSB helped us price our first season of solar plans. We cut defaults in half. (demo)", "Sumaiya Khatun", "Founder, SolarGhor (demo)"],
      ["Our club ran its first Startup Market in four weeks, with the templates and the district coordinator's help. (demo)", "Sadia Afrin", "Club executive (demo)"],
      ["I come back every month because the founders are serious and the questions are specific. (demo)", "Dr. Farhana Rahman", "Mentor (demo)"],
    ];
    await prisma.testimonial.createMany({ data: t.map(([quote, name, role], i) => ({ quote, name, role, consent: true, sortOrder: i, status: "PUBLISHED" as const })) });
  }
  if (!(await prisma.partner.count())) {
    const p: [string, string][] = [["Demo University Consortium", "Academic partner"], ["Demo Development Foundation", "Development partner"], ["Demo Bank PLC", "Corporate supporter"], ["Demo Tech Hub", "Ecosystem partner"], ["Demo Media House", "Media partner"]];
    await prisma.partner.createMany({ data: p.map(([name, category], i) => ({ name: `${name} (demo)`, category, sortOrder: i, status: "PUBLISHED" as const })) });
  }

  await prisma.announcement.create({ data: { message: "Nominations for the National Youth Startup Awards 2027 are open until 15 January.", linkLabel: "Nominate", linkHref: "/awards", tone: "info", status: "PUBLISHED" } }).catch(() => undefined);
  await prisma.websiteSetting.upsert({ where: { key: "security" }, create: { key: "security", value: J({ requireAdmin2fa: false }) }, update: {} });
  console.log(`Demo accounts use password: ${DEMO_PASSWORD}`);
}
