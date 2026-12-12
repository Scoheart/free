import type { Offer } from "./offers";

export const sharedModelProvidersUrl = "https://raw.githubusercontent.com/Scoheart/ai-registry/main/dist/models/model-providers.json";
export const editSharedModelProvidersUrl = "https://github.com/Scoheart/ai-registry/edit/main/data/models/overlay-providers.json";

type CatalogRecord = Record<string, unknown>;
type OfferReference = Pick<Offer, "platform" | "providers" | "model" | "models" | "provider_id" | "model_ids">;

function isRecord(value: unknown): value is CatalogRecord {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function key(value: string) {
  return value.normalize("NFKC").trim().replace(/\s+/g, " ").toLowerCase();
}

export function findSharedOfferModels(catalog: CatalogRecord, offer: OfferReference) {
  const names = [offer.platform, ...(Array.isArray(offer.providers) ? offer.providers.map((provider) => provider?.name) : [])];
  const target = new Set(names.filter((name): name is string => typeof name === "string" && Boolean(name.trim())).map(key));
  const providers = Object.entries(catalog).flatMap(([id, provider]) => {
    if (!isRecord(provider) || typeof provider.name !== "string" || !isRecord(provider.models)) return [];
    const aliases: unknown[] = [
      ...(Array.isArray(provider.aliases) ? provider.aliases : []),
      ...(Array.isArray(provider.search_names) ? provider.search_names : []),
    ];
    const matched = offer.provider_id
      ? id === offer.provider_id
      : [id, provider.name, ...aliases].some((name) => typeof name === "string" && target.has(key(name)));
    return matched ? [{ id, name: provider.name, models: provider.models }] : [];
  });
  if (providers.length !== 1) return null;

  const provider = providers[0];
  const ids = new Set([
    ...(Array.isArray(offer.model_ids) ? offer.model_ids : []),
    ...(Array.isArray(offer.models) ? offer.models.map((model) => model?.name) : []),
    offer.model,
  ].filter((id): id is string => typeof id === "string" && Boolean(id.trim())).map((id) => id.trim()));
  return {
    id: provider.id,
    name: provider.name,
    models: [...ids].flatMap((id) => {
      const model = Object.hasOwn(provider.models, id) ? provider.models[id] : undefined;
      return isRecord(model) && typeof model.name === "string" ? [{ id, name: model.name }] : [];
    }),
  };
}

async function downloadCatalog(fetcher: typeof fetch): Promise<CatalogRecord> {
  const response = await fetcher(sharedModelProvidersUrl, {
    credentials: "omit", redirect: "error", signal: AbortSignal.timeout(15_000),
  });
  if (!response.ok) throw new Error("The shared model catalog is unavailable.");
  const value: unknown = await response.json();
  if (!isRecord(value) || !Object.keys(value).length) throw new Error("The shared model catalog is invalid.");
  return value;
}

let cached: { expires: number; result: Promise<CatalogRecord> } | undefined;

export function loadSharedModelProviders(fetcher?: typeof fetch) {
  if (fetcher) return downloadCatalog(fetcher);
  const now = Date.now();
  if (cached && now < cached.expires) return cached.result;
  const request = downloadCatalog(fetch).catch((error: unknown) => {
    if (cached?.result === request) cached = undefined;
    throw error;
  });
  cached = { expires: now + 60_000, result: request };
  return request;
}
