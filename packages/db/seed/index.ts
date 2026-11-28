/**
 * Seed script.
 *   npm run db:seed        → reference data + CMS content + first Super Admin (safe for production, idempotent)
 *   npm run db:seed:demo   → additionally loads the prototype's fictional demo records (staging/testing only)
 */
import "dotenv/config";
import { randomBytes } from "node:crypto";
import { hash } from "@node-rs/argon2";
import { prisma, Prisma } from "../src";
import { PERMISSIONS, SYSTEM_ROLES } from "../../core/src/permissions";
import districts from "./districts.json";
import { seedDemo } from "./demo";

const DIVISIONS = [
  ["dhaka", "Dhaka", "ঢাকা"],
  ["chattogram", "Chattogram", "চট্টগ্রাম"],
  ["rajshahi", "Rajshahi", "রাজশাহী"],
  ["khulna", "Khulna", "খুলনা"],
  ["barishal", "Barishal", "বরিশাল"],
  ["sylhet", "Sylhet", "সিলেট"],
  ["rangpur", "Rangpur", "রংপুর"],
  ["mymensingh", "Mymensingh", "ময়মনসিংহ"],
];

export const CATEGORIES = [
  "Agriculture",
  "Artificial Intelligence",
  "Creative Industry",
  "E-commerce",
  "Education",
  "Environment & Sustainability",
  "Fashion & Lifestyle",
  "Financial Technology",
  "Food & Beverage",
  "Healthcare",
  "Logistics & Transportation",
  "Manufacturing",
  "Social Enterprise",
  "Software & SaaS",
  "Tourism & Hospitality",
  "Other",
];

const slug = (s: string) => s.toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const J = (v: unknown) => v as Prisma.InputJsonValue;

async function geography() {
  for (const [id, name, nameBn] of DIVISIONS) await prisma.division.upsert({ where: { id }, create: { id, name, nameBn }, update: { name, nameBn } });
  for (const d of districts as { name: string; nameBn: string; divisionId: string }[]) {
    const id = d.name.toLowerCase().replace(/[^a-z]/g, "");
    await prisma.district.upsert({ where: { id }, create: { id, name: d.name, nameBn: d.nameBn, divisionId: d.divisionId }, update: { name: d.name, nameBn: d.nameBn, divisionId: d.divisionId } });
  }
}

async function rbac() {
  for (const [key, [module, description]] of Object.entries(PERMISSIONS))
    await prisma.permission.upsert({ where: { key }, create: { key, module, description }, update: { module, description } });
  const perms = await prisma.permission.findMany();
  for (const r of SYSTEM_ROLES) {
    const role = await prisma.role.upsert({
      where: { key: r.key },
      create: { key: r.key, name: r.name, description: r.description, isStaff: r.staff, isSystem: true },
      update: { name: r.name, description: r.description, isStaff: r.staff, isSystem: true },
    });
    // Reset system role permissions to the catalogue defaults on every seed (custom roles untouched).
    await prisma.rolePermission.deleteMany({ where: { roleId: role.id } });
    await prisma.rolePermission.createMany({ data: perms.filter((p) => (r.permissions as string[]).includes(p.key)).map((p) => ({ roleId: role.id, permissionId: p.id })) });
  }
}

async function categories() {
  for (const [i, name] of CATEGORIES.entries())
    await prisma.businessCategory.upsert({ where: { slug: slug(name) }, create: { slug: slug(name), name, sortOrder: i }, update: { name, sortOrder: i } });
}

async function page(slugKey: string, title: string, sections: { key: string; type: string; data: Record<string, unknown> }[], seo?: { seoTitle?: string; seoDescription?: string }) {
  const p = await prisma.page.upsert({
    where: { slug: slugKey },
    create: { slug: slugKey, title, status: "PUBLISHED", isSystem: true, publishedAt: new Date(), ...seo },
    update: {},
  });
  for (const [i, s] of sections.entries()) {
    await prisma.pageSection.upsert({ where: { pageId_key: { pageId: p.id, key: s.key } }, create: { pageId: p.id, key: s.key, type: s.type, data: J(s.data), sortOrder: i }, update: {} });
  }
}

