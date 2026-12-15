// GERADO de catalogo.json do cliente (Vertexa_Medalhas_e_Selos). Não editar à mão: regerar do catálogo.
// Medalhas de passos e de distância (maratona) ficam ocultas (oculta: true) até existir a integração Apple Saúde / Health Connect.

export type NivelMedalha = 1 | 2 | 3 | 4;
export type RaridadeSelo = "comum" | "raro" | "lendario";
export type TipoSelo = "EXPEDIÇÃO" | "MARCO";

export interface MedalhaDef {
  id: string;
  nome: string;
  regra: string;
  nivel: NivelMedalha;
  icone: string;
  numero: string;
  /** true = não aparece nem anima (depende de passos/Apple Saúde/Health Connect). */
  oculta: boolean;
}

export interface SeloDef {
  id: string;
  nome: string;
  tipo: TipoSelo;
  raridade: RaridadeSelo;
  valor: string;
  quando: string;
  /** caminho relativo à pasta pública /conquistas/ */
  arte: string;
  regra: string;
}

export const NIVEIS: Record<NivelMedalha, { nome: string; bonusMetros: number; bonus: string }> = {
  1: { nome: "Trilha", bonusMetros: 100, bonus: "+100 m de altitude" },
  2: { nome: "Altitude", bonusMetros: 300, bonus: "+300 m de altitude" },
  3: { nome: "Cume", bonusMetros: 600, bonus: "+600 m de altitude" },
  4: { nome: "Lendário", bonusMetros: 1000, bonus: "+1.000 m de altitude" },
};

export const MEDALHAS: readonly MedalhaDef[] = [
  { id: "escalada-5", nome: "5 Escaladas", regra: "Conclua 5 expedições.", nivel: 1, icone: "hiking", numero: "5", oculta: false },
  { id: "escalada-10", nome: "10ª Escalada", regra: "Conclua 10 expedições.", nivel: 2, icone: "hiking", numero: "10", oculta: false },
  { id: "escalada-25", nome: "25 Escaladas", regra: "Conclua 25 expedições.", nivel: 3, icone: "hiking", numero: "25", oculta: false },
  { id: "escalada-50", nome: "50 Escaladas", regra: "Conclua 50 expedições.", nivel: 4, icone: "hiking", numero: "50", oculta: false },
  { id: "sequencia-7", nome: "7 Dias Sem Falhar", regra: "7 dias seguidos cumpridos.", nivel: 1, icone: "local_fire_department", numero: "7", oculta: false },
  { id: "sequencia-30", nome: "30 Dias Sem Falhar", regra: "30 dias seguidos cumpridos.", nivel: 2, icone: "local_fire_department", numero: "30", oculta: false },
  { id: "sequencia-100", nome: "100 Dias Sem Falhar", regra: "100 dias seguidos cumpridos.", nivel: 3, icone: "local_fire_department", numero: "100", oculta: false },
  { id: "altitude-1000", nome: "Mil Metros", regra: "Some 1.000 m de altitude (10 dias cumpridos).", nivel: 1, icone: "landscape", numero: "1.000", oculta: false },
  { id: "passos-10k", nome: "10 Mil Passos", regra: "Faça 10.000 passos em um dia.", nivel: 1, icone: "steps", numero: "10K", oculta: true },
  { id: "semana-10k", nome: "Semana dos 10 Mil", regra: "10.000 passos por dia, 7 dias seguidos.", nivel: 2, icone: "steps", numero: "7×", oculta: true },
  { id: "milhao-de-passos", nome: "1 Milhão de Passos", regra: "Some 1.000.000 de passos.", nivel: 3, icone: "steps", numero: "1M", oculta: true },
  { id: "maratona", nome: "Maratona da Semana", regra: "42 km caminhando ou correndo em 7 dias.", nivel: 2, icone: "directions_run", numero: "42K", oculta: true },
  { id: "treino-50", nome: "50 Treinos", regra: "Registre 50 treinos concluídos.", nivel: 2, icone: "fitness_center", numero: "50", oculta: false },
  { id: "treino-100", nome: "100 Treinos", regra: "Registre 100 treinos concluídos.", nivel: 3, icone: "fitness_center", numero: "100", oculta: false },
  { id: "madrugador", nome: "Madrugador", regra: "20 treinos concluídos antes das 7h.", nivel: 2, icone: "alarm", numero: "", oculta: false },
  { id: "corpo-livre", nome: "Corpo Livre", regra: "30 sessões de mobilidade concluídas.", nivel: 2, icone: "accessibility_new", numero: "30", oculta: false },
  { id: "prato-em-dia", nome: "Prato em Dia", regra: "30 dias seguindo o plano alimentar (80% ou mais).", nivel: 2, icone: "restaurant", numero: "", oculta: false },
  { id: "agua-em-dia", nome: "Água em Dia", regra: "21 dias batendo a meta de água.", nivel: 1, icone: "water_drop", numero: "", oculta: false },
  { id: "retorno-em-dia", nome: "Retorno em Dia", regra: "3 retornos feitos dentro do prazo.", nivel: 2, icone: "stethoscope", numero: "", oculta: false },
  { id: "coracao-em-dia", nome: "Coração em Dia", regra: "150 min de atividade por semana, 8 semanas seguidas.", nivel: 3, icone: "cardiology", numero: "", oculta: false },
  { id: "lider-de-cordada", nome: "Líder de Cordada", regra: "Monte uma cordada que chegue inteira ao cume.", nivel: 2, icone: "diversity_3", numero: "", oculta: false },
  { id: "segurou-a-corda", nome: "Segurou a Corda", regra: "Envie 25 incentivos para sua cordada.", nivel: 1, icone: "front_hand", numero: "", oculta: false },
  { id: "guia", nome: "Guia", regra: "Convide 5 pessoas que concluam uma expedição.", nivel: 3, icone: "group_add", numero: "", oculta: false },
  { id: "recomeco-de-verdade", nome: "Recomeço de Verdade", regra: "Volte após 14 dias parado e cumpra 21 dias.", nivel: 3, icone: "autorenew", numero: "", oculta: false },
];

