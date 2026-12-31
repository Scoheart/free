// Turn each topic's generated list into the files the browser actually fetches.
// list.json stays as the full slim index for checks. Pages, platform files,
// directory.json, and search.json are derived from it.
import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import {
  buildGroups, offerSearchText, offersByDeadline, offersPerBatch,
} from "../web/src/catalog/model";
import { autoClaimView, summaryStatus, type Offer } from "../web/src/catalog/offers";
import type { SearchRow } from "../web/src/catalog/search";
import type { VpsData } from "../web/src/vps/model";
import { listVpsPlatforms, viewVps } from "../web/src/vps/platforms";

const TOPICS = ["provider", "agent", "compute"] as const;

function writeJson(file: string, value: unknown) {
  writeFileSync(file, JSON.stringify(value) + "\n");
}

function resetJsonDir(dir: string) {
  mkdirSync(dir, { recursive: true });
  for (const name of readdirSync(dir)) {
    if (name.endsWith(".json")) rmSync(join(dir, name));
  }
}

function safeSlug(slug: string, label: string): string {
  if (!slug || slug.includes("/") || slug.includes("\\") || slug.includes("..")) {
    throw new Error("Unsafe shard slug for " + label + ": " + JSON.stringify(slug));
  }
  return slug;
}

export function buildCatalogShards(root: string, now: number) {
  for (const topic of TOPICS) {
    const list = JSON.parse(readFileSync(join(root, "data", topic, "list.json"), "utf8")) as Offer[];
    const groups = buildGroups(list, now);
    const ordered = offersByDeadline(groups);
    const slugByName = new Map(groups.map((group) => [group.name, group.slug]));
    const directory = {
      count: ordered.length,
      pages: Math.ceil(ordered.length / offersPerBatch),
      platforms: groups.map((group) => ({
        name: group.name,
        slug: group.slug,
        count: group.offers.length,
        status: topic === "compute" ? summaryStatus(group.offers) : summaryStatus(group.offers) || undefined,
      })),
    };
    const topicDir = join(root, "data", topic);
    writeJson(join(topicDir, "directory.json"), directory);

    const pagesDir = join(topicDir, "pages");
    resetJsonDir(pagesDir);
    for (let index = 0; index < directory.pages; index += 1) {
      const slice = ordered.slice(index * offersPerBatch, (index + 1) * offersPerBatch).map((entry) => entry.offer);
      writeJson(join(pagesDir, index + ".json"), slice);
    }

    const platformsDir = join(topicDir, "platforms");
    resetJsonDir(platformsDir);
    for (const group of groups) {
      writeJson(join(platformsDir, safeSlug(group.slug, topic) + ".json"), group.offers);
    }

    const search: SearchRow[] = ordered.map(({ offer, platform }) => {
      const slug = slugByName.get(platform);
      if (!offer.id || !slug) throw new Error("Cannot index " + topic + " offer " + (offer.id || platform));
      return { slug, offer };
    });
    writeJson(join(topicDir, "search-offers.json"), search);
    // Keep the original format available to tabs opened before a deployment.
    writeJson(join(topicDir, "search.json"), search.map(({ slug, offer }, rank) => ({
      id: offer.id,
      slug,
      rank,
      status: autoClaimView(offer)?.kind ?? "",
      text: offerSearchText(offer),
    })));
  }
}

export function buildVpsShards(root: string) {
  const list = JSON.parse(readFileSync(join(root, "data", "vps", "list.json"), "utf8")) as VpsData;
  const platforms = listVpsPlatforms(list);
  const directory = {
    schema_version: list.schema_version ?? 1,
    sample: list.sample ?? false,
    updated_at_beijing: list.updated_at_beijing ?? "",
    scanned_at_beijing: list.scanned_at_beijing ?? {},
    platforms: platforms.map((platform) => ({
      name: platform.name,
      slug: platform.slug,
      count: platform.count,
    })),
    sections: {
      free: list.free_vps?.length ?? 0,
      stock: list.stock?.providers?.length ?? 0,
      official: list.black_friday?.official?.length ?? 0,
      leads: list.black_friday?.leads?.length ?? 0,
    },
  };
  const dir = join(root, "data", "vps");
  writeJson(join(dir, "directory.json"), directory);

  const sectionsDir = join(dir, "sections");
  resetJsonDir(sectionsDir);
  writeJson(join(sectionsDir, "free.json"), list.free_vps ?? []);
  writeJson(join(sectionsDir, "stock.json"), {
    source_notes: list.stock?.source_notes ?? [],
    providers: list.stock?.providers ?? [],
  });
  writeJson(join(sectionsDir, "bf.json"), {
    date_note: list.black_friday?.date_note ?? "",
    official: list.black_friday?.official ?? [],
    leads: list.black_friday?.leads ?? [],
  });

  const platformsDir = join(dir, "platforms");
  resetJsonDir(platformsDir);
  for (const platform of platforms) {
    const view = viewVps(list, platform.slug);
    writeJson(join(platformsDir, safeSlug(platform.slug, "vps") + ".json"), {
      free_vps: view.free,
      stock: { source_notes: view.notes, providers: view.vendors },
      black_friday: { date_note: view.dateNote, official: view.official, leads: view.leads },
    });
  }
}

export function buildShards(root: string, now: number) {
  buildCatalogShards(root, now);
  buildVpsShards(root);
}

const invoked = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (invoked) {
  const root = process.argv[2];
  const now = Number(process.argv[3]);
  if (!root || !Number.isFinite(now)) throw new Error("usage: build-shards.ts <root> <now>");
  buildShards(root, now);
}
