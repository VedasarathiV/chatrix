import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PROVIDER_DEFS, loadProvidersFromEnv, loadVaultKeys, parseKeyList, saveVaultKeys } from './providers.mjs';
import { KeySwapRouter } from './router.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const VAULT_PATH = path.join(__dirname, 'keys.json');
const USAGE_PATH = path.join(__dirname, 'usage.json');
const PORT = Number(process.env.KEY_ROUTER_PORT || 3099);
const HOST = process.env.KEY_ROUTER_HOST || '127.0.0.1';

const router = new KeySwapRouter(loadProvidersFromEnv(process.env, VAULT_PATH));

function loadUsage() {
  try {
    if (fs.existsSync(USAGE_PATH)) return JSON.parse(fs.readFileSync(USAGE_PATH, 'utf8'));
  } catch { /* ignore */ }
  return { month: new Date().toISOString().slice(0, 7), requests: 0, tokens: 0, byProvider: {} };
}

function recordUsage(providerId, tokens = 0) {
  const month = new Date().toISOString().slice(0, 7);
  const u = loadUsage();
  const data = u.month === month ? u : { month, requests: 0, tokens: 0, byProvider: {} };
  data.requests += 1;
  data.tokens += tokens;
  data.byProvider[providerId] = (data.byProvider[providerId] || 0) + tokens;
  try {
    fs.writeFileSync(USAGE_PATH, JSON.stringify(data, null, 2));
  } catch { /* ignore */ }
}

function reloadProviders() {
  router.providers = loadProvidersFromEnv(process.env, VAULT_PATH);
}

function sendJson(res, status, data, extraHeaders = {}) {
  res.writeHead(status, {
    'Content-Type': 'application/json',
    'Access-Control-Allow-Origin': '*',
    ...extraHeaders,
  });
  res.end(JSON.stringify(data));
}

async function readRawBody(req) {
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  return Buffer.concat(chunks);
}

