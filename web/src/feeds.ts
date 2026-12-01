import type { CatalogDirectory } from "./catalog/model";
import type { SearchRow } from "./catalog/search";
import type { Offer } from "./catalog/offers";
import type { CatalogPage } from "./routes";
import type { VpsData } from "./vps/model";

declare global {
  var __DATA_VERSION__: string | undefined;
}

export const dataVersion = globalThis.__DATA_VERSION__ || "dev";

export interface VpsDirectory {
  schema_version?: number;
  sample?: boolean | string;
  updated_at_beijing?: string;
  scanned_at_beijing?: VpsData["scanned_at_beijing"];
  platforms: { name: string; slug: string; count: number }[];
  sections: { free: number; stock: number; official: number; leads: number };
}

export type VpsBody = Pick<VpsData, "free_vps" | "stock" | "black_friday">;

const jsonCache = new Map<string, Promise<unknown>>();

function pageUrl(file: string): string {
  const base = typeof window !== "undefined" && window.location?.href
    ? window.location.href
    : "http://localhost/provider/";
  const url = new URL(file, base);
  url.searchParams.set("v", dataVersion);
  return url.href;
}

function cachedJson<T>(file: string, decode: (value: unknown) => T): Promise<T> {
  const url = pageUrl(file);
  const cached = jsonCache.get(url);
  if (cached) return cached as Promise<T>;
  const pending = fetch(url).then((response) => {
    if (!response.ok) throw new Error("Could not load site data");
    return response.json() as Promise<unknown>;
  }).then(decode).catch((error: unknown) => {
    jsonCache.delete(url);
    throw error;
  });
  jsonCache.set(url, pending);
  return pending;
}

const readJson = (file: string) => cachedJson(file, (value) => value);

function isOffer(value: unknown): value is Offer & { id: string } {
  return value !== null && typeof value === "object" && "id" in value && typeof value.id === "string";
}

function asOffers(value: unknown): Offer[] {
  if (!Array.isArray(value) || !value.every(isOffer)) throw new Error("Expected a catalog list");
  return value;
}

function topicFile(section: CatalogPage, file: string): string {
  return "../data/" + section + "/" + file;
}

export function seedCatalog(section: CatalogPage, directory: CatalogDirectory, firstPage: Offer[] | undefined) {
  jsonCache.set(pageUrl(topicFile(section, "directory.json")), Promise.resolve(directory));
  if (firstPage && directory.pages > 0) {
    jsonCache.set(pageUrl(topicFile(section, "pages/0.json")), Promise.resolve(firstPage));
  }
}

export function loadDirectory(section: CatalogPage): Promise<CatalogDirectory> {
  return cachedJson(topicFile(section, "directory.json"), (value) => {
    if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("Expected a directory");
    const directory = value as CatalogDirectory;
    if (!Array.isArray(directory.platforms)) throw new Error("Expected a directory");
    return directory;
  });
}

export function loadOfferPage(section: CatalogPage, index: number): Promise<Offer[]> {
  return cachedJson(topicFile(section, "pages/" + index + ".json"), asOffers);
}

export function loadPlatformOffers(section: CatalogPage, slug: string): Promise<Offer[]> {
  return cachedJson(topicFile(section, "platforms/" + encodeURIComponent(slug) + ".json"), asOffers);
}

export function loadSearchIndex(section: CatalogPage): Promise<SearchRow[]> {
  return cachedJson(topicFile(section, "search-offers.json"), (value) => {
    if (!Array.isArray(value) || !value.every((row) => typeof row?.slug === "string" && isOffer(row.offer))) {
      throw new Error("Expected a search index");
    }
    return value as SearchRow[];
  });
}

export function loadDetail(section: CatalogPage, id: string): Promise<Offer> {
  return cachedJson(topicFile(section, "items/" + encodeURIComponent(id) + ".json"), (value) => {
    if (!isOffer(value) || value.id !== id) throw new Error("Expected an offer");
    return value;
  });
}

export function loadVpsDirectory(): Promise<VpsDirectory> {
  return readJson("../data/vps/directory.json").then((value) => {
    if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("Expected a VPS directory");
    const directory = value as VpsDirectory;
    if (!Array.isArray(directory.platforms)) throw new Error("Expected a VPS directory");
    return directory;
  });
}

export function loadVpsSections(): Promise<VpsBody> {
  return Promise.all([
    readJson("../data/vps/sections/free.json"),
    readJson("../data/vps/sections/stock.json"),
    readJson("../data/vps/sections/bf.json"),
  ]).then(([free, stock, sale]) => {
    if (!Array.isArray(free)) throw new Error("Expected free VPS offers");
    if (!stock || typeof stock !== "object" || Array.isArray(stock)) throw new Error("Expected VPS stock");
    if (!sale || typeof sale !== "object" || Array.isArray(sale)) throw new Error("Expected VPS sales");
    const stockRow = stock as NonNullable<VpsData["stock"]>;
    const saleRow = sale as NonNullable<VpsData["black_friday"]>;
    return {
      free_vps: free as NonNullable<VpsData["free_vps"]>,
      stock: { source_notes: stockRow.source_notes ?? [], providers: stockRow.providers ?? [] },
      black_friday: {
        date_note: saleRow.date_note ?? "",
        official: saleRow.official ?? [],
        leads: saleRow.leads ?? [],
      },
    };
  });
}

export function loadVpsPlatform(slug: string): Promise<VpsBody> {
  return readJson("../data/vps/platforms/" + slug + ".json").then((value) => {
    if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("Expected a VPS platform");
    return value as VpsBody;
  });
}

export function vpsDataFrom(directory: VpsDirectory, body: VpsBody): VpsData {
  return {
    schema_version: directory.schema_version,
    sample: directory.sample,
    updated_at_beijing: directory.updated_at_beijing,
    scanned_at_beijing: directory.scanned_at_beijing,
    free_vps: body.free_vps,
    stock: body.stock,
    black_friday: body.black_friday,
  };
}
