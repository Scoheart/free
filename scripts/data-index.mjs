// Build the slim indexes in data/<topic>/ from the detail files.
// Provider and agent details are generated from Registry snapshots. list.json and expired.json are the full
// slim indexes. directory.json, pages/, platforms/, and search-offers.json are what the
// browser fetches. provider/index.json and agent/index.json are not read.

import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const ID_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._-]{0,180}$/;

export const TOPICS = ["provider", "agent", "compute"];

const LIST_FIELDS = [
  "title", "model", "product", "platform", "category", "summary",
  "provider_id", "model_ids",
  "deadline", "url", "official_url", "terms_url", "docs_url", "go", "type",
];

const EXPIRED_FLAGS = [
  "expired", "is_expired", "superseded", "is_superseded", "superseded_by", "supersededBy",
];

export function repoRoot() {
  return fileURLToPath(new URL("../", import.meta.url));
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

function assertId(item, source) {
  const id = item && typeof item === "object" ? item.id : undefined;
  if (typeof id !== "string" || !ID_PATTERN.test(id)) {
    throw new Error("Unsafe or missing catalog id in " + source + ": " + JSON.stringify(id));
  }
  return id;
}

function annotationsFor(items) {
  if (!items.length) return [];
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
    if (!Array.isArray(rows) || rows.length !== items.length) {
      throw new Error("Annotation count does not match the catalog");
    }
    return rows;
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

function project(item, section, archived) {
  const row = { id: item.id, section };
  for (const key of LIST_FIELDS) {
    if (present(item[key])) row[key] = item[key];
  }
  if (item.free_quota && item.free_quota.status !== "unknown") row.free_quota = item.free_quota;
  if (['provider','agent'].includes(section) && typeof row.summary === 'string' && Array.from(row.summary).length > 140) {
    row.summary = Array.from(row.summary).slice(0, 140).join('') + '…';
    row.has_detail = true;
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

function applyAnnotation(row, note) {
  if (!note) return row;
  if (present(note.platform)) row.platform = note.platform;
  if (note.category === "agents" || note.category === "providers" || note.category === "compute") {
    row.category = note.category;
  }
  if (present(note.go)) row.go = note.go;
  return row;
}

export function readTopicItems(root, topic) {
  const dir = join(root, "data", topic, "items");
  if (!existsSync(dir)) return [];
  const items = [];
  for (const name of readdirSync(dir).sort()) {
    if (!name.endsWith(".json")) continue;
    const item = JSON.parse(readFileSync(join(dir, name), "utf8"));
    const id = assertId(item, "data/" + topic + "/items/" + name);
    if (name !== id + ".json") {
      throw new Error("Detail filename does not match id: data/" + topic + "/items/" + name);
    }
    items.push(item);
  }
  return items;
}

export function projectTopic(items, section, now = Date.now()) {
  const notes = annotationsFor(items);
  const list = [];
  const expired = [];
  for (let index = 0; index < items.length; index++) {
    const item = items[index];
    const archived = isExpired(item, now) || isSuperseded(item);
    const row = applyAnnotation(project(item, section, archived), notes[index]);
    (archived ? expired : list).push(row);
  }
  return { list, expired };
}

function writeJson(file, value, compact = false) {
  writeFileSync(file, JSON.stringify(value, null, compact ? 0 : 2) + "\n");
}

export function writeTopic(root, topic, now = Date.now()) {
  const catalog = projectTopic(readTopicItems(root, topic), topic, now);
  const dir = join(root, "data", topic);
  mkdirSync(dir, { recursive: true });
  writeJson(join(dir, "list.json"), catalog.list, topic !== "compute");
  writeJson(join(dir, "expired.json"), catalog.expired, topic !== "compute");
  return catalog;
}

function slugify(name) {
  const slug = String(name || "").trim().toLowerCase().replace(/\s+/g, "-")
    .replace(/[^a-z0-9\u3400-\u9fff-]+/g, "-").replace(/-+/g, "-").replace(/^-|-$/g, "");
  return slug || "item";
}

function nextId(prefix, name, used) {
  let base = (prefix + slugify(name)).replace(/^[^A-Za-z0-9]+/, "");
  if (!/^[A-Za-z0-9]/.test(base)) base = prefix + "item";
  base = base.slice(0, 160);
  let id = base;
  let n = 2;
  while (used.has(id) || !ID_PATTERN.test(id)) {
    id = (base + "-" + n).slice(0, 181);
    n += 1;
    if (n > 40) throw new Error("Could not make a VPS id for " + name);
  }
  return id;
}

export function splitVpsDocument(document) {
  const used = new Set();
  const files = [];
  function add(group, id, record) {
    if (typeof id !== "string" || !ID_PATTERN.test(id) || used.has(id)) {
      throw new Error("Unsafe or duplicate VPS id: " + JSON.stringify(id));
    }
    used.add(id);
    files.push({ id, group, record });
    return id;
  }
  for (const record of document.free_vps || []) add("free", String(record.id || ""), record);
  for (const record of document.stock?.providers || []) {
    add("stock", record.id ? String(record.id) : nextId("stock-", record.name, used), record);
  }
  for (const record of document.black_friday?.official || []) {
    add("official", nextId("bf-", record.provider || "sale", used), record);
  }
  for (const record of document.black_friday?.leads || []) {
    add("lead", nextId("lead-", record.source || record.url || "lead", used), record);
  }
  const order = {
    free: files.filter((file) => file.group === "free").map((file) => file.id),
    stock: files.filter((file) => file.group === "stock").map((file) => file.id),
    official: files.filter((file) => file.group === "official").map((file) => file.id),
    leads: files.filter((file) => file.group === "lead").map((file) => file.id),
  };
  return {
    meta: {
      schema_version: document.schema_version ?? 1,
      sample: Boolean(document.sample),
      updated_at_beijing: document.updated_at_beijing || "",
      scanned_at_beijing: document.scanned_at_beijing || {},
      stock_source_notes: document.stock?.source_notes || [],
      date_note: document.black_friday?.date_note || "",
      order,
    },
    files,
  };
}

export function assembleVps(meta, files) {
  const byId = files instanceof Map ? files : new Map(files.map((file) => [file.id, file]));
  function take(group, id) {
    const file = byId.get(id);
    if (!file || file.group !== group) throw new Error("Missing VPS " + group + " detail " + id);
    return file.record;
  }
  return {
    schema_version: meta.schema_version,
    sample: meta.sample,
    updated_at_beijing: meta.updated_at_beijing,
    scanned_at_beijing: meta.scanned_at_beijing,
    free_vps: meta.order.free.map((id) => take("free", id)),
    stock: {
      source_notes: meta.stock_source_notes,
      providers: meta.order.stock.map((id) => take("stock", id)),
    },
    black_friday: {
      date_note: meta.date_note,
      official: meta.order.official.map((id) => take("official", id)),
      leads: meta.order.leads.map((id) => take("lead", id)),
    },
  };
}

export function readVpsParts(root) {
  const dir = join(root, "data", "vps");
  const meta = JSON.parse(readFileSync(join(dir, "meta.json"), "utf8"));
  const itemsDir = join(dir, "items");
  const files = [];
  for (const name of readdirSync(itemsDir).sort()) {
    if (!name.endsWith(".json")) continue;
    const file = JSON.parse(readFileSync(join(itemsDir, name), "utf8"));
    if (!file || file.id + ".json" !== name || !file.record || typeof file.record !== "object") {
      throw new Error("Bad VPS detail file " + name);
    }
    files.push(file);
  }
  return { meta, files };
}

export function writeVpsList(root) {
  const { meta, files } = readVpsParts(root);
  const document = assembleVps(meta, files);
  writeJson(join(root, "data", "vps", "list.json"), document);
  return document;
}

export function writeVpsSource(dir, document) {
  const { meta, files } = splitVpsDocument(document);
  const itemsDir = join(dir, "items");
  mkdirSync(itemsDir, { recursive: true });
  const keep = new Set(files.map((file) => file.id + ".json"));
  if (existsSync(itemsDir)) {
    for (const name of readdirSync(itemsDir)) {
      if (name.endsWith(".json") && !keep.has(name)) rmSync(join(itemsDir, name));
    }
  }
  for (const file of files) {
    writeJson(join(itemsDir, file.id + ".json"), { id: file.id, group: file.group, record: file.record });
  }
  writeJson(join(dir, "meta.json"), meta);
  writeJson(join(dir, "list.json"), assembleVps(meta, files));
}

function buildShards(root, now) {
  const tsx = join(repoRoot(), "node_modules/tsx/dist/cli.mjs");
  if (!existsSync(tsx)) throw new Error("tsx is required to build catalog shards. Run npm ci first.");
  const result = spawnSync(process.execPath, [tsx, join(repoRoot(), "scripts/build-shards.ts"), root, String(now)], {
    encoding: "utf8",
  });
  if (result.status !== 0) {
    throw new Error(result.stderr || result.stdout || "Could not build catalog shards");
  }
}

export function catalogVersion(root) {
  const hash = createHash("sha256");
  hash.update("catalog-2\0");
  for (const topic of [...TOPICS, "vps"]) {
    const directory = join(root, "data", topic);
    hash.update(readFileSync(join(directory, "list.json")));
    if (topic !== "vps") hash.update(readFileSync(join(directory, "search-offers.json")));
    const items = join(directory, "items");
    for (const name of readdirSync(items).sort()) {
      if (!name.endsWith(".json")) continue;
      hash.update(topic + "/" + name + "\0");
      hash.update(readFileSync(join(items, name)));
    }
  }
  return hash.digest("hex").slice(0, 12);
}

export function indexData(root = repoRoot(), now = Date.now()) {
  const topics = {};
  for (const topic of TOPICS) topics[topic] = writeTopic(root, topic, now);
  const vps = writeVpsList(root);
  buildShards(root, now);
  const version = catalogVersion(root);
  return { topics, vps, version };
}
