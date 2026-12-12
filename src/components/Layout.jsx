import { useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { LayoutDashboard, Inbox, FileText, Settings as Cog, LogOut, Sun, Moon, Menu, X, RefreshCw } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { StatsProvider, useStats } from '../context/StatsContext';
import { Avatar, Logo } from './ui';
import { ago } from '../utils';

function Shell() {
  const { admin, logout } = useAuth();
  const { theme, toggle } = useTheme();
  const { stats } = useStats();
  const [open, setOpen] = useState(false);
  const { pathname } = useLocation();
  const close = () => setOpen(false);

  const newCount = stats?.counts?.new || 0;
  const wide = pathname.startsWith('/enquiries');

  const links = [
    { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
    { to: '/enquiries', label: 'Enquiries', icon: Inbox, badge: newCount },
    { to: '/quotes', label: 'Quotations', icon: FileText },
    { to: '/settings', label: 'Settings', icon: Cog },
  ];

  return (
    <div className="app">
      <aside className={`sidebar ${open ? 'open' : ''}`}>
        <div className="sidebar-top">
          <Logo />
          <button className="icon-btn only-mobile light" onClick={close} aria-label="Close menu">
            <X size={18} />
          </button>
        </div>

        <nav className="nav">
          <span className="nav-label">Workspace</span>
          {links.map(({ to, label, icon: Icon, end, badge }) => (
            <NavLink key={to} to={to} end={end} onClick={close} className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
              <Icon size={18} />
              <span>{label}</span>
              {badge > 0 && <em className="nav-badge">{badge > 99 ? '99+' : badge}</em>}
            </NavLink>
          ))}
        </nav>

        <div className="sidebar-bottom">
          {stats?.configured ? (
            <div className="mailbox-card">
              <span className="mailbox-label">
                <i className={`dot ${stats.lastSyncStatus === 'error' ? 'bad' : 'ok'}`} />
                Connected inbox
              </span>
              <strong title={stats.enquiryEmail}>{stats.enquiryEmail}</strong>
              <small>
                <RefreshCw size={11} /> Synced {ago(stats.lastSyncAt)}
              </small>
            </div>
          ) : (
            <NavLink to="/settings" onClick={close} className="mailbox-card warn">
              <span className="mailbox-label">
                <i className="dot warn" />
                No inbox connected
              </span>
              <strong>Connect your Gmail</strong>
              <small>Set up enquiry email →</small>
            </NavLink>
          )}

          <div className="user-row">
            <Avatar name={admin?.name} email={admin?.email} size={36} />
            <div className="user-meta">
              <strong>{admin?.name}</strong>
              <small>{admin?.email}</small>
            </div>
            <button className="icon-btn light" onClick={toggle} aria-label="Toggle theme" title="Toggle theme">
              {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
            </button>
            <button className="icon-btn light" onClick={logout} aria-label="Sign out" title="Sign out">
              <LogOut size={16} />
            </button>
          </div>
        </div>
      </aside>
      {open && <div className="scrim" onClick={close} />}

      <div className="main">
        <header className="mobile-bar">
          <button className="icon-btn" onClick={() => setOpen(true)} aria-label="Open menu">
            <Menu size={20} />
          </button>
          <Logo size={30} />
          <span style={{ width: 36 }} />
        </header>
        <main className={`content ${wide ? 'content-wide' : ''}`}>
          <Outlet />
        </main>
      </div>
    </div>
  );
}

export default function Layout() {
  return (
    <StatsProvider>
      <Shell />
    </StatsProvider>
  );
}
