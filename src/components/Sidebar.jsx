import { NavLink } from 'react-router-dom';
import { useFinancialData } from '../hooks/useFinancialData';

const navItems = [
  { to: '/', icon: '📊', label: '總覽' },
  { to: '/income-statement', icon: '💰', label: '損益表' },
  { to: '/balance-sheet', icon: '🏦', label: '資產負債表' },
  { to: '/cash-flow', icon: '💧', label: '現金流量表' },
];

const toolItems = [
  { to: '/upload', icon: '📤', label: '上傳帳單' },
  { to: '/settings', icon: '⚙️', label: '設定' },
];

export default function Sidebar({ isOpen, onClose }) {
  const { authed, data } = useFinancialData();

  return (
    <>
      {/* Overlay for mobile */}
      {isOpen && (
        <div
          className="sidebar-overlay"
          onClick={onClose}
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0,0,0,0.5)',
            zIndex: 99,
            display: 'none',
          }}
        />
      )}

      <aside className={`sidebar ${isOpen ? 'open' : ''}`}>
        <div className="sidebar-header">
          <div className="sidebar-logo">💎</div>
          <div>
            <div className="sidebar-title">FinDash</div>
            <div className="sidebar-subtitle">個人金融儀表板</div>
          </div>
        </div>

        <nav className="sidebar-nav">
          <div className="nav-section-label">財務報表</div>
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
              onClick={onClose}
              end={item.to === '/'}
            >
              <span className="nav-icon">{item.icon}</span>
              <span>{item.label}</span>
            </NavLink>
          ))}

          <div className="nav-section-label" style={{ marginTop: '8px' }}>工具</div>
          {toolItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
              onClick={onClose}
            >
              <span className="nav-icon">{item.icon}</span>
              <span>{item.label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="sidebar-footer">
          <div className="sidebar-footer-info">
            {authed && data
              ? `✅ 已連線 · ${data.entryCount} 筆`
              : '⚪ 未連線'
            }
          </div>
        </div>
      </aside>

      {/* Mobile overlay style */}
      <style>{`
        @media (max-width: 768px) {
          .sidebar-overlay {
            display: block !important;
          }
        }
      `}</style>
    </>
  );
}
