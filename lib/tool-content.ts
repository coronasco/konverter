import { getToolById } from './tool-catalog'
import { pageMetadata } from './metadata'

export type ToolContent = { title: string; intro: string; steps: string[]; limits: string[]; example: string; exampleLabel: string; guide: string; guideTitle: string; questions: { question: string; answer: string }[] }
export const toolContent: Record<string, ToolContent> = {
  'svg-converter': {
    title: 'SVG Converter & Optimizer', intro: 'Turn SVG into optimized files, CSS backgrounds and React components. Preview, adjust and export locally.',
    steps: ['Paste SVG markup, choose a file, or load the example.', 'Choose optimization and responsive options. Convert, then inspect the preview and output tabs.', 'Copy the selected code or download an SVG, component, raster image or PDF.'],
    limits: ['Unsafe scripts, event handlers and external references are removed separately from optimization.', 'SVG animations remain vector instructions. A raster export captures a still image; font availability can affect text rendering.', 'Review gradients, masks and small details at the final export size. More aggressive changes are explicit options.'],
    exampleLabel: 'A transparent, asymmetric SVG that scales with its viewBox.', example: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">\n  <circle cx="28" cy="32" r="22" fill="#087f5b"/>\n  <path d="M44 16 60 32 44 48 32 32Z" fill="#087f5b"/>\n</svg>',
    guide: 'svg-to-jsx-guide', guideTitle: 'SVG to React, without the surprises', questions: [{ question: 'Does optimization sanitize an SVG?', answer: 'Sanitization and optimization solve different problems. Konverter removes executable and external content before previewing or exporting, then optimizes the safe drawing. Always inspect files before adding them to a project.' }, { question: 'Will responsive SVG change the drawing?', answer: 'Responsive output uses the viewBox to preserve proportions while allowing the SVG to fit its container. The preview background does not become part of the SVG artwork.' }],
  },
  'svg-icon-pack-generator': {
    title: 'SVG Icon Pack Generator', intro: 'A folder of SVGs, ready for your codebase. Export React, Vue or a reusable sprite in one organized ZIP.',
    steps: ['Choose multiple SVG files. Review each preview and any file-specific errors.', 'Choose React, Vue or sprite output. Enable currentColor only when you want monochrome icons.', 'Download the ZIP and use its index exports and README in your project.'],
    limits: ['React components use useId and require React 18 or later. Vue components target Vue 3.5 or later for instance-safe IDs.', 'Names are normalized and deduplicated. Gradients, none and opacity remain intact when currentColor is enabled.', 'A failed file is reported individually. Review the accepted-file count before exporting a partial batch.'],
    exampleLabel: 'A React pack includes an importable barrel and instance-safe component IDs.', example: "import { ArrowIcon } from './icons'\n\nexport function Actions() {\n  return <><ArrowIcon /><ArrowIcon /></>\n}",
    guide: 'svg-icon-pack-generator-guide', guideTitle: 'Build a reusable icon pack', questions: [{ question: 'What happens when files share a name or gradient ID?', answer: 'File names receive deterministic suffixes. Internal IDs and their references are namespaced; component exports also generate an ID per rendered instance so repeated icons do not collide.' }],
  },
  'favicon-generator': {
    title: 'Favicon + PWA Generator', intro: 'One logo. A complete set of browser and app icons, a web manifest and installation tags.',
    steps: ['Upload a logo and choose padding and background. Portrait and landscape artwork keep their proportions.', 'Enter your app name, start URL and scope. Inspect the small icons and maskable safe area.', 'Download the asset ZIP, keep its paths together, and add the supplied HTML tags to your head.'],
    limits: ['Generated PNG sizes include 16, 32, 180, 192 and 512 pixels. ICO output is a real multi-image container.', 'Maskable artwork stays inside its safe area, but final cropping is controlled by the operating system.', 'Icons and a manifest alone do not add offline support or guarantee that every browser will offer installation.'],
    exampleLabel: 'Place the generated files at the paths used by the integration snippet.', example: '<link rel="icon" href="/favicon.ico" sizes="any">\n<link rel="apple-touch-icon" href="/apple-touch-icon.png">\n<link rel="manifest" href="/site.webmanifest">',
    guide: 'favicon-pwa-asset-pack-guide', guideTitle: 'Prepare favicons and maskable app icons', questions: [{ question: 'Will my logo be stretched?', answer: 'No. The artwork is fitted within a square canvas using its original aspect ratio. Padding and background settings determine the remaining space.' }],
  },
  'design-token-generator': {
    title: 'Design Token Generator', intro: 'Turn a small visual system into consistent CSS, JSON and Tailwind tokens. Preview both themes before export.',
    steps: ['Set base and semantic colors, spacing, radius, typography and shadows.', 'Inspect the light and dark component previews and the measured color contrast.', 'Export CSS, JSON or the clearly labeled Tailwind format. Save the configuration to reuse it later.'],
    limits: ['Tailwind v3 JavaScript configuration and v4 CSS theme output use different integration paths.', 'Contrast is measured for the displayed color pair. It does not certify every possible component or state.', 'Font families are quoted and escaped. Exported references do not download or license font files.'],
    exampleLabel: 'Use the generated tokens instead of repeating color literals in every component.', example: '.action {\n  background: var(--kv-color-brand-500);\n  border-radius: var(--kv-radius-md);\n  padding: var(--kv-space-sm) var(--kv-space-md);\n}',
    guide: 'design-token-generator-guide', guideTitle: 'Take design tokens into a real stylesheet', questions: [{ question: 'Can I reopen a configuration?', answer: 'Export the configuration JSON, then import it in this tool. The input is validated before it replaces your current configuration.' }],
  },
  'json-formatter': {
    title: 'JSON Formatter & Validator', intro: 'Format, minify and inspect JSON without silently rounding large numbers. Export clean JSON or YAML.',
    steps: ['Paste JSON, upload a file or load an example. Choose strict JSON or the separately labeled JSONC mode.', 'Format, minify or validate. Use search and the structure view to inspect a large payload.', 'Copy or download the result. YAML conversion and key sorting stop when a transformation would lose information.'],
    limits: ['Formatting preserves numeric spelling and duplicate object keys. Duplicate keys are flagged because consumers may interpret them differently.', 'YAML conversion rejects data it cannot represent faithfully, including ambiguous duplicate mappings.', 'A file is never executed. Large inputs run in a cancellable worker within the displayed size limit.'],
    exampleLabel: 'The exact integer survives formatting; it is larger than JavaScript’s safe integer limit.', example: '{"id":9007199254740993,"enabled":false,"note":"Bună 👋","value":null}',
    guide: 'json-formatter-guide', guideTitle: 'Format JSON without losing information', questions: [{ question: 'Can I format a primitive such as false or null?', answer: 'Yes. JSON does not require the top-level value to be an object. Arrays, strings, numbers, booleans and null are valid top-level values.' }],
  },
  'css-minifier': {
    title: 'CSS Minifier', intro: 'Smaller CSS with intact behavior. Parse, validate and compact stylesheets while preserving their order.',
    steps: ['Paste or upload a stylesheet, or try the example.', 'Choose the available options, then minify. Syntax errors keep the original input available for correction.', 'Compare byte sizes and copy or download the resulting CSS.'],
    limits: ['The parser preserves declaration order, fallback values, custom properties, strings and modern syntax it supports.', 'Browser targets apply only when the explicit prefixing option is enabled. Minification alone does not provide compatibility polyfills.', 'Savings are calculated from UTF-8 bytes. Small inputs and preserved license comments can produce little or no reduction.'],
    exampleLabel: 'Whitespace inside calc(), quoted strings and URLs has semantic meaning.', example: '.card {\n  width: calc(100% - 1rem);\n  display: -webkit-box;\n  display: flex;\n  --label: "a  b";\n  content: "keep these spaces";\n}',
    guide: 'css-minifier-guide', guideTitle: 'Smaller CSS, same result', questions: [{ question: 'Does the minifier reorder selectors?', answer: 'The conservative pipeline keeps rules and declarations in their original order. It does not merge distant rules or discard fallbacks merely because a later declaration looks equivalent.' }],
  },
  'base64-converter': {
    title: 'Base64 Encoder & Decoder', intro: 'Encode UTF-8 text or binary files. Decode Base64 back to the original bytes with explicit text and file modes.',
    steps: ['Choose text or binary mode and standard or URL-safe Base64.', 'Enter text, upload a file or paste encoded data. Select encode or decode.', 'Copy text or download the decoded bytes. Use the data URI option when you need an embedded asset.'],
    limits: ['Base64 is an encoding, not encryption. It does not hide the original content.', 'Arbitrary bytes may not be valid UTF-8. Binary data stays downloadable without being presented as valid text.', 'Unknown binary formats use an honest generic MIME type and extension. The displayed file-size limit protects browser memory.'],
    exampleLabel: 'UTF-8 characters are encoded as bytes, not Latin-1 character codes.', example: 'Bună, România! 👋\n\nEncode → Base64 → Decode\n\nBună, România! 👋',
    guide: 'base64-converter-guide', guideTitle: 'Understand Base64 text and binary round trips', questions: [{ question: 'Why is Base64 longer than the original file?', answer: 'Three input bytes usually become four Base64 characters, plus any padding or data URI prefix. Encoding is useful for transport and embedding, not compression.' }],
  },
  'color-generator': {
    title: 'Color Palette from Image', intro: 'Extract the colors that are actually in your image. Inspect HEX, RGB and HSL, then export CSS or JSON.',
    steps: ['Upload an image or load the sample. Choose how many colors you want.', 'Select a matte for partially transparent pixels, then extract the palette.', 'Copy individual colors, compare a foreground/background pair, or export the whole palette.'],
    limits: ['Fully transparent pixels are ignored. Partially transparent pixels are composited onto your chosen matte.', 'The image is sampled for responsive processing. A monochrome source returns one color instead of invented duplicates.', 'A public image URL is requested from its host and needs CORS permission. Local uploaded images stay in the browser.'],
    exampleLabel: 'A two-color source returns two real colors, even when you request more.', example: '{\n  "colors": ["#087f5b", "#ffffff"]\n}',
    guide: 'color-generator-guide', guideTitle: 'Extract a palette you can explain', questions: [{ question: 'Is an extracted palette automatically accessible?', answer: 'No. Accessibility depends on the specific foreground, background, font size and UI state. Use the contrast comparison for the pair you actually intend to use.' }],
  },
  'password-generator': {
    title: 'Password Generator', intro: 'Generate passwords locally with browser cryptography. Choose the length and character rules that fit your account.',
    steps: ['Choose a length and at least one character category.', 'Set exclusions and required categories, then generate a fresh password.', 'Copy it to your password manager. Clipboard success is reported only when the browser confirms it.'],
    limits: ['Passwords are never stored, logged or sent to analytics. Copying places the password on your system clipboard.', 'The generator uses crypto.getRandomValues and unbiased rejection sampling, including required-category handling.', 'Entropy describes the configured random search space. It is not a promise of an exact time to crack a password.'],
    exampleLabel: 'Example configuration, not a password to reuse.', example: 'Length: 24\nCategories: lowercase, uppercase, digits, symbols\nExclude ambiguous characters: enabled\nRequire selected categories: enabled',
    guide: 'secure-password-generation-guide', guideTitle: 'Generate passwords with clear rules', questions: [{ question: 'Why can a character combination be rejected?', answer: 'A password cannot contain a character from every required category if its length is smaller than the number of categories. An empty alphabet also cannot produce a password. The tool explains these conflicts before generation.' }],
  },
  'qr-generator': {
    title: 'QR Code Generator', intro: 'Create a static QR code for a link, text, Wi-Fi network or contact action. Download independently checked PNG and SVG.',
    steps: ['Choose the content type and enter its fields. Structured payloads are escaped for the selected format.', 'Adjust the colors, size and correction level. A logo uses a limited area and higher error correction.', 'Generate the code. The PNG is decoded independently before the output is offered for download.'],
    limits: ['Keep a quiet zone of at least four modules. A successful software decode does not replace testing the final printed size on target devices.', 'Wi-Fi passwords are inside the QR payload and can be read by anyone who scans it.', 'Payload capacity depends on encoding and correction level. Oversized content produces an actionable error.'],
    exampleLabel: 'A URL QR contains the complete address, including its query and fragment.', example: 'https://example.com/docs?topic=SVG%20icons#export',
    guide: 'qr-code-generator-guide', guideTitle: 'Make QR codes that survive export', questions: [{ question: 'Will a static QR code expire?', answer: 'The encoded data does not expire through Konverter. A website, Wi-Fi network or third-party shortened URL referenced by that data can still change or become unavailable.' }],
  },
  'url-shortener': {
    title: 'URL Shortener', intro: 'Create a real TinyURL link, copy it or turn it into a QR code. No simulated links or unsupported extras.',
    steps: ['Enter an HTTP or HTTPS destination, including any required parameters or fragment.', 'Choose Shorten URL. The destination is sent to TinyURL through the Konverter server.', 'Copy or open the returned short link, or continue to the QR generator.'],
    limits: ['This is the tool that requires an external provider. Availability and rate limits depend on TinyURL.', 'Destinations are sent to the provider. Do not submit a private link you cannot share with that service.', 'Custom aliases, click statistics and expiry controls are not offered by this integration.'],
    exampleLabel: 'A destination with a query and fragment is passed through intact.', example: 'https://example.com/docs?topic=svg%20icons#download',
    guide: 'url-shortener-guide', guideTitle: 'Shorten a URL without changing its destination', questions: [{ question: 'What happens if the provider is unavailable?', answer: 'The tool keeps your input and shows a timeout, rate limit or provider error. It never substitutes a made-up short URL for a failed request.' }],
  },
  'time-tracker': {
    title: 'Time Tracker', intro: 'Track focused work, pause and resume, and keep a local history of projects, rates and notes.',
    steps: ['Enter a project or task, an optional rate and currency, then start the timer.', 'Pause, resume or stop. Refreshing the page recovers the saved session from timestamps.', 'Review the history and daily totals. Export CSV for reporting and JSON for a complete backup.'],
    limits: ['Records are stored in this browser on this hostname. Clearing site data or changing devices does not transfer them automatically.', 'Elapsed time uses UTC timestamps. Daily totals use the browser’s local timezone and split sessions at local midnight.', 'Amounts are grouped by currency. Legacy records migrate without overwriting their original saved data.'],
    exampleLabel: 'A clock change does not change the elapsed duration.', example: 'Start: 2026-03-29T00:30:00Z\nStop:  2026-03-29T01:30:00Z\nElapsed: 01:00:00\n\nAt EUR 30/hour: EUR 30.00',
    guide: 'time-tracking-guide', guideTitle: 'Keep your time records accurate', questions: [{ question: 'Can I run the timer in two tabs?', answer: 'Tabs share one active session. Changes are coordinated with browser locks and synchronized through storage so opening another tab does not create an extra session.' }, { question: 'Will my older records survive?', answer: 'The legacy timeTrackerSessions records are read, validated and copied into the versioned format while the original key is retained. Export a backup before clearing site storage.' }],
  },
}
export function toolMetadata(id: string) {
  const tool = getToolById(id)!
  const doc = toolContent[id]
  return pageMetadata(tool.href, doc.title, doc.intro)
}
