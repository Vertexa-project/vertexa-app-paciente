import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

import FollowupCard from "./FollowupCard";

const rpc = vi.fn();
vi.mock("@/lib/supabase", () => ({ supabase: { rpc: (...a: unknown[]) => rpc(...a) } }));

let me: unknown;
const show = () => render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><FollowupCard /></QueryClientProvider>);

describe("FollowupCard", () => {
  beforeEach(() => {
    rpc.mockReset();
    rpc.mockImplementation((fn: string) => Promise.resolve({ data: fn === "followup_me" ? me : null, error: null }));
  });

  it("não aparece com a régua desligada", async () => {
    me = { available: false, consent: null, clinic_name: "Clínica Teste", question: null };
    const { container } = show();
    await waitFor(() => expect(rpc).toHaveBeenCalled());
    expect(container).toBeEmptyDOMElement();
  });

  it("responde com um toque", async () => {
    me = { available: true, consent: true, clinic_name: "Clínica Teste", question: { send_id: "s1" } };
    show();
    fireEvent.click(await screen.findByRole("button", { name: "Com dificuldade" }));
    await waitFor(() => expect(rpc).toHaveBeenCalledWith("followup_reply", { p_send: "s1", p_answer: "com_dificuldade" }));
    expect(await screen.findByText(/A equipe vai falar com você/)).toBeInTheDocument();
  });

  it("pede o consentimento e permite recusar", async () => {
    me = { available: true, consent: null, clinic_name: "Clínica Teste", question: null };
    show();
    fireEvent.click(await screen.findByRole("button", { name: "Não quero" }));
    await waitFor(() => expect(rpc).toHaveBeenCalledWith("followup_my_consent", { p_granted: false }));
  });
});
