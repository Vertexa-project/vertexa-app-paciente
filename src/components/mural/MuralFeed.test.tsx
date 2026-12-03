import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

const st = vi.hoisted(() => ({
  pages: [] as unknown[], list: vi.fn(), post: vi.fn(), react: vi.fn(), del: vi.fn(), report: vi.fn(), read: vi.fn(), postErr: null as unknown,
}));
vi.mock("@/lib/api", () => ({
  listMural: (...a: unknown[]) => { st.list(...a); const cursor = a[2] as { id: string } | null; return Promise.resolve(cursor ? st.pages[1] : st.pages[0]); },
  postMural: (...a: unknown[]) => { st.post(...a); return st.postErr ? Promise.reject(st.postErr) : Promise.resolve({}); },
  reactMural: (...a: unknown[]) => { st.react(...a); const kind = a[1] as string; return Promise.resolve({ post_id: a[0], kind, on: true, reactions: [{ kind: "forca", count: kind === "forca" ? 1 : 0, mine: kind === "forca" }, { kind: "aplauso", count: 0, mine: false }, { kind: "coracao", count: 0, mine: false }] }); },
  deleteMural: (...a: unknown[]) => { st.del(...a); return Promise.resolve({ deleted: true }); },
  reportMural: (...a: unknown[]) => { st.report(...a); return Promise.resolve({ reported: true, hidden_for_all: false }); },
  markMuralRead: (...a: unknown[]) => { st.read(...a); return Promise.resolve({ read: true }); },
  getMuralUnread: vi.fn(async () => ({ community: 0, cordadas: [], total: 0 })),
}));
const { default: MuralFeed } = await import("./MuralFeed");

const R0 = [{ kind: "forca", count: 0, mine: false }, { kind: "aplauso", count: 0, mine: false }, { kind: "coracao", count: 0, mine: false }];
const item = (id: string, o: Record<string, unknown> = {}) => ({ id, scope: "comunidade", body: `texto ${id}`, created_at: new Date().toISOString(), is_mine: false, author: { handle: `h-${id}`, nickname: "Pico Verde", avatar_key: "urso" }, reactions: R0, ...o });
const page = (items: unknown[], more = false) => ({ items, has_more: more, next_before_at: more ? "2026-12-03T10:00:00Z" : null, next_before_id: more ? "cursor-id" : null });
function renderIt(props: Partial<React.ComponentProps<typeof MuralFeed>> = {}) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={qc}><MuralFeed scope="comunidade" placeholder="Escreva" emptyText="Nada ainda" {...props} /></QueryClientProvider>);
}
beforeEach(() => { st.pages = [page([item("a"), item("b", { is_mine: true, author: { handle: "me", nickname: "Cao Alpino", avatar_key: "lobo" } })])]; for (const f of [st.list, st.post, st.react, st.del, st.report, st.read]) f.mockClear(); st.postErr = null; });

