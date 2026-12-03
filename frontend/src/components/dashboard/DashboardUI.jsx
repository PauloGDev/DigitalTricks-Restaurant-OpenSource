import "./dashboard-ui.css";

export function Workspace({ isDark = true, children, className = "" }) {
  return <section className={`dashboard-workspace ${className}`} data-theme={isDark ? "dark" : "light"}>{children}</section>;
}
export function PageHeading({ title, description, actions }) {
  return <header className="dw-heading"><div className="min-w-0"><h2>{title}</h2>{description && <p>{description}</p>}</div>{actions && <div className="dw-actions">{actions}</div>}</header>;
}
export function Metrics({ items }) {
  return <dl className="dw-metrics">{items.map(({ label, value, detail }) => <div key={label}><dt>{label}</dt><dd>{value}</dd>{detail && <p>{detail}</p>}</div>)}</dl>;
}
export function EmptyState({ title, description, action }) {
  return <div className="dw-empty"><h3>{title}</h3><p>{description}</p>{action}</div>;
}
export function SectionNav({ items, value, onChange, label = "Seções" }) {
  return <nav className="dw-tabs" aria-label={label}>{items.map(item => <button type="button" key={item.value} aria-current={value === item.value ? "page" : undefined} onClick={() => onChange(item.value)}>{item.label}{item.count != null && <span>{item.count}</span>}</button>)}</nav>;
}
