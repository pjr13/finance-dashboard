import { useState } from 'react';
import { useFinancialData } from '../hooks/useFinancialData';
import { getSpreadsheetId, setSpreadsheetId } from '../services/sheetsApi';
import ChartCard from '../components/ChartCard';

export default function Settings() {
  const { authed, gisReady, signIn, signOut, data, loading, refresh, error } = useFinancialData();
  const [sheetId, setSheetId] = useState(getSpreadsheetId());
  const [saved, setSaved] = useState(false);

  const [usdRate, setUsdRate] = useState(() => localStorage.getItem('usd_twd_rate') || '32');
  const [ratesSaved, setRatesSaved] = useState(false);

  const [geminiKey, setGeminiKey] = useState(() => localStorage.getItem('gemini_api_key') || '');
  const [keySaved, setKeySaved] = useState(false);

  const handleSaveSheet = () => {
    const cleaned = sheetId.replace(/\/edit.*$/, '').replace(/.*\/d\//, '').trim();
    setSpreadsheetId(cleaned);
    setSheetId(cleaned);
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  const handleSaveRates = () => {
    const rate = parseFloat(usdRate);
    if (isNaN(rate) || rate <= 0) return;
    localStorage.setItem('usd_twd_rate', String(rate));
    setRatesSaved(true);
    setTimeout(() => setRatesSaved(false), 2000);
    if (authed) refresh();
  };

  const handleSaveGeminiKey = () => {
    localStorage.setItem('gemini_api_key', geminiKey.trim());
    setKeySaved(true);
    setTimeout(() => setKeySaved(false), 2000);
  };

  return (
    <div>
      <div className="page-header">
        <h1>⚙️ 設定</h1>
        <p>管理 Google 帳號連結、資料來源與 API 金鑰</p>
      </div>

      {/* Google Account */}
      <ChartCard title="Google 帳號" subtitle="OAuth 2.0 認證">
        <div style={{ display: 'flex', alignItems: 'center', gap: 16, flexWrap: 'wrap' }}>
          <div style={{
            width: 48, height: 48, borderRadius: '50%',
            background: authed ? 'rgba(16,185,129,0.15)' : 'rgba(100,116,139,0.15)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontSize: 24,
          }}>
            {authed ? '✅' : '🔒'}
          </div>
          <div style={{ flex: 1 }}>
            <div style={{ fontWeight: 700, fontSize: 15 }}>
              {authed ? '已連結' : '未連結'}
            </div>
            <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
              {authed
                ? `已讀取 ${data?.entryCount || 0} 筆交易記錄`
                : '登入以讀取您的 Google Sheets 資料'
              }
            </div>
          </div>
          {authed ? (
            <button
              className="upload-btn"
              onClick={signOut}
              style={{ background: 'rgba(244,63,94,0.2)', boxShadow: 'none', color: '#f43f5e' }}
            >
              🔓 登出
            </button>
          ) : (
            <button
              className="upload-btn"
              onClick={signIn}
              disabled={!gisReady}
              style={{ opacity: gisReady ? 1 : 0.5 }}
            >
              🔐 {gisReady ? '連結 Google' : '載入中...'}
            </button>
          )}
        </div>
        <div style={{ marginTop: 12, padding: '10px 12px', borderRadius: 8, background: 'rgba(99,102,241,0.08)', fontSize: 12, color: 'var(--text-muted)' }}>
          ℹ️ 若已登入但無法寫入資料，請先登出再重新登入以取得寫入權限（用於 CSV 匯入功能）。
        </div>
      </ChartCard>

      {/* Spreadsheet ID */}
      <ChartCard title="試算表 ID" subtitle="您的 Google Sheets 流水帳">
        <div style={{ fontSize: 13, color: 'var(--text-secondary)', marginBottom: 12 }}>
          請輸入 Google Sheet 網址中 <code style={{ color: 'var(--accent-indigo-light)' }}>/d/</code> 和
          <code style={{ color: 'var(--accent-indigo-light)' }}>/edit</code> 之間的 ID
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <input
            value={sheetId}
            onChange={e => setSheetId(e.target.value)}
            placeholder="貼上 Spreadsheet ID"
            style={{
              flex: 1,
              padding: '10px 14px',
              borderRadius: 'var(--radius-md)',
              border: '1px solid var(--border-color)',
              background: 'var(--bg-glass)',
              color: 'var(--text-primary)',
              fontSize: 13,
              fontFamily: "'JetBrains Mono', monospace",
            }}
          />
          <button className="upload-btn" onClick={handleSaveSheet}>
            {saved ? '✅ 已儲存' : '💾 儲存'}
          </button>
        </div>
      </ChartCard>

      {/* Exchange Rates */}
      <ChartCard title="匯率設定" subtitle="台美股資產換算為台幣">
        <div style={{ fontSize: 13, color: 'var(--text-secondary)', marginBottom: 12 }}>
          帳戶名稱含有「USD、美元、外幣、美股」的資產，系統會自動乘以此匯率換算為台幣顯示。
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
          <label style={{ fontSize: 14, fontWeight: 600, whiteSpace: 'nowrap' }}>
            1 USD =
          </label>
          <input
            type="number"
            value={usdRate}
            onChange={e => setUsdRate(e.target.value)}
            min="1"
            step="0.1"
            placeholder="32"
            style={{
              width: 120,
              padding: '10px 14px',
              borderRadius: 'var(--radius-md)',
              border: '1px solid var(--border-color)',
              background: 'var(--bg-glass)',
              color: 'var(--text-primary)',
              fontSize: 14,
              fontFamily: "'JetBrains Mono', monospace",
            }}
          />
          <label style={{ fontSize: 14, fontWeight: 600 }}>TWD</label>
          <button className="upload-btn" onClick={handleSaveRates}>
            {ratesSaved ? '✅ 已儲存並重新計算' : '💾 儲存'}
          </button>
        </div>
      </ChartCard>

      {/* Gemini API Key */}
      <ChartCard title="Gemini API 金鑰" subtitle="帳單截圖 AI 辨識（圖片上傳路徑）">
        <div style={{ fontSize: 13, color: 'var(--text-secondary)', marginBottom: 12 }}>
          上傳圖片或 PDF 時，系統會使用 Gemini Vision API 辨識交易內容。
          CSV/Excel 檔案無需此金鑰，可直接在瀏覽器解析。
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <input
            type="password"
            value={geminiKey}
            onChange={e => setGeminiKey(e.target.value)}
            placeholder="AIza..."
            style={{
              flex: 1,
              padding: '10px 14px',
              borderRadius: 'var(--radius-md)',
              border: '1px solid var(--border-color)',
              background: 'var(--bg-glass)',
              color: 'var(--text-primary)',
              fontSize: 13,
              fontFamily: "'JetBrains Mono', monospace",
            }}
          />
          <button className="upload-btn" onClick={handleSaveGeminiKey}>
            {keySaved ? '✅ 已儲存' : '💾 儲存'}
          </button>
        </div>
        {!geminiKey && (
          <div style={{ marginTop: 10, fontSize: 12, color: 'var(--text-muted)' }}>
            ⚠️ 未設定 API 金鑰時，圖片上傳會改用 Google Drive + GAS 流程處理。
          </div>
        )}
      </ChartCard>

      {/* Data Status */}
      {authed && (
        <ChartCard title="資料狀態" subtitle="連線與快取">
          <div className="stat-row">
            <span className="stat-row-label">交易記錄數</span>
            <span className="stat-row-value" style={{ color: 'var(--accent-emerald)' }}>
              {data?.entryCount || 0} 筆
            </span>
          </div>
          <div className="stat-row">
            <span className="stat-row-label">當前月份</span>
            <span className="stat-row-value">{data?.currentMonth || '—'}</span>
          </div>
          <div className="stat-row">
            <span className="stat-row-label">支出分類數</span>
            <span className="stat-row-value">{data?.expenseCategories?.length || 0}</span>
          </div>
          {error && (
            <div style={{
              marginTop: 12, padding: 12, borderRadius: 'var(--radius-md)',
              background: 'rgba(244,63,94,0.08)', color: 'var(--accent-rose)',
              fontSize: 13,
            }}>
              ⚠️ {error}
            </div>
          )}
          <button
            className="upload-btn"
            onClick={refresh}
            disabled={loading}
            style={{ marginTop: 16 }}
          >
            {loading ? '⏳ 讀取中...' : '🔄 強制刷新資料'}
          </button>
        </ChartCard>
      )}

      {/* Instructions */}
      <div className="chart-container animate-in" style={{ marginTop: 'var(--space-lg)' }}>
        <h3 style={{ fontSize: 15, fontWeight: 700, marginBottom: 12 }}>📋 設定說明</h3>
        <div style={{ fontSize: 13, color: 'var(--text-secondary)', lineHeight: 2 }}>
          <div>1️⃣ 點擊「連結 Google」按鈕以 OAuth 授權讀取試算表</div>
          <div>2️⃣ 確認 Spreadsheet ID 正確（僅需設定一次，會自動記住）</div>
          <div>3️⃣ 設定 USD→TWD 匯率，讓美股、外幣帳戶正確換算為台幣</div>
          <div>4️⃣ 設定 Gemini API 金鑰以啟用圖片帳單 AI 辨識</div>
          <div>5️⃣ 系統會自動從「流水帳明細」工作表讀取資料並計算三表</div>
        </div>
      </div>
    </div>
  );
}
