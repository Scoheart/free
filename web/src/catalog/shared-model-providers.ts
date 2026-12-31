import {validModelQuotas,type FreeQuota} from "./free-quota";
import type { Offer } from "./offers";

declare const __MODEL_REGISTRY_BASE__: string;
const registryModels = typeof __MODEL_REGISTRY_BASE__ === "string" ? __MODEL_REGISTRY_BASE__ : "/data/registry/";
export const sharedModelIndexUrl = registryModels + "index.json";
export const editSharedModelProvidersUrl = "https://github.com/Scoheart/ai-registry/tree/main/data/models/providers";

type OfferReference = Pick<Offer, "platform" | "providers" | "model" | "models" | "provider_id" | "model_ids">;
type RecordValue = Record<string, unknown>;
type IndexEntry = {
  id: string; name: string; doc?: string; aliases?: string[]; search_names?: string[];
  has_free_models:boolean; all_models_free:boolean; free_model_count:number; free_until?:string;
  hash: string; bytes: number; model_count: number; types: string[]; pack: string;
};
type ModelIndex = { version: 4; providers: Record<string, IndexEntry> };
type Shard = { id: string; name: string; models: Record<string, { name: string; free_quota?:FreeQuota; canonical_model_id?: string }> };
type Reference = { id: string; name: string; models: { id: string; name: string; free_quota?:FreeQuota }[] };

const safeId = (id: string) => id.length <= 250 && /^[a-z0-9][a-z0-9._-]*$/.test(id) &&
  !["__proto__", "constructor", "prototype"].includes(id);
const isRecord = (value: unknown): value is RecordValue =>
  typeof value === "object" && value !== null && !Array.isArray(value);
const key = (value: string) => value.normalize("NFKC").trim().replace(/\s+/g, " ").toLowerCase();
const strings = (value: unknown): value is string[] =>
  Array.isArray(value) && value.every(item => typeof item === "string" && !!item.trim()) &&
  new Set(value).size === value.length;
const canonicalId = (value: unknown): value is string => typeof value === "string" &&
  !/[\s\x00-\x1f\x7f-\x9f\\]/u.test(value) && value.split("/").length >= 2 &&
  value.split("/").every(part => part.length > 0 && part !== "." && part !== "..");
const hashPattern = /^[a-f0-9]{64}$/;
const invalid = () => new Error("The shared model catalog is invalid.");

async function sha256(bytes: Uint8Array): Promise<string> {
  const digest = await globalThis.crypto.subtle.digest("SHA-256", new Uint8Array(bytes).buffer);
  return [...new Uint8Array(digest)].map(byte => byte.toString(16).padStart(2, "0")).join("");
}

// JSON.parse accepts duplicate object keys. Check the original tokens after
// syntax validation so a conflicting entry cannot silently replace another.
function parseJson(bytes: Uint8Array): unknown {
  let text: string;
  let result: unknown;
  try {
    text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    result = JSON.parse(text);
    const stack: (Set<string> | null)[] = [];
    const tokens = /"(?:\\.|[^"\\])*"|[{}\[\]:,]/g;
    for (const match of text.matchAll(tokens)) {
      const token = match[0];
      if (token === "{") stack.push(new Set());
      else if (token === "[") stack.push(null);
      else if (token === "}" || token === "]") stack.pop();
      else if (token.startsWith('"') && /^\s*:/.test(text.slice(match.index! + token.length))) {
        const name = JSON.parse(token) as string;
        const keys = stack.at(-1);
        if (!keys || keys.has(name) || ["__proto__", "constructor", "prototype"].includes(name)) throw invalid();
        keys.add(name);
      }
    }
  } catch { throw invalid(); }
  return result;
}

