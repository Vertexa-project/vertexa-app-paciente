/**
 * Instalação em 1 toque no Android (Quadro #3297, especificação seção 5). O evento
 * `beforeinstallprompt` pode chegar antes de o React montar, por isso a escuta começa no main.tsx.
 */
export interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform?: string }>;
}

let deferred: BeforeInstallPromptEvent | null = null;
let installed = false;
let started = false;
const listeners = new Set<() => void>();

function notify() {
  listeners.forEach((fn) => fn());
}

export function startInstallPromptCapture(win: Window = window): void {
  if (started) return;
  started = true;
  win.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault(); // não mostrar o banner padrão do navegador
    deferred = e as BeforeInstallPromptEvent;
    notify();
  });
  win.addEventListener("appinstalled", () => {
    installed = true;
    deferred = null;
    notify();
  });
}

export function canPromptInstall(): boolean {
  return deferred !== null;
}

export function wasAppInstalled(): boolean {
  return installed;
}

export function subscribeInstallPrompt(fn: () => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

/** Abre a janela nativa. Sem o evento guardado, devolve "unavailable". */
export async function promptInstall(): Promise<"accepted" | "dismissed" | "unavailable"> {
  const ev = deferred;
  if (!ev) return "unavailable";
  deferred = null; // o evento só pode ser usado uma vez
  notify();
  try {
    await ev.prompt();
    const choice = await ev.userChoice;
    return choice.outcome === "accepted" ? "accepted" : "dismissed";
  } catch {
    return "dismissed";
  }
}

/** Só para os testes. */
export function __resetInstallPromptForTests(): void {
  deferred = null;
  installed = false;
  started = false;
  listeners.clear();
}
