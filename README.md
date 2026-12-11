# Qupdate

Kuantum bilişim makalelerini (arXiv quant-ph ve dergiler) ve haberlerini tek sayfada toplayan site.

```
qupdate/
├── backend/    FastAPI + SQLite: verileri toplar, API sunar
└── frontend/   Next.js: ana sayfa, arama, makale detayı
```

## Gereksinimler

- Python 3.10+
- Node.js 20+

## 1. Backend

```bash
cd backend
python -m venv venv
source venv/bin/activate          # Windows: venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env              # Windows: copy .env.example .env
```

`.env` dosyasında en azından `USER_AGENT` satırına e-postanı yaz. arXiv, istek gönderenlerin kendini tanıtmasını istiyor.

Çalıştır:

```bash
uvicorn app.main:app --reload
```

- Açılışta zamanlayıcı başlar: haberler hemen, makaleler birkaç saniye sonra çekilir. İlk toplama 1–2 dakika sürebilir.
- `http://localhost:8000/docs` adresinde tüm endpointleri deneyebilirsin.
- Toplayıcıları elle çalıştırmak için: `python -m app.jobs`

### Endpointler

| Endpoint | Ne yapar |
|---|---|
| `GET /api/home` | Ana sayfa verisi: günün makalesi, yeni makaleler, son haberler |
| `GET /api/items` | Arama ve filtre: `q`, `type`, `tag`, `source`, `since_days`, `min_citations`, `sort`, `page` |
| `GET /api/items/{id}` | Makale detayı, ilgili makaleler ve konuyla ilgili haberler |
| `GET /api/items/{id}/references` | Semantic Scholar'dan kaynakça |
| `GET /api/tags`, `GET /api/sources` | Filtre listeleri ve sayıları |

### İsteğe bağlı anahtar

- `SEMANTIC_SCHOLAR_API_KEY`: Ücretsiz alınabilir. Anahtarsız da çalışır ama ortak kota yüzünden atıf verisi gecikebilir.

## 2. Frontend

Yeni bir terminalde:

```bash
cd frontend
npm install
cp .env.local.example .env.local
npm run dev
```

`http://localhost:3000` adresini aç. Tarayıcıdan gelen `/api/...` istekleri `next.config.mjs` içindeki yönlendirmeyle backend'e gider.

## Nasıl çalışıyor?

1. **Toplayıcılar** (`backend/app/collectors/`): arXiv API'den en yeni quant-ph makalelerini, RSS'ten dergi makalelerini ve haberleri çeker. arXiv'e 3 saniyede en fazla 1 istek gider; hata gelirse artan aralıklarla yeniden denenir. Bir RSS kaynağı bozulursa diğerleri etkilenmez.
2. **Etiketleme** (`backend/app/tagger.py`): Başlık ve özette anahtar kelime arayarak konu etiketi verir (hata düzeltme, algoritmalar, donanım…). Kelime listelerini buradan düzenleyebilirsin.
3. **Veritabanı** (`backend/app/db.py`): Tek tablo. `(source, external_id)` tekil olduğu için aynı kayıt iki kez eklenmez.
4. **Atıflar** (`jobs.enrich_citations`): Son 60 günün makalelerinin atıf sayısı günde bir kez Semantic Scholar'dan güncellenir. arXiv makaleleri arXiv numarasıyla, dergi makaleleri DOI ile eşleştirilir.
5. **Haber görselleri** (`backend/app/collectors/images.py`): Önce RSS'teki görsele bakılır. Yoksa haber sayfasının `og:image` etiketi okunur (her haber için yalnızca bir kez). Görseller indirilmez; kaynak siteden gösterilir, yüklenemezse sayfada hiç görünmez.
6. **Frontend**: Sayfalar sunucuda oluşturulur (SEO dostu). Ana sayfa açık kaldığı sürece kendini düzenli olarak yeniler.

## Kaynaklar

| Tür | Kaynaklar |
|---|---|
| Makale | arXiv quant-ph, PRX Quantum, npj Quantum Information, Quantum |
| Haber | The Quantum Insider, Quantum Computing Report, phys.org, ScienceDaily, MIT News, Quanta Magazine |
| Blog / topluluk | Shtetl-Optimized (Scott Aaronson), Hacker News |

`backend/app/config.py` içindeki `RSS_FEEDS` listesinden kaynak ekleyip çıkarabilirsin. `type: "paper"` olanlar makale olarak listelenir. Bir kaynak "alınamadı" uyarısı veriyorsa RSS adresi değişmiş olabilir; sitenin güncel feed adresini kontrol et.

## Yayına alma (özet)

- **Backend**: Render, Railway ya da Fly.io. SQLite dosyası için kalıcı disk (volume) gerekir. Yoksa veriler her deploy'da sıfırlanır.
- **Frontend**: Vercel. Ortam değişkeni olarak `API_URL=https://backend-adresin` ekle.
- Backend'in `.env` dosyasında `CORS_ORIGINS` değerine frontend adresini yaz.

## Kurallar

- arXiv: [API kullanım şartları](https://info.arxiv.org/help/api/tou.html)
- Semantic Scholar: Veriyi gösterirken adını ver ve sitesine link ver (sitede yapılıyor).
- Haberler ve dergiler: Yalnızca başlık, kısa özet ve link saklanır. Tam metin kaynak sitede kalır.