describe("Mural", () => {
  it("lista as mensagens só com apelido e avatar; minha tem Apagar, a dos outros tem Denunciar; nada de foto", async () => {
    const { container } = renderIt();
    const posts = await screen.findAllByTestId("mural-post");
    expect(posts).toHaveLength(2);
    expect(within(posts[0]).getByTestId("mural-author")).toHaveTextContent("Pico Verde");
    expect(within(posts[0]).getByTestId("mural-report")).toBeInTheDocument(); expect(within(posts[0]).queryByTestId("mural-delete")).toBeNull();
    expect(within(posts[1]).getByTestId("mural-delete")).toBeInTheDocument(); expect(within(posts[1]).getByTestId("mural-author")).toHaveTextContent("você");
    expect(container.querySelector("input[type=file]")).toBeNull();
    expect(container.querySelectorAll("[data-avatar]")).toHaveLength(2);
  });
  it("abrir o mural marca como lido uma vez (zera o contador)", async () => {
    renderIt();
    await screen.findAllByTestId("mural-post");
    await waitFor(() => expect(st.read).toHaveBeenCalledWith("comunidade", null));
    expect(st.read).toHaveBeenCalledTimes(1);
  });
  it("estado vazio", async () => { st.pages = [page([])]; renderIt(); expect(await screen.findByTestId("mural-empty")).toHaveTextContent("Nada ainda"); });
  it("postar: texto aparado vai ao servidor, a caixa limpa e a lista recarrega; Publicar fica desligado sem texto", async () => {
    renderIt({ scope: "cordada", cordadaId: "c1" });
    await screen.findAllByTestId("mural-post");
    const send = screen.getByTestId("mural-send");
    expect(send).toBeDisabled();
    fireEvent.change(screen.getByTestId("mural-input"), { target: { value: "  Bora subir!  " } });
    expect(send).not.toBeDisabled();
    fireEvent.click(send);
    await waitFor(() => expect(st.post).toHaveBeenCalledWith("cordada", "c1", "Bora subir!"));
    await waitFor(() => expect((screen.getByTestId("mural-input") as HTMLTextAreaElement).value).toBe(""));
    await waitFor(() => expect(st.list.mock.calls.length).toBeGreaterThan(1));
  });
  it("a caixa limita a 500 caracteres e avisa o que falta perto do limite", async () => {
    renderIt();
    await screen.findAllByTestId("mural-post");
    const input = screen.getByTestId("mural-input") as HTMLTextAreaElement;
    expect(input.maxLength).toBe(500);
    fireEvent.change(input, { target: { value: "a".repeat(470) } });
    expect(screen.getByTestId("mural-left")).toHaveTextContent("30");
  });
  it("servidor recusou (telefone no texto): mostra o motivo em português e mantém o texto", async () => {
    st.postErr = { hint: "BODY_PII" };
    renderIt();
    await screen.findAllByTestId("mural-post");
    fireEvent.change(screen.getByTestId("mural-input"), { target: { value: "zap 11 98888 7777" } });
    fireEvent.click(screen.getByTestId("mural-send"));
    expect(await screen.findByTestId("mural-error")).toHaveTextContent("Não coloque telefone, e-mail ou link");
    expect((screen.getByTestId("mural-input") as HTMLTextAreaElement).value).toBe("zap 11 98888 7777");
  });
  it("limite por minuto: avisa para esperar", async () => {
    st.postErr = { hint: "RATE_LIMIT" };
    renderIt();
    await screen.findAllByTestId("mural-post");
    fireEvent.change(screen.getByTestId("mural-input"), { target: { value: "oi" } });
    fireEvent.click(screen.getByTestId("mural-send"));
    expect(await screen.findByTestId("mural-error")).toHaveTextContent("Espere um minuto");
  });
  it("reagir liga (contagem e marca) e a mesma reação de novo é um toggle no servidor", async () => {
    renderIt();
    const [first] = await screen.findAllByTestId("mural-post");
    const btn = within(first).getByTestId("react-forca");
    expect(btn).toHaveAttribute("aria-pressed", "false");
    fireEvent.click(btn);
    await waitFor(() => expect(st.react).toHaveBeenCalledWith("a", "forca"));
    await waitFor(() => expect(within(screen.getAllByTestId("mural-post")[0]).getByTestId("react-forca")).toHaveAttribute("aria-pressed", "true"));
    expect(within(screen.getAllByTestId("mural-post")[0]).getByTestId("count-forca")).toHaveTextContent("1");
    expect(within(first).getAllByRole("button").filter((b) => b.getAttribute("data-testid")?.startsWith("react-"))).toHaveLength(3);
  });
  it("as reações usam ícone em SVG (Material Symbols), não emoji", async () => {
    renderIt();
    const [first] = await screen.findAllByTestId("mural-post");
    for (const k of ["forca", "aplauso", "coracao"]) { const b = within(first).getByTestId(`react-${k}`); expect(b.querySelector("svg")).not.toBeNull(); expect(b.textContent).not.toMatch(/\p{Extended_Pictographic}/u); }
  });
  it("apagar a minha: pede confirmação, manda ao servidor e a mensagem some", async () => {
    renderIt();
    const posts = await screen.findAllByTestId("mural-post");
    fireEvent.click(within(posts[1]).getByTestId("mural-delete"));
    fireEvent.click(await screen.findByTestId("delete-confirm"));
    await waitFor(() => expect(st.del).toHaveBeenCalledWith("b"));
    await waitFor(() => expect(screen.getAllByTestId("mural-post")).toHaveLength(1));
    expect(screen.getByTestId("mural-note")).toHaveTextContent("Mensagem apagada");
  });
  it("denunciar: escolhe o motivo, envia, a mensagem some para mim e aparece o aviso", async () => {
    renderIt();
    const posts = await screen.findAllByTestId("mural-post");
    fireEvent.click(within(posts[0]).getByTestId("mural-report"));
    expect(screen.getByTestId("report-confirm")).toBeDisabled();
    fireEvent.click(await screen.findByTestId("reason-spam"));
    fireEvent.click(screen.getByTestId("report-confirm"));
    await waitFor(() => expect(st.report).toHaveBeenCalledWith("a", "spam"));
    await waitFor(() => expect(screen.getAllByTestId("mural-post")).toHaveLength(1));
    expect(screen.getByTestId("mural-note")).toHaveTextContent("Denúncia enviada");
  });
  it("paginação: 'Ver mensagens mais antigas' pede a página seguinte pelo cursor", async () => {
    st.pages = [page([item("a")], true), page([item("z")])];
    renderIt();
    await screen.findAllByTestId("mural-post");
    fireEvent.click(screen.getByTestId("mural-more"));
    await waitFor(() => expect(screen.getAllByTestId("mural-post")).toHaveLength(2));
    expect(st.list).toHaveBeenLastCalledWith("comunidade", null, { at: "2026-12-03T10:00:00Z", id: "cursor-id" });
    expect(screen.queryByTestId("mural-more")).toBeNull();
  });
  it("cordada encerrada: só leitura, sem caixa de mensagem", async () => {
    renderIt({ scope: "cordada", cordadaId: "c1", canPost: false, closedText: "Cordada encerrada: o mural fica só para leitura." });
    await screen.findAllByTestId("mural-post");
    expect(screen.queryByTestId("mural-composer")).toBeNull();
    expect(screen.getByTestId("mural-closed")).toHaveTextContent("só para leitura");
  });
});
