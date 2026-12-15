import { bar, option, type Equipment } from './exercises';
import type { DayKind, Focus, Gear, Goal, Level, Pattern, Role, RpSpec, Setup, Slot, TemplateDay } from './types';

export interface Template {
  id: string;
  name: string;
  tagline: string;
  split: string;
  days: number;
  /** How well it serves each goal, 0–1. */
  goals: Record<Goal, number>;
  levels: Record<Level, number>;
  /** How well it suits each equipment setup, 0–1; 0 rules it out. */
  setups: Record<Setup, number>;
  /** Gear it can't do without. */
  requires?: Gear[];
  nativeSetup?: Setup;
  /**
   * Runs on the RP Hypertrophy v4 model (src/model/rp.ts): mesocycles of a start
   * week, repeatable accumulation weeks and a deload, with sets adjusted by
   * in-workout ratings.
   */
  hypertrophy?: boolean;
  /** Muscles it gives extra work to. */
  emphasis?: Focus[];
  /**
   * Session length it's written for, in minutes. For hypertrophy routines, the
   * week 1 length from new to seasoned lifters once weekly volume targets are met
   * (sessions grow from there as ratings add sets).
   */
  minutes: [number, number];
  /** Progression in a sentence, for the details panel. */
  progression: string;
  week: TemplateDay[];
}

const s = (pattern: Pattern, role: Role, prio: number): Slot => ({ pattern, role, prio });
/**
 * A slot that asks for one exercise by name, falling back to the pattern when
 * the lifter's gear or answers rule it out.
 */
const x = (
  pattern: Pattern,
  role: Role,
  prio: number,
  [name, equipment, lb, muscle, extra]: [string, Equipment, number, Focus, Parameters<typeof option>[4]?],
  rp: [number, number, RpSpec['by']],
): Slot => ({ pattern, role, prio, pick: option(name, equipment, lb, muscle, extra), rp: { lo: rp[0], hi: rp[1], by: rp[2] } });
const day = (name: string, kind: DayKind, ...slots: Slot[]): TemplateDay => ({ name, kind, slots });

const anyGear: Record<Setup, number> = { gym: 1, homeBarbell: 0.9, dumbbells: 0.75, kettlebell: 0.55, bodyweight: 0.5 };
const barbellGear: Record<Setup, number> = { gym: 1, homeBarbell: 1, dumbbells: 0, kettlebell: 0, bodyweight: 0 };
const gymGear: Record<Setup, number> = { gym: 1, homeBarbell: 0.75, dumbbells: 0.6, kettlebell: 0.4, bodyweight: 0.35 };

const LP = 'Add weight every session you hit all your reps; new lifters move fast this way.';
const DP = 'Work up through the rep range, then add weight and start again at the bottom.';
const MIX = 'Heavy lifts add weight when you hit the top of a low rep range; the rest work up a higher range.';
const REPS = 'Add a rep each time you hit them all; switch to a harder version when it gets easy.';
const RP =
  'Mesocycles: a start week, accumulation weeks you repeat as reps in reserve fall from 3 to 0 and your ratings add sets, then a deload.';

