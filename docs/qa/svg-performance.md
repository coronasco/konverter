# SVG conversion responsiveness

Measured on 4 December 2026. The current observation was recorded at **13:28:59 Europe/Rome** on production build `H3HpCfdpxc4WPIoBYNt-9`. Baseline build: `NYW3p79iTT1nvgrkiyl0I`.

## Result

The longest observed main-thread task fell by approximately **72%** for both generated SVG fixtures. Total conversion time changed modestly; the main improvement is shorter periods during which the interface cannot handle input.

| Fixture | Source bytes | Longest task before | Longest task after | Reduction | Time to result before | Time to result after |
|---|---:|---:|---:|---:|---:|---:|
| 2,500 paths | 296,194 | 179 ms | 50 ms | 72.1% | 783 ms | 734 ms |
| 7,500 paths | 890,644 | 377 ms | 105 ms | 72.1% | 1,432 ms | 1,341 ms |

Raw task durations, exact build IDs and browser metadata are in [svg-performance.json](./svg-performance.json).

## What changed

- Removed the duplicate sanitization pass in the converter. The sanitized original and detected colors are returned with the conversion result.
- SVG source strings longer than 65,536 UTF-16 code units use cooperative sanitization: the same allowlist and DOMPurify checks run between browser task yields, with attribute-cleaning batches yielding after roughly 8 ms.
- SVGO optimization for those larger sources runs in a local Web Worker. Successful completion, errors and cancellation terminate the worker.
- Source changes, option changes, the Cancel conversion button and unmounting cancel the active conversion. A cancelled operation cannot publish a stale result.
- The preview data URI is memoized, avoiding repeated encoding during zoom or background adjustments.

XML parsing, DOMPurify and rendering still use the main thread. The larger fixture retained a 105 ms task in this run; the change does not promise zero long tasks or uniform performance on all devices.

## Verification

The targeted browser run passed all three scenarios in **11.1 seconds**:

1. Actual SVG output rasterized identically to the source, CSS output painted in the browser, downloaded TSX passed semantic typechecking/import/rendering, and invalid or unsafe input recovered correctly.
2. The two large uploads each created a real optimization worker and completed with the recorded task durations.
3. Cancelling a large conversion kept exports disabled; a subsequent small SVG converted successfully without the old result returning.

The SVG/assets unit suite passed **18 tests**, including exact parity between synchronous and cooperative sanitization, cancellation, and external image URLs hidden in CSS `image-set()` functions, variable substitution and escaped function identifiers.

## Method and limits

- Chromium **158.0.8127.0**, desktop viewport **1280 × 720**.
- Localhost, no network throttling and no CPU throttling.
- One observation per deterministic fixture, after the initial sample preview loaded. The larger fixture runs second in the same page.
- `PerformanceObserver` records `longtask` entries from upload through the second animation frame after the converted result. The input, conversion and result rendering are all included.
- The Long Tasks benchmark is Chromium-specific because WebKit does not expose that API. The cancellation scenario remains enabled for other browser projects.
- These numbers are **not field INP, Core Web Vitals from production traffic, a Lighthouse score, or measurements on a physical phone**. Hardware, SVG structure, background workload and browser implementation can materially change the result.

## Reproduce

```bash
USE_BUNDLED_CHROMIUM=1 node scripts/run-browser-checks.mjs \
  tests/e2e/svg-performance.spec.ts tests/e2e/svg-assets.spec.ts \
  --project=chromium \
  --output=/tmp/konverter-svg-perf-after \
  --grep 'measures large SVG|cancels a large SVG|SVG converter exports'
```

The benchmark writes a physical `svg-performance.json` file inside its per-test output directory and also attaches it to the Playwright result. The repository report preserves the measured before/after comparison independently of temporary test output.
