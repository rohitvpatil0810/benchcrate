/**
 * Parse a cURL command string into structured request data and generate
 * equivalent client code. This is a pure text parser — the command is
 * never executed or evaluated.
 */

export interface KvPair {
  key: string;
  value: string;
}
export interface FormFieldIn {
  key: string;
  value: string;
  isFile: boolean;
}

export interface ParsedCurl {
  method: string;
  url: string;
  query: KvPair[];
  headers: KvPair[];
  bodyKind: "none" | "raw" | "form";
  body: string;
  formFields: FormFieldIn[];
  warnings: string[];
}

/** Shell-ish tokenizer: single/double quotes, backslash escapes and
 *  backslash-newline continuations. Quotes are removed, adjacent quoted
 *  and unquoted segments concatenate (like a real shell). */
export function tokenizeShell(input: string): string[] {
  const tokens: string[] = [];
  let current = "";
  let hasCurrent = false;
  let i = 0;
  const push = () => {
    if (hasCurrent) tokens.push(current);
    current = "";
    hasCurrent = false;
  };
  while (i < input.length) {
    const c = input[i];
    if (c === "\\" && input[i + 1] === "\n") {
      i += 2;
      continue;
    }
    if (c === "'") {
      hasCurrent = true;
      i++;
      while (i < input.length && input[i] !== "'") {
        current += input[i];
        i++;
      }
      i++; // closing quote (or end)
      continue;
    }
    if (c === '"') {
      hasCurrent = true;
      i++;
      while (i < input.length && input[i] !== '"') {
        if (input[i] === "\\" && ['"', "\\", "$", "`", "\n"].includes(input[i + 1] ?? "")) {
          if (input[i + 1] !== "\n") current += input[i + 1];
          i += 2;
        } else {
          current += input[i];
          i++;
        }
      }
      i++;
      continue;
    }
    if (c === "\\" && i + 1 < input.length) {
      hasCurrent = true;
      current += input[i + 1];
      i += 2;
      continue;
    }
    if (/\s/.test(c)) {
      push();
      i++;
      continue;
    }
    if (c === "#") {
      push();
      break;
    }
    hasCurrent = true;
    current += c;
    i++;
  }
  push();
  return tokens;
}

const VALUE_FLAGS = new Set([
  "-X",
  "--request",
  "-H",
  "--header",
  "-d",
  "--data",
  "--data-raw",
  "--data-ascii",
  "--data-binary",
  "--data-urlencode",
  "--json",
  "-F",
  "--form",
  "--form-string",
  "-u",
  "--user",
  "-b",
  "--cookie",
  "-A",
  "--user-agent",
  "-e",
  "--referer",
  "-T",
  "--upload-file",
  "-o",
  "--output",
  "--url",
  "-x",
  "--proxy",
  "--connect-to",
  "--resolve",
  "--interface",
  "--cert",
  "--key",
  "--cacert",
  "--max-time",
]);

const BOOL_FLAGS = new Set([
  "-s",
  "-S",
  "-i",
  "-v",
  "-L",
  "-g",
  "-k",
  "-0",
  "--compressed",
  "--insecure",
  "--location",
  "--silent",
  "--show-error",
  "--include",
  "--verbose",
  "--globoff",
  "--http1.1",
  "--http2",
  "-I",
  "--head",
  "--get",
  "-G",
]);

const btoaBytes = (s: string): string => {
  const bytes = new TextEncoder().encode(s);
  let bin = "";
  bytes.forEach((b) => (bin += String.fromCharCode(b)));
  return btoa(bin);
};

