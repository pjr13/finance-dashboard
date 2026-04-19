import { useState, useRef } from 'react';
import ChartCard from '../components/ChartCard';
import { uploadHistory } from '../data/mockData';
import { uploadFileToDrive } from '../services/driveApi';
import { appendJournalEntries } from '../services/sheetsApi';
import { extractTransactionsFromImage } from '../services/geminiApi';
import { GAS_WEB_APP_URL } from '../services/config';

const statusMap = {
  done: { label: '已完成', class: 'badge-emerald', icon: '✅' },
  processing: { label: '處理中', class: 'badge-amber', icon: '⏳' },
  pending: { label: '待處理', class: 'badge-sky', icon: '🕐' },
  error: { label: '失敗', class: 'badge-rose', icon: '❌' },
};

function isCSVFile(file) {
  return file.type === 'text/csv' || file.name.endsWith('.csv');
}

function isImageFile(file) {
  return file.type.startsWith('image/') || file.name.endsWith('.pdf');
}

/**
 * Parse CSV text into journal entries.
 * Expects a header row; required columns: 日期/date, 金額/amount.
 */
function parseCSV(text) {
  const lines = text.replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n').filter(l => l.trim());
  if (lines.length < 2) throw new Error('CSV 檔案內容不足（至少需要標題列 + 一筆資料）');

  const parseLine = (line) => {
    const result = [];
    let cur = '';
    let inQ = false;
    for (const ch of line) {
      if (ch === '"') { inQ = !inQ; }
      else if (ch === ',' && !inQ) { result.push(cur.trim()); cur = ''; }
      else { cur += ch; }
    }
    result.push(cur.trim());
    return result;
  };

  const headers = parseLine(lines[0]).map(h => h.toLowerCase().replace(/\s/g, ''));
  const find = (...keys) => headers.findIndex(h => keys.some(k => h.includes(k)));

  const dateIdx    = find('日期', 'date');
  const amountIdx  = find('金額', 'amount', '交易金額');
  const accountIdx = find('帳戶', 'account', '銀行', 'bank');
  const catIdx     = find('分類', 'category', '類別');
  const descIdx    = find('摘要', '說明', 'description', '備註', 'memo');
  const typeIdx    = find('類型', 'type', '交易類型');

  if (dateIdx === -1) throw new Error('找不到「日期」欄位，請確認 CSV 標題列包含「日期」或「date」');
  if (amountIdx === -1) throw new Error('找不到「金額」欄位，請確認 CSV 標題列包含「金額」或「amount」');

  const entries = [];
  for (let i = 1; i < lines.length; i++) {
    const cols = parseLine(lines[i]);
    if (cols.length <= 1) continue;
    const rawAmount = (cols[amountIdx] || '0').replace(/[,$\s]/g, '');
    const amount = parseFloat(rawAmount);
    if (isNaN(amount)) continue;
    const date = (cols[dateIdx] || '').trim();
    if (!date) continue;

    entries.push({
      date,
      account: accountIdx >= 0 ? (cols[accountIdx] || '').trim() : '',
      category: catIdx >= 0 ? (cols[catIdx] || '').trim() : '',
      description: descIdx >= 0 ? (cols[descIdx] || '').trim() : '',
      amount,
      type: typeIdx >= 0 ? (cols[typeIdx] || '').trim() : (amount >= 0 ? '收入' : '支出'),
    });
  }

  if (entries.length === 0) throw new Error('CSV 中沒有可解析的交易記錄');
  return entries;
}

