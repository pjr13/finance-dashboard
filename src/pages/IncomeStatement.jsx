import {
  BarChart, Bar, PieChart, Pie, Cell,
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

export default function IncomeStatement() {
  const { authed, data: realData } = useFinancialData();
  const hasData = authed && realData;

  const monthlyData = hasData ? realData.monthlyData : mock.monthlyData;
  const expenseCategories = hasData ? realData.expenseCategories : mock.expenseCategories;
  const incomeSources = hasData ? (realData.incomeSources || []) : [{ name: '薪資', value: 80000, color: '#10b981' }, { name: '其他', value: 10000, color: '#0ea5e9' }];
  const totalIncome = hasData ? realData.totalIncome : 90000;
  const totalExpense = hasData ? realData.totalExpense : 55000;
  const netProfit = hasData ? realData.netProfit : 35000;
  const savingsRate = hasData ? realData.savingsRate : 38.9;
  const incomeChange = hasData ? realData.incomeChange : 3.4;
  const expenseChange = hasData ? realData.expenseChange : 8.3;

  const formatCurrency = mock.formatCurrency;
  const formatFullCurrency = mock.formatFullCurrency;

  return (
    <div>
      <div className="page-header">
        <h1>💰 損益表</h1>
        <p>Income Statement — {hasData ? realData.currentMonth.replace('/', '年') + '月' : '2026年3月'}</p>
      </div>

      <AuthBanner />
      <DataStatusBar />

      <div className="kpi-grid">
        <KpiCard icon="📈" label="總收入" value={formatCurrency(totalIncome)} change={incomeChange} accent="emerald" />
        <KpiCard icon="📉" label="總支出" value={formatCurrency(totalExpense)} change={-expenseChange} accent="rose" />
        <KpiCard icon="💎" label="淨利潤" value={formatCurrency(netProfit)} accent="indigo" />
        <KpiCard icon="🎯" label="儲蓄率" value={`${savingsRate.toFixed(1)}%`} accent="amber" />
      </div>

      {/* Monthly stacked bar */}
      <ChartCard title="月度收支趨勢" subtitle="收入 vs 支出">
        <ResponsiveContainer width="100%" height={320}>
          <BarChart data={monthlyData}>
            <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
            <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#64748b' }} />
            <YAxis tick={{ fontSize: 11, fill: '#64748b' }} tickFormatter={v => `${(v / 1000).toFixed(0)}k`} />
            <Tooltip content={<CustomTooltip />} />
            <Legend />
            <Bar dataKey="income" name="收入" fill="#10b981" radius={[4, 4, 0, 0]} />
            <Bar dataKey="expense" name="支出" fill="#f43f5e" radius={[4, 4, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </ChartCard>

      <div className="grid-2">
        {/* Expense pie */}
        <ChartCard title="支出分類佔比" subtitle="本月支出結構">
          <ResponsiveContainer width="100%" height={280}>
            <PieChart>
              <Pie data={expenseCategories} cx="50%" cy="50%" innerRadius={60} outerRadius={95}
                paddingAngle={3} dataKey="value" nameKey="name"
                label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}>
                {expenseCategories.map((entry, i) => (
                  <Cell key={i} fill={entry.color} />
                ))}
              </Pie>
              <Tooltip formatter={v => `$${v.toLocaleString()}`} />
            </PieChart>
          </ResponsiveContainer>
        </ChartCard>

        {/* Income sources pie */}
        <ChartCard title="收入來源" subtitle="本月收入結構">
          <ResponsiveContainer width="100%" height={280}>
            <PieChart>
              <Pie data={incomeSources} cx="50%" cy="50%" innerRadius={60} outerRadius={95}
                paddingAngle={3} dataKey="value" nameKey="name"
                label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}>
                {incomeSources.map((entry, i) => (
                  <Cell key={i} fill={entry.color} />
                ))}
              </Pie>
              <Tooltip formatter={v => `$${v.toLocaleString()}`} />
            </PieChart>
          </ResponsiveContainer>
        </ChartCard>
      </div>

      {/* Monthly detail table */}
      <ChartCard title="損益明細" subtitle="近六個月">
        <div className="table-container">
          <table className="data-table">
            <thead>
              <tr>
                <th>月份</th>
                <th style={{ textAlign: 'right' }}>收入</th>
                <th style={{ textAlign: 'right' }}>支出</th>
                <th style={{ textAlign: 'right' }}>淨利潤</th>
                <th style={{ textAlign: 'right' }}>儲蓄率</th>
              </tr>
            </thead>
            <tbody>
              {monthlyData.map((row, i) => {
                const profit = row.income - row.expense;
                const rate = row.income > 0 ? ((profit / row.income) * 100) : 0;
                return (
                  <tr key={i}>
                    <td>{row.month}</td>
                    <td style={{ textAlign: 'right', color: '#10b981' }}>{formatFullCurrency(row.income)}</td>
                    <td style={{ textAlign: 'right', color: '#f43f5e' }}>{formatFullCurrency(-row.expense)}</td>
                    <td style={{ textAlign: 'right', fontWeight: 700, color: profit >= 0 ? '#0ea5e9' : '#f43f5e' }}>
                      {formatFullCurrency(profit)}
                    </td>
                    <td style={{ textAlign: 'right' }}>{rate.toFixed(1)}%</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </ChartCard>
    </div>
  );
}
