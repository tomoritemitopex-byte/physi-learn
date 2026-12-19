# /try learner journey — browser E2E verification

Playwright (Chromium headless) test of the real Elm-powered four-stage journey on
`/try`, run against a local production build with `DATABASE_URL` unset and no
credentials. Entirely synthetic inputs.

## Result: all assertions PASSED — no app defects found

Desktop (1280×900, tag `D`), mobile (375×900, tag `M`) and narrow (320×700, tag `N`):

- Loads with sample lesson headline; "Practice sample only" + "No badge, score or
  verified achievement is issued." disclaimers present
- Stage track lists Understand/Explore/Check/Review; starts at 1/4
- Next/Back traverse stages 1→4 and back; Back/Next correctly disabled at the ends
- Explore shows the worked example; Review shows the reflection framing
- Check: empty answer → button disabled; wrong answer → `role=status` retry feedback;
  correct answer → positive feedback; retry after failure works
- Keyboard: brand link first in tab order, every focused control shows a visible
  `:focus-visible` indicator, **Enter on focused Next advances the stage**, typing
  lands in the answer field, **Enter on Check submits**
- Focus at the Check textarea verified (focused element + visible indicator)
- **No false rewards**: congratulations/badge/streak/XP/score patterns assert-absent
  at every stage, on every width
- Restart: reload returns to 1/4 with empty answer; in-app Back preserves the
  submitted check result
- No horizontal overflow at 1280, 375 **and 320** px (initial load, every stage, Review)

This is development evidence, not a full accessibility audit or user study.

## Reproduce (copy-paste, three terminals or in order)

```sh
# 1 — build & serve the app (from the repo root)
npm ci
DATABASE_URL= PHYSI_IDENTITY_PREVIEW=disabled PHYSI_STARTER_SELECTION=disabled npm run build
DATABASE_URL= PHYSI_IDENTITY_PREVIEW=disabled PHYSI_STARTER_SELECTION=disabled npm run start -- -p 3107 &

# 2 — install test tooling (from this directory: experiment/try-journey-e2e)
npm ci
npm run install-browsers

# 3 — wait for the server to be ready (deterministic readiness check)
until curl --silent --max-time 2 -o /dev/null http://127.0.0.1:3107/try; do sleep 1; done

# 4 — run
npm test

# 5 — cleanup
pkill -f 'next start'        # stop the server
rm -rf node_modules          # optional: drop the local test tooling
```

`package.json` pins playwright 1.66.1 as a dev dependency; browsers install to
`~/.cache/ms-playwright` (outside the repo). System libraries for headless Chromium
on Debian/Ubuntu: `libglib2.0-0 libnss3 libnspr4 libdbus-1-3 libatk1.0-0
libatk-bridge2.0-0 libatspi2.0-0 libx11-6 libxcomposite1 libxdamage1 libxext6
libxfixes3 libxrandr2 libgbm1 libxcb1 libxkbcommon0 libasound2` (or
`npx playwright install-deps chromium` on a machine with sudo).

Raw per-assertion evidence: `journey-results.json`. Screenshots: `screenshots/`
(D = 1280px, M = 375px, N = 320px; stages 1–4, wrong and right Check states).
