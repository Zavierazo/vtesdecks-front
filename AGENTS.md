# AGENTS.md — Project Guidance for AI Assistants

> **Keep this file updated.** When the tech stack, architecture, or key conventions change, update the relevant section here before starting other work. Do not add changelogs — only general structural/architectural guidance.

---

## Project Overview

**VTESDecks** is an Angular PWA for the _Vampire: The Eternal Struggle_ (VTES) trading card game.
Live at **vtesdecks.com**. Backed by a separate Spring Boot API (`vtesdecks-back`).

Features: card browser, TWD deck browser, deck builder, collection manager, proxy generator, metagame stats, AI deck-building assistant, daily card game (Vtesdle), and multi-device Web Push notifications.

---

## Tech Stack

| Concern    | Tool/Version                                         |
| ---------- | ---------------------------------------------------- |
| Framework  | Angular 22 (standalone components)                   |
| Language   | TypeScript 6 (strict mode)                           |
| Styling    | SCSS + Bootstrap via `@ng-bootstrap/ng-bootstrap` 21 |
| i18n       | `@jsverse/transloco` 8                               |
| Auth       | JWT via `@auth0/angular-jwt`, Google OAuth           |
| State      | Custom Signal-based store (no NgRx)                  |
| Charts     | `ng2-charts` + `chart.js`                            |
| Markdown   | `marked` + DOMPurify                                 |
| Errors     | Sentry 10                                            |
| Analytics  | `ngx-google-analytics`                               |
| Testing    | Vitest                                               |
| Deployment | Cloudflare Workers (Wrangler 4)                      |
| PWA        | `@angular/service-worker`                            |
| Push       | Angular `SwPush` + VAPID Web Push backend            |

---

## Commands

```bash
npm start              # Dev server → http://localhost:4200
npm run build          # Production build
npm test               # Unit tests (Vitest)
npm run lint           # ESLint
npm run pretty         # Prettier format
npm run wrangler:dev   # Local Cloudflare Workers
npm run wrangler:deploy # Deploy to Cloudflare
```

Dev environment points to `http://localhost:8080/api/1.0`.

---

## Architecture

### Standalone Components + Lazy Routing

All feature modules are lazy-loaded via `loadChildren` in the router. No shared NgModule wrappers — components are standalone.

### State Pattern (Signal Store)

Each domain has three files in `src/app/state/<domain>/`:

- `*.store.ts` — `signal()`-based state container, persisted to LocalStorage/SessionStorage
- `*.service.ts` — business logic, API calls, store mutations
- `*.query.ts` — reactive selectors returning Observables

State domains: `auth`, `crypt`, `library`, `deck`, `deck-builder`, `deck-view`, `decks`, `comments`, `set`, `vtes-ai`.

### HTTP Interceptor

`http-monitor.interceptor.ts` — adds locale/version query params and cache-control headers to API requests. Transient-error retries (10 retries, 5 s delay) are limited to GET/HEAD and POST requests explicitly marked as safe to repeat with `RETRY_REPEATABLE_POST`. Additive creates, collection imports, email sends, tagged deck saves, and other POST requests that can duplicate effects must remain unmarked; ordinary saves may opt in when the deck already has an ID.

### Guards

- `CanActivateUser` — redirects unauthenticated users, opens login modal
- `CanDeactivateComponent` — unsaved-changes confirmation

### Advertising

The home sponsor slot renders the ordered list from GET /home/banners. The backend selects active banners by request country and priority from home_banner, currently returning at most one. Admins edit the ordered list through /admin/home/banners. Legacy home_ad flags serve older clients only. Supporters skip the request. Pending requests render nothing and empty or failed responses use the slot's AdSense fallback.

### Push Notifications

`PushNotificationService` owns the browser subscription lifecycle, permission state, per-browser account ownership, and backend synchronization. Push is offered from the notification offcanvas and uses the Angular service worker; the authenticated API under `/user/notifications/push` stores one subscription per browser/device.

