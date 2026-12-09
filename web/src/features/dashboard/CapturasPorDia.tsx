const formato = new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "short", timeZone: "UTC" });
const formatoCompleto = new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeZone: "UTC" });
const msDia = 86_400_000;

export function CapturasPorDia({ dias, inicio, fim }: {
  dias: [string, number][];
  inicio: string;
  fim: string;
}) {
  if (!dias.length) return null;

  const primeiro = Date.parse(inicio || dias[0][0]);
  const ultimo = Date.parse(fim || dias[dias.length - 1][0]);
  const largura = 1000;
  const altura = 80;
  const intervalo = (ultimo - primeiro) / msDia + 1;
  const faixa = largura / intervalo;
  const barra = Math.min(42, faixa * .68);
  const maximo = dias.reduce((max, [, total]) => Math.max(max, total), 1);

  return (
    <section className="levantamento-serie" aria-labelledby="levantamento-serie-titulo">
      <header>
        <h2 id="levantamento-serie-titulo">Capturas por dia</h2>
        <span>Com indícios</span>
      </header>
      <div className="levantamento-serie__grafico" aria-hidden="true">
        <span>{maximo}</span>
        <svg viewBox={`0 0 ${largura} ${altura}`} preserveAspectRatio="none">
          <path d="M0 1H1000M0 40H1000M0 79H1000" fill="none" stroke="var(--linha)" vectorEffect="non-scaling-stroke" />
          {dias.map(([dia, total]) => {
            const x = ((Date.parse(dia) - primeiro) / msDia + .5) * faixa;
            const h = (altura - 3) * total / maximo;
            return <rect key={dia} x={x - barra / 2} y={altura - h - 1} width={barra} height={h} rx="1" fill="var(--acao)" />;
          })}
        </svg>
        <span>0</span>
        <div className="levantamento-serie__datas">
          <span>{formato.format(primeiro)}</span>
          {primeiro !== ultimo && <span>{formato.format(ultimo)}</span>}
        </div>
      </div>
      <details>
        <summary>Ver contagens por dia</summary>
        <p>Os demais dias do período têm zero capturas com indícios neste recorte.</p>
        <table>
          <thead><tr><th scope="col">Data</th><th scope="col">Capturas</th></tr></thead>
          <tbody>
            {dias.map(([dia, total]) => <tr key={dia}><th scope="row">{formatoCompleto.format(Date.parse(dia))}</th><td>{total}</td></tr>)}
          </tbody>
        </table>
      </details>
    </section>
  );
}
