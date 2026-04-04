// Data transformation: raw journal entries → financial statements
// Journal entry shape: { date, account, category, description, amount, type }

/**
 * Parse a date string into { year, month } 
 * Supports: 2026/03/25, 2026-03-25, 2026.03.25
 */
function parseDate(dateStr) {
  if (!dateStr) return null;
  const cleaned = dateStr.replace(/[.\-/]/g, '/');
  const parts = cleaned.split('/');
  if (parts.length >= 2) {
    return {
      year: parseInt(parts[0]),
      month: parseInt(parts[1]),
      day: parts[2] ? parseInt(parts[2]) : 1,
      key: `${parts[0]}/${parts[1].padStart(2, '0')}`,
    };
  }
  return null;
}

/**
 * Classify a category into cash flow type
 */
function classifyCashFlow(category, type) {
  const investKeywords = ['投資', '股票', '基金', 'ETF', '股息', '配息', '證券', '加密'];
  const financeKeywords = ['貸款', '車貸', '房貸', '還款', '借款', '保險'];

  const cat = category || '';
  if (investKeywords.some(k => cat.includes(k))) return 'investing';
  if (financeKeywords.some(k => cat.includes(k))) return 'financing';
  return 'operating';
}

/**
 * Classify an account into asset type
 */
function classifyAssetType(account) {
  const investKeywords = ['股', '證券', '基金', 'ETF', '投資', '加密'];
  const account_ = account || '';
  if (investKeywords.some(k => account_.includes(k))) return 'investment';
  return 'current';
}

/**
 * Get the last N months as keys (e.g. ['2025/10', '2025/11', ...])
 */
function getRecentMonths(n = 6) {
  const now = new Date();
  const months = [];
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const key = `${d.getFullYear()}/${String(d.getMonth() + 1).padStart(2, '0')}`;
    months.push(key);
  }
  return months;
}

/**
 * Transform journal entries into all dashboard data
 * @param {Array} entries - raw journal entries
 * @returns {Object} complete dashboard data
 */
