# Analytics contract

## Existing properties and runtime gates

The existing identifiers remain: GA4 `G-X53DYH5BFR`, AdSense `ca-pub-7278381785440044`, and the existing Vercel Analytics integration. Identifiers are public client configuration, not API secrets.

Optional scripts load only on `www.konverter-online.com` after the corresponding consent choice. Preview/local hostnames do not send analytics, even if a preference is present. `NEXT_PUBLIC_DEPLOY_ENV=preview` also disables production sending. The production tag uses `send_page_view: false` and a single pathname-based navigation effect. Query strings and fragments are removed from page locations; the initial referrer is reduced to its origin.

The consent key is `konverter-consent-v1`. A missing, malformed or unreadable preference means no consent. If saving fails, optional tracking remains disabled and the UI explains the failure. Withdrawing a saved choice reloads the document to remove optional scripts. This policy is described on `/privacy`.

## Events

| Event | Trigger | Meaning / exclusions |
| --- | --- | --- |
| `tool_view` | A tool route is entered | Deduplicated for the current route; not a conversion |
| `tool_start` | An explicit user operation starts | Includes a fixed action and, when known, input kind |
| `conversion_success` | A valid result is produced | Never just a click, rerender, keystroke or an automatically loaded sample |
| `copy_output` | Clipboard promise resolves | A denied clipboard request is not counted as copied |
| `export_download` | Valid output is generated and browser download starts | Not proof that the user retained or opened the file |
| `tool_error` | Validation, provider or local operation fails | Only a fixed error category; no raw exception message |
| `support_click` | User opens the support link | Not a payment or confirmed donation |

Allowed parameters are `tool_id`, `action`, `output_format`, `input_kind`, `size_bucket`, `duration_bucket`, and `error_code`. Both parameter names and values are enumerated in `lib/analytics.ts`. Unknown keys, prototype property names, arbitrary strings, numbers, arrays and objects are dropped. Size buckets are `empty`, `under_1kb`, `1kb_100kb`, `100kb_1mb`, `over_1mb`; no exact file size is required.

Never send source code, JSON values, filenames, original or shortened URLs, QR payloads or Wi-Fi credentials, password values, clipboard contents, project/task names, notes, session records or monetary amounts. Sample-driven user interactions can use `input_kind=example`. Initial display is not counted as successful use.

`window` receives a local `konverter:analytics` CustomEvent for the test harness. It contains the same allowlisted categories, not user data. It does not create a network request. This is how test cases inspect emission without loading the real analytics provider.

## Technical verification performed

The test suite checks the allowlist against sensitive keys/values and inherited Object properties; missing/corrupt/blocked storage; local and preview gating; consent opt-in/withdrawal; page-view deduplication; URL/referrer redaction; explicit conversion vs keystroke/sample loading; real clipboard success and refusal; and absence of sensitive values in events during conversions.

Production-host consent tests use an intercepted browser origin served entirely from the local production build. GA, AdSense and Vercel scripts are stubbed. These tests validate our integration code without sending artificial traffic to the actual properties. They do **not** prove ingestion in GA DebugView or correctness of external account settings.

## Account verification still required

1. In the actual GA4 web stream, disable automatic enhanced-measurement page views based on browser history to avoid duplicating the manually sent page views. Review enhanced measurement for form interactions, file downloads, outbound clicks and site search: the product contract requires no automatic collection of tool values, file names or submitted URLs. The code only emits the documented safe custom events; unverified remote settings must not be assumed safe.
2. Confirm one GA tag/container in production, DebugView delivery, hostname filters and the expected consent state. Check Vercel Analytics in the existing project; local stubs are not an account confirmation.
3. Configure `conversion_success` and/or meaningful `export_download` actions as the desired key events, separated by tool. Avoid treating every `tool_start`, error, copy or support click as revenue or a customer acquisition.
4. Review GA4 referral/source attribution for the production hostname, including search/AI sources, without assuming that all traffic from a source converts. Align GA/GSC date ranges, hostname/property scope and Web search type before comparing counts.
5. Check the existing AdSense account, consent requirements and ad placement settings through the authorized account before relying on advertising behavior. This rebuild preserves its identifier and explicit user choice; it does not certify external compliance settings.

No GA4, GSC, Bing Webmaster Tools, AdSense or Vercel account setting was changed through this implementation.
