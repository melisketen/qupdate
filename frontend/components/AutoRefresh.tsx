"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

/** Sayfayı belirli aralıklarla sessizce yeniler (sunucudan güncel veriyi çeker). */
export function AutoRefresh({ minutes }: { minutes: number }) {
  const router = useRouter();
  useEffect(() => {
    const id = setInterval(() => {
      if (document.visibilityState === "visible") router.refresh();
    }, Math.max(minutes, 1) * 60_000);
    return () => clearInterval(id);
  }, [minutes, router]);
  return null;
}
