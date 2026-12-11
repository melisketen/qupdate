"""Qupdate API.  Çalıştırmak için:  uvicorn app.main:app --reload"""
import logging
from contextlib import asynccontextmanager
from datetime import datetime, timedelta, timezone
from typing import Literal

from apscheduler.schedulers.background import BackgroundScheduler
from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware

from . import config, db, jobs
from .collectors import semantic_scholar
from .tagger import TAGS, tag_label

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")
log = logging.getLogger("qupdate")


@asynccontextmanager
async def lifespan(app: FastAPI):
    db.init_db()
    scheduler = None
    if config.RUN_SCHEDULER:
        scheduler = BackgroundScheduler(timezone="UTC")
        now = datetime.now(timezone.utc)
        scheduler.add_job(jobs.collect_news, "interval", minutes=config.NEWS_INTERVAL_MIN,
                          next_run_time=now, max_instances=1, coalesce=True)
        scheduler.add_job(jobs.collect_papers, "interval", minutes=config.PAPER_INTERVAL_MIN,
                          next_run_time=now + timedelta(seconds=5), max_instances=1, coalesce=True)
        scheduler.start()
        log.info("Zamanlayıcı başladı (haber %d dk, makale %d dk)",
                 config.NEWS_INTERVAL_MIN, config.PAPER_INTERVAL_MIN)
    yield
    if scheduler:
        scheduler.shutdown(wait=False)


app = FastAPI(title="Qupdate API", version="0.1.0", lifespan=lifespan)
app.add_middleware(
    CORSMiddleware,
    allow_origins=config.CORS_ORIGINS,
    allow_methods=["GET"],
    allow_headers=["*"],
)


# ---------- yardımcılar ----------

def serialize(d: dict) -> dict:
    d = dict(d)
    d.pop("summary_tr", None)  # eski veritabanlarından kalan sütun
    d["has_references"] = bool(
        d.get("type") == "paper"
        and semantic_scholar.s2_id(d.get("source", ""), d.get("external_id", ""), d.get("doi"))
    )
    d["tag_labels"] = [{"slug": t, "label": tag_label(t)} for t in d.get("tags", [])]
    d.pop("citations_checked_at", None)
    d.pop("image_checked_at", None)
    return d


def fetch_rows(sql: str, params: list | tuple = ()) -> list[dict]:
    with db.connect() as conn:
        return [serialize(db.row_to_dict(r)) for r in conn.execute(sql, params).fetchall()]


def get_item_or_404(item_id: int) -> dict:
    rows = fetch_rows("SELECT * FROM items WHERE id = ?", (item_id,))
    if not rows:
        raise HTTPException(404, "Kayıt bulunamadı")
    return rows[0]


def like_escape(term: str) -> str:
    return "%" + term.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_") + "%"


# ---------- endpointler ----------

@app.get("/health")
def health():
    return {"status": "ok"}


@app.get("/api/home")
def home():
    """Ana sayfa için tek seferde: günün makalesi, son haberler, yeni makaleler."""
    papers = fetch_rows(
        "SELECT * FROM items WHERE type = 'paper' ORDER BY published_at DESC, id DESC LIMIT 12"
    )
    featured = next((p for p in papers if p["tags"]), papers[0] if papers else None)
    month_ago = (datetime.now(timezone.utc) - timedelta(days=30)).strftime("%Y-%m-%dT%H:%M:%SZ")
    top = fetch_rows(
        """SELECT * FROM items WHERE type = 'paper' AND published_at >= ?
           AND citation_count > 0 ORDER BY citation_count DESC LIMIT 1""",
        (month_ago,),
    )
    news = fetch_rows(
        "SELECT * FROM items WHERE type = 'news' ORDER BY published_at DESC, id DESC LIMIT 5"
    )
    with db.connect() as conn:
        last = conn.execute("SELECT MAX(fetched_at) FROM items").fetchone()[0]
    rest = [p for p in papers if not featured or p["id"] != featured["id"]][:4]
    return {
        "featured": featured,
        "papers": rest,
        "top_cited": top[0] if top else None,
        "news": news,
        "last_updated": last,
        "refresh_minutes": config.NEWS_INTERVAL_MIN,
    }


