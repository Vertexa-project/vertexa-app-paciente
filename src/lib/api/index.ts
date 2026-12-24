// Public surface of the data layer. Screens import from "@/lib/api", never from "@/lib/supabase".
export * from "./types";
export { getPatient, getMyPatientId } from "./patient";
export { countMyActiveProfessionalLinks } from "./professionalLinks";
export { getMyCareTeam } from "./careTeam";
export {
  getMyChannel,
  getChannelMessages,
  getMessagesByIds,
  listChannelProfessionals,
  sendPatientMessage,
  subscribeToChannelMessages,
} from "./chat";
export type {
  SendPatientMessageInput,
  SendPatientMessageResult,
  ChannelSubscriptionHandlers,
} from "./chat";
export { logActivityEvent, getActivityEventsSince, getWorkoutCompletionsSince } from "./events";
export type { LogActivityEventInput } from "./events";
export { getMuscleRecovery } from "./recovery";
export { getMyDeliveries, markDeliveryOpened, openDelivery, getMyReminders } from "./clinicDocs";
export { getMyNutritionPlan } from "./plan";
export type { MealView, NutritionPlanView, PlanTargets } from "./plan";
export { toggleMealDone, registerMealOption, getMealsDoneToday, getMealAdherenceToday } from "./meals";
export type { ToggleMealDoneInput, MealAdherence } from "./meals";
export { logActivitySession, getRecentActivitySessions, getActivitySessionsSince } from "./activities";
export type { LogActivitySessionInput, ActivitySessionRow } from "./activities";
export {
  getMySupplements,
  toggleSupplementTaken,
  getSupplementsTakenToday,
  getSupplementAdherenceToday,
  getSupplementIntakesWeek,
} from "./supplements";
export type { SupplementRow, ToggleSupplementTakenInput, SupplementAdherence } from "./supplements";
export { getLatestAdherenceState, getAdherenceHistory, getStreakSummary } from "./adherence";
export { getMyWeekPoints } from "./weekPoints";
export { isInRanking, joinRanking, leaveRanking, getClinicRanking } from "./ranking";
export { exportMyData, getMyDeletionRequest, requestAccountDeletion, cancelAccountDeletion } from "./account";
export {
  getAchievementsCatalog,
  getPatientAchievements,
  getAchievementsView,
} from "./achievements";
export type {
  AchievementDef,
  AchievementView,
  PatientAchievementRow,
  AchievementCategory,
} from "./achievements";
// WP-RLS2: recálculo server-side das métricas derivadas (o app dispara, não calcula/grava).
export { recomputeAdherence, recomputeAchievements } from "./metrics";
export {
  getMyNotifications,
  getUnreadCount,
  markAsRead,
  markAllNotificationsRead,
} from "./notifications";
export type { NotificationRow, NotificationType } from "./notifications";
export { getJourneyData } from "./journey";
export type { JourneyData } from "./journey";
export { getMyWorkoutPlan } from "./workouts";
export { recordWorkoutSession, getWorkoutProgress, saveWorkoutProgress, clearWorkoutProgress } from "./workoutRecord";
export { logWeight, getRecentWeightLogs, getWeightSeries, getWeightsInReview } from "./weight";
export type { LogWeightInput, WeightLogRow } from "./weight";
export { getRestDays, markRestDay, undoRestDay } from "./rest";
export { getMyClinicBrand } from "./clinicBrand";
export type { MyClinicBrand } from "./clinicBrand";
export { logSleep, getRecentSleep } from "./sleep";
export type { SleepLogRow, LogSleepInput } from "./sleep";
export { logHydration, getHydrationTodayLiters } from "./hydration";
export type { LogHydrationInput } from "./hydration";
export {
  uploadProgressPhoto,
  getLatestProgressPhoto,
  getRecentPoseShots,
  getMyProgressPhotos,
  validateProgressPhotoFile,
  ProgressPhotoValidationError,
  ALLOWED_PROGRESS_PHOTO_MIME,
  MAX_PROGRESS_PHOTO_BYTES,
} from "./photos";
export type { UploadProgressPhotoResult, ProgressPhotoRow, ProgressPhotoWithUrl } from "./photos";
export { getPendingSummary } from "./pending";
export { getExpeditionsHub, joinExpedition, getExpeditionToday, claimExpeditionDay, getCollectiveGoal } from "./expeditions";
export { getMyCordadas, getCordada, createCordada, listInvitablePatients, inviteToCordada, previewCordadaInvite, respondCordadaInvite, leaveCordada, holdRope, sendCordadaIncentive, updateCommunityProfile } from "./cordadas";
export type { MyCordadas, CordadaDetailData, CordadaMember, CordadaSummary, CordadaInviteItem, CommunityProfile, InvitablePerson, InvitePreview, MemberDay } from "./cordadas";
export { listMural, postMural, reactMural, deleteMural, reportMural, getMuralUnread, markMuralRead } from "./mural";
export type { MuralItem, MuralPage, MuralCursor, MuralUnread, MuralScope, MuralReaction, ReactionKind, ReportReason } from "./mural";
export { getMyAchievements, markAchievementsSeen } from "./expeditionAchievements";
export type { MyAchievements, AchievementRow } from "./expeditionAchievements";
export type { ExpeditionsHub, ExpeditionCatalogItem, ActiveExpedition, CompletedExpedition, ExpeditionToday, ExpeditionTask, ClaimResult, ClaimEvent, ExpeditionLevelInfo, CollectiveGoal } from "./expeditions";
export { logMobilitySession, getMyMobilityWeek, listMobilityExercises } from "./mobility";
export type { LogMobilityInput, LogMobilityResult, MobilityExerciseOption } from "./mobility";
export { getMyTrainingWeek, getMyMuscleMap, getMyNutritionSimulation } from "./trainingWeek";
