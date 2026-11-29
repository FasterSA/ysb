/**
 * Whitelisted CMS section types. The admin form is generated from these field specs and the
 * public site has one renderer per type. Editors change content, never code or permissions.
 */
export type FieldSpec =
  | { name: string; label: string; type: "text" | "textarea" | "markdown" | "url" | "image" | "document" | "block"; help?: string; required?: boolean }
  | { name: string; label: string; type: "number"; help?: string }
  | { name: string; label: string; type: "boolean"; help?: string }
  | { name: string; label: string; type: "select"; options: { value: string; label: string }[]; help?: string }
  | { name: string; label: string; type: "list"; itemLabel: string; fields: FieldSpec[]; help?: string };

export type SectionTypeDef = { type: string; label: string; description: string; fields: FieldSpec[] };

const heading: FieldSpec[] = [
  { name: "eyebrow", label: "Eyebrow", type: "text" },
  { name: "title", label: "Heading", type: "text", required: true },
  { name: "body", label: "Description", type: "textarea" },
];
const cta: FieldSpec[] = [
  { name: "ctaLabel", label: "Button label", type: "text" },
  { name: "ctaHref", label: "Button link", type: "text" },
];
const limit: FieldSpec = { name: "limit", label: "Number of items", type: "number" };

export const SECTION_TYPES: SectionTypeDef[] = [
  {
    type: "hero",
    label: "Hero",
    description: "Main headline with call-to-action buttons and an optional image.",
    fields: [
      ...heading,
      { name: "primaryLabel", label: "Primary button label", type: "text" },
      { name: "primaryHref", label: "Primary button link", type: "text" },
      { name: "secondaryLabel", label: "Secondary button label", type: "text" },
      { name: "secondaryHref", label: "Secondary button link", type: "text" },
      {
        name: "visual",
        label: "Visual",
        type: "select",
        options: [
          { value: "map", label: "Live district map (counts from the database)" },
          { value: "image", label: "Uploaded image" },
          { value: "none", label: "No visual" },
        ],
        help: "The map shades each of the 64 districts by the founders, startups and clubs listed there.",
      },
      { name: "imageKey", label: "Hero image", type: "image", help: "Used when Visual is “Uploaded image”. Use an authentic photo from a YSB programme." },
      { name: "imageAlt", label: "Image description (alt text)", type: "text" },
    ],
  },
  {
    type: "about",
    label: "About summary",
    description: "Short introduction with mission, vision and a link to the About page.",
    fields: [
      { name: "eyebrow", label: "Eyebrow", type: "text" },
      { name: "title", label: "Heading", type: "text", required: true },
      { name: "body", label: "Introduction", type: "markdown" },
      { name: "mission", label: "Mission", type: "textarea" },
      { name: "vision", label: "Vision", type: "textarea" },
      ...cta,
    ],
  },
  {
    type: "pageHeader",
    label: "Page header",
    description: "Title block used at the top of inner pages.",
    fields: heading,
  },
  { type: "richText", label: "Text block", description: "Heading and formatted text: headings, lists, links, quotes and images.", fields: [{ name: "title", label: "Heading", type: "text" }, { name: "body", label: "Body", type: "markdown" }] },
  {
    type: "missionVision",
    label: "Mission & vision",
    description: "Two side-by-side statements.",
    fields: [
      { name: "mission", label: "Mission", type: "textarea", required: true },
      { name: "vision", label: "Vision", type: "textarea", required: true },
    ],
  },
  {
    type: "list",
    label: "Numbered list",
    description: "Objectives, principles or commitments.",
    fields: [...heading, { name: "items", label: "Items", type: "list", itemLabel: "Item", fields: [{ name: "text", label: "Text", type: "textarea" }] }],
  },
  {
    type: "ecosystem",
    label: "Ecosystem overview",
    description: "Audience tiles: students, institutions, founders, mentors, investors, partners.",
    fields: [
      ...heading,
      {
        name: "items",
        label: "Tiles",
        type: "list",
        itemLabel: "Tile",
        fields: [
          { name: "title", label: "Title", type: "text" },
          { name: "body", label: "Description", type: "textarea" },
          { name: "href", label: "Link", type: "text" },
        ],
      },
    ],
  },
  {
    type: "stats",
    label: "Live statistics",
    description: "Counts calculated from the database. Choose which to show.",
    fields: [
      ...heading,
      {
        name: "metrics",
        label: "Metrics",
        type: "list",
        itemLabel: "Metric",
        fields: [
          {
            name: "metric",
            label: "Metric",
            type: "select",
            options: [
              { value: "members", label: "Members" },
              { value: "founders", label: "Founders" },
              { value: "businesses", label: "Listed startups" },
              { value: "verifiedBusinesses", label: "Verified startups" },
              { value: "districts", label: "Districts reached" },
              { value: "clubs", label: "Active campus clubs" },
              { value: "institutions", label: "Institutions" },
              { value: "mentors", label: "Mentors" },
              { value: "events", label: "Events held" },
            ],
          },
          { name: "label", label: "Label", type: "text" },
        ],
      },
      { name: "divisionChart", label: "Show members by division", type: "boolean", help: "A bar chart of active members in each of the 8 divisions." },
    ],
  },
  { type: "featuredFounders", label: "Featured founders", description: "Founders marked as featured in the admin panel.", fields: [...heading, limit] },
  { type: "featuredStartups", label: "Featured startups", description: "Verified businesses marked as featured.", fields: [...heading, limit] },
  { type: "featuredClubs", label: "Institutions & clubs", description: "Active campus clubs.", fields: [...heading, limit, ...cta] },
  {
    type: "programmes",
    label: "Programmes",
    description: "Published programmes.",
    fields: [
      ...heading,
      limit,
      { name: "layout", label: "Layout", type: "select", options: [{ value: "detailed", label: "Detailed (programme page)" }, { value: "overview", label: "Overview grid (homepage)" }] },
    ],
  },
  { type: "upcomingEvents", label: "Upcoming events", description: "The next published events, with dates, venues and registration status.", fields: [...heading, limit] },
  { type: "mentorshipLearning", label: "Mentorship & opportunities", description: "Featured mentors, open opportunities and Learning Hub courses.", fields: [...heading, limit] },
  { type: "latestStories", label: "Latest news & stories", description: "Recent published stories and news.", fields: [...heading, limit] },
  {
    type: "partners",
    label: "Partners",
    description: "Partner organisations from the Partners module, or a hand-picked list.",
    fields: [
      ...heading,
      { name: "source", label: "Content", type: "select", options: [{ value: "manual", label: "The list below" }, { value: "module", label: "Published partners from the Partners module" }] },
      { name: "items", label: "Partners", type: "list", itemLabel: "Partner", fields: [{ name: "name", label: "Name", type: "text" }, { name: "logoKey", label: "Logo", type: "image" }, { name: "href", label: "Website", type: "url" }] },
    ],
  },
  {
    type: "steps",
    label: "Steps",
    description: "How-it-works steps.",
    fields: [...heading, { name: "items", label: "Steps", type: "list", itemLabel: "Step", fields: [{ name: "title", label: "Title", type: "text" }, { name: "body", label: "Description", type: "textarea" }] }],
  },
  {
    type: "faq",
    label: "Questions & answers",
    description: "Frequently asked questions, typed here or taken from the FAQs module.",
    fields: [
      ...heading,
      { name: "source", label: "Content", type: "select", options: [{ value: "manual", label: "The questions below" }, { value: "module", label: "Published FAQs from the FAQs module" }] },
      { name: "category", label: "FAQ category (module only)", type: "text", help: "Leave empty to show every published FAQ." },
      { name: "items", label: "Questions", type: "list", itemLabel: "Question", fields: [{ name: "q", label: "Question", type: "text" }, { name: "a", label: "Answer", type: "textarea" }] },
    ],
  },
  { type: "team", label: "Team listing", description: "Team members from the Team module.", fields: [...heading, { name: "group", label: "Group", type: "select", options: [{ value: "TEAM", label: "Our team" }, { value: "ADVISORY", label: "Advisory council" }, { value: "GOVERNANCE", label: "Governance" }] }] },
  {
    type: "cta",
    label: "Call to action",
    description: "Closing banner with buttons and optional ways to join.",
    fields: [
      ...heading,
      { name: "primaryLabel", label: "Primary label", type: "text" },
      { name: "primaryHref", label: "Primary link", type: "text" },
      { name: "secondaryLabel", label: "Secondary label", type: "text" },
      { name: "secondaryHref", label: "Secondary link", type: "text" },
      {
        name: "paths",
        label: "Ways to join",
        type: "list",
        itemLabel: "Path",
        help: "Optional. One entry per audience, e.g. Students, Founders, Mentors, Institutions, Partners.",
        fields: [
          { name: "title", label: "Audience", type: "text" },
          { name: "body", label: "What they can do", type: "textarea" },
          { name: "linkLabel", label: "Link label", type: "text" },
          { name: "href", label: "Link", type: "text" },
        ],
      },
    ],
  },
  {
    type: "media",
    label: "Image, video or document",
    description: "Embed one image with a caption, a YouTube or Vimeo video, or a downloadable document.",
    fields: [
      ...heading,
      { name: "kind", label: "Type", type: "select", options: [{ value: "image", label: "Image" }, { value: "video", label: "Video (YouTube or Vimeo)" }, { value: "document", label: "Document download (PDF)" }] },
      { name: "imageKey", label: "Image", type: "image" },
      { name: "imageAlt", label: "Image description (alt text)", type: "text" },
      { name: "videoUrl", label: "Video address", type: "url", help: "A youtube.com, youtu.be or vimeo.com link." },
      { name: "documentKey", label: "Document", type: "document", help: "Upload PDFs in the Media library." },
      { name: "documentLabel", label: "Download button label", type: "text" },
      { name: "caption", label: "Caption", type: "text" },
    ],
  },
  { type: "gallery", label: "Media gallery", description: "A photo grid from the Media library, filtered by category.", fields: [...heading, { name: "category", label: "Media category", type: "text", help: "e.g. Events. Leave empty for all photos." }, limit] },
  { type: "testimonials", label: "Testimonials", description: "Published testimonials from the Testimonials module (only people who consented).", fields: [...heading, limit] },
  {
    type: "columns",
    label: "Multi-column layout",
    description: "2 or 3 responsive columns with headings, rich text and optional links.",
    fields: [
      ...heading,
      { name: "columns", label: "Column count", type: "select", options: [{ value: "2", label: "2 columns" }, { value: "3", label: "3 columns" }] },
      {
        name: "items",
        label: "Columns",
        type: "list",
        itemLabel: "Column",
        fields: [
          { name: "badge", label: "Badge / eyebrow", type: "text" },
          { name: "title", label: "Heading", type: "text" },
          { name: "body", label: "Body", type: "textarea" },
          { name: "linkLabel", label: "Link label", type: "text" },
          { name: "href", label: "Link", type: "text" },
        ],
      },
    ],
  },
  {
    type: "cards",
    label: "Feature cards",
    description: "Responsive grid of cards with optional images, badges and links.",
    fields: [
      ...heading,
      { name: "columns", label: "Cards per row", type: "select", options: [{ value: "3", label: "3 per row" }, { value: "2", label: "2 per row" }, { value: "4", label: "4 per row" }] },
      {
        name: "items",
        label: "Cards",
        type: "list",
        itemLabel: "Card",
        fields: [
          { name: "imageKey", label: "Image", type: "image" },
          { name: "badge", label: "Badge", type: "text" },
          { name: "title", label: "Title", type: "text" },
          { name: "body", label: "Description", type: "textarea" },
          { name: "linkLabel", label: "Link label", type: "text" },
          { name: "href", label: "Link", type: "text" },
        ],
      },
    ],
  },
  {
    type: "buttonRow",
    label: "Buttons",
    description: "Standalone row of call-to-action buttons.",
    fields: [
      { name: "title", label: "Optional heading", type: "text" },
      { name: "align", label: "Alignment", type: "select", options: [{ value: "left", label: "Left" }, { value: "center", label: "Center" }, { value: "right", label: "Right" }] },
      {
        name: "items",
        label: "Buttons",
        type: "list",
        itemLabel: "Button",
        fields: [
          { name: "label", label: "Label", type: "text" },
          { name: "href", label: "Link", type: "text" },
          { name: "variant", label: "Style", type: "select", options: [{ value: "primary", label: "Primary" }, { value: "outline", label: "Outline" }, { value: "navy", label: "Dark" }] },
        ],
      },
    ],
  },
  {
    type: "newsletter",
    label: "Newsletter signup",
    description: "Inline email subscription banner backed by the newsletter subscriber list.",
    fields: [
      ...heading,
      { name: "buttonLabel", label: "Button label", type: "text" },
      { name: "placeholder", label: "Email placeholder", type: "text" },
    ],
  },
  {
    type: "contactForm",
    label: "Contact form",
    description: "Embedded inquiry form that routes submissions to the Admin Inquiries queue.",
    fields: [
      ...heading,
      { name: "defaultType", label: "Default inquiry category", type: "select", options: [{ value: "GENERAL", label: "General" }, { value: "PARTNERSHIP", label: "Partnership" }, { value: "CAMPUS_CLUB", label: "Campus club" }, { value: "MEDIA", label: "Media" }] },
    ],
  },
  {
    type: "spacer",
    label: "Divider / spacer",
    description: "Visual breathing room or a horizontal divider line between sections.",
    fields: [
      { name: "size", label: "Height", type: "select", options: [{ value: "sm", label: "Small" }, { value: "md", label: "Medium" }, { value: "lg", label: "Large" }] },
      { name: "divider", label: "Show horizontal divider line", type: "boolean" },
    ],
  },
  { type: "block", label: "Reusable block", description: "Shows a reusable block. Edit it once under Content → Reusable blocks and it updates everywhere.", fields: [{ name: "blockId", label: "Block", type: "block", required: true }] },
];

