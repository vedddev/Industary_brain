"""One server for the website and the API, as it runs online."""
import pytest
from fastapi.testclient import TestClient

from app import create_app
from src.auth import reset_rate_limits
from src.database import dispose_database
from src.site import Site

ORIGIN = "https://iib.example"
ACCOUNT = {"email": "engineer@example.com", "password": "StrongPassword123!"}


@pytest.fixture
def client(tmp_path):
    reset_rate_limits()
    pages = tmp_path / "dist"
    (pages / "assets").mkdir(parents=True)
    (pages / "index.html").write_text("<title>IIB</title>", encoding="utf-8")
    (pages / "assets" / "app-1a2b.js").write_text("let a", encoding="utf-8")
    (pages / "sw.js").write_text("let b", encoding="utf-8")
    (tmp_path / "secret.txt").write_text("private", encoding="utf-8")
    api = create_app({
        "DATABASE_URL": f"sqlite:///{tmp_path / 'site.sqlite3'}", "DATABASE_INIT_RETRIES": 1, "SESSION_COOKIE_SECURE": True,
        "SESSION_TOKEN_SECRET": "test-session-secret-that-is-long-enough-for-validation",
        "REQUIRE_ORIGIN_CHECK": True, "CORS_ORIGINS": [ORIGIN],
    })
    with TestClient(Site(api, pages), base_url=ORIGIN) as test_client:
        yield test_client
    dispose_database()


def test_pages_of_the_app_all_return_the_website(client):
    for path in ("/", "/login", "/documents"):
        page = client.get(path)
        assert page.status_code == 200 and "<title>IIB</title>" in page.text
        assert page.headers["cache-control"] == "no-cache"
        assert page.headers["x-frame-options"] == "DENY"


def test_named_files_are_kept_by_browsers_but_the_service_worker_is_not(client):
    assert "immutable" in client.get("/assets/app-1a2b.js").headers["cache-control"]
    assert client.get("/sw.js").headers["cache-control"] == "no-cache"


def test_a_missing_file_is_not_answered_with_a_page(client):
    assert client.get("/assets/old-9z.js").status_code == 404


def test_files_outside_the_website_are_never_served(client):
    for path in ("/../secret.txt", "/%2e%2e/secret.txt", "/assets/..%2f..%2fsecret.txt"):
        assert "private" not in client.get(path).text


def test_the_api_is_under_api_with_sign_in_and_origin_checks(client):
    assert client.get("/api/health").json()["authentication_database"] == "ready"
    assert client.get("/api/documents").status_code == 401
    assert client.post("/api/auth/register", json=ACCOUNT, headers={"origin": "https://evil.example"}).status_code == 403
    created = client.post("/api/auth/register", json=ACCOUNT, headers={"origin": ORIGIN})
    assert created.status_code == 201 and created.headers["cache-control"] == "no-store"
    assert client.get("/api/auth/me").json()["email"] == ACCOUNT["email"]
