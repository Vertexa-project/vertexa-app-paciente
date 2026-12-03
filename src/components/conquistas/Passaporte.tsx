import { useMemo } from "react";
import { SELOS } from "@/lib/conquistas/catalog";
import { limparSelos } from "@/lib/conquistas/format";
import { MsIcon } from "@/components/icons";
import { useConquistas } from "./useConquistas";

export interface PassaporteProps {
  /** id do selo → data do carimbo (ISO). Quem não está no mapa aparece como espaço vazio. */
  selos: Record<string, string>;
  className?: string;
}

/** Passaporte do paciente: 23 selos (6 marcos + 17 expedições), os que faltam em espaço vazio. Só desenha; dados vêm por props. */
export function Passaporte({ selos, className = "" }: PassaporteProps) {
  const { api, erro } = useConquistas();
  const limpos = useMemo(() => limparSelos(selos), [selos]);
  const html = useMemo(() => (api ? api.passaporteHTML(limpos, { colunas: 2 }) : ""), [api, limpos]);
  const ganhos = Object.keys(limpos).length;
  return (
    <section aria-label="Passaporte de selos" className={`w-full max-w-full overflow-x-hidden rounded-2xl bg-[#0B0B0C] p-4 ${className}`} data-testid="passaporte">
      {html ? (
        <div dangerouslySetInnerHTML={{ __html: html }} />
      ) : (
        <p className="flex items-center gap-2 text-sm text-[#8E8E93]" role="status">
          <MsIcon name="lock" size={18} />
          {erro ? `Não foi possível abrir o passaporte agora (${ganhos} de ${SELOS.length} selos).` : "Abrindo o passaporte…"}
        </p>
      )}
    </section>
  );
}

export default Passaporte;
