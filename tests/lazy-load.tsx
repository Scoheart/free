import { readFileSync } from "node:fs";
import { registerHooks } from "node:module";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import type { Root } from "react-dom/client";

registerHooks({
  load(url, context, nextLoad) {
    if (url.endsWith(".css")) {
      return { format: "module", source: "export default {}", shortCircuit: true };
    }
    return nextLoad(url, context);
  },
});

const failures: string[] = [];
function check(cond: unknown, message: string) {
  if (!cond) failures.push(message);
}

const repoRoot = fileURLToPath(new URL("..", import.meta.url));
for (const file of ["web/src/feeds.ts", "web/src/main.tsx", "web/src/catalog/page.tsx", "web/src/vps/page.tsx"]) {
  const source = readFileSync(join(repoRoot, file), "utf8");
  check(!source.includes("list.json"), file + " does not name list.json");
}

const files: Record<string, unknown> = {
  "/data/provider/directory.json": {
    count: 2, pages: 2,
    platforms: [{ name: "Groq", slug: "groq", count: 2, status: "success" }],
  },
  "/data/provider/pages/0.json": [{ id: "a", section: "provider", title: "A", platform: "Groq", summary: "第一页" }],
  "/data/provider/pages/1.json": [{ id: "b", section: "provider", title: "B", platform: "Groq", summary: "第二页" }],
  "/data/provider/platforms/groq.json": [
    { id: "a", section: "provider", title: "A", platform: "Groq" },
    { id: "b", section: "provider", title: "B", platform: "Groq" },
  ],
  "/data/provider/search.json": [
    { id: "a", slug: "groq", rank: 0, status: "success", text: "groq a" },
    { id: "b", slug: "groq", rank: 1, status: "", text: "groq b" },
  ],
  "/data/provider/items/a.json": { id: "a", title: "A", claim_guide: [{ step: "注册", detail: "打开控制台", url: "", note: "" }] },
  "/data/vps/directory.json": {
    sample: false,
    updated_at_beijing: "2026-11-22 23:56",
    platforms: [{ name: "DMIT", slug: "dmit", count: 3 }],
    sections: { free: 1, stock: 2, official: 1, leads: 1 },
  },
  "/data/vps/sections/free.json": [],
  "/data/vps/sections/stock.json": { source_notes: [], providers: [] },
  "/data/vps/sections/bf.json": { date_note: "", official: [], leads: [] },
  "/data/vps/platforms/dmit.json": {
    free_vps: [],
    stock: { source_notes: [], providers: [{ name: "DMIT" }] },
    black_friday: { date_note: "", official: [], leads: [] },
  },
};

const urls: string[] = [];
globalThis.fetch = async (input: RequestInfo | URL) => {
  const url = String(input);
  urls.push(url);
  if (url.includes("/list.json")) throw new Error("full list fetched " + url);
  const body = files[new URL(url).pathname];
  if (body === undefined) return new Response("missing", { status: 404 });
  return new Response(JSON.stringify(body), { status: 200, headers: { "content-type": "application/json" } });
};

const location = {
  href: "https://example.test/provider/",
  hash: "#groq",
  pathname: "/provider/",
  search: "",
  replace(next: string) { location.href = next; },
};
globalThis.window = {
  location,
  history: {
    pushState() {}, replaceState() {}, state: null, length: 1,
    scrollRestoration: "auto", back() {}, forward() {}, go() {},
  },
  addEventListener() {},
  removeEventListener() {},
} as unknown as Window & typeof globalThis;

function fakeRoot() {
  const rendered: unknown[] = [];
  return {
    rendered,
    root: { render(node: unknown) { rendered.push(node); } } as Root,
  };
}

const { start } = await import("../web/src/main");
const feeds = await import("../web/src/feeds");

const provider = fakeRoot();
await start(provider.root, "provider");
check(provider.rendered.length >= 2, "provider boot paints a shell before the offer list");
check(urls.some((url) => url.includes("/data/provider/directory.json?v=")), "provider first paint requests the directory " + urls.join(" "));
check(urls.every((url) => !url.includes("/list.json")), "provider first paint does not fetch list.json");
check(!urls.some((url) => url.includes("/pages/") || url.includes("/platforms/") || url.includes("/search.json")),
  "provider first paint does not fetch pages, platforms, or search");

urls.length = 0;
const first = await feeds.loadOfferPage("provider", 0);
const second = await feeds.loadOfferPage("provider", 1);
check(first[0]?.id === "a" && second[0]?.id === "b", "timeline pages load in order");
check(urls[0]?.includes("/pages/0.json") && urls[1]?.includes("/pages/1.json"), "load more asks for the next page");
await feeds.loadPlatformOffers("provider", "groq");
check(urls.some((url) => url.includes("/platforms/groq.json")), "a platform click loads that platform file");
await feeds.loadSearchIndex("provider");
check(urls.some((url) => url.includes("/search.json")), "search loads the compact index");
const detail = await feeds.loadDetail("provider", "a");
check(detail.id === "a" && Array.isArray(detail.claim_guide), "the guide still comes from the detail file");
check(urls.every((url) => !url.includes("/list.json")), "later catalog fetches still skip list.json");

urls.length = 0;
location.href = "https://example.test/vps/";
location.pathname = "/vps/";
location.hash = "#dmit";
const vps = fakeRoot();
await start(vps.root, "vps");
check(urls.some((url) => url.includes("/data/vps/directory.json?v=")), "vps first paint requests the directory");
check(urls.every((url) => !url.includes("/list.json") && !url.includes("/sections/") && !url.includes("/platforms/")),
  "vps first paint does not fetch list.json or a section " + urls.join(" "));

urls.length = 0;
await feeds.loadVpsSections();
check(urls.filter((url) => url.includes("/sections/")).length === 3, "the all-platforms view loads three section files");
check(!urls.some((url) => url.includes("/list.json")), "vps sections are not list.json");
await feeds.loadVpsPlatform("dmit");
check(urls.some((url) => url.includes("/platforms/dmit.json")), "a vps platform loads its own shard");

if (failures.length) {
  console.error("LAZY LOAD FAILED");
  failures.forEach((message) => console.error(" - " + message));
  process.exit(1);
}
console.log("LAZY LOAD OK");
