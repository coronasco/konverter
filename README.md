# Konverter

A browser studio for SVG, frontend assets, code and everyday work. The canonical production domain is [www.konverter-online.com](https://www.konverter-online.com).

The December 2026 rebuild preserves the existing twelve tool URLs and fifteen guide URLs. See [implementation decisions](docs/IMPLEMENTATION.md), [verification evidence](docs/QA.md), [SEO and migration audit](docs/SEO-MIGRATION.md), [analytics contract](docs/ANALYTICS.md), and [deployment / rollback](docs/DEPLOYMENT.md).

## Tools

| Tool | Route | Outputs |
| --- | --- | --- |
| SVG Converter | `/` | Sanitized / optimized SVG, CSS backgrounds, Base64, JSX / TSX, PNG / JPEG / WebP, raster PDF, icon-size ZIP, responsive CSS and animation |
| SVG Icon Pack | `/svg-icon-pack-generator` | React components, Vue components, SVG sprite, organized ZIP |
| Favicon + PWA | `/favicon-generator` | PNG icons, real ICO, optional source SVG, maskable icons, manifest and HTML tags in ZIP |
| Design Tokens | `/design-token-generator` | CSS, JSON, Tailwind v3 configuration, Tailwind v4 CSS, reusable configuration |
| JSON Formatter | `/json-formatter` | Lossless JSON formatting / minification, validation, structure, search, safe JSON → YAML |
| CSS Minifier | `/css-minifier` | Parser-based CSS minification, real optional vendor prefixes, byte savings |
| Base64 | `/base64-converter` | UTF-8 text, binary files, standard / URL-safe Base64 and data URIs |
| Color Palette | `/color-generator` | Image-derived HEX / RGB / HSL palettes, CSS and JSON, measured contrast |
| Password Generator | `/password-generator` | Cryptographically generated passwords with configurable character rules |
| QR Generator | `/qr-generator` | Independently decoded PNG and SVG for URL / text / Wi-Fi / email / phone; optional logo |
| URL Shortener | `/url-shortener` | TinyURL links and handoff to the QR tool |
| Time Tracker | `/time-tracker` | Persistent running / paused timer, history, manual edits, daily totals, CSV and JSON backup |

## Develop and preview

Use Node.js **22.12 or newer** and npm. The lockfile is authoritative.

```sh
npm ci
npm run dev
```

Open `http://localhost:3000`. To review the actual production build:

```sh
npm run build
npm run start
```

No secret keys are needed for local conversions. URL shortening requires an outgoing connection to TinyURL. The app does not fetch files on behalf of arbitrary user-provided hosts. A palette image URL is requested directly by the browser and must support CORS.

## Verification

```sh
npm run lint
npm run typecheck
npm test
npm run build
npx playwright install chromium webkit
```

In one terminal run `npm run start`; in another:

```sh
npm run test:e2e -- --project=chromium
npm run test:e2e -- --project=webkit
npm run audit:routes -- --origin=http://localhost:3000 --out=docs/audits/routes-after.json
```

The project also provides a runner that starts and stops the production server in the same process environment:

```sh
node scripts/run-browser-checks.mjs --project=chromium
```

On compatible Linux CI hosts where the normal Playwright Chromium download is unavailable, the tested npm-packaged Chromium fallback can be used:

```sh
USE_BUNDLED_CHROMIUM=1 node scripts/run-browser-checks.mjs --project=chromium
```

This fallback does not represent Safari testing. WebKit requires its normal host libraries. Test fixtures never need real user data. The live TinyURL test was performed once; routine tests mock provider errors and do not create external links.

The verification workflow also runs the production build and both browser projects on a GitHub-hosted runner, with the required WebKit system libraries. Check the actual run result before treating WebKit as verified. Evidence is retained as a workflow artifact for14 days.

## Data and privacy

Conversions run in the browser. Time Tracker stores records on the current hostname and preserves the legacy `timeTrackerSessions` key during migration. Export a JSON backup before changing browsers, clearing storage, or reviewing records on a different hostname. A preview deployment has separate browser storage from production.

The existing GA and AdSense property identifiers are retained. Optional analytics / advertising are gated by consent and the production hostname; local and preview builds do not load them. Events allow only fixed technical categories. URL Shortener explicitly sends the destination URL to TinyURL through `/api/shorten`. See `/privacy` for the public explanation and [the analytics contract](docs/ANALYTICS.md) for account settings still requiring verification.

## Deployment

Keep the existing GitHub → Vercel project and domain configuration. Review the rebuild branch in a preview deployment before merging to the production branch. Set `VERCEL_ENV=preview` automatically through Vercel, or `DEPLOY_ENV=preview` and `NEXT_PUBLIC_DEPLOY_ENV=preview` when building another preview environment. Preview metadata and response headers use `noindex`; the production build remains indexable.

The known pre-rebuild source revision is `47a20cd759c2b6c3d47ff136669f9b115a095fdd`. Restoring a deployed Vercel artifact is preferable to rebuilding an old dependency set. Full release and rollback instructions are in [DEPLOYMENT.md](docs/DEPLOYMENT.md).
