import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { MsIcon } from "@/components/icons";
import { inviteToCordada } from "@/lib/api";
import { cordadaErrorMessage, inviteLink, inviteMessage, shareInvite, whatsappUrl } from "@/lib/cordadas";
import { cordadaKey, useInvitable } from "@/hooks/useCordadas";
import CommunityAvatar from "./CommunityAvatar";
import Sheet from "./Sheet";

/** Convidar: link compartilhável (navigator.share / WhatsApp), código e lista de quem aceita convites (só apelido e avatar). */
export default function InviteSheet({ cordadaId, code, expeditionTitle, onClose }: { cordadaId: string; code: string; expeditionTitle: string; onClose: () => void }) {
  const qc = useQueryClient();
  const [search, setSearch] = useState("");
  const [note, setNote] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState<string[]>([]);
  const list = useInvitable(cordadaId, search, true);
  const link = inviteLink(window.location.origin, code);
  const message = inviteMessage(expeditionTitle, link, code);
  const invite = useMutation({
    mutationFn: (handle: string) => inviteToCordada(cordadaId, handle),
    onSuccess: async (r, handle) => { setSent((s) => [...s, handle]); setNote(`Convite enviado para ${r.nickname}.`); setError(null); await qc.invalidateQueries({ queryKey: cordadaKey(cordadaId) }); },
    onError: (e) => { setError(cordadaErrorMessage(e)); setNote(null); },
  });
  const copy = async () => {
    try { await navigator.clipboard.writeText(link); setNote("Link copiado."); } catch { setNote(`Copie o link: ${link}`); }
  };
  const share = async () => {
    const r = await shareInvite(message, link);
    if (r === "unsupported") window.open(whatsappUrl(message), "_blank", "noopener");
  };
  const people = (list.data ?? []).filter((p) => !sent.includes(p.handle));
  return (
    <Sheet title="Convidar para a cordada" onClose={onClose} testId="invite-sheet">
      <div className="rounded-2xl bg-[#0B0B0C] border border-white/10 p-4 text-center">
        <p className="text-[11px] tracking-[0.14em] text-muted-foreground font-semibold uppercase">Código da cordada</p>
        <p className="text-3xl font-display font-bold tracking-[0.2em] text-[#FFB547] mt-1" data-testid="invite-code">{code}</p>
      </div>
      <div className="grid grid-cols-2 gap-2 mt-3">
        <button type="button" onClick={share} data-testid="share-invite" className="h-12 rounded-full bg-[#FE4927] text-white text-sm font-semibold flex items-center justify-center gap-2"><MsIcon name="share" size={20} /> Compartilhar</button>
        <button type="button" onClick={copy} data-testid="copy-invite" className="h-12 rounded-full border border-white/15 text-foreground text-sm font-semibold">Copiar link</button>
      </div>
      <a href={whatsappUrl(message)} target="_blank" rel="noopener noreferrer" data-testid="whatsapp-invite" className="mt-2 h-12 rounded-full border border-[#34C77B]/50 text-[#34C77B] text-sm font-semibold flex items-center justify-center">Enviar pelo WhatsApp</a>

      <p className="text-[11px] tracking-[0.14em] text-muted-foreground font-semibold uppercase mt-6 mb-2">Da sua clínica</p>
      <p className="text-xs text-muted-foreground mb-2">Só quem aceita convites aparece, e só com apelido e avatar.</p>
      <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Buscar por apelido" aria-label="Buscar por apelido" data-testid="invite-search"
        className="w-full h-11 rounded-xl bg-[#0B0B0C] border border-white/10 px-4 text-sm text-foreground outline-none focus:border-[#FE4927]" />
      <div className="mt-3 flex flex-col gap-2" data-testid="invitable-list">
        {list.isLoading ? <div className="h-14 rounded-2xl bg-white/5 animate-pulse" /> : list.isError ? <p className="text-sm text-red-400">Não foi possível carregar a lista.</p>
          : people.length === 0 ? <p className="text-sm text-muted-foreground py-2" data-testid="invitable-empty">Ninguém disponível para convidar agora. Use o link ou o código.</p>
          : people.map((p) => (
            <div key={p.handle} className="rounded-2xl border border-white/10 p-2.5 flex items-center gap-3" data-testid="invitable-item">
              <CommunityAvatar avatarKey={p.avatar_key} size={40} />
              <span className="min-w-0 flex-1 text-sm font-semibold text-foreground truncate">{p.nickname}</span>
              <button type="button" disabled={invite.isPending} onClick={() => { setError(null); invite.mutate(p.handle); }} className="h-9 px-4 rounded-full bg-[#5B8CFF] text-white text-xs font-semibold disabled:opacity-60">Convidar</button>
            </div>
          ))}
      </div>
      {note && <p role="status" className="text-sm text-[#34C77B] mt-3" data-testid="invite-note">{note}</p>}
      {error && <p role="alert" className="text-sm text-red-400 mt-3">{error}</p>}
    </Sheet>
  );
}
