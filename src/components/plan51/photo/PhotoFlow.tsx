import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { PLAN51_KEY } from "@/components/plan51/usePlan51";
import { useQuery } from "@tanstack/react-query";
import { getMyNutritionPlan } from "@/lib/api/plan";
import { slotLabel } from "@/lib/foodLog";
import { estimatePhoto, fileToBase64, PhotoApiError, removeFoodPhoto, savePhotoEntry, uploadFoodPhoto, type ScanMode } from "@/lib/plan51/photo/api";
import { pickMealByTime, slotFromMeal, type PickableMeal } from "@/lib/plan51/photo/pickMeal";
import { itemsFromEstimate, type EstimateResponse, type PhotoItem } from "@/lib/plan51/photo/recalc";
import { recordTiming } from "@/lib/plan51/photo/timing";
import { PLAN_RETURN_PATH, type PlanReturnState } from "@/lib/plan51/photo/returnState";
import ScannerView from "./ScannerView";
import AnalyzingView from "./AnalyzingView";
import ResultView from "./ResultView";
import ErrorView from "./ErrorView";
import MealPickerSheet from "./MealPickerSheet";

type Phase = "scanner" | "analyzing" | "result" | "error";

/** Rota /plano/foto: Scanner → Analisando → Resultado (ou Erro). Ao salvar/fechar volta a /plan com PlanReturnState. */
export default function PhotoFlow() {
  const navigate = useNavigate();
  const { data: plan } = useQuery({ queryKey: ["nutritionPlan", "photo"], queryFn: getMyNutritionPlan, staleTime: 60_000 });
  const meals: PickableMeal[] = useMemo(() => (plan?.meals ?? []).map((m) => ({ id: m.id, name: m.name, time: m.time })), [plan]);
  const location = useLocation();
  const qc = useQueryClient();
  // Vindo da refeição aberta ("Comi outra" → Foto) ou do Registrar, a refeição já chega escolhida.
  const [chosenId, setChosenId] = useState<string | null>(() => (location.state as { mealId?: string } | null)?.mealId ?? null);
  const [now] = useState(() => new Date());
  const meal = meals.find((m) => m.id === chosenId) ?? pickMealByTime(meals, now);
  const slot = slotFromMeal(meal?.name, now.getHours());
  const mealLabel = meal?.name || slotLabel(slot);

  const [phase, setPhase] = useState<Phase>("scanner");
  const [mode, setMode] = useState<ScanMode>("prato");
  const [pickingMeal, setPickingMeal] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [photoPath, setPhotoPath] = useState<string | null>(null);
  const [est, setEst] = useState<{ items: PhotoItem[]; res: EstimateResponse } | null>(null);
  const [limit, setLimit] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const run = useRef(0);
  const path = useRef<string | null>(null);

  useEffect(() => () => { if (previewUrl) URL.revokeObjectURL(previewUrl); }, [previewUrl]);

  const dropPhoto = () => { const p = path.current; path.current = null; setPhotoPath(null); if (p) void removeFoodPhoto(p); };
  const back = (state: PlanReturnState) => navigate(PLAN_RETURN_PATH, { state, replace: true });
  const retake = () => { run.current++; dropPhoto(); setEst(null); setPhase("scanner"); };

  const onShot = async (file: File, tappedAt: number) => {
    const id = ++run.current;
    const compressMs = Math.round(performance.now() - tappedAt);
    setPreviewUrl(URL.createObjectURL(file)); setLimit(false); setPhase("analyzing");
    let uploadMs = 0, estimateMs = 0;
    try {
      const t1 = performance.now();
      // Envio ao bucket e leitura da foto ao mesmo tempo (a leitura recebe a foto junto no pedido).
      const upP = uploadFoodPhoto(file).then((p) => { uploadMs = Math.round(performance.now() - t1); return p; });
      upP.then((p) => { if (id !== run.current) void removeFoodPhoto(p); else { path.current = p; setPhotoPath(p); } }, () => undefined);
      const b64 = await fileToBase64(file);
      const res = await estimatePhoto({ photoBase64: b64, mealId: meal?.id ?? null, mode });
      estimateMs = Math.round(performance.now() - t1);
      await upP; // o registro guarda o caminho da foto
      if (id !== run.current) return;
      const items = itemsFromEstimate(res);
      if (items.length === 0) throw new PhotoApiError("sem itens");
      setEst({ items, res }); setPhase("result");
      recordTiming({ compressMs, uploadMs, estimateMs, totalMs: Math.round(performance.now() - tappedAt), ok: true });
    } catch (e) {
      if (id !== run.current) return;
      setLimit(e instanceof PhotoApiError && e.kind === "limit");
      setPhase("error");
      recordTiming({ compressMs, uploadMs, estimateMs, totalMs: Math.round(performance.now() - tappedAt), ok: false });
    }
  };

  const onSave = async (items: PhotoItem[]) => {
    if (!photoPath) return;
    setSaving(true); setSaveError(null);
    try {
      await savePhotoEntry({ mealSlot: slot, mealId: meal?.id ?? null, photoPath, items });
      await qc.invalidateQueries({ queryKey: [...PLAN51_KEY, "entries"] }); // o Plano abre já com o total novo
      path.current = null; // a foto agora pertence ao registro
      back({ toast: `${mealLabel} registrado`, link: "diario" });
    } catch (e) { setSaveError(e instanceof Error ? e.message : "Não consegui salvar. Tente de novo."); setSaving(false); }
  };

  const close = () => { run.current++; dropPhoto(); back({}); };

  return (
    <>
      {phase === "scanner" && <ScannerView meal={{ label: mealLabel, time: meal?.time ?? "" }} mode={mode} onMode={setMode} onClose={close} onPickMeal={() => setPickingMeal(true)} onShot={(f, t) => void onShot(f, t)} onFail={() => setPhase("error")} />}
      {phase === "analyzing" && <AnalyzingView previewUrl={previewUrl} />}
      {phase === "error" && <ErrorView limit={limit} onRetake={retake} onWrite={() => { run.current++; dropPhoto(); back({ open: "comi-outra" }); }} />}
      {phase === "result" && est && (
        <ResultView previewUrl={previewUrl} mealLabel={mealLabel} dish={est.res.dish ?? null} initialItems={est.items} closest={est.res.closest_option ?? null} notice={est.res.mode === "demo" ? est.res.notice : undefined}
          saving={saving} saveError={saveError} onRetake={retake} onDiscard={close} onSave={(i) => void onSave(i)} />
      )}
      {pickingMeal && <MealPickerSheet meals={meals} currentId={meal?.id ?? null} onClose={() => setPickingMeal(false)} onPick={(m) => { setChosenId(m.id); setPickingMeal(false); }} />}
    </>
  );
}
