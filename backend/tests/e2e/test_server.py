"""End-to-end API tests against a running server."""


def test_health(api):
    response = api.get("/api/health")
    assert response.status == 200
    assert response.json() == {"status": "ok"}


def test_reset_step_loop_is_reproducible(api):
    actions = {"ship-0": {"throttle": 0.5, "rudder": -0.5}}

    def episode():
        states = [api.post("/api/reset", data={"seed": 11}).json()]
        for _ in range(5):
            response = api.post("/api/step", data={"actions": actions})
            assert response.status == 200
            states.append(response.json())
        return states

    first = episode()
    assert [state["tick"] for state in first] == list(range(6))
    assert episode() == first


def test_state_persists_between_requests(api):
    stepped = api.post("/api/step", data={"actions": {}}).json()
    assert api.get("/api/state").json() == stepped


def test_invalid_input_returns_400_and_changes_nothing(api):
    before = api.get("/api/state").json()
    response = api.post(
        "/api/step",
        data={"actions": {"ghost": {"throttle": 0, "rudder": 0}}},
    )
    assert response.status == 400
    assert isinstance(response.json()["error"], str)
    assert api.get("/api/state").json() == before


def test_cors_preflight_from_local_frontend(api):
    origin = "http://localhost:5173"
    response = api.fetch(
        "/api/step",
        method="OPTIONS",
        headers={"Origin": origin, "Access-Control-Request-Method": "POST"},
    )
    assert response.ok
    assert response.headers["access-control-allow-origin"] == origin
