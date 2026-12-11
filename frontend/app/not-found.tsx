import Link from "next/link";
import { CompactHeader, Footer } from "@/components/Headers";
import { Notice } from "@/components/Notice";

export default function NotFound() {
  return (
    <>
      <CompactHeader />
      <main className="container">
        <Notice title="Sayfa bulunamadı">
          <Link href="/" className="link-accent">Ana sayfaya dön</Link>
        </Notice>
      </main>
      <Footer />
    </>
  );
}
