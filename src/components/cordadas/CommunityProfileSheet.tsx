import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { MsIcon } from "@/components/icons";
import { updateCommunityProfile } from "@/lib/api";
import type { CommunityProfile } from "@/lib/api";
import { AVATARS, cordadaErrorMessage, nicknameProblem, NICKNAME_MAX } from "@/lib/cordadas";
import { CORDADAS_KEY } from "@/hooks/useCordadas";
import CommunityAvatar from "./CommunityAvatar";
import Sheet from "./Sheet";

/** Perfil de comunidade: apelido, avatar e aceitar convites. Nada de nome real, foto ou dado de saúde. */
export default function CommunityProfileSheet({ profile, onClose }: { profile: CommunityProfile; onClose: () => void }) {
  const qc = useQueryClient();
  const [nick, setNick] = useState(profile.nickname);
  const [avatar, setAvatar] = useState(profile.avatar_key);
  const [accepts, setAccepts] = useState(profile.accepts_invites);
  const [error, setError] = useState<string | null>(null);
  const problem = nicknameProblem(nick);
  const save = useMutation({
    mutationFn: () => updateCommunityProfile({ nickname: nick.trim(), avatarKey: avatar, acceptsInvites: accepts }),
    onSuccess: async () => { await qc.invalidateQueries({ queryKey: CORDADAS_KEY }); onClose(); },
    onError: (e) => setError(cordadaErrorMessage(e)),
  });
  return (
    <Sheet title="Seu perfil na cordada" onClose={onClose} testId="profile-sheet">
      <p className="text-sm text-muted-foreground -mt-2 mb-4">Só o apelido e o avatar aparecem para os colegas de cordada. Seu nome, fotos e dados de saúde nunca aparecem.</p>
      <label htmlFor="nick" className="text-[11px] tracking-[0.14em] text-muted-foreground font-semibold uppercase">Apelido</label>
      <input id="nick" value={nick} maxLength={NICKNAME_MAX} onChange={(e) => { setNick(e.target.value); setError(null); }}
        className="mt-1.5 w-full h-12 rounded-xl bg-canvas border border-foreground/10 px-4 text-foreground outline-none focus:border-brand" data-testid="nick-input" />
      {problem && nick !== profile.nickname && <p className="text-xs text-danger mt-1">{problem}</p>}
      <p className="text-[11px] tracking-[0.14em] text-muted-foreground font-semibold uppercase mt-4 mb-2">Avatar</p>
      <div className="grid grid-cols-4 gap-2" role="radiogroup" aria-label="Avatar">
        {AVATARS.map((a) => (
          <button key={a.key} type="button" role="radio" aria-checked={avatar === a.key} aria-label={a.label} onClick={() => setAvatar(a.key)}
            className={`rounded-2xl p-2 flex items-center justify-center border ${avatar === a.key ? "border-brand bg-brand/10" : "border-foreground/10"}`}><CommunityAvatar avatarKey={a.key} size={44} /></button>
        ))}
      </div>
      <button type="button" role="switch" aria-checked={accepts} onClick={() => setAccepts(!accepts)} data-testid="accepts-switch"
        className="mt-5 w-full rounded-2xl border border-foreground/10 p-4 flex items-center gap-3 text-left">
        <span className="flex-1"><span className="block text-sm font-semibold text-foreground">Aceitar convites de cordada</span>
          <span className="block text-xs text-muted-foreground">{accepts ? "Seu apelido e avatar aparecem na lista de quem pode ser convidado na sua clínica." : "Você não aparece na lista. Ainda pode entrar por um link ou código."}</span></span>
        <span className={`w-12 h-7 rounded-full p-0.5 transition-colors ${accepts ? "bg-done-fill" : "bg-foreground/15"}`}><span className={`block w-6 h-6 rounded-full bg-white transition-transform ${accepts ? "translate-x-5" : ""}`} /></span>
      </button>
      {error && <p role="alert" className="text-sm text-danger mt-3">{error}</p>}
      <button type="button" disabled={!!problem || save.isPending} onClick={() => save.mutate()} data-testid="profile-save"
        className="w-full h-14 rounded-full bg-action text-on-action font-semibold mt-5 disabled:opacity-50 flex items-center justify-center gap-2"><MsIcon name="check" size={20} />{save.isPending ? "Salvando…" : "Salvar"}</button>
    </Sheet>
  );
}
