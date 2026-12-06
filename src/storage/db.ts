/**
 * Minimal versioned IndexedDB layer (no dependency).
 * Stores: `kv` (key -> value, keyPath "id") and `records`
 * (feature-owned objects with {id, kind, ...}, indexed by kind).
 * All failures are caught by callers via kvSafe helpers or propagated
 * as rejected promises with an actionable message.
 */
const DB_NAME = "benchcrate";
const DB_VERSION = 1;

export type RecordKind =
  "json-doc" | "api-history" | "api-collection" | "regex-saved" | "workspace";

export interface StoredRecord {
  id: string;
  kind: RecordKind;
  createdAt: number;
  [key: string]: unknown;
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") {
      reject(new Error("IndexedDB is not available in this browser."));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains("kv")) db.createObjectStore("kv", { keyPath: "id" });
      if (!db.objectStoreNames.contains("records")) {
        const s = db.createObjectStore("records", { keyPath: "id" });
        s.createIndex("by-kind", "kind", { unique: false });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error("Could not open local database."));
  });
}

function tx<T>(
  store: string,
  mode: IDBTransactionMode,
  fn: (s: IDBObjectStore) => IDBRequest<T> | void,
): Promise<T> {
  return openDb().then(
    (db) =>
      new Promise<T>((resolve, reject) => {
        const t = db.transaction(store, mode);
        const req = fn(t.objectStore(store));
        t.oncomplete = () => resolve(req?.result as T);
        t.onerror = () => reject(t.error ?? new Error("Storage transaction failed."));
        t.onabort = () => reject(t.error ?? new Error("Storage transaction aborted."));
      }),
  );
}

export const kvGet = async <T>(key: string): Promise<T | undefined> => {
  const row = await tx<{ id: string; value: T }>("kv", "readonly", (s) => s.get(key));
  return row?.value;
};
export const kvSet = <T>(key: string, value: T) =>
  tx("kv", "readwrite", (s) => s.put({ id: key, value }));
export const kvDel = (key: string) => tx("kv", "readwrite", (s) => s.delete(key));

export const putRecord = (rec: StoredRecord) => tx("records", "readwrite", (s) => s.put(rec));
export const deleteRecord = (id: string) => tx("records", "readwrite", (s) => s.delete(id));
export const allRecords = async <T extends StoredRecord>(kind: RecordKind): Promise<T[]> => {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const t = db.transaction("records", "readonly");
    const req = t.objectStore("records").index("by-kind").getAll(kind);
    req.onsuccess = () => resolve((req.result as T[]).sort((a, b) => b.createdAt - a.createdAt));
    req.onerror = () => reject(req.error ?? new Error("Could not read records."));
  });
};

/** Fire-and-forget variants: persistence must never crash the UI. */
export const kvSetSafe = (k: string, v: unknown) => void kvSet(k, v).catch(() => undefined);
export const putRecordSafe = (r: StoredRecord) => void putRecord(r).catch(() => undefined);

export const uid = () =>
  typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
