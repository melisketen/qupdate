"""Toplayıcıların ortak yardımcıları."""
import html
import re
import threading
import time
from calendar import timegm
from datetime import datetime, timezone

import httpx

from .. import config


def clean_ws(text: str | None) -> str:
    return re.sub(r"\s+", " ", text or "").strip()


def strip_html(text: str | None, limit: int | None = None) -> str:
    """HTML etiketlerini temizler; limit verilirse kelime sınırında kısaltır."""
    plain = clean_ws(html.unescape(re.sub(r"<[^>]+>", " ", text or "")))
    if limit and len(plain) > limit:
        plain = plain[:limit].rsplit(" ", 1)[0].rstrip(".,;:") + "…"
    return plain


def struct_to_iso(st) -> str | None:
    """feedparser'ın time.struct_time değerini UTC ISO metne çevirir."""
    if not st:
        return None
    return datetime.fromtimestamp(timegm(st), tz=timezone.utc).strftime(
        "%Y-%m-%dT%H:%M:%SZ"
    )


class Throttle:
    """İki istek arasında en az `interval` saniye bekletir (thread-safe)."""

    def __init__(self, interval: float):
        self.interval = interval
        self._lock = threading.Lock()
        self._last = 0.0

    def wait(self) -> None:
        with self._lock:
            delay = self._last + self.interval - time.monotonic()
            if delay > 0:
                time.sleep(delay)
            self._last = time.monotonic()


def get_with_retry(
    client: httpx.Client,
    method: str,
    url: str,
    throttle: Throttle | None = None,
    retries: int = 3,
    **kwargs,
) -> httpx.Response:
    """429/5xx hatalarında artan bekleme süresiyle yeniden dener."""
    backoff = 5.0
    for attempt in range(retries + 1):
        if throttle:
            throttle.wait()
        resp = client.request(method, url, **kwargs)
        if resp.status_code not in (429, 500, 502, 503, 504) or attempt == retries:
            resp.raise_for_status()
            return resp
        retry_after = resp.headers.get("Retry-After")
        wait = float(retry_after) if retry_after and retry_after.isdigit() else backoff
        time.sleep(min(wait, 120))
        backoff *= 2
    raise RuntimeError("unreachable")


def make_client(**kwargs) -> httpx.Client:
    headers = {"User-Agent": config.USER_AGENT, **kwargs.pop("headers", {})}
    return httpx.Client(
        timeout=kwargs.pop("timeout", 30), headers=headers, follow_redirects=True, **kwargs
    )
