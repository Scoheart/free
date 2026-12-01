import type { CatalogKind } from "./catalog/platforms";

export type CatalogPage = "provider" | "agent" | "compute";
export type Section = CatalogPage | "vps";
export type Page = Section | "home";

type Platform = { slug: string };
interface CatalogGroups {
  providers: readonly Platform[];
  agents: readonly Platform[];
  compute?: readonly Platform[];
}

export const catalogPages: readonly CatalogPage[] = ["provider", "agent", "compute"];

export const sectionTitles: Record<Section, string> = { provider: "模型", agent: "Agent", compute: "算力", vps: "VPS" };

export function sectionFromPath(pathname: string): { base: string; page: Section } | undefined {
  const match = /^(.*\/)(provider|agent|compute|vps)(?:\/(?:index\.html)?)?$/.exec(pathname);
  if (match) return { base: match[1], page: match[2] as Section };
}


export interface RouteHash {
  page: Section | "";
  slug: string;
}

export function kindFor(page: CatalogPage): CatalogKind {
  if (page === "agent") return "agents";
  if (page === "compute") return "compute";
  return "providers";
}

export function parseRouteHash(hash: string): RouteHash {
  const text = hash.replace(/^#/, "");
  let raw = text;
  try {
    raw = decodeURIComponent(text);
  } catch {
    // A malformed escape should behave like an unknown platform.
  }
  raw = raw.trim().replace(/^\/+|\/+$/g, "");
  const match = raw.match(/^(providers|agents|provider|agent|compute|vps)(?:\/(.*))?$/);
  if (!match) return { page: "", slug: raw };
  const key = match[1];
  const page = key === "agent" || key === "agents" ? "agent"
    : key === "vps" ? "vps"
    : key === "compute" ? "compute"
    : "provider";
  return { page, slug: (match[2] ?? "").replace(/^\/+|\/+$/g, "") };
}

export function sectionUrl(page: Section, slug: string, from: Page): string {
  const prefix = from === "home" ? "" : "../";
  return prefix + page + "/" + (slug ? "#" + encodeURIComponent(slug) : "");
}

function groupsOf(catalog: CatalogGroups, page: CatalogPage): readonly Platform[] {
  if (page === "agent") return catalog.agents;
  if (page === "compute") return catalog.compute ?? [];
  return catalog.providers;
}

function hasPlatform(groups: readonly Platform[], slug: string): boolean {
  return groups.some((group) => group.slug === slug);
}

export function resolvePageForSlug(slug: string, catalog: CatalogGroups): CatalogPage | "" {
  if (!slug) return "";
  for (const page of catalogPages) {
    if (hasPlatform(groupsOf(catalog, page), slug)) return page;
  }
  return "";
}

export function decideRoute(parsed: RouteHash, catalog: CatalogGroups): { page: Section | ""; slug: string } {
  const { page, slug } = parsed;
  if (page === "vps") return { page, slug };
  if (page !== "provider" && page !== "agent" && page !== "compute") {
    return { page: resolvePageForSlug(slug, catalog), slug };
  }
  const belongsHere = !slug || hasPlatform(groupsOf(catalog, page), slug);
  if (slug && !belongsHere) {
    const owner = resolvePageForSlug(slug, catalog);
    if (owner) return { page: owner, slug };
  }
  return { page, slug };
}

export function routeOnPage(parsed: RouteHash, page: CatalogPage, catalog: CatalogGroups): { redirect: Section | ""; slug: string } {
  const decided = decideRoute(parsed, catalog);
  if (decided.page === "vps") return { redirect: "vps", slug: decided.slug };
  const local = hasPlatform(groupsOf(catalog, page), parsed.slug);
  const otherPage = parsed.page === "provider" || parsed.page === "agent" || parsed.page === "compute" ? parsed.page : "";
  const elsewhereHas = otherPage !== "" && otherPage !== page && hasPlatform(groupsOf(catalog, otherPage), parsed.slug);
  if (decided.page && decided.page !== page && (!local || elsewhereHas)) {
    return { redirect: decided.page, slug: decided.slug };
  }
  return { redirect: "", slug: local ? parsed.slug : "" };
}
