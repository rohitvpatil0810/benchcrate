import { describe, expect, it } from "vitest";
import { explainRegex, findMatches, replacementPreview } from "./regex";

describe("regex studio", () => {
  it("finds matches with groups, line and column", () => {
    const { matches, error } = findMatches(
      String.raw`(\w+)@(\w+)`,
      "g",
      "mail ana@example\nor bob@test",
    );
    expect(error).toBeUndefined();
    expect(matches).toHaveLength(2);
    expect(matches[0].groups).toEqual(["ana", "example"]);
    expect(matches[1].line).toBe(2);
  });
  it("supports named groups", () => {
    const { matches } = findMatches(String.raw`(?<user>\w+)@(?<host>\w+)`, "g", "ana@corp");
    expect(matches[0].named).toEqual({ user: "ana", host: "corp" });
  });
  it("previews replacement with $1 backreferences", () => {
    expect(replacementPreview(String.raw`(\w+)@(\w+)`, "g", "ana@corp", "$2/$1").result).toBe(
      "corp/ana",
    );
  });
  it("reports invalid patterns instead of throwing", () => {
    expect(findMatches("(", "g", "x").error).toBeTruthy();
    expect(explainRegex(String.raw`\d+ items`)[0].meaning).toContain("digit");
  });
});
