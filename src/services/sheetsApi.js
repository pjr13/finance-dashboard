// Google Sheets API v4 client
import { getAccessToken } from './googleAuth';
import { DEFAULT_SPREADSHEET_ID, JOURNAL_SHEET_NAME } from './config';

const SHEETS_API_BASE = 'https://sheets.googleapis.com/v4/spreadsheets';

/**
 * Get the spreadsheet ID from localStorage or use default
 */
export function getSpreadsheetId() {
  return localStorage.getItem('spreadsheet_id') || DEFAULT_SPREADSHEET_ID;
}

/**
 * Set the spreadsheet ID
 */
export function setSpreadsheetId(id) {
  localStorage.setItem('spreadsheet_id', id);
}

/**
 * Fetch a range from Google Sheets
 * @param {string} range - A1 notation, e.g. "流水帳明細!A:F"
 * @returns {Promise<Array<Array<string>>>} rows of data
 */
async function fetchRange(range) {
  const token = getAccessToken();
  if (!token) {
    throw new Error('NOT_AUTHENTICATED');
  }

  const spreadsheetId = getSpreadsheetId();
  const encodedRange = encodeURIComponent(range);
  const url = `${SHEETS_API_BASE}/${spreadsheetId}/values/${encodedRange}`;

  const res = await fetch(url, {
    headers: {
      'Authorization': `Bearer ${token}`,
    },
  });

  if (res.status === 401) {
    throw new Error('TOKEN_EXPIRED');
  }

  if (!res.ok) {
    const body = await res.text();
    console.error('Sheets API error:', res.status, body);
    throw new Error(`SHEETS_API_ERROR: ${res.status}`);
  }

  const data = await res.json();
  return data.values || [];
}

/**
 * Fetch all journal entries from the 流水帳明細 sheet
 * Columns: 日期, 帳戶/銀行, 分類, 摘要/說明, 金額, 交易類型
 * @returns {Promise<Array<Object>>} parsed journal entries
 */
export async function fetchJournalEntries() {
  const rows = await fetchRange(`${JOURNAL_SHEET_NAME}!A:K`);

  if (rows.length <= 1) {
    return []; // only header or empty
  }

  // Skip header row
  const entries = rows.slice(1).map(row => {
    const rawAmount = (row[4] || '0').replace(/[,$\s]/g, '');
    const amount = parseFloat(rawAmount) || 0;

    const rawMarketValue = (row[10] || '').replace(/[,$\s]/g, '');
    const marketValue = rawMarketValue ? parseFloat(rawMarketValue) : null;

    return {
      date: row[0] || '',
      account: row[1] || '',
      category: row[2] || '',
      description: row[3] || '',
      amount: amount,
      marketValue: marketValue,
      type: row[5] || (amount >= 0 ? '收入' : '支出'),
    };
  }).filter(e => e.date); // filter out empty rows

  return entries;
}

/**
 * Append journal entries to the 流水帳明細 sheet
 * @param {Array<Object>} entries - { date, account, category, description, amount, type }
 * @returns {Promise<Object>} Sheets API response
 */
export async function appendJournalEntries(entries) {
  const token = getAccessToken();
  if (!token) throw new Error('NOT_AUTHENTICATED');

  const spreadsheetId = getSpreadsheetId();
  const range = encodeURIComponent(`${JOURNAL_SHEET_NAME}!A:F`);
  const url = `${SHEETS_API_BASE}/${spreadsheetId}/values/${range}:append?valueInputOption=USER_ENTERED&insertDataOption=INSERT_ROWS`;

  const values = entries.map(e => [
    e.date,
    e.account || '',
    e.category || '',
    e.description || '',
    e.amount,
    e.type || (e.amount >= 0 ? '收入' : '支出'),
  ]);

  const res = await fetch(url, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ values }),
  });

  if (res.status === 401) throw new Error('TOKEN_EXPIRED');
  if (res.status === 403) throw new Error('PERMISSION_DENIED');
  if (!res.ok) {
    const body = await res.text();
    throw new Error(`SHEETS_API_ERROR: ${res.status} ${body}`);
  }

  return res.json();
}

/**
 * Fetch spreadsheet metadata (title & sheet names)
 */
export async function fetchSpreadsheetInfo() {
  const token = getAccessToken();
  if (!token) throw new Error('NOT_AUTHENTICATED');

  const spreadsheetId = getSpreadsheetId();
  const url = `${SHEETS_API_BASE}/${spreadsheetId}?fields=properties.title,sheets.properties.title`;

  const res = await fetch(url, {
    headers: { 'Authorization': `Bearer ${token}` },
  });

  if (!res.ok) throw new Error(`SHEETS_API_ERROR: ${res.status}`);

  const data = await res.json();
  return {
    title: data.properties?.title || '',
    sheets: (data.sheets || []).map(s => s.properties?.title),
  };
}
