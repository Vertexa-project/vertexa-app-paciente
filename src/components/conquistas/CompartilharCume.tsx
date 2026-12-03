import { useState } from "react";
import { MsIcon } from "@/components/icons";
import { compartilharCume, type CumeCardDados } from "@/lib/conquistas/cumeCard";

export interface CompartilharCumeProps {
  cume: CumeCardDados;
  className?: string;
}

/** Botão que gera o card de cume (1080×1920) e abre o compartilhar do aparelho (ou baixa a imagem). */
export function CompartilharCume({ cume, className = "" }: CompartilharCumeProps) {
  const [msg, setMsg] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const onClick = async () => {
    setOcupado(true); setMsg(null);
    try {
      const r = await compartilharCume(cume);
      setMsg(r === "erro" ? "Não foi possível gerar a imagem neste aparelho." : r === "shared" ? "Cume compartilhado." : r === "downloaded" ? "Imagem salva no seu aparelho." : null);
    } finally { setOcupado(false); }
  };
  return (
    <div className={className}>
      <button type="button" onClick={onClick} disabled={ocupado} className="flex w-full items-center justify-center gap-2 rounded-xl bg-muted/60 py-3 text-sm font-semibold text-foreground transition-transform active:scale-[0.98] disabled:opacity-60">
        <MsIcon name="share" size={16} className="text-primary" /> Compartilhar o cume
      </button>
      {msg && <p className="mt-2 text-center text-[11px] text-muted-foreground" role="status">{msg}</p>}
    </div>
  );
}

export default CompartilharCume;
