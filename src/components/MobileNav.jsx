import { NavLink } from 'react-router-dom';

const items = [
  { to: '/', icon: '📊', label: '總覽' },
  { to: '/income-statement', icon: '💰', label: '損益' },
  { to: '/balance-sheet', icon: '🏦', label: '資產' },
  { to: '/cash-flow', icon: '💧', label: '現金流' },
  { to: '/upload', icon: '📤', label: '上傳' },
];

export default function MobileNav() {
  return (
    <nav className="mobile-nav">
      <div className="mobile-nav-items">
        {items.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            className={({ isActive }) => `mobile-nav-item ${isActive ? 'active' : ''}`}
            end={item.to === '/'}
          >
            <span className="mobile-nav-icon">{item.icon}</span>
            <span>{item.label}</span>
          </NavLink>
        ))}
      </div>
    </nav>
  );
}
