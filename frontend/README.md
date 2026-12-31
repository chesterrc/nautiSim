# nautiSIM frontend (preliminary)

A Vite + React app that draws an ocean plane with three.js, with an orbit camera,
and shows whether the backend is reachable. There are no ships and no simulation
controls.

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
the backend at `http://localhost:5000`; start the backend separately. The app
calls `GET /api/health` every 3 seconds and shows either "Connected to the
backend" or "Cannot reach the backend".

Drag to orbit, right-drag to pan, scroll to zoom.

## Test

```
npm test
```

Vitest and React Testing Library with `fetch` mocked. No server or GPU needed.
The WebGL view is covered by the end-to-end tests below.

## End-to-end tests

Playwright drives the running UI in Chromium. Install the browser once, then run:

```
npx playwright install chromium
npm run test:e2e
```

Playwright starts its own dev server on port 5174 and mocks `/api/health` in the
browser, so no backend is needed. To run against the real backend, start it on
port 5000 and set `E2E_REAL`:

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
