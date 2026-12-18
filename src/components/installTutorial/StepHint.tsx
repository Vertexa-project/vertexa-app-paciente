/**
 * Ilustração de cada passo (Quadro #3297): um pedaço da tela do navegador com o botão onde tocar
 * destacado em laranja e uma seta laranja animada. Desenho simples em HTML, sem imagem externa.
 */
import type { ReactNode } from "react";
import { ArrowDown, ArrowRight, ArrowUp, ChevronLeft, ChevronRight, Copy, Download, Menu, MoreHorizontal, MoreVertical, PlusSquare, Share, BookOpen, Square, Home } from "lucide-react";

import type { HintKind } from "./content";

function Target({ children, label }: { children: ReactNode; label?: string }) {
  return (
    <span
      className="inline-flex items-center gap-1.5 rounded-lg bg-primary/15 px-2 py-1 font-semibold text-primary ring-2 ring-primary"
      data-testid="install-hint-target"
    >
      {children}
      {label ? <span className="text-xs">{label}</span> : null}
    </span>
  );
}

function Arrow({ dir }: { dir: "down" | "up" | "right" }) {
  const Icon = dir === "down" ? ArrowDown : dir === "up" ? ArrowUp : ArrowRight;
  const anim = dir === "right" ? "install-nudge-x" : dir === "up" ? "install-nudge-up" : "install-nudge-down";
  return <Icon size={22} strokeWidth={3} className={`shrink-0 text-primary ${anim}`} aria-hidden data-testid="install-hint-arrow" />;
}

function Frame({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <div
      className={`relative flex h-28 w-full flex-col overflow-hidden rounded-xl border border-border bg-muted/30 text-muted-foreground ${className}`}
      aria-hidden
    >
      {children}
    </div>
  );
}

function Row({ children, active = false }: { children: ReactNode; active?: boolean }) {
  return (
    <div
      className={`flex items-center justify-between rounded-md px-2.5 py-1 text-xs ${active ? "bg-primary/15 font-semibold text-primary ring-2 ring-primary" : "text-muted-foreground"}`}
    >
      {children}
    </div>
  );
}

function Dialog({ title, cancel, confirm }: { title: string; cancel: string; confirm: string }) {
  return (
    <Frame className="items-center justify-center">
      <div className="w-[85%] rounded-lg border border-border bg-background p-2.5">
        <div className="mb-2 flex items-center gap-2 text-xs text-foreground">
          <img src="/icon-192.png" alt="" className="h-6 w-6 rounded-md" />
          <span className="font-semibold">{title}</span>
        </div>
        <div className="flex items-center justify-end gap-2 text-xs">
          <span>{cancel}</span>
          <Arrow dir="right" />
          <Target>{confirm}</Target>
        </div>
      </div>
    </Frame>
  );
}

function HomeIcon() {
  return (
    <Frame className="items-center justify-center">
      <div className="flex items-end gap-4">
        {[0, 1].map((i) => (
          <div key={i} className="h-10 w-10 rounded-xl bg-muted" />
        ))}
        <div className="flex flex-col items-center gap-1">
          <img src="/icon-192.png" alt="" className="h-11 w-11 rounded-xl ring-2 ring-primary ring-offset-2 ring-offset-background" />
          <span className="text-[11px] font-semibold text-foreground">Vertexa</span>
        </div>
        <div className="h-10 w-10 rounded-xl bg-muted" />
      </div>
    </Frame>
  );
}

