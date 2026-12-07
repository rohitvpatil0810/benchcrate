import type { ReactNode } from "react";
import { MODULES } from "@/app/registry";
import {
  STATIC_PAGES,
  refPath,
  toolById,
  toolPath,
  type GuideSeo,
  type StaticPageSeo,
  type ToolSeo,
} from "./seo";

type Navigate = (path: string) => void;

function Anchor({
  href,
  onNavigate,
  children,
  className,
}: {
  href: string;
  onNavigate: Navigate;
  children: ReactNode;
  className?: string;
}) {
  return (
    <a
      href={href}
      className={className}
      onClick={(e) => {
        e.preventDefault();
        onNavigate(href);
      }}
    >
      {children}
    </a>
  );
}

function Breadcrumbs({
  trail,
  onNavigate,
}: {
  trail: Array<{ label: string; path?: string }>;
  onNavigate: Navigate;
}) {
  return (
    <nav aria-label="Breadcrumb" className="pb-3">
      <ol className="flex flex-wrap items-center gap-1 text-xs text-zinc-500">
        {trail.map((c, i) => (
          <li key={i} className="flex items-center gap-1">
            {i > 0 && <span aria-hidden>/</span>}
            {c.path ? (
              <Anchor
                href={c.path}
                onNavigate={onNavigate}
                className="hover:text-zinc-800 hover:underline dark:hover:text-zinc-200"
              >
                {c.label}
              </Anchor>
            ) : (
              <span aria-current="page" className="font-medium text-zinc-700 dark:text-zinc-300">
                {c.label}
              </span>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}

function RelatedLinks({ ids, onNavigate }: { ids: string[]; onNavigate: Navigate }) {
  const tools = ids
    .map((id) => {
      const tool = MODULES.find((m) => m.id === id);
      if (tool) return { id, label: tool.title, desc: tool.description, path: toolPath(id) };
      const page = STATIC_PAGES.find((pg) => pg.id === id);
      if (page) return { id, label: page.h1, desc: page.description, path: page.path };
      return undefined;
    })
    .filter((x): x is { id: string; label: string; desc: string; path: string } => Boolean(x));
  if (!tools.length) return null;
  return (
    <section
      aria-label="Related tools"
      className="mt-10 border-t border-zinc-200 pt-4 dark:border-zinc-800"
    >
      <h2 className="text-base font-semibold">Related tools</h2>
      <ul className="mt-2 grid gap-1.5 sm:grid-cols-2">
        {tools.map((t) => (
          <li key={t.id}>
            <Anchor
              href={t.path}
              onNavigate={onNavigate}
              className="block rounded-md border border-zinc-200 px-3 py-2 hover:border-zinc-400 dark:border-zinc-800 dark:hover:border-zinc-600"
            >
              <span className="block text-[13px] font-medium">{t.label}</span>
              <span className="block text-xs text-zinc-500">{t.desc}</span>
            </Anchor>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function ToolDocDetails({ page, onNavigate }: { page: ToolSeo; onNavigate: Navigate }) {
  return (
    <details className="shrink-0 border-t border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-950">
      <summary className="cursor-pointer px-4 py-2 text-[13px] font-medium text-zinc-700 hover:text-zinc-950 dark:text-zinc-300 dark:hover:text-white">
        About this tool — how it works, examples &amp; FAQ
      </summary>
      <div className="max-h-96 overflow-auto px-4 pb-5">
        <div className="grid gap-6 md:grid-cols-2">
          <section aria-label="Features">
            <h2 className="text-sm font-semibold">What it does</h2>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-[13px] leading-relaxed text-zinc-600 dark:text-zinc-300">
              {page.features.map((f) => (
                <li key={f}>{f}</li>
              ))}
            </ul>
            <p className="mt-3 text-[13px] leading-relaxed text-zinc-500">{page.limitations}</p>
            <p className="mt-2 text-[13px] leading-relaxed text-zinc-500">
              Runs locally in your browser — see the{" "}
              <Anchor
                href="/privacy/"
                onNavigate={onNavigate}
                className="underline hover:text-zinc-800 dark:hover:text-zinc-200"
              >
                privacy page
              </Anchor>{" "}
              for exactly what stays on your device.
            </p>
          </section>
          <section aria-label="Example">
            <h2 className="text-sm font-semibold">{page.example.label}</h2>
            <pre className="mt-2 overflow-auto rounded-md border border-zinc-200 bg-zinc-50 p-3 font-mono text-xs whitespace-pre dark:border-zinc-800 dark:bg-zinc-900/60">
              {page.example.input}
            </pre>
            <pre className="mt-2 overflow-auto rounded-md border border-zinc-200 bg-zinc-50 p-3 font-mono text-xs whitespace-pre dark:border-zinc-800 dark:bg-zinc-900/60">
              {page.example.output}
            </pre>
          </section>
        </div>
        <section aria-label="Frequently asked questions" className="mt-6">
          <h2 className="text-sm font-semibold">Frequently asked questions</h2>
          <dl className="mt-2 space-y-3">
            {page.faq.map((f) => (
              <div key={f.q}>
                <dt className="text-[13px] font-medium">{f.q}</dt>
                <dd className="mt-0.5 max-w-3xl text-[13px] leading-relaxed text-zinc-600 dark:text-zinc-300">
                  {f.a}
                </dd>
              </div>
            ))}
          </dl>
        </section>
        <div className="mt-6">
          <RelatedLinks ids={page.related} onNavigate={onNavigate} />
        </div>
      </div>
    </details>
  );
}

interface ArticleProps {
  h1: string;
  intro: string;
  sections: StaticPageSeo["sections"];
  code?: GuideSeo["code"];
  related: string[];
  trail: Array<{ label: string; path?: string }>;
  onNavigate: Navigate;
  children?: ReactNode;
}

function Article({
  h1,
  intro,
  sections,
  code,
  related,
  trail,
  onNavigate,
  children,
}: ArticleProps) {
  return (
    <article className="mx-auto max-w-3xl px-4 py-6">
      <Breadcrumbs trail={trail} onNavigate={onNavigate} />
      <h1 className="text-2xl font-semibold tracking-tight">{h1}</h1>
      <p className="mt-2 text-[15px] leading-relaxed text-zinc-600 dark:text-zinc-300">{intro}</p>
      {children}
      {sections.map((s) => (
        <section key={s.h2} className="mt-8">
          <h2 className="text-base font-semibold">{s.h2}</h2>
          {s.body.map((para, i) => (
            <p key={i} className="mt-2 text-sm leading-6 text-zinc-700 dark:text-zinc-300">
              {para}
            </p>
          ))}
          {s.code && (
            <>
              <p className="mt-3 text-[13px] font-medium">{s.code.label}</p>
              <pre className="mt-1 overflow-auto rounded-md border border-zinc-200 bg-zinc-50 p-3 font-mono text-xs whitespace-pre dark:border-zinc-800 dark:bg-zinc-900/60">
                {s.code.code}
              </pre>
            </>
          )}
          {s.links && (
            <ul className="mt-2 list-disc space-y-1 pl-5 text-sm">
              {s.links.map((l) => (
                <li key={l.label}>
                  <Anchor
                    href={refPath(l.ref)}
                    onNavigate={onNavigate}
                    className="text-blue-700 underline-offset-2 hover:underline dark:text-blue-300"
                  >
                    {l.label}
                  </Anchor>
                </li>
              ))}
            </ul>
          )}
        </section>
      ))}
      {code && (
        <>
          <p className="mt-6 text-[13px] font-medium">{code.label}</p>
          <pre className="mt-1 overflow-auto rounded-md border border-zinc-200 bg-zinc-50 p-3 font-mono text-xs whitespace-pre dark:border-zinc-800 dark:bg-zinc-900/60">
            {code.code}
          </pre>
        </>
      )}
      <RelatedLinks ids={related} onNavigate={onNavigate} />
    </article>
  );
}

export function StaticArticleView({
  page,
  onNavigate,
}: {
  page: StaticPageSeo;
  onNavigate: Navigate;
}) {
  return (
    <Article
      h1={page.h1}
      intro={page.intro}
      sections={page.sections}
      related={page.related}
      trail={[{ label: "Home", path: "/" }, { label: page.h1 }]}
      onNavigate={onNavigate}
    >
      {page.id === "docs" && (
        <section aria-label="All tools" className="mt-6">
          <h2 className="text-base font-semibold">All tools</h2>
          <ul className="mt-2 grid gap-1.5 sm:grid-cols-2">
            {MODULES.map((m) => (
              <li key={m.id}>
                <Anchor
                  href={toolPath(m.id)}
                  onNavigate={onNavigate}
                  className="block rounded-md border border-zinc-200 px-3 py-2 hover:border-zinc-400 dark:border-zinc-800 dark:hover:border-zinc-600"
                >
                  <span className="block text-[13px] font-medium">{m.title}</span>
                  <span className="block text-xs text-zinc-500">{m.description}</span>
                </Anchor>
              </li>
            ))}
          </ul>
        </section>
      )}
    </Article>
  );
}

export function GuideView({ guide, onNavigate }: { guide: GuideSeo; onNavigate: Navigate }) {
  const tool = toolById(guide.toolId);
  return (
    <Article
      h1={guide.h1}
      intro={guide.intro}
      sections={guide.sections}
      code={guide.code}
      related={guide.related}
      trail={[
        { label: "Home", path: "/" },
        { label: "Guides", path: "/docs/" },
        { label: guide.h1 },
      ]}
      onNavigate={onNavigate}
    >
      {tool && (
        <p className="mt-4">
          <Anchor
            href={toolPath(tool.id)}
            onNavigate={onNavigate}
            className="inline-flex h-8 items-center rounded-md bg-blue-600 px-3 text-[13px] font-medium text-white hover:bg-blue-700"
          >
            Open the {tool.h1} tool
          </Anchor>
        </p>
      )}
    </Article>
  );
}

export function NotFoundView({ onNavigate }: { onNavigate: Navigate }) {
  return (
    <Article
      h1="Page not found"
      intro="That URL doesn't exist on Benchcrate. The tool you wanted may have moved — try one of these instead:"
      sections={[]}
      related={MODULES.slice(0, 6).map((m) => m.id)}
      trail={[{ label: "Home", path: "/" }, { label: "Page not found" }]}
      onNavigate={onNavigate}
    />
  );
}
