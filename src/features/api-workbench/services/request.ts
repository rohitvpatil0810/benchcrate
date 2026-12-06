import type { ApiRequestDraft, ApiResponseData } from "../types/types";
import {
  buildFormData,
  buildUrl,
  effectiveTextBody,
  headersToRecord,
  isMultipart,
  methodCanHaveBody,
} from "../utils/request";

export interface SendOutcome {
  response?: ApiResponseData;
  error?: string;
  requestUrl: string;
}

export async function sendRequest(
  draft: ApiRequestDraft,
  env: Record<string, string>,
  timeoutMs = 30000,
): Promise<SendOutcome> {
  const url = buildUrl(draft, env);
  if (!url)
    return {
      error: "Enter a URL first, e.g. https://jsonplaceholder.typicode.com/todos/1",
      requestUrl: url,
    };
  if (!/^https?:\/\//i.test(url))
    return {
      error: `URL must start with http:// or https:// — got “${url.slice(0, 40)}”.`,
      requestUrl: url,
    };

  const init: RequestInit = { method: draft.method, headers: headersToRecord(draft, env) };
  if (methodCanHaveBody(draft.method)) {
    if (isMultipart(draft)) {
      init.body = buildFormData(draft, env);
    } else {
      const textBody = effectiveTextBody(draft, env);
      if (textBody) init.body = textBody;
    }
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  init.signal = controller.signal;
  const start = performance.now();
  try {
    const res = await fetch(url, init);
    const text = await res.text();
    const durationMs = Math.round(performance.now() - start);
    const headers = [...res.headers.entries()];
    return {
      requestUrl: url,
      response: {
        status: res.status,
        statusText: res.statusText,
        headers,
        body: text,
        durationMs,
        sizeBytes: new TextEncoder().encode(text).length,
      },
    };
  } catch (e) {
    const aborted = e instanceof DOMException && e.name === "AbortError";
    return {
      requestUrl: url,
      error: aborted
        ? `Request timed out after ${timeoutMs / 1000}s. The server may be slow or unreachable.`
        : `Network request failed (${e instanceof Error ? e.message : "unknown error"}). In a browser this usually means CORS blocked the response, the host is unreachable, or mixed-content rules applied. Open the URL directly to verify it works, then check the server's Access-Control-Allow-Origin headers.`,
    };
  } finally {
    clearTimeout(timer);
  }
}
