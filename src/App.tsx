import { useEffect, useMemo, useRef, useState } from "react";
import { Menu, Moon, Search, Star, Sun, X } from "lucide-react";
import { MODULES, ModuleView, type ModuleId } from "@/app/registry";
import {
  SITE_NAME,
  SITE_URL,
  buildJsonLd,
  canonicalUrl,
  metaForRoute,
  routeFromPath,
  toolPath,
  type Route,
} from "@/seo/seo";
import { GuideView, NotFoundView, StaticArticleView, ToolDocDetails } from "@/seo/StaticPage";
import { CommandPalette } from "@/components/navigation/CommandPalette";
import { ToastProvider } from "@/app/toast";
import { usePersistentState } from "@/hooks/usePersistentState";
import { cx } from "@/lib/browser";

/** Benchcrate B mark, inlined so `currentColor` follows the theme
 *  (an <img>-loaded SVG always renders black, invisible on dark). */
function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" fill="currentColor" aria-hidden="true" className={className}>
      <rect x="6" y="4" width="5" height="24" rx="1" />
      <rect x="11" y="4" width="15" height="4.5" rx="1" />
      <rect x="21" y="8.5" width="5" height="15" rx="1" />
      <rect x="11" y="13.75" width="15" height="4.5" rx="1" />
      <rect x="11" y="23.5" width="15" height="4.5" rx="1" />
    </svg>
  );
}

function applyTheme(dark: boolean) {
  document.documentElement.classList.toggle("dark", dark);
  try {
    localStorage.setItem("benchcrate-theme", dark ? "dark" : "light");
  } catch {
    /* ignore */
  }
}

