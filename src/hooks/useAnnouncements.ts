import { useInfiniteQuery } from "@tanstack/react-query";

import { ANNOUNCEMENTS_PAGE_SIZE, listAnnouncements, type AnnouncementsPage } from "@/lib/api/novidades";

export const ANNOUNCEMENTS_KEY = ["novidades", "clinica"] as const;

/** Avisos da clínica, paginados (offset): «Ver mais» pede a página seguinte. */
export function useAnnouncements() {
  return useInfiniteQuery<AnnouncementsPage, Error, { pages: AnnouncementsPage[]; pageParams: number[] }, typeof ANNOUNCEMENTS_KEY, number>({
    queryKey: ANNOUNCEMENTS_KEY,
    queryFn: ({ pageParam }) => listAnnouncements(pageParam),
    initialPageParam: 0,
    getNextPageParam: (last, all) => (last.hasMore ? all.length * ANNOUNCEMENTS_PAGE_SIZE : undefined),
    staleTime: 30_000, retry: 1, retryDelay: 250,
  });
}
