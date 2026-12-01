import type { Offer } from "./catalog/offers";
import type { CatalogPage } from "./routes";
import type { VpsData } from "./vps/model";

const details = new Map<string, Promise<Offer>>();

function pageUrl(file: string): string {
  return new URL(file, window.location.href).href;
}

async function readJson(file: string): Promise<unknown> {
  const response = await fetch(pageUrl(file), { cache: "no-cache" });
  if (!response.ok) throw new Error("Could not load site data");
  return response.json();
}

let listRequest: Promise<Offer[]> | undefined;

export function loadList(): Promise<Offer[]> {
  listRequest ??= readJson("../catalog/list.json").then((value) => {
    if (!Array.isArray(value)) throw new Error("Expected a catalog list");
    return value;
  }).catch((error) => {
    listRequest = undefined;
    throw error;
  });
  return listRequest;
}

function sectionOf(item: Offer): CatalogPage {
  if (item.section === "agent" || item.section === "provider") return item.section;
  const category = String(item.category || item.kind || "").toLowerCase();
  return category === "agent" || category === "agents" ? "agent" : "provider";
}

export async function loadItems(section: CatalogPage): Promise<Offer[]> {
  const items = await loadList();
  return items.filter((item) => sectionOf(item) === section);
}

export function loadDetail(id: string): Promise<Offer> {
  const existing = details.get(id);
  if (existing) return existing;
  const pending = readJson("../catalog/items/" + encodeURIComponent(id) + ".json").then((value) => {
    if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("Expected an offer");
    return value as Offer;
  }).catch((error) => {
    details.delete(id);
    throw error;
  });
  details.set(id, pending);
  return pending;
}

export async function loadVps(): Promise<VpsData> {
  const value = await readJson("../vps/index.json");
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("Expected a VPS object");
  return value as VpsData;
}
