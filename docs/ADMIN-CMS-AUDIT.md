# Admin & CMS Audit — Youth Startup Bangladesh

*Phase 0 deliverable. Repository state audited on 2026-11-28, before any upgrade work. Every statement below was checked against the source code, not taken from the README.*

## 1. Repository facts

| Item | Verified value |
|---|---|
| Apps | `apps/web` (public site, member dashboards, REST `/api/v1`, port 3000) and `apps/admin` (Admin Panel, port 3001), both Next.js 16 / React 19 / Tailwind 4 |
| Shared packages | `packages/core` (services, RBAC, validation, audit, storage, email), `packages/db` (Prisma schema, SQL migrations, seed), `packages/ui` (design system) |
| Database | PostgreSQL + Prisma 6.19 with the `pg` driver adapter (`engineType = "client"`) |
| Prisma models | **72** in `schema.prisma` (the README says 73) |
| Enums | 22 |
| Migrations | 5 hand-written SQL migrations, applied by `packages/db/scripts/migrate.ts` (compatible with `_prisma_migrations`) |
| Permissions | 34 permission keys in `packages/core/src/permissions.ts` (ARCHITECTURE.md says 32) |
| System roles | 23 (16 staff/coordinator roles + 7 member roles) |
| Tests | 35 Vitest integration tests (`packages/core/test`), 11 Playwright tests (`e2e/`) |
| Source size | about 15,000 lines of TypeScript/TSX, excluding seed JSON |

## 2. Architecture assessment

The project is already a **modular monolith**: two Next.js front ends over one service layer (`packages/core`) and one database. Every mutation goes through a core service that calls `assertCan(actor, permission)` and `audit(...)`. Admin pages call `requireAdmin()` (session + 2FA) and then the service, which checks permissions again. This is a sound base, and it stays: the upgrade extends `packages/core` with new services and adds Admin routes rather than introducing new deployables.

**Strengths kept as-is**
- Server-side authorisation in services, never only in the UI.
- Append-only `AuditLog`, with a DB trigger blocking UPDATE/DELETE.
- Separate admin session cookie (`SameSite=Strict`), TOTP 2FA, Argon2id, lockout and rate limiting.
- CMS workflow with live/pending separation (`PageSection.draftData`, article `draft`), signed preview tokens, revisions, scheduled publishing and a cron script.
- Upload type sniffing, size limits, private bucket for verification documents, in-use protection for media and reusable blocks.
- Jury score locking enforced in the service **and** by a DB trigger.

## 3. Feature inventory: existing, partial, missing

Legend: ✅ working · 🟡 partial · ❌ missing

### 3.1 Website management
| Requirement | Status | Where / gap |
|---|---|---|
| Site name, tagline, description, logo, favicon | ✅ | `settings.organisation` (single logo only) |
| Header/footer logo variants, mobile logo, logo size | ❌ | One `logoKey` for everything |
| Contact info, social links | ✅ | `settings.contact`, `settings.social` (5 fixed networks) |
| Header CTA, login/search toggles | ✅ | `settings.header` |
| Sticky / transparent header, header colours, mobile nav options | ❌ | Hard-coded in `apps/web/components/header.tsx` |
| Footer columns | 🟡 | Three fixed menus (`footer-explore`, `footer-organisation`, `footer-policies`) with hard-coded column titles |
| Newsletter area in footer | ❌ | No newsletter model or form |
| Footer colours / layout | ❌ | Hard-coded |
| Announcement bar | ✅ | `Announcement` model + Admin page |
| Navigation menus, one dropdown level, ordering, Bangla labels | ✅ | `NavigationMenu` / `NavigationItem` |
| External-link flag / new tab per item | ❌ | Not modelled |
| SEO defaults, indexing switch | ✅ | `settings.seo` |
| Maintenance mode | ✅ | `settings.site` |
| Preview of header/footer before publishing | ❌ | Settings apply immediately, no draft |

