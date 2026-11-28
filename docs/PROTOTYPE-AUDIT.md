# Prototype audit & feature mapping

Source: `youth-startup-bangladesh.html`, a 1.8 MB single-file React build with Tailwind v4 tokens, hash-free client routing, Zustand-style local state and fictional demo data. The audit pulled every route, navigation config, role dashboard config, form, data model and UI string out of the bundle. The prototype kept all data in browser memory and `localStorage`, and many actions only displayed notes such as "Saved in this browser. No email is sent", "Prototype export" or "List editors are a planned CMS feature". In this build, each of those actions now persists to PostgreSQL.

## Design tokens carried over
Brand green `#15803D` (scale 50–900), navy `#101828`, ink neutrals, signal red `#E0322F`, 12–14 px card radius, Inter plus Hind Siliguri (self-hosted), `container-page` at 1240 px, eyebrow style, the "Y-with-dot" logo mark, and the verified mark. The visual density follows the "simple, minimal, institutional" brief: fewer shadows, flat bordered cards, and tables for data.

## Route inventory (prototype → implementation)

| Prototype route | Implemented at | Notes |
|---|---|---|
| `/` | `/` (CMS page `home`) | Every section is editable, reorderable and can be hidden. Statistics are live counts, not fixed numbers |
| `/about` | `/about` (CMS) | Mission/vision, 10 objectives, principles, team, advisory council, governance |
| `/programs` | `/programs` (CMS + Programmes) | |
| `/trust` | `/trust` (CMS) | What a verified badge means; status meanings |
| `/founders`, `/founders/:slug` | same | All prototype filters (division, district, founder type, stage, industry, availability, verification, co-founder) plus sort and pagination; follow, connect, collaborate, report |
| `/startups` | `/startups`, `/startups/:slug` | Category, stage, division, district and verified filters; team, products, recognition, save, report |
| `/mentors` | `/mentors`, `/mentors/:slug` | Request form, availability, ratings from completed sessions |
| — (investor network) | `/investors` (members only), `/dashboard/discover` | Contact details are never public; the founder accepts or declines each introduction |
| `/campus`, `/campus/apply` | `/campus`, `/campus/:slug`, `/campus/apply` | Institution directory, club status, join club, application with school safeguarding rules |
| `/events`, `/events/:slug` | same | Upcoming/past, type/format/division filters, capacity, waitlist, deadline, QR ticket, JSON-LD |
| `/opportunities`, `/opportunities/:slug` | same | Save, application tracker, external application link, partner disclaimer |
| `/awards`, `/awards/nominate` | same | Timeline, 12 categories, weighted rubric, eligibility, results/Hall of Fame once published |
| `/learn` | `/learn`, `/learn/:slug` | Paths, levels, formats, lessons, progress, completion certificate |
| `/stories` | `/stories`, `/stories/:slug` | Category chips; "Pitch a story" goes to the media contact form |
| `/news` | `/news`, `/news/:slug` | |
| `/contact` | `/contact` | General, partnership, campus club, media, member support and safeguarding topics; safeguarding is escalated; honeypot and rate limit |
| `/policies/*` (privacy, safeguarding, code-of-conduct, community-guidelines, terms) | `/policies/:slug` | Plus the Data Retention Policy. Versioned and editable in the Admin Panel |
| `/search` | `/search` | Founders, startups, mentors, events, opportunities, stories |
| `/login`, `/register`, `/forgot-password`, `/onboarding` | same, plus `/reset-password`, `/verify-email`, `/guardian-consent` | Real accounts: Argon2, email verification, guardian consent for under-18s |
| `/dashboard` (role switcher) | `/dashboard` with a role switcher limited to roles the member actually holds | Role-specific overview for all 10 roles |
| `/dashboard/profile` | same | Photo upload; privacy controls (fixed for minors) |
| `/dashboard/businesses`, `/businesses/new` | same, plus `/businesses/:id` | Edit, logo/cover, verification documents, reviewer messages |
| `/dashboard/team` | same | |
| `/dashboard/network` | same | Requests, connections, sent, following, co-founder search, investor introductions |
| `/dashboard/mentorship` | same | Withdraw, sessions, feedback |
| `/dashboard/requests`, `/sessions`, `/expertise` | same | Mentor accept/decline, scheduling, completion, availability |
| `/dashboard/events` | same | QR tickets (SVG), cancel |
| `/dashboard/awards`, `/competitions` | same | Nomination status tracking, withdraw |
| `/dashboard/opportunities`, `/saved` | same | |
| `/dashboard/notifications`, `/settings` | same | Preferences, email opt-in, password, investor application, data export, account deletion |
| `/dashboard/club`, `/club/members`, `/club/committee`, `/club/market`, `/club/reports` | same | Approvals, committee positions (advisor approval), Startup Market (stalls, approvals, sales, winners), monthly reports |
| `/dashboard/ideas`, `/learning`, `/certificates` | same | Certificates have a public verification URL and a printable PDF |
| `/dashboard/discover` | same | Investor discovery of verified, opted-in ventures |
| `/dashboard/region/campuses`, `/region/reports` | same | Scoped to the coordinator's district or division |
| — (jury) | `/dashboard/jury` | Conflict-of-interest declaration, scoring per criterion, locked submission |
| `/admin` | Admin app `/` | Separate subdomain, separate session, 2FA |
| `/admin/analytics` | `/analytics` | Growth, categories, roles, districts, attendance rate |
| `/admin/users` (users, roles, moderation tabs) | `/members`, `/members/:id`, `/roles`, `/moderation`, `/inquiries` | Permission matrix is editable; custom roles |
| `/admin/verification` | `/verification` | Documents from private storage; approve / reject / request more info |
| `/admin/campus` | `/campus` | Applications, clubs, institutions, coordinators, executive approvals, club reports |
| `/admin/events` | `/events`, `/events/new`, `/events/:id` | Registrations, QR check-in, attendance, certificates, reminders |
| `/admin/awards`, `/admin/jury` | `/awards`, `/jury` | Programmes, categories, eligibility workflow, jury assignment, score aggregation, results publishing |
| `/admin/mentors` | `/mentors` | Mentors, investors, sessions |
| `/admin/content` | `/content`, `/content/pages/:id`, `/content/navigation`, `/content/stories`, `/content/team`, `/content/policies`, `/content/announcements`, `/media` | Full CMS with draft → preview → publish |
| `/admin/reports` | `/reports` | 12 report types, CSV and PDF from live data |
| `/admin/audit` | `/audit` | Append-only, searchable, exportable |
| `/admin/settings` | `/settings` | All prototype toggles plus organisation, contact, social, SEO, logo/favicon, maintenance, integrations status |
| — | `/opportunities` (admin), `/learning`, `/notifications` | Modules the master brief requires that the prototype didn't include |
| `/design-system` | `packages/ui` (shared component library) | The prototype's internal component showcase isn't a public page. The same tokens and components live in `packages/ui` and are used across both apps |

