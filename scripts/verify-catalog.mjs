// Check each topic index: the list parses, stays under 1MB, and detail files exist.
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { mkdtempSync, mkdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { assembleVps, repoRoot, TOPICS, writeTopic } from "./data-index.mjs";

const LIST_BUDGET = 1_000_000;
const FIRST_LOAD_BUDGET = 50_000;
const PAGE_SIZE = 30;

function fail(message) {
  throw new Error(message);
}

export function verifyTopic(directory, topic) {
  const listFile = join(directory, "list.json");
  const expiredFile = join(directory, "expired.json");
  const itemsDir = join(directory, "items");
  if (!existsSync(listFile)) fail("Missing " + listFile);
  if (!existsSync(expiredFile)) fail("Missing " + expiredFile);
  if (!existsSync(itemsDir)) fail("Missing " + itemsDir);

  const listBytes = statSync(listFile).size;
  if (listBytes >= LIST_BUDGET) fail(topic + " list.json is " + listBytes + " bytes; it must stay under 1MB");

  const list = JSON.parse(readFileSync(listFile, "utf8"));
  const expired = JSON.parse(readFileSync(expiredFile, "utf8"));
  if (!Array.isArray(list)) fail(topic + " list.json must be an array");
  if (!Array.isArray(expired)) fail(topic + " expired.json must be an array");

  const seen = new Set();
  for (const row of list) {
    if (!row || typeof row.id !== "string") fail(topic + " list row is missing an id");
    if (seen.has(row.id)) fail("Duplicate " + topic + " list id " + row.id);
    seen.add(row.id);
    if ("claim_guide" in row || "claim_steps" in row) fail(topic + " list row " + row.id + " still carries a claim guide");
    if (row.expired === true || row.is_expired === true || row.superseded === true || row.is_superseded === true) {
      fail("Archived offer " + row.id + " is in the " + topic + " list");
    }
    if (row.section !== topic) fail(topic + " list row " + row.id + " has section " + row.section);
  }
  for (const row of expired) {
    if (!row || typeof row.id !== "string") fail(topic + " archived row is missing an id");
    if (seen.has(row.id)) fail("Archived id " + row.id + " is also in the " + topic + " list");
    if ("claim_guide" in row || "claim_steps" in row) fail(topic + " archived row " + row.id + " still carries a claim guide");
    if (row.section !== topic) fail(topic + " archived row " + row.id + " has section " + row.section);
  }

  const files = new Set(readdirSync(itemsDir).filter((name) => name.endsWith(".json")));
  const sample = [];
  for (const row of list.concat(expired)) {
    const name = row.id + ".json";
    if (!files.has(name)) fail("Missing detail file for " + topic + "/" + row.id);
    if (sample.length < 8 || (row.has_guide && sample.length < 12)) sample.push(row);
  }
  if (files.size !== list.length + expired.length) {
    fail(topic + " has " + files.size + " detail files for " + (list.length + expired.length) + " index rows");
  }

  let guided = 0;
  for (const row of sample) {
    const detail = JSON.parse(readFileSync(join(itemsDir, row.id + ".json"), "utf8"));
    if (!detail || detail.id !== row.id) fail("Detail file for " + row.id + " does not match its id");
    if (statSync(join(itemsDir, row.id + ".json")).size >= LIST_BUDGET) fail("Detail file for " + row.id + " is over 1MB");
    if (row.has_guide) {
      const guide = detail.claim_guide ?? detail.claim_steps;
      const present = Array.isArray(guide) ? guide.length > 0 : typeof guide === "string" && guide.trim() !== "";
      if (!present) fail("Detail file for " + row.id + " is missing the claim guide the list points at");
      guided += 1;
    }
  }
  const expectsGuide = list.concat(expired).some((row) => row.has_guide);
  if (expectsGuide && !guided) fail(topic + " sample did not include a detail file with a claim guide");
  if (statSync(expiredFile).size >= LIST_BUDGET) fail(topic + " expired.json is over 1MB");

  return { listBytes, active: list.length, archived: expired.length, details: files.size };
}

function verifyShards(directory, topic, list) {
  const dirFile = join(directory, "directory.json");
  const searchFile = join(directory, "search-offers.json");
  if (!existsSync(dirFile)) fail("Missing " + dirFile);
  if (!existsSync(searchFile)) fail("Missing " + searchFile);
  const directoryBytes = statSync(dirFile).size;
  if (directoryBytes >= FIRST_LOAD_BUDGET) {
    fail(topic + " directory.json is " + directoryBytes + " bytes; first load must stay under 50KB");
  }
  const dir = JSON.parse(readFileSync(dirFile, "utf8"));
  if (!dir || !Array.isArray(dir.platforms) || dir.count !== list.length) {
    fail(topic + " directory does not match list.json");
  }
  const counted = dir.platforms.reduce((sum, platform) => sum + platform.count, 0);
  if (counted !== list.length || dir.pages !== Math.ceil(list.length / PAGE_SIZE)) {
    fail(topic + " directory pages or platform counts do not match the list");
  }

  const seen = [];
  let firstPageBytes = 0;
  for (let index = 0; index < dir.pages; index += 1) {
    const file = join(directory, "pages", String(index) + ".json");
    if (!existsSync(file)) fail("Missing " + file);
    if (index === 0) firstPageBytes = statSync(file).size;
    const page = JSON.parse(readFileSync(file, "utf8"));
    if (!Array.isArray(page) || page.length > PAGE_SIZE) fail(topic + " page " + index + " is the wrong size");
    if (index < dir.pages - 1 && page.length !== PAGE_SIZE) fail(topic + " page " + index + " is short");
    for (const row of page) {
      if (!row || typeof row.id !== "string") fail(topic + " page row is missing an id");
      seen.push(row.id);
    }
  }
  const listIds = new Set(list.map((row) => row.id));
  if (seen.length !== list.length || new Set(seen).size !== list.length || seen.some((id) => !listIds.has(id))) {
    fail(topic + " pages do not cover list.json");
  }

  const platformIds = [];
  const slugs = new Map();
  for (const platform of dir.platforms) {
    if (!platform.slug || platform.slug.includes("/") || platform.slug.includes("..")) {
      fail(topic + " platform slug is unsafe: " + platform.slug);
    }
    const file = join(directory, "platforms", platform.slug + ".json");
    if (!existsSync(file)) fail("Missing " + file);
    const rows = JSON.parse(readFileSync(file, "utf8"));
    if (!Array.isArray(rows) || rows.length !== platform.count) {
      fail(topic + " platform " + platform.slug + " does not match its directory count");
    }
    for (const row of rows) {
      platformIds.push(row.id);
      slugs.set(row.id, platform.slug);
    }
  }
  if (platformIds.length !== list.length || platformIds.some((id) => !listIds.has(id)) || new Set(platformIds).size !== list.length) {
    fail(topic + " platform files do not partition the list");
  }

  const search = JSON.parse(readFileSync(searchFile, "utf8"));
  if (!Array.isArray(search) || search.length !== list.length) fail(topic + " search index does not cover the list");
  const byId = new Map(list.map((offer) => [offer.id, offer]));
  for (const [rank, row] of search.entries()) {
    const id = seen[rank];
    if (row?.offer?.id !== id || row.slug !== slugs.get(id) ||
      JSON.stringify(row.offer) !== JSON.stringify(byId.get(id))) {
      fail(topic + " search index does not match its timeline or platform");
    }
  }
  const legacy = JSON.parse(readFileSync(join(directory, "search.json"), "utf8"));
  if (!Array.isArray(legacy) || legacy.length !== seen.length || legacy.some(
    (row, rank) => row?.id !== seen[rank] || row.slug !== slugs.get(row.id) || row.rank !== rank || typeof row.text !== "string",
  )) {
    fail(topic + " legacy search index does not match its timeline or platform");
  }
  return { directoryBytes, firstPageBytes, searchBytes: statSync(searchFile).size };
}

export function verifyVps(directory) {
  const listFile = join(directory, "list.json");
  if (!existsSync(listFile)) fail("Missing " + listFile);
  if (statSync(listFile).size >= LIST_BUDGET) fail("VPS list.json is over 1MB");
  const meta = JSON.parse(readFileSync(join(directory, "meta.json"), "utf8"));
  const itemsDir = join(directory, "items");
  const files = readdirSync(itemsDir).filter((name) => name.endsWith(".json")).map((name) => {
    return JSON.parse(readFileSync(join(itemsDir, name), "utf8"));
  });
  const assembled = assembleVps(meta, files);
  const list = JSON.parse(readFileSync(listFile, "utf8"));
  if (JSON.stringify(assembled) !== JSON.stringify(list)) fail("VPS list.json does not match its detail files");
  if (!Array.isArray(list.free_vps) || !list.stock || !list.black_friday) fail("VPS list.json is missing a section");
  return { free: list.free_vps.length, stock: list.stock.providers.length, official: list.black_friday.official.length };
}

function verifyVpsShards(directory) {
  const dirFile = join(directory, "directory.json");
  if (!existsSync(dirFile)) fail("Missing " + dirFile);
  const directoryBytes = statSync(dirFile).size;
  if (directoryBytes >= FIRST_LOAD_BUDGET) {
    fail("VPS directory.json is " + directoryBytes + " bytes; first load must stay under 50KB");
  }
  const dir = JSON.parse(readFileSync(dirFile, "utf8"));
  const list = JSON.parse(readFileSync(join(directory, "list.json"), "utf8"));
  const free = JSON.parse(readFileSync(join(directory, "sections", "free.json"), "utf8"));
  const stock = JSON.parse(readFileSync(join(directory, "sections", "stock.json"), "utf8"));
  const sale = JSON.parse(readFileSync(join(directory, "sections", "bf.json"), "utf8"));
  const assembled = {
    schema_version: list.schema_version,
    sample: list.sample,
    updated_at_beijing: list.updated_at_beijing,
    scanned_at_beijing: list.scanned_at_beijing,
    free_vps: free,
    stock,
    black_friday: sale,
  };
  if (JSON.stringify(assembled) !== JSON.stringify(list)) fail("VPS section files do not rebuild list.json");
  if (!Array.isArray(dir.platforms)) fail("VPS directory is missing platforms");
  if (dir.sections?.free !== list.free_vps.length || dir.sections?.stock !== list.stock.providers.length) {
    fail("VPS directory section counts do not match list.json");
  }
  for (const platform of dir.platforms) {
    if (!platform.slug || platform.slug.includes("/") || platform.slug.includes("..")) {
      fail("Unsafe VPS platform slug " + platform.slug);
    }
    const file = join(directory, "platforms", platform.slug + ".json");
    if (!existsSync(file)) fail("Missing " + file);
    const shard = JSON.parse(readFileSync(file, "utf8"));
    if (!shard || !Array.isArray(shard.free_vps) || !shard.stock || !shard.black_friday) {
      fail("VPS platform " + platform.slug + " is incomplete");
    }
  }
  return { directoryBytes };
}

export function verifyData(root) {
  const reports = {};
  for (const topic of TOPICS) {
    const directory = join(root, "data", topic);
    const list = JSON.parse(readFileSync(join(directory, "list.json"), "utf8"));
    reports[topic] = { ...verifyTopic(directory, topic), ...verifyShards(directory, topic, list) };
  }
  const vpsDir = join(root, "data", "vps");
  reports.vps = { ...verifyVps(vpsDir), ...verifyVpsShards(vpsDir) };
  return reports;
}

function checkSyntax(file) {
  const result = spawnSync(process.execPath, ["--check", file], { encoding: "utf8" });
  if (result.status !== 0) fail(file + " failed node --check\n" + (result.stderr || result.stdout));
}

function javascriptFiles(directory) {
  if (!existsSync(directory)) return [];
  const found = [];
  const stack = [directory];
  while (stack.length) {
    const current = stack.pop();
    for (const entry of readdirSync(current, { withFileTypes: true })) {
      const path = join(current, entry.name);
      if (entry.isDirectory()) stack.push(path);
      else if (entry.isFile() && entry.name.endsWith(".js")) found.push(path);
    }
  }
  return found;
}

const invoked = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (invoked) {
  const root = repoRoot();
  checkSyntax(join(root, "app.js"));
  checkSyntax(join(root, "scripts/data-index.mjs"));
  checkSyntax(join(root, "scripts/verify-catalog.mjs"));
  checkSyntax(join(root, "scripts/build-site.mjs"));
  for (const file of javascriptFiles(join(root, "dist"))) checkSyntax(file);

  const emptyRoot = mkdtempSync(join(tmpdir(), "compute-empty-"));
  try {
    mkdirSync(join(emptyRoot, "data", "compute", "items"), { recursive: true });
    const empty = writeTopic(emptyRoot, "compute");
    if (empty.list.length || empty.expired.length) fail("An empty compute directory produced index rows");
    verifyTopic(join(emptyRoot, "data", "compute"), "compute");
  } finally {
    rmSync(emptyRoot, { recursive: true, force: true });
  }

  const reports = verifyData(join(root, "dist"));
  for (const topic of TOPICS) {
    const report = reports[topic];
    console.log(
      topic + " ok list " + report.listBytes + " bytes, directory " + report.directoryBytes +
      " bytes, first page " + report.firstPageBytes + " bytes, active " + report.active +
      ", archived " + report.archived + ", details " + report.details,
    );
  }
  console.log(
    "vps ok free " + reports.vps.free + ", stock " + reports.vps.stock +
    ", official " + reports.vps.official + ", directory " + reports.vps.directoryBytes + " bytes",
  );
}
