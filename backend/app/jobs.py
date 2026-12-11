"""Toplama işleri. Elle çalıştırmak için:  python -m app.jobs"""
import logging
from datetime import datetime, timedelta, timezone

from . import config, db
from .collectors import arxiv, images, rss, semantic_scholar
from .tagger import tag_items

log = logging.getLogger("qupdate.jobs")


def collect_papers() -> None:
    try:
        items = tag_items(arxiv.fetch_arxiv())
        new = db.upsert_items(items)
        log.info("arXiv: %d makale alındı, %d yeni", len(items), new)
    except Exception:
        log.exception("arXiv toplayıcısı başarısız")
        return
    enrich_citations()


def collect_news() -> None:
    """Haber siteleri ve dergiler (RSS)."""
    # Her kaynak ayrı denenir: biri bozulursa diğerleri çalışmaya devam eder.
    for feed in config.RSS_FEEDS:
        try:
            items = tag_items(
                rss.fetch_feed(feed["source"], feed["url"], feed["keywords"], feed["type"])
            )
            new = db.upsert_items(items)
            log.info("%s: %d kayıt, %d yeni", feed["source"], len(items), new)
        except Exception as exc:
            log.warning("%s alınamadı: %s", feed["source"], exc)
    fill_news_images()


def fill_news_images(limit: int = 30) -> None:
    """RSS'te görseli olmayan haberler için sayfadaki og:image etiketine bakar.

    Her haber yalnızca bir kez denenir (image_checked_at).
    """
    with db.connect() as conn:
        rows = conn.execute(
            """SELECT id, url FROM items
               WHERE type = 'news' AND image_url IS NULL AND image_checked_at IS NULL
               ORDER BY published_at DESC LIMIT ?""",
            (limit,),
        ).fetchall()
    found = 0
    for r in rows:
        url = images.fetch_og_image(r["url"])
        found += bool(url)
        with db.connect() as conn:
            conn.execute(
                "UPDATE items SET image_url = COALESCE(?, image_url), image_checked_at = ? WHERE id = ?",
                (url, db.now_iso(), r["id"]),
            )
    if rows:
        log.info("Haber görselleri: %d sayfaya bakıldı, %d görsel bulundu", len(rows), found)


def enrich_citations(days: int = 60, limit: int = 300) -> None:
    """Son `days` gündeki, atıfı bir gündür kontrol edilmemiş makalelerin atıflarını günceller."""
    now = datetime.now(timezone.utc)
    since = (now - timedelta(days=days)).strftime("%Y-%m-%dT%H:%M:%SZ")
    stale = (now - timedelta(days=1)).strftime("%Y-%m-%dT%H:%M:%SZ")
    with db.connect() as conn:
        rows = conn.execute(
            """SELECT id, source, external_id, doi FROM items
               WHERE type = 'paper' AND published_at >= ?
                 AND (citations_checked_at IS NULL OR citations_checked_at < ?)
               ORDER BY published_at DESC LIMIT ?""",
            (since, stale, limit),
        ).fetchall()
    pairs = [
            (r["id"], sid)
            for r in rows
            if (sid := semantic_scholar.s2_id(r["source"], r["external_id"], r["doi"]))
        ]
    if not pairs:
        return
    try:
        found = semantic_scholar.fetch_citations([sid for _, sid in pairs])
    except Exception as exc:
        log.warning("Semantic Scholar atıfları alınamadı: %s", exc)
        return
    checked = db.now_iso()
    with db.connect() as conn:
        conn.executemany(
            """UPDATE items SET citation_count = COALESCE(?, citation_count),
                      influential_citation_count = COALESCE(?, influential_citation_count),
                      citations_checked_at = ?
               WHERE id = ?""",
            [(*found.get(sid, (None, None)), checked, item_id) for item_id, sid in pairs],
        )
    log.info("Semantic Scholar: %d makaleden %d tanesinin atıfı bulundu", len(pairs), len(found))


def run_all() -> None:
    collect_news()
    collect_papers()


if __name__ == "__main__":
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
    db.init_db()
    run_all()