The production service worker prefetches all JavaScript bundles and core media during installation so every route is immediately offline-capable. Production builds retain hidden JavaScript sourcemaps for Sentry, while `src/.assetsignore` prevents Wrangler from publishing maps and `src/_headers` defines browser caching for fingerprinted assets.

### Reusable Browser Searches

Client-side Crypt and Library name searches share `matchesCardName` and `compareCardNames` in `card-name-search.utils.ts`, covering canonical names, translated names, and aliases with the same normalization, fuzzy, and regex matching. Autocomplete queries rank the complete matching catalog before limiting results; callers must use the same comparator when combining catalogs. Backend searches retain their own contracts.

Crypt, Library, and Deck browser URLs are normalized through `search-query.utils.ts`, which owns the supported query-parameter allowlists, defaults, and canonical ordering. `SearchFeaturesService` keeps recent filtered searches on-device, synchronizes named presets for authenticated users through `/user/search-presets`, and falls back to local persistence when that API is unavailable; browser components must keep Angular query parameters as their source of truth so copied links and restored searches remain interchangeable.

Crypt and Library shop filters use the fixed platform catalog in `card-shops.ts`, support per-shop include/exclude selection, and load current in-stock card IDs on demand through `/cards/shops/{platform}/in-stock-card-ids`. Multiple included shops use union semantics and excluded shops are subtracted; this volatile availability must stay in memory and must not be added to the IndexedDB-backed card catalogs.

Card shop offers expose optional seller, country and continent metadata. The backend preserves the cheapest offer per card, platform, printing, language and seller; country and continent are not part of offer identity. All platforms, including eBay, use the existing compact summary until Show more reveals all retained sellers and printings. Display the seller for any platform when provided; the backend omits only the seller name tcgmarket from API responses while preserving its stored identity. Show a compact country flag from FlagCDN inside the shop badge before its text, falling back to the uppercase country code if the icon is unavailable. When country is absent, use continent instead: the European flag for EU, and a globe with the uppercase continent code otherwise. Never interpret continent codes as country codes. Keep the localized country or continent name as the accessible label and tooltip. Missing seller values remain null. Deploy the card-shop migration and backend before the frontend.

CardInfo keeps its compact shop summary and opens the separate CardShopOffersModalComponent from Show more. The modal owns offer loading, filtering, retry and empty states. Compact multi-select dropdown menus live in the sticky Shop/Seller, Printing and Language headers; Shop/Seller groups Shop, Seller, Country and Continent. Multiple values use OR within one filter and AND across filters, with shared chips for removing individual selections. Options remain stable and preserve full-list offer order. Set filter labels resolve abbreviations through SetQuery, retaining printing suffixes and the original received name when unknown; filter identities and printing image previews keep the raw offer set. Show location flags beside shop/seller, preview the exact printing on hover/focus through SetTooltipComponent, and show availability only for explicitly out-of-stock offers. Keep the affiliate disclosure fixed in the footer. Preconstructed decks and summary totals stay in CardInfo. CardInfo retains device-session offer/filter state for reopening the same card and discards it on card changes. Close the modal on card changes or component destruction and cancel pending modal requests. Never persist these filters or add API changes.

### Offline card browsing

