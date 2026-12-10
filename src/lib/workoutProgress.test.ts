import { describe, expect, it } from "vitest";
import type { Workout } from "@/data/workoutData";
import { firstPendingSet, isExerciseDone, jumpTarget, markExerciseDone, nextExerciseIndex } from "./workoutProgress";

const w = { id: "w", exercises: [{ id: "a", sets: [1, 2, 3] }, { id: "b", sets: [1, 2] }, { id: "c", sets: [1] }] } as unknown as Workout;

describe("workoutProgress", () => {
  it("markExerciseDone marca só as séries do exercício, sem mexer nos outros", () => {
    const r = markExerciseDone({ a: [true, false, false], b: [true, false] }, "a", 3);
    expect(r.a).toEqual([true, true, true]);
    expect(r.b).toEqual([true, false]);
  });
  it("markExerciseDone cria o registro se o exercício ainda não tinha", () => {
    expect(markExerciseDone({}, "c", 1)).toEqual({ c: [true] });
  });
  it("não altera o objeto de entrada", () => {
    const inp = { a: [false, false, false] };
    markExerciseDone(inp, "a", 3);
    expect(inp.a).toEqual([false, false, false]);
  });
  it("firstPendingSet acha a primeira série não feita", () => {
    expect(firstPendingSet({ a: [true, false, true] }, "a", 3)).toBe(1);
    expect(firstPendingSet({}, "a", 3)).toBe(0);
    expect(firstPendingSet({ a: [true, true, true] }, "a", 3)).toBe(0);
  });
  it("isExerciseDone", () => {
    expect(isExerciseDone({ a: [true, true, true] }, "a", 3)).toBe(true);
    expect(isExerciseDone({ a: [true, true] }, "a", 3)).toBe(false);
    expect(isExerciseDone({}, "a", 0)).toBe(false);
  });
  it("jumpTarget vai ao exercício na série pendente; pular não marca os anteriores", () => {
    const done = { a: [true, false, false] };
    expect(jumpTarget(w, done, 0)).toEqual({ exerciseIndex: 0, setIndex: 1 });
    expect(jumpTarget(w, done, 2)).toEqual({ exerciseIndex: 2, setIndex: 0 });
    expect(done).toEqual({ a: [true, false, false] });
  });
  it("jumpTarget limita o índice ao treino", () => {
    expect(jumpTarget(w, {}, 9).exerciseIndex).toBe(2);
    expect(jumpTarget(w, {}, -1).exerciseIndex).toBe(0);
  });
  it("nextExerciseIndex", () => {
    expect(nextExerciseIndex(w, 0)).toBe(1);
    expect(nextExerciseIndex(w, 2)).toBeNull();
  });
});
