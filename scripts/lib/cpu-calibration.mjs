/**
 * Calibrated CPU slowdown for the mobile Lighthouse audit (owner decision
 * 2026-12-04, PLAN.md).
 *
 * Lighthouse's mobile preset slows the host CPU by a fixed 4x, so the
 * simulated phone is only as fast as whichever CI runner the job landed on:
 * runners span benchmark index 2000–4500, and the same page measured
 * 147–424 ms Total Blocking Time. Here the slowdown scales with the measured
 * host speed so every run simulates the same device: the one a 4x slowdown
 * gives on the median CI runner. Budgets are unchanged.
 *
 * The reference is the median benchmark index of 252 mobile audit jobs in the
 * seven Deploy runs from 2026-12-03 20:50 to 2026-12-04 05:22 UTC (1260
 * samples, range 2002–4532; per-job median 2970). Lighthouse's throttling
 * guide calibrates to a slower reference phone, which would be stricter.
 */
import { throttling } from 'lighthouse/core/config/constants.js'
import { pageFunctions } from 'lighthouse/core/lib/page-functions.js'

/** Median benchmark index of the CI runners that audit mobile pages. */
export const REFERENCE_BENCHMARK_INDEX = 2970
/** Lighthouse's own mobile slowdown, applied as-is on a reference runner. */
export const MOBILE_CPU_SLOWDOWN = throttling.mobileSlow4G.cpuSlowdownMultiplier
/** Benchmarks taken before each trace; their median sets that trace's slowdown. */
export const BENCHMARK_SAMPLES = 3

/** The slowdown that makes a host of this speed simulate the reference device. */
export function calibratedSlowdown(benchmarkIndex) {
  if (!Number.isFinite(benchmarkIndex) || benchmarkIndex <= 0)
    throw new Error(`Benchmark index must be a positive number, got ${String(benchmarkIndex)}.`)
  return (MOBILE_CPU_SLOWDOWN * benchmarkIndex) / REFERENCE_BENCHMARK_INDEX
}

export function median(values) {
  if (values.length === 0) throw new Error('No benchmark samples.')
  const sorted = values.toSorted((first, second) => first - second)
  const middle = Math.floor(sorted.length / 2)
  return sorted.length % 2 === 1 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2
}

/**
 * Lighthouse's own benchmark (the same one it reports as
 * `environment.benchmarkIndex`), run in the audit page before navigation.
 */
export async function measureBenchmarkIndex(page, samples = BENCHMARK_SAMPLES) {
  const values = []
  for (let sample = 0; sample < samples; sample += 1) {
    values.push(await page.evaluate(pageFunctions.computeBenchmarkIndex))
  }
  return median(values)
}

/** Lighthouse throttling settings for one calibrated mobile trace. */
export function calibratedMobileThrottling(benchmarkIndex) {
  return { ...throttling.mobileSlow4G, cpuSlowdownMultiplier: calibratedSlowdown(benchmarkIndex) }
}
