"""SQLite veritabanı: tek tablo (items), hem makaleler hem haberler."""
import json
import sqlite3
from contextlib import contextmanager
from datetime import datetime, timezone

from . import config

SCHEMA = """
CREATE TABLE IF NOT EXISTS items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    source TEXT NOT NULL,
    type TEXT NOT NULL CHECK (type IN ('paper', 'news')),
    external_id TEXT NOT NULL,
    title TEXT NOT NULL,
    summary TEXT,
    authors TEXT NOT NULL DEFAULT '[]',
    url TEXT NOT NULL,
    pdf_url TEXT,
    doi TEXT,
    image_url TEXT,
    image_checked_at TEXT,
    version TEXT,
    categories TEXT NOT NULL DEFAULT '[]',
    tags TEXT NOT NULL DEFAULT '[]',
    published_at TEXT,
    updated_at TEXT,
    citation_count INTEGER,
    influential_citation_count INTEGER,
    citations_checked_at TEXT,
    fetched_at TEXT NOT NULL,
    UNIQUE (source, external_id)
);
CREATE INDEX IF NOT EXISTS idx_items_type_pub ON items (type, published_at DESC);
"""

JSON_FIELDS = ("authors", "categories", "tags")


def now_iso() -> str:
    return datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


@contextmanager
def connect():
    conn = sqlite3.connect(config.DB_PATH, timeout=30)
    conn.row_factory = sqlite3.Row
    try:
        yield conn
        conn.commit()
    finally:
        conn.close()


def init_db() -> None:
    with connect() as conn:
        conn.execute("PRAGMA journal_mode=WAL")
        conn.executescript(SCHEMA)
        # Eski veritabanlarına sonradan eklenen sütunlar
        cols = {r[1] for r in conn.execute("PRAGMA table_info(items)")}
        for col in ("doi", "image_url", "image_checked_at"):
            if col not in cols:
                conn.execute(f"ALTER TABLE items ADD COLUMN {col} TEXT")


def row_to_dict(row: sqlite3.Row) -> dict:
    d = dict(row)
    for f in JSON_FIELDS:
        d[f] = json.loads(d.get(f) or "[]")
    return d


def upsert_items(items: list[dict]) -> int:
    """Kayıtları ekler ya da günceller. Yeni eklenen kayıt sayısını döner.

    (source, external_id) çifti tekil olduğu için aynı makale iki kez eklenmez.
    Atıf sayıları güncellemede korunur.
    """
    if not items:
        return 0
    fetched = now_iso()
    with connect() as conn:
        before = conn.execute("SELECT COUNT(*) FROM items").fetchone()[0]
        conn.executemany(
            """
            INSERT INTO items (source, type, external_id, title, summary, authors,
                               url, pdf_url, doi, image_url, version, categories, tags,
                               published_at, updated_at, fetched_at)
            VALUES (:source, :type, :external_id, :title, :summary, :authors,
                    :url, :pdf_url, :doi, :image_url, :version, :categories, :tags,
                    :published_at, :updated_at, :fetched_at)
            ON CONFLICT (source, external_id) DO UPDATE SET
                title = excluded.title,
                summary = excluded.summary,
                authors = excluded.authors,
                url = excluded.url,
                pdf_url = excluded.pdf_url,
                doi = excluded.doi,
                image_url = COALESCE(excluded.image_url, image_url),
                version = excluded.version,
                categories = excluded.categories,
                tags = excluded.tags,
                updated_at = excluded.updated_at,
                fetched_at = excluded.fetched_at
            """,
            [
                {
                    "source": it["source"],
                    "type": it["type"],
                    "external_id": it["external_id"],
                    "title": it["title"],
                    "summary": it.get("summary"),
                    "authors": json.dumps(it.get("authors", []), ensure_ascii=False),
                    "url": it["url"],
                    "pdf_url": it.get("pdf_url"),
                    "doi": it.get("doi"),
                    "image_url": it.get("image_url"),
                    "version": it.get("version"),
                    "categories": json.dumps(it.get("categories", [])),
                    "tags": json.dumps(it.get("tags", [])),
                    "published_at": it.get("published_at"),
                    "updated_at": it.get("updated_at"),
                    "fetched_at": fetched,
                }
                for it in items
            ],
        )
        after = conn.execute("SELECT COUNT(*) FROM items").fetchone()[0]
    return after - before
