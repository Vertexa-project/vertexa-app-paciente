import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

const st = vi.hoisted(() => ({ ach: null as unknown, throws: false, seen: vi.fn(), anim: [] as string[] }));
vi.mock("@/lib/api", () => ({
  getMyAchievements: vi.fn(async () => { if (st.throws) throw new Error("x"); return st.ach; }),
  markAchievementsSeen: (k: string[]) => { st.seen(k); return Promise.resolve(k); },
}));
const api = {
  config: vi.fn(), medalhaSVG: (id: string, o?: { bloqueado?: boolean }) => `<svg data-id="${id}" data-bloq="${o?.bloqueado ? 1 : 0}"></svg>`,
  passaporteHTML: (c: Record<string, string>) => `<div data-testid="pp" data-ids="${Object.keys(c).sort().join(",")}"></div>`,
  selo: vi.fn(async (id: string) => { st.anim.push(`selo:${id}`); return { acao: "continuar" }; }),
  medalha: vi.fn(async (id: string) => { st.anim.push(`medalha:${id}`); return { acao: "continuar" }; }),
  dia: vi.fn(), cume: vi.fn(),
};
vi.mock("@/lib/conquistas/loader", () => ({ CONQUISTAS_BASE: "/conquistas/", carregarConquistas: () => Promise.resolve(api) }));
const { default: SelosTab } = await import("./SelosTab");

const A = (o: Record<string, unknown> = {}) => ({ enabled: true, items: [], progress: { "sequencia-30": [7, 30] }, medal_animated_today: false, altitude: { days: 700, bonus: 100, total: 800 }, ...o });
const it_ = (kind: string, key: string, visto: string | null, em = "2026-12-03T12:00:00Z") => ({ kind, key, nivel: kind === "selo" ? 0 : 1, bonus_meters: 0, conquistado_em: em, visto_em: visto });
function renderIt() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={qc}><MemoryRouter><SelosTab /></MemoryRouter></QueryClientProvider>);
}
beforeEach(() => { st.ach = A(); st.throws = false; st.seen.mockClear(); st.anim.length = 0; });

describe("Aba Selos", () => {
  it("Passaporte com os selos do servidor e contagem; Medalhas com 21 visíveis, as ganhas com data e as outras com barra", async () => {
    st.ach = A({ items: [it_("selo", "exp-natal", "2026-12-03T13:00:00Z", "2026-12-24T12:00:00Z"), it_("medalha", "sequencia-7", "2026-12-03T13:00:00Z")] });
    const { container } = renderIt();
    await waitFor(() => expect(screen.getByTestId("pp").getAttribute("data-ids")).toBe("exp-natal"));
    expect(screen.getByRole("tab", { name: "Passaporte · 1/23" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("tab", { name: "Medalhas · 1/21" }));
    await waitFor(() => expect(container.querySelectorAll("li")).toHaveLength(21));
    expect(screen.getByText("03/12/2026")).toBeInTheDocument();
    expect(screen.getByText("7 de 30")).toBeInTheDocument();          // progresso de 30 Dias Sem Falhar vem do servidor
    expect(st.anim).toEqual([]);                                      // tudo já visto: nada anima
  });
  it("conquista pendente anima ao abrir e grava visto_em (selo; e 1 medalha por dia: a outra vira aviso, sem visto)", async () => {
    st.ach = A({ items: [it_("selo", "exp-natal", null), it_("medalha", "sequencia-7", null), it_("medalha", "sequencia-30", null)] });
    renderIt();
    await waitFor(() => expect(st.anim).toHaveLength(2));
    expect(st.anim[0]).toBe("selo:exp-natal");
    expect(st.anim[1]).toBe("medalha:sequencia-30");                  // a de maior nível
    await waitFor(() => expect(st.seen).toHaveBeenCalledTimes(2));
    expect(st.seen.mock.calls.map((c) => c[0])).toEqual([["exp-natal"], ["sequencia-30"]]);
    expect(await screen.findByTestId("selos-aviso")).toHaveTextContent("Nova medalha no perfil");
  });
  it("já houve medalha animada hoje: nenhuma medalha anima, todas viram aviso e nada é marcado como visto", async () => {
    st.ach = A({ medal_animated_today: true, items: [it_("medalha", "sequencia-7", null), it_("medalha", "sequencia-30", null)] });
    renderIt();
    expect(await screen.findByTestId("selos-aviso")).toHaveTextContent("2 novas medalhas no perfil");
    expect(st.anim).toEqual([]); expect(st.seen).not.toHaveBeenCalled();
  });
  it("medalha de passos nunca anima nem aparece", async () => {
    st.ach = A({ items: [it_("medalha", "passos-10k", null)] });
    renderIt(); await screen.findByTestId("selos-tab");
    await new Promise((r) => setTimeout(r, 20));
    expect(st.anim).toEqual([]); expect(st.seen).not.toHaveBeenCalled();
  });
  it("clínica sem Expedições e erro de rede têm aviso próprio", async () => {
    st.ach = { enabled: false, items: [] };
    const a = renderIt(); expect(await screen.findByTestId("selos-off")).toBeInTheDocument(); a.unmount();
    st.throws = true; renderIt(); expect(await screen.findByTestId("selos-erro")).toHaveTextContent("Não foi possível"); expect(screen.getByRole("button", { name: "Tentar de novo" })).toBeInTheDocument();
  });
});
