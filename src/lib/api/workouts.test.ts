import { beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({ workouts: [] as unknown[] }));
vi.mock("./patient", () => ({ getMyPatientId: vi.fn(async () => "pat-1") }));
vi.mock("./exerciseLibrary", () => ({ getExerciseLibraryMediaIndex: vi.fn(async () => new Map()), normalizeExerciseName: (s: string) => s.toLowerCase() }));
vi.mock("@/lib/muscleMap", () => ({ registerWorkoutMuscles: vi.fn() }));
vi.mock("@/lib/supabase", () => {
  const chain = (table: string): Record<string, unknown> => {
    const q: Record<string, unknown> = {};
    for (const m of ["select", "eq", "order", "limit"]) q[m] = () => q;
    q.maybeSingle = async () => ({ data: { id: "plan-1" }, error: null });
    q.then = (res: (v: unknown) => unknown) => res({ data: table === "workouts" ? h.workouts : [], error: null });
    return q;
  };
  return { supabase: { from: (t: string) => chain(t) } };
});

import { getMyWorkoutPlan } from "./workouts";

const ex = (id: string) => ({ id, name: `Ex ${id}`, muscle_groups: null, sets: 3, reps: 10, load_kg: null, rest_seconds: 60, gif_url: null, notes: null, order_index: 1 });

beforeEach(() => { h.workouts = []; });

describe("getMyWorkoutPlan: minutos e kcal do treino", () => {
  it("treino B com 1 exercício e sem estimated_minutes: não vira 0 Min / 0 kcal (estima pelas séries)", async () => {
    h.workouts = [{ id: "w2", letter: "B", name: "Peito", primary_muscle_group: null, day_index: 2, estimated_minutes: null, workout_exercises: [ex("1")] }];
    const [w] = await getMyWorkoutPlan();
    expect(w.exercises).toHaveLength(1);
    expect(w.estimatedMinutes).toBe(5); // 3 séries × (40 s + 60 s)
    expect(w.estimatedCalories).toBe(30);
  });
  it("estimated_minutes do cadastro vale", async () => {
    h.workouts = [{ id: "w1", letter: "A", name: "A", primary_muscle_group: null, day_index: 1, estimated_minutes: 50, workout_exercises: [ex("1")] }];
    const [a] = await getMyWorkoutPlan();
    expect([a.estimatedMinutes, a.estimatedCalories]).toEqual([50, 300]);
  });
  it("treino sem nenhum exercício cadastrado não chega ao paciente (#2693); o dia só de cardio continua", async () => {
    h.workouts = [
      { id: "w1", letter: "A", name: "A", primary_muscle_group: null, day_index: 1, estimated_minutes: 50, workout_exercises: [ex("1")] },
      { id: "w3", letter: "C", name: "Pernas e glúteo", primary_muscle_group: null, day_index: 3, estimated_minutes: null, workout_exercises: [] },
      { id: "w4", letter: "D", name: "Cardio", primary_muscle_group: null, day_index: 4, estimated_minutes: null, workout_exercises: [{ ...ex("9"), kind: "cardio", duration_seconds: 1200 }] },
      { id: "w5", letter: "E", name: "Sem lista", primary_muscle_group: null, day_index: 5, estimated_minutes: null, workout_exercises: null },
    ];
    const plan = await getMyWorkoutPlan();
    expect(plan.map((w) => w.id)).toEqual(["w1", "w4"]);
    expect(plan[1].exercises).toHaveLength(0);
    expect(plan[1].blocks).toHaveLength(1);
  });
});

describe("getMyWorkoutPlan: aquecimento, cardio e mobilidade (Quadro #2660)", () => {
  it("blocos saem da lista de exercícios (não viram séries) e chegam como orientação do dia", async () => {
    h.workouts = [{ id: "w1", letter: "A", name: "A", primary_muscle_group: null, day_index: 1, estimated_minutes: null, workout_exercises: [
      { ...ex("1"), order_index: 2 },
      { ...ex("2"), name: "Esteira", sets: null, reps: null, kind: "cardio", duration_seconds: 1200, intensity: "Zona 2", order_index: 3, notes: "ritmo que dá para conversar" },
      { ...ex("3"), name: "Mobilidade de quadril", sets: 2, reps: null, kind: "mobilidade", duration_seconds: 30, mobility_region: "quadril", order_index: 1 },
      { ...ex("4"), kind: "forca", order_index: 4 },
    ] }];
    const [w] = await getMyWorkoutPlan();
    expect(w.exercises.map((e) => e.id)).toEqual(["1", "4"]);
    expect(w.blocks?.map((b) => [b.kind, b.name, b.summary])).toEqual([
      ["mobilidade", "Mobilidade de quadril", "2 × 30 s · Quadril"],
      ["cardio", "Esteira", "20 min · Zona 2"],
    ]);
    expect(w.blocks?.[1].notes).toBe("ritmo que dá para conversar");
    expect(w.weekBlocks).toBeUndefined();
  });
  it("treino só de musculação não ganha campo de bloco", async () => {
    h.workouts = [{ id: "w1", letter: "A", name: "A", primary_muscle_group: null, day_index: 1, estimated_minutes: 50, workout_exercises: [ex("1")] }];
    const [w] = await getMyWorkoutPlan();
    expect(w.blocks).toBeUndefined();
  });
});

