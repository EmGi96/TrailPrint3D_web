# AGENTS.md

Guidance for AI agents working in this repo.

## What this repo is

The marketing/docs website for the **TrailPrint3D** Blender add-on. Static Jekyll
site, deployed to `trailprint3d.com` via **Cloudflare Workers** (static assets),
built by Cloudflare Workers Builds from the GitHub repo. No build tooling
beyond plain Jekyll — don't add npm build steps, bundlers, or a JS framework.

## Deployment (Cloudflare)

- **`wrangler.jsonc`** is the deploy config: Worker name
  `trailprint3d-website`, build command
  `bundle install && bundle exec jekyll build`, and the `_site/` output
  served as static assets (`not_found_handling: "404-page"` serves
  `404.html`). There is no Worker script — it's assets only.
- **`Gemfile` / `Gemfile.lock`** pin Jekyll 4.x. Cloudflare's build image
  runs Ruby 3.4+, which no longer bundles `bigdecimal` (and others like
  `csv`, `base64`, `logger`) — Liquid needs `bigdecimal`, so keep it in the
  Gemfile. If you add a gem, run `bundle install` and make sure
  `Gemfile.lock` still lists the `x86_64-linux` platform
  (`bundle lock --add-platform x86_64-linux`), or the Cloudflare build
  can't use it.
- Jekyll plugins are allowed now (GitHub Pages' whitelist no longer
  applies) as long as they're in the Gemfile, but prefer not adding any —
  the site doesn't need them.
- **Branches**: a push to `main` builds and deploys to the live site. A push
  to any other branch builds a preview version only (its own
  `*.workers.dev` preview URL, publicly reachable but unlisted) — use a
  branch for testing, merge to `main` to go live. A failed build leaves the
  previous version live. Preview builds run `npx wrangler preview`, which
  requires the (empty) `"previews": {}` block in `wrangler.jsonc` — don't
  remove it.
- Repo-only files (`wrangler.jsonc`, `AGENTS.md`, `.claude`) are listed
  under `exclude:` in `_config.yml` so they don't get published. Add any new
  repo-only file there too. (`Gemfile*` is excluded by Jekyll by default.)
- Verify locally with `bundle exec jekyll build` (or `jekyll serve`) and
  check `_site/` before pushing.
- DNS for `trailprint3d.com` is on Cloudflare (registrar: Namecheap, with
  nameservers pointing to Cloudflare). The custom domain is attached to the
  Worker under its Domains settings — not via DNS records you edit by hand.

The add-on's actual source code lives in a separate repo:
`https://github.com/EmGi96/TrailPrint3D`. This repo only contains the website.

## Changelog updates

`changelog.html` holds two changelogs behind a switch: the web app
(`#panel-web-app`, shown by default) and the Blender add-on (`#panel-addon`).
`#addon` in the URL opens the add-on's; a version's hash opens its own tab.

**Web app**: a shortened version of `public/changelog.html` in the
`TrailPrint3D_WebApp` repo, for versions that are live on
app.trailprint3d.com (the full file is served at
`https://app.trailprint3d.com/changelog.html`).

- Only list what matters to users: new features, larger changes and real bug
  fixes. Leave out small visual or wording tweaks (a moved button, a new
  outline), and sum up a redesign in one entry.
- Every entry starts with `Added:`, `Changed:`, `Fixed:` or `Other:`, sorted
  in that order, one short sentence each.
- Premium entries get the `cl-premium-tag` badge and go last in their
  category. Only list tools users can actually reach in the live app.
- Block ids are `web-v{major}-{update}-{fix}`, e.g. `1.06.00` →
  `web-v1-06-00`, and dates are `DD.MM.YYYY`.

**Blender add-on**: everything below in this section is about this one.
Its part of the page is a hand-curated copy of the add-on's changelog, **not** a
literal mirror. Pull updates from:

```
https://raw.githubusercontent.com/EmGi96/TrailPrint3D/main/CHANGELOG
```

(human-browsable at `https://github.com/EmGi96/TrailPrint3D/blob/main/CHANGELOG`)

When a version in the raw file isn't yet reflected in `changelog.html`, add it
following the existing house style rather than pasting the raw text verbatim:

- Every bullet gets a prefix: `Added:`, `Changed:`, `Fixed:`, or `Removed:`
  (the raw file sometimes omits these — infer the right one).
