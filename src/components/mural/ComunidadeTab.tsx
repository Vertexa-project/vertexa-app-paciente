import MuralFeed from "./MuralFeed";

/** Subaba «Comunidade»: o mural de todos os pacientes da clínica (só apelido e avatar). Fica numa subaba própria para ser achada sem procurar. */
export default function ComunidadeTab() {
  return (
    <div className="mt-5 pb-28" data-testid="comunidade-tab">
      <p className="text-sm text-muted-foreground mb-3">Mural da comunidade da sua clínica. Todo mundo aparece só com apelido e avatar.</p>
      <MuralFeed scope="comunidade" placeholder="Conte como foi a sua subida…" emptyText="Ainda não há mensagens. Escreva a primeira!" />
    </div>
  );
}
