import { MsChatBubble as MessageSquareText } from "@/components/icons";

import { useWeekPoints } from "@/hooks/useWeekPoints";
import { noteSignature, type WeekPoints } from "@/lib/weekPoints";

/** Recado que um profissional escreveu ou aprovou, sempre com nome e data. */
export function TeamNote({ note }: { note: NonNullable<WeekPoints["note"]> }) {
  return (
    <section aria-label="Recado da equipe" data-testid="team-note" className="mb-5 rounded-2xl border border-border bg-card p-3.5">
      <p className="mb-1 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
        <MessageSquareText size={12} aria-hidden /> Recado da equipe
      </p>
      <p className="whitespace-pre-line break-words text-sm text-foreground">{note.body}</p>
      <p className="mt-1.5 text-[11px] text-muted-foreground">{noteSignature(note)}</p>
    </section>
  );
}

/** Recado da semana na Início. Sem recado publicado, não aparece. */
export default function TeamNoteCard() {
  const note = useWeekPoints().data?.note;
  return note ? <TeamNote note={note} /> : null;
}
