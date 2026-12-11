/** Metindeki aranan kelimeleri <mark> ile vurgular. */
export function Highlight({ text, terms }: { text: string; terms: string[] }) {
  const clean = terms.filter(Boolean).map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  if (clean.length === 0) return <>{text}</>;
  const re = new RegExp(`(${clean.join("|")})`, "gi");
  const parts = text.split(re);
  return (
    <>
      {parts.map((p, i) => (i % 2 === 1 ? <mark key={i}>{p}</mark> : <span key={i}>{p}</span>))}
    </>
  );
}
