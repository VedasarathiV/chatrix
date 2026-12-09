import uuid
import pytest
from fastapi.testclient import TestClient

from app.main import app
from app.services import llm_gateway
from app.services.orchestrator import detect_intent
from app.services.prompts import build_system_prompt


def test_intent_detection_and_prompts():
    assert detect_intent("Give me a 10-mark answer on Deadlock") == "exam"
    assert detect_intent("Debug this Python recursion error") == "code"
    assert detect_intent("Solve this integral step by step") == "math"
    assert detect_intent("Explain ACID properties") == "study"
    prompt = build_system_prompt("exam", "exam", "Focus on OS")
    assert "Examination" in prompt
    assert "Focus on OS" in prompt


def test_health_auth_conversations_isolation_and_chat(monkeypatch):
    suffix = uuid.uuid4().hex[:8]
    email_a = f"student_a_{suffix}@example.edu"
    email_b = f"student_b_{suffix}@example.edu"

    with TestClient(app) as client:
        # 1. Health
        r = client.get("/health")
        assert r.status_code == 200
        assert r.json()["ok"] is True

        # 2. Unauthenticated rejected
        assert client.get("/api/v1/auth/me").status_code == 401

        # 3. Register User A & User B
        reg_a = client.post(
            "/api/v1/auth/register",
            json={"email": email_a, "password": "StrongPassword123!", "full_name": "Student A"},
        )
        assert reg_a.status_code == 201
        token_a = reg_a.json()["access_token"]
        headers_a = {"Authorization": f"Bearer {token_a}"}

        reg_b = client.post(
            "/api/v1/auth/register",
            json={"email": email_b, "password": "StrongPassword123!", "full_name": "Student B"},
        )
        assert reg_b.status_code == 201
        token_b = reg_b.json()["access_token"]
        headers_b = {"Authorization": f"Bearer {token_b}"}

        # 4. Login + Me
        login_a = client.post("/api/v1/auth/login", json={"email": email_a, "password": "StrongPassword123!"})
        assert login_a.status_code == 200
        me_a = client.get("/api/v1/auth/me", headers=headers_a)
        assert me_a.status_code == 200
        assert me_a.json()["email"] == email_a

        # 5. Conversation CRUD + Cross-User Isolation
        conv = client.post(
            "/api/v1/conversations",
            headers=headers_a,
            json={"title": "OS Unit 2 Deadlock", "subject": "Operating Systems"},
        )
        assert conv.status_code == 201
        conv_id = conv.json()["id"]

        listed = client.get("/api/v1/conversations?q=Deadlock", headers=headers_a)
        assert listed.status_code == 200
        assert any(c["id"] == conv_id for c in listed.json())

        # User B cannot read or update User A's conversation
        assert client.get(f"/api/v1/conversations/{conv_id}", headers=headers_b).status_code == 404
        assert (
            client.patch(
                f"/api/v1/conversations/{conv_id}",
                headers=headers_b,
                json={"title": "Hacked"},
            ).status_code
            == 404
        )

        # 6. Chat without keys returns 400 cleanly
        no_key_res = client.post(
            "/api/v1/chat",
            headers=headers_a,
            json={"conversation_id": conv_id, "message": "Explain Banker's algorithm"},
        )
        assert no_key_res.status_code == 400

        # 7. Chat with mocked gateway persists messages in Neon PostgreSQL
        async def fake_complete(**kwargs):
            return llm_gateway.CompletionResult(
                reply="Banker's algorithm checks safe sequences before allocating resources.",
                provider="Groq",
                model="llama-3.3-70b-versatile",
                swaps=0,
                latency_ms=42,
                tokens_used=25,
            )

        monkeypatch.setattr("app.api.v1.chat.complete_chat", fake_complete)
        chat_res = client.post(
            "/api/v1/chat",
            headers=headers_a,
            json={"conversation_id": conv_id, "message": "Explain Banker's algorithm"},
        )
        assert chat_res.status_code == 200
        body = chat_res.json()
        assert body["conversation_id"] == conv_id
        assert body["intent"] == "code"
        msg_id = body["message_id"]

        # Verify persisted messages + feedback
        detail = client.get(f"/api/v1/conversations/{conv_id}", headers=headers_a)
        assert detail.status_code == 200
        assert len(detail.json()["messages"]) == 2

        fb = client.post(f"/api/v1/messages/{msg_id}/feedback", headers=headers_a, json={"score": 1})
        assert fb.status_code == 200
        assert fb.json()["feedback_score"] == 1

        # 8. Soft delete conversation
        assert client.delete(f"/api/v1/conversations/{conv_id}", headers=headers_a).status_code == 204
        assert client.get(f"/api/v1/conversations/{conv_id}", headers=headers_a).status_code == 404
