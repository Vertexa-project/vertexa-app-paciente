import { PlanBlocks } from "@/components/workout/PlanBlocks";
import EffortPicker from "@/components/EffortPicker";
import EducatorNote from "@/components/EducatorNote";
import { useState, useEffect, useCallback, useRef, useContext } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Play, X, StickyNote, Video, Upload, Sparkles } from "lucide-react";
import { MsTimer as Clock, MsLocalFire as Flame, MsFitnessCenter as Dumbbell, MsCheckCircle as CheckCircle2, MsTimer as Timer, MsTrophy as Trophy, MsBolt as Zap, MsPhotoCamera as Camera, MsError as AlertCircle, MsVitalSigns as StretchHorizontal, MsArrowBack as ArrowLeft, MsChevronRight as ChevronRight, MsExpandMore as ChevronDown } from "@/components/icons";
import { useNavigate, useSearchParams } from "react-router-dom";
import { getDayColor, getWarmupForWorkout, getWarmupFocusLabel, type Workout, type WarmupExercise } from "@/data/workoutData";
import { useQuery } from "@tanstack/react-query";
import { getMyWorkoutPlan, recordWorkoutSession, getWorkoutProgress, saveWorkoutProgress, clearWorkoutProgress } from "@/lib/api";
import { tracker } from "@/lib/eventTracker";
import BottomNav from "@/components/BottomNav";
import WorkoutList from "@/components/WorkoutList";
import MobilityWeekCard from "@/components/MobilityWeekCard";
import TrainingWeekCard from "@/components/TrainingWeekCard";
import MuscleVolumeCard from "@/components/MuscleVolumeCard";
import { MsIcon } from "@/components/icons";
import ExerciseThumb from "@/components/ExerciseThumb";
import NoPrescriptionYet, { NO_WORKOUT_PLAN_TITLE, NO_WORKOUT_PLAN_MESSAGE } from "@/components/NoPrescriptionYet";
import ComingSoonLock, { ComingSoonBadge } from "@/components/ComingSoonLock";
import { warmupCountLabel } from "@/lib/workoutStats";
import { exerciseLine } from "@/lib/setPlan";
import { muscleLabel } from "@/lib/muscleVolume";
import { AuthContext } from "@/providers/auth-context";
import ExerciseSetsEditor from "@/components/workout/ExerciseSetsEditor";
import { isExerciseDone, jumpTarget, markExerciseDone, nextExerciseIndex } from "@/lib/workoutProgress";
import { clearSession, countDone, isFresh, loadSession, migrateSession, restorableSession, saveSession, type RestoredSession, type SavedScreen, type WorkoutSession } from "@/lib/workoutSession";
import {
  addExtraSet, adjustRest, alignSetLogs, buildRecordPayload, effectiveRest, entryError, fillRemainingWithPrescribed, newClientId, prescribedEntries,
  REST_STEP_SECONDS, sendWithRetry, setCountOf, trimNote, type ExerciseNotes, type RestAdjust, type SetEntry, type SetLogs, type WorkoutRecordPayload,
  formatWeight,
} from "@/lib/workoutRecord";
import { clearPending, loadPending, savePending } from "@/lib/pendingWorkoutRecord";
import { buildWorkoutShareData, saveWorkoutShare } from "@/lib/workoutShare";

/** Motivo do cadeado da análise por vídeo. Honesto: falta a análise de verdade, não é bug. */
const ANALYSIS_LOCK_REASON =
  "A avaliação do seu movimento ainda não está disponível. Nenhuma análise é gerada até que esteja.";

type Screen = "list" | "detail" | "warmup" | "warmup-done" | "execution" | "complete";

type AnalysisStatus = "idle" | "recording" | "uploading" | "analyzing" | "ready" | "error";

interface AnalysisResult {
  exerciseName: string;
  overallScore: number;
  status: "boa execução" | "atenção" | "precisa ajustar";
  summary: string;
  positives: string[];
  improvements: string[];
  recommendations: string[];
  corrections: { issue: string; fix: string; tag: string }[];
  finalNote: string;
}

/**
 * WP-APP-2 2.1 — DEVOLUTIVA PRÉ-ESCRITA, NÃO MAIS EXIBIDA.
 *
 * Este objeto é uma análise de execução inteira escrita à mão: nota 82, "boa amplitude",
 * "cotovelos desalinhados", "desça contando 2 a 3 segundos". Nada disso saía de vídeo nenhum
 * — `startCapture` esperava 5 segundos com um spinner e devolvia SEMPRE este texto, para
 * qualquer exercício. Era correção técnica não prescrita, com aparência de laudo.
 *
 * PRESERVADO de propósito (não apagar): serve de contrato/`AnalysisResult` de referência para
 * quando existir análise de verdade. O que mudou é que ele parou de alimentar a tela — o fluxo
 * de captura agora está atrás do cadeado "em breve". Os blocos de exibição (toast, badge
 * "Análise disponível" e a folha de resultado) continuam no arquivo, inteiros, dirigidos por
 * `analysisResult`/`analyzedExercises`: nenhum deles renderiza enquanto nada real preencher
 * esses estados.
 */
const mockAnalysisResults: Record<string, AnalysisResult> = {
  default: {
    exerciseName: "",
    overallScore: 82,
    status: "boa execução",
    summary: "Boa amplitude e ritmo consistente. Alguns ajustes na fase excêntrica podem melhorar seus resultados.",
    positives: [
      "Boa amplitude do movimento",
      "Ritmo consistente entre repetições",
      "Postura estável durante a série",
    ],
    improvements: [
      "Controlar melhor a fase de descida",
      "Manter cotovelos mais alinhados",
      "Reduzir leve balanço do tronco",
    ],
    recommendations: [
      "Mantenha o abdômen contraído durante todo o movimento",
      "Desça de forma mais controlada (2-3 segundos)",
      "Segure 1 segundo no pico da contração",
    ],
    corrections: [
      { issue: "Fase excêntrica rápida", fix: "Desça de forma controlada contando 2 a 3 segundos na descida. Sinta o músculo alongar durante todo o trajeto.", tag: "ritmo" },
      { issue: "Cotovelos desalinhados", fix: "Mantenha os cotovelos apontando para baixo e alinhados com os punhos. Evite abrir para os lados.", tag: "alinhamento" },
      { issue: "Balanço do tronco", fix: "Contraia o abdômen antes de iniciar a repetição e mantenha o core firme durante todo o movimento.", tag: "estabilidade" },
    ],
    finalNote: "Repita o exercício com foco em controle da descida e estabilidade do tronco. Se necessário, reduza a carga para manter a técnica.",
  },
};

function getAnalysisForExercise(name: string): AnalysisResult {
  const base = mockAnalysisResults.default;
  return { ...base, exerciseName: name };
}

