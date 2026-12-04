# Rebuild decisions — 4 December 2026

## Scope and source

The complete master brief supplied for this project is the execution specification. The implementation uses the existing public `coronasco/konverter` repository, based on `47a20cd759c2b6c3d47ff136669f9b115a095fdd`, and a separate `codex/konverter-rebuild-2026-12-04` branch. The user's workstation checkout was not mounted in the execution environment. Unpublished workstation edits could not be inspected or integrated; no operation touched that disk. There is no destructive reset or force-push of the existing main branch.

The original app already built successfully. Rebuilding addressed product correctness, file integrity, navigation, presentation, metadata, guide accuracy and measurement, rather than a failure to compile. The public history has 58 commits and does not contain a September 2026 release. Its “big update” is dated 8 April 2026; another relevant group is September 2025. The reported September 2026 traffic change remains a hypothesis requiring deployment history and account-level data.

## Architecture

Next.js App Router, React, TypeScript, npm and Tailwind are retained. The app uses the patched Next 15 maintenance line; there is no framework or hosting migration. Heavy conversion engines are loaded on demand, while JSON, CSS, Base64 and palette extraction run in cancellable workers. Descriptive content, headings, ordinary links, metadata and JSON-LD are server rendered or prerendered.

- `lib/tool-catalog.ts` is the canonical tool and navigation group inventory.
- `components/StudioShell.tsx` provides navigation, search and theme controls around server-rendered children.
- `components/ToolPage.tsx` and `lib/tool-content.ts` provide the shared semantic page structure and tool-specific documentation.
- Dedicated `lib/*-engine.ts` modules own conversion, validation and serialization independently of the React UI.
- `app/api/shorten/route.ts` is the only conversion-related server integration. It calls TinyURL; it does not fetch the submitted destination itself.
- `lib/time-engine.ts` owns versioned local persistence and migration.
- `lib/analytics.ts` owns consent reads, production gating and the event allowlist.

New outputs are invalidated when their inputs/settings change. Async operations use cancellation/revision guards so a finished old conversion cannot overwrite a newer input or trigger a stale download. Clipboard success is reported only after the browser resolves the write.

## Visual system

Two generated design concepts informed the layout. The selected direction is a compact technical studio with a fixed header, categorized sidebar, a wide working canvas and quiet supporting content. Actual tools and generated previews provide the visual examples. No decorative usage counts, invented reviews or fake results are used.

| Token | Light | Dark |
| --- | --- | --- |
| Page | `#F6F8F7` | `#101612` |
| Panel | `#FFFFFF` | `#18211C` |
| Text | `#17211C` | `#F2F7F4` |
| Secondary text | `#56645E` | `#A7B8AE` |
| Border | `#DCE5DF` | `#2B3931` |
| Action / selection | `#087F5B` | `#6FE7B1` |

Geist Sans and Geist Mono are bundled locally. Shared CSS controls spacing, radii, focus, panels, code, buttons and motion. The initial theme script applies a saved preference before paint, falls back to the existing `theme` key, then follows the system. Changing a theme or viewport preserves current editor state. Transitions respect reduced motion.

Search opens with Cmd/Ctrl+K, filters the real catalog and supports arrow keys, Enter and Escape. Native dialogs provide focus containment. All twelve routes remain normal HTML links in the initial document. On smaller screens the sidebar becomes a drawer; code tools offer input/result tabs without remounting their state.

## Data preservation and format boundaries

Time Tracker migration retains the old `timeTrackerSessions` data and writes a versioned v2 document. Invalid/corrupt storage is not silently discarded or overwritten. Active intervals use UTC timestamps; elapsed time is derived rather than incremented by a timer counter. Local daily totals split intervals at real local midnights. Web Locks serialize changes when supported, with conflict-aware fallback; the storage event synchronizes tabs. Different currencies are not added into a misleading single monetary total.

SVG sanitization removes scripts, event handlers, remote references and unsafe CSS, including escaped `url()` forms. It preserves supported gradients, clipping, masks, viewBox and nested transforms. Exported React/Vue components use per-instance IDs. React output targets React 18+; Vue output uses Vue 3.5+ `useId`.

JSON formatting retains the original numeric lexemes and duplicate key occurrences. YAML export refuses cases that would silently change meaning. CSS minification uses a parser and preserves declaration order/fallbacks, custom-property content, quoted strings, calculations and required comments. Vendor prefixing runs a real Autoprefixer pass with explicit targets.

Raster export uses the actual MIME returned by canvas; unsupported formats fail instead of receiving a misleading extension. PDF export is explicitly a **raster PDF**. Favicons contain real ICO directory entries and embedded images, and the manifest references files present in the archive. Password randomness uses browser cryptography and rejection sampling, with deterministic boundary tests rather than flaky statistical tests.

## Visual review ledger

Actual production-build screenshots are generated by `tests/e2e/studio.spec.ts` at 375, 768 and 1440 pixels in both themes. They include the homepage with a converted SVG, JSON result and error states, an extracted palette, and Time Tracker.

| Area | Comparison and decision |
| --- | --- |
| Hierarchy | Kept the short outcome-first headline and immediate real SVG workspace. Tool input appears before documentation. |
| Navigation | Kept the compact header / sidebar proportions and all three groups. Mobile uses a native modal drawer. |
| Workspace | Used actual editors and image outputs. Visual review found the SVG zoom toolbar stacking vertically; shared flex rules were corrected. |
| Type and color | Retained the brief's exact light/dark palette and local Geist fonts. Secondary copy stays readable on both surfaces. |
| State clarity | Mobile result tabs now expose a visible selected state; error output does not retain stale downloadable results. |
| Controls | Increased main mobile header targets, aligned panel icons and search fields, and hid the native duplicate upload field behind its accessible action. |
| Layout | Automated checks cover all twelve routes across six viewport/theme combinations, plus long input, dialogs, focus and reduced motion. Screenshots are inspected separately from those assertions. |

## Dependencies

The lockfile is updated. Next is on the officially patched 15.5.29 line; jsPDF is upgraded to 4.2.1. The unused syntax-highlighter dependency is removed. Explicit overrides align transitive PostCSS and Sharp with the patched direct dependencies; the resulting production build and actual image/PDF exports are tested. Overrides should be revisited when Next's maintenance dependency pins catch up. Dependency audit evidence is retained with the QA results; a clean audit is not a guarantee of application security.

Official references: [Next security release](https://nextjs.org/blog/november-2026-security-release), [jsPDF 4.2.1](https://github.com/parallax/jsPDF/releases/tag/v4.2.1), [Sharp 0.35.6](https://github.com/lovell/sharp/releases/tag/v0.35.6), [SVGO browser usage](https://svgo.dev/docs/usage/browser/).
