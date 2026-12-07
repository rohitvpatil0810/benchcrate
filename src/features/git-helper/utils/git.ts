/** Git Helper: pure text generators and references. Nothing here runs Git. */

export const GITIGNORE_TEMPLATES: Record<string, string[]> = {
  Node: [
    "node_modules/",
    "dist/",
    "build/",
    "coverage/",
    ".env",
    ".env.local",
    "*.log",
    "npm-debug.log*",
  ],
  Python: [
    "__pycache__/",
    "*.py[cod]",
    ".venv/",
    "venv/",
    "dist/",
    "*.egg-info/",
    ".pytest_cache/",
    ".mypy_cache/",
  ],
  Java: ["target/", "*.class", "*.jar", "*.war", ".idea/", "*.iml", ".gradle/", "build/"],
  Go: ["*.exe", "*.exe~", "*.dll", "*.so", "*.dylib", "*.test", "*.out", "vendor/"],
  Rust: ["/target/", "debug/", "*.rs.bk", "*.pdb"],
  "React (Vite)": ["node_modules/", "dist/", "dist-ssr/", "*.local", ".env*"],
  "Next.js": [".next/", "out/", "node_modules/", ".env*.local", "next-env.d.ts"],
  Docker: [".env", ".env.*", "!.env.example", "docker-compose.override.yml"],
  "Editors & OS": [
    ".vscode/",
    ".idea/",
    "*.swp",
    "*.swo",
    "*~",
    ".DS_Store",
    "Thumbs.db",
    ".project",
    ".classpath",
  ],
};

export function buildGitignore(selected: string[]): string {
  const sections: string[] = [];
  for (const key of Object.keys(GITIGNORE_TEMPLATES)) {
    if (selected.includes(key)) sections.push([`# ${key}`, ...GITIGNORE_TEMPLATES[key]].join("\n"));
  }
  return sections.length ? `${sections.join("\n\n")}\n` : "";
}

export const COMMIT_TYPES: Array<{ value: string; description: string }> = [
  { value: "feat", description: "A new feature" },
  { value: "fix", description: "A bug fix" },
  { value: "docs", description: "Documentation only" },
  { value: "style", description: "Formatting, no logic change" },
  { value: "refactor", description: "Code change, neither feature nor fix" },
  { value: "perf", description: "Performance improvement" },
  { value: "test", description: "Tests added or changed" },
  { value: "chore", description: "Build, tooling, dependencies" },
  { value: "ci", description: "CI configuration" },
  { value: "revert", description: "Reverts a previous commit" },
];

export function buildCommitMessage(
  type: string,
  scope: string,
  subject: string,
  breaking: boolean,
  body: string,
): string {
  const scopePart = scope.trim() ? `(${scope.trim()})` : "";
  const head = `${type}${scopePart}${breaking ? "!" : ""}: ${subject.trim()}`;
  return body.trim() ? `${head}\n\n${body.trim()}` : head;
}

export function slugifyBranchPart(text: string): string {
  return text
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 50)
    .replace(/-+$/, "");
}

export function buildBranchName(type: string, ticket: string, description: string): string {
  const slug = slugifyBranchPart(description);
  const ticketPart = ticket.trim() ? `${ticket.trim()}-` : "";
  return slug ? `${type}/${ticketPart}${slug}` : `${type}/${ticketPart}${type}`;
}

/* ------------------------------ semver --------------------------------- */

export interface Semver {
  major: number;
  minor: number;
  patch: number;
  prerelease: string[];
}

export function parseSemver(raw: string): Semver | undefined {
  const m = /^v?(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?(?:\+[0-9A-Za-z.-]+)?$/.exec(raw.trim());
  if (!m) return undefined;
  const prerelease = m[4] ? m[4].split(".") : [];
  if (prerelease.some((id) => id === "")) return undefined;
  if (prerelease.some((id) => /^\d+$/.test(id) && id.length > 1 && id.startsWith("0")))
    return undefined;
  return { major: Number(m[1]), minor: Number(m[2]), patch: Number(m[3]), prerelease };
}

/** -1 when a < b, 0 when equal (build metadata ignored), 1 when a > b. */
export function compareSemver(a: Semver, b: Semver): -1 | 0 | 1 {
  for (const k of ["major", "minor", "patch"] as const) {
    if (a[k] !== b[k]) return a[k] < b[k] ? -1 : 1;
  }
  const pa = a.prerelease,
    pb = b.prerelease;
  if (!pa.length && !pb.length) return 0;
  if (!pa.length) return 1;
  if (!pb.length) return -1;
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const x = pa[i],
      y = pb[i];
    if (x === undefined) return -1;
    if (y === undefined) return 1;
    const xn = /^\d+$/.test(x),
      yn = /^\d+$/.test(y);
    if (xn && yn) {
      if (Number(x) !== Number(y)) return Number(x) < Number(y) ? -1 : 1;
    } else if (xn !== yn) return xn ? -1 : 1;
    else if (x !== y) return x < y ? -1 : 1;
  }
  return 0;
}

