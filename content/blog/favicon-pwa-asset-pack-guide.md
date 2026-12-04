---
title: "Favicon Generator Guide: How to Create a Complete Favicon and PWA Asset Pack"
description: "Generate correctly sized PNG, ICO and maskable icons, inspect proportions, and connect the exported manifest and HTML paths."
date: "2025-08-12"
author: "Daniel"
excerpt: "Generate correctly sized PNG, ICO and maskable icons, inspect proportions, and connect the exported manifest and HTML paths."
category: "Technical"
readTime: "3 min read"
tags: ["favicon generator", "pwa icons", "web manifest", "apple touch icon", "maskable icon", "svg"]
modified: "2026-12-04"
---

A favicon pack is finished when its files, manifest and HTML all agree. The [Favicon + PWA Generator](/favicon-generator) builds those outputs from one logo, preserves the logo's proportions and provides previews for small browser icons and larger app icons.

## Start with a logo that survives 16 pixels

A symbol or monogram usually reads better than a long wordmark in a browser tab. Upload SVG or a browser-supported PNG, JPEG, WebP, GIF, BMP or AVIF image. Inputs are limited to 10 MB and 40 megapixels; animated raster files use the first decoded frame.

Use the padding and background controls before generating. Portrait and landscape logos are fitted into the square canvas without stretching. Inspect the 16- and 32-pixel previews at their real sizes. Increasing the output size cannot restore detail missing from a low-resolution source.

## What the ZIP contains

The pack includes PNG favicons at 16 and 32 pixels, a 180-pixel Apple touch icon, 192- and 512-pixel app icons, and corresponding maskable variants. It also contains a real `favicon.ico` container with 16- and 32-pixel entries, `site.webmanifest`, `integration.html` and usage instructions. An SVG favicon is included only when the source is SVG.

For assets deployed at the root, the generated HTML follows this pattern:

```html
<link rel="icon" href="/favicon.ico" sizes="16x16 32x32">
<link rel="icon" type="image/png" sizes="32x32"
      href="/favicon-32x32.png">
<link rel="apple-touch-icon" sizes="180x180"
      href="/apple-touch-icon.png">
<link rel="manifest" href="/site.webmanifest">
<meta name="theme-color" content="#087f5b">
```

Use the generated snippet for your chosen asset directory. Copying `/icons/` files while leaving root-level paths in the manifest will break requests even though the images themselves are valid.

## Keep important content inside the maskable area

A maskable icon gives an operating system room to apply different shapes. The generator uses an opaque background and keeps the logo inside a central safe circle with an 80% diameter. This is different from giving a regular favicon arbitrary transparent padding. Check the safe-area preview, especially for wide logos and protruding corners.

The [MDN app-icon guide](https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps/How_to/Define_app_icons) describes the manifest's `purpose: "maskable"` behavior. Keep the ordinary app icons too; different surfaces may select different purposes.

## Connect the manifest to the app

Set a meaningful app name and short name, then align `start_url` and `scope` with the deployed application. For an app living under `/studio/`, review those values and the asset directory together. After deployment, open the manifest and every referenced icon URL directly and check their HTTP responses.

Icons and a manifest do not by themselves guarantee that a browser will offer installation. The generator does not create a service worker or an offline application. Those are separate application features, and browser installability conditions still apply.

If the source SVG needs cleanup, begin with the [optimization guide](/blog/svg-optimization-guide). Use the [icon pack generator](/svg-icon-pack-generator) for interface components rather than browser and launcher assets.
