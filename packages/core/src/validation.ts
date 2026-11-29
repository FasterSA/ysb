import { z } from "zod";
import { ValidationError } from "./errors";

/** Parse with zod and convert failures into a field→message map the forms can show. */
export function parse<T extends z.ZodTypeAny>(schema: T, input: unknown): z.infer<T> {
  const r = schema.safeParse(input);
  if (!r.success) {
    const fields: Record<string, string> = {};
    for (const issue of r.error.issues) {
      const k = issue.path.join(".") || "_";
      fields[k] ??= issue.message;
    }
    throw new ValidationError(fields);
  }
  return r.data;
}

const str = (min = 1, max = 200, msg?: string) => z.string().trim().min(min, msg ?? (min === 1 ? "Required" : `At least ${min} characters`)).max(max, `At most ${max} characters`);
const optStr = (max = 500) => z.string().trim().max(max).optional().transform((v) => (v ? v : undefined));
const optUrl = z
  .string()
  .trim()
  .optional()
  .transform((v) => (v ? (/^https?:\/\//.test(v) ? v : `https://${v}`) : undefined))
  .refine((v) => !v || /^https?:\/\/[^\s/$.?#].[^\s]*$/i.test(v), "Enter a valid domain");
const list = (max = 20) =>
  z
    .union([z.array(z.string()), z.string()])
    .optional()
    .transform((v) => (Array.isArray(v) ? v : (v ?? "").split(",")).map((s) => s.trim()).filter(Boolean).slice(0, max));
const bool = z.union([z.boolean(), z.literal("on"), z.literal("true"), z.literal("false"), z.literal("")]).optional().transform((v) => v === true || v === "on" || v === "true");

export const EVENT_TYPES = ["SUMMIT", "MEETUP", "WOMEN_MEETUP", "CAMPUS_DAY", "PITCH", "INVESTOR_CONNECT", "BOOTCAMP", "WORKSHOP", "WEBINAR", "EXPO", "STARTUP_MARKET", "COMPETITION", "OTHER"] as const;
export const EVENT_TYPE_LABEL: Record<(typeof EVENT_TYPES)[number], string> = {
  SUMMIT: "National Youth Startup Summit",
  MEETUP: "Founder Meet & Connect",
  WOMEN_MEETUP: "Women Founder Meetup",
  CAMPUS_DAY: "Campus Startup Day",
  PITCH: "Pitch Competition",
  INVESTOR_CONNECT: "Investor Connect",
  BOOTCAMP: "Bootcamp",
  WORKSHOP: "Workshop",
  WEBINAR: "Online Webinar",
  EXPO: "Business Expo",
  STARTUP_MARKET: "Startup Market",
  COMPETITION: "Competition",
  OTHER: "Other",
};
export const FOUNDER_TYPES = ["Student founder", "Women founder", "Rural entrepreneur", "Social entrepreneur", "Solo founder", "Co-founder"] as const;
export const DIVISIONS_ORDER = ["dhaka", "chattogram", "rajshahi", "khulna", "barishal", "sylhet", "rangpur", "mymensingh"];

export const stages = ["IDEA", "VALIDATION", "EARLY", "GROWTH", "ESTABLISHED"] as const;
export const STAGE_LABEL: Record<(typeof stages)[number], string> = {
  IDEA: "Idea Stage",
  VALIDATION: "Validation Stage",
  EARLY: "Early Stage",
  GROWTH: "Growth Stage",
  ESTABLISHED: "Established Business",
};

export const registerSchema = z
  .object({
    fullName: str(2, 120),
    email: z.string().trim().toLowerCase().email("Enter a valid email"),
    password: z.string().min(8, "Use at least 8 characters").max(200),
    dateOfBirth: z.string().min(1, "Date of birth is required"),
    primaryRole: z.enum(["founder", "student", "mentor", "investor"]).default("founder"),
    districtId: optStr(60),
    guardianName: optStr(120),
    guardianEmail: z.string().trim().toLowerCase().optional().transform((v) => v || undefined),
    acceptTerms: bool.refine((v) => v, "Please accept the terms"),
  })
  .superRefine((v, ctx) => {
    const dob = new Date(v.dateOfBirth);
    if (Number.isNaN(dob.getTime()) || dob > new Date()) ctx.addIssue({ code: "custom", path: ["dateOfBirth"], message: "Enter a valid date of birth" });
    const age = ageFrom(dob);
    if (age < 13) ctx.addIssue({ code: "custom", path: ["dateOfBirth"], message: "Members must be at least 13 years old" });
    if (age < 18 && !(v.guardianEmail && /.+@.+\..+/.test(v.guardianEmail)))
      ctx.addIssue({ code: "custom", path: ["guardianEmail"], message: "A parent or guardian email is required for members under 18" });
  });

export function ageFrom(dob: Date, now = new Date()) {
  let a = now.getFullYear() - dob.getFullYear();
  const m = now.getMonth() - dob.getMonth();
  if (m < 0 || (m === 0 && now.getDate() < dob.getDate())) a--;
  return a;
}

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email("Enter a valid email"),
  password: z.string().min(1, "Required"),
});

export const resetSchema = z.object({ token: z.string().min(10), password: z.string().min(8, "Use at least 8 characters").max(200) });

export const profileSchema = z.object({
  fullName: str(2, 120),
  headline: optStr(160),
  bio: optStr(2000),
  districtId: optStr(60),
  upazila: optStr(80),
  education: optStr(200),
  languages: list(),
  skills: list(),
  interests: list(),
  website: optUrl,
  linkedin: optUrl,
  visibility: z.enum(["PUBLIC", "MEMBERS", "PRIVATE"]).default("MEMBERS"),
  showInDirectory: bool,
  showConnections: bool,
  founderType: optStr(60),
  ventureStage: z.enum(stages).optional(),
  availability: z.enum(["open", "limited", "closed"]).optional(),
  openToCofounder: bool,
});

export const businessSchema = z.object({
  name: str(2, 120),
  tagline: optStr(160),
  description: str(20, 4000, "Describe the business in at least 20 characters"),
  categoryId: z.string().min(1, "Choose a category"),
  industry: optStr(100),
  businessModel: optStr(300),
  products: list(),
  targetMarket: optStr(300),
  foundedYear: z.coerce
    .number()
    .int()
    .min(1990, "Enter a year between 1990 and " + new Date().getFullYear())
    .max(new Date().getFullYear(), "Enter a year between 1990 and " + new Date().getFullYear())
    .optional()
    .or(z.literal("").transform(() => undefined)),
  website: optUrl,
  facebook: optUrl,
  linkedin: optUrl,
  stage: z.enum(stages),
  districtId: z.string().min(1, "Choose a district"),
  upazila: optStr(80),
  traction: optStr(1000),
  investorVisible: bool,
});

export const teamMemberSchema = z.object({ name: str(2, 120), role: str(2, 80), isFounder: bool });

export const verificationRequestSchema = z.object({ notes: optStr(1000) });

export const decisionSchema = z.object({
  decision: z.enum(["VERIFIED", "REJECTED", "MORE_INFO"]),
  reason: optStr(1000),
  internalNote: optStr(1000),
});

export const campusApplicationSchema = z.object({
  institutionName: str(3, 200),
  institutionType: z.enum(["SCHOOL", "COLLEGE", "UNIVERSITY", "MADRASAH", "POLYTECHNIC", "OTHER"]),
  divisionId: z.string().min(1, "Select a division"),
  districtId: z.string().min(1, "Select a district"),
  clubName: str(3, 120),
  organiserName: str(2, 120),
  facultyAdvisorName: str(2, 120),
  facultyAdvisorEmail: z.string().trim().email("Enter a valid email"),
  safeguardingLeadName: optStr(120),
  proposedActivities: str(30, 3000, "Describe proposed activities (30+ characters)"),
  institutionalApproval: bool,
  confirm: bool.refine((v) => v, "Please confirm"),
}).superRefine((v, ctx) => {
  if (v.institutionType === "SCHOOL" && !v.institutionalApproval)
    ctx.addIssue({ code: "custom", path: ["institutionalApproval"], message: "Institutional approval is required for schools" });
  if (v.institutionType === "SCHOOL" && !v.safeguardingLeadName)
    ctx.addIssue({ code: "custom", path: ["safeguardingLeadName"], message: "School clubs need a named staff safeguarding lead" });
});

export const eventSchema = z.object({
  title: str(3, 160),
  summary: str(10, 300),
  description: str(10, 8000),
  type: z.enum(EVENT_TYPES),
  mode: z.enum(["IN_PERSON", "ONLINE", "HYBRID"]),
  startsAt: z.coerce.date(),
  endsAt: z.coerce.date().optional().or(z.literal("").transform(() => undefined)),
  registrationDeadline: z.coerce.date().optional().or(z.literal("").transform(() => undefined)),
  venue: str(2, 200),
  districtId: optStr(60),
  organizer: optStr(120),
  capacity: z.coerce.number().int().min(1).max(100000),
  waitlistEnabled: bool,
  externalUrl: optUrl,
  certificateEnabled: bool,
  featured: bool,
});

export const mentorshipRequestSchema = z.object({
  topic: str(3, 120),
  message: str(30, 2000, "Add a bit more context (30+ characters)."),
});

export const sessionScheduleSchema = z.object({
  scheduledAt: z.coerce.date().refine((d) => d.getTime() > Date.now() - 60_000, "Choose a future time"),
  durationMin: z.coerce.number().int().min(15).max(180).default(45),
  channel: z.enum(["Google Meet", "Zoom", "Microsoft Teams", "Phone", "In person (public venue)"]),
});

export const feedbackSchema = z.object({ rating: z.coerce.number().int().min(1).max(5), feedback: optStr(1000) });

export const nominationSchema = z.object({
  categoryId: z.string().min(1, "Choose a category"),
  businessId: z.string().min(1, "Select a business"),
  statement: str(50, 3000, "Explain why this venture deserves the award (50+ characters)"),
  traction: str(10, 2000),
  impact: optStr(2000),
  declarationAccurate: bool,
  declarationConsent: bool,
}).refine((v) => v.declarationAccurate && v.declarationConsent, { path: ["declarationAccurate"], message: "Please confirm both declarations" });

export const scoreSchema = z.object({ scores: z.record(z.string(), z.coerce.number().min(1).max(10)), comment: optStr(2000) });

export const contactSchema = z.object({
  type: z.enum(["GENERAL", "PARTNERSHIP", "CAMPUS_CLUB", "MEDIA", "MEMBER_SUPPORT", "SAFEGUARDING"]),
  name: str(2, 120),
  email: z.string().trim().email("Enter a valid email"),
  phone: optStr(30),
  organisation: optStr(160),
  subject: str(3, 160),
  message: str(10, 5000),
  website: z.string().max(0, "Spam detected").optional(), // honeypot
});

export const reportSchema = z.object({
  targetType: z.enum(["profile", "business", "collaboration", "comment", "event", "mentor"]),
  targetId: z.string().min(1),
  reason: z.enum(["Impersonation or fake profile", "Harassment or unwanted contact", "Safeguarding concern (minor involved)", "Spam or scam", "Inappropriate content", "Other"]),
  details: optStr(2000),
});

export const collaborationSchema = z.object({
  type: z.enum(["Co-founder", "Partnership", "Knowledge exchange", "Event collaboration"]),
  message: str(20, 1500, "Be specific about what you're proposing."),
});

export const ideaSchema = z.object({ title: str(3, 120), problem: str(10, 1500), solution: str(10, 1500), stage: z.enum(stages).default("IDEA") });

export const marketSchema = z.object({ title: str(3, 160), venue: str(2, 200), date: z.coerce.date(), capacity: z.coerce.number().int().min(1).max(500) });
export const stallSchema = z.object({ ventureName: str(2, 120), products: str(5, 500), businessId: optStr(40) });
export const saleSchema = z.object({ amountBdt: z.coerce.number().int().min(0).max(10_000_000), itemsSold: z.coerce.number().int().min(0).max(100000).default(0), note: optStr(300) });
export const activityReportSchema = z.object({
  month: z.string().regex(/^\d{4}-\d{2}$/, "Use YYYY-MM"),
  summary: str(20, 5000),
  activities: z.coerce.number().int().min(0).max(1000),
  participants: z.coerce.number().int().min(0).max(100000),
});

export const investorIntroSchema = z.object({ businessId: z.string().min(1), message: str(20, 1500) });

export const opportunitySchema = z.object({
  title: str(3, 160),
  organiser: str(2, 160),
  type: z.enum(["Grant", "Fellowship", "Accelerator", "Competition", "Programme", "Scholarship", "Other"]),
  summary: str(10, 300),
  description: str(10, 8000),
  eligibility: optStr(2000),
  deadline: z.coerce.date().optional().or(z.literal("").transform(() => undefined)),
  externalUrl: optUrl,
  featured: bool,
});

export const courseSchema = z.object({
  title: str(3, 160),
  summary: str(10, 500),
  level: z.enum(["Beginner", "Intermediate", "Advanced"]),
  format: z.enum(["Course", "Guide", "Article", "Video", "Workshop", "Template"]),
  language: z.enum(["English", "Bangla", "English & Bangla"]),
  durationMin: z.coerce.number().int().min(1).max(10000),
  pathId: optStr(40),
  resourceUrl: optUrl,
});
export const lessonSchema = z.object({ title: str(2, 160), body: str(1, 20000), videoUrl: optUrl, durationMin: z.coerce.number().int().min(1).max(600).default(10) });

export const articleSchema = z.object({
  title: str(3, 200),
  excerpt: str(10, 400),
  body: str(10, 50000),
  category: str(2, 60),
  authorName: str(2, 120),
  featured: bool,
  coverKey: optStr(300),
});

export const policySchema = z.object({ title: str(3, 160), summary: optStr(400), body: str(10, 50000), version: str(1, 20) });
export const teamSchema = z.object({ group: z.enum(["TEAM", "ADVISORY", "GOVERNANCE"]), name: str(2, 120), role: str(2, 120), bio: optStr(1000), linkedin: optUrl, photoKey: optStr(300), visible: bool });
export const navItemSchema = z.object({ label: str(1, 60), labelBn: optStr(60), href: str(1, 300).refine((v) => v.startsWith("/") || /^https?:\/\//.test(v), "Use a path like /about or a full URL"), description: optStr(160), openInNewTab: bool, visible: bool, parentId: optStr(40) });
export const announcementSchema = z.object({ message: str(5, 300), linkLabel: optStr(60), linkHref: optStr(300), tone: z.enum(["info", "success", "warning"]), notifyMembers: bool });
export const seoSchema = z.object({
  seoTitle: optStr(70),
  seoDescription: optStr(170),
  ogTitle: optStr(95),
  ogDescription: optStr(200),
  ogImageKey: optStr(300),
  canonicalUrl: optStr(300).refine((v) => !v || /^https?:\/\//.test(v), "Use a full address starting with https://"),
  noIndex: bool,
});
export const faqSchema = z.object({ question: str(5, 300), answer: str(2, 5000), category: optStr(60).transform((v) => v ?? "General") });
export const testimonialSchema = z.object({ quote: str(10, 600), name: str(2, 120), role: optStr(120), organisation: optStr(160), photoKey: optStr(300), consent: bool });
export const partnerSchema = z.object({ name: str(2, 160), category: optStr(60).transform((v) => v ?? "Partner"), description: optStr(400), logoKey: optStr(300), website: optStr(300).refine((v) => !v || /^https?:\/\//.test(v), "Use a full address starting with https://") });
export const mediaMetaSchema = z.object({ alt: optStr(300), caption: optStr(500), category: optStr(60).transform((v) => v ?? "General") });
export const pageSchema = z.object({ title: str(2, 160), slug: z.string().trim().toLowerCase().regex(/^[a-z0-9-]{2,60}$/, "Use lowercase letters, numbers and dashes"), seoTitle: optStr(70), seoDescription: optStr(170) });

export const awardCategorySchema = z.object({ name: str(3, 120), description: str(10, 500), maxAgeYears: z.coerce.number().int().min(13).max(60).optional() });
export const awardProgrammeSchema = z.object({
  title: str(3, 160),
  year: z.coerce.number().int().min(2024).max(2100),
  summary: str(10, 1000),
  eligibility: str(10, 4000),
  nominationsOpenAt: z.coerce.date(),
  nominationsCloseAt: z.coerce.date(),
});
