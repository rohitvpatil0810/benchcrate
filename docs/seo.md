# Benchcrate SEO/AEO — Audit Baseline & Keyword Map

_Last updated: 2026-12-07 (branch `feat/seo-aeo-optimization`). The production
domain is configured in one place: `seo.config.json` (`siteUrl`). Change it
there before deploying under a real domain; canonicals, sitemap, robots and
structured data all derive from it._

## Audit baseline (before this work)

| Area                  | Finding                                                                                                                                                    |
| --------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Rendering             | Client-rendered Vite SPA. Initial HTML is an empty `<div id="root">` — no tool content without JS.                                                         |
| Routing               | State-based tabs only; every tool shared the single URL `/`. No per-tool URLs to index.                                                                    |
| Titles/meta           | One `<title>Benchcrate</title>` and one meta description for the whole app. No canonical, Open Graph, or Twitter tags. Duplicate-title risk on every tool. |
| Crawlability          | No `robots.txt`, no sitemap. Navigation used `<button>`s — no crawlable anchor links to tools.                                                             |
| Structured data       | None.                                                                                                                                                      |
| Indexation directives | No `noindex` anywhere (good), `<html lang="en">` present.                                                                                                  |
| Performance           | System fonts (no webfont cost), heavy studios (Data/SQL) already lazy-loaded, main bundle ~435 kB / ~132 kB gzip.                                          |
| Privacy story         | Strong and true: local-first processing, IndexedDB/localStorage only, API Workbench is the one networked tool. Not yet stated on indexable pages.          |

## Strategy (implemented on this branch)

1. **Routing:** real paths — `/tools/<slug>/` per tool, `/about`, `/privacy`,
   `/contact`, `/docs`, `/guides/<slug>/` — synced with the existing tab
   workspace via `history.pushState`; navigation uses real `<a href>` anchors.
2. **Prerendering:** `npm run build` ends with `scripts/prerender.mjs`, which
   writes a static HTML file per route into `dist/` with route-specific
   title/meta/canonical/OG/Twitter/JSON-LD and meaningful server HTML
   (H1, intro, features, example, FAQ, related links) inside `#root`.
   React replaces it on mount. No framework migration.
3. **Discovery files:** `public/robots.txt`, generated `sitemap.xml`,
   `public/llms.txt`, generated `og-image.png`.
4. **Validation:** `scripts/validate-seo.mjs` checks the built output
   (unique titles/descriptions, canonicals, OG tags, no `noindex`,
   sitemap ↔ files, internal links, single H1).

## Keyword → page map (primary query per URL; no two pages share a primary)

| URL                                               | Primary query                          | Secondary / long-tail                                                | Intent        |
| ------------------------------------------------- | -------------------------------------- | -------------------------------------------------------------------- | ------------- |
| `/tools/json-formatter/`                          | JSON formatter online                  | JSON validator, JSON beautifier, JSON minifier                       | transactional |
| `/tools/api-workbench/`                           | API client online                      | HTTP request tester, API request builder                             | transactional |
| `/tools/base64-encode-decode/`                    | Base64 encode decode online            | Base64 to text, URL encode/decode, hex converter                     | transactional |
| `/tools/sha256-hash-generator/`                   | SHA-256 hash generator                 | SHA-512, HMAC generator, UUID generator                              | transactional |
| `/tools/regex-tester/`                            | regex tester online                    | regex generator/tester with match highlighting                       | transactional |
| `/tools/jwt-decoder/`                             | JWT decoder online                     | decode JWT header payload, JWT expiry checker                        | transactional |
| `/tools/text-diff/`                               | text compare diff checker              | duplicate line remover, sort lines online                            | transactional |
| `/tools/color-converter/`                         | color converter hex rgb hsl            | color picker, WCAG contrast checker, color palette generator         | transactional |
| `/tools/yaml-to-json-converter/`                  | YAML to JSON converter                 | TOML to JSON, XML to JSON converter, YAML formatter                  | transactional |
| `/tools/cron-generator/`                          | cron expression generator              | cron expression explainer, cron next run calculator                  | transactional |
| `/tools/csv-to-json/`                             | CSV to JSON converter                  | JSON to CSV, CSV viewer online, CSV editor                           | transactional |
| `/tools/json-to-typescript/`                      | JSON to TypeScript converter           | JSON to Java class, JSON to Go struct, JSON to Python dataclass      | transactional |
| `/tools/sql-formatter/`                           | SQL formatter online                   | SQL beautifier, SQL minifier, format SQL query PostgreSQL MySQL      | transactional |
| `/tools/unix-timestamp-converter/`                | Unix timestamp converter               | epoch converter, timestamp to date, milliseconds to date             | transactional |
| `/tools/curl-to-fetch/`                           | cURL to Fetch converter                | cURL to Axios, cURL to Python requests, cURL to Java                 | transactional |
| `/tools/gitignore-generator/`                     | gitignore generator                    | conventional commit generator, branch name generator, semver compare | transactional |
| `/tools/log-analyzer/`                            | log analyzer online                    | log viewer, log level analyzer, Spring Boot log parser               | transactional |
| `/tools/mock-data-generator/`                     | mock data generator                    | fake JSON generator, dummy user data generator, JSON schema faker    | transactional |
| `/guides/cron-expressions-explained/`             | how cron expressions work              | cron syntax explained, cron field meanings                           | informational |
| `/guides/unix-timestamp-seconds-vs-milliseconds/` | Unix timestamp seconds vs milliseconds | epoch seconds explained, 13 digit timestamp                          | informational |
| `/guides/convert-curl-to-fetch-api/`              | convert cURL to Fetch API              | curl to JavaScript fetch by hand → generated code                    | informational |
| `/guides/json-vs-yaml-vs-toml/`                   | JSON vs YAML vs TOML                   | when to use YAML vs JSON, TOML vs YAML                               | informational |