function Shell() {
  const [dark, setDark] = useState(() => {
    try {
      const saved =
        localStorage.getItem("benchcrate-theme") ?? localStorage.getItem("hexbench-theme");
      return saved === "dark";
    } catch {
      return false;
    }
  });
  const [route, setRoute] = useState<Route>(() => routeFromPath(window.location.pathname));
  const initialToolId = route.kind === "tool" ? (route.id as ModuleId) : undefined;
  const [tabs, setTabs] = usePersistentState<ModuleId[]>(
    "benchcrate-tabs",
    initialToolId ? ["home", initialToolId] : ["home"],
  );
  const [active, setActive] = usePersistentState<ModuleId>(
    "benchcrate-active",
    initialToolId ?? "home",
  );
  const [favorites, setFavorites] = usePersistentState<ModuleId[]>("benchcrate-favorites", []);
  const [recent, setRecent] = usePersistentState<ModuleId[]>("benchcrate-recent", []);
  const [palette, setPalette] = useState(false);
  const [navOpen, setNavOpen] = useState(false);
  const tabListRef = useRef<HTMLDivElement>(null);

  useEffect(() => applyTheme(dark), [dark]);

  const navigate = (path: string) => {
    if (window.location.pathname !== path) window.history.pushState({}, "", path);
    setRoute(routeFromPath(path));
  };

  // Keep workspace in sync with the URL (deep links, back/forward buttons).
  useEffect(() => {
    if (route.kind === "tool") {
      const id = route.id as ModuleId;
      setTabs((tb) => (tb.includes(id) ? tb : [...tb, id]));
      setActive(id);
    } else if (route.kind === "home") {
      setActive("home");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [route]);

  useEffect(() => {
    const onPop = () => setRoute(routeFromPath(window.location.pathname));
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  // Route metadata: title, description, canonical, social tags, JSON-LD.
  useEffect(() => {
    const meta = metaForRoute(route);
    document.title = meta.title;
    const ensureMeta = (attr: "name" | "property", key: string, content: string) => {
      let el = document.head.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`);
      if (!el) {
        el = document.createElement("meta");
        el.setAttribute(attr, key);
        document.head.appendChild(el);
      }
      el.setAttribute("content", content);
    };
    ensureMeta("name", "description", meta.description);
    ensureMeta("property", "og:title", meta.title);
    ensureMeta("property", "og:description", meta.description);
    ensureMeta("property", "og:url", canonicalUrl(meta.path));
    ensureMeta("property", "og:type", "website");
    ensureMeta("property", "og:site_name", SITE_NAME);
    ensureMeta("property", "og:image", `${SITE_URL}/og-image.png`);
    ensureMeta("name", "twitter:card", "summary_large_image");
    ensureMeta("name", "twitter:title", meta.title);
    ensureMeta("name", "twitter:description", meta.description);
    ensureMeta("name", "twitter:image", `${SITE_URL}/og-image.png`);
    let canonical = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (!canonical) {
      canonical = document.createElement("link");
      canonical.setAttribute("rel", "canonical");
      document.head.appendChild(canonical);
    }
    canonical.setAttribute("href", canonicalUrl(meta.path));
    const robots = document.head.querySelector<HTMLMetaElement>('meta[name="robots"]');
    if (route.kind === "notfound") {
      if (robots) robots.setAttribute("content", "noindex, follow");
    } else if (robots) {
      robots.remove();
    }
    let ld = document.getElementById("benchcrate-jsonld") as HTMLScriptElement | null;
    if (!ld) {
      ld = document.createElement("script");
      ld.id = "benchcrate-jsonld";
      ld.type = "application/ld+json";
      document.head.appendChild(ld);
    }
    ld.textContent = JSON.stringify(buildJsonLd(route));
  }, [route]);

  // Normal mouse wheel over the (scrollbar-less) tab strip scrolls it
  // horizontally. Non-passive listener so we can preventDefault only while
  // the strip can scroll in that direction; at the ends, the page scrolls.
  useEffect(() => {
    const el = tabListRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
      if (!delta) return;
      const max = el.scrollWidth - el.clientWidth;
      if (max <= 0) return;
      const unit = e.deltaMode === 1 ? 33 : e.deltaMode === 2 ? el.clientHeight : 1;
      const next = el.scrollLeft + delta * unit;
      if (next < 0 || next > max) {
        // Still consume when partially scrollable in this direction... only
        // when moving away from the end we're already at do we let it pass.
        if ((delta > 0 && el.scrollLeft >= max) || (delta < 0 && el.scrollLeft <= 0)) return;
      }
      e.preventDefault();
      el.scrollLeft = next;
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, []);

  const openModule = (id: ModuleId) => {
    setTabs((t) => (t.includes(id) ? t : [...t, id]));
    setActive(id);
    setNavOpen(false);
    if (id !== "home") setRecent((r) => [id, ...r.filter((x) => x !== id)].slice(0, 5));
    navigate(id === "home" ? "/" : toolPath(id));
  };
  const activateTab = (id: ModuleId) => {
    setActive(id);
    navigate(id === "home" ? "/" : toolPath(id));
  };
  const closeTab = (id: ModuleId) => {
    const next = tabs.filter((x) => x !== id);
    const fallback: ModuleId = next[next.length - 1] ?? "home";
    setTabs(next.length ? next : ["home"]);
    if (active === id) {
      setActive(fallback);
      navigate(fallback === "home" ? "/" : toolPath(fallback));
    }
  };
  const toggleFav = (id: ModuleId) =>
    setFavorites((f) => (f.includes(id) ? f.filter((x) => x !== id) : [...f, id]));

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPalette((p) => !p);
      } else if (e.altKey && /^[1-8]$/.test(e.key)) {
        e.preventDefault();
        const m = MODULES[Number(e.key) - 1];
        if (m) openModule(m.id);
      } else if (e.altKey && e.key.toLowerCase() === "t") {
        e.preventDefault();
        setDark((d) => !d);
      } else if (e.key === "Escape") setPalette(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const metaOf = (id: ModuleId) => MODULES.find((m) => m.id === id);
  const viewId: ModuleId =
    route.kind === "tool" ? (route.id as ModuleId) : route.kind === "home" ? "home" : active;
  const orderedNav = useMemo(
    () =>
      [...MODULES].sort(
        (a, b) => Number(favorites.includes(b.id)) - Number(favorites.includes(a.id)),
      ),
    [favorites],
  );

  const navList = (
    <nav aria-label="Tools" className="flex-1 space-y-0.5 overflow-auto px-2">
      <a
        href="/"
        onClick={(e) => {
          e.preventDefault();
          openModule("home");
        }}
        className={cx(
          "flex w-full items-center gap-2.5 rounded-md px-2.5 py-1.5 text-left text-[13px]",
          viewId === "home"
            ? "bg-zinc-200/70 font-medium dark:bg-zinc-800"
            : "text-zinc-600 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-800/60",
        )}
      >
        <LogoMark className="h-4 w-4 shrink-0" /> Home
      </a>
      {recent.length > 0 && (
        <>
          <p className="px-2.5 pt-3 pb-1 text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
            Recent
          </p>
          {recent.map((id) => {
            const m = metaOf(id);
            return m ? (
              <NavItem
                key={`r-${id}`}
                id={id}
                active={viewId === id}
                fav={favorites.includes(id)}
                onOpen={openModule}
                onFav={toggleFav}
              />
            ) : null;
          })}
        </>
      )}
      <p className="px-2.5 pt-3 pb-1 text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
        All tools
      </p>
      {orderedNav.map((m) => (
        <NavItem
          key={m.id}
          id={m.id}
          active={viewId === m.id}
          fav={favorites.includes(m.id)}
          onOpen={openModule}
          onFav={toggleFav}
        />
      ))}
    </nav>
  );

  return (
    <div className="flex h-full">
      {/* Sidebar (desktop) */}
      <aside className="hidden w-60 shrink-0 flex-col border-r border-zinc-200 bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-950 md:flex">
        <SidebarHeader
          onPalette={() => setPalette(true)}
          dark={dark}
          onTheme={() => setDark((d) => !d)}
        />
        {navList}
        <SidebarFooter />
      </aside>

      {/* Mobile drawer */}
      {navOpen && (
        <div
          className="fixed inset-0 z-40 bg-zinc-950/40 md:hidden"
          onClick={() => setNavOpen(false)}
        >
          <aside
            className="flex h-full w-64 flex-col bg-zinc-50 dark:bg-zinc-950"
            onClick={(e) => e.stopPropagation()}
          >
            <SidebarHeader
              onPalette={() => {
                setPalette(true);
                setNavOpen(false);
              }}
              dark={dark}
              onTheme={() => setDark((d) => !d)}
            />
            {navList}
            <SidebarFooter />
          </aside>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-11 shrink-0 items-center gap-1 border-b border-zinc-200 bg-white px-2 dark:border-zinc-800 dark:bg-zinc-950 md:px-3">
          <button
            type="button"
            aria-label="Open navigation"
            className="rounded-md p-1.5 hover:bg-zinc-100 dark:hover:bg-zinc-800 md:hidden"
            onClick={() => setNavOpen(true)}
          >
            <Menu size={18} />
          </button>
          <div
            ref={tabListRef}
            role="tablist"
            aria-label="Open tools"
            className="no-scrollbar flex min-w-0 flex-1 items-center gap-1 overflow-x-auto"
          >
            {tabs.map((id) => {
              const m = metaOf(id);
              const label = id === "home" ? "Home" : (m?.title ?? id);
              const Icon = m?.icon;
              return (
                <span
                  key={id}
                  onClick={() => activateTab(id)}
                  className={cx(
                    "group flex shrink-0 cursor-pointer items-center gap-1.5 rounded-md py-1 text-[13px]",
                    // Home has no close button, so it needs right padding too;
                    // closable tabs keep the tight 4px after the × button.
                    id === "home" ? "px-2.5" : "pl-2.5 pr-1",
                    viewId === id
                      ? "bg-zinc-100 font-medium dark:bg-zinc-800"
                      : "text-zinc-500 hover:bg-zinc-50 dark:hover:bg-zinc-900",
                  )}
                >
                  {/* Whole capsule (icon + label) is the click target — previously
                      only the text was a button, so icon/padding clicks did nothing. */}
                  <button
                    type="button"
                    role="tab"
                    aria-selected={viewId === id}
                    onClick={() => activateTab(id)}
                    className="flex items-center gap-1.5"
                  >
                    {Icon ? (
                      <Icon size={14} aria-hidden />
                    ) : (
                      <LogoMark className="h-3.5 w-3.5 shrink-0" />
                    )}
                    {label}
                  </button>
                  {id !== "home" && (
                    <button
                      type="button"
                      aria-label={`Close ${label}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        closeTab(id);
                      }}
                      className="rounded p-0.5 text-zinc-400 hover:text-zinc-800 dark:hover:text-zinc-100"
                    >
                      <X size={13} />
                    </button>
                  )}
                </span>
              );
            })}
          </div>
          <button
            type="button"
            onClick={() => setPalette(true)}
            className="hidden h-8 w-52 items-center gap-2 rounded-md border border-zinc-300 px-2.5 text-[13px] text-zinc-400 hover:bg-zinc-50 dark:border-zinc-700 dark:hover:bg-zinc-900 sm:flex"
            aria-label="Open command palette"
          >
            <Search size={14} aria-hidden /> <span className="flex-1 text-left">Search tools…</span>
            <kbd className="rounded border border-zinc-300 px-1 text-[10px] dark:border-zinc-700">
              Ctrl K
            </kbd>
          </button>
        </header>

        <main className="flex min-h-0 flex-1 flex-col">
          {route.kind === "tool" && (
            <header className="shrink-0 border-b border-zinc-200 px-4 py-3 dark:border-zinc-800">
              <nav aria-label="Breadcrumb">
                <ol className="flex items-center gap-1 text-xs text-zinc-500">
                  <li>
                    <a
                      href="/"
                      onClick={(e) => {
                        e.preventDefault();
                        navigate("/");
                      }}
                      className="hover:text-zinc-800 hover:underline dark:hover:text-zinc-200"
                    >
                      Home
                    </a>
                  </li>
                  <li aria-hidden>/</li>
                  <li aria-current="page" className="font-medium text-zinc-700 dark:text-zinc-300">
                    {route.page.h1}
                  </li>
                </ol>
              </nav>
              <h1 className="mt-1 text-base font-semibold tracking-tight">{route.page.h1}</h1>
              <p className="mt-0.5 max-w-3xl text-[13px] leading-relaxed text-zinc-500">
                {route.page.intro}
              </p>
            </header>
          )}
          <div className="min-h-0 flex-1 overflow-auto">
            {route.kind === "page" ? (
              <StaticArticleView page={route.page} onNavigate={navigate} />
            ) : route.kind === "guide" ? (
              <GuideView guide={route.page} onNavigate={navigate} />
            ) : route.kind === "notfound" ? (
              <NotFoundView onNavigate={navigate} />
            ) : (
              <>
                {viewId === "home" && (
                  <Home
                    recent={recent}
                    favorites={favorites}
                    onOpen={openModule}
                    onFav={toggleFav}
                  />
                )}
                {tabs
                  .filter((t) => t !== "home")
                  .map((id) => (
                    <div key={id} hidden={viewId !== id} className="h-full">
                      <ModuleView id={id as Exclude<ModuleId, "home">} />
                    </div>
                  ))}
              </>
            )}
          </div>
          {route.kind === "tool" && <ToolDocDetails page={route.page} onNavigate={navigate} />}
        </main>
      </div>

      <CommandPalette
        open={palette}
        onClose={() => setPalette(false)}
        onOpen={openModule}
        dark={dark}
        onToggleTheme={() => setDark((d) => !d)}
      />
    </div>
  );
}