const OBJECTIVES = [
  "Promote entrepreneurship among young people.",
  "Connect founders and aspiring entrepreneurs nationwide.",
  "Build a verified directory of young founders and their businesses.",
  "Establish entrepreneurship clubs in schools, colleges and universities.",
  "Organise national startup competitions and annual awards.",
  "Provide mentorship, training and startup development support.",
  "Organise founder meetups, summits, networking events and startup expos.",
  "Connect young founders with investors, mentors, partners and opportunities.",
  "Encourage women entrepreneurship and rural entrepreneurship.",
  "Build a transparent, inclusive and sustainable startup ecosystem.",
];

async function cms() {
  await page(
    "home",
    "Home",
    [
      {
        key: "hero",
        type: "hero",
        data: {
          eyebrow: "National youth entrepreneurship platform",
          title: "Where young ideas become ventures.",
          body: "Youth Startup Bangladesh connects students, founders, mentors, investors and campuses in all 64 districts, so a good idea can find the people it needs to grow.",
          primaryLabel: "Join YSB",
          primaryHref: "/register",
          secondaryLabel: "Explore founders",
          secondaryHref: "/founders",
          visual: "map",
          imageKey: "",
          imageAlt: "",
        },
      },
      {
        key: "about",
        type: "about",
        data: {
          eyebrow: "About YSB",
          title: "A national, independent home for young founders.",
          body: "Youth Startup Bangladesh is a nonprofit youth entrepreneurship development, networking and ecosystem-building organisation working across all 8 divisions and 64 districts.\n\nWe help students, first-time founders and growing businesses find each other, learn from experienced operators and reach the opportunities they need.",
          mission: "To empower young people across Bangladesh with entrepreneurship education, founder networking, mentorship, startup development opportunities, campus programmes and access to the wider business ecosystem.",
          vision: "A connected, inclusive youth entrepreneurship ecosystem where every young person with an idea can reach the knowledge, people and opportunities to build a venture.",
          ctaLabel: "More about YSB",
          ctaHref: "/about",
        },
      },
      {
        key: "ecosystem",
        type: "ecosystem",
        data: {
          eyebrow: "",
          title: "One network for everyone building a venture.",
          body: "Each group has its own tools on the platform, and every one of them connects to the others.",
          items: [
            { title: "Students", body: "Join a campus club, test ideas at Startup Markets and learn the basics.", href: "/campus" },
            { title: "Educational institutions", body: "Schools, colleges and universities run YSB clubs with a faculty advisor.", href: "/campus" },
            { title: "Founders", body: "Build a profile, get verified and connect with peers nationwide.", href: "/founders" },
            { title: "Startups", body: "List your venture in a national directory searchable by sector, stage and district.", href: "/startups" },
            { title: "Mentors", body: "Experienced operators give focused time to founders who need it.", href: "/mentors" },
            { title: "Investors", body: "Discover verified ventures that choose to be found.", href: "/investors" },
            { title: "Partners", body: "Run programmes, publish opportunities and support founders.", href: "/contact" },
          ],
        },
      },
      { key: "founders", type: "featuredFounders", data: { eyebrow: "", title: "Meet the founders building across Bangladesh.", body: "Founders create their own profiles. The green badge means a YSB administrator has checked their documents.", limit: 4 } },
      { key: "startups", type: "featuredStartups", data: { eyebrow: "", title: "Ventures from Teknaf to Tetulia.", body: "A national directory of youth-led businesses, searchable by sector, stage and district.", limit: 4 } },
      {
        key: "campus",
        type: "featuredClubs",
        data: {
          eyebrow: "Campus Network",
          title: "An entrepreneurship club on every campus.",
          body: "Schools, colleges and universities run YSB clubs with a student executive committee and a faculty advisor. Clubs host Startup Markets and send monthly activity reports to their district coordinator.",
          limit: 6,
          ctaLabel: "Start a campus club",
          ctaHref: "/campus/apply",
        },
      },
      { key: "programmes", type: "programmes", data: { eyebrow: "", title: "Eight programs, one platform.", body: "Every program runs on the same platform, so your profile, venture and progress follow you from one to the next.", limit: 8, layout: "overview" } },
      { key: "events", type: "upcomingEvents", data: { eyebrow: "", title: "What's coming up.", body: "", limit: 4 } },
      { key: "mentorship", type: "mentorshipLearning", data: { eyebrow: "", title: "Learn from people who've done it.", body: "Request time from experienced operators, apply for open opportunities, and work through practical guides, from trade licence to term sheet.", limit: 3 } },
      {
        key: "stats",
        type: "stats",
        data: {
          eyebrow: "Impact",
          title: "The network, counted live.",
          body: "Every figure here is read from the platform's database when the page loads. Nothing is estimated or rounded up.",
          metrics: [
            { metric: "members", label: "Active members" },
            { metric: "businesses", label: "Startups listed" },
            { metric: "verifiedBusinesses", label: "Verified startups" },
            { metric: "districts", label: "Districts with members" },
            { metric: "clubs", label: "Active campus clubs" },
            { metric: "mentors", label: "Approved mentors" },
          ],
          divisionChart: true,
        },
      },
      { key: "stories", type: "latestStories", data: { eyebrow: "", title: "Honest accounts from people building things.", body: "", limit: 3 } },
      {
        key: "cta",
        type: "cta",
        data: {
          eyebrow: "",
          title: "Your idea deserves a chance to grow.",
          body: "Membership is free for young people in Bangladesh. Choose how you want to take part.",
          primaryLabel: "Become a member",
          primaryHref: "/register",
          secondaryLabel: "Register your startup",
          secondaryHref: "/dashboard/businesses/new",
          paths: [
            { title: "Students", body: "Join your campus club, take courses and sell at a Startup Market.", linkLabel: "Join as a student", href: "/register?as=student" },
            { title: "Founders", body: "List your venture, get verified, and meet mentors and investors.", linkLabel: "Join as a founder", href: "/register?as=founder" },
            { title: "Mentors", body: "Give focused time to founders who are stuck on a real problem.", linkLabel: "Join as a mentor", href: "/register?as=mentor" },
            { title: "Institutions", body: "Start an entrepreneurship club with a student committee and faculty advisor.", linkLabel: "Apply for a club", href: "/campus/apply" },
            { title: "Partners", body: "Run a programme, publish an opportunity or support founders.", linkLabel: "Talk to us", href: "/contact" },
          ],
        },
      },
    ],
    { seoTitle: "Youth Startup Bangladesh — Where Young Ideas Become Ventures", seoDescription: "The national youth entrepreneurship platform: founders, startups, campus clubs, mentors, events and awards across all 64 districts." },
  );

  await page("about", "About YSB", [
    { key: "header", type: "pageHeader", data: { eyebrow: "About YSB", title: "A national, independent home for young founders.", body: "Youth Startup Bangladesh is a nonprofit youth entrepreneurship development, networking and ecosystem-building organisation working across all 8 divisions and 64 districts." } },
    {
      key: "mission",
      type: "missionVision",
      data: {
        mission: "To empower young people across Bangladesh with entrepreneurship education, founder networking, mentorship, startup development opportunities, campus programmes and access to the wider business ecosystem.",
        vision: "The largest accessible youth entrepreneurship ecosystem in Bangladesh — where every aspiring young entrepreneur can discover opportunities, connect with people, develop ideas, launch ventures and grow businesses.",
      },
    },
    { key: "objectives", type: "list", data: { eyebrow: "Our objectives", title: "Ten commitments that shape every programme.", body: "", items: OBJECTIVES.map((text) => ({ text })) } },
    {
      key: "principles",
      type: "list",
      data: {
        eyebrow: "Principles",
        title: "How we work",
        body: "",
        items: [
          { text: "Independent and nonprofit — we don't take equity in founders' ventures." },
          { text: "Verified, not vouched — badges mean documents were checked, nothing more." },
          { text: "Safe by default — members under 18 are private and protected." },
          { text: "Every division counts — programmes are designed for founders outside the capital." },
          { text: "Transparent decisions — awards and verification are logged in an audit trail." },
        ],
      },
    },
    { key: "team", type: "team", data: { eyebrow: "Our team", title: "People running YSB", body: "", group: "TEAM" } },
    { key: "advisory", type: "team", data: { eyebrow: "Advisory council", title: "Advisory council", body: "Independent advisors who guide strategy and safeguarding.", group: "ADVISORY" } },
    {
      key: "governance",
      type: "richText",
      data: {
        title: "Organisational governance",
        body: "YSB is governed by an executive committee accountable to the advisory council. Verification, awards and moderation decisions are taken by authorised staff with role-based permissions and recorded in an append-only audit log.\n\nOur policies — privacy, child safeguarding, data retention and the code of conduct — are published openly and revised in consultation with members, schools and partners.",
      },
    },
  ]);

  await page("programs", "Programmes", [
    { key: "header", type: "pageHeader", data: { eyebrow: "Programs", title: "Structured programs for every stage.", body: "From a first Startup Market stall to a national award. Every program runs on the same platform, so your profile and progress carry over." } },
    { key: "list", type: "programmes", data: { eyebrow: "", title: "", body: "", limit: 20, layout: "detailed" } },
  ]);

  await page("campus", "Campus Network", [
    { key: "header", type: "pageHeader", data: { eyebrow: "Campus Network", title: "An entrepreneurship club on every campus.", body: "Schools, colleges and universities run YSB clubs with a student executive committee and a faculty advisor." } },
    {
      key: "steps",
      type: "steps",
      data: {
        eyebrow: "How it works",
        title: "From application to active club",
        body: "",
        items: [
          { title: "Apply", body: "A student organiser and a faculty advisor submit a campus application." },
          { title: "Review", body: "District coordinators review. Schools require institutional approval and safeguarding sign-off." },
          { title: "Launch", body: "Approved clubs get a dashboard for members, events, Startup Markets and reports." },
        ],
      },
    },
    {
      key: "features",
      type: "ecosystem",
      data: {
        eyebrow: "",
        title: "What a club gets",
        body: "",
        items: [
          { title: "Institution page", body: "Verified institution page with club status and leadership.", href: "" },
          { title: "Club management", body: "Members, executive committee and faculty advisor in one place.", href: "" },
          { title: "Monthly Startup Market", body: "Applications, approvals, schedules, sales and winners.", href: "" },
          { title: "Activity reports", body: "Monthly reports to the district coordinator.", href: "" },
        ],
      },
    },
  ]);

  await page("trust", "Verification & trust", [
    { key: "header", type: "pageHeader", data: { eyebrow: "Trust & safety", title: "What a verified badge means — and what it doesn't.", body: "A verified badge appears only after an authorised YSB administrator approves the relevant documents. YSB does not certify the legal status, financial credibility or investment-worthiness of any business." } },
    {
      key: "types",
      type: "faq",
      data: {
        eyebrow: "",
        title: "What is checked",
        body: "",
        items: [
          { q: "Founder identity", a: "National ID or student ID reviewed by an authorised admin. Documents deleted after decision." },
          { q: "Business", a: "Trade licence, RJSC certificate or equivalent reviewed. Does not certify financial performance or legal standing." },
          { q: "Institution", a: "Confirmed through official institutional contact." },
          { q: "Campus club", a: "Approved application with faculty advisor consent." },
          { q: "Mentor", a: "Professional background checked against public sources and references." },
          { q: "Organisational representative", a: "Appointment letter from YSB national secretariat." },
        ],
      },
    },
    {
      key: "statuses",
      type: "faq",
      data: {
        eyebrow: "",
        title: "Verification statuses",
        body: "",
        items: [
          { q: "Not submitted", a: "No documents submitted yet." },
          { q: "Pending", a: "Submitted and waiting in the review queue." },
          { q: "More info required", a: "The reviewer needs additional documents." },
          { q: "Verified", a: "Approved by an authorised administrator." },
          { q: "Rejected", a: "Not approved; the member can resubmit." },
        ],
      },
    },
  ]);

  // Navigation. A top-level item with `children` renders as a dropdown in the header.
  type Nav = { label: string; href: string; bn?: string; description?: string; children?: Nav[] };
  const menus: Record<string, Nav[]> = {
    primary: [
      {
        label: "Discover",
        href: "/founders",
        bn: "খুঁজুন",
        children: [
          { label: "Founders", href: "/founders", bn: "উদ্যোক্তা", description: "Young founders by district, sector and stage" },
          { label: "Startups", href: "/startups", bn: "স্টার্টআপ", description: "Youth-led ventures, from idea to growth" },
          { label: "Mentors", href: "/mentors", bn: "মেন্টর", description: "Experienced operators who give focused time" },
          { label: "Investors", href: "/investors", bn: "বিনিয়োগকারী", description: "Approved investors open to introductions" },
          { label: "Campus Network", href: "/campus", bn: "ক্যাম্পাস নেটওয়ার্ক", description: "Institutions and their entrepreneurship clubs" },
        ],
      },
      {
        label: "Programs",
        href: "/programs",
        bn: "কর্মসূচি",
        children: [
          { label: "All programs", href: "/programs", bn: "সব কর্মসূচি", description: "Campus, Founders, Mentorship, Academy and more" },
          { label: "Startup Market", href: "/market", bn: "স্টার্টআপ মার্কেট", description: "Campus markets where student ventures sell" },
          { label: "National Awards", href: "/awards", bn: "জাতীয় অ্যাওয়ার্ড", description: "Categories, criteria, jury and nominations" },
          { label: "Learning Hub", href: "/learn", bn: "লার্নিং হাব", description: "Courses, guides and templates" },
          { label: "Opportunities", href: "/opportunities", bn: "সুযোগ", description: "Grants, fellowships and accelerators" },
        ],
      },
      { label: "Events", href: "/events", bn: "ইভেন্ট" },
      {
        label: "Stories",
        href: "/stories",
        bn: "গল্প",
        children: [
          { label: "Founder stories", href: "/stories", bn: "উদ্যোক্তাদের গল্প", description: "Interviews and honest accounts from founders" },
          { label: "News", href: "/news", bn: "সংবাদ", description: "Announcements from YSB" },
        ],
      },
      {
        label: "About",
        href: "/about",
        bn: "আমাদের সম্পর্কে",
        children: [
          { label: "About YSB", href: "/about", bn: "YSB সম্পর্কে", description: "Mission, vision, team and governance" },
          { label: "Verification & trust", href: "/trust", bn: "যাচাই ও আস্থা", description: "What a verified badge means" },
          { label: "Contact", href: "/contact", bn: "যোগাযোগ", description: "Talk to the YSB team" },
        ],
      },
    ],
    "footer-explore": [
      { label: "Founder Directory", href: "/founders" },
      { label: "Startup Directory", href: "/startups" },
      { label: "Mentors", href: "/mentors" },
      { label: "Investors", href: "/investors" },
      { label: "Campus Network", href: "/campus" },
      { label: "Opportunities", href: "/opportunities" },
    ],
    "footer-organisation": [
      { label: "About YSB", href: "/about" },
      { label: "Programs", href: "/programs" },
      { label: "Events", href: "/events" },
      { label: "Startup Market", href: "/market" },
      { label: "National Awards", href: "/awards" },
      { label: "Learning Hub", href: "/learn" },
      { label: "Stories & news", href: "/stories" },
      { label: "Contact", href: "/contact" },
    ],
    "footer-policies": [
      { label: "Privacy Policy", href: "/policies/privacy" },
      { label: "Child Safeguarding", href: "/policies/safeguarding" },
      { label: "Code of Conduct", href: "/policies/code-of-conduct" },
      { label: "Community Guidelines", href: "/policies/community-guidelines" },
      { label: "Data Retention", href: "/policies/data-retention" },
      { label: "Terms of Use", href: "/policies/terms" },
      { label: "Verification & trust", href: "/trust" },
    ],
  };
  const titles: Record<string, string> = { primary: "Main navigation", "footer-explore": "Footer · Explore", "footer-organisation": "Footer · Organisation", "footer-policies": "Footer · Policies" };
  for (const [key, items] of Object.entries(menus)) {
    const m = await prisma.navigationMenu.upsert({ where: { key }, create: { key, title: titles[key] }, update: {} });
    if ((await prisma.navigationItem.count({ where: { menuId: m.id } })) > 0) continue;
    for (const [i, it] of items.entries()) {
      const top = await prisma.navigationItem.create({ data: { menuId: m.id, label: it.label, href: it.href, labelBn: it.bn, description: it.description, sortOrder: i } });
      if (it.children?.length)
        await prisma.navigationItem.createMany({ data: it.children.map((c, j) => ({ menuId: m.id, parentId: top.id, label: c.label, href: c.href, labelBn: c.bn, description: c.description, sortOrder: j })) });
    }
  }

  // Policies (published as "Draft for consultation" v0.9 like the prototype)
  const policies: [string, string, string, string[]][] = [
    ["privacy", "Privacy Policy", "How we collect, use and protect member data.", ["Email addresses and phone numbers are never public by default.", "Members control the visibility of their profile, education, businesses and connections.", "Data of members under 18 is private by default and never shown in public search.", "You can request export or deletion of your data."]],
    ["terms", "Terms of Use", "The rules for using the platform.", ["Membership is free and open to young people in Bangladesh.", "You are responsible for the accuracy of your profile and business information.", "YSB may remove content that breaks the Code of Conduct."]],
    ["safeguarding", "Child Safeguarding Policy", "How we protect members under 18.", ["Members under 18 require guardian consent for in-person events.", "Adults cannot send private messages to members under 18.", "School clubs require institutional approval and a named staff safeguarding lead.", "Safeguarding concerns are escalated to a designated safeguarding lead within 24 hours.", "Minors' contact details, home addresses and photos are never published."]],
    ["code-of-conduct", "Code of Conduct", "How members treat each other.", ["Treat every member with respect.", "No harassment, discrimination or unsolicited sales.", "Declare conflicts of interest in awards and mentorship.", "Report concerns through the in-app report button."]],
    ["community-guidelines", "Community Guidelines", "Good practice for networking on YSB.", ["Connection requests should include context.", "Collaboration requests must be relevant and specific.", "Community-submitted stories are moderated before publishing."]],
    ["data-retention", "Data Retention Policy", "How long we keep data.", ["Inactive accounts are reviewed after 24 months.", "Verification documents are deleted 90 days after a decision.", "Audit logs are retained for 7 years."]],
  ];
  for (const [s, title, summary, points] of policies)
    await prisma.policy.upsert({ where: { slug: s }, create: { slug: s, title, summary, body: points.map((p) => `- ${p}`).join("\n"), version: "0.9 — draft for consultation", status: "PUBLISHED", effectiveAt: new Date() }, update: {} });

  // Programmes: the YSB programme divisions (modules of one platform, not separate sites)
  const programmes: [string, string, string, string, string][] = [
    ["YSB Campus", "Entrepreneurship clubs in schools, colleges and universities, each with a student executive committee and a faculty advisor.", "Clubs, members, monthly activity reports and campus ambassadors.", "Start a campus club", "/campus/apply"],
    ["YSB Founders", "A national directory of young founders and their ventures, with verification, networking and co-founder discovery.", "Founder profiles, startup listings, connections and collaboration requests.", "Explore founders", "/founders"],
    ["YSB Mentorship", "Focused time with experienced operators, matched by stage, sector and the problem you are stuck on.", "Mentor directory, requests, scheduled sessions and feedback.", "Find a mentor", "/mentors"],
    ["YSB Investor Network", "Approved investors discover verified ventures that choose to be found. Founders decide on every introduction.", "Investor profiles, saved ventures and introduction requests. YSB never promises investment.", "Meet the investors", "/investors"],
    ["YSB Startup Market", "Recurring campus markets where student entrepreneurs sell products, test prices and learn from real customers.", "Stall applications, allocation, sales records and top-seller recognition.", "See Startup Markets", "/market"],
    ["YSB Academy", "Practical entrepreneurship learning, from validating an idea to registering a business and pitching.", "Courses, guides, workshops, templates and certificates.", "Open the Learning Hub", "/learn"],
    ["YSB Events", "Founder meetups, campus startup days, pitch competitions and the national summit.", "Registration, waitlists, QR tickets, attendance and certificates.", "See upcoming events", "/events"],
    ["YSB National Awards", "Annual awards that recognise youth-led ventures from every division, judged by an independent jury.", "Published categories and criteria, nominations, conflict declarations and jury scoring.", "About the awards", "/awards"],
  ];
  for (const [i, [title, summary, body, ctaLabel, ctaHref]] of programmes.entries())
    await prisma.programme.upsert({ where: { slug: slug(title) }, create: { slug: slug(title), title, summary, body, ctaLabel, ctaHref, sortOrder: i }, update: {} });

  // Team positions from the prototype (names to be announced by the organisation)
  if ((await prisma.teamMember.count()) === 0) {
    const team = ["Executive Director", "General Secretary", "Programmes Lead", "Campus Network Lead", "Partnerships Lead", "Communications Lead"];
    await prisma.teamMember.createMany({ data: team.map((role, i) => ({ group: "TEAM" as const, name: "To be announced", role, sortOrder: i })) });
    await prisma.teamMember.createMany({ data: ["Advisory council member", "Advisory council member", "Advisory council member"].map((role, i) => ({ group: "ADVISORY" as const, name: "To be announced", role, sortOrder: i })) });
  }
}

