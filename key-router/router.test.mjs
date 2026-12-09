import assert from 'node:assert/strict';
import test from 'node:test';
import { loadProvidersFromEnv } from './providers.mjs';
import { KeySwapRouter } from './router.mjs';

test('swaps from rate-limited 429 key to second healthy key on same provider', async () => {
  const providers = loadProvidersFromEnv({
    GROQ_API_KEYS: 'gsk_key_one_1234,gsk_key_two_5678',
    ENABLE_OLLAMA_FALLBACK: 'false',
  });

  const seenAuth = [];
  const mockFetch = async (_url, init) => {
    seenAuth.push(init.headers.Authorization);
    if (init.headers.Authorization.includes('gsk_key_one')) {
      return new Response('rate limited', { status: 429 });
    }
    return new Response(JSON.stringify({ id: 'ok', choices: [{ message: { content: 'hi' } }] }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  };

  const router = new KeySwapRouter(providers, mockFetch);
  const res = await router.chatCompletions({ model: 'auto', messages: [{ role: 'user', content: 'hi' }] });

  assert.equal(res.ok, true);
  assert.equal(res.provider, 'groq');
  assert.equal(res.keyId, 'groq#1');
  assert.deepEqual(seenAuth, ['Bearer gsk_key_one_1234', 'Bearer gsk_key_two_5678']);

  const st = router.status();
  assert.equal(st[0].healthyKeys, 1);
  assert.equal(st[0].keys[0].healthy, false);
  assert.equal(st[0].keys[1].ok, 1);
});

test('fails over across providers when all keys on first provider fail', async () => {
  const providers = loadProvidersFromEnv({
    GROQ_API_KEYS: 'gsk_bad_key',
    GEMINI_API_KEYS: 'AIza_good_key',
    ENABLE_OLLAMA_FALLBACK: 'false',
  });

  const mockFetch = async (url) => {
    if (url.includes('groq.com')) {
      return new Response('invalid key', { status: 401 });
    }
    return new Response(JSON.stringify({ id: 'gem-ok' }), { status: 200 });
  };

  const router = new KeySwapRouter(providers, mockFetch);
  const res = await router.chatCompletions({ model: 'auto', messages: [{ role: 'user', content: 'study' }] });

  assert.equal(res.ok, true);
  assert.equal(res.provider, 'gemini');
  assert.equal(res.keyId, 'gemini#0');
});

test('routes task-tier models (auto:fast, auto:code) to tier-appropriate models', async () => {
  const providers = loadProvidersFromEnv({
    GROQ_API_KEYS: 'gsk_tier_key',
    MISTRAL_API_KEYS: 'mis_tier_key',
    ENABLE_OLLAMA_FALLBACK: 'false',
  });

  const sentModels = [];
  const mockFetch = async (_url, init) => {
    sentModels.push(JSON.parse(init.body).model);
    return new Response(JSON.stringify({ id: 'tier-ok' }), { status: 200 });
  };

  const router = new KeySwapRouter(providers, mockFetch);
  await router.chatCompletions({ model: 'auto:fast', messages: [{ role: 'user', content: 'hi' }] });
  assert.equal(sentModels[0], 'llama-3.1-8b-instant');
});

