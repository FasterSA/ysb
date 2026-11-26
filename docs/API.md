# REST API — `/api/v1`

Served by the web app (also at `https://api.<domain>/api/v1/…` through Nginx). Responses are JSON: `{ "data": … }` on success and `{ "error": { "code", "message", "fields?" } }` on failure, with the matching HTTP status (400/401/403/404/422/423/429/500).

**Authentication.** Use either the website session cookie (`ysb_session`) or `Authorization: Bearer <session token>`. Cookie-authenticated writes must come from the site's own origin (CSRF protection). Every endpoint is rate-limited per IP.

**Validation.** Request bodies (JSON or form-encoded) are validated with the same Zod schemas the website uses. A 422 response lists field errors in `fields`.

| Method | Path | Auth | Description |
|---|---|---|---|
| GET | `/health` | – | DB, email and storage status (for uptime monitoring) |
| GET | `/founders?q&division&district&founderType&stage&industry&availability&verified=1&cofounder=1&sort&page` | optional | Founder directory (privacy rules applied; minors never listed) |
| GET | `/founders/:slug` | optional | Public founder profile |
| GET | `/startups?q&category&stage&division&district&verified=1&sort&page` | – | Startup directory |
| POST | `/startups` | ✓ | Register a business → `PENDING` verification and admin queue |
| GET | `/startups/:slug` | – | Business profile |
| GET | `/mentors?q&expertise&stage&availability&page` | – | Mentor directory |
| POST | `/mentors/:id/requests` | ✓ | Request mentorship `{ topic, message }` |
| GET | `/investors?sector&stage` | ✓ | Investor directory (no contact details) |
| GET | `/institutions?q&division&district&type&clubStatus` | – | Institution directory |
| POST | `/campus/applications` | ✓ | Campus club application |
| GET | `/events?when=past&type&mode&division&q&page` | – | Events |
| GET | `/events/:slug` | optional | Event with seat counts and your registration |
| POST / DELETE | `/events/:slug/registration` | ✓ | Register (capacity/waitlist/guardian consent rules) / cancel |
| GET | `/opportunities?type&open=all&q` | – | Opportunities |
| GET | `/courses?level&format&path&q` | – | Learning Hub |
| GET | `/stories`, `/news` | – | Published stories and news |
| GET | `/awards/current` | – | Current programme, categories, whether nominations are open, published results |
| GET / POST | `/awards/nominations` | ✓ | Your nominations / submit a nomination |
| POST | `/contact` | – | Contact inquiry `{ type, name, email, subject, message, … }` |
| GET | `/search?q=` | optional | Site-wide search |
| GET | `/pages/:slug`, `/menus/:key`, `/settings/public` | – | CMS content for other clients (for example a mobile app) |
| GET | `/me` | ✓ | Current member, roles and profile |
| GET / POST | `/me/notifications` | ✓ | List notifications / mark all read |
| GET | `/me/export` | ✓ | Download your data (JSON) |
| GET | `/certificates/:code/print` | – | Printable certificate (save as PDF) |

Example:
```bash
curl -s https://api.youthstartupbd.org/api/v1/startups?verified=1&category=agriculture | jq '.data.items[].name'
```

Admin operations aren't exposed through the public API. They run as server actions inside the Admin Panel app, on the admin host and behind 2FA.
