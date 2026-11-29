# YSB Content Management System

Everything visitors see on the public website is stored in the database and edited in the Admin Panel (`admin.youthstartupbd.org`). This guide covers what each part does, who can do what, and how publishing works.

## 1. Quick answers

| I want to… | Go to |
|---|---|
| Change the homepage | Website content → Pages → **Home**. Open a section, edit, then **Save & publish** (or **Save draft** and submit for review) |
| Edit an informational page (About, Programs, Trust…) | Website content → Pages → the page |
| Create a new page | Website content → Pages → **Create a page**, choose a template. It's published at `/p/your-address` |
| Publish a news article | Website content → News & stories → **News & announcements** → **New news article** |
| Schedule something for later | Open the page or article → Publishing → **Schedule** (Bangladesh time) |
| Change menu links | Website content → Navigation. Choose a parent to put a link in a dropdown |
| Change the header logo, layout, footer, newsletter or theme | Website Management → **Header & branding** / **Footer & newsletter** / **Design & themes** |
| Add languages or manage translations | Website Management → **Languages & i18n** |
| Manage page templates | Content & CMS → **Templates** |
| Create staff accounts or configure approval rules | Administration → **Staff & approvals** |
| Build no-code automations or configure integrations | Automation & Integrations → **Workflow builder** / **Integration hub** |
| Monitor active sessions, security incidents or backups | Administration → **Security center** / **Backups & recovery** |
| Upload or replace an image | Content & CMS → Media library |
| Change a page's SEO title, description or share image | Open the page → **Page settings & SEO** |
| Hide a page from Google | Open the page → Page settings & SEO → **Hide from search engines** |
| Restore an older version | Open the page/article/policy → **Revision history** → Restore |

## 2. Publishing workflow

Pages, news and stories move through these states:

```
Draft ──submit──▶ In review ──approve──▶ Approved ──publish──▶ Published
  ▲                  │ return with notes      │ schedule ─▶ Scheduled ─(time)─▶ Published
  └──────────────────┴────────────────────────┘
Published / any ──unpublish──▶ Draft (offline)      any ──archive──▶ Archived (offline) ──restore──▶ Draft
```

- **Live content and pending edits are separate.** Once something has been published, visitors keep seeing the published version while you edit. The status shows the state of your edits (Draft, In review…), and the editor shows "Live on the website" with "Pending changes". Changes go live only when they are published.
- **Approval rule.** With *Settings → Publishing → Require a reviewer's approval* on (the default), content can only go live from **Approved**, unless the publisher also holds the Review permission (Content Manager, Website Administrator, Super Admin).
- **Scheduling.** Scheduled items go live automatically within a minute of the chosen time (the website checks on page views; the `ysb-scheduler` PM2 job checks every minute).
- **Preview.** Every editor has a **Preview** button that opens the unpublished version through a signed link valid for 30 minutes. Previews are never indexed.
- **Review queue.** Website content → Review queue lists everything in review, approved or scheduled, oldest first. The sidebar shows how many items await review.

Policies, FAQs, testimonials, partners and announcements use a simpler Draft → Published flow. Changing something that is already published needs the Publish permission.

## 3. Page builder

A page is an ordered list of **sections**. Each section type has its own form; the layout and design come from the website, so pages always match the brand.

| Section | Use it for |
|---|---|
| Hero, Page header | The top of a page |
| About summary, Mission & vision, Text block, Numbered list, Steps | Explaining things. Text blocks use the rich-text editor |
| Ecosystem overview, Programmes, Featured founders / startups, Institutions & clubs, Upcoming events, Mentorship & opportunities, Latest news & stories, Team listing, Live statistics | Live content from the platform's database |
| Image, video or document | One image with caption, a YouTube/Vimeo video, or a PDF download |
| Media gallery | A photo grid from the Media library, filtered by category |
| Questions & answers | Typed in place, or taken from the FAQs module (adds FAQ structured data for search engines) |
| Testimonials, Partners | From the Testimonials and Partners modules |
| Call to action | Closing banner with buttons and "ways to join" |
| Reusable block | A block from Website content → Reusable blocks |

Sections can be added, edited, hidden, reordered and deleted. On a live page, reordering, hiding and deleting take effect immediately and therefore need the Publish permission.

**Templates.** New pages start from *Blank*, *Information page*, *Programme or initiative* or *Campaign landing page*. Everything in a template can be changed.

**Duplicate** copies a page (as an offline draft) including its unpublished edits.

**Reusable blocks** are written once and placed on any page. Saving a block updates every page that uses it, so only publishers can edit blocks. A block can't be deleted while a page uses it.

**Rich-text editor.** Text is stored as Markdown, which can't contain scripts. The toolbar adds headings, bold, italic, links, lists, quotes, dividers and images from the Media library; **Preview** shows exactly what the website renders.

## 4. Content modules

