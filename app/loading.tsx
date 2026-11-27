export default function Carregando() {
  return (
    <div className="carregando placeholder-glow" aria-busy="true">
      <span className="visually-hidden">Carregando…</span>
      <div className="cabecalho-pagina">
        <span className="placeholder carregando-titulo" />
      </div>
      <div className="row g-3 g-lg-4">
        {[0, 1, 2].map((indice) => (
          <div key={indice} className="col-lg-4">
            <div className="cartao p-4">
              <span className="placeholder col-4 mb-3" />
              <span className="placeholder placeholder-lg col-7 mb-2" />
              <span className="placeholder col-10" />
            </div>
          </div>
        ))}
        <div className="col-12">
          <div className="cartao p-4 d-flex flex-column gap-3">
            {[0, 1, 2, 3, 4].map((indice) => (
              <span key={indice} className="placeholder col-12" />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
