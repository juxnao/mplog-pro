/** Remote MCP plugins. Stored only on this phone, never in the training backup. */

const KEY = 'mp-log-mcp';
const sessions = new Map();
let rpcId = 1;

function bag() {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || '{}');
    const servers = Array.isArray(v.servers) ? v.servers : [];
    const clean = servers.filter(s => s && s.id && s.url).map(s => ({
      id: String(s.id),
      name: String(s.name || 'Plugin').slice(0, 40),
      url: String(s.url),
      token: String(s.token || '')
    }));
    const active = clean.some(s => s.id === v.active) ? v.active : (clean[0]?.id || null);
    return { active, servers: clean };
  } catch {
    return { active: null, servers: [] };
  }
}

export function loadMcp() {
  return bag();
}

export function saveMcp(state) {
  localStorage.setItem(KEY, JSON.stringify({
    active: state.active || null,
    servers: (state.servers || []).map(s => ({ id: s.id, name: s.name, url: s.url, token: s.token || '' }))
  }));
}

export function activeServer() {
  const state = bag();
  return state.servers.find(s => s.id === state.active) || null;
}

function blockedHost(hostname) {
  const h = String(hostname || '').toLowerCase().replace(/^\[|\]$/g, '');
  if (h === 'localhost' || h.endsWith('.localhost') || h.endsWith('.local')) return true;
  if (h === '0.0.0.0' || h === '::1' || h === '169.254.169.254') return true;
  const m = /^(\d+)\.(\d+)\.(\d+)\.(\d+)$/.exec(h);
  if (!m) return false;
  const a = Number(m[1]);
  const b = Number(m[2]);
  return a === 10 || a === 127 || (a === 192 && b === 168) || (a === 172 && b >= 16 && b <= 31) || (a === 169 && b === 254);
}

/** Public https URL, or null. Rejects http, embedded passwords, and private hosts. */
export function publicHttps(raw) {
  try {
    const u = new URL(String(raw || '').trim());
    if (u.protocol !== 'https:' || u.username || u.password) return null;
    if (blockedHost(u.hostname)) return null;
    return u.toString();
  } catch {
    return null;
  }
}

export function addServer({ name, url, token }) {
  const clean = publicHttps(url);
  if (!clean) return { ok: false, error: 'Use an https plugin address.' };
  const state = bag();
  const id = 'p' + Date.now().toString(36);
  state.servers.push({ id, name: String(name || 'Plugin').trim().slice(0, 40) || 'Plugin', url: clean, token: String(token || '').trim() });
  state.active = id;
  saveMcp(state);
  return { ok: true, id };
}

export function useServer(id) {
  const state = bag();
  if (!state.servers.some(s => s.id === id)) return;
  state.active = id;
  saveMcp(state);
}

export function dropServer(id) {
  const state = bag();
  state.servers = state.servers.filter(s => s.id !== id);
  if (state.active === id) state.active = state.servers[0]?.id || null;
  sessions.delete(id);
  saveMcp(state);
}

export function parseMcpPayload(text, contentType) {
  const raw = String(text || '').trim();
  if (!raw) return null;
  const sse = (contentType || '').includes('text/event-stream') || raw.startsWith('data:') || raw.startsWith('event:');
  if (!sse) return JSON.parse(raw);
  const data = raw.split(/\r?\n/).filter(line => line.startsWith('data:')).map(line => line.slice(5).trim()).filter(line => line && line !== '[DONE]');
  const last = data[data.length - 1];
  return last ? JSON.parse(last) : null;
}

export function toolText(result) {
  const content = result?.content;
  if (Array.isArray(content)) {
    const text = content.map(part => part?.text || '').filter(Boolean).join('\n');
    if (text) return text.slice(0, 1200);
  }
  if (typeof result === 'string') return result.slice(0, 1200);
  try { return JSON.stringify(result).slice(0, 1200); } catch { return 'Done.'; }
}

function endpoint(path) {
  return new URL(path, document.baseURI).toString();
}

async function post(server, rpc) {
  const sessionId = sessions.get(server.id) || '';
  const proxy = await fetch(endpoint('api/mcp'), {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ url: server.url, token: server.token || '', rpc, sessionId })
  }).catch(() => null);
  if (proxy && proxy.ok) {
    const j = await proxy.json();
    if (j.sessionId) sessions.set(server.id, j.sessionId);
    return j.body;
  }
  if (proxy && proxy.status !== 404) {
    const j = await proxy.json().catch(() => ({}));
    throw new Error(j.error || 'This plugin needs a connection. Offline commands still work.');
  }
  const headers = {
    'content-type': 'application/json',
    accept: 'application/json, text/event-stream',
    'mcp-protocol-version': '2025-06-18'
  };
  if (server.token) headers.authorization = `Bearer ${server.token}`;
  if (sessionId) headers['mcp-session-id'] = sessionId;
  let res;
  try {
    res = await fetch(server.url, { method: 'POST', headers, body: JSON.stringify(rpc) });
  } catch {
    throw new Error('This plugin needs a connection. Offline commands still work.');
  }
  const sid = res.headers.get('mcp-session-id');
  if (sid) sessions.set(server.id, sid);
  const body = parseMcpPayload(await res.text(), res.headers.get('content-type'));
  if (!res.ok) throw new Error(body?.error?.message || 'This plugin needs a connection. Offline commands still work.');
  return body;
}

export async function mcpCall(server, method, params) {
  const body = await post(server, { jsonrpc: '2.0', id: rpcId++, method, params: params || {} });
  if (body?.error) throw new Error(body.error.message || 'Plugin refused the call.');
  return body?.result;
}

export async function listTools(server) {
  await mcpCall(server, 'initialize', {
    protocolVersion: '2025-06-18',
    capabilities: {},
    clientInfo: { name: 'MP Log Pro', version: '1' }
  });
  await post(server, { jsonrpc: '2.0', method: 'notifications/initialized' }).catch(() => {});
  const result = await mcpCall(server, 'tools/list', {});
  const tools = Array.isArray(result?.tools) ? result.tools : [];
  return tools.slice(0, 40).map(tool => ({
    name: String(tool.name || '').slice(0, 80),
    description: String(tool.description || '').replace(/\s+/g, ' ').slice(0, 180),
    inputSchema: tool.inputSchema && typeof tool.inputSchema === 'object' ? tool.inputSchema : { type: 'object', properties: {} }
  })).filter(tool => tool.name);
}

export async function callTool(server, name, args) {
  const result = await mcpCall(server, 'tools/call', { name, arguments: args && typeof args === 'object' ? args : {} });
  return toolText(result);
}
