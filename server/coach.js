/** Live model call. Returns proposed tool calls. Does not run them. */

function readBody(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  if (typeof req.body === 'string' && req.body) return JSON.parse(req.body);
  return {};
}

function asArgs(value) {
  if (value && typeof value === 'object') return value;
  if (typeof value === 'string') {
    try { return JSON.parse(value); } catch { return {}; }
  }
  return {};
}

function openAiTools(tools) {
  return tools.slice(0, 20).map(tool => ({
    type: 'function',
    function: {
      name: tool.name,
      description: tool.description || tool.name,
      parameters: tool.inputSchema || { type: 'object', properties: {} }
    }
  }));
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });
  let body;
  try { body = readBody(req); } catch { return res.status(400).json({ error: 'Bad JSON' }); }
  const { provider, key, model, messages } = body;
  const tools = Array.isArray(body.tools) ? body.tools.filter(tool => tool && tool.name).slice(0, 20) : [];
  if (!key || !Array.isArray(messages)) return res.status(400).json({ error: 'Missing key or messages' });
  try {
    if (provider === 'anthropic') {
      const payload = {
        model: model || 'claude-sonnet-4-5',
        max_tokens: 700,
        system: messages[0]?.content || '',
        messages: messages.slice(1).map(m => ({ role: m.role === 'assistant' ? 'assistant' : 'user', content: m.content }))
      };
      if (tools.length) payload.tools = tools.map(tool => ({ name: tool.name, description: tool.description || tool.name, input_schema: tool.inputSchema || { type: 'object', properties: {} } }));
      const r = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': '2023-06-01' },
        body: JSON.stringify(payload)
      });
      const j = await r.json();
      const blocks = j.content || [];
      const text = blocks.map(c => c.text || '').join('\n') || j.error?.message || 'No reply';
      const toolCalls = blocks.filter(c => c.type === 'tool_use').map(c => ({ name: c.name, arguments: asArgs(c.input) }));
      return res.status(r.ok ? 200 : 400).json({ text, toolCalls });
    }
    if (provider === 'gemini') {
      const used = model || 'gemini-2.0-flash';
      const payload = {
        systemInstruction: { parts: [{ text: messages[0]?.content || '' }] },
        contents: messages.slice(1).map(m => ({ role: m.role === 'assistant' ? 'model' : 'user', parts: [{ text: m.content }] }))
      };
      if (tools.length) payload.tools = [{ functionDeclarations: tools.map(tool => ({ name: tool.name, description: tool.description || tool.name, parameters: tool.inputSchema || { type: 'object', properties: {} } })) }];
      const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${used}:generateContent?key=${encodeURIComponent(key)}`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const j = await r.json();
      const parts = j.candidates?.[0]?.content?.parts || [];
      const text = parts.map(p => p.text || '').join('\n') || j.error?.message || 'No reply';
      const toolCalls = parts.filter(p => p.functionCall).map(p => ({ name: p.functionCall.name, arguments: asArgs(p.functionCall.args) }));
      return res.status(r.ok ? 200 : 400).json({ text, toolCalls });
    }
    const url = provider === 'xai' ? 'https://api.x.ai/v1/chat/completions' : 'https://api.openai.com/v1/chat/completions';
    const payload = { model: model || (provider === 'xai' ? 'grok-3' : 'gpt-4o-mini'), messages, max_tokens: 700 };
    if (tools.length) payload.tools = openAiTools(tools);
    const r = await fetch(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${key}` },
      body: JSON.stringify(payload)
    });
    const j = await r.json();
    const message = j.choices?.[0]?.message;
    const text = message?.content || j.error?.message || 'No reply';
    const toolCalls = (message?.tool_calls || []).map(call => ({ name: call.function?.name, arguments: asArgs(call.function?.arguments) }));
    return res.status(r.ok ? 200 : 400).json({ text, toolCalls });
  } catch {
    return res.status(500).json({ error: 'Coach request failed' });
  }
}
