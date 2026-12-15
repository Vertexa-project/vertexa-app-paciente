import { homeScreenStep, type HomeScreenEnv } from "@/lib/onboarding/homeScreen";
import type { TourStep } from "@/lib/onboarding/tourEngine";

/**
 * Passo a passo do app do paciente (cartão 2578). Cada passo aponta para a área real da tela:
 * as abas de baixo (BottomNav, `data-tour="nav-…"`) e o botão "Minha equipe" (`data-tour="chat-button"`).
 * Se a tela atual não tiver o alvo (ex.: dentro do chat), o balão aparece no centro com o mesmo texto.
 * Mudou o conteúdo e quer mostrar de novo para todos? Suba TOUR_VERSION em tourEngine.ts.
 */
export const PATIENT_TOUR_STEPS: TourStep[] = [
  {
    id: "boas-vindas",
    title: "Bem-vindo à Vertexa",
    body: "Vamos mostrar, em poucos passos, onde fica cada coisa no app. Leva menos de um minuto.",
  },
  {
    id: "hoje",
    title: "Hoje",
    body: "Aqui está o seu dia: o que fazer agora, os recados da equipe e atalhos para registrar peso, água e refeição.",
    targets: ['[data-tour="nav-home"]'],
  },
  {
    id: "plano-alimentar",
    title: "Plano alimentar",
    body: "Em Plano, a aba Alimentar mostra o que comer em cada refeição, com as opções que a sua nutricionista montou.",
    targets: ['[data-tour="nav-plan"]'],
  },
  {
    id: "treino",
    title: "Treino",
    body: "Na aba Treino, também em Plano, ficam os treinos da semana. Toque em um para começar e ir marcando as séries.",
    targets: ['[data-tour="nav-plan"]'],
  },
  {
    id: "evolucao",
    title: "Evolução e peso",
    body: "Veja o gráfico do seu peso e do seu progresso. Registre o peso de vez em quando para a equipe acompanhar.",
    targets: ['[data-tour="nav-progress"]'],
  },
  {
    id: "equipe",
    title: "Fale com a equipe",
    body: "Ficou com dúvida? Toque em “Minha equipe” para mandar mensagem para a nutricionista, o educador físico e o resto da equipe.",
    targets: ['[data-tour="chat-button"]'],
  },
  {
    id: "perfil",
    title: "Seu perfil",
    body: "Seus dados, avisos e configurações ficam aqui. Para rever este passo a passo, toque em Tutorial.",
    targets: ['[data-tour="nav-profile"]'],
  },
];

/**
 * Passos para este aparelho: o de colocar a Vertexa na tela de início (Quadro #3121) entra logo
 * depois das boas-vindas e some quando o app já foi aberto pelo ícone da tela de início.
 */
export function patientTourSteps(env: HomeScreenEnv): TourStep[] {
  const home = homeScreenStep(env);
  if (!home) return PATIENT_TOUR_STEPS;
  return [PATIENT_TOUR_STEPS[0], home, ...PATIENT_TOUR_STEPS.slice(1)];
}