Crypt, Library and sets restore from IndexedDB before background refresh. Catalog data and locale/version metadata are committed atomically. Card catalog refreshes retain the current catalog while loading, then atomically replace it with the complete backend response, removing IDs no longer returned. Deck Builder initialization waits for both catalog refreshes to complete before validation; unavailable card metadata produces a validation error without discarding deck entries. Catalog updates are automatic, without settings controls. An offline section in authenticated `/user/settings` manages optional card-image downloads on this device; images use dedicated Cache Storage and IndexedDB metadata, with normal browser/CDN HTTP caching and decoded-image validation before replacement. Image fetches use the default cache mode so cache headers and CDN invalidation control freshness. CardImagePipe returns a URL string synchronously and owns one image subscription per view, replacing it only when the resolved card URL changes and releasing it on destruction. Views check Cache Storage first with a bounded read and image-decode validation. Cached copies stay stable on screen while viewed images are refreshed in the background once per application visit when online, including after reconnecting. Successful refreshes are reused for the rest of that visit; failures retain the cached copy and may retry on a later view. Updated images appear when a new view loads them. Cache misses, corrupt images, or unavailable storage fall back to the CDN URL online and save a validated copy in the background. Offline views may use the cached original printing or the card back. OfflineImagesService owns blob lifetimes through Observable teardown, without a global active-view registry. Explicit image updates remain available in offline settings. Angular's service worker owns app assets only. The shell shows a red connectivity banner while offline and a brief green confirmation only after reconnecting. Offline-only card notices must not appear during online loading. Connectivity distinguishes missing network from server failures; network-dependent filters are hidden and inactive offline while retaining their URL values for reconnection. Account data and server-saved deck loading remain online-only; new decks use automatic local drafts. Business API calls remain in ApiDataService; CDN requests belong to OfflineImagesService. Storage failures must be visible.

Builder library selectors react to catalog updates so newly available card types are reflected without editing or reloading the deck.

### Builder editing header

Deck Builder validation separates deck-wide errors from Crypt and Library errors. Deck-wide messages appear in a dedicated section immediately above Crypt; card-section messages stay with their section. Advent naming, publication, release-percentage, archetype and unavailable checks use deck-wide errors, preserving their sanitized inline links and save blocking. Pending Advent checks block saving through a separate validation flag, without displaying a loading error. Rechecking the same challenge retains the previous result until the new check finishes so quantity edits do not repeatedly shift the layout. These errors are transient builder state and must clear when resolved or leaving the challenge. Starting a new, empty Advent archetype challenge loads its card statistics through AdventBuilderService before the builder becomes editable, using TOURNAMENT_365 to match the archetype page. Seed Crypt and Library with cards whose appearanceRate is at least 0.85, using their typical number of copies. Preserve challenge metadata and never overwrite saved decks, restored drafts or edits made while loading. These cards are an editable starting point; the 85% threshold is not a submission rule and no change from the starter is required.

The builder has a non-sticky editing header with the name and compact save controls sharing a row when space permits, followed by an always-visible Markdown description editor and grouped actions. Draft status and a small Show changes link sit beneath Save within the compact save area, aligned as a group with the name input. Comparison totals and details appear below the primary row only when expanded. The builder sets --markdown-editor-min-height for a shorter empty, unfocused editor; focus or existing content restores the standard minimum height, and the shared Markdown editor continues to grow with content. Import, Export and Share retain their specific menus. The optional version-label input and Save button share an aligned input group; visibility sits beside it within one compact save area. Header action buttons use the blue primary palette, except Delete, which uses the danger palette. Existing save, draft, sharing and action eligibility contracts remain unchanged.

### Shared deck presentation

The builder and read-only deck page share compact header, grouped-action and Crypt/Library presentation rules through `deck-shared/_deck-presentation.scss`. Keep these rules scoped to the two components. The deck page uses Deck, Test & output and Collection action groups, with existing permission checks; its rendered Markdown description remains fully visible below the non-sticky header. The bookmark sits beside the title; views and ratings use equally sized statistic tiles with a prominent views count; mobile uses reduced padding and typography with no minimum height, keeping both tiles side by side from 400px and stacking them below 400px. Eligible voters see a persistent rating invitation above the directly editable hearts; read-only ratings use a community-rating label. After a successful vote, the hearts retain the selected personal score and its label appears alongside the server-refreshed community count and average. The API does not expose the prior individual score, so personal scores are only shown for successful votes in the current view. Deck warnings and errata use bordered notices with an amber accent. The Similar Decks section is omitted when no matching decks are returned. Compact Share buttons match the other header actions while retaining square inner split-button corners. Snapshots reuse this presentation while retaining their restricted actions.

### Unsaved deck comparison

The builder keeps an session-only `baseline` containing a copied list of cards from the account load or last successful save. Draft/history restoration and imports into an existing deck retain that baseline; new decks and clones reset it. The inline comparison ignores metadata and considering-only changes and uses the shared quantity-difference utility. Only card quantities are compared. Baselines are never persisted in local drafts. Builder editing is disabled while an account save is pending.

