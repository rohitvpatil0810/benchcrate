/**
 * Validates the prerendered dist/ output: unique titles/descriptions,
 * canonicals, OG/Twitter tags, no accidental noindex, valid JSON-LD,
 * sitemap completeness, internal-link targets, single H1, and that every
 * expected route file exists. Run after `npm run build`.
 */
import { existsSync, readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const dist = join(root, "dist");
const config = JSON.parse(readFileSync(join(root, "seo.config.json"), "utf8"));
const SITE_URL = config.siteUrl.replace(/\/$/, "");
const data = JSON.parse(readFileSync(join(root, "src/seo/pages.json"), "utf8"));

const failures = [];
const check = (cond, msg) => {
  if (!cond) failures.push(msg);
};

const expected = [
  { path: "/", file: join(dist, "index.html") },
  ...data.tools.map((t) => ({
    path: `/tools/${t.slug}/`,
    file: join(dist, "tools", t.slug, "index.html"),
  })),
  ...data.pages.map((p) => ({ path: p.path, file: join(dist, p.path.slice(1), "index.html") })),
  ...data.guides.map((g) => ({ path: g.path, file: join(dist, "guides", g.slug, "index.html") })),
];

const titles = new Map();
const descriptions = new Map();
const attr = (html, re) => re.exec(html)?.[1] ?? "";

for (const route of expected) {
  check(existsSync(route.file), `missing route file for ${route.path}`);
  if (!existsSync(route.file)) continue;
  const html = readFileSync(route.file, "utf8");

  const title = attr(html, /<title>([^<]*)<\/title>/);
  check(title.length > 0, `${route.path}: empty <title>`);
  check(
    !titles.has(title),
    `${route.path}: duplicate title "${title}" (also ${titles.get(title)})`,
  );
  titles.set(title, route.path);

  const desc = attr(html, /<meta name="description" content="([^"]*)"/);
  check(
    desc.length >= 50 && desc.length <= 340,
    `${route.path}: meta description length ${desc.length} outside 50-340`,
  );
  check(
    !descriptions.has(desc),
    `${route.path}: duplicate meta description (also ${descriptions.get(desc)})`,
  );
  descriptions.set(desc, route.path);

  check(
    attr(html, /<link rel="canonical" href="([^"]*)"/) === `${SITE_URL}${route.path}`,
    `${route.path}: canonical mismatch`,
  );
  for (const prop of ["og:title", "og:description", "og:url", "og:image"]) {
    check(html.includes(`property="${prop}"`), `${route.path}: missing ${prop}`);
  }
  check(html.includes('name="twitter:card"'), `${route.path}: missing twitter card`);
  check(!/noindex/i.test(html), `${route.path}: unexpected noindex`);

  const h1Count = (html.match(/<h1[ >]/g) ?? []).length;
  check(h1Count === 1, `${route.path}: expected exactly 1 <h1>, found ${h1Count}`);

  const scripts = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)];
  check(scripts.length >= 1, `${route.path}: no JSON-LD`);
  for (const s of scripts) {
    try {
      const parsed = JSON.parse(s[1]);
      check(parsed["@context"] === "https://schema.org", `${route.path}: JSON-LD @context wrong`);
    } catch {
      failures.push(`${route.path}: invalid JSON-LD`);
    }
  }

  // Internal links resolve to generated files (or the root index).
  for (const href of [...html.matchAll(/href="(\/[^"]*)"/g)].map((m) => m[1])) {
    if (
      href.startsWith("/assets/") ||
      href === "/og-image.png" ||
      href === "/favicon.svg" ||
      href === "/sitemap.xml" ||
      href === "/robots.txt" ||
      href === "/llms.txt"
    )
      continue;
    const clean = href.split("#")[0].split("?")[0];
    const target =
      clean === "/" ? join(dist, "index.html") : join(dist, clean.replace(/^\//, ""), "index.html");
    check(existsSync(target), `${route.path}: broken internal link ${href}`);
  }
}

// Sitemap must list exactly the expected canonical URLs.
const sitemap = readFileSync(join(dist, "sitemap.xml"), "utf8");
const locs = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
const expectedLocs = expected.map((r) => `${SITE_URL}${r.path}`).sort();
check(
  JSON.stringify([...locs].sort()) === JSON.stringify(expectedLocs),
  "sitemap URLs do not match expected routes",
);

// robots.txt + llms.txt + 404
const robots = readFileSync(join(dist, "robots.txt"), "utf8");
check(robots.includes(`Sitemap: ${SITE_URL}/sitemap.xml`), "robots.txt missing Sitemap line");
const llms = readFileSync(join(dist, "llms.txt"), "utf8");
for (const t of data.tools) check(llms.includes(`/tools/${t.slug}/`), `llms.txt missing ${t.slug}`);
check(existsSync(join(dist, "404.html")), "404.html missing");
if (existsSync(join(dist, "404.html"))) {
  check(
    /noindex/i.test(readFileSync(join(dist, "404.html"), "utf8")),
    "404.html should be noindex",
  );
}
check(existsSync(join(dist, "og-image.png")), "og-image.png missing from dist");

if (failures.length) {
  console.error(`SEO validation FAILED (${failures.length}):`);
  for (const f of failures) console.error(`  - ${f}`);
  process.exit(1);
}
console.log(
  `SEO validation passed: ${expected.length} routes checked (titles, descriptions, canonicals, OG, JSON-LD, H1, links, sitemap).`,
);