const DASHBOARD_HTML = `<!doctype html>
<html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Chatrix Key-Router — FreeLLMAPI Architecture</title>
<style>
  body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; background:#f8fafc; color:#0f172a; margin:0; padding:20px; }
  .wrap { max-width:1100px; margin:0 auto; }
  .head { display:flex; flex-wrap:wrap; justify-content:space-between; align-items:center; gap:12px; margin-bottom:16px; }
  h1 { margin:0; font-size:22px; }
  .sub { margin:4px 0 0; color:#475569; font-size:13px; }
  .tabs { display:flex; gap:8px; margin-bottom:16px; flex-wrap:wrap; }
  .tab { min-height:36px; padding:0 14px; border-radius:10px; border:1px solid #cbd5e1; background:#fff; color:#334155; font-size:13px; font-weight:600; cursor:pointer; }
  .tab.active { background:#0f2942; color:#fff; border-color:#0f2942; }
  .stats { display:grid; grid-template-columns:repeat(auto-fit,minmax(200px,1fr)); gap:12px; margin-bottom:16px; }
  .stat, .card, .bar { background:#fff; border:1px solid #cbd5e1; border-radius:14px; padding:16px; }
  .stat .k { font-size:11px; font-weight:700; text-transform:uppercase; color:#64748b; }
  .stat .v { font-size:24px; font-weight:800; margin-top:4px; }
  .bar { margin-bottom:16px; display:flex; flex-wrap:wrap; gap:10px; align-items:end; }
  label { display:flex; flex-direction:column; gap:4px; font-size:12px; font-weight:600; color:#334155; }
  select, input { min-height:38px; border:1px solid #cbd5e1; border-radius:10px; padding:0 10px; font-size:13px; background:#fff; }
  input.key { min-width:240px; flex:1; }
  button { min-height:38px; border:0; border-radius:10px; padding:0 14px; font-size:13px; font-weight:700; cursor:pointer; background:#0f2942; color:#fff; }
  button.sec { background:#f1f5f9; color:#0f172a; border:1px solid #cbd5e1; }
  button.danger { background:#fee2e2; color:#991b1b; }
  .grid { display:grid; grid-template-columns:repeat(auto-fit,minmax(310px,1fr)); gap:12px; }
  .row { display:flex; justify-content:space-between; align-items:center; gap:8px; }
  .pill { font-size:11px; font-weight:700; padding:3px 9px; border-radius:999px; background:#fef3c7; color:#92400e; }
  .ok { background:#dcfce7; color:#166534; }
  .bad { background:#fee2e2; color:#991b1b; }
  table { width:100%; border-collapse:collapse; margin-top:10px; font-size:12px; }
  th, td { text-align:left; padding:7px 6px; border-bottom:1px solid #e2e8f0; }
  #msg { font-size:12px; font-weight:600; color:#0f2942; }
  .hide { display:none; }
</style></head><body><div class="wrap">
  <div class="head">
    <div><h1>Chatrix Auto Key-Swap Router</h1><p class="sub">FreeLLMAPI-style multi-key gateway · Base URL: <code>http://127.0.0.1:3099/v1</code></p></div>
    <span id="msg"></span>
  </div>
  <div class="stats" id="stats"></div>
  <div class="tabs">
    <button class="tab active" onclick="showTab('keys', this)">Keys &amp; Providers</button>
    <button class="tab" onclick="showTab('models', this)">Models Catalog</button>
    <button class="tab" onclick="showTab('custom', this)">Custom Endpoint</button>
  </div>

  <div id="tab-keys">
    <form class="bar" onsubmit="addKeys(event)">
      <label>Provider
        <select id="prov">${PROVIDER_DEFS.filter((d) => !d.noKeyRequired).map((d) => `<option value="${d.id}">${d.label}</option>`).join('')}</select>
      </label>
      <label style="flex:1">Add API Key(s) (comma-separated)
        <input id="keys" class="key" type="password" placeholder="Paste key1, key2..." required />
      </label>
      <button type="submit">Save Keys</button>
      <button type="button" class="sec" onclick="resetCooldowns()">Reset Cooldowns</button>
    </form>
    <div id="grid" class="grid">Loading…</div>
  </div>

  <div id="tab-models" class="hide card">
    <div class="row"><strong>Available Models &amp; Task Tiers</strong><input id="msearch" placeholder="Search model or provider…" oninput="renderModels()" style="min-width:220px" /></div>
    <table><thead><tr><th>Model ID (use in Chatrix / OpenAI SDK)</th><th>Provider</th><th>Context</th></tr></thead><tbody id="mtbody"></tbody></table>
  </div>

  <div id="tab-custom" class="hide">
    <form class="bar" onsubmit="addCustom(event)">
      <label>Name <input id="cname" placeholder="My vLLM / Gateway" required /></label>
      <label style="flex:1">Base URL <input id="curl" placeholder="https://api.example.com/v1" required /></label>
      <label>API Key <input id="ckey" type="password" placeholder="sk-..." required /></label>
      <label>Model <input id="cmodel" placeholder="gpt-4o-mini" required /></label>
      <button type="submit">Add Custom Provider</button>
    </form>
  </div>
</div>
<script>
let LAST_STATUS = { providers: [], usage: {} };
function showTab(name, btn){
  ['keys','models','custom'].forEach(t => document.getElementById('tab-'+t).classList.toggle('hide', t!==name));
  document.querySelectorAll('.tab').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
}
async function addKeys(e){
  e.preventDefault();
  const r = await fetch('/v1/router/keys', { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({ provider: prov.value, keys: keys.value }) });
  const d = await r.json();
  msg.textContent = d.ok ? 'Saved ' + d.added + ' key(s) to vault' : (d.error || 'Failed');
  keys.value = ''; load();
}
async function removeKey(provider, id){
  const r = await fetch('/v1/router/keys', { method:'DELETE', headers:{'Content-Type':'application/json'}, body: JSON.stringify({ provider, id }) });
  const d = await r.json();
  msg.textContent = d.ok ? 'Removed key' : (d.error || 'Cannot remove env key');
  load();
}
async function addCustom(e){
  e.preventDefault();
  const r = await fetch('/v1/router/custom', { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({ label: cname.value, baseURL: curl.value, apiKey: ckey.value, model: cmodel.value }) });
  const d = await r.json();
  msg.textContent = d.ok ? 'Added custom provider' : (d.error || 'Failed');
  cname.value=''; curl.value=''; ckey.value=''; cmodel.value='';
  load();
}
async function resetCooldowns(){
  await fetch('/v1/router/reset', { method:'POST' });
  msg.textContent = 'All cooldowns cleared'; load();
}
async function testProvider(id){
  msg.textContent = 'Testing ' + id + '...';
  const r = await fetch('/v1/router/test', { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({ provider: id }) });
  const d = await r.json();
  msg.textContent = d.ok ? (id + ' connected (' + d.model + ')') : (id + ' failed: ' + (d.error || d.status));
  load();
}
function renderModels(){
  const q = (document.getElementById('msearch').value || '').toLowerCase();
  const tiers = [
    { id: 'auto', p: 'Auto Key-Swap (Best Available)', ctx: '128k+' },
    { id: 'auto:study', p: 'Student Study Tier', ctx: '128k+' },
    { id: 'auto:code', p: 'Code & Lab Debugger Tier', ctx: '128k' },
    { id: 'auto:reasoning', p: 'Deep Reasoning Tier', ctx: '128k–1M' },
    { id: 'auto:fast', p: 'Low-Latency Fast Tier', ctx: '128k' },
  ];
  const rows = [...tiers];
  for (const p of LAST_STATUS.providers || []) {
    for (const m of p.models || []) rows.push({ id: p.id + ':' + m, p: p.label, ctx: p.context || '128k' });
  }
  document.getElementById('mtbody').innerHTML = rows
    .filter(r => !q || r.id.toLowerCase().includes(q) || r.p.toLowerCase().includes(q))
    .map(r => \`<tr><td><code>\${r.id}</code></td><td>\${r.p}</td><td>\${r.ctx}</td></tr>\`).join('');
}
async function load(){
  const r = await fetch('/v1/router/status'); LAST_STATUS = await r.json();
  const ps = LAST_STATUS.providers || [];
  const u = LAST_STATUS.usage || { requests: 0, tokens: 0, month: '' };
  const totalBudget = ps.reduce((s, p) => s + (p.monthlyTokens || 0) * Math.max(1, p.totalKeys), 0);
  const healthy = ps.reduce((s, p) => s + p.healthyKeys, 0);
  const totalKeys = ps.reduce((s, p) => s + p.totalKeys, 0);
  stats.innerHTML = [
    ['Active Providers', ps.length],
    ['Healthy Keys', healthy + ' / ' + totalKeys],
    ['Requests (' + (u.month || 'month') + ')', u.requests || 0],
    ['Monthly Free Budget', totalBudget ? (Math.round(totalBudget/1e6) + 'M tokens/mo') : 'Local Ollama'],
  ].map(([k,v]) => \`<div class="stat"><div class="k">\${k}</div><div class="v">\${v}</div></div>\`).join('');
  grid.innerHTML = ps.map(p => \`
    <div class="card">
      <div class="row"><strong>\${p.label}</strong><span class="pill">\${p.healthyKeys}/\${p.totalKeys} healthy</span></div>
      <div class="row" style="margin-top:6px"><span style="font-size:12px;color:#64748b">Default: <code>\${p.defaultModel}</code></span><button type="button" class="sec" style="min-height:28px;font-size:11px;padding:0 10px" onclick="testProvider('\${p.id}')">Test</button></div>
      <table><thead><tr><th>Key</th><th>State</th><th>OK</th><th>Fail</th><th></th></tr></thead><tbody>
        \${p.keys.map(k => \`<tr><td><code>\${k.key}</code></td><td><span class="pill \${k.healthy?'ok':'bad'}">\${k.healthy?'Ready':'Cooldown '+k.cooldownSecondsLeft+'s'}</span></td><td>\${k.ok}</td><td>\${k.fail}</td><td>\${k.source==='vault'?\`<button type="button" class="danger" style="min-height:22px;font-size:10px;padding:0 7px" onclick="removeKey('\${p.id}','\${k.id}')">×</button>\`:''}</td></tr>\`).join('')}
      </tbody></table>
    </div>\`).join('');
  renderModels();
}
load(); setInterval(load, 4000);
</script></body></html>`;

