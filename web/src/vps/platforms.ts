import { asList, normalize, textOf } from "../shared/text";
import { parseRouteHash, type CatalogPage } from "../routes";
import type { FreeOffer, Lead, OfficialSale, Vendor, VpsData } from "./model";

export interface VpsPlatform {
  name: string;
  slug: string;
  count: number;
}

export interface VpsView {
  filtering: boolean;
  platform?: VpsPlatform;
  free: readonly (FreeOffer | null)[];
  vendors: readonly (Vendor | null)[];
  notes: string[];
  official: readonly (OfficialSale | null)[];
  leads: readonly (Lead | null)[];
  dateNote: string;
  hasMatch: boolean;
}

const sectionSlugs = new Set(["free", "stock", "bf"]);

/** Same slug rules as the model and agent platform chips. */
export function slugifyPlatform(name: string): string {
  return name.trim().toLowerCase().replace(/\s+/g, "-")
    .replace(/[^a-z0-9\u3400-\u9fff-]+/g, "-").replace(/-+/g, "-").replace(/^-|-$/g, "") || "platform";
}

function sameName(left: string, right: string): boolean {
  return normalize(left) === normalize(right);
}

function mentions(haystack: string, name: string): boolean {
  const needle = normalize(name);
  if (!needle) return false;
  const hay = normalize(haystack);
  if (/[\u3400-\u9fff]/.test(needle)) return hay.includes(needle);
  const escaped = needle.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp("(?:^|[^a-z0-9])" + escaped + "(?:[^a-z0-9]|$)").test(hay);
}

function leadText(lead: Lead | null | undefined): string {
  return [lead?.source, lead?.note, lead?.label, lead?.url].map(textOf).filter(Boolean).join("\n");
}

function remember(rows: { name: string; count: number }[], raw: unknown) {
  const name = textOf(raw);
  if (!name) return;
  const found = rows.find((row) => sameName(row.name, name));
  if (found) found.count += 1;
  else rows.push({ name, count: 1 });
}

export function listVpsPlatforms(data: VpsData): VpsPlatform[] {
  const rows: { name: string; count: number }[] = [];
  for (const offer of asList(data.free_vps)) remember(rows, offer?.provider);
  for (const vendor of asList(data.stock?.providers)) remember(rows, vendor?.name);
  for (const sale of asList(data.black_friday?.official)) remember(rows, sale?.provider);
  const leads = asList(data.black_friday?.leads);
  for (const row of rows) {
    for (const lead of leads) {
      if (mentions(leadText(lead), row.name)) row.count += 1;
    }
  }

  const used = new Set<string>();
  const platforms = rows.map((row) => {
    const base = slugifyPlatform(row.name);
    let slug = base;
    let index = 2;
    while (sectionSlugs.has(slug) || used.has(slug)) slug = base + "-" + index++;
    used.add(slug);
    return { name: row.name, slug, count: row.count };
  });
  platforms.sort((left, right) => left.name.localeCompare(right.name, "zh-CN", { sensitivity: "base", numeric: true }));
  return platforms;
}

export function findVpsPlatform(platforms: readonly VpsPlatform[], slug: string): VpsPlatform | undefined {
  const wanted = slug.trim().toLowerCase();
  if (!wanted) return undefined;
  return platforms.find((platform) => platform.slug.toLowerCase() === wanted);
}

function filterVps(data: VpsData, platform: VpsPlatform | undefined, filtering: boolean): VpsView {
  const name = platform?.name ?? "";
  const free = asList(data.free_vps);
  const vendors = asList(data.stock?.providers);
  const official = asList(data.black_friday?.official);
  const leadList = asList(data.black_friday?.leads);
  const noteList = asList(data.stock?.source_notes).map(textOf).filter(Boolean);
  const dateAll = textOf(data.black_friday?.date_note);
  const picked = {
    free: filtering ? free.filter((offer) => sameName(textOf(offer?.provider), name)) : free,
    vendors: filtering ? vendors.filter((vendor) => sameName(textOf(vendor?.name), name)) : vendors,
    official: filtering ? official.filter((sale) => sameName(textOf(sale?.provider), name)) : official,
    leads: filtering ? leadList.filter((lead) => mentions(leadText(lead), name)) : leadList,
    notes: filtering ? noteList.filter((note) => mentions(note, name)) : noteList,
    dateNote: !filtering || mentions(dateAll, name) ? dateAll : "",
  };
  const hasMatch = !filtering || picked.free.length + picked.vendors.length + picked.official.length + picked.leads.length > 0;
  return { filtering, platform, ...picked, hasMatch };
}

export function viewVps(data: VpsData, slug = ""): VpsView {
  const platform = findVpsPlatform(listVpsPlatforms(data), slug);
  return filterVps(data, platform, Boolean(slug.trim()));
}

/** Filter a platform shard without recomputing slugs from that shard alone. */
export function viewVpsPlatform(data: VpsData, platform: VpsPlatform): VpsView {
  return filterVps(data, platform, true);
}

export type VpsHash =
  | { type: "redirect"; page: CatalogPage; slug: string }
  | { type: "section"; id: "free" | "stock" | "bf" }
  | { type: "platform"; slug: string };

export function interpretVpsHash(hash: string): VpsHash {
  const route = parseRouteHash(hash);
  if (route.page === "agent" || route.page === "provider" || route.page === "compute") {
    return { type: "redirect", page: route.page, slug: route.slug };
  }
  const slug = route.page === "vps" || route.page === "" ? route.slug : "";
  if (slug === "free" || slug === "stock" || slug === "bf") return { type: "section", id: slug };
  return { type: "platform", slug };
}
