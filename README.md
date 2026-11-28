# Youth Startup Bangladesh — National Youth Entrepreneurship Platform

*Where Young Ideas Become Ventures.*

A database-driven platform rebuilt from the interactive prototype (`youth-startup-bangladesh.html`). It has two separate Next.js applications that share one PostgreSQL database and one service layer:

| App | Default port | Production host | Purpose |
|---|---|---|---|
| `apps/web` | 3000 | `youthstartupbd.org` (+ `api.` for REST) | Public website, member dashboards for 10 roles, and REST API `/api/v1` |
| `apps/admin` | 3001 | `admin.youthstartupbd.org` | Admin Panel: CMS, operations, RBAC, analytics, audit log |

```
packages/
  db/     Prisma schema (73 models), migrations, seed (reference data + CMS content + optional demo data), migration runner
  core/   Business logic used by both apps: auth, sessions, 2FA, RBAC, validation (Zod), audit log, notifications,
          email, storage, and services for every module. Permission checks run here, on the server.
  ui/     Design system (tokens, buttons, forms, tables, badges, alerts, markdown renderer)
apps/web, apps/admin
e2e/      Playwright end-to-end tests
deploy/   Nginx, PM2 and backup configuration
docs/     Architecture & ERD, API reference, deployment guide, prototype audit
```

## Quick start (development)

Requirements: Node.js 22+, PostgreSQL 16 (with the `pg_trgm` extension available).

```bash
cp .env.example .env              # set DATABASE_URL and ENCRYPTION_KEY at minimum
ln -sf ../../.env apps/web/.env && ln -sf ../../.env apps/admin/.env
npm install
npm run db:generate
psql "$DATABASE_URL" -c "CREATE EXTENSION IF NOT EXISTS pg_trgm"   # as a superuser, once
npm run db:migrate                # applies packages/db/prisma/migrations
npm run db:seed                   # geography, roles, CMS content, policies, awards 2027, first Super Admin
npm run db:seed:demo              # OPTIONAL: fictional prototype data for staging/QA (never in production)
npm run dev:web                   # http://localhost:3000
npm run dev:admin                 # http://localhost:3001
```

`db:seed` prints a one-time Super Admin password if `SEED_ADMIN_PASSWORD` is blank. The Admin Panel requires two-factor authentication (TOTP) on first sign-in. You can change this under Settings → Security.

### Demo accounts (only after `db:seed:demo`)
All use the password `DemoPass!2026`. The demo seed also turns off mandatory admin 2FA so you can test quickly; turn it back on in Settings.

| Role | Email |
|---|---|
| Founder | `nusrat-jahan@demo.ysb.invalid` (and the other 19 prototype founders, `<slug>@demo.ysb.invalid`) |
| Student / club member | `student@demo.ysb.invalid` |
| Mentor | `farhana-rahman@demo.ysb.invalid` |
| Investor | `investor@demo.ysb.invalid` |
| Campus ambassador / Club executive / Faculty advisor | `ambassador@…`, `club.exec@…`, `faculty@demo.ysb.invalid` |
| District / Divisional coordinator | `district.coord@…`, `division.coord@demo.ysb.invalid` |
| Jury member | `jury@demo.ysb.invalid` |
| Website & CMS (Admin Panel) | `webadmin@` (Website Administrator), `content@` (Content Manager), `editor@`, `reviewer@`, `media@demo.ysb.invalid` |
| Staff (Admin Panel) | `content@`, `programmes@`, `membership@`, `campus.manager@`, `mentor.manager@`, `awards@`, `moderator@`, `analyst@demo.ysb.invalid` |

## Scripts

| Command | What it does |
|---|---|
| `npm run build` | Generate Prisma client and build both apps |
| `npm run start:web` / `start:admin` | Run production servers (use PM2 in production: `deploy/ecosystem.config.cjs`) |
| `npm run db:migrate` | Apply migrations. The runner writes to Prisma's `_prisma_migrations` table, so `npx prisma migrate deploy` works interchangeably |
| `npm run db:seed` / `db:seed:demo` | Seed (idempotent) |
| `npm test` | Integration tests (Vitest) against an isolated `ysb_test` database (set `TEST_DATABASE_URL`) |
| `npm run test:e2e` | Playwright end-to-end tests against running web + admin apps with demo data |
| `npm run typecheck` | TypeScript across packages and apps |
| `npx tsx packages/db/scripts/publish-scheduled.ts` | Publish scheduled CMS content that is due (PM2 runs it every minute as `ysb-scheduler`) |
| `npx tsx packages/db/scripts/admin-tools.ts …` | Ops CLI: `reset-2fa <email>`, `grant <email> <role>`, `purge-documents` (retention) |

## Testing

- **35 integration tests** (`packages/core/test`). The 12 in `cms.test.ts` cover the publishing workflow and its permissions, approval rules, pending edits on live content, revisions and restore, scheduled publishing, unpublish/archive, draft data never leaking to public reads, page duplication, SEO validation, testimonial consent, reusable-block protection, media upload validation, in-use protection and replacement, and website vs platform settings permissions. The others cover authentication, lockout, admin/web session separation, 2FA enforcement, minors' privacy and safeguarding, the full business registration → verification → verified-badge workflow, rejection/more-info/resubmission, upload type-sniffing, permission enforcement, campus application → club approval → membership, event capacity/waitlist/promotion, guardian-consent gating, check-in certificates, the mentorship lifecycle, awards (eligibility, conflict-of-interest declaration, score locking enforced by a database trigger, finalist verification rule), CMS draft → publish, settings permissions, and audit-log immutability.
- **11 Playwright end-to-end tests** (`e2e/`) cover the CMS review path (editor submits a news article, reviewer approves, publisher publishes, it appears on the website), registration, login, form validation, event registration, mentorship request, award nomination, business registration and admin verification, campus application and admin approval, admin content editing appearing on the public site, server-side role enforcement in the Admin Panel, and REST API auth.

Login and registration are rate-limited, so repeated e2e runs from one IP can hit the limits. Clear the limits in development with `DELETE FROM "RateLimitBucket";`.

## Documentation
- `docs/CMS.md`: content management guide: publishing workflow, page builder, modules, media, SEO, roles and permissions
- `docs/DESIGN-SYSTEM.md`: colour and type tokens, components, page templates, accessibility, and upgrade notes for the redesigned public website
- `docs/ARCHITECTURE.md`: architecture, ERD, security model, CMS model
- `docs/API.md`: REST endpoints
- `docs/DEPLOYMENT.md`: VPS, Nginx, PM2, Cloudflare, HTTPS, backups, monitoring
- `docs/PROTOTYPE-AUDIT.md`: page inventory and feature checklist mapping every prototype feature to its implementation

## What you need to configure
1. **Domains and DNS.** Point `@`, `www`, `admin` and `api` at the VPS through Cloudflare, and set `APP_URL` and `ADMIN_URL`.
2. **`ENCRYPTION_KEY`.** Generate it with `openssl rand -hex 32`. It is required in production, and losing it invalidates stored 2FA secrets.
3. **Email (SMTP).** Until this is set, only in-app notifications are sent, and the UI says so.
4. **Storage (optional).** For S3-compatible storage such as Cloudflare R2, set up two buckets: a public one and a private one. Without it, files are kept on local disk under `STORAGE_LOCAL_DIR`, which you must back up.
5. **Real content.** Replace the team names marked "To be announced" and the contact details, then publish the policies once they are final. They are seeded as "0.9 — draft for consultation", as in the prototype.
