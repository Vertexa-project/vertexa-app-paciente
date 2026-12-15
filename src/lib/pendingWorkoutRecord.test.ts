import { beforeEach, describe, expect, it } from "vitest";
import { clearPending, loadPending, savePending } from "./pendingWorkoutRecord";
import type { WorkoutRecordPayload } from "./workoutRecord";

const p = (completedAt: string): WorkoutRecordPayload => ({ clientId: "c1", workoutId: "w", workoutName: "A", performedOn: "2026-12-15", startedAt: null, completedAt, sets: [], notes: [] });

describe("treino pendente de envio", () => {
  beforeEach(() => localStorage.clear());
  it("guarda por paciente, lê e apaga", () => {
    savePending("u1", p("2026-12-15T15:00:00.000Z"));
    expect(loadPending("u1", Date.parse("2026-12-15T16:00:00.000Z"))?.clientId).toBe("c1");
    expect(loadPending("u2", Date.parse("2026-12-15T16:00:00.000Z"))).toBeNull();
    clearPending("u1");
    expect(loadPending("u1")).toBeNull();
  });
  it("com mais de 7 dias o servidor não aceita mais: descarta", () => {
    savePending("u1", p("2026-12-01T15:00:00.000Z"));
    expect(loadPending("u1", Date.parse("2026-12-15T16:00:00.000Z"))).toBeNull();
    expect(localStorage.getItem("vertexa.treino-pendente.u1")).toBeNull();
  });
  it("lixo guardado não derruba", () => {
    localStorage.setItem("vertexa.treino-pendente.u1", "{oops");
    expect(loadPending("u1")).toBeNull();
  });
});
