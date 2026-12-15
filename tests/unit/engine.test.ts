import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { buildRoutine, isStrongFit, lateBlockMinutes, minutesFor, overTime, scoreTemplate, optionsFor, prescribe, rankTemplates, RP_START_SETS, sessionMinutes, SETUP_GEAR, weeklySets, withDefaults } from '../../src/model/engine';
import { capFor, contribution, muscleSets, SESSION_CAP, weeklyTargets } from '../../src/model/volume';
import { EQUIPMENT_NAMES, PATTERNS, fullName } from '../../src/model/exercises';
import { decode, encode, exportedProgram, liftosaurLink, programText } from '../../src/model/liftosaur';
import { plan, rpMuscle, rpScript, type RpMuscle } from '../../src/model/rp';
import { TEMPLATES } from '../../src/model/templates';
import type { Answers, Avoid, Focus, Goal, Level, Pattern, Setup } from '../../src/model/types';

// Liftosaur's built-in exercises and the equipment it has artwork for,
// extracted from its source (src/models/exercise.ts, exerciseImage.ts).
const LIFTOSAUR: Record<string, { name: string; eq?: string[] }> = JSON.parse(
  readFileSync(new URL('../fixtures/liftosaur-exercises.json', import.meta.url), 'utf8'),
);
const BY_NAME = new Map(Object.values(LIFTOSAUR).map((e) => [e.name, e]));
// Real Liftosaur exercises that parse fine but have no artwork for this equipment.
const NO_ART_OK = new Set(['Bent Over Row, Kettlebell', 'Burpee, Bodyweight', 'Mountain Climber, Bodyweight', 'Face Pull, Cable']);

// The reference program, "RP Hypertrophy v4 Template: 6-Day PPL", as Liftosaur exported it.
const RP_SOURCE = JSON.parse(readFileSync(new URL('../fixtures/rp-hypertrophy-v4-6day-ppl.json', import.meta.url), 'utf8'));
const RP_SOURCE_WEEKS: { name: string; description?: string; days: { name: string; exerciseText: string }[] }[] = RP_SOURCE.program.planner.weeks;
/** Liftosaur's default equipment, for source lines that leave it out. */
const DEFAULT_EQ = new Map(Object.values(LIFTOSAUR).map((e) => [e.name, (e as { def?: string }).def as keyof typeof EQUIPMENT_NAMES]));
/** "label: Name[, Equipment][order] / ..." → "Name, Equipment". */
function sourceExercise(line: string): string {
  const name = line.split(' / ')[0].replace(/^\w+: /, '').replace(/\[.*\]$/, '');
  return name.includes(', ') ? name : `${name}, ${EQUIPMENT_NAMES[DEFAULT_EQ.get(name)!]}`;
}
const exerciseLines = (text: string) => text.split('\n').filter((l) => /^day\d\d\w+: /.test(l));

const goals: Goal[] = ['muscle', 'strength', 'both', 'fitness'];
const levels: Level[] = ['new', 'some', 'seasoned'];
const setups: Setup[] = ['gym', 'homeBarbell', 'dumbbells', 'kettlebell', 'bodyweight'];

function* everyAnswer(): Generator<Required<Answers>> {
  for (const goal of goals)
    for (const level of levels)
      for (const setup of setups)
        for (const minutes of [30, 45, 60, 90])
          for (const days of [2, 3, 4, 5, 6])
            yield { goal, level, setup, minutes, days, focus: [], avoid: [], units: 'lb' };
}

