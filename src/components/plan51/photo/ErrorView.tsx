interface Props { limit?: boolean; onRetake: () => void; onWrite: () => void }
export default function ErrorView({ limit, onRetake, onWrite }: Props) {
  return (
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-4 bg-surface px-8 text-center text-foreground" role="alert" data-testid="photo-error">
      <div className="grid h-20 w-20 place-items-center rounded-full border-4 border-brand text-4xl font-bold text-action-text">!</div>
      <h1 className="text-2xl font-semibold">{limit ? "Limite de fotos de hoje" : "Não consegui reconhecer o prato"}</h1>
      <p className="max-w-xs text-foreground/70">{limit ? "Você usou todas as fotos de hoje. Escreva o que comeu ou tente amanhã." : "A foto pode estar escura ou de longe. Tente de novo ou escreva o que comeu."}</p>
      <div className="mt-4 flex w-full max-w-xs flex-col gap-3">
        {!limit && <button type="button" onClick={onRetake} className="h-14 rounded-full bg-action font-semibold text-on-action">Tirar outra foto</button>}
        <button type="button" onClick={onWrite} className={`h-14 rounded-full font-semibold ${limit ? "bg-action text-on-action" : "bg-surface-2"}`}>Escrever o que comi</button>
      </div>
    </div>
  );
}
