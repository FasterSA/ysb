/**
 * Permission catalogue and system roles.
 * Permissions are enforced server-side in services (never client-only).
 */
export const PERMISSIONS = {
  // Admin access
  "admin.access": ["admin", "Sign in to the Admin Panel"],
  "dashboard.view": ["admin", "View platform overview statistics"],
  // Content
  "content.view": ["content", "View CMS content"],
  "content.edit": ["content", "Create and edit pages, sections, menus, news, stories, policies"],
  "content.review": ["content", "Review submitted content: approve or return it with notes"],
  "content.publish": ["content", "Publish, schedule, unpublish, archive and delete content"],
  "media.upload": ["content", "Upload media and edit details of their own uploads"],
  "media.manage": ["content", "Edit, replace and delete any media item"],
  // Members
  "members.view": ["members", "View member records"],
  "members.edit": ["members", "Edit permitted member profile fields"],
  "members.status": ["members", "Suspend, deactivate and restore accounts"],
  "members.sensitive": ["members", "View sensitive data (minors, guardian info, contact details)"],
  "roles.manage": ["members", "Assign roles and edit role permissions"],
  // Verification & startups
  "verification.view": ["startups", "View verification queue and documents"],
  "verification.decide": ["startups", "Approve or reject verification"],
  "business.manage": ["startups", "Feature, suspend and remove business listings; manage categories"],
  // Campus
  "campus.view": ["campus", "View institutions, clubs and applications"],
  "campus.manage": ["campus", "Approve campus applications, manage clubs and coordinators"],
  "region.reports": ["campus", "Review club activity reports in assigned region"],
  // Events & opportunities
  "events.manage": ["events", "Create events, manage registrations, attendance and certificates"],
  "opportunities.manage": ["events", "Publish opportunities"],
  // Mentorship / investors
  "mentors.manage": ["mentorship", "Approve mentors and investors, monitor requests and sessions"],
  // Learning
  "learning.manage": ["learning", "Create and publish courses, paths and lessons"],
  // Awards
  "awards.manage": ["awards", "Manage programmes, categories, nominations and jury assignments"],
  "awards.publish": ["awards", "Publish award results"],
  "jury.score": ["awards", "Score assigned nominations"],
  // Moderation & safety
  "moderation.handle": ["moderation", "Handle moderation reports"],
  "safeguarding.handle": ["moderation", "Handle safeguarding escalations"],
  "inquiries.handle": ["communication", "Handle contact inquiries"],
  "notifications.send": ["communication", "Send announcements and notifications"],
  // Reports
  "reports.view": ["reports", "View analytics and generate reports"],
  "reports.export": ["reports", "Export data (CSV/PDF)"],
  // Settings & audit
  "settings.website": ["settings", "Change website settings: branding, theme, header, footer, contact, social, SEO, language, maintenance"],
  "settings.manage": ["settings", "Change platform settings: registration, privacy, notifications, security (includes website settings)"],
  "workflows.manage": ["settings", "Create, edit, publish and simulate automation workflows"],
  "integrations.manage": ["settings", "Configure external integrations, webhooks and API keys"],
  "security.manage": ["settings", "Manage active admin sessions, security incidents and IP allowlists"],
  "backups.manage": ["settings", "Create, verify and restore platform backups"],
  "audit.view": ["settings", "View audit logs"],
} as const satisfies Record<string, [string, string]>;

export type PermissionKey = keyof typeof PERMISSIONS;
const ALL = Object.keys(PERMISSIONS) as PermissionKey[];

type RoleDef = { key: string; name: string; staff: boolean; description: string; permissions: PermissionKey[] };

