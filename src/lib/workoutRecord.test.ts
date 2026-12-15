import { describe, expect, it, vi } from "vitest";
import type { Exercise, Workout } from "@/data/workoutData";
import {
  addExtraSet, adjustRest, alignSetLogs, buildRecordPayload, effectiveRest, entryError, fillRemainingWithPrescribed, formatWeight, isPermanentError,
  isUuid, localDay, newClientId, parseReps, parseWeight, prescribedEntries, sendWithRetry, setCountOf,
} from "./workoutRecord";

const UUID_A = "11111111-1111-4111-8111-111111111111";
const UUID_B = "22222222-2222-4222-8222-222222222222";
const ex = (id: string, name: string, n = 3, reps = 12, weight = 20, rest = 60): Exercise =>
  ({ id, name, muscleGroups: [], sets: Array.from({ length: n }, () => ({ reps, weight, completed: false })), restSeconds: rest, gifUrl: "" });
const wk = (exs: Exercise[]): Workout =>
  ({ id: UUID_B, letter: "A", name: "Costas", muscleGroup: "", dayOfWeek: "Seg", dayIndex: 1, estimatedMinutes: 0, estimatedCalories: 0, completed: false, exercises: exs }) as Workout;

describe("carga e repetições digitadas", () => {
  it("aceita vírgula ou ponto, 0 (peso do corpo) e recusa o resto", () => {
    expect(parseWeight("22,5")).toBe(22.5);
    expect(parseWeight("22.5")).toBe(22.5);
    expect(parseWeight(" 0 ")).toBe(0);
    expect(parseWeight("20")).toBe(20);
    expect(parseWeight("")).toBeNull();
    expect(parseWeight("abc")).toBeNull();
    expect(parseWeight("-5")).toBeNull();
    expect(parseWeight("1,234")).toBeNull();
    expect(parseWeight("10000")).toBeNull();
  });
  it("repetições: inteiro de 0 a 200", () => {
    expect(parseReps("12")).toBe(12);
    expect(parseReps("0")).toBe(0);
    expect(parseReps("200")).toBe(200);
    expect(parseReps("201")).toBeNull();
    expect(parseReps("1,5")).toBeNull();
    expect(parseReps("")).toBeNull();
  });
  it("formata a carga em pt-BR e dá erro simples quando não é número", () => {
    expect(formatWeight(22.5)).toBe("22,5");
    expect(formatWeight(20)).toBe("20");
    expect(entryError({ weight: "22,5", reps: "8" })).toBeNull();
    expect(entryError({ weight: "x", reps: "8" })).toMatch(/carga/);
    expect(entryError({ weight: "20", reps: "" })).toMatch(/repetições/);
  });
});

describe("séries do exercício", () => {
  it("começam com o prescrito; série extra copia a última e não mexe no plano", () => {
    const e = ex("e1", "Supino");
    expect(prescribedEntries(e)).toEqual([{ weight: "20", reps: "12" }, { weight: "20", reps: "12" }, { weight: "20", reps: "12" }]);
    const mine = [{ weight: "20", reps: "12" }, { weight: "22,5", reps: "10" }, { weight: "22,5", reps: "8" }];
    const more = addExtraSet(mine, e);
    expect(more).toHaveLength(4);
    expect(more[3]).toEqual({ weight: "22,5", reps: "8" });
    expect(e.sets).toHaveLength(3);
    expect(setCountOf(e, { e1: more })).toBe(4);
  });
  it("limite de 30 séries por exercício", () => {
    const e = ex("e1", "Supino", 30);
    expect(addExtraSet(prescribedEntries(e), e)).toHaveLength(30);
  });
  it("'Já fiz': as séries que faltam voltam ao prescrito e as já marcadas guardam o que foi feito", () => {
    const e = ex("e1", "Supino");
    const logs = [{ weight: "25", reps: "8" }, { weight: "30", reps: "5" }, { weight: "30", reps: "5" }, { weight: "30", reps: "5" }];
    expect(fillRemainingWithPrescribed(logs, [true, false, false, false], e)).toEqual([
      { weight: "25", reps: "8" }, { weight: "20", reps: "12" }, { weight: "20", reps: "12" }, { weight: "20", reps: "12" },
    ]);
  });
  it("alinha ao plano de hoje: mantém o digitado e as extras, completa o que falta", () => {
    const w = wk([ex("e1", "Supino", 3)]);
    const out = alignSetLogs(w, { e1: [{ weight: "25", reps: "8" }, { weight: "x", reps: 1 } as never, { weight: "22", reps: "9" }, { weight: "22", reps: "9" }], gone: [{ weight: "1", reps: "1" }] });
    expect(out.gone).toBeUndefined();
    expect(out.e1).toEqual([{ weight: "25", reps: "8" }, { weight: "20", reps: "12" }, { weight: "22", reps: "9" }, { weight: "22", reps: "9" }]);
    expect(alignSetLogs(w, undefined).e1).toHaveLength(3);
  });
});

describe("descanso ajustável", () => {
  it("soma ±15 s ao do plano, entre 0 e 10 min, por exercício", () => {
    const e = ex("e1", "Supino", 3, 12, 20, 60);
    let adj = adjustRest({}, e, 15);
    expect(effectiveRest(e, adj)).toBe(75);
    adj = adjustRest(adj, e, -15);
    adj = adjustRest(adj, e, -15);
    expect(effectiveRest(e, adj)).toBe(45);
    for (let i = 0; i < 10; i++) adj = adjustRest(adj, e, -15);
    expect(effectiveRest(e, adj)).toBe(0);
    for (let i = 0; i < 60; i++) adj = adjustRest(adj, e, 15);
    expect(effectiveRest(e, adj)).toBe(600);
    expect(effectiveRest(ex("e2", "Outro", 3, 12, 20, 90), adj)).toBe(90);
  });
});

