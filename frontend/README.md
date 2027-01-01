# nautiSIM frontend (preliminary)

A Vite + React app that opens on a `StartPage`: a three.js globe of the Earth with
the oceans highlighted. There are no ships and no simulation controls.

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
the backend at `http://localhost:5000`. The UI does not call the backend yet, so
it runs without one.

Left-drag to rotate the globe, scroll to zoom. The right button is left to the
browser, so right-click opens its menu. Pins mark one port for each of many large
cities; hover or click a pin to see its name.

## Globe

- `src/globe/layers.js`: where to add things on the globe; it documents how.
- `src/globe/geo.js`: latitude and longitude to a 3D position.
- `src/globe/ports.js`: port pins; hover or click one for its port and city.
- `src/globe/lanes.js`: the shipping lanes, drawn as dotted lines.
- `src/data/README.md`: source and license of the map data.

## Test

```
npm test
```

Vitest and React Testing Library. No server or GPU needed.
The WebGL view is covered by the end-to-end tests below.

## End-to-end tests

Playwright drives the running UI in Chromium. Install the browser once, then run:

```
npx playwright install chromium
npm run test:e2e
```

Playwright starts its own dev server on port 5174; no backend is needed. One
extra test checks the `/api` proxy against the real backend: start it on port
5000 and set `E2E_REAL`:

```
E2E_REAL=1 npm run test:e2e              # bash
$env:E2E_REAL=1; npm run test:e2e        # PowerShell
```

## Build

```
npm run build
```

Output goes to `dist/`. `npm run preview` serves it with the same `/api` proxy.
A real deployment would need its own `/api` routing.
