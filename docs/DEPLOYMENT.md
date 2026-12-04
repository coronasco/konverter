# Preview, release and rollback

## Existing infrastructure

Repository: `coronasco/konverter`. Production branch: `main`. Canonical domain: `https://www.konverter-online.com`. The existing GitHub deployment records identify a Vercel production deployment for source revision `47a20cd759c2b6c3d47ff136669f9b115a095fdd`; see `qa/deployment-baseline.json`. Keep this project, its domain, existing property identifiers and the useful historical routes.

The rebuild branch is `codex/konverter-rebuild-2026-12-04`. Pushing this branch and opening a reviewable PR is separate from merging it into the production branch. The session authorizes the Git push; production should follow the existing release authorization and the reviewable result.

## Reproduce the release candidate

```sh
npm ci
npm run lint
npm run typecheck
npm test
npm run build
USE_BUNDLED_CHROMIUM=1 node scripts/run-browser-checks.mjs --project=chromium
```

The Chromium fallback variable is only needed on the documented compatible Linux execution host. On a normal workstation with Playwright's browser installed, omit it. Node 22.12+ is required. Never build preview and production concurrently into the same `.next` directory.

For an interactive local preview:

```sh
npm run build
npm run start
```

Open `http://localhost:3000`. For the route audit, leave the server running and use another terminal:

```sh
npm run audit:routes -- --origin=http://localhost:3000 --out=docs/audits/routes-after.json
```

## Vercel preview

Use the existing repository integration to build the review branch. Vercel sets `VERCEL_ENV=preview`; metadata, `robots.txt` and `X-Robots-Tag` then prevent indexing. Optional tracking also requires the production hostname, so a `vercel.app` preview never sends GA/ads events. For a manually configured preview build, set both `DEPLOY_ENV=preview` and `NEXT_PUBLIC_DEPLOY_ENV=preview` before building.

### Verified isolated preview mode

On 4 December 2026, a separate source copy was successfully built with both manual preview flags enabled. Its build ID is `0JZY_g0KKKco7LoRLCr5v`. The 32-route preview audit passed with all pages returning HTTP 200, `noindex, nofollow` robots metadata and `X-Robots-Tag: noindex, nofollow`. Its `robots.txt` explicitly returned `User-Agent: *` with `Disallow: /`.

Evidence is saved in [the preview route audit](audits/routes-preview.json) and [the explicit header/robots checks](audits/preview-policy.json). The original production `.next` was not rebuilt or changed by this check: its ID remained `H3HpCfdpxc4WPIoBYNt-9` before and after. The isolated check server has been stopped. The final production verification counts remain **123 unit tests and 31 Chromium scenarios**.

**A hosted preview and its deployment-specific checks remain pending.** The isolated build validates the application's preview configuration; it cannot confirm the Git integration, Vercel environment settings or edge behavior. Keep the existing production artifact separate and repeat the header, metadata and robots checks on the actual preview URL after a successful deployment.

Check the actual deployment result and generated URL. A local build, a Git push or a pending check is not evidence that Vercel deployed successfully. If the deployment has protection enabled, use the authorized Vercel session to review it; do not remove protection or expose credentials as a workaround.

A preview hostname has its own localStorage. It cannot read existing Time Tracker history from the production hostname. Use an exported test backup when reviewing migration and do not clear a user's production data.

## Production release verification

After review and release authorization, use the existing production branch/project workflow. Confirm the deployment corresponds to the intended commit and verify:

1. Homepage and all twelve tool routes, including a real SVG export and independently decoded QR.
2. The controlled URL Shortener path if the provider is available. Routine checks should reuse the existing benign link or mock failures instead of creating many links.
3. All sitemap routes return 200; unknown routes return 404; the historical time guide alias returns permanent 308 without losing query parameters.
4. Canonicals use the unchanged www domain. `/robots.txt`, `/sitemap.xml`, `/llms.txt` and the real 1200×630 PNG social image are reachable. Production must not inherit `noindex` or preview headers.
5. The bare domain redirects permanently with the full path and query preserved. The app's 308 rule is tested; the old public response was 307, so inspect the existing Vercel domain rule if the edge behavior persists.
6. Consent behavior and optional scripts on the real production hostname. Use the actual authorized GA account for DebugView; the local synthetic-host test does not confirm ingestion.
7. Time Tracker history and active timer migration on the same origin. Retain the old key and a backup; no destructive migration is part of this release.

## Rollback

The known pre-rebuild source revision is **`47a20cd759c2b6c3d47ff136669f9b115a095fdd`**. The baseline deployment ID and its immutable Vercel URL are recorded in `qa/deployment-baseline.json`. Prefer promoting that existing working artifact with Vercel's rollback mechanism if a production regression requires it. This avoids rebuilding an older dependency set.

A source revert of the rebuild commit(s) is an alternative through the ordinary repository workflow; avoid resetting or force-pushing the user's branches. Keep redirect rules even if rolling back presentation. Do not remove the v2 Time Tracker data: the old app will not understand newer sessions. Export the v2 backup first and retain both legacy and new keys until a forward fix can read them.

Do not treat rollback as a way to restore data that was never persisted by the older timer. The previous implementation did not persist active in-progress sessions; already lost intervals cannot be reconstructed reliably.

## External access boundaries

The execution environment cannot mount or inspect the user's Mac checkout. Its unpublished changes require reconciliation when the review branch is brought back into that checkout. No local Mac file has been overwritten.

The project has no new paid service, new hosting account, authentication flow or AI API dependency. GA/GSC/Bing/AdSense account settings, Vercel dashboard rules and real crawler/WAF logs require the respective existing account access. Record the observed branch/PR/deployment state in the final report rather than inferring success from a command alone.
