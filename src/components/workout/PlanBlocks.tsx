import { Activity, Flame, StretchHorizontal } from "lucide-react";

import type { PlanBlock } from "@/data/workoutData";
import { BLOCK_LABEL } from "@/lib/planBlocks";

const ICON = { aquecimento: Flame, cardio: Activity, mobilidade: StretchHorizontal } as const;

/** Aquecimento, cardio e mobilidade que a equipe pôs no plano (Quadro #2660). Orientação do dia; não entra na contagem de séries. */
export function PlanBlocks({ title, blocks, testId }: { title: string; blocks: PlanBlock[]; testId: string }) {
  if (blocks.length === 0) return null;
  return (
    <section data-testid={testId} aria-label={title} className="mb-5">
      <h2 className="mb-3 text-lg font-bold text-foreground">{title}</h2>
      <ul className="flex flex-col gap-2">
        {blocks.map((b) => {
          const Icon = ICON[b.kind];
          return (
            <li key={b.id} data-testid="plan-block" data-kind={b.kind} className="flex min-w-0 items-start gap-3 rounded-xl bg-card p-3">
              <span className="mt-0.5 flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full bg-primary/15 text-primary">
                <Icon size={18} aria-hidden />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-[10px] font-bold uppercase tracking-wide text-primary">{BLOCK_LABEL[b.kind]}{b.frequency ? ` · ${b.frequency}` : ""}</p>
                <p className="break-words text-sm font-semibold text-foreground">{b.name}</p>
                {b.summary ? <p className="text-xs text-muted-foreground">{b.summary}</p> : null}
                {b.notes ? <p className="mt-0.5 break-words text-xs text-muted-foreground">{b.notes}</p> : null}
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
