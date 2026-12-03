// Card de cume para compartilhar (story 1080×1920), desenhado em <canvas> como o cartão do resumo semanal.
// Só dados da expedição: sem foto de corpo/prato, sem peso, sem nome do paciente.
import { shareOrDownload, wrapLines, type ShareResult } from "@/lib/weeklyCard";

export interface CumeCardDados {
  /** ex.: "Expedição Natal" */
  titulo: string;
  /** altitude acumulada na expedição, em metros */
  metros: number;
  /** dia da expedição (ex.: 7) */
  dia?: number;
  /** dias seguidos */
  diasSeguidos?: number;
  /** altitude total do paciente (soma de tudo) */
  metrosTotais?: number;
  /** capa SEM bandeira (mesma origem do app); se faltar ou falhar, vai o fundo escuro */
  capa?: string;
  /** posição do cume na capa (0–1), para a bandeira */
  cumeX?: number;
  cumeY?: number;
}

export const CUME_W = 1080;
export const CUME_H = 1920;

const nf = (n: number) => n.toLocaleString("pt-BR");

/** Textos do card, na ordem em que aparecem (testável sem canvas). */
export function cumeCardTextos(d: CumeCardDados) {
  const stats: { value: string; label: string }[] = [];
  if (d.diasSeguidos != null) stats.push({ value: String(d.diasSeguidos), label: d.diasSeguidos === 1 ? "dia seguido" : "dias seguidos" });
  if (d.metrosTotais != null) stats.push({ value: `${nf(d.metrosTotais)} m`, label: "de altitude no total" });
  return {
    eyebrow: d.titulo.toUpperCase(),
    titulo: d.dia != null ? [`Dia ${d.dia}.`, `${nf(d.metros)} m acima.`] : [`${nf(d.metros)} m acima.`],
    stats,
    rodape: "Subindo com a Vertexa · vertexa.app.br",
  };
}

function carregarImagem(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function desenharBandeira(ctx: CanvasRenderingContext2D, x: number, y: number) {
  ctx.fillStyle = "#F5F5F7"; ctx.fillRect(x - 3, y - 110, 6, 110);
  ctx.fillStyle = "#FE4927"; ctx.beginPath();
  ctx.moveTo(x + 3, y - 110); ctx.lineTo(x + 78, y - 90); ctx.lineTo(x + 3, y - 66); ctx.closePath(); ctx.fill();
}

export async function drawCumeCard(d: CumeCardDados): Promise<Blob | null> {
  const canvas = document.createElement("canvas");
  canvas.width = CUME_W; canvas.height = CUME_H;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  const g = ctx.createLinearGradient(0, 0, 0, CUME_H);
  g.addColorStop(0, "#0B1A33"); g.addColorStop(1, "#08090C");
  ctx.fillStyle = g; ctx.fillRect(0, 0, CUME_W, CUME_H);

  const areaH = 1060;
  const img = d.capa ? await carregarImagem(d.capa) : null;
  if (img) {
    const esc = Math.max(CUME_W / img.width, areaH / img.height);
    const w = img.width * esc, h = img.height * esc;
    const cx = d.cumeX ?? 0.4875, cy = d.cumeY ?? 0.33;
    // enquadra o cume na área sem sair da imagem
    const ox = Math.min(0, Math.max(CUME_W - w, CUME_W / 2 - cx * w));
    const oy = Math.min(0, Math.max(areaH - h, areaH * 0.35 - cy * h));
    ctx.save(); ctx.beginPath(); ctx.rect(0, 0, CUME_W, areaH); ctx.clip();
    ctx.drawImage(img, ox, oy, w, h);
    ctx.restore();
    desenharBandeira(ctx, ox + cx * w, oy + cy * h);
    const fade = ctx.createLinearGradient(0, areaH - 360, 0, areaH + 40);
    fade.addColorStop(0, "rgba(8,9,12,0)"); fade.addColorStop(1, "#08090C");
    ctx.fillStyle = fade; ctx.fillRect(0, areaH - 360, CUME_W, 400);
  }

  const t = cumeCardTextos(d);
  ctx.textBaseline = "top";
  ctx.fillStyle = "#F5F5F7"; ctx.font = "600 38px sans-serif"; ctx.fillText("V E R T E X A", 80, 96);

  ctx.fillStyle = "#FFB547"; ctx.font = "700 34px sans-serif";
  wrapLines(t.eyebrow, 920, (s) => ctx.measureText(s).width).slice(0, 2).forEach((l, i) => ctx.fillText(l, 80, 1120 + i * 46));
  ctx.fillStyle = "#F5F5F7"; ctx.font = "800 124px sans-serif";
  t.titulo.forEach((l, i) => ctx.fillText(l, 80, 1220 + i * 140));

  const y0 = 1540;
  t.stats.forEach((st, i) => {
    const x = 80 + i * 400;
    ctx.fillStyle = "#FFB547"; ctx.font = "500 70px sans-serif"; ctx.fillText(st.value, x, y0);
    ctx.fillStyle = "#8E8E93"; ctx.font = "400 32px sans-serif"; ctx.fillText(st.label, x, y0 + 88);
  });

  ctx.fillStyle = "#8E8E93"; ctx.font = "400 32px sans-serif"; ctx.textAlign = "center";
  ctx.fillText(t.rodape, CUME_W / 2, CUME_H - 110);

  return new Promise((resolve) => canvas.toBlob((b) => resolve(b), "image/png"));
}

export async function compartilharCume(d: CumeCardDados): Promise<ShareResult | "erro"> {
  const blob = await drawCumeCard(d);
  if (!blob) return "erro";
  return shareOrDownload(blob, "meu-cume-vertexa.png", "Meu cume na Vertexa");
}
