# YSB Design System

How the public website, member dashboards and Admin Panel look, and the rules that keep them consistent.
Tokens live in `packages/ui/src/theme.css` (shared by both apps). The public website adds its type
scale and display utilities in `apps/web/app/globals.css`, scoped to the `.site` class.

## 1. Principles

- **Two registers, one brand.** The public website (`.site`) is editorial and visually rich. Dashboards and the Admin Panel are compact and task-focused. Both use the same colours, components and Inter for UI text.
- **Real data only.** Counts, charts and the district map read from the database at request time. Sections hide themselves when they have nothing to show rather than displaying zeros or placeholders.
- **Varied rhythm.** Homepage and inner pages alternate surfaces (paper, mist, one dark band) and layouts (split headings, editorial lists, ticket cards, index lists, data bands). Avoid stacking identical card grids.
- **Restraint.** One brand colour, one warm accent used sparingly, thin borders, very few shadows, motion only where it explains something.

## 2. Colour tokens

| Role | Token | Value | Use |
|---|---|---|---|
| Primary | `brand-600` | `#006A4E` | Flag green. Primary buttons, links, active nav, progress |
| Primary (hover / text) | `brand-700` / `brand-800` | `#00573F` / `#034634` | Hover states, kickers, link text on light surfaces |
| Primary tints | `brand-50` – `brand-200` | `#EFF8F4` – `#B0DECC` | Selected states, chips, verified badge background |
| Dark surface | `forest` | `#062E22` | Footer, flagship headers (Awards, Events), auth brand panel. One dark band per page |
| Light surface | `mist` | `#F2F6F4` | Page headers, alternating sections, asides |
| Paper | `paper` | `#FFFFFF` | Default page background |
| Accent | `mustard-300/400/600` | `#EFC35A` / `#E2A321` / `#A06C06` | Awards, "now" markers, focus rings on dark. Use sparingly |
| Signal | `signal` / `sun` | `#E4313F` | The flag's red disc: logo, date stamps, unread dots, selected map district. Never for large areas |
| Ink | `ink-900` … `ink-50` | `#101828` … `#F8FAFC` | Text (`ink-900` headings, `ink-600` secondary, `ink-500` meta), borders (`ink-200`) |

Status colours come from the `Badge` / `StatusBadge` component in `packages/ui`: green (approved, verified, active), amber (pending, waitlisted), blue (in review, scheduled), red (rejected, suspended), neutral (draft, closed). Always pair colour with a text label.

Contrast: body text is `ink-700`–`ink-900` on paper/mist (AA+). On `forest`, body text is `white/75` or brighter. Focus rings are `brand-600` on light surfaces and `mustard-300` on dark ones (`.on-dark`).

## 3. Typography

| Face | Token | Used for |
|---|---|---|
| Anek Bangla (variable width) | `--font-display` | Headlines, names, numbers. Set semi-condensed so long English and Bangla titles stay compact |
| Hind Siliguri | `--font-text` | Public-site body text; designed for both Bangla and Latin |
| Inter | `--font-sans` | Dashboards, Admin Panel, form controls |

Public type scale (px): 13 · 15 · 17 · 20 · 24 · 30 · 44 · 68.

| Utility | Size | Use |
|---|---|---|
| `display-1` | 42–68 fluid | Homepage hero, Awards title |
| `display-page` | 35–56 fluid | Inner-page `h1` in `PageHeader` |
| `display-2` | 31–44 fluid | Section headings, profile names |
| `display-3` | 23–30 fluid | Sub-sections, empty-state titles, auth titles |
| `title` / `title-sm` | 20 / 17 | Card titles, block titles |
| `statement` | 21–26 fluid | Mission/vision, pull quotes |
| `numeral` | — | Tabular numbers in stats |
| `text-lead` / `text-body` / `text-small` / `text-meta` | 20 / 17 / 15 / 13 | Intro paragraphs, body, secondary text, metadata |
| `kicker` | 15, semibold, brand-700 | The small line above a heading |

These named sizes are registered with `tailwind-merge` in `packages/ui` (`cn()`), so they combine safely with colour classes.

## 4. Layout, spacing and surfaces

- **Container:** `container-page` (max 1280px; 20 / 28 / 40px side padding).
- **Sections:** `<Section tone>` from `components/site.tsx` gives 64–112px vertical rhythm (`tight` for 48–64px). Tones: `paper`, `mist`, `forest`, `brand`. Use `forest` or `brand` once per page.
- **Grids:** 12 columns on desktop, typically 8 + 4 (detail pages) or 5 + 7 (split sections). Always give mobile an explicit single column (`grid-cols-1`) so long text can't widen the page.
- **Radii:** `--radius-control` 8px, `--radius-card` 12px, `--radius-panel` 20px.
- **Shadows:** `--shadow-lift` (rare, e.g. certificate), `--shadow-pop` (menus, dialogs). Cards use borders, not shadows.

## 5. Components

Shared primitives (`packages/ui`): `Button`/`ButtonLink` (primary, outline, ghost, light, outline-light, danger), `Badge`, `StatusBadge`, `VerifiedMark`, `Card`, `Field`, `Input`, `Select`, `Textarea`, `Checkbox`, `Table`, `Pagination`, `Tabs`, `Alert`, `EmptyState`, `Avatar`, `LogoMark`, `Logo`, `Markdown`.

