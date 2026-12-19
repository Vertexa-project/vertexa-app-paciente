import { useState } from "react";
import { MsIcon } from "@/components/icons";
import CommunityAvatar from "@/components/cordadas/CommunityAvatar";
import Sheet from "@/components/cordadas/Sheet";
import type { MuralItem, ReactionKind, ReportReason } from "@/lib/api";
import { REACTIONS, REPORT_REASONS, reactionOf, timeAgo } from "@/lib/mural";

interface Props { item: MuralItem; busy: boolean; onReact: (kind: ReactionKind) => void; onDelete: () => void; onReport: (reason: ReportReason) => void }

/** Uma mensagem: apelido + avatar, texto, 3 reações (ligam e desligam) e Apagar (minha) ou Denunciar (dos outros). */
export default function MuralPostCard({ item, busy, onReact, onDelete, onReport }: Props) {
  const [sheet, setSheet] = useState<"delete" | "report" | null>(null);
  const [reason, setReason] = useState<ReportReason | null>(null);
  const close = () => { setSheet(null); setReason(null); };
  return (
    <article className="rounded-2xl bg-surface border border-foreground/5 p-3.5" data-testid="mural-post" data-mine={item.is_mine ? "1" : "0"}>
      <header className="flex items-center gap-2.5">
        <CommunityAvatar avatarKey={item.author.avatar_key} size={32} />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-foreground truncate" data-testid="mural-author">{item.author.nickname ?? "Alpinista"}{item.is_mine && <span className="ml-1.5 text-[10px] font-bold uppercase text-muted-foreground">você</span>}</p>
          <p className="text-[11px] text-muted-foreground">{timeAgo(item.created_at)}</p>
        </div>
        {item.is_mine
          ? <button type="button" onClick={() => setSheet("delete")} data-testid="mural-delete" className="h-8 px-3 rounded-full text-xs font-semibold text-muted-foreground border border-foreground/10">Apagar</button>
          : <button type="button" onClick={() => setSheet("report")} data-testid="mural-report" aria-label="Denunciar mensagem" className="h-8 px-3 rounded-full text-xs font-semibold text-muted-foreground border border-foreground/10 inline-flex items-center gap-1"><MsIcon name="flag" size={14} /> Denunciar</button>}
      </header>
      <p className="text-sm text-foreground mt-2.5 whitespace-pre-wrap break-words" data-testid="mural-body">{item.body}</p>
      <div className="flex gap-2 mt-3" role="group" aria-label="Reações">
        {REACTIONS.map((r) => {
          const s = reactionOf(item.reactions, r.kind);
          return (
            <button key={r.kind} type="button" disabled={busy} aria-pressed={s.mine} aria-label={`${r.label}${s.count > 0 ? `, ${s.count}` : ""}`} data-testid={`react-${r.kind}`} onClick={() => onReact(r.kind)}
              className={`h-9 min-w-[56px] px-3 rounded-full border text-xs font-semibold inline-flex items-center justify-center gap-1 disabled:opacity-60 ${s.mine ? "border-brand bg-brand/15 text-action-text" : "border-foreground/10 text-muted-foreground"}`}>
              <MsIcon name={r.icon} size={18} filled={s.mine} />{s.count > 0 && <span data-testid={`count-${r.kind}`}>{s.count}</span>}
            </button>
          );
        })}
      </div>
      {sheet === "delete" && (
        <Sheet title="Apagar a mensagem?" onClose={close} testId="delete-sheet">
          <p className="text-sm text-muted-foreground -mt-2">Ela some do mural para todo mundo.</p>
          <div className="grid grid-cols-2 gap-2 mt-5">
            <button type="button" onClick={close} className="h-12 rounded-full border border-foreground/15 text-sm font-semibold text-foreground">Manter</button>
            <button type="button" disabled={busy} onClick={() => { onDelete(); close(); }} data-testid="delete-confirm" className="h-12 rounded-full bg-danger text-on-action text-sm font-semibold disabled:opacity-60">Apagar</button>
          </div>
        </Sheet>
      )}
      {sheet === "report" && (
        <Sheet title="Denunciar mensagem" onClose={close} testId="report-sheet">
          <p className="text-sm text-muted-foreground -mt-2 mb-3">Ela some para você agora e a equipe da clínica vai olhar.</p>
          <div role="radiogroup" aria-label="Motivo" className="flex flex-col gap-2">
            {REPORT_REASONS.map((r) => (
              <button key={r.reason} type="button" role="radio" aria-checked={reason === r.reason} onClick={() => setReason(r.reason)} data-testid={`reason-${r.reason}`}
                className={`h-12 rounded-2xl border px-4 text-left text-sm font-medium ${reason === r.reason ? "border-brand text-foreground" : "border-foreground/10 text-muted-foreground"}`}>{r.label}</button>
            ))}
          </div>
          <button type="button" disabled={!reason || busy} onClick={() => { if (reason) { onReport(reason); close(); } }} data-testid="report-confirm" className="w-full h-12 rounded-full bg-action text-on-action text-sm font-semibold mt-4 disabled:opacity-50">Enviar denúncia</button>
        </Sheet>
      )}
    </article>
  );
}
