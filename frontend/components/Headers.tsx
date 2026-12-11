import Link from "next/link";
import { todayLong, timeAgo } from "@/lib/format";

const TOPICS = [
  { slug: "hata-duzeltme", label: "Hata düzeltme" },
  { slug: "algoritmalar", label: "Algoritmalar" },
  { slug: "donanim", label: "Donanım" },
  { slug: "kriptografi", label: "Kriptografi" },
];

/** Ana sayfadaki büyük gazete başlığı. */
export function Masthead({ lastUpdated, refreshMinutes }: { lastUpdated: string | null; refreshMinutes: number }) {
  return (
    <header className="container">
      <div className="topbar">
        <span>{todayLong()}</span>
        <span>
          <span className="dot" aria-hidden="true" />
          {lastUpdated ? `Son güncelleme ${timeAgo(lastUpdated)} · ` : ""}akış her {refreshMinutes} dakikada yenilenir
        </span>
      </div>
      <div className="masthead">
        <Link href="/" className="logo">Qupdate</Link>
        <p>Kuantum bilişim makaleleri ve haberleri, tek sayfada</p>
      </div>
      <nav className="mainnav" aria-label="Ana menü">
        <Link href="/" aria-current="page">Gündem</Link>
        <Link href="/ara?type=paper">Makaleler</Link>
        <Link href="/ara?type=news">Haberler</Link>
        {TOPICS.map((t) => (
          <Link key={t.slug} href={`/ara?tag=${t.slug}`}>{t.label}</Link>
        ))}
      </nav>
    </header>
  );
}

/** Alt sayfalardaki ince başlık. */
export function CompactHeader({ active, showSearch = true }: { active?: "paper" | "news"; showSearch?: boolean }) {
  return (
    <header className="compact-header">
      <div className="container">
        <Link href="/" className="logo">Qupdate</Link>
        <nav aria-label="Ana menü">
          <Link href="/">Gündem</Link>
          <Link href="/ara?type=paper" aria-current={active === "paper" ? "page" : undefined}>Makaleler</Link>
          <Link href="/ara?type=news" aria-current={active === "news" ? "page" : undefined}>Haberler</Link>
        </nav>
        {showSearch && (
          <form action="/ara" role="search">
            <label htmlFor="hq" className="sr-only">Ara</label>
            <input id="hq" name="q" type="search" className="input" placeholder="Makale, yazar, konu ara…" />
          </form>
        )}
      </div>
    </header>
  );
}

export function Footer() {
  return (
    <footer className="container">
      <div className="footer">
        Makaleler: <a href="https://arxiv.org/list/quant-ph/new">arXiv</a>, PRX Quantum, npj Quantum Information,
        Quantum. Haberler: The Quantum Insider, Quantum Computing Report, phys.org, ScienceDaily, MIT News, Quanta
        Magazine, Shtetl-Optimized, Hacker News. Atıf verisi:{" "}
        <a href="https://www.semanticscholar.org/?utm_source=api">Semantic Scholar</a>. Tam metinler kaynak sitelerdedir.
      </div>
    </footer>
  );
}
