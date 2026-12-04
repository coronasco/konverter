# Konverter Online

Free browser tools for SVG, images and everyday development tasks.
Live site: [konverter-online.com](https://www.konverter-online.com).

## Tools

- **SVG converter** (`/`): SVG to CSS, Base64 and React JSX, safe previews, conservative optimization, image exports and advanced options.
- **Image converter** (`/image-converter`): PNG, JPG and WebP conversion, resizing, aspect ratio and quality controls. Images are processed locally.
- **URL encoder & decoder** (`/url-encoder-decoder`): percent encoding, whole-URL and component modes, Unicode and optional form-style plus decoding.
- **JSON formatter**: format, validate, minify and convert JSON to YAML.
- **CSS minifier**: conservative compression preserving strings, selectors, math and licence comments.
- **Base64 converter**: UTF-8 text and file encoding; text decoding, including URL-safe Base64.
- **Favicon generator**, **SVG icon pack generator**, **design token generator** and **color palette extraction**.
- **Password generator**: Web Crypto randomness and configurable character groups.
- **QR generator**: URL, text, WiFi, email and phone payloads; PNG export.
- **URL shortener**: sends the supplied URL to TinyURL. Availability depends on that external service; no click analytics or custom domains.
- **Time tracker**: optional project and hourly rate, active-session recovery and local history. Earnings remain separate by currency; no cloud sync.

Browse and search all tools at `/tools`. Existing public URLs are preserved.

## Development

Next.js 15 App Router, React 19, TypeScript, Tailwind CSS 4 and Radix UI.
Use Node.js 22.11+ for the test command.

```sh
npm ci
npm run dev
```

Open [localhost:3000](http://localhost:3000).

## Checks

Run these commands **one at a time**. Stop the development server before a production build; both use `.next`.

```sh
npm run lint
npm test
NODE_OPTIONS=--max-old-space-size=1024 npm run build
npm start
```

Builds use one static-generation worker with one page at a time and Webpack memory optimizations. This reduces local memory demand; avoid running browser suites and builds simultaneously.

Tests cover Unicode Base64, JSON/YAML round trips, CSS parsing edge cases, password randomness, QR escaping, URL validation, image format/dimension guards and time-tracker data validation.

## SEO and content

Every tool has a server-rendered page with its own title, description, canonical URL, social metadata, visible help and matching structured data. The homepage retains its SVG converter intent.

- Tool registry: `lib/tool-catalog.ts`
- Metadata and JSON-LD: `lib/seo-config.ts`
- Sitemap: `app/sitemap.ts` (do not also create `public/sitemap.xml`)
- Crawl rules: `app/robots.ts`
- Social image: `app/opengraph-image.tsx`
- Guides: `content/blog/`, with original publication dates and explicit update dates
- `public/llms.txt` is an auxiliary discovery index, not a ranking guarantee

Do not add fabricated ratings, unsupported features, duplicate keyword pages or automatic freshness dates. Search rankings and AI citations cannot be guaranteed.

## Data handling

File conversion and code processing run in the browser. The URL shortener is an explicit exception and sends the URL to TinyURL. The site also contains Google Analytics, Google AdSense and Vercel Analytics; local processing does not mean that the entire site has no tracking. Time-tracker data is kept in local browser storage.

## Publishing

Local changes and checks do not publish the site. Deployment is a separate action. After publication, verify the live sitemap, metadata, indexing reports and Search Console/Analytics trends over comparable periods.

Built by Daniel Zaharia.
