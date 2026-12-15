import { useEffect, useRef, useState } from 'react';
import { lateBlockMinutes, LONG_SESSION, overTime, sessionMinutes, weeklySets, type Match, type Routine } from '../model/engine';
import { EQUIPMENT_NAMES } from '../model/exercises';
import { liftosaurLink, programText } from '../model/liftosaur';
import { RP_SOURCE_URL, RP_WEEKS, type RpMuscle } from '../model/rp';
import { muscleSets, weeklyTargets } from '../model/volume';
import type { Focus, Goal, Level, Setup } from '../model/types';
import { CheckIcon, CloseIcon, CopyIcon, ExternalIcon } from './Icons';
import { KIND_LABEL } from '../model/week';
import { WeekGlyph } from './WeekGlyph';

const GOAL: Record<Goal, string> = { muscle: 'Building muscle', strength: 'Strength', both: 'Size and strength', fitness: 'General fitness' };
const LEVEL: Record<Level, string> = { new: 'New lifters', some: 'Some experience', seasoned: 'Seasoned lifters' };
const SETUP: Record<Setup, string> = {
  gym: 'Full gym',
  homeBarbell: 'Home barbell gym',
  dumbbells: 'Dumbbells and a bench',
  kettlebell: 'Kettlebell',
  bodyweight: 'Bodyweight and a pull-up bar',
};
const MUSCLE: Record<Focus, string> = { chest: 'Chest', back: 'Back', shoulders: 'Shoulders', arms: 'Arms', legs: 'Legs', glutes: 'Glutes', core: 'Core' };

const best = <K extends string>(rec: Record<K, number>) => (Object.keys(rec) as K[]).sort((a, b) => rec[b] - rec[a])[0];

function useCopy(): [string | null, (key: string, text: string) => void] {
  const [copied, setCopied] = useState<string | null>(null);
  const timer = useRef<number>(0);
  const copy = (key: string, text: string) => {
    void navigator.clipboard?.writeText(text).then(
      () => {
        setCopied(key);
        window.clearTimeout(timer.current);
        timer.current = window.setTimeout(() => setCopied(null), 1800);
      },
      () => setCopied(null),
    );
  };
  return [copied, copy];
}

interface Props {
  matches: Match[];
  routines: Map<string, Routine>;
  /** The session length the lifter answered, if they did. */
  askedMinutes?: number;
  selected: string;
  strong: Set<string>;
  onSelect: (id: string) => void;
  onClose: () => void;
}

