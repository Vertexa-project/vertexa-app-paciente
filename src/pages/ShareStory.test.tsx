import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

const m = vi.hoisted(() => ({
  enabled: true,
  post: vi.fn(async (..._a: unknown[]) => ({})),
  draw: vi.fn(async (..._a: unknown[]) => new Blob(["x"], { type: "image/png" }) as Blob | null),
  share: vi.fn(async (..._a: unknown[]) => "shared" as string),
}));
vi.mock("@/lib/api", () => ({ postMural: (...a: unknown[]) => m.post(...a), getMyClinicBrand: async () => ({ name: "Clínica X", clinicId: "c" }), getExpeditionsHub: async () => ({ enabled: m.enabled }) }));
vi.mock("@/lib/weeklyCard", () => ({ shareOrDownload: (...a: unknown[]) => m.share(...a), wrapLines: () => [] }));
vi.mock("@/lib/workoutShare", async (orig) => ({ ...(await orig<typeof import("@/lib/workoutShare")>()), drawWorkoutShare: (...a: unknown[]) => m.draw(...a) }));
vi.mock("@/components/ClinicBadge", () => ({ default: () => null }));

const { default: ShareStory } = await import("./ShareStory");
const DATA = { title: "Treino A · Costas", exercises: 3, sets: 9, minutes: 41, volumeKg: 1200, kcal: 300, dateISO: "2026-12-15", clinicName: null };

function open(state: unknown = { workoutShare: DATA }) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(<QueryClientProvider client={qc}><MemoryRouter initialEntries={[{ pathname: "/share", search: "?type=workout", state }]}><ShareStory /></MemoryRouter></QueryClientProvider>);
}
beforeEach(() => { m.enabled = true; m.post.mockClear(); m.draw.mockClear(); m.share.mockClear(); sessionStorage.clear(); URL.createObjectURL = vi.fn(() => "blob:x"); URL.revokeObjectURL = vi.fn(); });
afterEach(cleanup);

describe("Compartilhar treino concluído", () => {
  it("mostra o cartão com dados reais e nenhum botão 'Em breve' no treino", async () => {
    open();
    const card = await screen.findByTestId("workout-card");
    expect(card).toHaveTextContent("Treino A · Costas");
    expect(card).toHaveTextContent("41"); expect(card).toHaveTextContent("1.200");
    await waitFor(() => expect(card).toHaveTextContent("Clínica X"));
    expect(document.body.textContent).not.toMatch(/em breve/i);
  });
  it("Compartilhar gera a imagem no formato escolhido (Story) e chama o share com o arquivo", async () => {
    open();
    fireEvent.click(await screen.findByTestId("share-btn"));
    await waitFor(() => expect(m.share).toHaveBeenCalled());
    expect(m.draw.mock.calls[0][0]).toMatchObject({ title: "Treino A · Costas", sets: 9, minutes: 41 });
    expect(m.draw.mock.calls[0][1]).toBe("story");
    expect(m.share.mock.calls[0][1]).toBe("treino-2026-12-15-story.png");
    expect(await screen.findByTestId("share-msg")).toHaveTextContent("Treino compartilhado.");
  });
  it("WhatsApp gera 'whatsapp'; sem suporte a share a imagem é baixada e o aviso diz isso", async () => {
    m.share.mockResolvedValueOnce("downloaded");
    open();
    fireEvent.click(await screen.findByRole("button", { name: "WhatsApp" }));
    fireEvent.click(screen.getByTestId("share-btn"));
    expect(await screen.findByTestId("share-msg")).toHaveTextContent("foi salva");
    expect(m.draw.mock.calls[0][1]).toBe("whatsapp");
  });
  it("Baixar imagem salva sem abrir o share", async () => {
    open();
    fireEvent.click(await screen.findByTestId("download-btn"));
    expect(await screen.findByTestId("share-msg")).toHaveTextContent("Imagem salva");
    expect(m.share).not.toHaveBeenCalled();
  });
  it("falha ao gerar a imagem mostra erro claro", async () => {
    m.draw.mockResolvedValueOnce(null);
    open();
    fireEvent.click(await screen.findByTestId("share-btn"));
    expect(await screen.findByRole("alert")).toHaveTextContent("Não foi possível gerar a imagem");
  });
  it("Postar no mural pede confirmação, publica texto na comunidade e avisa sucesso", async () => {
    open();
    await waitFor(() => expect(screen.getByTestId("post-btn")).not.toBeDisabled());
    fireEvent.click(screen.getByTestId("post-btn"));
    expect(m.post).not.toHaveBeenCalled();
    expect(screen.getByTestId("post-text")).toHaveTextContent("Treino concluído: Treino A · Costas.");
    fireEvent.click(screen.getByTestId("post-confirm-btn"));
    await waitFor(() => expect(m.post).toHaveBeenCalledWith("comunidade", null, expect.stringContaining("Treino A · Costas")));
    expect(await screen.findByTestId("share-msg")).toHaveTextContent("Publicado no mural da sua clínica.");
    expect(screen.getByTestId("post-btn")).toBeDisabled();
  });
  it("erro do servidor (limite por minuto) vira mensagem clara e permite tentar de novo", async () => {
    m.post.mockRejectedValueOnce({ hint: "RATE_LIMIT" });
    open();
    await waitFor(() => expect(screen.getByTestId("post-btn")).not.toBeDisabled());
    fireEvent.click(screen.getByTestId("post-btn"));
    fireEvent.click(screen.getByTestId("post-confirm-btn"));
    expect(await screen.findByRole("alert")).toHaveTextContent("muitas mensagens");
    expect(screen.getByTestId("post-confirm-btn")).not.toBeDisabled();
  });
  it("clínica sem comunidade: botão desabilitado e explicação", async () => {
    m.enabled = false;
    open();
    expect(await screen.findByTestId("no-community")).toBeInTheDocument();
    expect(screen.getByTestId("post-btn")).toBeDisabled();
  });
  it("sem treino concluído: explica e não oferece compartilhar", async () => {
    open(null);
    expect(await screen.findByTestId("no-workout")).toBeInTheDocument();
    expect(screen.queryByTestId("share-btn")).toBeNull();
  });
  it("endereço antigo da evolução cai na escolha, sem peça com número inventado", () => {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(<QueryClientProvider client={qc}><MemoryRouter initialEntries={["/share?type=evolution"]}><ShareStory /></MemoryRouter></QueryClientProvider>);
    expect(screen.getByText("Treino concluído")).toBeInTheDocument();
    expect(document.body.textContent).not.toMatch(/92%|kg perdidos|Evolução mensal|em breve/i);
  });
});