describe('exercise library', () => {
  it('uses only Liftosaur exercises, with equipment Liftosaur knows', () => {
    for (const [pattern, options] of Object.entries(PATTERNS)) {
      for (const o of options) {
        const ex = BY_NAME.get(o.name);
        expect(ex, `${pattern}: ${o.name}`).toBeDefined();
        const art = ex!.eq?.includes(o.equipment.toLowerCase()) ?? false;
        expect(art || NO_ART_OK.has(fullName(o)), `${fullName(o)} has no Liftosaur artwork`).toBe(true);
        expect(EQUIPMENT_NAMES[o.equipment]).toBeTruthy();
      }
    }
  });

  it('names only Liftosaur exercises in template picks', () => {
    for (const t of TEMPLATES) for (const d of t.week) for (const sl of d.slots) {
      if (!sl.pick) continue;
      const ex = BY_NAME.get(sl.pick.name);
      expect(ex, `${t.id}: ${sl.pick.name}`).toBeDefined();
      const art = ex!.eq?.includes(sl.pick.equipment.toLowerCase()) ?? false;
      expect(art || NO_ART_OK.has(fullName(sl.pick)), `${fullName(sl.pick)} has no Liftosaur artwork`).toBe(true);
      expect(sl.rp, `${t.id}: ${sl.pick.name} has a rep range`).toBeDefined();
    }
  });

  it('requires supporting gear at the eligibility boundary', () => {
    const supports: Record<string, Setup[]> = {
      'Bulgarian Split Squat': ['gym', 'homeBarbell', 'dumbbells'],
      'Step up': ['gym'],
      'Nordic Curl': ['gym'],
      'Hip Thrust': ['gym', 'homeBarbell', 'dumbbells'],
      'Single Leg Hip Thrust': ['gym', 'homeBarbell', 'dumbbells'],
      'Bench Press': ['gym', 'homeBarbell', 'dumbbells'],
      'Incline Bench Press': ['gym', 'homeBarbell', 'dumbbells'],
      'Incline Push Up': ['gym', 'homeBarbell', 'dumbbells'],
      'Bench Dip': ['gym', 'homeBarbell', 'dumbbells'],
      'Chest Dip': ['gym'],
      'Triceps Dip': ['gym'],
      'Ab Wheel': ['gym'],
      'Face Pull': ['gym'],
      'Preacher Curl': ['gym'],
    };
    for (const setup of setups) {
      const a = withDefaults({ setup, level: 'seasoned' });
      for (const pattern of Object.keys(PATTERNS) as Pattern[]) {
        for (const o of optionsFor(pattern, a)) {
          if (supports[o.name]) expect(supports[o.name], `${setup}: ${fullName(o)}`).toContain(setup);
        }
      }
    }
    expect(optionsFor('ipush', withDefaults({ setup: 'bodyweight' })).map(fullName)).toContain('Diamond Push Up, Bodyweight');
    expect(optionsFor('glute', withDefaults({ setup: 'bodyweight' })).map(fullName)).toContain('Glute Bridge March, Bodyweight');
  });

  it('times unilateral defaults like Liftosaur, including equipment-specific curls', () => {
    const cases: [Pattern, string, string, number][] = [
      // 90 s rest between sets for accessories when building muscle.
      ['biceps', 'Bicep Curl', 'dumbbell', 16],
      ['biceps', 'Hammer Curl', 'dumbbell', 16],
      ['biceps', 'Bicep Curl', 'cable', 10.75],
      ['biceps', 'Bicep Curl', 'barbell', 10.75],
      ['core', 'Russian Twist', 'bodyweight', 12.5],
      ['core', 'Side Plank', 'bodyweight', 7],
    ];
    for (const [pattern, name, equipment, minutes] of cases) {
      const o = PATTERNS[pattern].find((o) => o.name === name && o.equipment === equipment)!;
      expect(minutesFor(prescribe(o, pattern, 'acc', withDefaults({ minutes: 90 })), o.unilateral)).toBe(minutes);
    }
  });
});

