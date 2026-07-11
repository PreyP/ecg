# ECG Trainer

Standalone interactive 12-lead ECG teaching and practice tool, built for
internal hosting at Queen's University. This is a variant of the "Reading
EKGs" module from the ClinAI project, lifted out into its own repo since it
has no dependency on that project's chat/AI backend.

## Tech stack — no build step

Buildless, same pattern as the ClinAI source project:

- **React 18** + **ReactDOM**, loaded as UMD globals from `vendor/` (vendored
  locally rather than a CDN, so this works on restricted/internal networks —
  see `vendor/README.md`).
- **Babel Standalone** transpiles the one JSX file in the browser at page load.
- No modules, no npm install, nothing to build. `EKG.jsx` ends with
  `Object.assign(window, { EKGViewer })`; `index.html` renders it directly.

To run: serve this directory with any static file server and open
`index.html` (or just open the file directly — no dev server required).

## Why this has no API key or backend

Unlike ClinAI's chat-based modules, the ECG trainer's two interactive
tutors are fully local, scripted logic — **no LLM calls, no API key, no
per-session cost**:

- **READER** (Practice mode) — walks through each case's fixed step
  sequence, checking free-text answers against regex patterns per step
  (`CASES[i].steps[j].check`).
- **ATLAS** (the floating assistant) — keyword-matches your question
  against a canned response bank (`ATLAS_BANK`).
- **Exam mode** — checks a typed diagnosis against a per-case answer key
  (`CASES[i].dx`), on a timer.

This makes it simple to host: no secrets to manage, no usage cost, no
network calls beyond loading the page itself.

## Repo layout

| File | Role |
|---|---|
| `index.html` | Entry point, minimal styling, script load order |
| `EKG.jsx` | The entire trainer: waveform generator, 15 cases (teaching + practice + exam), READER tutor, ATLAS assistant |
| `vendor/` | Locally vendored React/ReactDOM/Babel (see its own README) |

## Content

15 cases across Teaching, Practice (READER), and Exam modes: 4 STEMI
variants, AFib with RVR (×2), VT, complete heart block, LBBB, RBBB,
bifascicular block, hyperkalemia, hypokalemia, and a paced rhythm. All
waveforms are synthesized (no reproduced tracings), difficulty-labeled
easy/medium/hard.

## Status

Freshly split from the ClinAI source project. Suggested edits welcome —
this is the starting point, not the final shape.
