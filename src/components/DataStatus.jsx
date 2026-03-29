// Shared UI components for data/auth states
import { useFinancialData } from '../hooks/useFinancialData';

/**
 * Auth banner — shown at the top when not connected
 */
export function AuthBanner() {
  const { authed, gisReady, signIn, signOut, loading, error, data, refresh, useMock, toggleMock } = useFinancialData();

  if (authed && data && !error) return null;

  return (
    <div style={{
      background: 'rgba(99, 102, 241, 0.08)',
      border: '1px solid rgba(99, 102, 241, 0.2)',
      borderRadius: 'var(--radius-lg)',
      padding: 'var(--space-lg)',
      marginBottom: 'var(--space-xl)',
      textAlign: 'center',
    }}>
      {!authed ? (
        <>
          <div style={{ fontSize: 32, marginBottom: 8 }}>🔗</div>
          <h3 style={{ marginBottom: 8 }}>連結 Google Sheets</h3>
          <p style={{ color: 'var(--text-secondary)', fontSize: 14, marginBottom: 16 }}>
            登入 Google 帳號以讀取您的財務資料
          </p>
          <button
            className="upload-btn"
            onClick={signIn}
            disabled={!gisReady}
            style={{ opacity: gisReady ? 1 : 0.5 }}
          >
            🔐 {gisReady ? '連結 Google 帳號' : '載入中...'}
          </button>
          <div style={{ marginTop: 12, fontSize: 12, color: 'var(--text-muted)' }}>
            僅讀取您的試算表資料，不會修改任何內容
          </div>
        </>
      ) : loading ? (
        <>
          <div style={{ fontSize: 32, marginBottom: 8 }}>⏳</div>
          <h3>正在讀取資料...</h3>
          <p style={{ color: 'var(--text-secondary)', fontSize: 14 }}>
            從 Google Sheets 載入流水帳明細中
          </p>
        </>
      ) : error ? (
        <>
          <div style={{ fontSize: 32, marginBottom: 8 }}>⚠️</div>
          <h3 style={{ color: 'var(--accent-amber)' }}>讀取失敗</h3>
          <p style={{ color: 'var(--text-secondary)', fontSize: 14, marginBottom: 12 }}>{error}</p>
          <div style={{ display: 'flex', gap: 8, justifyContent: 'center', flexWrap: 'wrap' }}>
            <button className="upload-btn" onClick={refresh}>🔄 重試</button>
            <button
              className="upload-btn"
              onClick={signOut}
              style={{ background: 'rgba(244,63,94,0.2)', boxShadow: 'none' }}
            >
              登出
            </button>
          </div>
        </>
      ) : null}
    </div>
  );
}

/**
 * Data status bar — shown when connected, allows refresh/switch
 */
export function DataStatusBar() {
  const { authed, data, loading, refresh, useMock, toggleMock, signOut } = useFinancialData();

  if (!authed || !data) return null;

  return (
    <div style={{
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 'var(--space-md)',
      padding: '8px 16px',
      background: 'rgba(16, 185, 129, 0.08)',
      border: '1px solid rgba(16, 185, 129, 0.2)',
      borderRadius: 'var(--radius-md)',
      marginBottom: 'var(--space-lg)',
      fontSize: 12,
      flexWrap: 'wrap',
    }}>
      <span style={{ color: 'var(--accent-emerald)' }}>
        ✅ 已連線 · {data.entryCount} 筆交易記錄{useMock ? ' (模擬資料)' : ''}
      </span>
      <div style={{ display: 'flex', gap: 8 }}>
        <button
          onClick={() => refresh()}
          disabled={loading}
          style={{
            padding: '4px 12px',
            borderRadius: 'var(--radius-full)',
            background: 'rgba(255,255,255,0.05)',
            fontSize: 12,
            color: 'var(--text-secondary)',
            border: '1px solid var(--border-color)',
          }}
        >
          {loading ? '⏳' : '🔄'} 刷新
        </button>
        <button
          onClick={signOut}
          style={{
            padding: '4px 12px',
            borderRadius: 'var(--radius-full)',
            background: 'rgba(244,63,94,0.08)',
            fontSize: 12,
            color: 'var(--accent-rose)',
            border: '1px solid rgba(244,63,94,0.2)',
          }}
        >
          登出
        </button>
      </div>
    </div>
  );
}
