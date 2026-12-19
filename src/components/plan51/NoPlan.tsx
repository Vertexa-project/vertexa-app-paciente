import { useNavigate } from "react-router-dom";
import { P51Icon } from "./icons";

export const NO_PLAN_TITLE = "Seu plano alimentar ainda não chegou";
export const NO_PLAN_MESSAGE = "Assim que a sua nutricionista enviar, ele aparece aqui com as refeições do dia.";

/** Estado sem plano (tela 13): honesto, sem número nenhum, com o caminho para falar com a nutricionista. */
export default function NoPlan() {
  const navigate = useNavigate();
  return (
    <section data-testid="p51-no-plan" className="flex flex-col items-center gap-3 px-2 pt-14 text-center">
      <span className="flex h-24 w-24 items-center justify-center rounded-[28px] bg-card text-[#FBBF24]"><P51Icon name="restaurant" size={44} /></span>
      <h2 className="mt-3 max-w-[300px] font-display text-2xl font-bold text-foreground">{NO_PLAN_TITLE}</h2>
      <p className="max-w-[300px] text-[17px] leading-relaxed text-muted-foreground">{NO_PLAN_MESSAGE}</p>
      <button type="button" onClick={() => navigate("/team-chat", { state: { toDiscipline: "nutricionista" } })} className="mt-4 min-h-14 w-full rounded-full bg-muted text-lg font-bold text-foreground">Falar com a nutricionista</button>
    </section>
  );
}
