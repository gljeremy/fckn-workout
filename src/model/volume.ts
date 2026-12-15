/**
 * Weekly volume for hypertrophy routines, set from the research summarised in
 * docs/hypertrophy-evidence.md:
 *
 * - Weekly hard sets per muscle are the main driver of growth, with
 *   diminishing returns (Pelland et al. 2025). Sets are counted fractionally:
 *   a set counts 1 for the muscle it targets and 0.5 for muscles that assist.
 * - Growth per session flattens past about 11 fractional sets for a muscle
 *   (Remmert et al. 2025), so a session's sets for one muscle are capped there
 *   and the rest goes on other days.
 *
 * Targets are where week 1 starts; the RP script's ratings add sets from there.
 */
import type { BuiltDay, BuiltExercise } from './engine';
import { RP_MUSCLES, rpMuscle, type RpMuscle } from './rp';
import type { Focus, Level, Pattern } from './types';

/** Muscles that assist a pattern, counted as half a set each. */
const ASSIST: Partial<Record<Pattern, RpMuscle[]>> = {
  hpush: ['Triceps'],
  ipush: ['Triceps'],
  vpush: ['Triceps'],
  hpull: ['Biceps'],
  vpull: ['Biceps'],
  squat: ['Glutes'],
  single: ['Glutes'],
  quad: ['Glutes'],
  hinge: ['Glutes'],
  hingeAcc: ['Glutes'],
};

/** Fractional sets per set of this exercise, by muscle. */
export function contribution(e: BuiltExercise): Partial<Record<RpMuscle, number>> {
  const out: Partial<Record<RpMuscle, number>> = { [rpMuscle(e)]: 1 };
  for (const m of ASSIST[e.pattern] ?? []) out[m] = (out[m] ?? 0) + 0.5;
  return out;
}

/** Fractional sets a week for each muscle. */
export function muscleSets(days: BuiltDay[]): Partial<Record<RpMuscle, number>> {
  const out: Partial<Record<RpMuscle, number>> = {};
  for (const d of days) {
    for (const e of d.exercises) {
      for (const [m, w] of Object.entries(contribution(e)) as [RpMuscle, number][]) out[m] = (out[m] ?? 0) + w * e.rx.setCount;
    }
  }
  return out;
}

/** Start-of-block fractional sets a week for a muscle trained as a priority. */
const BASE: Record<Level, number> = { new: 8, some: 10, seasoned: 12 };
/** Extra weekly sets for muscles the lifter picked to bring up. */
const FOCUS_BONUS = 4;
/** Smaller muscles that get plenty from the rest of the week, and muscles a routine only maintains. */
const MINOR: RpMuscle[] = ['Calves', 'Abs', 'Traps'];
const MAINTAIN = 0.6;
/** Growth per session flattens past about this many fractional sets for one muscle. */
export const SESSION_CAP = 11;
/**
 * Most sets one exercise starts a block with; more goes to the muscle's other
 * exercises. A judgment call, not a research figure: heavy main lifts and core
 * work stop at 4, secondary compounds at 5, and light isolation work, which
 * recovers fastest, at 6. Ratings grow them from there as RPE climbs to 10.
 */
const CAP: Record<BuiltExercise['role'], number> = { main: 4, core: 4, second: 5, acc: 6, cond: 4 };
export const capFor = (e: BuiltExercise) => CAP[e.role];

export const FOCUS_MUSCLES: Record<Focus, RpMuscle[]> = {
  chest: ['Chest'],
  back: ['Back'],
  shoulders: ['Delts'],
  arms: ['Biceps', 'Triceps'],
  legs: ['Quads', 'Hamstrings', 'Calves'],
  glutes: ['Glutes'],
  core: ['Abs'],
};

/** Weekly start targets for the muscles a routine trains directly. */
export function weeklyTargets(days: BuiltDay[], level: Level, focus: Focus[], emphasis?: Focus[]): Partial<Record<RpMuscle, number>> {
  const picked = new Set(focus.flatMap((f) => FOCUS_MUSCLES[f]));
  const stressed = new Set((emphasis ?? []).flatMap((f) => FOCUS_MUSCLES[f]));
  const trained = new Set(days.flatMap((d) => d.exercises.map(rpMuscle)));
  const out: Partial<Record<RpMuscle, number>> = {};
  for (const m of trained) {
    let target = BASE[level];
    // A routine built around some muscles keeps the others at maintenance.
    if (MINOR.includes(m) || (emphasis && !stressed.has(m))) target = Math.round(target * MAINTAIN);
    if (picked.has(m)) target += FOCUS_BONUS;
    out[m] = target;
  }
  return out;
}

/**
 * Adds sets, one at a time, to the muscle furthest below its target: on that
 * muscle's exercise with the fewest sets, in a session with room under the
 * per-session cap. Stops when every target is met or nothing has room.
 */
export function balanceVolume(days: BuiltDay[], targets: Partial<Record<RpMuscle, number>>): void {
  const sessionSets = (d: BuiltDay, m: RpMuscle) => d.exercises.reduce((s, e) => s + (contribution(e)[m] ?? 0) * e.rx.setCount, 0);
  const weight = (e: BuiltExercise) => e.rx.setCount + (e.role === 'main' ? 1 : 0);
  const daySets = (d: BuiltDay) => d.exercises.reduce((s, e) => s + e.rx.setCount, 0);
  const blocked = new Set<RpMuscle>();
  for (let guard = 0; guard < 500; guard++) {
    const week = muscleSets(days);
    const short = (Object.keys(targets) as RpMuscle[])
      .filter((m) => !blocked.has(m) && (week[m] ?? 0) < targets[m]!)
      .sort((a, b) => targets[b]! - (week[b] ?? 0) - (targets[a]! - (week[a] ?? 0)) || RP_MUSCLES[a] - RP_MUSCLES[b]);
    const m = short[0];
    if (!m) return;
    const choices = days
      .flatMap((d) => d.exercises.filter((e) => rpMuscle(e) === m).map((e) => ({ d, e })))
      .filter(({ d, e }) => e.rx.setCount < capFor(e) && Object.entries(contribution(e)).every(([x, w]) => sessionSets(d, x as RpMuscle) + w! <= SESSION_CAP))
      // Fewest sets first (a heavy main lift counts one extra, so lighter work fills
      // up first), then the lighter day, so sessions stay even.
      .sort((x, y) => weight(x.e) - weight(y.e) || daySets(x.d) - daySets(y.d) || sessionSets(x.d, m) - sessionSets(y.d, m));
    if (!choices.length) {
      blocked.add(m);
      continue;
    }
    const { e } = choices[0];
    e.rx.setCount++;
    e.rx.sets = `${e.rx.setCount}x${e.rx.sets.split('x')[1]}`;
  }
}