- Sentence casing, not Title Case (`"Improved river generation"`, not
  `"Improved River Generation"`) — except for proper nouns/feature names
  (`Single Color Mode`, `Mapterhorn`, `GeoJSON`, `Puzzle Configurator`, ...).
- Fix obvious typos from the raw source (e.g. `buidlings` → `buildings`,
  `diffrent` → `different`).
- Use an em dash (`—`) instead of a period or `->` to attach an elaboration
  to a bullet.
- Drop contributor credits like `(by X)`, `(requested by @X)`,
  `(thanks to @X)` by default — not generally used on this site. Only keep
  one if the user explicitly asks to credit someone for a specific entry
  (e.g. `— by Louisefeige` on the GeoJSON boundary import bullet).
- An unreleased version at the top of the raw file is usually dated
  `Upcoming` — use that literal string as the `.cl-date` text instead of a
  date.

Structurally, each version is a `.cl-block` with:
- `id="v{major}-{minor-with-dots-as-dashes}"`, e.g. `3.1.1` → `v3-1-1`,
  `3.09` → `v3-09`.
- A header `div.cl-header` with `onclick="toggleBlock('<id>')"` matching the
  block id.
- A `.cl-body > ul > li` per entry.

New versions are inserted in reverse-chronological order (newest at the top,
at the start of `#panel-addon`). Copy an existing block as a template rather
than writing one from scratch — the accordion script
(`switchChangelog`/`toggleBlock`/`openFromHash` at the bottom of `changelog.html`) depends on
every `.cl-block` having a unique `id` and relies on `.cl-block` /`.cl-body`
class names from `_includes/styles-changelog.html`.

**Also check `_layouts/default.html`** (~line 46): the homepage release
banner (`<span>01.07.2026 - Version 3.1.1 released</span>`) is a separate,
manually-maintained string. It should only be bumped when a version actually
ships (not for `Upcoming`/unreleased entries), and is easy to forget since
it's not near `changelog.html`.

## Highlighting Premium features

TrailPrint3D has a free and a Premium (Patreon) tier. Whenever content
describes a feature that is Premium-only, flag it — don't let it read as
available to everyone. The site's established visual language for this is
gold/amber (`rgba(234,179,8,...)`), consistently used in `styles.css` via
`.feat-tier-badge.premium` and `.feat-card-premium`. Follow the pattern
already used on the page you're editing rather than inventing a new one:

- **`changelog.html`**: prepend a `<span class="cl-premium-tag">Premium</span>`
  badge (gold pill, styled in `_includes/styles-changelog.html`) to the
  bullet, before the `Added:`/`Changed:`/`Fixed:` prefix, e.g.
  `<span class="cl-premium-tag">Premium</span> Added: Shell geometry for text-based shapes`.
  Within each category (`Added:`/`Changed:`/`Fixed:`), sort Premium-tagged
  bullets to the end of that category — non-Premium entries first (in their
  existing relative order), Premium entries grouped together last.
- **`howto.html`**: prefix the list item with `<strong>Premium</strong>: `,
  e.g. `<li><strong>Premium</strong>: Pin on City lets you drop a pin by
  typing a city name instead of coordinates</li>`.
- **Feature/pricing cards** (`index.html`, `download.html`): use the existing
  `.feat-tier-badge.premium` / `.feat-card-premium` classes rather than
  ad-hoc styling.

If a page has no existing convention for marking Premium content, don't
silently skip it — call it out to the user and propose one instead of
guessing.

## Image optimization

Screen-recorded how-to clips get dropped into `images/howto/` as raw GIFs or
PNGs and are often huge (50–300MB for a GIF, multi-MB for a PNG screenshot)
because they're exported with naive per-frame palettes/no compression tuning.
Optimize them before they're referenced anywhere:

- **Tool**: ImageMagick (`magick`) — this environment has no gifsicle,
  cwebp, pngquant, or ffmpeg, but `magick` ships with libwebp built in and
  converts animated GIF → animated WebP directly in one pass.
- **Animated GIFs** (screen recordings) → animated `.webp`, same base
  filename, extension swapped only (e.g. `ShapeRotation.gif` →
  `ShapeRotation.webp`):
  ```
  magick input.gif -coalesce [-resize 800x450] -quality 72 -define webp:method=6 -define webp:minimize-size=true -loop 0 output.webp
  ```
  `-coalesce` is required so per-frame disposal renders correctly. This
  alone typically shrinks these files by 90%+ with no visible quality loss.
