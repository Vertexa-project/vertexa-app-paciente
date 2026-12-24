// Início (Quadro #3428, C20): resposta de um toque e a escolha de receber mensagens. Sem a régua ligada na clínica, não aparece.
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { getMyFollowup, replyFollowup, setMyFollowupConsent, type FollowupAnswer } from "@/lib/api/followup";

const KEY = ["my-followup"];
const ANSWERS: [FollowupAnswer, string][] = [["bem", "Bem"], ["mais_ou_menos", "Mais ou menos"], ["com_dificuldade", "Com dificuldade"]];
const BUTTON = "min-h-11 w-full rounded-xl border border-border bg-background px-3 text-sm font-medium text-foreground disabled:opacity-60";

export const useMyFollowup = () => useQuery({ queryKey: KEY, queryFn: getMyFollowup, retry: false });
export function useFollowupConsent() {
  const qc = useQueryClient();
  return useMutation({ mutationFn: setMyFollowupConsent, onSuccess: () => qc.invalidateQueries({ queryKey: KEY }) });
}

export default function FollowupCard() {
  const qc = useQueryClient();
  const q = useMyFollowup();
  const consent = useFollowupConsent();
  const reply = useMutation({
    mutationFn: (v: { id: string; answer: FollowupAnswer }) => replyFollowup(v.id, v.answer),
    onSuccess: () => qc.invalidateQueries({ queryKey: KEY }),
  });
  const d = q.data;
  if (!d?.available) return null;
  const ask = d.consent === null;
  if (!d.question && !ask && !reply.isSuccess) return null;
  return (
    <section aria-label="Acompanhamento" className="mb-5 space-y-3 rounded-2xl border border-border bg-card p-4">
      {reply.isSuccess ? (
        <p role="status" className="text-sm font-medium text-foreground">
          Obrigado pela resposta.{reply.variables?.answer === "com_dificuldade" ? " A equipe vai falar com você." : ""}
        </p>
      ) : d.question && d.consent !== false ? (
        <div className="space-y-2">
          <p className="text-sm font-semibold text-foreground">Como está indo o seu plano?</p>
          {ANSWERS.map(([value, label]) => (
            <button key={value} type="button" className={BUTTON} disabled={reply.isPending} onClick={() => reply.mutate({ id: d.question!.send_id, answer: value })}>
              {label}
            </button>
          ))}
          <button type="button" className="min-h-11 w-full text-xs text-muted-foreground underline" disabled={consent.isPending} onClick={() => consent.mutate(false)}>
            Parar de receber mensagens
          </button>
        </div>
      ) : null}
      {ask && !d.question ? (
        <div className="space-y-2">
          <p className="break-words text-sm font-semibold text-foreground">Quer receber lembretes da {d.clinic_name}?</p>
          <p className="text-xs text-muted-foreground">Sobre retorno, exames e acompanhamento, no máximo 2 por semana. Dá para parar quando quiser, no seu perfil.</p>
          <button type="button" className="min-h-11 w-full rounded-xl bg-primary px-3 text-sm font-semibold text-primary-foreground disabled:opacity-60" disabled={consent.isPending} onClick={() => consent.mutate(true)}>
            Quero receber
          </button>
          <button type="button" className={BUTTON} disabled={consent.isPending} onClick={() => consent.mutate(false)}>Não quero</button>
        </div>
      ) : null}
      {reply.isError || consent.isError ? <p role="alert" className="text-sm text-destructive">Não deu certo. Tente de novo.</p> : null}
    </section>
  );
}
