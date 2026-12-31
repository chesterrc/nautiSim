"""End-to-end API tests against a running server."""


def test_health(api):
    response = api.get("/api/health")
    assert response.status == 200
    assert response.json() == {"status": "ok"}
