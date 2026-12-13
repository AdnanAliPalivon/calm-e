# Calm-e: notes for coding agents

Calm-e is a local-first web app (Vite, React, TypeScript) for one person's day: the sky over them, sleep, 25-minute sessions, peaks and a debrief journal. It runs in the browser and can be added to the iPhone home screen.

- Synthetic data only: never real names, patient data, journal text or backups in code, tests, screenshots or commits.
- Sun times come from the astronomy engine (`src/engines`, ported from Polivon), never estimated by hand or by a language model. `tests/sky.test.ts` pins them.
- No patient data anywhere. Debrief says so beside the editor.
- Everything stays on the device (localStorage). No analytics, no network calls except loading the app's own files.
- Reproduce before fixing: a failing test first, then the fix, and keep the test.
- Full check before calling work done: `npx tsc --noEmit`, `npx vitest run`, `npm run build`, then `npx playwright test` (desktop and iPhone).
- Don't push, deploy or publish unless asked. The site deploys to the public `calm-e-app` repository (GitHub Pages); this source repository stays private.
