import { useEffect, useMemo, useState } from 'react';
import { ArrowRight, ExternalLink, Eye, EyeOff, KeyRound, LockKeyhole } from 'lucide-react';
import { Constants, LocalStorageKeys } from 'librechat-data-provider';
import {
  useGetModelsQuery,
  useUpdateUserKeysMutation,
  useUserKeyQuery,
} from 'librechat-data-provider/react-query';
import type { FormEvent, ReactNode } from 'react';

type ProviderId = 'groq' | 'openrouter' | 'ollama';

type ProviderChoice = {
  id: ProviderId;
  label: string;
  model: string;
  spec: string;
  hint: string;
};

const providers: ProviderChoice[] = [
  {
    id: 'groq',
    label: 'Groq',
    model: 'openai/gpt-oss-120b',
    spec: 'chatrix-groq',
    hint: 'Quick open-model answers',
  },
  {
    id: 'openrouter',
    label: 'OpenRouter',
    model: 'nvidia/nemotron-3-nano-30b-a3b:free',
    spec: 'chatrix-openrouter',
    hint: 'Access more models',
  },
];
const ollamaProvider: ProviderChoice = {
  id: 'ollama',
  label: 'Ollama',
  model: '',
  spec: '',
  hint: 'Models running on this computer',
};
const CONNECTION_KEY = 'chatrixConnection';
const providerKeyPages: Partial<Record<ProviderId, { label: string; href: string }>> = {
  groq: { label: 'Get a Groq API key', href: 'https://console.groq.com/keys' },
  openrouter: { label: 'Get an OpenRouter API key', href: 'https://openrouter.ai/keys' },
};

function hasCurrentKey(expiry: string | Date | null | undefined): boolean {
  if (!expiry) {
    return false;
  }
  if (expiry === 'never') {
    return true;
  }
  const expiresAt = new Date(expiry).getTime();
  return Number.isFinite(expiresAt) && expiresAt > Date.now();
}

function selectProvider(provider: ProviderChoice, model = provider.model): void {
  if (provider.spec) {
    localStorage.setItem(LocalStorageKeys.LAST_SPEC, provider.spec);
  } else {
    localStorage.removeItem(LocalStorageKeys.LAST_SPEC);
  }
  localStorage.setItem(CONNECTION_KEY, provider.id === 'ollama' ? 'ollama' : 'api');
  localStorage.setItem(
    `${LocalStorageKeys.LAST_CONVO_SETUP}_0`,
    JSON.stringify({
      conversationId: Constants.NEW_CONVO,
      endpoint: provider.id,
      model,
      ...(provider.spec ? { spec: provider.spec } : {}),
    }),
  );
  let previous: Record<string, string> = {};
  try {
    previous = JSON.parse(localStorage.getItem(LocalStorageKeys.LAST_MODEL) || '{}') as Record<string, string>;
  } catch {
    previous = {};
  }
  localStorage.setItem(
    LocalStorageKeys.LAST_MODEL,
    JSON.stringify({ ...previous, [provider.id]: model }),
  );
}

