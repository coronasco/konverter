# Local production-build performance evidence

Measured build: `H3HpCfdpxc4WPIoBYNt-9`. Collection: 2026-12-04T12:33:47.384Z to 2026-12-04T12:35:22.144Z. Browser: Chromium 158.0.8127.0.

**These are local laboratory observations, not field Core Web Vitals, a Lighthouse score, or a physical mobile-device benchmark.**

## Initial navigation: LCP and CLS

Three fresh browser contexts per page and viewport. Values are median [minimum–maximum]. No interaction or network/CPU throttling; light theme; DPR 1. Observation ends five seconds after the load event. CLS uses session windows and excludes shifts after recent input.

| Route | Viewport | LCP ms | CLS | FCP ms | Longest main-thread task ms |
|---|---:|---:|---:|---:|---:|
| `/` | 375px | 60 [56–260] | 0 [0–0] | 60 | 0 [0–59] |
| `/json-formatter` | 375px | 64 [52–100] | 0 [0–0] | 64 | 0 [0–0] |
| `/qr-generator` | 375px | 68 [56–84] | 0 [0–0] | 68 | 0 [0–0] |
| `/` | 1440px | 84 [68–96] | 0.00232 [0.00232–0.00232] | 84 | 50 [0–52] |
| `/json-formatter` | 1440px | 64 [52–100] | 0 [0–0] | 64 | 0 [0–116] |
| `/qr-generator` | 1440px | 60 [52–72] | 0 [0–0] | 60 | 0 [0–0] |

## First Load JS: original build and rebuilt application

Baseline values are the rounded gzip figures recorded in the original `next build` log. Current values use the installed Next.js build diagnostic against the current route manifests. The baseline uses Next.js 15.3.8 and this final build uses Next.js 15.5.29, so changes include the framework/security dependency upgrade as well as application changes. kB uses 1,000 bytes. This is a build statistic: lazy-loaded conversion engines/workers, CSS, fonts, HTML and later interactions are excluded. It is not the full network payload.

| Route | Original kB | Current kB | Change |
|---|---:|---:|---:|
| `/` | 166 | 194.22 | +17% |
| `/json-formatter` | 347 | 113.95 | -67.2% |
| `/css-minifier` | 350 | 113.36 | -67.6% |
| `/base64-converter` | 127 | 114.09 | -10.2% |
| `/password-generator` | 125 | 113.28 | -9.4% |
| `/design-token-generator` | 131 | 171.22 | +30.7% |
| `/qr-generator` | 163 | 114.84 | -29.5% |
| `/color-generator` | 143 | 113.09 | -20.9% |
| `/time-tracker` | 150 | 117.92 | -21.4% |
| `/url-shortener` | 120 | 111.65 | -7% |
| `/favicon-generator` | 189 | 191.57 | +1.4% |
| `/svg-icon-pack-generator` | 182 | 189.22 | +4% |

## Method and limitations

- Shared container hardware and concurrent work can affect scheduling.
- Reported host CPUs and memory are not a guarantee of CPU entitlement.
- Loopback transport omits real network latency, bandwidth constraints, TLS, CDN behavior and third-party integrations.
- 375px is a narrow desktop-browser viewport, not a physical phone or CPU/network emulation.
- Three runs show local variation; they do not estimate population percentiles.
- Only the initial five seconds after load and light theme are measured; later interaction shifts are outside this run.
- No prior-version LCP or CLS baseline is available. Before/after comparison is limited to the recorded bundle sizes.
- A single browser process is reused across fresh contexts. Server, runtime and operating-system caches may be warm.
- Field INP is not measured. These data do not establish production Core Web Vitals.
- Optional analytics and ads are disabled on localhost, so their production cost is outside this measurement.

Raw samples, browser version, build ID, observation method, container-reported CPU/memory and byte counts are in `performance.json`.

## Reproduce

```bash
node scripts/measure-local-performance.mjs
```

Run after a production build, with no rebuild in progress. The script starts and stops its own local production server and uses the bundled Chromium. Set `BASELINE_BUILD_LOG` if the original build log is stored elsewhere. It fails if the build ID changes during collection.