| Module | Notes |
|---|---|
| News & stories | Categories, author, cover image, featured flag, SEO fields, workflow, revisions, preview |
| Programmes | Website content → Team & programmes |
| Opportunities & competitions, Events, Learning Hub & courses, Awards | Their own sections of the Admin Panel (Programmes group) |
| FAQs | Question, answer (Markdown), category, order |
| Testimonials | Quote, name, role, organisation, photo. **Publishing requires recorded consent** |
| Partners | Name, type, description, logo, website, order |
| Policies | Versioned; publishing sets the effective date and saves a revision |
| Announcements | The bar above the header; optional start/end dates and member notification |
| Team & advisory council | Website content → Team & programmes |
| Founders, startups, mentors, investors, institutions, clubs, Startup Markets | Ecosystem and Programmes sections: review, verification, approval, rejection, featuring and publishing of member-submitted content |

## 5. Media library

- Upload JPG, PNG, WebP or PDF up to 8 MB. Files are checked by their content, not their extension.
- Images need alt text. Large images are resized to 2,400 px wide and compressed automatically; dimensions are recorded so pages don't jump while loading.
- Search by name, alt text or caption; filter by category and type.
- **Replace** uploads a new version and updates every page, block, article and setting that used the old file.
- **Delete** is blocked while a file is in use, and the details panel lists where it's used.
- Uploaders can edit their own files; Media Managers and above can edit anyone's.

## 6. SEO

Per page and per article: SEO title, meta description, social share title/description/image (pages), canonical URL, and *Hide from search engines*. Website-wide defaults live in Settings → SEO defaults, including a switch that blocks all indexing for staging sites.

Generated automatically:
- `/sitemap.xml`: live, indexable pages, news, stories, events, courses, opportunities, policies and public directory profiles.
- `/robots.txt`: points to the sitemap and keeps dashboards, previews and the API out of search.
- Structured data: Organization and WebSite (homepage), NewsArticle/Article (news and stories), FAQPage (FAQ sections), Event (event pages).
- Canonical, Open Graph and X (Twitter) card tags on every CMS page and article.

## 7. Roles and permissions

All checks run on the server; hiding a button is only a convenience.

| Permission | What it allows |
|---|---|
| `content.view` | See CMS content in the Admin Panel |
| `content.edit` | Create and edit drafts, submit for review, restore revisions |
| `content.review` | Approve or return submitted content |
| `content.publish` | Publish, schedule, unpublish, archive, delete; change live pages' order, visibility and SEO; edit reusable blocks |
| `media.upload` | Upload media and edit their own files |
| `media.manage` | Edit, replace and delete any file |
| `settings.website` | Branding, theme, header, footer, contact, social, SEO, language, maintenance |
| `settings.manage` | Everything in `settings.website` plus registration, privacy, security and the publishing approval rule |

| Role | view | edit | review | publish | media.upload | media.manage | settings.website | settings.manage |
|---|---|---|---|---|---|---|---|---|
| Super Admin | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| Website Administrator | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | |
| Content Manager | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | | |
| Editor | ✓ | ✓ | | | ✓ | | | |
| Reviewer | ✓ | | ✓ | | | | | |
| Media Manager | ✓ | | | | ✓ | ✓ | | |

Custom roles can combine these permissions under People → Roles & permissions.

## 8. History and audit

- **Revisions:** a snapshot is saved every time a page, article or policy is published, and before every restore. Restoring puts the old version back as pending changes; nothing goes live until it's published again.
- **Audit log:** every create, edit, submit, approve, return, publish, schedule, unpublish, archive, delete, restore, upload, replace and settings change is recorded with who and when (Organisation → Audit log). The audit table can't be edited or deleted, even directly in the database.

## 9. Language

English is the content language today. Navigation items, the header button and other interface labels already have Bangla versions, and the language switch can be turned on or off in Settings → Language & maintenance. The data model keeps Bangla labels next to English ones, so translated page content can be added later without restructuring.

## 10. Technical notes

- Services: `packages/core/src/services/cms.ts` (workflow, revisions, scheduling, blocks, modules, media) and `content.ts` (public reads, sections, navigation).
- Public reads use `cms.LIVE` (`publishedAt` set and not archived) and never return `draftData`, `draft` or reviewer notes.
- Section types are whitelisted in `packages/core/src/cms-types.ts`; submitted data is cleaned against each type's field list. Video embeds accept only YouTube and Vimeo and use privacy-enhanced players (the CSP allows only those two frames).
- Brand theme overrides are injected only when they differ from the defaults; the colour is validated as a hex value and the font is chosen from a fixed list.
- Migration: `packages/db/prisma/migrations/20261128000000_cms_workflow`. Existing published pages, news and stories keep working; `publishedAt` becomes the "live" marker.
- Scheduler: `npx tsx packages/db/scripts/publish-scheduled.ts` (run every minute by PM2's `ysb-scheduler` app, or by cron).
- Tests: `packages/core/test/cms.test.ts` (12 integration tests) and `e2e/cms.spec.ts` (browser test of the full review path).
