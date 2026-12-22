// Enquadramento da foto de evolução (Quadro #3428; mesma regra do painel). PURO. O arquivo original nunca é regravado: guardamos só o ponto central e o zoom.
// Quadro 3:4. zoom 1 = a foto inteira (proporção original); x/y = ponto da foto (0 a 1) que fica no meio do quadro. Nulo = foto inteira.
export interface Crop { x: number; y: number; zoom: number }
export interface CropRow { crop_x?: number | string | null; crop_y?: number | string | null; crop_zoom?: number | string | null }

export const FRAME_RATIO = 3 / 4; // largura / altura
export const MAX_ZOOM = 5;
const H = 1 / FRAME_RATIO; // altura do quadro em "larguras de quadro"

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

export function cropOf(row: CropRow | null | undefined): Crop | null {
  if (!row || row.crop_x == null || row.crop_y == null || row.crop_zoom == null) return null;
  return { x: Number(row.crop_x), y: Number(row.crop_y), zoom: Number(row.crop_zoom) };
}

/** Tamanho da foto desenhada, em larguras de quadro. `ratio` = largura / altura da foto. */
function drawn(ratio: number, zoom: number): { w: number; h: number } {
  return ratio > FRAME_RATIO ? { w: zoom, h: zoom / ratio } : { w: H * ratio * zoom, h: H * zoom };
}

/** Mantém a foto cobrindo o quadro no eixo em que sobra foto; no eixo em que falta, centraliza. Zoom 1 vira "foto inteira". */
export function clampCrop(c: Crop, ratio: number): Crop {
  const zoom = clamp(c.zoom, 1, MAX_ZOOM);
  const d = drawn(ratio, zoom);
  const axis = (v: number, size: number, frame: number) => (size <= frame ? 0.5 : clamp(v, frame / 2 / size, 1 - frame / 2 / size));
  return { x: axis(c.x, d.w, 1), y: axis(c.y, d.h, H), zoom };
}

/** Posição e tamanho da foto dentro do quadro, em % (CSS). */
export function frameStyle(crop: Crop, ratio: number): { width: string; height: string; left: string; top: string } {
  const c = clampCrop(crop, ratio);
  const d = drawn(ratio, c.zoom);
  const left = d.w <= 1 ? (1 - d.w) / 2 : clamp(0.5 - c.x * d.w, 1 - d.w, 0);
  const top = d.h <= H ? (H - d.h) / 2 : clamp(H / 2 - c.y * d.h, H - d.h, 0);
  return { width: `${d.w * 100}%`, height: `${(d.h / H) * 100}%`, left: `${left * 100}%`, top: `${(top / H) * 100}%` };
}
