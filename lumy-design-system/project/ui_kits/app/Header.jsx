const LumyHeader = ({ unit = "Studio Beauty Center", user = "Ana Silva", role = "Gerente", onSearch }) => (
  <header className="lumy-header">
    <div className="lumy-header-left">
      <h1 className="lumy-header-title">{unit}</h1>
      <button className="lumy-btn-ghost lumy-btn-sm">
        Trocar unidade <i data-lucide="chevron-down" style={{width:14,height:14}}/>
      </button>
    </div>
    <div className="lumy-header-right">
      <div className="lumy-search">
        <i data-lucide="search" style={{width:14,height:14}}/>
        <input type="search" placeholder="Buscar comandas..." onChange={e => onSearch && onSearch(e.target.value)} />
      </div>
      <button className="lumy-icon-btn lumy-has-dot" aria-label="Notificações">
        <i data-lucide="bell" style={{width:18,height:18}}/>
      </button>
      <div className="lumy-user">
        <div className="lumy-avatar" aria-hidden>
          <span>{user.split(" ").map(n=>n[0]).slice(0,2).join("")}</span>
        </div>
        <div className="lumy-user-meta">
          <span className="lumy-user-name">{user}</span>
          <span className="lumy-user-role">{role}</span>
        </div>
      </div>
    </div>
  </header>
);
window.LumyHeader = LumyHeader;
