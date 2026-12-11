import Link from "next/link";
import { AutoRefresh } from "@/components/AutoRefresh";
import { Footer, Masthead } from "@/components/Headers";
import { BackendDown, Notice } from "@/components/Notice";
import { NewsThumb } from "@/components/NewsThumb";
import { apiGet, type HomeData, type Item } from "@/lib/api";
import { paperRef, shortAuthors, timeAgo } from "@/lib/format";

export const dynamic = "force-dynamic";

function PaperCard({ p, label }: { p: Item; label?: string }) {
  return (
    <article className="card">
      <p className="cat">{label ?? p.tag_labels[0]?.label ?? "quant-ph"}</p>
      <h3>
        <Link href={`/makale/${p.id}`}>{p.title}</Link>
      </h3>
      <p className="meta">
        {shortAuthors(p.authors)} · {paperRef(p)}
        {label && p.citation_count ? ` · ${p.citation_count} atıf` : ""}
      </p>
    </article>
  );
}

export default async function HomePage() {
  let data: HomeData | null = null;
  try {
    data = await apiGet<HomeData>("/api/home");
  } catch {
    data = null;
  }

  return (
    <>
      <Masthead lastUpdated={data?.last_updated ?? null} refreshMinutes={data?.refresh_minutes ?? 20} />
      <main className="container">
        {!data && <BackendDown />}
        {data && !data.featured && data.news.length === 0 && (
          <Notice title="Veriler toplanıyor">İlk toplama birkaç dakika sürebilir. Biraz sonra sayfayı yenile.</Notice>
        )}

        {data && (data.featured || data.news.length > 0) && (
          <>
            <AutoRefresh minutes={data.refresh_minutes} />
            <div className="hero">
              {data.featured ? (
                <article>
                  <p className="kicker">
                    Günün makalesi{data.featured.tag_labels[0] ? ` · ${data.featured.tag_labels[0].label}` : ""}
                  </p>
                  <h1>
                    <Link href={`/makale/${data.featured.id}`}>{data.featured.title}</Link>
                  </h1>
                  <p className="meta" style={{ fontSize: 15 }}>
                    {data.featured.authors.slice(0, 4).join(", ")}
                    {data.featured.authors.length > 4 ? " ve diğ." : ""} · {paperRef(data.featured)}
                  </p>
                  <p className="abstract clamp-4">{data.featured.summary}</p>
                  <div className="actions">
                    <Link href={`/makale/${data.featured.id}`} className="btn btn-dark">Özeti oku</Link>
                    {data.featured.pdf_url && <a href={data.featured.pdf_url} className="btn">PDF</a>}
                  </div>
                </article>
              ) : (
                <article />
              )}

              <aside aria-labelledby="son-haberler">
                <h2 id="son-haberler" className="label">Son haberler</h2>
                {data.news.length === 0 ? (
                  <p className="meta" style={{ marginTop: 16 }}>Henüz haber yok.</p>
                ) : (
                  <ol className="newslist">
                    {data.news.slice(0, 4).map((n, i) => (
                      <li key={n.id}>
                        <span className="num" aria-hidden="true">{i + 1}</span>
                        <a href={n.url} target="_blank" rel="noopener noreferrer">
                          <span className="src">{n.source} · {timeAgo(n.published_at)}</span>
                          <span className="t">{n.title}</span>
                        </a>
                        <NewsThumb src={n.image_url} width={72} height={72} />
                      </li>
                    ))}
                  </ol>
                )}
              </aside>
            </div>

            <section className="section" aria-labelledby="yeni-makaleler">
              <div className="section-head">
                <h2 id="yeni-makaleler">Yeni makaleler</h2>
                <Link href="/ara?type=paper" className="link-accent">Tüm makaleler →</Link>
              </div>
              <div className="grid-cards">
                {data.papers
                  .filter((p) => p.id !== data.top_cited?.id)
                  .slice(0, data.top_cited ? 3 : 4)
                  .map((p) => (
                  <PaperCard key={p.id} p={p} />
                ))}
                {data.top_cited && <PaperCard p={data.top_cited} label="Çok atıf alan" />}
              </div>
            </section>
          </>
        )}

        <section className="newsletter" aria-labelledby="bulten">
          <div style={{ flex: "1 1 360px" }}>
            <h2 id="bulten">Haftalık kuantum özeti</h2>
            <p>Haftanın öne çıkan makaleleri ve haberleri, her pazartesi e-postanda. Bu özellik yakında geliyor.</p>
          </div>
          <form>
            <label>
              E-posta adresin
              <input type="email" className="input" placeholder="ad@ornek.com" disabled />
            </label>
            <button type="button" className="btn btn-dark" disabled>Yakında</button>
          </form>
        </section>
      </main>
      <Footer />
    </>
  );
}
