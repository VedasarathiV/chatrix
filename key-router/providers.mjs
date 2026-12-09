import fs from 'node:fs';
import path from 'node:path';

/**
 * FreeLLMAPI-inspired multi-provider catalog for Chatrix Key Router.
 * Reads keys from both env vars (e.g. GROQ_API_KEYS=k1,k2) and local
 * persistent vault (key-router/keys.json).
 */

export const PROVIDER_DEFS = [
  {
    id: 'groq',
    label: 'Groq',
    envVar: 'GROQ_API_KEYS',
    fallbackEnvVar: 'GROQ_API_KEY',
    baseURL: 'https://api.groq.com/openai/v1',
    defaultModel: 'llama-3.3-70b-versatile',
    models: ['llama-3.3-70b-versatile', 'llama-3.1-8b-instant', 'openai/gpt-oss-120b'],
    context: '128k',
    monthlyTokens: 15_000_000,
  },
  {
    id: 'gemini',
    label: 'Google Gemini',
    envVar: 'GEMINI_API_KEYS',
    fallbackEnvVar: 'GEMINI_API_KEY',
    baseURL: 'https://generativelanguage.googleapis.com/v1beta/openai',
    defaultModel: 'gemini-2.5-flash',
    models: ['gemini-2.5-flash', 'gemini-2.5-pro'],
    context: '1M',
    monthlyTokens: 30_000_000,
  },
  {
    id: 'cerebras',
    label: 'Cerebras',
    envVar: 'CEREBRAS_API_KEYS',
    fallbackEnvVar: 'CEREBRAS_API_KEY',
    baseURL: 'https://api.cerebras.ai/v1',
    defaultModel: 'llama-3.3-70b',
    models: ['llama-3.3-70b', 'llama3.1-8b'],
    context: '128k',
    monthlyTokens: 30_000_000,
  },
  {
    id: 'openrouter',
    label: 'OpenRouter',
    envVar: 'OPENROUTER_API_KEYS',
    fallbackEnvVar: 'OPENROUTER_API_KEY',
    baseURL: 'https://openrouter.ai/api/v1',
    defaultModel: 'nvidia/nemotron-3-nano-30b-a3b:free',
    models: ['nvidia/nemotron-3-nano-30b-a3b:free', 'meta-llama/llama-3.3-70b-instruct:free'],
    context: '128k',
    monthlyTokens: 10_000_000,
  },
  {
    id: 'mistral',
    label: 'Mistral',
    envVar: 'MISTRAL_API_KEYS',
    fallbackEnvVar: 'MISTRAL_API_KEY',
    baseURL: 'https://api.mistral.ai/v1',
    defaultModel: 'mistral-small-latest',
    models: ['mistral-small-latest', 'codestral-latest'],
    context: '128k',
    monthlyTokens: 10_000_000,
  },
  {
    id: 'nvidia',
    label: 'NVIDIA NIM',
    envVar: 'NVIDIA_API_KEYS',
    fallbackEnvVar: 'NVIDIA_API_KEY',
    baseURL: 'https://integrate.api.nvidia.com/v1',
    defaultModel: 'meta/llama-3.3-70b-instruct',
    models: ['meta/llama-3.3-70b-instruct'],
    context: '128k',
    monthlyTokens: 5_000_000,
  },
  {
    id: 'huggingface',
    label: 'HuggingFace Router',
    envVar: 'HUGGINGFACE_API_KEYS',
    fallbackEnvVar: 'HF_TOKEN',
    baseURL: 'https://router.huggingface.co/v1',
    defaultModel: 'Qwen/Qwen2.5-72B-Instruct',
    models: ['Qwen/Qwen2.5-72B-Instruct'],
    context: '32k',
    monthlyTokens: 5_000_000,
  },
  {
    id: 'ollama',
    label: 'Ollama (Local)',
    envVar: 'OLLAMA_BASE_URL',
    fallbackEnvVar: null,
    baseURL: 'http://127.0.0.1:11434/v1',
    defaultModel: 'llama3.2',
    models: ['llama3.2', 'qwen2.5:7b'],
    context: '128k',
    monthlyTokens: 0,
    noKeyRequired: true,
  },
];

export function parseKeyList(raw) {
  if (!raw || typeof raw !== 'string') return [];
  return raw
    .split(/[\n,;]+/)
    .map((s) => s.trim())
    .filter((s) => s && s !== 'user_provided' && !s.startsWith('your_'));
}

export function loadVaultKeys(vaultPath) {
  try {
    if (!vaultPath || !fs.existsSync(vaultPath)) return {};
    const parsed = JSON.parse(fs.readFileSync(vaultPath, 'utf8'));
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function saveVaultKeys(vaultPath, data) {
  if (!vaultPath) return;
  fs.mkdirSync(path.dirname(vaultPath), { recursive: true });
  fs.writeFileSync(vaultPath, JSON.stringify(data, null, 2), { mode: 0o600 });
}

export function loadProvidersFromEnv(env = process.env, vaultPath = null) {
  const vault = loadVaultKeys(vaultPath);
  const pool = [];
  if (Array.isArray(vault.__custom)) {
    for (const c of vault.__custom) {
      if (c?.baseURL && c?.apiKey) {
        pool.push({
          id: c.id || 'custom',
          label: c.label || 'Custom OpenAI Endpoint',
          baseURL: c.baseURL.replace(/\/$/, ''),
          defaultModel: c.model || 'gpt-4o-mini',
          models: [c.model || 'gpt-4o-mini'],
          context: '128k',
          monthlyTokens: 0,
          keys: [{ id: `${c.id || 'custom'}#0`, apiKey: c.apiKey, source: 'vault', cooldownUntil: 0, ok: 0, fail: 0, tokens: 0, lastStatus: null }],
          cursor: 0,
        });
      }
    }
  }
  for (const def of PROVIDER_DEFS) {
    if (def.noKeyRequired) {
      const enabled = env.ENABLE_OLLAMA_FALLBACK !== 'false';
      const customBase = (env.OLLAMA_BASE_URL || def.baseURL).replace(/\/$/, '');
      if (enabled) {
        pool.push({
          ...def,
          baseURL: customBase,
          keys: [{ id: `${def.id}#0`, apiKey: 'ollama', source: 'local', cooldownUntil: 0, ok: 0, fail: 0, tokens: 0, lastStatus: null }],
          cursor: 0,
        });
      }
      continue;
    }
    const rawEnv = env[def.envVar] || (def.fallbackEnvVar ? env[def.fallbackEnvVar] : '');
    const envKeys = parseKeyList(rawEnv);
    const vaultKeys = Array.isArray(vault[def.id]) ? vault[def.id].filter(Boolean) : [];
    const merged = [...new Set([...envKeys, ...vaultKeys])];
    if (merged.length > 0) {
      pool.push({
        ...def,
        keys: merged.map((apiKey, idx) => ({
          id: `${def.id}#${idx}`,
          apiKey,
          source: envKeys.includes(apiKey) ? 'env' : 'vault',
          cooldownUntil: 0,
          ok: 0,
          fail: 0,
          tokens: 0,
          lastStatus: null,
        })),
        cursor: 0,
      });
    }
  }
  return pool;
}