export function describeSemverCompare(aRaw: string, bRaw: string): string {
  const a = parseSemver(aRaw);
  const b = parseSemver(bRaw);
  if (!a) return `"${aRaw}" is not valid semver.`;
  if (!b) return `"${bRaw}" is not valid semver.`;
  const c = compareSemver(a, b);
  if (c === 0) return `${aRaw} equals ${bRaw} (build metadata ignored).`;
  return c < 0 ? `${aRaw} is less than ${bRaw}.` : `${aRaw} is greater than ${bRaw}.`;
}

/* -------------------------- command reference -------------------------- */

export interface GitCommand {
  cmd: string;
  description: string;
}
export interface GitCommandGroup {
  title: string;
  explanation: string;
  commands: GitCommand[];
}

export const COMMAND_GROUPS: GitCommandGroup[] = [
  {
    title: "Everyday",
    explanation: "The loop you will use most: stage changes, commit, sync with the remote.",
    commands: [
      { cmd: "git status", description: "Show modified, staged and untracked files" },
      { cmd: "git add -p", description: "Stage changes interactively, hunk by hunk" },
      {
        cmd: 'git commit -m "feat: describe the change"',
        description: "Commit staged changes with a message",
      },
      { cmd: "git pull --ff-only", description: "Fetch and fast-forward (no surprise merges)" },
      { cmd: "git push", description: "Publish committed work to the remote" },
      { cmd: "git diff", description: "Show unstaged changes; add --staged for staged ones" },
    ],
  },
  {
    title: "Branching & merging",
    explanation:
      "Create, switch and integrate branches. Prefer rebase for your own feature branches, merge for shared history.",
    commands: [
      { cmd: "git switch -c feature/login", description: "Create and switch to a new branch" },
      { cmd: "git switch main", description: "Switch back to main" },
      {
        cmd: "git branch -vv",
        description: "List branches with their last commit and tracking info",
      },
      { cmd: "git rebase main", description: "Replay your branch on top of the latest main" },
      { cmd: "git merge feature/login", description: "Merge a branch into the current one" },
      {
        cmd: "git branch -d feature/login",
        description: "Delete a fully merged branch (-D forces it)",
      },
    ],
  },
  {
    title: "History & inspection",
    explanation: "Understand what happened and find the commit you need.",
    commands: [
      {
        cmd: "git log --oneline --graph --decorate -20",
        description: "Compact history with branch graph",
      },
      { cmd: "git show HEAD~1", description: "Inspect a specific commit" },
      { cmd: "git blame src/app.ts", description: "Who changed each line last, and when" },
      { cmd: "git log --grep=fix -i", description: "Search commit messages (case-insensitive)" },
      { cmd: "git reflog", description: "Where HEAD has been — your safety net for lost commits" },
    ],
  },
  {
    title: "Undoing things",
    explanation:
      "Most mistakes are recoverable. Prefer revert for shared commits, reset only for local ones.",
    commands: [
      { cmd: "git restore src/app.ts", description: "Discard unstaged changes in a file" },
      {
        cmd: "git restore --staged src/app.ts",
        description: "Unstage a file, keeping its changes",
      },
      {
        cmd: "git commit --amend --no-edit",
        description: "Fold staged changes into the last commit",
      },
      {
        cmd: "git revert HEAD",
        description: "Create a new commit that undoes HEAD (safe for shared history)",
      },
      {
        cmd: "git reset --soft HEAD~1",
        description: "Undo the last commit, keep its changes staged",
      },
      {
        cmd: 'git stash push -m "wip"',
        description: "Shelve work in progress to switch branches cleanly",
      },
      { cmd: "git stash pop", description: "Restore stashed work" },
    ],
  },
  {
    title: "Remotes & tags",
    explanation: "Collaborate and mark releases.",
    commands: [
      { cmd: "git remote -v", description: "List remotes and their URLs" },
      { cmd: "git fetch origin", description: "Download remote state without merging" },
      {
        cmd: "git push -u origin feature/login",
        description: "Push a new branch and set its upstream",
      },
      { cmd: "git tag v1.2.0", description: "Mark the current commit as a release" },
      { cmd: "git push origin v1.2.0", description: "Publish a tag" },
    ],
  },
];
