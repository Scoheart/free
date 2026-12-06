import assert from 'node:assert/strict';
import { test } from 'node:test';
import { findSharedOfferModels, loadSharedModelProviders } from '../web/src/catalog/shared-model-providers';

const snapshot = {
  openrouter: {
    name: 'OpenRouter',
    models: { 'openrouter/free': { name: 'Free Models Router' } },
  },
  teleai: {
    name: 'TeleAI (中国电信星辰 MaaS)',
    search_names: ['天翼AI开放平台'],
    models: {},
  },
};

test('joins an offer to the same exact provider and model keys used by Gateway', () => {
  const reference = findSharedOfferModels(snapshot, {
    platform: 'OpenRouter', models: [{ name: 'openrouter/free' }, { name: 'OpenRouter/Free' }],
  });
  assert.deepEqual(reference, {
    id: 'openrouter',
    name: 'OpenRouter',
    models: [{ id: 'openrouter/free', name: 'Free Models Router' }],
  });
  assert.deepEqual(findSharedOfferModels(snapshot, { platform: '天翼AI开放平台', model: 'Xing4.1-Preview' }), {
    id: 'teleai', name: 'TeleAI (中国电信星辰 MaaS)', models: [],
  });
  assert.equal(findSharedOfferModels(snapshot, { platform: 'Unknown' }), null);
});

test('keeps an ambiguous name unresolved and accepts an explicit provider ID', () => {
  const ambiguous = { ...snapshot, relay: { name: 'OpenRouter', models: {} } };
  assert.equal(findSharedOfferModels(ambiguous, { platform: 'OpenRouter' }), null);
  assert.equal(findSharedOfferModels(ambiguous, { provider_id: 'openrouter', model_ids: ['openrouter/free'] })?.models.length, 1);
});

test('loads the published model catalog when requested', async () => {
  const catalog = await loadSharedModelProviders(async (input) => {
    assert.equal(String(input), 'https://raw.githubusercontent.com/Scoheart/model-providers/main/dist/models/model-providers.json');
    return Response.json(snapshot);
  });
  assert.deepEqual(catalog, snapshot);
});
