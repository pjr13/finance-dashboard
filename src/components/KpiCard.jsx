export default function KpiCard({ label, value, change, changeLabel, accent = 'indigo', icon }) {
  const isPositive = change >= 0;
  return (
    <div className={`kpi-card ${accent} animate-in`}>
      <div className="kpi-label">{icon && <span style={{ marginRight: 6 }}>{icon}</span>}{label}</div>
      <div className="kpi-value">{value}</div>
      {change !== undefined && (
        <span className={`kpi-change ${isPositive ? 'positive' : 'negative'}`}>
          {isPositive ? '▲' : '▼'} {Math.abs(change)}%
          {changeLabel && <span style={{ marginLeft: 4, opacity: 0.7 }}>{changeLabel}</span>}
        </span>
      )}
    </div>
  );
}
