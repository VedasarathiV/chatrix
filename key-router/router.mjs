/**
 * Automatic API-key & provider rotation + failover engine.
 * Rotates healthy keys round-robin per provider and transparently swaps to
 * the next key or next provider on 401/402/403/429/5xx/network errors.
 */

export const COOLDOWN_MS = {
  rateLimit: 60_000,      // 429
  authOrQuota: 15 * 60_000, // 401 / 402 / 403
  serverError: 30_000,    // 5xx / timeout
};

export function maskKey(key) {
  if (!key || key === 'ollama') return key || '';
  if (key.length <= 8) return '****';
  return `${key.slice(0, 4)}...${key.slice(-4)}`;
}

export class KeySwapRouter {
  constructor(providers, fetchImpl = globalThis.fetch) {
    this.providers = providers;
    this.fetch = fetchImpl;
  }

  /** Pick the next healthy key for a provider using round-robin. */
  _nextHealthyKey(provider, now = Date.now()) {
    const n = provider.keys.length;
    for (let i = 0; i < n; i++) {
      const idx = (provider.cursor + i) % n;
      const slot = provider.keys[idx];
      if (slot.cooldownUntil <= now) {
        provider.cursor = (idx + 1) % n;
        return slot;
      }
    }
    return null;
  }

  _markFailed(slot, status, now = Date.now()) {
    slot.fail += 1;
    slot.lastStatus = status;
    if (status === 429) {
      slot.cooldownUntil = now + COOLDOWN_MS.rateLimit;
    } else if (status === 401 || status === 402 || status === 403) {
      slot.cooldownUntil = now + COOLDOWN_MS.authOrQuota;
    } else {
      slot.cooldownUntil = now + COOLDOWN_MS.serverError;
    }
  }

  _orderedProviders(requestedModel) {
    if (!requestedModel || requestedModel === 'auto' || requestedModel.startsWith('auto:')) {
      return this.providers;
    }
    const prefix = requestedModel.includes(':') ? requestedModel.split(':')[0] : null;
    if (prefix) {
      const exact = this.providers.filter((p) => p.id === prefix);
      const rest = this.providers.filter((p) => p.id !== prefix);
      if (exact.length) return [...exact, ...rest];
    }
    return this.providers;
  }

  _resolveModel(provider, requestedModel) {
    if (!requestedModel || requestedModel === 'auto') {
      return provider.defaultModel;
    }
    if (requestedModel.startsWith('auto:')) {
      const tier = requestedModel.slice(5);
      const tierMap = {
        fast: { groq: 'llama-3.1-8b-instant', gemini: 'gemini-2.5-flash', cerebras: 'llama3.1-8b' },
        code: { mistral: 'codestral-latest', huggingface: 'Qwen/Qwen2.5-72B-Instruct', groq: 'llama-3.3-70b-versatile' },
        reasoning: { gemini: 'gemini-2.5-pro', groq: 'openai/gpt-oss-120b', openrouter: 'meta-llama/llama-3.3-70b-instruct:free' },
        study: { groq: 'llama-3.3-70b-versatile', gemini: 'gemini-2.5-flash', openrouter: 'nvidia/nemotron-3-nano-30b-a3b:free' },
      };
      return tierMap[tier]?.[provider.id] || provider.defaultModel;
    }
    if (requestedModel.startsWith(`${provider.id}:`)) {
      return requestedModel.slice(provider.id.length + 1) || provider.defaultModel;
    }
    return provider.defaultModel;
  }

  async chatCompletions(payload, nowFn = Date.now) {
    const ordered = this._orderedProviders(payload?.model);
    const errors = [];

    for (const provider of ordered) {
      const attempts = provider.keys.length;
      for (let a = 0; a < attempts; a++) {
        const now = nowFn();
        const slot = this._nextHealthyKey(provider, now);
        if (!slot) break;

        const targetModel = this._resolveModel(provider, payload?.model);
        const body = JSON.stringify({ ...payload, model: targetModel });

        try {
          const resp = await this.fetch(`${provider.baseURL}/chat/completions`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${slot.apiKey}`,
            },
            body,
          });

          if (resp.ok) {
            slot.ok += 1;
            slot.lastStatus = resp.status;
            return { ok: true, response: resp, provider: provider.id, keyId: slot.id, model: targetModel };
          }

          this._markFailed(slot, resp.status, now);
          const errText = await resp.text().catch(() => '');
          errors.push({ provider: provider.id, keyId: slot.id, status: resp.status, detail: errText.slice(0, 200) });
        } catch (err) {
          this._markFailed(slot, 503, now);
          errors.push({ provider: provider.id, keyId: slot.id, status: 503, detail: err?.message || 'Network error' });
        }
      }
    }

    return { ok: false, status: 503, errors };
  }

  /** Proxy OpenAI-compatible audio transcriptions across Groq Whisper keys. */
  async audioTranscriptions(rawBody, contentType, nowFn = Date.now) {
    const groq = this.providers.find((p) => p.id === 'groq');
    if (!groq) {
      return { ok: false, status: 503, errors: [{ provider: 'groq', detail: 'No GROQ_API_KEYS configured for Whisper' }] };
    }
    const errors = [];
    for (let a = 0; a < groq.keys.length; a++) {
      const now = nowFn();
      const slot = this._nextHealthyKey(groq, now);
      if (!slot) break;
      try {
        const resp = await this.fetch(`${groq.baseURL}/audio/transcriptions`, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${slot.apiKey}`,
            ...(contentType ? { 'Content-Type': contentType } : {}),
          },
          body: rawBody,
        });
        if (resp.ok) {
          slot.ok += 1;
          slot.lastStatus = resp.status;
          return { ok: true, response: resp, provider: 'groq', keyId: slot.id };
        }
        this._markFailed(slot, resp.status, now);
        errors.push({ provider: 'groq', keyId: slot.id, status: resp.status });
      } catch (err) {
        this._markFailed(slot, 503, now);
        errors.push({ provider: 'groq', keyId: slot.id, status: 503, detail: err?.message || 'Network error' });
      }
    }
    return { ok: false, status: 503, errors };
  }

  status(now = Date.now()) {
    return this.providers.map((p) => ({
      id: p.id,
      label: p.label,
      defaultModel: p.defaultModel,
      models: p.models || [p.defaultModel],
      context: p.context || '128k',
      monthlyTokens: p.monthlyTokens || 0,
      totalKeys: p.keys.length,
      healthyKeys: p.keys.filter((k) => k.cooldownUntil <= now).length,
      totalOk: p.keys.reduce((s, k) => s + k.ok, 0),
      totalFail: p.keys.reduce((s, k) => s + k.fail, 0),
      totalTokens: p.keys.reduce((s, k) => s + (k.tokens || 0), 0),
      keys: p.keys.map((k) => ({
        id: k.id,
        key: maskKey(k.apiKey),
        rawKeyHash: k.apiKey === 'ollama' ? 'ollama' : k.apiKey.slice(-6),
        source: k.source || 'env',
        healthy: k.cooldownUntil <= now,
        cooldownSecondsLeft: Math.max(0, Math.ceil((k.cooldownUntil - now) / 1000)),
        ok: k.ok,
        fail: k.fail,
        tokens: k.tokens || 0,
        lastStatus: k.lastStatus,
      })),
    }));
  }
}