### Card quantities

Deck and picker quantities use `CardQuantityComponent` to display a number until clicked, then an inline editor. List quantities keep their existing placement without a colored background. Grid editing uses neutral minus and plus buttons around the clickable quantity. Direct edits commit on Enter or blur, cancel on Escape, and accept nonnegative safe integers. Updates go through `DeckBuilderService.setCardQuantity` for validation and draft saving. Zero retains an existing considering card. Shared card displays opt in explicitly. On phones, editable Crypt and Library list rows use tighter gutters; Crypt places card details below the name alongside the quantity controls, preserving full names and metadata.

### Card-picker deck panel

Crypt and Library pickers reuse the browser filter-chip builders and sort control. Result counts cover all filtered matches before pagination; pagination must retain the captured recommendation ranking. Individual chip removal preserves other selections, and Reset retains the existing deck-derived initialization rules.

The Deck Builder keeps four independent sort choices in its editing state, one for each deck card list and one for each card picker. They survive saves and picker reopenings and reset when opening a different deck or starting a new editing session. Picker filter resets retain the chosen field and direction. Plain-text name searches of at least four characters temporarily use best name match. The read-only deck view, including snapshots, remembers its Crypt and Library sort choices independently in browser storage.


Crypt and Library list-row artwork uses the shared `CardArtBackgroundComponent` to clip canonical full-card images with CSS. It loads through `OfflineImagesService`, preserves the source-pixel crop rectangles and responsive background alignment, and hides unavailable artwork. List rows must not request separate `cropImage` assets.

Crypt and Library grid cards share their styles. On phones, each card image fills its column up to the grid card's maximum size, regardless of the image's intrinsic dimensions.

Initial Crypt and Library requests use the normal transient-error retry policy when no local catalog is available. Refreshes with a local catalog remain background requests. A snapshot with a catalog error retries on reconnect or when the app returns to the foreground.

Crypt and Library picker modals share a live deck panel using the existing Crypt and Library list components. A labeled show/hide button in the search toolbar controls its device-local split-view preference, independently of the Markdown editor. The panel is available only when the modal content is wide enough; the filters, catalog results and deck have separate scroll containers, and infinite scrolling must target the catalog container explicitly. The panel reads the builder state independently of catalog filters and changes quantities through the existing builder service.

Builder recommendation quantities refresh three seconds after deck edits. A single service-owned RxJS subscription debounces all refreshes by three seconds, then uses switchMap to replace the previous request. A previous response may update badges during the debounce pause. Crypt and Library pickers keep a snapshot of recommendation priority IDs and deck statistics for ranking, refreshed only on opening or search, filter, and sort changes. Infinite scrolling reuses that snapshot; live recommendation badges and quantity changes must not reorder results. Recommendation priority applies only to relevance sorting.

### Custom deck tags and shared searches

Deck custom tags are stored separately from generated tags: at most three unique lowercase ASCII alphanumeric values of 1–10 characters. They participate in search but never in generated-tag behavior. The builder exposes custom tags through a count-bearing dropdown button matching the Deck action buttons in the header. Its compact editor and format guidance appear inside the dropdown, which stays open while adding or removing tags. Builder saves and local drafts preserve them; clones start empty. My decks autocomplete combines generic tags with only the current owner's custom tags. The Deck browser uses one responsive toolbar across device sizes. Share search is available for every deck-search type, with New Deck beside it in My decks; search presets and Filters or Reset form a second group that wraps after them. The Searches label stays visible on phones, and active filter chips have spacing below the toolbar. The Share search action uses the native browser share API when available and copies only when it is unavailable; cancellation is silent, while the explicit Copy link action always copies. Shared My decks URLs use the public username filter, omit account-specific favorite/collection filters with a notice, and preserve the other filters and order. Shared searches retain existing viewer permissions: anonymous visitors see public decks, while signed-in viewers may also see their own or bookmarked private decks. Valid typed tags appear as selectable custom suggestions, so filters do not require separate entry instructions.