### 3.2 Pages and page builder
| Requirement | Status | Where / gap |
|---|---|---|
| Create / edit / duplicate / delete (soft) / archive / restore / publish / unpublish / schedule / preview / revisions / SEO / slug | ✅ | `cms.ts` + `content.ts`, Admin `content/pages/[id]` |
| System-page protection | ✅ | `Page.isSystem` (cannot delete or change slug), homepage cannot be unpublished |
| Pages for directories (Founders, Startups, Events, Mentors…) | 🟡 | Only `home`, `about`, `programs`, `campus`, `trust` and custom `/p/<slug>` pages come from the CMS. Directory and transactional pages have hard-coded headers (`PageHeader` props in each route) |
| Section types | ✅ 23 types | Whitelisted in `cms-types.ts` with generated forms |
| Generic elements (heading, button, cards, columns, spacer, gallery from manual images, contact form, newsletter) | 🟡 | `richText`, `media`, `gallery` (by category) exist; no columns/cards/button/spacer/contact/newsletter elements |
| Per-section styling (background, padding, width, alignment, colours, responsive visibility) | ❌ | Fixed tones in `sections.tsx` |
| Drag-and-drop reordering | ❌ | Up/down buttons only |
| Duplicate section, copy/paste section | ❌ | |
| Undo/redo, autosave | ❌ | Explicit save only |
| Device preview (desktop/tablet/mobile) | ❌ | Preview opens in a new tab; web CSP sets `frame-ancestors 'none'`, so the preview can't be embedded |
| Save section as reusable block | ❌ | Blocks are created empty, then filled in |
| Page visibility / access (members-only pages) | ❌ | |
| Language-specific page content | ❌ | |

### 3.3 Templates and blocks
| Requirement | Status | Gap |
|---|---|---|
| Templates | 🟡 | 4 code-defined templates (`PAGE_TEMPLATES`); no DB templates, no "save page as template", categories, default, duplicate, import/export |
| Reusable blocks | 🟡 | Create, edit, delete with in-use protection. Missing: category, search, duplicate, usage list, version history |

### 3.4 Design system and themes
| Requirement | Status | Gap |
|---|---|---|
| Brand colour + heading font | ✅ | `settings.theme`, injected as CSS variables in `apps/web/app/layout.tsx` |
| Full token set (secondary/accent/surface/text colours, radius, shadows, container width, typography scale) | ❌ | Tokens are static in `packages/ui/src/theme.css` |
| Multiple themes, light/dark, preview, activation, scheduling, history, rollback | ❌ | |
| Separate dashboard theme | ❌ | |
| Restricted custom CSS | ❌ | |

### 3.5 Multilingual
| Requirement | Status | Gap |
|---|---|---|
| Language switch | 🟡 | Hard-coded English ⇄ Bangla cookie toggle (`settings.site.banglaEnabled`) |
| Language registry (add/enable/default) | ❌ | `en`/`bn` are hard-coded |
| Translated navigation | 🟡 | `NavigationItem.labelBn` column only |
| Translated pages, SEO, slugs, UI strings, notification templates | ❌ | |
| Translation status and machine translation | ❌ | |

### 3.6 Media / DAM
| Requirement | Status | Gap |
|---|---|---|
| Upload (JPG/PNG/WebP/PDF ≤ 8 MB), sniffing, optimisation, dimensions | ✅ | `cms.uploadMedia` |
| Alt text required for images, captions, category | ✅ | |
| Replace with reference rewrite, in-use protection, usage list | ✅ | `replaceMedia`, `mediaUsage` |
| Folders, tags, bulk actions | ❌ | Single `category` string |
| Duplicate detection | ❌ | No checksum stored |
| Version history | ❌ | Replace deletes the old file |
| Crop / resize derivatives, thumbnails | ❌ | Only automatic downscale on upload |
| Storage usage monitoring | ❌ | |
| Private media assets with signed URLs | 🟡 | Private storage exists for verification documents only |
| Video files | ❌ | Video only via YouTube/Vimeo embed |

### 3.7 Workflow and approvals
| Requirement | Status | Gap |
|---|---|---|
| Draft → Review → Approved → Scheduled → Published, archive, unpublish, restore | ✅ | `cms.transition` |
| Return with notes (revision requested) | ✅ | `return` → DRAFT with `reviewNote` |
| Explicit "Rejected" state | ❌ | Rejection is modelled as return |
| Single global approval switch | ✅ | `settings.cms.requireApproval` |
| Approval rules per content type, multi-stage approval | ❌ | |
| Review queue | ✅ | `/content/review` |
| Approval workflows for other modules (verification, campus, events, nominations) | ✅ (module-specific) | Each module has its own decision flow; not configurable |

### 3.8 RBAC and staff
| Requirement | Status | Gap |
|---|---|---|
| Custom roles with any permission set | ✅ | `members.saveRole` |
| Role duplicate / disable | ❌ | |
| Granular module × action permissions | 🟡 | 34 coarse permissions (e.g. one `events.manage`) |
| Staff account creation / invitation | ❌ | Staff must first register on the website, then be granted roles |
| Privilege-escalation guard | 🟡 | Only Super Admin can grant Super Admin; **a `roles.manage` holder can create a role containing permissions they do not hold** (escalation path) |
| Re-authentication for sensitive actions | ❌ | |
| Role/permission changes audited | ✅ | |