export const SELOS: readonly SeloDef[] = [
  { id: "exp-ano-novo", nome: "Ano Novo", tipo: "EXPEDIÇÃO", raridade: "comum", valor: "21 dias", quando: "Janeiro", arte: "arte/exp-ano-novo.jpg", regra: "Conclua a Expedição Ano Novo até o cume." },
  { id: "exp-verao", nome: "Verão", tipo: "EXPEDIÇÃO", raridade: "comum", valor: "30 dias", quando: "Jan e fev", arte: "arte/exp-verao.jpg", regra: "Conclua a Expedição Verão até o cume." },
  { id: "exp-carnaval", nome: "Carnaval", tipo: "EXPEDIÇÃO", raridade: "comum", valor: "15 dias", quando: "Fevereiro", arte: "arte/exp-carnaval.jpg", regra: "Conclua a Expedição Carnaval até o cume." },
  { id: "exp-pascoa", nome: "Páscoa", tipo: "EXPEDIÇÃO", raridade: "comum", valor: "21 dias", quando: "Mar e abr", arte: "arte/exp-pascoa.jpg", regra: "Conclua a Expedição Páscoa até o cume." },
  { id: "exp-maes", nome: "Dia das Mães", tipo: "EXPEDIÇÃO", raridade: "comum", valor: "15 dias", quando: "Maio", arte: "arte/exp-maes.jpg", regra: "Conclua a Expedição Dia das Mães até o cume." },
  { id: "exp-junina", nome: "Junina", tipo: "EXPEDIÇÃO", raridade: "comum", valor: "21 dias", quando: "Junho", arte: "arte/exp-junina.jpg", regra: "Conclua a Expedição Junina até o cume." },
  { id: "exp-inverno", nome: "Inverno", tipo: "EXPEDIÇÃO", raridade: "comum", valor: "21 dias", quando: "Julho", arte: "arte/exp-inverno.jpg", regra: "Conclua a Expedição Inverno até o cume." },
  { id: "exp-pais", nome: "Dia dos Pais", tipo: "EXPEDIÇÃO", raridade: "comum", valor: "15 dias", quando: "Agosto", arte: "arte/exp-pais.jpg", regra: "Conclua a Expedição Dia dos Pais até o cume." },
  { id: "exp-primavera", nome: "Primavera", tipo: "EXPEDIÇÃO", raridade: "comum", valor: "21 dias", quando: "Setembro", arte: "arte/exp-primavera.jpg", regra: "Conclua a Expedição Primavera até o cume." },
  { id: "exp-outubro-rosa", nome: "Outubro Rosa", tipo: "EXPEDIÇÃO", raridade: "comum", valor: "31 dias", quando: "Outubro", arte: "arte/exp-outubro-rosa.jpg", regra: "Conclua a Expedição Outubro Rosa até o cume." },
  { id: "exp-novembro-azul", nome: "Novembro Azul", tipo: "EXPEDIÇÃO", raridade: "comum", valor: "30 dias", quando: "Novembro", arte: "arte/exp-novembro-azul.jpg", regra: "Conclua a Expedição Novembro Azul até o cume." },
  { id: "exp-natal", nome: "Natal", tipo: "EXPEDIÇÃO", raridade: "comum", valor: "24 dias", quando: "Dezembro", arte: "arte/exp-natal.jpg", regra: "Conclua a Expedição Natal até o cume." },
  { id: "exp-primeira-trilha", nome: "Primeira Trilha", tipo: "EXPEDIÇÃO", raridade: "comum", valor: "7 dias", quando: "Sempre", arte: "arte/exp-primeira-trilha.jpg", regra: "Conclua a expedição Primeira Trilha até o cume." },
  { id: "exp-habito-21", nome: "Hábito 21", tipo: "EXPEDIÇÃO", raridade: "comum", valor: "21 dias", quando: "Sempre", arte: "arte/exp-habito-21.jpg", regra: "Conclua a expedição Hábito 21 até o cume." },
  { id: "exp-expedicao-30", nome: "Expedição 30", tipo: "EXPEDIÇÃO", raridade: "raro", valor: "30 dias", quando: "Sempre", arte: "arte/exp-expedicao-30.jpg", regra: "Conclua a Expedição 30 até o cume." },
  { id: "exp-recomeco", nome: "Recomeço", tipo: "EXPEDIÇÃO", raridade: "comum", valor: "7 dias", quando: "Sempre", arte: "arte/exp-recomeco.jpg", regra: "Conclua a expedição Recomeço até o cume." },
  { id: "exp-cume-coletivo", nome: "Cume Coletivo", tipo: "EXPEDIÇÃO", raridade: "raro", valor: "30 dias", quando: "Mensal", arte: "arte/exp-cume-coletivo.jpg", regra: "Conclua a expedição Cume Coletivo até o cume." },
  { id: "marco-primeira-escalada", nome: "Primeira Escalada", tipo: "MARCO", raridade: "comum", valor: "1ª", quando: "Quando acontecer", arte: "arte/marco-primeira-escalada.jpg", regra: "Conclua sua primeira expedição até o cume." },
  { id: "marco-quatro-estacoes", nome: "Quatro Estações", tipo: "MARCO", raridade: "raro", valor: "4", quando: "Quando acontecer", arte: "arte/marco-quatro-estacoes.jpg", regra: "Conclua uma expedição em cada estação do ano." },
  { id: "marco-cem-medalhas", nome: "100 Medalhas", tipo: "MARCO", raridade: "raro", valor: "100", quando: "Quando acontecer", arte: "arte/marco-cem-medalhas.jpg", regra: "Conquiste 100 medalhas." },
  { id: "marco-everest", nome: "Everest", tipo: "MARCO", raridade: "raro", valor: "8.848", quando: "Quando acontecer", arte: "arte/marco-everest.jpg", regra: "Some 8.848 m de altitude, a altura do Everest." },
  { id: "marco-um-ano-de-vertexa", nome: "1 Ano de Vertexa", tipo: "MARCO", raridade: "lendario", valor: "1 ano", quando: "Quando acontecer", arte: "arte/marco-um-ano-de-vertexa.jpg", regra: "Complete 1 ano de acompanhamento com a clínica." },
  { id: "marco-um-ano-sem-falhar", nome: "Um Ano Sem Falhar", tipo: "MARCO", raridade: "lendario", valor: "365", quando: "Quando acontecer", arte: "arte/marco-um-ano-sem-falhar.jpg", regra: "365 dias seguidos na trilha, com 1 dia de descanso por mês." },
];

export const MEDALHA_POR_ID: ReadonlyMap<string, MedalhaDef> = new Map(MEDALHAS.map((m) => [m.id, m]));
export const SELO_POR_ID: ReadonlyMap<string, SeloDef> = new Map(SELOS.map((s) => [s.id, s]));

/** Medalhas que o paciente vê (sem as ocultas). */
export const MEDALHAS_VISIVEIS: readonly MedalhaDef[] = MEDALHAS.filter((m) => !m.oculta);
