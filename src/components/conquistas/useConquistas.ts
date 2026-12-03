import { useEffect, useState } from "react";
import { carregarConquistas, type VertexaConquistasApi } from "@/lib/conquistas/loader";

/** Carrega o módulo do cliente só quando o componente aparece (fora do bundle inicial). */
export function useConquistas(): { api: VertexaConquistasApi | null; erro: boolean } {
  const [api, setApi] = useState<VertexaConquistasApi | null>(null);
  const [erro, setErro] = useState(false);
  useEffect(() => {
    let vivo = true;
    carregarConquistas().then((a) => vivo && setApi(a), () => vivo && setErro(true));
    return () => { vivo = false; };
  }, []);
  return { api, erro };
}
