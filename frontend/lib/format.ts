const TZ = "Europe/Istanbul";

/** Makalenin kısa kimliği: arXiv numarası ya da dergi adı. */
export function paperRef(p: { source: string; external_id: string }): string {
  return p.source === "arXiv" ? `arXiv:${p.external_id}` : p.source;
}

export function formatDate(iso: string | null | undefined): string {
  if (!iso) return "";
  return new Intl.DateTimeFormat("tr-TR", { day: "numeric", month: "long", year: "numeric", timeZone: TZ }).format(
    new Date(iso),
  );
}

export function todayLong(): string {
  return new Intl.DateTimeFormat("tr-TR", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: TZ,
  }).format(new Date());
}

export function timeAgo(iso: string | null | undefined): string {
  if (!iso) return "";
  const diff = (Date.now() - new Date(iso).getTime()) / 1000;
  if (diff < 60) return "az önce";
  if (diff < 3600) return `${Math.floor(diff / 60)} dk önce`;
  if (diff < 86400) return `${Math.floor(diff / 3600)} saat önce`;
  if (diff < 7 * 86400) return `${Math.floor(diff / 86400)} gün önce`;
  return formatDate(iso);
}

export function shortAuthors(authors: string[], max = 3): string {
  if (authors.length === 0) return "";
  const last = authors.map((a) => a.split(" ").slice(-1)[0]);
  return authors.length > max ? `${last[0]} ve diğ.` : last.join(", ");
}

/** Özetten aranan kelimelerden birini içeren ilk cümleyi seçer. */
export function snippet(text: string | null, terms: string[], max = 240): string {
  if (!text) return "";
  const sentences = text.split(/(?<=[.!?])\s+/);
  const lower = terms.map((t) => t.toLowerCase());
  const hit = sentences.find((s) => lower.some((t) => s.toLowerCase().includes(t))) ?? sentences[0];
  return hit.length > max ? hit.slice(0, max).replace(/\s+\S*$/, "") + "…" : hit;
}
