import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { getMuralUnread, listMural } from "@/lib/api";
import type { MuralCursor, MuralPage, MuralScope } from "@/lib/api";

export const MURAL_UNREAD_KEY = ["mural", "unread"] as const;
export const muralFeedKey = (scope: MuralScope, cordadaId: string | null) => ["mural", "feed", scope, cordadaId] as const;

/** Mural paginado: mais novas primeiro; "ver mais" pede a página seguinte pelo cursor (created_at + id). */
export function useMuralFeed(scope: MuralScope, cordadaId: string | null) {
  return useInfiniteQuery<MuralPage, Error, { pages: MuralPage[]; pageParams: Array<MuralCursor | null> }, ReturnType<typeof muralFeedKey>, MuralCursor | null>({
    queryKey: muralFeedKey(scope, cordadaId),
    queryFn: ({ pageParam }) => listMural(scope, cordadaId, pageParam),
    initialPageParam: null,
    getNextPageParam: (last) => (last.has_more && last.next_before_at && last.next_before_id ? { at: last.next_before_at, id: last.next_before_id } : undefined),
    staleTime: 0, retry: 1, retryDelay: 250, refetchInterval: 45_000,
  });
}

/** Contador de novas mensagens (só dentro do app): comunidade e cada cordada. */
export function useMuralUnread(enabled = true) {
  return useQuery({ queryKey: MURAL_UNREAD_KEY, queryFn: () => getMuralUnread(), enabled, staleTime: 20_000, refetchInterval: 60_000, retry: 0 });
}
