"""Haber görselleri: önce RSS'teki görsel, yoksa haber sayfasının og:image etiketi.

Görseller indirilmez; yalnızca adresleri saklanır ve kaynak siteden gösterilir.
"""
import html
import re
from urllib.parse import urljoin

import httpx

from .common import Throttle, make_client

_throttle = Throttle(1.0)
MAX_HTML_BYTES = 300_000

_META_RE = re.compile(r"<meta\b[^>]*>", re.IGNORECASE)
_ATTR_RE = re.compile(r'([a-zA-Z:_-]+)\s*=\s*(["\'])(.*?)\2', re.DOTALL)
_IMG_RE = re.compile(r'<img\b[^>]*?\bsrc\s*=\s*(["\'])(.*?)\1', re.IGNORECASE | re.DOTALL)


def clean_image_url(url: str | None, base: str | None = None) -> str | None:
    """Göreli adresi tamamlar, yalnızca http(s) kabul eder, http'yi https'e çevirir."""
    if not url:
        return None
    url = html.unescape(url.strip())
    if base:
        url = urljoin(base, url)
    if url.startswith("//"):
        url = "https:" + url
    if url.startswith("http://"):
        url = "https://" + url[len("http://"):]
    if not url.startswith("https://") or len(url) > 1000:
        return None
    # Takip pikselleri ve küçük ikonlar
    if re.search(r"(pixel|tracking|feeds\.feedburner|gravatar|emoji|/icons?/)", url, re.IGNORECASE):
        return None
    return url


def image_from_entry(e, link: str | None) -> str | None:
    """feedparser girdisinden görsel adresi çıkarır."""
    for m in e.get("media_thumbnail") or []:
        if url := clean_image_url(m.get("url"), link):
            return url
    for m in e.get("media_content") or []:
        if m.get("medium") == "image" or (m.get("type") or "").startswith("image/") or (
            not m.get("type") and re.search(r"\.(jpe?g|png|webp|gif)(\?|$)", m.get("url") or "", re.I)
        ):
            if url := clean_image_url(m.get("url"), link):
                return url
    for enc in e.get("enclosures") or []:
        if (enc.get("type") or "").startswith("image/"):
            if url := clean_image_url(enc.get("href") or enc.get("url"), link):
                return url
    # İçerikteki ilk <img>
    bodies = [c.get("value", "") for c in e.get("content") or []] + [e.get("summary") or ""]
    for body in bodies:
        if m := _IMG_RE.search(body):
            if url := clean_image_url(m.group(2), link):
                return url
    return None


def og_image_from_html(page: str, base: str) -> str | None:
    """HTML içindeki og:image ya da twitter:image etiketini bulur."""
    found: dict[str, str] = {}
    for tag in _META_RE.findall(page):
        attrs = {k.lower(): v for k, _, v in _ATTR_RE.findall(tag)}
        key = (attrs.get("property") or attrs.get("name") or "").lower()
        if key in ("og:image", "og:image:url", "og:image:secure_url", "twitter:image") and attrs.get("content"):
            found.setdefault(key, attrs["content"])
    for key in ("og:image:secure_url", "og:image", "og:image:url", "twitter:image"):
        if url := clean_image_url(found.get(key), base):
            return url
    return None


def fetch_og_image(url: str) -> str | None:
    """Haber sayfasının yalnızca başını okuyup og:image adresini döner."""
    _throttle.wait()
    try:
        with make_client(timeout=10) as client, client.stream("GET", url) as resp:
            if resp.status_code != 200 or "html" not in resp.headers.get("content-type", ""):
                return None
            chunks, size = [], 0
            for chunk in resp.iter_bytes():
                chunks.append(chunk)
                size += len(chunk)
                if size >= MAX_HTML_BYTES or b"</head>" in chunk.lower():
                    break
            page = b"".join(chunks).decode(resp.encoding or "utf-8", errors="replace")
            return og_image_from_html(page, str(resp.url))
    except httpx.HTTPError:
        return None
