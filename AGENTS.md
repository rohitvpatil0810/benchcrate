# Benchcrate: Agent Instructions

## Project overview

Benchcrate is a premium, local-first developer utilities platform that runs entirely in the browser. No backend, no accounts, no cloud processing. All computation happens locally (the only network call is user-initiated HTTP in API Workbench). Goal: genuinely useful daily tools, not a mockup.

Modules: JSON Studio, API Workbench, Encoding Lab, Crypto Lab, Regex Studio, JWT Inspector, Text Toolkit, Color Lab.

## Technology stack

- React 19 + Vite + TypeScript (strict) + Tailwind CSS v4 (`@tailwindcss/vite`)
- Functional components + custom hooks, ES modules
- Browser APIs only: IndexedDB, Web Crypto, Clipboard, File, Fetch, Canvas/SVG
- Icons: `lucide-react` (sparingly). Tests: Vitest + Testing Library + jsdom. Lint: ESLint + Prettier.
- No other frameworks/backends without justification. Prefer lightweight deps.

## Architecture

Feature-based under `src/features/<name>/` (`components/ hooks/ services/ types/ utils/ index.ts`). Cross-cutting code in `src/lib/`, `src/hooks/`, `src/storage/`, `src/components/common|editor|navigation|feedback/`, `src/app/`. Features depend on `lib`/`components`, never on each other (integration via app registry / clipboard-like explicit actions).

## Directory organization

```
src/app/ App.tsx, registry.tsx, shell state   src/components/common|navigation|feedback/
src/features/json-studio|api-workbench|encoding-lab|crypto-lab|regex-studio|jwt-inspector|text-toolkit|color-lab/
src/hooks/ src/lib/ src/storage/ (IndexedDB)   src/styles/   public/assets/ logo
.agents/skills/ui-design/SKILL.md
```

## Coding conventions

- Keep files focused/small; no monolithic components; no business logic in JSX.
- Extract hooks/utils when logic is reused or testable. Explicit types, avoid `any`.
- Meaningful names; comments only for non-obvious details. No deeply nested conditionals.
- Never use em dashes anywhere: no em dash characters in UI copy, docs, code comments, commit messages, or generated content (including SEO page data and prerendered HTML). Use commas, colons, periods, parentheses, or plain hyphens instead. Before committing, `grep -rn` for the em dash character across the repo (excluding `node_modules/`, `dist/`, and `.git/`) and confirm zero matches.
- Pure transformations live in `utils/`/`services/` and are unit-tested; components render + wire events.

## Component conventions

- Read `.agents/skills/ui-design/SKILL.md` before **every** UI task and do its review checklist.
- Reusable primitives in `components/common` (Button, Field, TextArea, EmptyState, Toast...). Split presentation from logic.

## Naming

Files: PascalCase components, camelCase hooks/utils (`useTheme.ts`, `diffLines.ts`), kebab-case dirs. Feature ids kebab-case. Export named where practical.

## State management

Local component state + custom hooks; app shell state (open tabs, recent, favorites, theme) in `src/app/` context/hook. Persist durable data in IndexedDB (`src/storage`), small prefs may use localStorage. Preserve workspace state when switching tabs (keep mounted or serialize).

## Error handling

Never throw across UI boundaries silently. Validate inputs, show actionable errors (what failed, why, next step), catch storage/crypto/network failures. Distinct empty/loading/error states.

## Testing expectations

Vitest for all pure utils (JSON, encoding, crypto helpers, diff, color, JWT, regex). Run `npm run typecheck`, `npm run lint`, `npm test`, `npm run build` before each commit. Fix errors, don't suppress.

## Accessibility

Keyboard navigable (Ctrl+K palette, Esc closes dialogs, visible focus, aria-labels on icon buttons), semantic landmarks, labels for every field, sufficient contrast in both themes, respects reduced motion. No horizontal overflow.

## Git workflow

Conventional Commits, one logical unit per commit, verify before committing, never rewrite history or bypass hooks, no secrets. Sequence: Unit 0 foundation → 1 shell → 2 storage → 3 JSON → 4 Encoding → 5 Crypto → 6 JWT → 7 Regex → 8 Text → 9 Color → 10 API → 11 polish. Summarize + list checks + limitations after each unit.

## UI skill (mandatory)

`.agents/skills/ui-design/SKILL.md`, minimalist Linear/Vercel/GitHub-grade developer-tool aesthetics. No gradients/glow/glassmorphism/decorative clutter. Follow its mandatory design review before marking any UI complete.