const server = http.createServer(async (req, res) => {
  const url = (req.url || '/').split('?')[0];

  if (req.method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization',
      'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS',
    });
    return res.end();
  }

  if (req.method === 'GET' && url === '/') {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    return res.end(DASHBOARD_HTML);
  }

  if (req.method === 'GET' && url === '/health') {
    return sendJson(res, 200, { ok: true, providers: router.providers.length });
  }

  if (req.method === 'GET' && url === '/v1/router/status') {
    return sendJson(res, 200, { providers: router.status(), usage: loadUsage() });
  }

  if (req.method === 'POST' && url === '/v1/router/keys') {
    try {
      const { provider, keys } = JSON.parse((await readRawBody(req)).toString('utf8'));
      const valid = PROVIDER_DEFS.some((d) => d.id === provider && !d.noKeyRequired);
      const parsed = parseKeyList(keys);
      if (!valid || parsed.length === 0) {
        return sendJson(res, 400, { ok: false, error: 'Valid provider and non-empty keys required.' });
      }
      const vault = loadVaultKeys(VAULT_PATH);
      vault[provider] = [...new Set([...(Array.isArray(vault[provider]) ? vault[provider] : []), ...parsed])];
      saveVaultKeys(VAULT_PATH, vault);
      reloadProviders();
      return sendJson(res, 200, { ok: true, provider, added: parsed.length, total: vault[provider].length });
    } catch {
      return sendJson(res, 400, { ok: false, error: 'Invalid JSON body' });
    }
  }

  if (req.method === 'DELETE' && url === '/v1/router/keys') {
    try {
      const { provider, id } = JSON.parse((await readRawBody(req)).toString('utf8'));
      const p = router.providers.find((x) => x.id === provider);
      const slot = p?.keys.find((k) => k.id === id);
      if (!slot || slot.source !== 'vault') {
        return sendJson(res, 400, { ok: false, error: 'Only vault keys can be deleted here.' });
      }
      const vault = loadVaultKeys(VAULT_PATH);
      vault[provider] = (vault[provider] || []).filter((k) => k !== slot.apiKey);
      saveVaultKeys(VAULT_PATH, vault);
      reloadProviders();
      return sendJson(res, 200, { ok: true });
    } catch {
      return sendJson(res, 400, { ok: false, error: 'Invalid JSON body' });
    }
  }

  if (req.method === 'POST' && url === '/v1/router/custom') {
    try {
      const { label, baseURL, apiKey, model } = JSON.parse((await readRawBody(req)).toString('utf8'));
      if (!baseURL || !apiKey) return sendJson(res, 400, { ok: false, error: 'baseURL and apiKey required.' });
      const vault = loadVaultKeys(VAULT_PATH);
      const list = Array.isArray(vault.__custom) ? vault.__custom : [];
      const id = `custom-${list.length + 1}`;
      list.push({ id, label: label || id, baseURL, apiKey, model: model || 'gpt-4o-mini' });
      vault.__custom = list;
      saveVaultKeys(VAULT_PATH, vault);
      reloadProviders();
      return sendJson(res, 200, { ok: true, id });
    } catch {
      return sendJson(res, 400, { ok: false, error: 'Invalid JSON body' });
    }
  }

  if (req.method === 'POST' && url === '/v1/router/reset') {
    for (const p of router.providers) {
      for (const k of p.keys) k.cooldownUntil = 0;
    }
    return sendJson(res, 200, { ok: true });
  }

  if (req.method === 'POST' && url === '/v1/router/test') {
    try {
      const { provider } = JSON.parse((await readRawBody(req)).toString('utf8'));
      const resTest = await router.chatCompletions({
        model: `${provider}:`,
        messages: [{ role: 'user', content: 'Reply with OK' }],
        max_tokens: 5,
      });
      if (!resTest.ok) {
        return sendJson(res, 503, { ok: false, status: 503, error: resTest.errors?.[0]?.detail || 'Failed' });
      }
      recordUsage(resTest.provider, 10);
      return sendJson(res, 200, { ok: true, provider: resTest.provider, model: resTest.model, keyId: resTest.keyId });
    } catch (e) {
      return sendJson(res, 400, { ok: false, error: e?.message || 'Invalid request' });
    }
  }

  if (req.method === 'GET' && url === '/v1/models') {
    const models = [
      { id: 'auto', object: 'model', owned_by: 'chatrix-router' },
      { id: 'auto:study', object: 'model', owned_by: 'chatrix-router' },
      { id: 'auto:code', object: 'model', owned_by: 'chatrix-router' },
      { id: 'auto:reasoning', object: 'model', owned_by: 'chatrix-router' },
      { id: 'auto:fast', object: 'model', owned_by: 'chatrix-router' },
    ];
    for (const p of router.providers) {
      for (const m of p.models) {
        models.push({ id: `${p.id}:${m}`, object: 'model', owned_by: p.id });
      }
    }
    return sendJson(res, 200, { object: 'list', data: models });
  }

  if (req.method === 'POST' && url === '/v1/chat/completions') {
    let payload;
    try {
      payload = JSON.parse((await readRawBody(req)).toString('utf8'));
    } catch {
      return sendJson(res, 400, { error: { message: 'Invalid JSON body' } });
    }

    const result = await router.chatCompletions(payload);
    if (!result.ok) {
      return sendJson(res, 503, {
        error: {
          message: 'All configured API keys and providers are currently rate-limited or unavailable.',
          attempts: result.errors,
        },
      });
    }

    const upstream = result.response;
    recordUsage(result.provider, 0);
    res.writeHead(upstream.status, {
      'Content-Type': upstream.headers.get('content-type') || 'application/json',
      'X-Chatrix-Provider': result.provider,
      'X-Chatrix-Key-Id': result.keyId,
      'X-Chatrix-Model': result.model,
    });
    if (!upstream.body) return res.end();
    const reader = upstream.body.getReader();
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        res.write(value);
      }
    } finally {
      res.end();
    }
    return;
  }

  if (req.method === 'POST' && url === '/v1/audio/transcriptions') {
    const rawBody = await readRawBody(req);
    const result = await router.audioTranscriptions(rawBody, req.headers['content-type']);
    if (!result.ok) {
      return sendJson(res, 503, { error: { message: 'Audio transcription unavailable.', attempts: result.errors } });
    }
    recordUsage(result.provider, 0);
    const upstream = result.response;
    res.writeHead(upstream.status, {
      'Content-Type': upstream.headers.get('content-type') || 'application/json',
      'X-Chatrix-Provider': result.provider,
      'X-Chatrix-Key-Id': result.keyId,
    });
    const buf = Buffer.from(await upstream.arrayBuffer());
    return res.end(buf);
  }

  sendJson(res, 404, { error: { message: 'Not found' } });
});

server.listen(PORT, HOST, () => {
  console.log(`[chatrix-key-router] listening on http://${HOST}:${PORT} (${router.providers.length} provider(s) active)`);
});
