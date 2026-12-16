# Complices (prototype)

Five party games in one mobile web app (Preact + Vite + TypeScript), built to a single self-contained `dist/index.html` and published as a claude.ai artifact.

- `src/core/`: pure game engines (Mytho, Synchro, Trait pour Trait, Spécial Invités, Coup Monté). Keep them free of DOM code: they are unit-tested.
- `src/net/`: online Mytho over presence only (`mythoNet.ts`, pure and tested) and transports (`transport.ts`: claude.ai `room` capability, BroadcastChannel fallback with `?local`).
- `src/games/*.tsx`: one screen per game; `src/store.ts`: single serialisable store, saved to localStorage and the artifact hot snapshot.
- `src/content/`: demo content. Facts are marked as to be verified before any public release.

Checks: `npm run check` (tsc, vitest, build, Playwright smoke test in `e2e/smoke.mjs`, screenshots in `e2e/shots/`).
Build for publishing with the artifact URL so join links and QR codes point to it: `SHARE_URL=<artifact url> npx vite build`.

Rules: no external service that needs an account or API key; purchases are simulated; Coup Monté missions never involve physical contact, alcohol or humiliation.
