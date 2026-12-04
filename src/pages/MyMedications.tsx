import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import { useNavigate } from "react-router-dom";

import BottomNav from "@/components/BottomNav";
import { MsArrowBack as ArrowLeft, MsIcon } from "@/components/icons";
import { Skeleton } from "@/components/ui/skeleton";
import { confirmMedApplication, getMyMedications, reportMedication } from "@/lib/api/medication";
import {
  dateBR, doseText, medConfirmError, parseDose, PLACE_TEXT, REPORT_BUTTON, reportError, upcomingText, validateReport, validityText,
  type MyMedItem, type MyMedUpcoming, type ReportForm,
} from "@/lib/medication";

const field = "h-11 w-full min-w-0 rounded-xl border border-border bg-background px-3 text-sm text-foreground";

function Upcoming({ u, canReport, busy, onReport }: { u: MyMedUpcoming; canReport: boolean; busy: boolean; onReport: () => void }) {
  const t = upcomingText(u);
  return (
    <li className={`min-w-0 rounded-xl border bg-card p-3.5 ${t.tone === "late" ? "border-destructive/40" : "border-border"}`} data-testid="proxima">
      <div className="flex items-start gap-3">
        <MsIcon name={t.tone === "late" ? "warning" : "event"} size={20} className={`mt-0.5 shrink-0 ${t.tone === "late" ? "text-destructive" : "text-primary"}`} aria-hidden />
        <div className="min-w-0 flex-1">
          <p className="break-words text-sm font-medium text-foreground">{u.name} · {dateBR(u.scheduled_on)}</p>
          <p className="break-words text-[12px] text-muted-foreground">{PLACE_TEXT[u.place]} · {t.label}</p>
        </div>
      </div>
      {canReport && !u.reported ? (
        <button type="button" onClick={onReport} disabled={busy} className="mt-3 flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-primary text-sm font-semibold text-primary-foreground disabled:opacity-60">
          {busy ? <Loader2 size={16} className="animate-spin" aria-hidden /> : null}{REPORT_BUTTON}
        </button>
      ) : null}
    </li>
  );
}

function Item({ i }: { i: MyMedItem }) {
  const v = validityText(i.valid_from, i.valid_to);
  return (
    <li className="min-w-0 rounded-xl border border-border bg-card p-3.5" data-testid="meu-medicamento">
      <div className="flex min-w-0 flex-wrap items-center gap-2">
        <p className="min-w-0 break-words text-sm font-semibold text-foreground">{i.name}</p>
        <span className={`rounded-md px-2 py-0.5 text-[11px] font-semibold ${i.status === "active" ? "bg-primary/10 text-primary" : "bg-muted text-muted-foreground"}`}>{i.status === "active" ? "Em uso" : "Suspenso"}</span>
      </div>
      <p className="mt-1 break-words text-sm text-foreground">{[doseText(i.dose, i.unit), i.route, i.frequency].filter(Boolean).join(" · ")}</p>
      {v ? <p className="break-words text-[12px] text-muted-foreground">{v}</p> : null}
      {i.status === "suspended" ? <p className="mt-1 break-words text-[12px] text-muted-foreground">Sua equipe suspendeu{i.suspended_reason ? `: ${i.suspended_reason}` : "."} Não use sem falar com ela.</p> : null}
    </li>
  );
}