describe('matching', () => {
  it('only offers routines for the days and equipment answered', () => {
    for (const setup of setups)
      for (const days of [2, 3, 4, 5, 6]) {
        const ranked = rankTemplates({ setup, days });
        const ok = ranked.filter((m) => !m.excluded);
        expect(ok.length, `${setup} ${days}d`).toBeGreaterThan(0);
        for (const m of ok) {
          expect(m.template.days).toBe(days);
          expect((m.template.requires ?? []).every((g) => SETUP_GEAR[setup].includes(g))).toBe(true);
        }
      }
  });

  it('ranks routines written for the goal and level first', () => {
    expect(rankTemplates({ goal: 'strength', level: 'new', days: 3, setup: 'gym' })[0].template.id).toBe('foundation-3');
    expect(rankTemplates({ goal: 'muscle', level: 'some', days: 4, setup: 'gym' })[0].template.id).toBe('ul-hyp-4');
    expect(rankTemplates({ goal: 'fitness', level: 'new', days: 3, setup: 'bodyweight' })[0].template.id).toBe('calisthenics-3');
    expect(rankTemplates({ goal: 'fitness', days: 3, setup: 'kettlebell' })[0].template.id).toBe('kettlebell-3');
    expect(rankTemplates({ goal: 'muscle', days: 3, setup: 'dumbbells' })[0].template.id).toBe('dumbbell-3');
  });

  it('marks at least the best routine as a strong fit', () => {
    for (const a of everyAnswer()) {
      const ranked = rankTemplates(a);
      expect(isStrongFit(ranked[0], ranked[0].score), JSON.stringify(a)).toBe(true);
    }
  });
});

