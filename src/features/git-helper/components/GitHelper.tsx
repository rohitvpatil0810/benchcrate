import { useMemo, useState } from "react";
import { Button, CopyButton, Field, Input, Panel, Select, TextArea } from "@/components/common/ui";
import { downloadText } from "@/lib/browser";
import { useToast } from "@/app/toast";
import {
  COMMAND_GROUPS,
  COMMIT_TYPES,
  GITIGNORE_TEMPLATES,
  buildBranchName,
  buildCommitMessage,
  buildGitignore,
  describeSemverCompare,
  parseSemver,
} from "../utils/git";

const BRANCH_TYPES = ["feature", "fix", "chore", "refactor", "docs", "release", "hotfix"];

export function GitHelper() {
  const toast = useToast();
  const [ignoreSel, setIgnoreSel] = useState<string[]>(["Node", "Editors & OS"]);
  const [commitType, setCommitType] = useState("feat");
  const [scope, setScope] = useState("");
  const [subject, setSubject] = useState("add CSV export");
  const [breaking, setBreaking] = useState(false);
  const [commitBody, setCommitBody] = useState("");
  const [branchType, setBranchType] = useState("feature");
  const [ticket, setTicket] = useState("");
  const [branchDesc, setBranchDesc] = useState("add oauth login");
  const [verA, setVerA] = useState("1.2.3");
  const [verB, setVerB] = useState("1.2.4");
  const [cmdQuery, setCmdQuery] = useState("");

  const gitignore = useMemo(() => buildGitignore(ignoreSel), [ignoreSel]);
  const commitMsg = useMemo(
    () => buildCommitMessage(commitType, scope, subject, breaking, commitBody),
    [commitType, scope, subject, breaking, commitBody],
  );
  const branchName = useMemo(
    () => buildBranchName(branchType, ticket, branchDesc),
    [branchType, ticket, branchDesc],
  );
  const semverResult = useMemo(() => describeSemverCompare(verA, verB), [verA, verB]);

  const groups = useMemo(() => {
    const q = cmdQuery.trim().toLowerCase();
    if (!q) return COMMAND_GROUPS;
    return COMMAND_GROUPS.map((g) => ({
      ...g,
      commands: g.commands.filter((c) => `${c.cmd} ${c.description}`.toLowerCase().includes(q)),
    })).filter((g) => g.commands.length > 0);
  }, [cmdQuery]);

  const toggleIgnore = (key: string) =>
    setIgnoreSel((s) => (s.includes(key) ? s.filter((x) => x !== key) : [...s, key]));

  return (
    <div className="h-full overflow-auto p-3 md:p-4">
      <div className="mx-auto flex max-w-6xl flex-col gap-3">
        <p className="text-sm text-zinc-500">
          Generators and references only — Benchcrate never runs Git commands against your
          repository.
        </p>

        <div className="grid gap-3 lg:grid-cols-2">
          <Panel
            title=".gitignore generator"
            actions={
              <>
                <Button
                  variant="ghost"
                  disabled={!gitignore}
                  onClick={() => {
                    downloadText(".gitignore", gitignore);
                    toast("Downloaded .gitignore");
                  }}
                >
                  Download .gitignore
                </Button>
                <CopyButton text={gitignore} label="Copy" />
              </>
            }
          >
            <div className="space-y-3">
              <div
                className="grid grid-cols-2 gap-1.5 sm:grid-cols-3"
                role="group"
                aria-label="Templates"
              >
                {Object.keys(GITIGNORE_TEMPLATES).map((key) => (
                  <label
                    key={key}
                    className="flex cursor-pointer items-center gap-2 rounded-md border border-zinc-200 px-2 py-1.5 text-[13px] has-checked:border-zinc-400 dark:border-zinc-800 dark:has-checked:border-zinc-500"
                  >
                    <input
                      type="checkbox"
                      checked={ignoreSel.includes(key)}
                      onChange={() => toggleIgnore(key)}
                      className="h-4 w-4"
                    />
                    {key}
                  </label>
                ))}
              </div>
              <TextArea
                monospace
                readOnly
                aria-label="Generated .gitignore"
                rows={10}
                className="bg-zinc-50 dark:bg-zinc-950/40"
                value={gitignore || "# Select at least one template above"}
              />
            </div>
          </Panel>

          <Panel
            title="Conventional Commit builder"
            actions={<CopyButton text={commitMsg} label="Copy message" />}
          >
            <div className="space-y-3">
              <div className="flex flex-wrap items-start gap-2">
                <Field
                  label="Type"
                  hint={COMMIT_TYPES.find((t) => t.value === commitType)?.description}
                >
                  <Select
                    aria-label="Commit type"
                    className="w-40"
                    value={commitType}
                    onChange={(e) => setCommitType(e.target.value)}
                  >
                    {COMMIT_TYPES.map((t) => (
                      <option key={t.value} value={t.value}>
                        {t.value}
                      </option>
                    ))}
                  </Select>
                </Field>
                <Field label="Scope (optional)">
                  <Input
                    aria-label="Commit scope"
                    className="w-36 font-mono"
                    placeholder="api"
                    value={scope}
                    onChange={(e) => setScope(e.target.value)}
                  />
                </Field>
                <label className="mt-5 flex h-8 items-center gap-1.5 text-[13px]">
                  <input
                    type="checkbox"
                    checked={breaking}
                    onChange={(e) => setBreaking(e.target.checked)}
                    className="h-4 w-4"
                  />
                  Breaking (!)
                </label>
              </div>
              <Field label="Subject (imperative, lowercase, no period)">
                <Input
                  aria-label="Commit subject"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder="add CSV export"
                />
              </Field>
              <Field label="Body (optional)">
                <TextArea
                  aria-label="Commit body"
                  rows={3}
                  value={commitBody}
                  onChange={(e) => setCommitBody(e.target.value)}
                  placeholder="Why this change, and any migration notes…"
                />
              </Field>
              <pre
                aria-label="Commit message preview"
                className="whitespace-pre-wrap rounded-md border border-zinc-200 bg-zinc-50 px-3 py-2 font-mono text-xs dark:border-zinc-800 dark:bg-zinc-950/40"
              >
                {commitMsg}
              </pre>
            </div>
          </Panel>
        </div>

        <div className="grid gap-3 lg:grid-cols-2">
          <Panel
            title="Branch name generator"
            actions={<CopyButton text={branchName} label="Copy branch" />}
          >
            <div className="space-y-3">
              <div className="flex flex-wrap items-end gap-2">
                <Field label="Type">
                  <Select
                    aria-label="Branch type"
                    className="w-36"
                    value={branchType}
                    onChange={(e) => setBranchType(e.target.value)}
                  >
                    {BRANCH_TYPES.map((t) => (
                      <option key={t}>{t}</option>
                    ))}
                  </Select>
                </Field>
                <Field label="Ticket (optional)">
                  <Input
                    aria-label="Ticket"
                    className="w-32 font-mono"
                    placeholder="PROJ-123"
                    value={ticket}
                    onChange={(e) => setTicket(e.target.value)}
                  />
                </Field>
                <div className="min-w-48 flex-1">
                  <Field label="Description">
                    <Input
                      aria-label="Branch description"
                      placeholder="add oauth login"
                      value={branchDesc}
                      onChange={(e) => setBranchDesc(e.target.value)}
                    />
                  </Field>
                </div>
              </div>
              <pre
                aria-label="Branch name preview"
                className="rounded-md border border-zinc-200 bg-zinc-50 px-3 py-2 font-mono text-xs dark:border-zinc-800 dark:bg-zinc-950/40"
              >
                {branchName}
              </pre>
              <p className="text-xs text-zinc-400">
                Slugified to lowercase kebab-case. Create it with{" "}
                <code className="font-mono">git switch -c {branchName}</code>
              </p>
            </div>
          </Panel>

          <Panel title="Semantic version comparison">
            <div className="space-y-3">
              <div className="grid gap-2 sm:grid-cols-2">
                <Field label="Version A" error={parseSemver(verA) ? undefined : "Invalid semver"}>
                  <Input
                    aria-label="Version A"
                    className="font-mono"
                    value={verA}
                    onChange={(e) => setVerA(e.target.value)}
                  />
                </Field>
                <Field label="Version B" error={parseSemver(verB) ? undefined : "Invalid semver"}>
                  <Input
                    aria-label="Version B"
                    className="font-mono"
                    value={verB}
                    onChange={(e) => setVerB(e.target.value)}
                  />
                </Field>
              </div>
              <p
                role="status"
                className="rounded-md border border-zinc-200 bg-zinc-50 px-3 py-2 font-mono text-[13px] dark:border-zinc-800 dark:bg-zinc-950/40"
              >
                {semverResult}
              </p>
              <p className="text-xs leading-relaxed text-zinc-500">
                MAJOR.MINOR.PATCH with optional <code className="font-mono">-prerelease</code> and{" "}
                <code className="font-mono">+build</code> metadata. A leading{" "}
                <code className="font-mono">v</code> is accepted; build metadata is ignored when
                comparing.
              </p>
            </div>
          </Panel>
        </div>

        <Panel title="Git command reference">
          <div className="space-y-4">
            <Input
              aria-label="Search commands"
              placeholder="Search commands… (e.g. undo, branch, tag)"
              value={cmdQuery}
              onChange={(e) => setCmdQuery(e.target.value)}
              className="max-w-md"
            />
            {groups.length === 0 && (
              <p className="text-sm text-zinc-500">No commands match “{cmdQuery}”.</p>
            )}
            {groups.map((g) => (
              <section key={g.title} aria-label={g.title}>
                <h3 className="text-sm font-semibold">{g.title}</h3>
                <p className="pb-1 text-[13px] text-zinc-500">{g.explanation}</p>
                <ul className="divide-y divide-zinc-100 dark:divide-zinc-800">
                  {g.commands.map((c) => (
                    <li key={c.cmd} className="flex items-center gap-3 py-1.5">
                      <code className="min-w-0 flex-1 truncate font-mono text-xs" title={c.cmd}>
                        {c.cmd}
                      </code>
                      <span
                        className="hidden min-w-0 flex-[1.4] truncate text-[13px] text-zinc-500 md:block"
                        title={c.description}
                      >
                        {c.description}
                      </span>
                      <CopyButton
                        text={c.cmd}
                        label="Copy"
                        className="h-6 shrink-0 px-1.5 text-[11px]"
                      />
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
        </Panel>
      </div>
    </div>
  );
}
