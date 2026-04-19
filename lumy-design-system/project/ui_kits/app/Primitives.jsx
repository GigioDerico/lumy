// Buttons, Badge, Card, KPI — cosmetic recreations.

const LumyButton = ({ variant = "primary", size = "md", icon, children, ...rest }) => {
  const cls = `lumy-btn lumy-btn-${variant} lumy-btn-${size}`;
  return (
    <button className={cls} {...rest}>
      {icon && <i data-lucide={icon} style={{width:16,height:16}}/>}
      {children}
    </button>
  );
};

const LumyBadge = ({ tone = "default", mono = false, children }) => (
  <span className={`lumy-badge lumy-badge-${tone} ${mono ? "is-mono":""}`}>{children}</span>
);

const LumyCard = ({ children, className = "", ...rest }) => (
  <div className={`lumy-card ${className}`} {...rest}>{children}</div>
);

const LumyKPI = ({ title, value, icon, trend, trendLabel, trendUp, accent = "primary" }) => (
  <div className="lumy-card lumy-kpi">
    <div className="lumy-kpi-top">
      <span className="lumy-kpi-title">{title}</span>
      <span className={`lumy-kpi-icon lumy-accent-${accent}`}>
        <i data-lucide={icon} style={{width:16,height:16}}/>
      </span>
    </div>
    <div className="lumy-kpi-value">{value}</div>
    {trend && (
      <div className="lumy-kpi-trend">
        <span className={trendUp ? "lumy-pos" : "lumy-neg"}>{trend}</span>
        <span className="lumy-muted"> {trendLabel}</span>
      </div>
    )}
  </div>
);

Object.assign(window, { LumyButton, LumyBadge, LumyCard, LumyKPI });
