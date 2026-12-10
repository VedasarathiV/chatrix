"""Voice transcription + vision image input. Needs DATABASE_URL."""

import uuid

from fastapi.testclient import TestClient

from app.main import app
from app.services import llm_gateway
from app.services.llm_gateway import GatewayKey, _resolve_target

TINY_PNG = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=="


def _register(client, prefix):
    email = f"{prefix}_{uuid.uuid4().hex[:8]}@example.edu"
    r = client.post(
        "/api/v1/auth/register",
        json={"email": email, "password": "StrongPassword123!", "full_name": f"{prefix} User"},
    )
    assert r.status_code == 201
    return {"Authorization": f"Bearer {r.json()['access_token']}"}


def test_vision_model_routing_skips_non_vision_providers():
    groq = _resolve_target(GatewayKey(provider="groq", api_key="gsk_testkey123"), "vision")
    assert groq is not None and groq[1] == "meta-llama/llama-4-scout-17b-16e-instruct"
    assert _resolve_target(GatewayKey(provider="cerebras", api_key="csk_testkey123"), "vision") is None
    # Explicit user model choice always wins, even on non-vision providers.
    custom = _resolve_target(GatewayKey(provider="cerebras", api_key="csk_testkey123", model="my-vl"), "vision")
    assert custom is not None and custom[1] == "my-vl"


def test_transcribe_flow(monkeypatch):
    async def fake_transcribe(data, filename, mime, key):
        assert key == "gsk_test_12345678"
        return {"text": "Explain photosynthesis", "model": "whisper-large-v3-turbo", "provider": "Groq Whisper"}

    monkeypatch.setattr("app.api.v1.chat.transcribe_audio", fake_transcribe)
    with TestClient(app) as client:
        headers = _register(client, "voice")
        ok = client.post(
            "/api/v1/chat/transcribe",
            headers=headers,
            files={"file": ("note.m4a", b"fake-audio-bytes", "audio/m4a")},
            data={"api_key": "gsk_test_12345678"},
        )
        assert ok.status_code == 200
        assert ok.json()["text"] == "Explain photosynthesis"

        # No key anywhere -> 503 with guidance
        nokey = client.post(
            "/api/v1/chat/transcribe",
            headers=headers,
            files={"file": ("note.m4a", b"fake-audio-bytes", "audio/m4a")},
        )
        assert nokey.status_code == 503

        # Validation: empty, wrong type, oversize
        assert (
            client.post(
                "/api/v1/chat/transcribe",
                headers=headers,
                files={"file": ("empty.m4a", b"", "audio/m4a")},
                data={"api_key": "gsk_test_12345678"},
            ).status_code
            == 400
        )
        assert (
            client.post(
                "/api/v1/chat/transcribe",
                headers=headers,
                files={"file": ("doc.pdf", b"%PDF", "application/pdf")},
                data={"api_key": "gsk_test_12345678"},
            ).status_code
            == 400
        )
        big = client.post(
            "/api/v1/chat/transcribe",
            headers=headers,
            files={"file": ("big.m4a", b"x" * (25 * 1024 * 1024 + 1), "audio/m4a")},
            data={"api_key": "gsk_test_12345678"},
        )
        assert big.status_code == 413


def test_chat_with_images_uses_vision_task_and_multimodal_parts(monkeypatch):
    seen = {}

    async def fake_complete(**kwargs):
        seen.update(kwargs)
        return llm_gateway.CompletionResult(
            reply="## Direct Answer\nA leaf cell diagram.",
            provider="Groq",
            model="meta-llama/llama-4-scout-17b-16e-instruct",
            swaps=0,
            latency_ms=30,
            tokens_used=40,
        )

    monkeypatch.setattr("app.api.v1.chat.complete_chat", fake_complete)
    with TestClient(app) as client:
        headers = _register(client, "vision")
        r = client.post(
            "/api/v1/chat",
            headers=headers,
            json={"message": "What is in this diagram?", "images": [TINY_PNG]},
        )
        assert r.status_code == 200
        assert seen["task"] == "vision"
        last = seen["messages"][-1]
        assert isinstance(last["content"], list)
        kinds = [p["type"] for p in last["content"]]
        assert kinds == ["text", "image_url"]
        assert last["content"][1]["image_url"]["url"] == TINY_PNG

        detail = client.get(f"/api/v1/conversations/{r.json()['conversation_id']}", headers=headers)
        assert "[1 image(s) attached]" in detail.json()["messages"][0]["content"]

        # Explicit task choice is respected even with images
        r2 = client.post(
            "/api/v1/chat",
            headers=headers,
            json={"message": "Study this", "task": "study", "images": [TINY_PNG]},
        )
        assert r2.status_code == 200
        assert seen["task"] == "study"

        # Validation errors
        assert (
            client.post("/api/v1/chat", headers=headers, json={"message": "x", "images": ["ftp://evil/x.png"]}).status_code
            == 400
        )
        assert (
            client.post(
                "/api/v1/chat", headers=headers, json={"message": "x", "images": [TINY_PNG] * 5}
            ).status_code
            == 400
        )


def test_capabilities_advertises_voice_and_vision():
    with TestClient(app) as client:
        cap = client.get("/api/v1/capabilities")
        assert cap.status_code == 200
        body = cap.json()
        assert body["vision_input"] is True
        assert body["voice_transcription"] is False  # no GROQ_API_KEY in test env
        assert "mp3" in body["supported_audio"]
