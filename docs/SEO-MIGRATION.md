# SEO migration and AI discovery — 4 December 2026

## Evidence and limits

The rebuild preserves the production origin, `https://www.konverter-online.com`, and all 32 URLs found in the baseline sitemap. The production-mode local audit reports zero violations for its configured checks. This is a technical validation of the rebuilt application; it does not establish a ranking improvement, successful reindexing, or the cause of an earlier traffic change.

The evidence files distinguish the two environments:

- [Baseline route audit](audits/routes-before.json): public production responses captured on 4 December 2026 at 11:59 UTC.
- [Rebuilt route audit](audits/routes-after.json): the local production build, with canonical URLs checked against the unchanged public origin. Its `checkedAt` records the actual run.
- [Metadata and redirect checks](qa/metadata-files.json): real image decoding, text discovery endpoint, permanent redirects with query preservation, and an invalid URL API request.
- [Public deployment evidence](qa/deployment-baseline.json): the available GitHub deployment records and the latest reported deployment statuses.
- [Audit runner](../scripts/audit-routes.mjs): the exact checks used for both route inventories.

No Search Console, Bing Webmaster Tools, analytics-property reports, CDN logs or authenticated Vercel account history were available for this audit. Public GitHub deployment records were examined separately. Private business figures are deliberately excluded from this public document.

## What the public history establishes

The inspected repository history contains 58 commits through baseline `47a20cd759c2b6c3d47ff136669f9b115a095fdd`. It does not contain a September 2026 release. A Git commit date alone also cannot establish the date that its code reached production.