async function download(fetcher: typeof fetch, url: string, maxBytes: number): Promise<Uint8Array> {
  const response = await fetcher(url, {
    credentials: "omit", redirect: "error", signal: AbortSignal.timeout(15_000), cache: "no-cache",
  });
  if (!response.ok || response.redirected || (response.url && response.url !== url) || !response.body) {
    await response.body?.cancel().catch(() => {});
    throw new Error("The shared model catalog is unavailable.");
  }
  const size = response.headers.get("content-length");
  if (size !== null && (!/^\d+$/.test(size) || Number(size) > maxBytes)) {
    await response.body.cancel().catch(() => {});
    throw invalid();
  }
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let length = 0;
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      length += value.byteLength;
      if (length > maxBytes) throw invalid();
      chunks.push(value);
    }
  } finally {
    await reader.cancel().catch(() => {});
    reader.releaseLock();
  }
  const bytes = new Uint8Array(length);
  let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.length; }
  return bytes;
}

function validateIndex(value: unknown): ModelIndex {
  if (!isRecord(value) || value.version !== 4 || !isRecord(value.providers) ||
      !Object.keys(value.providers).length || Object.keys(value).some(k => !["version", "providers"].includes(k))) throw invalid();
  const fields = new Set(["id", "name", "doc", "aliases", "search_names", "hash", "bytes", "model_count", "types", "pack","has_free_models","all_models_free","free_model_count","free_until"]);
  for (const [id, entry] of Object.entries(value.providers)) {
    if (!safeId(id) || !isRecord(entry) || entry.id !== id || typeof entry.name !== "string" || !entry.name.trim() ||
        Object.keys(entry).some(k => !fields.has(k)) ||
        (entry.doc !== undefined && typeof entry.doc !== "string") ||
        (entry.aliases !== undefined && !strings(entry.aliases)) ||
        (entry.search_names !== undefined && !strings(entry.search_names)) ||
        typeof entry.hash !== "string" || !hashPattern.test(entry.hash) ||
        !Number.isSafeInteger(entry.bytes) || Number(entry.bytes) < 1 || Number(entry.bytes) > 32 * 1024 * 1024 ||
        !Number.isSafeInteger(entry.model_count) || Number(entry.model_count) < 0 ||
        !Number.isSafeInteger(entry.free_model_count) || Number(entry.free_model_count)<0 || Number(entry.free_model_count)>Number(entry.model_count) ||
        entry.has_free_models!==(Number(entry.free_model_count)>0) || entry.all_models_free!==(Number(entry.model_count)>0 && entry.free_model_count===entry.model_count) ||
        (entry.free_until!==undefined && (typeof entry.free_until!=="string" || !Number.isFinite(Date.parse(entry.free_until)))) ||
        !strings(entry.types) || typeof entry.pack !== "string" || !/^[a-f0-9]$/.test(entry.pack)) throw invalid();
  }
  return value as ModelIndex;
}

function matchProvider(index: ModelIndex, offer: OfferReference): IndexEntry | null {
  if (offer.provider_id) return safeId(offer.provider_id) && Object.hasOwn(index.providers, offer.provider_id)
    ? index.providers[offer.provider_id] : null;
  const names = [offer.platform, ...(Array.isArray(offer.providers) ? offer.providers.map(p => p?.name) : [])];
  const target = new Set(names.filter((name): name is string => typeof name === "string" && !!name.trim()).map(key));
  const matches = Object.values(index.providers).filter(entry =>
    [entry.id, entry.name, ...(entry.aliases ?? []), ...(entry.search_names ?? [])].some(name => target.has(key(name))));
  return matches.length === 1 ? matches[0] : null;
}

function matchModels(shard: Shard, offer: OfferReference): Reference {
  const requested = [...(Array.isArray(offer.model_ids) ? offer.model_ids : []),
    ...(Array.isArray(offer.models) ? offer.models.map(model => model?.name) : []), offer.model];
  const models = new Map<string, { id: string; name: string; free_quota?:FreeQuota }>();
  for (const raw of requested) {
    if (typeof raw !== "string" || !raw.trim()) continue;
    const id = raw.trim();
    if (Object.hasOwn(shard.models, id)) {
      models.set(id, { id, name: shard.models[id].name, ...(offer.provider_id===shard.id && offer.model_ids?.includes(id) && shard.models[id].free_quota ? {free_quota:shard.models[id].free_quota} : {}) });
      continue;
    }
    const linked = Object.entries(shard.models).filter(([, model]) => model.canonical_model_id === id);
    if (linked.length === 1) {
      const [actualId, model] = linked[0];
      models.set(actualId, { id: actualId, name: model.name });
    }
  }
  return { id: shard.id, name: shard.name, models: [...models.values()] };
}