describe('building routines', () => {
  it('builds every routine for every answer within the rules', () => {
    for (const a of everyAnswer()) {
      for (const t of TEMPLATES) {
        const r = buildRoutine(t, a);
        expect(r.days).toHaveLength(t.days);
        const gear = SETUP_GEAR[a.setup];
        for (const d of r.days) {
          expect(d.exercises.length, `${t.id} ${d.name} ${JSON.stringify(a)}`).toBeGreaterThanOrEqual(2);
          const names = d.exercises.map((e) => fullName(e.option));
          expect(new Set(names).size).toBe(names.length);
          for (const e of d.exercises) expect(e.option.needs.every((g) => gear.includes(g))).toBe(true);
        }
      }
    }
  });

  it('keeps sessions near the time asked for', () => {
    // Hypertrophy routines put weekly volume first (see 'meets weekly volume targets').
    for (const a of everyAnswer()) {
      for (const t of TEMPLATES.filter((t) => !t.hypertrophy)) {
        for (const d of buildRoutine(t, a).days) {
          const actual = d.exercises.reduce((sum, e) => sum + minutesFor(e.rx, e.option.unilateral), 0);
          expect(actual + 5, `${t.id} ${d.name} ${JSON.stringify(a)}`).toBeLessThanOrEqual(a.minutes + 1e-8);
          expect(d.minutes).toBe(Math.round(actual));
          for (const e of d.exercises) {
            expect(e.rx.setCount).toBeGreaterThanOrEqual(e.role === 'main' ? 3 : 2);
            expect(Number(e.rx.sets.split('x')[0])).toBe(e.rx.setCount);
          }
        }
      }
    }
  });

  it('leaves out what the lifter wants to avoid', () => {
    const avoid: Avoid[] = ['barbellSquat', 'floorDeadlift', 'overhead', 'jumping'];
    for (const t of TEMPLATES) {
      const r = buildRoutine(t, { goal: 'both', level: 'seasoned', setup: 'gym', minutes: 90, avoid });
      for (const d of r.days) for (const e of d.exercises) expect(avoid).not.toContain(e.option.avoid);
    }
  });

  it('adds work for focus muscles', () => {
    const t = TEMPLATES.find((x) => x.id === 'ul-hyp-4')!;
    const base = weeklySets(buildRoutine(t, { setup: 'gym', minutes: 90 }));
    const focused = weeklySets(buildRoutine(t, { setup: 'gym', minutes: 90, focus: ['arms', 'glutes'] }));
    expect(focused.arms).toBeGreaterThan(base.arms);
    expect(focused.glutes).toBeGreaterThan(base.glutes);
  });

  it('reduces sets before dropping exercises, including heavy short sessions', () => {
    const t = TEMPLATES.find((t) => t.id === 'foundation-3')!;
    const r = buildRoutine(t, { goal: 'strength', level: 'seasoned', setup: 'gym', minutes: 30 });
    expect(r.days[0].exercises.map((e) => [e.option.name, e.rx.setCount, e.rx.sets])).toEqual([
      ['Squat', 3, '3x3-5'], ['Bench Press', 3, '3x3-5'],
    ]);
    expect(programText(r)).toContain('Squat, Barbell / 3x3-5');
    const roomy = buildRoutine(t, { goal: 'strength', level: 'seasoned', setup: 'gym', minutes: 60 });
    expect(roomy.days[0].exercises).toHaveLength(5);
    expect(roomy.days[0].exercises[0].rx.setCount).toBe(4);
    expect(roomy.days[0].exercises.at(-1)!.rx.setCount).toBe(2);
  });

  it('adds focus work with limited gear, including main-lift-only shoulders', () => {
    const t = TEMPLATES.find((t) => t.id === 'calisthenics-3')!;
    const a: Answers = { setup: 'bodyweight', level: 'some', goal: 'muscle', minutes: 90 };
    const base = weeklySets(buildRoutine(t, a));
    for (const focus of ['chest', 'back', 'shoulders', 'arms', 'legs', 'glutes', 'core'] as Focus[]) {
      const r = buildRoutine(t, { ...a, focus: [focus] });
      expect(weeklySets(r)[focus], focus).toBeGreaterThan(base[focus]);
      for (const d of r.days) {
        expect(d.exercises.reduce((sum, e) => sum + minutesFor(e.rx, e.option.unilateral), 5)).toBeLessThanOrEqual(90);
      }
    }
    const focused = buildRoutine(t, { ...a, focus: ['shoulders'] });
    expect(focused.days[2].exercises.find((e) => e.option.name === 'Pike Push Up')!.rx.setCount).toBe(4);
  });

  it('preserves equipment-specific modalities in larger setups without borrowing missing gear', () => {
    for (const t of TEMPLATES.filter((t) => t.nativeSetup)) {
      const native = t.nativeSetup!;
      for (const setup of setups) {
        const a: Answers = { setup, minutes: 90, focus: ['arms', 'shoulders', 'glutes'] };
        const r = buildRoutine(t, a);
        for (const d of r.days) for (const e of d.exercises) {
          expect(e.option.needs.every((g) => SETUP_GEAR[native].includes(g) && SETUP_GEAR[setup].includes(g))).toBe(true);
        }
        if (SETUP_GEAR[native].every((g) => SETUP_GEAR[setup].includes(g))) {
          expect(r.days).toEqual(buildRoutine(t, { ...a, setup: native }).days);
        }
        expect(r.answers.setup).toBe(setup);
        expect(r.name).toContain(t.name);
      }
    }
  });

  it('uses the units asked for', () => {
    const t = TEMPLATES[0];
    expect(programText(buildRoutine(t, { units: 'kg', setup: 'gym' }))).toMatch(/\d+kg/);
    expect(programText(buildRoutine(t, { units: 'kg', setup: 'gym' }))).not.toMatch(/\d+lb/);
  });
});

describe('Liftoscript', () => {
  it('defines each exercise progression once, and labels clashing prescriptions', () => {
    for (const a of everyAnswer()) {
      for (const t of TEMPLATES.filter((t) => !t.hypertrophy)) {
        const text = programText(buildRoutine(t, a));
        const progressByExercise = new Map<string, string>();
        for (const line of text.split('\n')) {
          if (line.startsWith('#') || line.startsWith('//')) continue;
          const [name, ...rest] = line.split(' / ');
          const progress = rest.find((p) => p.startsWith('progress:'));
          if (!progress) continue;
          expect(progressByExercise.has(name), `${t.id}: ${name} has two progressions`).toBe(false);
          progressByExercise.set(name, progress);
        }
      }
    }
  });

  it('keeps "&" out of names, which Liftosaur shows escaped', () => {
    for (const t of TEMPLATES) {
      expect(t.name).not.toContain('&');
      for (const d of t.week) expect(d.name).not.toContain('&');
    }
  });

  it('writes each line as name / sets / load-and-rest [/ progress]', () => {
    const r = buildRoutine(TEMPLATES.find((t) => t.id === 'fullbody-4')!, { setup: 'gym', goal: 'muscle', level: 'some', minutes: 60 });
    const lines = programText(r).split('\n').filter((l) => !l.startsWith('#') && !l.startsWith('//'));
    for (const l of lines) {
      expect(l).toMatch(/^([a-z0-9]+: )?[A-Z][A-Za-z -]+, [A-Z][A-Za-z ]+ \/ \d+x\d+(-\d+)?( \d+s\|\d+s)?( \/ (\d+(\.\d+)?(lb|kg) )?\d+s)?( \/ progress: .+)?$/);
    }
  });
});

