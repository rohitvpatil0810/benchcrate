import { describe, expect, it } from "vitest";
import { generateCurlCode, parseCurl, tokenizeShell, urlWithQuery } from "./curl";

describe("curl parsing", () => {
  it("tokenizes quotes, escapes and line continuations", () => {
    const toks = tokenizeShell(`curl -H "X-A: a b" -d '{"k": "v w"}' \\\n  -H 'X-B: c'`);
    expect(toks[0]).toBe("curl");
    expect(toks).toContain("X-A: a b");
    expect(toks).toContain(`{"k": "v w"}`);
    expect(toks).toContain("X-B: c");
  });

  it("parses method, url, query, headers and JSON body", () => {
    const p = parseCurl(
      `curl -X POST "https://api.example.com/v1/users?role=admin&page=2" -H "Content-Type: application/json" -H "X-Trace: 1" -d '{"name":"Ada","admin":true}'`,
    );
    expect(p.method).toBe("POST");
    expect(p.url).toBe("https://api.example.com/v1/users");
    expect(p.query).toEqual([
      { key: "role", value: "admin" },
      { key: "page", value: "2" },
    ]);
    expect(p.headers).toContainEqual({ key: "X-Trace", value: "1" });
    expect(p.body).toBe('{"name":"Ada","admin":true}');
    expect(urlWithQuery(p.url, p.query)).toContain("?role=admin&page=2");
  });

  it("defaults to GET without data and encodes basic auth", () => {
    expect(parseCurl("curl https://example.com").method).toBe("GET");
    const auth = parseCurl("curl -u ada:s3cret https://example.com");
    expect(auth.headers[0]).toEqual({ key: "Authorization", value: `Basic ${btoa("ada:s3cret")}` });
  });

  it("parses -F form fields incl. files, and joins repeated -d", () => {
    const p = parseCurl(`curl https://up.example.com -F title=hi -F doc=@report.pdf -F tag=a`);
    expect(p.bodyKind).toBe("form");
    expect(p.formFields).toEqual([
      { key: "title", value: "hi", isFile: false },
      { key: "doc", value: "report.pdf", isFile: true },
      { key: "tag", value: "a", isFile: false },
    ]);
    expect(parseCurl("curl -d a=1 -d b=2 https://x.test").body).toBe("a=1&b=2");
  });

  it("warns on unsupported flags and problematic options instead of dropping silently", () => {
    const p = parseCurl("curl --cert /tmp/c.pem -k -o out.json https://x.test");
    expect(p.warnings.join(" ")).toContain("--cert");
    expect(p.warnings.join(" ")).toContain("TLS");
    expect(p.warnings.join(" ")).toContain("out.json");
  });
});

describe("curl code generation", () => {
  const parsed = parseCurl(
    `curl -X POST "https://api.example.com/v1/users?role=admin" -H "Content-Type: application/json" -d '{"name":"Ada","admin":true}'`,
  );

  it("generates fetch with parsed JSON body", () => {
    const code = generateCurlCode("fetch", parsed);
    expect(code).toContain("fetch(");
    expect(code).toContain("https://api.example.com/v1/users?role=admin");
    expect(code).toContain('JSON.stringify({"name":"Ada","admin":true})');
    expect(code).toContain('"Content-Type": "application/json"');
  });

  it("generates axios and python with Python booleans", () => {
    expect(generateCurlCode("axios", parsed)).toContain("axios.request");
    const py = generateCurlCode("python", parsed);
    expect(py).toContain("requests.request");
    expect(py).toContain('"admin": True');
    expect(py).not.toContain("true");
  });

  it("generates Java HttpClient with the same request", () => {
    const java = generateCurlCode("java", parsed);
    expect(java).toContain("HttpRequest.newBuilder()");
    expect(java).toContain("BodyPublishers.ofString");
    expect(java).toContain("api.example.com");
  });

  it("generates FormData for multipart and keeps raw bodies raw", () => {
    const form = parseCurl("curl -X POST https://up.example.com -F title=hi -F f=@a.txt");
    const fetchCode = generateCurlCode("fetch", form);
    expect(fetchCode).toContain("new FormData()");
    expect(fetchCode).toContain('form.append("title", "hi")');
    expect(fetchCode).toContain("a.txt");
    const raw = parseCurl("curl -d 'a=1&b=2' https://x.test");
    expect(generateCurlCode("fetch", raw)).toContain('"a=1&b=2"');
  });
});
