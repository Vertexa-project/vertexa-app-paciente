import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import { useNavigate, useSearchParams } from "react-router-dom";

import BottomNav from "@/components/BottomNav";
import { MsArrowBack as ArrowLeft, MsIcon } from "@/components/icons";
import { Skeleton } from "@/components/ui/skeleton";
import { cancelAppointment, cancelSecretaryRequest, confirmPresence, getMyAgenda } from "@/lib/api/agenda";
import { agendaError, CANCEL_RULE, daysText, PERIOD_LABEL, canAct, isUpcoming, requestStatusText, safeTeleUrl, statusText, teleText, whenBR, type MyAppointment, type MyRequest } from "@/lib/agenda";
import ClinicBadge from "@/components/ClinicBadge";

const btnMain = "flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-primary text-sm font-semibold text-primary-foreground disabled:opacity-60";
const btnSoft = "flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-border bg-card text-sm font-medium text-foreground disabled:opacity-60";

/** Teleconsulta: dentro da janela mostra "Entrar na sala" (nova aba, para câmera e microfone funcionarem no celular); fora, quando a sala abre. */
function TeleCard({ tele }: { tele: NonNullable<MyAppointment["tele"]> }) {
  const url = tele.state === "open" ? safeTeleUrl(tele.url) : null;
  return (
    <div className="mt-3 min-w-0 space-y-2 rounded-xl border border-primary/30 bg-primary/5 p-3" data-testid="teleconsulta" aria-label="Teleconsulta">
      <p className="flex items-center gap-2 text-sm font-semibold text-foreground"><MsIcon name="videocam" size={18} className="shrink-0 text-primary" aria-hidden />Teleconsulta</p>
      <p className="break-words text-[13px] text-foreground">{url ? teleText(tele) : tele.state === "open" ? "A sala está sendo preparada. Atualize a tela em instantes." : teleText(tele)}</p>
      {url ? <a href={url} target="_blank" rel="noopener noreferrer" className={btnMain}><MsIcon name="videocam" size={18} aria-hidden />Entrar na sala</a> : null}
    </div>
  );
}

function AppointmentCard({ a, noticeHours, busy, highlight, onConfirm, onCancel, onReschedule }: { a: MyAppointment; noticeHours: number; busy: boolean; highlight: boolean; onConfirm: () => void; onCancel: () => void; onReschedule: () => void }) {
  const [asking, setAsking] = useState(false);
  const st = statusText(a);
  const act = canAct(a);
  const locked = act && !a.can_cancel;
  const ref = useRef<HTMLLIElement>(null);
  // vindo do aviso do app (/consultas?consulta=ID): rola até a consulta e deixa claro qual é
  useEffect(() => { if (highlight) ref.current?.scrollIntoView?.({ block: "center", behavior: "smooth" }); }, [highlight]);
  return (
    <li ref={ref} className={`min-w-0 rounded-xl border bg-card p-3.5 ${highlight ? "border-primary ring-2 ring-primary/40" : "border-border"}`} data-testid="minha-consulta" data-destaque={highlight ? "true" : "false"}>
      <div className="flex items-start gap-3">
        <MsIcon name="event" size={20} className="mt-0.5 shrink-0 text-primary" aria-hidden />
        <div className="min-w-0 flex-1">
          <p className="break-words text-sm font-semibold text-foreground">{whenBR(a.starts_at)}</p>
          <p className="break-words text-[13px] text-foreground">{a.title}{a.professional_name ? ` · ${a.professional_name}` : ""}</p>
          {a.unit_name ? <p className="break-words text-[12px] text-muted-foreground">{a.unit_name}</p> : null}
          <span className={`mt-1.5 inline-block rounded-md px-2 py-0.5 text-[11px] font-semibold ${st.tone === "ok" ? "bg-primary/10 text-primary" : st.tone === "wait" ? "bg-muted text-foreground" : "bg-muted text-muted-foreground"}`}>{st.label}</span>
        </div>
      </div>
      {a.tele ? <TeleCard tele={a.tele} /> : null}
      {act && a.can_confirm && !a.patient_confirmed_at ? <button type="button" disabled={busy} onClick={onConfirm} className={`${btnMain} mt-3`}>{busy ? <Loader2 size={16} className="animate-spin" aria-hidden /> : null}Confirmar presença</button> : null}
      {act && (a.can_reschedule || a.can_cancel) ? (
        asking ? (
          <div className="mt-3 space-y-2 rounded-xl bg-muted p-3" role="alertdialog" aria-label="Cancelar consulta">
            <p className="text-sm text-foreground">Cancelar esta consulta? O horário volta a ficar livre para outras pessoas.</p>
            <div className="grid grid-cols-2 gap-2">
              <button type="button" className={btnSoft} onClick={() => setAsking(false)}>Manter</button>
              <button type="button" disabled={busy} className="flex h-11 w-full items-center justify-center rounded-xl bg-destructive text-sm font-semibold text-destructive-foreground disabled:opacity-60" onClick={() => { setAsking(false); onCancel(); }}>Cancelar consulta</button>
            </div>
          </div>
        ) : (
          <div className="mt-2 grid grid-cols-2 gap-2">
            {a.can_reschedule ? <button type="button" className={btnSoft} onClick={onReschedule}>Remarcar</button> : <span />}
            {a.can_cancel ? <button type="button" className={btnSoft} onClick={() => setAsking(true)}>Cancelar</button> : <span />}
          </div>
        )
      ) : null}
      {locked ? <p className="mt-2 break-words text-[12px] text-muted-foreground">{CANCEL_RULE(noticeHours)} Para mudar agora, fale com a secretária.</p> : null}
    </li>
  );
}

