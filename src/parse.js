/** Offline commands. Returns a reply plus patches the app can apply in one tap. */

import { TARGETS, addDays, matchExercise, plannedSets } from './program.js';

function numToken(s) {
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

export function parseCommand(text, ctx) {
  const raw = String(text || '').trim();
  const t = raw.replace(/\s+/g, ' ');
  if (!t) return { reply: 'Type a command.', patches: [] };
  const date = ctx.date;
  const low = t.toLowerCase();

  const notice = t.match(/^notice:\s*(.+)$/i);
  if (notice) return { reply: 'Noticing saved when you apply.', patches: [{ type: 'notice', text: notice[1].slice(0, 240), label: 'Save notice' }] };

  const tap = t.match(/^tap:\s*if\s+(.+?)\s*(?:->|→)\s*(.+)$/i);
  if (tap) return { reply: 'Rule ready.', patches: [{ type: 'tap', cue: tap[1].slice(0, 140), action: tap[2].slice(0, 140), label: 'Save If → Then' }] };

  if (/^stall check\b/i.test(t)) return { reply: ctx.stall, patches: [] };
  if (/^overload\b/i.test(t)) return { reply: ctx.overload, patches: [{ type: 'autofill', date, label: 'Auto-fill targets' }] };
  if (/^weak points?\b/i.test(t)) return { reply: ctx.weak, patches: [] };

  if (/^macros?\s*hit\b/i.test(low)) {
    const kcal = ctx.targets?.kcal || TARGETS.kcal;
    const protein = ctx.targets?.protein || TARGETS.protein;
    return { reply: `Log ${kcal} kcal and ${protein} g protein.`, patches: [{ type: 'day', date, fields: { kcal, protein }, label: 'Log macros' }] };
  }

  const bw = t.match(/\b(?:bw|weight)\s+(\d{2,3}(?:\.\d)?)\b/i);
  if (bw) return { reply: `Bodyweight ${bw[1]} lb.`, patches: [{ type: 'day', date, fields: { wt: numToken(bw[1]) }, label: 'Log weight' }] };

  const steps = t.match(/\bsteps?\s+(\d{3,6})\b/i);
  if (steps) return { reply: `${Number(steps[1]).toLocaleString()} steps.`, patches: [{ type: 'day', date, fields: { steps: numToken(steps[1]) }, label: 'Log steps' }] };

  const sleep = t.match(/\bsleep\s+(\d(?:\.\d)?)\b/i);
  if (sleep) return { reply: `${sleep[1]} h sleep.`, patches: [{ type: 'day', date, fields: { sleep: numToken(sleep[1]) }, label: 'Log sleep' }] };

  const rest = t.match(/\brest\s+(\d+)\s*(s|sec|m|min)?\b/i);
  if (rest) {
    const n = Number(rest[1]);
    const sec = rest[2] && rest[2].startsWith('m') ? n * 60 : n;
    return { reply: `Rest ${sec} seconds.`, patches: [{ type: 'rest', sec, label: 'Start rest' }] };
  }

  const cardio = t.match(/\badd cardio\s+(today|tomorrow)\s+(\d{1,2})(?::(\d{2}))?\s*(am|pm)?\b/i);
  if (cardio) {
    let h = Number(cardio[2]);
    const mi = cardio[3] ? Number(cardio[3]) : 0;
    const ap = (cardio[4] || '').toLowerCase();
    if (ap === 'pm' && h < 12) h += 12;
    if (ap === 'am' && h === 12) h = 0;
    const when = cardio[1].toLowerCase() === 'tomorrow' ? addDays(date, 1) : date;
    const start = `${String(h).padStart(2, '0')}:${String(mi).padStart(2, '0')}`;
    const endH = h + (mi >= 15 ? 1 : 0);
    const endM = (mi + 45) % 60;
    const end = `${String(endH).padStart(2, '0')}:${String(endM).padStart(2, '0')}`;
    return { reply: `Cardio ${when} at ${start}.`, patches: [{ type: 'event', date: when, title: 'Cardio', kind: 'gym', start, end, label: 'Add cardio' }] };
  }

  const study = t.match(/\bstudy\s+(.+?)\s+(\d+(?:\.\d+)?)\s*h\b/i);
  if (study) {
    const hours = Number(study[2]);
    const mins = Math.round(hours * 60 * (ctx.buffer ? 1.5 : 1));
    return {
      reply: `${study[1]} for ${mins} min${ctx.buffer ? ' (1.5× buffer on)' : ''}.`,
      patches: [{ type: 'task', title: `Study: ${study[1]}`, mins, label: 'Add study task' }]
    };
  }

  const set = t.match(/^([a-z][a-z0-9 .'/-]{1,40}?)\s+(\d+(?:\.\d+)?)\s*[x×]\s*(\d+)(?:\s*[x×]\s*(\d+))?$/i)
    || t.match(/^([a-z][a-z0-9 .'/-]{1,40}?)\s+(\d+(?:\.\d+)?)\s+for\s+(\d+)$/i);
  if (set) {
    const ex = matchExercise(set[1], ctx.dayKey);
    if (!ex) return { reply: `No exercise matches “${set[1]}”.`, patches: [] };
    const w = numToken(set[2]);
    const r = Number(set[3]);
    const n = set[4] ? Number(set[4]) : 1;
    const sets = Array.from({ length: Math.min(8, n) }, () => ({ w, r }));
    return { reply: `${ex.n}: ${sets.map(s => `${s.w}×${s.r}`).join(', ')}.`, patches: [{ type: 'sets', date, key: ex.k, name: ex.n, sets, label: `Log ${ex.n}` }] };
  }

  return { reply: 'Try “bw 214.2”, “incline 225x8x3”, “stall check”, or “notice: flinched before homework”.', patches: [] };
}

export function setCount(ex, date) {
  return plannedSets(ex, date);
}
