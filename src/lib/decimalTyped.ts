/** Quadro #3428 (D271): número digitado sempre com vírgula, seja qual for o idioma do celular (o campo type="number" segue o do aparelho). */
export function decimalTyped(raw: string): string {
  const [int, ...dec] = raw.replace(/\./g, ",").replace(/[^\d,]/g, "").split(",");
  return dec.length ? `${int},${dec.join("")}` : int;
}