export const SECTION_TYPE_MAP = Object.fromEntries(SECTION_TYPES.map((s) => [s.type, s]));

/** Structured, safe per-section visual style tokens (no raw CSS or script execution). */
export type SectionStyles = {
  surface?: "auto" | "paper" | "mist" | "forest" | "brand";
  bgColor?: string;
  textColor?: string;
  paddingY?: "default" | "none" | "sm" | "lg";
  maxWidth?: "default" | "narrow" | "wide" | "full";
  textAlign?: "left" | "center" | "right";
  borderRadius?: "none" | "sm" | "md" | "lg";
  hideMobile?: boolean;
  hideDesktop?: boolean;
};

const HEX_COLOR = /^#[0-9a-f]{6}$/i;
export function cleanSectionStyles(raw: unknown): SectionStyles {
  if (!raw || typeof raw !== "object") return {};
  const r = raw as Record<string, unknown>;
  const out: SectionStyles = {};
  if (["auto", "paper", "mist", "forest", "brand"].includes(String(r.surface))) out.surface = r.surface as SectionStyles["surface"];
  if (typeof r.bgColor === "string" && HEX_COLOR.test(r.bgColor.trim())) out.bgColor = r.bgColor.trim().toLowerCase();
  if (typeof r.textColor === "string" && HEX_COLOR.test(r.textColor.trim())) out.textColor = r.textColor.trim().toLowerCase();
  if (["default", "none", "sm", "lg"].includes(String(r.paddingY))) out.paddingY = r.paddingY as SectionStyles["paddingY"];
  if (["default", "narrow", "wide", "full"].includes(String(r.maxWidth))) out.maxWidth = r.maxWidth as SectionStyles["maxWidth"];
  if (["left", "center", "right"].includes(String(r.textAlign))) out.textAlign = r.textAlign as SectionStyles["textAlign"];
  if (["none", "sm", "md", "lg"].includes(String(r.borderRadius))) out.borderRadius = r.borderRadius as SectionStyles["borderRadius"];
  if (r.hideMobile === true || r.hideMobile === "on" || r.hideMobile === "true") out.hideMobile = true;
  if (r.hideDesktop === true || r.hideDesktop === "on" || r.hideDesktop === "true") out.hideDesktop = true;
  return out;
}

