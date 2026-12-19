import { MOUNTAIN_ROUTE, mountainPoint } from "@/lib/expeditions";

/** Montanha da tela do dia: perfil em cinza, rota tracejada até a bandeira e a posição de quem sobe (fração 0–1 da meta). */
export default function MountainProfile({ fraction }: { fraction: number }) {
  const pos = mountainPoint(fraction);
  const route = MOUNTAIN_ROUTE.map((p) => p.join(",")).join(" ");
  const flag = MOUNTAIN_ROUTE[MOUNTAIN_ROUTE.length - 1];
  return (
    <svg viewBox="0 0 350 190" role="img" aria-label={`Você está a ${Math.round(Math.min(1, Math.max(0, fraction)) * 100)}% do caminho até o cume`} className="w-full h-auto block" data-testid="mountain">
      <path d="M0 190 L0 158 L40 132 L80 120 L110 130 L150 86 L190 100 L230 66 L270 38 L292 18 L318 34 L350 62 L350 190 Z" fill="var(--surface)" />
      <polyline points={route} fill="none" stroke="var(--text-muted)" strokeWidth="2" strokeDasharray="4 5" strokeLinecap="round" />
      <polyline points={`${MOUNTAIN_ROUTE[0].join(",")} ${pos.x},${pos.y}`} fill="none" stroke="var(--brand)" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" data-testid="mountain-done" />
      <line x1={flag[0]} y1={flag[1]} x2={flag[0]} y2={flag[1] - 22} stroke="var(--text)" strokeWidth="2" />
      <path d={`M${flag[0]} ${flag[1] - 22} l16 5 l-16 5 z`} fill="var(--diet-fill)" />
      <circle cx={pos.x} cy={pos.y} r="9" fill="var(--bg)" stroke="var(--brand)" strokeWidth="3" data-testid="mountain-marker" />
      <circle cx={pos.x} cy={pos.y} r="3.5" fill="var(--diet-fill)" />
    </svg>
  );
}
