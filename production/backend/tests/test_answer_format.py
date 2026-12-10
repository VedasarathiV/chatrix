"""Unit tests for the structured answer format (v2). No database needed."""

from app.services.answer_format import (
    FORMAT_VERSION,
    INTENT_SECTIONS,
    append_sources_block,
    clean_reply,
    format_answer,
    is_casual_message,
    parse_sections,
)
from app.services.prompts import PROMPT_VERSION, build_system_prompt


def test_casual_detection_keeps_greetings_plain():
    assert is_casual_message("hi") is True
    assert is_casual_message("Thanks!") is True
    assert is_casual_message("Explain ACID properties in detail") is False


def test_clean_reply_strips_leaked_artifacts():
    raw = (
        "Explanation style: academic\n"
        "## Direct Answer\n"
        "Deadlock is a standstill.\n"
        "</retrieved_academic_source>\n"
        "Student question: what is deadlock?\n"
        "\n\n\nMore detail here.   "
    )
    cleaned = clean_reply(raw)
    assert "Explanation style" not in cleaned
    assert "retrieved_academic_source" not in cleaned
    assert "Student question" not in cleaned
    assert "## Direct Answer" in cleaned
    assert "\n\n\n" not in cleaned


def test_clean_reply_closes_unclosed_fence():
    raw = "## Solution\n```python\nprint('hi')\n"
    assert clean_reply(raw).rstrip().endswith("```")


def test_clean_reply_handles_empty():
    assert clean_reply("   ") != ""


def test_parse_sections_splits_on_h2():
    reply = "## Direct Answer\nIt works.\n\n## Key Takeaway\nRemember this."
    sections = parse_sections(reply)
    assert [s["heading"] for s in sections] == ["Direct Answer", "Key Takeaway"]
    assert sections[0]["body"] == "It works."


def test_parse_sections_falls_back_without_headings():
    sections = parse_sections("Just a plain short answer.")
    assert sections == [{"heading": "Answer", "body": "Just a plain short answer."}]


def test_sources_block_appended_only_when_missing():
    chunks = [{"filename": "os-notes.pdf", "page_number": 12}]
    with_sources = append_sources_block("## Direct Answer\nX [Source: os-notes.pdf]", chunks)
    assert with_sources.count("## Sources") == 0
    without = append_sources_block("## Direct Answer\nX", chunks)
    assert "## Sources" in without
    assert "[Source: os-notes.pdf · p.12]" in without


def test_format_answer_returns_versioned_contract():
    out = format_answer("## Definition\nA\n\n## Conclusion\nB", intent="exam")
    assert out.format_version == FORMAT_VERSION == "2.0.0"
    assert [s["heading"] for s in out.sections] == ["Definition", "Conclusion"]


def test_every_intent_has_a_section_contract_and_prompt():
    for intent, sections in INTENT_SECTIONS.items():
        prompt = build_system_prompt(intent, "academic", "")
        for name in sections:
            assert name in prompt, f"{intent} contract missing section '{name}'"
        assert "## " in prompt


def test_prompt_version_matches_format_version():
    assert PROMPT_VERSION == FORMAT_VERSION