Form controls read `--control-h`, `--control-fs` and `--label-fs`. The public site sets them to 44px / 15px / 15px; dashboards and the Admin Panel keep the compact 40px / 14px defaults.

Public-site components (`apps/web/components`):

| Component | File | Purpose |
|---|---|---|
| `Section`, `Heading`, `MoreLink`, `Chip`, `Panel`, `Block`, `Facts`, `Breadcrumbs`, `Monogram`, `Portrait` | `site.tsx` | Building blocks for every page |
| `PageHeader`, `HeaderFacts` | `page-header.tsx` | Mist (or forest) inner-page header with breadcrumbs, title and optional facts |
| `ProfileHero`, `ProfileMedia`, `ProfileBody`, `ChipGroup`, `MembersOnly` | `profile.tsx` | Founder, venture, mentor and institution profiles |
| `FounderCard`, `StartupCard`, `StartupRow`, `EventCard`, `DateStamp`, `StoryCard`, `MentorCard`, `MentorRow`, `Availability` | `cards.tsx` | Directory and listing items |
| `DirectoryBar`, `Results`, `DirectoryEmpty` | `filters.tsx`, `directory-client.tsx` | Search, filters, sort, removable filter chips, result count, loading spinner, empty states |
| `ActionForm`, `FInput`, `FSelect`, `FTextarea`, `FCheckbox`, `FPassword`, `FChoiceCards`, `Submit`, `ActionButton` | `form.tsx` | Server-action forms with inline validation, pending states and success/error alerts |
| `FormSection`, `NextSteps` | `form-layout.tsx` | Numbered sections for long forms and "what happens next" asides |
| `AuthTitle`, `AuthSwitch`, `AuthStatus` | `auth.tsx` | Sign-in, registration and recovery pages |
| `DistrictMap` | `district-map.tsx` | Interactive dot map of the 64 districts, shaded from live counts |
| `Sections` | `sections.tsx` | Renders CMS page sections (hero, about, ecosystem, founders, campus, programmes, events, mentorship, impact, stories, CTA…) |

Avatars without a photo use `Monogram`: initials on a tint chosen deterministically from the name. Replace with real photos through the member profile or the CMS media library.

## 6. Page templates

| Template | Pages | Pattern |
|---|---|---|
| Directory | Founders, Startups, Mentors, Investors, Campus, Events, Learning Hub, Opportunities, Stories, News | `PageHeader` → `DirectoryBar` → result count → grid or list → pagination / empty state |
| Profile | Founder, Startup, Mentor, Institution | `ProfileHero` → `ProfileBody` (content blocks + sticky aside with facts and the main action) |
| Detail | Event, Course, Opportunity, Policy | Header band → article column + sticky action panel |
| Editorial | Story, News article | Centered article header and 44rem reading column, related stories |
| Flagship | Awards | Forest hero with live countdown, timeline, category index, weighted criteria |
| Form | Nominate, Campus apply, Contact | `PageHeader` → `FormSection`s + aside with requirements and next steps |
| Auth | Log in, Join, Forgot / Reset password, Verify email, Guardian consent | Split layout: forest brand panel + focused form column |
| CMS | Home, About, Programs, Trust, `/p/[slug]` | Built from `Sections`; editors reorder, enable or disable sections in the Admin Panel |

## 7. Motion

Fast and purposeful: 150–240ms with `--ease-out`. Dropdowns (`drop-in`), the mobile drawer (`slide-in`), dialogs (rise + fade), hover nudges on arrows, and one orchestrated moment on the homepage (headline and district map arrive together). `prefers-reduced-motion` disables all animation in `theme.css`. No parallax or scroll-jacking.

## 8. Accessibility

- Semantic landmarks, a skip link, one `h1` per page, labelled sections.
- Visible focus rings everywhere; keyboard-operable dropdowns, drawer (Escape closes, focus returns) and dialogs.
- Form fields have labels, required markers, hints and inline errors; the first invalid field receives focus.
- Touch targets ≥ 40px; public form controls 44px.
- Colour is never the only signal (status badges carry text; map districts are listed in a select).
- Members under 18 are never shown publicly, and contact details are never displayed.

## 9. Images

Upload authentic photos from YSB programmes through the Admin Panel media library: hero image (when the hero visual is set to "Uploaded image"), story covers, member photos, venture logos and covers. Everything has a designed fallback (district map, monograms, typographic covers), so no page depends on stock photography.

## 10. Dashboards and Admin Panel

Practical rather than decorative: white sidebar (dashboards) or dark sidebar (Admin Panel), compact top bar, Inter at 14px, `PageTitle`, `Stat` tiles, `Card` + `Table` lists, status badges, confirmation dialogs. They share colours and components with the website but not its display type or section rhythm.

## 11. Upgrading an existing installation

`npm run db:migrate` adds `NavigationItem.parentId` (dropdown navigation) and the CMS workflow tables and fields (see `docs/CMS.md`). Run `npm run db:seed` afterwards to add the new CMS roles. The seed never overwrites existing content, so on a database that already has CMS content:

1. **Admin → Navigation:** nest links under Discover, Programs, Stories and About by choosing a parent for each link.
2. **Admin → Pages → Home:** add an "About summary" section and set the hero's Visual to "Live district map" (or upload a photo).

Fresh databases get the new homepage and navigation from `npm run db:seed`.