function RequestCard({ r, busy, onCancel }: { r: MyRequest; busy: boolean; onCancel: () => void }) {
  return (
    <li className="min-w-0 rounded-xl border border-border bg-card p-3.5" data-testid="meu-pedido">
      <p className="break-words text-sm font-medium text-foreground">{r.service_name ?? "Consulta"} · {daysText(r.preferred_days)} · {PERIOD_LABEL[r.preferred_period]}</p>
      {r.note ? <p className="break-words text-[12px] text-muted-foreground">“{r.note}”</p> : null}
      <p className="mt-1 break-words text-[12px] text-muted-foreground">{requestStatusText(r)}</p>
      {r.status === "aberto" ? <button type="button" disabled={busy} onClick={onCancel} className={`${btnSoft} mt-2`}>Cancelar pedido</button> : null}
    </li>
  );
}

/** Minhas consultas (Quadro #2055 · E7): próximas consultas com confirmar presença, remarcar e cancelar; pedidos à secretária; atalhos para marcar. */
export default function MyAppointments() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const target = params.get("consulta");
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["myAgenda"], queryFn: getMyAgenda, retry: false });
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const done = { onSuccess: () => { setError(null); qc.invalidateQueries({ queryKey: ["myAgenda"] }); qc.invalidateQueries({ queryKey: ["notifications"] }); }, onError: (e: unknown) => { setError(agendaError(e)); qc.invalidateQueries({ queryKey: ["myAgenda"] }); }, onSettled: () => setBusyId(null) };
  const confirm = useMutation({ mutationFn: (id: string) => { setBusyId(id); return confirmPresence(id); }, ...done });
  const cancel = useMutation({ mutationFn: (id: string) => { setBusyId(id); return cancelAppointment(id); }, ...done });
  const cancelReq = useMutation({ mutationFn: (id: string) => { setBusyId(id); return cancelSecretaryRequest(id); }, ...done });
  const d = q.data;
  const now = Date.now();
  // quando a janela de 30 min de alguma consulta abre, busca de novo (o link só chega do servidor dentro da janela)
  const nextOpen = (d?.appointments ?? []).reduce<number | null>((m, a) => {
    if (a.tele?.state !== "opens_later") return m;
    const t = new Date(a.tele.opens_at).getTime();
    return t > Date.now() && (m === null || t < m) ? t : m;
  }, null);
  const { refetch } = q;
  useEffect(() => {
    if (nextOpen === null) return;
    const id = window.setTimeout(() => { void refetch(); }, Math.min(nextOpen - Date.now() + 1000, 2_000_000_000));
    return () => window.clearTimeout(id);
  }, [nextOpen, refetch]);
  const upcoming = (d?.appointments ?? []).filter((a) => isUpcoming(a, now));
  const past = (d?.appointments ?? []).filter((a) => !upcoming.includes(a)).slice(-5).reverse();
  const requests = (d?.requests ?? []).filter((r) => r.status !== "cancelado");

  return (
    <div className="min-h-screen bg-background pb-20">
      <div className="mx-auto max-w-[430px] px-5 pt-14">
        {/* Quadro #3428 C12: marca da clínica no cabeçalho. */}
        <ClinicBadge className="mb-4" />
        <div className="mb-6 flex items-center gap-3">
          <button onClick={() => navigate(-1)} aria-label="Voltar" className="flex h-10 w-10 items-center justify-center rounded-full bg-card"><ArrowLeft size={20} className="text-foreground" /></button>
          <h1 className="font-display text-xl font-bold text-foreground">Minhas consultas</h1>
        </div>

        {q.isPending ? (
          <div className="space-y-2.5" role="status" aria-label="Carregando consultas"><Skeleton className="h-24 w-full rounded-xl" /><Skeleton className="h-24 w-full rounded-xl" /></div>
        ) : q.isError || !d ? (
          <div className="rounded-xl border border-border bg-card p-4 text-sm text-muted-foreground">Não foi possível carregar suas consultas. <button type="button" className="font-medium text-primary" onClick={() => q.refetch()}>Tentar de novo</button></div>
        ) : (
          <div className="space-y-6">
            <div className="space-y-2">
              {d.self_booking_enabled ? <button type="button" className={btnMain} onClick={() => navigate("/consultas/marcar")}><MsIcon name="add" size={18} aria-hidden />Marcar consulta</button> : (
                <p className="rounded-xl border border-border bg-card p-3.5 text-sm text-muted-foreground">Sua clínica ainda não liberou a marcação pelo app. Peça para a secretária marcar.</p>
              )}
              <button type="button" className={btnSoft} onClick={() => navigate(d.self_booking_enabled ? "/consultas/secretaria" : "/consultas/secretaria?motivo=desligado")}><MsIcon name="chat_bubble" size={18} aria-hidden />Falar com a secretária</button>
            </div>
            {error ? <p className="text-xs text-destructive" role="alert">{error}</p> : null}

            <section aria-label="Próximas consultas" className="space-y-2.5">
              <h2 className="text-sm font-semibold text-foreground">Próximas consultas</h2>
              {upcoming.length === 0 ? <p className="rounded-xl border border-border bg-card p-3.5 text-sm text-muted-foreground">Você não tem consulta marcada.</p> : (
                <ul className="space-y-2.5">
                  {upcoming.map((a) => (
                    <AppointmentCard key={a.id} a={a} noticeHours={d.cancel_notice_hours} busy={busyId === a.id} highlight={target === a.id}
                      onConfirm={() => confirm.mutate(a.id)} onCancel={() => cancel.mutate(a.id)} onReschedule={() => navigate(`/consultas/marcar?remarcar=${a.id}&servico=${a.service_id ?? ""}`)} />
                  ))}
                </ul>
              )}
            </section>

            {requests.length > 0 ? (
              <section aria-label="Meus pedidos à secretária" className="space-y-2.5">
                <h2 className="text-sm font-semibold text-foreground">Meus pedidos à secretária</h2>
                <ul className="space-y-2.5">{requests.map((r) => <RequestCard key={r.id} r={r} busy={busyId === r.id} onCancel={() => cancelReq.mutate(r.id)} />)}</ul>
              </section>
            ) : null}

            {past.length > 0 ? (
              <section aria-label="Consultas anteriores" className="space-y-2">
                <h2 className="text-sm font-semibold text-foreground">Anteriores</h2>
                <ul className="space-y-1.5">{past.map((a) => <li key={a.id} className="min-w-0 break-words text-[13px] text-muted-foreground">{whenBR(a.starts_at)} · {a.title} · {statusText(a).label}</li>)}</ul>
              </section>
            ) : null}
          </div>
        )}
      </div>
      <BottomNav />
    </div>
  );
}