function SidebarHeader({
  onPalette,
  dark,
  onTheme,
}: {
  onPalette: () => void;
  dark: boolean;
  onTheme: () => void;
}) {
  return (
    <div className="space-y-2 p-3">
      <div className="flex items-center gap-2 px-1">
        <LogoMark className="h-6 w-6 text-zinc-900 dark:text-zinc-100" />
        <span className="flex-1 text-[15px] font-semibold tracking-tight">Benchcrate</span>
        <button
          type="button"
          aria-label={dark ? "Switch to light theme" : "Switch to dark theme"}
          title="Toggle theme (Alt+T)"
          onClick={onTheme}
          className="rounded-md p-1.5 text-zinc-500 hover:bg-zinc-200/60 hover:text-zinc-900 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
        >
          {dark ? <Sun size={16} /> : <Moon size={16} />}
        </button>
      </div>
      <button
        type="button"
        onClick={onPalette}
        className="flex h-8 w-full items-center gap-2 rounded-md border border-zinc-300 bg-white px-2.5 text-[13px] text-zinc-400 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:hover:bg-zinc-800"
      >
        <Search size={14} aria-hidden /> <span className="flex-1 text-left">Search…</span>
        <kbd className="rounded border border-zinc-300 px-1 text-[10px] dark:border-zinc-700">
          Ctrl K
        </kbd>
      </button>
    </div>
  );
}
function SidebarFooter() {
  return (
    <p className="border-t border-zinc-200 p-3 text-[11px] leading-relaxed text-zinc-400 dark:border-zinc-800">
      Local-first · No account, no cloud. Data stays in this browser.
    </p>
  );
}

