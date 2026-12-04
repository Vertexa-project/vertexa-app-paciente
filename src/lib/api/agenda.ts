import { supabase } from "@/lib/supabase";
import type { AgendaOptions, AgendaSlot, MyAgenda, Period } from "@/lib/agenda";

/** O que a clínica oferece para marcar pelo app (serviço, duração, profissionais e regras). `enabled: false` quando o autoagendamento está desligado. */
export async function getAgendaOptions(): Promise<AgendaOptions> {
  const { data, error } = await supabase.rpc("my_agenda_options");
  if (error) throw error;
  return (data ?? { enabled: false, services: [] }) as AgendaOptions;
}

/** Horários livres (só horários; calculados no servidor). `professionalId` nulo = qualquer profissional. Até 31 dias por chamada. */
export async function getAgendaSlots(i: { serviceId: string; professionalId: string | null; from: string; to: string; unitId?: string | null }): Promise<AgendaSlot[]> {
  const { data, error } = await supabase.rpc("my_agenda_slots", { p_service: i.serviceId, p_professional: i.professionalId, p_from: i.from, p_to: i.to, p_unit: i.unitId ?? null });
  if (error) throw error;
  return (data ?? []) as AgendaSlot[];
}

/** Reserva: o servidor confere de novo e só uma reserva fica com o horário. */
export async function bookAppointment(i: { serviceId: string; professionalId: string | null; startsAt: string; unitId?: string | null; note?: string | null }): Promise<{ id: string; status: string }> {
  const { data, error } = await supabase.rpc("my_agenda_book", { p_service: i.serviceId, p_professional: i.professionalId, p_starts_at: i.startsAt, p_unit: i.unitId ?? null, p_note: i.note ?? null });
  if (error) throw error;
  return data as { id: string; status: string };
}

export async function getMyAgenda(): Promise<MyAgenda> {
  const { data, error } = await supabase.rpc("my_agenda_list");
  if (error) throw error;
  return (data ?? { self_booking_enabled: false, cancel_notice_hours: 24, appointments: [], requests: [] }) as MyAgenda;
}

export async function cancelAppointment(id: string): Promise<void> {
  const { error } = await supabase.rpc("my_agenda_cancel", { p_id: id });
  if (error) throw error;
}

export async function rescheduleAppointment(i: { id: string; startsAt: string; professionalId?: string | null }): Promise<void> {
  const { error } = await supabase.rpc("my_agenda_reschedule", { p_id: i.id, p_starts_at: i.startsAt, p_professional: i.professionalId ?? null, p_unit: null });
  if (error) throw error;
}

export async function confirmPresence(id: string): Promise<void> {
  const { error } = await supabase.rpc("my_agenda_confirm", { p_id: id });
  if (error) throw error;
}

/** "Falar com a secretária": vira tarefa da Recepção no painel. */
export async function requestSecretary(i: { serviceId: string | null; days: number[]; period: Period; note: string | null; reason: "preferencia" | "sem_horario" | "desligado" }): Promise<void> {
  const { error } = await supabase.rpc("my_agenda_request", { p_service: i.serviceId, p_professional: null, p_days: i.days, p_period: i.period, p_note: i.note, p_reason: i.reason });
  if (error) throw error;
}

export async function cancelSecretaryRequest(id: string): Promise<void> {
  const { error } = await supabase.rpc("my_agenda_cancel_request", { p_id: id });
  if (error) throw error;
}
