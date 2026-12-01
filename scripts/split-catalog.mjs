// Split the authoring catalog into one slim list and one detail file per item.
// Facts are copied through. Nothing in an offer is rewritten.
//
// Sources, in order:
//   items.json            — the scan file the build reads
//   provider/index.json   — provider offers already committed beside it
//   agent/index.json      — agent offers already committed beside it
// The same id in a section file replaces the items.json copy. The section
// file decides which page lists the offer. An items.json-only offer uses
// its category when that says agent, otherwise provider.

import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const ID_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._-]{0,180}$/;

const LIST_FIELDS = [
  "title", "name", "model", "product", "platform", "category", "kind",
  "summary", "free_terms", "desc", "description",
  "deadline", "expires_at", "expire_at", "expires",
  "url", "link", "source_url", "official_url", "terms_url", "docs_url",
  "type",
];

const EXPIRED_FLAGS = [
  "expired", "is_expired", "superseded", "is_superseded", "superseded_by", "supersededBy",
];

export function repoRoot() {
  return fileURLToPath(new URL("../", import.meta.url));
}

function readArray(file) {
  const value = JSON.parse(readFileSync(file, "utf8"));
  if (!Array.isArray(value)) throw new Error(file + " is not a catalog array");
  return value;
}

function readOptionalArray(file) {
  try {
    return readArray(file);
  } catch (error) {
    if (error && error.code === "ENOENT") return [];
    throw error;
  }
}

function assertId(item, source) {
  const id = item && typeof item === "object" ? item.id : undefined;
  if (typeof id !== "string" || !ID_PATTERN.test(id)) {
    throw new Error("Unsafe or missing catalog id in " + source + ": " + JSON.stringify(id));
  }
  return id;
}

function sectionOfAuthoring(item) {
  const category = String(item.category || item.kind || "").toLowerCase();
  return category === "agent" || category === "agents" ? "agent" : "provider";
}

export function deadlineOf(item) {
  return item.deadline || item.expires_at || item.expire_at || item.expires || "";
}

export function isExpired(item, now) {
  if (item.expired === true || item.is_expired === true) return true;
  const time = Date.parse(deadlineOf(item));
  return !Number.isNaN(time) && time < now;
}

export function isSuperseded(item) {
  if (item.superseded === true || item.is_superseded === true) return true;
  const replacedBy = item.superseded_by ?? item.supersededBy;
  return replacedBy != null && replacedBy !== false && String(replacedBy).trim() !== "";
}

export function hasGuide(item) {
  if (Array.isArray(item.claim_guide) && item.claim_guide.some((entry) => entry != null && entry !== "")) return true;
  const steps = item.claim_steps;
  if (Array.isArray(steps)) return steps.some((entry) => entry != null && entry !== "");
  return typeof steps === "string" && steps.trim() !== "";
}

function present(value) {
  return value != null && value !== "" && !(Array.isArray(value) && value.length === 0);
}

function claimSummary(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return undefined;
  const claim = {};
  if (present(value.status)) claim.status = value.status;
  if (present(value.at)) claim.at = value.at;
  return Object.keys(claim).length ? claim : undefined;
}

function annotationsFor(items) {
  const tsx = join(repoRoot(), "node_modules/tsx/dist/cli.mjs");
  if (!existsSync(tsx)) throw new Error("tsx is required to build the catalog. Run npm ci first.");
  const dir = mkdtempSync(join(tmpdir(), "annotate-"));
  const input = join(dir, "in.json");
  const output = join(dir, "out.json");
  try {
    writeFileSync(input, JSON.stringify(items));
    const result = spawnSync(process.execPath, [tsx, join(repoRoot(), "scripts/annotate-catalog.ts"), input, output], {
      encoding: "utf8",
    });
    if (result.status !== 0) {
      throw new Error(result.stderr || result.stdout || "Could not annotate the catalog");
    }
    const rows = JSON.parse(readFileSync(output, "utf8"));
    return new Map(rows.map((row) => [row.id, row]));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

function project(item, section, archived) {
  const row = { id: item.id, section };
  for (const key of LIST_FIELDS) {
    if (present(item[key])) row[key] = item[key];
  }
  const claim = claimSummary(item.auto_claim);
  if (claim) row.auto_claim = claim;
  if (hasGuide(item)) row.has_guide = true;
  if (archived) {
    for (const key of EXPIRED_FLAGS) {
      if (item[key] != null && item[key] !== "" && item[key] !== false) row[key] = item[key];
    }
  }
  return row;
}

export function loadEntries(root = repoRoot()) {
  const itemsFile = join(root, "items.json");
  const providerFile = join(root, "provider/index.json");
  const agentFile = join(root, "agent/index.json");
  const byId = new Map();

  for (const item of readArray(itemsFile)) {
    const id = assertId(item, "items.json");
    byId.set(id, { item, section: sectionOfAuthoring(item) });
  }
  for (const item of readOptionalArray(providerFile)) {
    const id = assertId(item, "provider/index.json");
    byId.set(id, { item, section: "provider" });
  }
  for (const item of readOptionalArray(agentFile)) {
    const id = assertId(item, "agent/index.json");
    byId.set(id, { item, section: "agent" });
  }
  return [...byId.values()].sort((a, b) => (a.item.id < b.item.id ? -1 : a.item.id > b.item.id ? 1 : 0));
}

function applyAnnotation(row, note) {
  if (!note) return row;
  if (present(note.platform)) row.platform = note.platform;
  if (note.category === "agents" || note.category === "providers") row.category = note.category;
  if (present(note.go)) row.go = note.go;
  return row;
}

export function splitCatalog(root = repoRoot(), now = Date.now()) {
  const entries = loadEntries(root);
  const notes = annotationsFor(entries.map((entry) => entry.item));
  const list = [];
  const expired = [];
  const details = [];
  for (const entry of entries) {
    details.push({ id: entry.item.id, item: entry.item });
    const archived = isExpired(entry.item, now) || isSuperseded(entry.item);
    const row = applyAnnotation(project(entry.item, entry.section, archived), notes.get(entry.item.id));
    (archived ? expired : list).push(row);
  }
  return { list, expired, details, now };
}

export function writeCatalog(directory, catalog) {
  const itemsDir = join(directory, "items");
  mkdirSync(itemsDir, { recursive: true });
  const keep = new Set(catalog.details.map((detail) => detail.id + ".json"));
  for (const name of readdirSync(itemsDir)) {
    if (!keep.has(name)) rmSync(join(itemsDir, name));
  }
  writeFileSync(join(directory, "list.json"), JSON.stringify(catalog.list) + "\n");
  writeFileSync(join(directory, "expired.json"), JSON.stringify(catalog.expired) + "\n");
  for (const detail of catalog.details) {
    writeFileSync(join(itemsDir, detail.id + ".json"), JSON.stringify(detail.item) + "\n");
  }
}

const invoked = process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1];
if (invoked) {
  const out = process.argv[2] || join(repoRoot(), "catalog");
  const catalog = splitCatalog();
  writeCatalog(out, catalog);
  const bytes = Buffer.byteLength(JSON.stringify(catalog.list) + "\n");
  console.log(
    "catalog " + out +
    " list " + bytes + " bytes, active " + catalog.list.length +
    ", archived " + catalog.expired.length +
    ", details " + catalog.details.length,
  );
}
