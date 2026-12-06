export type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE" | "HEAD" | "OPTIONS";

export interface KvRow {
  id: string;
  key: string;
  value: string;
  enabled: boolean;
}

export interface FormField {
  id: string;
  key: string;
  value: string;
  kind: "text" | "file";
  /** Held in memory (and IndexedDB via structured clone where supported);
   *  JSON workspace export keeps only its file name. */
  file?: File;
}

export interface ApiRequestDraft {
  method: HttpMethod;
  url: string;
  params: KvRow[];
  headers: KvRow[];
  body: string;
  contentType: string;
  /** Rows for multipart/form-data and application/x-www-form-urlencoded bodies. */
  formFields: FormField[];
}

export interface ApiResponseData {
  status: number;
  statusText: string;
  headers: Array<[string, string]>;
  body: string;
  durationMs: number;
  sizeBytes: number;
}
