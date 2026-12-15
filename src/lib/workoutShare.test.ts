import { describe, expect, it } from "vitest";
import { buildWorkoutShareData, dateLabel, muralTextForWorkout, workoutStats, SHARE_SIZES, type WorkoutShareData } from "./workoutShare";
import type { Workout } from "@/data/workoutData";

const ex = (id: string, w: number) => ({ id, name: id, muscleGroups: ["Costas"], sets: [{ reps: 10, weight: w, completed: false }, { reps: 10, weight: w, completed: false }], restSeconds: 60, gifUrl: "" });
const W = { id: "w1", letter: "A", name: "Costas e Bíceps", muscleGroup: "", dayOfWeek: "Seg", dayIndex: 1, exercises: [ex("e1", 20), ex("e2", 0)], estimatedMinutes: 50, estimatedCalories: 340, completed: false } as unknown as Workout;
const D = (o: Partial<WorkoutShareData> = {}): WorkoutShareData => ({ title: "Treino A · Costas e Bíceps", exercises: 2, sets: 4, minutes: 52, volumeKg: 400, kcal: 340, dateISO: "2026-12-15", clinicName: "Clínica X", ...o });

describe("imagem do treino concluído", () => {
  it("dados vêm do treino real: só séries feitas, volume carga x reps, duração medida", () => {
    const d = buildWorkoutShareData({ workout: W, completedSets: { e1: [true, true], e2: [true, false] }, setLogs: { e1: [{ weight: "20", reps: "10" }, { weight: "22,5", reps: "8" }] }, elapsedMinutes: 52, clinicName: "Clínica X", now: new Date(2026, 11, 15, 10) });
    expect(d).toMatchObject({ title: "Treino A · Costas e Bíceps", exercises: 2, sets: 3, minutes: 52, kcal: 340, dateISO: "2026-12-15", clinicName: "Clínica X" });
    expect(d.volumeKg).toBe(20 * 10 + 22.5 * 8 + 0); // 380
  });
  it("sem duração medida usa a estimada; sem estimativa, esconde", () => {
    const base = { workout: W, completedSets: { e1: [true, true] }, setLogs: {}, now: new Date(2026, 11, 15) };
    expect(buildWorkoutShareData({ ...base, elapsedMinutes: 0 }).minutes).toBe(50);
    expect(buildWorkoutShareData({ ...base, workout: { ...W, estimatedMinutes: 0 }, elapsedMinutes: 0 }).minutes).toBeNull();
  });
  it("números do cartão: sem volume cai na kcal; sem nada fica só série", () => {
    expect(workoutStats(D()).map((s) => s.label)).toEqual(["minutos", "séries", "kg de volume"]);
    expect(workoutStats(D({ volumeKg: 0 })).map((s) => s.value)).toEqual(["52", "4", "~340"]);
    expect(workoutStats(D({ volumeKg: 0, kcal: null, minutes: null, sets: 1 }))).toEqual([{ value: "1", label: "série" }]);
    expect(workoutStats(D({ minutes: 1 }))[0]).toEqual({ value: "1", label: "minuto" }); // não «1 minutos»
  });
  it("formatos: Story 1080x1920; WhatsApp e quadrado 1080x1080", () => {
    expect(SHARE_SIZES.story).toEqual({ w: 1080, h: 1920 });
    expect(SHARE_SIZES.whatsapp).toEqual({ w: 1080, h: 1080 });
    expect(SHARE_SIZES.feed).toEqual({ w: 1080, h: 1080 });
  });
  it("data por extenso em português", () => { expect(dateLabel("2026-12-15")).toBe("15 de dezembro de 2026"); });
  it("texto do mural: curto, sem link/e-mail/telefone e até 500 caracteres", () => {
    const t = muralTextForWorkout(D({ title: "Treino A · veja www.site.com ou a@b.com" + "x".repeat(600) }));
    expect(t.length).toBeLessThanOrEqual(500);
    expect(t).not.toMatch(/www\.|@|https?:/);
    expect(muralTextForWorkout(D())).toBe("Treino concluído: Treino A · Costas e Bíceps. 52 min · 4 séries · 400 kg de volume. Mais um passo na minha evolução!");
  });
});
