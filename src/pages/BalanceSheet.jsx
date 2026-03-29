import {
  AreaChart, Area, BarChart, Bar, Cell,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend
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

function SectionTable({ title, emoji, items, total, colorClass }) {
  return (
    <>
      <tr>
        <td colSpan={2} style={{ fontWeight: 700, color: colorClass, padding: '14px 16px 8px', fontSize: 13 }}>
          {emoji} {title}
        </td>
      </tr>
      {items.map((item, i) => (
        <tr key={i}>
          <td style={{ paddingLeft: 32 }}>{item.name}</td>
          <td style={{ textAlign: 'right' }}>{mock.formatFullCurrency(item.amount)}</td>
        </tr>
      ))}
      <tr>
        <td style={{ fontWeight: 700 }}>{title}合計</td>
        <td style={{ textAlign: 'right', fontWeight: 700, color: colorClass }}>{mock.formatFullCurrency(total)}</td>
      </tr>
    </>
  );
}

export default function BalanceSheet() {
  const { authed, data: realData } = useFinancialData();
  const hasData = authed && realData;

  const bsData = hasData ? realData.balanceSheetData : mock.balanceSheetData;
  const assetTrend = hasData ? realData.assetTrend : mock.assetTrend;

  const totalCurrentAssets = hasData ? realData.totalCurrentAssets : bsData.assets.current.reduce((s, a) => s + a.amount, 0);
  const totalInvestments = hasData ? realData.totalInvestments : bsData.assets.investments.reduce((s, a) => s + a.amount, 0);
  const totalFixedAssets = bsData.assets.fixed?.reduce((s, a) => s + a.amount, 0) || 0;
  const totalAssets = hasData ? realData.totalAssets : totalCurrentAssets + totalInvestments + totalFixedAssets;
  const totalCurrentLiab = bsData.liabilities.current.reduce((s, l) => s + l.amount, 0);
  const totalLongTermLiab = bsData.liabilities.longTerm?.reduce((s, l) => s + l.amount, 0) || 0;
  const totalLiabilities = hasData ? realData.totalLiabilities : totalCurrentLiab + totalLongTermLiab;
  const netWorth = totalAssets - totalLiabilities;

  const assetComposition = [
    { name: '現金存款', value: totalCurrentAssets, fill: '#0ea5e9' },
    { name: '投資', value: totalInvestments, fill: '#a855f7' },
    ...(totalFixedAssets > 0 ? [{ name: '固定資產', value: totalFixedAssets, fill: '#f59e0b' }] : []),
    ...(totalLiabilities > 0 ? [{ name: '負債', value: -totalLiabilities, fill: '#f43f5e' }] : []),
  ];

  const formatCurrency = mock.formatCurrency;
  const formatFullCurrency = mock.formatFullCurrency;

  return (
    <div>
      <div className="page-header">
        <h1>🏦 資產負債表</h1>
        <p>Balance Sheet — {hasData ? realData.currentMonth.replace('/', '年') + '月' : '2026年3月'}</p>
      </div>

      <AuthBanner />
      <DataStatusBar />

      <div className="kpi-grid">
        <KpiCard icon="📊" label="總資產" value={formatCurrency(totalAssets)} accent="sky" />
        <KpiCard icon="💳" label="總負債" value={formatCurrency(totalLiabilities)} accent="rose" />
        <KpiCard icon="💎" label="淨資產" value={formatCurrency(netWorth)} accent="indigo" />
        <KpiCard icon="🛡️" label="負債比率" value={`${totalAssets > 0 ? ((totalLiabilities / totalAssets) * 100).toFixed(1) : 0}%`} accent="emerald" />
      </div>

      {/* Net Worth Trend */}
      <ChartCard title="淨資產趨勢" subtitle="近六個月">
        <ResponsiveContainer width="100%" height={300}>
          <AreaChart data={assetTrend}>
            <defs>
              <linearGradient id="gradNetWorth" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#6366f1" stopOpacity={0.3} />
                <stop offset="95%" stopColor="#6366f1" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
            <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#64748b' }} />
            <YAxis tick={{ fontSize: 11, fill: '#64748b' }} tickFormatter={v => `${(v / 10000).toFixed(0)}萬`} />
            <Tooltip content={<CustomTooltip />} />
            <Legend />
            <Area type="monotone" dataKey="assets" name="總資產" stroke="#0ea5e9" fill="none" strokeWidth={2} strokeDasharray="5 5" />
            <Area type="monotone" dataKey="netWorth" name="淨資產" stroke="#6366f1" fill="url(#gradNetWorth)" strokeWidth={2.5} dot={{ r: 4, fill: '#6366f1' }} />
          </AreaChart>
        </ResponsiveContainer>
      </ChartCard>

      <div className="grid-2">
        {/* Asset Composition */}
        <ChartCard title="資產組成" subtitle="各類別金額">
          <ResponsiveContainer width="100%" height={280}>
            <BarChart data={assetComposition} layout="vertical">
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
              <XAxis type="number" tick={{ fontSize: 11, fill: '#64748b' }} tickFormatter={v => `${(v / 10000).toFixed(0)}萬`} />
              <YAxis type="category" dataKey="name" tick={{ fontSize: 12, fill: '#94a3b8' }} width={80} />
              <Tooltip content={<CustomTooltip />} />
              <Bar dataKey="value" name="金額" radius={[0, 6, 6, 0]}>
                {assetComposition.map((entry, i) => (
                  <Cell key={i} fill={entry.fill} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        {/* Account Summary */}
        <ChartCard title="帳戶總覽" subtitle="各帳戶餘額">
          <div style={{ maxHeight: 280, overflowY: 'auto' }}>
            {bsData.assets.current.map((a, i) => (
              <div className="stat-row" key={i}>
                <span className="stat-row-label">🏧 {a.name}</span>
                <span className="stat-row-value positive">{formatFullCurrency(a.amount)}</span>
              </div>
            ))}
            {bsData.assets.investments.map((a, i) => (
              <div className="stat-row" key={`inv-${i}`}>
                <span className="stat-row-label">📈 {a.name}</span>
                <span className="stat-row-value positive">{formatFullCurrency(a.amount)}</span>
              </div>
            ))}
          </div>
        </ChartCard>
      </div>

      {/* Detailed Table */}
      <ChartCard title="完整資產負債表" subtitle="所有科目明細">
        <div className="table-container">
          <table className="data-table">
            <thead>
              <tr>
                <th>科目</th>
                <th style={{ textAlign: 'right' }}>金額 (TWD)</th>
              </tr>
            </thead>
            <tbody>
              <SectionTable title="流動資產" emoji="🏧" items={bsData.assets.current} total={totalCurrentAssets} colorClass="#0ea5e9" />
              {bsData.assets.investments.length > 0 && (
                <SectionTable title="投資" emoji="📈" items={bsData.assets.investments} total={totalInvestments} colorClass="#a855f7" />
              )}
              {bsData.assets.fixed?.length > 0 && (
                <SectionTable title="固定資產" emoji="🚗" items={bsData.assets.fixed} total={totalFixedAssets} colorClass="#f59e0b" />
              )}
              <tr style={{ background: 'rgba(14,165,233,0.05)' }}>
                <td style={{ fontWeight: 800, fontSize: 14 }}>📊 資產總計</td>
                <td style={{ textAlign: 'right', fontWeight: 800, fontSize: 14, color: '#0ea5e9' }}>{formatFullCurrency(totalAssets)}</td>
              </tr>
              {bsData.liabilities.current.length > 0 && (
                <SectionTable title="流動負債" emoji="💳" items={bsData.liabilities.current} total={totalCurrentLiab} colorClass="#f43f5e" />
              )}
              {bsData.liabilities.longTerm?.length > 0 && (
                <SectionTable title="長期負債" emoji="📋" items={bsData.liabilities.longTerm} total={totalLongTermLiab} colorClass="#fb7185" />
              )}
              {totalLiabilities > 0 && (
                <tr style={{ background: 'rgba(244,63,94,0.05)' }}>
                  <td style={{ fontWeight: 800, fontSize: 14 }}>💳 負債總計</td>
                  <td style={{ textAlign: 'right', fontWeight: 800, fontSize: 14, color: '#f43f5e' }}>{formatFullCurrency(totalLiabilities)}</td>
                </tr>
              )}
              <tr style={{ background: 'rgba(99,102,241,0.08)', borderTop: '2px solid var(--accent-indigo)' }}>
                <td style={{ fontWeight: 800, fontSize: 15 }}>💎 淨資產 (業主權益)</td>
                <td style={{ textAlign: 'right', fontWeight: 800, fontSize: 15, color: '#6366f1' }}>{formatFullCurrency(netWorth)}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </ChartCard>
    </div>
  );
}
