// Data transformation: raw journal entries → financial statements
// Journal entry shape: { date, account, category, description, amount, marketValue, type }

/**
 * Parse a date string into { year, month, day, key }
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
function classifyCashFlow(category) {
  const investKeywords = ['投資', '股票', '基金', 'ETF', '股息', '配息', '證券', '加密'];
  const financeKeywords = ['貸款', '車貸', '房貸', '還款', '借款', '保險'];

  const cat = category || '';
  if (investKeywords.some(k => cat.includes(k))) return 'investing';
  if (financeKeywords.some(k => cat.includes(k))) return 'financing';
  return 'operating';
}

/**
 * Classify an account into its role: 'investment', 'liability', or 'current' (bank/cash)
 */
function classifyAccountRole(account) {
  const acct = account || '';
  const investKeywords = ['股', '證券', '基金', 'ETF', '投資', '加密'];
  const liabilityKeywords = ['信用卡', '貸款', '車貸', '房貸', '借款', '應付'];

  if (investKeywords.some(k => acct.includes(k))) return 'investment';
  if (liabilityKeywords.some(k => acct.includes(k))) return 'liability';
  return 'current';
}

/**
 * Detect the currency of an account from its name.
 * Returns 'USD' for accounts containing USD/美元/外幣/美股, otherwise 'TWD'.
 */