export default function Upload() {
  const [files, setFiles] = useState([]);
  const [isDragging, setIsDragging] = useState(false);
  const [preview, setPreview] = useState(null); // { entries, fileId, fileName }
  const [writeStatus, setWriteStatus] = useState(null); // 'writing' | 'done' | error string
  const inputRef = useRef(null);

  const geminiKey = localStorage.getItem('gemini_api_key') || '';

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragging(false);
    addFiles(Array.from(e.dataTransfer.files));
  };

  const handleSelect = (e) => {
    addFiles(Array.from(e.target.files));
  };

  const addFiles = (newFiles) => {
    const items = newFiles.map((f, i) => ({
      id: Date.now() + i,
      name: f.name,
      size: (f.size / 1024).toFixed(1) + ' KB',
      date: new Date().toLocaleDateString('zh-TW'),
      status: 'pending',
      file: f,
      path: isCSVFile(f) ? 'csv' : 'image',
    }));
    setFiles(prev => [...items, ...prev]);
  };

  const removeFile = (id) => setFiles(prev => prev.filter(f => f.id !== id));

  // ── CSV path: parse in browser, preview, then write to Sheets ──
  const handleProcessCSV = async (fileItem) => {
    setFiles(prev => prev.map(f => f.id === fileItem.id ? { ...f, status: 'processing' } : f));
    try {
      const text = await fileItem.file.text();
      const entries = parseCSV(text);
      setPreview({ entries, fileId: fileItem.id, fileName: fileItem.name });
      setFiles(prev => prev.map(f => f.id === fileItem.id ? { ...f, status: 'pending' } : f));
    } catch (err) {
      setFiles(prev => prev.map(f => f.id === fileItem.id ? { ...f, status: 'error', errorMsg: err.message } : f));
    }
  };

  const handleConfirmWrite = async () => {
    if (!preview) return;
    setWriteStatus('writing');
    try {
      await appendJournalEntries(preview.entries);
      setFiles(prev => prev.map(f => f.id === preview.fileId ? { ...f, status: 'done' } : f));
      setWriteStatus('done');
      setTimeout(() => { setPreview(null); setWriteStatus(null); }, 3000);
    } catch (err) {
      let msg = err.message;
      if (msg === 'PERMISSION_DENIED') msg = '寫入失敗：請到「設定」頁登出後重新登入，以取得試算表寫入權限。';
      setWriteStatus(msg);
    }
  };

  // ── Image path: Gemini API or Drive+GAS ──
  const handleProcessImages = async () => {
    const imageFiles = files.filter(f => f.status === 'pending' && f.path === 'image');
    if (imageFiles.length === 0) return;

    let successCount = 0;

    for (const f of imageFiles) {
      setFiles(prev => prev.map(item => item.id === f.id ? { ...item, status: 'processing' } : item));
      try {
        if (geminiKey) {
          // Gemini path: extract → write to Sheets directly
          const accountName = f.name.replace(/\.[^.]+$/, ''); // use filename as account hint
          const entries = await extractTransactionsFromImage(f.file, geminiKey, accountName);
          await appendJournalEntries(entries);
          setFiles(prev => prev.map(item => item.id === f.id
            ? { ...item, status: 'done', itemCount: entries.length }
            : item));
        } else {
          // Fallback: Drive + GAS
          await uploadFileToDrive(f.file);
          setFiles(prev => prev.map(item => item.id === f.id ? { ...item, status: 'done' } : item));
        }
        successCount++;
      } catch (err) {
        console.error('Image processing failed:', f.name, err);
        setFiles(prev => prev.map(item => item.id === f.id
          ? { ...item, status: 'error', errorMsg: err.message }
          : item));
      }
    }

    // Trigger GAS if used fallback path
    if (successCount > 0 && !geminiKey && GAS_WEB_APP_URL) {
      try {
        await fetch(GAS_WEB_APP_URL, { method: 'POST', mode: 'no-cors' });
      } catch {}
    }
  };

  const csvFiles = files.filter(f => f.path === 'csv');
  const imageFiles = files.filter(f => f.path === 'image');
  const hasPendingImages = imageFiles.some(f => f.status === 'pending');

  return (
    <div>
      <div className="page-header">
        <h1>📤 上傳帳單</h1>
        <p>CSV/Excel 在瀏覽器直接解析；圖片截圖透過 Gemini AI 辨識</p>
      </div>

      {/* Two-path explainer */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 20 }}>
        <div style={{ padding: '14px 16px', borderRadius: 12, background: 'rgba(16,185,129,0.08)', border: '1px solid rgba(16,185,129,0.2)' }}>
          <div style={{ fontWeight: 700, fontSize: 13, color: 'var(--accent-emerald)', marginBottom: 4 }}>📊 路徑 A — CSV / Excel</div>
          <div style={{ fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.6 }}>
            瀏覽器直接解析，無需 API 費用。<br />
            支援 .csv 格式；Excel 請先另存為 CSV。
          </div>
        </div>
        <div style={{ padding: '14px 16px', borderRadius: 12, background: 'rgba(99,102,241,0.08)', border: '1px solid rgba(99,102,241,0.2)' }}>
          <div style={{ fontWeight: 700, fontSize: 13, color: 'var(--accent-indigo-light)', marginBottom: 4 }}>
            📷 路徑 B — 圖片 / PDF {geminiKey ? '(Gemini ✅)' : '(未設定金鑰)'}
          </div>
          <div style={{ fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.6 }}>
            {geminiKey
              ? 'Gemini Vision API 辨識，辨識結果直接寫入 Sheets。'
              : '未設定 Gemini 金鑰，將改用 Google Drive + GAS 流程。請至設定頁新增金鑰。'
            }
          </div>
        </div>
      </div>

      {/* Upload Zone */}
      <div
        className={`upload-zone ${isDragging ? 'dragging' : ''}`}
        onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
        onClick={() => inputRef.current?.click()}
      >
        <input
          ref={inputRef}
          type="file"
          accept="image/*,.pdf,.csv"
          multiple
          style={{ display: 'none' }}
          onChange={handleSelect}
        />
        <div className="upload-icon">📂</div>
        <h3>拖放帳單到此處</h3>
        <p>支援 JPG、PNG、PDF（Gemini 辨識）以及 CSV（直接解析）</p>
        <button className="upload-btn" onClick={(e) => { e.stopPropagation(); inputRef.current?.click(); }}>
          📎 選擇檔案
        </button>
      </div>

      {/* CSV preview modal */}
      {preview && (
        <ChartCard
          title={`預覽：${preview.fileName}`}
          subtitle={`共解析 ${preview.entries.length} 筆交易，確認後寫入 Google Sheets`}
        >
          <div style={{ maxHeight: 240, overflowY: 'auto', marginBottom: 14 }}>
            <table className="data-table">
              <thead>
                <tr>
                  <th>日期</th>
                  <th>帳戶</th>
                  <th>分類</th>
                  <th>說明</th>
                  <th style={{ textAlign: 'right' }}>金額</th>
                </tr>
              </thead>
              <tbody>
                {preview.entries.slice(0, 20).map((e, i) => (
                  <tr key={i}>
                    <td style={{ fontFamily: 'monospace', fontSize: 12 }}>{e.date}</td>
                    <td>{e.account || '—'}</td>
                    <td>{e.category || '—'}</td>
                    <td>{e.description || '—'}</td>
                    <td style={{ textAlign: 'right', color: e.amount >= 0 ? 'var(--accent-emerald)' : 'var(--accent-rose)', fontFamily: 'monospace', fontSize: 12 }}>
                      {e.amount >= 0 ? '+' : ''}{e.amount.toLocaleString()}
                    </td>
                  </tr>
                ))}
                {preview.entries.length > 20 && (
                  <tr>
                    <td colSpan={5} style={{ textAlign: 'center', color: 'var(--text-muted)', fontSize: 12 }}>
                      …還有 {preview.entries.length - 20} 筆
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          <div style={{ display: 'flex', gap: 10 }}>
            <button
              className="upload-btn"
              onClick={handleConfirmWrite}
              disabled={writeStatus === 'writing'}
            >
              {writeStatus === 'writing' ? '⏳ 寫入中...'
                : writeStatus === 'done' ? '✅ 已寫入 Sheets'
                : '✅ 確認寫入 Google Sheets'}
            </button>
            <button
              onClick={() => { setPreview(null); setWriteStatus(null); }}
              style={{ padding: '8px 18px', borderRadius: 8, background: 'rgba(244,63,94,0.1)', color: '#f43f5e', fontSize: 13 }}
            >
              取消
            </button>
          </div>
          {writeStatus && writeStatus !== 'writing' && writeStatus !== 'done' && (
            <div style={{ marginTop: 10, color: 'var(--accent-rose)', fontSize: 13 }}>⚠️ {writeStatus}</div>
          )}
        </ChartCard>
      )}

      {/* CSV files queue */}
      {csvFiles.length > 0 && (
        <ChartCard title="📊 CSV 檔案" subtitle={`${csvFiles.length} 個檔案 — 瀏覽器直接解析`}>
          <div className="upload-queue">
            {csvFiles.map((f) => (
              <div className="upload-item" key={f.id}>
                <div className="upload-item-icon">📊</div>
                <div className="upload-item-info">
                  <div className="upload-item-name">{f.name}</div>
                  <div className="upload-item-meta">{f.size} · {f.date}</div>
                  {f.errorMsg && <div style={{ fontSize: 11, color: 'var(--accent-rose)', marginTop: 2 }}>{f.errorMsg}</div>}
                </div>
                <div className="upload-item-status">
                  <span className={`badge ${statusMap[f.status].class}`}>
                    {statusMap[f.status].icon} {statusMap[f.status].label}
                  </span>
                </div>
                {f.status === 'pending' && (
                  <button
                    className="upload-btn"
                    style={{ fontSize: 12, padding: '6px 12px' }}
                    onClick={() => handleProcessCSV(f)}
                  >
                    解析預覽
                  </button>
                )}
                <button
                  onClick={() => removeFile(f.id)}
                  style={{ width: 28, height: 28, borderRadius: '50%', background: 'rgba(244,63,94,0.1)', color: '#f43f5e', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 14, flexShrink: 0 }}
                >
                  ✕
                </button>
              </div>
            ))}
          </div>
        </ChartCard>
      )}

      {/* Image files queue */}
      {imageFiles.length > 0 && (
        <ChartCard
          title="📷 圖片 / PDF"
          subtitle={`${imageFiles.length} 個檔案 — ${geminiKey ? 'Gemini AI 辨識' : 'Google Drive + GAS'}`}
        >
          <div className="upload-queue">
            {imageFiles.map((f) => (
              <div className="upload-item" key={f.id}>
                <div className="upload-item-icon">🖼️</div>
                <div className="upload-item-info">
                  <div className="upload-item-name">{f.name}</div>
                  <div className="upload-item-meta">
                    {f.size} · {f.date}
                    {f.itemCount != null ? ` · 辨識 ${f.itemCount} 筆` : ''}
                  </div>
                  {f.errorMsg && <div style={{ fontSize: 11, color: 'var(--accent-rose)', marginTop: 2 }}>{f.errorMsg}</div>}
                </div>
                <div className="upload-item-status">
                  <span className={`badge ${statusMap[f.status].class}`}>
                    {statusMap[f.status].icon} {statusMap[f.status].label}
                  </span>
                </div>
                <button
                  onClick={() => removeFile(f.id)}
                  style={{ width: 28, height: 28, borderRadius: '50%', background: 'rgba(244,63,94,0.1)', color: '#f43f5e', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 14, flexShrink: 0 }}
                >
                  ✕
                </button>
              </div>
            ))}
          </div>
          {hasPendingImages && (
            <button className="upload-btn" style={{ marginTop: 16 }} onClick={handleProcessImages}>
              {geminiKey ? '🤖 AI 辨識並寫入 Sheets' : '🚀 上傳至 Google Drive 並處理'}
            </button>
          )}
        </ChartCard>
      )}

      {/* Upload History */}
      <ChartCard title="歷史上傳紀錄" subtitle="最近處理的帳單">
        <div className="table-container">
          <table className="data-table">
            <thead>
              <tr>
                <th>檔案名稱</th>
                <th>上傳日期</th>
                <th>辨識筆數</th>
                <th>狀態</th>
              </tr>
            </thead>
            <tbody>
              {uploadHistory.map((item) => {
                const st = statusMap[item.status];
                return (
                  <tr key={item.id}>
                    <td>{item.name}</td>
                    <td style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 12 }}>{item.date}</td>
                    <td style={{ fontFamily: "'JetBrains Mono', monospace" }}>
                      {item.items !== null ? `${item.items} 筆` : '—'}
                    </td>
                    <td>
                      <span className={`badge ${st.class}`}>
                        {st.icon} {st.label}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </ChartCard>

      {/* Tips */}
      <div className="chart-container animate-in" style={{ marginTop: 'var(--space-lg)' }}>
        <h3 style={{ fontSize: 15, fontWeight: 700, marginBottom: 12 }}>💡 上傳小提示</h3>
        <div style={{ fontSize: 13, color: 'var(--text-secondary)', lineHeight: 2 }}>
          <div>📊 CSV 格式需包含「日期」和「金額」標題欄；另可選填「帳戶」、「分類」、「摘要」</div>
          <div>📸 圖片截圖請確保完整涵蓋<strong>交易明細表格</strong>（含日期、金額欄位）</div>
          <div>🏦 支援各大銀行格式：中信、國泰、台新、玉山、永豐、第一等</div>
          <div>💱 美股、外幣帳戶請在「設定」頁設定 USD→TWD 匯率</div>
          <div>🔄 建議每週上傳一次，保持資料即時更新</div>
        </div>
      </div>
    </div>
  );
}
