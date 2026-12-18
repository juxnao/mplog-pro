/** Dates, Men's Physique split, machines, and which workout is due. */

export const START = '2026-10-19';
export const ROT4_START = '2026-11-09';
export const PLAN_LB = [230, 228, 226, 224.1, 222.2, 220.3, 218.4, 216.6, 214.7, 214.7, 212.9, 211.2, 209.4, 207.7, 206, 204.4, 202.8, 201.1, 199.6, 198, 196.5, 195, 193.5, 192.1];
export const GOAL_WEEK = 23;
export const CUT_GOAL = 192;
export const TARGETS = { kcal: 2450, protein: 200, steps: 8000, sleep: 7.5 };
export const RESET_WEEKS = [9];
export const DELOAD_WEEKS = [9, 18];

const RC = '2–3 min';
const RI = '90 s';

const cue = (machine, line) => `${machine} ${line}`;

export const DAYS = {
  P: { name: 'Limb A', short: 'Squat · leg curl', ex: [
    { k: 'P1', n: 'Heel-elevated Smith squat', m: 'Smith machine, heels on a wedge. Backup: hack squat or leg press.', s: 3, lo: 6, hi: 10, rest: RC, rir: '2', comp: 1, mu: 'quads' },
    { k: 'P2', n: 'Lying leg curl', m: 'Lying leg curl. Control the stretch.', s: 4, lo: 8, hi: 12, rest: RI, rir: '1–2', mu: 'hamstrings' },
    { k: 'P9', n: 'Single-arm cable lat pulldown', m: 'Cable station, D-handle, elbow toward the hip.', s: 2, lo: 10, hi: 15, rest: RI, rir: '1–2', mu: 'lats' },
    { k: 'P4', n: 'Standing calf raise', m: 'Standing calf machine. Full stretch.', s: 3, lo: 8, hi: 12, rest: RI, rir: '1–2', mu: 'calves' },
    { k: 'P5', n: 'Cable curl', m: 'Low pulley, elbows at your sides.', s: 2, lo: 10, hi: 15, rest: RI, rir: '1', mu: 'biceps' },
    { k: 'P6', n: 'Overhead cable triceps extension', m: 'Rope on a low pulley, facing away. Skip if the shoulder complains.', s: 2, lo: 10, hi: 15, rest: RI, rir: '1–2', mu: 'triceps' },
    { k: 'P7', n: 'Single-arm cable lateral raise', m: cue('Cable at hand height.', 'No shrug.'), s: 3, lo: 12, hi: 20, rest: RI, rir: '1–2', mu: 'side delts' },
    { k: 'P8', n: 'Cable crunch', m: 'Kneeling rope crunch. Ribs toward the pelvis, hips still.', s: 2, lo: 10, hi: 15, rest: RI, rir: '1–2', mu: 'abs' }
  ]},
  Q: { name: 'Torso A', short: 'Flat press · row', ex: [
    { k: 'Q1', n: 'Flat machine chest press', m: 'Flat chest press. Main horizontal press.', s: 3, lo: 6, hi: 10, rest: RC, rir: '2', comp: 1, mu: 'chest' },
    { k: 'Q2', n: 'Chest-supported neutral row', m: 'MS Will Pro chest-supported row, neutral handles. Elbows toward the hips.', s: 3, lo: 8, hi: 12, rest: RC, rir: '1–2', comp: 1, mu: 'upper back' },
    { k: 'Q3', n: 'Neutral-grip lat pulldown', m: 'Neutral handle. Elbows toward the hips.', s: 3, lo: 8, hi: 12, rest: RC, rir: '1–2', comp: 1, mu: 'lats' },
    { k: 'Q4', n: 'Low-incline machine press', m: 'Mild incline, not steep.', s: 2, lo: 8, hi: 12, rest: RC, rir: '2', comp: 1, mu: 'chest' },
    { k: 'Q5', n: 'Cable lateral raise', m: 'One arm, cable at hand height. No shrug.', s: 3, lo: 12, hi: 20, rest: RI, rir: '1–2', mu: 'side delts' },
    { k: 'Q6', n: 'Reverse pec deck', m: 'MS Will Pro pec deck, facing the pad. Shoulder blades steady.', s: 3, lo: 12, hi: 20, rest: RI, rir: '1–2', mu: 'rear delts' },
    { k: 'Q7', n: 'Cable triceps pressdown', m: 'Rope. Stable elbow path.', s: 2, lo: 10, hi: 15, rest: RI, rir: '1', mu: 'triceps' }
  ]},
  R: { name: 'Limb B', short: 'Leg press · curl', ex: [
    { k: 'R1', n: 'Leg press', m: '45° leg press. Controlled depth, no butt lift. Backup: MS Will Pro leg press.', s: 3, lo: 8, hi: 12, rest: RC, rir: '2', comp: 1, mu: 'quads' },
    { k: 'R2', n: 'Lying leg curl', m: 'Lying leg curl. Hamstring emphasis.', s: 3, lo: 10, hi: 15, rest: RI, rir: '1–2', mu: 'hamstrings' },
    { k: 'R10', n: 'Pullover', m: 'MS Wilpro pullover, elbow pads. Long stretch, elbows at your sides.', s: 2, lo: 10, hi: 15, rest: RI, rir: '1–2', mu: 'lats' },
    { k: 'R4', n: 'Single-leg leg extension', m: 'One leg. Backup: both legs.', s: 2, lo: 12, hi: 15, rest: RI, rir: '1–2', mu: 'quads' },
    { k: 'R5', n: 'Seated calf raise', m: 'MS Will Pro seated calf raise. Pause in the stretch.', s: 3, lo: 10, hi: 15, rest: RI, rir: '1–2', mu: 'calves' },
    { k: 'R6', n: 'Hammer curl', m: 'Dumbbells, elbows at your sides.', s: 2, lo: 8, hi: 12, rest: RI, rir: '1–2', mu: 'biceps' },
    { k: 'R7', n: 'Cable triceps pushdown', m: 'Rope. Stable elbow path.', s: 2, lo: 10, hi: 15, rest: RI, rir: '1', mu: 'triceps' },
    { k: 'R8', n: 'Cable lateral raise', m: 'Light and controlled. Neck relaxed.', s: 3, lo: 12, hi: 20, rest: RI, rir: '1–2', mu: 'side delts' },
    { k: 'R9', n: 'Supported knee raise', m: 'Captain’s chair. Knees up, hips curl, no swing.', s: 2, lo: 10, hi: 15, rest: RI, rir: '1–2', mu: 'abs' }
  ]},
  S: { name: 'Torso B', short: 'Incline · high row', ex: [
    { k: 'S1', n: 'Low-incline machine chest press', m: 'Mild incline, not steep.', s: 3, lo: 8, hi: 12, rest: RC, rir: '2', comp: 1, mu: 'chest' },
    { k: 'S2', n: 'Chest-supported high row', m: 'MS Will Pro row, upper-back emphasis. Do not shrug.', s: 3, lo: 8, hi: 12, rest: RC, rir: '1–2', comp: 1, mu: 'upper back' },
    { k: 'S3', n: 'Single-arm cable lat pulldown', m: 'D-handle. Elbow down toward the hip.', s: 3, lo: 10, hi: 15, rest: RI, rir: '1–2', mu: 'lats' },
    { k: 'S4', n: 'Pec deck', m: 'MS Will Pro pec deck.', s: 2, lo: 10, hi: 15, rest: RI, rir: '1–2', mu: 'chest' },
    { k: 'S5', n: 'Cable lateral raise', m: 'One arm. No shrug.', s: 3, lo: 12, hi: 20, rest: RI, rir: '1–2', mu: 'side delts' },
    { k: 'S6', n: 'Reverse pec deck', m: 'Facing the pad. Shoulder blades steady.', s: 3, lo: 12, hi: 20, rest: RI, rir: '1–2', mu: 'rear delts' },
    { k: 'S7', n: 'Machine preacher curl', m: 'Elbow comfortable, wrist neutral.', s: 2, lo: 10, hi: 15, rest: RI, rir: '1–2', mu: 'biceps' }
  ]}
};

