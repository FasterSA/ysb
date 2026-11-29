import type { PermissionKey } from "@ysb/core";
export type NavItem = { href: string; label: string; perm: PermissionKey; badge?: string };
export const ADMIN_NAV: { title?: string; items: NavItem[] }[] = [
  { items: [{ href: "/", label: "Dashboard", perm: "dashboard.view" }, { href: "/analytics", label: "Analytics", perm: "reports.view" }] },
  { title: "People", items: [{ href: "/members", label: "Members", perm: "members.view" }, { href: "/roles", label: "Roles & permissions", perm: "members.view" }, { href: "/verification", label: "Verification", perm: "verification.view", badge: "verification" }, { href: "/moderation", label: "Moderation", perm: "moderation.handle", badge: "reports" }, { href: "/inquiries", label: "Inquiries", perm: "inquiries.handle", badge: "inquiries" }] },
  { title: "Ecosystem", items: [{ href: "/startups", label: "Startups", perm: "verification.view" }, { href: "/campus", label: "Campus", perm: "campus.view", badge: "campus" }, { href: "/mentors", label: "Mentors & investors", perm: "mentors.manage" }] },
  { title: "Programmes", items: [{ href: "/events", label: "Events", perm: "events.manage" }, { href: "/opportunities", label: "Opportunities", perm: "opportunities.manage" }, { href: "/awards", label: "Awards", perm: "awards.manage" }, { href: "/jury", label: "Jury", perm: "awards.manage" }, { href: "/learning", label: "Learning", perm: "learning.manage" }] },
  {
    title: "Website Management",
    items: [
      { href: "/website/header", label: "Header & branding", perm: "settings.website" },
      { href: "/website/footer", label: "Footer & newsletter", perm: "settings.website" },
      { href: "/website/themes", label: "Design & themes", perm: "settings.website" },
      { href: "/website/languages", label: "Languages & i18n", perm: "settings.website" },
      { href: "/content/navigation", label: "Navigation menus", perm: "content.view" },
    ],
  },
  {
    title: "Content & CMS",
    items: [
      { href: "/content", label: "Pages", perm: "content.view" },
      { href: "/content/templates", label: "Templates", perm: "content.view" },
      { href: "/content/blocks", label: "Reusable blocks", perm: "content.view" },
      { href: "/content/review", label: "Review queue", perm: "content.view", badge: "review" },
      { href: "/content/stories", label: "News & stories", perm: "content.view" },
      { href: "/content/faqs", label: "FAQs", perm: "content.view" },
      { href: "/content/testimonials", label: "Testimonials", perm: "content.view" },
      { href: "/content/partners", label: "Partners", perm: "content.view" },
      { href: "/content/team", label: "Team & programmes", perm: "content.view" },
      { href: "/content/policies", label: "Policies", perm: "content.view" },
      { href: "/content/announcements", label: "Announcements", perm: "content.view" },
      { href: "/media", label: "Media library", perm: "content.view" },
    ],
  },
  {
    title: "Automation & Integrations",
    items: [
      { href: "/notifications", label: "Notifications", perm: "notifications.send" },
      { href: "/workflows", label: "Workflow builder", perm: "workflows.manage" },
      { href: "/integrations", label: "Integration hub", perm: "integrations.manage" },
    ],
  },
  {
    title: "Administration",
    items: [
      { href: "/staff", label: "Staff & approvals", perm: "roles.manage" },
      { href: "/reports", label: "Reports", perm: "reports.view" },
      { href: "/security", label: "Security center", perm: "security.manage" },
      { href: "/backups", label: "Backups & recovery", perm: "backups.manage" },
      { href: "/audit", label: "Audit log", perm: "audit.view" },
      { href: "/settings", label: "Platform settings", perm: "settings.website" },
    ],
  },
];
