# nautiSIM backend (preliminary)

A small Flask app that only has a health check so far. There is no simulation,
training, database or authentication.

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

This one command runs both tests, each a check of `GET /api/health`:

- `tests/test_api.py`: with Flask's test client
- `tests/e2e/`: end to end, using Playwright for Python
  (`pytest-playwright`). It starts a real server on a free port and stops it
  afterwards, so nothing needs to be running.

To run only the end-to-end test:

```powershell
.venv\Scripts\python -m pytest tests/e2e
```

The end-to-end test only sends HTTP requests, so `playwright install` (the
browser download) is not needed. Browser UI tests belong to the frontend.

## API

| Method and path | Returns |
|---|---|
| `GET /api/health` | `{"status":"ok"}` |

## Layout

- `nautisim/__init__.py`: application factory, `create_app()`
- `nautisim/api.py`: routes
