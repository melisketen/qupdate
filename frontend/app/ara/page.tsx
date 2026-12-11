import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { FilterForm } from "@/components/FilterForm";
import { CompactHeader, Footer } from "@/components/Headers";
import { Highlight } from "@/components/Highlight";
import { NewsThumb } from "@/components/NewsThumb";
import { BackendDown } from "@/components/Notice";
import { SortSelect } from "@/components/SortSelect";
import { apiGet, type SearchData, type SourceCount, type TagCount } from "@/lib/api";
import { formatDate, paperRef, shortAuthors, snippet, timeAgo } from "@/lib/format";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Arama" };

type SP = Record<string, string | string[] | undefined>;

const list = (v: string | string[] | undefined) => (Array.isArray(v) ? v : v ? [v] : []);
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";
const SINCE_LABEL: Record<string, string> = { "1": "Son 24 saat", "7": "Son 7 gün", "30": "Son 30 gün" };
const PAGE_SIZE = 20;

/** Mevcut parametrelerden bir değişiklikle yeni bir /ara linki üretir. */
function hrefWith(sp: SP, changes: Record<string, string | string[] | null>) {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(sp)) for (const x of list(v)) if (x !== "") p.append(k, x);
  for (const [k, v] of Object.entries(changes)) {
    p.delete(k);
    if (v === null) continue;
    for (const x of Array.isArray(v) ? v : [v]) if (x !== "") p.append(k, x);
  }
  if (!("page" in changes)) p.delete("page");
  const s = p.toString();
  return s ? `/ara?${s}` : "/ara";
}

