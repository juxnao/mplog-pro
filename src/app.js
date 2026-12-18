import { backupEnvelope, dayDoc, ensure, load, readBackup, save, sessionDoc } from './store.js';
import {
  CONTRACTS, DAYS, PHYSIQUE, ROT4, TARGETS, addDays, cuesFor, dayKey, isDeloadWeek, isGymDay,
  findEx, plannedSets, restSeconds, round25, today, weekOf, weekStart, loggedLift
} from './program.js';
import { bottleneck, cutProgress, lastWeight, muscleVolume, planWeight, sessionVolume, stallReport } from './cut.js';
import { parseCommand } from './parse.js';
import { activeServer, addServer, callTool, dropServer, listTools, loadMcp, useServer } from './mcp.js';
import { askCoach, coachSystem, toolCard } from './coach.js';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const data = load();
const ui = {
  tab: 'today', date: today(), open: 0, rest: null, resolve: null, live: false,
  buffer: true, coach: '', coachCard: null, sheet: null, msg: '',
  plugins: false, toolsOpen: false, mcpTools: [], mcpNote: ''
};

const targetOf = k => {
  const n = data.settings.targets?.[k];
  return typeof n === 'number' && Number.isFinite(n) ? n : TARGETS[k];
};
const persist = () => save(data);
const day = date => dayDoc(data, date);
const sess = date => {
  const key = dayKey(data, date);
  return sessionDoc(data, date, key, weekOf(date));
};

function lastSet(key, before) {
  const dates = Object.keys(data.sessions).filter(d => d < before).sort();
  for (let i = dates.length - 1; i >= 0; i--) {
    const hard = (data.sessions[dates[i]].ex?.[key] || []).filter(x => x && Number(x.r) > 0);
    if (!hard.length) continue;
    const top = hard.reduce((a, b) => (Number(b.w) || 0) >= (Number(a.w) || 0) ? b : a);
    return { w: Number(top.w) || null, r: Math.max(...hard.map(x => Number(x.r))) };
  }
  return null;
}
function prescription(ex, date) {
  const prev = lastSet(ex.k, date);
  if (!prev) return { w: null, r: ex.lo, ready: false, text: 'First time. Pick a weight you can own.' };
  const ready = prev.r >= ex.hi && prev.w;
  const w = ready ? round25(prev.w + 2.5) : prev.w;
  const r = ready ? ex.lo : Math.min(ex.hi, prev.r + 1);
  return { w, r, ready, text: ready ? `+2.5 lb → ${w} × ${r}` : `Last ${prev.w || '—'} × ${prev.r}. Next ${r} reps.` };
}
function isPR(key, date, w) {
  if (!w) return false;
  let seen = false;
  for (const d of Object.keys(data.sessions)) {
    if (d >= date) continue;
    for (const x of data.sessions[d].ex?.[key] || []) {
      if (!(Number(x?.w) > 0)) continue;
      seen = true;
      if (Number(x.w) >= w) return false;
    }
  }
  return seen;
}
function ensureSlots(date, ex) {
  const s = sess(date);
  const n = plannedSets(ex, date);
  const cur = (s.ex[ex.k] || []).slice();
  while (cur.length < n) cur.push({});
  s.ex[ex.k] = cur.slice(0, Math.max(n, cur.length));
  return s.ex[ex.k];
}
function fillTargets(date) {
  const key = sess(date).day;
  for (const ex of DAYS[key].ex) {
    const rx = prescription(ex, date);
    const slots = ensureSlots(date, ex);
    const n = plannedSets(ex, date);
    for (let i = 0; i < n; i++) {
      if (!(Number(slots[i]?.r) > 0)) slots[i] = { w: rx.w, r: rx.r };
    }
  }
}
function beep() {
  try {
    const ctx = new AudioContext();
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.frequency.value = 880; o.connect(g); g.connect(ctx.destination); g.gain.value = .05;
    o.start(); o.stop(ctx.currentTime + .18);
  } catch { /* ignore */ }
  try { navigator.vibrate?.(180); } catch { /* ignore */ }
}
function startRest(sec) {
  ui.rest = { end: Date.now() + sec * 1000, total: sec };
  tick();
}
function hhmm(min) {
  const h = Math.floor(min / 60), m = min % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}
