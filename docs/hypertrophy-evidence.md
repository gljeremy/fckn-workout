# Hypertrophy routines: what the research says, and what the app does with it

The hypertrophy routines (templates with `hypertrophy: true`) are written for muscle growth first. This note lists each research finding they follow, the code that applies it, and what was left alone and why. Last reviewed December 2026.

## Weekly volume per muscle: the main lever

**Evidence.** Weekly hard sets per muscle are the strongest training predictor of growth, with diminishing returns as sets rise. The latest dose-response meta-regression found no clear ceiling within the volumes studied (Pelland et al., *Sports Medicine*, 2025, [doi:10.1007/s40279-025-02344-w](https://doi.org/10.1007/s40279-025-02344-w)). It counts sets *fractionally*: a set counts 1 for the muscle it targets and 0.5 for a muscle that assists.

**What the app does** (`src/model/volume.ts`):
- **Starting volume:** week 1 starts each muscle the routine trains at a weekly target of about 8 / 10 / 12 fractional sets for new / some-experience / seasoned lifters.
- **Focus muscles:** muscles the lifter picks to bring up get 4 more sets.
- **Smaller muscles:** calves, abs and traps get about 60% of the target, since they get work from the rest of the week.
- **Maintained muscles:** in a routine built around certain muscles (`emphasis`), the others also get about 60%.
- **Fractional counting:** pressing counts half a set for triceps, rows and pulldowns half for biceps, squats, lunges, leg presses and hinges half for glutes. This is simpler than Pelland's counting: pressing isn't counted toward the front delts, because the app's "Delts" means side and rear delts, the parts pressing barely trains.
- **Growth through the block:** RP's in-workout ratings add sets from there.

Before this change, every exercise started at RP's flat two sets, which left some muscles at 2 sets a week.

## Volume per session: spread it out

**Evidence.** Growth from one session flattens at about 11 fractional sets for a muscle (Remmert et al., 2025, [SportRxiv](https://sportrxiv.org/index.php/server/preprint/download/537/1148/1071)). That is a plateau, not a hard limit, and data at very high per-session volumes is thin.

**What the app does:**
- **Per session:** sets are added only while that muscle (and any muscle the exercise assists) stays at or under 11 fractional sets in the session.
- **Per exercise:** a block starts heavy main lifts and core work at 4 sets at most, secondary compounds at 5 and light isolation work at 6. These caps are a judgment call, not a research figure: they keep week 1 sane before ratings and rising RPE add more. Main lifts get extra sets last.
- **Shortfalls:** where a routine has too few exercises for a muscle (for example one hamstring exercise a week in Upper Body Emphasis, or a single calf exercise with a legs focus), the caps can leave the muscle below target. The results page shows muscles more than a set short with their target, rather than hiding the gap.
- **Spreading:** extra sets go first to the muscle's exercise with the fewest sets, then to the lighter day.

## Frequency

**Evidence.** With weekly volume matched, training a muscle more often adds little by itself (Pelland et al. 2025). A 2026 meta-analysis of volume-equated frequency trials found a trivial frequency effect, at low to very low certainty (Boutagy & McKean, [medRxiv preprint](https://www.medrxiv.org/content/10.64898/2026.10.07.26365015v3.full)). Frequency mostly matters as a way to fit more volume in without overloading one session.

**What the app does:** nothing new. Once-a-week splits (3-day push/pull/legs, body-part split) reach about 10 sets per muscle for most lifters, inside the per-session plateau. For seasoned lifters' target of 12, some muscles land at 9–11, because one session can't hold more. Going higher needs more days, which the session-length warning says.

## Session length

The user chose volume over session length. So hypertrophy routines no longer cut sets or exercises to fit the minutes answered (`buildRoutine` in `src/model/engine.ts`). Instead:
- **What the results page shows:** the average week-1 session length, and the longest session late in the block, with about one more set per exercise (`lateBlockMinutes`).
- **The warning:** if that longest late-block session runs past the minutes picked, a warning explains why and suggests more training days. The "90+" answer still gets a note past two hours. There's no warning when the lifter hasn't answered the time question.
- **Matching:** a hypertrophy routine's "time" score uses its real week-1 sessions for this lifter. That only nudges the ranking, so muscle-building lifters still see hypertrophy routines first. Its "Fits a … session" reason uses the same measure as the warning (`overTime`), so the two never show together.
- **Template ranges:** each template's `minutes` range is its week-1 length for new to seasoned lifters.

## Rest between sets

**Evidence.** Resting longer than about 60 s gives a small hypertrophy advantage, likely because reps per set hold up better, with no clear extra benefit past about 90 s (Singer et al., *Frontiers in Sports and Active Living*, 2024, [doi:10.3389/fspor.2024.1429789](https://doi.org/10.3389/fspor.2024.1429789)).

**What the app does:** rest for the "building muscle" goal is 150 s for main lifts, 120 s for secondary compounds, 90 s for accessories and 60 s for core (`REST` in `src/model/engine.ts`). It used to be 120 / 90 / 60 / 45. Heavy compounds stay above 90 s so their reps hold up across sets. This applies to every routine built for that goal, not only the hypertrophy ones. The non-hypertrophy routines still trim to the time answered, so for them longer rests mean somewhat fewer sets in a short session.

## Exercise choice: long muscle lengths

**Evidence.** Mixed but leaning one way:
- **Partial reps:** a 2026 meta-analysis found a small advantage for partials at long muscle lengths over short ones (Strey et al., *Sport Sciences for Health*, [link](https://link.springer.com/article/10.1007/s11332-025-01586-5)).
- **Counter-evidence:** a 2025 trial found no difference between long- and short-length bias ([Stretch vs Squeeze RCT](https://www.researchgate.net/publication/398057398_Stretch_vs_Squeeze_The_Impact_of_Varying_Resistance_Challenge_at_Long_vs_Short_Muscle_Lengths_A_Randomized_Controlled_Trial)).
- **Specific exercises:** the clearest results are for particular moves. Overhead triceps extensions grew the triceps about 1.4× more than pushdowns, and the long head about 1.5× ([Maeo et al. 2022](https://pubmed.ncbi.nlm.nih.gov/35819335/)). Seated leg curls grew the hamstrings more than lying ones (Maeo et al., *Med Sci Sports Exerc*, 2021).
- **Biceps:** for curls the evidence does not favour one variant overall: incline and preacher curls grew different regions ([2025](https://pubmed.ncbi.nlm.nih.gov/39809454/)).

**What the app does** (`PATTERNS` in `src/model/exercises.ts`): overhead triceps extensions come before pushdowns and skullcrushers, and seated leg curls before lying ones. Curls, lateral raises and calf raises are unchanged.

## Proximity to failure

**Evidence.** Hypertrophy improves as sets end closer to failure, but the relationship is modest and non-linear, and sets taken within about 0–3 reps of failure do well (Robinson et al., *Sports Medicine*, 2024; 2025–26 reviews summarised [here](https://www.researchgate.net/publication/415031166_Is_Failure_Necessary_for_Muscle_Growth_An_Updated_Review_of_Resistance_Training_to_Concentric_Failure)).

**What the app does:** keeps RP's progression, which starts at RPE 7 (about 3 reps in reserve) and works up to RPE 10 by the last hard week. That fits the evidence.

## Load and rep ranges

**Evidence.** Growth is similar across a wide range of loads when sets go close to failure: roughly 5–30 reps (Schoenfeld et al. 2017; network meta-analyses 2021–2023). Heavier loads matter for strength, not size.

**What the app does:** keeps RP's ranges, from 5–10 for main lifts to 12–17 for some accessories. Bodyweight exercises with no load to add run up to 30 reps.

## Deloads

**Evidence.** In trained lifters, a one-week break midway through a 9-week program did not change hypertrophy, though it cost some strength (Coleman et al., *PeerJ*, 2024, [doi:10.7717/peerj.16777](https://doi.org/10.7717/peerj.16777)).

**What the app does:** keeps RP's deload, taken when the lifter stalls or feels run down rather than on a fixed schedule. It manages fatigue and joints; nothing suggests it costs growth.

## Exercise variation

**Evidence.** Rotating exercises adds little or nothing when volume and effort are matched (2026 trial in *Research Quarterly for Exercise and Sport*, [link](https://www.tandfonline.com/doi/pdf/10.1080/02701367.2026.2652354)). Some planned variety may help growth in different regions of a muscle.

**What the app does:** unchanged. Main lifts stay fixed all week. Accessories rotate to a different exercise when the same movement comes up again later in the week.

## RP's 6-day program

The 6-day routine (`ppl-6`, now "Push Pull Legs ×2") keeps the days, exercises, order, rep ranges, progression types and Liftoscript of [RP Hypertrophy v4 Template: 6-Day PPL](https://www.liftosaur.com/p/dfcce6f1). It departs from RP where the evidence above points elsewhere:
- **Week 1 volume:** comes from the weekly targets rather than two sets everywhere.
- **Rest:** follows the times above.

Because of that, it no longer carries RP's name.
