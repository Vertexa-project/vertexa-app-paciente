import { describe, expect, it } from "vitest";

import { DAY_MS, markDoneLocal, readLocalState, shortcutVisible, shouldAutoShow, snoozeLocal, type InstallTutorialConfig } from "./state";
import { toInstallTutorialConfig } from "@/lib/api/installTutorial";

function memStorage() {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
}

const ON: InstallTutorialConfig = { enabled: true, snoozeDays: 3, storeLinks: { ios: null, android: null } };
const OFF: InstallTutorialConfig = { ...ON, enabled: false };
const NOW = Date.UTC(2026, 11, 18, 12);

const base = { config: ON, hasVariant: true, standalone: false, local: {}, serverDone: false, now: NOW };

describe("tutorial da tela de início: quando abre sozinho (Quadro #3297)", () => {
  it("abre no celular pelo navegador, com a configuração ligada", () => {
    expect(shouldAutoShow(base)).toBe(true);
  });
  it("não abre: configuração desligada, computador, aberto pelo ícone", () => {
    expect(shouldAutoShow({ ...base, config: OFF })).toBe(false);
    expect(shouldAutoShow({ ...base, config: null })).toBe(false);
    expect(shouldAutoShow({ ...base, hasVariant: false })).toBe(false);
    expect(shouldAutoShow({ ...base, standalone: true })).toBe(false);
  });
  it("'Já adicionei' neste aparelho ou em outro (servidor) não mostra mais", () => {
    const s = memStorage();
    markDoneLocal(s);
    expect(readLocalState(s)).toEqual({ status: "done" });
    expect(shouldAutoShow({ ...base, local: readLocalState(s) })).toBe(false);
    expect(shouldAutoShow({ ...base, serverDone: true })).toBe(false);
  });
  it("'Lembrar depois' esconde por 3 dias e volta depois do prazo", () => {
    const s = memStorage();
    const until = snoozeLocal(s, 3, NOW);
    expect(until).toBe(NOW + 3 * DAY_MS);
    const local = readLocalState(s);
    expect(shouldAutoShow({ ...base, local, now: NOW + 2 * DAY_MS })).toBe(false);
    expect(shouldAutoShow({ ...base, local, now: NOW + 3 * DAY_MS - 1 })).toBe(false);
    expect(shouldAutoShow({ ...base, local, now: NOW + 3 * DAY_MS })).toBe(true);
  });
  it("prazo 0 = volta no próximo acesso", () => {
    const s = memStorage();
    snoozeLocal(s, 0, NOW);
    expect(shouldAutoShow({ ...base, local: readLocalState(s), now: NOW + 1 })).toBe(true);
  });
  it("armazenamento estragado não quebra", () => {
    const s = memStorage();
    s.setItem("installTutorial", "{x");
    expect(readLocalState(s)).toEqual({});
  });
  it("atalho do Perfil: só com a configuração ligada, no celular e fora do ícone", () => {
    expect(shortcutVisible(ON, true, false)).toBe(true);
    expect(shortcutVisible(OFF, true, false)).toBe(false);
    expect(shortcutVisible(ON, false, false)).toBe(false);
    expect(shortcutVisible(ON, true, true)).toBe(false);
  });
  it("configuração do servidor: desligar no ambiente vence o painel; prazo padrão 3", () => {
    expect(toInstallTutorialConfig({ enabled: true, snooze_days: 5, store_links: null }, true)).toEqual({
      enabled: true,
      snoozeDays: 5,
      storeLinks: { ios: null, android: null },
    });
    expect(toInstallTutorialConfig({ enabled: true, snooze_days: 5, store_links: null }, false).enabled).toBe(false);
    expect(toInstallTutorialConfig({ enabled: false, snooze_days: null, store_links: null }, true)).toMatchObject({ enabled: false, snoozeDays: 3 });
    expect(toInstallTutorialConfig(undefined, true).enabled).toBe(false);
  });
});
