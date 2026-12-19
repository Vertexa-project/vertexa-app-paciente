import { useState } from "react";
import { bodyProblem, MURAL_MAX_CHARS } from "@/lib/mural";

/** Caixa de mensagem: só texto (sem foto), até 500 caracteres. O servidor ainda recusa telefone, e-mail e link. */
export default function MuralComposer({ placeholder, busy, error, onSend }: { placeholder: string; busy: boolean; error: string | null; onSend: (text: string) => Promise<boolean> }) {
  const [text, setText] = useState("");
  const problem = bodyProblem(text);
  const left = MURAL_MAX_CHARS - text.length;
  const submit = async () => { if (problem || busy) return; if (await onSend(text.trim())) setText(""); };
  return (
    <form onSubmit={(e) => { e.preventDefault(); void submit(); }} className="rounded-2xl bg-surface border border-foreground/5 p-3" data-testid="mural-composer">
      <label className="sr-only" htmlFor="mural-text">Mensagem</label>
      <textarea id="mural-text" value={text} onChange={(e) => setText(e.target.value)} maxLength={MURAL_MAX_CHARS} rows={2} placeholder={placeholder} data-testid="mural-input"
        className="w-full resize-none rounded-xl bg-canvas border border-foreground/10 px-3 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-foreground/30" />
      <div className="flex items-center justify-between gap-3 mt-2">
        <p className="text-[11px] text-muted-foreground min-w-0">Só texto. Sem telefone, e-mail ou link.{left <= 50 && <span className="ml-1 text-diet" data-testid="mural-left">{left}</span>}</p>
        <button type="submit" disabled={!!problem || busy} data-testid="mural-send" className="h-10 px-5 shrink-0 rounded-full bg-action text-on-action text-sm font-semibold disabled:opacity-50">{busy ? "Enviando…" : "Publicar"}</button>
      </div>
      {error && <p role="alert" className="text-xs text-danger mt-2" data-testid="mural-error">{error}</p>}
    </form>
  );
}
