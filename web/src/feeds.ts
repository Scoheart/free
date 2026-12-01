import type { Offer } from "./catalog/offers";
import type { CatalogPage } from "./routes";
import type { VpsData } from "./vps/model";

const details = new Map<string, Promise<Offer>>();
const lists = new Map<CatalogPage, Promise<Offer[]>>();

function pageUrl(file: string): string {
  return new URL(file, window.location.href).href;
}

async function readJson(file: string): Promise<unknown> {
  const response = await fetch(pageUrl(file), { cache: "no-cache" });
  if (!response.ok) throw new Error("Could not load site data");
  return response.json();
}

export function loadItems(section: CatalogPage): Promise<Offer[]> {
  let pending = lists.get(section);
  if (!pending) {
    pending = readJson("../data/" + section + "/list.json").then((value) => {
      if (!Array.isArray(value)) throw new Error("Expected a catalog list");
      return (value as Offer[]).filter((item) => item?.section === section);
    }).catch((error) => {
      lists.delete(section);
      throw error;
    });
    lists.set(section, pending);
  }
  return pending;
}

export function loadDetail(section: CatalogPage, id: string): Promise<Offer> {
  const key = section + "\0" + id;
  const existing = details.get(key);
  if (existing) return existing;
  const pending = readJson("../data/" + section + "/items/" + encodeURIComponent(id) + ".json").then((value) => {
    if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("Expected an offer");
    return value as Offer;
  }).catch((error) => {
    details.delete(key);
    throw error;
  });
  details.set(key, pending);
  return pending;
}

export async function loadVps(): Promise<VpsData> {
  const value = await readJson("../data/vps/list.json");
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("Expected a VPS object");
  return value as VpsData;
}
