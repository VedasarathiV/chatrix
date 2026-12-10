"""Usage meter, data export, account deletion. Needs DATABASE_URL."""

import json
import uuid

from fastapi.testclient import TestClient

from app.main import app
from app.services import llm_gateway


def _register(client, prefix, password="StrongPassword123!"):
    email = f"{prefix}_{uuid.uuid4().hex[:8]}@example.edu"
    r = client.post(
        "/api/v1/auth/register",
        json={"email": email, "password": password, "full_name": f"{prefix} User"},
    )
    assert r.status_code == 201
    return email, {"Authorization": f"Bearer {r.json()['access_token']}"}


def test_usage_meter_tracks_hosted_chats_only(monkeypatch):
    async def fake_complete(**kwargs):
        return llm_gateway.CompletionResult(
            reply="## Direct Answer\nHi.", provider="Groq", model="m", swaps=0, latency_ms=5, tokens_used=25
        )

    monkeypatch.setattr("app.api.v1.chat.complete_chat", fake_complete)
    with TestClient(app) as client:
        _, headers = _register(client, "usage")
        fresh = client.get("/api/v1/usage", headers=headers)
        assert fresh.status_code == 200
        assert fresh.json()["used_today"] == 0
        assert fresh.json()["remaining_today"] == fresh.json()["daily_limit"] == 30
        assert fresh.json()["history"] == []
        assert fresh.json()["unlimited_with_own_keys"] is True

        client.post("/api/v1/chat", headers=headers, json={"message": "hello"})
        after = client.get("/api/v1/usage", headers=headers).json()
        assert after["used_today"] == 1
        assert after["remaining_today"] == 29
        assert after["tokens_today"] == 25
        assert after["history"][0]["requests"] == 1

        # Chats with the caller's own keys don't consume the hosted quota
        client.post(
            "/api/v1/chat",
            headers=headers,
            json={"message": "hello", "keys": [{"provider": "groq", "api_key": "gsk_testkey123"}]},
        )
        assert client.get("/api/v1/usage", headers=headers).json()["used_today"] == 1

        client.cookies.clear()
        assert client.get("/api/v1/usage").status_code == 401


def test_export_contains_user_data_and_no_secrets(monkeypatch):
    async def fake_complete(**kwargs):
        return llm_gateway.CompletionResult(
            reply="## Direct Answer\nExport me.", provider="Groq", model="m", swaps=0, latency_ms=5, tokens_used=5
        )

    monkeypatch.setattr("app.api.v1.chat.complete_chat", fake_complete)
    with TestClient(app) as client:
        email, headers = _register(client, "export")
        client.post("/api/v1/chat", headers=headers, json={"message": "remember this chat"})
        client.post("/api/v1/memory", headers=headers, json={"category": "goal", "key": "exam", "value": "pass OS"})
        client.post("/api/v1/learning/goals", headers=headers, json={"title": "Finish OS unit 3"})

        r = client.get("/api/v1/account/export", headers=headers)
        assert r.status_code == 200
        assert "attachment" in r.headers["content-disposition"]
        assert "password_hash" not in r.text
        data = json.loads(r.text)
        assert data["user"]["email"] == email
        assert len(data["conversations"]) == 1
        assert len(data["conversations"][0]["messages"]) == 2
        assert data["memory"][0]["value"] == "pass OS"
        assert data["learning_goals"][0]["title"] == "Finish OS unit 3"
        assert data["usage"][0]["requests"] == 1

        client.cookies.clear()
        assert client.get("/api/v1/account/export").status_code == 401


def test_delete_account_requires_confirmation_and_password(monkeypatch):
    async def fake_complete(**kwargs):
        return llm_gateway.CompletionResult(
            reply="## Direct Answer\nBye.", provider="Groq", model="m", swaps=0, latency_ms=5, tokens_used=5
        )

    monkeypatch.setattr("app.api.v1.chat.complete_chat", fake_complete)
    with TestClient(app) as client:
        email, headers = _register(client, "goodbye", password="DeleteMe123!")
        chat = client.post("/api/v1/chat", headers=headers, json={"message": "one last chat"})
        conv_id = chat.json()["conversation_id"]

        bad_confirm = client.request(
            "DELETE", "/api/v1/account", headers=headers, json={"password": "DeleteMe123!", "confirmation": "yes"}
        )
        assert bad_confirm.status_code == 400
        bad_pw = client.request(
            "DELETE", "/api/v1/account", headers=headers, json={"password": "Wrong123!", "confirmation": "DELETE"}
        )
        assert bad_pw.status_code == 401

        gone = client.request(
            "DELETE", "/api/v1/account", headers=headers, json={"password": "DeleteMe123!", "confirmation": "DELETE"}
        )
        assert gone.status_code == 204

        # Token is dead, login fails, data is gone, email is reusable
        assert client.get("/api/v1/usage", headers=headers).status_code == 401
        assert client.get(f"/api/v1/conversations/{conv_id}", headers=headers).status_code == 401
        assert (
            client.post("/api/v1/auth/login", json={"email": email, "password": "DeleteMe123!"}).status_code == 401
        )
        relog = client.post(
            "/api/v1/auth/register",
            json={"email": email, "password": "FreshPass123!", "full_name": "Returned User"},
        )
        assert relog.status_code == 201