function NavItem({
  id,
  active,
  fav,
  onOpen,
  onFav,
}: {
  id: ModuleId;
  active: boolean;
  fav: boolean;
  onOpen: (id: ModuleId) => void;
  onFav: (id: ModuleId) => void;
}) {
  const m = MODULES.find((x) => x.id === id);
  if (!m) return null;
  const Icon = m.icon;
  return (
    <div
      className={cx(
        "group flex items-center rounded-md",
        active ? "bg-zinc-200/70 dark:bg-zinc-800" : "hover:bg-zinc-100 dark:hover:bg-zinc-800/60",
      )}
    >
      <a
        href={toolPath(id)}
        onClick={(e) => {
          e.preventDefault();
          onOpen(id);
        }}
        aria-current={active ? "page" : undefined}
        className={cx(
          "flex min-w-0 flex-1 items-center gap-2.5 px-2.5 py-1.5 text-left text-[13px]",
          active ? "font-medium" : "text-zinc-600 dark:text-zinc-400",
        )}
      >
        <Icon size={15} className="shrink-0 text-zinc-500" aria-hidden />
        <span className="truncate">{m.title}</span>
      </a>
      <button
        type="button"
        aria-label={fav ? `Unpin ${m.title}` : `Pin ${m.title}`}
        aria-pressed={fav}
        onClick={() => onFav(id)}
        className={cx(
          "mr-1 rounded p-1",
          fav
            ? "text-amber-500"
            : "text-zinc-400 opacity-0 hover:text-zinc-700 group-hover:opacity-100 dark:hover:text-zinc-200",
        )}
      >
        <Star size={13} fill={fav ? "currentColor" : "none"} />
      </button>
    </div>
  );
}

