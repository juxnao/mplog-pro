/** Cut math, the single bottleneck, and the stall tree. */

import { CUT_GOAL, PLAN_LB, TARGETS, weekOf, weekStart, addDays, loggedLift, PHYSIQUE, DAYS, ROT4 } from './program.js';

const num = v => typeof v === 'number' && Number.isFinite(v);
const avg = xs => { const v = xs.filter(num); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null; };

export function planWeight(w) {
  if (w < 1) return null;
  if (w - 1 < PLAN_LB.length) return PLAN_LB[w - 1];
  return CUT_GOAL;
}

export function weekDates(w) {
  const s = weekStart(w);
  return Array.from({ length: 7 }, (_, i) => addDays(s, i));
}

export function lastWeight(state, before) {
  const dates = Object.keys(state.days || {}).filter(d => (!before || d <= before) && num(state.days[d]?.wt)).sort();
  return dates.length ? state.days[dates[dates.length - 1]].wt : null;
}

export function weekAvg(state, w) {
  const wts = weekDates(w).map(d => state.days[d]?.wt).filter(num);
  return wts.length ? avg(wts) : null;
}

export function cutProgress(state, date) {
  const w = Math.max(1, weekOf(date));
  const now = weekAvg(state, w) ?? lastWeight(state, date);
  const start = PLAN_LB[0];
  const pct = now == null ? 0 : Math.max(0, Math.min(100, (start - now) / (start - CUT_GOAL) * 100));
  return { now, goal: CUT_GOAL, plan: planWeight(w), week: w, pct };
}

function mean(state, key, days) {
  return avg(days.map(d => state.days[d]?.[key]).filter(num));
}

export function bottleneck(state, date) {
  const days = [];
  for (let i = 6; i >= 0; i--) days.push(addDays(date, -i));
  const sleep = mean(state, 'sleep', days);
  const steps = mean(state, 'steps', days);
  const proteinDays = days.filter(d => num(state.days[d]?.protein) && state.days[d].protein >= (state.settings?.targets?.protein || TARGETS.protein)).length;
  const loggedProtein = days.filter(d => num(state.days[d]?.protein)).length;
  const options = [];
  if (sleep != null && sleep < 7) options.push({ score: (7 - sleep) / 7, text: `Sleep is the bottleneck at ${sleep.toFixed(1)} h. Fix that before touching calories.` });
  if (steps != null && steps < TARGETS.steps) options.push({ score: (TARGETS.steps - steps) / TARGETS.steps, text: `Steps are the bottleneck at ${Math.round(steps).toLocaleString()} a day. The floor is ${TARGETS.steps.toLocaleString()}.` });
  if (loggedProtein >= 3 && proteinDays <= loggedProtein - 2) options.push({ score: 0.45, text: `Protein is the bottleneck: ${proteinDays} of ${loggedProtein} logged days hit ${state.settings?.targets?.protein || TARGETS.protein} g.` });
  options.sort((a, b) => b.score - a.score);
  return options[0] || { score: 0, text: 'No hardware bottleneck in the last 7 days. Keep the cut as written.' };
}

export function muscleVolume(state, date) {
  const w = weekOf(date);
  const counts = Object.fromEntries(PHYSIQUE.map(([id]) => [id, 0]));
  for (const d of weekDates(w)) {
    const sess = state.sessions[d];
    if (!sess?.ex || !loggedLift(state, d)) continue;
    const day = DAYS[sess.day];
    if (!day) continue;
    for (const ex of day.ex) {
      const sets = (sess.ex[ex.k] || []).filter(x => x && Number(x.r) > 0).length;
      if (counts[ex.mu] != null) counts[ex.mu] += sets;
    }
  }
  return PHYSIQUE.map(([id, label, goal]) => ({ id, label, goal, sets: counts[id] || 0 }));
}

export function stallReport(state, date) {
  const w = weekOf(date);
  const facts = [];
  const guesses = [];
  if (w === 9 || w === 10) {
    facts.push('Week 9 is the finals reset. Do not judge the cut from it.');
    return { facts, guesses, call: 'Hold calories. Reassess from week 11.' };
  }
  const cur = weekAvg(state, w);
  const prev = weekAvg(state, w - 2) ?? weekAvg(state, w - 1);
  const sleep = mean(state, 'sleep', weekDates(w));
  const steps = mean(state, 'steps', weekDates(w));
  if (sleep != null) facts.push(`Sleep this week averages ${sleep.toFixed(1)} h.`);
  if (steps != null) facts.push(`Steps this week average ${Math.round(steps).toLocaleString()}.`);
  if (cur == null || prev == null) {
    facts.push('Not enough weigh-ins for a 2-week rate.');
    return { facts, guesses, call: 'Log fasted weight on more mornings before changing food.' };
  }
  const lb = (prev - cur) / (weekAvg(state, w - 2) != null ? 2 : 1);
  const pct = lb / cur * 100;
  facts.push(`About ${lb >= 0 ? lb.toFixed(1) + ' lb down' : Math.abs(lb).toFixed(1) + ' lb up'} a week (${pct.toFixed(2)}% of body weight).`);
  if (sleep != null && sleep < 7) return { facts, guesses, call: 'Sleep is under 7 h. Do not cut calories.' };
  if (steps != null && steps < TARGETS.steps) return { facts, guesses, call: 'Steps are under the floor. Add steps before cutting food.' };
  if (pct >= 0.5 && pct <= 0.8) return { facts, guesses, call: 'On pace. No change.' };
  if (pct > 1) return { facts, guesses, call: 'Faster than 1% a week. Add food back if lifts slip. Do not cut more.' };
  guesses.push('A flat scale can be off-plan food, not a need for a bigger deficit.');
  return { facts, guesses, call: 'Slower than 0.5%. Check off-plan food first. One change only, and not during the late cut.' };
}

export function sessionVolume(state, date) {
  const sess = state.sessions[date];
  if (!sess?.ex) return 0;
  return Object.values(sess.ex).reduce((n, sets) => n + (sets || []).filter(x => x && Number(x.r) > 0).length, 0);
}

export function rotName(k) {
  return DAYS[k]?.name || 'Session';
}

export { ROT4 };
