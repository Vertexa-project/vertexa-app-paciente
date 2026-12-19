export default function DiscardDialog({ onKeep, onDiscard }: { onKeep: () => void; onDiscard: () => void }) {
  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center bg-black/70 p-4 sm:items-center" role="alertdialog" aria-modal="true" aria-labelledby="discard-title" data-testid="photo-discard">
      <div className="w-full max-w-sm rounded-3xl bg-surface p-6 text-foreground">
        <h2 id="discard-title" className="text-xl font-semibold">Descartar este registro?</h2>
        <p className="mt-2 text-foreground/70">A leitura da foto vai ser perdida e nada será salvo.</p>
        <div className="mt-6 flex flex-col gap-3">
          <button type="button" onClick={onKeep} className="h-12 rounded-full bg-surface-2 font-semibold">Continuar editando</button>
          <button type="button" onClick={onDiscard} className="h-12 rounded-full bg-action font-semibold text-on-action">Descartar</button>
        </div>
      </div>
    </div>
  );
}
