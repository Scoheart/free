// Check the split catalog: the list parses, stays under 1MB, and detail files exist.
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { repoRoot, splitCatalog, writeCatalog } from "./split-catalog.mjs";

const LIST_BUDGET = 1_000_000;

function fail(message) {
  throw new Error(message);
}

export function verifyCatalog(directory) {
  const listFile = join(directory, "list.json");
  const expiredFile = join(directory, "expired.json");
  const itemsDir = join(directory, "items");
  if (!existsSync(listFile)) fail("Missing " + listFile);
  if (!existsSync(expiredFile)) fail("Missing " + expiredFile);
  if (!existsSync(itemsDir)) fail("Missing " + itemsDir);

  const listBytes = statSync(listFile).size;
  if (listBytes >= LIST_BUDGET) fail("list.json is " + listBytes + " bytes; the raw list must stay under 1MB");

  const list = JSON.parse(readFileSync(listFile, "utf8"));
  const expired = JSON.parse(readFileSync(expiredFile, "utf8"));
  if (!Array.isArray(list) || !list.length) fail("list.json must be a non-empty array");
  if (!Array.isArray(expired)) fail("expired.json must be an array");

  const seen = new Set();
  for (const row of list) {
    if (!row || typeof row.id !== "string") fail("List row is missing an id");
    if (seen.has(row.id)) fail("Duplicate list id " + row.id);
    seen.add(row.id);
    if ("claim_guide" in row || "claim_steps" in row) fail("List row " + row.id + " still carries a claim guide");
    if (row.expired === true || row.is_expired === true || row.superseded === true || row.is_superseded === true) {
      fail("Archived offer " + row.id + " is in the first-load list");
    }
    if (row.section !== "provider" && row.section !== "agent") fail("List row " + row.id + " has no section");
  }
  for (const row of expired) {
    if (!row || typeof row.id !== "string") fail("Archived row is missing an id");
    if (seen.has(row.id)) fail("Archived id " + row.id + " is also in the first-load list");
    if ("claim_guide" in row || "claim_steps" in row) fail("Archived row " + row.id + " still carries a claim guide");
  }

  const files = new Set(readdirSync(itemsDir));
  const sample = [];
  for (const row of list.concat(expired)) {
    const name = row.id + ".json";
    if (!files.has(name)) fail("Missing detail file for " + row.id);
    if (sample.length < 8 || (row.has_guide && sample.length < 12)) sample.push(row);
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
  if (!guided) fail("Sample did not include a detail file with a claim guide");
  if (statSync(expiredFile).size >= LIST_BUDGET) fail("expired.json is over 1MB");

  return { listBytes, active: list.length, archived: expired.length, details: files.size };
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

function assertDetailsMatchSources(directory, catalog) {
  for (const detail of catalog.details) {
    const disk = JSON.parse(readFileSync(join(directory, "items", detail.id + ".json"), "utf8"));
    if (JSON.stringify(disk) !== JSON.stringify(detail.item)) {
      fail("Detail file for " + detail.id + " does not match the authoring record");
    }
  }
}

const invoked = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (invoked) {
  const root = repoRoot();
  const explicit = process.argv[2];
  checkSyntax(join(root, "app.js"));
  checkSyntax(join(root, "scripts/split-catalog.mjs"));
  checkSyntax(join(root, "scripts/verify-catalog.mjs"));
  checkSyntax(join(root, "scripts/build-site.mjs"));
  for (const file of javascriptFiles(join(root, "dist"))) checkSyntax(file);

  if (explicit) {
    const report = verifyCatalog(explicit);
    console.log(
      "catalog ok " + explicit +
      " list " + report.listBytes + " bytes, active " + report.active +
      ", archived " + report.archived + ", details " + report.details,
    );
  } else {
    const scratch = mkdtempSync(join(tmpdir(), "catalog-"));
    try {
      const catalog = splitCatalog(root);
      writeCatalog(scratch, catalog);
      assertDetailsMatchSources(scratch, catalog);
      const targets = [scratch];
      const published = join(root, "catalog");
      if (existsSync(join(published, "list.json"))) targets.push(published);
      const dist = join(root, "dist/catalog");
      if (existsSync(join(dist, "list.json"))) targets.push(dist);
      for (const directory of targets) {
        const report = verifyCatalog(directory);
        console.log(
          "catalog ok " + directory +
          " list " + report.listBytes + " bytes, active " + report.active +
          ", archived " + report.archived + ", details " + report.details,
        );
      }
    } finally {
      rmSync(scratch, { recursive: true, force: true });
    }
  }
}