export default function WorkoutGuide() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [screen, setScreen] = useState<Screen>("list");
  const [selectedWorkout, setSelectedWorkout] = useState<Workout | null>(null);

  // Execution state
  const [exerciseIndex, setExerciseIndex] = useState(0);
  const [showExerciseList, setShowExerciseList] = useState(false);
  const [setIndex, setSetIndex] = useState(0);
  const [completedSets, setCompletedSets] = useState<Record<string, boolean[]>>({});
  const [isResting, setIsResting] = useState(false);
  const [restTime, setRestTime] = useState(0);
  const [workoutStartTime, setWorkoutStartTime] = useState<number>(0);
  // Registro do treino feito (Quadro #3118): carga/repetições por série, descanso ajustado, notas e id da sessão.
  const [setLogs, setSetLogs] = useState<SetLogs>({});
  const [restAdjust, setRestAdjust] = useState<RestAdjust>({});
  const [notes, setNotes] = useState<ExerciseNotes>({});
  const [clientId, setClientId] = useState<string>("");
  const [entryErrorMsg, setEntryErrorMsg] = useState<string | null>(null);
  const [recordStatus, setRecordStatus] = useState<"idle" | "saving" | "saved" | "pending">("idle");
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  // Botões flutuantes (vídeo e chat) ficam acima do cartão de ação da execução; na tela final o chat some.
  const bottomBarRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const root = document.documentElement;
    if (screen === "complete") root.dataset.fab = "hide";
    else delete root.dataset.fab;
    const el = bottomBarRef.current;
    if (screen !== "execution" || !el) {
      root.style.removeProperty("--fab-lift");
      return () => { delete root.dataset.fab; };
    }
    const apply = () => root.style.setProperty("--fab-lift", `${Math.max(0, Math.ceil(el.getBoundingClientRect().height) + 12 - 88)}px`);
    apply();
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(apply) : null;
    ro?.observe(el);
    return () => { ro?.disconnect(); root.style.removeProperty("--fab-lift"); delete root.dataset.fab; };
  }, [screen, isResting]);
  // Treino com séries em andamento (Quadro #2573). Pode ser diferente do treino aberto na tela:
  // espiar outro treino não apaga o progresso; só começar outro treino ou concluir apaga.
  const [activeWorkoutId, setActiveWorkoutId] = useState<string | null>(null);
  const userId = useContext(AuthContext)?.session?.user.id ?? null;

  // AI Analysis state
  const [analysisStatus, setAnalysisStatus] = useState<AnalysisStatus>("idle");
  const [showCaptureSheet, setShowCaptureSheet] = useState(false);
  const [showResultSheet, setShowResultSheet] = useState(false);
  const [analysisResult, setAnalysisResult] = useState<AnalysisResult | null>(null);
  const [analysisToast, setAnalysisToast] = useState(false);
  const [analyzedExercises, setAnalyzedExercises] = useState<Set<string>>(new Set());

  // Warmup state
  const [warmupExercises, setWarmupExercises] = useState<WarmupExercise[]>([]);
  const [warmupIndex, setWarmupIndex] = useState(0);
  const [warmupCompleted, setWarmupCompleted] = useState(false);
  const [warmupTimer, setWarmupTimer] = useState(0);
  const warmupTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // WP-APP-2 2.1: SEM FALLBACK. Antes, plano ausente caía em `workoutSchedule` (mock) e a tela
  // exibia uma ficha inteira — exercícios, séries, repetições e CARGAS — que nenhum profissional
  // prescreveu. O mock continua em src/data/workoutData.ts (e segue servindo à resolução interna
  // de músculos e ao fallback de GIF por nome em lib/api/workouts.ts); só não alimenta mais a tela.
  //
  // TRÊS ESTADOS DISTINTOS da MESMA query, na ordem de precedência da renderização:
  //  · planLoading (isPending) -> skeleton. Nunca o estado vazio.
  //  · planError               -> erro + "tentar novamente". O retry do react-query é finito
  //                               (3 tentativas, default), então isto RESOLVE — sem spinner eterno.
  //  · resolveu com []         -> NoPrescriptionYet.
  const { data: realPlan, isPending: planLoading, isError: planError, refetch: refetchPlan } = useQuery({
    queryKey: ["workoutPlan"],
    queryFn: getMyWorkoutPlan,
  });
  const schedule = realPlan ?? [];
  const hasRealPlan = schedule.length > 0;
  const todayWorkout = schedule.find((w) => w.dayIndex === new Date().getDay());
  const todayId = todayWorkout?.id || schedule[0]?.id;

  useEffect(() => {
    tracker.track('training_plan_viewed');
  }, []);

  // Vindo da ficha da semana (aba Plano): abre direto o treino tocado, uma vez.
  const wantedId = searchParams.get("w");
  const openedFromLink = useRef(false);

  // Retomar o treino de onde o paciente parou (Quadro #2573): ao sair do app, ir a outra aba do
  // app ou atualizar a página, volta ao mesmo treino, exercício e série, com o que já marcou.
  const restoredRef = useRef(false);
  const hasSavedSession = useRef<boolean | null>(null);
  if (hasSavedSession.current === null) hasSavedSession.current = loadSession(userId) !== null;
  const [restored, setRestored] = useState(false);
  /** Quando o treino guardado neste aparelho foi salvo, lido ao abrir (0 = não havia). Serve para comparar com o do servidor. */
  const initialLocalSavedAt = useRef(0);

  /** Põe na tela uma sessão validada: "full" volta ao ponto (treino, tela, descanso); "active-only" só devolve o progresso (banner "Continuar"). */
  const applyRestored = (r: RestoredSession, mode: "full" | "active-only") => {
    const s = r.session;
    if (r.active) {
      setActiveWorkoutId(r.active.id);
      setCompletedSets(s.completedSets);
      setSetLogs(s.setLogs);
      setNotes(s.notes);
      setRestAdjust(s.restAdjust);
      setClientId(s.clientId);
      setExerciseIndex(s.exerciseIndex);
      setSetIndex(s.setIndex);
      setWorkoutStartTime(s.workoutStartTime);
    }
    if (mode === "active-only") return;
    if (r.view) {
      setSelectedWorkout(r.view);
      setWarmupCompleted(s.warmupCompleted);
      if (s.screen === "warmup" || s.screen === "warmup-done") {
        const list = getWarmupForWorkout(r.view);
        const idx = Math.min(s.warmupIndex, Math.max(0, list.length - 1));
        setWarmupExercises(list);
        setWarmupIndex(idx);
        setWarmupTimer(list[idx]?.durationSeconds || 30);
      }
      if (s.screen === "execution" && s.restEndsAt && s.restEndsAt > Date.now()) {
        setRestTime(Math.ceil((s.restEndsAt - Date.now()) / 1000));
        setIsResting(true);
      } else {
        setIsResting(false);
      }
    }
    setScreen(s.screen);
  };

  useEffect(() => {
    if (restoredRef.current || !realPlan) return;
    restoredRef.current = true;
    const localSession = loadSession(userId);
    initialLocalSavedAt.current = localSession?.savedAt ?? 0;
    const r = restorableSession(localSession, realPlan);
    if (r && (!wantedId || wantedId === r.view?.id || (!r.view && wantedId === r.active?.id))) {
      applyRestored(r, "full");
      if (wantedId) openedFromLink.current = true;
    } else if (r && r.active && wantedId) {
      // Abriu outro treino pela aba Plano: o progresso do treino em andamento continua guardado.
      applyRestored(r, "active-only");
    }
    setRestored(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [realPlan]);
  useEffect(() => {
    if (!wantedId || openedFromLink.current || !restored) return;
    const w = schedule.find((x) => x.id === wantedId);
    if (w) { openedFromLink.current = true; openDetail(w); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wantedId, realPlan, restored]);

  // Ponto do treino no servidor (Quadro #3119): em outro aparelho (ou sem o guardado aqui) o treino volta de onde parou.
  // Vale o mais recente entre este aparelho e o servidor.
  const screenRef = useRef(screen);
  screenRef.current = screen;
  const selectedRef = useRef(selectedWorkout);
  selectedRef.current = selectedWorkout;
  const planRef = useRef(realPlan);
  planRef.current = realPlan;
  const mountedRef = useRef(true);
  useEffect(() => {
    mountedRef.current = true;
    return () => { mountedRef.current = false; };
  }, []);
  const serverCheckedRef = useRef(false);
  useEffect(() => {
    if (!restored || !realPlan || serverCheckedRef.current) return;
    serverCheckedRef.current = true;
    getWorkoutProgress()
      .then((remote) => {
        const plan = planRef.current;
        if (!mountedRef.current || !remote || !plan) return;
        const parsed = migrateSession(remote.state);
        if (!parsed || !isFresh(parsed)) return;
        if (initialLocalSavedAt.current >= parsed.savedAt) return; // o deste aparelho é o mais recente
        const r = restorableSession(parsed, plan);
        if (!r) return;
        const idle = screenRef.current === "list" && !selectedRef.current;
        applyRestored(r, idle || initialLocalSavedAt.current > 0 ? "full" : "active-only");
      })
      .catch(() => undefined); // sem rede: segue com o que há neste aparelho
  }, [restored, realPlan]);
  // Guarda o ponto do treino no servidor: ~2 s depois da última mudança, e já ao sair da tela ou do app.
  const serverTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const serverPending = useRef<WorkoutSession | null>(null);
  const serverLastKey = useRef("");
  const finishedClients = useRef<Set<string>>(new Set());
  const serverKey = (snap: WorkoutSession) => JSON.stringify({ ...snap, savedAt: 0, restEndsAt: snap.restEndsAt ? 1 : 0 });
  const flushServer = useCallback((force = false) => {
    if (serverTimer.current) { clearTimeout(serverTimer.current); serverTimer.current = null; }
    const snap = serverPending.current;
    serverPending.current = null;
    if (!snap || !snap.workoutId || finishedClients.current.has(snap.clientId)) return;
    const key = serverKey(snap);
    if (!force && key === serverLastKey.current) return;
    serverLastKey.current = key;
    saveWorkoutProgress(snap.workoutId, snap).catch(() => { serverLastKey.current = ""; });
  }, []);
  const scheduleServer = (snap: WorkoutSession | null) => {
    if (!snap || !snap.workoutId || finishedClients.current.has(snap.clientId)) {
      if (serverTimer.current) { clearTimeout(serverTimer.current); serverTimer.current = null; }
      serverPending.current = null;
      return;
    }
    serverPending.current = snap;
    if (serverKey(snap) === serverLastKey.current) return; // só o relógio do descanso mudou
    if (serverTimer.current) clearTimeout(serverTimer.current);
    serverTimer.current = setTimeout(() => flushServer(), 2000);
  };
  useEffect(() => {
    const onHide = () => { if (document.visibilityState === "hidden") flushServer(true); };
    const onPageHide = () => flushServer(true);
    document.addEventListener("visibilitychange", onHide);
    window.addEventListener("pagehide", onPageHide);
    return () => {
      document.removeEventListener("visibilitychange", onHide);
      window.removeEventListener("pagehide", onPageHide);
      flushServer(true);
    };
  }, [flushServer]);

  // Guarda o ponto do treino a cada mudança (aparelho do paciente; vence em 12 h) e agenda o envio ao servidor.
  useEffect(() => {
    if (!restored) return;
    if (screen === "complete" || (!activeWorkoutId && !selectedWorkout)) {
      clearSession(userId);
      scheduleServer(null);
      return;
    }
    const now = Date.now();
    const snap: WorkoutSession = {
      v: 2,
      workoutId: activeWorkoutId,
      viewWorkoutId: selectedWorkout?.id ?? null,
      screen: screen as SavedScreen,
      exerciseIndex,
      setIndex,
      completedSets: activeWorkoutId ? completedSets : {},
      workoutStartTime: activeWorkoutId ? workoutStartTime : 0,
      warmupIndex,
      warmupCompleted,
      restEndsAt: isResting && restTime > 0 ? now + restTime * 1000 : null,
      savedAt: now,
      setLogs: activeWorkoutId ? setLogs : {},
      restAdjust: activeWorkoutId ? restAdjust : {},
      notes: activeWorkoutId ? notes : {},
      clientId: activeWorkoutId ? clientId : "",
    };
    saveSession(userId, snap);
    scheduleServer(activeWorkoutId && clientId ? snap : null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [restored, userId, screen, activeWorkoutId, selectedWorkout, exerciseIndex, setIndex, completedSets, setLogs, restAdjust, notes, clientId, workoutStartTime, warmupIndex, warmupCompleted, isResting, restTime]);

  // Treino concluído: grava no servidor carga e repetições feitas, notas e descanso, uma vez só (clientId), com novas tentativas.
  const inFlightRecords = useRef<Set<string>>(new Set());
  const sendRecord = useCallback((payload: WorkoutRecordPayload, fromComplete: boolean) => {
    if (inFlightRecords.current.has(payload.clientId)) return;
    inFlightRecords.current.add(payload.clientId);
    if (fromComplete && mountedRef.current) setRecordStatus("saving");
    sendWithRetry(() => recordWorkoutSession(payload))
      .then(() => {
        clearPending(userId);
        if (fromComplete && mountedRef.current) setRecordStatus("saved");
      })
      .catch((err: unknown) => {
        const code = (err as { code?: unknown } | null)?.code;
        if (typeof code === "string" && /^(22|23|42|P0)/.test(code)) clearPending(userId); // o servidor recusou o dado: repetir não adianta
        else if (fromComplete && mountedRef.current) setRecordStatus("pending");
      })
      .finally(() => { inFlightRecords.current.delete(payload.clientId); });
  }, [userId]);
  const submittedRef = useRef<string | null>(null);
  useEffect(() => {
    if (screen !== "complete" || !selectedWorkout || !clientId) return;
    if (submittedRef.current === clientId) return;
    submittedRef.current = clientId;
    finishedClients.current.add(clientId); // um envio atrasado do ponto não pode ressuscitar o treino concluído
    const payload = buildRecordPayload({ workout: selectedWorkout, completedSets, setLogs, notes, restAdjust, clientId, startedAtMs: workoutStartTime });
    savePending(userId, payload);
    sendRecord(payload, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [screen]);
  // Treino que ficou sem enviar (sem rede ao terminar): tenta de novo ao abrir a tela e quando a rede volta.
  useEffect(() => {
    const flush = () => {
      const p = loadPending(userId);
      if (p) sendRecord(p, p.clientId === submittedRef.current);
    };
    flush();
    window.addEventListener("online", flush);
    return () => window.removeEventListener("online", flush);
  }, [userId, sendRecord]);

  // Rest timer
  useEffect(() => {
    if (isResting && restTime > 0) {
      timerRef.current = setInterval(() => setRestTime((t) => Math.max(0, t - 1)), 1000);
    }
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [isResting, restTime]);
  // O descanso acabou sozinho: segue para a próxima série (antes ficava na série já feita).
  const advanceRef = useRef<() => void>(() => undefined);
  useEffect(() => {
    if (isResting && restTime <= 0) advanceRef.current();
  }, [isResting, restTime]);

  // Warmup timer
  useEffect(() => {
    if (screen === "warmup" && warmupTimer > 0) {
      warmupTimerRef.current = setInterval(() => {
        setWarmupTimer((t) => {
          if (t <= 1) {
            if (warmupTimerRef.current) clearInterval(warmupTimerRef.current);
            return 0;
          }
          return t - 1;
        });
      }, 1000);
    }
    return () => {
      if (warmupTimerRef.current) clearInterval(warmupTimerRef.current);
    };
  }, [screen, warmupTimer]);

  const currentExercise = selectedWorkout?.exercises[exerciseIndex];
  const nextExercise = selectedWorkout?.exercises[exerciseIndex + 1];
  /** Séries de cada exercício hoje: as do plano mais as extras do paciente. */
  const counts: Record<string, number> = {};
  selectedWorkout?.exercises.forEach((ex) => { counts[ex.id] = setCountOf(ex, setLogs); });
  const currentCount = currentExercise ? counts[currentExercise.id] ?? currentExercise.sets.length : 0;
  const totalSetsInWorkout = Object.values(counts).reduce((sum, n) => sum + n, 0);
  const completedSetsCount = Object.values(completedSets).reduce((sum, arr) => sum + arr.filter(Boolean).length, 0);
  const progressPercent = totalSetsInWorkout > 0 ? Math.min(100, (completedSetsCount / totalSetsInWorkout) * 100) : 0;

  const currentWarmup = warmupExercises[warmupIndex];
  const nextWarmup = warmupExercises[warmupIndex + 1];
  const warmupProgressPercent = warmupExercises.length > 0 ? ((warmupIndex) / warmupExercises.length) * 100 : 0;

  const openDetail = (workout: Workout) => {
    setSelectedWorkout(workout);
    setWarmupCompleted(false);
    setScreen("detail");
  };

  const startWarmup = () => {
    if (!selectedWorkout) return;
    const exercises = getWarmupForWorkout(selectedWorkout);
    setWarmupExercises(exercises);
    setWarmupIndex(0);
    setWarmupTimer(exercises[0]?.durationSeconds || 30);
    setScreen("warmup");
  };

  const advanceWarmup = () => {
    if (warmupTimerRef.current) clearInterval(warmupTimerRef.current);
    const nextIdx = warmupIndex + 1;
    if (nextIdx >= warmupExercises.length) {
      setWarmupCompleted(true);
      setScreen("warmup-done");
    } else {
      setWarmupIndex(nextIdx);
      setWarmupTimer(warmupExercises[nextIdx].durationSeconds);
    }
  };

  /** Treino aberto já tem séries em andamento: o botão principal vira "Continuar treino". */
  const inProgress = !!selectedWorkout && activeWorkoutId === selectedWorkout.id && workoutStartTime > 0;

  /** Volta ao treino em andamento: no ponto guardado, ou no exercício tocado na lista. */
  const resumeWorkout = (fromExercise?: number) => {
    if (!selectedWorkout) return;
    if (fromExercise !== undefined && fromExercise !== exerciseIndex) {
      setExerciseIndex(Math.min(Math.max(0, fromExercise), selectedWorkout.exercises.length - 1));
      setSetIndex(0);
      setIsResting(false);
    }
    setScreen("execution");
  };

  const startWorkout = (fromExercise = 0) => {
    if (!selectedWorkout || selectedWorkout.exercises.length === 0) return; // nada a executar (Quadro #2693)
    setActiveWorkoutId(selectedWorkout.id);
    const initial: Record<string, boolean[]> = {};
    selectedWorkout.exercises.forEach((ex) => {
      initial[ex.id] = ex.sets.map(() => false);
    });
    setCompletedSets(initial);
    setSetLogs(alignSetLogs(selectedWorkout, undefined));
    setNotes({});
    setRestAdjust({});
    setEntryErrorMsg(null);
    setRecordStatus("idle");
    setClientId(newClientId());
    setExerciseIndex(Math.min(Math.max(0, fromExercise), Math.max(0, selectedWorkout.exercises.length - 1)));
    setSetIndex(0);
    setIsResting(false);
    setWorkoutStartTime(Date.now());
    setScreen("execution");
    setAnalysisStatus("idle");
    setAnalysisResult(null);
    setAnalyzedExercises(new Set());
    tracker.track('workout_checked', { workoutId: selectedWorkout.id, action: 'started' });
  };

  /** Fechamento único do treino: tela de fim, treino deixa de estar em andamento e evento "concluído". */
  const finishWorkout = useCallback(() => {
    setTimeout(() => {
      setScreen("complete");
      setActiveWorkoutId(null);
      tracker.track('workout_checked', { workoutId: selectedWorkout?.id, action: 'completed' });
    }, 500);
  }, [selectedWorkout]);

  const stopRest = () => {
    setIsResting(false);
    setRestTime(0);
    if (timerRef.current) clearInterval(timerRef.current);
  };

  /** Vai à próxima série do exercício, ou ao primeiro do próximo exercício. */
  const goToNextSet = () => {
    if (!currentExercise) return;
    if (setIndex >= currentCount - 1) {
      setExerciseIndex((i) => i + 1);
      setSetIndex(0);
    } else {
      setSetIndex((i) => i + 1);
    }
  };

  const completeSet = useCallback(() => {
    if (!currentExercise) return;
    const exId = currentExercise.id;
    const err = entryError((setLogs[exId] ?? [])[setIndex]);
    if (err) { setEntryErrorMsg(err); return; } // carga ou repetições que não são número: o paciente corrige antes
    setEntryErrorMsg(null);
    setCompletedSets((prev) => {
      const arr = [...(prev[exId] || [])];
      arr[setIndex] = true;
      return { ...prev, [exId]: arr };
    });

    const isLastSet = setIndex >= currentCount - 1;
    const isLastExercise = exerciseIndex >= (selectedWorkout?.exercises.length || 0) - 1;
    const rest = effectiveRest(currentExercise, restAdjust);

    if (isLastSet && isLastExercise) {
      finishWorkout();
    } else if (rest <= 0) {
      goToNextSet(); // descanso zerado pelo paciente: segue direto
    } else {
      setRestTime(rest);
      setIsResting(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentExercise, setIndex, exerciseIndex, selectedWorkout, finishWorkout, setLogs, restAdjust, currentCount]);

  /** "Já fiz este exercício": marca as séries que faltam com o prescrito, sem descanso, e vai ao próximo (ou fecha o treino). */
  const markCurrentExerciseDone = () => {
    if (!currentExercise || !selectedWorkout) return;
    const ex = currentExercise;
    setSetLogs((prev) => ({ ...prev, [ex.id]: fillRemainingWithPrescribed(prev[ex.id] ?? prescribedEntries(ex), completedSets[ex.id] ?? [], ex) }));
    setCompletedSets((prev) => markExerciseDone(prev, ex.id, currentCount));
    setEntryErrorMsg(null);
    stopRest();
    const next = nextExerciseIndex(selectedWorkout, exerciseIndex);
    if (next === null) {
      finishWorkout();
    } else {
      setExerciseIndex(next);
      setSetIndex(0);
    }
  };

  /** Toque na Lista de exercícios: vai direto ao exercício, na primeira série não feita. Não marca os anteriores. */
  const goToExercise = (index: number) => {
    if (!selectedWorkout) return;
    const t = jumpTarget(selectedWorkout, completedSets, index, counts);
    stopRest();
    setEntryErrorMsg(null);
    setExerciseIndex(t.exerciseIndex);
    setSetIndex(t.setIndex);
    setShowExerciseList(false);
  };

  const advanceAfterRest = () => {
    if (!currentExercise || !selectedWorkout) return;
    stopRest();
    goToNextSet();
  };
  advanceRef.current = advanceAfterRest;

  /** Descanso do exercício nesta sessão: -15 s / +15 s valem para o contador e para as próximas séries do exercício. */
  const changeRest = (delta: number) => {
    if (!currentExercise) return;
    setRestAdjust((a) => adjustRest(a, currentExercise, delta));
    if (restTime + delta <= 0) advanceAfterRest();
    else setRestTime((t) => t + delta);
  };

  const changeEntry = (index: number, field: keyof SetEntry, value: string) => {
    if (!currentExercise) return;
    const id = currentExercise.id;
    setEntryErrorMsg(null);
    setSetLogs((prev) => {
      const arr = [...(prev[id] ?? prescribedEntries(currentExercise))];
      arr[index] = { ...arr[index], [field]: value };
      return { ...prev, [id]: arr };
    });
  };
  const addSet = () => {
    if (!currentExercise) return;
    const ex = currentExercise;
    setSetLogs((prev) => ({ ...prev, [ex.id]: addExtraSet(prev[ex.id] ?? prescribedEntries(ex), ex) }));
    setCompletedSets((prev) => ({ ...prev, [ex.id]: [...(prev[ex.id] ?? ex.sets.map(() => false)), false] }));
  };
  const changeNote = (value: string) => {
    if (!currentExercise) return;
    const id = currentExercise.id;
    setNotes((prev) => ({ ...prev, [id]: trimNote(value) }));
  };

  const finishAndReturn = () => {
    setScreen("list");
    setSelectedWorkout(null);
    setActiveWorkoutId(null);
    setWorkoutStartTime(0);
    setCompletedSets({});
    setSetLogs({});
    setNotes({});
    setRestAdjust({});
    setClientId("");
    setEntryErrorMsg(null);
    setExerciseIndex(0);
    setSetIndex(0);
    clearSession(userId);
    clearWorkoutProgress().catch(() => undefined);
  };

  const activeWorkout = activeWorkoutId ? schedule.find((w) => w.id === activeWorkoutId) ?? null : null;
  const activeTotalSets = activeWorkout?.exercises.reduce((n, ex) => n + ex.sets.length, 0) ?? 0;

  // ── AI Analysis ──
  // WP-APP-2 2.1: `startCapture` foi REMOVIDO. Ele não enviava nem analisava nada: fingia
  // "Enviando…" por 1,5s, "Analisando…" por mais 3,5s e devolvia `mockAnalysisResults.default`
  // — o mesmo laudo, para qualquer exercício, sem vídeo nenhum. Sem análise real, não há
  // análise a exibir. A folha de captura passou a mostrar o cadeado "em breve".

  // Treino feito em menos de 1 min (ex.: 'Já fiz' em tudo) mostra 1 min, não o tempo estimado do plano.
  const elapsedMinutes = workoutStartTime > 0 ? Math.max(1, Math.round((Date.now() - workoutStartTime) / 60000)) : 0;

  const hasAnalysis = currentExercise ? analyzedExercises.has(currentExercise.id) : false;

  // Treino guardado e ficha ainda carregando: mostra só "carregando", sem piscar a lista antes de
  // voltar ao exercício (Quadro #2573, D160).
  if (!restored && hasSavedSession.current && !planError) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center" data-testid="resume-loading">
        <p className="text-sm text-muted-foreground animate-pulse">Abrindo seu treino…</p>
      </div>
    );
  }

  // ── LIST SCREEN ──
  if (screen === "list") {
    return (
      <div className="min-h-screen bg-background pb-20">
        <div className="max-w-[430px] mx-auto px-5 pt-14">
          <div className="flex items-center gap-3 mb-6">
            <button onClick={() => navigate(-1)} className="w-10 h-10 rounded-full bg-card flex items-center justify-center">
              <ArrowLeft size={20} className="text-foreground" />
            </button>
            <div>
              <h1 className="text-xl font-display font-bold text-foreground">Meu Treino</h1>
              <p className="text-xs text-muted-foreground">Ficha definida pelo seu profissional</p>
            </div>
          </div>

          {planLoading ? (
            // CARREGANDO: ainda não sabemos se há ficha. Skeleton — afirmar "não prescrito"
            // agora seria trocar uma mentira por outra.
            <div className="flex flex-col gap-3">
              {[0, 1, 2].map((i) => <div key={i} className="h-[86px] rounded-2xl bg-card animate-pulse" />)}
            </div>
          ) : planError && !hasRealPlan ? (
            // FALHOU a leitura — diferente de "sem ficha". Retry explícito, sem inventar treino.
            <div className="bg-card rounded-2xl p-5 flex flex-col items-center gap-2 text-center border border-dashed border-danger/30">
              <p className="text-xs text-danger">Não foi possível carregar seu treino.</p>
              <button onClick={() => refetchPlan()} className="text-[11px] font-semibold text-primary">
                Tentar novamente
              </button>
            </div>
          ) : !hasRealPlan ? (
            // RESOLVEU e não há ficha: estado vazio honesto. Zero exercício, zero série, zero carga.
            <NoPrescriptionYet
              title={NO_WORKOUT_PLAN_TITLE}
              message={NO_WORKOUT_PLAN_MESSAGE}
              icon={Dumbbell}
            />
          ) : (
          <>
          {activeWorkout && workoutStartTime > 0 && (
            <button
              type="button"
              data-testid="resume-banner"
              onClick={() => { setSelectedWorkout(activeWorkout); setScreen("execution"); }}
              className="w-full mb-4 p-4 rounded-2xl bg-primary/10 border border-primary/30 text-left flex items-center gap-3"
            >
              <Play size={18} className="text-primary shrink-0" fill="currentColor" />
              <span className="flex-1 min-w-0">
                <span className="block text-sm font-bold text-foreground">Continuar o Treino {activeWorkout.letter}</span>
                <span className="block text-xs text-muted-foreground">
                  Exercício {exerciseIndex + 1} de {activeWorkout.exercises.length} · {countDone(completedSets)} de {activeTotalSets} séries feitas
                </span>
              </span>
              <ChevronRight size={18} className="text-primary shrink-0" aria-hidden />
            </button>
          )}
          <WorkoutList schedule={schedule} todayId={todayId} onOpen={openDetail} />
          </>
          )}
          <div className="mt-5"><TrainingWeekCard /></div>
          <div className="mt-3"><MobilityWeekCard /></div>
          <div className="mt-3"><MuscleVolumeCard /></div>
        </div>
        <BottomNav />
      </div>
    );
  }

  // ── DETAIL SCREEN ──
  if (screen === "detail" && selectedWorkout) {
    const warmupList = getWarmupForWorkout(selectedWorkout);
    const totalWarmupTime = warmupList.reduce((s, w) => s + w.durationSeconds, 0);

    return (
      <div className="min-h-screen bg-background pb-24">
        <div className="max-w-[430px] mx-auto px-5 pt-14">
          <button onClick={() => setScreen("list")} className="flex items-center gap-1 text-primary text-sm font-medium mb-4">
            <ArrowLeft size={16} /> Voltar
          </button>

          <h1 className="text-2xl font-display font-bold text-foreground mb-1">
            Treino {selectedWorkout.letter} — {selectedWorkout.name}
          </h1>

          <div className="flex items-center gap-5 mt-3 mb-5">
            {selectedWorkout.estimatedMinutes > 0 && (
              <div className="flex items-center gap-1.5" data-testid="detail-minutes">
                <Clock size={16} className="text-primary" />
                <span className="text-sm text-muted-foreground">~{selectedWorkout.estimatedMinutes} min</span>
              </div>
            )}
            {selectedWorkout.estimatedCalories > 0 && (
              <div className="flex items-center gap-1.5" data-testid="detail-kcal">
                <Flame size={16} className="text-primary" />
                <span className="text-sm text-muted-foreground">~{selectedWorkout.estimatedCalories} kcal</span>
              </div>
            )}
            {selectedWorkout.exercises.length > 0 && (
            <div className="flex items-center gap-1.5" data-testid="detail-exercises">
              <Dumbbell size={16} className="text-primary" />
              <span className="text-sm text-muted-foreground">{selectedWorkout.exercises.length} {selectedWorkout.exercises.length === 1 ? "exercício" : "exercícios"}</span>
            </div>
            )}
          </div>

          {selectedWorkout.exercises.length === 0 ? (
            /* Quadro #2693: dia sem exercício de série (só orientações, ou treino vazio): nunca botão de iniciar nem lista vazia */
            <div data-testid="detail-empty" className="rounded-2xl border border-border bg-card p-5 mb-6">
              <p className="text-sm font-semibold text-foreground">Nenhum exercício neste treino.</p>
              <p className="text-xs text-muted-foreground mt-1">Seu profissional ainda não adicionou os exercícios deste dia. Quando adicionar, eles aparecem aqui.</p>
            </div>
          ) : (
          <>
            {/* Stepper */}
            <div className="flex items-center gap-1.5 mb-6">
              <div className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[10px] font-bold ${
                warmupCompleted ? "bg-done-fill/15 text-done" : "bg-primary/15 text-primary"
              }`}>
                <span className="w-4 h-4 rounded-full bg-current/20 flex items-center justify-center text-[8px]">1</span>
                Preparação
              </div>
              <ChevronRight size={12} className="text-muted-foreground/40" />
              <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[10px] font-bold bg-muted text-muted-foreground">
                <span className="w-4 h-4 rounded-full bg-current/20 flex items-center justify-center text-[8px]">2</span>
                Treino
              </div>
              <ChevronRight size={12} className="text-muted-foreground/40" />
              <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[10px] font-bold bg-muted text-muted-foreground">
                <span className="w-4 h-4 rounded-full bg-current/20 flex items-center justify-center text-[8px]">3</span>
                Conclusão
              </div>
            </div>

            {/* Warmup block */}
            <div className={`rounded-2xl p-5 mb-5 border ${
              warmupCompleted
                ? "bg-done-fill/5 border-done/20"
                : "bg-primary/5 border-primary/20"
            }`}>
              {/* Recommendation badge */}
              {!warmupCompleted && (
                <div className="flex items-center gap-1.5 mb-3">
                  <span className="text-[9px] font-bold uppercase tracking-wider text-primary bg-primary/10 px-2 py-0.5 rounded-full">Recomendado</span>
                </div>
              )}

              <div className="flex items-center gap-2.5 mb-1.5">
                <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${warmupCompleted ? "bg-done-fill/15" : "bg-primary/15"}`}>
                  <StretchHorizontal size={16} className={warmupCompleted ? "text-done" : "text-primary"} />
                </div>
                <div>
                  <span className={`text-sm font-bold ${warmupCompleted ? "text-done" : "text-foreground"}`}>
                    {warmupCompleted ? "Preparação concluída ✓" : "Preparação corporal"}
                  </span>
                  {!warmupCompleted && (
                    <p className="text-[10px] text-primary font-medium">Foco em {getWarmupFocusLabel(selectedWorkout)}</p>
                  )}
                </div>
              </div>

              <p className="text-[11px] text-muted-foreground mb-4 leading-relaxed">
                {warmupCompleted
                  ? "Seu corpo está preparado. Siga para o treino principal com confiança."
                  : "Comece pelos exercícios de membros superiores, com foco na técnica e na amplitude do movimento."}
              </p>

              <div className="flex items-center gap-4 mb-4">
                <div className="flex items-center gap-1.5">
                  <Dumbbell size={12} className="text-muted-foreground" />
                  <span className="text-[10px] text-muted-foreground">{warmupCountLabel(warmupList.length)}</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <Clock size={12} className="text-muted-foreground" />
                  <span className="text-[10px] text-muted-foreground">~{Math.ceil(totalWarmupTime / 60)} min</span>
                </div>
              </div>

              {!warmupCompleted && (
                <motion.button
                  whileTap={{ scale: 0.97 }}
                  onClick={startWarmup}
                  className="w-full h-12 rounded-xl gradient-orange text-primary-foreground font-bold text-sm flex items-center justify-center gap-2 shadow-orange"
                >
                  <Play size={16} fill="currentColor" /> Começar preparação
                </motion.button>
              )}
            </div>

            {/* Main workout CTA */}
            {inProgress ? (
              <div className="mb-6">
                <motion.button
                  whileTap={{ scale: 0.97 }}
                  data-testid="resume-workout"
                  onClick={() => resumeWorkout()}
                  className="w-full h-14 rounded-2xl font-bold text-base flex items-center justify-center gap-2 gradient-orange text-primary-foreground shadow-orange"
                >
                  <Play size={20} fill="currentColor" /> Continuar treino
                </motion.button>
                <p className="text-xs text-muted-foreground text-center mt-2">
                  Você parou no exercício {exerciseIndex + 1} de {selectedWorkout.exercises.length} · {completedSetsCount} de {totalSetsInWorkout} séries feitas
                </p>
                <button type="button" onClick={() => startWorkout()} className="w-full min-h-[44px] mt-1 text-sm font-medium text-muted-foreground">
                  Recomeçar do início
                </button>
              </div>
            ) : (
            <motion.button
              whileTap={{ scale: 0.97 }}
              onClick={() => startWorkout()}
              className={`w-full h-14 rounded-2xl font-bold text-base mb-6 flex items-center justify-center gap-2 ${
                warmupCompleted
                  ? "gradient-orange text-primary-foreground shadow-orange"
                  : "bg-card border border-border text-muted-foreground"
              }`}
            >
              <Play size={20} fill="currentColor" /> {warmupCompleted ? "Iniciar treino principal" : "Pular para o treino"}
            </motion.button>
            )}

          </>
          )}

          {selectedWorkout.planNotes ? (
            <section data-testid="plan-notes" aria-label="Observação do treino" className="mb-5 rounded-xl bg-card p-3">
              <p className="text-[10px] font-bold uppercase tracking-wide text-primary">Observação do treino</p>
              <p className="whitespace-pre-line break-words text-sm text-foreground">{selectedWorkout.planNotes}</p>
            </section>
          ) : null}
          <PlanBlocks title="Aquecimento, cardio e mobilidade" blocks={selectedWorkout.blocks ?? []} testId="detail-blocks" />
          <PlanBlocks title="Na semana" blocks={selectedWorkout.weekBlocks ?? []} testId="detail-week-blocks" />

          {selectedWorkout.exercises.length > 0 ? (
          <div className="border-t border-border pt-5">
            <h2 className="text-lg font-bold text-foreground mb-4">Exercícios</h2>
            <div className="flex flex-col gap-3">
              {selectedWorkout.exercises.map((ex, i) => (
                <button
                  type="button"
                  key={ex.id}
                  data-testid={`open-exercise-${i}`}
                  aria-label={`Abrir o exercício ${ex.name}`}
                  onClick={() => (inProgress ? resumeWorkout(i) : startWorkout(i))}
                  className="bg-card rounded-xl p-3 flex items-center gap-3 w-full text-left"
                >
                  <div className="w-16 h-16 rounded-lg bg-white overflow-hidden flex-shrink-0">
                    <ExerciseThumb src={ex.gifUrl} alt={ex.name} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-foreground truncate">{ex.name}</p>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      {exerciseLine(ex)}
                    </p>
                  </div>
                  <ChevronRight size={18} className="text-muted-foreground flex-shrink-0" aria-hidden />
                </button>
              ))}
            </div>
          </div>
          ) : null}
        </div>
      </div>
    );
  }

  // ── WARMUP SCREEN ──
  if (screen === "warmup" && currentWarmup) {
    return (
      <div className="min-h-screen bg-background flex flex-col">
        <div className="max-w-[430px] w-full mx-auto px-5 pt-12 pb-2">
          <div className="flex items-center justify-between mb-2">
            <button onClick={() => { setScreen("detail"); if (warmupTimerRef.current) clearInterval(warmupTimerRef.current); }} className="w-9 h-9 rounded-full bg-card flex items-center justify-center">
              <X size={18} className="text-foreground" />
            </button>
            <div className="flex items-center gap-2">
              <span className="text-[9px] font-bold uppercase tracking-wider text-primary bg-primary/10 px-2.5 py-1 rounded-full">Preparação</span>
              {selectedWorkout && (
                <span className="text-[10px] text-muted-foreground">{getWarmupFocusLabel(selectedWorkout)}</span>
              )}
            </div>
          </div>
          {/* Progress bar */}
          <div className="w-full h-1.5 rounded-full bg-card overflow-hidden mb-4">
            <motion.div
              className="h-full bg-primary rounded-full"
              initial={{ width: 0 }}
              animate={{ width: `${warmupProgressPercent}%` }}
              transition={{ duration: 0.4 }}
            />
          </div>
          <div className="flex items-center justify-between mb-4">
            <p className="text-[10px] text-muted-foreground">
              {warmupIndex + 1} de {warmupExercises.length} · Treino de membros superiores
            </p>
            <p className="text-[10px] text-primary font-semibold">
              Exercícios
            </p>
          </div>
        </div>

        <div className="flex-1 max-w-[430px] w-full mx-auto px-5 overflow-y-auto pb-4">
          {/* GIF */}
          <div className="w-full aspect-square max-h-[260px] rounded-2xl bg-muted overflow-hidden mb-5">
            <img
              src={currentWarmup.gifUrl}
              alt={currentWarmup.name}
              className="w-full h-full object-contain"
              onError={(e) => { e.currentTarget.style.visibility = "hidden"; }}
            />
          </div>

          <h2 className="text-lg font-bold text-foreground mb-1">{currentWarmup.name}</h2>
          <div className="flex items-center gap-2 mb-4">
            <span className="text-[10px] font-medium text-primary bg-primary/10 px-2 py-0.5 rounded-full">{currentWarmup.focusArea}</span>
          </div>

          <div className="bg-card rounded-xl p-4 mb-4 border border-border/50">
            <p className="text-[10px] text-primary font-semibold uppercase tracking-wider mb-1.5">Como fazer</p>
            <p className="text-sm text-foreground leading-relaxed">{currentWarmup.instruction}</p>
          </div>

          <div className="flex items-center gap-4 mb-4">
            {currentWarmup.reps && (
              <div className="bg-card rounded-xl px-4 py-3 text-center">
                <p className="text-lg font-bold text-foreground">{currentWarmup.reps}</p>
                <p className="text-[10px] text-muted-foreground">repetições</p>
              </div>
            )}
            <div className="bg-card rounded-xl px-4 py-3 text-center flex-1">
              <p className="text-lg font-bold text-foreground tabular-nums">
                {String(Math.floor(warmupTimer / 60)).padStart(2, "0")}:{String(warmupTimer % 60).padStart(2, "0")}
              </p>
              <p className="text-[10px] text-muted-foreground">duração</p>
            </div>
          </div>

          {/* Next warmup preview */}
          {nextWarmup && (
            <div className="mt-2">
              <p className="text-xs text-muted-foreground font-medium mb-2">Próximo</p>
              <div className="bg-card rounded-xl p-3 flex items-center gap-3">
                <div className="w-12 h-12 rounded-lg bg-muted overflow-hidden flex-shrink-0">
                  <img
                    src={nextWarmup.gifUrl}
                    alt={nextWarmup.name}
                    className="w-full h-full object-contain"
                    loading="lazy"
                    onError={(e) => { e.currentTarget.style.visibility = "hidden"; }}
                  />
                </div>
                <div>
                  <p className="text-sm font-semibold text-foreground">{nextWarmup.name}</p>
                  <p className="text-xs text-muted-foreground">{nextWarmup.focusArea}</p>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Bottom CTA */}
        <div className="max-w-[430px] w-full mx-auto px-5 pb-6">
          <motion.button
            whileTap={{ scale: 0.97 }}
            onClick={advanceWarmup}
            className="w-full h-14 rounded-2xl gradient-orange text-primary-foreground font-bold text-base shadow-orange flex items-center justify-center gap-2"
          >
            <CheckCircle2 size={18} /> {warmupIndex >= warmupExercises.length - 1 ? "Concluir treino" : "Próximo"}
          </motion.button>
        </div>
      </div>
    );
  }

  // ── WARMUP DONE SCREEN ──
  if (screen === "warmup-done" && selectedWorkout) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center overflow-x-hidden">
        <motion.div
          initial={{ scale: 0.8, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ type: "spring", damping: 15 }}
          className="max-w-[430px] w-full mx-auto px-6 text-center"
        >
          <motion.div
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            transition={{ delay: 0.2, type: "spring", damping: 12 }}
            className="w-20 h-20 rounded-full bg-done-fill/15 mx-auto flex items-center justify-center mb-6"
          >
            <CheckCircle2 size={36} className="text-done" />
          </motion.div>

          <h1 className="text-xl font-display font-bold text-foreground mb-2">Preparação concluída!</h1>
          <p className="text-sm text-muted-foreground mb-3">
            Membros superiores concluídos. Você está pronto para o treino principal.
          </p>

          {/* Summary stats */}
          <div className="flex items-center justify-center gap-6 mb-8">
            <div className="text-center">
              <p className="text-lg font-display font-bold text-primary">{warmupExercises.length}</p>
              <p className="text-[10px] text-muted-foreground">exercícios</p>
            </div>
            <div className="w-px h-8 bg-border" />
            <div className="text-center">
              <p className="text-lg font-display font-bold text-primary">~{Math.ceil(warmupExercises.reduce((s, w) => s + w.durationSeconds, 0) / 60)}</p>
              <p className="text-[10px] text-muted-foreground">{Math.ceil(warmupExercises.reduce((s, w) => s + w.durationSeconds, 0) / 60) === 1 ? "minuto" : "minutos"}</p>
            </div>
            <div className="w-px h-8 bg-border" />
            <div className="text-center">
              <p className="text-lg font-display font-bold text-done">✓</p>
              <p className="text-[10px] text-muted-foreground">{getWarmupFocusLabel(selectedWorkout)}</p>
            </div>
          </div>

          <p className="text-[11px] text-muted-foreground mb-6 px-4 leading-relaxed">
            Boa! A preparação melhora a qualidade da execução e reduz o risco de lesões.
          </p>

          <button
            onClick={() => navigate("/mobility?context=aquecimento")}
            className="w-full mb-3 py-3 rounded-xl border border-border bg-card text-sm font-semibold text-foreground flex items-center justify-center gap-2"
          >
            <MsIcon name="self_improvement" size={18} className="text-primary" />
            Registrar mobilidade do aquecimento
          </button>

          <motion.button
            whileTap={{ scale: 0.97 }}
            onClick={() => {
              setWarmupCompleted(true);
              setScreen("detail");
            }}
            className="w-full h-14 rounded-2xl gradient-orange text-primary-foreground font-bold text-base shadow-orange flex items-center justify-center gap-2"
          >
            <Play size={20} fill="currentColor" /> Seguir para o treino principal
          </motion.button>
        </motion.div>
      </div>
    );
  }

  // ── EXECUTION SCREEN ──
  if (screen === "execution" && selectedWorkout && currentExercise) {
    const exSets = completedSets[currentExercise.id] || [];
    const currentSetData = currentExercise.sets[setIndex];

    return (
      <div className="min-h-screen bg-background flex flex-col relative">
        {/* Header */}
        <div className="max-w-[430px] w-full mx-auto px-5 pt-12 pb-2">
          <div className="flex items-center justify-between mb-2">
            <button onClick={() => { setScreen("detail"); setIsResting(false); if (timerRef.current) clearInterval(timerRef.current); }} className="w-9 h-9 rounded-full bg-card flex items-center justify-center">
              <X size={18} className="text-foreground" />
            </button>
            <div className="flex items-center gap-1" role="tablist" aria-label="Visão do treino">
              <button type="button" role="tab" aria-selected={!showExerciseList} onClick={() => setShowExerciseList(false)} className={`min-h-[36px] px-2 text-xs font-medium ${!showExerciseList ? "text-primary" : "text-muted-foreground"}`}>Estatísticas</button>
              <button type="button" role="tab" aria-selected={showExerciseList} onClick={() => setShowExerciseList(true)} className={`min-h-[36px] px-2 text-xs font-medium ${showExerciseList ? "text-primary" : "text-muted-foreground"}`}>Lista de exercícios</button>
            </div>
          </div>

          {/* Progress bar */}
          <div className="w-full h-1.5 rounded-full bg-card overflow-hidden mb-4">
            <motion.div
              className="h-full gradient-orange rounded-full"
              initial={{ width: 0 }}
              animate={{ width: `${progressPercent}%` }}
              transition={{ duration: 0.4 }}
            />
          </div>
        </div>

        {showExerciseList && selectedWorkout ? (
        <div className="flex-1 max-w-[430px] w-full mx-auto px-5 overflow-y-auto pb-4">
          <ol className="space-y-2" aria-label="Exercícios do treino">
            {selectedWorkout.exercises.map((ex, i) => (
              <li key={ex.id}>
                <button
                  type="button"
                  data-testid={`goto-exercise-${i}`}
                  onClick={() => goToExercise(i)}
                  aria-current={i === exerciseIndex ? "step" : undefined}
                  className={`w-full min-h-[44px] text-left bg-card rounded-xl p-3 flex items-center gap-3 ${i === exerciseIndex ? "ring-2 ring-primary" : ""} ${i < exerciseIndex ? "opacity-60" : ""}`}
                >
                  <div className="w-12 h-12 rounded-lg bg-white overflow-hidden flex-shrink-0">
                    <ExerciseThumb key={ex.id} src={ex.gifUrl} alt={ex.name} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-foreground">{i + 1}. {ex.name}</p>
                    <p className="text-xs text-muted-foreground">{ex.setPlan ? exerciseLine(ex) : `${ex.sets.length} séries`} • {ex.muscleGroups.map(muscleLabel).join(", ")}</p>
                  </div>
                  {isExerciseDone(completedSets, ex.id, counts[ex.id] ?? ex.sets.length) && (
                    <span className="flex-shrink-0 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-primary/15 text-[11px] font-medium text-primary">
                      <CheckCircle2 size={12} /> Feito
                    </span>
                  )}
                </button>
              </li>
            ))}
          </ol>
        </div>
        ) : (
        <div className="flex-1 max-w-[430px] w-full mx-auto px-5 overflow-y-auto pb-28" data-testid="exercise-scroll">
          {/* pb-28: o fim da lista (Adicionar série/Anotar) rola acima do botão flutuante do chat */}
          {/* Exercise info */}
          <div className="flex items-start gap-3 mb-5">
            <div className="w-20 h-20 rounded-xl bg-white overflow-hidden flex-shrink-0">
              <ExerciseThumb key={currentExercise.id} src={currentExercise.gifUrl} alt={currentExercise.name} lazy={false} />
            </div>
            <div className="flex-1">
              <h2 className="text-lg font-bold text-foreground">{currentExercise.name}</h2>
              <p className="text-xs text-muted-foreground mt-0.5">{currentExercise.muscleGroups.map(muscleLabel).join(", ")}</p>
              {/* Analysis badge */}
              {hasAnalysis && (
                <button
                  onClick={() => setShowResultSheet(true)}
                  className="mt-1.5 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-primary/15 border border-primary/25"
                >
                  <Sparkles size={10} className="text-primary" />
                  <span className="text-[10px] font-medium text-primary">Análise disponível</span>
                </button>
              )}
            </div>
          </div>

          {/* Notes */}
          {currentExercise.notes && (
            <div className="flex gap-2 mb-5">
              <span className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-card text-xs text-muted-foreground">
                <StickyNote size={12} /> {currentExercise.notes}
              </span>
            </div>
          )}

          {/* Uploading / Analyzing inline status */}
          <AnimatePresence>
            {(analysisStatus === "uploading" || analysisStatus === "analyzing") && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                exit={{ opacity: 0, height: 0 }}
                className="mb-4"
              >
                <div className="flex items-center gap-3 px-4 py-3 rounded-xl bg-primary/10 border border-primary/20">
                  <motion.div
                    animate={{ rotate: 360 }}
                    transition={{ repeat: Infinity, duration: 1.5, ease: "linear" }}
                  >
                    <Sparkles size={16} className="text-primary" />
                  </motion.div>
                  <div className="flex-1">
                    <p className="text-xs font-semibold text-primary">
                      {analysisStatus === "uploading" ? "Enviando sua execução…" : "Analisando seu movimento…"}
                    </p>
                    <p className="text-[10px] text-muted-foreground">Continue o treino normalmente</p>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {currentExercise.setPlan || currentExercise.rir ? (
            <p data-testid="exec-set-plan" className="mb-3 text-xs font-medium text-muted-foreground">{exerciseLine(currentExercise)}</p>
          ) : null}
          {/* Séries: carga e repetições FEITAS (já com o prescrito), série extra e anotação (Quadro #3118) */}
          <ExerciseSetsEditor
            key={currentExercise.id}
            exercise={currentExercise}
            entries={setLogs[currentExercise.id] ?? prescribedEntries(currentExercise)}
            done={exSets}
            setIndex={setIndex}
            isResting={isResting}
            error={entryErrorMsg}
            note={notes[currentExercise.id] ?? ""}
            onEntry={changeEntry}
            onAddSet={addSet}
            onNote={changeNote}
          />

          {/* Next exercise preview */}
          {nextExercise && (
            <div className="mt-2">
              <p className="text-xs text-muted-foreground font-medium mb-2">Próximo exercício</p>
              {/* Toque vai direto ao próximo exercício, sem passar série por série (Quadro #3120). */}
              <button
                type="button"
                data-testid="go-next-exercise"
                onClick={() => goToExercise(exerciseIndex + 1)}
                aria-label={`Ir para o próximo exercício: ${nextExercise.name}`}
                className="w-full text-left bg-card rounded-xl p-3 flex items-center gap-3 active:scale-[0.99] transition-transform"
              >
                <div className="w-14 h-14 rounded-lg bg-white overflow-hidden flex-shrink-0">
                  <ExerciseThumb key={nextExercise.id} src={nextExercise.gifUrl} alt={nextExercise.name} />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-foreground">{nextExercise.name}</p>
                  <p className="text-xs text-muted-foreground">{exerciseLine(nextExercise)}</p>
                  <p className="text-xs font-semibold text-primary mt-0.5">Ir para este exercício</p>
                </div>
                <ChevronRight size={18} className="text-muted-foreground flex-shrink-0" />
              </button>
            </div>
          )}
        </div>
        )}

        {/* ── FAB: Analyze execution ── */}
        <motion.button
          whileTap={{ scale: 0.9 }}
          onClick={() => {
            setShowCaptureSheet(true);
          }}
          className="fixed right-5 z-40 w-12 h-12 rounded-full bg-primary shadow-lg shadow-primary/30 flex items-center justify-center"
          style={{ maxWidth: 430, bottom: "calc(140px + var(--fab-lift, 0px))" }}
        >
          <Video size={20} className="text-primary-foreground" />
        </motion.button>

        {/* ── Analysis Toast ── */}
        <AnimatePresence>
          {analysisToast && (
            <motion.button
              initial={{ y: -60, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: -60, opacity: 0 }}
              onClick={() => { setAnalysisToast(false); setShowResultSheet(true); }}
              className="fixed top-14 left-1/2 -translate-x-1/2 z-50 flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-card border border-primary/30 shadow-2xl"
            >
              <Sparkles size={14} className="text-primary" />
              <span className="text-xs font-semibold text-foreground">Sua análise está pronta</span>
              <ChevronDown size={12} className="text-muted-foreground" />
            </motion.button>
          )}
        </AnimatePresence>

        {/* ── Capture Sheet ── */}
        <AnimatePresence>
          {showCaptureSheet && (
            <>
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={() => setShowCaptureSheet(false)}
                className="fixed inset-0 z-50 bg-black/60"
              />
              <motion.div
                initial={{ y: "100%" }}
                animate={{ y: 0 }}
                exit={{ y: "100%" }}
                transition={{ type: "spring", damping: 28, stiffness: 300 }}
                className="fixed bottom-0 left-0 right-0 z-50 bg-card rounded-t-3xl px-6 pt-5 pb-8 max-w-[430px] mx-auto"
              >
                <div className="w-10 h-1 rounded-full bg-muted-foreground/20 mx-auto mb-5" />
                <div className="flex items-center gap-3 mb-1">
                  <Sparkles size={18} className="text-primary" />
                  <h3 className="text-base font-bold text-foreground">Analisar execução</h3>
                </div>

                {/* WP-APP-2 2.1: cadeado no lugar do fluxo falso. Os dois botões continuam
                    visíveis (a funcionalidade é real no produto) mas DESABILITADOS — clicar
                    não pode mais produzir laudo que ninguém escreveu. */}
                <div className="mt-4 mb-5">
                  <ComingSoonLock
                    title="Análise de execução por vídeo"
                    reason={ANALYSIS_LOCK_REASON}
                    icon={Sparkles}
                  />
                </div>

                <div className="flex flex-col gap-3">
                  <button
                    disabled
                    aria-disabled
                    aria-label="Gravar agora — em breve"
                    className="w-full h-14 rounded-2xl bg-primary/10 border border-primary/20 flex items-center justify-center gap-3 opacity-50 cursor-not-allowed"
                  >
                    <Camera size={20} className="text-primary" />
                    <span className="text-sm font-semibold text-primary">Gravar agora</span>
                    <ComingSoonBadge />
                  </button>
                  <button
                    disabled
                    aria-disabled
                    aria-label="Enviar da galeria — em breve"
                    className="w-full h-14 rounded-2xl bg-card border border-border flex items-center justify-center gap-3 opacity-50 cursor-not-allowed"
                  >
                    <Upload size={20} className="text-muted-foreground" />
                    <span className="text-sm font-semibold text-foreground">Enviar da galeria</span>
                    <ComingSoonBadge />
                  </button>
                </div>

                <button
                  onClick={() => setShowCaptureSheet(false)}
                  className="w-full mt-4 text-center text-xs text-muted-foreground py-2"
                >
                  Fechar
                </button>
              </motion.div>
            </>
          )}
        </AnimatePresence>

        {/* ── Result Sheet ── */}
        <AnimatePresence>
          {showResultSheet && analysisResult && (
            <>
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={() => setShowResultSheet(false)}
                className="fixed inset-0 z-50 bg-black/60"
              />
              <motion.div
                initial={{ y: "100%" }}
                animate={{ y: 0 }}
                exit={{ y: "100%" }}
                transition={{ type: "spring", damping: 28, stiffness: 300 }}
                className="fixed bottom-0 left-0 right-0 z-50 bg-card rounded-t-3xl max-w-[430px] mx-auto max-h-[85vh] overflow-y-auto"
              >
                <div className="sticky top-0 bg-card px-6 pt-5 pb-3 z-10">
                  <div className="w-10 h-1 rounded-full bg-muted-foreground/20 mx-auto mb-4" />
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="text-base font-bold text-foreground">Análise da execução</h3>
                      <p className="text-xs text-muted-foreground">{analysisResult.exerciseName}</p>
                    </div>
                    <div className={`px-3 py-1 rounded-full text-[10px] font-bold ${
                      analysisResult.status === "boa execução"
                        ? "bg-done-fill/15 text-done"
                        : analysisResult.status === "atenção"
                          ? "bg-diet-fill/15 text-diet"
                          : "bg-danger/15 text-danger"
                    }`}>
                      {analysisResult.status}
                    </div>
                  </div>
                </div>

                <div className="px-6 pb-8">
                  {/* Score block */}
                  <div className="flex items-center gap-4 p-4 rounded-2xl bg-gradient-to-r from-primary/8 to-transparent border border-primary/10 mb-5 mt-2">
                    <div className="relative w-14 h-14 shrink-0">
                      <svg viewBox="0 0 36 36" className="w-full h-full -rotate-90">
                        <circle cx="18" cy="18" r="15" fill="none" stroke="hsl(var(--muted))" strokeWidth="3" />
                        <circle
                          cx="18" cy="18" r="15" fill="none"
                          stroke="hsl(var(--primary))"
                          strokeWidth="3"
                          strokeDasharray={`${analysisResult.overallScore * 0.94} 100`}
                          strokeLinecap="round"
                        />
                      </svg>
                      <span className="absolute inset-0 flex items-center justify-center text-base font-bold text-foreground">
                        {analysisResult.overallScore}
                      </span>
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-semibold text-foreground mb-0.5">Precisão da execução</p>
                      <p className="text-[11px] text-muted-foreground leading-relaxed">{analysisResult.summary}</p>
                    </div>
                  </div>

                  {/* Positives */}
                  <div className="mb-4">
                    <div className="flex items-center gap-2 mb-2.5">
                      <CheckCircle2 size={14} className="text-done" />
                      <p className="text-xs font-bold text-done">Pontos positivos</p>
                    </div>
                    <div className="flex flex-col gap-1.5">
                      {analysisResult.positives.map((p, i) => (
                        <div key={i} className="flex items-start gap-2 px-3 py-2 rounded-lg bg-done-fill/5">
                          <span className="text-done text-[10px] mt-0.5 shrink-0">✓</span>
                          <span className="text-xs text-foreground">{p}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Improvements */}
                  <div className="mb-4">
                    <div className="flex items-center gap-2 mb-2.5">
                      <AlertCircle size={14} className="text-diet" />
                      <p className="text-xs font-bold text-diet">Pontos a melhorar</p>
                    </div>
                    <div className="flex flex-col gap-1.5">
                      {analysisResult.improvements.map((item, i) => (
                        <div key={i} className="flex items-start gap-2 px-3 py-2 rounded-lg bg-diet-fill/5">
                          <span className="text-diet text-[10px] mt-0.5 shrink-0">!</span>
                          <span className="text-xs text-foreground">{item}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* How to correct — main new block */}
                  <div className="mb-5">
                    <div className="flex items-center gap-2 mb-2.5">
                      <Zap size={14} className="text-primary" />
                      <p className="text-xs font-bold text-primary">Como corrigir</p>
                    </div>
                    <div className="flex flex-col gap-2">
                      {analysisResult.corrections.map((c, i) => (
                        <div key={i} className="p-3 rounded-xl bg-primary/5 border border-primary/10">
                          <div className="flex items-center gap-2 mb-1.5">
                            <span className="text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded bg-primary/10 text-primary">{c.tag}</span>
                            <span className="text-[11px] font-semibold text-foreground">{c.issue}</span>
                          </div>
                          <p className="text-[11px] text-muted-foreground leading-relaxed">{c.fix}</p>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Final recommendation */}
                  <div className="mb-6 p-4 rounded-xl bg-gradient-to-r from-card to-secondary border border-border">
                    <div className="flex items-start gap-3">
                      <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center shrink-0 mt-0.5">
                        <Sparkles size={14} className="text-primary" />
                      </div>
                      <div>
                        <p className="text-[11px] font-semibold text-foreground mb-1">Recomendação prática</p>
                        <p className="text-[11px] text-muted-foreground leading-relaxed">{analysisResult.finalNote}</p>
                      </div>
                    </div>
                  </div>

                  {/* Action buttons */}
                  <div className="flex flex-col gap-2.5">
                    <motion.button
                      whileTap={{ scale: 0.97 }}
                      onClick={() => {
                        setShowResultSheet(false);
                        setShowCaptureSheet(true);
                      }}
                      className="w-full h-12 rounded-2xl bg-primary text-primary-foreground font-semibold text-sm flex items-center justify-center gap-2"
                    >
                      <Video size={16} />
                      Gravar nova tentativa
                    </motion.button>
                    <motion.button
                      whileTap={{ scale: 0.97 }}
                      onClick={() => setShowResultSheet(false)}
                      className="w-full h-12 rounded-2xl bg-muted text-foreground font-semibold text-sm"
                    >
                      Continuar treino
                    </motion.button>
                  </div>
                </div>
              </motion.div>
            </>
          )}
        </AnimatePresence>

        {/* Bottom action / Rest overlay */}
        <div ref={bottomBarRef}>
        <AnimatePresence>
          {isResting ? (
            <motion.div
              key="rest"
              initial={{ y: 100, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 100, opacity: 0 }}
              className="max-w-[430px] w-full mx-auto px-5 pb-6"
            >
              <div className="bg-card rounded-2xl p-5 shadow-2xl border border-border">
                <div className="flex items-center justify-center gap-3 mb-3">
                  <button
                    type="button"
                    data-testid="rest-minus"
                    aria-label={`Diminuir ${REST_STEP_SECONDS} segundos de descanso`}
                    onClick={() => changeRest(-REST_STEP_SECONDS)}
                    className="min-w-[64px] h-11 rounded-full bg-muted text-sm font-semibold text-foreground"
                  >
                    −{REST_STEP_SECONDS} s
                  </button>
                  <div className="text-center">
                    <p className="text-4xl font-display font-bold text-foreground tabular-nums">
                      {String(Math.floor(restTime / 60)).padStart(2, "0")}:{String(restTime % 60).padStart(2, "0")}
                    </p>
                    <p className="text-sm text-muted-foreground mt-0.5">
                      {restTime > 10 ? "Descanse!" : "Prepare-se!"}
                    </p>
                  </div>
                  <button
                    type="button"
                    data-testid="rest-plus"
                    aria-label={`Aumentar ${REST_STEP_SECONDS} segundos de descanso`}
                    onClick={() => changeRest(REST_STEP_SECONDS)}
                    className="min-w-[64px] h-11 rounded-full bg-muted text-sm font-semibold text-foreground"
                  >
                    +{REST_STEP_SECONDS} s
                  </button>
                </div>
                <div className="flex items-center gap-3">
                  <button onClick={() => { setScreen("detail"); setIsResting(false); if (timerRef.current) clearInterval(timerRef.current); }}
                    className="w-12 h-12 rounded-xl bg-muted flex items-center justify-center">
                    <ArrowLeft size={18} className="text-muted-foreground" />
                  </button>
                  <motion.button
                    whileTap={{ scale: 0.97 }}
                    onClick={advanceAfterRest}
                    className="flex-1 h-12 rounded-xl gradient-orange text-primary-foreground font-bold text-sm"
                  >
                    Próximo
                  </motion.button>
                </div>
                <button
                  type="button"
                  data-testid="rest-skip"
                  onClick={advanceAfterRest}
                  className="mt-3 w-full min-h-[44px] rounded-xl bg-muted text-foreground text-sm font-medium"
                >
                  Pular descanso
                </button>
                {/* No descanso também dá para fechar o exercício de uma vez (Quadro #3120). */}
                <button
                  type="button"
                  data-testid="already-did-exercise-rest"
                  onClick={markCurrentExerciseDone}
                  className="mt-3 w-full min-h-[44px] rounded-xl bg-muted text-foreground text-sm font-medium"
                >
                  Já fiz este exercício
                </button>
              </div>
            </motion.div>
          ) : (
            <motion.div
              key="action"
              initial={{ y: 50, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              className="max-w-[430px] w-full mx-auto px-5 pb-6"
            >
              <div className="bg-card rounded-2xl p-4 shadow-2xl border border-border">
                <div className="text-center mb-3">
                  <p className="text-base font-bold text-foreground">Vamos lá!</p>
                  <p className="text-xs text-muted-foreground">
                    Série {setIndex + 1} de {currentCount}{currentSetData ? ` • prescrito ${currentSetData.reps} reps • ${formatWeight(Number(currentSetData.weight))}kg` : " • série extra"}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <button onClick={() => { setScreen("detail"); setIsResting(false); if (timerRef.current) clearInterval(timerRef.current); }}
                    className="w-12 h-12 rounded-xl bg-muted flex items-center justify-center">
                    <ArrowLeft size={18} className="text-muted-foreground" />
                  </button>
                  <motion.button
                    whileTap={{ scale: 0.97 }}
                    onClick={completeSet}
                    className="flex-1 h-12 rounded-xl gradient-orange text-primary-foreground font-bold text-sm flex items-center justify-center gap-2"
                  >
                    <CheckCircle2 size={18} /> Concluir série
                  </motion.button>
                </div>
                <button
                  type="button"
                  data-testid="already-did-exercise"
                  onClick={markCurrentExerciseDone}
                  className="mt-3 w-full min-h-[44px] rounded-xl bg-muted text-foreground text-sm font-medium"
                >
                  Já fiz este exercício
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
        </div>
      </div>
    );
  }

  // ── COMPLETE SCREEN ──
  if (screen === "complete" && selectedWorkout) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center overflow-x-hidden">
        <motion.div
          initial={{ scale: 0.8, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ type: "spring", damping: 15 }}
          className="max-w-[430px] w-full mx-auto px-5 text-center"
        >
          <motion.div
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            transition={{ delay: 0.2, type: "spring", damping: 12 }}
            className="w-24 h-24 rounded-full gradient-orange mx-auto flex items-center justify-center mb-6 shadow-orange"
          >
            <Trophy size={40} className="text-primary-foreground" />
          </motion.div>

          <h1 className="text-2xl font-display font-bold text-foreground mb-2">Treino Concluído!</h1>
          <p className="text-sm text-muted-foreground mb-2">Mais um passo na sua jornada de evolução</p>
          <p data-testid="record-status" aria-live="polite" className="text-xs text-muted-foreground mb-6 min-h-[16px]">
            {recordStatus === "saving" ? "Salvando seu treino…" : recordStatus === "saved" ? "Treino salvo: seu profissional já pode ver." : recordStatus === "pending" ? "Sem conexão. Vamos salvar seu treino assim que a internet voltar." : ""}
          </p>

          <div className="grid grid-cols-3 gap-3 mb-8">
            <div className="bg-card rounded-xl p-4">
              <Dumbbell size={20} className="text-primary mx-auto mb-1" />
              <p className="text-lg font-bold text-foreground">{selectedWorkout.exercises.length}</p>
              <p className="text-[10px] text-muted-foreground">Exercícios</p>
            </div>
            <div className="bg-card rounded-xl p-4">
              <Clock size={20} className="text-primary mx-auto mb-1" />
              <p className="text-lg font-bold text-foreground">{elapsedMinutes || selectedWorkout.estimatedMinutes || "—"}</p>
              <p className="text-[10px] text-muted-foreground">{(elapsedMinutes || selectedWorkout.estimatedMinutes) === 1 ? "Minuto" : "Minutos"}</p>
            </div>
            <div className="bg-card rounded-xl p-4">
              <Flame size={20} className="text-primary mx-auto mb-1" />
              <p className="text-lg font-bold text-foreground">{selectedWorkout.estimatedCalories > 0 ? `~${selectedWorkout.estimatedCalories}` : "—"}</p>
              <p className="text-[10px] text-muted-foreground">kcal</p>
            </div>
          </div>

          <button
            onClick={() => navigate("/mobility?context=final")}
            className="w-full mb-3 py-3 rounded-xl border border-border bg-card text-sm font-semibold text-foreground flex items-center justify-center gap-2"
          >
            <MsIcon name="self_improvement" size={18} className="text-primary" />
            Registrar mobilidade do final do treino
          </button>

          <EffortPicker onPick={(effort) => tracker.track("workout_effort", { workoutId: selectedWorkout.id, effort })} />
          <EducatorNote workoutLabel={`Treino ${selectedWorkout.letter}`.trim()} />

          <button
            type="button"
            data-testid="share-workout"
            onClick={() => {
              const data = buildWorkoutShareData({ workout: selectedWorkout, completedSets, setLogs, elapsedMinutes });
              saveWorkoutShare(data);
              navigate("/share?type=workout", { state: { workoutShare: data } });
            }}
            className="w-full mb-3 min-h-[44px] py-3 rounded-xl border border-primary/40 bg-primary/10 text-sm font-semibold text-primary flex items-center justify-center gap-2"
          >
            <MsIcon name="share" size={18} className="text-primary" />
            Compartilhar ou postar no mural
          </button>

          <motion.button
            whileTap={{ scale: 0.97 }}
            onClick={finishAndReturn}
            className="w-full h-14 rounded-2xl gradient-orange text-primary-foreground font-bold text-base shadow-orange"
          >
            Continuar evolução
          </motion.button>
        </motion.div>
      </div>
    );
  }

  return null;
}
