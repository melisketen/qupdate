"""Semantic Scholar: atıf sayıları ve kaynakça.

Veriyi gösterirken Semantic Scholar adını verip sitesine link vermek gerekir.
Anahtarsız kullanım ortak kotayı paylaşır; ücretsiz anahtar saniyede 1 istek verir.
"""
import time

from .. import config
from .common import Throttle, get_with_retry, make_client

API = "https://api.semanticscholar.org/graph/v1"
BATCH_SIZE = 100

_throttle = Throttle(1.1)
_ref_cache: dict[str, tuple[float, list[dict]]] = {}
REF_CACHE_TTL = 24 * 3600


def _headers() -> dict:
    return {"x-api-key": config.SEMANTIC_SCHOLAR_API_KEY} if config.SEMANTIC_SCHOLAR_API_KEY else {}


def s2_id(source: str, external_id: str, doi: str | None) -> str | None:
    """Kaydı Semantic Scholar kimliğine çevirir: ARXIV:... ya da DOI:..."""
    if source == "arXiv":
        return f"ARXIV:{external_id}"
    if doi:
        return f"DOI:{doi}"
    return None


def fetch_citations(ids: list[str]) -> dict[str, tuple[int, int]]:
    """S2 kimliği (ARXIV:... / DOI:...) -> (atıf, etkili atıf). Bulunamayanlar sonuçta yer almaz."""
    out: dict[str, tuple[int, int]] = {}
    with make_client(headers=_headers()) as client:
        for i in range(0, len(ids), BATCH_SIZE):
            chunk = ids[i : i + BATCH_SIZE]
            resp = get_with_retry(
                client,
                "POST",
                f"{API}/paper/batch",
                throttle=_throttle,
                params={"fields": "citationCount,influentialCitationCount"},
                json={"ids": chunk},
            )
            for pid, paper in zip(chunk, resp.json()):
                if paper:
                    out[pid] = (
                        paper.get("citationCount") or 0,
                        paper.get("influentialCitationCount") or 0,
                    )
    return out


def fetch_references(paper_id: str, limit: int = 25) -> list[dict]:
    """paper_id: ARXIV:... ya da DOI:..."""
    cached = _ref_cache.get(paper_id)
    if cached and time.time() - cached[0] < REF_CACHE_TTL:
        return cached[1]
    with make_client(headers=_headers()) as client:
        resp = get_with_retry(
            client,
            "GET",
            f"{API}/paper/{paper_id}/references",
            throttle=_throttle,
            retries=1,
            params={"fields": "title,authors,year,url,externalIds", "limit": limit},
        )
    refs = []
    for row in resp.json().get("data") or []:
        p = row.get("citedPaper") or {}
        if not p.get("title"):
            continue
        ext = p.get("externalIds") or {}
        refs.append(
            {
                "title": p["title"],
                "authors": [a.get("name") for a in p.get("authors") or [] if a.get("name")],
                "year": p.get("year"),
                "url": f"https://arxiv.org/abs/{ext['ArXiv']}" if ext.get("ArXiv") else p.get("url"),
            }
        )
    _ref_cache[paper_id] = (time.time(), refs)
    return refs
