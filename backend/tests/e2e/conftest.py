"""Fixtures that start a real server and talk to it over HTTP with Playwright."""

import socket
import subprocess
import sys
import tempfile
import time
import urllib.error
import urllib.request
from pathlib import Path

import pytest

BACKEND_DIR = Path(__file__).resolve().parents[2]
STARTUP_TIMEOUT = 20  # seconds


def _free_port():
    with socket.socket() as sock:
        sock.bind(("127.0.0.1", 0))
        return sock.getsockname()[1]


def _wait_until_healthy(process, url):
    # Skip any configured proxy: the server is on this machine.
    opener = urllib.request.build_opener(urllib.request.ProxyHandler({}))
    deadline = time.monotonic() + STARTUP_TIMEOUT
    while time.monotonic() < deadline:
        if process.poll() is not None:
            return False
        try:
            with opener.open(f"{url}/api/health", timeout=1):
                return True
        except (urllib.error.URLError, OSError):
            time.sleep(0.1)
    return False


@pytest.fixture(scope="session")
def server_url():
    """Run the documented server command on a free port for the test session."""
    port = _free_port()
    url = f"http://127.0.0.1:{port}"
    # A file rather than a pipe, so request logging can never block the server.
    with tempfile.TemporaryFile() as log:
        process = subprocess.Popen(
            [sys.executable, "-m", "flask", "--app", "nautisim", "run",
             "--port", str(port)],
            cwd=BACKEND_DIR,
            stdout=log,
            stderr=subprocess.STDOUT,
        )
        try:
            if not _wait_until_healthy(process, url):
                log.seek(0)
                pytest.fail(f"server did not start:\n{log.read().decode(errors='replace')}")
            yield url
        finally:
            process.terminate()
            process.wait(timeout=10)


@pytest.fixture
def api(playwright, server_url):
    """A Playwright request context, with the world reset to seed 0."""
    context = playwright.request.new_context(base_url=server_url)
    assert context.post("/api/reset", data={"seed": 0}).ok
    yield context
    context.dispose()
