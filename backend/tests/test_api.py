import pytest

from nautisim import create_app


def assert_state(body):
    assert set(body) == {"tick", "bounds", "ships"}
    assert isinstance(body["tick"], int)
    assert set(body["bounds"]) == {"width", "height"}
    assert body["ships"]
    for ship in body["ships"]:
        assert set(ship) == {"id", "x", "y", "heading", "speed"}
        assert isinstance(ship["id"], str)
        assert 0 <= ship["x"] <= body["bounds"]["width"]
        assert 0 <= ship["y"] <= body["bounds"]["height"]


def test_health(client):
    response = client.get("/api/health")
    assert response.status_code == 200
    assert response.get_json() == {"status": "ok"}


def test_state_matches_contract(client):
    response = client.get("/api/state")
    assert response.status_code == 200
    assert_state(response.get_json())


def test_reset_is_reproducible(client):
    first = client.post("/api/reset", json={"seed": 42}).get_json()
    client.post("/api/step", json={"actions": {}})
    assert client.post("/api/reset", json={"seed": 42}).get_json() == first
    assert_state(first)


@pytest.mark.parametrize("kwargs", [{}, {"json": {}}])
def test_reset_seed_is_optional(client, kwargs):
    response = client.post("/api/reset", **kwargs)
    assert response.status_code == 200
    assert response.get_json()["tick"] == 0


@pytest.mark.parametrize(
    "kwargs", [{}, {"json": {}}, {"json": {"actions": {}}}]
)
def test_step_without_actions_advances_one_tick(client, kwargs):
    response = client.post("/api/step", **kwargs)
    assert response.status_code == 200
    assert response.get_json()["tick"] == 1
    assert_state(response.get_json())


def test_step_applies_actions(client):
    before = client.get("/api/state").get_json()["ships"][0]
    action = {"throttle": 1, "rudder": 0}
    body = client.post("/api/step", json={"actions": {"ship-0": action}}).get_json()
    assert body["ships"][0]["speed"] == pytest.approx(before["speed"] + 1.0)


def action_body(throttle=0, rudder=0):
    return {"actions": {"ship-0": {"throttle": throttle, "rudder": rudder}}}


@pytest.mark.parametrize(
    "path, data",
    [
        ("/api/reset", "not json"),
        ("/api/reset", "[]"),
        ("/api/reset", "null"),
        ("/api/reset", '{"seed": "1"}'),
        ("/api/reset", '{"seed": 1.5}'),
        ("/api/reset", '{"seed": true}'),
        ("/api/reset", '{"seed": null}'),
        ("/api/reset", '{"sead": 1}'),
        ("/api/step", "{"),
        ("/api/step", "[" * 20000),
        ("/api/step", '{"actions": []}'),
        ("/api/step", '{"actions": null}'),
        ("/api/step", '{"actions": {"ghost": {"throttle": 0, "rudder": 0}}}'),
        ("/api/step", '{"actions": {"ship-0": 1}}'),
        ("/api/step", '{"actions": {"ship-0": {"throttle": 0}}}'),
        ("/api/step", '{"actions": {"ship-0": {"throttle": NaN, "rudder": 0}}}'),
    ],
)
def test_invalid_input_is_rejected(client, path, data):
    before = client.get("/api/state").get_json()
    response = client.post(path, data=data, content_type="application/json")
    assert response.status_code == 400
    assert isinstance(response.get_json()["error"], str)
    assert client.get("/api/state").get_json() == before


@pytest.mark.parametrize("value", [1.01, -1.01, "1", True, None])
@pytest.mark.parametrize("control", ["throttle", "rudder"])
def test_bad_control_values_are_rejected(client, control, value):
    response = client.post("/api/step", json=action_body(**{control: value}))
    assert response.status_code == 400
    assert control in response.get_json()["error"]
    assert client.get("/api/state").get_json()["tick"] == 0


@pytest.mark.parametrize(
    "method, path, status",
    [("get", "/api/nope", 404), ("get", "/api/step", 405)],
)
def test_http_errors_are_json(client, method, path, status):
    response = getattr(client, method)(path)
    assert response.status_code == status
    assert isinstance(response.get_json()["error"], str)


def test_cors_allows_only_local_origins(client):
    local = client.options("/api/step", headers={"Origin": "http://localhost:5173"})
    assert local.headers["Access-Control-Allow-Origin"] == "http://localhost:5173"
    other = client.get("/api/state", headers={"Origin": "http://localhost.evil.test"})
    assert "Access-Control-Allow-Origin" not in other.headers


def test_each_app_has_its_own_world():
    first, second = create_app().test_client(), create_app().test_client()
    first.post("/api/step")
    assert second.get("/api/state").get_json()["tick"] == 0
