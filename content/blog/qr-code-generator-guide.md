---
title: "QR Code Generator: Create Custom QR Codes for Any Purpose"
description: "Create static PNG or SVG QR codes, escape Wi-Fi payloads correctly and validate the exported image before using it."
date: "2025-05-25"
author: "Daniel"
excerpt: "Create static PNG or SVG QR codes, escape Wi-Fi payloads correctly and validate the exported image before using it."
category: "Tools"
readTime: "3 min read"
tags: ["qr", "code", "generator", "marketing", "contact"]
modified: "2026-12-04"
---

A QR code is useful only when its decoded content matches what you intended. The [QR Code Generator](/qr-generator) supports website URLs, plain text, email, phone numbers and Wi-Fi networks. It produces static PNG and SVG files containing that payload, without inserting a tracking redirect.

## Choose the content before the styling

For a website, paste the complete HTTP or HTTPS address, including any query string or fragment. For email, the address, subject and message are encoded as a `mailto:` payload. Phone entries become `tel:` values. Plain text can contain Unicode and emoji.

Wi-Fi credentials require escaping because characters such as semicolons and backslashes have structural meaning. For example, an SSID of `Cafe;Guest` and password `a:b` produce:

```text
WIFI:T:WPA;S:Cafe\;Guest;P:a\:b;;
```

Use the Wi-Fi fields rather than manually joining the string. The selected security and hidden-network flag are included in the payload. Anyone who can scan a Wi-Fi QR can read its credentials; a QR image does not encrypt them.

The interface does not currently offer a separate contact-card or SMS form. Text mode can encode text you provide, but that is different from promising a validated structured contact exporter.

## Preserve a readable quiet zone

The blank border around the modules is part of the code. Konverter requires at least four modules on each side, consistent with [DENSO WAVE's QR guidance](https://www.qrcode.com/en/howto/code.html/index.html). Cropping that border in a design tool can make an otherwise valid code difficult to scan.

Use darker modules on a light background. The tool checks a minimum 4.5:1 contrast ratio as a conservative design rule, but physical printing, lighting and camera quality still matter. Output sizes range from 128 to 2048 pixels. Dense content may require a larger image to preserve at least two pixels per module.

## Add a logo carefully

PNG, JPEG or WebP logos up to 4 MB can be placed in the center. Round, square and original-aspect options are available. Logo width is limited to 8–18% of the image, and a logo automatically selects high error correction.

Generation then decodes the rendered image independently and compares the complete payload. If the logo blocks reliable decoding, the tool reports an error and asks for a smaller logo or no logo. This check is stronger than displaying a plausible grid, but it does not replace scanning the final printed sign or compressed image.

## Download and verify the actual artifact

Generate, inspect, and download PNG for a raster workflow or SVG for scalable placement. Both encode the same payload. Input changes invalidate previous outputs. The precheck limits payloads to 2,900 UTF-8 bytes; the actual capacity also depends on the selected correction level.

For a shorter encoded URL, first use the [URL Shortener](/url-shortener), then transfer the real returned link to the QR tool. That introduces TinyURL as a redirect dependency. A direct static URL QR remains independent of that service, although its destination website still needs to exist.