export function parseCurl(command: string): ParsedCurl {
  const warnings: string[] = [];
  let tokens = tokenizeShell(command);
  if (tokens[0] === "$") tokens = tokens.slice(1);
  if (tokens[0] !== "curl")
    warnings.push("Input does not start with `curl` — parsing the rest as arguments anyway.");
  if (tokens.length <= 1 && tokens[0] === "curl") {
    return {
      method: "GET",
      url: "",
      query: [],
      headers: [],
      bodyKind: "none",
      body: "",
      formFields: [],
      warnings: ["No URL found in the command."],
    };
  }

  let method = "";
  let url = "";
  const headers: KvPair[] = [];
  const dataParts: string[] = [];
  const formFields: FormFieldIn[] = [];
  let sawData = false;

  const addHeader = (raw: string) => {
    const semi = /^([^:;]+);$/.test(raw.trim());
    const idx = raw.indexOf(":");
    if (idx === -1 && !semi) {
      warnings.push(`Header "${raw.slice(0, 40)}" has no colon; kept as-is.`);
      headers.push({ key: raw.trim(), value: "" });
      return;
    }
    if (semi) {
      headers.push({ key: raw.trim().slice(0, -1), value: "" });
      return;
    }
    headers.push({ key: raw.slice(0, idx).trim(), value: raw.slice(idx + 1).trim() });
  };

  const setHeaderIfAbsent = (k: string, v: string) => {
    if (!headers.some((h) => h.key.toLowerCase() === k.toLowerCase()))
      headers.push({ key: k, value: v });
  };

  for (let i = tokens[0] === "curl" ? 1 : 0; i < tokens.length; i++) {
    const tok = tokens[i];
    if (!tok.startsWith("-") || tok === "-") {
      if (!url) url = tok;
      else warnings.push(`Ignoring extra argument "${tok.slice(0, 40)}".`);
      continue;
    }
    const eq = tok.indexOf("=");
    const flag = eq > 0 && tok.startsWith("--") ? tok.slice(0, eq) : tok;
    let value = eq > 0 && tok.startsWith("--") ? tok.slice(eq + 1) : undefined;
    if (value === undefined && (VALUE_FLAGS.has(flag) || !BOOL_FLAGS.has(flag))) {
      if (i + 1 >= tokens.length) {
        warnings.push(`Flag ${flag} needs a value but none follows.`);
        break;
      }
      value = tokens[++i];
    }

    if (flag === "-X" || flag === "--request") method = (value ?? "").toUpperCase();
    else if (flag === "-H" || flag === "--header") addHeader(value ?? "");
    else if (flag === "--data-urlencode") {
      sawData = true;
      if ((value ?? "").includes("@"))
        warnings.push(
          "--data-urlencode with @file reads from disk; the reference was kept verbatim.",
        );
      dataParts.push(value ?? "");
    } else if (["-d", "--data", "--data-raw", "--data-ascii", "--data-binary"].includes(flag)) {
      sawData = true;
      if (flag === "--data-binary" && (value ?? "").startsWith("@"))
        warnings.push("--data-binary @file needs the file contents; kept the reference verbatim.");
      dataParts.push(value ?? "");
    } else if (flag === "--json") {
      sawData = true;
      dataParts.push(value ?? "");
      setHeaderIfAbsent("Content-Type", "application/json");
      setHeaderIfAbsent("Accept", "application/json");
    } else if (flag === "-F" || flag === "--form") {
      const raw = value ?? "";
      const eqIdx = raw.indexOf("=");
      if (eqIdx === -1) {
        warnings.push(`Form field "${raw.slice(0, 40)}" has no "="; skipped.`);
        continue;
      }
      const v = raw.slice(eqIdx + 1);
      const isFile = v.startsWith("@");
      formFields.push({
        key: raw.slice(0, eqIdx),
        value: isFile ? v.slice(1).split(";")[0] : v,
        isFile,
      });
    } else if (flag === "--form-string") {
      const raw = value ?? "";
      const eqIdx = raw.indexOf("=");
      if (eqIdx !== -1)
        formFields.push({ key: raw.slice(0, eqIdx), value: raw.slice(eqIdx + 1), isFile: false });
    } else if (flag === "-u" || flag === "--user") {
      setHeaderIfAbsent("Authorization", `Basic ${btoaBytes(value ?? "")}`);
    } else if (flag === "-b" || flag === "--cookie") {
      if ((value ?? "").includes("=")) setHeaderIfAbsent("Cookie", value ?? "");
      else
        warnings.push(
          `Cookie value "${(value ?? "").slice(0, 30)}" looks like a file; cookies were not loaded from disk.`,
        );
    } else if (flag === "-A" || flag === "--user-agent")
      setHeaderIfAbsent("User-Agent", value ?? "");
    else if (flag === "-e" || flag === "--referer") setHeaderIfAbsent("Referer", value ?? "");
    else if (flag === "--url") {
      if (!url) url = value ?? "";
    } else if (flag === "-T" || flag === "--upload-file")
      warnings.push(
        `--upload-file ${value} cannot be embedded without reading the file; add the body manually.`,
      );
    else if (flag === "-o" || flag === "--output")
      warnings.push(`Output file "${value}" is not represented in generated code.`);
    else if (flag === "-k" || flag === "--insecure")
      warnings.push(
        "`-k/--insecure` disables TLS verification; generated code keeps verification ON for safety.",
      );
    else if (flag === "-I" || flag === "--head") method = "HEAD";
    else if (flag === "-G" || flag === "--get")
      warnings.push("`-G/--get` forces GET with -d data as query; review the generated method.");
    else if (BOOL_FLAGS.has(flag)) {
      /* recognized no-op */
    } else
      warnings.push(
        `Unsupported flag ${flag} was skipped${value !== undefined ? ` (its value was consumed)` : ""}.`,
      );
  }

  if (!method) method = sawData || formFields.length ? "POST" : "GET";

  // Split URL query into editable params when possible.
  let query: KvPair[] = [];
  try {
    const u = new URL(url);
    query = [...u.searchParams.entries()].map(([key, value]) => ({ key, value }));
    u.search = "";
    url = u.toString().replace(/\/$/, (m) => (u.pathname === "/" ? m : ""));
    if (u.pathname !== "/" && url.endsWith("/")) url = url.slice(0, -1);
  } catch {
    if (url)
      warnings.push(
        `"${url.slice(0, 50)}" is not an absolute URL; query parameters were left in place.`,
      );
  }

  return {
    method,
    url,
    query,
    headers,
    bodyKind: formFields.length ? "form" : sawData ? "raw" : "none",
    body: dataParts.join("&"),
    formFields,
    warnings,
  };
}

