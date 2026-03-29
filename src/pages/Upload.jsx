import { useState, useRef } from 'react';
import ChartCard from '../components/ChartCard';
import { uploadHistory } from '../data/mockData';
import { uploadFileToDrive } from '../services/driveApi';
import { GAS_WEB_APP_URL } from '../services/config';

const statusMap = {
  done: { label: '已完成', class: 'badge-emerald', icon: '✅' },
  processing: { label: '處理中', class: 'badge-amber', icon: '⏳' },
  pending: { label: '待處理', class: 'badge-sky', icon: '🕐' },
  error: { label: '失敗', class: 'badge-rose', icon: '❌' },
};

export default function Upload() {
  const [files, setFiles] = useState([]);
  const [isDragging, setIsDragging] = useState(false);
  const inputRef = useRef(null);

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragging(false);
    const dropped = Array.from(e.dataTransfer.files);
    addFiles(dropped);
  };

  const handleSelect = (e) => {
    const selected = Array.from(e.target.files);
    addFiles(selected);
  };

  const addFiles = (newFiles) => {
    const items = newFiles.map((f, i) => ({
      id: Date.now() + i,
      name: f.name,
      size: (f.size / 1024).toFixed(1) + ' KB',
      date: new Date().toLocaleDateString('zh-TW').replace(/\//g, '/'),
      status: 'pending',
      file: f, // 儲存原始 File 物件供上傳使用
    }));
    setFiles(prev => [...items, ...prev]);
  };

  const removeFile = (id) => {
    setFiles(prev => prev.filter(f => f.id !== id));
  };

  const handleUpload = async () => {
    const pendingFiles = files.filter(f => f.status === 'pending');
    if (pendingFiles.length === 0) return;

    let successCount = 0;

    for (let f of pendingFiles) {
      // 標示處理中
      setFiles(prev => prev.map(item => item.id === f.id ? { ...item, status: 'processing' } : item));
      
      try {
        await uploadFileToDrive(f.file);
        // 上傳成功
        setFiles(prev => prev.map(item => item.id === f.id ? { ...item, status: 'done' } : item));
        successCount++;
      } catch (e) {
        console.error("Upload failed for", f.name, e);
        setFiles(prev => prev.map(item => item.id === f.id ? { ...item, status: 'error' } : item));
      }
    }

    // 所有檔案上傳完畢後，如果至少有一個成功，且設定了 Web App URL，則戳一下 GAS Trigger
    if (successCount > 0 && GAS_WEB_APP_URL) {
      try {
        await fetch(GAS_WEB_APP_URL, {
          method: 'POST',
          mode: 'no-cors' // 因為沒有回傳或只為單純觸發，用 no-cors 避免跨域阻擋
        });
        console.log("GAS Processing Triggered!");
      } catch (e) {
        console.error("Failed to trigger GAS", e);
      }
    } else if (successCount > 0 && !GAS_WEB_APP_URL) {
      console.warn("GAS_WEB_APP_URL 未設定，檔案已上傳至 Drive 但需等待排程執行或手動執行 GAS。");
    }
  };

  return (
    <div>
      <div className="page-header">
        <h1>📤 上傳帳單</h1>
        <p>上傳銀行、信用卡或股票對帳單截圖，系統會自動辨識並記錄至 Google Sheets</p>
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
        <div className="upload-icon">📷</div>
        <h3>拖放帳單截圖到此處</h3>
        <p>或點擊選擇檔案 — 支援 JPG、PNG、PDF、CSV</p>
        <p style={{ marginTop: 8, fontSize: 12, color: 'var(--text-muted)' }}>
          📱 iPhone 可直接拍照上傳
        </p>
        <button className="upload-btn" onClick={(e) => { e.stopPropagation(); inputRef.current?.click(); }}>
          📎 選擇檔案
        </button>
      </div>

      {/* Pending files */}
      {files.length > 0 && (
        <ChartCard title="待上傳檔案" subtitle={`${files.length} 個檔案`}>
          <div className="upload-queue">
            {files.map((f) => (
              <div className="upload-item" key={f.id}>
                <div className="upload-item-icon">🖼️</div>
                <div className="upload-item-info">
                  <div className="upload-item-name">{f.name}</div>
                  <div className="upload-item-meta">{f.size} · {f.date}</div>
                </div>
                <div className="upload-item-status">
                  <span className={`badge ${statusMap[f.status].class}`}>
                    {statusMap[f.status].icon} {statusMap[f.status].label}
                  </span>
                </div>
                <button
                  onClick={() => removeFile(f.id)}
                  style={{
                    width: 28, height: 28, borderRadius: '50%',
                    background: 'rgba(244,63,94,0.1)', color: '#f43f5e',
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    fontSize: 14, flexShrink: 0,
                  }}
                >
                  ✕
                </button>
              </div>
            ))}
          </div>
          <button className="upload-btn" style={{ marginTop: 16 }} onClick={handleUpload}>
            🚀 上傳至 Google Drive 並處理
          </button>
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
          <div>📸 截圖請確保完整涵蓋<strong>交易明細表格</strong>（含日期、金額欄位）</div>
          <div>🏦 支援各大銀行格式：中信、國泰、台新、玉山、永豐、第一等</div>
          <div>📊 上傳後系統將透過 Cloud Vision API 辨識文字，並自動分類記錄</div>
          <div>🔄 建議每週上傳一次，保持資料即時更新</div>
        </div>
      </div>
    </div>
  );
}
