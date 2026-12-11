# PHYSI Learn

A learning companion in the PHYSI ecosystem. Start with a question or course note and move through a clear learning loop:

1. Understand
2. Explore
3. Check
4. Review

## Product boundary

- Learning works without PhysiChain.
- Chats, notes and answers are not written on-chain.
- A future verified achievement may be recorded only through a deliberate action.
- `$PHY` is not required to access lessons.

## Local development

Requires Node.js 22.

```bash
npm install
npm run dev
```

Validation:

```bash
npm run check
npm run build
```

The app runs with no database configured: the landing page shows "no lessons published yet" and
admin shows a "not configured" notice.

## Lessons and admin

Set these in `.env.local` to turn the app on:

- `DATABASE_URL` — Postgres connection string (Neon serverless in production, any local Postgres
  for development). Run `npm run migrate` to apply the schema (it skips gracefully without the
  variable, which is what CI does).
- `ADMIN_PASSWORD` — the single admin password. `/admin` is the admin panel: create and edit
  lessons (Understand / Explore / Check / Review sections), publish them, and see learner
  progress and feedback.

Learners pick a handle in the browser; progress and lesson feedback are stored against that
handle. There are no learner passwords yet, so treat progress as informal.
