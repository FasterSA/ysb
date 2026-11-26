/**
 * Whitelisted CMS section types. The admin form is generated from these field specs and the
 * public site has one renderer per type. Editors change content, never code or permissions.
 */
export type FieldSpec =
  | { name: string; label: string; type: "text" | "textarea" | "url" | "image"; help?: string; required?: boolean }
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
      { name: "body", label: "Introduction (Markdown)", type: "textarea" },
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
  { type: "richText", label: "Text block", description: "Heading and paragraphs (Markdown supported).", fields: [{ name: "title", label: "Heading", type: "text" }, { name: "body", label: "Body (Markdown)", type: "textarea" }] },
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
    description: "Partner and supporter names or logos.",
    fields: [
      ...heading,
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
    description: "Frequently asked questions.",
    fields: [...heading, { name: "items", label: "Questions", type: "list", itemLabel: "Question", fields: [{ name: "q", label: "Question", type: "text" }, { name: "a", label: "Answer", type: "textarea" }] }],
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
];

export const SECTION_TYPE_MAP = Object.fromEntries(SECTION_TYPES.map((s) => [s.type, s]));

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
