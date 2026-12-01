import { posix, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import react from "@vitejs/plugin-react";
import { defineConfig, normalizePath } from "vite";
import { indexData } from "./scripts/data-index.mjs";

const project = fileURLToPath(new URL("./", import.meta.url));
const web = fileURLToPath(new URL("./web/", import.meta.url));

function isDataFile(path: string): boolean {
  if (/^data\/(?:provider|agent|compute|vps)\/(?:list|expired|meta|directory|search(?:-offers)?)\.json$/.test(path)) return true;
  if (/^data\/(?:provider|agent|compute)\/pages\/\d+\.json$/.test(path)) return true;
  if (/^data\/vps\/sections\/(?:free|stock|bf)\.json$/.test(path)) return true;
  if (/^data\/(?:provider|agent|compute|vps)\/platforms\/[^/]+\.json$/.test(path)) return !path.includes("..");
  return /^data\/(?:provider|agent|compute|vps)\/items\/[A-Za-z0-9][A-Za-z0-9._-]{0,180}\.json$/.test(path);
}

export default defineConfig(({ command, isPreview }) => ({
  root: web,
  base: "./",
  define: command === "serve" && !isPreview
    ? { "globalThis.__DATA_VERSION__": JSON.stringify(indexData(project).version) }
    : undefined,
  plugins: [react(), {
    name: "free-data-feeds",
    configureServer(server) {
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
          request.url = posix.join("/@fs", normalizePath(resolve(project, path)));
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
}));
