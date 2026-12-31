import { createHash } from "node:crypto";
import {validQuota} from "./free-quota.mjs";
import { cp, mkdir, readFile, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";

const topics = ["models", "mcps", "agents"];

async function download(url) {
  const response = await fetch(url, { redirect: "error", signal: AbortSignal.timeout(30000) });
  if (!response.ok) throw new Error(`Registry HTTP ${response.status} for ${url}`);
  return Buffer.from(await response.arrayBuffer());
}

// Pin all six reads to one revision, even if the publishing workflow runs during the build.
async function source(root) {

  const { AI_REGISTRY_DIST: local, AI_REGISTRY_REF: ref } = process.env;
  if (local && ref) throw new Error("Select one Registry source");
  if (local) return {read:path=>readFile(resolve(local,path)), base:"/data/registry/"};
  const revision = ref || JSON.parse((await download("https://api.github.com/repos/Scoheart/ai-registry/commits/main")).toString()).sha;
  if (!/^[a-f0-9]{40}$/.test(revision)) throw new Error("Expected a full AI Registry commit SHA");
  console.log("AI Registry", revision);
  const url = `https://raw.githubusercontent.com/Scoheart/ai-registry/${revision}/dist/`;
  return {read:path=>download(url+path),base:url+"models/"};
}

export async function readRegistryOffers(read) {
  const feeds = await Promise.all(topics.map(async topic => {
    const path = topic + "/offers.json";
    const [bytes, checksum] = await Promise.all([read(path), read(path + ".sha256")]);
    if (createHash("sha256").update(bytes).digest("hex") !== checksum.toString().trim()) {
      throw new Error("Registry checksum mismatch for " + topic);
    }
    const items = JSON.parse(bytes.toString());
    if (!Array.isArray(items) || !items.length) throw new Error("Empty or invalid Registry feed for " + topic);
    return { topic, items };
  }));
  const seen = new Set();
  const pages = { provider: [], agent: [] };
  for (const { topic, items } of feeds) {
    for (const item of items) {
      const section = topic === "mcps" ? item?.section : topic === "models" ? "provider" : "agent";
      const id = item?.id;
      if (typeof id !== "string" || !/^[A-Za-z0-9][A-Za-z0-9._-]{0,180}$/.test(id) || id.includes("..")
          || !["provider", "agent"].includes(section) || (item.section !== undefined && item.section !== section)) {
        throw new Error("Invalid Registry offer in " + topic);
      }
      if(!validQuota(item.free_quota))throw new Error("Invalid Registry quota for "+id);
      if (seen.has(id)) throw new Error("Duplicate offer ID " + id);
      seen.add(id);
      pages[section].push(item);
    }
  }
  return pages;
}

// Build inside a fresh directory. The tracked GitHub Pages mirrors are never inputs.
export async function prepareData(root, destination) {
  const {read,base} = await source(root);
  const pages = await readRegistryOffers(read);
  if(process.env.AI_REGISTRY_DIST){
    for(const file of ["index.json","index.json.sha256","providers"])await cp(join(process.env.AI_REGISTRY_DIST,"models",file),join(destination,"data/registry",file),{recursive:true});
  }
  for (const [section, items] of Object.entries(pages)) {
    const dir = join(destination, "data", section, "items");
    await mkdir(dir, { recursive: true });
    for (const item of items) {
      await writeFile(join(dir, item.id + ".json"), JSON.stringify(item, null, 2) + "\n", { flag: "wx" });
    }
  }
  for (const topic of ["compute", "vps"]) {
    await cp(join(root, "data", topic), join(destination, "data", topic), { recursive: true });
  }
  return base;
}
