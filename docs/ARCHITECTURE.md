# Architecture

## Overview

```mermaid
flowchart LR
  V[Visitors & members] -->|HTTPS| CF[Cloudflare DNS/SSL]
  S[Staff] -->|HTTPS + 2FA| CF
  CF --> NG[Nginx reverse proxy · rate limits]
  NG -->|youthstartupbd.org, api.*| WEB[apps/web · Next.js 16]
  NG -->|admin.*| ADM[apps/admin · Next.js 16]
  WEB --> CORE[packages/core · services, RBAC, validation, audit]
  ADM --> CORE
  CORE --> DB[(PostgreSQL 16 · Prisma)]
  CORE --> ST[(Storage · S3/R2 or local disk)]
  CORE --> SMTP[SMTP provider]
```

* **One database, one service layer, two apps.** Every read and write goes through `packages/core`, so the website, the REST API and the Admin Panel all apply the same validation, permission checks and audit logging. A change made in the Admin Panel shows on the website on the next request, because every page is rendered on demand from the database.
* **Separate admin app.** It runs as its own process with its own host-only `ysb_admin_session` cookie (`SameSite=Strict`, 12 h lifetime by default), requires a staff role with `admin.access`, and requires TOTP 2FA by default. A website session can't be used on the Admin Panel, and members without a staff role can't sign in to it.
* **Server-only enforcement.** Pages check permissions for navigation and redirects, and the core services check them again with `assertCan(actor, "<permission>")`. Hiding a button in the UI is never the only protection.

## Security model

| Concern | Implementation |
|---|---|
| Passwords | Argon2id (`@node-rs/argon2`) |
| Sessions | Random 256-bit token in an HttpOnly cookie. Only its SHA-256 hash is stored (`Session`). Separate WEB and ADMIN session types |
| Brute force | DB-backed rate limits (per IP and per email), a 15-minute lockout after 5 failed attempts, Nginx `limit_req`, and audit entries for failed logins |
| 2FA | RFC 6238 TOTP. Secrets are encrypted with AES-256-GCM (`ENCRYPTION_KEY`). Mandatory for admins (setting). Reset with the server CLI |
| CSRF | Server Actions use Next.js origin checks. REST writes with cookie auth must come from the same origin. Admin cookie is SameSite=Strict |
| XSS | React escaping. CMS Markdown is rendered by a custom renderer that never emits raw HTML. Strict CSP and security headers |
| SQL injection | Prisma parameterised queries. Raw SQL only through tagged templates |
| Uploads | Type checked by magic bytes (PDF/JPEG/PNG/WebP), size limits, random keys. Verification documents go to a **private** bucket/dir and are served only through an authenticated, audit-logged admin route. They are deleted 90 days after a decision (`purge-documents`) |
| Audit | `AuditLog` is append-only. A PostgreSQL trigger rejects UPDATE/DELETE. Records logins, failed logins, content, member status, roles, verification, awards, settings and exports |
| Jury integrity | Conflict-of-interest declaration is required before scoring. Submitted scores are locked by the service **and** by a DB trigger. Jury members see only their own assignments |
| Minors (under 18) | Guardian email and consent link. Profiles are private and excluded from all public search. Adults can't send connection or collaboration requests to minors. In-person event registration requires recorded guardian consent. Staff without `members.sensitive` see masked contact data |
| Safeguarding | "Safeguarding concern" reports and contact inquiries are escalated immediately to everyone with `safeguarding.handle` and appear first in the queue |

## Roles & permissions

There are 32 granular permissions (`packages/core/src/permissions.ts`) and 20 system roles: Super Admin, Administrator, Content Manager, Programme Manager, Membership Manager, Campus Manager, District Coordinator, Divisional Coordinator, Mentor Manager, Awards Manager, Jury Member, Moderator and Report Analyst, plus member roles (Founder, Student, Mentor, Investor, Campus Ambassador, Club Executive, Faculty Advisor). Super Admins can create custom roles with any permission set in **Roles & permissions**. Regional and campus roles are *scoped* (`UserRole.districtId / divisionId / clubId`), so a district coordinator only sees their own district.

## CMS model

