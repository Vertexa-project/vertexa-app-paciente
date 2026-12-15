import { describe, expect, it } from "vitest";
import { alignCompletedSets, isFresh, loadSession, migrateSession, pickLatestSession, restorableSession, saveSession, type WorkoutSession } from "./workoutSession";
import type { Workout } from "@/data/workoutData";

const set = () => ({ reps: 10, weight: 0, completed: false });
const w = (id: string, ex: [string, number][]): Workout =>
  ({ id, letter: "A", name: "X", muscleGroup: "", dayOfWeek: "Seg", dayIndex: 1, estimatedMinutes: 0, estimatedCalories: 0, completed: false,
     exercises: ex.map(([eid, n]) => ({ id: eid, name: eid, muscleGroups: [], sets: Array.from({ length: n }, set), restSeconds: 60, gifUrl: "" })) }) as unknown as Workout;
const base = (p: Partial<WorkoutSession>): WorkoutSession => ({ v: 2, workoutId: "a", viewWorkoutId: "a", screen: "execution", exerciseIndex: 0, setIndex: 0,
  completedSets: {}, workoutStartTime: 1, warmupIndex: 0, warmupCompleted: false, restEndsAt: null, savedAt: Date.now(), setLogs: {}, restAdjust: {}, notes: {}, clientId: "c1", ...p });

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

  it("sessão v1 (treino em andamento antes do registro) migra para v2 sem perder o ponto nem as séries marcadas", () => {
    const v1 = { v: 1, workoutId: "a", viewWorkoutId: "a", screen: "execution", exerciseIndex: 1, setIndex: 1, completedSets: { e1: [true, true], e2: [true, false] },
      workoutStartTime: 123, warmupIndex: 0, warmupCompleted: true, restEndsAt: null, savedAt: Date.now() };
    const m = migrateSession(v1)!;
    expect(m.v).toBe(2);
    expect(m.completedSets).toEqual(v1.completedSets);
    expect(m.exerciseIndex).toBe(1);
    expect(m.setLogs).toEqual({});
    expect(m.notes).toEqual({});
    expect(m.restAdjust).toEqual({});
    expect(m.clientId).toMatch(/^[0-9a-f-]{36}$/);
    const r = restorableSession(m, [w("a", [["e1", 2], ["e2", 2]])])!;
    expect(r.session.completedSets).toEqual({ e1: [true, true], e2: [true, false] });
    expect(r.session.setLogs.e1).toEqual([{ weight: "0", reps: "10" }, { weight: "0", reps: "10" }]);
    expect(r.session.setIndex).toBe(1);
  });
  it("lixo ou versão desconhecida não vira sessão", () => {
    expect(migrateSession(null)).toBeNull();
    expect(migrateSession({ v: 3, savedAt: 1 })).toBeNull();
    expect(migrateSession({ v: 2 })).toBeNull();
    expect(migrateSession("x")).toBeNull();
  });
  it("v1 guardado no aparelho é lido e regravado como v2", () => {
    localStorage.clear();
    localStorage.setItem("vertexa.treino-em-andamento.u1", JSON.stringify({ v: 1, workoutId: "a", viewWorkoutId: "a", screen: "execution", exerciseIndex: 0, setIndex: 0, completedSets: {}, workoutStartTime: 1, warmupIndex: 0, warmupCompleted: false, restEndsAt: null, savedAt: Date.now() }));
    const s = loadSession("u1")!;
    expect(s.v).toBe(2);
    saveSession("u1", s);
    expect(JSON.parse(localStorage.getItem("vertexa.treino-em-andamento.u1")!).v).toBe(2);
  });
  it("séries extras e valores digitados sobrevivem à restauração; nota e descanso de exercício que saiu do treino somem", () => {
    const s = base({ completedSets: { e1: [true, true, true, false] }, setLogs: { e1: [{ weight: "20", reps: "12" }, { weight: "22,5", reps: "10" }, { weight: "22,5", reps: "8" }, { weight: "22,5", reps: "6" }] },
      notes: { e1: "ok", gone: "x" }, restAdjust: { e1: 15, gone: 30 }, setIndex: 3 });
    const r = restorableSession(s, [w("a", [["e1", 3]])])!;
    expect(r.session.completedSets.e1).toEqual([true, true, true, false]);
    expect(r.session.setLogs.e1).toHaveLength(4);
    expect(r.session.setIndex).toBe(3);
    expect(r.session.notes).toEqual({ e1: "ok" });
    expect(r.session.restAdjust).toEqual({ e1: 15 });
    expect(r.session.clientId).toBe("c1");
  });
  it("entre o aparelho e o servidor vale a mais recente; empate fica com o aparelho", () => {
    const old = base({ savedAt: 1000, clientId: "local" });
    const nova = base({ savedAt: 2000, clientId: "remoto" });
    expect(pickLatestSession(old, nova)!.clientId).toBe("remoto");
    expect(pickLatestSession(nova, old)!.clientId).toBe("remoto");
    expect(pickLatestSession(base({ savedAt: 5, clientId: "local" }), base({ savedAt: 5, clientId: "remoto" }))!.clientId).toBe("local");
    expect(pickLatestSession(null, nova)).toBe(nova);
    expect(pickLatestSession(old, null)).toBe(old);
    expect(pickLatestSession(null, null)).toBeNull();
  });
  it("12 h de validade, para o aparelho e para o servidor", () => {
    const now = Date.now();
    expect(isFresh(base({ savedAt: now - 11 * 3600_000 }), now)).toBe(true);
    expect(isFresh(base({ savedAt: now - 13 * 3600_000 }), now)).toBe(false);
    expect(isFresh(base({ savedAt: now + 3600_000 }), now)).toBe(false);
  });
});
