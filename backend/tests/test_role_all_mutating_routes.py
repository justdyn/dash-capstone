import uuid

from tests.fixture_paths import GOLDEN_XLSX
from tests.test_cpl_metrics_api import _login, _make_user


# Public authentication and a response-only download are intentionally not admin writes.
EXCLUSIONS = {
    ("POST", "/api/v1/auth/login"): "Public credential exchange; it creates no application record.",
    ("POST", "/api/v1/auth/register"): "Self-registration is currently open in development mode; see finding.",
    ("POST", "/api/v1/exports"): "Builds a downloadable response and does not persist application data.",
}


def _request(client, method, path, headers):
    user_id = str(uuid.uuid4())
    batch_id = str(uuid.uuid4())
    followup_id = str(uuid.uuid4())
    route_path = path.removeprefix("/api/v1")
    if route_path in {"/imports/simkur", "/imports/simkur/preview",
                      "/curriculum/mapping/preview", "/curriculum/mapping"}:
        files = {"file": (GOLDEN_XLSX.name, GOLDEN_XLSX.read_bytes())}
        data = {"semester": "Ganjil 2026/2027", "angkatan": "2024"} if route_path == "/imports/simkur" else None
        return client.request(method, path, headers=headers, files=files, data=data)
    if route_path == "/users":
        return client.request(method, path, headers=headers, json={
            "email": f"new-{user_id}@example.test", "full_name": "New User",
            "password": "password12", "role": "dosen",
        })
    if route_path == "/users/{user_id}":
        return client.request(method, f"/api/v1/users/{user_id}", headers=headers, json={"full_name": "Updated"})
    if route_path == "/imports/{batch_id}":
        return client.request(method, f"/api/v1/imports/{batch_id}", headers=headers)
    if route_path == "/followups":
        return client.request(method, path, headers=headers, json={
            "cpl_code": "CPL-08", "course_code": "SI2514024", "semester": "Ganjil 2026/2027",
            "tindakan": "Review", "pic": "Admin", "semester_target": "Genap 2026/2027",
        })
    if route_path == "/followups/{followup_id}":
        body = {"tindakan": "Updated"} if method == "PATCH" else None
        return client.request(method, f"/api/v1/followups/{followup_id}", headers=headers, json=body)
    if route_path == "/thresholds":
        return client.request(method, path, headers=headers, json={
            "scope": "global", "skor_min": 66, "proporsi_min": 0.75,
        })
    if route_path == "/curriculum/courses/{code}":
        return client.request(method, "/api/v1/curriculum/courses/SI2514024", headers=headers, json={"semester_ke": 4})
    if route_path == "/aggregates/recompute":
        return client.request(method, path, headers=headers)
    raise AssertionError(f"Mutating route needs an explicit valid request: {method} {path}")


def test_every_registered_v1_mutation_rejects_viewer_unless_explicitly_excluded(client, db_session):
    _make_user(db_session, "all-route-guard-viewer@example.com", "viewer")
    headers = _login(client, "all-route-guard-viewer@example.com")
    methods = {"POST", "PUT", "PATCH", "DELETE"}
    app_routes = __import__("app.main", fromlist=["app"]).app.routes
    contexts = [
        context
        for route in app_routes
        for context in (route.effective_route_contexts() if hasattr(route, "effective_route_contexts") else [route])
    ]
    routes = {
        (method, route.path)
        for route in contexts
        if route.path.startswith("/api/v1/")
        for method in (route.methods or set())
        if method in methods
    }

    assert routes, "Expected to discover mutating routes from the live FastAPI app"
    assert EXCLUSIONS.keys() <= routes
    for method, path in sorted(routes - EXCLUSIONS.keys()):
        response = _request(client, method, path, headers)
        assert response.status_code == 403, f"{method} {path}: {response.status_code} {response.text}"
