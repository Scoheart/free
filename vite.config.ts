import { mkdtemp, rm } from "node:fs/promises";
import { prepareData } from "./scripts/registry-offers.mjs";
import { posix, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import react from "@vitejs/plugin-react";
import { defineConfig, normalizePath, type ViteDevServer } from "vite";
import { indexData } from "./scripts/data-index.mjs";

const project = fileURLToPath(new URL("./", import.meta.url));
const web = fileURLToPath(new URL("./web/", import.meta.url));

function isDataFile(path: string): boolean {
  if (/^data\/registry\/(?:index\.json(?:\.sha256)?|providers\/[a-z0-9][a-z0-9._-]*\.json)$/.test(path)) return !path.includes("..");
  if (/^data\/(?:provider|agent|compute|vps)\/(?:list|expired|meta|directory|search(?:-offers)?)\.json$/.test(path)) return true;
  if (/^data\/(?:provider|agent|compute)\/pages\/\d+\.json$/.test(path)) return true;
  if (/^data\/vps\/sections\/(?:free|stock|bf)\.json$/.test(path)) return true;
  if (/^data\/registry\/(?:index\.json(?:\.sha256)?|providers\/[a-z0-9][a-z0-9._-]*\.json)$/.test(path)) return !path.includes("..");
  if (/^data\/(?:provider|agent|compute|vps)\/platforms\/[^/]+\.json$/.test(path)) return !path.includes("..");
  return /^data\/(?:provider|agent|compute|vps)\/items\/[A-Za-z0-9][A-Za-z0-9._-]{0,180}\.json$/.test(path);
}

export default defineConfig(async ({ command, isPreview }) => {
  const dataRoot = command === "serve" && !isPreview ? await mkdtemp(resolve(project, ".build-site-dev-")) : undefined;
  let version: string | undefined;
  let registryBase: string | undefined;
  if (dataRoot) {
    try {
      registryBase=await prepareData(project, dataRoot);
      version = indexData(dataRoot).version;
    } catch (error) {
      await rm(dataRoot, { recursive: true, force: true });
      throw error;
    }
  }
  return {
    root: web,
    base: "./",
    define: version
      ? { "__MODEL_REGISTRY_BASE__": JSON.stringify(registryBase), "globalThis.__DATA_VERSION__": JSON.stringify(version) }
      : undefined,
    plugins: [react(), {
      name: "free-data-feeds",
      configureServer(server: ViteDevServer) {
        if (!dataRoot) return;
        server.httpServer?.once("close", () => { void rm(dataRoot, { recursive: true, force: true }); });
        server.middlewares.use((request, _response, next) => {
          const raw = request.url?.slice(1).split("?", 1)[0];
          if (!raw || raw.includes("..")) {
            next();
            return;
          }
          let path = raw;
          try {
            path = decodeURIComponent(raw);
          } catch {
            next();
            return;
          }
          if (isDataFile(path)) {
            request.url = posix.join("/@fs", normalizePath(resolve(dataRoot, path)));
          }
          next();
        });
      },
    }],
    server: { fs: { allow: [project] } },
    build: {
      outDir: "../dist",
      emptyOutDir: true,
      assetsInlineLimit: 0,
      rolldownOptions: {
        input: ["index.html", "provider/index.html", "agent/index.html", "compute/index.html", "vps/index.html"]
          .map((path) => resolve(web, path)),
        output: {
          assetFileNames: "site-assets/[name]-[hash][extname]",
          entryFileNames: "site-assets/[name]-[hash].js",
          chunkFileNames: "site-assets/[name]-[hash].js",
        },
      },
    },
  };
});
