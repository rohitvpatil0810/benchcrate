import { describe, expect, it } from "vitest";
import {
  GITIGNORE_TEMPLATES,
  buildBranchName,
  buildCommitMessage,
  buildGitignore,
  compareSemver,
  describeSemverCompare,
  parseSemver,
} from "./git";

describe("gitignore generator", () => {
  it("includes selected templates in stable order with headings", () => {
    const out = buildGitignore(["Python", "Node"]);
    expect(out.indexOf("# Node")).toBeLessThan(out.indexOf("# Python"));
    expect(out).toContain("node_modules/");
    expect(out).toContain("__pycache__/");
    expect(buildGitignore([])).toBe("");
    expect(Object.keys(GITIGNORE_TEMPLATES)).toContain("React (Vite)");
  });
});

describe("commit and branch builders", () => {
  it("formats conventional commits with scope, breaking flag and body", () => {
    expect(buildCommitMessage("feat", "", "add login", false, "")).toBe("feat: add login");
    expect(buildCommitMessage("fix", "api", "handle nulls", true, "Detailed body")).toBe(
      "fix(api)!: handle nulls\n\nDetailed body",
    );
  });
  it("slugifies branch names with optional ticket", () => {
    expect(buildBranchName("feature", "PROJ-42", "Add OAuth Login!")).toBe(
      "feature/PROJ-42-add-oauth-login",
    );
    expect(buildBranchName("fix", "", "  Fix  the   parser ")).toBe("fix/fix-the-parser");
  });
});

describe("semver", () => {
  it("orders the canonical prerelease chain", () => {
    const chain = [
      "1.0.0-alpha",
      "1.0.0-alpha.1",
      "1.0.0-alpha.beta",
      "1.0.0-beta",
      "1.0.0-beta.2",
      "1.0.0-beta.11",
      "1.0.0-rc.1",
      "1.0.0",
    ].map((v) => parseSemver(v)!);
    for (let i = 0; i < chain.length - 1; i++) {
      expect(compareSemver(chain[i], chain[i + 1])).toBe(-1);
      expect(compareSemver(chain[i + 1], chain[i])).toBe(1);
    }
    expect(compareSemver(chain[0], chain[0])).toBe(0);
  });
  it("ignores build metadata and leading v, rejects invalid versions", () => {
    expect(compareSemver(parseSemver("v2.0.0+build1")!, parseSemver("2.0.0+build2")!)).toBe(0);
    expect(parseSemver("1.0")).toBeUndefined();
    expect(parseSemver("1.0.0-01")).toBeUndefined();
    expect(parseSemver("hello")).toBeUndefined();
    expect(describeSemverCompare("1.2.3", "1.2.4")).toContain("less than");
    expect(describeSemverCompare("bad", "1.0.0")).toContain("not valid");
  });
});
