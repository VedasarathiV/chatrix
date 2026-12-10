"""Chat options: regenerate, stream stop, share links, export. Needs DATABASE_URL."""

import uuid

import pytest
from fastapi.testclient import TestClient

from app.main import app
from app.services import llm_gateway
from app.services.stream_registry import clear_stream, new_stream_id, request_stream_stop


def _register(client, prefix):
    email = f"{prefix}_{uuid.uuid4().hex[:8]}@example.edu"
    r = client.post(
        "/api/v1/auth/register",
        json={"email": email, "password": "StrongPassword123!", "full_name": f"{prefix} User"},
    )
    assert r.status_code == 201
    return {"Authorization": f"Bearer {r.json()['access_token']}"}


def _fake_complete(reply):
    async def go(**kwargs):
        return llm_gateway.CompletionResult(
            reply=reply, provider="Groq", model="llama-3.3-70b-versatile", swaps=0, latency_ms=20, tokens_used=10
        )

    return go


def test_regenerate_returns_fresh_structured_reply(monkeypatch):
    monkeypatch.setattr("app.api.v1.chat.complete_chat", _fake_complete("## Direct Answer\nFirst answer."))
    with TestClient(app) as client:
        headers = _register(client, "regen")
        first = client.post("/api/v1/chat", headers=headers, json={"message": "What is DRAM?"})
        assert first.status_code == 200
        conv_id = first.json()["conversation_id"]
        assert "First answer" in first.json()["reply"]

        monkeypatch.setattr("app.api.v1.chat.complete_chat", _fake_complete("## Direct Answer\nSecond answer."))
        regen = client.post("/api/v1/chat/regenerate", headers=headers, json={"conversation_id": conv_id})
        assert regen.status_code == 200
        body = regen.json()
        assert "Second answer" in body["reply"]
        assert body["format_version"] == "2.0.0"
        assert body["sections"][0]["heading"] == "Direct Answer"
        assert body["message_id"] != first.json()["message_id"]

        detail = client.get(f"/api/v1/conversations/{conv_id}", headers=headers)
        assert detail.status_code == 200
        assert len(detail.json()["messages"]) == 3

        # Unknown conversation -> 404, empty conversation -> 400
        assert client.post("/api/v1/chat/regenerate", headers=headers, json={"conversation_id": str(uuid.uuid4())}).status_code == 404
        empty = client.post("/api/v1/conversations", headers=headers, json={"title": "Empty"})
        assert (
            client.post("/api/v1/chat/regenerate", headers=headers, json={"conversation_id": empty.json()["id"]}).status_code
            == 400
        )

        # Another user cannot regenerate this conversation
        other = _register(client, "regen_other")
        assert client.post("/api/v1/chat/regenerate", headers=other, json={"conversation_id": conv_id}).status_code == 404


@pytest.mark.asyncio
async def test_stream_stop_registry_and_endpoint():
    sid = await new_stream_id()
    try:
        assert await request_stream_stop(sid) is True
        assert await request_stream_stop(sid) is True
    finally:
        await clear_stream(sid)
    assert await request_stream_stop(sid) is False

    with TestClient(app) as client:
        headers = _register(client, "stop")
        r = client.post("/api/v1/chat/stream/stop", headers=headers, json={"stream_id": "no-such-stream-id"})
        assert r.status_code == 404
        client.cookies.clear()
        assert client.post("/api/v1/chat/stream/stop", json={"stream_id": "no-such-stream-id"}).status_code == 401


def test_stream_announces_stream_id_and_formatted_event(monkeypatch):
    async def fake_stream(**kwargs):
        yield {"type": "meta", "provider": "Groq", "model": "llama-3.3-70b-versatile", "swaps": 0}
        yield {"type": "delta", "text": "## Direct Answer\nStreamed."}
        yield {"type": "done", "provider": "Groq", "model": "llama-3.3-70b-versatile", "latency_ms": 20}

    monkeypatch.setattr("app.api.v1.chat.stream_chat", fake_stream)
    with TestClient(app) as client:
        headers = _register(client, "streamid")
        r = client.post("/api/v1/chat/stream", headers=headers, json={"message": "Stream this"})
        assert r.status_code == 200
        assert '"stream_id"' in r.text
        assert '"type": "formatted"' in r.text


def test_share_link_and_export_flow(monkeypatch):
    monkeypatch.setattr("app.api.v1.chat.complete_chat", _fake_complete("## Direct Answer\nShared answer."))
    with TestClient(app) as client:
        headers = _register(client, "share")
        other = _register(client, "share_other")
        chat = client.post("/api/v1/chat", headers=headers, json={"message": "Explain SRAM"})
        conv_id = chat.json()["conversation_id"]

        # Create share link (idempotent)
        s1 = client.post(f"/api/v1/conversations/{conv_id}/share", headers=headers)
        assert s1.status_code == 201
        token = s1.json()["share_token"]
        s2 = client.post(f"/api/v1/conversations/{conv_id}/share", headers=headers)
        assert s2.json()["share_token"] == token
        assert client.post(f"/api/v1/conversations/{conv_id}/share", headers=other).status_code == 404

        # Public read without auth
        pub = client.get(f"/api/v1/shared/{token}")
        assert pub.status_code == 200
        assert len(pub.json()["messages"]) == 2
        assert "user_id" not in pub.text and "email" not in pub.text
        assert client.get(f"/api/v1/shared/{token}-bad").status_code == 404

        # Export markdown + json
        md = client.get(f"/api/v1/conversations/{conv_id}/export", headers=headers)
        assert md.status_code == 200
        assert "attachment" in md.headers["content-disposition"]
        assert "## You" in md.text and "## Chatrix" in md.text
        js = client.get(f"/api/v1/conversations/{conv_id}/export?format=json", headers=headers)
        assert js.status_code == 200
        assert js.json()["messages"][1]["content"].startswith("## Direct Answer")
        assert client.get(f"/api/v1/conversations/{conv_id}/export", headers=other).status_code == 404

        # Revoke kills the public link
        assert client.delete(f"/api/v1/conversations/{conv_id}/share", headers=headers).status_code == 204
        assert client.get(f"/api/v1/shared/{token}").status_code == 404
        assert client.delete(f"/api/v1/conversations/{conv_id}/share", headers=headers).status_code == 404
