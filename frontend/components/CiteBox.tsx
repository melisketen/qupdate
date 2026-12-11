"use client";

import { useState } from "react";

type Props = {
  arxivId: string | null; // arXiv makalesiyse numarası
  doi: string | null;
  journal: string | null; // dergi makalesiyse dergi adı
  url: string;
  title: string;
  authors: string[];
  year: number | null;
};

function bibtex({ arxivId, doi, journal, url, title, authors, year }: Props) {
  const last = (a: string) => a.split(" ").slice(-1)[0];
  const first = (a: string) => a.split(" ").slice(0, -1).join(" ");
  const key = `${(last(authors[0] ?? "anon")).normalize("NFD").replace(/[^A-Za-z]/g, "").toLowerCase()}${year ?? ""}${
    title.split(/\s+/)[0].replace(/[^A-Za-z]/g, "").toLowerCase()
  }`;
  const author = `  author={${authors.map((a) => `${last(a)}, ${first(a)}`).join(" and ")}},`;
  const lines = arxivId
    ? [`@misc{${key},`, `  title={${title}},`, author, year ? `  year={${year}},` : null,
       `  eprint={${arxivId}},`, `  archivePrefix={arXiv},`, `  primaryClass={quant-ph}`, `}`]
    : [`@article{${key},`, `  title={${title}},`, author, journal ? `  journal={${journal}},` : null,
       year ? `  year={${year}},` : null, doi ? `  doi={${doi}},` : `  url={${url}},`, `}`];
  return lines
    .filter(Boolean)
    .join("\n");
}

function apa({ arxivId, doi, journal, url, title, authors, year }: Props) {
  const fmt = (a: string) => {
    const parts = a.split(" ");
    const initials = parts.slice(0, -1).map((p) => `${p[0]}.`).join(" ");
    return `${parts.slice(-1)[0]}, ${initials}`;
  };
  const list = authors.map(fmt);
  const names = list.length > 1 ? `${list.slice(0, -1).join(", ")}, & ${list.slice(-1)}` : list[0] ?? "";
  const where = arxivId
    ? `arXiv. https://doi.org/10.48550/arXiv.${arxivId}`
    : `${journal ?? ""}. ${doi ? `https://doi.org/${doi}` : url}`;
  return `${names} (${year ?? "t.y."}). ${title}. ${where}`;
}

export function CiteBox(props: Props) {
  const [fmt, setFmt] = useState<"bib" | "apa">("bib");
  const [copied, setCopied] = useState(false);
  const text = fmt === "bib" ? bibtex(props) : apa(props);

  return (
    <div className="panel">
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
        <h2 className="label">Alıntıla</h2>
        <div className="mini-seg">
          <button aria-pressed={fmt === "bib"} onClick={() => setFmt("bib")}>BibTeX</button>
          <button aria-pressed={fmt === "apa"} onClick={() => setFmt("apa")}>APA</button>
        </div>
      </div>
      <pre className="cite">{text}</pre>
      <button
        className="btn"
        style={{ width: "100%", justifyContent: "center" }}
        onClick={async () => {
          await navigator.clipboard.writeText(text);
          setCopied(true);
          setTimeout(() => setCopied(false), 1500);
        }}
      >
        {copied ? "Kopyalandı" : "Kopyala"}
      </button>
    </div>
  );
}

export function ShareButton({ title }: { title: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      className="btn"
      onClick={async () => {
        const url = window.location.href;
        if (navigator.share) {
          await navigator.share({ title, url }).catch(() => {});
        } else {
          await navigator.clipboard.writeText(url);
          setDone(true);
          setTimeout(() => setDone(false), 1500);
        }
      }}
    >
      {done ? "Link kopyalandı" : "Paylaş"}
    </button>
  );
}
