# Complices (prototype)

Start every session by reading `docs/MEMOIRE.md` (project memory, in French: history, decisions, current state, next steps) and update it at the end of the session. The project owner writes in French: answer in French.

Seven party games in one mobile web app (Preact + Vite + TypeScript), built to a single self-contained HTML file. Two builds: `dist/` for the claude.ai artifact (online play through the `room` capability) and `dist-web/` (`npm run build:web`, NET=peer) for GitHub Pages (online play through PeerJS, `src/net/peer.ts`).

- `src/core/`: pure game engines (Mytho, La Mèche, Le Grand Écart, Synchro, Trait pour Trait, Spécial Invités, Coup Monté). Keep them free of DOM code: they are unit-tested and simulated (`tests/simulation.test.ts`, fast-check).
- `src/net/`: online Mytho over presence only (`mythoNet.ts`, pure and tested) and transports (`transport.ts`: claude.ai `room` capability, BroadcastChannel fallback with `?local`).
- `src/games/*.tsx`: one screen per game; `src/store.ts`: single serialisable store, saved to localStorage and the artifact hot snapshot.
- `src/content/`: demo content. Facts are marked as to be verified before any public release.

Checks: `npm run check` (tsc, oxlint, vitest with simulations, both builds, Playwright: `e2e/smoke.mjs` all games, `e2e/scenarios.mjs` edge cases, `e2e/a11y.mjs` axe-core, `e2e/web.mjs` 3 browsers with a local PeerJS server; screenshots in `e2e/shots/`). Coverage: `npm run test:cov`.
UI rules learnt in the audit: never land on a secret screen when resuming (`privacyReset` in store.ts); buttons that appear mid-action are armed after a delay (`Pass`, `ArmedButton`, `tapOnce` in ui/kit.tsx); every game offers pause (keeps state) separately from abandon.
GitHub Pages deploys from `main` through `.github/workflows/pages.yml`.
Build for publishing with the artifact URL so join links and QR codes point to it: `SHARE_URL=<artifact url> npx vite build`.

Rules: no external service that needs an account or API key; purchases are simulated; Coup Monté missions never involve physical contact, alcohol or humiliation.
