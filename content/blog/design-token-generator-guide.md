---
title: "Design Token Generator Guide: Generate CSS Variables, JSON Tokens, and Tailwind Output That You Can Actually Use"
description: "Create named color, spacing, typography, radius and shadow tokens with separate CSS, JSON, Tailwind v3 and Tailwind v4 exports."
date: "2025-08-14"
author: "Daniel"
excerpt: "Create named color, spacing, typography, radius and shadow tokens with separate CSS, JSON, Tailwind v3 and Tailwind v4 exports."
category: "CSS"
readTime: "3 min read"
tags: ["design token generator", "css variables", "tailwind config", "design tokens", "frontend", "design system"]
modified: "2026-12-04"
---

Design tokens give repeated design decisions stable names. A surface color, a spacing step and a radius should be easy to change without finding every component that uses them. The [Design Token Generator](/design-token-generator) starts from a small configuration and exports files that you can inspect before adopting them.

## Start with the semantic colors

Choose brand and accent colors, then set the surface and text colors for each theme. The generator produces color scales alongside semantic names such as surface, text, muted text and border. Keep those roles distinct: a brand accent is not automatically suitable for a paragraph or a button label.

The color fields accept three-, four-, six- and eight-digit HEX notation. Alpha is included in contrast calculations against the preview background. A translucent color can look different when your application places it on another surface, so test the final combination too.

## Use the exported CSS in an actual component

After importing the generated CSS variables, a small card can use:

```css
.token-card {
  color: var(--kv-color-text);
  background: var(--kv-color-surface);
  border: 1px solid var(--kv-color-border);
  padding: var(--kv-space-lg);
  border-radius: var(--kv-radius-md);
  box-shadow: var(--kv-shadow-sm);
  font-family: var(--kv-font-sans);
  line-height: var(--kv-line-height-base);
}
```

The output uses a `--kv-` namespace. Dark semantic values are scoped to `[data-theme="dark"]`, so your application's theme control must set that attribute. Previewing a dark card inside the generator does not automatically implement a theme switch in your project.

Spacing and radius bases use rem units; zero is a valid spacing value. Start with a scale that fits real controls instead of generating extra sizes without a use. Enter font families with their required quotes and fallbacks, for example `"Geist Sans", sans-serif`. The export references the font; it does not download font files or provide a font license.

## Choose the correct Tailwind version

Tailwind v3 export is a configuration object that extends the theme and references the generated CSS variables. Include `tokens.css` in the application as well as integrating the configuration into your existing content/build setup.

Tailwind v4 export is a CSS stylesheet containing the Tailwind import, variables and `@theme inline` mappings. Use that file in a compatible v4 build instead of pasting the v3 configuration into it. The [official theme-variable documentation](https://tailwindcss.com/docs/theme) explains how those mappings become utility classes.

JSON output is useful for inspecting or passing token values to another process. The separate versioned configuration export is the format to re-import when you want to continue editing; configuration imports are limited to 20 KB.

## Check the result in both themes

Review a button, input and card at normal text sizes. Contrast results describe particular foreground/background pairs, not complete accessibility compliance. For a starting palette extracted from artwork, use the [Color Generator](/color-generator), then assign appropriate semantic roles here rather than using every extracted color indiscriminately.
