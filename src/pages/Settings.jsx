import { useState } from 'react';
import { useFinancialData } from '../hooks/useFinancialData';
import { getSpreadsheetId, setSpreadsheetId } from '../services/sheetsApi';
import ChartCard from '../components/ChartCard';

export default function Settings() {
  const { authed, gisReady, signIn, signOut, data, loading, refresh, error } = useFinancialData();
  const [sheetId, setSheetId] = useState(getSpreadsheetId());
  const [saved, setSaved] = useState(false);

  const handleSave = () => {
    const cleaned = sheetId.replace(/\/edit.*$/, '').replace(/.*\/d\//, '').trim();
    setSpreadsheetId(cleaned);
    setSheetId(cleaned);
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  return (
    <div>
      <div className="page-header">
        <h1>⚙️ 設定</h1>
        <p>管理 Google 帳號連結與資料來源</p>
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
          <button className="upload-btn" onClick={handleSave}>
            {saved ? '✅ 已儲存' : '💾 儲存'}
          </button>
        </div>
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
          <div>3️⃣ 系統會自動從「流水帳明細」工作表讀取資料並計算三表</div>
          <div>4️⃣ 資料快取 5 分鐘，可點「強制刷新」取得最新資料</div>
        </div>
      </div>
    </div>
  );
}
