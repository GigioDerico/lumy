const LumySidebar = ({ active = "Comandas", onNav }) => {
  const groups = [
    { title: "Operação", items: [
      { name: "Agenda", icon: "calendar" },
      { name: "Clientes", icon: "users" },
      { name: "Comandas", icon: "clipboard-list" },
      { name: "Caixa", icon: "wallet" },
    ]},
    { title: "Catálogo", items: [
      { name: "Categorias", icon: "box" },
      { name: "Serviços", icon: "scissors" },
      { name: "Pacotes", icon: "package" },
    ]},
    { title: "Financeiro", items: [
      { name: "Vendas", icon: "tag" },
      { name: "Pagamentos", icon: "credit-card" },
      { name: "Fluxo de Caixa", icon: "trending-up" },
      { name: "Despesas", icon: "receipt" },
      { name: "Vales", icon: "pie-chart" },
    ]},
    { title: "Pessoas", items: [
      { name: "Colaboradores", icon: "user-circle" },
      { name: "Permissões", icon: "shield-check" },
    ]},
    { title: "Configurações", items: [
      { name: "Unidade", icon: "store" },
      { name: "Regras", icon: "sliders" },
      { name: "Integrações", icon: "link" },
      { name: "Assinatura", icon: "sparkles" },
    ]},
  ];

  return (
    <aside className="lumy-sidebar">
      <div className="lumy-sidebar-brand">
        <div className="lumy-logo-square"><i data-lucide="sparkles" style={{width:18,height:18}}/></div>
        <span className="lumy-wordmark">Lumy</span>
      </div>
      <nav className="lumy-sidebar-nav">
        {groups.map(g => (
          <div key={g.title} className="lumy-nav-group">
            <div className="lumy-nav-grouplabel">{g.title}</div>
            <div className="lumy-nav-items">
              {g.items.map(it => (
                <button
                  key={it.name}
                  className={`lumy-nav-item ${active === it.name ? "is-active" : ""}`}
                  onClick={() => onNav && onNav(it.name)}
                >
                  <i data-lucide={it.icon} style={{width:16,height:16}}/>
                  <span>{it.name}</span>
                </button>
              ))}
            </div>
          </div>
        ))}
      </nav>
    </aside>
  );
};
window.LumySidebar = LumySidebar;
