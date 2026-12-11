"""arXiv quant-ph toplayıcısı.

arXiv kullanım şartları: 3 saniyede en fazla 1 istek, tek bağlantı.
https://info.arxiv.org/help/api/tou.html
"""
import re

import feedparser

from .. import config
from .common import Throttle, clean_ws, get_with_retry, make_client, struct_to_iso

ARXIV_API = "https://export.arxiv.org/api/query"
SOURCE = "arXiv"

# Tüm arXiv istekleri bu tek throttle'dan geçer.
_throttle = Throttle(3.1)


def parse_arxiv(xml: str | bytes) -> list[dict]:
    feed = feedparser.parse(xml)
    items = []
    for e in feed.entries:
        abs_id = e.get("id", "").rsplit("/abs/", 1)[-1]  # örn. 2605.30108v1
        if not abs_id:
            continue
        m = re.match(r"^(.*?)(v\d+)?$", abs_id)
        base_id, version = m.group(1), m.group(2)
        pdf_url = next(
            (
                link.get("href")
                for link in e.get("links", [])
                if link.get("type") == "application/pdf" or link.get("title") == "pdf"
            ),
            f"https://arxiv.org/pdf/{abs_id}",
        ).replace("http://", "https://", 1)
        items.append(
            {
                "source": SOURCE,
                "type": "paper",
                "external_id": base_id,
                "title": clean_ws(e.get("title")),
                "summary": clean_ws(e.get("summary")),
                "authors": [a.get("name") for a in e.get("authors", []) if a.get("name")],
                "url": f"https://arxiv.org/abs/{base_id}",
                "pdf_url": pdf_url,
                "version": version,
                "categories": [t.get("term") for t in e.get("tags", []) if t.get("term")],
                "published_at": struct_to_iso(e.get("published_parsed")),
                "updated_at": struct_to_iso(e.get("updated_parsed")),
            }
        )
    return items


def fetch_arxiv(max_results: int | None = None) -> list[dict]:
    params = {
        "search_query": "cat:quant-ph",
        "sortBy": "submittedDate",
        "sortOrder": "descending",
        "start": 0,
        "max_results": max_results or config.ARXIV_MAX_RESULTS,
    }
    with make_client(timeout=60) as client:
        resp = get_with_retry(client, "GET", ARXIV_API, throttle=_throttle, params=params)
    return parse_arxiv(resp.content)
