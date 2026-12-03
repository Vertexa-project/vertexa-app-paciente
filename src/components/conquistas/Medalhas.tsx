import { useMemo } from "react";
import { MEDALHAS_VISIVEIS, NIVEIS } from "@/lib/conquistas/catalog";
import { dataBR, limparMedalhas, pct } from "@/lib/conquistas/format";
import { MsIcon } from "@/components/icons";
import { useConquistas } from "./useConquistas";

export interface MedalhasProps {
  /** id da medalha → data em que foi ganha (ISO) */
  medalhas: Record<string, string>;
  /** id → [atual, total]; mostrado nas medalhas ainda não ganhas */
  progresso?: Record<string, [number, number]>;
  className?: string;
}

/** Grade de medalhas (24 no catálogo; as de passos ficam ocultas até a integração de saúde). Não ganhas em cinza com barra de progresso. */
export function Medalhas({ medalhas, progresso = {}, className = "" }: MedalhasProps) {
  const { api, erro } = useConquistas();
  const ganhas = useMemo(() => limparMedalhas(medalhas), [medalhas]);
  const total = MEDALHAS_VISIVEIS.length;
  const qtd = MEDALHAS_VISIVEIS.filter((m) => ganhas[m.id]).length;
  return (
    <section aria-label="Medalhas" className={`w-full max-w-full overflow-x-hidden rounded-2xl bg-[#0B0B0C] p-4 text-[#F5F5F7] ${className}`} data-testid="medalhas">
      <div className="mb-3 flex items-end justify-between">
        <h2 className="text-[22px] font-bold tracking-tight">Medalhas</h2>
        <span className="text-xs text-[#8E8E93]">{qtd} de {total}</span>
      </div>
      {!api ? (
        <p className="flex items-center gap-2 text-sm text-[#8E8E93]" role="status">
          <MsIcon name="lock" size={18} />
          {erro ? `Não foi possível abrir as medalhas agora (${qtd} de ${total}).` : "Abrindo as medalhas…"}
        </p>
      ) : (
        <ul className="m-0 grid list-none grid-cols-3 gap-x-2 gap-y-4 p-0">
          {MEDALHAS_VISIVEIS.map((m) => {
            const ok = !!ganhas[m.id];
            const pr = progresso[m.id];
            const [a, t] = pr ?? [0, 1];
            return (
              <li key={m.id} className="flex min-w-0 flex-col items-center gap-1 text-center" data-ganha={ok ? "1" : "0"} data-nivel={m.nivel} title={`${m.regra} · ${NIVEIS[m.nivel].bonus}`}>
                <span aria-hidden="true" dangerouslySetInnerHTML={{ __html: api.medalhaSVG(m.id, { tamanho: 84, bloqueado: !ok }) }} />
                <span className={`w-full break-words text-xs font-semibold leading-tight ${ok ? "text-[#F5F5F7]" : "text-[#8E8E93]"}`}>{m.nome}</span>
                {ok ? (
                  <span className="text-[10.5px] text-[#8E8E93]">{dataBR(ganhas[m.id])}</span>
                ) : (
                  <>
                    <span className="h-1 w-16 overflow-hidden rounded-sm bg-[#232326]" role="progressbar" aria-label={`Progresso: ${m.nome}`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct(a, t)}>
                      <span className="block h-full bg-[#FE4927]" style={{ width: `${pct(a, t)}%` }} />
                    </span>
                    <span className="text-[10.5px] text-[#8E8E93]">{pr ? `${a} de ${t}` : m.regra}</span>
                  </>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

export default Medalhas;
