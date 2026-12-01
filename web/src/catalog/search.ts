import { normalize } from "../shared/text";
import { offerSearchText, type DirectoryPlatform } from "./model";
import { isExpired, isSuperseded, summaryStatus, type Offer } from "./offers";

export interface SearchRow {
  slug: string;
  offer: Offer;
}

export type SearchIndex = readonly (SearchRow & { text: string })[];

export function indexSearch(rows: readonly SearchRow[], now: number): SearchIndex {
  return rows
    .filter(({ offer }) => !isExpired(offer, now) && !isSuperseded(offer))
    .map((row) => ({ ...row, text: offerSearchText(row.offer) }));
}

export function searchCatalog(platforms: readonly DirectoryPlatform[], index: SearchIndex, query: string) {
  const nameMatches = new Set(platforms.filter(({ name }) => normalize(name).includes(query)).map(({ slug }) => slug));
  const rows: SearchRow[] = [];
  const byPlatform = new Map<string, Offer[]>();
  for (const row of index) {
    if (!nameMatches.has(row.slug) && !row.text.includes(query)) continue;
    rows.push(row);
    const offers = byPlatform.get(row.slug);
    if (offers) offers.push(row.offer);
    else byPlatform.set(row.slug, [row.offer]);
  }
  const groups = platforms.flatMap((platform) => {
    const offers = byPlatform.get(platform.slug);
    return offers ? [{ ...platform, count: offers.length, status: summaryStatus(offers) }] : [];
  });
  return { rows, byPlatform, groups };
}