async function awards() {
  const cats: [string, string][] = [
    ["Best Student Startup", "Ventures led by currently enrolled students."],
    ["Best Technology Startup", "Technology-led products solving a clear problem."],
    ["Best AI Startup", "Responsible, useful applications of AI."],
    ["Best E-commerce Startup", "Online commerce and marketplaces."],
    ["Best Social Impact Startup", "Measurable social outcomes at the core of the model."],
    ["Best Women-Led Startup", "Ventures with a woman founder or CEO."],
    ["Best Rural Entrepreneur", "Ventures building in and for rural Bangladesh."],
    ["Best Emerging Founder", "First-time founders with strong early progress."],
    ["Best Innovative Product", "A product that is genuinely new for its market."],
    ["Best Sustainable Business", "Environmental sustainability by design."],
    ["Best Campus Entrepreneur", "Outstanding contribution to a campus ecosystem."],
    ["Best Young Business Leader", "Leaders of established, growing businesses."],
  ];
  const criteria = [
    { key: "innovation", label: "Innovation", weight: 20 },
    { key: "market", label: "Market potential", weight: 20 },
    { key: "impact", label: "Impact", weight: 20 },
    { key: "model", label: "Business model", weight: 15 },
    { key: "execution", label: "Execution", weight: 15 },
    { key: "sustainability", label: "Sustainability", weight: 10 },
  ];
  const p = await prisma.awardProgramme.upsert({
    where: { slug: "national-youth-startup-awards-2027" },
    create: {
      slug: "national-youth-startup-awards-2027",
      title: "National Youth Startup Awards 2027",
      year: 2027,
      summary: "Twelve categories, published criteria and an independent jury.",
      eligibility: "Founders aged 16–35; venture operating in Bangladesh; one nomination per category per venture. Under-18 nominees require guardian consent.",
      nominationsOpenAt: new Date("2026-11-15T00:00:00+06:00"),
      nominationsCloseAt: new Date("2027-01-15T23:59:59+06:00"),
      status: "PUBLISHED",
      timeline: J([
        { label: "Nominations open", date: "2026-11-15" },
        { label: "Nominations close", date: "2027-01-15" },
        { label: "Eligibility & verification", date: "2027-01-31" },
        { label: "Jury evaluation", date: "2027-02-28" },
        { label: "Finalists announced", date: "2027-03-10" },
        { label: "Awards ceremony", date: "2027-03-28" },
      ]),
    },
    update: {},
  });
  for (const [i, [name, description]] of cats.entries())
    await prisma.awardCategory.upsert({ where: { programmeId_slug: { programmeId: p.id, slug: slug(name) } }, create: { programmeId: p.id, slug: slug(name), name, description, criteria: J(criteria), sortOrder: i }, update: {} });
}

