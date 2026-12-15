/**
 * The RP hypertrophy model, taken from "RP Hypertrophy v4 Template: 6-Day PPL"
 * (https://www.liftosaur.com/p/dfcce6f1). Every hypertrophy routine is written
 * the way that program is:
 *
 * - three weeks: Start, Accumulation (repeated by hand to set the mesocycle
 *   length) and Deload;
 * - every exercise reuses the `rpHypertrophy` Liftoscript, which corrects week 1
 *   weights from the first set, walks RPE from 7 to 10, handles down sets and
 *   writes the deload from the last good week;
 * - each exercise is labelled and tagged by day and muscle group, and the last
 *   exercise for a muscle on a day asks for a rating (-2 to 2) that adds or
 *   removes sets in the previous session that trained that muscle.
 *
 * The two .liftoscript files are copied verbatim from that program.
 */
import { fullName } from './exercises';
import type { BuiltExercise, Routine } from './engine';
import type { Pattern, Units } from './types';
import RP_SCRIPT from './rp/rpHypertrophy.liftoscript?raw';
import MUSCLE_GROUPS from './rp/muscleGroups.liftoscript?raw';

export const RP_SOURCE_URL = 'https://www.liftosaur.com/p/dfcce6f1';

/** The program's muscle group IDs, used in labels, tags and rating groups. */
export const RP_MUSCLES = {
  Chest: 1,
  Delts: 2,
  Traps: 3,
  Triceps: 4,
  Back: 5,
  Biceps: 6,
  Abs: 7,
  Quads: 8,
  Glutes: 9,
  Hamstrings: 10,
  Calves: 11,
} as const;
export type RpMuscle = keyof typeof RP_MUSCLES;

/** The program files rear-delt work (face pulls, reverse flyes) under Back. */
const PATTERN_MUSCLE: Record<Pattern, RpMuscle> = {
  hpush: 'Chest',
  ipush: 'Chest',
  chestIso: 'Chest',
  vpush: 'Delts',
  lateral: 'Delts',
  rear: 'Back',
  hpull: 'Back',
  vpull: 'Back',
  triceps: 'Triceps',
  biceps: 'Biceps',
  core: 'Abs',
  cond: 'Abs',
  squat: 'Quads',
  quad: 'Quads',
  single: 'Quads',
  glute: 'Glutes',
  hinge: 'Hamstrings',
  hingeAcc: 'Hamstrings',
  ham: 'Hamstrings',
  calf: 'Calves',
};

export const rpMuscle = (e: BuiltExercise): RpMuscle => PATTERN_MUSCLE[e.pattern];

/** The program's RPE for deload sets, and its default deload ratios. */
const RPE_RECOVERY = 3;
const DELOAD_WEIGHT = 0.85;
const DELOAD_SETS = 0.67;

export const RP_WEEKS = [
  { name: 'Start' },
  { name: 'Accumulation', description: 'Manually repeat this week as many times as necessary to create desired mesocycle length' },
  { name: 'Deload' },
] as const;

const HEADER = [
  '// fckn workout, built on the RP Hypertrophy v4 model.',
  '// Week 1 starts each muscle at about 8-12 hard sets a week, by experience; your ratings take it from there.',
  '// Starting weights are a best guess: week 1 corrects them from your first set.',
  '// Repeat the Accumulation week until you stall or feel run down, then take the Deload.',
  '// When asked for a rating (-2 to 2), rate pump, soreness and recovery: it changes the sets',
  '// of the previous session that trained that muscle.',
].join('\n');

/** The `rpHypertrophy` script, with its weight literals in the lifter's units. */
export function rpScript(units: Units): string {
  const text = RP_SCRIPT.trimEnd();
  if (units === 'lb') return text;
  return text.replace('/ 5lb @7 /', '/ 2.5kg @7 /').replace(/\b0lb\b/g, '0kg');
}

export const rpMuscleGroups = (): string => MUSCLE_GROUPS.trimEnd();

const pad = (n: number) => String(n).padStart(2, '0');
const roundTo = (n: number, step: number) => Math.round(n / step) * step;

interface Planned {
  e: BuiltExercise;
  label: string;
  order: number;
  tag: number;
  rating?: { group: number; count: number };
}

