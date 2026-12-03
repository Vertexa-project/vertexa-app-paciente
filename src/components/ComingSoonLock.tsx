import { MsLock as Lock } from "@/components/icons";
import type { ComponentType } from "react";
// Aceita ícone do lucide ou Material Symbol (Quadro #2279): os dois recebem size e className.
type LucideIcon = ComponentType<{ size?: number | string; className?: string }>;

/**
 * CADEADO "EM BREVE" — funcionalidade que existe no produto mas AINDA NÃO TEM DADO REAL.
 *
 * POR QUE ISTO EXISTE (WP-APP-1): mostrar número inventado é pior do que não mostrar nada.
 * Um "6.420 passos" que nunca muda faz a paciente concluir uma de duas coisas — ou que o app
 * está quebrado, ou que o número é verdade. As duas são ruins, e a segunda é pior. O cadeado
 * diz a verdade: a funcionalidade existe, o dado ainda não.
 *
 * REGRAS DE USO:
 *  · NÃO exibe valor nenhum — nem zero, nem placeholder, nem "--". O número não entra aqui.
 *  · NÃO é clicável e NÃO navega. É um bloco informativo, e é por isso que é <div> e não
 *    <button>: elemento não interativo não recebe foco nem promete ação que não existe.
 *  · O texto do `reason` tem de ser honesto e curto — dizer POR QUE não há dado, não pedir
 *    desculpa nem prometer data.
 *
 * Reutilizável: qualquer outra métrica sem lastro real (ver a varredura no retorno do WP-APP-1)
 * deve usar ESTE componente em vez de inventar outro padrão visual.
 */
interface ComingSoonLockProps {
  /** Nome da funcionalidade, como a paciente a conhece. Ex.: "Passos". */
  title: string;
  /** Por que ainda não há dado. Curto, uma frase, sem promessa de prazo. */
  reason: string;
  /** Ícone da funcionalidade (o mesmo que ela teria se estivesse ativa). */
  icon?: LucideIcon;
  /** `row` = linha de lista (Metas do dia). `card` = bloco próprio (Hábitos). */
  variant?: "card" | "row";
  className?: string;
}

/**
 * Selo "Em breve" isolado — MESMO texto e MESMO visual do selo interno do cadeado.
 *
 * Existe para telas onde o bloco inteiro não cabe mas o rótulo precisa ser idêntico
 * (ex.: botões desabilitados de ShareStory e Achievements). Reusar isto em vez de escrever
 * "em breve" à mão é o que impede as telas de divergirem no texto.
 */
export function ComingSoonBadge({ className = "" }: { className?: string }) {
  return (
    <span
      className={["inline-flex items-center gap-1 rounded-full bg-muted px-2 py-0.5", className].join(" ")}
    >
      <Lock size={10} className="text-muted-foreground/70" aria-hidden />
      <span className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground/70">
        Em breve
      </span>
    </span>
  );
}

export default function ComingSoonLock({
  title,
  reason,
  icon: Icon,
  variant = "card",
  className = "",
}: ComingSoonLockProps) {
  const isRow = variant === "row";

  return (
    <div
      // Não interativo de propósito: sem onClick, sem tabIndex, sem role="button".
      aria-label={`${title} — em breve. ${reason}`}
      className={[
        "flex items-center gap-3 border border-dashed border-border bg-muted/30",
        isRow ? "p-3.5 rounded-xl" : "p-5 rounded-2xl",
        className,
      ].join(" ")}
    >
      <div
        className={[
          "shrink-0 rounded-xl bg-muted flex items-center justify-center",
          isRow ? "w-10 h-10" : "w-11 h-11",
        ].join(" ")}
        aria-hidden
      >
        {Icon ? (
          <Icon size={isRow ? 20 : 22} className="text-muted-foreground/60" />
        ) : (
          <Lock size={isRow ? 18 : 20} className="text-muted-foreground/60" />
        )}
      </div>

      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-1.5">
          <span className="text-sm font-medium text-muted-foreground">{title}</span>
          <ComingSoonBadge />
        </div>
        <p className="text-xs text-muted-foreground/70 mt-0.5">{reason}</p>
      </div>
    </div>
  );
}

/**
 * Texto ÚNICO do cadeado de passos — compartilhado pela Home e por Hábitos para as duas telas
 * não divergirem. Honesto sobre a causa: falta a integração, não é bug.
 */
export const STEPS_LOCK_REASON =
  "Depende de integração com aparelho ou relógio, ainda não disponível.";

/**
 * Texto ÚNICO do cadeado de SONO (WP-APP-2 2.2) — compartilhado pela Home e por Hábitos.
 * Mesmo problema dos passos: `habitTracking.sleep` (7h, "boa", 23:00 → 06:30) é fixo em
 * src/data/mockData.ts. Não vem de aparelho, de relógio nem de tabela — nunca muda.
 */
export const SLEEP_LOCK_REASON =
  "Depende de integração com aparelho ou relógio, ainda não disponível.";

/**
 * Texto do cadeado de OBSERVAÇÕES (WP-APP-6 item 3.1). A razão aqui é OUTRA: não falta
 * integração com aparelho nenhum — falta o registro existir no produto. Por isso o texto é
 * próprio, e não uma cópia dos dois acima.
 *
 * VARRIDO ANTES DE BLOQUEAR (o dono prefere gravar a bloquear): não existe em produção nenhum
 * destino legítimo para uma observação escrita pela paciente. Os únicos lugares onde ela
 * consegue gravar texto falham cada um por um motivo:
 *  · `activity_events.payload` — ela grava (activity_events_insert_self), mas QUALQUER evento
 *    entra em `private.event_streak_brt`, que conta dias distintos SEM filtrar `type`, e em
 *    `v_days_without` dentro de `recompute_adherence`. Registrar "hoje me senti mal" SUBIRIA
 *    o VRI dela e poderia desbloquear conquista. Pior que a tela atual.
 *  · `workout_session_logs.notes` — existe e o profissional lê, mas a linha É uma sessão de
 *    treino: escrever ali fabricaria um treino que não aconteceu. E o app nunca tocou essa
 *    tabela (zero ocorrências em src/).
 *  · `appointments.notes` — RLS de escrita é do profissional; a paciente não insere.
 *  · `chat_messages` — é a conversa, que já existe e tem tela própria. Não é "observação".
 * Tabela própria (`patient_notes`) exigiria MIGRATION, e este repo não cria migration:
 * isso é BLOQUEIO a reportar, não caminho a seguir.
 *
 * O texto NÃO manda a paciente ao chat de propósito: o canal dela pode não existir ainda
 * (`get_or_create_channel` nunca é chamado por este app — quem cria é o profissional), e
 * TeamChat tem estado `noChannel`. Mandar para uma porta que pode estar fechada seria trocar
 * uma promessa falsa por outra.
 */
export const NOTES_LOCK_REASON =
  "O registro de observações ainda não existe no Vertexa.";