function detectAccountCurrency(account) {
  const acct = account || '';
  if (/USD|美元|外幣/.test(acct)) return 'USD';
  if (/美股/.test(acct)) return 'USD';
  return 'TWD';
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
 * Transform journal entries into all dashboard data.
 * @param {Array} entries - raw journal entries
 * @param {Object} exchangeRates - e.g. { USD: 32 } — rates to convert to TWD
 * @returns {Object} complete dashboard data
 */
export function transformData(entries, exchangeRates = {}) {
  if (!entries || entries.length === 0) return null;

  const usdRate = exchangeRates.USD || 32;

  const recentMonths = getRecentMonths(6);
  const currentMonth = recentMonths[recentMonths.length - 1];
  const prevMonth = recentMonths[recentMonths.length - 2];

  // ============================================
  // 1. Monthly aggregation + account balances
  // ============================================
  const monthlyMap = {};
  const categoryMap = {};
  const incomeSourceMap = {};

  // Bank / liability account balances (in TWD)
  const accountBalances = {};

  // Investment accounts: track cost basis and latest market value separately
  const investCostBasis = {};
  const investLatestMarketValue = {}; // { acct: { dateNum, value } }

  entries.forEach(entry => {
    const parsed = parseDate(entry.date);
    if (!parsed) return;

    const monthKey = parsed.key;
    const dateNum = parsed.year * 10000 + parsed.month * 100 + parsed.day;

    // Monthly income/expense (use raw amounts; USD entries converted for totals)
    const acct = entry.account || '未分類';
    const currency = detectAccountCurrency(acct);
    const rate = currency === 'USD' ? usdRate : 1;
    const amountTWD = entry.amount * rate;

    if (!monthlyMap[monthKey]) {
      monthlyMap[monthKey] = { income: 0, expense: 0 };
    }
    if (amountTWD >= 0) {
      monthlyMap[monthKey].income += amountTWD;
    } else {
      monthlyMap[monthKey].expense += Math.abs(amountTWD);
    }

    // Current month category breakdown
    if (monthKey === currentMonth) {
      if (amountTWD < 0) {
        const cat = entry.category || '其他';
        categoryMap[cat] = (categoryMap[cat] || 0) + Math.abs(amountTWD);
      } else {
        const cat = entry.category || '其他';
        incomeSourceMap[cat] = (incomeSourceMap[cat] || 0) + amountTWD;
      }
    }

    // Account balance accumulation
    const role = classifyAccountRole(acct);

    if (role === 'investment') {
      if (entry.marketValue !== null && entry.marketValue !== undefined) {
        // Track the LATEST market value for each investment account
        const mvTWD = entry.marketValue * rate;
        const existing = investLatestMarketValue[acct];
        if (!existing || dateNum >= existing.dateNum) {
          investLatestMarketValue[acct] = { dateNum, value: mvTWD };
        }
      } else {
        // Accumulate cost basis: buy = negative amount → positive cost
        investCostBasis[acct] = (investCostBasis[acct] || 0) - amountTWD;
      }
    } else {
      // Bank or liability account: simple cash-flow accumulation
      accountBalances[acct] = (accountBalances[acct] || 0) + amountTWD;
    }
  });

  // Resolve investment balances: prefer latest market value over cost basis
  const allInvestAccounts = new Set([
    ...Object.keys(investCostBasis),
    ...Object.keys(investLatestMarketValue),
  ]);
  allInvestAccounts.forEach(acct => {
    if (investLatestMarketValue[acct]) {
      accountBalances[acct] = investLatestMarketValue[acct].value;
    } else {
      accountBalances[acct] = investCostBasis[acct] || 0;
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
  const savingsRate = totalIncome > 0 ? (netProfit / totalIncome) * 100 : 0;

  const incomeChange = prevData.income > 0
    ? ((totalIncome - prevData.income) / prevData.income) * 100
    : 0;
  const expenseChange = prevData.expense > 0
    ? ((totalExpense - prevData.expense) / prevData.expense) * 100
    : 0;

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
  const liabilityAccounts = [];

  Object.entries(accountBalances).forEach(([name, amount]) => {
    const role = classifyAccountRole(name);
    if (role === 'investment') {
      investments.push({ name, amount });
    } else if (role === 'liability') {
      // Explicit liability accounts (信用卡, 貸款, etc.) — always a liability
      liabilityAccounts.push({ name, amount: Math.abs(amount) });
    } else {
      // Bank accounts: positive balance = asset, negative = liability
      if (amount >= 0) {
        currentAssets.push({ name, amount });
      } else {
        liabilityAccounts.push({ name, amount: Math.abs(amount) });
      }
    }
  });

  const totalCurrentAssets = currentAssets.reduce((s, a) => s + a.amount, 0);
  const totalInvestments = investments.reduce((s, a) => s + Math.max(0, a.amount), 0);
  const totalAssets = totalCurrentAssets + totalInvestments;
  const totalLiabilities = liabilityAccounts.reduce((s, l) => s + l.amount, 0);
  const netWorth = totalAssets - totalLiabilities;

  // Asset trend (approximate 6-month history)
  const assetTrend = [];
  let runningNet = 0;
  recentMonths.forEach(month => {
    const d = monthlyMap[month] || { income: 0, expense: 0 };
    runningNet += d.income - d.expense;
    assetTrend.push({
      month,
      assets: totalAssets + runningNet - (currentData.income - currentData.expense),
      liabilities: totalLiabilities,
      netWorth: netWorth + runningNet - (currentData.income - currentData.expense),
    });
  });
  // Clamp last point to actual totals
  if (assetTrend.length > 0) {
    const last = assetTrend[assetTrend.length - 1];
    const deltaAssets = totalAssets - last.assets;
    const deltaNetWorth = netWorth - last.netWorth;
    assetTrend.forEach(t => {
      t.assets += deltaAssets;
      t.netWorth += deltaNetWorth;
    });
  }

  const balanceSheetData = {
    assets: {
      current: currentAssets.length > 0 ? currentAssets : [{ name: '未分類帳戶', amount: 0 }],
      investments: investments.length > 0 ? investments : [],
      fixed: [],
    },
    liabilities: {
      current: liabilityAccounts,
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
    const cfType = classifyCashFlow(entry.category);
    const acct = entry.account || '未分類';
    const rate = detectAccountCurrency(acct) === 'USD' ? usdRate : 1;
    cashFlowByMonth[monthKey][cfType] += entry.amount * rate;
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
      return (db.year * 10000 + db.month * 100 + db.day) -
             (da.year * 10000 + da.month * 100 + da.day);
    })
    .slice(0, 10)
    .map(e => ({
      date: e.date,
      description: e.description,
      category: e.category,
      amount: e.amount,
      bank: e.account,
      currency: detectAccountCurrency(e.account),
    }));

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