## Workflows checked end to end (automated tests)
Registration and login · business registration → pending → admin review → approve/reject/more info → notification → verified badge in directory · campus application → approval → club provisioned → membership approval · event registration with capacity, waitlist and promotion · mentorship request → accept → schedule → complete → feedback · award nomination → eligibility → jury COI → locked score · admin content edit → publish → public site · role permission enforcement.

## Known limits and follow-ups
* **Bangla:** navigation labels switch to Bangla, and the fonts support Bangla throughout. Page content is in English, matching the brief ("future Bangla support"). The next step is to add per-locale fields to CMS sections.
* **Direct messaging:** off, as in the prototype ("Off for MVP"). Members communicate through connection, collaboration, mentorship and introduction requests.
* **Email delivery:** needs SMTP credentials. Until they are set, the platform delivers in-app notifications and tells users email isn't configured instead of pretending.
* **Certificates and PDF reports:** rendered as print-ready HTML (save as PDF from the browser) rather than generated server-side.
* **Upazila:** free-text input linked to the district. A full upazila reference list can be imported into the `Upazila` table.
* **Member story submissions:** routed through the media contact form for editorial review. There is no dedicated submission form yet.
* **Production infrastructure** (domain, VPS, Cloudflare, SMTP, buckets) has to be provisioned by you. Everything else is documented in `DEPLOYMENT.md`.
