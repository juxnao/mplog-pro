globalThis.localStorage = {
  bag: new Map(),
  getItem(k) { return this.bag.has(k) ? this.bag.get(k) : null; },
  setItem(k, v) { this.bag.set(k, String(v)); },
  removeItem(k) { this.bag.delete(k); }
};

const store = await import('../src/store.js');
const parse = await import('../src/parse.js');
const mcp = await import('../src/mcp.js');
const coach = await import('../src/coach.js');

const state = store.blank();
state.sessions['2026-12-16'] = { date: '2026-12-16', day: 'P', week: 9, ex: { P1: [{ w: 185, r: 8 }] }, customFlag: 'keep-me' };
state.days['2026-12-18'] = { date: '2026-12-18', wt: 214.2, sleep: 6.5 };
state.notesExtra = { hello: true };

const env = store.backupEnvelope(state, '2026-12-18');
const back = store.readBackup(env);
if (!back.sessions['2026-12-16'].customFlag) throw new Error('session extra dropped');
if (!back.notesExtra) throw new Error('top-level extra dropped');
const again = store.readBackup(store.backupEnvelope(store.ensure(JSON.parse(JSON.stringify(back))), '2026-12-18'));
if (again.days['2026-12-18'].wt !== 214.2) throw new Error('weight lost');
if (!again.settings.taps.length) throw new Error('taps missing');

const raw = store.readBackup({ sessions: { a: 1 }, days: {} });
if (!raw.sessions.a) throw new Error('raw backup rejected');

const ctx = { date: '2026-12-18', dayKey: 'Q', buffer: true, targets: { kcal: 2450, protein: 200 }, stall: 'hold', overload: 'press', weak: 'delts' };
const bw = parse.parseCommand('bw 214.2', ctx);
if (bw.patches[0].fields.wt !== 214.2) throw new Error('bw parse');
const set = parse.parseCommand('incline 225x8x3', ctx);
if (set.patches[0].type !== 'sets' || set.patches[0].sets.length !== 3) throw new Error('set parse ' + JSON.stringify(set));
const cardio = parse.parseCommand('add cardio tomorrow 7am', ctx);
if (cardio.patches[0].date !== '2026-12-19' || cardio.patches[0].start !== '07:00') throw new Error('cardio parse');
const stall = parse.parseCommand('stall check', ctx);
if (!stall.reply.includes('hold')) throw new Error('stall parse');
const notice = parse.parseCommand('notice: flinched before homework', ctx);
if (notice.patches[0].type !== 'notice') throw new Error('notice parse');

mcp.addServer({ name: 'Zap', url: 'https://example.com/mcp', token: 'secret-token' });
if (mcp.publicHttps('http://example.com/mcp')) throw new Error('http plugin accepted');
if (mcp.publicHttps('https://127.0.0.1/mcp')) throw new Error('loopback plugin accepted');
const leaked = JSON.stringify(store.backupEnvelope(state, '2026-12-18'));
if (leaked.includes('secret-token')) throw new Error('mcp token leaked into backup');
const sse = mcp.parseMcpPayload('event: message\ndata: {"jsonrpc":"2.0","result":{"tools":[]}}\n', 'text/event-stream');
if (!sse.result) throw new Error('sse parse');
const card = coach.toolCard('Proposed.', [{ name: 'echo', arguments: '{"n":1}' }]);
if (card.patches[0].type !== 'mcp' || card.patches[0].args.n !== 1) throw new Error('tool card');

console.log('backup and parser ok');
