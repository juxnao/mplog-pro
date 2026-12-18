/** Same-origin MCP proxy. Forwards one JSON-RPC call. Does not store the token. */

function readBody(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  if (typeof req.body === 'string' && req.body) return JSON.parse(req.body);
  return {};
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

function publicHttps(raw) {
  try {
    const u = new URL(String(raw || '').trim());
    if (u.protocol !== 'https:' || u.username || u.password) return null;
    if (blockedHost(u.hostname)) return null;
    return u;
  } catch {
    return null;
  }
}

function parsePayload(text, contentType) {
  const raw = String(text || '').trim();
  if (!raw) return null;
  const sse = (contentType || '').includes('text/event-stream') || raw.startsWith('data:') || raw.startsWith('event:');
  if (!sse) return JSON.parse(raw);
  const data = raw.split(/\r?\n/).filter(line => line.startsWith('data:')).map(line => line.slice(5).trim()).filter(line => line && line !== '[DONE]');
  const last = data[data.length - 1];
  return last ? JSON.parse(last) : null;
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });
  let body;
  try { body = readBody(req); } catch { return res.status(400).json({ error: 'Bad JSON' }); }
  const target = publicHttps(body.url);
  if (!target) return res.status(400).json({ error: 'HTTPS plugin address required' });
  if (!body.rpc || typeof body.rpc !== 'object') return res.status(400).json({ error: 'Missing rpc' });
  const headers = {
    'content-type': 'application/json',
    accept: 'application/json, text/event-stream',
    'mcp-protocol-version': '2025-06-18'
  };
  if (body.token) headers.authorization = `Bearer ${body.token}`;
  if (body.sessionId) headers['mcp-session-id'] = String(body.sessionId);
  try {
    const r = await fetch(target, { method: 'POST', headers, body: JSON.stringify(body.rpc) });
    const text = await r.text();
    let parsed = null;
    try { parsed = parsePayload(text, r.headers.get('content-type')); } catch { parsed = { error: { message: text.slice(0, 300) || 'Bad plugin response' } }; }
    return res.status(200).json({
      ok: r.ok,
      status: r.status,
      sessionId: r.headers.get('mcp-session-id') || '',
      body: parsed
    });
  } catch {
    return res.status(502).json({ error: 'This plugin needs a connection. Offline commands still work.' });
  }
}