export const TEMPLATES: Template[] = [
  {
    id: 'foundation-3',
    name: 'Foundation Full Body',
    tagline: 'Three big lifts a day, a little more weight each time.',
    split: 'Full body, A/B',
    days: 3,
    goals: { strength: 1, both: 0.85, fitness: 0.75, muscle: 0.6 },
    levels: { new: 1, some: 0.55, seasoned: 0.2 },
    setups: anyGear,
    minutes: [40, 60],
    progression: LP,
    week: [
      day('Day A', 'full', s('squat', 'main', 10), s('hpush', 'main', 9), s('hpull', 'main', 8), s('core', 'core', 3), s('biceps', 'acc', 2)),
      day('Day B', 'full', s('squat', 'main', 10), s('vpush', 'main', 9), s('hinge', 'main', 8), s('vpull', 'second', 5), s('core', 'core', 3)),
      day('Day A2', 'full', s('squat', 'main', 10), s('hpush', 'main', 9), s('hpull', 'main', 8), s('rear', 'acc', 3), s('triceps', 'acc', 2)),
    ],
  },
  {
    id: 'fullbody-hyp-3',
    hypertrophy: true,
    name: 'Full Body Builder',
    tagline: 'Every muscle three times a week, with room for the small ones.',
    split: 'Full body ×3',
    days: 3,
    goals: { muscle: 1, both: 0.8, fitness: 0.75, strength: 0.55 },
    levels: { new: 0.75, some: 1, seasoned: 0.7 },
    setups: anyGear,
    minutes: [80, 115],
    progression: RP,
    week: [
      day('Full Body 1', 'full', s('squat', 'main', 10), s('hpush', 'main', 9), s('hpull', 'second', 8), s('ham', 'acc', 5), s('lateral', 'acc', 4), s('biceps', 'acc', 3), s('calf', 'acc', 1)),
      day('Full Body 2', 'full', s('hinge', 'main', 10), s('vpush', 'main', 9), s('vpull', 'second', 8), s('single', 'acc', 5), s('chestIso', 'acc', 4), s('triceps', 'acc', 3), s('core', 'core', 2)),
      day('Full Body 3', 'full', s('single', 'second', 9), s('ipush', 'main', 10), s('hpull', 'second', 8), s('glute', 'acc', 5), s('rear', 'acc', 4), s('biceps', 'acc', 3), s('triceps', 'acc', 2)),
    ],
  },
  {
    id: 'minimal-2',
    name: 'Twice-a-Week Full Body',
    tagline: 'Two sessions that hit everything. Built for busy weeks.',
    split: 'Full body ×2',
    days: 2,
    goals: { fitness: 1, muscle: 0.8, strength: 0.8, both: 0.85 },
    levels: { new: 0.9, some: 0.85, seasoned: 0.6 },
    setups: anyGear,
    minutes: [45, 75],
    progression: DP,
    week: [
      day('Day 1', 'full', s('squat', 'main', 10), s('hpush', 'main', 9), s('hpull', 'main', 8), s('hingeAcc', 'second', 6), s('lateral', 'acc', 3), s('core', 'core', 4), s('biceps', 'acc', 2)),
      day('Day 2', 'full', s('hinge', 'main', 10), s('vpush', 'main', 9), s('vpull', 'main', 8), s('single', 'second', 6), s('chestIso', 'acc', 3), s('core', 'core', 4), s('triceps', 'acc', 2)),
    ],
  },
  {
    id: 'ul-strength-4',
    name: 'Upper / Lower Strength',
    tagline: 'Heavy upper and lower days, twice each, with the basics around them.',
    split: 'Upper / lower',
    days: 4,
    goals: { strength: 1, both: 0.85, muscle: 0.6, fitness: 0.5 },
    levels: { new: 0.55, some: 1, seasoned: 0.9 },
    setups: anyGear,
    minutes: [55, 75],
    progression: MIX,
    week: [
      day('Upper 1', 'upper', s('hpush', 'main', 10), s('hpull', 'main', 9), s('vpush', 'second', 7), s('vpull', 'second', 6), s('triceps', 'acc', 3), s('biceps', 'acc', 2)),
      day('Lower 1', 'lower', s('squat', 'main', 10), s('hingeAcc', 'second', 8), s('single', 'acc', 5), s('calf', 'acc', 2), s('core', 'core', 3)),
      day('Upper 2', 'upper', s('vpush', 'main', 10), s('vpull', 'main', 9), s('ipush', 'second', 7), s('hpull', 'second', 6), s('rear', 'acc', 3), s('lateral', 'acc', 2)),
      day('Lower 2', 'lower', s('hinge', 'main', 10), s('squat', 'second', 8), s('ham', 'acc', 5), s('glute', 'acc', 3), s('core', 'core', 3)),
    ],
  },
  {
    id: 'ul-hyp-4',
    hypertrophy: true,
    name: 'Upper / Lower Hypertrophy',
    tagline: 'Each muscle twice a week, in the rep ranges that build size.',
    split: 'Upper / lower',
    days: 4,
    goals: { muscle: 1, both: 0.8, fitness: 0.65, strength: 0.55 },
    levels: { new: 0.65, some: 1, seasoned: 0.9 },
    setups: anyGear,
    minutes: [60, 85],
    progression: RP,
    week: [
      day('Upper A', 'upper', s('hpush', 'main', 10), s('hpull', 'main', 9), s('ipush', 'second', 7), s('vpull', 'second', 7), s('lateral', 'acc', 5), s('biceps', 'acc', 3), s('triceps', 'acc', 3)),
      day('Lower A', 'lower', s('squat', 'main', 10), s('hingeAcc', 'second', 8), s('quad', 'acc', 5), s('ham', 'acc', 5), s('calf', 'acc', 2), s('core', 'core', 3)),
      day('Upper B', 'upper', s('vpush', 'main', 10), s('vpull', 'main', 9), s('hpush', 'second', 7), s('hpull', 'second', 7), s('rear', 'acc', 5), s('chestIso', 'acc', 4), s('biceps', 'acc', 3)),
      day('Lower B', 'lower', s('hinge', 'main', 10), s('single', 'second', 8), s('glute', 'acc', 6), s('quad', 'acc', 4), s('calf', 'acc', 2), s('core', 'core', 3)),
    ],
  },
  {
    id: 'powerbuilding-4',
    name: 'Powerbuilding Four',
    tagline: 'Strong on the big lifts, built everywhere else.',
    split: 'Upper / lower, heavy + volume',
    days: 4,
    goals: { both: 1, strength: 0.85, muscle: 0.8, fitness: 0.45 },
    levels: { new: 0.3, some: 0.9, seasoned: 1 },
    setups: barbellGear,
    requires: ['barbell'],
    minutes: [60, 90],
    progression: MIX,
    week: [
      day('Heavy Upper', 'upper', s('hpush', 'main', 10), s('hpull', 'main', 9), s('vpush', 'second', 7), s('vpull', 'second', 6), s('triceps', 'acc', 3), s('lateral', 'acc', 2)),
      day('Heavy Lower', 'lower', s('squat', 'main', 10), s('hinge', 'second', 8), s('single', 'acc', 5), s('core', 'core', 3)),
      day('Volume Upper', 'upper', s('ipush', 'second', 9), s('hpull', 'second', 9), s('chestIso', 'acc', 6), s('vpull', 'second', 7), s('lateral', 'acc', 5), s('biceps', 'acc', 4), s('triceps', 'acc', 3)),
      day('Volume Lower', 'lower', s('hingeAcc', 'second', 9), s('quad', 'acc', 7), s('ham', 'acc', 6), s('glute', 'acc', 5), s('calf', 'acc', 3), s('core', 'core', 3)),
    ],
  },
  {
    id: 'ppl-3',
    hypertrophy: true,
    name: 'Push Pull Legs',
    tagline: 'One push, one pull and one leg day. Simple and focused.',
    split: 'Push / pull / legs',
    days: 3,
    goals: { muscle: 0.9, both: 0.65, fitness: 0.6, strength: 0.55 },
    levels: { new: 0.8, some: 0.9, seasoned: 0.5 },
    setups: anyGear,
    minutes: [80, 100],
    progression: RP,
    week: [
      day('Push', 'push', s('hpush', 'main', 10), s('vpush', 'second', 8), s('ipush', 'second', 6), s('lateral', 'acc', 5), s('triceps', 'acc', 4), s('chestIso', 'acc', 2)),
      day('Pull', 'pull', s('vpull', 'main', 10), s('hpull', 'main', 9), s('rear', 'acc', 6), s('biceps', 'acc', 5), s('hingeAcc', 'second', 4), s('core', 'core', 2)),
      day('Legs', 'legs', s('squat', 'main', 10), s('hingeAcc', 'second', 9), s('single', 'acc', 6), s('ham', 'acc', 5), s('calf', 'acc', 3), s('core', 'core', 3)),
    ],
  },
  {
    // Built from RP Hypertrophy v4 Template, 6-Day PPL
    // (https://www.liftosaur.com/p/dfcce6f1): same days, exercises, order, rep
    // ranges and progression types; other gear falls back by movement pattern.
    // Unlike RP's two sets everywhere, week 1 volume comes from weekly targets
    // per muscle (src/model/volume.ts).
    id: 'ppl-6',
    hypertrophy: true,
    name: 'Push Pull Legs ×2',
    tagline: 'Six days, every muscle twice. Volume climbs with your feedback, then a deload.',
    split: 'Push / pull / legs ×2',
    days: 6,
    goals: { muscle: 1, both: 0.75, strength: 0.55, fitness: 0.5 },
    levels: { new: 0.3, some: 0.9, seasoned: 1 },
    setups: gymGear,
    minutes: [50, 65],
    progression: RP,
    week: [
      day('Push A', 'push',
        x('ipush', 'main', 10, ['Incline Bench Press', 'dumbbell', 20, 'chest', { compound: true }], [5, 10, 'weight']),
        x('chestIso', 'acc', 7, ['Chest Fly', 'leverageMachine', 50, 'chest'], [8, 12, 'reps']),
        x('vpush', 'second', 8, ['Shoulder Press', 'dumbbell', 15, 'shoulders', { compound: true, avoid: 'overhead' }], [8, 12, 'reps']),
        x('lateral', 'acc', 5, ['Lateral Raise', 'cable', 10, 'shoulders'], [10, 15, 'reps']),
        x('triceps', 'acc', 4, ['Triceps Extension', 'cable', 30, 'arms'], [10, 15, 'reps']),
        x('core', 'core', 2, ['Sit Up', 'bodyweight', 0, 'core'], [10, 15, 'reps'])),
      day('Pull A', 'pull',
        x('vpull', 'main', 10, ['Pull Up', 'bodyweight', 0, 'back', { compound: true, ...bar, minLevel: 'some' }], [5, 10, 'reps']),
        x('hpull', 'second', 9, ['Seated Row', 'cable', 70, 'back', { compound: true }], [5, 10, 'weight']),
        x('rear', 'acc', 6, ['Face Pull', 'cable', 30, 'shoulders'], [10, 15, 'reps']),
        x('biceps', 'acc', 5, ['Hammer Curl', 'cable', 30, 'arms'], [8, 12, 'reps']),
        x('biceps', 'acc', 4, ['Bicep Curl', 'cable', 30, 'arms'], [10, 15, 'reps'])),
      day('Legs A', 'legs',
        x('squat', 'main', 10, ['Squat', 'barbell', 65, 'legs', { compound: true, avoid: 'barbellSquat' }], [5, 10, 'weight']),
        x('quad', 'second', 8, ['Leg Press', 'leverageMachine', 140, 'legs', { compound: true }], [8, 12, 'weight']),
        x('calf', 'acc', 3, ['Calf Press on Leg Press', 'leverageMachine', 140, 'legs'], [8, 12, 'weight']),
        x('ham', 'acc', 6, ['Seated Leg Curl', 'leverageMachine', 50, 'legs'], [12, 17, 'reps']),
        x('glute', 'acc', 4, ['Hip Abductor', 'leverageMachine', 70, 'glutes'], [10, 15, 'reps']),
        x('core', 'core', 2, ['Flat Leg Raise', 'bodyweight', 0, 'core'], [8, 12, 'reps'])),
      day('Push B', 'push',
        x('ipush', 'main', 10, ['Incline Chest Press', 'dumbbell', 20, 'chest', { compound: true }], [8, 12, 'weight']),
        x('chestIso', 'acc', 7, ['Chest Fly', 'leverageMachine', 50, 'chest'], [12, 15, 'reps']),
        x('triceps', 'second', 6, ['Triceps Dip', 'bodyweight', 0, 'arms', { minLevel: 'some' }], [8, 12, 'weight']),
        x('triceps', 'acc', 4, ['Triceps Extension', 'dumbbell', 20, 'arms'], [12, 17, 'reps']),
        x('lateral', 'second', 5, ['Upright Row', 'barbell', 45, 'shoulders', { compound: true }], [8, 12, 'weight']),
        x('lateral', 'acc', 5, ['Lateral Raise', 'dumbbell', 10, 'shoulders'], [12, 17, 'reps'])),
      day('Pull B', 'pull',
        x('hpull', 'main', 10, ['Seated Row', 'leverageMachine', 70, 'back', { compound: true }], [10, 15, 'weight']),
        x('vpull', 'second', 9, ['Lat Pulldown', 'cable', 70, 'back', { compound: true }], [10, 15, 'weight']),
        x('biceps', 'acc', 6, ['Preacher Curl', 'ezbar', 35, 'arms'], [10, 15, 'reps']),
        x('biceps', 'acc', 4, ['Hammer Curl', 'dumbbell', 15, 'arms'], [12, 17, 'reps']),
        x('rear', 'acc', 5, ['Reverse Fly', 'leverageMachine', 40, 'shoulders'], [12, 17, 'reps']),
        x('core', 'core', 2, ['Hanging Knee Raise', 'bodyweight', 0, 'core', bar], [12, 17, 'reps'])),
      day('Legs B', 'legs',
        x('hingeAcc', 'main', 10, ['Romanian Deadlift', 'barbell', 75, 'glutes', { compound: true }], [5, 10, 'weight']),
        x('glute', 'second', 9, ['Hip Thrust', 'barbell', 95, 'glutes', { compound: true }], [8, 12, 'weight']),
        x('calf', 'acc', 4, ['Standing Calf Raise', 'leverageMachine', 90, 'legs'], [10, 15, 'weight']),
        x('calf', 'acc', 3, ['Seated Calf Raise', 'leverageMachine', 70, 'legs'], [12, 17, 'weight']),
        x('quad', 'acc', 6, ['Leg Extension', 'leverageMachine', 50, 'legs'], [12, 17, 'reps'])),
    ],
  },
  {
    id: 'ppl-ul-5',
    hypertrophy: true,
    name: 'Push Pull Legs + Upper Lower',
    tagline: 'Five days that hit everything about twice. A good middle ground.',
    split: 'PPL, then upper / lower',
    days: 5,
    goals: { muscle: 1, both: 0.9, strength: 0.65, fitness: 0.55 },
    levels: { new: 0.35, some: 1, seasoned: 0.9 },
    setups: gymGear,
    minutes: [50, 70],
    progression: RP,
    week: [
      day('Push', 'push', s('hpush', 'main', 10), s('vpush', 'second', 8), s('chestIso', 'acc', 6), s('lateral', 'acc', 5), s('triceps', 'acc', 4)),
      day('Pull', 'pull', s('vpull', 'main', 10), s('hpull', 'second', 9), s('rear', 'acc', 6), s('biceps', 'acc', 5)),
      day('Legs', 'legs', s('squat', 'main', 10), s('hingeAcc', 'second', 9), s('quad', 'acc', 6), s('ham', 'acc', 5), s('calf', 'acc', 3)),
      day('Upper', 'upper', s('ipush', 'main', 10), s('hpull', 'main', 9), s('vpush', 'second', 6), s('vpull', 'second', 6), s('biceps', 'acc', 3), s('triceps', 'acc', 3)),
      day('Lower', 'lower', s('hinge', 'main', 10), s('single', 'second', 8), s('glute', 'acc', 6), s('calf', 'acc', 3), s('core', 'core', 4)),
    ],
  },
  {
    id: 'bodypart-5',
    hypertrophy: true,
    name: 'Body-Part Split',
    tagline: 'One big muscle group a day, worked hard.',
    split: 'Chest / back / legs / shoulders / arms',
    days: 5,
    goals: { muscle: 0.9, both: 0.55, fitness: 0.5, strength: 0.45 },
    levels: { new: 0.4, some: 0.8, seasoned: 0.85 },
    setups: gymGear,
    emphasis: ['chest', 'arms', 'shoulders'],
    minutes: [50, 60],
    progression: RP,
    week: [
      day('Chest', 'push', s('hpush', 'main', 10), s('ipush', 'second', 9), s('chestIso', 'acc', 7), s('triceps', 'acc', 4), s('core', 'core', 2)),
      day('Back', 'pull', s('vpull', 'main', 10), s('hpull', 'main', 9), s('hpull', 'second', 6), s('rear', 'acc', 5), s('biceps', 'acc', 3)),
      day('Legs', 'legs', s('squat', 'main', 10), s('hingeAcc', 'second', 9), s('quad', 'acc', 6), s('ham', 'acc', 6), s('calf', 'acc', 3)),
      day('Shoulders', 'push', s('vpush', 'main', 10), s('lateral', 'acc', 9), s('rear', 'acc', 7), s('lateral', 'acc', 4), s('core', 'core', 3)),
      day('Arms', 'arms', s('biceps', 'acc', 10), s('triceps', 'acc', 10), s('biceps', 'acc', 7), s('triceps', 'acc', 7), s('core', 'core', 3)),
    ],
  },
  {
    id: 'chestback-6',
    hypertrophy: true,
    name: 'Chest and Back, Shoulders and Arms, Legs ×2',
    tagline: 'Paired muscle days, twice a week. For people who love the gym.',
    split: 'Chest+back / shoulders+arms / legs ×2',
    days: 6,
    goals: { muscle: 0.95, both: 0.6, strength: 0.45, fitness: 0.4 },
    levels: { new: 0.2, some: 0.7, seasoned: 1 },
    setups: gymGear,
    emphasis: ['chest', 'back', 'arms'],
    minutes: [45, 55],
    progression: RP,
    week: [
      day('Chest and Back 1', 'chestBack', s('hpush', 'main', 10), s('hpull', 'main', 10), s('ipush', 'second', 7), s('vpull', 'second', 7), s('chestIso', 'acc', 4)),
      day('Shoulders and Arms 1', 'arms', s('vpush', 'main', 10), s('lateral', 'acc', 8), s('biceps', 'acc', 7), s('triceps', 'acc', 7), s('rear', 'acc', 4)),
      day('Legs 1', 'legs', s('squat', 'main', 10), s('hingeAcc', 'second', 9), s('quad', 'acc', 6), s('ham', 'acc', 5), s('calf', 'acc', 3)),
      day('Chest and Back 2', 'chestBack', s('ipush', 'main', 10), s('vpull', 'main', 10), s('hpush', 'second', 7), s('hpull', 'second', 7), s('rear', 'acc', 4)),
      day('Shoulders and Arms 2', 'arms', s('lateral', 'acc', 9), s('vpush', 'second', 8), s('biceps', 'acc', 7), s('triceps', 'acc', 7), s('core', 'core', 4)),
      day('Legs 2', 'legs', s('hinge', 'main', 10), s('single', 'second', 9), s('glute', 'acc', 6), s('quad', 'acc', 5), s('calf', 'acc', 3)),
    ],
  },
  {
    id: 'big-four-4',
    name: 'Big Four Strength',
    tagline: 'A day each for squat, bench, deadlift and press.',
    split: 'One main lift a day',
    days: 4,
    goals: { strength: 1, both: 0.8, muscle: 0.5, fitness: 0.35 },
    levels: { new: 0.25, some: 0.75, seasoned: 1 },
    setups: barbellGear,
    requires: ['barbell'],
    minutes: [50, 75],
    progression: MIX,
    week: [
      day('Squat', 'lower', s('squat', 'main', 10), s('hingeAcc', 'second', 7), s('single', 'acc', 5), s('core', 'core', 3)),
      day('Bench', 'upper', s('hpush', 'main', 10), s('hpull', 'second', 8), s('ipush', 'second', 6), s('triceps', 'acc', 3)),
      day('Deadlift', 'lower', s('hinge', 'main', 10), s('squat', 'second', 7), s('ham', 'acc', 5), s('core', 'core', 3)),
      day('Press', 'upper', s('vpush', 'main', 10), s('vpull', 'second', 8), s('hpush', 'second', 6), s('rear', 'acc', 3), s('biceps', 'acc', 2)),
    ],
  },
  {
    id: 'strength-3',
    name: 'Three-Day Strength',
    tagline: 'Squat, bench and deadlift every week, with presses and rows to match.',
    split: 'Full body, rotating heavy lift',
    days: 3,
    goals: { strength: 1, both: 0.75, muscle: 0.5, fitness: 0.45 },
    levels: { new: 0.45, some: 1, seasoned: 0.8 },
    setups: barbellGear,
    requires: ['barbell'],
    minutes: [50, 75],
    progression: MIX,
    week: [
      day('Squat Day', 'full', s('squat', 'main', 10), s('hpush', 'second', 8), s('hpull', 'second', 7), s('core', 'core', 3)),
      day('Bench Day', 'full', s('hpush', 'main', 10), s('hingeAcc', 'second', 8), s('vpull', 'second', 7), s('triceps', 'acc', 3)),
      day('Deadlift Day', 'full', s('hinge', 'main', 10), s('vpush', 'main', 8), s('single', 'acc', 5), s('rear', 'acc', 3)),
    ],
  },
  {
    id: 'fullbody-4',
    name: 'Full Body Four',
    tagline: 'Shorter full-body sessions, four times a week.',
    split: 'Full body ×4',
    days: 4,
    goals: { muscle: 0.85, both: 0.85, fitness: 0.8, strength: 0.7 },
    levels: { new: 0.6, some: 0.9, seasoned: 0.8 },
    setups: anyGear,
    minutes: [35, 55],
    progression: DP,
    week: [
      day('Full Body 1', 'full', s('squat', 'main', 10), s('hpush', 'main', 9), s('hpull', 'second', 8), s('lateral', 'acc', 3)),
      day('Full Body 2', 'full', s('hinge', 'main', 10), s('vpush', 'main', 9), s('vpull', 'second', 8), s('core', 'core', 3)),
      day('Full Body 3', 'full', s('single', 'second', 10), s('ipush', 'main', 9), s('hpull', 'second', 8), s('biceps', 'acc', 3)),
      day('Full Body 4', 'full', s('hingeAcc', 'second', 10), s('hpush', 'second', 9), s('vpull', 'second', 8), s('triceps', 'acc', 3)),
    ],
  },
  {
    id: 'fit-3',
    name: 'Fit and Strong Circuit',
    tagline: 'Strength work, then a short finisher to get the heart going.',
    split: 'Full body + conditioning',
    days: 3,
    goals: { fitness: 1, muscle: 0.5, both: 0.55, strength: 0.45 },
    levels: { new: 1, some: 0.85, seasoned: 0.55 },
    setups: anyGear,
    minutes: [30, 50],
    progression: DP,
    week: [
      day('Session 1', 'cond', s('squat', 'main', 10), s('hpush', 'second', 9), s('hpull', 'second', 8), s('cond', 'cond', 7), s('core', 'core', 4)),
      day('Session 2', 'cond', s('hinge', 'main', 10), s('vpush', 'second', 9), s('vpull', 'second', 8), s('cond', 'cond', 7), s('core', 'core', 4)),
      day('Session 3', 'cond', s('single', 'second', 10), s('ipush', 'second', 9), s('hpull', 'second', 8), s('cond', 'cond', 7), s('glute', 'acc', 4)),
    ],
  },
  {
    id: 'fit-2',
    name: 'Fit and Strong, Twice a Week',
    tagline: 'Two full-body sessions with a finisher. Enough to feel the difference.',
    split: 'Full body + conditioning ×2',
    days: 2,
    goals: { fitness: 1, muscle: 0.45, both: 0.5, strength: 0.45 },
    levels: { new: 1, some: 0.8, seasoned: 0.5 },
    setups: anyGear,
    minutes: [30, 50],
    progression: DP,
    week: [
      day('Session 1', 'cond', s('squat', 'main', 10), s('hpush', 'second', 9), s('hpull', 'second', 8), s('cond', 'cond', 7), s('core', 'core', 5)),
      day('Session 2', 'cond', s('hinge', 'main', 10), s('vpush', 'second', 9), s('vpull', 'second', 8), s('cond', 'cond', 7), s('core', 'core', 5)),
    ],
  },
  {
    id: 'glutes-legs-4',
    hypertrophy: true,
    name: 'Glutes and Legs Focus',
    tagline: 'Two lower days built around glutes and legs, two lighter upper days.',
    split: 'Lower / upper, lower-body bias',
    days: 4,
    goals: { muscle: 0.9, fitness: 0.75, both: 0.6, strength: 0.5 },
    levels: { new: 0.7, some: 1, seasoned: 0.85 },
    setups: anyGear,
    emphasis: ['glutes', 'legs'],
    minutes: [55, 70],
    progression: RP,
    week: [
      day('Glutes', 'lower', s('glute', 'main', 10), s('hingeAcc', 'second', 9), s('single', 'acc', 7), s('glute', 'acc', 5), s('core', 'core', 3)),
      day('Upper', 'upper', s('hpush', 'second', 10), s('hpull', 'second', 9), s('vpull', 'second', 7), s('lateral', 'acc', 5), s('triceps', 'acc', 3)),
      day('Legs', 'legs', s('squat', 'main', 10), s('ham', 'acc', 8), s('quad', 'acc', 7), s('single', 'acc', 5), s('calf', 'acc', 4)),
      day('Upper + Glutes', 'upper', s('vpush', 'second', 9), s('hpull', 'second', 9), s('glute', 'acc', 8), s('rear', 'acc', 5), s('biceps', 'acc', 3)),
    ],
  },
  {
    id: 'upper-focus-4',
    hypertrophy: true,
    name: 'Upper Body Emphasis',
    tagline: 'Three upper days for chest, back, shoulders and arms, one leg day.',
    split: 'Upper ×3 / lower ×1',
    days: 4,
    goals: { muscle: 0.9, both: 0.65, fitness: 0.55, strength: 0.5 },
    levels: { new: 0.55, some: 0.95, seasoned: 0.85 },
    setups: anyGear,
    emphasis: ['chest', 'back', 'shoulders', 'arms'],
    minutes: [55, 75],
    progression: RP,
    week: [
      day('Chest and Back', 'chestBack', s('hpush', 'main', 10), s('hpull', 'main', 9), s('ipush', 'second', 7), s('vpull', 'second', 7), s('chestIso', 'acc', 4)),
      day('Legs', 'legs', s('squat', 'main', 10), s('hingeAcc', 'second', 9), s('single', 'acc', 5), s('calf', 'acc', 3), s('core', 'core', 3)),
      day('Shoulders and Arms', 'arms', s('vpush', 'main', 10), s('lateral', 'acc', 8), s('biceps', 'acc', 7), s('triceps', 'acc', 7), s('rear', 'acc', 5)),
      day('Upper', 'upper', s('ipush', 'main', 10), s('vpull', 'main', 9), s('hpull', 'second', 7), s('lateral', 'acc', 5), s('biceps', 'acc', 3), s('triceps', 'acc', 3)),
    ],
  },
  {
    id: 'dumbbell-3',
    nativeSetup: 'dumbbells',
    name: 'Dumbbell Full Body',
    tagline: 'Everything you need from a pair of dumbbells and a bench.',
    split: 'Full body ×3',
    days: 3,
    goals: { muscle: 0.9, fitness: 0.9, both: 0.75, strength: 0.6 },
    levels: { new: 0.95, some: 0.9, seasoned: 0.6 },
    setups: { dumbbells: 1, homeBarbell: 0.6, gym: 0.45, kettlebell: 0, bodyweight: 0 },
    requires: ['dumbbell'],
    minutes: [40, 65],
    progression: DP,
    week: [
      day('Day 1', 'full', s('squat', 'main', 10), s('hpush', 'main', 9), s('hpull', 'main', 8), s('lateral', 'acc', 4), s('biceps', 'acc', 3)),
      day('Day 2', 'full', s('hinge', 'main', 10), s('vpush', 'main', 9), s('vpull', 'second', 7), s('single', 'acc', 5), s('core', 'core', 3)),
      day('Day 3', 'full', s('single', 'main', 10), s('ipush', 'main', 9), s('hpull', 'main', 8), s('rear', 'acc', 4), s('triceps', 'acc', 3)),
    ],
  },
  {
    id: 'dumbbell-4',
    hypertrophy: true,
    nativeSetup: 'dumbbells',
    name: 'Dumbbell Upper / Lower',
    tagline: 'Four days of dumbbell work, split by upper and lower body.',
    split: 'Upper / lower',
    days: 4,
    goals: { muscle: 1, both: 0.75, fitness: 0.8, strength: 0.55 },
    levels: { new: 0.7, some: 1, seasoned: 0.75 },
    setups: { dumbbells: 1, homeBarbell: 0.6, gym: 0.45, kettlebell: 0, bodyweight: 0 },
    requires: ['dumbbell'],
    minutes: [70, 95],
    progression: RP,
    week: [
      day('Upper A', 'upper', s('hpush', 'main', 10), s('hpull', 'main', 9), s('vpush', 'second', 7), s('lateral', 'acc', 5), s('biceps', 'acc', 3), s('triceps', 'acc', 3)),
      day('Lower A', 'lower', s('squat', 'main', 10), s('hingeAcc', 'second', 9), s('single', 'acc', 6), s('calf', 'acc', 3), s('core', 'core', 3)),
      day('Upper B', 'upper', s('ipush', 'main', 10), s('hpull', 'main', 9), s('chestIso', 'acc', 6), s('rear', 'acc', 5), s('biceps', 'acc', 3), s('triceps', 'acc', 3)),
      day('Lower B', 'lower', s('hinge', 'main', 10), s('single', 'second', 9), s('glute', 'acc', 6), s('calf', 'acc', 3), s('core', 'core', 3)),
    ],
  },
  {
    id: 'kettlebell-3',
    nativeSetup: 'kettlebell',
    name: 'Kettlebell Strength and Conditioning',
    tagline: 'Swings, squats and presses. Strong and fit with one bell.',
    split: 'Full body + swings',
    days: 3,
    goals: { fitness: 1, strength: 0.75, both: 0.7, muscle: 0.6 },
    levels: { new: 0.9, some: 0.95, seasoned: 0.7 },
    setups: { kettlebell: 1, gym: 0.4, homeBarbell: 0, dumbbells: 0, bodyweight: 0 },
    requires: ['kettlebell'],
    minutes: [30, 55],
    progression: DP,
    week: [
      day('Day 1', 'cond', s('squat', 'main', 10), s('vpush', 'main', 9), s('hpull', 'second', 8), s('cond', 'cond', 7), s('core', 'core', 4)),
      day('Day 2', 'cond', s('hinge', 'main', 10), s('hpush', 'second', 9), s('single', 'second', 8), s('core', 'core', 5), s('lateral', 'acc', 3)),
      day('Day 3', 'cond', s('single', 'main', 10), s('vpush', 'main', 9), s('hpull', 'second', 8), s('cond', 'cond', 7), s('core', 'core', 4)),
    ],
  },
  {
    id: 'kettlebell-2',
    nativeSetup: 'kettlebell',
    name: 'Kettlebell Twice a Week',
    tagline: 'Two kettlebell sessions that cover strength and conditioning.',
    split: 'Full body ×2',
    days: 2,
    goals: { fitness: 1, strength: 0.7, both: 0.65, muscle: 0.55 },
    levels: { new: 0.95, some: 0.85, seasoned: 0.6 },
    setups: { kettlebell: 1, gym: 0.35, homeBarbell: 0, dumbbells: 0, bodyweight: 0 },
    requires: ['kettlebell'],
    minutes: [30, 50],
    progression: DP,
    week: [
      day('Day 1', 'cond', s('squat', 'main', 10), s('vpush', 'main', 9), s('hpull', 'second', 8), s('cond', 'cond', 7), s('core', 'core', 4)),
      day('Day 2', 'cond', s('hinge', 'main', 10), s('hpush', 'second', 9), s('single', 'second', 8), s('cond', 'cond', 6), s('core', 'core', 4)),
    ],
  },
  {
    id: 'calisthenics-3',
    nativeSetup: 'bodyweight',
    name: 'Calisthenics Foundations',
    tagline: 'Push-ups, rows, squats and pull-ups. No gym needed.',
    split: 'Full body ×3',
    days: 3,
    goals: { fitness: 1, muscle: 0.75, both: 0.6, strength: 0.5 },
    levels: { new: 1, some: 0.8, seasoned: 0.5 },
    setups: { bodyweight: 1, kettlebell: 0.6, dumbbells: 0.4, homeBarbell: 0.3, gym: 0.25 },
    minutes: [30, 50],
    progression: REPS,
    week: [
      day('Day 1', 'full', s('squat', 'main', 10), s('hpush', 'main', 9), s('hpull', 'main', 8), s('core', 'core', 5), s('glute', 'acc', 3)),
      day('Day 2', 'full', s('single', 'main', 10), s('vpull', 'main', 9), s('ipush', 'main', 8), s('core', 'core', 5), s('calf', 'acc', 2)),
      day('Day 3', 'full', s('squat', 'main', 10), s('vpush', 'main', 9), s('hpull', 'main', 8), s('ham', 'acc', 4), s('core', 'core', 5)),
    ],
  },
  {
    id: 'calisthenics-4',
    nativeSetup: 'bodyweight',
    name: 'Calisthenics Upper / Lower',
    tagline: 'Four bodyweight days. Get strong at your own body weight.',
    split: 'Upper / lower',
    days: 4,
    goals: { muscle: 0.85, fitness: 0.9, strength: 0.6, both: 0.65 },
    levels: { new: 0.6, some: 1, seasoned: 0.85 },
    setups: { bodyweight: 1, kettlebell: 0.55, dumbbells: 0.35, homeBarbell: 0.25, gym: 0.2 },
    minutes: [35, 55],
    progression: REPS,
    week: [
      day('Upper 1', 'upper', s('vpull', 'main', 10), s('hpush', 'main', 9), s('hpull', 'second', 8), s('triceps', 'acc', 5), s('core', 'core', 4)),
      day('Lower 1', 'lower', s('squat', 'main', 10), s('single', 'second', 9), s('ham', 'acc', 7), s('calf', 'acc', 3), s('core', 'core', 4)),
      day('Upper 2', 'upper', s('vpush', 'main', 10), s('hpull', 'main', 9), s('ipush', 'second', 8), s('biceps', 'acc', 5), s('core', 'core', 4)),
      day('Lower 2', 'lower', s('single', 'main', 10), s('glute', 'second', 9), s('hingeAcc', 'acc', 7), s('calf', 'acc', 3), s('core', 'core', 4)),
    ],
  },
];
