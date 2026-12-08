import React, { useState } from 'react';
import { Bus, LayoutDashboard, LogOut, Ticket } from 'lucide-react';
import { DashboardPage } from './pages/DashboardPage';
import { FleetPage } from './pages/FleetPage';
import { LoginPage } from './pages/LoginPage';
import { OperationsPage } from './pages/OperationsPage';

type Tab = 'dashboard' | 'fleet' | 'operations';

export const App: React.FC = () => {
  const [authed, setAuthed] = useState(() => Boolean(localStorage.getItem('lsd_admin_token')));
  const [tab, setTab] = useState<Tab>('dashboard');

  if (!authed) {
    return <LoginPage onSuccess={() => setAuthed(true)} />;
  }

  const logout = () => {
    localStorage.removeItem('lsd_admin_token');
    setAuthed(false);
  };

  return (
    <div className="layout">
      <aside className="sidebar">
        <div className="brand-badge">LSD TRAVELS</div>
        <button
          className={`nav-btn ${tab === 'dashboard' ? 'active' : ''}`}
          onClick={() => setTab('dashboard')}
        >
          <LayoutDashboard size={18} /> Overview
        </button>
        <button
          className={`nav-btn ${tab === 'fleet' ? 'active' : ''}`}
          onClick={() => setTab('fleet')}
        >
          <Bus size={18} /> Fleet & Schedules
        </button>
        <button
          className={`nav-btn ${tab === 'operations' ? 'active' : ''}`}
          onClick={() => setTab('operations')}
        >
          <Ticket size={18} /> Bookings & Reports
        </button>
        <div style={{ flex: 1 }} />
        <button className="nav-btn" onClick={logout}>
          <LogOut size={18} /> Sign Out
        </button>
      </aside>
      <main className="content">
        {tab === 'dashboard' && <DashboardPage />}
        {tab === 'fleet' && <FleetPage />}
        {tab === 'operations' && <OperationsPage />}
      </main>
    </div>
  );
};
