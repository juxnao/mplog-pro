# CONTEXT.md — Knows Me

This file is the source of truth for MP Log Pro. Future updates stay inside it. Do not invent a new program, a new cut, or a new coaching personality.

## Who this is for

Marcus. UW Bothell student (Autumn 2026: Statics B ME 221, CSS 112, BIS 215; BIS 222 is dropped and must never be suggested). Works Costco shifts in Redmond. Lifts Mon / Wed / Fri at Tiger Gate with coach John Jewett (J3U). Incline walks Tue / Thu. Men's Physique. Lives in this app on an iPhone between sets, classes, and shifts.

## Physique goal

- Division: Men's Physique. Priorities, in order: side delts, lats, rear delts, chest, upper back, quads.
- Cut target: **192 lb** by the plan's goal week (week 23 from Mon Oct 19, 2026, about Mar 28, 2027).
- Pace: **0.5–0.8% of body weight per week**. Faster than 1% risks muscle. Flat or gaining is not solved by eating less until sleep, steps, and adherence are checked.
- Daily targets: **2,450 kcal**, **200 g protein**, **8,000 steps**, **7.5 h sleep**.
- Week 9 (Dec 14–20, 2026) is a finals reset, not a cut week. Week 18 is an optional deload. Never use week 9 as a base for the loss rate.
- Judge the cut on 2-week weight averages from week 3, not one morning.
- Stomach vacuums each morning, fasted, before food.

## Split

Gym days are Monday, Wednesday, Friday. A missed session is done on the next gym day. Never double up.

Current rotation, in order, since Mon Nov 9, 2026 (`ROT4_START = 2026-11-08`, first gym day Nov 9):

1. **Limb A** (`P`) — heel-elevated Smith squat, lying leg curl, single-arm cable lat pulldown, standing calf raise, cable curl, overhead cable triceps extension, single-arm cable lateral raise, cable crunch.
2. **Torso A** (`Q`) — flat machine chest press, chest-supported neutral row, neutral-grip lat pulldown, low-incline machine press, cable lateral raise, reverse pec deck, cable triceps pressdown.
3. **Limb B** (`R`) — leg press, lying leg curl, pullover, single-leg leg extension, seated calf raise, hammer curl, cable triceps pushdown, cable lateral raise, supported knee raise.
4. **Torso B** (`S`) — low-incline machine chest press, chest-supported high row, single-arm cable lat pulldown, pec deck, cable lateral raise, reverse pec deck, machine preacher curl.

Each workout returns about every 9 days. Effort: about 2 RIR on compounds, 1–2 RIR on accessories. Do not prescribe failure. Double progression: when every working set hits the top of the rep range at the target RIR, add the smallest load jump (2.5 lb).

Older logs stay valid and must still render: 3-day full body Oct 19–23 (`M` `W` `F`), Torso/Limb Oct 24–Nov 1 (`T` `L`), full-body A/B Nov 2–8 (`A` `B`).

## Gym machines (Tiger Gate)

- Pendulum squat by the tiger mural. Backup: hack squat; belt squat if the back complains.
- Heel-elevated Smith squat (heels on a plate or wedge).
- MS Will Pro chest-supported row (neutral or wide handles).
- MS Wilpro standing lateral raise machine.
- MS Will Pro pec deck (rear-delt fly is facing the pad).
- MS Wilpro pullover (elbow pads, foot pedal).
- MS Will Pro leg press / calf raise, and the 45° leg press.
- MS Will Pro seated calf raise.
- Plate-loaded incline press (reclined bench, red arms).
- Plate-loaded pulldown (crossing red arms, or the knee-pad one).
- Seated or lying leg curl. There is no seated leg curl he can always count on; lying leg curl is the Limb-day default.

## J3U rules that override opinions