export const ROT4 = ['P', 'Q', 'R', 'S'];
export const PHYSIQUE = [
  ['side delts', 'Side delts', 12],
  ['lats', 'Lats', 10],
  ['rear delts', 'Rear delts', 8],
  ['chest', 'Chest', 10],
  ['upper back', 'Upper back', 8],
  ['quads', 'Quads', 8]
];

const LEGACY = {
  A1: 'Heel-elevated Smith squat', A2: 'Flat machine chest press', A3: 'Neutral-grip lat pulldown',
  B1: 'Leg press', B2: 'Low-incline machine chest press', B3: 'Chest-supported high row',
  T1: 'Incline press', T4: 'Upper-back row', T6: 'Lateral raise', L8: 'Pendulum squat',
  M1: 'Incline press', M9: 'Pendulum squat', F1: 'Incline press', F9: 'Pendulum squat', W1: 'Upper-back row'
};

const MUSCLE_CUES = {
  quads: ['Brace before you descend', 'Knees track over the toes', 'Own the bottom. No bounce'],
  hamstrings: ['Hips stay down', 'Control the stretch', 'Squeeze without jerking the stack'],
  lats: ['Depress the shoulder before you pull', 'Elbow toward the hip, not the neck', 'Full stretch, then a controlled return'],
  chest: ['Shoulder blades set on the pad', 'Press in a slight arc', 'Stop 2 reps short on the main lift'],
  'upper back': ['Chest glued to the pad', 'Elbows back, no shrug', 'Pause the squeeze for a beat'],
  'side delts': ['Lead with the elbow', 'Stop before the shrug', 'Lighter load, stricter reps'],
  'rear delts': ['Shoulder blades stay quiet', 'Lead with the elbows', 'Short range you can own'],
  triceps: ['Upper arm stays put', 'Full lockout you can control', 'No flare that bothers the shoulder'],
  biceps: ['Elbow pinned', 'Neutral wrist', 'Lower slower than you curled'],
  calves: ['Pause in the stretch', 'Full range, no bounce', 'Knees soft, not locked'],
  abs: ['Ribs toward the pelvis', 'Hips stay still', 'Exhale as you curl']
};

