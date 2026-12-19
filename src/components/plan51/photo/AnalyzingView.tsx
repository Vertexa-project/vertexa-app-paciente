export default function AnalyzingView({ previewUrl }: { previewUrl: string | null }) {
  return (
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-6 bg-surface px-8 text-center text-foreground" role="status" aria-live="polite" data-testid="photo-analyzing">
      {previewUrl && <img src={previewUrl} alt="" className="h-56 w-56 rounded-full object-cover opacity-80" />}
      <div className="h-1 w-48 overflow-hidden rounded bg-foreground/15"><div className="h-full w-1/3 animate-pulse rounded bg-brand" /></div>
      <div><p className="text-xl font-semibold">Analisando a foto</p><p className="mt-1 text-foreground/60">Identificando os alimentos…</p></div>
    </div>
  );
}
