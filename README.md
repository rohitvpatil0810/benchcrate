# Benchcrate

**Live:** [benchcrate.rohitpatil.net](https://benchcrate.rohitpatil.net)

A premium, **local-first** developer utilities platform that runs entirely in the browser. No backend, no accounts, no cloud processing, the only network traffic is HTTP requests you explicitly send from API Workbench.

## Modules

| Module                  | What it does                                                                                                                                                                                                |
| ----------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **JSON Studio**         | Format, minify, validate, syntax-highlight, collapsible tree (copy path/value), JSONPath queries, side-by-side diff, import/export, saved documents                                                         |
| **API Workbench**       | Fetch-based request builder (params/headers/body/env vars with `{{var}}` substitution), response viewer with status/timing/headers, IndexedDB history & collections, workspace import/export, CORS guidance |
| **Encoding Lab**        | Base64, URL, HTML entities, hex, binary, Unicode inspector, text transforms (UTF-8 safe)                                                                                                                    |
| **Crypto Lab**          | SHA-256/512 for text & files, HMAC generate/verify, UUID v4, secure random bytes, all via Web Crypto                                                                                                        |
| **Regex Studio**        | Live matching with highlighting, capture/named groups, flags, replacement preview, examples, heuristic pattern explanation, saved patterns                                                                  |
| **JWT Inspector**       | Header/payload decoding, claims table with humanized NumericDates, expiry highlighting, clearly _not_ signature verification                                                                                |
| **Text Toolkit**        | Line diff, sort/dedupe, whitespace cleanup, line numbering, case conversions, find & replace, counts                                                                                                        |
| **Color Lab**           | HEX/RGB/HSL/HSV conversion, picker & sliders, palettes (complementary/analogous/triadic/shades/tints), WCAG contrast checker, gradient generator                                                            |
| **Data Studio**         | YAML/TOML/XML/JSON formatting, validation with line/column errors, and cross-conversion (documented XML/TOML mapping limits)                                                                                |
| **Cron Builder**        | Visual five-field cron editor with plain-English descriptions, presets, per-field explanations and next-run preview in any timezone (DST-aware)                                                             |
| **CSV Studio**          | RFC4180 parsing (quoted fields, embedded newlines), delimiter auto-detection, sortable/filterable editable table, CSV↔JSON conversion, import/drag-drop/export                                              |
| **Code Converter**      | TypeScript interfaces, Java classes, Go structs and Python dataclasses inferred from JSON (optionals, nullables, nested types)                                                                              |
| **SQL Studio**          | Dialect-aware formatting (PostgreSQL/MySQL/SQLite/T-SQL/standard), minification, syntax highlighting and basic structural validation, editing only, never executes SQL                                      |
| **Time Studio**         | Unix seconds/ms ↔ dates, IANA timezone conversion (DST-aware), date arithmetic, durations, relative times and a live clock                                                                                  |
| **cURL Converter**      | Parse curl commands (never executed) into editable requests and generate Fetch, Axios, Python Requests or Java HttpClient code, with warnings for unsupported flags                                         |
| **Git Helper**          | `.gitignore` generator, Conventional Commit builder, branch-name generator, semver comparison and a searchable command reference (generation only)                                                          |
| **Log Analyzer**        | Local parsing of Spring/Node/JSON/syslog logs with severity/search/time filters, level counts, repeated-message detection and filtered export                                                               |
| **Mock Data Generator** | Deterministic seeded synthetic JSON/CSV from field definitions or a JSON Schema, with User/Product/Order/Transaction presets                                                                                |

## Quick start

```bash
npm install
npm run dev        # http://localhost:5173
```

Requirements: Node.js ≥ 20. Web Crypto features need a secure context (use `localhost` or https).

## Scripts

```bash
npm run build      # production build to dist/
npm run preview    # preview the production build
npm run typecheck  # strict TypeScript
npm run lint       # ESLint
npm test           # Vitest unit tests (pure utils + shell keyboard flows)
npm run format     # Prettier
```

## Keyboard shortcuts

- `Ctrl/⌘ K`, command palette (search tools, toggle theme)
- `Alt 1–8`, jump to one of the first eight modules (use search for the rest)
- `Alt T`, toggle dark/light theme
- `Esc`, close palette · `↑↓ ↵` navigate palette

## Architecture & persistence

Feature-based React + Vite + TypeScript + Tailwind CSS v4. Features live in `src/features/<name>/` (`components/`, `utils/`, `services/`, `types/`) and depend only on shared `src/lib`, `src/hooks`, `src/components`, and `src/storage`, never on each other. See [`AGENTS.md`](AGENTS.md) for conventions and [`.agents/skills/ui-design/SKILL.md`](.agents/skills/ui-design/SKILL.md) for the mandatory UI rules every screen follows.

Durable data (saved JSON docs, API history/collections/env, saved regex patterns) is stored in a versioned IndexedDB database (`benchcrate`, v1) via a small dependency-free wrapper in `src/storage/db.ts`. Small preferences (theme, open tabs, favorites, recents) use `localStorage`. Everything is processed locally; there is no telemetry.

## Design

Flat, quiet, developer-tool aesthetics (Linear/Vercel/GitHub-grade restraint): neutral zinc surfaces, one accent, hairline borders, compact density, monospace for data. The logo (`public/assets/logo.svg`) is a segmented geometric “H” that works in monochrome at 16px.
