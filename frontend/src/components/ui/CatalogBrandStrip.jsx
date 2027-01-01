import "./CatalogBrandStrip.css";

const format = (value) => new Intl.NumberFormat("pt-BR").format(value);

export function CatalogHeroStats({ summary }) {
  const stats = [
    [format(summary.questions), "questões"],
    [format(summary.simulations), "simulados"],
  ];
  const updated = new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeZone: "America/Sao_Paulo" }).format(new Date(summary.updatedAt));
  return <dl className="catalog-hero-stats" aria-label="Números do acervo publicado" title={summary.verified ? "Acervo publicado, atualizado automaticamente" : "Última contagem verificada em " + updated}>
    {stats.map(([value, label]) => <div key={label} className="catalog-hero-stat"><dt>{label}</dt><dd>{value}</dd></div>)}
  </dl>;
}
