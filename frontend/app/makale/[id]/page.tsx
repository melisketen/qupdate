import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { CiteBox, ShareButton } from "@/components/CiteBox";
import { DetailTabs } from "@/components/DetailTabs";
import { NewsThumb } from "@/components/NewsThumb";
import { CompactHeader, Footer } from "@/components/Headers";
import { BackendDown } from "@/components/Notice";
import { ApiError, apiGet, type DetailData } from "@/lib/api";
import { formatDate, paperRef, shortAuthors, timeAgo } from "@/lib/format";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ sekme?: string }> };


async function load(id: string): Promise<DetailData | null | "notfound"> {
  if (!/^\d+$/.test(id)) return "notfound";
  try {
    return await apiGet<DetailData>(`/api/items/${id}`);
  } catch (e) {
    if (e instanceof ApiError && e.status === 404) return "notfound";
    return null;
  }
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const data = await load((await params).id);
  return { title: data && data !== "notfound" ? data.item.title : "Makale" };
}

const RELATION: Record<string, string> = { same_author: "Aynı yazardan", same_topic: "Benzer konu" };

export default async function PaperPage({ params, searchParams }: Props) {
  const { id } = await params;
  const { sekme } = await searchParams;
  const data = await load(id);
  if (data === "notfound") notFound();
  if (data && data.item.type === "news") redirect(data.item.url);
  const isArxiv = data?.item.source === "arXiv";
  const s2Url = data
    ? isArxiv
      ? `https://www.semanticscholar.org/arxiv/${data.item.external_id}?utm_source=api`
      : "https://www.semanticscholar.org/?utm_source=api"
    : "";

  return (
    <>
      <CompactHeader active="paper" />
      <main className="container">
        {!data ? (
          <BackendDown />
        ) : (
          <>
            <p className="crumbs">
              <Link href="/ara?type=paper">Makaleler</Link>
              {data.item.tag_labels[0] && (
                <>
                  {" / "}
                  <Link href={`/ara?type=paper&tag=${data.item.tag_labels[0].slug}`}>{data.item.tag_labels[0].label}</Link>
                </>
              )}
            </p>

            <div className="layout-2" style={{ gap: 56 }}>
              <article className="detail results">
                <p className="kicker">
                  {[...data.item.tag_labels.map((t) => t.label), ...data.item.categories.slice(0, 2)].join(" · ")}
                </p>
                <h1>{data.item.title}</h1>
                <p className="authors">
                  {data.item.authors.map((a, i) => (
                    <span key={a}>
                      {i > 0 && ", "}
                      <Link href={`/ara?q=${encodeURIComponent(a)}`}>{a}</Link>
                    </span>
                  ))}
                </p>
                <p className="meta" style={{ fontSize: 14, marginBottom: 24 }}>
                  {isArxiv ? (
                    <>
                      arXiv:{data.item.external_id} · Gönderim: {formatDate(data.item.published_at)}
                      {data.item.version ? ` · Sürüm: ${data.item.version}` : ""}
                    </>
                  ) : (
                    <>
                      {data.item.source} · Yayın: {formatDate(data.item.published_at)}
                      {data.item.doi ? ` · DOI: ${data.item.doi}` : ""}
                    </>
                  )}
                </p>

                <div className="actions" style={{ paddingBottom: 28, borderBottom: "1px solid var(--line)" }}>
                  {data.item.pdf_url && (
                    <a href={data.item.pdf_url} className="btn btn-dark">
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                        <path d="M12 4v12M7 11l5 5 5-5M5 20h14" />
                      </svg>
                      PDF indir
                    </a>
                  )}
                  <a
                    href={data.item.url}
                    className={data.item.pdf_url ? "btn" : "btn btn-dark"}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    {isArxiv ? "arXiv'de aç" : "Dergide aç"}
                  </a>
                  <ShareButton title={data.item.title} />
                </div>

                <DetailTabs
                  itemId={data.item.id}
                  summary={data.item.summary}
                  hasReferences={data.item.has_references}
                  initialTab={sekme === "kaynakca" ? "ref" : "ozet"}
                />

                {data.item.tag_labels.length > 0 && (
                  <div style={{ marginBottom: 36 }}>
                    <h2 className="label" style={{ marginBottom: 12 }}>Konular</h2>
                    <div className="actions" style={{ gap: 8 }}>
                      {data.item.tag_labels.map((t) => (
                        <Link key={t.slug} href={`/ara?type=paper&tag=${t.slug}`} className="pill">{t.label}</Link>
                      ))}
                    </div>
                  </div>
                )}

                {data.related.length > 0 && (
                  <section className="related" aria-labelledby="ilgili">
                    <h2 id="ilgili" className="serif" style={{ fontSize: 28, marginBottom: 4 }}>İlgili makaleler</h2>
                    {data.related.map((r) => (
                      <Link key={r.id} href={`/makale/${r.id}`}>
                        <span className="cat label" style={{ display: "block", fontSize: 12, color: "var(--muted)", marginBottom: 6 }}>
                          {RELATION[r.relation]}
                        </span>
                        <span className="t">{r.title}</span>
                        <span className="meta" style={{ display: "block", marginTop: 4 }}>
                          {shortAuthors(r.authors)} · {paperRef(r)}
                        </span>
                      </Link>
                    ))}
                  </section>
                )}
              </article>

              <aside className="side">
                <div className="panel">
                  <h2 className="label" style={{ marginBottom: 16 }}>Atıf bilgisi</h2>
                  {data.item.citation_count != null ? (
                    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
                      <div>
                        <span className="stat">{data.item.citation_count}</span>
                        <span className="meta" style={{ display: "block", marginTop: 6 }}>atıf</span>
                      </div>
                      <div>
                        <span className="stat">{data.item.influential_citation_count ?? 0}</span>
                        <span className="meta" style={{ display: "block", marginTop: 6 }}>etkili atıf</span>
                      </div>
                    </div>
                  ) : (
                    <p className="meta">Atıf verisi henüz yok. Yeni makaleler Semantic Scholar'a birkaç gün içinde eklenir.</p>
                  )}
                  <p className="meta" style={{ margin: "18px 0 0", paddingTop: 14, borderTop: "1px solid var(--line)", fontSize: 12 }}>
                    Veri:{" "}
                    <a
                      href={s2Url}
                      style={{ borderBottom: "1px solid var(--line-strong)" }}
                    >
                      Semantic Scholar
                    </a>
                  </p>
                </div>

                <CiteBox
                  arxivId={isArxiv ? data.item.external_id : null}
                  doi={data.item.doi}
                  journal={isArxiv ? null : data.item.source}
                  url={data.item.url}
                  title={data.item.title}
                  authors={data.item.authors}
                  year={data.item.published_at ? new Date(data.item.published_at).getUTCFullYear() : null}
                />

                {data.news.length > 0 && (
                  <div className="panel">
                    <h2 className="label" style={{ marginBottom: 4 }}>Bu konuda haberler</h2>
                    {data.news.map((n, i) => (
                      <a
                        key={n.id}
                        href={n.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        style={{ display: "flex", gap: 12, alignItems: "flex-start", padding: "14px 0", borderBottom: i < data.news.length - 1 ? "1px solid var(--line)" : 0 }}
                      >
                        <NewsThumb src={n.image_url} width={56} height={56} />
                        <span style={{ flex: 1, minWidth: 0 }}>
                          <span className="meta" style={{ display: "block", fontSize: 12, marginBottom: 4 }}>
                            {n.source} · {timeAgo(n.published_at)}
                          </span>
                          <span className="serif" style={{ fontSize: 18, lineHeight: 1.3 }}>{n.title}</span>
                        </span>
                      </a>
                    ))}
                  </div>
                )}
              </aside>
            </div>
          </>
        )}
      </main>
      <Footer />
    </>
  );
}
