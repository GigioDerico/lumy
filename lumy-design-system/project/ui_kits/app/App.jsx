const { useState } = React;

const COMANDAS_SEED = [
  { id: "CMD-1042", client: "Marina Souza", time: "09:30", services: ["Corte Feminino", "Hidratação"], total: "R$ 180,00", professional: "Ana Silva", status: "aberta" },
  { id: "CMD-1043", client: "Juliana Mendes", time: "10:00", services: ["Coloração", "Escova"], total: "R$ 320,00", professional: "Carlos Dias", status: "aberta" },
  { id: "CMD-1040", client: "Fernanda Costa", time: "08:15", services: ["Manicure", "Pedicure"], total: "R$ 75,00", professional: "Bia Santos", status: "atendimento" },
  { id: "CMD-1039", client: "Patrícia Lima", time: "08:00", services: ["Limpeza de Pele"], total: "R$ 150,00", professional: "Dra. Laura", status: "fechada" },
];

const TRANSACTIONS = [
  { id: "TRX-091", client: "Marina Souza", service: "Corte + Hidratação", date: "Hoje, 10:30", amount: "R$ 180,00", status: "Pago", type: "in" },
  { id: "TRX-090", client: "Fornecedor Cosméticos", service: "Reposição de Estoque", date: "Hoje, 09:15", amount: "R$ 450,00", status: "Pendente", type: "out" },
  { id: "TRX-089", client: "Juliana Mendes", service: "Coloração", date: "Ontem, 16:45", amount: "R$ 320,00", status: "Pago", type: "in" },
  { id: "TRX-088", client: "Fernanda Costa", service: "Manicure", date: "Ontem, 14:20", amount: "R$ 75,00", status: "Cancelado", type: "in" },
];

const Dashboard = ({ onSelectComanda }) => (
  <div className="lumy-view">
    <div className="lumy-view-head">
      <div>
        <h1 className="lumy-view-title">Visão Geral</h1>
        <p className="lumy-view-sub">Acompanhe o desempenho do salão hoje.</p>
      </div>
      <LumyButton icon="plus" variant="primary">Nova Comanda</LumyButton>
    </div>

    <div className="lumy-kpi-grid">
      <LumyKPI title="Comandas Abertas" value="12" icon="clipboard-list" accent="primary"/>
      <LumyKPI title="Em Atendimento" value="8" icon="users" accent="warning"/>
      <LumyKPI title="Tempo Médio" value="1h 15m" icon="clock" accent="info"/>
      <LumyKPI title="Faturamento (Hoje)" value="R$ 1.250" icon="dollar-sign" accent="success" trend="+12%" trendLabel="vs. ontem" trendUp/>
    </div>

    <section className="lumy-card lumy-section">
      <div className="lumy-section-head">
        <h3>Quadro de Comandas</h3>
        <div className="lumy-row-gap">
          <button className="lumy-btn lumy-btn-outline lumy-btn-sm">Todos os profissionais</button>
          <button className="lumy-btn lumy-btn-outline lumy-btn-sm">Hoje</button>
        </div>
      </div>
      <div className="lumy-section-body lumy-scroll-x">
        <LumyComandaBoard comandas={COMANDAS_SEED} onSelect={onSelectComanda}/>
      </div>
    </section>

    <section className="lumy-card lumy-section">
      <div className="lumy-section-head">
        <h3>Últimas Transações</h3>
        <button className="lumy-btn lumy-btn-ghost lumy-btn-sm lumy-text-primary">Ver todas</button>
      </div>
      <table className="lumy-table">
        <thead>
          <tr>
            <th>ID</th><th>Cliente / Fornecedor</th><th>Serviço</th><th>Data</th><th>Status</th><th style={{textAlign:"right"}}>Valor</th>
          </tr>
        </thead>
        <tbody>
          {TRANSACTIONS.map(t => (
            <tr key={t.id}>
              <td><span className="lumy-mono-muted">{t.id}</span></td>
              <td><b>{t.client}</b></td>
              <td className="lumy-muted">{t.service}</td>
              <td className="lumy-muted">{t.date}</td>
              <td>
                <span className={`lumy-badge ${
                  t.status === "Pago" ? "lumy-badge-success" :
                  t.status === "Pendente" ? "lumy-badge-warning" :
                  "lumy-badge-danger"
                }`}>{t.status}</span>
              </td>
              <td style={{textAlign:"right"}}>
                <span className={`lumy-amt ${t.type === "in" ? "lumy-pos" : "lumy-neg"}`}>
                  <i data-lucide={t.type === "in" ? "arrow-up-right" : "arrow-down-right"} style={{width:14,height:14}}/>
                  {t.amount}
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  </div>
);

const App = () => {
  const [selected, setSelected] = useState(null);
  const [active, setActive] = useState("Comandas");

  // re-run lucide when DOM changes
  React.useEffect(() => { if (window.lucide) window.lucide.createIcons(); });

  return (
    <div className="lumy-app">
      <LumySidebar active={active} onNav={setActive}/>
      <div className="lumy-main">
        <LumyHeader/>
        <main className="lumy-content">
          <Dashboard onSelectComanda={setSelected}/>
        </main>
      </div>
      <LumyComandaDrawer open={!!selected} onClose={() => setSelected(null)} comanda={selected}/>
    </div>
  );
};

ReactDOM.createRoot(document.getElementById("root")).render(<App/>);