function Home({
  recent,
  favorites,
  onOpen,
  onFav,
}: {
  recent: ModuleId[];
  favorites: ModuleId[];
  onOpen: (id: ModuleId) => void;
  onFav: (id: ModuleId) => void;
}) {
  const rows = (ids: ModuleId[]) =>
    ids.map((id) => MODULES.find((m) => m.id === id)).filter(Boolean);
  return (
    <div className="mx-auto max-w-3xl px-4 py-8">
      <h1 className="text-xl font-semibold tracking-tight">Developer utilities, entirely local.</h1>
      <p className="mt-1 text-sm text-zinc-500">
        Eighteen tools for JSON, requests, encoding, crypto, regex, JWTs, data formats, SQL, time,
        logs and more. Nothing leaves this browser unless you send an API request.
      </p>
      {favorites.length > 0 && (
        <section className="mt-8" aria-label="Pinned tools">
          <h2 className="text-[11px] font-semibold uppercase tracking-wide text-zinc-400">
            Pinned
          </h2>
          <ToolRows items={rows(favorites)} onOpen={onOpen} onFav={onFav} favorites={favorites} />
        </section>
      )}
      {recent.length > 0 && (
        <section className="mt-8" aria-label="Recent tools">
          <h2 className="text-[11px] font-semibold uppercase tracking-wide text-zinc-400">
            Recent
          </h2>
          <ToolRows items={rows(recent)} onOpen={onOpen} onFav={onFav} favorites={favorites} />
        </section>
      )}
      <section className="mt-8" aria-label="All tools">
        <h2 className="text-[11px] font-semibold uppercase tracking-wide text-zinc-400">
          All tools
        </h2>
        <ToolRows items={MODULES} onOpen={onOpen} onFav={onFav} favorites={favorites} />
      </section>
      <p className="mt-8 text-xs text-zinc-400">
        Tip: <kbd className="rounded border border-zinc-300 px-1 dark:border-zinc-700">Ctrl K</kbd>{" "}
        opens search ·{" "}
        <kbd className="rounded border border-zinc-300 px-1 dark:border-zinc-700">Alt 1–8</kbd>{" "}
        jumps to a tool ·{" "}
        <kbd className="rounded border border-zinc-300 px-1 dark:border-zinc-700">Alt T</kbd>{" "}
        toggles theme.
      </p>
    </div>
  );
}

