"""Voice input: audio transcription via Groq Whisper (OpenAI-compatible)."""

import httpx
from fastapi import HTTPException, status

GROQ_TRANSCRIPTIONS_URL = "https://api.groq.com/openai/v1/audio/transcriptions"
WHISPER_MODEL = "whisper-large-v3-turbo"
MAX_AUDIO_BYTES = 25 * 1024 * 1024


async def transcribe_audio(data: bytes, filename: str, mime_type: str, api_key: str) -> dict:
    """Send audio bytes to Whisper and return the transcribed text."""
    try:
        async with httpx.AsyncClient(timeout=60.0) as client:
            res = await client.post(
                GROQ_TRANSCRIPTIONS_URL,
                headers={"Authorization": f"Bearer {api_key}", "User-Agent": "ChatrixAcademicAI/1.0"},
                files={"file": (filename, data, mime_type or "audio/mpeg")},
                data={"model": WHISPER_MODEL, "response_format": "json"},
            )
    except httpx.HTTPError as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY, detail=f"Transcription request failed: {exc}"
        ) from exc
    if res.status_code >= 400:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"Transcription provider error ({res.status_code}). Check the Groq key and try again.",
        )
    text = (res.json().get("text") or "").strip()
    if not text:
        raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail="Transcription returned empty text.")
    return {"text": text, "model": WHISPER_MODEL, "provider": "Groq Whisper"}