- **Static screenshots** (non-animated PNGs) → `.webp` too, at a higher,
  near-lossless quality since there's no motion to hide artifacts in:
  ```
  magick input.png -quality 90 -define webp:method=6 output.webp
  ```
- **Dimensions**: `images/howto/*` clips/screenshots use **800×450** (16:9)
  as the established size (matches `ElevationScaleGif.webp`,
  `PathThicknessGif.webp`, etc.). Resize larger sources down to that during
  conversion (`-resize 800x450`) instead of shipping full 1080p — cuts both
  file size and encode time further. Don't apply this size elsewhere without
  checking what convention (if any) that folder already uses.
- Encoding a full-HD, 100+ frame GIF can take 1–2 minutes; run it as a
  background Bash command rather than blocking on it.
- Keep the filename's base name — only the extension changes (spaces and
  all, e.g. `SEM - Trail Height.gif` → `SEM - Trail Height.webp`). Renaming
  beyond the extension is a separate decision, not part of optimizing.
- Before deleting a source file, grep the repo for its filename to catch
  every `<img src>`/`data-*` reference and update it to the new `.webp`
  path. Only delete the source once nothing points to it.
- Leave alone: `images/examples/_originals_backup/` and
  `images/examples/_png_originals/` (intentional unoptimized source
  backups), and small fixed-format assets that must stay PNG for platform
  reasons (favicons, `apple-touch-icon.png`, `site.webmanifest` icons).

## Page structure

Pages are `.html` files with Jekyll front matter at the top:

```yaml
---
layout: default
title: "Page Title — TrailPrint3D"
description: "..."
og_title: "Page Title — TrailPrint3D"
og_description: "..."
og_image: "https://trailprint3d.com/images/mainImage.webp"
og_url: "https://trailprint3d.com/page.html"
canonical: "https://trailprint3d.com/page.html"
nav_active: <matches a nav link in _layouts/default.html, e.g. changelog>
page_styles: <optional — see below>
---
```

Every indexable page (i.e. not `noindex: true`) should set `og_title`,
`og_description`, and `og_url` alongside `title`/`description` — they're all
conditional in `_layouts/default.html` and silently omitted if missing, which
means a page without them shares with no title/description on Discord,
Twitter, etc. `og_description` can reuse `description` verbatim unless a
shorter/punchier variant reads better for a social card. `og_image` can be
omitted to fall back to `mainImage.webp`.

`_layouts/default.html` is the single shared layout (nav, footer, cookie
banner, analytics consent gating). Per-page CSS lives in
`_includes/styles-<name>.html` and is pulled in via an
`{% raw %}{% if page.page_styles == '<name>' %}{% endraw %}` conditional in
`_layouts/default.html`'s `<head>`. If you add a new page that needs its own
styles, you must add both the include file *and* the conditional line —
there's no automatic wiring.

New indexable pages also need an entry in `sitemap.xml` (`loc`, `lastmod`,
`priority`, `changefreq`) — it's hand-maintained, not auto-generated, so
adding a page elsewhere doesn't put it there automatically. Pages marked
`noindex: true` (e.g. `impressum.html`, `privacy-policy.html`) should be left
out of it.

### Coverage menu

"Coverage" in the top bar lists every page that has these lines in its front
matter, so a new page joins the menu by itself once it is merged:

```yaml
coverage_name: Ski resorts
coverage_text: Slope maps of 4,885 resorts   # one short line under the name
coverage_order: 10                            # smaller = higher up
```

The first entry, the web app's map coverage page, is written in
`_layouts/default.html`. Below 960px "Coverage" is the only entry left in the
bar. The web app has the same list in `src/pages/coveragePages.ts` there, for
its own menu and for the header of the map coverage page; each new page has to
be added to it by hand.

The map coverage page has a copy of this site's header, footer and colors
(`coverage.html` and `src/globe/site/` in the web app). After changing the header
or footer in `_layouts/default.html` or their styles in `styles.css`, change the
copy too.

## Conventions

- No JS framework/build step — vanilla HTML/CSS/JS only, inline `<script>`
  blocks per page (see `changelog.html`, `howto.html`).
- `howto.html` and `changelog.html` share the same accordion/`.cl-*` CSS
  classes and toggle script — keep them in sync if you change the pattern in
  one (e.g. the single-open-at-a-time + shareable URL-hash behavior).