### My decks management

My decks and the read-only deck page use a component-scoped management service. The deck page exposes visibility only for owned community decks, excluding snapshots; successful mutations patch both list and matching detail state without resetting builder state or replacing card contents. Visibility, collection tracking, share and delete occupy a compact right-side rail outside the navigation link. The rail preserves the original centered title, stats placement and card content layout. Deck Preview spans the main card column, and expanded previews span the full card width. The private visibility action uses the same incognito icon as the title indicator. Backend quick-action endpoints and mutations belong to the existing ApiDeckBuilderController and ApiDeckBuilderService; index refreshes are triggered by MessageProducer.publishDeckSync, without additional direct DeckIndex refreshes. Visibility updates only publication state; tracking and deletion use their existing endpoints. Actions never reset builder state. Confirm deletion using the shared recoverable/permanent dialog. Publishing checks current server-side deck validity before confirmation and revalidates at mutation time; invalid decks remain private. Sharing, unpublishing and tracking act directly. Each deck disables its actions while a request is pending. DeckValidation receives deck metadata and an explicit card list; the builder service loads saved cards only for visibility shortcuts. Public community-deck builder saves validate submitted cards before changing the saved entity or writing any deck/card rows, in warning-only mode: invalid results or validation errors are logged without blocking the save. Existing frontend save validation remains enforced.

### Local drafts

The Deck Builder automatically saves each editing session to `LocalDeckDraftsService`, using the deck name as its draft label. Returning to the new-deck builder offers a picker to restore a draft with its selected public/private status, delete unwanted drafts, or start fresh; there is no dedicated draft-save menu. Drafts are device-local and do not expire automatically. Legacy recovery slots are migrated without deleting them until the new write succeeds. Leaving unsaved work offers keep draft, discard draft, or continue editing; the stored-draft message requires a successful write. `CanDeactivateComponent` must return a component's Observable decision rather than treating it as a truthy boolean. Successfully saving to the account removes the active local draft for both new and existing decks. Further edits automatically create a recovery draft linked to the saved deck ID. Storage failures are visible and must not replace the editor or remove a draft.

### Local builder drafts

Drafts of existing decks are linked to their saved deck ID and offered only when reopening that deck; the new-deck picker lists only drafts without a saved deck ID. Saving an existing deck clears its linked recovery draft. Restoring an existing-deck draft preserves its server identity and selected visibility.

### Deck Snapshots

Encode snapshot metadata as URL search parameters so punctuation is escaped when sharing. Check the HTTP URL limit for the metadata even when card pairs are moved to the fragment. Oversized snapshots show a sharing error, while opening an existing snapshot only requires decoding it.

`/deck/snapshot?name=...&author=...&description=...&cards=id=quantity;id=quantity` opens a public, read-only deck snapshot with metadata and ordered card pairs in the query so social previews retain the complete link. Continue accepting card pairs in fragments for older links and use that format when moving the cards into the HTTP request would exceed Cloudflare's URL limit. Legacy compressed `#v1=...` links are rejected. The query and fragment are bounded to 128 KiB in total, and decoded content to 256 KiB. Snapshots contain only name, author, description and card ID/quantity pairs. Zero quantities are accepted for backward compatibility and omitted when reading or creating a snapshot. They reuse `DeckComponent`, its HTML and styles through snapshot route data, with local state instead of the normal deck resolver/store. Social/view-tracking endpoints, exports and original-deck actions are disabled in snapshot mode. Card details and derived statistics come from the current catalogs. Sharing from the builder captures unsaved form values and cards with positive quantities without saving the draft. Cloning creates a new private draft without an original deck ID. Snapshot metadata is centrally defined as noindex. Links are self-contained, not authenticated statements of authorship. Encoding and decoding use browser APIs without additional dependencies.

### Verified Archon linking

