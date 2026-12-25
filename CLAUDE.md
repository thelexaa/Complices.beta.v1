# Complices (prototype)

Start every session by reading `docs/MEMOIRE.md` (project memory, in French: history, decisions, current state, next steps) and update it at the end of the session. The project owner writes in French: answer in French.

Seven party games in one mobile web app (Preact + Vite + TypeScript), built to a single self-contained HTML file. Two builds: `dist/` for the claude.ai artifact (online play through the `room` capability) and `dist-web/` (`npm run build:web`, NET=peer) for GitHub Pages (online play through PeerJS, `src/net/peer.ts`).

- `src/core/`: pure game engines (Mytho, La Mèche, Le Grand Écart, Synchro, Trait pour Trait, Spécial Invités, Coup Monté). Keep them free of DOM code: they are unit-tested and simulated (`tests/simulation.test.ts`, fast-check).
- `src/net/`: online Mytho over presence only (`mythoNet.ts`, pure and tested) and transports (`transport.ts`: claude.ai `room` capability, BroadcastChannel fallback with `?local`).
- `src/games/*.tsx`: one screen per game; `src/store.ts`: single serialisable store, saved to localStorage and the artifact hot snapshot.
- `src/content/`: content as JSON in `src/content/data/*.json`, with editorial QA fields (quote, checkedAt, sample, votes, features, theme, difficulty, kind...). `tests/content.test.ts` checks volumes, lengths, formats and typography; the Vite plugin `stripContentQa` removes the QA fields from the built HTML. Facts are verified and sourced: each carries a fr.wikipedia.org sentence in `quote` (checked by `verify_quotes.py` in the private studies repo); disputed facts carry a `caveat`. Every new fact must have a verified Wikipedia proof sentence.

Checks: `npm run check` (tsc, oxlint, vitest with simulations, both builds, Playwright: `e2e/smoke.mjs` all games, `e2e/scenarios.mjs` edge cases, `e2e/a11y.mjs` axe-core, `e2e/web.mjs` 3 browsers with a local PeerJS server; screenshots in `e2e/shots/`). Coverage: `npm run test:cov`.
UI rules learnt in the audit: never land on a secret screen when resuming (`privacyReset` in store.ts); buttons that appear mid-action are armed after a delay (`Pass`, `ArmedButton`, `tapOnce` in ui/kit.tsx); every game offers pause (keeps state) separately from abandon.
UI rules ("Projecteur" charter): one amber button per screen; no flash above 3 per second; colours checked by `e2e/contrast.mjs`; keep button labels stable, tests rely on them.
GitHub Pages deploys from `main` through `.github/workflows/pages.yml`.
Build for publishing with the artifact URL so join links and QR codes point to it: `SHARE_URL=<artifact url> npx vite build`.

Rules: no external service that needs an account or API key; purchases are simulated on the web and artifact builds, real in the native build (`src/native/purchases.ts`, `@capgo/native-purchases`, client-side validation only); Coup Monté missions never involve physical contact, alcohol or humiliation.
