import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import test from "node:test";
import { readRegistryOffers } from "../scripts/registry-offers.mjs";

function feed(overrides = {}) {
  const topics = {
    models: [{ id: "model", free_terms: "10 per day" }],
    agents: [{ id: "assistant", expired: true }],
    mcps: [{ id: "search", section: "provider" }, { id: "tools", section: "agent" }],
    ...overrides,
  };
  return async path => {
    const bytes = Buffer.from(JSON.stringify(topics[path.split("/")[0]].map(item=>({free_quota:{status:"unknown",reason:"no_terms"},...item}))));
    return path.endsWith(".sha256") ? createHash("sha256").update(bytes).digest("hex") : bytes;
  };
}

test("Free maps Registry snapshots to stable pages and keeps archived offers", async () => {
  const result = await readRegistryOffers(feed());
  assert.deepEqual(result.provider.map(i => i.id), ["model", "search"]);
  assert.equal(result.provider[0].free_terms, "10 per day");
  assert.deepEqual(result.agent.map(i => i.id), ["tools", "assistant"]);
  assert.ok(result.agent[1].expired);
});

test("bad checksums, duplicate IDs and invalid records stop the build", async () => {
  const read = feed();
  await assert.rejects(readRegistryOffers(path => path === "models/offers.json" ? "[]" : read(path)), /checksum/);
  for (const examples of [[{id:"missing",free_quota:null}],[], [{ id: "model" }], [{ id: "../escape" }], [{ id: "bad", section: "compute" }]]) {
    await assert.rejects(readRegistryOffers(feed({ agents: examples })));
  }
  await assert.rejects(readRegistryOffers(feed({ mcps: [{ id: "missing-section" }] })));
});
