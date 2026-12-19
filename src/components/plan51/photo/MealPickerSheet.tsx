import PickerSheet from "./PickerSheet";
import type { PickableMeal } from "@/lib/plan51/photo/pickMeal";
export default function MealPickerSheet({ meals, currentId, onPick, onClose }: { meals: PickableMeal[]; currentId: string | null; onPick: (m: PickableMeal) => void; onClose: () => void }) {
  return (
    <PickerSheet title="Para qual refeição?" onClose={onClose} testId="photo-meal-picker">
      {meals.length === 0 && <p className="py-4 text-white/60">Seu plano ainda não tem refeições.</p>}
      <ul className="flex flex-col gap-2">
        {meals.map((m) => (
          <li key={m.id}><button type="button" onClick={() => onPick(m)} aria-current={m.id === currentId} className={`flex w-full items-center justify-between rounded-2xl px-4 py-3 text-left ${m.id === currentId ? "bg-[#FF4D1F]/20 ring-1 ring-[#FF4D1F]" : "bg-[#2A2A2D]"}`}>
            <span>{m.name}</span><span className="text-white/60">{m.time}</span></button></li>
        ))}
      </ul>
    </PickerSheet>
  );
}
