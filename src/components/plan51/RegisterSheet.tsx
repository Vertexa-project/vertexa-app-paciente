import P51Sheet from "./Sheet";
import { P51Icon, type P51IconName } from "./icons";

/** Escolha ao tocar em Registrar (ajuste 8): marcar do plano, tirar foto ou escrever. Só o X fecha. */
export default function RegisterSheet({ open, onOpenChange, onPlan, onPhoto, onWrite }: {
  open: boolean; onOpenChange: (o: boolean) => void; onPlan: () => void; onPhoto: () => void; onWrite: () => void;
}) {
  const rows: { icon: P51IconName; title: string; sub: string; act: () => void; tone?: boolean }[] = [
    { icon: "check", title: "Marcar do meu plano", sub: "Escolha a opção que você comeu", act: onPlan },
    { icon: "camera", title: "Tirar foto do prato", sub: "A IA identifica os alimentos", act: onPhoto },
    { icon: "restaurant", title: "Escrever o que comi", sub: "Ou falar, pelo microfone", act: onWrite, tone: true },
  ];
  return (
    <P51Sheet open={open} onOpenChange={onOpenChange} title="Registrar refeição" description="Escolha como registrar o que você comeu" testId="p51-register-sheet">
      <div className="flex items-center justify-between pb-4 pt-1">
        <h2 className="font-display text-2xl font-bold text-foreground">Registrar refeição</h2>
        <button type="button" aria-label="Fechar" onClick={() => onOpenChange(false)} className="flex h-11 w-11 items-center justify-center rounded-full bg-muted text-foreground outline-none"><P51Icon name="close" size={20} /></button>
      </div>
      <div className="flex flex-col gap-3">
        {rows.map((r) => (
          <button key={r.title} type="button" onClick={r.act} className="flex min-h-[76px] items-center gap-4 rounded-[22px] border border-border bg-card px-4 py-3 text-left">
            <span className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-muted ${r.tone ? "text-[#FBBF24]" : "text-foreground"}`}><P51Icon name={r.icon} size={22} /></span>
            <span>
              <span className="block text-[17px] font-semibold text-foreground">{r.title}</span>
              <span className="block text-sm text-muted-foreground">{r.sub}</span>
            </span>
          </button>
        ))}
      </div>
    </P51Sheet>
  );
}
