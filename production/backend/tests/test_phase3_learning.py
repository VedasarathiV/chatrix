import json
import uuid
from fastapi.testclient import TestClient

from app.main import app
from app.services import llm_gateway


def test_quizzes_learning_progress_goals_and_memory(monkeypatch):
    suffix = uuid.uuid4().hex[:8]
    email_a = f"learn_a_{suffix}@example.edu"
    email_b = f"learn_b_{suffix}@example.edu"

    quiz_json = json.dumps(
        [
            {
                "question_type": "mcq",
                "prompt": "Which normal form removes transitive dependencies?",
                "options": [
                    {"label": "A", "text": "1NF"},
                    {"label": "B", "text": "2NF"},
                    {"label": "C", "text": "3NF"},
                ],
                "correct_answer": "C",
                "explanation": "3NF removes transitive functional dependencies.",
            },
            {
                "question_type": "true_false",
                "prompt": "Every relation in BCNF is also in 3NF.",
                "options": [
                    {"label": "True", "text": "True"},
                    {"label": "False", "text": "False"},
                ],
                "correct_answer": "True",
                "explanation": "BCNF is strictly stronger than 3NF.",
            },
        ]
    )

    async def fake_quiz_complete(**kwargs):
        return llm_gateway.CompletionResult(
            reply=quiz_json, provider="Groq", model="llama-3.3-70b-versatile", swaps=0, latency_ms=25
        )

    async def fake_lesson_complete(**kwargs):
        return llm_gateway.CompletionResult(
            reply="### Python OOP\n1. Class & Object\n2. Check-your-understanding: What is `self`?",
            provider="Groq",
            model="llama-3.3-70b-versatile",
            swaps=0,
            latency_ms=20,
        )

    with TestClient(app) as client:
        reg_a = client.post(
            "/api/v1/auth/register",
            json={"email": email_a, "password": "StrongPassword123!", "full_name": "Learner A"},
        )
        assert reg_a.status_code == 201
        headers_a = {"Authorization": f"Bearer {reg_a.json()['access_token']}"}

        reg_b = client.post(
            "/api/v1/auth/register",
            json={"email": email_b, "password": "StrongPassword123!", "full_name": "Learner B"},
        )
        assert reg_b.status_code == 201
        headers_b = {"Authorization": f"Bearer {reg_b.json()['access_token']}"}

        # 1. Generate quiz
        monkeypatch.setattr("app.services.quiz_engine.complete_chat", fake_quiz_complete)
        q_res = client.post(
            "/api/v1/quizzes/generate",
            headers=headers_a,
            json={"topic": "DBMS Normalization", "subject": "DBMS", "difficulty": "medium", "count": 2},
        )
        assert q_res.status_code == 201
        quiz_id = q_res.json()["id"]
        questions = q_res.json()["questions"]
        assert len(questions) == 2

        # Cross-user isolation on quiz
        assert client.get(f"/api/v1/quizzes/{quiz_id}", headers=headers_b).status_code == 404

        # 2. Evaluate quiz (1 right, 1 wrong -> 50% -> weak topic)
        answers = {questions[0]["id"]: "C", questions[1]["id"]: "False"}
        ev = client.post(f"/api/v1/quizzes/{quiz_id}/evaluate", headers=headers_a, json={"answers": answers})
        assert ev.status_code == 200
        assert ev.json()["score"] == 1
        assert ev.json()["total_questions"] == 2
        assert ev.json()["percentage"] == 50.0
        assert "DBMS Normalization" in ev.json()["weak_topics"]

        # 3. Interactive lesson + learning progress + goals
        monkeypatch.setattr("app.services.learning_engine.complete_chat", fake_lesson_complete)
        les = client.post(
            "/api/v1/learning/lesson",
            headers=headers_a,
            json={"subject": "Python", "topic": "OOP", "level": "beginner"},
        )
        assert les.status_code == 200
        assert "Python OOP" in les.json()["lesson"]

        prog = client.get("/api/v1/learning/progress", headers=headers_a)
        assert prog.status_code == 200
        assert len(prog.json()) >= 2

        goal = client.post(
            "/api/v1/learning/goals",
            headers=headers_a,
            json={"subject": "DBMS", "title": "Master BCNF before Friday", "target_date": "2026-12-15"},
        )
        assert goal.status_code == 201
        goal_id = goal.json()["id"]
        assert client.patch(f"/api/v1/learning/goals/{goal_id}/complete", headers=headers_a).json()["completed"] is True

        # 4. Memory CRUD
        mem = client.post(
            "/api/v1/memory",
            headers=headers_a,
            json={"category": "preferences", "key": "style", "value": "5-mark exam bullets"},
        )
        assert mem.status_code == 201
        mem_id = mem.json()["id"]
        assert client.patch(f"/api/v1/memory/{mem_id}", headers=headers_a, json={"value": "13-mark bullets"}).status_code == 200
        assert client.delete(f"/api/v1/memory/{mem_id}", headers=headers_a).status_code == 204