function ReportForm({ onDone }: { onDone: () => void }) {
  const qc = useQueryClient();
  const [f, setF] = useState<ReportForm>({ name: "", kind: "medication", dose: "", unit: "", frequency: "" });
  const [error, setError] = useState<string | null>(null);
  const send = useMutation({
    mutationFn: () => reportMedication({ name: f.name.trim(), kind: f.kind, dose: parseDose(f.dose), unit: f.unit.trim() || null, frequency: f.frequency.trim() || null }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["myMedications"] }); onDone(); },
    onError: (e) => setError(reportError(e)),
  });
  const submit = () => { const bad = validateReport(f); if (bad) { setError(bad); return; } setError(null); send.mutate(); };
  return (
    <form className="min-w-0 space-y-3 rounded-xl border border-border bg-card p-3.5" onSubmit={(e) => { e.preventDefault(); submit(); }} aria-label="Contar um medicamento">
      <p className="text-sm font-semibold text-foreground">Contar um medicamento que uso</p>
      <label className="block text-xs text-muted-foreground" htmlFor="rm-name">Nome
        <input id="rm-name" className={`${field} mt-1`} value={f.name} maxLength={120} onChange={(e) => setF({ ...f, name: e.target.value })} />
      </label>
      <label className="block text-xs text-muted-foreground" htmlFor="rm-kind">Tipo
        <select id="rm-kind" className={`${field} mt-1`} value={f.kind} onChange={(e) => setF({ ...f, kind: e.target.value as ReportForm["kind"] })}>
          <option value="medication">Medicamento</option>
          <option value="supplement">Suplemento</option>
        </select>
      </label>
      <div className="grid grid-cols-2 gap-3">
        <label className="block min-w-0 text-xs text-muted-foreground" htmlFor="rm-dose">Dose (se souber)
          <input id="rm-dose" inputMode="decimal" className={`${field} mt-1`} value={f.dose} onChange={(e) => setF({ ...f, dose: e.target.value })} />
        </label>
        <label className="block min-w-0 text-xs text-muted-foreground" htmlFor="rm-unit">Unidade
          <input id="rm-unit" className={`${field} mt-1`} value={f.unit} maxLength={20} placeholder="mg, ml…" onChange={(e) => setF({ ...f, unit: e.target.value })} />
        </label>
      </div>
      <label className="block text-xs text-muted-foreground" htmlFor="rm-freq">Com que frequência (se souber)
        <input id="rm-freq" className={`${field} mt-1`} value={f.frequency} maxLength={80} placeholder="ex.: 1 vez por semana" onChange={(e) => setF({ ...f, frequency: e.target.value })} />
      </label>
      <p className="text-[12px] text-muted-foreground">Sua equipe confere o que você contou antes de entrar na sua lista.</p>
      {error ? <p className="text-xs text-destructive" role="alert">{error}</p> : null}
      <div className="flex gap-2">
        <button type="button" onClick={onDone} className="h-11 flex-1 rounded-xl bg-muted text-sm font-medium text-foreground">Voltar</button>
        <button type="submit" disabled={send.isPending} className="flex h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-primary text-sm font-semibold text-primary-foreground disabled:opacity-60">
          {send.isPending ? <Loader2 size={16} className="animate-spin" aria-hidden /> : null}Enviar
        </button>
      </div>
    </form>
  );
}

