# nautiSIM backend (preliminary)

A small Flask app serving an in-memory 2D ocean world with three ships. There
is no training, database or authentication. Restarting the server loses the
world.

Developed with Python 3.12. All commands below run from `backend/`.

## Setup

Windows (PowerShell):

```powershell
python -m venv .venv
.venv\Scripts\python -m pip install -r requirements-dev.txt
```

macOS or Linux:

```bash
python3 -m venv .venv
.venv/bin/python -m pip install -r requirements-dev.txt
```

## Run

```powershell
.venv\Scripts\python -m flask --app nautisim run --port 5000
```

(`.venv/bin/python` on macOS or Linux.) This is Flask's development server,
listening on `127.0.0.1` only.

## Test

```powershell
.venv\Scripts\python -m pytest
```

This one command runs everything:

- `tests/test_sim.py`: simulation unit tests
- `tests/test_api.py`: API tests with Flask's test client
- `tests/e2e/`: end-to-end API tests using Playwright for Python
  (`pytest-playwright`). They start a real server on a free port and stop it
  afterwards, so nothing needs to be running.

To run only the end-to-end tests:

```powershell
.venv\Scripts\python -m pytest tests/e2e
```

The end-to-end tests only send HTTP requests, so `playwright install` (the
browser download) is not needed. Browser UI tests belong to the frontend.

## API

| Method and path | Body | Returns |
|---|---|---|
| `GET /api/health` | | `{"status":"ok"}` |
| `GET /api/state` | | STATE |
| `POST /api/reset` | `{"seed": int}`, optional | STATE |
| `POST /api/step` | `{"actions": {"<shipId>": {"throttle": -1..1, "rudder": -1..1}}}` | STATE |

```
STATE = {"tick": int,
         "bounds": {"width": number, "height": number},
         "ships": [{"id": string, "x": number, "y": number,
                    "heading": number, "speed": number}]}
```

Units are metres, seconds and radians. The origin is bottom-left; heading 0 is
+x and increases counterclockwise. Invalid input returns 400 with
`{"error": string}` and leaves the world unchanged.

Behaviour the contract does not spell out:

- Ship ids are `ship-0`, `ship-1`, `ship-2`. The world is 1000 x 1000 m.
- Without a seed, reset uses seed 0. The server also starts with seed 0.
- A step body may be empty, `{}` or `{"actions": {}}`.
- Each listed ship needs both `throttle` and `rudder`. Out-of-range values,
  unknown ship ids and unknown fields are rejected, not clamped or ignored.
- A ship with no action keeps its speed and heading. Actions last one tick.
- One tick is 1 s. Throttle changes speed by up to 1 m/s per tick (0 to
  10 m/s, no reversing). Rudder turns up to 10 degrees per tick, positive
  counterclockwise, even when stopped.
- `heading` is in `[0, 2π)`.
- A ship that hits the edge of the world stays on it with speed 0.
- Browser requests are allowed from `localhost` and `127.0.0.1` on any port
  (CORS).

## Layout and RL use

- `nautisim/__init__.py`: application factory, `create_app()`
- `nautisim/api.py`: routes and input validation
- `nautisim/sim.py`: the simulation, with no Flask dependency

An RL environment can use the simulation directly:

```python
from nautisim.sim import Action, World

world = World()
state = world.reset(seed=1)
state = world.step({"ship-0": Action(throttle=1.0, rudder=0.0)})
```

Observations, rewards and episode termination are not defined yet.
