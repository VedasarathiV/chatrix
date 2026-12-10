"""Structured answer formatting (format v2).

Every assistant answer leaves the backend in one predictable shape:

- ``reply``: cleaned Markdown using ``## Section`` headings from the intent contract.
- ``sections``: the same reply parsed into ``[{heading, body}]`` for clients that
  render section-by-section instead of raw Markdown.
- ``format_version``: ``2.0.0`` so clients can branch rendering safely.

The formatter is deterministic and defensive: it strips leaked prompt/RAG
artifacts, closes unclosed fences, collapses runaway whitespace, and appends a
``## Sources`` block when document citations exist but are not already cited in
the text. It never calls the LLM.
"""

from __future__ import annotations

import re
from dataclasses import dataclass
from typing import Any

FORMAT_VERSION = "2.0.0"

# Canonical section order per intent. Models are instructed to use exactly
# these ``## `` headings; the parser below tolerates missing/extra sections.
INTENT_SECTIONS: dict[str, list[str]] = {
    "general": ["Direct Answer", "Details", "Example", "Key Takeaway"],
    "study": ["Core Concept", "Step-by-Step Breakdown", "Worked Example", "Key Takeaway"],
    "exam": ["Definition", "Key Points", "Worked Example", "Advantages & Applications", "Conclusion"],
    "code": ["Approach", "Solution", "Explanation", "Complexity"],
    "math": ["Given", "Step-by-Step Solution", "Final Answer"],
}

CASUAL_PATTERNS = re.compile(
    r"^(hi|hii+|hello|hey|yo|thanks|thank you|thankyou|ok|okay|bye|good morning|good evening)\b[.! ]*$",
    re.IGNORECASE,
)

_LEAK_LINE_PREFIXES = (
    "explanation style:",
    "additional focus:",
    "format requirement:",
    "student question:",
    "student follow-up on",
)

_RAG_TAG_RE = re.compile(r"</?retrieved_academic_source[^>]*>", re.IGNORECASE)
_HEADING_RE = re.compile(r"^##\s+(.+?)\s*$")
_CITATION_TAG_RE = re.compile(r"\[source\s*:", re.IGNORECASE)


@dataclass
class FormattedAnswer:
    reply: str
    sections: list[dict[str, str]]
    format_version: str = FORMAT_VERSION


def is_casual_message(message: str) -> bool:
    """Short greetings/thanks that must stay a plain 1-2 sentence reply."""
    text = " ".join(message.strip().split())
    return len(text) <= 40 and bool(CASUAL_PATTERNS.match(text))


def clean_reply(text: str) -> str:
    """Remove leaked prompt/RAG artifacts and normalize whitespace/fences."""
    lines: list[str] = []
    for raw in (text or "").splitlines():
        line = raw.rstrip()
        stripped = line.strip()
        if not stripped:
            lines.append("")
            continue
        lowered = stripped.lower()
        if lowered.startswith(_LEAK_LINE_PREFIXES):
            continue
        if _RAG_TAG_RE.search(stripped):
            cleaned = _RAG_TAG_RE.sub("", stripped).strip()
            if cleaned:
                lines.append(cleaned)
            continue
        lines.append(line)

    cleaned = "\n".join(lines)
    cleaned = re.sub(r"\n{3,}", "\n\n", cleaned).strip()
    if not cleaned:
        return "I couldn't generate an answer for that. Please rephrase and try again."
    # Close an unclosed fenced code block so clients render correctly.
    if cleaned.count("```") % 2 == 1:
        cleaned = cleaned.rstrip() + "\n```"
    return cleaned


def parse_sections(reply: str) -> list[dict[str, str]]:
    """Split a Markdown reply on ``## `` headings into section dicts."""
    sections: list[dict[str, str]] = []
    heading = "Answer"
    buf: list[str] = []

    def flush() -> None:
        body = "\n".join(buf).strip()
        if body or sections == []:
            sections.append({"heading": heading, "body": body})

    for line in reply.splitlines():
        match = _HEADING_RE.match(line.strip())
        if match:
            flush()
            heading = match.group(1).strip() or "Answer"
            buf = []
        else:
            buf.append(line)
    flush()
    return [s for s in sections if s["body"] or len(sections) == 1]


def append_sources_block(reply: str, citations: list[Any]) -> str:
    """Append a ``## Sources`` block when citations exist but are not cited inline."""
    if not citations:
        return reply
    if _CITATION_TAG_RE.search(reply) or re.search(r"^##\s+sources\s*$", reply, re.IGNORECASE | re.MULTILINE):
        return reply
    lines = ["", "## Sources", ""]
    for c in citations:
        if isinstance(c, dict) and c.get("url"):
            lines.append(f"- [{c.get('title') or 'Source'}]({c['url']})")
            continue
        if isinstance(c, dict):
            filename = c.get("filename", "document")
            page = c.get("page_number", 0)
        else:
            filename = getattr(c, "filename", "document")
            page = getattr(c, "page_number", 0)
        lines.append(f"- [Source: {filename} · p.{page}]")
    return reply.rstrip() + "\n" + "\n".join(lines)


def format_answer(
    reply: str,
    intent: str = "general",
    citations: list[Any] | None = None,
) -> FormattedAnswer:
    """Clean a raw model reply and return the v2 structured answer."""
    _ = intent  # Contracts live in prompts.py; parsing here stays intent-agnostic.
    cleaned = clean_reply(reply)
    cleaned = append_sources_block(cleaned, citations or [])
    return FormattedAnswer(reply=cleaned, sections=parse_sections(cleaned))