export function StepHint({ kind }: { kind: HintKind }) {
  switch (kind) {
    case "safari-share":
      return (
        <Frame className="justify-end">
          <div className="flex flex-1 items-end justify-center pb-1">
            <Arrow dir="down" />
          </div>
          <div className="flex items-center justify-around border-t border-border bg-background/60 px-2 py-1.5">
            <ChevronLeft size={18} />
            <ChevronRight size={18} />
            <Target>
              <Share size={18} />
            </Target>
            <BookOpen size={18} />
            <Square size={16} />
          </div>
        </Frame>
      );
    case "share-list":
      return (
        <Frame className="justify-center gap-1 px-3">
          <Row>
            Copiar <Copy size={14} />
          </Row>
          <div className="flex items-center gap-1.5">
            <Arrow dir="right" />
            <div className="flex-1">
              <Row active>
                Adicionar à Tela de Início <PlusSquare size={14} />
              </Row>
            </div>
          </div>
          <Row>Ver Mais</Row>
        </Frame>
      );
    case "web-app-add":
      return (
        <Frame className="gap-2 px-3 pt-2">
          <div className="flex items-center justify-between text-xs">
            <span>Cancelar</span>
            <span className="flex items-center gap-1">
              <Target>Adicionar</Target>
            </span>
          </div>
          <div className="flex justify-end pr-6">
            <Arrow dir="up" />
          </div>
          <div className="flex items-center justify-between rounded-md bg-background/60 px-2.5 py-1 text-xs">
            Abrir como App Web
            <span className="relative h-4 w-7 rounded-full bg-emerald-500">
              <span className="absolute right-0.5 top-0.5 h-3 w-3 rounded-full bg-white" />
            </span>
          </div>
        </Frame>
      );
    case "home-icon":
      return <HomeIcon />;
    case "chrome-menu":
      return (
        <Frame className="px-2 pt-2">
          <div className="flex items-center gap-2">
            <Home size={16} />
            <div className="h-7 flex-1 rounded-full bg-background/70 px-3 text-[11px] leading-7">paciente.vertexa.app.br</div>
            <Target>
              <MoreVertical size={18} />
            </Target>
          </div>
          <div className="flex justify-end pr-2 pt-1">
            <Arrow dir="up" />
          </div>
        </Frame>
      );
    case "chrome-add":
      return (
        <Frame className="justify-center gap-1 px-3">
          <Row>Nova guia</Row>
          <div className="flex items-center gap-1.5">
            <Arrow dir="right" />
            <div className="flex-1">
              <Row active>
                Adicionar à tela inicial <PlusSquare size={14} />
              </Row>
            </div>
          </div>
          <Row>Configurações</Row>
        </Frame>
      );
    case "confirm-install":
      return <Dialog title="Instalar app · Vertexa" cancel="Cancelar" confirm="Instalar" />;
    case "samsung-install":
      return (
        <Frame className="px-2 pt-2">
          <div className="flex items-center gap-2">
            <div className="flex h-8 flex-1 items-center justify-between rounded-full bg-background/70 pl-3 pr-1 text-[11px]">
              paciente.vertexa.app.br
              <Target>
                <Download size={16} />
              </Target>
            </div>
          </div>
          <div className="flex justify-end pr-3 pt-1">
            <Arrow dir="up" />
          </div>
        </Frame>
      );
    case "samsung-menu":
      return (
        <Frame className="justify-end">
          <div className="flex flex-1 items-end justify-end pb-1 pr-5">
            <Arrow dir="down" />
          </div>
          <div className="flex items-center justify-around border-t border-border bg-background/60 px-2 py-1.5">
            <ChevronLeft size={18} />
            <ChevronRight size={18} />
            <Home size={18} />
            <MoreHorizontal size={18} />
            <Target>
              <Menu size={18} />
            </Target>
          </div>
        </Frame>
      );
    case "samsung-add-to":
      return (
        <Frame className="justify-center gap-1 px-3">
          <div className="flex items-center gap-1.5">
            <Arrow dir="right" />
            <div className="flex-1">
              <Row active>
                Adicionar página a <PlusSquare size={14} />
              </Row>
            </div>
          </div>
          <div className="ml-8 flex items-center gap-1.5">
            <ArrowRight size={14} className="text-primary" aria-hidden />
            <div className="flex-1">
              <Row active>Tela inicial</Row>
            </div>
          </div>
          <Row>Favoritos</Row>
        </Frame>
      );
    case "samsung-confirm":
      return <Dialog title="Adicionar à tela inicial · Vertexa" cancel="Cancelar" confirm="Adicionar" />;
    default:
      return null;
  }
}
