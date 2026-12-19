/** Retorno da foto ao Plano. Chave de navegação: navigate("/plan", { state }) → useLocation().state. */
export const PLAN_RETURN_PATH = "/plan";
export interface PlanReturnState {
  /** Aviso de 3 s, ex.: "Almoço registrado". */
  toast?: string;
  /** Ação do aviso: "diario" = "Ver no diário". */
  link?: "diario";
  /** "comi-outra" = abrir a tela Comi outra (vem de "Escrever o que comi"). */
  open?: "comi-outra";
}
