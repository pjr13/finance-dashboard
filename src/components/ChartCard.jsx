export default function ChartCard({ title, subtitle, children, actions }) {
  return (
    <div className="chart-container animate-in">
      <div className="chart-header">
        <div>
          <div className="chart-title">{title}</div>
          {subtitle && <div className="chart-subtitle">{subtitle}</div>}
        </div>
        {actions && <div>{actions}</div>}
      </div>
      <div className="chart-body">
        {children}
      </div>
    </div>
  );
}
