// Mock data for the financial dashboard

export const MONTHS = ['1月', '2月', '3月', '4月', '5月', '6月', '7月', '8月', '9月', '10月', '11月', '12月'];

// Monthly income vs expense data
export const monthlyData = [
  { month: '2025/10', income: 85000, expense: 62000, savings: 23000 },
  { month: '2025/11', income: 88000, expense: 58000, savings: 30000 },
  { month: '2025/12', income: 92000, expense: 71000, savings: 21000 },
  { month: '2026/01', income: 130000, expense: 65000, savings: 65000 },
  { month: '2026/02', income: 87000, expense: 60000, savings: 27000 },
  { month: '2026/03', income: 90000, expense: 55000, savings: 35000 },
];

// Expense categories
export const expenseCategories = [
  { name: '餐飲', value: 12000, color: '#f43f5e' },
  { name: '交通', value: 5500, color: '#f59e0b' },
  { name: '居住', value: 18000, color: '#6366f1' },
  { name: '娛樂', value: 4500, color: '#a855f7' },
  { name: '購物', value: 6000, color: '#0ea5e9' },
  { name: '保險', value: 3500, color: '#10b981' },
  { name: '其他', value: 5500, color: '#64748b' },
];

// Income sources
export const incomeSources = [
  { name: '薪資', value: 75000, color: '#10b981' },
  { name: '獎金', value: 5000, color: '#0ea5e9' },
  { name: '投資', value: 8000, color: '#a855f7' },
  { name: '副業', value: 2000, color: '#f59e0b' },
];

// Balance Sheet
export const balanceSheetData = {
  assets: {
    current: [
      { name: '台幣活存 — 中信', amount: 320000 },
      { name: '台幣活存 — 國泰', amount: 150000 },
      { name: '外幣活存 (USD)', amount: 95000 },
      { name: '定存 — 台銀', amount: 500000 },
    ],
    investments: [
      { name: '台股 — 個股', amount: 850000 },
      { name: '台股 — ETF', amount: 420000 },
      { name: '美股 — ETF', amount: 380000 },
      { name: '加密貨幣', amount: 120000 },
    ],
    fixed: [
      { name: '汽車 (殘值)', amount: 350000 },
    ],
  },
  liabilities: {
    current: [
      { name: '信用卡待繳', amount: 28000 },
      { name: '應付帳款', amount: 5000 },
    ],
    longTerm: [
      { name: '車貸餘額', amount: 180000 },
    ],
  },
};

// Asset trend
export const assetTrend = [
  { month: '2025/10', assets: 2980000, liabilities: 250000, netWorth: 2730000 },
  { month: '2025/11', assets: 3050000, liabilities: 238000, netWorth: 2812000 },
  { month: '2025/12', assets: 3100000, liabilities: 225000, netWorth: 2875000 },
  { month: '2026/01', assets: 3180000, liabilities: 220000, netWorth: 2960000 },
  { month: '2026/02', assets: 3200000, liabilities: 215000, netWorth: 2985000 },
  { month: '2026/03', assets: 3185000, liabilities: 213000, netWorth: 2972000 },
];

// Cash Flow
export const cashFlowData = [
  { month: '2025/10', operating: 23000, investing: -15000, financing: -8000, net: 0 },
  { month: '2025/11', operating: 30000, investing: -20000, financing: -8000, net: 2000 },
  { month: '2025/12', operating: 21000, investing: 10000, financing: -8000, net: 23000 },
  { month: '2026/01', operating: 65000, investing: -30000, financing: -8000, net: 27000 },
  { month: '2026/02', operating: 27000, investing: -10000, financing: -8000, net: 9000 },
  { month: '2026/03', operating: 35000, investing: -5000, financing: -8000, net: 22000 },
];

// Recent transactions
export const recentTransactions = [
  { date: '2026/03/26', description: '全聯超市', category: '餐飲', amount: -850, bank: '中信' },
  { date: '2026/03/25', description: '加油站', category: '交通', amount: -1200, bank: '國泰' },
  { date: '2026/03/25', description: '薪資入帳', category: '薪資', amount: 75000, bank: '中信' },
  { date: '2026/03/24', description: 'Netflix 訂閱', category: '娛樂', amount: -390, bank: '中信' },
  { date: '2026/03/23', description: '房租', category: '居住', amount: -18000, bank: '國泰' },
  { date: '2026/03/22', description: '台股股息', category: '投資', amount: 3200, bank: '中信' },
  { date: '2026/03/21', description: '便利商店', category: '餐飲', amount: -165, bank: '中信' },
  { date: '2026/03/20', description: '電信費', category: '其他', amount: -499, bank: '中信' },
];

// Upload history
export const uploadHistory = [
  { id: 1, name: '中信銀行_202603.jpg', date: '2026/03/20', status: 'done', items: 23 },
  { id: 2, name: '國泰信用卡_202603.png', date: '2026/03/20', status: 'done', items: 15 },
  { id: 3, name: '台新證券_202603.jpg', date: '2026/03/21', status: 'done', items: 8 },
  { id: 4, name: '玉山銀行_202603.png', date: '2026/03/22', status: 'processing', items: null },
];

// Helper: format currency
export function formatCurrency(value) {
  const abs = Math.abs(value);
  const formatted = abs >= 10000
    ? `${(abs / 10000).toFixed(abs % 10000 === 0 ? 0 : 1)}萬`
    : abs.toLocaleString('zh-TW');
  return value < 0 ? `-$${formatted}` : `$${formatted}`;
}

export function formatFullCurrency(value) {
  const prefix = value < 0 ? '-$' : '$';
  return `${prefix}${Math.abs(value).toLocaleString('zh-TW')}`;
}
