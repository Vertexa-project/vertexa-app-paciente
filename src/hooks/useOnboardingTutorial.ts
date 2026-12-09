import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { getMyTourSeenVersion, getMyTutorialVideo, markTourSeen } from "@/lib/api/onboardingTutorial";

const SEEN_KEY = ["onboardingTour", "patient", "seen"] as const;
const VIDEO_KEY = ["onboardingTutorial", "patient", "video"] as const;

export function useTourSeenVersion() {
  return useQuery({ queryKey: SEEN_KEY, queryFn: getMyTourSeenVersion, staleTime: 10 * 60_000, retry: false });
}

export function useTutorialVideo() {
  return useQuery({ queryKey: VIDEO_KEY, queryFn: getMyTutorialVideo, staleTime: 10 * 60_000, retry: false });
}

export function useMarkTourSeen() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: markTourSeen,
    onSuccess: (_d, version) => {
      qc.setQueryData(SEEN_KEY, (old: unknown) => Math.max(typeof old === "number" ? old : 0, version));
    },
  });
}
