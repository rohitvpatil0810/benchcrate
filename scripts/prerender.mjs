/**
 * Prerenders every public route into dist/ as static HTML with route-specific
 * metadata, JSON-LD and meaningful initial content inside #root (React
 * replaces it on mount). Also writes sitemap.xml, robots.txt, llms.txt and
 * 404.html. Data sources: seo.config.json + src/seo/pages.json (single source).
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const distDir = join(root, "dist");
const config = JSON.parse(readFileSync(join(root, "seo.config.json"), "utf8"));
const SITE_URL = config.siteUrl.replace(/\/$/, "");
const SITE_NAME = config.siteName;
const data = JSON.parse(readFileSync(join(root, "src/seo/pages.json"), "utf8"));

const templatePath = join(distDir, "index.html");
if (!existsSync(templatePath)) {
  console.error("[prerender] dist/index.html not found — run `vite build` first.");
  process.exit(1);
}
const template = readFileSync(templatePath, "utf8");
if (!template.includes('<div id="root">')) {
  console.error("[prerender] template has no #root mount point.");
  process.exit(1);
}

const esc = (s) =>
  String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
const canonical = (path) => `${SITE_URL}${path}`;
const toolPath = (id) => {
  const t = data.tools.find((x) => x.id === id);
  return t ? `/tools/${t.slug}/` : "/";
};
const refPath = (ref) => {
  const t = data.tools.find((x) => x.id === ref);
  if (t) return `/tools/${t.slug}/`;
  const p = data.pages.find((x) => x.id === ref);
  return p ? p.path : "/";
};
const refLabel = (ref) => {
  const t = data.tools.find((x) => x.id === ref);
  if (t) return t.h1;
  const p = data.pages.find((x) => x.id === ref);
  return p ? p.h1 : ref;
};

function jsonLd(kind, page, path) {
  const url = canonical(path);
  const graph = [
    {
      "@type": "WebSite",
      "@id": `${SITE_URL}/#website`,
      url: `${SITE_URL}/`,
      name: SITE_NAME,
      description: config.defaultDescription,
    },
  ];
  if (kind === "tool") {
    graph.push({
      "@type": "SoftwareApplication",
      "@id": `${url}#app`,
      name: page.h1,
      url,
      applicationCategory: "DeveloperApplication",
      operatingSystem: "Any (web browser)",
      browserRequirements: "Requires JavaScript",
      isAccessibleForFree: true,
      offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
      description: page.description,
      keywords: page.keywords.join(", "),
      inLanguage: "en",
    });
    graph.push({
      "@type": "FAQPage",
      "@id": `${url}#faq`,
      mainEntity: page.faq.map((f) => ({
        "@type": "Question",
        name: f.q,
        acceptedAnswer: { "@type": "Answer", text: f.a },
      })),
    });
  } else {
    graph.push({
      "@type": "WebPage",
      "@id": `${url}#webpage`,
      url,
      name: page.title,
      description: page.description,
      inLanguage: "en",
      isPartOf: { "@id": `${SITE_URL}/#website` },
    });
  }
  const crumbs =
    kind === "tool"
      ? [
          ["Home", "/"],
          [page.h1, path],
        ]
      : kind === "guide"
        ? [
            ["Home", "/"],
            ["Guides", "/docs/"],
            [page.h1, path],
          ]
        : kind === "page"
          ? [
              ["Home", "/"],
              [page.h1, path],
            ]
          : [["Home", "/"]];
  graph.push({
    "@type": "BreadcrumbList",
    "@id": `${url}#breadcrumb`,
    itemListElement: crumbs.map(([name, p], i) => ({
      "@type": "ListItem",
      position: i + 1,
      name,
      item: canonical(p),
    })),
  });
  return { "@context": "https://schema.org", "@graph": graph };
}

function relatedHtml(ids, heading = "Related tools") {
  const items = ids
    .map((id) => ({ id, label: refLabel(id), path: refPath(id) }))
    .filter((x) => x.label !== x.id);
  if (!items.length) return "";
  return `<section><h2>${esc(heading)}</h2><ul>${items
    .map((x) => `<li><a href="${esc(x.path)}">${esc(x.label)}</a></li>`)
    .join("")}</ul></section>`;
}

function sectionsHtml(sections = []) {
  return sections
    .map(
      (s) =>
        `<section><h2>${esc(s.h2)}</h2>${(s.body ?? []).map((p) => `<p>${esc(p)}</p>`).join("")}${
          s.code ? `<p>${esc(s.code.label)}</p><pre>${esc(s.code.code)}</pre>` : ""
        }${s.links ? `<ul>${s.links.map((l) => `<li><a href="${esc(refPath(l.ref))}">${esc(l.label)}</a></li>`).join("")}</ul>` : ""}</section>`,
    )
    .join("");
}

function breadcrumbsHtml(trail) {
  return `<nav aria-label="Breadcrumb"><ol>${trail
    .map(([label, path], i) =>
      path
        ? `<li><a href="${esc(path)}">${esc(label)}</a>${i < trail.length - 1 ? " / " : ""}</li>`
        : `<li aria-current="page">${esc(label)}</li>`,
    )
    .join("")}</ol></nav>`;
}

function toolBody(p) {
  return [
    breadcrumbsHtml([["Home", "/"], [p.h1]]),
    `<h1>${esc(p.h1)}</h1>`,
    `<p>${esc(p.intro)}</p>`,
    `<p><a href="${esc(toolPath(p.id))}">Open the interactive ${esc(p.h1)} tool</a> — the tool itself runs locally in your browser (JavaScript required).</p>`,
    `<h2>Features</h2><ul>${p.features.map((f) => `<li>${esc(f)}</li>`).join("")}</ul>`,
    `<section><h2>${esc(p.example.label)}</h2><pre>${esc(p.example.input)}</pre><pre>${esc(p.example.output)}</pre></section>`,
    `<p>${esc(p.limitations)}</p>`,
    `<section><h2>Frequently asked questions</h2><dl>${p.faq.map((f) => `<dt>${esc(f.q)}</dt><dd>${esc(f.a)}</dd>`).join("")}</dl></section>`,
    relatedHtml(p.related),
    `<p>Privacy: processing happens locally in your browser. See the <a href="/privacy/">privacy page</a>.</p>`,
  ].join("\n");
}

function articleBody(page, kind) {
  const trail =
    kind === "guide"
      ? [["Home", "/"], ["Guides", "/docs/"], [page.h1]]
      : [["Home", "/"], [page.h1]];
  const cta =
    kind === "guide" && page.toolId
      ? `<p><a href="${esc(toolPath(page.toolId))}">Open the ${esc(refLabel(page.toolId))} tool</a></p>`
      : "";
  const code =
    kind === "guide" && page.code
      ? `<section><p>${esc(page.code.label)}</p><pre>${esc(page.code.code)}</pre></section>`
      : "";
  const toolsIndex =
    page.id === "docs"
      ? `<section><h2>All tools</h2><ul>${data.tools.map((t) => `<li><a href="${esc(toolPath(t.id))}">${esc(t.h1)}</a> — ${esc(t.description)}</li>`).join("")}</ul></section>`
      : "";
  return [
    breadcrumbsHtml(trail),
    `<h1>${esc(page.h1)}</h1>`,
    `<p>${esc(page.intro)}</p>`,
    cta,
    sectionsHtml(page.sections),
    code,
    toolsIndex,
    relatedHtml(page.related),
  ].join("\n");
}

const HOME_FAQ = [
  {
    q: "Is Benchcrate free?",
    a: "Yes. Every tool is free to use in your browser, with no accounts, sign-ups or usage limits.",
  },
  {
    q: "Is my data uploaded anywhere?",
    a: "No. Formatting, conversion, hashing and analysis run locally in your browser tab. The only tool that touches the network is API Workbench, which sends requests only to endpoints you choose.",
  },
  {
    q: "Do I need to install anything?",
    a: "No. Benchcrate is a static web app — open a tool page and use it. Saved items persist in your browser's IndexedDB/local storage.",
  },
];

function homeBody() {
  return [
    breadcrumbsHtml([["Home"]]),
    `<h1>Free developer tools, entirely local</h1>`,
    `<p>${esc(config.defaultDescription)}</p>`,
    `<h2>All tools</h2><ul>${data.tools.map((t) => `<li><a href="${esc(toolPath(t.id))}">${esc(t.h1)}</a> — ${esc(t.description)}</li>`).join("")}</ul>`,
    `<h2>Guides</h2><ul>${data.guides.map((g) => `<li><a href="${esc(g.path)}">${esc(g.h1)}</a></li>`).join("")}</ul>`,
    `<section><h2>Frequently asked questions</h2><dl>${HOME_FAQ.map((f) => `<dt>${esc(f.q)}</dt><dd>${esc(f.a)}</dd>`).join("")}</dl></section>`,
    `<p>Privacy: processing happens locally in your browser. See the <a href="/privacy/">privacy page</a>.</p>`,
  ].join("\n");
}

function renderPage({ path, title, description, bodyHtml, kind, page, robotsNoindex = false }) {
  let html = template;
  html = html.replace(/<title>[\s\S]*?<\/title>/, `<title>${esc(title)}</title>`);
  html = html.replace(
    /<meta\s+name="description"[^>]*>/,
    `<meta name="description" content="${esc(description)}" />`,
  );
  const headInsert = [
    `<link rel="canonical" href="${esc(canonical(path))}" />`,
    `<meta property="og:title" content="${esc(title)}" />`,
    `<meta property="og:description" content="${esc(description)}" />`,
    `<meta property="og:url" content="${esc(canonical(path))}" />`,
    `<meta property="og:type" content="website" />`,
    `<meta property="og:site_name" content="${esc(SITE_NAME)}" />`,
    `<meta property="og:image" content="${canonical("/og-image.png")}" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<meta name="twitter:title" content="${esc(title)}" />`,
    `<meta name="twitter:description" content="${esc(description)}" />`,
    `<meta name="twitter:image" content="${canonical("/og-image.png")}" />`,
    robotsNoindex ? `<meta name="robots" content="noindex, follow" />` : "",
    `<script type="application/ld+json">${JSON.stringify(jsonLd(kind, page, path)).replace(/</g, "\\u003c")}</script>`,
  ]
    .filter(Boolean)
    .join("\n    ");
  html = html.replace("</head>", `    ${headInsert}\n  </head>`);
  html = html.replace('<div id="root"></div>', `<div id="root"><main>${bodyHtml}</main></div>`);
  return html;
}

const routes = [];
const writeRoute = (path, html) => {
  const file = path === "/" ? join(distDir, "index.html") : join(distDir, path, "index.html");
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, html);
  routes.push(path);
};

// Home
writeRoute(
  "/",
  renderPage({
    path: "/",
    title: config.defaultTitle,
    description: config.defaultDescription,
    bodyHtml: homeBody(),
    kind: "home",
    page: { title: config.defaultTitle, description: config.defaultDescription },
  }),
);

// Tools
for (const tool of data.tools) {
  const path = toolPath(tool.id);
  writeRoute(
    path,
    renderPage({
      path,
      title: tool.title,
      description: tool.description,
      bodyHtml: toolBody(tool),
      kind: "tool",
      page: tool,
    }),
  );
}
// Static pages
for (const page of data.pages) {
  writeRoute(
    page.path,
    renderPage({
      path: page.path,
      title: page.title,
      description: page.description,
      bodyHtml: articleBody(page, "page"),
      kind: "page",
      page,
    }),
  );
}
// Guides
for (const guide of data.guides) {
  writeRoute(
    guide.path,
    renderPage({
      path: guide.path,
      title: guide.title,
      description: guide.description,
      bodyHtml: articleBody(guide, "guide"),
      kind: "guide",
      page: guide,
    }),
  );
}
// 404 (not in sitemap)
writeFileSync(
  join(distDir, "404.html"),
  renderPage({
    path: "/404/",
    title: `Page not found | ${SITE_NAME}`,
    description:
      "This page does not exist on Benchcrate. Browse the free local-first developer tools instead.",
    bodyHtml: `<h1>Page not found</h1><p>That URL doesn't exist on Benchcrate. Try the <a href="/">homepage</a> or a popular tool:</p><ul>${data.tools
      .slice(0, 6)
      .map((t) => `<li><a href="${esc(toolPath(t.id))}">${esc(t.h1)}</a></li>`)
      .join("")}</ul>`,
    kind: "page",
    page: {
      title: `Page not found | ${SITE_NAME}`,
      description: "This page does not exist on Benchcrate.",
    },
    robotsNoindex: true,
  }),
);

// sitemap.xml
const lastmod = new Date().toISOString().slice(0, 10);
const priority = (p) =>
  p === "/" ? "1.0" : p.startsWith("/tools/") ? "0.8" : p.startsWith("/guides/") ? "0.6" : "0.5";
writeFileSync(
  join(distDir, "sitemap.xml"),
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${routes
    .map(
      (p) =>
        `  <url><loc>${esc(canonical(p))}</loc><lastmod>${lastmod}</lastmod><priority>${priority(p)}</priority></url>`,
    )
    .join("\n")}\n</urlset>\n`,
);

// robots.txt
writeFileSync(
  join(distDir, "robots.txt"),
  `User-agent: *\nAllow: /\n\nSitemap: ${canonical("/sitemap.xml")}\n`,
);

// llms.txt (accurate, generated from the same source data)
const llms = [
  `# ${SITE_NAME}`,
  ``,
  `> ${config.defaultDescription}`,
  ``,
  `Benchcrate is a local-first developer utilities platform. Tools run entirely in the user's browser (no accounts, no uploads); the exception is API Workbench, which sends requests to endpoints the user chooses. Saved data stays in the browser's local storage.`,
  ``,
  `## Tools`,
  ...data.tools.map((t) => `- [${t.h1}](${canonical(toolPath(t.id))}): ${t.description}`),
  ``,
  `## Guides`,
  ...data.guides.map((g) => `- [${g.h1}](${canonical(g.path)}): ${g.description}`),
  ``,
  `## Pages`,
  ...data.pages.map((p) => `- [${p.h1}](${canonical(p.path)}): ${p.description}`),
  ``,
].join("\n");
writeFileSync(join(distDir, "llms.txt"), llms);

console.log(
  `[prerender] wrote ${routes.length} routes + 404.html, sitemap.xml, robots.txt, llms.txt`,
);
