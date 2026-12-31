"""HTTP routes and request validation."""

import json

from flask import Blueprint, current_app, jsonify, request

from .sim import Action

bp = Blueprint("api", __name__, url_prefix="/api")


class InvalidInput(ValueError):
    pass


def _read_object(allowed_keys):
    """Parse the request body as a JSON object. An empty body means {}."""
    raw = request.get_data()
    if not raw.strip():
        return {}
    try:
        body = json.loads(raw)
    except (ValueError, RecursionError):
        raise InvalidInput("body must be valid JSON") from None
    if not isinstance(body, dict):
        raise InvalidInput("body must be a JSON object")
    unknown = sorted(set(body) - allowed_keys)
    if unknown:
        raise InvalidInput(f"unknown field: {unknown[0]}")
    return body


def _parse_control(ship_id, action, name):
    value = action[name]
    # bool is a subclass of int; NaN fails the range comparison.
    if (
        isinstance(value, bool)
        or not isinstance(value, (int, float))
        or not -1 <= value <= 1
    ):
        raise InvalidInput(f"{ship_id}.{name} must be a number from -1 to 1")
    return float(value)


def _parse_actions(actions, ship_ids):
    if not isinstance(actions, dict):
        raise InvalidInput("actions must be an object")
    parsed = {}
    for ship_id, action in actions.items():
        if ship_id not in ship_ids:
            raise InvalidInput(f"unknown ship id: {ship_id}")
        if not isinstance(action, dict) or set(action) != {"throttle", "rudder"}:
            raise InvalidInput(f"{ship_id} needs exactly throttle and rudder")
        parsed[ship_id] = Action(
            throttle=_parse_control(ship_id, action, "throttle"),
            rudder=_parse_control(ship_id, action, "rudder"),
        )
    return parsed


def _world():
    return current_app.extensions["world"]


def _lock():
    return current_app.extensions["world_lock"]


@bp.get("/health")
def health():
    return jsonify(status="ok")


@bp.get("/state")
def state():
    with _lock():
        return jsonify(_world().state())


@bp.post("/reset")
def reset():
    body = _read_object({"seed"})
    seed = body.get("seed", 0)
    if isinstance(seed, bool) or not isinstance(seed, int):
        raise InvalidInput("seed must be an integer")
    with _lock():
        return jsonify(_world().reset(seed))


@bp.post("/step")
def step():
    body = _read_object({"actions"})
    with _lock():
        world = _world()
        # Everything is validated before the world changes.
        actions = _parse_actions(body.get("actions", {}), world.ships)
        return jsonify(world.step(actions))
