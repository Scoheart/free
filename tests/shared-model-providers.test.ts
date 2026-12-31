import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { createSharedModelCatalog, sharedModelIndexUrl } from "../web/src/catalog/shared-model-providers";

const hash = (value: string | Buffer) => createHash("sha256").update(value).digest("hex");
const root = sharedModelIndexUrl.slice(0, -"index.json".length);
const encode = (value: unknown) => JSON.stringify(value) + "\n";
const providers = {
  openrouter: { id: "openrouter", name: "OpenRouter", has_free_models: false, all_models_free: false, free_model_count: 0, aliases: ["Router"], models: {
    "openrouter/free": { id: "openrouter/free", name: "Free Models Router", canonical_model_id: "lab/Model" },
  } },
  teleai: { id: "teleai", name: "TeleAI", has_free_models: false, all_models_free: false, free_model_count: 0, search_names: ["天翼AI开放平台"], models: {} },
};

function fixture() {
  const files = new Map<string, string>();
  const entries: Record<string, unknown> = {};
  for (const [id, provider] of Object.entries(providers)) {
    const shard = encode(provider);
    files.set(root + "providers/" + id + ".json", shard);
    const { models, ...metadata } = provider;
    entries[id] = { ...metadata, hash: hash(shard), bytes: Buffer.byteLength(shard),
      model_count: Object.keys(models).length, types: [], pack: hash(id)[0] };
  }
  const index = { version: 4, providers: entries };
  function setIndex(text = encode(index)) {
    files.set(sharedModelIndexUrl, text);
    files.set(sharedModelIndexUrl + ".sha256", hash(text) + "\n");
  }
  setIndex();
  const calls: string[] = [];
  const fetcher: typeof fetch = async (input, options) => {
    const url = String(input);
    calls.push(url);
    assert.equal(options?.redirect, "error");
    assert.equal(options?.credentials, "omit");
    const body = files.get(url);
    return new Response(body ?? null, { status: body === undefined ? 404 : 200 });
  };
  return { files, index, calls, fetcher, setIndex };
}

test("matches uniquely, fetches only the target shard and shares concurrent verified reads", async () => {
  const f = fixture();
  const load = createSharedModelCatalog(f.fetcher);
  const [a, b] = await Promise.all([
    load({ platform: "Router", model_ids: ["openrouter/free", "OpenRouter/Free"] }),
    load({ provider_id: "openrouter", model: "lab/Model" }),
  ]);
  assert.deepEqual(a, { id: "openrouter", name: "OpenRouter",
    models: [{ id: "openrouter/free", name: "Free Models Router" }] });
  assert.deepEqual(b, a);
  assert.equal(f.calls.length, 3);
  assert.equal(f.calls.filter(url => url.includes("/providers/")).length, 1);
  assert.deepEqual(await load({ platform: "天翼AI开放平台" }), { id: "teleai", name: "TeleAI", models: [] });
  assert.equal(f.calls.length, 4);
  assert.equal((await load({ provider_id: "openrouter", model: "lab/model" }))?.models.length, 0);
  assert.equal(f.calls.length, 4);
});

test("ambiguous or unsafe providers never trigger a shard fetch", async () => {
  const f = fixture();
  const entries = f.index.providers as Record<string, Record<string, unknown>>;
  entries.teleai.aliases = ["OpenRouter"];
  f.setIndex();
  const load = createSharedModelCatalog(f.fetcher);
  assert.equal(await load({ platform: "OpenRouter" }), null);
  assert.equal(await load({ provider_id: "../openrouter" }), null);
  assert.equal(f.calls.length, 2);
});

test("rejects tampering and mixed snapshots without caching failures", async () => {
  const f = fixture();
  const load = createSharedModelCatalog(f.fetcher);
  const checksum = f.files.get(sharedModelIndexUrl + ".sha256")!;
  f.files.set(sharedModelIndexUrl + ".sha256", "0".repeat(64) + "\n");
  await assert.rejects(load({ provider_id: "openrouter" }));
  f.files.set(sharedModelIndexUrl + ".sha256", checksum);
  const shardUrl = root + "providers/openrouter.json";
  const shard = f.files.get(shardUrl)!;
  f.files.set(shardUrl, shard.replace("Free Models Router", "Fake Models Router"));
  await assert.rejects(load({ provider_id: "openrouter" }));
  f.files.set(shardUrl, shard);
  assert.equal((await load({ provider_id: "openrouter", model: "openrouter/free" }))?.models.length, 1);
  assert.equal(f.calls.filter(url => url === sharedModelIndexUrl).length, 2);
  assert.equal(f.calls.filter(url => url === shardUrl).length, 2);
});