| Date in public history | Evidence | Interpretation |
| --- | --- | --- |
| 21 September 2025 | [Commit `05ab06b`](https://github.com/coronasco/konverter/commit/05ab06b4b55818c1223ffaa97c469b25f9088c4f), preceded by Time Tracker and guide changes | A real September change group exists, one year earlier than the period under investigation. |
| 8 April 2026 | [Commit `6f012de`, “big update”](https://github.com/coronasco/konverter/commit/6f012de53c60bb3c4459c7f876007169aae61399) | The public history records a substantial version change on this date. |
| 8 April 2026 | [Baseline commit `47a20cd`](https://github.com/coronasco/konverter/commit/47a20cd759c2b6c3d47ff136669f9b115a095fdd) | This is the latest inspected public baseline, not evidence of a September 2026 deployment. |

All 55 deployment records available from the [public GitHub deployments endpoint](https://api.github.com/repos/coronasco/konverter/deployments?per_page=100) were checked. None is dated September 2026. The latest public Production record is deployment `4307741535`, created on 8 April 2026 at 17:04:14 UTC for the same `47a20cd` SHA, with a successful status and the immutable environment URL `https://konverter-doyl73uzg-coronascos-projects.vercel.app`. This strengthens the public chronology, but does not rule out manual Vercel deployments, domain reassignment or other changes that were never recorded on GitHub.

The confirmed defects below were present in the audited baseline. Attributing them to a particular September deployment requires the actual deployment SHA, deployment timestamps and account-level search evidence. No causal claim is made from the calendar discrepancy or from the technical audit alone.

## Confirmed baseline findings and rebuilt results

| Check | Public baseline | Rebuilt production-mode application |
| --- | --- | --- |
| Sitemap routes returning HTTP 200 | 32 of 32 | 32 of 32; identical path set |
| Routes without an H1 | 16 | 0 |
| Routes with two H1 headings | 3 | 0; every audited route has one H1 |
| Missing Open Graph image | 31 | 0 |
| Open Graph URL different from the page canonical | 31 | 0 |
| Unsupported aggregate rating | Present on the homepage | Removed |
| `SearchAction` advertising an unsupported query endpoint | Present on all 32 pages | Removed |
| Pages missing the QR, URL Shortener and Time Tracker links from their global link inventory | 31 | 0; all twelve tools are ordinary initial-HTML links |
| Useful main content in initial HTML | Present on all 32 pages | Preserved on all 32 pages |
| Invalid JSON-LD syntax | 0 | 0 |
| Historical `/blog/time-tracker-guide` alias | HTTP 404 | HTTP 308 to `/blog/time-tracking-guide` |
| Unknown page | HTTP 404 | HTTP 404 |

The three utilities were linked from `/frontend-tools` in the old application, so the baseline evidence does not establish that they were completely orphaned. Their absence from most global navigation inventories was still a discoverability and usability weakness. Likewise, existing self-canonicals and server-rendered text were retained; this was not a wholesale repair of missing rendering or blanket `noindex` directives.

The replacement metadata uses each route's own title, description, canonical and Open Graph URL. The shared Open Graph resource is an actual 1200 × 630 PNG, decoded and measured by the metadata check. Tool pages describe real capabilities in `WebApplication` data; articles and breadcrumbs describe their visible content. The removed rating did not have supporting review records, and the old search action did not match a functional server search route.

“Zero violations” refers to the audit runner's checks. It is not a universal SEO score, a structured-data eligibility guarantee, or proof that an external crawler has accepted the new pages.

## URL and content preservation

The 32 canonical pages comprise twelve tools, two category pages, fifteen existing guides, the blog index, Support and Privacy. Every old sitemap path remains a successful page. Both category routes remain available even though the rebuilt primary navigation groups tools directly.

API routes sit outside that content inventory. The old configuration redirected `/api/health` to the homepage; the rebuilt [health handler](../app/api/health/route.ts) keeps that URL useful by returning JSON from `GET /api/health`. It does not redirect an API consumer to HTML. `/api/shorten` is the explicit JSON endpoint for URL shortening. These endpoints remain excluded from search crawling through `/api/` in robots rules and are not added to the content sitemap. Unknown paths retain an actual 404 response instead of a blanket homepage redirect.

| Tool | Preserved route |
| --- | --- |
| SVG Converter | `/` |
| Favicon and PWA assets | `/favicon-generator` |
| SVG Icon Pack | `/svg-icon-pack-generator` |
| Design Tokens | `/design-token-generator` |
| Color Palette | `/color-generator` |
| JSON Formatter | `/json-formatter` |
| CSS Minifier | `/css-minifier` |
| Base64 Converter | `/base64-converter` |
| Password Generator | `/password-generator` |
| QR Generator | `/qr-generator` |
| URL Shortener | `/url-shortener` |
| Time Tracker | `/time-tracker` |

All fifteen guide slugs and publication dates are retained. The rewritten guides contain specific examples, actual output behavior, limits and links to the relevant tools. Their `modified` date is 4 December 2026 because their substantive text changed. The JSX introduction and advanced React integration guide address distinct tasks; SVG optimization and CSS backgrounds also retain separate purposes.

The sitemap uses each article's actual modification date, falling back to its publication date. Other routes omit `lastmod` when no trustworthy content-change date is maintained. They no longer acquire a fictitious fresh timestamp at every build. This follows [Google's sitemap guidance](https://developers.google.com/search/docs/crawling-indexing/sitemaps/build-sitemap), which treats accurate significant modification dates as useful and ignores `priority` and `changefreq` values.

### Redirects and deployment boundary

The application returns a permanent 308 for the historical guide alias and preserves `?source=qa` in its destination. It also returns 308 from a request with the bare-domain Host header to the equivalent `www` URL, preserving path and query. The Host check uses a real Node HTTP request: a `fetch` attempt that did not send the intended Host header was not accepted as redirect evidence.

The public bare domain returned 307 during the baseline investigation. The application now contains the permanent host redirect, but an upstream Vercel domain redirect can run before application routing. The deployed result must be inspected after release, and the Vercel domain setting adjusted if it still emits 307. The local 308 check cannot establish what an unaudited hosting configuration will do.

Preview deployments use explicit environment detection to send `noindex, nofollow` metadata and an `X-Robots-Tag`, with a disallow-all preview robots response. Public canonicals continue to use the production domain. Verify those headers on the actual preview URL because hosting environment variables are external configuration.

## AI discovery implementation

The core implementation is readable HTML: server-rendered descriptions, visible limitations, executable examples, semantic headings and direct links. Tools remain usable without creating an account. Their documentation distinguishes local processing from the TinyURL request and optional remote-image fetch. There are no fabricated citations, hidden answer text or claims of guaranteed AI placement.

Production `robots.txt` explicitly permits `OAI-SearchBot` to read public pages while excluding the API and private paths. The old wildcard rule already allowed public crawling; absence of a named OAI rule was not evidence that OpenAI was blocked. [OpenAI's crawler documentation](https://developers.openai.com/api/docs/bots) distinguishes search crawling from `GPTBot` training use and user-triggered `ChatGPT-User` requests. Training policy remains independent: the rebuild does not introduce a new training opt-out. Search access also requires that the hosting firewall accept the crawler's [published IP ranges](https://openai.com/searchbot.json); robots permission alone does not establish that access.

`/llms.txt` returns HTTP 200 and provides 29 links: twelve tools, fifteen guides, Privacy and Support. It is a maintained discovery summary generated from the same catalog and guide inventory. [Google's official AI search guidance](https://developers.google.com/search/docs/fundamentals/ai-optimization-guide) says that special AI files such as `llms.txt` are not used to improve Google visibility or ranking, and that no special AI schema is required. This file therefore supplements the ordinary website; it does not replace indexing, useful content, or a sitemap.

[Bing's AI Performance documentation](https://blogs.bing.com/webmaster/2026/2/Introducing-AI-Performance-in-Bing-Webmaster-Tools-Public-Preview/) describes citation and cited-page reporting in Webmaster Tools. That reporting can help evaluate discovery after release. Its existence is not evidence that Konverter has already been cited, and citation totals are not equivalent to ranking positions or visits.

## External checks still requiring access

| System | Exact unresolved work | Evidence needed |
| --- | --- | --- |
| Google Search Console | Inspect coverage, selected canonicals, crawl responses, sitemap processing, security/manual-action reports and the timing of query/page changes. Check the property's [generative-AI content controls](https://support.google.com/webmasters/answer/16908024). | Authorized access or exported reports for the verified property; include affected URLs and dates. |
| Bing Webmaster Tools | Confirm sitemap acceptance, indexed URLs and crawler errors; inspect AI Performance if available for the property. | Authorized property access or dated report exports. No submission or property verification is claimed. |
| GA4 / existing analytics | Confirm real event receipt, consent behavior on the production domain and comparable acquisition/conversion reports. | Access to the existing property and a production DebugView/realtime check. Local event tests cannot prove ingestion by the external account. |
| Vercel hosting | Resolve the bare-domain 307 if it persists, verify preview environment detection, and correlate the reported period with deployment SHAs. | Domain/project settings, environment configuration and deployment history. |
| CDN / WAF | Verify genuine Google, Bing and OAI crawler access, challenges, blocks and response codes. | Request/firewall logs and published crawler identity/IP verification. A successful browser request or spoofed user-agent request alone is insufficient. |
| IndexNow | Consider notification of changed canonical pages if a valid deployment-owned key is available. | A hosted verification key and authorized integration. No key or submission was fabricated. |

## Release validation and measurement

After the production domain serves the rebuilt version, rerun the same public route audit and retain the result separately from the baseline and local files:

```bash
node scripts/audit-routes.mjs --origin=https://www.konverter-online.com --out=docs/audits/routes-production.json
```

Inspect the deployed sitemap, robots response, Open Graph PNG, historical alias and bare-domain redirect, including their query strings. Confirm that production pages are indexable while the separate preview remains excluded. Then use authorized search-account access to submit or refresh the sitemap, inspect representative URLs and resolve any account-reported indexing issue.

Annotate the actual deployment and analytics-consent changes before comparing results. Compare equivalent date ranges by page/query and, where useful, device and country; distinguish impressions, clicks, conversions and AI citations. A measurement change, search-demand change and indexing defect require different evidence. Record the observed results without promising a recovery date or inferring causation from a single before/after total.
