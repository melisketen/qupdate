"""Ayarlar: hepsi ortam değişkenlerinden (.env) okunur."""
import os

from dotenv import load_dotenv

load_dotenv()

DB_PATH = os.getenv("QUPDATE_DB", "qupdate.db")

PAPER_INTERVAL_MIN = int(os.getenv("PAPER_INTERVAL_MIN", "180"))
NEWS_INTERVAL_MIN = int(os.getenv("NEWS_INTERVAL_MIN", "20"))
ARXIV_MAX_RESULTS = min(int(os.getenv("ARXIV_MAX_RESULTS", "100")), 2000)

USER_AGENT = os.getenv(
    "USER_AGENT", "Qupdate/0.1 (ogrenci projesi; iletisim: belirtilmedi)"
)

SEMANTIC_SCHOLAR_API_KEY = os.getenv("SEMANTIC_SCHOLAR_API_KEY") or None

CORS_ORIGINS = [
    o.strip()
    for o in os.getenv("CORS_ORIGINS", "http://localhost:3000").split(",")
    if o.strip()
]

RUN_SCHEDULER = os.getenv("RUN_SCHEDULER", "1") == "1"

# RSS kaynakları.
#   type: "paper" -> makale olarak listelenir (dergiler), "news" -> haber
#   keywords: verilirse yalnızca bu kelimelerden birini içeren kayıtlar alınır
RSS_FEEDS = [
    # --- Dergiler (hakemli yayınlar) ---
    {"source": "PRX Quantum", "type": "paper", "keywords": None,
     "url": "https://feeds.aps.org/rss/recent/prxquantum.xml"},
    {"source": "npj Quantum Information", "type": "paper", "keywords": None,
     "url": "https://www.nature.com/npjqi.rss"},
    {"source": "Quantum (dergi)", "type": "paper", "keywords": None,
     "url": "https://quantum-journal.org/feed/"},
    # --- Haber siteleri ---
    {"source": "The Quantum Insider", "type": "news", "keywords": None,
     "url": "https://thequantuminsider.com/feed/"},
    {"source": "Quantum Computing Report", "type": "news", "keywords": None,
     "url": "https://quantumcomputingreport.com/feed/"},
    {"source": "phys.org", "type": "news", "keywords": None,
     "url": "https://phys.org/rss-feed/physics-news/quantum-physics/"},
    {"source": "ScienceDaily", "type": "news", "keywords": None,
     "url": "https://www.sciencedaily.com/rss/computers_math/quantum_computers.xml"},
    {"source": "MIT News", "type": "news", "keywords": None,
     "url": "https://news.mit.edu/topic/mitquantum-computing-rss.xml"},
    {"source": "Quanta Magazine", "type": "news", "keywords": ["quantum"],
     "url": "https://www.quantamagazine.org/feed/"},
    # --- Blog ve topluluk ---
    {"source": "Shtetl-Optimized", "type": "news", "keywords": None,
     "url": "https://scottaaronson.blog/?feed=rss2"},
    {"source": "Hacker News", "type": "news", "keywords": None,
     "url": "https://hnrss.org/newest?q=quantum+computing&points=20"},
]
