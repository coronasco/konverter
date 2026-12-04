---
title: "SVG to JSX: The Ultimate Guide to Converting Icons into React Components"
description: "Convert SVG attributes, styles and text into JSX or TSX while preserving the drawing and checking the result in React."
date: "2025-06-23"
author: "Daniel"
excerpt: "Convert SVG attributes, styles and text into JSX or TSX while preserving the drawing and checking the result in React."
category: "React"
readTime: "3 min read"
tags: ["svg", "react", "jsx", "typescript", "icons", "components"]
modified: "2026-12-04"
---

An SVG copied from a design tool is XML. A React component is JavaScript or TypeScript containing JSX. The conversion has to preserve the drawing while translating the syntax correctly. Start with the [SVG converter](/) when you need one component; use the [icon pack generator](/svg-icon-pack-generator) for a collection.

## A small example you can inspect

Paste this SVG into the converter:

```xml
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 20">
  <path d="M4 10h24M22 4l6 6-6 6"
    fill="none" stroke="#087f5b" stroke-width="2"
    stroke-linecap="round" />
</svg>
```

A minimal hand-written React equivalent is:

```tsx
import type { SVGProps } from 'react';

export function ArrowIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 32 20" {...props}>
      <path d="M4 10h24M22 4l6 6-6 6"
        fill="none" stroke="currentColor" strokeWidth="2"
        strokeLinecap="round" />
    </svg>
  );
}
```

This example deliberately changes the solid stroke to `currentColor` so that the component follows its parent's text color. A converter should not make that visual change without your choice. Keep the original stroke when the brand color must remain fixed.

## What conversion must preserve

`stroke-width` becomes `strokeWidth`, and `stroke-linecap` becomes `strokeLinecap`. `class` becomes `className`. Inline `style` strings become React style objects. `aria-*` and `data-*` attributes retain their hyphens. Text containing ampersands or braces needs correct escaping rather than string replacement across the whole file.

The `viewBox` is a coordinate system, not an instruction to make every image square. The example is 32 units wide and 20 high. Render it at `width={48}` and `height={30}` to keep that ratio. Nested transforms, gradients, masks and clipping references also need to survive.

## Convert, compare, then import

Upload or paste up to 5 MB of SVG. Choose JSX for JavaScript or TSX for a TypeScript project, inspect the preview, and copy or download the component. Optional optimization and coordinate rounding should be reviewed separately. The parser limits nesting to 128 levels and documents to 20,000 elements.

For an icon inside an already labelled button, pass `aria-hidden="true"`. For a standalone meaningful graphic, provide an accessible name, such as `role="img" aria-label="Continue"`. Do not repeat a label when nearby text already conveys the same meaning.

Sanitization removes executable scripts, event handlers and unsafe external references before export. It does not repair malformed XML or guarantee that a missing font exists in your application. Compare the exported component at its real display size.

When the component contains gradients or is rendered more than once, continue with the [React component integration guide](/blog/svg-to-react-converter-guide). It covers IDs, server rendering and repeated instances rather than the attribute conversion explained here.
