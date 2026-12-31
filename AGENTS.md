# AGENTS.md (nautiSim)

Guidance for bots and coding agents working in this repo and the nautiSIM folder around it.

## Working rules

- Do not invent a tech stack, commands or architecture. If something is undecided, say so.

## The project

nautiSIM is an RL (reinforcement learning) simulation platform: an ocean simulation with autonomous ships.

## Layout

```
nautiSIM\          <- outer folder; NOT a git repository
  nautiSim\        <- the platform repo (this one), where developers will work
    AGENTS.md      <- this file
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

## Current state (checked 2026-12-31)

- `nautiSim\` has **no commits** and no files other than this one (not yet committed), and `git ls-remote` showed no refs on GitHub either.
- Its local branch is `main`. `git status` reports `origin/main` as gone, which is consistent with the remote having no commits.
- Tech stack, build/run/test commands, code layout and architecture: **undecided**. None exist in the repo.
- `daCAD\` has a full FreeCAD-based source tree on `main`. How it relates to the platform is **not decided or not recorded**; do not assume it is part of it.

## Easy mistakes

- `nautiSIM` (the outer folder) and `nautiSim` (the repo inside it) differ only in capitalization. Check which one you are in.
- The README and build files under `daCAD\` describe FreeCAD, not the nautiSIM platform.
- Anything saved in the outer folder, outside the two repos, is not version controlled.

## Keeping this file current

Update the state above, and add the stack, commands and architecture, once they exist. Check the repo before relying on the dated notes.
