import { lazy, memo, Suspense, type ComponentType } from "react";
import {
  Braces,
  Radio,
  KeyRound,
  ShieldCheck,
  Regex,
  Type,
  Palette,
  Lock,
  FileCode,
  Clock,
  Table,
  Code,
  Database,
  Timer,
  Terminal,
  GitBranch,
  ScrollText,
  Dices,
  type LucideIcon,
} from "lucide-react";
import { EmptyState } from "@/components/common/ui";
import { JsonStudio } from "@/features/json-studio/components/JsonStudio";
import { EncodingLab } from "@/features/encoding-lab/components/EncodingLab";
import { CryptoLab } from "@/features/crypto-lab/components/CryptoLab";
import { JwtInspector } from "@/features/jwt-inspector/components/JwtInspector";
import { RegexStudio } from "@/features/regex-studio/components/RegexStudio";
import { TextToolkit } from "@/features/text-toolkit/components/TextToolkit";
import { ColorLab } from "@/features/color-lab/components/ColorLab";
import { ApiWorkbench } from "@/features/api-workbench/components/ApiWorkbench";
import { CronBuilder } from "@/features/cron-builder/components/CronBuilder";
import { CsvStudio } from "@/features/csv-studio/components/CsvStudio";
import { CodeConverter } from "@/features/code-converter/components/CodeConverter";
import { TimeStudio } from "@/features/time-studio/components/TimeStudio";
import { CurlConverter } from "@/features/curl-converter/components/CurlConverter";
import { GitHelper } from "@/features/git-helper/components/GitHelper";
import { LogAnalyzer } from "@/features/log-analyzer/components/LogAnalyzer";
import { MockGenerator } from "@/features/mock-data/components/MockGenerator";

export type ModuleId =
  | "home"
  | "json-studio"
  | "api-workbench"
  | "encoding-lab"
  | "crypto-lab"
  | "regex-studio"
  | "jwt-inspector"
  | "text-toolkit"
  | "color-lab"
  | "data-studio"
  | "cron-builder"
  | "csv-studio"
  | "code-converter"
  | "sql-studio"
  | "time-studio"
  | "curl-converter"
  | "git-helper"
  | "log-analyzer"
  | "mock-data";

export interface ModuleMeta {
  id: Exclude<ModuleId, "home">;
  title: string;
  description: string;
  icon: LucideIcon;
  keywords: string;
}

