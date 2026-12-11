"use client";

import { useEffect, useState } from "react";

type Ref = { title: string; authors: string[]; year: number | null; url: string | null };
type Tab = "ozet" | "ref";
type Load<T> = { state: "idle" | "loading" | "done" | "error"; data?: T; error?: string };

export function DetailTabs({
  itemId,
  summary,
  hasReferences,
  initialTab,
}: {
  itemId: number;
  summary: string | null;
  hasReferences: boolean;
  initialTab: Tab;
}) {
  const tabs: { id: Tab; label: string }[] = [
    { id: "ozet", label: "Özet" },
    ...(hasReferences ? [{ id: "ref" as Tab, label: "Kaynakça" }] : []),
  ];
  const [tab, setTab] = useState<Tab>(hasReferences ? initialTab : "ozet");
  const [refs, setRefs] = useState<Load<Ref[]>>({ state: "idle" });

  // Kaynakça sekmesi ilk kez açıldığında veriyi çek.
  useEffect(() => {
    if (tab !== "ref" || refs.state !== "idle") return;
    setRefs({ state: "loading" });
    fetch(`/api/items/${itemId}/references`)
      .then(async (res) => {
        const body = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(body.detail || `Hata: ${res.status}`);
        setRefs({ state: "done", data: body.references });
      })
      .catch((e: Error) => setRefs({ state: "error", error: e.message }));
  }, [tab, refs.state, itemId]);

  return (
    <>
      <div className="tabs" role="tablist" aria-label="Makale içeriği">
        {tabs.map((t) => (
          <button
            key={t.id}
            role="tab"
            id={`tab-${t.id}`}
            aria-selected={tab === t.id}
            aria-controls="tabpanel"
            onClick={() => setTab(t.id)}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="tabpanel" id="tabpanel" role="tabpanel" aria-labelledby={`tab-${tab}`}>
        {tab === "ozet" && <p className="prose">{summary || "Bu makalenin özeti yok."}</p>}

        {tab === "ref" && (
          <>
            {refs.state === "loading" && <p className="muted">Kaynakça yükleniyor…</p>}
            {refs.state === "error" && <p className="muted">Kaynakça şu an alınamadı: {refs.error}</p>}
            {refs.state === "done" &&
              (refs.data && refs.data.length > 0 ? (
                <>
                  <ol className="refs">
                    {refs.data.map((r, i) => (
                      <li key={i}>
                        {r.url ? (
                          <a href={r.url} target="_blank" rel="noopener noreferrer" style={{ borderBottom: "1px solid var(--line-strong)" }}>
                            {r.title}
                          </a>
                        ) : (
                          r.title
                        )}
                        <span className="muted">
                          {" "}— {r.authors.slice(0, 3).join(", ")}
                          {r.authors.length > 3 ? " ve diğ." : ""}
                          {r.year ? ` (${r.year})` : ""}
                        </span>
                      </li>
                    ))}
                  </ol>
                  <p className="meta" style={{ marginTop: 16 }}>
                    Veri: <a href="https://www.semanticscholar.org/?utm_source=api" style={{ textDecoration: "underline" }}>Semantic Scholar</a>
                  </p>
                </>
              ) : (
                <p className="muted">Semantic Scholar'da bu makale için kaynakça henüz yok. Yeni makalelerde birkaç gün sürebilir.</p>
              ))}
          </>
        )}
      </div>
    </>
  );
}