/* ------------------------------ generators ----------------------------- */

export function urlWithQuery(url: string, query: KvPair[]): string {
  const clean = query.filter((q) => q.key);
  if (!clean.length) return url;
  const qs = clean
    .map((q) => `${encodeURIComponent(q.key)}=${encodeURIComponent(q.value)}`)
    .join("&");
  return `${url}${url.includes("?") ? "&" : "?"}${qs}`;
}

const jsString = (s: string) => JSON.stringify(s);
const tryParseJson = (s: string): { ok: boolean; value: unknown } => {
  try {
    return { ok: true, value: JSON.parse(s) as unknown };
  } catch {
    return { ok: false, value: undefined };
  }
};

function headersObject(p: ParsedCurl, indent: string): string {
  if (!p.headers.length) return "";
  const lines = p.headers.map((h) => `${indent}  ${jsString(h.key)}: ${jsString(h.value)},`);
  return `\n${indent}headers: {\n${lines.join("\n")}\n${indent}},`;
}

export function toFetch(p: ParsedCurl): string {
  const target = urlWithQuery(p.url, p.query);
  const lines = [
    `const response = await fetch(${jsString(target)}, {`,
    `  method: ${jsString(p.method)},${headersObject(p, "  ")}`,
  ];
  if (p.bodyKind === "form") {
    const pre = p.formFields
      .map((f) =>
        f.isFile
          ? `form.append(${jsString(f.key)}, new File([], ${jsString(f.value)})); // TODO: attach the real file`
          : `form.append(${jsString(f.key)}, ${jsString(f.value)});`,
      )
      .join("\n");
    return `const form = new FormData();\n${pre}\n\n${lines.join("\n")}\n  body: form,\n});\n\nif (!response.ok) throw new Error(\`HTTP \${response.status}\`);\nconst data = await response.json();`;
  }
  if (p.bodyKind === "raw" && p.body) {
    const parsed = tryParseJson(p.body);
    lines.push(
      parsed.ok
        ? `  body: JSON.stringify(${JSON.stringify(parsed.value)}),`
        : `  body: ${jsString(p.body)},`,
    );
  }
  lines.push(
    "});",
    "",
    "if (!response.ok) throw new Error(`HTTP ${response.status}`);",
    "const data = await response.json();",
  );
  return lines.join("\n");
}

export function toAxios(p: ParsedCurl): string {
  const target = urlWithQuery(p.url, p.query);
  const pre =
    p.bodyKind === "form"
      ? `${p.formFields.map((f) => (f.isFile ? `form.append(${jsString(f.key)}, /* File: ${f.value} */);` : `form.append(${jsString(f.key)}, ${jsString(f.value)});`)).join("\n")}\n\n`
      : "";
  const formDecl = p.bodyKind === "form" ? "const form = new FormData();\n" : "";
  const dataPart =
    p.bodyKind === "form"
      ? `\n  data: form,`
      : p.bodyKind === "raw" && p.body
        ? `\n  data: ${tryParseJson(p.body).ok ? JSON.stringify(tryParseJson(p.body).value) : jsString(p.body)},`
        : "";
  return `${formDecl}${pre}const response = await axios.request({\n  method: ${jsString(p.method)},\n  url: ${jsString(target)},${headersObject(p, "  ")}${dataPart}\n});\n\nconst data = response.data;`;
}

