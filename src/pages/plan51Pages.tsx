import type { ReactNode } from "react";
import BottomNav from "@/components/BottomNav";
import MealScreen from "@/components/plan51/MealScreen";
import DiaryScreen from "@/components/plan51/DiaryScreen";
import PlannerScreen from "@/components/plan51/PlannerScreen";

function Shell({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen bg-background pb-20">
      <div className="mx-auto max-w-[430px] px-5 pt-12">{children}</div>
      <BottomNav />
    </div>
  );
}

// Telas internas do Plano (5.1): cada uma com a seta de voltar; a barra de baixo segue com "Plano" ativo.
export const PlanMealPage = () => <Shell><MealScreen /></Shell>;
export const PlanDiaryPage = () => <Shell><DiaryScreen /></Shell>;
export const PlanPlannerPage = () => <Shell><PlannerScreen /></Shell>;
