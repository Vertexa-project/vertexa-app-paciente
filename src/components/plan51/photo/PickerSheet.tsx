import type { ReactNode } from "react";
import { IconX } from "./icons";
/** Folha escura de baixo para cima, comum à troca de refeição e à busca de alimento. */
export default function PickerSheet({ title, onClose, children, testId }: { title: string; onClose: () => void; children: ReactNode; testId: string }) {
  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center bg-black/70" role="dialog" aria-modal="true" aria-label={title} data-testid={testId}>
      <div className="flex max-h-[80vh] w-full max-w-md flex-col rounded-t-3xl bg-surface p-5 text-foreground">
        <div className="mb-3 flex items-center justify-between"><h2 className="text-lg font-semibold">{title}</h2>
          <button type="button" aria-label="Fechar lista" onClick={onClose} className="grid h-10 w-10 place-items-center rounded-xl bg-surface-2"><IconX /></button></div>
        <div className="overflow-y-auto">{children}</div>
      </div>
    </div>
  );
}
