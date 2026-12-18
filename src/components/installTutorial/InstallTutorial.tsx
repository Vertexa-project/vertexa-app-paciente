import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useLocation } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ArrowDown, Smartphone, X } from "lucide-react";

import { useOnboardingTutorialControls } from "@/components/onboarding/tutorialContext";
import {
  getInstallTutorialConfig,
  getMyInstallTutorialDone,
  logInstallTutorialEvent,
  type InstallTutorialEvent,
} from "@/lib/api/installTutorial";
import {
  detectDevice,
  isStandaloneDisplay,
  manualVariant,
  pickVariant,
  showSamsungHint,
  type InstallVariant,
} from "@/lib/installTutorial/detect";
import { canPromptInstall, promptInstall, subscribeInstallPrompt, wasAppInstalled } from "@/lib/installTutorial/installPrompt";
import { markDoneLocal, readLocalState, shortcutVisible, shouldAutoShow, snoozeLocal } from "@/lib/installTutorial/state";
import {
  DONE_TOAST,
  INTRO,
  NAMES_NOTE,
  SAMSUNG_HINT,
  STEPS,
  TEXT_B,
  TEXT_B_IN_APP,
  TEXT_C,
  TEXT_D,
  VARIANT_TITLE,
  splitBold,
} from "./content";
import { InstallTutorialContext, type InstallTutorialControls } from "./installTutorialContext";
import { StepHint } from "./StepHint";

const CONFIG_KEY = ["installTutorial", "config"] as const;
const DONE_KEY = ["installTutorial", "done"] as const;

/** O tutorial abre sozinho no máximo uma vez por carregamento do app. */
let autoShownThisLoad = false;
export function __resetInstallTutorialAutoShowForTests() {
  autoShownThisLoad = false;
}

function safeStorage(): Storage | undefined {
  try {
    return typeof window !== "undefined" ? window.localStorage : undefined;
  } catch {
    return undefined;
  }
}

function Rich({ text }: { text: string }) {
  return (
    <>
      {splitBold(text).map((p, i) =>
        p.bold ? (
          <strong key={i} className="font-semibold text-foreground">
            {p.text}
          </strong>
        ) : (
          <span key={i}>{p.text}</span>
        ),
      )}
    </>
  );
}

type Screen = null | "intro" | InstallVariant;

/**
 * Tutorial "Adicione o Vertexa à sua tela de início" (Quadro #3297). Abre sozinho no Início, depois
 * do login, no celular pelo navegador; nunca aberto pelo ícone, no computador ou com a configuração
 * desligada. "Já adicionei" (ou a instalação aceita) não mostra mais; "Lembrar depois" e o X
 * escondem pelo prazo da configuração. O Perfil abre de novo pelo atalho.
 */