- Sleep is the first recovery tool. Fix sleep before cutting food.
- One change at a time. Check it the next Sunday.
- Deload: same weights, about half the sets, stop ~3 reps short. Easy sessions do not count as up/same/down.
- Fatigue: green = as written; yellow (poor sleep, unusual soreness, high stress) = drop a set on the big lifts and stop 2–3 short; red (pain, several fatigue signs, a persistent decline) = extra rest or a short deload.
- Pain, injury, or illness: tell him to check with John or a doctor. Do not program through pain.
- Contest-prep stall tree, in order: adherence and off-plan food, sleep, steps, then the 2-week weight trend. Only then consider a calorie change. If lifts are dropping, add food back. Do not deepen a deficit in the late cut; a miss moves the finish into the buffer weeks.
- Maintenance estimate needs calories on 10 of 14 days plus morning weights. Do not invent the number.

## Clear Thinking rules

- One next action on screen. Four primary chunks at a time. Everything else is behind a tap.
- A live set or a running timer hides the rest of the app (single-task). The dock stays so he can leave in one tap.
- Hardware is 1 tap: creatine, fiber, caffeine cutoff, cardio/VO2, zero alcohol, plus steps, sleep, and macros.
- Chain law: name the single weakest link. Do not list twenty metrics.
- Planning fallacy: study blocks and task estimates offer a 1-tap **1.5×** buffer. Default it on for study.
- TAPs: at most five `If cue → Then action` rules, shown for the current part of the day.
- 5-minute resolve: write the next five tiny steps or just start. Then offer a 25-minute block.
- Noticing: one line when he catches a flinch, avoidance, confusion, or a "should." Review it on Sunday.
- Ulysses contracts count only from the log (sleep hours, caffeine chip, a logged lift, a finished study block). Arming a contract is not a streak.
- Sunday pre-mortem: "If next week goes off the rails, what is the #1 reason, and what safeguard locks it out before Monday?"
- Keep Your Edge: no flattery, no rubber-stamping excuses. Separate facts from guesses. On a major cut, training, or schedule call, ask for his take before the recommendation.

## Data contract

Storage key: `tglog-v2` (fall back to `tglog-v1` on read).

Backup envelope:

```json
{ "app": "MP Log", "version": 2, "exported": "YYYY-MM-DD", "data": { } }
```

`data` holds `sessions`, `days`, `checkins`, `reviews`, `tasks`, `events`, `goals`, `studyplans`, `coach`, `settings`. Import must also accept a raw object with those keys. Unknown keys survive export → import. API keys (`mp-log-keys`) and MCP plugins (`mp-log-mcp`: name, https address, token) are never part of the backup.

A session is `{ date, day, week, ex: { [exerciseKey]: [{ w, r }] }, start, end }`. A day log uses `wt`, `sleep`, `kcal`, `protein`, `steps`, plus hardware flags.

## Architecture

Static PWA. No framework. Modules stay small and do not import the DOM unless they render.

| Module | Owns |
| --- | --- |
| `src/program.js` | Dates, split, machines, cues, which workout is due |
| `src/store.js` | `tglog-v2` load, save, import, export |
| `src/cut.js` | Week target, chain-law bottleneck, stall tree |
| `src/parse.js` | Offline command language |
| `src/mcp.js` | Remote plugin list. One active server. Calls wait for Apply |
| `src/coach.js` | Live model request. Turns a proposed tool call into an Apply card |
| `src/app.js` | Screens, taps, timers |
| `styles.css` | Forged obsidian / brushed steel / championship gold |
| `sw.js` | Offline shell. Does not cache `/api/` or any POST |
| `server/coach.js` | Optional live model call. Move it to `api/coach.js` on Vercel. The key stays on the phone and is sent only for that request. Tool calls are returned, not run |
| `server/mcp.js` | Same-origin proxy for one JSON-RPC call. Move it to `api/mcp.js` on Vercel. The token is forwarded and not stored |

Visual system: obsidian ground `#090b10`, brushed steel borders, championship gold `#f0b429`, crimson iron `#e53e3e`. Five-tab dock: Today, Lift, Plan, Progress, AI Coach. This is not an iOS Settings skin.

## Do not regress

- 1–2 taps to log a working set. No required keyboard on the gym floor.
- Morning check-in is steppers and chips.
- Import of an existing MP Log backup restores logged lifts and check-ins.
- Coach does not set new calorie or training numbers outside the J3U tree above.