Authenticated users can link Archon through server-side OAuth with PKCE and `profile:read`. The backend stores only the verified VEKN ID in the existing `user` table, separately from deck ownership. Redis holds pending authorizations for ten minutes and successful access tokens for one hour; refresh tokens are not retained or renewed. DeckFactory resolves tournament attribution once into a separate internal field when building cached decks and summaries. Linking, disconnecting and profile updates refresh matching tournament decks through the existing deck-sync messages. API responses expose the displayed author through `ApiDeck.user`, selecting the verified player for linked tournament decks and the real owner otherwise; the historical `author` remains unchanged. Ownership, filtering and mutation permissions always use the real internal owner, and the frontend uses `owner` for management actions. Full public profiles expose the verified VEKN ID as a string and an optional direct Archon profile URL resolved from the existing player catalog; when the Archon UID is unavailable, show the VEKN ID without a link. Compact user identities omit these fields. The public profile lists matching tournament decks before community decks, with independent pagination. Disconnecting clears the user's VEKN ID and temporary Redis data without changing archived decks. OAuth callback parameters are captured only in memory and removed before analytics load; all API calls remain in ApiDataService.

### Achievements

The backend owns the achievement catalog and permanently records each earned tier or repeatable occurrence. It calculates `achievementPoints` on request by summing the current catalog value of each earned record, including historical awards. Points are never persisted. The full deck view shows the displayed author's positive total in the same shield used in the public profile's Show achievements control. The profile also displays zero. The control spans the bottom of the profile header and expands the achievement list within the same card. Visitors load earned families from `/public/user/{username}/achievements` on expansion; owners start expanded with the catalog and progress from `/user/achievements`. Frontend components use stable family IDs for translations and display the server's points and awarded status.

Advent Challenger and Advent Completionist record one permanent occurrence per edition after a player publishes eligible decks for one or all 24 distinct challenge days, respectively. The backend anchors historical `earnedDates` to their editions, and the profile uses the shared repeatable achievement display. Historical reconciliation awards past editions silently. Clan Explorer counts distinct primary clans on public community decks by crypt copy count, omitting tied decks. Tournament Champion counts distinct archived first-place event IDs matched to the account's verified VEKN ID.

Achievement details show the awarded points for each family from `earnedPoints`, with `pointsPerOccurrence` for repeatable families and `points` on each milestone. The backend derives every value from the same catalog used for `achievementPoints`; the profile uses milestone values in the history and for the owner's next milestone.

### Admin User Management

The admin user modal edits private Patreon user IDs and trusted VEKN links through dedicated endpoints. Identifier saves preserve drafts in other sections. Patreon supporter reconciliation only manages accounts with a Patreon ID; accounts without one retain manually assigned supporter roles. VEKN edits refresh the displayed profile and its tournament list.

The `/admin` dashboard centralizes user management, feature-flag mutation, and manual scheduler execution. Administrators can also open the user-management modal from the admin-only button on public profiles; the modal must fetch private data only after it is opened. All privileged operations use the `ADMIN`-secured `/admin/**` API, while the public `GET /feature-flag` contract remains unchanged. Manual jobs are cataloged by the backend and triggered with POST requests. Private account data must never be added to the public-user response. Role changes replace the complete assigned role set. Current database privileges are enforced on every authenticated request; role and admin-status changes preserve login sessions. Admin email changes are trusted immediately by the backend and do not require verification. Impersonation replaces the current browser authentication with the target user's token and navigates away from the admin area; there is no retained admin session to restore.

---

## Directory Map

```
src/app/
  models/          # ~60 TypeScript interfaces (ApiDeck, ApiCrypt, ApiLibrary, …)
  modules/         # Feature modules (home, decks, deck, deck-builder, collection,
                   #   proxy-generator, vtes-ai, vtesdle, statistics, user, …)
  services/        # ApiDataService (all HTTP), AuthService, SeoService, ToastService, …
  shared/
    components/    # header, footer, login modal, search-bar, ai-chat-widget, …
    directives/    # is-logged, is-supporter, lazy-render, auto-focus
    pipes/         # card-image, card-text, date-ago, markdown-sanitize, truncate, …
    guards/        # CanActivateUser, CanDeactivateComponent
  state/           # Signal stores per domain (see above)
  utils/           # Utility functions
src/assets/
  i18n/            # Translation JSON files (en, es, fr, pt)
  changelog.json   # Version history
src/environments/  # environment.ts (dev) / environment.prod.ts (prod)
```

