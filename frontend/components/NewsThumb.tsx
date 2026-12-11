"use client";

import { useEffect, useRef, useState } from "react";

/** Haberin kapak görseli. Görsel yoksa ya da yüklenemezse hiçbir şey göstermez. */
export function NewsThumb({ src, width, height }: { src: string | null; width: number; height: number }) {
  const ref = useRef<HTMLImageElement>(null);
  const [failed, setFailed] = useState(false);

  // Görsel, sayfa etkileşimli hale gelmeden önce hata vermiş olabilir.
  useEffect(() => {
    const img = ref.current;
    if (img && img.complete && img.naturalWidth === 0) setFailed(true);
  }, []);

  if (!src || failed) return null;
  return (
    // Görseller kaynak sitelerden doğrudan gösterilir, bu yüzden next/image yerine <img>.
    // eslint-disable-next-line @next/next/no-img-element
    <img
      ref={ref}
      src={src}
      alt=""
      width={width}
      height={height}
      loading="lazy"
      decoding="async"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className="thumb"
      style={{ width, height }}
    />
  );
}