## Webmaster setup (after deploying to the configured domain)

1. **Google Search Console:** add the domain (Domain property via DNS TXT, or
   URL-prefix property), then submit `https://<domain>/sitemap.xml`.
   Use URL Inspection on `/` and a few `/tools/…/` URLs to confirm the
   prerendered HTML is seen without rendering issues.
2. **Bing Webmaster Tools:** import the site (can import from GSC), submit the
   same sitemap. IndexNow: supported by Bing/Yandex — wire it at deploy time
   if the host supports key-file hosting at the domain root; not coded here
   because it needs the live domain + key management by the deployer.
3. **Monitoring:** watch Coverage/Pages (indexing), Performance (queries per
   landing page), and Crawl Stats after launch; fix canonical conflicts first.
4. **Verification tokens** belong in the platforms' DNS/hosting settings —
   never commit secrets or verification tokens to this repo.

## Implementation results (post-branch work)

- **Rendering:** prerendering (not SSG/SSR migration). `npm run build` runs
  `scripts/prerender.mjs`, which writes one static HTML file per route with
  unique title/description/canonical/OG/Twitter/JSON-LD and meaningful
  content in `#root`; React replaces it on mount, and the SPA keeps the
  metadata in sync on navigation. Verified by raw-HTML inspection of
  representative routes (`/tools/json-formatter/`, `/tools/cron-generator/`).
- **URLs:** 27 indexable routes — `/`, 18 × `/tools/<slug>/`, `/about/`,
  `/privacy/`, `/contact/`, `/docs/`, 4 × `/guides/<slug>/` — plus a
  `noindex` `404.html`. Canonicals use trailing-slash form derived from
  `seo.config.json` (`siteUrl`, change before custom-domain launch).
- **Discovery files:** `dist/robots.txt` (allow all + sitemap pointer),
  generated `dist/sitemap.xml`, `dist/llms.txt` (generated from the same
  page data), and a generated 1200×630 `og-image.png`
  (`scripts/generate-og.py`).
- **Structured data:** `WebSite` + `SoftwareApplication`/`WebPage` +
  `FAQPage` (tool pages) + `BreadcrumbList`, generated per route and
  validated by `npm run validate:seo`. No ratings/authors/pricing claims.
- **Validation:** `scripts/validate-seo.mjs` asserts unique titles and
  descriptions, canonical/OG presence, no accidental `noindex`, exactly one
  H1 per page, parseable JSON-LD, sitemap ↔ route-set equality, and that
  every internal link target exists. All 27 routes pass.
- **Performance (local lab, localhost preview via Playwright):** homepage
  FCP ≈170 ms, DOMContentLoaded ≈100–210 ms on most routes. Heavy tools are
  route-lazy (Data Studio ≈120 kB, SQL Studio ≈103 kB after switching to
  per-dialect `sql-formatter` imports — down from 269 kB). These are
  laboratory localhost numbers, **not** field Core Web Vitals; measure real
  CWV in Search Console (CrUX) after launch. Known cost: first SQL Studio
  visit parses its lazy chunk (~1.6 s DCL locally, cached thereafter).

## Analytics stance

No analytics tracker is installed, by design (local-first privacy). If traffic
measurement is wanted, prefer a privacy-conscious, cookie-free option
(e.g. self-hosted Plausible/Umami or Cloudflare Web Analytics) fired only on
page views/tool opens — never on user input content.
