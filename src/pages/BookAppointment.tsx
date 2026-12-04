import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import { useNavigate, useSearchParams } from "react-router-dom";

import BottomNav from "@/components/BottomNav";
import { MsArrowBack as ArrowLeft, MsIcon } from "@/components/icons";
import { Skeleton } from "@/components/ui/skeleton";
import { bookAppointment, getAgendaOptions, getAgendaSlots, rescheduleAppointment } from "@/lib/api/agenda";
import { addDays, agendaError, dayLabel, groupSlotsByDay, timeBR, todayKey, whenBR, type AgendaSlot } from "@/lib/agenda";

const field = "h-11 w-full min-w-0 rounded-xl border border-border bg-background px-3 text-sm text-foreground";
const PAGE = 14;

/** Marcar consulta (Quadro #2055 · E7): serviço → profissional → dia → horário → confirmar. Com ?remarcar=<id> troca o horário de uma consulta. O servidor confere o horário de novo ao reservar. */
export default function BookAppointment() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [params] = useSearchParams();
  const rescheduleId = params.get("remarcar");
  const presetService = params.get("servico");
  const opts = useQuery({ queryKey: ["agendaOptions"], queryFn: getAgendaOptions, retry: false });
  const [serviceId, setServiceId] = useState<string | null>(presetService || null);
  const [professionalId, setProfessionalId] = useState<string>("");
  const [page, setPage] = useState(0);
  const [slot, setSlot] = useState<AgendaSlot | null>(null);
  const [day, setDay] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [booked, setBooked] = useState<{ startsAt: string; pending: boolean } | null>(null);

  const service = opts.data?.services.find((s) => s.id === serviceId) ?? null;
  const from = useMemo(() => addDays(todayKey(), page * PAGE), [page]);
  const to = addDays(from, PAGE - 1);
  const slotsQ = useQuery({
    queryKey: ["agendaSlots", serviceId, professionalId, from], enabled: Boolean(serviceId), retry: false,
    queryFn: () => getAgendaSlots({ serviceId: serviceId as string, professionalId: professionalId || null, from, to }),
  });
  const days = useMemo(() => groupSlotsByDay(slotsQ.data ?? []), [slotsQ.data]);
  const current = days.find((g) => g.day === day) ?? null;

  const confirm = useMutation({
    mutationFn: async () => {
      if (!slot || !serviceId) throw new Error("");
      if (rescheduleId) { await rescheduleAppointment({ id: rescheduleId, startsAt: slot.starts_at, professionalId: professionalId || null }); return { pending: opts.data?.confirm_mode !== "auto" }; }
      const r = await bookAppointment({ serviceId, professionalId: professionalId || null, startsAt: slot.starts_at, unitId: null });
      return { pending: r.status === "pendente" };
    },
    onSuccess: (r) => { setError(null); setBooked({ startsAt: slot?.starts_at ?? "", pending: r.pending }); qc.invalidateQueries({ queryKey: ["myAgenda"] }); qc.invalidateQueries({ queryKey: ["notifications"] }); },
    onError: (e) => { setError(agendaError(e)); setSlot(null); slotsQ.refetch(); },
  });
  const pickService = (id: string) => { setServiceId(id); setProfessionalId(""); setSlot(null); setDay(null); setPage(0); setError(null); };

  const head = (
    <div className="mb-6 flex items-center gap-3">
      <button onClick={() => navigate(-1)} aria-label="Voltar" className="flex h-10 w-10 items-center justify-center rounded-full bg-card"><ArrowLeft size={20} className="text-foreground" /></button>
      <h1 className="font-display text-xl font-bold text-foreground">{rescheduleId ? "Remarcar consulta" : "Marcar consulta"}</h1>
    </div>
  );

  if (booked) {
    return (
      <div className="min-h-screen bg-background pb-20"><div className="mx-auto max-w-[430px] px-5 pt-14">
        {head}
        <div className="space-y-3 rounded-xl border border-border bg-card p-4" role="status" data-testid="reserva-ok">
          <MsIcon name="check_circle" size={28} className="text-primary" aria-hidden />
          <p className="break-words text-base font-semibold text-foreground">{rescheduleId ? "Consulta remarcada" : "Consulta marcada"} para {whenBR(booked.startsAt)}</p>
          <p className="break-words text-sm text-muted-foreground">{booked.pending ? "A clínica vai confirmar o seu horário. Você acompanha em Minhas consultas." : "Seu horário está confirmado. Você pode confirmar sua presença perto do dia, em Minhas consultas."}</p>
          <button type="button" className="h-11 w-full rounded-xl bg-primary text-sm font-semibold text-primary-foreground" onClick={() => navigate("/consultas", { replace: true })}>Ver minhas consultas</button>
        </div>
      </div><BottomNav /></div>
    );
  }

  return (
    <div className="min-h-screen bg-background pb-20">
      <div className="mx-auto max-w-[430px] px-5 pt-14">
        {head}
        {opts.isPending ? <div className="space-y-2.5" role="status" aria-label="Carregando"><Skeleton className="h-16 w-full rounded-xl" /><Skeleton className="h-16 w-full rounded-xl" /></div>
        : opts.isError || !opts.data ? <div className="rounded-xl border border-border bg-card p-4 text-sm text-muted-foreground">Não foi possível carregar. <button type="button" className="font-medium text-primary" onClick={() => opts.refetch()}>Tentar de novo</button></div>
        : !opts.data.enabled || opts.data.services.length === 0 ? (
          <div className="space-y-3 rounded-xl border border-border bg-card p-4">
            <p className="text-sm text-foreground">A marcação pelo app não está liberada agora.</p>
            <button type="button" className="h-11 w-full rounded-xl bg-primary text-sm font-semibold text-primary-foreground" onClick={() => navigate("/consultas/secretaria?motivo=desligado")}>Falar com a secretária</button>
          </div>
        ) : (
          <div className="space-y-6">
            <section aria-label="Tipo de consulta" className="space-y-2">
              <h2 className="text-sm font-semibold text-foreground">1. O que você quer marcar?</h2>
              <ul className="space-y-2">
                {opts.data.services.map((s) => (
                  <li key={s.id}><button type="button" aria-pressed={serviceId === s.id} onClick={() => pickService(s.id)} className={`flex min-h-11 w-full min-w-0 items-center justify-between gap-3 rounded-xl border p-3.5 text-left ${serviceId === s.id ? "border-primary bg-primary/10" : "border-border bg-card"}`}>
                    <span className="min-w-0 break-words text-sm font-medium text-foreground">{s.name}</span><span className="shrink-0 text-[12px] text-muted-foreground">{s.duration_min} min</span>
                  </button></li>
                ))}
              </ul>
            </section>

            {service ? (
              <section aria-label="Escolha do profissional" className="space-y-2">
                <h2 className="text-sm font-semibold text-foreground">2. Com quem?</h2>
                <select className={field} aria-label="Profissional" value={professionalId} onChange={(e) => { setProfessionalId(e.target.value); setSlot(null); setDay(null); }}>
                  <option value="">Qualquer profissional</option>
                  {service.professionals.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                </select>
              </section>
            ) : null}

            {service ? (
              <section aria-label="Dia e horário" className="space-y-3">
                <h2 className="text-sm font-semibold text-foreground">3. Escolha o dia e o horário</h2>
                {slotsQ.isPending ? <Skeleton className="h-24 w-full rounded-xl" /> : slotsQ.isError ? (
                  <p className="text-sm text-muted-foreground">Não foi possível ver os horários. <button type="button" className="font-medium text-primary" onClick={() => slotsQ.refetch()}>Tentar de novo</button></p>
                ) : days.length === 0 ? (
                  <div className="space-y-2 rounded-xl border border-border bg-card p-3.5">
                    <p className="text-sm text-foreground">Não há horário livre {page === 0 ? "nos próximos dias" : "neste período"}.</p>
                    <button type="button" className="h-11 w-full rounded-xl border border-border text-sm font-medium text-foreground" onClick={() => setPage(page + 1)}>Ver mais dias</button>
                    <button type="button" className="h-11 w-full rounded-xl bg-primary text-sm font-semibold text-primary-foreground" onClick={() => navigate(`/consultas/secretaria?motivo=sem_horario&servico=${service.id}`)}>Falar com a secretária</button>
                  </div>
                ) : (
                  <>
                    <div className="grid grid-cols-3 gap-2" role="group" aria-label="Dias com horário">
                      {days.map((g) => <button key={g.day} type="button" aria-pressed={day === g.day} onClick={() => { setDay(g.day); setSlot(null); }} className={`min-h-11 min-w-0 rounded-xl border px-1 text-[13px] font-medium ${day === g.day ? "border-primary bg-primary/10 text-primary" : "border-border bg-card text-foreground"}`}>{dayLabel(g.day)}</button>)}
                    </div>
                    <div className="flex gap-2">
                      {page > 0 ? <button type="button" className="h-10 flex-1 rounded-xl border border-border text-[13px] text-foreground" onClick={() => { setPage(page - 1); setDay(null); setSlot(null); }}>Dias anteriores</button> : null}
                      <button type="button" className="h-10 flex-1 rounded-xl border border-border text-[13px] text-foreground" onClick={() => { setPage(page + 1); setDay(null); setSlot(null); }}>Mais dias</button>
                    </div>
                    {current ? (
                      <div className="grid grid-cols-3 gap-2" role="group" aria-label={`Horários de ${dayLabel(current.day)}`}>
                        {current.slots.map((s) => <button key={s.starts_at} type="button" aria-pressed={slot?.starts_at === s.starts_at} onClick={() => setSlot(s)} className={`min-h-11 rounded-xl border text-sm font-semibold ${slot?.starts_at === s.starts_at ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card text-foreground"}`}>{timeBR(s.starts_at)}</button>)}
                      </div>
                    ) : <p className="text-[12px] text-muted-foreground">Toque num dia para ver os horários.</p>}
                    <button type="button" className="text-[13px] font-medium text-primary" onClick={() => navigate(`/consultas/secretaria?motivo=sem_horario&servico=${service.id}`)}>Nenhum horário serve? Falar com a secretária</button>
                  </>
                )}
              </section>
            ) : null}

            {slot && service ? (
              <section aria-label="Confirmar" className="space-y-3 rounded-xl border border-border bg-card p-4" data-testid="resumo">
                <h2 className="text-sm font-semibold text-foreground">4. Confirmar</h2>
                <p className="break-words text-sm text-foreground">{service.name} · {whenBR(slot.starts_at)} · {service.duration_min} min</p>
                <p className="break-words text-[13px] text-muted-foreground">Com {slot.professional_name}.{opts.data.confirm_mode === "auto" ? "" : " A clínica ainda vai confirmar o horário."}</p>
                {error ? <p className="text-xs text-destructive" role="alert">{error}</p> : null}
                <button type="button" disabled={confirm.isPending} onClick={() => confirm.mutate()} className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-primary text-sm font-semibold text-primary-foreground disabled:opacity-60">
                  {confirm.isPending ? <Loader2 size={16} className="animate-spin" aria-hidden /> : null}{rescheduleId ? "Confirmar novo horário" : "Confirmar agendamento"}
                </button>
              </section>
            ) : error ? <p className="text-xs text-destructive" role="alert">{error}</p> : null}
          </div>
        )}
      </div>
      <BottomNav />
    </div>
  );
}
