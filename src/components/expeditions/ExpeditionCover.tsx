import { useState } from "react";

/** Capa da expedição (webp leve em /expeditions/<slug>.webp). Sem a arte, cai num degradê para não deixar buraco. */
export default function ExpeditionCover({ slug, src, eager = false, className = "" }: { slug: string; src?: string | null; eager?: boolean; className?: string }) {
  const [failed, setFailed] = useState(false);
  if (failed) return <div className={`bg-gradient-to-br from-[#1d1d20] to-[#2a1a14] ${className}`} data-testid="cover-fallback" />;
  return (
    <img src={src || `/expeditions/${slug}.webp`} alt="" width={800} height={500} loading={eager ? "eager" : "lazy"} decoding="async"
      onError={() => setFailed(true)} className={`object-cover ${className}`} />
  );
}
