import { describe, expect, it } from "vitest";
import { CANONICAL_MUSCLES } from "./muscleMap";
import { OFFICIAL_MUSCLES } from "@/components/officialMuscles";

// Lista fechada da biblioteca (banco: private.exercise_muscle_keys; painel: src/lib/domain/muscles.ts) = os músculos que o mapa corporal pinta.
describe("lista fechada de músculos da biblioteca", () => {
  it("é a mesma do mapa corporal", () => {
    const expected = ["abs", "biceps", "calves", "chest", "forearms", "glutes", "hamstrings", "lats", "lower_back", "quadriceps", "shoulders", "traps", "triceps"];
    expect([...CANONICAL_MUSCLES].sort()).toEqual(expected);
    expect([...new Set(OFFICIAL_MUSCLES.map((m) => m.muscle))].sort()).toEqual(expected);
  });
});