export function InstallTutorialProvider({ children }: { children: ReactNode }) {
  const qc = useQueryClient();
  const location = useLocation();
  const tour = useOnboardingTutorialControls();
  const config = useQuery({ queryKey: CONFIG_KEY, queryFn: getInstallTutorialConfig, staleTime: 5 * 60_000, retry: 1 });
  const enabled = config.data?.enabled === true;
  const serverDone = useQuery({ queryKey: DONE_KEY, queryFn: getMyInstallTutorialDone, enabled, staleTime: 10 * 60_000, retry: false });

  const device = useMemo(
    () =>
      typeof navigator === "undefined"
        ? detectDevice("")
        : detectDevice(navigator.userAgent || "", navigator.platform || "", navigator.maxTouchPoints || 0),
    [],
  );
  const standalone = useMemo(() => (typeof window === "undefined" ? false : isStandaloneDisplay(window)), []);
  const [canPrompt, setCanPrompt] = useState(canPromptInstall);
  const [screen, setScreen] = useState<Screen>(null);
  const [copyFallback, setCopyFallback] = useState<string | null>(null);
  const [installing, setInstalling] = useState(false);
  const titleRef = useRef<HTMLHeadingElement>(null);

  const variantNow = pickVariant(device, canPrompt);
  const hasVariant = manualVariant(device) !== null;
  const variantRef = useRef<InstallVariant | null>(variantNow);
  variantRef.current = typeof screen === "string" && screen !== "intro" ? screen : variantNow;

  const log = useCallback((event: InstallTutorialEvent, variant: InstallVariant | null = variantRef.current) => {
    void logInstallTutorialEvent(event, variant).catch(() => undefined);
  }, []);

  const markDone = useCallback(
    (event: InstallTutorialEvent) => {
      markDoneLocal(safeStorage());
      qc.setQueryData(DONE_KEY, true);
      log(event);
      setScreen(null);
      toast.success(DONE_TOAST);
    },
    [qc, log],
  );

  // Instalação em 1 toque (Android): o botão Instalar aparece quando o navegador oferece.
  useEffect(
    () =>
      subscribeInstallPrompt(() => {
        setCanPrompt(canPromptInstall());
        if (wasAppInstalled()) {
          markDoneLocal(safeStorage());
          qc.setQueryData(DONE_KEY, true);
          log("app_installed");
        }
      }),
    [qc, log],
  );

  // Abre sozinho no Início depois do login (uma vez por carregamento), sem cobrir o passo a passo do app.
  const settled = config.isSuccess && (!enabled || serverDone.isSuccess || serverDone.isError);
  useEffect(() => {
    if (autoShownThisLoad || !settled || tour.busy || screen !== null) return;
    if (location.pathname !== "/home") return;
    const show = shouldAutoShow({
      config: config.data,
      hasVariant,
      standalone,
      local: readLocalState(safeStorage()),
      serverDone: serverDone.data === true,
      now: Date.now(),
    });
    if (!show) return;
    autoShownThisLoad = true;
    setScreen("intro");
    log("shown", variantNow);
  }, [settled, tour.busy, screen, location.pathname, config.data, hasVariant, standalone, serverDone.data, log, variantNow]);

  useEffect(() => {
    if (screen !== null) titleRef.current?.focus();
  }, [screen]);

  const snooze = useCallback(() => {
    snoozeLocal(safeStorage(), config.data?.snoozeDays ?? 3, Date.now());
    log("snoozed");
    setScreen(null);
    setCopyFallback(null);
  }, [config.data?.snoozeDays, log]);

  useEffect(() => {
    if (screen === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") snooze();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [screen, snooze]);

  const available = shortcutVisible(config.data, hasVariant, standalone);
  const controls = useMemo<InstallTutorialControls>(
    () => ({
      available,
      open: () => {
        const v = pickVariant(device, canPromptInstall());
        if (!v) return;
        setScreen(v);
        log("opened_from_menu", v);
      },
    }),
    [available, device, log],
  );

  const copyLink = useCallback(async () => {
    const link = `${window.location.origin}/home`;
    try {
      await navigator.clipboard.writeText(link);
      setCopyFallback(null);
      toast.success("Link copiado. Agora abra o navegador e cole na barra de endereço.");
    } catch {
      setCopyFallback(link);
    }
  }, []);

  const install = useCallback(async () => {
    log("install_tapped", "D");
    setInstalling(true);
    const outcome = await promptInstall();
    setInstalling(false);
    if (outcome === "accepted") {
      markDone("install_accepted");
      return;
    }
    if (outcome === "dismissed") log("install_dismissed", "D");
    setScreen(manualVariant(device));
  }, [device, log, markDone]);

  const primaryBtn =
    "flex min-h-12 w-full items-center justify-center rounded-xl bg-primary px-4 text-base font-semibold text-primary-foreground disabled:opacity-60";
  const secondaryBtn = "flex min-h-12 w-full items-center justify-center rounded-xl border border-border px-4 text-base font-semibold text-foreground";
  const ghostBtn = "flex min-h-11 w-full items-center justify-center rounded-xl px-4 text-sm font-medium text-muted-foreground";

  const remindBtn = (
    <button type="button" onClick={snooze} className={ghostBtn} data-testid="install-remind">
      Lembrar depois
    </button>
  );
  const doneBtn = (
    <button type="button" onClick={() => markDone("done")} className={primaryBtn} data-testid="install-done">
      Já adicionei
    </button>
  );
  const copyBtn = (
    <button type="button" onClick={copyLink} className={primaryBtn} data-testid="install-copy">
      Copiar link
    </button>
  );

  let title = "";
  let body: ReactNode = null;
  let footer: ReactNode = null;

  if (screen === "intro") {
    title = INTRO.title;
    body = (
      <div className="flex min-h-full flex-col items-center justify-center gap-6 py-6 text-center">
        <img src="/icon-192.png" alt="Ícone do Vertexa" className="h-24 w-24 rounded-3xl shadow-lg" />
        <p className="max-w-xs text-lg text-muted-foreground">{INTRO.text}</p>
        <StepHint kind="home-icon" />
      </div>
    );
    footer = (
      <>
        <button
          type="button"
          onClick={() => setScreen(pickVariant(device, canPromptInstall()))}
          className={primaryBtn}
          data-testid="install-show-me"
        >
          Me mostre como
        </button>
        {remindBtn}
      </>
    );
  } else if (screen === "B" || screen === "C") {
    title = VARIANT_TITLE[screen];
    body = (
      <div className="flex flex-col gap-3 pt-2 text-base text-muted-foreground">
        <p>
          <Rich text={screen === "B" ? TEXT_B : TEXT_C} />
        </p>
        {screen === "B" && device.inApp ? (
          <p>
            <Rich text={TEXT_B_IN_APP} />
          </p>
        ) : null}
        {copyFallback ? (
          <div className="rounded-xl border border-border p-3 text-sm">
            <p className="mb-1">Copie este link:</p>
            <input
              readOnly
              value={copyFallback}
              onFocus={(e) => e.currentTarget.select()}
              className="w-full rounded-md bg-muted px-2 py-1.5 text-foreground"
              aria-label="Link do Vertexa"
            />
          </div>
        ) : null}
      </div>
    );
    footer = (
      <>
        {copyBtn}
        {screen === "B" ? (
          <button type="button" onClick={() => setScreen("A")} className={secondaryBtn} data-testid="install-in-safari">
            Já estou no Safari
          </button>
        ) : null}
        {remindBtn}
      </>
    );
  } else if (screen === "D") {
    title = VARIANT_TITLE.D;
    body = (
      <div className="flex flex-col items-center gap-5 pt-4 text-center">
        <img src="/icon-192.png" alt="Ícone do Vertexa" className="h-20 w-20 rounded-2xl shadow-lg" />
        <p className="text-base text-muted-foreground">
          <Rich text={TEXT_D} />
        </p>
        <StepHint kind="confirm-install" />
      </div>
    );
    footer = (
      <>
        <button type="button" onClick={install} disabled={installing} className={primaryBtn} data-testid="install-native">
          Instalar
        </button>
        {remindBtn}
      </>
    );
  } else if (screen === "A" || screen === "E" || screen === "F") {
    title = VARIANT_TITLE[screen];
    const steps = STEPS[screen] ?? [];
    body = (
      <div className="flex flex-col gap-5 pt-2">
        {screen === "F" && showSamsungHint(device) ? (
          <button
            type="button"
            onClick={() => setScreen("E")}
            className="self-start text-sm font-semibold text-primary underline underline-offset-4"
            data-testid="install-samsung-hint"
          >
            {SAMSUNG_HINT}
          </button>
        ) : null}
        <ol className="flex flex-col gap-5">
          {steps.map((s, i) => (
            <li key={i} className="flex flex-col gap-2" data-testid="install-step">
              <div className="flex gap-3">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary text-sm font-bold text-primary-foreground">
                  {i + 1}
                </span>
                <p className="text-[15px] leading-snug text-muted-foreground">
                  <Rich text={s.text} />
                </p>
              </div>
              <StepHint kind={s.hint} />
            </li>
          ))}
        </ol>
        <p className="text-xs text-muted-foreground">{NAMES_NOTE}</p>
      </div>
    );
    footer = (
      <>
        {doneBtn}
        {remindBtn}
        {screen === "A" ? (
          <div className="flex flex-col items-center gap-0.5 pt-1 text-xs font-medium text-primary" data-testid="install-safari-arrow">
            <span>O botão Compartilhar fica aqui embaixo, na barra do Safari</span>
            <ArrowDown size={28} strokeWidth={3} className="install-nudge-down" aria-hidden />
          </div>
        ) : null}
      </>
    );
  }

  return (
    <InstallTutorialContext.Provider value={controls}>
      {children}
      {screen !== null ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="install-tutorial-title"
          data-testid="install-tutorial"
          data-variant={screen}
          className="fixed inset-0 z-[70] flex flex-col bg-background"
          style={{ paddingTop: "env(safe-area-inset-top)", paddingBottom: "env(safe-area-inset-bottom)" }}
        >
          <div className="flex items-start gap-3 px-5 pt-4">
            <Smartphone size={22} className="mt-1 shrink-0 text-primary" aria-hidden />
            <h2
              id="install-tutorial-title"
              ref={titleRef}
              tabIndex={-1}
              className="flex-1 text-xl font-bold leading-tight text-foreground outline-none"
            >
              {title}
            </h2>
            <button
              type="button"
              onClick={snooze}
              aria-label="Fechar"
              className="-mr-2 flex h-11 w-11 items-center justify-center rounded-full text-muted-foreground"
              data-testid="install-close"
            >
              <X size={22} />
            </button>
          </div>
          <div className="flex-1 overflow-y-auto px-5 pb-4">{body}</div>
          <div className="flex flex-col gap-2 border-t border-border px-5 pb-3 pt-3">{footer}</div>
        </div>
      ) : null}
    </InstallTutorialContext.Provider>
  );
}