test("rejects old versions, duplicate keys, unsafe IDs and invalid metadata", async () => {
  for (const mutate of [
    (f: ReturnType<typeof fixture>) => f.setIndex(encode({ version: 1, providers: f.index.providers })),
    (f: ReturnType<typeof fixture>) => f.setIndex(encode(f.index).replace('"version":4', '"version":4,"version":4')),
    (f: ReturnType<typeof fixture>) => {
      const entries = f.index.providers as Record<string, Record<string, unknown>>;
      entries["../escape"] = { ...entries.openrouter, id: "../escape" }; f.setIndex();
    },
    (f: ReturnType<typeof fixture>) => {
      const entries = f.index.providers as Record<string, Record<string, unknown>>;
      entries.openrouter.hash = "A".repeat(64); f.setIndex();
    },
    (f: ReturnType<typeof fixture>) => {
      const entries = f.index.providers as Record<string, Record<string, unknown>>;
      entries.openrouter.pack = "x"; f.setIndex();
    },
    (f: ReturnType<typeof fixture>) => {
      const entries = f.index.providers as Record<string, Record<string, unknown>>;
      entries.openrouter.types = ["chat", "chat"]; f.setIndex();
    },
  ]) {
    const f = fixture(); mutate(f);
    await assert.rejects(createSharedModelCatalog(f.fetcher)({ provider_id: "openrouter" }));
    assert.equal(f.calls.length, 2);
  }
});

test("rejects wrong sizes, counts, packs and duplicate shard fields", async () => {
  for (const mutate of [
    (f: ReturnType<typeof fixture>) => { (f.index.providers as any).openrouter.bytes++; },
    (f: ReturnType<typeof fixture>) => { (f.index.providers as any).openrouter.model_count++; },
    (f: ReturnType<typeof fixture>) => { (f.index.providers as any).openrouter.pack = hash("other")[0]; },
    (f: ReturnType<typeof fixture>) => {
      const url = root + "providers/openrouter.json";
      const body = f.files.get(url)!.replace('"name":"Free Models Router"', '"name":"Free Models Router","name":"Other"');
      f.files.set(url, body);
      const entry = (f.index.providers as any).openrouter;
      entry.hash = hash(body); entry.bytes = Buffer.byteLength(body);
    },
  ]) {
    const f = fixture(); mutate(f); f.setIndex();
    await assert.rejects(createSharedModelCatalog(f.fetcher)({ provider_id: "openrouter" }));
  }
});

test("rejects redirected responses and mismatched shard identity", async () => {
  const f = fixture();
  const redirected: typeof fetch = async () => {
    const response = new Response("{}");
    Object.defineProperty(response, "redirected", { value: true });
    return response;
  };
  await assert.rejects(createSharedModelCatalog(redirected)({ platform: "OpenRouter" }));
  const entries = f.index.providers as Record<string, Record<string, unknown>>;
  const url = root + "providers/openrouter.json";
  const body = f.files.get(url)!.replace('"id":"openrouter"', '"id":"other"');
  f.files.set(url, body);
  entries.openrouter.hash = hash(body); entries.openrouter.bytes = Buffer.byteLength(body); f.setIndex();
  await assert.rejects(createSharedModelCatalog(f.fetcher)({ provider_id: "openrouter" }));
});

test("does not guess between multiple deployments of the same canonical model", async () => {
  const f = fixture();
  const url = root + "providers/openrouter.json";
  const shard = structuredClone(providers.openrouter);
  Object.assign(shard.models, { second: { id: "second", name: "Second", canonical_model_id: "lab/Model" } });
  const body = encode(shard);
  f.files.set(url, body);
  const entry = (f.index.providers as Record<string, Record<string, unknown>>).openrouter;
  entry.hash = hash(body); entry.bytes = Buffer.byteLength(body); entry.model_count = 2; f.setIndex();
  assert.deepEqual((await createSharedModelCatalog(f.fetcher)({ provider_id: "openrouter", model: "lab/Model" }))?.models, []);
});

test("reads an actual local Registry v4 snapshot when supplied", { skip: !process.env.AI_REGISTRY_MODELS_DIR }, async () => {
  const dir = process.env.AI_REGISTRY_MODELS_DIR!;
  const index = JSON.parse(readFileSync(join(dir, "index.json"), "utf8"));
  assert.equal(index.version, 4);
  const entries = Object.values(index.providers) as { id: string; model_count: number }[];
  assert(entries.some(entry => entry.model_count > 0));
  const fetcher: typeof fetch = async input => {
    const url = String(input);
    assert(url.startsWith(root));
    const path = url.slice(root.length);
    assert(path === "index.json" || path === "index.json.sha256" || /^providers\/[a-z0-9][a-z0-9._-]*\.json$/.test(path));
    return new Response(readFileSync(join(dir, path)).toString("utf8"));
  };
  const load = createSharedModelCatalog(fetcher);
  for (const entry of entries) {
    const reference = await load({ provider_id: entry.id });
    assert.equal(reference?.id, entry.id);
  }
  const entry = entries.find(item => item.model_count > 0)!;
  const shard = JSON.parse(readFileSync(join(dir, "providers", entry.id + ".json"), "utf8"));
  const modelId = Object.keys(shard.models)[0];
  assert.equal((await load({ provider_id: entry.id, model_ids: [modelId] }))?.models[0].id, modelId);
});
