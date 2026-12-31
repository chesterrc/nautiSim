# nautiSIM frontend (preliminary)

A Vite + React app that draws the simulation with three.js: an ocean plane, simple
ship meshes, an orbit camera, and reset / step / play-pause controls.

## Setup

Requires Node 22.12+ or 24+ (developed on 24.13.1). From `frontend/`:

```
npm ci
```

## Run

```
npm run dev
```

Open the URL Vite prints (http://localhost:5173 by default). `/api` is proxied to
the backend at `http://localhost:5000`; start the backend separately. Without it
the app shows "Cannot reach the backend" and retries every 3 seconds.

Drag to orbit, right-drag to pan, scroll to zoom.

## Test

```
npm test
```

Vitest and React Testing Library with a mocked backend. No server or GPU needed.
The WebGL view is covered by the end-to-end tests below.

## End-to-end tests

Playwright drives the running UI in Chromium. Install the browser once, then run:

```
npx playwright install chromium
npm run test:e2e
```

Playwright starts its own dev server on port 5174 and mocks `/api` in the browser,
so no backend is needed. To run against the real backend, start it on port 5000
and set `E2E_REAL` (this resets and steps the live simulation):

```
E2E_REAL=1 npm run test:e2e              # bash
$env:E2E_REAL=1; npm run test:e2e        # PowerShell
```

The unreachable-backend test simulates the outage in the browser in both modes.

## Build

```
npm run build
```

Output goes to `dist/`. `npm run preview` serves it with the same `/api` proxy.
A real deployment would need its own `/api` routing.

## Notes

- Scene mapping (`src/mapping.js`): sim `+x` is scene `+x`, sim `+y` is scene `-z`,
  centred on the world, with `rotation.y = heading`.
- The API contract has no ship dimensions, so ships are drawn at 4% of the longer
  world side. They are not to scale.
- Play sends one step at a time, about 100 ms after the previous one returns.
  Step requests send empty actions; there is no manual ship steering yet.
