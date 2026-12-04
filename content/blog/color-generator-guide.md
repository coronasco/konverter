---
title: "Color Generator: Extract Beautiful Palettes from Images"
description: "Extract deterministic image palettes, account for transparency, export HEX/RGB/HSL values and evaluate specific contrast pairs."
date: "2025-06-15"
author: "Daniel"
excerpt: "Extract deterministic image palettes, account for transparency, export HEX/RGB/HSL values and evaluate specific contrast pairs."
category: "Design"
readTime: "3 min read"
tags: ["color", "palette", "generator", "design", "extraction"]
modified: "2026-12-04"
---

A palette extracted from an image describes the image's colors. It does not automatically identify a brand system or produce accessible text combinations. The [Color Generator](/color-generator) provides representative colors and their sampled proportions, then lets you inspect individual values and contrast pairs.

## Start with a known-color image

An image split between solid red and solid blue is a better first check than a photograph. Extracting up to eight colors from a two-color source should return two distinct colors, not invent six extra swatches. A monochrome source should produce one.

Upload a PNG, JPEG, WebP, GIF, AVIF or BMP supported by your browser, or load the sample. Choose between one and twelve colors and select a transparency matte. Then choose **Extract palette**. Changes to the image or extraction settings invalidate the old palette so that an export cannot silently describe different settings.

## Understand the sampling and clustering

The image is sampled at a maximum of 256 pixels per side. A deterministic weighted median-cut algorithm groups sampled colors and reports representative values. It runs in a worker to keep the controls responsive. Repeating the operation with the same decoded pixels and settings produces the same result.

Photographs contain many subtly different colors. A six-color result summarizes those colors; it is not a list of the six exact pixels with the highest frequency. Downsampling can also introduce blended edge colors. For exact brand values, use the original design specifications when available.

Inputs are limited to 20 MB and 40 megapixels. Animated GIFs use a decoded frame rather than analyzing an entire animation. A fully transparent image produces an explanatory error because it has no visible palette.

## Transparency changes the result

Fully transparent pixels are ignored. Partially transparent pixels are composited onto the selected matte before clustering. A half-transparent red over white differs from the same red over black. Choose the surface that matches the intended use and compare both if the image will appear in light and dark themes.

Remote image loading is optional. Your browser contacts the image's host, and that host must allow cross-origin pixel access. If it does not, download the image and use the file picker. Locally uploaded image pixels are processed in the browser.

## Export values and test their role

Each swatch offers HEX, RGB and HSL representations. CSS export follows a stable numbered convention:

```css
:root {
  --color-1: #ff0000;
  --color-2: #0000ff;
}
```

JSON export includes the palette, proportions and matte used. The order follows the extracted proportions, so assign semantic names in your application rather than assuming `color-1` will always be its text color.

Select a text/background pair to check contrast. The displayed ratio applies to that pair, not every arrangement of the palette. The [W3C contrast explanation](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html) describes the 4.5:1 normal-text and 3:1 large-text thresholds.

Move chosen colors into the [Design Token Generator](/design-token-generator) when you are ready to define surfaces, text and borders for an interface.