export function transformData(entries) {
  if (!entries || entries.length === 0) {
    return null;
  }

  const recentMonths = getRecentMonths(6);
  const currentMonth = recentMonths[recentMonths.length - 1];
  const prevMonth = recentMonths[recentMonths.length - 2];

  // ============================================
  // 1. Monthly aggregation
  // ============================================
  const monthlyMap = {};
  const categoryMap = {}; // current month expense by category
  const incomeSourceMap = {}; // current month income by category
  const accountBalances = {};

  entries.forEach(entry => {
    const parsed = parseDate(entry.date);
    if (!parsed) return;

    const monthKey = parsed.key;

    // Monthly income/expense
    if (!monthlyMap[monthKey]) {
      monthlyMap[monthKey] = { income: 0, expense: 0 };
    }
    if (entry.amount >= 0) {
      monthlyMap[monthKey].income += entry.amount;
    } else {
      monthlyMap[monthKey].expense += Math.abs(entry.amount);
    }

    // Current month category breakdown
    if (monthKey === currentMonth) {
      if (entry.amount < 0) {
        const cat = entry.category || '其他';
        categoryMap[cat] = (categoryMap[cat] || 0) + Math.abs(entry.amount);
      } else {
        const cat = entry.category || '其他';
        incomeSourceMap[cat] = (incomeSourceMap[cat] || 0) + entry.amount;
      }
    }

    // Account running balances (cumulative)
    const acct = entry.account || '未分類';
    const isInvest = classifyAssetType(acct) === 'investment';
    
    if (isInvest) {
      if (entry.marketValue !== null) {
        // 如果表單已經有最新的當股市值，那就直接拿市值作為這個紀錄的價值 (正資產)
        accountBalances[acct] = (accountBalances[acct] || 0) + entry.marketValue;
      } else {
        // 沒有市值的話，將買股票花的錢(負的 amount) 轉為正的資產成本；賣股票的錢(正的) 轉為負資產扣除
        accountBalances[acct] = (accountBalances[acct] || 0) - entry.amount;
      }
    } else {
      // 一般銀行帳戶就是單純的現金流加總
      accountBalances[acct] = (accountBalances[acct] || 0) + entry.amount;
    }
  });

  // ============================================
  // 2. Monthly data for charts
  // ============================================
  const monthlyData = recentMonths.map(month => {
    const d = monthlyMap[month] || { income: 0, expense: 0 };
    return {
      month,
      income: d.income,
      expense: d.expense,
      savings: d.income - d.expense,
    };
  });

  // ============================================
  // 3. Income Statement (損益表)
  // ============================================
  const currentData = monthlyMap[currentMonth] || { income: 0, expense: 0 };
  const prevData = monthlyMap[prevMonth] || { income: 0, expense: 0 };

  const totalIncome = currentData.income;
  const totalExpense = currentData.expense;
  const netProfit = totalIncome - totalExpense;
  const savingsRate = totalIncome > 0 ? ((netProfit / totalIncome) * 100) : 0;

  const incomeChange = prevData.income > 0
    ? (((totalIncome - prevData.income) / prevData.income) * 100)
    : 0;
  const expenseChange = prevData.expense > 0
    ? (((totalExpense - prevData.expense) / prevData.expense) * 100)
    : 0;

  // Category colors
  const CATEGORY_COLORS = [
    '#f43f5e', '#f59e0b', '#6366f1', '#a855f7', '#0ea5e9',
    '#10b981', '#64748b', '#ec4899', '#14b8a6', '#8b5cf6',
  ];

  const expenseCategories = Object.entries(categoryMap)
    .sort((a, b) => b[1] - a[1])
    .map(([name, value], i) => ({
      name,
      value,
      color: CATEGORY_COLORS[i % CATEGORY_COLORS.length],
    }));

  const incomeSources = Object.entries(incomeSourceMap)
    .sort((a, b) => b[1] - a[1])
    .map(([name, value], i) => ({
      name,
      value,
      color: ['#10b981', '#0ea5e9', '#a855f7', '#f59e0b', '#6366f1'][i % 5],
    }));

  // ============================================
  // 4. Balance Sheet (資產負債表)
  // ============================================
  const currentAssets = [];
  const investments = [];

  Object.entries(accountBalances).forEach(([name, amount]) => {
    const type = classifyAssetType(name);
    const entry = { name, amount };
    if (type === 'investment') {
      investments.push(entry);
    } else {
      // Positive = asset, negative could be liability (credit card)
      currentAssets.push(entry);
    }
  });

  // Separate positive (assets) from negative (liabilities)
  const assetAccounts = currentAssets.filter(a => a.amount >= 0);
  const liabilityAccounts = currentAssets.filter(a => a.amount < 0).map(a => ({
    name: a.name,
    amount: Math.abs(a.amount),
  }));

  const totalCurrentAssets = assetAccounts.reduce((s, a) => s + a.amount, 0);
  const totalInvestments = investments.reduce((s, a) => s + Math.max(0, a.amount), 0);
  const totalAssets = totalCurrentAssets + totalInvestments;
  const totalLiabilities = liabilityAccounts.reduce((s, l) => s + l.amount, 0);
  const netWorth = totalAssets - totalLiabilities;

  // Asset trend (cumulative by month)
  const assetTrend = [];
  let runningAssets = 0;
  let runningLiabilities = 0;
  recentMonths.forEach(month => {
    const d = monthlyMap[month] || { income: 0, expense: 0 };
    runningAssets += d.income;
    runningLiabilities += d.expense - d.income < 0 ? 0 : d.expense - d.income;
    assetTrend.push({
      month,
      assets: totalAssets + runningAssets - totalIncome, // approximate
      liabilities: totalLiabilities,
      netWorth: totalAssets + runningAssets - totalIncome - totalLiabilities,
    });
  });
  // Adjust to make last month match actual
  if (assetTrend.length > 0) {
    const lastTrend = assetTrend[assetTrend.length - 1];
    const adjustAssets = totalAssets - lastTrend.assets;
    const adjustNetWorth = netWorth - lastTrend.netWorth;
    assetTrend.forEach(t => {
      t.assets += adjustAssets;
      t.netWorth += adjustNetWorth;
    });
  }

  const balanceSheetData = {
    assets: {
      current: assetAccounts.length > 0 ? assetAccounts : [{ name: '未分類帳戶', amount: totalAssets }],
      investments: investments.length > 0 ? investments : [],
      fixed: [],
    },
    liabilities: {
      current: liabilityAccounts.length > 0 ? liabilityAccounts : [],
      longTerm: [],
    },
  };

  // ============================================
  // 5. Cash Flow Statement (現金流量表)
  // ============================================
  const cashFlowByMonth = {};
  entries.forEach(entry => {
    const parsed = parseDate(entry.date);
    if (!parsed) return;
    const monthKey = parsed.key;
    if (!cashFlowByMonth[monthKey]) {
      cashFlowByMonth[monthKey] = { operating: 0, investing: 0, financing: 0 };
    }
    const cfType = classifyCashFlow(entry.category, entry.type);
    cashFlowByMonth[monthKey][cfType] += entry.amount;
  });

  const cashFlowData = recentMonths.map(month => {
    const cf = cashFlowByMonth[month] || { operating: 0, investing: 0, financing: 0 };
    return {
      month,
      operating: cf.operating,
      investing: cf.investing,
      financing: cf.financing,
      net: cf.operating + cf.investing + cf.financing,
    };
  });

  // ============================================
  // 6. Recent transactions
  // ============================================
  const recentTransactions = entries
    .slice()
    .sort((a, b) => {
      const da = parseDate(a.date);
      const db = parseDate(b.date);
      if (!da || !db) return 0;
      return (db.year * 10000 + db.month * 100 + db.day) - (da.year * 10000 + da.month * 100 + da.day);
    })
    .slice(0, 10)
    .map(e => ({
      date: e.date,
      description: e.description,
      category: e.category,
      amount: e.amount,
      bank: e.account,
    }));

  // ============================================
  // Return all computed data
  // ============================================
  return {
    currentMonth,
    monthlyData,
    totalIncome,
    totalExpense,
    netProfit,
    savingsRate,
    incomeChange,
    expenseChange,
    netWorth,
    expenseCategories,
    incomeSources,
    balanceSheetData,
    totalCurrentAssets,
    totalInvestments,
    totalAssets,
    totalLiabilities,
    assetTrend,
    cashFlowData,
    recentTransactions,
    entryCount: entries.length,
  };
}
