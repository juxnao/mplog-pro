globalThis.localStorage = {
  bag: new Map(),
  getItem(k) { return this.bag.has(k) ? this.bag.get(k) : null; },
  setItem(k, v) { this.bag.set(k, String(v)); },
  removeItem(k) { this.bag.delete(k); }
};

const store = await import('../src/store.js');
const parse = await import('../src/parse.js');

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

console.log('backup and parser ok');