export function cuesFor(ex) {
  return MUSCLE_CUES[ex.mu] || ['Brace first', '2–3 second lowering', 'Stop at the target RIR'];
}

export function findEx(k) {
  for (const day of Object.values(DAYS)) {
    const hit = day.ex.find(e => e.k === k);
    if (hit) return hit;
  }
  return { k, n: LEGACY[k] || k, m: '', s: 3, lo: 8, hi: 12, rest: '2 min', mu: '', rir: '1–2' };
}

export function allCurrent() {
  return ROT4.flatMap(k => DAYS[k].ex);
}

const pad = n => String(n).padStart(2, '0');
export const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const parse = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
export const addDays = (s, n) => { const d = parse(s); d.setDate(d.getDate() + n); return iso(d); };
export const today = () => iso(new Date());
export const weekOf = s => Math.floor((parse(s) - parse(START)) / 864e5 / 7) + 1;
export const weekStart = w => addDays(START, (w - 1) * 7);
export const isDeloadWeek = w => DELOAD_WEEKS.includes(w);
export const isGymDay = s => [1, 3, 5].includes(parse(s).getDay()) && weekOf(s) >= 1;
export const restSeconds = r => r === '90 s' ? 90 : r === '3 min' || r === '2–3 min' ? 150 : r === '2 min' ? 120 : 120;
export const round25 = n => Math.round(n * 2) / 2;

export function loggedLift(state, date) {
  const s = state.sessions?.[date];
  if (!s?.ex) return false;
  return Object.values(s.ex).some(sets => (sets || []).some(x => x && Number(x.r) > 0));
}

export function dayKey(state, date) {
  const s = state.sessions?.[date];
  if (s?.day && DAYS[s.day] && loggedLift(state, date)) return s.day;
  if (date < ROT4_START) return 'P';
  const dates = Object.keys(state.sessions || {}).filter(d => d < date && d >= ROT4_START && loggedLift(state, d) && ROT4.includes(state.sessions[d].day)).sort();
  const last = dates[dates.length - 1];
  let k = last ? ROT4[(ROT4.indexOf(state.sessions[last].day) + 1) % 4] : 'P';
  const t = today();
  for (let d = last ? addDays(last, 1) : ROT4_START; d < date; d = addDays(d, 1)) {
    if (d >= t && isGymDay(d)) k = ROT4[(ROT4.indexOf(k) + 1) % 4];
  }
  return k;
}

export function plannedSets(ex, date) {
  return isDeloadWeek(weekOf(date)) ? Math.max(1, Math.ceil(ex.s / 2)) : ex.s;
}

export function matchExercise(phrase, preferDay) {
  const q = phrase.toLowerCase().replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
  if (!q) return null;
  const pool = (preferDay && DAYS[preferDay] ? DAYS[preferDay].ex : []).concat(allCurrent());
  let best = null;
  let score = 0;
  for (const ex of pool) {
    const name = ex.n.toLowerCase();
    const words = q.split(' ').filter(w => w.length > 2);
    const hits = words.filter(w => name.includes(w)).length;
    const exact = name.includes(q) ? 3 : 0;
    const s = hits + exact;
    if (s > score) { score = s; best = ex; }
  }
  return score > 0 ? best : null;
}

export const DEFAULT_TAPS = [
  { id: 'tap-home', cue: 'I get home from class', action: 'Put on gym shoes immediately', window: 'afternoon' },
  { id: 'tap-wake', cue: 'My alarm goes off', action: 'Weigh in fasted, then 3 stomach vacuums', window: 'morning' },
  { id: 'tap-desk', cue: 'I sit down to study', action: 'Phone in another room, then a 25 minute block', window: 'anytime' }
];

export const CONTRACTS = [
  { id: 'caffeine', name: 'Caffeine cutoff', detail: 'Counts only when the caffeine chip is logged.' },
  { id: 'bed', name: 'Bedtime shutdown', detail: 'Counts when sleep is logged at 7.5 h or more.' },
  { id: 'lift', name: 'Lift window', detail: 'Counts when a gym day has a logged session.' },
  { id: 'study', name: 'Phone-free study', detail: 'Counts when a study block is marked done.' }
];
