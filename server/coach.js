export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });
  const body = req.body || {};
  const { provider, key, model, messages } = body;
  if (!key || !Array.isArray(messages)) return res.status(400).json({ error: 'Missing key or messages' });
  try {
    if (provider === 'anthropic') {
      const r = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': '2023-06-01' },
        body: JSON.stringify({
          model: model || 'claude-sonnet-4-5',
          max_tokens: 700,
          system: messages[0]?.content || '',
          messages: messages.slice(1).map(m => ({ role: m.role === 'assistant' ? 'assistant' : 'user', content: m.content }))
        })
      });
      const j = await r.json();
      const text = (j.content || []).map(c => c.text || '').join('\n') || j.error?.message || 'No reply';
      return res.status(r.ok ? 200 : 400).json({ text });
    }
    if (provider === 'gemini') {
      const used = model || 'gemini-2.0-flash';
      const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${used}:generateContent?key=${encodeURIComponent(key)}`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: messages[0]?.content || '' }] },
          contents: messages.slice(1).map(m => ({ role: m.role === 'assistant' ? 'model' : 'user', parts: [{ text: m.content }] }))
        })
      });
      const j = await r.json();
      const text = j.candidates?.[0]?.content?.parts?.map(p => p.text).join('\n') || j.error?.message || 'No reply';
      return res.status(r.ok ? 200 : 400).json({ text });
    }
    const url = provider === 'xai' ? 'https://api.x.ai/v1/chat/completions' : 'https://api.openai.com/v1/chat/completions';
    const r = await fetch(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${key}` },
      body: JSON.stringify({ model: model || (provider === 'xai' ? 'grok-3' : 'gpt-4o-mini'), messages, max_tokens: 700 })
    });
    const j = await r.json();
    const text = j.choices?.[0]?.message?.content || j.error?.message || 'No reply';
    return res.status(r.ok ? 200 : 400).json({ text });
  } catch {
    return res.status(500).json({ error: 'Coach request failed' });
  }
}