SEO must not introduce a visible breadcrumb bar. The centralized structured data describes the site and public pages; it does not emit BreadcrumbList markup without corresponding visible navigation.

Do not add SEO-only headings to the Deck, Crypt, or Library browsers, including visually hidden headings. Keep their existing layout and provide page titles and descriptions through centralized metadata.

SEO titles receive the `VTES Decks - ` prefix from `SeoService`. Translated page titles must omit repeated VTES branding and use `-` for any additional separator. Preserve entity names and distinct product names such as VTESDLE verbatim.

### Path Aliases (tsconfig)

```
@models           → src/app/models/index.ts
@services         → src/app/services/index.ts
@utils            → src/app/utils/index.ts
@shared/components/*
@shared/guards/*
@shared/directives/*
@shared/pipes/*
@state/*          → src/app/state/*/
@advent/*         → src/app/modules/advent/*
```

---

## Key Conventions

- **Markdown**: `MarkdownService` parses first and sanitizes generated HTML with an explicit DOMPurify tag, attribute, and URL allowlist. Only this service may mark sanitized Markdown as trusted for Angular, preserving the card custom element and validated YouTube embeds. Custom renderers must HTML-encode interpolated values and accept only validated YouTube video IDs.
- **Change detection**: `OnPush` everywhere.
- **Component templates**: Keep production HTML in a separate `.html` file referenced with `templateUrl`. Test-only components may use inline templates.
- **Subscriptions**: cleaned up with `@ngneat/until-destroy`.
- **API calls**: go through `ApiDataService` only.
- **Translations**: `transloco` pipe in templates; `TranslocoService.translate()` in code.
- **Images**: lazy-loaded via `ng-lazyload-image`; URLs built by `card-image.pipe`.
- **Auth tokens**: login JWTs are stored in LocalStorage (remember me) or SessionStorage (session only). The backend checks account versions and current privileges on every authenticated request. Password changes return replacement credentials for the initiating browser and revoke older tokens. Email verification and recovery use single-use opaque tokens, kept only in component memory and submitted in request bodies to `/auth/verify` and `/auth/reset-password`. The verification page submits its token automatically on initialization and offers the existing sign-in modal. The forms remove tokens from the URL after reading them; analytics and JavaScript libraries remain unchanged. Never persist email-action tokens or send them as authorization headers.
- **SEO**: `SeoTitleStrategy` and `SeoService` own route metadata, canonical URLs, robots directives, active-language metadata, and JSON-LD. Route defaults and resolver data are centralized in `seo-route.config.ts`; asynchronously loaded public binders and wishlists supply visibility-aware overrides tied to their canonical path. Metadata translations live under `seo` in all four locale files. Components must not write independent title or robots tags. The app remains client-rendered with unchanged URLs; filter parameters are excluded from canonicals, and there are no hreflang variants or pagination URLs. Public resources may be indexed only after their availability is established.
- **Resolvers**: data pre-fetched via route `resolve` before component render. Detail routes for decks, public users, and archetypes render the shared not-found page for HTTP 404 responses while preserving the requested URL; other request failures propagate normally.

---

## Supported Languages

English (en), Español (es), Français (fr), Português (pt).

---

## API Base

- Dev: `http://localhost:8080/api/1.0`
- Prod: `https://api.vtesdecks.com/1.0`

Main resource groups: `/auth`, `/user`, `/decks`, `/cards/crypt`, `/cards/library`, `/comments`, `/proxy`, `/ai/ask/async`, `/sets`, `/deck-archetype`, `/vtesdle`.

### Archetype requirements

