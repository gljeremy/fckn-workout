import type { Option } from './exercises';

export type Goal = 'muscle' | 'strength' | 'both' | 'fitness';
export type Level = 'new' | 'some' | 'seasoned';
export type Setup = 'gym' | 'homeBarbell' | 'dumbbells' | 'kettlebell' | 'bodyweight';
export type Focus = 'chest' | 'back' | 'shoulders' | 'arms' | 'legs' | 'glutes' | 'core';
export type Avoid = 'barbellSquat' | 'floorDeadlift' | 'overhead' | 'jumping';
export type Units = 'lb' | 'kg';

/** What the quiz has collected so far. Unanswered questions are undefined. */
export interface Answers {
  goal?: Goal;
  level?: Level;
  days?: number;
  minutes?: number;
  setup?: Setup;
  focus?: Focus[];
  avoid?: Avoid[];
  units?: Units;
}

/** Liftosaur equipment keys plus supporting gear; `bar` means a pull-up bar. */
export type Gear =
  | 'barbell'
  | 'dumbbell'
  | 'cable'
  | 'leverageMachine'
  | 'bodyweight'
  | 'kettlebell'
  | 'band'
  | 'ezbar'
  | 'trapbar'
  | 'bar'
  | 'bench'
  | 'box'
  | 'parallelBars'
  | 'abWheel'
  | 'anchor'
  | 'rack'
  | 'preacherBench';

export type Role = 'main' | 'second' | 'acc' | 'core' | 'cond';

export type Pattern =
  | 'squat'
  | 'hinge'
  | 'hingeAcc'
  | 'single'
  | 'quad'
  | 'ham'
  | 'glute'
  | 'calf'
  | 'hpush'
  | 'ipush'
  | 'vpush'
  | 'hpull'
  | 'vpull'
  | 'rear'
  | 'lateral'
  | 'chestIso'
  | 'biceps'
  | 'triceps'
  | 'core'
  | 'cond';

/** A day type, used for colour in the week glyph. */
export type DayKind = 'full' | 'upper' | 'lower' | 'push' | 'pull' | 'legs' | 'arms' | 'chestBack' | 'cond';

export interface Slot {
  pattern: Pattern;
  role: Role;
  /** Higher survives when a short session has to drop exercises. */
  prio: number;
  /** A specific exercise to use when the lifter's gear and answers allow it. */
  pick?: Option;
  /** Rep range and progression for the pick, in hypertrophy (RP) routines. */
  rp?: RpSpec;
}

/**
 * How an exercise runs in the RP hypertrophy model: week 1 targets lo–hi reps
 * on the first set; `weight` adds load each week (linear), `reps` works up to
 * the top of the range before adding load (double progression).
 */
export interface RpSpec {
  lo: number;
  hi: number;
  by: 'weight' | 'reps';
  /** No load to add (a bodyweight stand-in): progress by reps only, never by weight. */
  repsOnly?: boolean;
}

export interface TemplateDay {
  name: string;
  kind: DayKind;
  slots: Slot[];
}
