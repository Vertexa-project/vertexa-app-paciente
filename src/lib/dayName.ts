/** Nome do dia do treino sem "·" repetido ou sobrando (Quadro #2705): "Dia 1 · · Segunda" → "Dia 1 · Segunda". Mesma regra da web; idempotente. */
export function tidyDayName(s: string | null | undefined): string {
  return (s ?? "")
    .replace(/\s+/g, " ")
    .replace(/(?:\s*[·•]\s*){2,}/g, " · ")
    .replace(/^(?:\s*[·•]\s*)+|(?:\s*[·•]\s*)+$/g, "")
    .trim();
}
