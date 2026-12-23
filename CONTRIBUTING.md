# Contributing to PHYSI Learn

Thanks for helping improve the learning experience.

## Start here

1. Read [README.md](README.md) for the product, setup, and boundaries.
2. Read [AGENTS.md](AGENTS.md) before any code changes. Its Five Machines rules are mandatory.
3. Open or choose a focused GitHub issue. Explain the learner or administrator problem first.
4. Create a branch for the issue. Keep changes small and avoid unrelated rewrites.
5. Open a pull request using the template, with verification outcomes and screenshots for visual changes.
6. Wait for owner review before merging.

## Local checks

Requires Node.js 22.

```bash
npm install
npm run check
npm run test:props
npm run build
```

For runtime-sensitive changes, boot the built app and verify changed routes and the no-database degraded path as required by AGENTS.md. If you cannot run a check, say so explicitly.

## Architecture boundaries

- Elm owns ported UI surfaces in `elm-src/`.
- Next.js/TypeScript owns the server, data and API tier.
- Keep Elm/JavaScript seams explicit and tested.
- Do not add interactive React to an already ported Elm surface.

## Safety and privacy

Never commit `.env.local`, passwords, tokens, database URLs, or learner information. Use `.env.example` for configuration guidance. Keep the product usable without PhysiChain and do not put chats, notes or answers on-chain.
