import { forwardRef, type SVGProps } from "react";
import { MS_PATHS, type MsIconName } from "./msPaths";

/**
 * Ícone Material Symbols Rounded (peso 300, 24 px) desenhado em SVG embutido (Quadro #2279).
 * - `filled`: FILL 1 (aba ativa, selo desbloqueado); padrão é contorno (FILL 0).
 * - A cor vem de `currentColor` (classe de texto), igual aos ícones de antes.
 * - Aceita `size` e `className` como os ícones do lucide, para trocar sem mexer no layout.
 */
export interface MsIconProps extends Omit<SVGProps<SVGSVGElement>, "ref"> {
  name: MsIconName;
  filled?: boolean;
  size?: number | string;
  strokeWidth?: number; // ignorado: compatibilidade com chamadas do lucide
}

export const MsIcon = forwardRef<SVGSVGElement, MsIconProps>(function MsIcon(
  { name, filled = false, size = 24, strokeWidth: _sw, ...rest },
  ref,
) {
  const p = MS_PATHS[name];
  return (
    <svg
      ref={ref}
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 -960 960 960"
      width={size}
      height={size}
      fill="currentColor"
      aria-hidden="true"
      focusable="false"
      data-ms-icon={name}
      data-ms-fill={filled ? "1" : "0"}
      {...rest}
    >
      <path d={filled ? p.f : p.o} />
    </svg>
  );
});

/** Cria um componente com a mesma forma de uso de um ícone do lucide (`<X size className />`). */
export function msIcon(name: MsIconName, filled = false) {
  const C = forwardRef<SVGSVGElement, Omit<MsIconProps, "name">>(function Ms(props, ref) {
    return <MsIcon ref={ref} name={name} filled={props.filled ?? filled} {...props} />;
  });
  C.displayName = `Ms(${name})`;
  return C;
}