export function Results({ matches, routines, askedMinutes, selected, strong, onSelect, onClose }: Props) {
  const match = matches.find((m) => m.template.id === selected) ?? matches[0];
  const r = routines.get(match.template.id)!;
  const t = match.template;
  const [link, setLink] = useState<{ id: string; url: string } | null>(null);
  const [copied, copy] = useCopy();
  const dialog = useRef<HTMLDivElement>(null);
  // Which day is expanded, per routine; a new routine starts on its first day.
  const [expanded, setExpanded] = useState({ id: t.id, day: 0 });
  const openDay = expanded.id === t.id ? expanded.day : 0;
  const setOpenDay = (day: number) => setExpanded({ id: t.id, day });

  useEffect(() => {
    let live = true;
    void liftosaurLink(r).then((url) => live && setLink({ id: t.id, url }));
    return () => {
      live = false;
    };
  }, [r, t.id]);

  useEffect(() => {
    dialog.current?.focus();
  }, []);

  const rp = !!t.hypertrophy;
  // Hypertrophy routines count sets per muscle the way the research does: half a set for a muscle that assists.
  const sets: Partial<Record<string, number>> = rp ? muscleSets(r.days) : weeklySets(r);
  const label = (k: string) => (rp ? k : MUSCLE[k as Focus]);
  // Muscles the caps kept more than a set below their weekly target, so the shortfall is shown rather than hidden.
  const targets: Partial<Record<string, number>> = rp ? weeklyTargets(r.days, r.answers.level, r.answers.focus, t.emphasis) : {};
  const shortOf = (k: string) => (targets[k] != null && sets[k]! < targets[k]! - 1 ? targets[k] : undefined);
  const topMuscles = Object.keys(sets).filter((k) => sets[k]! > 0).sort((a, b) => sets[b]! - sets[a]!);
  const minutes = sessionMinutes(r);
  const late = rp ? lateBlockMinutes(r) : minutes;
  // Only against a time the lifter actually picked; 90 means "90 or more" in the quiz.
  const long = rp && askedMinutes != null && overTime(r, askedMinutes) > 0;
  const exercisesPerWeek = r.days.reduce((s, d) => s + d.exercises.length, 0);
  const max = Math.max(...r.days.map((d) => d.minutes));
  const url = link?.id === t.id ? link.url : null;
  const isBest = matches.findIndex((m) => !m.excluded) === matches.indexOf(match);
  const ranked = [...matches].sort((a, b) => Number(a.excluded) - Number(b.excluded) || b.score - a.score);

  return (
    <div className="overlay" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div
        className="results"
        role="dialog"
        aria-modal="true"
        aria-labelledby="routine-name"
        tabIndex={-1}
        ref={dialog}
        onKeyDown={(e) => {
          if (e.key === 'Escape') onClose();
          if (e.key !== 'Tab') return;
          const controls = [...e.currentTarget.querySelectorAll<HTMLElement>('a[href], button, input, select, textarea, summary, [tabindex]')]
            .filter((el) => el.tabIndex >= 0 && !el.matches(':disabled') && el.getClientRects().length > 0);
          const first = controls[0];
          const last = controls.at(-1);
          const active = document.activeElement;
          if (active === e.currentTarget || active === (e.shiftKey ? first : last)) {
            e.preventDefault();
            (e.shiftKey ? last : first)?.focus();
          }
        }}
      >
        <article className="detail">
          <div className="detail-art">
            <WeekGlyph days={r.days.map((d) => ({ kind: d.kind, size: d.minutes / max }))} letters className="detail-glyph" title={`${t.days} training days a week`} />
            <ul className="legend">
              {[...new Set(r.days.map((d) => d.kind))].map((k) => (
                <li key={k}>
                  <i className={`swatch kind-${k}`} />
                  {KIND_LABEL[k]}
                </li>
              ))}
            </ul>
            {match.reasons.length > 0 && (
              <ul className="reasons" aria-label="Why it fits">
                {match.reasons.map((reason) => (
                  <li key={reason}>
                    <CheckIcon size={15} />
                    {reason}
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="detail-body">
            <button type="button" className="icon-btn close" onClick={onClose} aria-label="Close">
              <CloseIcon />
            </button>
            <p className="eyebrow">
              {match.excluded ? "Doesn't match your days or equipment" : isBest ? 'Best match' : `${match.score}% match`}
              {rp && <span className="rp-badge">Hypertrophy block</span>}
            </p>
            <h2 id="routine-name">{t.name}</h2>
            <p className="tagline">{t.tagline}</p>

            <div className="stat-row">
              <div className="stat">
                <span>Days a week</span>
                <strong>{t.days}</strong>
              </div>
              <div className="stat">
                <span>Session</span>
                <strong>~{minutes} min</strong>
                {rp && late > minutes && <small>longest up to ~{late} min late in the block</small>}
              </div>
              <div className="stat">
                <span>Match</span>
                <strong>{match.score}%</strong>
              </div>
            </div>

            {long && (
              <p className="time-warning" role="note">
                {askedMinutes! >= 90 ? `Some sessions run past ${LONG_SESSION / 60} hours late in the block.` : `Longer than the ${askedMinutes} minutes you picked.`}{' '}
                Growth depends most on weekly sets per muscle, so this routine keeps enough of them and lets sessions run long, and they
                grow as your ratings add sets. Training more days a week makes each session shorter.
              </p>
            )}

            <dl className="specs">
              <div><dt>Split</dt><dd>{t.split}</dd></div>
              <div><dt>Best for</dt><dd>{GOAL[best(t.goals)]}</dd></div>
              <div><dt>Level</dt><dd>{LEVEL[best(t.levels)]}</dd></div>
              <div><dt>Equipment</dt><dd>{SETUP[r.answers.setup]}</dd></div>
              <div><dt>Exercises a week</dt><dd>{exercisesPerWeek}</dd></div>
              <div>
                <dt>{rp ? 'Sets a week to start' : 'Sets a week'}</dt>
                <dd className="muscles">
                  {topMuscles.map((k) => (
                    <span key={k} className={shortOf(k) ? 'short' : undefined} title={shortOf(k) ? `Target ${shortOf(k)}: this routine has too few exercises for it` : undefined}>
                      {label(k as RpMuscle)} {Math.round(sets[k]! * 2) / 2}
                      {shortOf(k) ? ` of ${shortOf(k)}` : ''}
                    </span>
                  ))}
                </dd>
              </div>
              {rp && (
                <div>
                  <dt>Mesocycle</dt>
                  <dd>{RP_WEEKS.map((w) => w.name).join(' → ')}</dd>
                </div>
              )}
              <div className="wide">
                <dt>Progression</dt>
                <dd>{t.progression}</dd>
              </div>
            </dl>

            <div className="days">
              {r.days.map((d, i) => (
                <details key={`${t.id}-${i}`} open={openDay === i} onToggle={(e) => (e.currentTarget as HTMLDetailsElement).open && setOpenDay(i)}>
                  <summary>
                    <i className={`swatch kind-${d.kind}`} />
                    <span className="day-name">{d.name}</span>
                    <span className="day-meta">
                      {d.exercises.length} exercises · ~{d.minutes + 5} min
                    </span>
                  </summary>
                  <ol>
                    {d.exercises.map((e, j) => (
                      <li key={j}>
                        <span className="ex-name">
                          {e.option.name}
                          <em>{EQUIPMENT_NAMES[e.option.equipment]}</em>
                        </span>
                        <span className="ex-rx">
                          {e.rx.setCount}{rp ? '+' : ''} × {e.rx.repsText}
                          {e.rx.weight ? ` · ${e.rx.weight.value} ${e.rx.weight.units}` : ''}
                        </span>
                      </li>
                    ))}
                  </ol>
                </details>
              ))}
            </div>

            <div className="cta">
              <a
                className={`btn btn-primary${url ? '' : ' disabled'}`}
                href={url ?? undefined}
                target="_blank"
                rel="noopener noreferrer"
                aria-disabled={!url}
              >
                Open in Liftosaur
                <ExternalIcon />
              </a>
              <button type="button" className="btn btn-quiet" disabled={!url} onClick={() => url && copy('link', url)}>
                {copied === 'link' ? <CheckIcon size={18} /> : <CopyIcon />}
                {copied === 'link' ? 'Copied' : 'Copy import link'}
              </button>
              <button type="button" className="btn btn-quiet" onClick={() => copy('text', programText(r))}>
                {copied === 'text' ? <CheckIcon size={18} /> : <CopyIcon />}
                {copied === 'text' ? 'Copied' : 'Copy Liftoscript'}
              </button>
            </div>
            <p className="howto">
              In the Liftosaur app, go to <b>Choose program → Import from link</b> and paste the import link. Or open it in Liftosaur&apos;s
              web editor to tweak it first.
            </p>
            {rp && (
              <p className="howto">
                Runs on the{' '}
                <a href={RP_SOURCE_URL} target="_blank" rel="noopener noreferrer">
                  RP Hypertrophy v4
                </a>{' '}
                Liftoscript. Week 1 starts each muscle at about 10 hard sets a week (more for muscles you picked, fewer for ones the
                routine only maintains), then grows: rate each muscle when Liftosaur asks (-2 to 2) and its previous session gets more or
                fewer sets next week. Repeat the <b>Accumulation</b> week until you stall or feel run down, then take the <b>Deload</b>.
              </p>
            )}
          </div>
        </article>

        <aside className="matches" aria-label="Other routines">
          <h3>Your matches</h3>
          <ul>
            {ranked.map((m, i) => {
              const mr = routines.get(m.template.id)!;
              const mmax = Math.max(...mr.days.map((d) => d.minutes));
              return (
                <li key={m.template.id}>
                  <button
                    type="button"
                    className={`match${m.template.id === t.id ? ' on' : ''}${strong.has(m.template.id) ? '' : ' weak'}`}
                    onClick={() => onSelect(m.template.id)}
                    aria-current={m.template.id === t.id}
                  >
                    <WeekGlyph days={mr.days.map((d) => ({ kind: d.kind, size: d.minutes / mmax }))} className="match-glyph" />
                    <span className="match-text">
                      <span className="match-name">{m.template.name}</span>
                      <span className="match-meta">
                        {m.excluded ? 'Other days or gear' : `${m.template.days} days · ${m.score}%`}
                      </span>
                    </span>
                    {i === 0 && !m.excluded && <span className="badge-best">Best match</span>}
                  </button>
                </li>
              );
            })}
          </ul>
        </aside>
      </div>
    </div>
  );
}