const pyLiteral = (v: unknown): string => {
  if (v === null || v === undefined) return "None";
  if (typeof v === "boolean") return v ? "True" : "False";
  if (typeof v === "number") return String(v);
  if (typeof v === "string") return jsString(v);
  if (Array.isArray(v)) return `[${v.map(pyLiteral).join(", ")}]`;
  const entries = Object.entries(v as Record<string, unknown>).map(
    ([k, val]) => `${jsString(k)}: ${pyLiteral(val)}`,
  );
  return `{${entries.join(", ")}}`;
};

export function toPython(p: ParsedCurl): string {
  const target = urlWithQuery(p.url, p.query);
  const headers = p.headers.length
    ? `headers=${pyLiteral(Object.fromEntries(p.headers.map((h) => [h.key, h.value])))}`
    : "";
  const args = [`${jsString(p.method)}`, jsString(target)];
  if (headers) args.push(headers);
  if (p.bodyKind === "form") {
    const pre = p.formFields
      .map((f) =>
        f.isFile
          ? `# file field ${f.key}: attach ${f.value} via files={"${f.key}": open(${jsString(f.value)}, "rb")}`
          : `${jsString(f.key)}: ${jsString(f.value)}`,
      )
      .join(",\n        ");
    const files = p.formFields
      .filter((f) => f.isFile)
      .map((f) => `${jsString(f.key)}: open(${jsString(f.value)}, "rb")`)
      .join(", ");
    args.push(`data={\n        ${pre}\n    }`);
    if (files) args.push(`files={${files}}`);
  } else if (p.bodyKind === "raw" && p.body) {
    const parsed = tryParseJson(p.body);
    args.push(parsed.ok ? `json=${pyLiteral(parsed.value)}` : `data=${jsString(p.body)}`);
  }
  return `import requests\n\nresponse = requests.request(${args.join(", ")})\nresponse.raise_for_status()\ndata = response.json()`;
}

const javaString = (s: string) =>
  JSON.stringify(s)
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");

export function toJava(p: ParsedCurl): string {
  const target = urlWithQuery(p.url, p.query);
  const lines: string[] = [
    `HttpRequest request = HttpRequest.newBuilder()`,
    `    .uri(URI.create(${javaString(target)}))`,
  ];
  for (const h of p.headers)
    lines.push(`    .header(${javaString(h.key)}, ${javaString(h.value)})`);
  if (p.bodyKind === "form") {
    const desc = p.formFields
      .map((f) => `${f.key}=${f.isFile ? `@${f.value}` : f.value}`)
      .join(", ");
    lines.push(`    // TODO: build the multipart/form-data body for: ${desc}`);
    lines.push(`    .method(${javaString(p.method)}, HttpRequest.BodyPublishers.ofString(""))`);
  } else if (p.bodyKind === "raw" && p.body) {
    lines.push(
      `    .method(${javaString(p.method)}, HttpRequest.BodyPublishers.ofString(${javaString(p.body)}))`,
    );
  } else if (p.method === "GET" || p.method === "HEAD") {
    lines.push(
      `    .${p.method === "GET" ? "GET()" : 'method("HEAD", HttpRequest.BodyPublishers.noBody())'}`,
    );
  } else {
    lines.push(`    .method(${javaString(p.method)}, HttpRequest.BodyPublishers.noBody())`);
  }
  lines.push(`    .build();`);
  return [
    `import java.net.URI;`,
    `import java.net.http.HttpClient;`,
    `import java.net.http.HttpRequest;`,
    `import java.net.http.HttpResponse;`,
    ``,
    `HttpClient client = HttpClient.newHttpClient();`,
    ...lines,
    `HttpResponse<String> response = client.send(request, HttpResponse.BodyHandlers.ofString());`,
    `System.out.println(response.statusCode());`,
    `System.out.println(response.body());`,
  ].join("\n");
}

export type CurlTarget = "fetch" | "axios" | "python" | "java";
export const CURL_EXT: Record<CurlTarget, string> = {
  fetch: "js",
  axios: "js",
  python: "py",
  java: "java",
};

export function generateCurlCode(target: CurlTarget, p: ParsedCurl): string {
  switch (target) {
    case "fetch":
      return toFetch(p);
    case "axios":
      return toAxios(p);
    case "python":
      return toPython(p);
    case "java":
      return toJava(p);
  }
}

export const SAMPLE_CURL = `curl -X POST "https://api.example.com/v1/users?role=admin" \\
  -H "Content-Type: application/json" \\
  -H "Authorization: Bearer TOKEN" \\
  -d '{"name":"Ada","admin":true}'`;
