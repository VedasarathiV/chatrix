from typing import Any
import httpx


async def search_openalex_papers(query: str, limit: int = 5) -> list[dict[str, Any]]:
    """Query OpenAlex works API for real academic papers with verified URLs/DOIs."""
    url = "https://api.openalex.org/works"
    params = {"search": query, "per-page": min(max(limit, 1), 10)}
    async with httpx.AsyncClient(timeout=15.0) as client:
        res = await client.get(url, params=params, headers={"User-Agent": "ChatrixAcademicAI/1.0"})
        if res.status_code != 200:
            return []
        items = res.json().get("results", [])
        out: list[dict[str, Any]] = []
        for item in items:
            authors = [
                a.get("author", {}).get("display_name", "")
                for a in (item.get("authorships") or [])[:4]
                if a.get("author", {}).get("display_name")
            ]
            out.append(
                {
                    "title": item.get("display_name") or "Untitled",
                    "year": item.get("publication_year"),
                    "cited_by_count": item.get("cited_by_count", 0),
                    "authors": authors,
                    "url": item.get("doi") or item.get("id") or "",
                }
            )
        return out

