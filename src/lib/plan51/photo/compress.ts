// Foto do prato: reduz antes de enviar (lado maior ≤ 1280 px, JPEG ~0,8). Dimensões em função pura, testável.
export const MAX_SIDE = 1280;
export const JPEG_QUALITY = 0.8;

export function targetSize(width: number, height: number, max = MAX_SIDE): { width: number; height: number } {
  if (!(width > 0) || !(height > 0)) return { width: 0, height: 0 };
  const scale = Math.min(1, max / Math.max(width, height));
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
}

type Drawable = { width: number; height: number };

/** Desenha a fonte (imagem, bitmap ou quadro do vídeo) no canvas reduzido e devolve um JPEG. */
export async function compressToJpeg(source: CanvasImageSource & Drawable, fileName = "prato.jpg"): Promise<File> {
  const { width, height } = targetSize(source.width, source.height);
  if (!width) throw new Error("imagem vazia");
  const canvas = document.createElement("canvas");
  canvas.width = width; canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("sem canvas");
  ctx.drawImage(source, 0, 0, width, height);
  const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, "image/jpeg", JPEG_QUALITY));
  if (!blob) throw new Error("sem imagem");
  return new File([blob], fileName, { type: "image/jpeg" });
}

/** Arquivo da galeria/câmera nativa → JPEG ≤ 1280 px. */
export async function compressFile(file: File): Promise<File> {
  const bmp = await createImageBitmap(file);
  try { return await compressToJpeg(bmp); } finally { bmp.close?.(); }
}
