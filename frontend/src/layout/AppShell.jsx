import React, { useEffect, useState } from 'react';
import Sidebar from './Sidebar';
import Topbar from './Topbar';
import { useHashRoute } from '../hooks/useHashRoute';

export default function AppShell({ children }) {
  const { path } = useHashRoute();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  useEffect(() => {
    setSidebarOpen(false);
  }, [path]);

  useEffect(() => {
    if (!sidebarOpen) return undefined;
    const onKey = (event) => {
      if (event.key === 'Escape') setSidebarOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [sidebarOpen]);

  return (
    <div className="app-shell">
      <Sidebar path={path} open={sidebarOpen} onClose={() => setSidebarOpen(false)} />
      <div className="app-main">
        <Topbar path={path} onMenu={() => setSidebarOpen(true)} />
        <main className="app-content" key={path}>
          <div className="app-container">{children}</div>
          <footer className="app-footer">
            <span>AttendanceHub · Secure workforce management</span>
            <span className="app-footer__dot" />
            <span>Attendance is validated against authorized company networks.</span>
          </footer>
        </main>
      </div>
    </div>
  );
}
