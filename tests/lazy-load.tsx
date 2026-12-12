import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { prerenderCatalog } from "../scripts/prerender-catalog";
import { catalogPages } from "../web/src/routes";
import * as feeds from "../web/src/feeds";

const failures: string[] = [];
function check(cond: unknown, message: string) {
  if (!cond) failures.push(message);
}

const repoRoot = fileURLToPath(new URL("..", import.meta.url));
for (const file of ["web/src/feeds.ts", "web/src/catalog-entry.tsx", "web/src/catalog/page.tsx", "web/src/vps-entry.tsx"]) {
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
  "/data/provider/search-offers.json": [
    { slug: "groq", offer: { id: "a", title: "A" } },
    { slug: "groq", offer: { id: "b", title: "B" } },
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

const directory = await feeds.loadDirectory("provider");
check(directory.platforms[0]?.slug === "groq", "development can load a standalone directory");
check(urls.length === 1 && urls[0]?.includes("/data/provider/directory.json?v="), "directory does not fetch other feeds");

const scratch = mkdtempSync(join(tmpdir(), "catalog-html-"));
try {
  for (const page of catalogPages) {
    const data = join(scratch, "data", page);
    mkdirSync(join(scratch, page));
    mkdirSync(join(data, "pages"), { recursive: true });
    writeFileSync(join(scratch, page, "index.html"), '<html><body><div id="root"></div></body></html>');
    writeFileSync(join(data, "directory.json"), JSON.stringify(page === "provider" ? directory : { count: 0, pages: 0, platforms: [] }));
    if (page === "provider") {
      writeFileSync(join(data, "pages", "0.json"), JSON.stringify([{ title: "免费 < API", id: "a", platform: "Groq" }]));
    }
  }
  urls.length = 0;
  await prerenderCatalog(scratch, scratch, 0);
  const html = readFileSync(join(scratch, "provider", "index.html"), "utf8");
  check(html.includes("免费 &lt; API") && html.includes('data-slug="groq"'), "built HTML includes the first offer and platform tabs");
  check(html.includes("加载更多活动"), "built HTML includes pagination");
  check(html.includes('href="https://github.com/Scoheart/ai-registry/edit/main/data/models/overlay-providers.json"'),
    "built model page links to the shared catalog overlay");
  const json = html.match(/<script id="catalog-snapshot" type="application\/json">(.*?)<\/script>/)?.[1];
  check(json && !json.includes("<") && JSON.parse(json).firstPage[0].title === "免费 < API", "bootstrap data is safe in HTML");
  check(!readFileSync(join(scratch, "compute", "index.html"), "utf8").includes('class="offer"'), "empty catalog renders without page zero");
  const platforms = Array.from({ length: 40 }, (_, index) => ({
    name: "Platform " + index,
    slug: "fixture-" + index,
    count: 1,
    status: "",
  }));
  const catalog = join(scratch, "data", "provider");
  writeFileSync(join(catalog, "directory.json"), JSON.stringify({ count: 40, pages: 2, platforms }));
  writeFileSync(join(catalog, "pages", "0.json"), JSON.stringify(platforms.slice(0, 30).map(
    ({ name, slug }) => ({ title: name, id: slug, platform: name }),
  )));
  for (const page of catalogPages) {
    writeFileSync(join(scratch, page, "index.html"), '<html><body><div id="root"></div></body></html>');
  }
  await prerenderCatalog(scratch, scratch, 0);
  const large = readFileSync(join(scratch, "provider", "index.html"), "utf8");
  check(large.match(/class="offer"/g)?.length === 8, "a large catalog prerenders the first 8 offers");
  check(large.match(/role="tab"/g)?.length === 33, "a large catalog prerenders the first 32 platforms and all-platforms tab");
  check(large.includes('<option value="fixture-39">'), "the native platform picker includes the full directory during startup");
  check(urls.length === 0, "prerender does not fetch live feeds");
} finally {
  rmSync(scratch, { recursive: true, force: true });
}

const first = await feeds.loadOfferPage("provider", 0);
const second = await feeds.loadOfferPage("provider", 1);
check(first[0]?.id === "a" && second[0]?.id === "b", "timeline pages load in order");
check(urls[0]?.includes("/pages/0.json") && urls[1]?.includes("/pages/1.json"), "load more asks for the next page");
const retryFile = "/data/provider/pages/2.json";
files[retryFile] = [null];
await feeds.loadOfferPage("provider", 2).then(
  () => check(false, "malformed offer pages are rejected"),
  () => {},
);
files[retryFile] = [{ id: "c" }];
check((await feeds.loadOfferPage("provider", 2))[0]?.id === "c", "a malformed feed does not poison the request cache");
await feeds.loadPlatformOffers("provider", "groq");
check(urls.some((url) => url.includes("/platforms/groq.json")), "a platform click loads that platform file");
await feeds.loadSearchIndex("provider");
check(urls.some((url) => url.includes("/search-offers.json")), "search loads the compact index");
const detail = await feeds.loadDetail("provider", "a");
check(detail.id === "a" && Array.isArray(detail.claim_guide), "the guide still comes from the detail file");
check(urls.every((url) => !url.includes("/list.json")), "later catalog fetches still skip list.json");

urls.length = 0;
feeds.seedCatalog("agent", { count: 1, pages: 1, platforms: [] }, [{ id: "embedded" }]);
check((await feeds.loadDirectory("agent")).count === 1, "section navigation reuses the embedded directory");
check((await feeds.loadOfferPage("agent", 0))[0]?.id === "embedded", "section navigation reuses embedded offers");
check(urls.length === 0, "embedded section data requires no repeat request");

urls.length = 0;
location.href = "https://example.test/vps/";
location.pathname = "/vps/";
location.hash = "#dmit";
const vps = await feeds.loadVpsDirectory();
check(vps.platforms[0]?.slug === "dmit", "VPS reads its own directory");
check(urls.length === 1 && urls[0]?.includes("/data/vps/directory.json?v="), "VPS directory does not fetch sections");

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