/** Meus medicamentos (Quadro #2055 · E6): o que a equipe prescreveu, as próximas aplicações e "Informar que apliquei" (relato; a equipe confere). */
export default function MyMedications() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["myMedications"], queryFn: getMyMedications, retry: false });
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const report = useMutation({
    mutationFn: (id: string) => { setBusyId(id); return confirmMedApplication(id); },
    onSuccess: () => { setError(null); qc.invalidateQueries({ queryKey: ["myMedications"] }); qc.invalidateQueries({ queryKey: ["medToday"] }); },
    onError: (e) => setError(medConfirmError(e)),
    onSettled: () => setBusyId(null),
  });
  const d = q.data;

  return (
    <div className="min-h-screen bg-background pb-20">
      <div className="mx-auto max-w-[430px] px-5 pt-14">
        <div className="mb-6 flex items-center gap-3">
          <button onClick={() => navigate(-1)} aria-label="Voltar" className="flex h-10 w-10 items-center justify-center rounded-full bg-card"><ArrowLeft size={20} className="text-foreground" /></button>
          <h1 className="font-display text-xl font-bold text-foreground">Meus medicamentos</h1>
        </div>

        {q.isPending ? (
          <div className="space-y-2.5" role="status" aria-label="Carregando medicamentos"><Skeleton className="h-20 w-full rounded-xl" /><Skeleton className="h-20 w-full rounded-xl" /></div>
        ) : q.isError || !d ? (
          <div className="rounded-xl border border-border bg-card p-4 text-sm text-muted-foreground">Não foi possível carregar seus medicamentos. <button type="button" className="font-medium text-primary" onClick={() => q.refetch()}>Tentar de novo</button></div>
        ) : (
          <div className="space-y-6">
            {error ? <p className="text-xs text-destructive" role="alert">{error}</p> : null}

            <section aria-label="Próximas aplicações" className="space-y-2.5">
              <h2 className="text-sm font-semibold text-foreground">Próximas aplicações</h2>
              {d.upcoming.length === 0 ? <p className="rounded-xl border border-border bg-card p-3.5 text-sm text-muted-foreground">Nenhuma aplicação marcada por enquanto. Quando sua equipe marcar, ela aparece aqui.</p> : (
                <ul className="space-y-2.5">
                  {d.upcoming.map((u) => <Upcoming key={u.id} u={u} canReport={d.enabled && u.scheduled_on <= (d.today ?? "")} busy={busyId === u.id} onReport={() => report.mutate(u.id)} />)}
                </ul>
              )}
              {!d.enabled ? <p className="text-[12px] text-muted-foreground">Sua clínica ainda não liberou o aviso de aplicação pelo app. Fale com a equipe para informar que aplicou.</p> : null}
            </section>

            <section aria-label="Meus medicamentos e suplementos" className="space-y-2.5">
              <h2 className="text-sm font-semibold text-foreground">Receitados pela sua equipe</h2>
              {d.items.length === 0 ? <p className="rounded-xl border border-border bg-card p-3.5 text-sm text-muted-foreground">Sua equipe ainda não registrou medicamentos para você.</p> : (
                <ul className="space-y-2.5">{d.items.map((i) => <Item key={i.id} i={i} />)}</ul>
              )}
            </section>

            <section aria-label="O que você contou" className="space-y-2.5">
              <h2 className="text-sm font-semibold text-foreground">O que você contou</h2>
              {d.reports.length > 0 ? (
                <ul className="space-y-2.5">
                  {d.reports.map((r) => (
                    <li key={r.id} className="min-w-0 rounded-xl border border-border bg-card p-3.5" data-testid="relato-meu">
                      <p className="break-words text-sm font-medium text-foreground">{r.name}</p>
                      <p className="break-words text-[12px] text-muted-foreground">{[doseText(r.dose, r.unit), r.frequency].filter(Boolean).join(" · ")} · contado em {dateBR(r.created_at)}</p>
                      <p className="text-[12px] text-muted-foreground">Aguardando a sua equipe conferir.</p>
                    </li>
                  ))}
                </ul>
              ) : null}
              {adding ? <ReportForm onDone={() => setAdding(false)} /> : (
                <button type="button" onClick={() => setAdding(true)} className="flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-border bg-card text-sm font-medium text-foreground">
                  <MsIcon name="add" size={18} aria-hidden />Contar um medicamento que uso
                </button>
              )}
            </section>

            {d.recent.length > 0 ? (
              <section aria-label="Últimas aplicações" className="space-y-2.5">
                <h2 className="text-sm font-semibold text-foreground">Últimas aplicações confirmadas</h2>
                <ul className="space-y-2">
                  {d.recent.map((r) => (
                    <li key={r.id} className="flex min-w-0 items-start gap-2 text-sm text-foreground"><MsIcon name="check_circle" size={18} className="mt-0.5 shrink-0 text-primary" aria-hidden /><span className="min-w-0 break-words">{r.name} · {dateBR(r.done_on)} · {doseText(r.dose, r.unit)}</span></li>
                  ))}
                </ul>
              </section>
            ) : null}
          </div>
        )}
      </div>
      <BottomNav />
    </div>
  );
}
