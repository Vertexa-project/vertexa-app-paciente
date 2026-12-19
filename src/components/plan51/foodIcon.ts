import type { P51IconName } from "./icons";

/** Ícone do alimento pelo nome (palavras-chave simples; o resto cai na concha). */
export function foodIconName(name: string): P51IconName {
  const n = name.toLowerCase();
  if (/(iogurte|leite|whey|vitamina|suco|caf[eé]|shake)/.test(n)) return "glass";
  if (/(ma[cç][aã]|banana|fruta|mam[aã]o|laranja|uva|morango|abacaxi|pera)/.test(n)) return "apple";
  if (/(aveia|granola|cereal|cuscuz|tapioca)/.test(n)) return "sprout";
  if (/(arroz|feij[aã]o|lentilha|gr[aã]o)/.test(n)) return "skewer";
  if (/(p[aã]o|torrada|panqueca|wrap|sandu[ií]che)/.test(n)) return "bread";
  if (/(salada|legume|verdura|br[oó]colis|alface|tomate|folha)/.test(n)) return "leaf";
  if (/(castanha|amendoim|nozes|am[eê]ndoa|semente)/.test(n)) return "nuts";
  if (/(ovo|clara|omelete)/.test(n)) return "egg";
  if (/(hamb[uú]rguer|queijo)/.test(n)) return "burger";
  return "ladle";
}
