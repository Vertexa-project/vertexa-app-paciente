import { useEffect, useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { deleteMural, markMuralRead, postMural, reactMural, reportMural } from "@/lib/api";
import type { MuralItem, MuralPage, MuralScope, ReactionKind, ReportReason } from "@/lib/api";
import { muralErrorMessage } from "@/lib/mural";
import { MURAL_UNREAD_KEY, muralFeedKey, useMuralFeed } from "@/hooks/useMural";
import MuralComposer from "./MuralComposer";
import MuralPostCard from "./MuralPostCard";

interface Props { scope: MuralScope; cordadaId?: string | null; canPost?: boolean; placeholder: string; emptyText: string; closedText?: string }
type Cache = { pages: MuralPage[]; pageParams: unknown[] };

/** Mural completo (cordada ou comunidade): caixa de mensagem, lista paginada, reagir, apagar a minha, denunciar. */
export default function MuralFeed({ scope, cordadaId = null, canPost = true, placeholder, emptyText, closedText }: Props) {
  const qc = useQueryClient();
  const key = muralFeedKey(scope, cordadaId);
  const feed = useMuralFeed(scope, cordadaId);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const read = useRef(false);

  // Abrir o mural conta como ler: zera o contador (uma vez por abertura, depois que a 1ª página chegou).
  useEffect(() => {
    if (!feed.isSuccess || read.current) return;
    read.current = true;
    markMuralRead(scope, cordadaId).then(() => qc.invalidateQueries({ queryKey: MURAL_UNREAD_KEY })).catch(() => { read.current = false; });
  }, [feed.isSuccess, scope, cordadaId, qc]);

  const patch = (fn: (i: MuralItem) => MuralItem | null) => qc.setQueryData<Cache>(key, (old) => old && { ...old, pages: old.pages.map((p) => ({ ...p, items: p.items.flatMap((i) => { const n = fn(i); return n ? [n] : []; }) })) });
  const onErr = (e: unknown) => { setError(muralErrorMessage(e)); setNote(null); void qc.invalidateQueries({ queryKey: key }); };

  const send = useMutation({ mutationFn: (text: string) => postMural(scope, cordadaId, text), onSuccess: async () => { setError(null); await qc.invalidateQueries({ queryKey: key }); }, onError: onErr });
  const react = useMutation({
    mutationFn: (v: { id: string; kind: ReactionKind }) => reactMural(v.id, v.kind),
    onSuccess: (r) => { setError(null); patch((i) => (i.id === r.post_id ? { ...i, reactions: r.reactions } : i)); }, onError: onErr,
  });
  const del = useMutation({ mutationFn: (id: string) => deleteMural(id), onSuccess: (_r, id) => { setError(null); setNote("Mensagem apagada."); patch((i) => (i.id === id ? null : i)); }, onError: onErr });
  const report = useMutation({
    mutationFn: (v: { id: string; reason: ReportReason }) => reportMural(v.id, v.reason),
    onSuccess: (_r, v) => { setError(null); setNote("Denúncia enviada. Você não vê mais essa mensagem e a equipe da clínica vai olhar."); patch((i) => (i.id === v.id ? null : i)); }, onError: onErr,
  });

  const items = feed.data?.pages.flatMap((p) => p.items) ?? [];
  const busy = react.isPending || del.isPending || report.isPending;
  return (
    <section className="flex flex-col gap-3" data-testid={`mural-${scope}`}>
      {canPost
        ? <MuralComposer placeholder={placeholder} busy={send.isPending} error={error} onSend={async (t) => { setNote(null); try { await send.mutateAsync(t); return true; } catch { return false; } }} />
        : <p className="text-xs text-muted-foreground" data-testid="mural-closed">{closedText ?? "O mural está só para leitura."}</p>}
      {!canPost && error && <p role="alert" className="text-xs text-danger">{error}</p>}
      {note && !error && <p role="status" className="text-xs text-done" data-testid="mural-note">{note}</p>}

      {feed.isLoading ? <div className="flex flex-col gap-2" data-testid="mural-loading"><div className="h-24 rounded-2xl bg-foreground/5 animate-pulse" /><div className="h-24 rounded-2xl bg-foreground/5 animate-pulse" /></div>
        : feed.isError && !feed.data ? <div className="text-center py-4"><p className="text-sm text-danger">Não foi possível carregar o mural.</p><button type="button" onClick={() => feed.refetch()} className="mt-2 text-sm text-action-text font-semibold">Tentar de novo</button></div>
        : items.length === 0 ? <p className="text-sm text-muted-foreground text-center py-6" data-testid="mural-empty">{emptyText}</p>
        : (
          <div className="flex flex-col gap-2.5" data-testid="mural-list">
            {items.map((i) => <MuralPostCard key={i.id} item={i} busy={busy} onReact={(kind) => { setError(null); react.mutate({ id: i.id, kind }); }} onDelete={() => { setError(null); del.mutate(i.id); }} onReport={(reason) => { setError(null); report.mutate({ id: i.id, reason }); }} />)}
            {feed.hasNextPage && <button type="button" disabled={feed.isFetchingNextPage} onClick={() => feed.fetchNextPage()} data-testid="mural-more" className="h-11 rounded-full border border-foreground/15 text-sm font-semibold text-foreground disabled:opacity-60">{feed.isFetchingNextPage ? "Carregando…" : "Ver mensagens mais antigas"}</button>}
          </div>
        )}
    </section>
  );
}