@app.get("/api/items")
def list_items(
    type: Literal["paper", "news"] | None = None,
    q: str | None = Query(None, max_length=200),
    tag: list[str] = Query(default=[]),
    source: list[str] = Query(default=[]),
    since_days: int | None = Query(None, ge=1, le=3650),
    min_citations: int = Query(0, ge=0),
    sort: Literal["relevance", "newest", "citations"] = "newest",
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
):
    where: list[str] = []
    params: list = []
    score_parts: list[str] = []
    score_params: list = []

    terms = [t for t in (q or "").split() if t][:8]
    for t in terms:
        pat = like_escape(t)
        where.append(
            "(title LIKE ? ESCAPE '\\' OR summary LIKE ? ESCAPE '\\' OR authors LIKE ? ESCAPE '\\')"
        )
        params += [pat, pat, pat]
        score_parts.append("(title LIKE ? ESCAPE '\\') * 3 + (summary LIKE ? ESCAPE '\\')")
        score_params += [pat, pat]
    if tag:
        where.append(
            f"EXISTS (SELECT 1 FROM json_each(items.tags) WHERE value IN ({','.join('?' * len(tag))}))"
        )
        params += tag
    if source:
        where.append(f"source IN ({','.join('?' * len(source))})")
        params += source
    if since_days:
        since = datetime.now(timezone.utc) - timedelta(days=since_days)
        where.append("published_at >= ?")
        params.append(since.strftime("%Y-%m-%dT%H:%M:%SZ"))
    if min_citations:
        where.append("COALESCE(citation_count, 0) >= ?")
        params.append(min_citations)

    base_where = " AND ".join(where) or "1=1"

    with db.connect() as conn:
        counts = {
            r["type"]: r["n"]
            for r in conn.execute(
                f"SELECT type, COUNT(*) AS n FROM items WHERE {base_where} GROUP BY type", params
            )
        }

    if type:
        where.append("type = ?")
        params.append(type)
    full_where = " AND ".join(where) or "1=1"

    score = " + ".join(score_parts) or "0"
    order = {
        "relevance": "score DESC, published_at DESC",
        "newest": "published_at DESC, id DESC",
        "citations": "citation_count DESC NULLS LAST, published_at DESC",
    }[sort]

    total = counts.get(type, 0) if type else sum(counts.values())
    items = fetch_rows(
        f"""SELECT *, ({score}) AS score FROM items WHERE {full_where}
            ORDER BY {order} LIMIT ? OFFSET ?""",
        score_params + params + [page_size, (page - 1) * page_size],
    )
    for it in items:
        it.pop("score", None)
    return {
        "items": items,
        "total": total,
        "counts": {"paper": counts.get("paper", 0), "news": counts.get("news", 0)},
        "page": page,
        "page_size": page_size,
    }


@app.get("/api/items/{item_id}")
def item_detail(item_id: int):
    item = get_item_or_404(item_id)
    related: list[dict] = []
    seen = {item_id}

    # 1) Aynı yazardan makaleler
    for author in item["authors"][:5]:
        for r in fetch_rows(
            """SELECT * FROM items WHERE type = 'paper' AND id != ? AND authors LIKE ? ESCAPE '\\'
               ORDER BY published_at DESC LIMIT 2""",
            (item_id, like_escape(f'"{author}"')),
        ):
            if r["id"] not in seen:
                seen.add(r["id"])
                related.append({**r, "relation": "same_author"})
    # 2) Ortak etiketli makaleler
    if item["tags"]:
        ph = ",".join("?" * len(item["tags"]))
        for r in fetch_rows(
            f"""SELECT * FROM items WHERE type = 'paper' AND id != ?
                AND EXISTS (SELECT 1 FROM json_each(items.tags) WHERE value IN ({ph}))
                ORDER BY published_at DESC LIMIT 6""",
            [item_id, *item["tags"]],
        ):
            if r["id"] not in seen:
                seen.add(r["id"])
                related.append({**r, "relation": "same_topic"})

    news: list[dict] = []
    if item["tags"]:
        ph = ",".join("?" * len(item["tags"]))
        news = fetch_rows(
            f"""SELECT * FROM items WHERE type = 'news'
                AND EXISTS (SELECT 1 FROM json_each(items.tags) WHERE value IN ({ph}))
                ORDER BY published_at DESC LIMIT 3""",
            item["tags"],
        )
    return {"item": item, "related": related[:4], "news": news}


@app.get("/api/items/{item_id}/references")
def item_references(item_id: int):
    item = get_item_or_404(item_id)
    sid = semantic_scholar.s2_id(item["source"], item["external_id"], item.get("doi"))
    if item["type"] != "paper" or not sid:
        raise HTTPException(400, "Bu kayıt için kaynakça bulunamaz")
    try:
        refs = semantic_scholar.fetch_references(sid)
    except Exception as exc:
        log.warning("Kaynakça alınamadı: %s", exc)
        raise HTTPException(502, "Semantic Scholar'a ulaşılamadı")
    return {"references": refs}


@app.get("/api/tags")
def tags():
    with db.connect() as conn:
        counts = {
            r["value"]: r["n"]
            for r in conn.execute(
                "SELECT value, COUNT(*) AS n FROM items, json_each(items.tags) GROUP BY value"
            )
        }
    return [{"slug": s, "label": label, "count": counts.get(s, 0)} for s, (label, _) in TAGS.items()]


@app.get("/api/sources")
def sources():
    with db.connect() as conn:
        counts = {
            r["source"]: r["n"]
            for r in conn.execute("SELECT source, COUNT(*) AS n FROM items GROUP BY source")
        }
    feeds = [{"name": "arXiv", "type": "paper"}] + [
        {"name": f["source"], "type": f["type"]} for f in config.RSS_FEEDS
    ]
    return [{**f, "count": counts.get(f["name"], 0)} for f in feeds]
