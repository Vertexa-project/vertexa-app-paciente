import { existsSync, statSync } from "node:fs";
import { describe, expect, it } from "vitest";

import { AVATAR_ANIMALS, AVATAR_BGS, normalizeAvatarPick, resolveAvatarView } from "./avatarPick";

describe("normalizeAvatarPick", () => {
  it("aceita os 19 mascotes e as 5 cores (cor volta em maiúsculas)", () => {
    expect(AVATAR_ANIMALS).toHaveLength(19);
    expect(AVATAR_BGS).toHaveLength(5);
    for (const a of AVATAR_ANIMALS) for (const bg of AVATAR_BGS) expect(normalizeAvatarPick(a.key, bg)).toEqual({ key: a.key, bg });
    expect(normalizeAvatarPick("tigre", "#ffede8")).toEqual({ key: "tigre", bg: "#FFEDE8" });
  });
  it("recusa bichinho ou cor fora da lista, ou ausente", () => {
    expect(normalizeAvatarPick("dragao", "#E6F6EE")).toBeNull();
    expect(normalizeAvatarPick("tigre", "#123456")).toBeNull();
    expect(normalizeAvatarPick("tigre", null)).toBeNull();
    expect(normalizeAvatarPick(undefined, "#E6F6EE")).toBeNull();
  });
});

describe("lista de avatares (Quadro #2357)", () => {
  it("9 bichinhos + 10 esportivos, keys sem acento e únicas, rótulos para leigo", () => {
    expect(AVATAR_ANIMALS.filter((a) => a.group === "bichinhos")).toHaveLength(9);
    expect(AVATAR_ANIMALS.filter((a) => a.group === "esportivos")).toHaveLength(10);
    const keys = AVATAR_ANIMALS.map((a) => a.key);
    expect(new Set(keys).size).toBe(19);
    for (const k of keys) expect(k).toMatch(/^[a-z_]+$/);
    expect(keys.slice(0, 8)).toEqual(["raposa", "tigre", "panda", "coruja", "coala", "leao", "pinguim", "sapo"]); // as 8 antigas mantêm a key
    expect(AVATAR_ANIMALS.find((a) => a.key === "gorila")?.label).toBe("Gorila · Boxe");
    expect(AVATAR_ANIMALS.find((a) => a.key === "onca")?.label).toBe("Onça · Jiu-Jitsu");
  });
  it("cada key tem o arquivo de 160 px e o de 384 px (@2x) em public/avatars", () => {
    for (const a of AVATAR_ANIMALS) {
      expect(a.src).toBe(`/avatars/${a.key}.webp`);
      expect(existsSync(`public${a.src}`), a.src).toBe(true);
      expect(existsSync(`public/avatars/${a.key}@2x.webp`), `${a.key}@2x`).toBe(true);
      expect(statSync(`public${a.src}`).size).toBeLessThan(40_000);
      expect(statSync(`public/avatars/${a.key}@2x.webp`).size).toBeLessThan(40_000);
    }
  });
});

describe("resolveAvatarView", () => {
  const pick = { key: "panda", bg: "#EAF0FD" };
  it("kind=avatar mostra o avatar, mesmo havendo foto", () => {
    expect(resolveAvatarView({ kind: "avatar", ...pick, avatarPath: "x/y.webp" })).toMatchObject({ type: "avatar", key: "panda", label: "Panda", src: "/avatars/panda.webp" });
  });
  it("kind=photo mostra a foto; sem foto cai no avatar; sem nada, iniciais", () => {
    expect(resolveAvatarView({ kind: "photo", ...pick, avatarPath: "x/y.webp" })).toEqual({ type: "photo" });
    expect(resolveAvatarView({ kind: "photo", ...pick })).toMatchObject({ type: "avatar" });
    expect(resolveAvatarView({ kind: "photo" })).toEqual({ type: "initials" });
  });
  it("sem kind (conta antiga): foto se houver (inclui legado), senão iniciais", () => {
    expect(resolveAvatarView({ legacyUrl: "https://x/a.png" })).toEqual({ type: "photo" });
    expect(resolveAvatarView({})).toEqual({ type: "initials" });
  });
  it("kind=avatar com dado inválido não quebra", () => {
    expect(resolveAvatarView({ kind: "avatar", key: "dragao", bg: "#fff" })).toEqual({ type: "initials" });
    expect(resolveAvatarView({ kind: "avatar", key: "dragao", bg: "#fff", avatarPath: "p" })).toEqual({ type: "photo" });
  });
});
