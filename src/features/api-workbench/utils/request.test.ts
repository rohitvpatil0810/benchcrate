import { describe, expect, it } from "vitest";
import { buildUrl, headersToRecord, prettyBody, statusClass, substituteEnv } from "./request";
import type { ApiRequestDraft, KvRow } from "../types/types";

const row = (key: string, value: string, enabled = true): KvRow => ({
  id: key,
  key,
  value,
  enabled,
});
const draft = (over: Partial<ApiRequestDraft>): ApiRequestDraft => ({
  method: "GET",
  url: "https://api.example.com/items",
  params: [],
  headers: [],
  body: "",
  contentType: "application/json",
  ...over,
});

describe("api workbench utils", () => {
  it("substitutes env vars and leaves unknown placeholders", () => {
    expect(substituteEnv("{{base}}/x {{missing}}", { base: "https://a.dev" })).toBe(
      "https://a.dev/x {{missing}}",
    );
  });
  it("builds URLs with enabled query params only", () => {
    const d = draft({
      url: "{{base}}/items",
      params: [row("q", "a b"), row("off", "1", false), row("", "x")],
    });
    expect(buildUrl(d, { base: "https://a.dev" })).toBe("https://a.dev/items?q=a%20b");
    expect(buildUrl(draft({ url: "https://a.dev/x?y=1", params: [row("z", "2")] }), {})).toBe(
      "https://a.dev/x?y=1&z=2",
    );
  });
  it("builds headers and adds content-type only when there is a body", () => {
    expect(headersToRecord(draft({ body: "", headers: [row("X-A", "1")] }), {})).toEqual({
      "X-A": "1",
    });
    expect(headersToRecord(draft({ body: "{}", headers: [] }), {})["Content-Type"]).toBe(
      "application/json",
    );
  });
  it("prettifies JSON bodies and leaves text alone; classifies status codes", () => {
    expect(prettyBody('{"a":1}')).toContain("\n");
    expect(prettyBody("plain")).toBe("plain");
    expect(statusClass(200)).toBe("ok");
    expect(statusClass(404)).toBe("client");
    expect(statusClass(503)).toBe("server");
  });
});
