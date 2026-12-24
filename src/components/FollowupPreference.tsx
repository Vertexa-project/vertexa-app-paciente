// Perfil (Quadro #3428, C20): receber ou parar as mensagens de acompanhamento com um toque.
import { useFollowupConsent, useMyFollowup } from "@/components/FollowupCard";

export default function FollowupPreference() {
  const q = useMyFollowup();
  const consent = useFollowupConsent();
  const d = q.data;
  if (!d?.available) return null;
  const on = d.consent === true;
  return (
    <section aria-label="Mensagens de acompanhamento" className="mb-6 space-y-2 rounded-2xl bg-card p-4 shadow-card">
      <p className="text-sm font-semibold text-foreground">Mensagens de acompanhamento</p>
      <p className="text-xs text-muted-foreground">
        {on ? "Ligadas. Você recebe lembretes de retorno e exames." : "Desligadas. Avisos de consulta marcada continuam."}
      </p>
      <button type="button" className="min-h-11 w-full rounded-xl border border-border px-3 text-sm font-medium text-foreground disabled:opacity-60" disabled={consent.isPending} onClick={() => consent.mutate(!on)}>
        {on ? "Parar de receber" : "Quero receber"}
      </button>
      {consent.isError ? <p role="alert" className="text-sm text-destructive">Não deu certo. Tente de novo.</p> : null}
    </section>
  );
}
