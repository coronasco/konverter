---
title: "The Complete Guide to Time Tracking for Freelancers: Boost Productivity and Maximize Earnings"
slug: "time-tracking-guide"
date: "2025-09-21"
excerpt: "Track timestamp-based sessions, preserve local history, review currency totals and export reliable CSV or versioned JSON backups."
author: "Daniel Zaharia"
tags: ["time tracking", "freelancing", "productivity", "billing", "remote work"]
featured: true
description: "Track timestamp-based sessions, preserve local history, review currency totals and export reliable CSV or versioned JSON backups."
readTime: "3 min read"
modified: "2026-12-04"
category: "Productivity"
---

Useful time records answer a concrete question: what work happened, for which project, and for how long? The [Time Tracker](/time-tracker) combines a timer with tasks, notes, hourly rates and local history. It does not require an account or synchronize your records to a cloud workspace.

## Record a complete session

Enter a project, task and optional notes. Select a category, rate and currency, then start the timer. Pause when work stops temporarily; resume to add another interval to the same session. **Stop & save** completes the record and places it in history.

The duration comes from saved timestamps, not the number of times a one-second UI callback fired. A refresh, a sleeping computer or a background tab therefore does not erase the elapsed interval. Closing the page does not stop a running session: stop or pause it deliberately.

This is the arithmetic behind elapsed time:

```js
const start = Date.parse('2026-10-25T00:30:00Z');
const end = Date.parse('2026-10-25T01:30:00Z');
const elapsedHours = (end - start) / 3_600_000;
// 1
```

UTC elapsed time remains one hour even when a local clock changes. Paused intervals are excluded rather than inferred from a missing browser tick.

## Review daily totals and amounts

The overview states the browser timezone used for daily totals. Intervals crossing local midnight are split at the actual boundary, including 23- or 25-hour daylight-saving days. The daily report covers up to seven calendar days ending with your latest activity; all-time totals and exports retain the full history. Changing browser timezone changes day assignments, not elapsed time.

Rates belong to individual sessions. A one-hour session at EUR 30 produces EUR 30; a half-hour session at USD 25 produces USD 12.50. Those amounts remain separate currency totals. The tracker does not invent an exchange rate or combine them into one misleading money figure.

Manual entries and completed-session edits use UTC input fields to avoid ambiguous repeated local times. Future intervals and overlaps are rejected. Editing a session with breaks retains its separate intervals. If another tab changes the record, saving is refused and your draft remains visible. A deleted completed session can be restored using Undo deletion.

## Protect the history you already have

The current version reads the previous `timeTrackerSessions` records before any write, preserves the original key, and saves a backup when creating versioned storage. Records with invalid identifiers, impossible future dates or single intervals beyond 3,660 days are rejected or retained for recovery, while original legacy data remains intact. Previously unsaved active timers from the old version cannot be reconstructed from missing data.

Tabs share one active record. Mutations use Web Locks where available; older browsers use a conservative storage lease and show that limitation. This is coordination within one browser origin, not synchronization between devices.

If storage is unavailable or damaged, tracking is disabled with an explanation. Export a recovery copy before replacing anything. Private browsing, clearing site data, switching browsers or changing hostname can affect access to local history.

## Export something usable

CSV includes project, task, notes, UTC timestamps, duration, rate, currency, amount and interval details. Quotes and newlines are escaped, and formula-like text is neutralized for spreadsheet import. Use the JSON backup for restoration: valid imports merge with existing records and reject conflicting identifiers.

Before a billing review, export a backup and inspect the sessions against your own notes. Time records support your calculation; they do not prove an invoice was sent or paid. The [JSON Formatter](/json-formatter) can help inspect a backup locally without changing the saved tracker data.