- Analytics (GA4, `G-YMJ4P3S5R6`) only loads after explicit cookie consent —
  don't add tracking scripts that bypass the consent gate in
  `_layouts/default.html`. "Cookie settings" in the footer reopens the banner;
  withdrawing deletes the Analytics cookies and reloads.
- Don't load fonts, pictures or videos from other companies' servers before a
  click. Fonts are in `fonts/`. If a page contacts a new service, add it to
  `privacy-policy.html` and update its date.
- No test suite. Verify HTML/CSS/JS changes by opening the page directly and
  exercising the interaction (accordions, dropdowns, cookie banner), and
  check the mobile breakpoint in the relevant `styles-*.html` file
  (typically a `@media (max-width: 560px)` block).

## Place pages (globe, list and details)

`ski-resorts.html` and similar pages (a globe with dots, search and filters,
cards, a details window with a button to the app) share these files:

- `_includes/places.html`: the HTML. Texts, filters, sort order, list and
  picture address come from `places:` in the page's front matter; the credits
  are captured as `places_source` in the page.
- `places.js`: list, search, details, app link. The page's own script (e.g.
  `ski-resorts.js`) calls `Places.start({...})`; every option is explained at
  the top of `places.js`.
- `places-globe.js`: the globe, plain WebGL without a library, so edit it
  directly, there is nothing to build. Its map data is in `ski-globe/`:
  `land.json` loads when the globe comes into view, `land-fine.json` and
  `lines.json` only after zooming in. All three are made from Natural Earth
  (public domain) and come from the web app's `src/globe/data` (`lines.json` is
  a smaller version of `globe-lines.json`).
- `_includes/styles-places.html`: the CSS, with `page_styles: places`.

To add a page, copy `ski-resorts.html` (front matter, hero, credits) and write
its script and JSON list. Put what only one page needs into that page's script,
not into the shared files, and check all place pages after changing those.

Search and filters apply to the list and the globe. A click on a dot sets the
place's address (`#resort-<id>`), which opens the same details as a card.
Without WebGL the globe stays hidden. Keep the page scrollable: the wheel zooms
only after a click on the globe, a swipe up or down turns it only after a tap.

### Pictures of place pages: rendered by the web app

New pictures of places are renders from the web app itself, not drawn by a
script or an image generator, so that they look like the visitor's own map in
Post-processing. The islands, national parks and mountains pages use this look;
keep to it for new pages. (Ski resorts, race tracks and trails have older,
drawn pictures.)

The look:

- The map as the app's Post-processing view shows it: the app's own colors and
  light, dark gray background with the grid. No buttons, text or size arrows,
  and no retouching afterwards.
- Square map: the place's `box` is square in km, and the app link says
  `shape: 'square'`.
- Camera: from the south-south-east, about 47 degrees above the horizon
  (direction `.35, 1, .85` in `app-capture.js`). The whole map is centered and
  fills about 90% of the picture's width or height, with no peak or corner cut
  off.
- Camera for mountains: about 27 degrees above the horizon (height `.5`), so
  that the peak stands out, and turned to the mountain's known side (`view` in
  `mountains.json`). Nothing else changes.
- Elements: forest, scree, water and glacier on. Roads, buildings, city,
  greenspace and farmland off. At the sea also ocean, set in the link itself
  (`elOActive: true`), because a visitor may have it switched off; islands also
  have beach on.
- "Smooth outlines" at 0, also in the link (`colOsmSmoothing: 0`): above 0 the
  sea can end before the map's edge.
- Element source Overture; for maps over 100 km ESA WorldCover, because the app
  leaves out forest above that size.
- WorldCover links need `prefetch: false`: the app can't load WorldCover ahead and
  would say "No elements are enabled".
- Extras (beach, ski slopes, city walls, ...): `extras: false`, or name every
  `elX...Active` setting in the link. What a link leaves out stays as the
  visitor had it in the app.
- Elevation scale: 1 for mountains, more for flat places so that the relief
  shows. It is stored per place (`scale`), and the page's app button uses the
  same value.
- Sizes: `img` 1200x900 and `thumb` 480x360, WebP, scaled down from a
  screenshot at twice the size. File name = the place's `id`.

The picture and the page's app button must open the same map: when `box`,
`scale` or the elements change, render the picture again.

How to make them:

1. Make a list `[{ "id": "...", "url": "<app link>" }]` with the page's own
   `Places.appLink`; `scripts/app-render/park-links.js` does it for the parks.
