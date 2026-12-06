import { describe, expect, it } from "vitest";
import { generateCode } from "./codegen";

const SAMPLE = {
  id: 7,
  name: "Ada",
  email: null,
  created_at: "2026-01-15T10:30:00Z",
  tags: ["a", "b"],
  address: { city: "London", zip: "E1" },
  orders: [{ total: 9.5, qty: 2 }, { total: 3.0 }],
};

describe("code converter", () => {
  it("generates a TypeScript interface with optional/nullable/array handling", () => {
    const ts = generateCode("typescript", "User", SAMPLE);
    expect(ts).toContain("export interface User {");
    expect(ts).toContain("id: number;");
    // a null-only sample carries no type information beyond nullability
    expect(ts).toContain("email: unknown;");
    expect(ts).toContain("tags: string[];");
    expect(ts).toContain("orders: UserOrder[];");
    expect(ts).toContain("export interface UserOrder {");
    // string-or-null across array samples becomes a nullable union
    const nullable = generateCode("typescript", "Row", [{ email: "a@x.io" }, { email: null }]);
    expect(nullable).toContain("email: string | null;");
    expect(ts).toContain("qty?: number;");
    expect(ts).toContain("export interface UserAddress {");
  });

  it("generates a Java POJO with nested static class and time type", () => {
    const java = generateCode("java", "User", SAMPLE, "    ");
    expect(java).toContain("public class User");
    expect(java).toContain("private Long id;");
    expect(java).toContain("private List<String> tags;");
    expect(java).toContain("public static class UserAddress");
    expect(java).toContain("OffsetDateTime createdAt");
    expect(java).toContain("public String getName()");
  });

  it("generates Go structs with json tags, pointers and time import", () => {
    const go = generateCode("go", "User", SAMPLE);
    expect(go).toContain('import "time"');
    expect(go).toContain("type User struct");
    expect(go).toContain('ID int64 `json:"id"`');
    expect(go).toContain('CreatedAt time.Time `json:"created_at"`');
    expect(go).toContain("Tags []string");
    expect(go).toContain('`json:"email,omitempty"`');
  });

  it("generates Python dataclasses with Optional ordering", () => {
    const py = generateCode("python", "User", SAMPLE);
    expect(py).toContain("@dataclass");
    expect(py).toContain("class User:");
    expect(py).toContain("id: int");
    expect(py).toContain("email: Optional[Any] = None");
    expect(py).toContain("tags: List[str]");
    // required fields come before defaulted ones
    expect(py.indexOf("name: str")).toBeLessThan(py.indexOf("email:"));
  });

  it("sanitizes root names and handles primitive roots", () => {
    expect(generateCode("typescript", "123 my-root", "x")).toContain(
      "export type N123MyRoot = string;",
    );
    expect(generateCode("python", "Count", 5)).toContain("Count = int");
    expect(generateCode("go", "Count", 5)).toContain("type Count int64");
  });
});
