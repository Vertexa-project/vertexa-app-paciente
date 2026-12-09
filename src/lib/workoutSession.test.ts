import { describe, expect, it } from "vitest";
import { alignCompletedSets, restorableSession, type WorkoutSession } from "./workoutSession";
import type { Workout } from "@/data/workoutData";

const set = () => ({ reps: 10, weight: 0, completed: false });
const w = (id: string, ex: [string, number][]): Workout =>
  ({ id, letter: "A", name: "X", muscleGroup: "", dayOfWeek: "Seg", dayIndex: 1, estimatedMinutes: 0, estimatedCalories: 0, completed: false,
     exercises: ex.map(([eid, n]) => ({ id: eid, name: eid, muscleGroups: [], sets: Array.from({ length: n }, set), restSeconds: 60, gifUrl: "" })) }) as unknown as Workout;
const base = (p: Partial<WorkoutSession>): WorkoutSession => ({ v: 1, workoutId: "a", viewWorkoutId: "a", screen: "execution", exerciseIndex: 0, setIndex: 0,
  completedSets: {}, workoutStartTime: 1, warmupIndex: 0, warmupCompleted: false, restEndsAt: null, savedAt: Date.now(), ...p });

describe("workoutSession", () => {
  it("alinha séries ao treino atual (exercício tirado some, série nova desmarcada)", () => {
    expect(alignCompletedSets(w("a", [["e1", 3], ["e2", 2]]), { e1: [true, true], gone: [true] })).toEqual({ e1: [true, true, false], e2: [false, false] });
  });
  it("índice fora do treino (treino encurtado) fica no último exercício e série", () => {
    const r = restorableSession(base({ exerciseIndex: 9, setIndex: 9 }), [w("a", [["e1", 3], ["e2", 2]])])!;
    expect(r.session.exerciseIndex).toBe(1);
    expect(r.session.setIndex).toBe(1);
  });
  it("execução de um treino diferente do aberto volta ao detalhe", () => {
    const r = restorableSession(base({ viewWorkoutId: "b" }), [w("a", [["e1", 1]]), w("b", [["e2", 1]])])!;
    expect(r.session.screen).toBe("detail");
    expect(r.active?.id).toBe("a");
  });
  it("nada a retomar quando os treinos saíram da ficha", () => {
    expect(restorableSession(base({}), [w("z", [["e1", 1]])])).toBeNull();
  });
});
