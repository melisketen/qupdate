"use client";

import { useRef, useState } from "react";
import type { SourceCount, TagCount } from "@/lib/api";

type Props = {
  q: string;
  type?: string;
  sort: string;
  tags: string[];
  sources: string[];
  since: string;
  minCitations: number;
  allTags: TagCount[];
  allSources: SourceCount[];
};

const SINCE = [
  { v: "", label: "Tüm zamanlar" },
  { v: "1", label: "Son 24 saat" },
  { v: "7", label: "Son 7 gün" },
  { v: "30", label: "Son 30 gün" },
];

/** Sol taraftaki filtreler. Bir seçenek değişince form kendiliğinden gönderilir. */
export function FilterForm(p: Props) {
  const ref = useRef<HTMLFormElement>(null);
  const [minCit, setMinCit] = useState(p.minCitations);
  const submit = () => ref.current?.requestSubmit();

  return (
    <form ref={ref} action="/ara" className="filters" onChange={(e) => {
      // Kaydırıcı sürüklenirken değil, bırakılınca gönder.
      const target = e.target as unknown as HTMLInputElement;
      if (target.type !== "range") submit();
    }}>
      <input type="hidden" name="q" value={p.q} />
      {p.type && <input type="hidden" name="type" value={p.type} />}
      <input type="hidden" name="sort" value={p.sort} />

      <fieldset>
        <legend className="label">Konu</legend>
        {p.allTags.map((t) => (
          <label key={t.slug} className="opt">
            <input type="checkbox" name="tag" value={t.slug} defaultChecked={p.tags.includes(t.slug)} />
            {t.label}
            <span className="count">{t.count}</span>
          </label>
        ))}
      </fieldset>

      {[
        { type: "paper", title: "Makale kaynakları" },
        { type: "news", title: "Haber kaynakları" },
      ].map((g) => (
        <fieldset key={g.type}>
          <legend className="label">{g.title}</legend>
          {p.allSources
            .filter((s) => s.type === g.type)
            .map((s) => (
              <label key={s.name} className="opt">
                <input type="checkbox" name="source" value={s.name} defaultChecked={p.sources.includes(s.name)} />
                {s.name}
                <span className="count">{s.count}</span>
              </label>
            ))}
        </fieldset>
      ))}

      <fieldset>
        <legend className="label">Tarih</legend>
        {SINCE.map((o) => (
          <label key={o.v} className="opt">
            <input type="radio" name="since" value={o.v} defaultChecked={p.since === o.v} />
            {o.label}
          </label>
        ))}
      </fieldset>

      <div>
        <label htmlFor="min_citations" className="label" style={{ display: "block", marginBottom: 10 }}>
          En az atıf: {minCit}
        </label>
        <input
          id="min_citations"
          name="min_citations"
          type="range"
          min={0}
          max={100}
          step={5}
          value={minCit}
          onChange={(e) => setMinCit(Number(e.target.value))}
          onPointerUp={submit}
          onKeyUp={submit}
        />
        <p className="meta" style={{ marginTop: 6 }}>0'dan büyükse haberler listelenmez.</p>
      </div>

      <noscript>
        <button className="btn btn-dark" type="submit">Filtrele</button>
      </noscript>
    </form>
  );
}
