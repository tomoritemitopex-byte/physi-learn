# PHYSI Learn

**A calmer way to turn course notes into understanding.**

PHYSI Learn is a learning companion in the PHYSI ecosystem. It guides learners from a question or course note through four connected stages:

**Understand → Explore → Check → Review**

> **Project status:** Active development. Some features require a configured database and administrator password. This repository is not a claim of production readiness.

## What it does

| Stage | Purpose |
| --- | --- |
| **Understand** | Start with the core idea and an approachable explanation. |
| **Explore** | Go deeper with supporting lesson material. |
| **Check** | Test understanding with lesson questions. |
| **Review** | Revisit concepts and consolidate learning. |

### Learning and administration

- Browse published lessons and move through the four-stage learning flow.
- Track informal progress and submit lesson feedback using a learner handle.
- Use the `/admin` panel to create, edit, and publish lessons, and inspect progress and feedback when configured.

**Current limitation:** Learner handles do not have passwords. Do not treat handle-based progress as verified identity.

## Get started locally

**Prerequisite:** Node.js 22 and npm.

```bash
npm install
npm run dev
```

Open the local URL printed by the development server.

### Optional database and admin setup

Create `.env.local` using `.env.example` as a reference, and configure:

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | PostgreSQL connection string (Neon serverless in production, or local PostgreSQL for development). |
| `ADMIN_PASSWORD` | Password for the `/admin` management interface. |

Apply the database schema:

```bash
npm run migrate
```

Without a database, the application still starts: the landing page displays a **no lessons published yet** state and admin displays a **not configured** notice. Never commit `.env.local` or real credentials.

## Quality checks

```bash
npm run check
npm run test:props
npm run build
```

These are commands to run, not a claim that the current branch has passed them. See [`AGENTS.md`](AGENTS.md) for the repository's Five Machines engineering rules, including Elm UI boundaries and runtime verification requirements.

## Architecture at a glance

- **Elm:** UI surfaces being migrated to Elm (`elm-src/`).
- **Next.js / TypeScript:** Web server, data access, and API layer (`app/`, `lib/`).
- **PostgreSQL:** Optional lesson, progress, and feedback persistence (`database/`).

Contributions should preserve the existing layer boundaries and follow [`AGENTS.md`](AGENTS.md).

## Product principles

- Learning works without PhysiChain.
- Chats, notes, and answers are **not** written on-chain.
- A future verified achievement would require a deliberate user action.
- `$PHY` is **not** required to access lessons.

## Development coordination

Use [GitHub Issues](../../issues) to discuss work and [Pull Requests](../../pulls) to review changes. Please include test outcomes, changed routes, and relevant Five Machines checks in each PR.

---

**PHYSI Learn** · Understand. Explore. Check. Review.
