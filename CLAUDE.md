# Complices (prototype)

**This is the beta branch `beta/i18n`** (multilingual beta: fr, en-US, pt-PT). Read `BETA.md` first. Never commit to or push `main` or `claude/**` from here; push with `git -c push.negotiate=true push origin beta/i18n`. Beta overrides of the rules below: app id `io.github.thelexaa.complices.beta`, name "Complices Beta", purchases simulated in every build (`__BETA__`, `STORE`), beta wording allowed in the native build, only `beta-android.yml` runs. `npm run beta:guard` must pass.

i18n (beta): every interface text lives in `src/i18n/ns/*.ts`, three languages side by side (`defineNs({ fr, en, pt })`; keys and tuple lengths checked by tsc, function arity and key sets by `tests/i18n-structure.test.ts`); read `T.<ns>.<key>` at render time only, never at module level; texts that must never ship in the store build go to `ns/demo.ts`. Language setting `S.lang` ('auto' follows the phone, unknown → English). Content per language in `src/content/data/<lang>/*.json` (French fallback). Guide: `docs/i18n.md`, skill `.claude/skills/localiser-complices`. Tests: `tests/i18n.test.ts`, `e2e/i18n.mjs` (en-US, pt-PT), legacy e2e pinned to `fr-FR`.

Start every session by reading `docs/MEMOIRE.md` (project memory, in French: history, decisions, current state, next steps) and update it at the end of the session. The project owner writes in French: answer in French.

Seven party games in one mobile web app (Preact + Vite + TypeScript), built to a single self-contained HTML file. Three builds: `dist/` for the claude.ai artifact (online play through the `room` capability), `dist-web/` (`npm run build:web`, NET=peer) for GitHub Pages (online play through PeerJS, `src/net/peer.ts`) and `dist-native/` (`npm run build:native`, NET=native) for the Capacitor 9.2 apps in `android/` and `ios/` (iPhone only, online play hidden).

- `src/core/`: pure game engines (Mytho, La Mèche, Le Grand Écart, Synchro, Trait pour Trait, Spécial Invités, Coup Monté). Keep them free of DOM code: they are unit-tested and simulated (`tests/simulation.test.ts`, fast-check).
- `src/net/`: online Mytho over presence only (`mythoNet.ts`, pure and tested) and transports (`transport.ts`: claude.ai `room` capability, BroadcastChannel fallback with `?local`).
- `src/games/*.tsx`: one screen per game; `src/store.ts`: single serialisable store, saved to localStorage and the artifact hot snapshot.
- `src/native/`: everything native, with web fallbacks. Never import Capacitor or its plugins anywhere else.
- `src/content/`: content as JSON in `src/content/data/*.json`, with editorial QA fields (quote, checkedAt, sample, votes, features, theme, difficulty, kind...). `tests/content.test.ts` checks volumes, lengths, formats and typography; the Vite plugin `stripContentQa` removes the QA fields from the built HTML. Facts are verified and sourced: each carries a fr.wikipedia.org sentence in `quote` (checked by `verify_quotes.py` in the private studies repo); disputed facts carry a `caveat`. Every new fact must have a verified Wikipedia proof sentence.

Checks: `npm run check` (tsc, oxlint, vitest with simulations, both builds, Playwright: `e2e/smoke.mjs` all games, `e2e/scenarios.mjs` edge cases, `e2e/a11y.mjs` axe-core, `e2e/web.mjs` 3 browsers with a local PeerJS server, `e2e/native.mjs` native build; screenshots in `e2e/shots/`). Coverage: `npm run test:cov`.
The Capacitor CLI (`npx cap ...`) needs Node 24. CI: `.github/workflows/android.yml` and `ios.yml` (`xcode-27` image, Capacitor 9 needs Xcode 27).
UI rules learnt in the audit: never land on a secret screen when resuming (`privacyReset` in store.ts); buttons that appear mid-action are armed after a delay (`Pass`, `ArmedButton`, `tapOnce` in ui/kit.tsx); every game offers pause (keeps state) separately from abandon.
UI rules ("Projecteur" charter): one amber button per screen; no flash above 3 per second; colours checked by `e2e/contrast.mjs`; keep button labels stable, tests rely on them.
GitHub Pages deploys from `main` through `.github/workflows/pages.yml`.
Build for publishing with the artifact URL so join links and QR codes point to it: `SHARE_URL=<artifact url> npx vite build`.

Rules: no external service that needs an account or API key; purchases are simulated on the web and artifact builds, real in the native build (`src/native/purchases.ts`, `@capgo/native-purchases`, client-side validation only); purchases: grant, save, then finish the transaction; no beta or demo wording in the native build; Coup Monté missions never involve physical contact, alcohol or humiliation.
