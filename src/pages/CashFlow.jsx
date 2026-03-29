import {
  BarChart, Bar, AreaChart, Area, Cell,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend, ReferenceLine
} from 'recharts';
import KpiCard from '../components/KpiCard';
import ChartCard from '../components/ChartCard';
import { AuthBanner, DataStatusBar } from '../components/DataStatus';
import { useFinancialData } from '../hooks/useFinancialData';
import * as mock from '../data/mockData';

const CustomTooltip = ({ active, payload, label }) => {
  if (!active || !payload) return null;
  return (
    <div style={{
      background: '#1e293b',
      border: '1px solid rgba(255,255,255,0.1)',
      borderRadius: 10,
      padding: '10px 14px',
      fontSize: 12,
    }}>
      <div style={{ fontWeight: 700, marginBottom: 6, color: '#f1f5f9' }}>{label}</div>
      {payload.map((p, i) => (
        <div key={i} style={{ color: p.color, marginBottom: 2 }}>
          {p.name}：${Math.abs(p.value).toLocaleString()}
        </div>
      ))}
    </div>
  );
};

export default function CashFlow() {
  const { authed, data: realData } = useFinancialData();
  const hasData = authed && realData;

  const cashFlowData = hasData ? realData.cashFlowData : mock.cashFlowData;
  const latestMonth = cashFlowData[cashFlowData.length - 1];

  const formatCurrency = mock.formatCurrency;
  const formatFullCurrency = mock.formatFullCurrency;

  // Waterfall chart data
  const estimatedStartCash = hasData ? (realData.totalCurrentAssets - latestMonth.net) : 320000;
  const waterfallData = [
    { name: '期初現金', value: estimatedStartCash, fill: '#64748b' },
    { name: '營運現金流', value: latestMonth.operating, fill: '#10b981' },
    { name: '投資現金流', value: latestMonth.investing, fill: '#a855f7' },
    { name: '理財現金流', value: latestMonth.financing, fill: '#f59e0b' },
    { name: '期末現金', value: estimatedStartCash + latestMonth.net, fill: '#0ea5e9' },
  ];

  return (
    <div>
      <div className="page-header">
        <h1>💧 現金流量表</h1>
        <p>Cash Flow Statement — {hasData ? realData.currentMonth.replace('/', '年') + '月' : '2026年3月'}</p>
      </div>

      <AuthBanner />
      <DataStatusBar />

      <div className="kpi-grid">
        <KpiCard icon="🏭" label="營運現金流" value={formatCurrency(latestMonth.operating)} accent="emerald" />
        <KpiCard icon="📈" label="投資現金流" value={formatCurrency(latestMonth.investing)} accent="purple" />
        <KpiCard icon="🏦" label="理財現金流" value={formatCurrency(latestMonth.financing)} accent="amber" />
        <KpiCard icon="💰" label="淨現金流" value={formatCurrency(latestMonth.net)} accent="indigo" />
      </div>

      {/* Monthly categories */}
      <ChartCard title="月度現金流分類" subtitle="營運 / 投資 / 理財">
        <ResponsiveContainer width="100%" height={320}>
          <BarChart data={cashFlowData}>
            <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
            <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#64748b' }} />
            <YAxis tick={{ fontSize: 11, fill: '#64748b' }} tickFormatter={v => `${v / 1000}k`} />
            <Tooltip content={<CustomTooltip />} />
            <Legend />
            <ReferenceLine y={0} stroke="rgba(255,255,255,0.2)" />
            <Bar dataKey="operating" name="營運" fill="#10b981" radius={[4, 4, 0, 0]} />
            <Bar dataKey="investing" name="投資" fill="#a855f7" radius={[4, 4, 0, 0]} />
            <Bar dataKey="financing" name="理財" fill="#f59e0b" radius={[4, 4, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </ChartCard>

      <div className="grid-2">
        {/* Net trend */}
        <ChartCard title="淨現金流趨勢" subtitle="每月淨現金變動">
          <ResponsiveContainer width="100%" height={280}>
            <AreaChart data={cashFlowData}>
              <defs>
                <linearGradient id="gradNet" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#0ea5e9" stopOpacity={0.3} />
                  <stop offset="95%" stopColor="#0ea5e9" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
              <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#64748b' }} />
              <YAxis tick={{ fontSize: 11, fill: '#64748b' }} tickFormatter={v => `${v / 1000}k`} />
              <Tooltip content={<CustomTooltip />} />
              <ReferenceLine y={0} stroke="rgba(255,255,255,0.15)" />
              <Area type="monotone" dataKey="net" name="淨現金流" stroke="#0ea5e9" fill="url(#gradNet)" strokeWidth={2.5} dot={{ r: 4, fill: '#0ea5e9' }} />
            </AreaChart>
          </ResponsiveContainer>
        </ChartCard>

        {/* Waterfall */}
        <ChartCard title="本月現金瀑布圖" subtitle="現金水位變化">
          <ResponsiveContainer width="100%" height={280}>
            <BarChart data={waterfallData}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
              <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#64748b' }} />
              <YAxis tick={{ fontSize: 11, fill: '#64748b' }} tickFormatter={v => `${(v / 10000).toFixed(0)}萬`} />
              <Tooltip content={<CustomTooltip />} />
              <ReferenceLine y={0} stroke="rgba(255,255,255,0.15)" />
              <Bar dataKey="value" name="金額" radius={[6, 6, 0, 0]}>
                {waterfallData.map((entry, i) => (
                  <Cell key={i} fill={entry.fill} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>
      </div>

      {/* Detail table */}
      <ChartCard title="現金流量明細" subtitle="近六個月">
        <div className="table-container">
          <table className="data-table">
            <thead>
              <tr>
                <th>月份</th>
                <th style={{ textAlign: 'right' }}>營運現金流</th>
                <th style={{ textAlign: 'right' }}>投資現金流</th>
                <th style={{ textAlign: 'right' }}>理財現金流</th>
                <th style={{ textAlign: 'right' }}>淨現金流</th>
              </tr>
            </thead>
            <tbody>
              {cashFlowData.map((row, i) => (
                <tr key={i}>
                  <td>{row.month}</td>
                  <td style={{ textAlign: 'right', color: row.operating >= 0 ? '#10b981' : '#f43f5e' }}>
                    {formatFullCurrency(row.operating)}
                  </td>
                  <td style={{ textAlign: 'right', color: row.investing >= 0 ? '#10b981' : '#f43f5e' }}>
                    {formatFullCurrency(row.investing)}
                  </td>
                  <td style={{ textAlign: 'right', color: row.financing >= 0 ? '#10b981' : '#f43f5e' }}>
                    {formatFullCurrency(row.financing)}
                  </td>
                  <td style={{ textAlign: 'right', fontWeight: 700, color: row.net >= 0 ? '#0ea5e9' : '#f43f5e' }}>
                    {formatFullCurrency(row.net)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </ChartCard>
    </div>
  );
}