/** Labels, tags and rating targets for every exercise, day by day. */
export function plan(r: Routine): Planned[][] {
  const muscles = r.days.map((d) => d.exercises.map(rpMuscle));
  return r.days.map((d, di) => {
    const seen = new Map<RpMuscle, number>();
    return d.exercises.map((e, ei) => {
      const m = muscles[di][ei];
      const index = seen.get(m) ?? 0;
      seen.set(m, index + 1);
      const day = di + 1;
      const planned: Planned = {
        e,
        label: `day${pad(day)}${m}${pad(index)}`,
        order: ei + 1,
        tag: day * 10000 + RP_MUSCLES[m] * 100 + index,
      };
      // The day's last exercise for a muscle rates the previous session that
      // trained it (last week's, if this is the muscle's first day), as the
      // reference program does: recovery today says how that volume went.
      if (muscles[di].lastIndexOf(m) === ei) {
        const n = r.days.length;
        for (let step = 1; step <= n; step++) {
          const ti = (di - step + n) % n;
          const count = muscles[ti].filter((x) => x === m).length;
          if (!count) continue;
          planned.rating = { group: (ti + 1) * 100 + RP_MUSCLES[m], count };
          break;
        }
      }
      return planned;
    });
  });
}

function load(e: BuiltExercise, units: Units, ratio = 1): string {
  if (!e.rx.weight) return `0${units}`;
  const step = units === 'kg' ? 1.25 : 2.5;
  return `${ratio === 1 ? e.rx.weight.value : roundTo(e.rx.weight.value * ratio, step)}${units}`;
}

/** The first set in the target range, the rest at five reps or more, as the program writes them. */
function startSets(e: BuiltExercise): string {
  const { lo, hi } = e.rp!;
  const n = e.rx.setCount;
  return n > 1 ? `1+x${lo}-${hi}, ${n - 1}+x5-${hi}` : `1+x${lo}-${hi}`;
}

function warmup(p: Planned): string | null {
  if (!p.e.rx.weight) return null;
  if (p.e.role === 'main') return '1x10 50%, 1x6 75%, 1x2 103%';
  if (p.e.role === 'second') return '1x4 75%';
  return null;
}

function progress(p: Planned, units: Units): string {
  const { rp, rx } = p.e;
  const state = [
    // Unloaded stand-ins can't take added weight: with no increment the script keeps adding reps.
    `increment: ${rp!.repsOnly ? `0${units}` : units === 'kg' ? '2.5kg' : '5lb'}`,
    `progressType: ${rp!.by === 'weight' ? 1 : 2}`,
    `targetMinReps: ${rp!.lo}`,
    `targetMaxReps: ${rp!.hi}`,
    `startNumSets: ${rx.setCount}`,
    `numSets: ${rx.setCount}`,
  ];
  if (p.rating) state.push('rating+: 0', `rateGroup: ${p.rating.group}`, `numRatingExercises: ${p.rating.count}`);
  return `custom(${state.join(', ')}) { ...rpHypertrophy }`;
}

function line(p: Planned, week: number, units: Units): string {
  const { e } = p;
  const head = `${p.label}: ${fullName(e.option)}[${p.order}] / ...rpHypertrophy`;
  if (week === 0) {
    const parts = [head, startSets(e), `${load(e, units)} ${e.rx.rest}s`];
    const w = warmup(p);
    if (w) parts.push(`warmup: ${w}`);
    parts.push(`id: tags(${p.tag})`, `progress: ${progress(p, units)}`);
    return parts.join(' / ');
  }
  if (week === 1) return [head, startSets(e), `${load(e, units)} ${e.rx.rest}s`].join(' / ');
  const sets = Math.max(1, Math.floor(e.rx.setCount * DELOAD_SETS));
  return [head, `${sets}+x${e.rp!.lo}-${e.rp!.lo}`, `${load(e, units, DELOAD_WEIGHT)} @${RPE_RECOVERY}`].join(' / ');
}

/** The routine as the RP program's three weeks of Liftoscript. */
export function rpWeeks(r: Routine) {
  const units = r.answers.units;
  const planned = plan(r);
  return RP_WEEKS.map((week, wi) => ({
    ...week,
    days: r.days.map((d, di) => {
      const lines = planned[di].map((p) => line(p, wi, units));
      if (wi === 0 && di === 0) lines.unshift(HEADER);
      if (wi === 0 && di === r.days.length - 1) lines.push('', rpMuscleGroups(), rpScript(units));
      return { name: d.name, exerciseText: lines.join('\n') };
    }),
  }));
}
