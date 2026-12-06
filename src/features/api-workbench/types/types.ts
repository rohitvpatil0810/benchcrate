export type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE" | "HEAD" | "OPTIONS";

export interface KvRow {
  id: string;
  key: string;
  value: string;
  enabled: boolean;
}

export interface ApiRequestDraft {
  method: HttpMethod;
  url: string;
  params: KvRow[];
  headers: KvRow[];
  body: string;
  contentType: string;
}

export interface ApiResponseData {
  status: number;
  statusText: string;
  headers: Array<[string, string]>;
  body: string;
  durationMs: number;
  sizeBytes: number;
}