2. On a PC with a graphics card and Chrome, outside the repo:
   `npm i playwright-core`, then
   `node render-app.mjs <list.json> <out folder> 1 <a few ids>`. Look at these
   first, then run it without ids. It skips finished maps, so it can be stopped
   and started again.
3. At most two maps at once on all computers together, to spare the map
   servers. Stop when a server answers 429.
4. Keep `/api/track` and `sendBeacon` blocked, as the script does: the app
   counts every map in the usage stats, even when analytics are declined.
5. Read the logs (`log/<id>.json`): `osm` above 0 or no `overture` means the app
   fell back to OpenStreetMap, `tilesBad` means missing heights. Then look at
   the pictures for gaps, flat or empty maps and wrong places.
6. Credits on the page: OpenStreetMap, Overture Maps and Mapterhorn (heights),
   and ESA WorldCover where it was used.

### Ski resorts

`ski-resorts.json` has one resort per line (fields explained at the top of
`ski-resorts.js`). The pictures are about 400 MB, so they are **not** in this
repo: they are in a Cloudflare R2 bucket, at the address in `images` in the
page's front matter. A picture's file name is the resort's `id`, so never
renumber the ids without replacing the pictures. Keep the credit to
OpenStreetMap, Overture Maps, ESA WorldCover and Terrain Tiles on the page.

### Islands

`islands.json` has one island per line, the best known first (fields explained
at the top of `islands.js`). `box` is the area in the picture and in the app
link: if one changes, render the other again. The pictures in `images/islands/`
are named after the island's `id`, so don't rename ids without renaming the
pictures. They show the web app's Post-processing view (see "Pictures of place
pages"). The list is made by scripts outside this repo (project files,
`islands-page/scripts/`). Keep the credit to OpenStreetMap, Overture Maps,
Mapterhorn, ESA WorldCover, Copernicus DEM and Terrain Tiles on the page.

### National parks

`national-parks.json` has one park per line (fields explained at the top of
`national-parks.js`). The parks and their print spots are hand-picked; borders,
sizes and most positions come from Overture Maps. The pictures (31 MB) are in
`images/national-parks/`: `img` and `thumb` show a print spot in the web app's
Post-processing view (see "Pictures of place pages"), `map` the whole park with
its border. Their file names are the park's `id`, with `-2`, `-3` for further
spots. Keep the credit to OpenStreetMap, Overture Maps,
Mapterhorn, ESA WorldCover and Terrain Tiles, and don't use logos of park services.

### Race tracks

`race-tracks.json` has one track per line (fields explained at the top of
`race-tracks.js`). The pictures are in `images/race-tracks/`, named by `id`.
The laps come from OpenStreetMap (ODbL), so keep that credit, also in the GPX
file the page offers, and the ones for ESA WorldCover and Terrain Tiles.

Series and event names and logos are trade marks ("F1", "Formula 1", "Grand
Prix", "MotoGP", "NASCAR" and so on): don't use them on this page or anywhere else on
the site, in titles, addresses or picture names. Track names only say which place a map shows. Keep the
"unofficial" note in the credits.

### Famous mountains

`mountains.json` has one mountain per line, the best known first (fields
explained at the top of `mountains.js`). A mountain's `id` is part of its
address and the file name of its pictures in `images/mountains/` (`img/` and
`thumb/`), so don't change ids. Places come from Overture Maps; published
heights were compared with the ones there. The pictures are
renders from the web app (see "Pictures of place pages"), camera direction
`view`. Where the map data has no rock or snow, `cover` switches picture and app
link to ESA WorldCover with `mountain` on; `dry` leaves its false lakes out and
`snow` paints Antarctica white, where there is no data at all. Links for the
render script: `scripts/app-render/mountain-links.js`. `NO_OSM=1` there skips
maps that would need the public OpenStreetMap server. The public app allows 300
Overture maps a day per internet connection, so use a local copy for large runs.
`box` is the area in the picture and in the app link: if one changes, render the
other again.

### Long-distance trails

`trails.json` has one trail per line, best known first (fields explained at the
top of `trails.js`). It is made from OpenStreetMap route relations, so it stays
under the ODbL: keep the credit and the license link on the page. The app button
puts the simplified route in the link (`trail`), which app 1.07.00 and later
import; older ones only draw the area. Links over 8,000 characters are refused
by the app, so keep `lines` under 4,300 characters per trail. The pictures are in
`images/trails/`, named after the trail's `id`.
