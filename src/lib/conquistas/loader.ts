// Carrega o módulo do cliente (public/conquistas/vertexa-conquistas.js) só quando a tela de conquistas
// ou a animação abre. Nada daqui entra no bundle inicial: o script é buscado em tempo de execução.
// O módulo respeita "reduzir movimento" sozinho (troca por transições curtas); não interferimos.

export const CONQUISTAS_BASE = "/conquistas/";

export interface ResultadoAnimacao { acao?: "passaporte" | "compartilhar" | "continuar" | string }

export interface VertexaConquistasApi {
  config(o: { base?: string }): void;
  dia(o: { dia: number; de: number; para: number }): Promise<ResultadoAnimacao>;
  medalha(id: string): Promise<ResultadoAnimacao>;
  selo(id: string, o?: { data?: string }): Promise<ResultadoAnimacao>;
  cume(o: { titulo: string; metros: number; capa?: string; cumeX?: number; cumeY?: number; texto?: string }): Promise<ResultadoAnimacao>;
  passaporteHTML(conquistados?: Record<string, string>, opt?: { colunas?: number }): string;
  medalhasHTML(conquistadas?: Record<string, string>, progresso?: Record<string, [number, number]>, opt?: { colunas?: number }): string;
  medalhaSVG(id: string, o?: { tamanho?: number; bloqueado?: boolean }): string;
  seloSVG(idOuSelo: string | object, o?: { tamanho?: number; data?: string }): string;
}

declare global {
  interface Window { VertexaConquistas?: VertexaConquistasApi }
}

let pendente: Promise<VertexaConquistasApi> | null = null;

export function carregarConquistas(): Promise<VertexaConquistasApi> {
  if (typeof window === "undefined") return Promise.reject(new Error("sem janela"));
  if (window.VertexaConquistas) return Promise.resolve(window.VertexaConquistas);
  if (pendente) return pendente;
  pendente = new Promise<VertexaConquistasApi>((resolve, reject) => {
    const s = document.createElement("script");
    s.src = `${CONQUISTAS_BASE}vertexa-conquistas.js`;
    s.async = true;
    s.onload = () => {
      const api = window.VertexaConquistas;
      if (!api) { pendente = null; reject(new Error("módulo de conquistas sem API")); return; }
      api.config({ base: CONQUISTAS_BASE });
      resolve(api);
    };
    s.onerror = () => { pendente = null; s.remove(); reject(new Error("não carregou o módulo de conquistas")); };
    document.head.appendChild(s);
  });
  return pendente;
}
