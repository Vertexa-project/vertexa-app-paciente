import * as Dialog from "@radix-ui/react-dialog";
import type { ReactNode } from "react";

/** Folha de baixo do plano 5.1. Sem X embutido: cada folha traz o seu único botão de fechar (X ou Cancelar). */
export default function P51Sheet({ open, onOpenChange, title, description, testId, children }: {
  open: boolean; onOpenChange: (o: boolean) => void; title: string; description: string; testId?: string; children: ReactNode;
}) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/70" />
        <Dialog.Content data-testid={testId}
          className="fixed inset-x-0 bottom-0 z-50 mx-auto flex max-h-[92dvh] max-w-[430px] flex-col rounded-t-[28px] border border-b-0 border-border bg-[hsl(0_0%_9%)] px-5 pb-6 pt-2 outline-none">
          <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-muted-foreground/40" aria-hidden />
          <Dialog.Title className="sr-only">{title}</Dialog.Title>
          <Dialog.Description className="sr-only">{description}</Dialog.Description>
          <div className="overflow-y-auto">{children}</div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