/** Normalise submitted section data against its field spec (drops unknown keys). */
export function cleanSectionData(type: string, raw: Record<string, unknown>): Record<string, unknown> {
  const def = SECTION_TYPE_MAP[type];
  if (!def) throw new Error("Unknown section type");
  const clean = (fields: FieldSpec[], src: Record<string, unknown>) => {
    const out: Record<string, unknown> = {};
    for (const f of fields) {
      const v = src[f.name];
      if (f.type === "list") out[f.name] = Array.isArray(v) ? v.slice(0, 50).map((it) => clean(f.fields, (it ?? {}) as Record<string, unknown>)) : [];
      else if (f.type === "number") out[f.name] = v === "" || v == null ? undefined : Math.max(0, Math.min(100, Number(v) || 0));
      else if (f.type === "boolean") out[f.name] = v === true || v === "on" || v === "true";
      else if (f.type === "select") out[f.name] = f.options.some((o) => o.value === v) ? v : f.options[0]?.value;
      else out[f.name] = typeof v === "string" ? v.slice(0, 20000) : "";
    }
    return out;
  };
  return clean(def.fields, raw);
}

/** Sections that pull their content from elsewhere, so they can't be saved as a reusable block. */
export const BLOCKABLE_TYPES = SECTION_TYPES.filter((t) => !["block", "pageHeader"].includes(t.type)).map((t) => t.type);

