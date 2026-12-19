import type { ReactNode } from "react";

/** Folha de baixo (mesmo desenho da folha "Como você quer subir?"). */
export default function Sheet({ title, onClose, children, testId }: { title: string; onClose: () => void; children: ReactNode; testId?: string }) {
  return (
    <div className="fixed inset-0 z-[60] flex items-end bg-black/60" onClick={onClose} data-testid={testId ? `${testId}-backdrop` : undefined}>
      <div role="dialog" aria-modal="true" aria-label={title} data-testid={testId} onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[430px] mx-auto rounded-t-3xl bg-surface border-t border-foreground/10 p-5 pb-8 max-h-[88vh] overflow-y-auto overflow-x-hidden">
        <div className="w-10 h-1 rounded-full bg-foreground/20 mx-auto mb-4" />
        <h2 className="text-2xl font-display font-bold text-foreground mb-4">{title}</h2>
        {children}
      </div>
    </div>
  );
}