export const MODULES: ModuleMeta[] = [
  {
    id: "json-studio",
    title: "JSON Studio",
    description: "Format, validate, tree-view, diff and query JSON.",
    icon: Braces,
    keywords: "json format beautify minify validate diff jsonpath tree",
  },
  {
    id: "api-workbench",
    title: "API Workbench",
    description: "HTTP requests, headers, history and collections.",
    icon: Radio,
    keywords: "api http request fetch rest curl headers",
  },
  {
    id: "encoding-lab",
    title: "Encoding Lab",
    description: "Base64, URL, HTML entities, hex, binary and Unicode.",
    icon: KeyRound,
    keywords: "base64 url encode decode hex binary unicode html entity",
  },
  {
    id: "crypto-lab",
    title: "Crypto Lab",
    description: "SHA hashes, HMAC, UUIDs and secure random bytes.",
    icon: Lock,
    keywords: "sha256 sha512 hmac hash uuid random crypto",
  },
  {
    id: "regex-studio",
    title: "Regex Studio",
    description: "Live testing, captures, replacement and examples.",
    icon: Regex,
    keywords: "regex regexp pattern match replace",
  },
  {
    id: "jwt-inspector",
    title: "JWT Inspector",
    description: "Decode header and claims; check expiry — not signature verification.",
    icon: ShieldCheck,
    keywords: "jwt token decode claims expiry",
  },
  {
    id: "text-toolkit",
    title: "Text Toolkit",
    description: "Diff, sort, dedupe, case, whitespace and counts.",
    icon: Type,
    keywords: "text diff sort dedupe case lines words",
  },
  {
    id: "color-lab",
    title: "Color Lab",
    description: "Convert, pick, palette, contrast and gradients.",
    icon: Palette,
    keywords: "color hex rgb hsl picker palette contrast wcag gradient",
  },
  {
    id: "data-studio",
    title: "Data Studio",
    description: "YAML, TOML, XML and JSON formatting and conversion.",
    icon: FileCode,
    keywords: "yaml toml xml json convert format validate",
  },
  {
    id: "cron-builder",
    title: "Cron Builder",
    description: "Visual cron editor, descriptions and next-run preview.",
    icon: Clock,
    keywords: "cron schedule recurring timer jobs",
  },
  {
    id: "csv-studio",
    title: "CSV Studio",
    description: "Parse, view, filter and convert CSV data.",
    icon: Table,
    keywords: "csv spreadsheet table tsv excel import",
  },
  {
    id: "code-converter",
    title: "Code Converter",
    description: "Generate TypeScript, Java, Go and Python models from JSON.",
    icon: Code,
    keywords: "json to code typescript java go python model class interface struct",
  },
  {
    id: "sql-studio",
    title: "SQL Studio",
    description: "Format, minify and check SQL for common dialects.",
    icon: Database,
    keywords: "sql format query postgresql mysql sqlite beautify",
  },
  {
    id: "time-studio",
    title: "Time Studio",
    description: "Timestamps, timezones, arithmetic and durations.",
    icon: Timer,
    keywords: "time unix timestamp epoch date timezone utc iso relative duration",
  },
  {
    id: "curl-converter",
    title: "cURL Converter",
    description: "Turn curl commands into Fetch, Axios, Python or Java code.",
    icon: Terminal,
    keywords: "curl fetch axios python java http convert request",
  },
  {
    id: "git-helper",
    title: "Git Helper",
    description: "gitignore, commit, branch and semver generators plus references.",
    icon: GitBranch,
    keywords: "git gitignore commit branch semver version commands",
  },
  {
    id: "log-analyzer",
    title: "Log Analyzer",
    description: "Parse, filter and search local log files.",
    icon: ScrollText,
    keywords: "logs log analyzer parse filter error warn spring node json",
  },
  {
    id: "mock-data",
    title: "Mock Data Generator",
    description: "Seeded synthetic JSON and CSV datasets from fields or schemas.",
    icon: Dices,
    keywords: "mock fake data generator seed dummy test schema",
  },
];

/** Heavy parser/formatter libraries load only when their tool is opened. */
const LazyDataStudio = lazy(() =>
  import("@/features/data-studio/components/DataStudio").then((m) => ({ default: m.DataStudio })),
) as unknown as ComponentType;
const LazySqlStudio = lazy(() =>
  import("@/features/sql-studio/components/SqlStudio").then((m) => ({ default: m.SqlStudio })),
) as unknown as ComponentType;
const LAZY_IDS = new Set(["data-studio", "sql-studio"]);

/** Replaced per-feature as each unit lands; placeholder keeps shell honest meanwhile. */
const COMPONENTS: Partial<Record<ModuleMeta["id"], ComponentType>> = {
  "json-studio": JsonStudio,
  "encoding-lab": EncodingLab,
  "crypto-lab": CryptoLab,
  "jwt-inspector": JwtInspector,
  "regex-studio": RegexStudio,
  "text-toolkit": TextToolkit,
  "color-lab": ColorLab,
  "api-workbench": ApiWorkbench,
  "data-studio": LazyDataStudio,
  "cron-builder": CronBuilder,
  "csv-studio": CsvStudio,
  "code-converter": CodeConverter,
  "sql-studio": LazySqlStudio,
  "time-studio": TimeStudio,
  "curl-converter": CurlConverter,
  "git-helper": GitHelper,
  "log-analyzer": LogAnalyzer,
  "mock-data": MockGenerator,
};

/** Memoized so switching tabs does not re-render every mounted (hidden) feature. */
export const ModuleView = memo(function ModuleView({ id }: { id: ModuleMeta["id"] }) {
  const C = COMPONENTS[id];
  if (C)
    return LAZY_IDS.has(id) ? (
      <Suspense fallback={<EmptyState title="Loading tool…" />}>
        <C />
      </Suspense>
    ) : (
      <C />
    );
  const m = MODULES.find((x) => x.id === id)!;
  return <EmptyState title={`${m.title} — coming in its unit`} hint={m.description} />;
});
