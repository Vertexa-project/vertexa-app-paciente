import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import { useNavigate, useSearchParams } from "react-router-dom";

import BottomNav from "@/components/BottomNav";
import { MsArrowBack as ArrowLeft, MsIcon } from "@/components/icons";
import { getAgendaOptions, requestSecretary } from "@/lib/api/agenda";
import { agendaError, PERIOD_LABEL, WEEKDAY_LABEL, type Period } from "@/lib/agenda";

const field = "h-11 w-full min-w-0 rounded-xl border border-border bg-background px-3 text-sm text-foreground";

/** Falar com a secretária (Quadro #2055 · E7): pedido de agendamento (dias, período, observação) que vira tarefa da Recepção no painel. */
export default function RequestSecretary() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [params] = useSearchParams();
  const motivo = params.get("motivo");
  const reason = motivo === "sem_horario" || motivo === "desligado" ? motivo : "preferencia";
  const opts = useQuery({ queryKey: ["agendaOptions"], queryFn: getAgendaOptions, retry: false });
  const [serviceId, setServiceId] = useState<string>(params.get("servico") ?? "");
  const [days, setDays] = useState<number[]>([]);
  const [period, setPeriod] = useState<Period>("qualquer");
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const send = useMutation({
    mutationFn: () => requestSecretary({ serviceId: serviceId || null, days, period, note: note.trim() || null, reason }),
    onSuccess: () => { setSent(true); qc.invalidateQueries({ queryKey: ["myAgenda"] }); },
    onError: (e) => setError(agendaError(e)),
  });
  const toggle = (d: number) => setDays((cur) => (cur.includes(d) ? cur.filter((x) => x !== d) : [...cur, d].sort()));
  const services = opts.data?.services ?? [];

  return (
    <div className="min-h-screen bg-background pb-20">
      <div className="mx-auto max-w-[430px] px-5 pt-14">
        <div className="mb-6 flex items-center gap-3">
          <button onClick={() => navigate(-1)} aria-label="Voltar" className="flex h-10 w-10 items-center justify-center rounded-full bg-card"><ArrowLeft size={20} className="text-foreground" /></button>
          <h1 className="font-display text-xl font-bold text-foreground">Falar com a secretária</h1>
        </div>
        {sent ? (
          <div className="space-y-3 rounded-xl border border-border bg-card p-4" role="status" data-testid="pedido-ok">
            <MsIcon name="check_circle" size={28} className="text-primary" aria-hidden />
            <p className="text-base font-semibold text-foreground">Pedido enviado</p>
            <p className="break-words text-sm text-muted-foreground">A secretária vai marcar sua consulta ou explicar o que não foi possível. Você recebe o aviso aqui no app.</p>
            <button type="button" className="h-11 w-full rounded-xl bg-primary text-sm font-semibold text-primary-foreground" onClick={() => navigate("/consultas", { replace: true })}>Ver minhas consultas</button>
          </div>
        ) : (
          <form className="min-w-0 space-y-5" aria-label="Pedido de agendamento" onSubmit={(e) => { e.preventDefault(); setError(null); send.mutate(); }}>
            <p className="break-words text-sm text-muted-foreground">Conte quando você prefere. A secretária escolhe o horário e avisa você.</p>
            <label className="block text-xs text-muted-foreground" htmlFor="rs-servico">Tipo de consulta (se souber)
              <select id="rs-servico" className={`${field} mt-1`} value={serviceId} onChange={(e) => setServiceId(e.target.value)}>
                <option value="">Não sei / tanto faz</option>
                {services.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </label>
            <fieldset className="min-w-0">
              <legend className="text-xs text-muted-foreground">Dias da semana que servem</legend>
              <div className="mt-1 grid grid-cols-4 gap-2">
                {[1, 2, 3, 4, 5, 6, 7].map((d) => <button key={d} type="button" aria-pressed={days.includes(d)} onClick={() => toggle(d)} className={`min-h-11 min-w-0 rounded-xl border px-1 text-[13px] font-medium ${days.includes(d) ? "border-primary bg-primary/10 text-primary" : "border-border bg-card text-foreground"}`}>{WEEKDAY_LABEL[d].slice(0, 3)}</button>)}
              </div>
              <p className="mt-1 text-[12px] text-muted-foreground">Sem marcar nenhum, vale qualquer dia.</p>
            </fieldset>
            <fieldset className="min-w-0">
              <legend className="text-xs text-muted-foreground">Período</legend>
              <div className="mt-1 grid grid-cols-2 gap-2">
                {(Object.keys(PERIOD_LABEL) as Period[]).map((p) => <button key={p} type="button" aria-pressed={period === p} onClick={() => setPeriod(p)} className={`min-h-11 rounded-xl border text-sm font-medium ${period === p ? "border-primary bg-primary/10 text-primary" : "border-border bg-card text-foreground"}`}>{PERIOD_LABEL[p]}</button>)}
              </div>
            </fieldset>
            <label className="block text-xs text-muted-foreground" htmlFor="rs-obs">Recado para a secretária (opcional)
              <textarea id="rs-obs" className="mt-1 min-h-24 w-full min-w-0 rounded-xl border border-border bg-background p-3 text-sm text-foreground" maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} />
            </label>
            {error ? <p className="text-xs text-destructive" role="alert">{error}</p> : null}
            <button type="submit" disabled={send.isPending} className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-primary text-sm font-semibold text-primary-foreground disabled:opacity-60">
              {send.isPending ? <Loader2 size={16} className="animate-spin" aria-hidden /> : null}Enviar pedido
            </button>
          </form>
        )}
      </div>
      <BottomNav />
    </div>
  );
}