export default function KeyGate({ children }: { children: ReactNode }) {
  const [method, setMethod] = useState<'api' | 'ollama'>(() =>
    localStorage.getItem(CONNECTION_KEY) === 'ollama' ? 'ollama' : 'api',
  );
  const [ollamaConnected, setOllamaConnected] = useState(() => localStorage.getItem(CONNECTION_KEY) === 'ollama');
  const [ollamaModels, setOllamaModels] = useState<string[]>([]);
  const [ollamaLoading, setOllamaLoading] = useState(false);
  const [providerId, setProviderId] = useState<ProviderId>('groq');
  const [ollamaModel, setOllamaModel] = useState('');
  const [apiKey, setApiKey] = useState('');
  const [revealKey, setRevealKey] = useState(false);
  const [selectionReady, setSelectionReady] = useState(false);
  const [groqModelsReady, setGroqModelsReady] = useState(false);
  const [error, setError] = useState('');
  const groqKey = useUserKeyQuery('groq');
  const openrouterKey = useUserKeyQuery('openrouter');
  const modelsQuery = useGetModelsQuery();
  const saveKey = useUpdateUserKeysMutation();
  const provider = providers.find((item) => item.id === providerId) ?? providers[0];
  const isLoading = groqKey.isLoading || openrouterKey.isLoading || (method === 'ollama' && ollamaLoading);
  const hasQueryError = groqKey.isError || openrouterKey.isError;
  const activeProviders = useMemo(
    () =>
      [...providers, ...(ollamaConnected && ollamaModels.length ? [ollamaProvider] : [])].filter((item) => {
        if (item.id === 'ollama') return true;
        const expiry = item.id === 'groq' ? groqKey.data?.expiresAt : openrouterKey.data?.expiresAt;
        return hasCurrentKey(expiry);
      }),
    [groqKey.data?.expiresAt, openrouterKey.data?.expiresAt, ollamaModels, ollamaConnected],
  );

  const refreshOllamaModels = async (): Promise<string[]> => {
    setOllamaLoading(true);
    try {
      const response = await fetch('/api/auth/chatrix-ollama-models', { credentials: 'same-origin' });
      if (!response.ok) throw new Error('Ollama unavailable');
      const data = (await response.json()) as { models?: string[] };
      const models = Array.isArray(data.models) ? data.models : [];
      setOllamaModels(models);
      return models;
    } catch {
      setOllamaModels([]);
      return [];
    } finally {
      setOllamaLoading(false);
    }
  };

  useEffect(() => {
    if (method === 'ollama') void refreshOllamaModels();
  }, []);

  useEffect(() => {
    if (isLoading || (hasQueryError && method === 'api') || activeProviders.length === 0) {
      setSelectionReady(false);
      return;
    }
    let savedEndpoint: string | undefined;
    try {
      const stored = localStorage.getItem(`${LocalStorageKeys.LAST_CONVO_SETUP}_0`);
      savedEndpoint = stored ? (JSON.parse(stored) as { endpoint?: string }).endpoint : undefined;
    } catch {
      savedEndpoint = undefined;
    }
    const selected = activeProviders.find((item) => item.id === savedEndpoint) ?? activeProviders[0];
    if (selected.id === 'groq' && !groqModelsReady) {
      setSelectionReady(false);
      let cancelled = false;
      void modelsQuery.refetch().finally(() => {
        if (!cancelled) setGroqModelsReady(true);
      });
      return () => {
        cancelled = true;
      };
    }
    if (selected.id === 'ollama') {
      let savedModel = '';
      try {
        savedModel = JSON.parse(localStorage.getItem(`${LocalStorageKeys.LAST_CONVO_SETUP}_0`) || '{}').model ?? '';
      } catch {
        savedModel = '';
      }
      selectProvider(selected, ollamaModels.includes(savedModel) ? savedModel : ollamaModels[0]);
    } else if (selected.id === 'groq') {
      let savedModel = '';
      try {
        savedModel = JSON.parse(localStorage.getItem(`${LocalStorageKeys.LAST_CONVO_SETUP}_0`) || '{}').model ?? '';
      } catch {
        savedModel = '';
      }
      const available = modelsQuery.data?.groq ?? [];
      const nextModel = available.includes(savedModel)
        ? savedModel
        : available.includes(selected.model)
          ? selected.model
          : available[0] ?? selected.model;
      if (selected.id !== savedEndpoint || savedModel !== nextModel) selectProvider(selected, nextModel);
    } else if (selected.id !== savedEndpoint) {
      selectProvider(selected);
    }
    setSelectionReady(true);
  }, [activeProviders, groqModelsReady, hasQueryError, isLoading, method, ollamaModels, modelsQuery.data?.groq]);

  if (selectionReady && activeProviders.length > 0) {
    return <>{children}</>;
  }

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (method === 'ollama') {
      const available = await refreshOllamaModels();
      if (available.length === 0) {
        setError('Ollama is unavailable or has no downloaded models. Start Ollama and pull a model, then retry.');
        return;
      }
      selectProvider(ollamaProvider, available.includes(ollamaModel) ? ollamaModel : available[0]);
      setOllamaConnected(true);
      setSelectionReady(true);
      return;
    }
    const value = apiKey.trim();
    if (value.length < 8) {
      setError('Enter a valid API key to continue.');
      return;
    }
    setError('');
    try {
      await saveKey.mutateAsync({
        name: provider.id,
        value: JSON.stringify({ apiKey: value, baseURL: '' }),
        expiresAt: '',
      });
      if (provider.id === 'groq') {
        const result = await modelsQuery.refetch();
        const available = result.data?.groq ?? [];
        selectProvider(provider, available.includes(provider.model) ? provider.model : available[0] ?? provider.model);
      } else {
        selectProvider(provider);
      }
      setApiKey('');
    } catch {
      setError('The key could not be saved. Please try again.');
    }
  };

  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#090d1a] px-5 py-12 text-[#f4f6ff]">
      <div className="pointer-events-none absolute inset-0 opacity-40" style={{ backgroundImage: 'linear-gradient(#7584bf14 1px, transparent 1px), linear-gradient(90deg, #7584bf14 1px, transparent 1px)', backgroundSize: '42px 42px' }} />
      <div className="pointer-events-none absolute -top-48 left-1/2 h-[38rem] w-[38rem] -translate-x-1/2 rounded-full bg-[#3157b5] opacity-[0.15] blur-[110px]" />
      <section className="relative w-full max-w-[34rem] rounded-[2rem] border border-white/10 bg-[#12182a]/95 p-6 shadow-[0_35px_100px_#0008] sm:p-9" aria-labelledby="key-gate-title">
        <div className="mb-9 flex items-center gap-3">
          <img src="/assets/chatrix-logo.png" alt="Chatrix" className="h-10 w-auto rounded-lg bg-white px-2.5 py-1" />
        </div>
        <div className="mb-7 flex h-10 w-10 items-center justify-center rounded-xl border border-[#7b9efb]/25 bg-[#344a84]/20 text-[#a6c5ff]"><KeyRound className="h-5 w-5" aria-hidden="true" /></div>
        <h1 id="key-gate-title" className="text-3xl font-semibold tracking-[-0.04em] sm:text-[2.15rem]">Your workspace starts here.</h1>
        <p className="mt-3 text-sm leading-6 text-[#a9b2c9]">This local edition runs directly on your Chatrix host. Choose an installed Ollama model, or connect Groq or OpenRouter with your own API key. No account is needed.</p>
        <form onSubmit={(event) => void submit(event)} className="mt-8 space-y-6">
          <fieldset>
            <legend className="mb-3 text-xs font-semibold uppercase tracking-[0.16em] text-[#8492b4]">How do you want to connect?</legend>
            <div className="grid grid-cols-2 gap-2">
              <button type="button" aria-pressed={method === 'ollama'} onClick={() => { setMethod('ollama'); setError(''); void refreshOllamaModels(); }} className={`rounded-xl border p-4 text-left ${method === 'ollama' ? 'border-[#87a9ff] bg-[#25427b]/35' : 'border-white/10 bg-white/[0.025]'}`}><span className="block text-sm font-semibold">Ollama</span><span className="mt-1 block text-xs text-[#9ba7c1]">Local models, no API key</span></button>
              <button type="button" aria-pressed={method === 'api'} onClick={() => { setMethod('api'); setError(''); }} className={`rounded-xl border p-4 text-left ${method === 'api' ? 'border-[#87a9ff] bg-[#25427b]/35' : 'border-white/10 bg-white/[0.025]'}`}><span className="block text-sm font-semibold">API key</span><span className="mt-1 block text-xs text-[#9ba7c1]">Groq or OpenRouter</span></button>
            </div>
          </fieldset>
          {method === 'ollama' ? (
            <div><label htmlFor="chatrix-ollama-model" className="mb-2 block text-sm font-medium">Installed Ollama model</label><select id="chatrix-ollama-model" value={ollamaModel || ollamaModels[0] || ''} onChange={(event) => setOllamaModel(event.target.value)} disabled={!ollamaModels.length} className="w-full rounded-xl border border-white/15 bg-[#0b1020] px-4 py-3.5 text-sm text-white">{ollamaModels.length ? ollamaModels.map((model) => <option key={model} value={model}>{model}</option>) : <option value="">No models found on localhost:11434</option>}</select><p className="mt-2 text-xs text-[#8492af]">Ollama must run on the same computer as the Chatrix server. Run <code>ollama pull llama3.2</code> to install a model.</p></div>
          ) : <>
          <fieldset>
            <legend className="mb-3 text-xs font-semibold uppercase tracking-[0.16em] text-[#8492b4]">Choose a provider</legend>
            <div className="grid gap-2 sm:grid-cols-3">
              {providers.map((item) => (
                <button key={item.id} type="button" aria-pressed={providerId === item.id} onClick={() => { setProviderId(item.id); setError(''); }} className={`rounded-xl border px-3 py-3.5 text-left transition-colors ${providerId === item.id ? 'border-[#87a9ff] bg-[#25427b]/35' : 'border-white/10 bg-white/[0.025] hover:border-white/25'}`}>
                  <span className="block text-sm font-semibold">{item.label}</span>
                  <span className="mt-1 block text-[11px] leading-4 text-[#9ba7c1]">{item.hint}</span>
                </button>
              ))}
            </div>
          </fieldset>
          <div>
            <div className="mb-2 flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
              <label htmlFor="chatrix-api-key" className="text-sm font-medium">{provider.label} API key</label>
              {providerKeyPages[provider.id] && (
                <a
                  href={providerKeyPages[provider.id]?.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 rounded text-xs font-medium text-[#a9c4ff] underline-offset-4 hover:text-white hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#a9c4ff]"
                >
                  {providerKeyPages[provider.id]?.label}
                  <ExternalLink className="h-3 w-3" aria-hidden="true" />
                </a>
              )}
            </div>
            <div className="flex items-center rounded-xl border border-white/15 bg-[#0b1020] focus-within:border-[#8cadff]">
              <input id="chatrix-api-key" type={revealKey ? 'text' : 'password'} value={apiKey} onChange={(event) => setApiKey(event.target.value)} autoComplete="off" spellCheck={false} placeholder="Paste your API key" className="min-w-0 flex-1 bg-transparent px-4 py-3.5 text-sm text-white outline-none placeholder:text-[#687792]" disabled={saveKey.isLoading || isLoading} required />
              <button type="button" onClick={() => setRevealKey((value) => !value)} aria-label={revealKey ? 'Hide API key' : 'Show API key'} className="mr-2 rounded-lg p-2 text-[#98a7c4] hover:bg-white/10 hover:text-white">{revealKey ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}</button>
            </div>
            {error && <p role="alert" className="mt-2 text-sm text-[#ffaaa8]">{error}</p>}
            {hasQueryError && <p role="alert" className="mt-2 text-sm text-[#ffaaa8]">Could not check saved keys. Reload the page to try again.</p>}
          </div>
          </>}
          {error && method === 'ollama' && <p role="alert" className="text-sm text-[#ffaaa8]">{error}</p>}
          <button type="submit" disabled={saveKey.isLoading || isLoading || (method === 'api' && hasQueryError)} className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#e8eeff] px-5 py-3.5 text-sm font-semibold text-[#111b37] transition-colors hover:bg-white disabled:cursor-not-allowed disabled:opacity-50">
            {saveKey.isLoading ? 'Saving key…' : method === 'ollama' ? 'Connect Ollama' : 'Enter Chatrix'} <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </form>
        {method === 'api' && <p className="mt-6 flex items-start gap-2 text-xs leading-5 text-[#8492af]"><LockKeyhole className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />Your provider key is saved to this local workspace account. Change or remove it later in Settings → Data → Provider API Keys.</p>}
      </section>
    </main>
  );
}
