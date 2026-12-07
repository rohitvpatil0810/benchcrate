import pagesData from "./pages.json";
import seoConfig from "../../seo.config.json";

export const SITE_URL = (seoConfig as { siteUrl: string }).siteUrl.replace(/\/$/, "");
export const SITE_NAME = (seoConfig as { siteName: string }).siteName;

export interface ToolSeo {
  id: string;
  slug: string;
  title: string;
  description: string;
  h1: string;
  intro: string;
  features: string[];
  example: { label: string; input: string; output: string };
  faq: Array<{ q: string; a: string }>;
  limitations: string;
  related: string[];
  keywords: string[];
}

export interface StaticSection {
  h2: string;
  body: string[];
  code?: { label: string; code: string };
  links?: Array<{ label: string; ref: string }>;
}

export interface StaticPageSeo {
  id: string;
  path: string;
  title: string;
  description: string;
  h1: string;
  intro: string;
  sections: StaticSection[];
  related: string[];
}

export interface GuideSeo {
  slug: string;
  path: string;
  title: string;
  description: string;
  h1: string;
  intro: string;
  sections: StaticSection[];
  code?: { label: string; code: string };
  toolId: string;
  related: string[];
}

export const TOOLS = pagesData.tools as ToolSeo[];
export const STATIC_PAGES = pagesData.pages as StaticPageSeo[];
export const GUIDES = pagesData.guides as GuideSeo[];

export const toolPath = (id: string): string => {
  const t = TOOLS.find((x) => x.id === id);
  return t ? `/tools/${t.slug}/` : "/";
};

/** Resolve a related id (tool, static page, or docs) to its public path. */
export const refPath = (ref: string): string => {
  const tool = TOOLS.find((t) => t.id === ref);
  if (tool) return `/tools/${tool.slug}/`;
  const page = STATIC_PAGES.find((p) => p.id === ref);
  if (page) return page.path;
  return "/";
};

export const toolById = (id: string): ToolSeo | undefined => TOOLS.find((t) => t.id === id);

export type Route =
  | { kind: "home" }
  | { kind: "tool"; id: string; page: ToolSeo }
  | { kind: "page"; page: StaticPageSeo }
  | { kind: "guide"; page: GuideSeo }
  | { kind: "notfound"; path: string };

const stripSlash = (p: string) => (p.length > 1 && p.endsWith("/") ? p.slice(0, -1) : p);

export function routeFromPath(pathname: string): Route {
  const path = stripSlash(pathname) || "/";
  if (path === "/") return { kind: "home" };
  const toolMatch = /^\/tools\/([a-z0-9-]+)$/.exec(path);
  if (toolMatch) {
    const page = TOOLS.find((t) => t.slug === toolMatch[1]);
    if (page) return { kind: "tool", id: page.id, page };
  }
  const guideMatch = /^\/guides\/([a-z0-9-]+)$/.exec(path);
  if (guideMatch) {
    const page = GUIDES.find((g) => g.slug === guideMatch[1]);
    if (page) return { kind: "guide", page };
  }
  const page = STATIC_PAGES.find((p) => stripSlash(p.path) === path);
  if (page) return { kind: "page", page };
  return { kind: "notfound", path: pathname };
}

export interface PageMeta {
  title: string;
  description: string;
  path: string;
  type: "website";
}

export function metaForRoute(route: Route): PageMeta {
  const cfg = seoConfig as { defaultTitle: string; defaultDescription: string };
  switch (route.kind) {
    case "home":
      return {
        title: cfg.defaultTitle,
        description: cfg.defaultDescription,
        path: "/",
        type: "website",
      };
    case "tool":
      return {
        title: route.page.title,
        description: route.page.description,
        path: toolPath(route.id),
        type: "website",
      };
    case "page":
      return {
        title: route.page.title,
        description: route.page.description,
        path: route.page.path,
        type: "website",
      };
    case "guide":
      return {
        title: route.page.title,
        description: route.page.description,
        path: route.page.path,
        type: "website",
      };
    case "notfound":
      return {
        title: `Page not found | ${SITE_NAME}`,
        description:
          "This page does not exist on Benchcrate. Browse the free local-first developer tools instead.",
        path: route.path,
        type: "website",
      };
  }
}

export const canonicalUrl = (path: string): string => `${SITE_URL}${path}`;

/** JSON-LD graph for a route. Kept accurate: no ratings, no authors, no pricing claims beyond free. */
export function buildJsonLd(route: Route): Record<string, unknown> {
  const meta = metaForRoute(route);
  const url = canonicalUrl(meta.path);
  const graph: Record<string, unknown>[] = [
    {
      "@type": "WebSite",
      "@id": `${SITE_URL}/#website`,
      url: `${SITE_URL}/`,
      name: SITE_NAME,
      description: (seoConfig as { defaultDescription: string }).defaultDescription,
    },
  ];

  if (route.kind === "tool") {
    graph.push({
      "@type": "SoftwareApplication",
      "@id": `${url}#app`,
      name: route.page.h1,
      url,
      applicationCategory: "DeveloperApplication",
      operatingSystem: "Any (web browser)",
      browserRequirements: "Requires JavaScript",
      isAccessibleForFree: true,
      offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
      description: route.page.description,
      keywords: route.page.keywords.join(", "),
      inLanguage: "en",
    });
    graph.push({
      "@type": "FAQPage",
      "@id": `${url}#faq`,
      mainEntity: route.page.faq.map((f) => ({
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
      name: meta.title,
      description: meta.description,
      inLanguage: "en",
      isPartOf: { "@id": `${SITE_URL}/#website` },
    });
  }

  const crumbs: Array<{ name: string; path: string }> =
    route.kind === "tool"
      ? [
          { name: "Home", path: "/" },
          { name: route.page.h1, path: meta.path },
        ]
      : route.kind === "guide"
        ? [
            { name: "Home", path: "/" },
            { name: "Guides", path: "/docs/" },
            { name: route.page.h1, path: meta.path },
          ]
        : route.kind === "page"
          ? [
              { name: "Home", path: "/" },
              { name: route.page.h1, path: meta.path },
            ]
          : [{ name: "Home", path: "/" }];
  graph.push({
    "@type": "BreadcrumbList",
    "@id": `${url}#breadcrumb`,
    itemListElement: crumbs.map((c, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: c.name,
      item: canonicalUrl(c.path),
    })),
  });

  return { "@context": "https://schema.org", "@graph": graph };
}
