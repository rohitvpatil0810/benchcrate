import { describe, expect, it } from "vitest";
import {
  buildFormData,
  buildUrl,
  buildUrlEncodedBody,
  headersToRecord,
  methodCanHaveBody,
  prettyBody,
  statusClass,
  substituteEnv,
} from "./request";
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
  formFields: [],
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
    expect(
      headersToRecord(draft({ method: "POST", body: "{}", headers: [] }), {})["Content-Type"],
    ).toBe("application/json");
  });
  it("never attaches a body (or Content-Type) for GET/HEAD, which fetch forbids", () => {
    expect(methodCanHaveBody("GET")).toBe(false);
    expect(methodCanHaveBody("HEAD")).toBe(false);
    expect(methodCanHaveBody("POST")).toBe(true);
    expect(methodCanHaveBody("OPTIONS")).toBe(true);
    expect(
      headersToRecord(draft({ method: "GET", body: "{}", headers: [] }), {})["Content-Type"],
    ).toBeUndefined();
    expect(
      headersToRecord(draft({ method: "OPTIONS", body: "x", headers: [] }), {})["Content-Type"],
    ).toBe("application/json");
  });
  it("builds urlencoded and multipart bodies from form fields", async () => {
    const file = new File(["hello"], "hello.txt", { type: "text/plain" });
    const fields = [
      { id: "1", key: "title", value: "Hello World", kind: "text" as const },
      { id: "2", key: "upload", value: "", kind: "file" as const, file },
      { id: "3", key: "nofile", value: "", kind: "file" as const },
      { id: "4", key: "", value: "ignored", kind: "text" as const },
    ];
    expect(buildUrlEncodedBody(draft({ formFields: fields }), {})).toBe(
      "title=Hello+World&upload=&nofile=",
    );

    const form = buildFormData(draft({ method: "POST", formFields: fields }), {});
    expect(form.get("title")).toBe("Hello World");
    const sent = form.get("upload") as File;
    expect(sent.name).toBe("hello.txt");
    expect(await sent.text()).toBe("hello");
    expect(form.get("nofile")).toBeNull();

    // multipart must not carry a manual Content-Type (browser sets boundary)
    const h = headersToRecord(
      draft({
        method: "POST",
        contentType: "multipart/form-data",
        formFields: fields,
        headers: [row("Content-Type", "text/plain")],
      }),
      {},
    );
    expect(Object.keys(h).some((k) => k.toLowerCase() === "content-type")).toBe(false);
  });
  it("prettifies JSON bodies and leaves text alone; classifies status codes", () => {
    expect(prettyBody('{"a":1}')).toContain("\n");
    expect(prettyBody("plain")).toBe("plain");
    expect(statusClass(200)).toBe("ok");
    expect(statusClass(404)).toBe("client");
    expect(statusClass(503)).toBe("server");
  });
});
