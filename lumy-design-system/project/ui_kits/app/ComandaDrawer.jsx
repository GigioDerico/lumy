const LumyComandaDrawer = ({ open, onClose, comanda }) => {
  if (!comanda) return null;
  return (
    <>
      <div className={`lumy-drawer-backdrop ${open ? "is-open":""}`} onClick={onClose}/>
      <aside className={`lumy-drawer ${open ? "is-open":""}`}>
        <header className="lumy-drawer-head">
          <div>
            <div className="lumy-drawer-title">
              <h2>{comanda.client}</h2>
              <span className="lumy-chip-mono">{comanda.id}</span>
            </div>
            <p className="lumy-drawer-sub">
              <i data-lucide="clock" style={{width:14,height:14}}/> Agendado para as <b>{comanda.time}</b>
            </p>
          </div>
          <button className="lumy-icon-btn" aria-label="Fechar" onClick={onClose}>
            <i data-lucide="x" style={{width:18,height:18}}/>
          </button>
        </header>

        <div className="lumy-drawer-body">
          <section className="lumy-card lumy-drawer-section">
            <div className="lumy-section-head">
              <h3><i data-lucide="scissors" style={{width:18,height:18}}/> Serviços</h3>
              <button className="lumy-btn lumy-btn-outline lumy-btn-sm">Adicionar</button>
            </div>
            <div className="lumy-svc-list">
              {comanda.services.map((s,i) => (
                <div key={i} className="lumy-svc-row">
                  <div>
                    <div className="lumy-svc-name">{s}</div>
                    <div className="lumy-svc-pro"><i data-lucide="user" style={{width:12,height:12}}/>{comanda.professional}</div>
                  </div>
                  <span className="lumy-svc-amt">{comanda.total}</span>
                </div>
              ))}
            </div>
          </section>

          <section className="lumy-card lumy-drawer-section">
            <h3><i data-lucide="gift" style={{width:18,height:18}}/> Produtos</h3>
            <div className="lumy-empty-dashed">
              <span>+ Adicionar Produto</span>
            </div>
          </section>

          <section className="lumy-card lumy-drawer-section">
            <h3><i data-lucide="credit-card" style={{width:18,height:18}}/> Resumo do Pagamento</h3>
            <div className="lumy-sum-row"><span className="lumy-muted">Subtotal</span><b>{comanda.total}</b></div>
            <div className="lumy-sum-row"><span className="lumy-muted">Descontos</span><b className="lumy-pos">R$ 0,00</b></div>
            <div className="lumy-sum-total">
              <span className="lumy-eyebrow">Total a pagar</span>
              <span className="lumy-total-big">{comanda.total}</span>
            </div>
          </section>
        </div>

        <footer className="lumy-drawer-foot">
          <button className="lumy-btn lumy-btn-outline lumy-btn-lg">Salvar Rascunho</button>
          <button className="lumy-btn lumy-btn-primary lumy-btn-lg">
            <i data-lucide="check-circle-2" style={{width:18,height:18}}/> Fechar Conta
          </button>
        </footer>
      </aside>
    </>
  );
};
window.LumyComandaDrawer = LumyComandaDrawer;