/** Allowed video hosts for the media section; the URL is converted to a privacy-friendly embed address. */
export function videoEmbedUrl(url: string): string | null {
  try {
    const u = new URL(url);
    const host = u.hostname.replace(/^www\./, "");
    if (host === "youtu.be") return /^[\w-]{6,20}$/.test(u.pathname.slice(1)) ? `https://www.youtube-nocookie.com/embed/${u.pathname.slice(1)}` : null;
    if (host === "youtube.com" || host === "m.youtube.com") {
      const id = u.searchParams.get("v") ?? (u.pathname.startsWith("/embed/") || u.pathname.startsWith("/shorts/") ? u.pathname.split("/")[2] : null);
      return id && /^[\w-]{6,20}$/.test(id) ? `https://www.youtube-nocookie.com/embed/${id}` : null;
    }
    if (host === "vimeo.com" || host === "player.vimeo.com") {
      const id = u.pathname.split("/").filter(Boolean).pop();
      return id && /^\d{5,12}$/.test(id) ? `https://player.vimeo.com/video/${id}?dnt=1` : null;
    }
  } catch {
    return null;
  }
  return null;
}

/** Starter layouts for new pages. Each becomes a set of draft sections the editor can change. */
export const PAGE_TEMPLATES: Record<string, { label: string; description: string; sections: { type: string; data: Record<string, unknown> }[] }> = {
  blank: { label: "Blank", description: "Just a page header.", sections: [{ type: "pageHeader", data: {} }] },
  information: {
    label: "Information page",
    description: "Header, text, questions and a closing call to action.",
    sections: [
      { type: "pageHeader", data: {} },
      { type: "richText", data: { title: "Overview", body: "Write the main content here." } },
      { type: "faq", data: { title: "Questions", source: "manual", items: [{ q: "Who is this for?", a: "Explain who can take part." }] } },
      { type: "cta", data: { title: "Ready to take part?", primaryLabel: "Join YSB", primaryHref: "/register" } },
    ],
  },
  programme: {
    label: "Programme or initiative",
    description: "Header, description, how it works, questions and a call to action.",
    sections: [
      { type: "pageHeader", data: { eyebrow: "Programme" } },
      { type: "richText", data: { title: "About the programme", body: "Describe the programme." } },
      { type: "steps", data: { title: "How it works", items: [{ title: "Apply", body: "" }, { title: "Take part", body: "" }, { title: "Grow", body: "" }] } },
      { type: "faq", data: { title: "Questions", source: "manual", items: [] } },
      { type: "cta", data: { title: "Apply now", primaryLabel: "Get started", primaryHref: "/register" } },
    ],
  },
  landing: {
    label: "Campaign landing page",
    description: "Hero, highlights, testimonials, partners and a call to action.",
    sections: [
      { type: "hero", data: { visual: "none", primaryLabel: "Join YSB", primaryHref: "/register" } },
      { type: "ecosystem", data: { title: "What you get", items: [] } },
      { type: "testimonials", data: { title: "In their words", limit: 3 } },
      { type: "partners", data: { title: "With support from", source: "module" } },
      { type: "cta", data: { title: "Be part of it", primaryLabel: "Join YSB", primaryHref: "/register" } },
    ],
  },
  about: {
    label: "About page",
    description: "Header, mission & vision, principles, team listing and call to action.",
    sections: [
      { type: "pageHeader", data: { eyebrow: "About" } },
      { type: "missionVision", data: { mission: "Our mission statement.", vision: "Our vision statement." } },
      { type: "list", data: { title: "Our principles", items: [{ text: "Transparent and community-led" }] } },
      { type: "team", data: { title: "Leadership", group: "TEAM" } },
      { type: "cta", data: { title: "Get involved", primaryLabel: "Join YSB", primaryHref: "/register" } },
    ],
  },
  event: {
    label: "Event landing page",
    description: "Hero, event highlights, schedule steps, FAQs and newsletter signup.",
    sections: [
      { type: "hero", data: { eyebrow: "Flagship event", visual: "none", primaryLabel: "Register now", primaryHref: "/events" } },
      { type: "cards", data: { title: "What to expect", columns: "3", items: [{ title: "Keynotes", body: "Hear from founders and operators." }, { title: "Pitch stage", body: "Watch young founders pitch live." }, { title: "Networking", body: "Meet mentors, investors and peers." }] } },
      { type: "steps", data: { title: "Event schedule", items: [{ title: "Registration", body: "Check in with your QR ticket." }, { title: "Main sessions", body: "Talks, workshops and panels." }, { title: "Closing", body: "Awards and networking." }] } },
      { type: "faq", data: { title: "Event FAQs", source: "manual", items: [] } },
      { type: "newsletter", data: { title: "Get event updates", body: "Be the first to know when seats open.", buttonLabel: "Subscribe" } },
    ],
  },
  award: {
    label: "Award landing page",
    description: "Hero, eligibility columns, judging steps, testimonials and nomination CTA.",
    sections: [
      { type: "hero", data: { eyebrow: "National Awards", visual: "none", primaryLabel: "Nominate a venture", primaryHref: "/awards/nominate" } },
      { type: "columns", data: { title: "Who can apply", columns: "2", items: [{ title: "Eligibility", body: "Youth-led ventures operating in Bangladesh." }, { title: "Judging", body: "Independent jury with conflict-of-interest checks." }] } },
      { type: "steps", data: { title: "Award timeline", items: [{ title: "Nominations", body: "Submit your venture." }, { title: "Verification", body: "Eligibility check." }, { title: "Jury review", body: "Independent scoring." }] } },
      { type: "testimonials", data: { title: "Past finalists", limit: 3 } },
      { type: "cta", data: { title: "Ready to nominate?", primaryLabel: "Start nomination", primaryHref: "/awards/nominate" } },
    ],
  },
  contact: {
    label: "Contact page",
    description: "Page header, embedded contact form and FAQs.",
    sections: [
      { type: "pageHeader", data: { eyebrow: "Contact", body: "Reach out to the Youth Startup Bangladesh team." } },
      { type: "contactForm", data: { title: "Send us a message", defaultType: "GENERAL" } },
      { type: "faq", data: { title: "Common questions", source: "module" } },
    ],
  },
};
