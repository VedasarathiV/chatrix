import io
from dataclasses import dataclass

from fastapi import HTTPException, status


@dataclass
class PageText:
    page_number: int
    text: str


@dataclass
class TextChunk:
    chunk_index: int
    page_number: int
    content: str


SUPPORTED_EXTENSIONS = {"pdf", "docx", "pptx", "txt", "md", "csv", "json"}


def extract_pages(filename: str, data: bytes) -> list[PageText]:
    ext = filename.rsplit(".", 1)[-1].lower() if "." in filename else ""
    if ext not in SUPPORTED_EXTENSIONS:
        raise HTTPException(
            status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
            detail=f"Unsupported file format '.{ext}'. Supported: {', '.join(sorted(SUPPORTED_EXTENSIONS))}.",
        )

    if ext == "pdf":
        from pypdf import PdfReader

        reader = PdfReader(io.BytesIO(data))
        pages: list[PageText] = []
        for idx, page in enumerate(reader.pages, start=1):
            text = (page.extract_text() or "").strip()
            if text:
                pages.append(PageText(page_number=idx, text=text))
        return pages

    if ext == "docx":
        import xml.etree.ElementTree as ET
        import zipfile

        with zipfile.ZipFile(io.BytesIO(data)) as zf:
            xml_bytes = zf.read("word/document.xml")
        root = ET.fromstring(xml_bytes)
        texts = [el.text for el in root.iter() if el.tag.endswith("}t") and el.text]
        joined = " ".join(texts).strip()
        return [PageText(page_number=1, text=joined)] if joined else []

    if ext == "pptx":
        import xml.etree.ElementTree as ET
        import zipfile

        pages = []
        with zipfile.ZipFile(io.BytesIO(data)) as zf:
            slide_names = sorted(n for n in zf.namelist() if n.startswith("ppt/slides/slide") and n.endswith(".xml"))
            for idx, sname in enumerate(slide_names, start=1):
                root = ET.fromstring(zf.read(sname))
                texts = [el.text.strip() for el in root.iter() if el.tag.endswith("}t") and el.text and el.text.strip()]
                if texts:
                    pages.append(PageText(page_number=idx, text="\n".join(texts)))
        return pages

    text = data.decode("utf-8", errors="replace").strip()
    return [PageText(page_number=1, text=text)] if text else []


def chunk_pages(pages: list[PageText], max_chars: int = 1200, overlap: int = 150) -> list[TextChunk]:
    chunks: list[TextChunk] = []
    chunk_index = 0

    for page in pages:
        paragraphs = [p.strip() for p in page.text.split("\n\n") if p.strip()]
        current = ""
        for para in paragraphs:
            if len(para) > max_chars:
                if current:
                    chunks.append(TextChunk(chunk_index=chunk_index, page_number=page.page_number, content=current))
                    chunk_index += 1
                    current = ""
                start = 0
                while start < len(para):
                    piece = para[start : start + max_chars].strip()
                    if piece:
                        chunks.append(
                            TextChunk(chunk_index=chunk_index, page_number=page.page_number, content=piece)
                        )
                        chunk_index += 1
                    start += max(1, max_chars - overlap)
                continue

            candidate = f"{current}\n\n{para}".strip() if current else para
            if len(candidate) <= max_chars:
                current = candidate
            else:
                chunks.append(TextChunk(chunk_index=chunk_index, page_number=page.page_number, content=current))
                chunk_index += 1
                tail = current[-overlap:] if overlap > 0 and len(current) > overlap else ""
                current = f"{tail}\n\n{para}".strip() if tail else para

        if current:
            chunks.append(TextChunk(chunk_index=chunk_index, page_number=page.page_number, content=current))
            chunk_index += 1

    return chunks
