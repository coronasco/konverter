---
title: "Secure Password Generation: Best Practices for Developers"
description: "Generate local passwords with cryptographic randomness, unbiased character selection and clearly explained entropy estimates."
date: "2025-07-02"
author: "Daniel"
excerpt: "Generate local passwords with cryptographic randomness, unbiased character selection and clearly explained entropy estimates."
category: "Security"
readTime: "3 min read"
tags: ["password", "security", "cryptography", "random", "generator"]
modified: "2026-12-04"
---

A password generator should make random choices correctly and explain its rules. The [Password Generator](/password-generator) runs locally, uses the browser's cryptographic random source and does not save generated passwords to local storage, logs or analytics.

## Configure the password the destination accepts

Choose a length from 4 to 128 characters and enable the supported character categories. The lower bound exists for compatibility with constrained inputs; it is not a recommendation for account security. Use the longest practical password that the receiving system accepts, and keep a different password for each account.

Optional exclusions remove similar or ambiguous characters when manual transcription matters. Those exclusions reduce the available alphabet. If every selected category must appear, enable that rule. A combination that cannot satisfy the length and category requirements is rejected rather than silently weakened.

Choose **Generate password**, then copy the completed value. Clipboard success is shown only when the browser confirms the copy. Store the result in an appropriate password manager; refreshing the generator is not a recovery mechanism.

## Why the random selection algorithm matters

The browser provides [crypto.getRandomValues](https://developer.mozilla.org/en-US/docs/Web/API/Crypto/getRandomValues) for cryptographically strong random values. Simply taking a random byte modulo an alphabet's size can bias some choices when the size does not divide 256 evenly.

This small example demonstrates rejection sampling for a 62-character alphabet:

```js
const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
const limit = 256 - (256 % alphabet.length);
const byte = new Uint8Array(1);

function randomCharacter() {
  do {
    crypto.getRandomValues(byte);
  } while (byte[0] >= limit);
  return alphabet[byte[0] % alphabet.length];
}
```

The rejected upper range makes every remaining character equally likely. The tool also handles the required-category option by rejecting whole candidates that do not satisfy the rule, rather than inserting predictable characters at fixed positions. This example explains character sampling; it is not a complete password-management system.

## Interpret the entropy estimate honestly

For independent uniform choices from an alphabet of size `N`, a length-`L` password has `L × log2(N)` bits of search-space entropy. Requiring at least one character from each category changes the valid set, so the generator accounts for that restriction.

This is a property of the generation method. It does not measure phishing resistance, how a service stores its password hashes, whether a password was reused or whether a device is compromised. The tool therefore does not promise an exact number of years before a password can be cracked.

## Keep generation separate from account protection

Use unique passwords, protect the password manager that stores them, and enable the account's supported additional authentication. Do not copy demonstration passwords from an article into a real account. For API credentials, prefer the service's own key-generation mechanism when it provides one.

Base64 is not a way to make a password secret. The [Base64 guide](/blog/base64-converter-guide) explains why encoding can be reversed without a key. The [Privacy page](/privacy) distinguishes local processing from optional site analytics and external services used by other tools.
