# Benchmarks

Measured with `npm run test:browser` (`src/client/engine/benchmark.browser.test.ts`)
in headless Chromium on the development machine. Re-run and append a row when
the engine changes.

**Baseline only (checked 2026-12-01).** These are the 2026-09-06 rows. The
engine changed in M11, M12 and M17 without new rows, and the 500-photo
throughput and peak-memory, 60 s 1080p transcode and iPhone encode benchmarks
are open ([production-readiness §3](plans/production-readiness.md#3-missing-tests-and-evidence)).

## Watermark engine throughput

Synthetic 4000×3000 image (gradient plus a bright disc), text mark with
smart placement and auto contrast, JPEG output at quality 0.9.

| Date       | Machine                             | Single worker | Pooled                   | Budget (PLAN.md §5.5) |
| ---------- | ----------------------------------- | ------------- | ------------------------ | --------------------- |
| 2026-09-06 | Windows 11, Chromium headless shell | 0.15 s/image  | 8 workers: 22.8 images/s | ≥ 2 images/s          |

## Bulk queue throughput (M5)

Twenty synthetic 1600×1200 JPEG files decoded from `File` objects on the main
thread and pushed through `JobQueue` + `WorkerPool` with the default text
preset, JPEG output at quality 0.9 (`src/client/bulk/bulk.browser.test.ts`).
Includes decode, transfer, render, encode and result collection.

| Date       | Machine                             | Workers | Throughput     | Budget (PLAN.md §5.5) |
| ---------- | ----------------------------------- | ------- | -------------- | --------------------- |
| 2026-09-06 | Windows 11, Chromium headless shell | 8       | 109.9 images/s | ≥ 2 images/s          |