export const SYSTEM_ROLES: RoleDef[] = [
  // Staff roles (admin panel)
  { key: "super_admin", name: "Super Admin", staff: true, description: "Full control including roles and settings", permissions: ALL },
  {
    key: "administrator", name: "Administrator", staff: true, description: "Runs day-to-day platform operations",
    permissions: ALL.filter((p) => p !== "roles.manage"),
  },
  {
    key: "website_admin", name: "Website Administrator", staff: true, description: "Owns the public website: content, publishing, media, navigation and website settings",
    permissions: ["admin.access", "dashboard.view", "content.view", "content.edit", "content.review", "content.publish", "media.upload", "media.manage", "settings.website", "audit.view"],
  },
  {
    key: "content_manager", name: "Content Manager", staff: true, description: "Website content, review and publishing",
    permissions: ["admin.access", "dashboard.view", "content.view", "content.edit", "content.review", "content.publish", "media.upload", "media.manage", "opportunities.manage"],
  },
  {
    key: "editor", name: "Editor", staff: true, description: "Writes and edits content, then submits it for review",
    permissions: ["admin.access", "dashboard.view", "content.view", "content.edit", "media.upload"],
  },
  {
    key: "reviewer", name: "Reviewer", staff: true, description: "Approves submitted content or returns it with notes",
    permissions: ["admin.access", "dashboard.view", "content.view", "content.review"],
  },
  {
    key: "media_manager", name: "Media Manager", staff: true, description: "Maintains the media library",
    permissions: ["admin.access", "dashboard.view", "content.view", "media.upload", "media.manage"],
  },
  {
    key: "programme_manager", name: "Programme Manager", staff: true, description: "Events, opportunities and learning",
    permissions: ["admin.access", "dashboard.view", "events.manage", "opportunities.manage", "learning.manage", "content.view", "media.upload", "reports.view", "notifications.send"],
  },
  {
    key: "membership_manager", name: "Membership Manager", staff: true, description: "Members and verification",
    permissions: ["admin.access", "dashboard.view", "members.view", "members.edit", "members.status", "verification.view", "verification.decide", "business.manage", "moderation.handle", "inquiries.handle"],
  },
  {
    key: "campus_manager", name: "Campus Manager", staff: true, description: "Institutions, clubs and coordinators",
    permissions: ["admin.access", "dashboard.view", "campus.view", "campus.manage", "region.reports", "members.view", "events.manage", "reports.view"],
  },
  {
    key: "district_coordinator", name: "District Coordinator", staff: false, description: "Coordinates clubs in one district",
    permissions: ["campus.view", "region.reports"],
  },
  {
    key: "divisional_coordinator", name: "Divisional Coordinator", staff: false, description: "Coordinates districts in one division",
    permissions: ["campus.view", "region.reports"],
  },
  {
    key: "mentor_manager", name: "Mentor Manager", staff: true, description: "Mentors, investors and sessions",
    permissions: ["admin.access", "dashboard.view", "mentors.manage", "members.view"],
  },
  {
    key: "awards_manager", name: "Awards Manager", staff: true, description: "Awards programmes and jury",
    permissions: ["admin.access", "dashboard.view", "awards.manage", "awards.publish", "verification.view"],
  },
  { key: "jury_member", name: "Jury Member", staff: false, description: "Scores assigned nominations", permissions: ["jury.score"] },
  {
    key: "moderator", name: "Moderator", staff: true, description: "Moderation and safeguarding",
    permissions: ["admin.access", "dashboard.view", "moderation.handle", "safeguarding.handle", "members.view", "inquiries.handle"],
  },
  {
    key: "report_analyst", name: "Report Analyst", staff: true, description: "Read-only analytics and exports",
    permissions: ["admin.access", "dashboard.view", "reports.view", "reports.export"],
  },
  // Member roles (public platform)
  { key: "founder", name: "Founder", staff: false, description: "Builds ventures", permissions: [] },
  { key: "student", name: "Student", staff: false, description: "Student member", permissions: [] },
  { key: "mentor", name: "Mentor", staff: false, description: "Approved mentor", permissions: [] },
  { key: "investor", name: "Investor", staff: false, description: "Approved investor", permissions: [] },
  { key: "campus_ambassador", name: "Campus Ambassador", staff: false, description: "Represents YSB on a campus", permissions: [] },
  { key: "club_executive", name: "Club Executive", staff: false, description: "Club executive committee member", permissions: [] },
  { key: "faculty_advisor", name: "Faculty Advisor", staff: false, description: "Staff advisor for a campus club", permissions: [] },
];

/** Member-facing dashboard roles in display order (prototype: role switcher). */
export const DASHBOARD_ROLES = [
  "founder",
  "student",
  "mentor",
  "investor",
  "campus_ambassador",
  "club_executive",
  "faculty_advisor",
  "district_coordinator",
  "divisional_coordinator",
  "jury_member",
] as const;
export type DashboardRole = (typeof DASHBOARD_ROLES)[number];

export const ROLE_LABELS: Record<string, string> = Object.fromEntries(SYSTEM_ROLES.map((r) => [r.key, r.name]));
