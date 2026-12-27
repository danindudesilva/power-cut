# Power Cut

A one-finger memory game. You see a room, the lights go out, and you drag from the bed to the candle from memory. Then the lights come back and show what you walked into.

SPEC.md is the source of truth for behaviour. If code and spec disagree, stop and ask.

## Stack
- Vite, TypeScript (strict), Canvas 2D, Vitest, Playwright. No game engine and no UI framework.
- Zero runtime dependencies in the prototype. Ask before adding one.
- Static site: no backend, accounts, cookies or third-party analytics.
- Later the same build is wrapped with Capacitor for Android, so browser-only features go behind `src/platform/`.

## Layout
- `src/core/` pure game logic. No DOM, no `Date`, no `Math.random`, no timers. Time is passed in.
- `src/render/` draws a state to the canvas. Never changes state.
- `src/platform/` storage, share, sound, haptics, clock.
- `src/strings.ts` every word the player sees (Sinhala and Tamil come later).
- `src/main.ts` wires input, the core and rendering together.

## Rules
- `src/core/room.ts` is finished and tested. Do not change its output: every daily room depends on it. A deliberate change needs my approval and a new `GENERATOR_VERSION`.
- Write the failing test first for anything in `src/core/`.
- All tuning numbers live in `src/core/config.ts` or `difficulty()` in `room.ts`, never inline.
- Everything is drawn in code or synthesised. No downloaded art, fonts or audio.
- Lights fade; they never strobe or flicker rapidly (photosensitivity).
- One milestone per branch and pull request. Do only the milestone I asked for. List extra ideas; don't build them.

## Commands
`npm run dev`, `npm test`, `npm run e2e`, `npm run typecheck`, `npm run build`

## Done means
Typecheck, tests and build pass, you have looked at a 360x740 screenshot, and you have told me what to try by hand.
