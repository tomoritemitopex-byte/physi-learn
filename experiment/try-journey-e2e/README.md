# /try learner journey — browser E2E verification

Playwright (Chromium headless) test of the real Elm-powered four-stage journey on
`/try`, run against a local production build with `DATABASE_URL` unset and no
credentials. Entirely synthetic inputs.

## Result: 58/58 PASSED — no defects found

Desktop (1280×900, tag `D`) and mobile (375×900, tag `M`), 29 assertions each:

- Loads with sample lesson headline; "Practice sample only" + "No badge, score or
  verified achievement is issued." disclaimers present
- Stage track lists Understand/Explore/Check/Review; starts at 1/4
- Next/Back traverse stages 1→4 and back; Back/Next correctly disabled at the ends
- Explore shows the worked example; Review shows the reflection framing
- Check: empty answer → button disabled; wrong answer → `role=status` retry feedback
  ("Not quite there yet…"); correct answer → positive feedback ("Good — that touches
  the right idea"); retry after failure works
- **No false rewards**: assert-tested absence of congratulations/badge/streak/XP/
  score text at every stage, on both widths
- Restart: reload returns to 1/4 with empty answer; in-app Back preserves the
  submitted check result (Elm model persists across stage navigation)
- Keyboard-only: Tab walk from fresh load — brand link first, Next reachable, every
  focused control shows a visible `:focus-visible` indicator (4px lime outline)
- Accessible names: brand link (`aria-label`), answer textarea (label `Your answer`)
- No horizontal overflow at 1280 or 375, initial load and at Review

## Reproduce

```sh
# 1. build + serve (from repo root of a #21/#24-stack checkout)
npm ci
DATABASE_URL= PHYSI_IDENTITY_PREVIEW=disabled PHYSI_STARTER_SELECTION=disabled \
  npm run build
DATABASE_URL= npm run start -- -p 3107 &

# 2. test tooling (any scratch dir; playwright needs system libs — see note)
npm i playwright@1.66.1 && npx playwright install chromium
ln -s <scratch>/node_modules experiment/try-journey-e2e/node_modules

# 3. run
node experiment/try-journey-e2e/journey.spec.mjs
```

Raw per-assertion evidence: `journey-results.json`. Screenshots: `screenshots/`
(D = 1280px, M = 375px; stages 1–4, wrong and right Check states).

Note: `node_modules` for playwright is intentionally NOT committed — link or install
it next to this directory before running (ESM resolves imports relative to the file).