async function superAdmin() {
  const email = (process.env.SEED_ADMIN_EMAIL ?? "admin@ysb.local").toLowerCase();
  if (await prisma.user.findUnique({ where: { email } })) return null;
  const password = process.env.SEED_ADMIN_PASSWORD || randomBytes(12).toString("base64url");
  const role = await prisma.role.findUniqueOrThrow({ where: { key: "super_admin" } });
  await prisma.user.create({
    data: {
      email,
      passwordHash: await hash(password, { memoryCost: 19456, timeCost: 2, parallelism: 1 }),
      status: "ACTIVE",
      emailVerifiedAt: new Date(),
      profile: { create: { slug: "ysb-admin", fullName: "YSB Administrator", visibility: "PRIVATE", showInDirectory: false, primaryRole: "staff" } },
      notificationPref: { create: {} },
      roles: { create: { roleId: role.id } },
    },
  });
  return { email, password, generated: !process.env.SEED_ADMIN_PASSWORD };
}

async function main() {
  console.log("Seeding geography…");
  await geography();
  console.log("Seeding roles & permissions…");
  await rbac();
  console.log("Seeding categories, CMS content, policies, awards…");
  await categories();
  await cms();
  await awards();
  const admin = await superAdmin();
  if (process.env.SEED_DEMO === "1") {
    console.log("Loading fictional demo data (staging only)…");
    await seedDemo();
  }
  console.log("Seed complete.");
  if (admin) {
    console.log(`\nSuper Admin created: ${admin.email}`);
    if (admin.generated) console.log(`Temporary password (shown once): ${admin.password}\nChange it after first login. Admins must set up 2FA on first sign-in.`);
  }
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