function clockLabel(hhmmStr) {
  const [h, m] = hhmmStr.split(':').map(Number);
  const ap = h >= 12 ? 'pm' : 'am';
  return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${ap}`;
}
function eventOn(ev, date) {
  if (!ev || ev.done) return false;
  if ((ev.skip || []).includes(date)) return false;
  if (ev.date) return ev.date === date;
  const days = ev.days || [];
  if (!days.includes(new Date(date + 'T12:00:00').getDay())) return false;
  return (!ev.from || date >= ev.from) && (!ev.until || date <= ev.until);
}
function blocks(date) {
  return Object.entries(data.events).filter(([, ev]) => eventOn(ev, date)).map(([id, ev]) => ({ id, ...ev }))
    .sort((a, b) => String(a.start).localeCompare(String(b.start)));
}
function addEvent(partial) {
  const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  data.events[id] = { title: 'Block', kind: 'other', days: [], date: ui.date, start: '17:00', end: '18:00', place: '', skip: [], ...partial, created: Date.now() };
  return id;
}
function windowNow() {
  const h = new Date().getHours();
  return h < 11 ? 'morning' : h < 14 ? 'midday' : h < 18 ? 'afternoon' : 'evening';
}
function tapsNow() {
  const w = windowNow();
  return (data.settings.taps || []).filter(t => t.window === 'anytime' || t.window === w);
}
function contractKept(id, date) {
  const d = data.days[date] || {};
  if (id === 'caffeine') return d.caffeine === true;
  if (id === 'bed') return typeof d.sleep === 'number' && d.sleep >= targetOf('sleep');
  if (id === 'lift') return !isGymDay(date) || loggedLift(data, date);
  if (id === 'study') return blocks(date).some(b => b.kind === 'study' && b.done);
  return false;
}
function weekCount(id) {
  const start = addDays(ui.date, -((new Date(ui.date + 'T12:00:00').getDay() + 6) % 7));
  let kept = 0, need = 0;
  for (let i = 0; i < 7; i++) {
    const d = addDays(start, i);
    if (d > ui.date) break;
    if (id === 'lift' && !isGymDay(d)) continue;
    need++;
    if (contractKept(id, d)) kept++;
  }
  return { kept, need };
}
function overloadText(date) {
  const key = dayKey(data, date);
  return DAYS[key].ex.map(ex => `${ex.n}: ${prescription(ex, date).text}`).join('\n');
}
function weakText() {
  const rows = muscleVolume(data, ui.date).slice().sort((a, b) => a.sets / a.goal - b.sets / b.goal);
  const low = rows[0];
  return `Thinnest this week: ${low.label} at ${low.sets} of ${low.goal} sets.`;
}
function applyPatch(p) {
  if (p.type === 'day') Object.assign(day(p.date), p.fields);
  if (p.type === 'notice') data.settings.notices.push({ at: Date.now(), date: ui.date, text: p.text });
  if (p.type === 'tap') {
    const list = data.settings.taps;
    if (list.length < 5) list.push({ id: 'tap-' + Date.now().toString(36), cue: p.cue, action: p.action, window: windowNow() });
  }
  if (p.type === 'event') addEvent(p);
  if (p.type === 'task') {
    const id = 't' + Date.now().toString(36);
    data.tasks[id] = { title: p.title, due: ui.date, mins: p.mins, area: 'school', done: false, steps: [], created: Date.now() };
  }
  if (p.type === 'sets') {
    const s = sess(p.date);
    s.ex[p.key] = p.sets;
    if (!s.start) s.start = Date.now();
    const idx = (DAYS[s.day]?.ex || []).findIndex(ex => ex.k === p.key);
    if (idx >= 0) ui.open = idx;
    ui.tab = 'lift'; ui.live = true;
  }
  if (p.type === 'rest') startRest(p.sec);
  if (p.type === 'autofill') { fillTargets(p.date); ui.tab = 'lift'; ui.live = true; }
  persist();
  ui.coachCard = null;
  ui.msg = 'Saved.';
  render();
}

function crest() {
  return `<svg class="crest" viewBox="0 0 64 64" aria-hidden="true">
    <rect x="1" y="1" width="62" height="62" rx="14" fill="#10141c" stroke="#f0b429"/>
    <rect x="8" y="30" width="48" height="4" fill="#f0b429"/>
    <rect x="10" y="18" width="8" height="28" rx="1" fill="#e53e3e"/>
    <rect x="18" y="22" width="6" height="20" fill="#ced6e0"/>
    <rect x="40" y="22" width="6" height="20" fill="#ced6e0"/>
    <rect x="46" y="18" width="8" height="28" rx="1" fill="#e53e3e"/>
  </svg>`;
}

function renderTop() {
  const w = weekOf(ui.date);
  document.getElementById('top').innerHTML = `${crest()}
    <div class="brand"><b>MP LOG PRO</b><span>Week ${w}${isDeloadWeek(w) ? ' · easy week' : ''} · cut to 192</span></div>
    <div class="top-actions">
      <button class="iconbtn" data-act="sheet" data-v="data" aria-label="Backup">IO</button>
      <button class="iconbtn" data-act="date" data-v="-1" aria-label="Previous day">‹</button>
      <button class="iconbtn" data-act="date" data-v="1" aria-label="Next day">›</button>
    </div>`;
}

function renderToday() {
  const prog = cutProgress(data, ui.date);
  const key = dayKey(data, ui.date);
  const gym = isGymDay(ui.date);
  const d = data.days[ui.date] || {};
  const shown = typeof d.wt === 'number' ? d.wt : (lastWeight(data, ui.date) ?? planWeight(weekOf(ui.date)) ?? 214);
  const chain = bottleneck(data, ui.date);
  const muscles = muscleVolume(data, ui.date);
  const chips = [
    ['steps8', d.steps >= targetOf('steps'), '8k steps'],
    ['sleep75', typeof d.sleep === 'number' && d.sleep >= targetOf('sleep'), '7.5h sleep'],
    ['macros', typeof d.kcal === 'number' && typeof d.protein === 'number', 'Hit macros'],
    ['vo2', d.vo2 === true, 'Cardio / VO2'],
    ['creatine', d.creatine === true, 'Creatine'],
    ['fiber', d.fiber === true, 'Fiber'],
    ['caffeine', d.caffeine === true, 'Caffeine cutoff'],
    ['alcohol', d.alcohol === false, 'Zero alcohol']
  ];
  const hero = gym ? `<div class="panel">
      <p class="kicker">${isDeloadWeek(weekOf(ui.date)) ? 'Easy session' : 'On deck'}</p>
      <h1>${esc(DAYS[key].name)}</h1>
      <p class="sub">${esc(DAYS[key].short)} · ${DAYS[key].ex.length} exercises</p>
      <button class="go" data-act="start">Start session</button>
    </div>` : `<div class="panel"><p class="kicker">Off day</p><h1>Recover</h1><p class="sub">Walk, food, sleep. The next lift stays in order.</p></div>`;
  const quiet = ui.live ? '' : `    <div class="panel quiet">
      <div class="row"><span class="kicker">Cut to 192</span><b>${Number(shown).toFixed(1)} lb</b></div>
      <div class="gauge" aria-label="Cut progress"><i style="width:${Math.max(prog.pct, 4).toFixed(1)}%"></i></div>
      <p class="sub">Plan this week ${prog.plan ?? '—'} lb${typeof d.wt === 'number' ? ` · ${prog.pct.toFixed(0)}% of the way from 230` : ' · weight not logged yet'}.</p>
    </div>
    <div class="grid2 quiet">
      <div class="panel tile"><span>Bodyweight</span><b>${Number(shown).toFixed(1)}</b></div>
      <div class="panel tile"><span>Sets today</span><b>${sessionVolume(data, ui.date)}</b></div>
      <div class="panel tile"><span>Calories</span><b>${targetOf('kcal')}</b></div>
      <div class="panel tile"><span>Recovery</span><b>${typeof d.sleep === 'number' ? d.sleep + 'h' : '—'}</b></div>
    </div>
    <div class="panel quiet muscles">${muscles.map(m => `<div class="mu"><span>${esc(m.label)}</span><span class="bar"><i style="width:${Math.min(100, m.sets / m.goal * 100)}%"></i></span><b>${m.sets}</b></div>`).join('')}</div>`;
  document.getElementById('view').innerHTML = `<div class="two">${hero}<div class="stack">
    ${quiet}
    <div class="panel ${chain.score ? 'alert' : ''}"><p class="kicker">Chain law</p><p>${esc(chain.text)}</p></div>
    <div class="panel">
      <p class="kicker">Morning check-in</p>
      <div class="row"><b id="wtshow">${Number(shown).toFixed(1)} lb</b>
        <span class="stepper">
          <button class="step" data-act="wt" data-v="-0.2">−0.2</button>
          <button class="step" data-act="wt" data-v="0.2">+0.2</button>
        </span>
      </div>
      <div class="chips" style="margin-top:10px">${chips.map(([id, on, label]) => `<button class="chip${on ? ' on' : ''}" data-act="chip" data-v="${id}">${label}</button>`).join('')}</div>
    </div>
    <div class="panel quiet"><p class="kicker">If → Then · ${esc(windowNow())}</p>
      ${tapsNow().map(t => `<p class="tap"><b>If ${esc(t.cue)}</b><span class="sub">Then ${esc(t.action)}</span></p>`).join('') || '<p class="sub">No rule for this part of the day.</p>'}
    </div>
    <form class="panel quiet" data-act="notice-form"><p class="kicker">Notice</p>
      <input class="field" name="line" placeholder="A flinch, a should, an avoidance" value="${esc(ui.notice)}">
      <button class="go" type="submit">Save notice</button>
    </form>
  </div></div>`;
}

function renderLift() {
  const date = ui.date;
  const key = sess(date).day || dayKey(data, date);
  const list = DAYS[key].ex;
  if (ui.open >= list.length) ui.open = 0;
  const ex = list[ui.open];
  const rx = prescription(ex, date);
  const slots = ensureSlots(date, ex);
  const n = plannedSets(ex, date);
  const cues = cuesFor(ex);
  const sets = slots.slice(0, n).map((set, i) => {
    const pr = isPR(ex.k, date, Number(set.w)) && Number(set.r) > 0;
    return `<div class="setline">
      <b>${i + 1}</b>
      <input inputmode="decimal" aria-label="Weight ${i + 1}" data-act="setw" data-i="${i}" value="${set.w ?? ''}" placeholder="${rx.w ?? 'lb'}">
      <input inputmode="numeric" aria-label="Reps ${i + 1}" data-act="setr" data-i="${i}" value="${set.r ?? ''}" placeholder="${rx.r}">
      <span class="pr">${pr ? 'PR' : ''}</span>
    </div>`;
  }).join('');
  const restOf = list.map((item, i) => i === ui.open ? '' : `<button class="mini" data-act="open" data-v="${i}">${esc(item.n)}<small>${plannedSets(item, date)} × ${item.lo}–${item.hi}</small></button>`).join('');
  document.getElementById('view').innerHTML = `<div class="stack">
    <div class="lift-head"><div><p class="kicker">${esc(DAYS[key].name)}</p><h1>${esc(ex.n)}</h1></div><b>${ui.open + 1}/${list.length}</b></div>
    <div class="panel ex">
      <p class="target">${esc(rx.text)}</p>
      <p class="meta">${esc(ex.m)} · RIR ${esc(ex.rir || '1–2')} · ${isDeloadWeek(weekOf(date)) ? 'easy: half sets, stop 3 short' : esc(ex.rest)}</p>
      <ol class="cues">${cues.map(c => `<li>${esc(c)}</li>`).join('')}</ol>
      <p class="meta">Warm-up, not logged: 50%×10 · 70%×5 · 85%×2–3</p>
      ${sets}
      <div class="stepper">
        ${[-5, -2.5, 2.5, 5].map(v => `<button class="step" data-act="bump" data-v="${v}">${v > 0 ? '+' : ''}${v}</button>`).join('')}
      </div>
      <div class="tools">
        <button class="ghost" data-act="copy">Copy set 1 → all</button>
        ${[0, 1, 2, 3].map(v => `<button class="ghost${data.sessions[date]?.rir?.[ex.k] === v ? ' on' : ''}" data-act="rir" data-v="${v}">${v} RIR</button>`).join('')}
      </div>
      <button class="go" data-act="complete">Complete active exercise</button>
      <button class="ghost" data-act="autofill">Auto-fill targets</button>
      <button class="ghost" data-act="finish">Finish session</button>
    </div>
    <div class="card-list quiet">${restOf}${extraLogged(date, list)}</div>
  </div>`;
}

function extraLogged(date, list) {
  const known = new Set(list.map(ex => ex.k));
  const ex = data.sessions[date]?.ex || {};
  return Object.keys(ex).filter(k => !known.has(k) && (ex[k] || []).some(x => Number(x?.r) > 0)).map(k => {
    const item = findEx(k);
    const line = (ex[k] || []).filter(x => Number(x?.r) > 0).map(x => `${x.w}×${x.r}`).join(', ');
    return `<p class="mini">${esc(item.n)}<small>${esc(line)}</small></p>`;
  }).join('');
}

function renderPlan() {
  const list = blocks(ui.date);
  const tasks = Object.entries(data.tasks).map(([id, t]) => ({ id, ...t })).filter(t => !t.done && (!t.due || t.due <= addDays(ui.date, 1)));
  const notices = (data.settings.notices || []).slice(-5).reverse();
  document.getElementById('view').innerHTML = `<div class="stack">
    <div class="panel">
      <p class="kicker">Quick add · ${ui.date}</p>
      <div class="chips">
        ${[['lift', '+Lift 5pm'], ['cardio', '+Cardio 7am'], ['meal', '+Meal prep'], ['study', '+Study 1h'], ['class', '+Class'], ['pose', '+Posing 8pm']].map(([id, label]) => `<button class="chip" data-act="qadd" data-v="${id}">${label}</button>`).join('')}
        <button class="chip${ui.buffer ? ' on' : ''}" data-act="buffer">1.5× buffer</button>
      </div>
    </div>
    <div class="panel"><p class="kicker">Timeline</p>
      ${list.map(b => `<div class="row" style="margin:8px 0"><div><b>${esc(b.title)}</b><div class="meta">${esc(clockLabel(b.start))}–${esc(clockLabel(b.end))}${b.buffered ? ' · 1.5×' : ''}</div></div>
        <span class="tools"><button class="ghost" data-act="bump1" data-id="${esc(b.id)}">+1h</button><button class="ghost" data-act="tomorrow" data-id="${esc(b.id)}">Tomorrow</button><button class="ghost" data-act="doneev" data-id="${esc(b.id)}">Done</button></span></div>`).join('') || '<p class="sub">Nothing on this day yet.</p>'}
    </div>
    <div class="panel"><p class="kicker">Tasks</p>
      ${tasks.map(t => `<div class="row"><span>${esc(t.title)}<small class="meta"> ${t.mins || '—'} min</small></span><button class="ghost" data-act="resolve" data-id="${esc(t.id)}">5-min resolve</button></div>`).join('') || '<p class="sub">Nothing due.</p>'}
      <button class="go" data-act="resolve">5-min resolve</button>
      ${ui.resolve ? `<div><b id="resolve-clock"></b><p>Write the next 5 tiny steps, or just start.</p>
        ${ui.resolve.lines.map((line, i) => `<input class="field" data-act="rline" data-i="${i}" value="${esc(line)}" placeholder="Step ${i + 1}">`).join('')}
        <button class="ghost" data-act="keep25">Keep going → 25 min</button></div>` : ''}
    </div>
    <div class="panel"><p class="kicker">Ulysses · this week from the log</p>
      ${CONTRACTS.map(c => {
        const armed = !!data.settings.armed?.[c.id];
        const wk = weekCount(c.id);
        return `<div class="row"><div><b>${esc(c.name)}</b><div class="meta">${esc(c.detail)} ${armed ? `${wk.kept}/${wk.need} kept` : 'Not armed'}</div></div><button class="ghost${armed ? ' on' : ''}" data-act="arm" data-v="${c.id}">${armed ? 'Armed' : 'Arm'}</button></div>`;
      }).join('')}
    </div>
    <div class="panel"><p class="kicker">Noticing</p>
      ${notices.map(n => `<p>${esc(n.text)}</p>`).join('') || '<p class="sub">None yet.</p>'}
    </div>
  </div>`;
  paintResolve();
}

function renderProgress() {
  const w = weekOf(ui.date);
  const ws = data.checkins[Object.keys(data.checkins).find(k => weekOf(k) === w) || ''] || data.checkins[ui.date] || {};
  const key = weekStartKey(w);
  const c = data.checkins[key] || {};
  const muscles = muscleVolume(data, ui.date);
  const best = muscles.slice().sort((a, b) => b.sets - a.sets)[0];
  const chain = bottleneck(data, ui.date);
  document.getElementById('view').innerHTML = `<div class="stack">
    <div class="panel"><p class="kicker">Week ${w}</p><h1>${isDeloadWeek(w) ? 'Easy week' : 'Cut check'}</h1>
      <p class="sub">Plan ${planWeight(w) ?? '—'} lb. ${esc(stallReport(data, ui.date).call)}</p></div>
    <div class="panel"><p class="kicker">Pareto</p>
      <p>Most sets: ${esc(best?.label || '—')} (${best?.sets || 0}).</p>
      <p>${esc(chain.text)}</p>
      <p class="meta">The leverage is the missing link, not another vanity streak.</p>
    </div>
    <form class="panel" data-act="premortem">
      <p class="kicker">Pre-mortem · 2 min</p>
      <label>If next week goes off the rails, the #1 reason<textarea name="risk">${esc(c.premortemRisk || '')}</textarea></label>
      <label>The safeguard<textarea name="guard">${esc(c.premortemGuard || '')}</textarea></label>
      <button class="go" type="submit">Save pre-mortem</button>
    </form>
    <div class="panel"><p class="kicker">Notices this week</p>
      ${(data.settings.notices || []).filter(n => n.date && weekOf(n.date) === w).map(n => `<p>${esc(n.text)}</p>`).join('') || '<p class="sub">None logged.</p>'}
    </div>
  </div>`;
}

const weekStartKey = weekStart;

function renderCoach() {
  const card = ui.coachCard;
  const keys = readKeys();
  const mcp = loadMcp();
  const active = mcp.servers.find(s => s.id === mcp.active);
  const providers = [['xai', 'xAI Grok'], ['openai', 'OpenAI'], ['anthropic', 'Anthropic'], ['gemini', 'Gemini']];
  const pluginForm = ui.plugins ? `<form data-act="plugin-form">
      <input class="field" name="name" placeholder="Name" maxlength="40" autocomplete="off">
      <input class="field" name="url" placeholder="https:// plugin address" inputmode="url" autocomplete="off">
      <input class="field" name="token" type="password" placeholder="Token, if it has one" autocomplete="off">
      <button class="go" type="submit">Save plugin</button>
    </form>
    ${mcp.servers.map(s => `<div class="row"><span>${esc(s.name)}</span><span class="tools"><button class="ghost${s.id === mcp.active ? ' on' : ''}" data-act="mcp-use" data-id="${esc(s.id)}">Use</button><button class="ghost" data-act="mcp-drop" data-id="${esc(s.id)}">Remove</button></span></div>`).join('')}` : '';
  document.getElementById('view').innerHTML = `<div class="stack">
    <div class="panel"><p class="kicker">Command</p>
      <form data-act="coach-form"><input class="field" name="q" value="${esc(ui.coach)}" placeholder="incline 225x8x3 · bw 214.2 · stall check" autocomplete="off">
      <button class="go" type="submit">Read</button></form>
      ${card ? `<p style="white-space:pre-wrap">${esc(card.reply)}</p>${(card.patches || []).map((p, i) => `<p class="meta">${esc(p.name || p.label || 'Apply')}${p.args ? ' ' + esc(JSON.stringify(p.args).slice(0, 180)) : ''}</p><button class="apply" data-act="apply" data-i="${i}">${esc(p.label || 'Apply')}</button>`).join('')}` : ''}
      <p class="msg">${esc(ui.msg)}</p>
    </div>
    <div class="panel"><p class="kicker">Keep your edge ${data.settings.coachEdge === false ? 'off' : 'on'}</p>
      <button class="ghost${data.settings.coachEdge === false ? '' : ' on'}" data-act="edge">${data.settings.coachEdge === false ? 'Turn on' : 'On · no flattery'}</button>
      <form data-act="live-form" style="margin-top:10px"><textarea name="ask" placeholder="Ask with your log attached. Your take first on big calls."></textarea>
      <button class="ghost" type="submit">Ask live coach</button></form>
      <p id="live-out" class="meta"></p>
    </div>
    <form class="panel" data-act="keys">
      <p class="kicker">API key · stays on this phone</p>
      <select name="provider">${providers.map(([id, label]) => `<option value="${id}"${(keys.provider || 'xai') === id ? ' selected' : ''}>${label}</option>`).join('')}</select>
      <input class="field" name="key" type="password" placeholder="${keys.key ? 'Key saved' : 'Paste a key'}" autocomplete="off">
      <input class="field" name="model" placeholder="Model (optional)" value="${esc(keys.model || '')}">
      <button class="ghost" type="submit">Save key locally</button>
    </form>
    <div class="panel">
      <div class="row"><div><p class="kicker">Plugins</p><b>${esc(active ? active.name : 'None')}</b></div>
        <button class="ghost" data-act="plugins">${ui.plugins ? 'Close' : 'Add'}</button></div>
      ${pluginForm}
      <button class="ghost" data-act="mcp-tools" ${active ? '' : 'disabled'}>${ui.toolsOpen ? 'Hide names' : `Tools${ui.mcpTools.length ? ` (${ui.mcpTools.length})` : ''}`}</button>
      ${ui.toolsOpen ? `<div class="meta">${ui.mcpTools.map(t => esc(t.name)).join(' · ') || 'None loaded.'}</div>` : ''}
      <p class="meta">${esc(ui.mcpNote)}</p>
    </div>
  </div>`;
}

function renderSheet() {
  if (ui.sheet !== 'data') return;
  document.getElementById('view').insertAdjacentHTML('afterbegin', `<form class="panel" data-act="import">
    <p class="kicker">Backup</p>
    <button class="go" type="button" data-act="export">Export JSON</button>
    <input class="field" type="file" accept="application/json" name="file">
    <button class="ghost" type="submit">Import backup</button>
    <p class="meta">${esc(ui.msg)}</p>
  </form>`);
}

function render() {
  document.body.classList.toggle('live', !!(ui.live && data.sessions[ui.date]?.start && !data.sessions[ui.date]?.end));
  renderTop();
  if (ui.tab === 'today') renderToday();
  else if (ui.tab === 'lift') renderLift();
  else if (ui.tab === 'plan') renderPlan();
  else if (ui.tab === 'progress') renderProgress();
  else renderCoach();
  renderSheet();
  document.querySelectorAll('#dock button').forEach(b => b.classList.toggle('on', b.dataset.tab === ui.tab));
  paintRest();
}

function paintRest() {
  const el = document.getElementById('rest');
  if (!ui.rest) { el.hidden = true; return; }
  const left = Math.max(0, ui.rest.end - Date.now());
  el.hidden = false;
  const s = Math.ceil(left / 1000);
  el.querySelector('b').textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  if (left <= 0) { ui.rest = null; beep(); el.hidden = true; }
}
function paintResolve() {
  const el = document.getElementById('resolve-clock');
  if (!el || !ui.resolve) return;
  const left = Math.max(0, ui.resolve.end - Date.now());
  const s = Math.ceil(left / 1000);
  el.textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}
function tick() { paintRest(); paintResolve(); }

function readKeys() {
  try { return JSON.parse(localStorage.getItem('mp-log-keys') || '{}'); } catch { return {}; }
}

function onClick(e) {
  const b = e.target.closest('[data-act]');
  if (!b || b.closest('form') && b.type === 'submit') return;
  const act = b.dataset.act;
  const date = ui.date;
  if (act === 'tab') return;
  if (act === 'date') { ui.date = addDays(ui.date, Number(b.dataset.v)); ui.open = 0; render(); return; }
  if (act === 'sheet') { ui.sheet = ui.sheet === 'data' ? null : 'data'; render(); return; }
  if (act === 'start') {
    const s = sess(date); s.day = dayKey(data, date); s.start = s.start || Date.now();
    ui.live = true; ui.tab = 'lift'; ui.open = 0; persist(); render(); return;
  }
  if (act === 'wt') {
    const d = day(date);
    const base = typeof d.wt === 'number' ? d.wt : (lastWeight(data, date) ?? planWeight(weekOf(date)) ?? 214);
    d.wt = round25(base + Number(b.dataset.v));
    persist(); render(); return;
  }
  if (act === 'chip') {
    const d = day(date); const v = b.dataset.v;
    if (v === 'steps8') d.steps = d.steps >= targetOf('steps') ? null : targetOf('steps');
    else if (v === 'sleep75') d.sleep = typeof d.sleep === 'number' ? null : targetOf('sleep');
    else if (v === 'macros') { if (typeof d.kcal === 'number') { d.kcal = null; d.protein = null; } else { d.kcal = targetOf('kcal'); d.protein = targetOf('protein'); } }
    else if (v === 'alcohol') d.alcohol = d.alcohol === false ? null : false;
    else d[v] = d[v] === true ? false : true;
    persist(); render(); return;
  }
  if (act === 'open') { ui.open = Number(b.dataset.v); render(); return; }
  if (act === 'bump') {
    const ex = DAYS[sess(date).day].ex[ui.open];
    const slots = ensureSlots(date, ex);
    const i = slots.findIndex((x, idx) => idx < plannedSets(ex, date) && !(Number(x?.r) > 0));
    const at = i < 0 ? 0 : i;
    const rx = prescription(ex, date);
    const cur = Number(slots[at]?.w) || rx.w || 0;
    slots[at] = { ...(slots[at] || {}), w: round25(cur + Number(b.dataset.v)) };
    persist(); render(); return;
  }
  if (act === 'copy') {
    const ex = DAYS[sess(date).day].ex[ui.open];
    const slots = ensureSlots(date, ex);
    const first = slots[0] || {};
    for (let i = 1; i < plannedSets(ex, date); i++) slots[i] = { w: first.w, r: first.r };
    persist(); render(); return;
  }
  if (act === 'rir') {
    const ex = DAYS[sess(date).day].ex[ui.open];
    const s = sess(date); s.rir = { ...(s.rir || {}) }; s.rir[ex.k] = Number(b.dataset.v);
    persist(); render(); return;
  }
  if (act === 'complete') {
    const list = DAYS[sess(date).day].ex;
    const ex = list[ui.open];
    const rx = prescription(ex, date);
    const slots = ensureSlots(date, ex);
    for (let i = 0; i < plannedSets(ex, date); i++) if (!(Number(slots[i]?.r) > 0)) slots[i] = { w: slots[i]?.w || rx.w, r: rx.r };
    const s = sess(date); if (!s.start) s.start = Date.now();
    ui.live = true;
    startRest(restSeconds(ex.rest));
    ui.open = Math.min(list.length - 1, ui.open + 1);
    persist(); render(); return;
  }
  if (act === 'autofill') { fillTargets(date); ui.live = true; persist(); render(); return; }
  if (act === 'finish') { const s = sess(date); s.end = Date.now(); ui.live = false; persist(); render(); return; }
  if (act === 'buffer') { ui.buffer = !ui.buffer; render(); return; }
  if (act === 'qadd') {
    const mins = ui.buffer ? 90 : 60;
    const map = {
      lift: { title: 'Lift', kind: 'gym', start: '17:00', end: '18:40' },
      cardio: { title: 'Cardio', kind: 'gym', start: '07:00', end: '07:45' },
      meal: { title: 'Meal prep', kind: 'other', start: '18:00', end: ui.buffer ? '19:30' : '19:00', buffered: ui.buffer },
      study: { title: 'Study', kind: 'study', start: '19:00', end: hhmm(19 * 60 + mins), buffered: ui.buffer },
      class: { title: 'Class', kind: 'class', start: '10:00', end: '11:20' },
      pose: { title: 'Posing', kind: 'gym', start: '20:00', end: '20:30' }
    };
    addEvent({ ...map[b.dataset.v], date }); persist(); render(); return;
  }
  if (act === 'bump1' || act === 'tomorrow' || act === 'doneev') {
    const ev = data.events[b.dataset.id]; if (!ev) return;
    if (act === 'doneev') ev.done = true;
    if (act === 'tomorrow') ev.date = addDays(ev.date || date, 1);
    if (act === 'bump1' && ev.start && ev.end) {
      const shift = t => { const [h, m] = t.split(':').map(Number); return hhmm(Math.min(23 * 60 + 59, h * 60 + m + 60)); };
      ev.start = shift(ev.start); ev.end = shift(ev.end);
    }
    persist(); render(); return;
  }
  if (act === 'resolve') {
    ui.resolve = { end: Date.now() + 5 * 60000, lines: ['', '', '', '', ''], taskId: b.dataset.id || null };
    ui.tab = 'plan'; render(); return;
  }
  if (act === 'keep25') { if (ui.resolve) ui.resolve.end = Date.now() + 25 * 60000; render(); return; }
  if (act === 'arm') { data.settings.armed[b.dataset.v] = !data.settings.armed[b.dataset.v]; persist(); render(); return; }
  if (act === 'edge') { data.settings.coachEdge = data.settings.coachEdge === false; persist(); render(); return; }
  if (act === 'plugins') { ui.plugins = !ui.plugins; render(); return; }
  if (act === 'mcp-use') { useServer(b.dataset.id); ui.mcpTools = []; ui.toolsOpen = false; render(); return; }
  if (act === 'mcp-drop') { dropServer(b.dataset.id); ui.mcpTools = []; ui.toolsOpen = false; render(); return; }
  if (act === 'mcp-tools') {
    if (!ui.mcpTools.length) { loadPluginTools(); return; }
    ui.toolsOpen = !ui.toolsOpen;
    render();
    return;
  }
  if (act === 'apply' && ui.coachCard) {
    const patch = ui.coachCard.patches[Number(b.dataset.i)];
    if (patch?.type === 'mcp') { runPlugin(patch); return; }
    applyPatch(patch);
    return;
  }
  if (act === 'export') {
    const blob = new Blob([JSON.stringify(backupEnvelope(data, today()), null, 2)], { type: 'application/json' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `MP Log backup ${today()}.json`; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
  if (act === 'rest') startRest(Number(b.dataset.v));
}

function onInput(e) {
  const t = e.target;
  if (t.dataset.act === 'setw' || t.dataset.act === 'setr') {
    const ex = DAYS[sess(ui.date).day].ex[ui.open];
    const slots = ensureSlots(ui.date, ex);
    const i = Number(t.dataset.i);
    const cur = { ...(slots[i] || {}) };
    const n = t.value === '' ? null : Number(t.value);
    if (t.dataset.act === 'setw') cur.w = Number.isFinite(n) ? n : null;
    else cur.r = Number.isFinite(n) ? n : null;
    slots[i] = cur;
    if (!sess(ui.date).start && Number(cur.r) > 0) sess(ui.date).start = Date.now();
    persist();
  }
  if (t.dataset.act === 'rline' && ui.resolve) {
    ui.resolve.lines[Number(t.dataset.i)] = t.value.slice(0, 140);
    if (ui.resolve.taskId && data.tasks[ui.resolve.taskId]) {
      const steps = ui.resolve.lines.map(x => x.trim()).filter(Boolean).map(x => ({ t: x, done: false, resolve: true }));
      const kept = (data.tasks[ui.resolve.taskId].steps || []).filter(s => !s.resolve || s.done);
      data.tasks[ui.resolve.taskId].steps = kept.concat(steps).slice(0, 30);
      persist();
    }
  }
}

async function onSubmit(e) {
  const form = e.target.closest('form');
  if (!form) return;
  e.preventDefault();
  const act = form.dataset.act;
  if (act === 'notice-form') {
    const text = new FormData(form).get('line');
    if (String(text || '').trim()) data.settings.notices.push({ at: Date.now(), date: ui.date, text: String(text).slice(0, 240) });
    ui.notice = ''; persist(); render(); return;
  }
  if (act === 'premortem') {
    const fd = new FormData(form);
    const key = weekStartKey(weekOf(ui.date));
    data.checkins[key] = { ...(data.checkins[key] || {}), premortemRisk: String(fd.get('risk') || ''), premortemGuard: String(fd.get('guard') || '') };
    persist(); ui.msg = 'Pre-mortem saved.'; render(); return;
  }
  if (act === 'coach-form') {
    ui.coach = String(new FormData(form).get('q') || '');
    const stall = stallReport(data, ui.date);
    ui.coachCard = parseCommand(ui.coach, {
      date: ui.date, dayKey: dayKey(data, ui.date), buffer: ui.buffer, targets: { kcal: targetOf('kcal'), protein: targetOf('protein') },
      stall: ['Facts:', ...stall.facts, stall.guesses.length ? 'Guesses:' : '', ...stall.guesses, stall.call].filter(Boolean).join('\n'),
      overload: overloadText(ui.date), weak: weakText()
    });
    render(); return;
  }
  if (act === 'keys') {
    const fd = new FormData(form);
    const prev = readKeys();
    const key = String(fd.get('key') || '').trim();
    localStorage.setItem('mp-log-keys', JSON.stringify({ provider: fd.get('provider'), key: key || prev.key || '', model: fd.get('model') || '' }));
    ui.msg = 'Key saved on this phone only.'; render(); return;
  }
  if (act === 'import') {
    const file = form.file.files[0]; if (!file) return;
    const text = await file.text();
    try {
      const parsed = readBackup(JSON.parse(text));
      if (!parsed) { ui.msg = 'That file is not an MP Log backup.'; render(); return; }
      const next = JSON.parse(JSON.stringify(parsed));
      Object.keys(data).forEach(k => delete data[k]);
      Object.assign(data, next);
      Object.assign(data, ensure(data));
      persist(); ui.msg = 'Backup restored.'; ui.sheet = null;
    } catch { ui.msg = 'Could not read that file.'; }
    render(); return;
  }
  if (act === 'plugin-form') {
    const fd = new FormData(form);
    const saved = addServer({ name: fd.get('name'), url: fd.get('url'), token: fd.get('token') });
    ui.mcpNote = saved.ok ? 'Saved on this phone only.' : saved.error;
    ui.mcpTools = [];
    ui.toolsOpen = false;
    if (saved.ok) ui.plugins = false;
    render();
    return;
  }
  if (act === 'live-form') {
    const ask = String(new FormData(form).get('ask') || '').trim();
    const out = document.getElementById('live-out');
    const keys = readKeys();
    if (!keys.key) { if (out) out.textContent = 'Add a key first. Offline commands still work above.'; return; }
    if (out) out.textContent = 'Thinking…';
    const stall = stallReport(data, ui.date);
    const system = coachSystem({
      edge: data.settings.coachEdge,
      facts: stall.facts,
      call: stall.call,
      split: DAYS[dayKey(data, ui.date)].name,
      targets: { kcal: targetOf('kcal'), protein: targetOf('protein'), steps: targetOf('steps'), sleep: targetOf('sleep') }
    });
    try {
      const j = await askCoach({ keys, system, ask, tools: ui.mcpTools });
      const card = toolCard(j.text, j.toolCalls);
      if (card.patches.length) {
        ui.coachCard = card;
        ui.msg = '';
        render();
        const next = document.getElementById('live-out');
        if (next) next.textContent = 'Tap Apply. Nothing has run.';
      } else if (out) out.textContent = j.text || 'No reply.';
    } catch (err) {
      if (out) out.textContent = err.message || 'Live coach needs a connection. Offline commands still work.';
    }
  }
}

async function loadPluginTools() {
  const server = activeServer();
  if (!server) { ui.mcpNote = 'Add a plugin first.'; render(); return; }
  ui.mcpNote = 'Loading tools…';
  render();
  try {
    ui.mcpTools = await listTools(server);
    ui.toolsOpen = false;
    ui.mcpNote = `${ui.mcpTools.length} tools. Names stay folded until you open them.`;
  } catch (err) {
    ui.mcpTools = [];
    ui.mcpNote = err.message || 'This plugin needs a connection. Offline commands still work.';
  }
  render();
}

let pluginBusy = false;
async function runPlugin(patch) {
  if (pluginBusy) return;
  const server = activeServer();
  if (!server) { ui.msg = 'Add a plugin first.'; render(); return; }
  pluginBusy = true;
  ui.msg = 'Running…';
  render();
  try {
    ui.msg = await callTool(server, patch.name, patch.args);
    ui.coachCard = null;
  } catch (err) {
    ui.msg = err.message || 'This plugin needs a connection. Offline commands still work.';
  }
  pluginBusy = false;
  render();
}

function boot() {
  document.body.addEventListener('click', e => {
    const tab = e.target.closest('#dock button');
    if (tab) { ui.tab = tab.dataset.tab; ui.sheet = null; render(); return; }
    onClick(e);
  });
  document.body.addEventListener('input', onInput);
  document.body.addEventListener('submit', onSubmit);
  document.getElementById('rest').addEventListener('click', e => {
    const b = e.target.closest('[data-act="restgo"]');
    if (b) startRest(Number(b.dataset.v));
    if (e.target.dataset.act === 'restdone') { ui.rest = null; paintRest(); }
  });
  setInterval(tick, 250);
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(() => {});
  render();
}
boot();
