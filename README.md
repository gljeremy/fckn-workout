# fckn workout

Find a workout routine that fits your week, then load it straight into [Liftosaur](https://www.liftosaur.com).

fckn workout works like [Shapefinder](https://shapefinder.cc/) does for mice: a cloud of routines floats behind one question at a time, and every answer narrows it, with the best matches in the middle. Eight questions cover goal, experience, days a week, session length, equipment, muscles to bring up, things to leave out, and pounds or kilograms. Answers live in the URL, so a result can be shared or bookmarked.

## How a routine is made

- **24 routine templates** (`src/model/templates.ts`) describe a week as days of movement slots: "squat, main lift", "lateral raise, accessory", each with a priority.
- **The engine** (`src/model/engine.ts`) scores every template against the answers, then builds each one for this lifter:
  - picks exercises the equipment allows, including supporting gear such as a bench or pull-up bar, skipping anything ruled out (`src/model/exercises.ts`); dumbbell, kettlebell and calisthenics templates stay within their native equipment even in a full gym;
  - sets sets, reps, rest and starting weight from goal, level and role;
  - adds extra exercises or sets for the muscles picked where equipment and session time allow, then (outside the hypertrophy routines, which put volume first) trims each day using Liftosaur's workout-time model, including timed holds and unilateral work, with five minutes left for warm-ups. It cuts sets on lower-priority exercises first (no lower than three for main lifts or two for other exercises), then drops exercises while keeping at least two per day.
- **Progression** is written in Liftoscript: `lp` for fixed-rep strength work, `dp` (double progression) for rep ranges, and a small custom script that adds a rep to unloaded bodyweight moves.

## Hypertrophy routines: RP's machinery, tuned to the research

Every hypertrophy routine (templates marked `hypertrophy: true`) runs on the machinery of [RP Hypertrophy v4 Template: 6-Day PPL](https://www.liftosaur.com/p/dfcce6f1) instead of the plain export above (`src/model/rp.ts`), with volume, rest and exercise choice set by current hypertrophy research. [`docs/hypertrophy-evidence.md`](docs/hypertrophy-evidence.md) lists each finding, its source, and what the code does with it.

- **Weekly volume per muscle** (`src/model/volume.ts`): week 1 starts each muscle at about 8 / 10 / 12 hard sets a week for new / some-experience / seasoned lifters, counting half a set for a muscle that assists. Picked muscles get 4 more; calves, abs and muscles a routine only maintains get about 60%. Sets go to the muscle's least-loaded exercise (main lifts last), at most 4–6 per exercise by role and about 11 per muscle per session; muscles that still fall short show their target on the results page.
- **Volume comes before session length**: hypertrophy routines don't trim to the minutes answered. The results show the week 1 session length and the longest session late in the block, and warn when that runs past the time picked (or past two hours for "90+").
- **Push Pull Legs ×2** (`ppl-6`) is built from that RP program: same days, exercises, order, rep ranges and progression types, but with the volume and rest above. When the gear, level or "leave out" answers rule an exercise out, it falls back to another exercise for the same movement.
- **Three weeks**: Start, Accumulation (repeat it by hand to set the mesocycle length) and Deload at RPE 3.
- **Every exercise reuses the program's `rpHypertrophy` Liftoscript**, copied verbatim into `src/model/rp/`. It corrects week 1 weights from the first set, raises RPE from 7 to 10 across the mesocycle, handles down sets, and writes the deload from the last good week.
- **Labels, tags and ratings** follow the program: `day01Chest00` with `tags(10100)`. The day's last exercise for each muscle asks for a rating (-2 to 2), which adds or removes sets in the previous session that trained that muscle (last week's, if this is its first day of the week), as the program does.
- Every exercise starts with at least two sets; the weekly targets add more. Timed holds are left out, because the script counts reps. Exercises with no load to add get an increment of zero and a range topping out at 30 reps, so they keep adding reps instead of asking for added weight. In a full gym the program's own bodyweight picks (pull-ups, dips, sit-ups and leg raises) keep its 5 lb steps; anywhere else they progress by reps too.

The tests check the generated 6-day program's exercises, rep ranges, progression types and rating groups against the original export in `tests/fixtures/rp-hypertrophy-v4-6day-ppl.json`, and that every hypertrophy routine meets its volume targets.

## Getting it into Liftosaur

`src/model/liftosaur.ts` writes the routine as a Liftosaur "v2" planner export, the same shape Liftosaur's web editor shares, and encodes it the way Liftosaur does (gzip, base64 data URL, base64 again) into `https://www.liftosaur.com/program?data=…`. That one link:

- opens the routine in Liftosaur's web editor (**Open in Liftosaur**), and
- imports into the app from **Choose program → Import from link** (**Copy import link**).

**Copy Liftoscript** gives the plain program text for pasting into the editor.

No account, API key or server is involved: it all runs in the browser. Exercise names come from Liftosaur's built-in library; `tests/fixtures/liftosaur-exercises.json` (taken from Liftosaur's source) is what the tests check them against.

## Development

```bash
npm install
npm run dev        # http://localhost:5173/fckn-workout/
npm test           # unit tests: routine rules, exports and URL answers
npx playwright test
npm run lint
```

## Deploying

The Vite build uses the fixed public base `/fckn-workout/`. The Docker image serves the built site at nginx's root (`Dockerfile`, `nginx.conf`, `compose.yml`): the homelab catalog proxy strips `/fckn-workout` before forwarding requests, including asset requests. Health checks go directly to `http://fckn-workout:80/health`, which returns `200 ok`. On the homelab it joins the external `homelab` network and is registered in the homelab repo's `apps/registry.yml`.
