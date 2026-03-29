import {
  AreaChart, Area, PieChart, Pie, Cell,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend
} from 'recharts';
import KpiCard from '../components/KpiCard';
import ChartCard from '../components/ChartCard';
import { AuthBanner, DataStatusBar } from '../components/DataStatus';
import { useFinancialData } from '../hooks/useFinancialData';
import * as mock from '../data/mockData';

const COLORS = ['#f43f5e', '#f59e0b', '#6366f1', '#a855f7', '#0ea5e9', '#10b981', '#64748b'];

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

export default function Dashboard() {
  const { authed, data: realData, loading } = useFinancialData();
  const hasData = authed && realData;

  // Use real data or fallback to mock
  const monthlyData = hasData ? realData.monthlyData : mock.monthlyData;
  const expenseCategories = hasData ? realData.expenseCategories : mock.expenseCategories;
  const totalIncome = hasData ? realData.totalIncome : 90000;
  const totalExpense = hasData ? realData.totalExpense : 55000;
  const netProfit = hasData ? realData.netProfit : 35000;
  const netWorth = hasData ? realData.netWorth : 2972000;
  const incomeChange = hasData ? realData.incomeChange : 3.4;
  const expenseChange = hasData ? realData.expenseChange : 8.3;
  const recentTransactions = hasData ? realData.recentTransactions : mock.recentTransactions;

  const formatCurrency = mock.formatCurrency;
  const formatFullCurrency = mock.formatFullCurrency;

  return (
    <div>
      <div className="page-header">
        <h1>📊 財務總覽</h1>
        <p>您的個人財務健康狀態一覽 — {hasData ? realData.currentMonth.replace('/', '年') + '月' : '2026年3月'}</p>
      </div>

      <AuthBanner />
      <DataStatusBar />

      <div className="kpi-grid">
        <KpiCard icon="🪙" label="本月收入" value={formatCurrency(totalIncome)} change={incomeChange} accent="emerald" />
        <KpiCard icon="💳" label="本月支出" value={formatCurrency(totalExpense)} change={-expenseChange} accent="rose" />
        <KpiCard icon="🏦" label="淨儲蓄" value={formatCurrency(netProfit)} change={hasData ? null : 29.6} accent="indigo" />
        <KpiCard icon="📈" label="淨資產" value={formatCurrency(netWorth)} accent="purple" />
      </div>

      {/* Income vs Expense Trend */}
      <ChartCard title="收支趨勢" subtitle="近六個月">
        <ResponsiveContainer width="100%" height={300}>
          <AreaChart data={monthlyData}>
            <defs>
              <linearGradient id="gradIncome" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#10b981" stopOpacity={0.3} />
                <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
              </linearGradient>
              <linearGradient id="gradExpense" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#f43f5e" stopOpacity={0.3} />
                <stop offset="95%" stopColor="#f43f5e" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
            <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#64748b' }} />
            <YAxis tick={{ fontSize: 11, fill: '#64748b' }} tickFormatter={v => `${(v / 1000).toFixed(0)}k`} />
            <Tooltip content={<CustomTooltip />} />
            <Legend />
            <Area type="monotone" dataKey="income" name="收入" stroke="#10b981" fill="url(#gradIncome)" strokeWidth={2.5} dot={{ r: 4, fill: '#10b981' }} />
            <Area type="monotone" dataKey="expense" name="支出" stroke="#f43f5e" fill="url(#gradExpense)" strokeWidth={2.5} dot={{ r: 4, fill: '#f43f5e' }} />
          </AreaChart>
        </ResponsiveContainer>
      </ChartCard>

      <div className="grid-2">
        {/* Expense Pie */}
        <ChartCard title="支出分類" subtitle="本月支出佔比">
          <ResponsiveContainer width="100%" height={280}>
            <PieChart>
              <Pie data={expenseCategories} cx="50%" cy="50%" innerRadius={65} outerRadius={100}
                paddingAngle={3} dataKey="value" nameKey="name" label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}>
                {expenseCategories.map((entry, i) => (
                  <Cell key={i} fill={entry.color || COLORS[i % COLORS.length]} />
                ))}
              </Pie>
              <Tooltip formatter={v => `$${v.toLocaleString()}`} />
            </PieChart>
          </ResponsiveContainer>
        </ChartCard>

        {/* Recent Transactions */}
        <ChartCard title="近期交易" subtitle="最新 10 筆">
          <div className="table-container" style={{ maxHeight: 280, overflowY: 'auto' }}>
            <table className="data-table">
              <thead>
                <tr>
                  <th>日期</th>
                  <th>說明</th>
                  <th style={{ textAlign: 'right' }}>金額</th>
                </tr>
              </thead>
              <tbody>
                {recentTransactions.map((t, i) => (
                  <tr key={i}>
                    <td style={{ fontSize: 12, whiteSpace: 'nowrap' }}>{t.date}</td>
                    <td>{t.description || t.category}</td>
                    <td style={{
                      textAlign: 'right',
                      fontWeight: 700,
                      color: t.amount >= 0 ? '#10b981' : '#f43f5e',
                    }}>
                      {formatFullCurrency(t.amount)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </ChartCard>
      </div>
    </div>
  );
}