describe('Liftosaur link', () => {
  it('round-trips through Liftosaur\'s encoding', async () => {
    const text = 'Plain ascii and ünïcödé, with a / and = and +';
    expect(await decode(await encode(text))).toBe(text);
  });

  it('carries a v2 planner export with one day per routine day', async () => {
    const r = buildRoutine(TEMPLATES[3], { setup: 'gym' });
    const link = new URL(await liftosaurLink(r));
    expect(link.origin + link.pathname).toBe('https://www.liftosaur.com/program');
    const payload = JSON.parse(await decode(link.searchParams.get('data')!));
    expect(payload).toEqual(exportedProgram(r));
    expect(payload.type).toBe('v2');
    expect(payload.program.vtype).toBe('planner');
    expect(payload.program.weeks[0].days.map((d: { name: string }) => d.name)).toEqual(r.days.map((d) => d.name));
  });
});

describe('RP hypertrophy model', () => {
  const ppl = TEMPLATES.find((t) => t.id === 'ppl-6')!;
  const full: Answers = { goal: 'muscle', level: 'some', days: 6, minutes: 60, setup: 'gym', focus: [], avoid: [], units: 'lb' };

  it('sends every hypertrophy answer path to an RP routine', () => {
    for (const a of everyAnswer()) {
      if (a.goal !== 'muscle') continue;
      for (const m of rankTemplates(a).filter((m) => !m.excluded && m.template.hypertrophy)) {
        const weeks = exportedProgram(buildRoutine(m.template, a)).program.weeks;
        expect(weeks.map((w) => w.name)).toEqual(['Start', 'Accumulation', 'Deload']);
      }
    }
    expect(TEMPLATES.filter((t) => t.hypertrophy).map((t) => t.id).sort()).toEqual(
      ['bodypart-5', 'chestback-6', 'dumbbell-4', 'fullbody-hyp-3', 'glutes-legs-4', 'ppl-3', 'ppl-6', 'ppl-ul-5', 'ul-hyp-4', 'upper-focus-4'],
    );
    expect(exportedProgram(buildRoutine(TEMPLATES.find((t) => t.id === 'foundation-3')!, full)).program.weeks).toHaveLength(1);
  });

  it('rebuilds the reference program for a full gym: same days, exercises and order', () => {
    const r = buildRoutine(ppl, full);
    const source = RP_SOURCE_WEEKS[0].days; // The Start week lists every exercise once per day.
    expect(r.days.map((d) => d.name)).toEqual(source.map((d) => d.name));
    r.days.forEach((d, i) => {
      const order = (l: string) => Number(/\[(\d+)/.exec(l.split(' / ')[0])![1]);
      // The source has one typo'd order index (Bicep Curl, Cable[15]); sorting still puts it last.
      const want = exerciseLines(source[i].exerciseText).sort((a, b) => order(a) - order(b)).map(sourceExercise);
      expect(d.exercises.map((e) => fullName(e.option)), d.name).toEqual(want);
    });
  });

  it('copies the rep ranges, progression types and rating groups of the reference program', () => {
    const r = buildRoutine(ppl, full);
    const ours = new Map(exerciseLines(exportedProgram(r).program.weeks[0].days.map((d) => d.exerciseText).join('\n')).map((l) => [l.split(':')[0], l]));
    const state = (line: string, key: string) => new RegExp(`[(, ]${key}\\+?: ([\\w.]+)`).exec(line)?.[1];
    for (const line of exerciseLines(RP_SOURCE_WEEKS[0].days.map((d) => d.exerciseText).join('\n'))) {
      const label = line.split(':')[0];
      const mine = ours.get(label);
      expect(mine, label).toBeDefined();
      expect(sourceExercise(mine!), label).toBe(sourceExercise(line));
      // The script defaults: linear progression, 5-30 reps.
      expect(state(mine!, 'progressType'), label).toBe(state(line, 'progressType') ?? '1');
      expect(state(mine!, 'targetMinReps'), label).toBe(state(line, 'targetMinReps') ?? '5');
      expect(state(mine!, 'targetMaxReps'), label).toBe(state(line, 'targetMaxReps'));
      // Ratings target the previous session for that muscle; abs (three days a week) tell the direction apart.
      expect(state(mine!, 'rateGroup'), label).toBe(state(line, 'rateGroup'));
      expect(state(mine!, 'numRatingExercises'), label).toBe(state(line, 'numRatingExercises'));
    }
  });

  it('embeds the reference rpHypertrophy script verbatim', () => {
    const text = programText(buildRoutine(ppl, full));
    const source = RP_SOURCE_WEEKS[0].days[5].exerciseText;
    const script = source.slice(source.indexOf('rpHypertrophy[1-3]'));
    expect(rpScript('lb')).toBe(script);
    expect(text).toContain(script);
    expect(text.split('rpHypertrophy[1-3] / used: none').length).toBe(2);
    const kg = rpScript('kg');
    expect(kg.split('\n').filter((l) => !l.trim().startsWith('//')).join('\n')).not.toMatch(/\d(\.\d+)?lb\b/);
    expect(kg.length).toBeGreaterThan(script.length - 20);
  });

  it('progresses unloaded exercises by reps only, except the reference picks in a gym', () => {
    const named = /^day\d\d\w+: (Pull Up|Triceps Dip|Sit Up|Flat Leg Raise|Hanging Knee Raise), Bodyweight\[/;
    let checked = 0;
    for (const t of TEMPLATES.filter((t) => t.hypertrophy)) {
      for (const setup of setups) {
        for (const units of ['lb', 'kg'] as const) {
          const r = buildRoutine(t, { ...full, days: t.days, setup, units });
          const lines = exerciseLines(exportedProgram(r).program.weeks[0].days.map((d) => d.exerciseText).join('\n'));
          for (const l of lines) {
            const step = units === 'kg' ? '2.5kg' : '5lb';
            if (!new RegExp(` / 0${units} \\d+s`).test(l)) {
              expect(l, l).toContain(`increment: ${step}`);
              continue;
            }
            checked++;
            if (setup === 'gym' && t.id === 'ppl-6' && named.test(l)) {
              expect(l, l).toContain(`increment: ${step}`);
            } else {
              expect(l, l).toContain(`increment: 0${units}`);
              expect(l, l).toContain('progressType: 2');
              expect(l, l).toContain('targetMaxReps: 30');
            }
          }
        }
      }
    }
    expect(checked).toBeGreaterThan(0);
    // At home, the 6-day program's pull-ups add reps rather than weight.
    const home = programText(buildRoutine(ppl, { ...full, setup: 'homeBarbell' }));
    expect(home).toMatch(/Pull Up, Bodyweight\[\d+\].*increment: 0lb/);
    // In a gym they keep the reference program's 5 lb steps (weighted pull-ups and dips).
    const gym = programText(buildRoutine(ppl, full));
    expect(gym).toMatch(/Pull Up, Bodyweight\[\d+\].*increment: 5lb/);
    expect(gym).toMatch(/Triceps Dip, Bodyweight\[\d+\].*increment: 5lb/);
  });

  it('labels, tags and rates every exercise by day and muscle', () => {
    for (const t of TEMPLATES.filter((t) => t.hypertrophy)) {
      for (const setup of setups) {
        const r = buildRoutine(t, { ...full, days: t.days, setup, focus: ['arms'] });
        const planned = plan(r);
        const labels = planned.flat().map((p) => p.label);
        expect(new Set(labels).size, t.id).toBe(labels.length);
        planned.forEach((day, di) => {
          for (const p of day) {
            expect(p.label).toMatch(new RegExp(`^day${String(di + 1).padStart(2, '0')}[A-Z][a-z]+\\d\\d$`));
            if (!p.rating) continue;
            const target = Math.floor(p.rating.group / 100) - 1;
            const muscle = rpMuscle(p.e);
            expect(planned[target].filter((q) => rpMuscle(q.e) === muscle)).toHaveLength(p.rating.count);
          }
          // A rating goes to the closest earlier session for that muscle, wrapping to last week.
          for (const p of day.filter((q) => q.rating)) {
            const n = planned.length;
            const muscle = rpMuscle(p.e);
            const back = [...Array(n).keys()].map((s) => (di - s - 1 + n) % n).find((ti) => planned[ti].some((q) => rpMuscle(q.e) === muscle))!;
            expect(Math.floor(p.rating!.group / 100) - 1, `${t.id} ${p.label}`).toBe(back);
          }
          // Every muscle trained on a day hands out a rating exactly once.
          const muscles = new Set(day.map((p) => rpMuscle(p.e)));
          expect(day.filter((p) => p.rating)).toHaveLength(muscles.size);
        });
        const weeks = exportedProgram(r).program.weeks;
        for (const w of weeks) for (const d of w.days) {
          for (const l of exerciseLines(d.exerciseText)) expect(l, l).toContain(' / ...rpHypertrophy / ');
        }
        for (const l of weeks[2].days.flatMap((d) => exerciseLines(d.exerciseText))) expect(l).toMatch(/ @3$/);
        expect(weeks[0].days.flatMap((d) => exerciseLines(d.exerciseText)).every((l) => / \/ progress: custom\(.*\) \{ \.\.\.rpHypertrophy \}$/.test(l))).toBe(true);
        expect(weeks[1].days.flatMap((d) => exerciseLines(d.exerciseText)).some((l) => l.includes('progress:'))).toBe(false);
      }
    }
  });

  it('falls back by movement pattern when the gear or answers rule out a pick', () => {
    const r = buildRoutine(ppl, { ...full, setup: 'dumbbells', level: 'new', avoid: ['barbellSquat', 'overhead'] });
    const names = r.days.flatMap((d) => d.exercises.map((e) => fullName(e.option)));
    expect(names).not.toContain('Squat, Barbell');
    expect(names).not.toContain('Shoulder Press, Dumbbell');
    expect(names).not.toContain('Pull Up, Bodyweight');
    for (const e of r.days.flatMap((d) => d.exercises)) expect(e.option.needs.every((g) => SETUP_GEAR.dumbbells.includes(g))).toBe(true);
    for (const d of r.days) expect(d.exercises.length).toBeGreaterThanOrEqual(2);
  });

  it('raises weekly volume for focus muscles', () => {
    const base = muscleSets(buildRoutine(ppl, full).days);
    const focused = buildRoutine(ppl, { ...full, focus: ['arms'] });
    const sets = muscleSets(focused.days);
    for (const m of ['Biceps', 'Triceps'] as const) expect(sets[m]!, m).toBeGreaterThanOrEqual(Math.max(base[m]!, 10 + 4));
    expect(sets.Chest).toBe(base.Chest);
    // Sets added to an exercise show up in the exported program's week 1.
    const most = plan(focused).flat().sort((a, b) => b.e.rx.setCount - a.e.rx.setCount)[0];
    const n = most.e.rx.setCount;
    expect(n).toBeGreaterThan(RP_START_SETS);
    expect(programText(focused)).toContain(`${most.label}: ${fullName(most.e.option)}[${most.order}] / ...rpHypertrophy / 1+x${most.e.rp!.lo}-${most.e.rp!.hi}, ${n - 1}+x5-${most.e.rp!.hi}`);
    expect(programText(focused)).toContain(`startNumSets: ${n}, numSets: ${n}`);
  });

  it('meets weekly volume targets without crowding one session', () => {
    for (const t of TEMPLATES.filter((t) => t.hypertrophy)) {
      for (const setup of setups) {
        for (const level of ['new', 'some', 'seasoned'] as const) {
          for (const focus of [[], ['arms'], ['legs', 'glutes']] as Focus[][]) {
            const r = buildRoutine(t, { ...full, days: t.days, setup, level, focus });
            const targets = weeklyTargets(r.days, level, focus, t.emphasis);
            const week = muscleSets(r.days);
            const where = `${t.id} ${setup} ${level} ${focus.join()}`;
            for (const d of r.days) {
              for (const e of d.exercises) {
                expect(e.rx.setCount, where).toBeGreaterThanOrEqual(RP_START_SETS);
                expect(e.rx.setCount, where).toBeLessThanOrEqual(capFor(e));
                // Heavy main lifts and core work start a block at four sets at most.
                if (e.role === 'main' || e.role === 'core') expect(e.rx.setCount, where).toBeLessThanOrEqual(4);
                expect(Number(e.rx.sets.split('x')[0])).toBe(e.rx.setCount);
              }
              const actual = d.exercises.reduce((sum, e) => sum + minutesFor(e.rx, e.option.unilateral), 0);
              expect(d.minutes).toBe(Math.round(actual));
            }
            for (const [m, target] of Object.entries(targets) as [RpMuscle, number][]) {
              // Short only where every exercise for the muscle is full or its sessions are at the cap.
              if ((week[m] ?? 0) >= target) continue;
              for (const d of r.days) {
                const own = d.exercises.filter((e) => rpMuscle(e) === m);
                const session = (x: RpMuscle) => d.exercises.reduce((s, e) => s + (contribution(e)[x] ?? 0) * e.rx.setCount, 0);
                // A set counts toward the muscles that assist too, so any of them can be the one at the cap.
                const full = (e: (typeof own)[number]) =>
                  e.rx.setCount === capFor(e) || (Object.entries(contribution(e)) as [RpMuscle, number][]).some(([x, w]) => session(x) + w > SESSION_CAP);
                for (const e of own) expect(full(e), `${where} ${m}`).toBe(true);
              }
            }
          }
        }
      }
    }
    // A typical lifter gets about ten sets a week for every major muscle.
    const week = muscleSets(buildRoutine(TEMPLATES.find((t) => t.id === 'ul-hyp-4')!, { ...full, days: 4 }).days);
    for (const m of ['Chest', 'Back', 'Delts', 'Quads', 'Hamstrings', 'Biceps', 'Triceps'] as const) expect(week[m]!, m).toBeGreaterThanOrEqual(10);
  });

  it('never says a hypertrophy routine fits the time while warning that it runs over', () => {
    for (const t of TEMPLATES.filter((t) => t.hypertrophy)) {
      for (const minutes of [30, 45, 60, 75, 90]) {
        for (const level of ['new', 'some', 'seasoned'] as const) {
          const a: Answers = { ...full, days: t.days, minutes, level };
          const fits = scoreTemplate(t, a).reasons.some((x) => x.startsWith('Fits a'));
          expect(fits, `${t.id} ${minutes} ${level}`).toBe(overTime(buildRoutine(t, a), minutes) <= 0);
        }
      }
    }
  });

  it('estimates longer sessions late in a hypertrophy block', () => {
    const r = buildRoutine(TEMPLATES.find((t) => t.id === 'fullbody-hyp-3')!, { ...full, days: 3, minutes: 45 });
    expect(lateBlockMinutes(r)).toBeGreaterThan(sessionMinutes(r));
    expect(sessionMinutes(r)).toBeGreaterThan(45);
  });
});
