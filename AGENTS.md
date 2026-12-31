# AGENTS.md (nautiSim)

Guidance for bots and coding agents working in this repo and the nautiSIM folder around it.

## Working rules

- Do not invent a tech stack, commands or architecture. If something is undecided, say so.
- Keep it simple for now. Add complexity as development calls for it.
- After you create a pull request, and again after each later push to it, append one line `<full head commit hash> <PR URL> <YYYY-MM-DD>` to `~/.orca/bots/clawdev/needsReview`. It is a local file outside this repo: append only, and never commit it.
- Only a new reviewer agent started by the owner or clawDev reviews these, using `~/.orca/bots/clawdev/skills/senior-reviewer/SKILL.md`. Authors do not review their own work.

## The project

nautiSIM is an RL (reinforcement learning) simulation platform: an ocean simulation with autonomous ships.

So far the code is a preliminary skeleton: a backend with only a health check, and a frontend that shows the backend's status over an ocean scene. There are no ships, simulation or training yet.

## Layout

```
nautiSIM\          <- outer folder; NOT a git repository
  nautiSim\        <- the platform repo (this one), where developers will work
    AGENTS.md      <- this file
    backend\       <- Flask app (see backend\README.md)
    frontend\      <- React + three.js app (see frontend\README.md)
  daCAD\           <- a separate repo: a fork of FreeCAD
```

**Run git for the platform in `nautiSim\`**, not in the outer folder. From the outer folder:

```
git -C nautiSim status
```

| Directory | `origin` | Notes |
|---|---|---|
| `nautiSim\` | `https://github.com/chesterrc/nautiSim.git` | Platform code goes here |
| `daCAD\` | `git@github.com:chesterrc/daCAD.git` | `upstream` is `FreeCAD/FreeCAD` |

## Stack

- **Backend:** Python and Flask. Tests use pytest and Playwright for Python. The only route is `GET /api/health`, which returns `{"status":"ok"}`.
- **Frontend:** React, three.js and Vite (plain JavaScript). Tests use Vitest, React Testing Library and Playwright. It checks `/api/health` every 3 seconds and draws a water plane with an orbit camera.
- The frontend's dev and preview servers proxy `/api` to `http://localhost:5000`.

## Commands

Checked on Windows (PowerShell) with Python 3.12.6, Node 24.13.1 and npm 11.1.0. The frontend requires Node 22.12+ or 24+. The READMEs have the macOS/Linux forms.

Backend, from `backend\`:

```powershell
python -m venv .venv
.venv\Scripts\python -m pip install -r requirements-dev.txt
.venv\Scripts\python -m flask --app nautisim run --port 5000   # run
.venv\Scripts\python -m pytest                                 # test
```

Frontend, from `frontend\`:

```powershell
npm ci                            # setup
npm run dev                       # run, on http://localhost:5173 by default
npm test                          # unit tests
npx playwright install chromium   # once, before the end-to-end tests
npm run test:e2e                  # end-to-end tests
npm run build                     # output in dist\
```

- `npm run test:e2e` starts its own dev server on port 5174 and mocks `/api/health`. Stop `npm run dev` first: Vite refuses to start a second dev server for the project.
- To run the end-to-end tests against the real backend, start it on port 5000, then `$env:E2E_REAL=1; npm run test:e2e`.
- `npm run build` currently warns that the JavaScript chunk is larger than 500 kB.

## CI

`.github/workflows/pr-tests.yml` runs on pull requests (opened, updated, reopened) with read-only permissions, on Ubuntu with Python 3.12 and Node 24. It runs the backend tests, then in a separate job the frontend unit tests, build and end-to-end tests (mocked and real backend). Tests only; there is no deployment.

Changes reach `main` only through a pull request; direct pushes are rejected, so make changes on a branch. No approving review is needed. Both checks, `Backend tests` and `Frontend tests`, are required to merge, and the branch must be up to date with `main`. These rules apply to admins too.

## Current state (checked 2026-12-31)

- The backend and frontend are on `main`, which is published to `origin` (a public GitHub repository).

Update this file as the code changes. Check the repo before relying on the dated notes.