function ToolRows({
  items,
  onOpen,
  onFav,
  favorites,
}: {
  items: Array<(typeof MODULES)[number] | undefined>;
  onOpen: (id: ModuleId) => void;
  onFav: (id: ModuleId) => void;
  favorites: ModuleId[];
}) {
  return (
    <ul className="mt-2 divide-y divide-zinc-100 rounded-lg border border-zinc-200 bg-white dark:divide-zinc-800 dark:border-zinc-800 dark:bg-zinc-900/40">
      {items.filter(Boolean).map((m) => {
        const mod = m!;
        const Icon = mod.icon;
        const fav = favorites.includes(mod.id);
        return (
          <li key={mod.id} className="flex items-center">
            <a
              href={toolPath(mod.id)}
              onClick={(e) => {
                e.preventDefault();
                onOpen(mod.id);
              }}
              className="flex min-w-0 flex-1 items-center gap-3 px-3 py-2.5 text-left hover:bg-zinc-50 dark:hover:bg-zinc-800/50"
            >
              <Icon size={17} className="shrink-0 text-zinc-500" aria-hidden />
              <span className="min-w-0">
                <span className="block text-[13px] font-medium">{mod.title}</span>
                <span className="block truncate text-xs text-zinc-500">{mod.description}</span>
              </span>
            </a>
            <button
              type="button"
              aria-label={fav ? `Unpin ${mod.title}` : `Pin ${mod.title}`}
              aria-pressed={fav}
              onClick={() => onFav(mod.id)}
              className={cx(
                "mr-2 rounded p-1.5",
                fav
                  ? "text-amber-500"
                  : "text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200",
              )}
            >
              <Star size={15} fill={fav ? "currentColor" : "none"} />
            </button>
          </li>
        );
      })}
    </ul>
  );
}

export default function App() {
  return (
    <ToastProvider>
      <Shell />
    </ToastProvider>
  );
}
