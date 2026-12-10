import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { MsIcon } from "@/components/icons";
import FoodDiarySheet from "@/components/FoodDiarySheet";
import FoodLogSheet, { type PlanMealLite } from "@/components/FoodLogSheet";
import { FOOD_DIARY_KEY, type DiaryEntry } from "@/lib/foodLog";

interface Props {
  meals: PlanMealLite[];
  onToggleMeal: (mealId: string, on: boolean) => void;
  onOpenOptions: (mealId: string) => void;
}

/** Plano Alimentar › "Registrar o que comi" e "Meu diário": os dois botões e as duas folhas (registrar/corrigir e diário do dia). */
export default function FoodLogSection({ meals, onToggleMeal, onOpenOptions }: Props) {
  const qc = useQueryClient();
  const [logOpen, setLogOpen] = useState(false);
  const [diaryOpen, setDiaryOpen] = useState(false);
  const [editing, setEditing] = useState<(DiaryEntry & { eaten_on: string }) | null>(null);
  const [logDay, setLogDay] = useState<string | undefined>();
  const openLog = (day?: string, entry?: (DiaryEntry & { eaten_on: string }) | null) => { setLogDay(day); setEditing(entry ?? null); setDiaryOpen(false); setLogOpen(true); };
  const refresh = () => { void qc.invalidateQueries({ queryKey: FOOD_DIARY_KEY }); };
  return (
    <>
      <div className="grid grid-cols-2 gap-2">
        <button type="button" onClick={() => openLog()} data-testid="open-food-log" className="flex min-h-11 items-center justify-center gap-2 rounded-xl gradient-orange px-3 py-2.5 text-sm font-semibold text-primary-foreground">
          <MsIcon name="add" size={18} /> Registrar o que comi
        </button>
        <button type="button" onClick={() => setDiaryOpen(true)} data-testid="open-food-diary" className="flex min-h-11 items-center justify-center gap-2 rounded-xl border border-primary/40 bg-primary/10 px-3 py-2.5 text-sm font-semibold text-primary">
          <MsIcon name="restaurant" size={18} /> Meu diário
        </button>
      </div>
      <FoodLogSheet
        open={logOpen}
        onOpenChange={(o) => { setLogOpen(o); if (!o) { setEditing(null); setLogDay(undefined); } }}
        entry={editing}
        day={logDay}
        meals={meals}
        onToggleMeal={(id, on) => { onToggleMeal(id, on); refresh(); }}
        onOpenOptions={(id) => { setLogOpen(false); onOpenOptions(id); }}
        onSaved={() => { refresh(); setDiaryOpen(true); }}
      />
      <FoodDiarySheet open={diaryOpen} onOpenChange={setDiaryOpen} onRegister={(day) => openLog(day)} onEdit={(e, day) => openLog(day, { ...e, eaten_on: day })} />
    </>
  );
}