Advent challenge validation remains in the frontend. Each year has its own data file, with each day's image, requirements and validator together. Challenge titles and descriptions live only in the Advent locale files. Builder initialization loads the English Advent catalog on demand for saved challenge metadata and default deck descriptions. Short challenge copy omits validation mechanics; release errors explain the combined crypt/library count. Both release and archetype errors link the product or archetype name within the sentence; failed validation requests also retain that named reference. The builder renders validation-message HTML through Angular's built-in sanitization, without trusting or bypassing it. Page copy, both editions' challenges and validation messages use the lazy Transloco advent scope in src/assets/i18n/advent/{en,es,fr,pt}.json. Only the Advent page and Advent builder validation load that scope; ordinary navigation and ordinary decks must not request it. The PWA service worker prefetches all translation files, including Advent, for offline availability; application-level loading remains scoped to Advent. Keep only the home invitation and centralized SEO metadata in the root locale files. Language changes update displayed challenges and validation messages without changing saved deck text or validation rules. General rules stay short and appear above the calendar. Advent day illustrations live in the separate vtesdecks-statics repository under public/img/advent/<year>/, with their art references and prompts under docs/. Each CDN image URL stays with its day data and uses environment.cdnDomain; publish the static assets before the frontend. Do not bundle copies of these illustrations in the Angular assets. Illustrations are decorative, including on locked days; titles and requirements are revealed only when the day opens. Illustrated calendar tiles fill the card with artwork and place the title and action over a dark lower gradient, with the date at the top. Locked tiles use the edition's shared generic CDN cover in grayscale and an opening-date label. A future day's challenge image must never be bound to an image element until that day opens; unlocking replaces the cover with that day's artwork. The generic cover URL lives in the edition data alongside its dates. Illustrated challenge dialogs use full-width artwork with the title, requirements and actions over a dark lower gradient. On phones the copy flows below the artwork with a short overlap so the illustration stays visible and longer text remains scrollable. Archive challenges without artwork retain a plain presentation. The calendar at `/advent` links to the read-only 2025 archive at `/advent/2025`. Authenticated administrators can simulate a date on the current calendar using a component-local clock; the selected edition still follows real server time. Preview state is never persisted or sent to the API, ends on leaving the page or losing admin access, and does not alter the shared clock or the read-only archive. `AdventBuilderService` owns event initialization and validation and is dynamically imported only for Advent decks; shared home-banner dates must not import challenge data. Advent 2026 archetype days call `POST /user/decks/builder/archetype` with the current draft and require its single returned archetype ID. Release days fetch their named preconstructed deck through ApiDataService and compare card IDs locally, including reprints, with copy-weighted crypt-plus-library percentages. Async checks must block submission while pending or unavailable and discard stale responses after edits. Challenges unlock at midnight UTC on December 1–24 and submissions remain open through December 31. Deploy the archetype endpoint and advent2026 tag before the frontend. The 2025 calendar retains its existing validators.

The create archetype modal shows the suggested deck's nearest existing archetype and its cosine similarity, using the best of both existing reference decks without applying card requirements or the classification threshold. This advisory comparison links to the existing archetype for review in a separate tab and does not appear on suggestion cards or change classification.

Archetypes optionally require minimum copies of exact Crypt or Library card IDs. The admin metagame modal edits these AND conditions; an empty list preserves similarity-only matching. The backend validates and persists requirements and reclassifies decks on requirement or reference-deck changes using the same matcher as its scheduled job. Every condition must pass before the existing similarity threshold and ranking apply. Deploy the backend migration/API before the frontend. Deck synchronization and aggregate refresh retain their existing timing.

Archetype attribute requirements use `attributeRequirements` with CRYPT_CLAN, LIBRARY_TYPE, CRYPT_DISCIPLINE and LIBRARY_DISCIPLINE, canonical catalog values and positive minimum copy counts. They are AND conditions alongside exact-card requirements. Crypt disciplines include both levels; library disciplines describe catalog membership. Zero quantities do not contribute. Omitted/null lists preserve existing rules on update; empty lists clear them. The backend counts attributes once per candidate deck and reclassifies on changes. Deploy the attribute-requirements migration/API before the editor.
