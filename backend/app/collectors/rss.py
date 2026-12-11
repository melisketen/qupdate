"""RSS toplayıcısı: haber siteleri ve dergiler.

Telif nedeniyle haberlerden yalnızca başlık, kısa özet ve link saklanır.
Dergi makalelerinde özet biraz daha uzun tutulur; tam metin dergide kalır.
"""
import re

import feedparser

from .common import clean_ws, get_with_retry, make_client, strip_html, struct_to_iso
from .images import image_from_entry

SUMMARY_LIMIT = {"news": 280, "paper": 700}


def _doi(e) -> str | None:
    for key in ("prism_doi", "dc_identifier", "id"):
        val = (e.get(key) or "").strip()
        m = re.search(r"(10\.\d{4,9}/\S+)", val)
        if m:
            return m.group(1).rstrip(".")
    return None


def _authors(e) -> list[str]:
    names = [clean_ws(a.get("name")) for a in e.get("authors", []) if a.get("name")]
    if len(names) == 1 and ("," in names[0] or " and " in names[0]):
        # Bazı dergiler tüm yazarları tek satırda verir: "A, B, and C"
        names = [n.strip() for n in re.split(r",\s*(?:and\s+)?|\s+and\s+", names[0]) if n.strip()]
    return names


def parse_feed(
    content: str | bytes,
    source: str,
    keywords: list[str] | None = None,
    item_type: str = "news",
) -> list[dict]:
    feed = feedparser.parse(content)
    items = []
    for e in feed.entries[:50]:
        title = strip_html(e.get("title"))
        link = e.get("link")
        if not title or not link:
            continue
        summary = strip_html(e.get("summary") or e.get("description"), SUMMARY_LIMIT[item_type])
        if keywords:
            text = f"{title} {summary}".lower()
            if not any(k.lower() in text for k in keywords):
                continue
        doi = _doi(e) if item_type == "paper" else None
        items.append(
            {
                "source": source,
                "type": item_type,
                "external_id": doi or e.get("id") or link,
                "title": title,
                "summary": summary or None,
                "authors": _authors(e),
                "url": link,
                "doi": doi,
                # Görseller yalnızca haberler için
                "image_url": image_from_entry(e, link) if item_type == "news" else None,
                "published_at": struct_to_iso(
                    e.get("published_parsed") or e.get("updated_parsed")
                ),
                "updated_at": struct_to_iso(e.get("updated_parsed")),
            }
        )
    return items


def fetch_feed(
    source: str, url: str, keywords: list[str] | None = None, item_type: str = "news"
) -> list[dict]:
    with make_client(timeout=20) as client:
        resp = get_with_retry(client, "GET", url, retries=1)
    return parse_feed(resp.content, source, keywords, item_type)
