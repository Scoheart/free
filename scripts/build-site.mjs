import { spawnSync } from "node:child_process";
import { existsSync, readdirSync, renameSync } from "node:fs";
import { copyFile, cp, mkdir, mkdtemp, readdir, readFile, rename, rm } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "vite";
import { prepareData } from "./registry-offers.mjs";
import { indexData } from "./data-index.mjs";
import { verifyData } from "./verify-catalog.mjs";
import { prerenderCatalog } from "./prerender-catalog.tsx";

const root = fileURLToPath(new URL("../", import.meta.url));
const dist = join(root, "dist");
const assetsDir = "site-assets";

async function mirrorFile(output, file) {
  const destination = join(root, file);
  const temporary = destination + "." + randomUUID() + ".tmp";
  await mkdir(dirname(destination), { recursive: true });
  try {
    await copyFile(join(output, file), temporary);
    await rename(temporary, destination);
  } finally {
    await rm(temporary, { force: true });
  }
}

async function mirrorPages(output) {
  const assets = await readdir(join(output, assetsDir), { withFileTypes: true });
  const names = assets.filter((asset) => asset.isFile()).map((asset) => asset.name);
  if (!names.length) throw new Error("Vite generated no site assets");

  const entries = await readdir(output, { recursive: true, withFileTypes: true });
  const pages = entries.filter((entry) => entry.isFile() && entry.name === "index.html")
    .map((entry) => relative(output, join(entry.parentPath, entry.name)));
  if (!pages.includes("index.html")) throw new Error("Vite generated no home page");

  // Install bundles before HTML points at them. The JSON feeds are already in the page folders.
  await Promise.all(names.map((name) => mirrorFile(output, join(assetsDir, name))));
  await rm(join(root, "data.js"), { force: true });
  await cp(join(output, "data"), join(root, "data"), { recursive: true });
  for (const section of ["provider", "agent"]) {
    for (const folder of ["items", "pages", "platforms"]) {
      const relativeDir = join("data", section, folder);
      const generated = new Set(await readdir(join(output, relativeDir)));
      for (const file of await readdir(join(root, relativeDir))) {
        if (file.endsWith(".json") && !generated.has(file)) await rm(join(root, relativeDir, file));
      }
    }
  }
  await Promise.all(pages.map((page) => mirrorFile(output, page)));

  const previous = await readdir(join(root, assetsDir), { withFileTypes: true });
  const current = new Set(names);
  for (const asset of previous) {
    if (asset.isFile() && /^[\w-]+-[\w-]{8,}\.(?:js|css)$/.test(asset.name) && !current.has(asset.name)) {
      await rm(join(root, assetsDir, asset.name), { force: true });
    }
  }
}

function checkBuiltJavaScript(directory) {
  const stack = [directory];
  while (stack.length) {
    const current = stack.pop();
    for (const entry of readdirSync(current, { withFileTypes: true })) {
      const path = join(current, entry.name);
      if (entry.isDirectory()) stack.push(path);
      else if (entry.isFile() && entry.name.endsWith(".js")) {
        const result = spawnSync(process.execPath, ["--check", path], { encoding: "utf8" });
        if (result.status !== 0) {
          throw new Error(path + " failed node --check\n" + (result.stderr || result.stdout));
        }
      }
    }
  }
}

function installOutput(output, previous) {
  try {
    renameSync(dist, previous);
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
  }

  try {
    renameSync(output, dist);
  } catch (error) {
    if (existsSync(previous) && !existsSync(dist)) {
      try {
        renameSync(previous, dist);
      } catch (restoreError) {
        throw new AggregateError([error, restoreError], "Previous output is available at " + previous);
      }
    }
    throw error;
  }
}

const now = Date.now();

const scratch = await mkdtemp(join(root, ".build-site-"));
const output = join(scratch, "output");
const previous = join(scratch, "previous-dist");
let installed = false;

try {
  const registryBase=await prepareData(root, scratch);
  const { version } = indexData(scratch, now);
  await build({
    configFile: join(root, "vite.config.ts"),
    define: { "__MODEL_REGISTRY_BASE__":JSON.stringify(registryBase), "globalThis.__DATA_VERSION__": JSON.stringify(version) },
    build: { outDir: output },
  });
  await prerenderCatalog(scratch, output, now);
  await rename(join(scratch, "data"), join(output, "data"));
  const reports = verifyData(output);
  for (const topic of ["provider", "agent", "compute"]) {
    const report = reports[topic];
    console.log(
      topic + " list " + report.listBytes + " 字节，目录 " + report.directoryBytes +
      " 字节，首页 " + report.firstPageBytes + " 字节，进行中 " + report.active +
      "，归档 " + report.archived + "，详情 " + report.details,
    );
  }
  await copyFile(join(root, ".nojekyll"), join(output, ".nojekyll"));
  await readFile(join(output, "_redirects"));

  checkBuiltJavaScript(output);
  if (process.argv.includes("--pages")) {
    await mirrorPages(output);
    console.log("GitHub Pages 发布文件已更新。");
  }
  installOutput(output, previous);
  installed = true;
  console.log("部署目录 dist/");
} finally {
  if (installed || !existsSync(previous)) await rm(scratch, { recursive: true, force: true });
}