export function createSharedModelCatalog(fetcher: typeof fetch) {
  let indexCache: { expires: number; promise: Promise<ModelIndex> } | undefined;
  const shards = new Map<string, { expires: number; promise: Promise<Shard> }>();
  const ttl = 60_000;

  function loadIndex(): Promise<ModelIndex> {
    if (indexCache && Date.now() < indexCache.expires) return indexCache.promise;
    const promise = (async () => {
      const [bytes, checksum] = await Promise.all([
        download(fetcher, sharedModelIndexUrl, 8 * 1024 * 1024),
        download(fetcher, sharedModelIndexUrl + ".sha256", 128),
      ]);
      const expected = new TextDecoder("utf-8", { fatal: true }).decode(checksum);
      if (!/^[a-f0-9]{64}\n?$/.test(expected) || await sha256(bytes) !== expected.trim()) throw invalid();
      return validateIndex(parseJson(bytes));
    })().catch((error: unknown) => {
      if (indexCache?.promise === promise) indexCache = undefined;
      throw error;
    });
    indexCache = { expires: Date.now() + ttl, promise };
    return promise;
  }

  function loadShard(entry: IndexEntry): Promise<Shard> {
    const cacheKey = entry.id + ":" + entry.hash;
    const cached = shards.get(cacheKey);
    if (cached && Date.now() < cached.expires) return cached.promise;
    const promise = (async () => {
      if ((await sha256(new TextEncoder().encode(entry.id)))[0] !== entry.pack) throw invalid();
      const bytes = await download(fetcher, registryModels + "providers/" + entry.id + ".json", entry.bytes);
      if (bytes.length !== entry.bytes || await sha256(bytes) !== entry.hash) throw invalid();
      const value = parseJson(bytes);
      if (!isRecord(value) || value.id !== entry.id || value.name !== entry.name || !isRecord(value.models) ||
          Object.keys(value.models).length !== entry.model_count) throw invalid();
      if (!validModelQuotas(value.models) || Object.hasOwn(value,"free") || value.free_until!==entry.free_until ||
        value.free_model_count!==entry.free_model_count || value.has_free_models!==entry.has_free_models || value.all_models_free!==entry.all_models_free ||
        Object.values(value.models).filter(m=>isRecord(m)&&m.free===true).length!==entry.free_model_count) throw invalid();
      for (const [id, model] of Object.entries(value.models)) {
        if (!id || !isRecord(model) || model.id !== id || typeof model.name !== "string" || !model.name.trim() ||
            (model.canonical_model_id !== undefined && !canonicalId(model.canonical_model_id))) throw invalid();
      }
      return value as Shard;
    })().catch((error: unknown) => {
      if (shards.get(cacheKey)?.promise === promise) shards.delete(cacheKey);
      throw error;
    });
    if (shards.size >= 128) shards.delete(shards.keys().next().value!);
    shards.set(cacheKey, { expires: Date.now() + ttl, promise });
    return promise;
  }

  return async (offer: OfferReference): Promise<Reference | null> => {
    const entry = matchProvider(await loadIndex(), offer);
    return entry ? matchModels(await loadShard(entry), offer) : null;
  };
}

let sharedCatalog: ReturnType<typeof createSharedModelCatalog> | undefined;
export function loadSharedOfferModels(offer: OfferReference): Promise<Reference | null> {
  sharedCatalog ??= createSharedModelCatalog((...args) => fetch(...args));
  return sharedCatalog(offer);
}
