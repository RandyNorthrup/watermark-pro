# Mobile CPU calibration review (2026-12-05)

Proposal for the owner (PLAN Q21 is an owner decision). Nothing here changes
the calibration or the budgets; `scripts/lib/cpu-calibration.mjs` still sets
the mobile CPU slowdown to `4 × measured benchmark index ÷ 2970`.

## Question

After the calibration shipped (#87), single audits on the fastest CI runners
(benchmark index 4300–4500, slowdown 5.5–6x) reported much higher Total
Blocking Time than mid-speed runners: invitations 70 ms on a 3106 runner and
196 ms on a 4343 runner, gallery-recent-thumbnails 159 ms and then 340 ms on a
4334 runner. Does the linear scaling over-correct fast runners, and if so,
what formula would make TBT independent of runner speed?

## Data

Every calibrated mobile Lighthouse result available through the GitHub API on
2026-12-05: 1485 traces in 297 audit jobs (a job is one page in one run; its
five traces run on one runner).

| Run         | Commit  | Source                           | Mobile jobs |
| ----------- | ------- | -------------------------------- | ----------- |
| 47379635078 | ae496bd | `ci/calibrated-mobile-cpu`, #87  | 36          |
| 47424330041 | f605851 | Deploy, main                     | 36          |
| 47428151225 | 07c6394 | Deploy, main                     | 36          |
| 47441479107 | 33877a9 | Deploy, main                     | 36          |
| 47468802653 | 6a11601 | Deploy, main                     | 36          |
| 47481598833 | c54407c | Deploy, main                     | 36          |
| 47455800891 | 99b772f | `perf/mobile-tbt`                | 36          |
| 47489378229 | 0276180 | `diag/tbt-measure` (15 pages)    | 15          |
| 47491740224 | 8c51bf0 | `diag/tbt-measure` (15 pages)    | 15          |
| 47511991134 | 42e26e8 | `diag/tbt-measure` (15 pages)    | 15          |

`traces.csv` has one row per trace (page, commit, measured index, Lighthouse's
own index, applied multiplier, TBT); `jobs.csv` has the job medians the gate
uses. Traced diagnostic runs (`diag/tbt-traces`) are excluded: the CPU
profiler roughly doubles TBT.

## Method

All five traces of a job share a runner, so runner speed varies between jobs,
not within one, and every commit changed some page. The model therefore
separates three things with a two-way fixed-effects regression on the job
medians:

`log(TBT + 10) = page effect + run effect + slope × log(measured index)`

The run effect absorbs code changes between commits, the page effect each
page's own weight, and the slope is how TBT moves with runner speed at equal
page and code: TBT ∝ index^slope. A slope of 0 means the calibration is flat;
the earlier fixed 4x slowdown would show a large negative slope (slow runners
reported more blocking). Pages whose mean TBT is under 30 ms are left out (269
jobs remain); the +10 keeps near-zero results finite.

To compare formulas, each trace's recorded long tasks (Lighthouse's
`long-tasks` audit, simulated durations) are divided by the applied multiplier
and multiplied by the candidate one, and TBT is recomputed after first
contentful paint. At the applied multiplier this reproduces the reported TBT
exactly for the median trace (90th percentile error 20 ms: the audit lists
only the 20 longest tasks). Lowering a multiplier is modelled well; raising
it misses tasks just under the 50 ms threshold, so those slopes are
optimistic.

## Results

| Slowdown formula                      | Slope of TBT on runner speed |
| ------------------------------------- | ---------------------------- |
| applied: `4 × index / 2970`           | **+0.23 ± 0.12**             |
| `4 × (index / 2970)^0.75`             | −0.35 ± 0.11                 |
| `4 × (index / 2970)^0.5`              | −0.99 ± 0.11                 |
| fixed `4` (before #87)                | −2.28 ± 0.12                 |
| linear, capped at 4.8                 | −0.34 ± 0.10                 |
| linear, capped at 4.4                 | −0.83 ± 0.11                 |
| linear, capped at 4.0                 | −1.45 ± 0.12                 |

![Residual TBT against runner speed](residuals.svg)

- **The calibration is close to flat.** At equal page and code, TBT ∝
  index^0.23: a 4400 runner reports about 9% more than a 2970 runner
  (1.48^0.23). That is 1.9 standard errors from zero, so the data cannot
  rule out a perfectly flat calibration. (The first nine runs gave
  +0.19 ± 0.12; run 47511991134 put four of its pages on 4100–4300
  runners, each well above its earlier results, and moved the estimate up.) Interpolating the power
  family puts zero slope near an exponent of 0.9
  (`4 × (index/2970)^0.9`, slowdown 5.7 instead of 5.9 on a 4400 runner).
- **Caps over-correct.** Any cap at or below 4.8 makes fast runners report
  less than slow ones.
- **Noise, not runner speed, explains the swings.** After removing page,
  run and speed effects, job medians still scatter by a factor of 0.70–1.38
  (10th–90th percentile; standard deviation 0.27 in log terms). The
  70 → 196 ms and 159 → 340 ms swings above are within that spread plus the
  code changes between those runs; they are not a calibration bias.

## Proposal

1. **Keep `4 × index / 2970`.** The measured bias (+9% on the fastest
   runners) is small and not clearly distinguishable from zero.
   Switching to `4 × (index/2970)^0.9` would remove the point estimate, but
   on this data the change is within the uncertainty; re-test it when about
   twice as many calibrated jobs exist.
2. **Do not cap the multiplier.** Every cap tested over-corrects.
3. **Plan for the noise.** With a job-to-job factor of 0.70–1.38, a page
   passes the 150 ms budget nine times in ten only when its typical TBT is
   about 110 ms (150 ÷ 1.38). Options for the owner, none of them taken
   here: more traces per job (the median of 5 still varies this much), or
   judging the gate on the median of more than one job per page.

## Reproducing

`gh run download <run> --pattern 'ui-mobile-*'` for each run above gives the
mobile reports (`lighthouse/m19-ci/mobile/<page>.json`); each run's
`diagnostics.calibration` holds the measured index and multiplier, `metrics.tbt`
the TBT and `diagnostics.longTasks` the tasks used for the counterfactuals.
