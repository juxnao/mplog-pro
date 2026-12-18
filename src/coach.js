/** Live coach request. Tool proposals stay as Apply cards until a tap. */

export function coachSystem({ edge, facts, call, split, targets }) {
  const edgeLine = edge === false
    ? ''
    : 'Never flatter him. Label facts and guesses. On a major cut, training, or schedule decision, ask for his take and stop. Do not give the recommendation in that same reply, and do not call a plugin in that same reply.';
  return `You are Marcus's physique coach inside MP Log Pro. ${edgeLine}
Do not change his calories or his split. The stall tree already made this call: ${call}
Facts from his log:
${(facts || []).join('\n')}
Split today: ${split}. Targets: ${targets.kcal} kcal, ${targets.protein} g protein, ${targets.steps} steps, ${targets.sleep} h sleep.
If a plugin tool would fetch something he asked for, propose one tool call. The app asks him to tap Apply before it runs. Keep it under 8 lines.`;
}

export function toolCard(text, calls) {
  const patches = (calls || []).slice(0, 3).filter(call => call && call.name).map(call => {
    let args = call.arguments;
    if (typeof args === 'string') {
      try { args = JSON.parse(args); } catch { args = {}; }
    }
    if (!args || typeof args !== 'object') args = {};
    return { type: 'mcp', name: String(call.name), args, label: `Run ${call.name}` };
  });
  const reply = text || (patches.length ? 'Proposed a plugin call. Nothing runs until you tap it.' : '');
  return { reply, patches };
}

function endpoint(path) {
  return new URL(path, document.baseURI).toString();
}

export async function askCoach({ keys, system, ask, tools }) {
  const list = (tools || []).slice(0, 20).map(tool => ({
    name: tool.name,
    description: tool.description || tool.name,
    inputSchema: tool.inputSchema || { type: 'object', properties: {} }
  }));
  let res;
  try {
    res = await fetch(endpoint('api/coach'), {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        provider: keys.provider || 'xai',
        key: keys.key,
        model: keys.model || '',
        messages: [{ role: 'system', content: system }, { role: 'user', content: ask }],
        tools: list
      })
    });
  } catch {
    throw new Error('Live coach needs a connection. Offline commands still work.');
  }
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body.error || body.text || 'Live coach needs a connection. Offline commands still work.');
  return body;
}
