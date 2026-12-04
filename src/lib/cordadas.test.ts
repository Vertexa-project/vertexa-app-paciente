import { describe, expect, it, vi } from "vitest";
import { AVATAR_ANIMALS } from "@/lib/avatar/avatarPick";
import { AVATARS, avatarOf, cordadaErrorMessage, dayLabel, inviteLink, inviteMessage, nicknameProblem, shareInvite, streakText, upText, whatsappUrl } from "./cordadas";

describe("cordadas · puro", () => {
  it("link do convite aponta para a rota /expeditions/convite/:codigo e não duplica a barra", () => {
    expect(inviteLink("https://paciente.vertexa.app.br", "ABCD2345")).toBe("https://paciente.vertexa.app.br/expeditions/convite/ABCD2345");
    expect(inviteLink("https://x.app/", "AB CD")).toBe("https://x.app/expeditions/convite/AB%20CD");
  });
  it("mensagem pronta traz a expedição, o link e o código; o WhatsApp recebe o texto codificado", () => {
    const m = inviteMessage("Hábito 21", "https://x/expeditions/convite/ABCD2345", "ABCD2345");
    expect(m).toContain("Hábito 21"); expect(m).toContain("https://x/expeditions/convite/ABCD2345"); expect(m).toContain("ABCD2345");
    expect(whatsappUrl(m)).toBe(`https://wa.me/?text=${encodeURIComponent(m)}`);
  });
  it("compartilhar: usa navigator.share; cancelar não é erro; sem suporte pede o plano B", async () => {
    const share = vi.fn(async () => {});
    expect(await shareInvite("msg", "https://l", { share } as never)).toBe("shared");
    expect(share).toHaveBeenCalledWith({ title: "Convite para a cordada", text: "msg", url: "https://l" });
    expect(await shareInvite("m", "l", { share: vi.fn(async () => { throw Object.assign(new Error("x"), { name: "AbortError" }); }) } as never)).toBe("cancelled");
    expect(await shareInvite("m", "l", { share: vi.fn(async () => { throw new Error("falhou"); }) } as never)).toBe("unsupported");
    expect(await shareInvite("m", "l", {} as never)).toBe("unsupported");
  });
  it("avatares: os 19 mascotes do servidor (mesmos do perfil), padrão tigre; águia e capivara antigas seguem com emoji", () => {
    expect(AVATARS).toHaveLength(19);
    expect(AVATARS.map((a) => a.key)).toEqual(AVATAR_ANIMALS.map((a) => a.key));
    expect(avatarOf("lobo").label).toBe("Lobo · Corrida"); expect(avatarOf("lobo").src).toBe("/avatars/lobo.webp");
    expect(avatarOf("aguia")).toMatchObject({ emoji: "🦅", src: null }); expect(avatarOf("capivara").emoji).toBe("🦫"); expect(avatarOf("não-existe").key).toBe("tigre"); expect(avatarOf(null).key).toBe("tigre");
  });
  it("textos: quem subiu, rótulo do dia, sequência", () => {
    expect(upText(1, 3)).toBe("1 de 3 já subiu"); expect(upText(2, 3)).toBe("2 de 3 já subiram");
    expect(dayLabel("subiu")).toBe("Subiu hoje"); expect(dayLabel("protegido")).toBe("Protegido"); expect(dayLabel("nao_subiu")).toBe("Ainda não subiu");
    expect(streakText(0)).toBe("Sem sequência ainda"); expect(streakText(1)).toBe("1 dia seguido da cordada"); expect(streakText(5)).toBe("5 dias seguidos da cordada");
  });
  it("apelido: 2 a 24 caracteres, sem @ nem barras", () => {
    expect(nicknameProblem("a")).toContain("pelo menos"); expect(nicknameProblem("x".repeat(25))).toContain("No máximo");
    expect(nicknameProblem("ana@mail.com")).toContain("link"); expect(nicknameProblem("Pico Azul")).toBeNull(); expect(nicknameProblem("  Ok  ")).toBeNull();
  });
  it("recusas do servidor viram texto amigável", () => {
    expect(cordadaErrorMessage({ hint: "CORDADA_FULL" })).toContain("completa");
    expect(cordadaErrorMessage({ hint: "WEEK_LIMIT" })).toContain("proteção desta semana");
    expect(cordadaErrorMessage({ hint: "NICKNAME_TAKEN" })).toContain("apelido");
    expect(cordadaErrorMessage({ hint: "ALREADY_RESPONDED" })).toContain("já foi respondido");
    expect(cordadaErrorMessage(new Error("x"))).toContain("Tente de novo");
  });
});