export default async function SearchPage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const q = one(sp.q).trim();
  const type = one(sp.type) === "paper" || one(sp.type) === "news" ? one(sp.type) : "";
  const tags = list(sp.tag);
  const sources = list(sp.source);
  const since = one(sp.since);
  const minCitations = Number(one(sp.min_citations)) || 0;
  const sort = one(sp.sort) || (q ? "relevance" : "newest");
  const page = Math.max(1, Number(one(sp.page)) || 1);
  const terms = q.split(/\s+/).filter(Boolean);

  let data: SearchData | null = null;
  let allTags: TagCount[] = [];
  let allSources: SourceCount[] = [];
  try {
    [data, allTags, allSources] = await Promise.all([
      apiGet<SearchData>("/api/items", {
        q: q || undefined,
        type: type || undefined,
        tag: tags,
        source: sources,
        since_days: since || undefined,
        min_citations: minCitations || undefined,
        sort,
        page,
        page_size: PAGE_SIZE,
      }),
      apiGet<TagCount[]>("/api/tags"),
      apiGet<SourceCount[]>("/api/sources"),
    ]);
  } catch {
    data = null;
  }

  const tagLabel = (slug: string) => allTags.find((t) => t.slug === slug)?.label ?? slug;
  const lastPage = data ? Math.max(1, Math.ceil(data.total / PAGE_SIZE)) : 1;
  const pages = Array.from({ length: lastPage }, (_, i) => i + 1).filter(
    (n) => n === 1 || n === lastPage || Math.abs(n - page) <= 2,
  );
  const hasFilters = tags.length > 0 || sources.length > 0 || since !== "" || minCitations > 0;

  return (
    <>
      <CompactHeader active={type === "paper" ? "paper" : type === "news" ? "news" : undefined} showSearch={false} />
      <main className="container">
        <form action="/ara" className="searchbar" role="search">
          <div className="field">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#666B7A" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
              <circle cx="11" cy="11" r="7" />
              <path d="M20 20l-4-4" />
            </svg>
            <label htmlFor="q" className="sr-only">Arama</label>
            <input id="q" name="q" type="search" defaultValue={q} placeholder="Makale başlığı, özet ya da yazar ara…" />
          </div>
          {type && <input type="hidden" name="type" value={type} />}
          <button type="submit" className="btn btn-dark">Ara</button>
        </form>

        {!data ? (
          <BackendDown />
        ) : (
          <>
            <p className="meta" style={{ fontSize: 14, marginBottom: 28 }}>
              {q ? <>"{q}" için {data.total} sonuç · başlık, özet ve yazar adlarında arandı</> : <>{data.total} kayıt</>}
            </p>

            <div className="layout-2">
              <FilterForm
                key={JSON.stringify(sp)}
                q={q}
                type={type || undefined}
                sort={sort}
                tags={tags}
                sources={sources}
                since={since}
                minCitations={minCitations}
                allTags={allTags}
                allSources={allSources}
              />

              <section className="results" aria-label="Sonuçlar">
                <div className="results-bar">
                  <nav className="seg" aria-label="Tür">
                    <Link href={hrefWith(sp, { type: null })} aria-current={!type ? "page" : undefined}>
                      Tümü ({data.counts.paper + data.counts.news})
                    </Link>
                    <Link href={hrefWith(sp, { type: "paper" })} aria-current={type === "paper" ? "page" : undefined}>
                      Makaleler ({data.counts.paper})
                    </Link>
                    <Link href={hrefWith(sp, { type: "news" })} aria-current={type === "news" ? "page" : undefined}>
                      Haberler ({data.counts.news})
                    </Link>
                  </nav>
                  <Suspense>
                    <SortSelect value={sort} />
                  </Suspense>
                </div>

                {hasFilters && (
                  <div className="chips">
                    {tags.map((t) => (
                      <Link key={t} className="chip" href={hrefWith(sp, { tag: tags.filter((x) => x !== t) })} aria-label={`${tagLabel(t)} filtresini kaldır`}>
                        {tagLabel(t)} <span aria-hidden="true">×</span>
                      </Link>
                    ))}
                    {sources.map((s) => (
                      <Link key={s} className="chip" href={hrefWith(sp, { source: sources.filter((x) => x !== s) })} aria-label={`${s} filtresini kaldır`}>
                        {s} <span aria-hidden="true">×</span>
                      </Link>
                    ))}
                    {since && (
                      <Link className="chip" href={hrefWith(sp, { since: null })} aria-label="Tarih filtresini kaldır">
                        {SINCE_LABEL[since] ?? `Son ${since} gün`} <span aria-hidden="true">×</span>
                      </Link>
                    )}
                    {minCitations > 0 && (
                      <Link className="chip" href={hrefWith(sp, { min_citations: null })} aria-label="Atıf filtresini kaldır">
                        En az {minCitations} atıf <span aria-hidden="true">×</span>
                      </Link>
                    )}
                    <Link href={hrefWith({ q, type: type || undefined, sort: one(sp.sort) || undefined }, {})} className="link-accent" style={{ fontSize: 13, padding: "0 8px" }}>
                      Tümünü temizle
                    </Link>
                  </div>
                )}

                {data.items.length === 0 ? (
                  <p style={{ padding: "40px 0", textAlign: "center" }} className="muted">
                    Bu filtrelerle sonuç yok. Filtreleri gevşetmeyi dene.
                  </p>
                ) : (
                  data.items.map((r) => {
                    const isPaper = r.type === "paper";
                    return (
                      <article key={r.id} className={isPaper ? "result" : "result result-news"}>
                        <div>
                        <div className="row">
                          <span className={`badge ${isPaper ? "badge-paper" : "badge-news"}`}>{isPaper ? "MAKALE" : "HABER"}</span>
                          <span className="meta">
                            {r.source}
                            {r.tag_labels[0] ? ` · ${r.tag_labels[0].label}` : ""} · {isPaper ? formatDate(r.published_at) : timeAgo(r.published_at)}
                          </span>
                        </div>
                        <h3>
                          {isPaper ? (
                            <Link href={`/makale/${r.id}`}><Highlight text={r.title} terms={terms} /></Link>
                          ) : (
                            <a href={r.url} target="_blank" rel="noopener noreferrer"><Highlight text={r.title} terms={terms} /></a>
                          )}
                        </h3>
                        {r.summary && (
                          <p className="snip"><Highlight text={snippet(r.summary, terms)} terms={terms} /></p>
                        )}
                        <p className="meta">
                          {isPaper
                            ? `${shortAuthors(r.authors)}${r.source === "arXiv" ? ` · ${paperRef(r)}` : ""}${r.citation_count != null ? ` · ${r.citation_count} atıf` : ""}`
                            : "Haber · kaynak sitede açılır"}
                        </p>
                        </div>
                        {!isPaper && <NewsThumb src={r.image_url} width={140} height={94} />}
                      </article>
                    );
                  })
                )}

                {lastPage > 1 && (
                  <nav className="pager" aria-label="Sayfalar">
                    {page > 1 && <Link href={hrefWith(sp, { page: String(page - 1) })} aria-label="Önceki sayfa">‹</Link>}
                    {pages.map((n, i) => (
                      <span key={n} style={{ display: "contents" }}>
                        {i > 0 && n - pages[i - 1] > 1 && <span className="muted" style={{ padding: "0 4px" }}>…</span>}
                        {n === page ? (
                          <span className="cur" aria-current="page">{n}</span>
                        ) : (
                          <Link href={hrefWith(sp, { page: String(n) })}>{n}</Link>
                        )}
                      </span>
                    ))}
                    {page < lastPage && <Link href={hrefWith(sp, { page: String(page + 1) })} aria-label="Sonraki sayfa">›</Link>}
                  </nav>
                )}
              </section>
            </div>
          </>
        )}
      </main>
      <Footer />
    </>
  );
}
