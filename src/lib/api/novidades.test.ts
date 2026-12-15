import { beforeEach, describe, expect, it, vi } from "vitest";

const q = vi.hoisted(() => ({ result: { data: [] as unknown[], error: null as unknown }, calls: [] as Array<[string, unknown[]]> }));
vi.mock("@/lib/supabase", () => {
  const chain: Record<string, unknown> = {};
  for (const m of ["select", "order", "range"]) chain[m] = (...a: unknown[]) => { q.calls.push([m, a]); return m === "range" ? Promise.resolve(q.result) : chain; };
  return { supabase: { from: (t: string) => { q.calls.push(["from", [t]]); return chain; } } };
});
const { listAnnouncements, ANNOUNCEMENTS_PAGE_SIZE } = await import("./novidades");

const row = (n: number) => ({ id: `id${n}`, title: `t${n}`, body: "b", pinned: false, published_at: "2026-12-10T00:00:00Z" });
beforeEach(() => { q.calls = []; q.result = { data: [], error: null }; });

describe("api novidades", () => {
  it("lê a tabela de avisos, fixados primeiro e depois os mais novos, uma página por vez", async () => {
    await listAnnouncements(0);
    expect(q.calls[0]).toEqual(["from", ["clinic_announcements"]]);
    const orders = q.calls.filter(([m]) => m === "order").map(([, a]) => a);
    expect(orders[0]).toEqual(["pinned", { ascending: false }]);
    expect(orders[1]).toEqual(["published_at", { ascending: false }]);
    expect(q.calls.find(([m]) => m === "range")?.[1]).toEqual([0, ANNOUNCEMENTS_PAGE_SIZE]);
  });
  it("pede uma linha a mais para saber se há próxima página e não a devolve", async () => {
    q.result = { data: Array.from({ length: ANNOUNCEMENTS_PAGE_SIZE + 1 }, (_, i) => row(i)), error: null };
    const page = await listAnnouncements(0);
    expect(page.items).toHaveLength(ANNOUNCEMENTS_PAGE_SIZE);
    expect(page.hasMore).toBe(true);
    q.result = { data: [row(1)], error: null };
    expect((await listAnnouncements(10)).hasMore).toBe(false);
  });
  it("erro do servidor sobe", async () => {
    q.result = { data: null as unknown as unknown[], error: new Error("boom") };
    await expect(listAnnouncements(0)).rejects.toThrow("boom");
  });
});