### 3.9 Dashboard, notifications, automation
| Requirement | Status | Gap |
|---|---|---|
| Admin dashboard | 🟡 | Fixed KPI page (`(panel)/page.tsx`) |
| Customisable widgets / per-user layouts | ❌ | |
| In-app notifications + email (when SMTP is set) + preferences | ✅ | `notify.ts` |
| Notification templates, delivery logs, retries, campaigns, segments, SMS/push | ❌ | Broadcast form exists (in-app only) |
| Workflow / business-rules builder | ❌ | |

### 3.10 Integrations, security, backup
| Requirement | Status | Gap |
|---|---|---|
| Integration status | 🟡 | Settings page shows DB / SMTP / storage status read from env vars |
| Integration hub, encrypted credentials, tests, logs, webhooks, API keys | ❌ | |
| Password policy | 🟡 | Fixed minimum (8 characters) |
| Session visibility / revocation by the user | ❌ | Sessions are stored but not shown |
| Login history / failed logins | 🟡 | Recorded in the audit log, no dedicated view |
| IP restrictions for admin | ❌ | |
| Passkeys / WebAuthn | ❌ | |
| Backups | 🟡 | `deploy/backup.sh` (`pg_dump` + `tar`, server cron). No status, history, verification or restore workflow in the app |

### 3.11 Platform modules (Phase 4 scope)
All modules exist with Admin pages and core services: members, roles, verification, startups/categories, campus (applications, institutions, clubs, executives, coordinators, activity reports), mentors & investors, events (registrations, waitlist, check-in, certificates, reminders), opportunities, awards (programmes, categories, nominations, jury, locked scores, results), learning (courses, lessons, paths), moderation, inquiries, notifications, reports/analytics, audit log. Gaps are mainly breadth: no bulk import, no member merge, no custom registration forms or profile fields, no membership categories/renewal, no event feedback, no course enrolment entity (progress is per lesson).

### 3.12 Financial
No payment, invoice, donation, sponsorship or ticket-price entities exist. `SalesRecord` records Startup Market stall sales and is not a payment system. **Financial management stays a pending business decision**, as the brief requires.

## 4. Bugs and weaknesses found

| # | Severity | Finding | Action |
|---|---|---|---|
| B1 | High (security) | `saveRole` lets any `roles.manage` holder grant permissions they don't hold, including `settings.manage` and `roles.manage` itself, to a role they can assign to themselves through `setMemberRoles` | Fixed in Phase 3: permissions not held by the actor can't be granted (Super Admin excepted), and users can't change their own roles |
| B2 | Medium | `packages/db/seed/demo.ts` passes `districtId` together with a nested `institution.connect`, which Prisma rejects, so `db:seed:demo` fails for every founder | Fixed (Phase 4) |
| B3 | Medium | Test global setup requires the `psql` binary | Fixed: uses the `pg` driver and creates the test DB if it's missing |
| B4 | Low | `ARCHITECTURE.md` and the README misstate the model and permission counts | Docs updated |
| B5 | Low | `setSectionVisibility`, `moveSection` and `deleteSection` don't record a revision, so a deleted section can't be restored | Deletion now snapshots the page first |
| B6 | Info | The admin app's CSP is correct; the web app's `frame-ancestors 'none'` blocks embedded device preview | Preview route allows framing by `ADMIN_URL` only |

## 5. Plan

The work is incremental. Each phase adds a migration, services in `packages/core`, Admin routes, tests and docs. Progress, decisions and next steps are tracked in `docs/ADMIN-CMS-IMPLEMENTATION-STATUS.md`.

1. **Phase 1 — Website control:** header/footer/branding settings, footer columns, navigation flags, a theme engine (tokens, multiple themes, preview, activate, schedule, rollback, restricted CSS), a page-builder upgrade (section styles, new elements, drag-and-drop, duplicate, copy/paste, save as block, autosave, undo/redo, device preview), DB templates, a richer block library.
2. **Phase 2 — Multilingual & DAM:** language registry, translations for pages, menus and UI strings with fallback and status, folders/tags/checksums/versions/derivatives/storage stats for media.
3. **Phase 3 — Staff & permissions:** granular permission catalogue, role duplicate/disable, escalation guards, staff accounts, re-authentication, per-content-type approval rules with multi-stage approval.
4. **Phase 4 — Modules:** demo seed fix and module gaps.
5. **Phase 5 — Dashboard & automation:** widget dashboard with saved layouts, notification templates/deliveries/campaigns, workflow builder with execution history.
6. **Phase 6 — Integrations & security:** integration hub with encrypted credentials and real connection tests, webhooks, API keys, session management, login history, IP allowlist, password policy, security incidents.
7. **Phase 7 — Backup:** encrypted, checksummed logical backups with verification, history, retention, off-site upload and a guarded restore workflow.
8. **Phase 8 — QA & docs.**
