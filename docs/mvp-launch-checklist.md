# PHYSI Learn: fastest safe MVP launch checklist

**Purpose:** Launch the existing lesson-learning core first. Do not make unverified private-notes, artifact/relic, or blockchain features prerequisites for the MVP.

## 1. Decide the launch surface

- Initial public surface: landing page, published lessons, Understand → Explore → Check → Review, sign-in, and tutor **only if** its provider is configured and its failure path is tested.
- Admin publishing is restricted to the authorized operator. Publish only course material with permission to use it.
- Keep experimental `PHYSI_GROUNDED_EXCERPT`, `PHYSI_IDENTITY_PREVIEW`, and `PHYSI_STARTER_SELECTION` unset/disabled. Do not merge draft PRs #18 or #26 solely to launch the existing core.
- Learning must function without PhysiChain. No notes, answers, learner histories, or share links on-chain.

## 2. Credential-free build gate (before deployment)

Use Node.js 22 and the checked-in lockfile:

```sh
npm ci
npm run check
npm run test:props
npm run build
```

GitHub Actions `.github/workflows/ci.yml` must be green for the intended release commit. If red, capture the first failing command and fix it before release. A Vercel preview-comment success is not a substitute for this check.

## 3. Runtime gate (preview environment)

- Boot the **production build**, not just `next dev`, with `npm run start` and test all changed routes. Confirm no blank page, unhandled 500, or accidental client/server boundary failure.
- Without `DATABASE_URL`, verify the landing and admin degraded states are intelligible; do not treat an empty lesson list as proof that the database works.
- With a dedicated staging database, verify migrations and that one published, permission-cleared lesson appears, opens, and completes its check/review loop.
- Test signed-out access, session expiry, wrong answers, tutor provider unavailable/timeout, and a transient database outage. No secrets or raw SQL in responses.
- Test narrow and mobile widths, keyboard navigation, and meaningful loading/error states.
- Record the Five Machines exercised (Router/language seam, Elm compilation, logic/property checks, model/load checks if applicable, SOL runtime) and explicitly note any skipped gate. Do not claim a proof that was not run.

## 4. Environment and data safety

Configure required variables in the deployment platform's secret settings, **never in Git or Linear**. Confirm names and behavior against `.env.example` and actual route usage before activation. Expected categories:

- Database connection (`DATABASE_URL`) for live lessons and progress.
- Learner session signing (`AUTH_SECRET`) and operator authentication (`ADMIN_PASSWORD`), using separate strong secrets.
- Optional AI provider (`AI_API_URL`, `AI_API_KEY`, `AI_MODEL`). If unavailable, display an honest unavailable state.

Do not paste values into a PR, issue, chat, or CI logs. Verify the deployment target, database branch, domain, and operator access before any migration. Back up the production database and prepare a rollback before a schema change.

## 5. Release approval and rollback

Before merging/deploying, report: target commit SHA, green check URL, staging runtime results, database migration plan, exact deployment environment, and rollback owner. Obtain the user's scoped approval for that merge/deployment.

After deployment, smoke-test landing, lesson list, lesson detail, login/logout, a real learning check, admin access controls, and provider/database failure states. Monitor error rates. If core routes fail, revert to the last known-good deployment; do not attempt an unreviewed database rollback.

## Launch blockers versus follow-up work

**Launch blockers:** failing CI/build, broken core routes, unauthenticated admin writes, unsafe session/data access, missing permission to publish course content, production database/migration uncertainty, or untested rollback.

**Not launch blockers if disabled:** private notes ingestion, artifact/relic evolution, advanced media generation, PhysiChain integration, and new experimental identity previews.

**Evidence status:** This document is a checklist, not evidence that any of these checks passed.
