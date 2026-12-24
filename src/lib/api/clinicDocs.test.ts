import { beforeEach, expect, it, vi } from "vitest";

// Imita o Supabase: a chamada só é enviada quando alguém espera por ela (then).
const h = vi.hoisted(() => ({ sent: [] as unknown[], error: null as unknown }));
vi.mock("@/lib/supabase", () => ({
  supabase: { rpc: (name: string, args: unknown) => ({ then: (ok: (v: unknown) => unknown) => { h.sent.push([name, args]); return Promise.resolve({ error: h.error }).then(ok); } }) },
}));

import { markDeliveryOpened } from "./clinicDocs";

beforeEach(() => { h.sent = []; h.error = null; });

it("o visto do documento é mesmo enviado (D320)", async () => {
  await markDeliveryOpened({ id: "d1", first_opened_at: null });
  expect(h.sent).toEqual([["mark_delivery_opened", { p_delivery_id: "d1" }]]);
});
it("documento já visto não é enviado de novo; erro aparece para quem chamou", async () => {
  await markDeliveryOpened({ id: "d1", first_opened_at: "2026-12-24T10:00:00Z" });
  expect(h.sent).toEqual([]);
  h.error = new Error("x");
  await expect(markDeliveryOpened({ id: "d1", first_opened_at: null })).rejects.toThrow("x");
});
