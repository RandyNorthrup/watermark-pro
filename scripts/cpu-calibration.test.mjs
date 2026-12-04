import assert from 'node:assert/strict'
import test from 'node:test'

import {
  calibratedMobileThrottling,
  calibratedSlowdown,
  measureBenchmarkIndex,
  median,
  MOBILE_CPU_SLOWDOWN,
  REFERENCE_BENCHMARK_INDEX,
} from './lib/cpu-calibration.mjs'

test('a reference runner gets Lighthouse’s own 4x slowdown', () => {
  assert.equal(MOBILE_CPU_SLOWDOWN, 4)
  assert.equal(calibratedSlowdown(REFERENCE_BENCHMARK_INDEX), 4)
})

test('faster runners are slowed more and slower runners less, in proportion', () => {
  assert.equal(calibratedSlowdown(REFERENCE_BENCHMARK_INDEX * 1.5), 6)
  assert.equal(calibratedSlowdown(REFERENCE_BENCHMARK_INDEX / 2), 2)
})

test('the calibrated throttling keeps Lighthouse’s network settings', () => {
  const settings = calibratedMobileThrottling(REFERENCE_BENCHMARK_INDEX * 1.25)
  assert.equal(settings.cpuSlowdownMultiplier, 5)
  assert.equal(settings.rttMs, 150)
  assert.equal(settings.throughputKbps, 1638.4)
})

test('rejects a benchmark that is not a positive number', () => {
  for (const value of [0, -1, NaN, Infinity]) {
    assert.throws(() => calibratedSlowdown(value), /positive number/)
  }
})

test('takes the median of the samples', async () => {
  assert.equal(median([3, 1, 2]), 2)
  assert.equal(median([4, 1, 3, 2]), 2.5)
  assert.throws(() => median([]), /No benchmark samples/)
  const readings = [3100, 2800, 2950]
  const page = { evaluate: async () => readings.shift() }
  assert.equal(await measureBenchmarkIndex(page), 2950)
})
