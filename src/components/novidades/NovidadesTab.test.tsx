import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

const api = vi.hoisted(() => ({ listAnnouncements: vi.fn() }));
vi.mock("@/lib/api/novidades", async (orig) => ({ ...(await orig<typeof import("@/lib/api/novidades")>()), ...api }));
const tour = vi.hoisted(() => ({ openTour: vi.fn(), open: vi.fn() }));
vi.mock("@/components/onboarding/tutorialContext", () => ({
  useOnboardingTutorialControls: () => ({ available: true, hasVideo: false, open: tour.open, openTour: tour.openTour }),
}));

const { default: NovidadesTab } = await import("./NovidadesTab");

const A = (id: string, o: Record<string, unknown> = {}) => ({ id, title: `Aviso ${id}`, body: `Texto do aviso ${id}`, pinned: false, published_at: "2026-12-10T12:00:00Z", ...o });
const renderIt = () => render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><NovidadesTab /></QueryClientProvider>);

beforeEach(() => {
  tour.openTour.mockReset(); tour.open.mockReset(); api.listAnnouncements.mockReset();
  api.listAnnouncements.mockResolvedValue({ items: [A("1", { pinned: true }), A("2")], hasMore: false });
});

describe("Novidades · post fixo «Aprenda a usar o app»", () => {
  it("fica no topo antes de qualquer aviso e abre o passo a passo direto", async () => {
    renderIt();
    const post = screen.getByTestId("aprenda-post");
    expect(post).toHaveTextContent("Aprenda a usar o app");
    const cards = await screen.findAllByTestId("novidade");
    expect(post.compareDocumentPosition(cards[0]) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    fireEvent.click(post);
    expect(tour.openTour).toHaveBeenCalledTimes(1);
    expect(tour.open).not.toHaveBeenCalled();
  });
  it("continua no topo e clicável com os avisos vazios ou com erro (não depende do banco)", async () => {
    api.listAnnouncements.mockRejectedValue(new Error("x"));
    renderIt();
    expect(screen.getByTestId("aprenda-post")).toBeInTheDocument();
    expect(await screen.findByTestId("novidades-erro")).toHaveTextContent("Não foi possível carregar");
    fireEvent.click(screen.getByTestId("aprenda-post"));
    expect(tour.openTour).toHaveBeenCalled();
  });
  it("toque de 44 px ou mais no post, no Ler mais e no Ver mais", async () => {
    api.listAnnouncements.mockResolvedValue({ items: [A("1", { body: "x".repeat(300) })], hasMore: true });
    renderIt();
    expect(screen.getByTestId("aprenda-post").className).toMatch(/min-h-\[88px\]/);
    expect((await screen.findByTestId("novidade-mais")).className).toMatch(/min-h-11/);
    expect(screen.getByTestId("novidades-mais").className).toMatch(/min-h-11/);
  });
});

describe("Novidades · avisos da clínica", () => {
  it("mostra título, texto, data e a marca Fixado na ordem que o servidor entregou", async () => {
    renderIt();
    const cards = await screen.findAllByTestId("novidade");
    expect(cards).toHaveLength(2);
    expect(within(cards[0]).getByTestId("novidade-fixado")).toHaveTextContent("Fixado");
    expect(within(cards[0]).getByTestId("novidade-titulo")).toHaveTextContent("Aviso 1");
    expect(cards[0]).toHaveTextContent("10/12/2026");
    expect(within(cards[1]).queryByTestId("novidade-fixado")).toBeNull();
  });
  it("sem avisos: explica por quê e o post fixo segue lá", async () => {
    api.listAnnouncements.mockResolvedValue({ items: [], hasMore: false });
    renderIt();
    expect(await screen.findByTestId("novidades-vazio")).toHaveTextContent("Ainda não há avisos da sua clínica");
    expect(screen.getByTestId("novidades-vazio")).toHaveTextContent("a clínica publicar");
    expect(screen.getByTestId("aprenda-post")).toBeInTheDocument();
  });
  it("paginado: «Ver mais avisos» pede a página seguinte e some quando acaba", async () => {
    api.listAnnouncements
      .mockResolvedValueOnce({ items: [A("1"), A("2")], hasMore: true })
      .mockResolvedValueOnce({ items: [A("3")], hasMore: false });
    renderIt();
    expect(await screen.findAllByTestId("novidade")).toHaveLength(2);
    fireEvent.click(screen.getByTestId("novidades-mais"));
    await waitFor(() => expect(screen.getAllByTestId("novidade")).toHaveLength(3));
    expect(api.listAnnouncements).toHaveBeenNthCalledWith(2, 10);
    expect(screen.queryByTestId("novidades-mais")).toBeNull();
  });
  it("texto longo vem recolhido com Ler mais / Ler menos; texto curto não tem o botão", async () => {
    api.listAnnouncements.mockResolvedValue({ items: [A("1", { body: "y".repeat(500) }), A("2")], hasMore: false });
    renderIt();
    const [longo, curto] = await screen.findAllByTestId("novidade");
    expect(within(longo).getByTestId("novidade-texto").className).toMatch(/line-clamp-4/);
    fireEvent.click(within(longo).getByTestId("novidade-mais"));
    expect(within(longo).getByTestId("novidade-texto").className).not.toMatch(/line-clamp-4/);
    expect(within(longo).getByTestId("novidade-mais")).toHaveTextContent("Ler menos");
    expect(within(curto).queryByTestId("novidade-mais")).toBeNull();
  });
  it("texto do aviso é só texto: tag HTML aparece como texto, não vira elemento", async () => {
    api.listAnnouncements.mockResolvedValue({ items: [A("1", { body: "<b>oi</b><img src=x onerror=alert(1)>" })], hasMore: false });
    renderIt();
    const t = await screen.findByTestId("novidade-texto");
    expect(t.querySelector("b, img")).toBeNull();
    expect(t).toHaveTextContent("<b>oi</b>");
  });
  it("erro: Tentar de novo recarrega", async () => {
    api.listAnnouncements.mockRejectedValueOnce(new Error("x")).mockRejectedValueOnce(new Error("x")).mockResolvedValueOnce({ items: [A("9")], hasMore: false });
    renderIt();
    fireEvent.click(await screen.findByText("Tentar de novo"));
    expect(await screen.findByTestId("novidade")).toHaveTextContent("Aviso 9");
  });
});
