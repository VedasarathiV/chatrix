import uuid
from fastapi.testclient import TestClient

from app.main import app
from app.services import llm_gateway
from app.services.doc_parser import PageText, chunk_pages


def test_chunk_pages_preserves_page_numbers():
    pages = [
        PageText(page_number=1, text="First page paragraph about deadlock prevention.\n\nSecond paragraph."),
        PageText(page_number=2, text="Second page paragraph about Banker's algorithm."),
    ]
    chunks = chunk_pages(pages, max_chars=80, overlap=10)
    assert len(chunks) >= 2
    assert chunks[0].page_number == 1
    assert chunks[-1].page_number == 2


def test_rag_upload_search_isolation_and_exam_engine(monkeypatch):
    suffix = uuid.uuid4().hex[:8]
    email_a = f"rag_a_{suffix}@example.edu"
    email_b = f"rag_b_{suffix}@example.edu"

    with TestClient(app) as client:
        reg_a = client.post(
            "/api/v1/auth/register",
            json={"email": email_a, "password": "StrongPassword123!", "full_name": "RAG Student A"},
        )
        assert reg_a.status_code == 201
        headers_a = {"Authorization": f"Bearer {reg_a.json()['access_token']}"}

        reg_b = client.post(
            "/api/v1/auth/register",
            json={"email": email_b, "password": "StrongPassword123!", "full_name": "RAG Student B"},
        )
        assert reg_b.status_code == 201
        headers_b = {"Authorization": f"Bearer {reg_b.json()['access_token']}"}

        # 1. Upload private academic notes as Student A
        notes = (
            b"Operating Systems Unit 3: Virtual Memory and Demand Paging.\n\n"
            b"Thrashing occurs when a process spends more time paging than executing. "
            b"Working set model prevents thrashing by tracking active page frames."
        )
        up = client.post(
            "/api/v1/documents/upload",
            headers=headers_a,
            data={"title": "OS Unit 3 Notes", "visibility": "private"},
            files={"file": ("os_unit3.txt", notes, "text/plain")},
        )
        assert up.status_code == 201
        doc_id = up.json()["id"]
        assert up.json()["status"] == "indexed"
        assert up.json()["chunk_count"] >= 1

        # 2. Search as Student A finds the chunk
        sr_a = client.post(
            "/api/v1/documents/search",
            headers=headers_a,
            json={"query": "thrashing working set", "document_ids": [doc_id]},
        )
        assert sr_a.status_code == 200
        assert len(sr_a.json()["results"]) >= 1
        assert sr_a.json()["results"][0]["filename"] == "os_unit3.txt"

        # 3. Cross-user isolation: Student B cannot see or search Student A's private doc
        assert client.get(f"/api/v1/documents/{doc_id}", headers=headers_b).status_code == 404
        sr_b = client.post(
            "/api/v1/documents/search",
            headers=headers_b,
            json={"query": "thrashing working set", "document_ids": [doc_id]},
        )
        assert sr_b.status_code == 200
        assert sr_b.json()["results"] == []

        # 4. RAG-grounded chat + Exam Answer Engine
        async def fake_complete(**kwargs):
            return llm_gateway.CompletionResult(
                reply="Thrashing happens when excessive paging occurs [Source: os_unit3.txt · p.1].",
                provider="Groq",
                model="llama-3.3-70b-versatile",
                swaps=0,
                latency_ms=35,
                tokens_used=30,
            )

        monkeypatch.setattr("app.api.v1.chat.complete_chat", fake_complete)
        monkeypatch.setattr("app.services.exam_engine.complete_chat", fake_complete)

        chat_res = client.post(
            "/api/v1/chat",
            headers=headers_a,
            json={
                "message": "What is thrashing?",
                "use_rag": True,
                "document_ids": [doc_id],
            },
        )
        assert chat_res.status_code == 200
        assert len(chat_res.json()["citations"]) >= 1
        assert chat_res.json()["citations"][0]["filename"] == "os_unit3.txt"

        exam_res = client.post(
            "/api/v1/exam/answer",
            headers=headers_a,
            json={
                "topic": "Thrashing and Working Set Model",
                "marks": 13,
                "subject": "Operating Systems",
                "document_ids": [doc_id],
            },
        )
        assert exam_res.status_code == 200
        assert exam_res.json()["marks"] == 13
        assert len(exam_res.json()["citations"]) >= 1

        # 5. Delete document
        assert client.delete(f"/api/v1/documents/{doc_id}", headers=headers_a).status_code == 204
        assert client.get(f"/api/v1/documents/{doc_id}", headers=headers_a).status_code == 404

