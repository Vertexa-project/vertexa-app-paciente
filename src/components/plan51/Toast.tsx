import { useEffect } from "react";
import { P51Icon } from "./icons";

/** Aviso de 3 s depois de salvar, com atalho "Ver no diário". Fica acima da barra de baixo. */
export default function Toast({ message, actionLabel, onAction, onDone }: { message: string; actionLabel?: string; onAction?: () => void; onDone: () => void }) {
  useEffect(() => {
    const t = setTimeout(onDone, 3000);
    return () => clearTimeout(t);
  }, [message, onDone]);
  return (
    <div role="status" data-testid="p51-toast" className="fixed inset-x-0 z-[60] mx-auto flex max-w-[430px] px-4" style={{ bottom: "calc(84px + env(safe-area-inset-bottom, 0px))" }}>
      <div className="flex w-full items-center gap-3 rounded-2xl bg-white px-4 py-3 text-[15px] font-semibold text-ink-muted shadow-2xl">
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-success text-on-action"><P51Icon name="check" size={16} /></span>
        <span className="min-w-0 flex-1">{message}</span>
        {actionLabel && onAction ? <button type="button" onClick={onAction} className="shrink-0 py-1 text-sm font-bold text-action-text">{actionLabel}</button> : null}
      </div>
    </div>
  );
}
