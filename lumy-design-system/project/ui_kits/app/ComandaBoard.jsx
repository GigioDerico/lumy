const LumyComandaBoard = ({ comandas, onSelect }) => {
  const columns = [
    { id: "aberta", title: "Abertas", tone: "primary" },
    { id: "atendimento", title: "Em Atendimento", tone: "warning" },
    { id: "fechada", title: "Fechadas", tone: "success" },
  ];

  return (
    <div className="lumy-board">
      {columns.map(col => {
        const items = comandas.filter(c => c.status === col.id);
        return (
          <div key={col.id} className="lumy-board-col">
            <div className="lumy-board-head">
              <div className="lumy-board-title">
                <h4>{col.title}</h4>
                <span className={`lumy-badge lumy-badge-${col.tone}`}>{items.length}</span>
              </div>
              <button className="lumy-icon-btn-sm" aria-label="Mais"><i data-lucide="more-horizontal" style={{width:14,height:14}}/></button>
            </div>
            <div className="lumy-board-lane">
              {items.map(c => (
                <div key={c.id} className="lumy-comanda-card" onClick={() => onSelect && onSelect(c)}>
                  <div className="lumy-comanda-top">
                    <div>
                      <span className="lumy-chip-mono">{c.id}</span>
                      <div className="lumy-comanda-name">{c.client}</div>
                    </div>
                  </div>
                  <div className="lumy-comanda-meta">
                    <div><i data-lucide="clock" style={{width:14,height:14}}/>Agendado para <b>{c.time}</b></div>
                    <div><i data-lucide="scissors" style={{width:14,height:14}}/>{c.services.join(", ")}</div>
                    <div><i data-lucide="user" style={{width:14,height:14}}/>{c.professional}</div>
                  </div>
                  <div className="lumy-comanda-foot">
                    <span className="lumy-eyebrow">Total Estimado</span>
                    <span className="lumy-total">{c.total}</span>
                  </div>
                </div>
              ))}
              {items.length === 0 && (
                <div className="lumy-empty">
                  <div className="lumy-empty-icon"><i data-lucide="clipboard-list" style={{width:18,height:18}}/></div>
                  <p>Nenhuma comanda</p>
                </div>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
};
window.LumyComandaBoard = LumyComandaBoard;