describe("montar o que vai ao servidor", () => {
  const now = new Date("2026-12-15T15:00:00.000Z");
  it("só as séries feitas, com carga e repetições digitadas, descanso usado, nota e ids", () => {
    const w = wk([ex(UUID_A, "Supino reto"), ex("local-2", "Remada", 2, 10, 0, 45)]);
    const p = buildRecordPayload({
      workout: w,
      completedSets: { [UUID_A]: [true, true, true, true], "local-2": [false, false] },
      setLogs: { [UUID_A]: [{ weight: "20", reps: "12" }, { weight: "22,5", reps: "10" }, { weight: "22,5", reps: "8" }, { weight: "22,5", reps: "6" }], "local-2": prescribedEntries(w.exercises[1]) },
      notes: { [UUID_A]: "  Ombro incomodou  ", "local-2": "   " },
      restAdjust: { [UUID_A]: 15 },
      clientId: UUID_B,
      startedAtMs: now.getTime() - 40 * 60000,
      now,
    });
    expect(p.clientId).toBe(UUID_B);
    expect(p.workoutId).toBe(UUID_B);
    expect(p.workoutName).toBe("Treino A · Costas");
    expect(p.performedOn).toBe("2026-12-15");
    expect(p.startedAt).toBe("2026-12-15T14:20:00.000Z");
    expect(p.completedAt).toBe("2026-12-15T15:00:00.000Z");
    expect(p.sets).toEqual([
      { workoutExerciseId: UUID_A, exerciseName: "Supino reto", setIndex: 1, weightKg: 20, repsDone: 12, restSeconds: 75 },
      { workoutExerciseId: UUID_A, exerciseName: "Supino reto", setIndex: 2, weightKg: 22.5, repsDone: 10, restSeconds: 75 },
      { workoutExerciseId: UUID_A, exerciseName: "Supino reto", setIndex: 3, weightKg: 22.5, repsDone: 8, restSeconds: 75 },
      { workoutExerciseId: UUID_A, exerciseName: "Supino reto", setIndex: 4, weightKg: 22.5, repsDone: 6, restSeconds: 75 },
    ]);
    expect(p.notes).toEqual([{ workoutExerciseId: UUID_A, exerciseName: "Supino reto", note: "Ombro incomodou" }]);
  });
  it("exercício sem uuid (plano de teste) vai sem vínculo; peso do corpo (0) é preservado; nota de 1000 caracteres é o máximo", () => {
    const w = wk([ex("local-2", "Flexão", 1, 15, 0)]);
    const p = buildRecordPayload({ workout: w, completedSets: { "local-2": [true] }, setLogs: { "local-2": [{ weight: "0", reps: "15" }] }, notes: { "local-2": "a".repeat(1500) }, restAdjust: {}, clientId: UUID_A, startedAtMs: 0, now });
    expect(p.sets[0]).toMatchObject({ workoutExerciseId: null, weightKg: 0, repsDone: 15, restSeconds: 60 });
    expect(p.startedAt).toBeNull();
    expect(p.notes[0].note).toHaveLength(1000);
  });
  it("valor inválido nunca vira zero inventado: cai no prescrito", () => {
    const w = wk([ex("e1", "Supino")]);
    const p = buildRecordPayload({ workout: w, completedSets: { e1: [true] }, setLogs: { e1: [{ weight: "abc", reps: "" }] }, notes: {}, restAdjust: {}, clientId: UUID_A, startedAtMs: 1, now });
    expect(p.sets[0]).toMatchObject({ weightKg: 20, repsDone: 12 });
  });
  it("data no fuso de Brasília (21h em Brasília ainda é o mesmo dia)", () => {
    expect(localDay(new Date("2026-12-16T01:30:00.000Z"))).toBe("2026-12-15");
  });
});

describe("envio com nova tentativa", () => {
  it("repete se a rede falhar e para quando dá certo", async () => {
    const send = vi.fn().mockRejectedValueOnce(new TypeError("Failed to fetch")).mockRejectedValueOnce(new TypeError("Failed to fetch")).mockResolvedValue("ok");
    const sleep = vi.fn(async () => undefined);
    await expect(sendWithRetry(send, { sleep })).resolves.toBe("ok");
    expect(send).toHaveBeenCalledTimes(3);
    expect(sleep).toHaveBeenNthCalledWith(1, 1000);
    expect(sleep).toHaveBeenNthCalledWith(2, 3000);
  });
  it("desiste depois das tentativas e devolve o último erro", async () => {
    const send = vi.fn().mockRejectedValue(new TypeError("Failed to fetch"));
    await expect(sendWithRetry(send, { sleep: async () => undefined })).rejects.toThrow("Failed to fetch");
    expect(send).toHaveBeenCalledTimes(4);
  });
  it("dado recusado pelo servidor não é repetido", async () => {
    const err = Object.assign(new Error("invalid"), { code: "22023" });
    const send = vi.fn().mockRejectedValue(err);
    await expect(sendWithRetry(send, { sleep: async () => undefined })).rejects.toBe(err);
    expect(send).toHaveBeenCalledTimes(1);
    expect(isPermanentError(err)).toBe(true);
    expect(isPermanentError(new TypeError("Failed to fetch"))).toBe(false);
    expect(isPermanentError({ code: "PGRST301" })).toBe(false);
  });
});

describe("identificador da sessão", () => {
  it("é um uuid diferente a cada treino", () => {
    const a = newClientId();
    expect(isUuid(a)).toBe(true);
    expect(newClientId()).not.toBe(a);
  });
});