`Page` → ordered `PageSection`s. Each section has a whitelisted `type` (hero, rich text, mission/vision, numbered list, ecosystem tiles, live statistics, featured founders/startups/clubs, programmes, upcoming events, mentorship & learning, latest stories, partners, steps, FAQ, team listing, call to action). The admin form for each type is generated from a field spec (`cms-types.ts`). Edits are saved to `draftData`, previewed through a signed, expiring preview link, then published to `data`. Sections can be hidden, reordered, added and deleted, and custom pages are published at `/p/<slug>`. Other managed content: navigation menus (with Bangla labels), team and advisory council, programmes, policies (versioned), announcements and banners, stories and news (draft → published), media library, and website settings (organisation, logo, favicon, contact, social, SEO, Open Graph image, registration, privacy, maintenance mode).

Platform logic, permissions and workflows aren't editable through the CMS. Editors change content only.

## Entity-relationship overview

```mermaid
erDiagram
  User ||--o| Profile : has
  User ||--o| Founder : "is"
  User ||--o| Mentor : "is"
  User ||--o| Investor : "is"
  User ||--o{ UserRole : granted
  Role ||--o{ UserRole : ""
  Role ||--o{ RolePermission : ""
  Permission ||--o{ RolePermission : ""
  User ||--o{ Session : ""
  Division ||--o{ District : ""
  District ||--o{ Upazila : ""
  District ||--o{ Profile : ""
  User ||--o{ Business : owns
  BusinessCategory ||--o{ Business : ""
  Business ||--o{ BusinessTeamMember : ""
  Business ||--o{ VerificationApplication : ""
  VerificationApplication ||--o{ VerificationDocument : ""
  District ||--o{ Institution : ""
  Institution ||--o{ CampusApplication : ""
  Institution ||--o{ Club : ""
  Club ||--o{ ClubMember : ""
  ClubMember ||--o| ClubExecutiveMember : ""
  Club ||--o{ StartupMarket : ""
  StartupMarket ||--o{ StallApplication : ""
  StallApplication ||--o{ SalesRecord : ""
  Club ||--o{ ActivityReport : ""
  Club ||--o{ StartupIdea : ""
  Event ||--o{ EventRegistration : ""
  EventRegistration ||--o| Attendance : ""
  User ||--o{ Certificate : ""
  Mentor ||--o{ MentorshipRequest : ""
  MentorshipRequest ||--o{ MentorshipSession : ""
  Investor ||--o{ InvestorIntroduction : ""
  Business ||--o{ InvestorIntroduction : ""
  User ||--o{ Connection : ""
  User ||--o{ Follow : ""
  User ||--o{ CollaborationRequest : ""
  Opportunity ||--o{ OpportunityApplication : ""
  User ||--o{ SavedItem : ""
  LearningPath ||--o{ Course : ""
  Course ||--o{ Lesson : ""
  Lesson ||--o{ LearningProgress : ""
  AwardProgramme ||--o{ AwardCategory : ""
  AwardCategory ||--o{ Nomination : ""
  Business ||--o{ Nomination : ""
  JuryMember ||--o{ JuryAssignment : ""
  Nomination ||--o{ JuryAssignment : ""
  JuryAssignment ||--o| JuryScore : ""
  Page ||--o{ PageSection : ""
  NavigationMenu ||--o{ NavigationItem : ""
  User ||--o{ Notification : ""
  User ||--o| NotificationPreference : ""
  User ||--o{ ModerationReport : files
```

Other tables: `CampusAmbassador`, `DistrictCoordinator`, `DivisionalCoordinator`, `Story`, `NewsArticle`, `Policy`, `Announcement`, `TeamMember`, `Programme`, `ContactInquiry`, `AuditLog`, `WebsiteSetting`, `MediaAsset`, `EmailToken`, `RateLimitBucket`. Every table has primary keys, foreign keys, unique constraints and indexes. Users, businesses, events, pages, stories, news, courses and opportunities are soft-deleted (`deletedAt`). Full-text name search uses `pg_trgm` GIN indexes.

## Notes on the Prisma setup
The client uses the JS query compiler with the `pg` driver adapter (`engineType = "client"`), so the server needs no native query-engine binary. Migrations are plain SQL in `packages/db/prisma/migrations`. They are applied by `npm run db:migrate` (a small runner that records them in Prisma's own `_prisma_migrations` table) or by `npx prisma migrate deploy`. To change the schema, edit `schema.prisma`, run `npx prisma migrate diff --from-schema-datasource … --to-schema-datamodel … --script` (or `prisma migrate dev` where the schema engine is available), save the SQL as a new numbered migration folder, then run `db:generate`.
