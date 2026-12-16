import React, { useEffect } from 'react';
import { ToastProvider } from './context/ToastContext';
import { AuthProvider, useAuth } from './context/AuthContext';
import { AppDataProvider } from './context/AppDataContext';
import { navigate, useHashRoute } from './hooks/useHashRoute';
import { ROUTE_ACCESS } from './utils/permissions';
import AppShell from './layout/AppShell';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import Attendance from './pages/Attendance';
import PermissionRequests from './pages/PermissionRequests';
import FieldWork from './pages/FieldWork';
import Reports from './pages/Reports';
import Staff from './pages/Staff';
import AddStaff from './pages/AddStaff';
import Departments from './pages/Departments';
import Offices from './pages/Offices';
import { DepartmentUsers, OfficeUsers } from './pages/OrganizationUsers';
import Roles from './pages/Roles';
import CompanyIps from './pages/CompanyIps';
import ActivityLogs from './pages/ActivityLogs';
import Profile from './pages/Profile';
import Notifications from './pages/Notifications';
import NotFound, { AccessDenied } from './pages/NotFound';

const ROUTES = {
  '/dashboard': Dashboard,
  '/attendance': Attendance,
  '/permission-requests': PermissionRequests,
  '/field-work': FieldWork,
  '/reports': Reports,
  '/staff': Staff,
  '/staff/add': AddStaff,
  '/departments': Departments,
  '/offices': Offices,
  '/department-users': DepartmentUsers,
  '/office-users': OfficeUsers,
  '/roles': Roles,
  '/company-ips': CompanyIps,
  '/activity-logs': ActivityLogs,
  '/profile': Profile,
  '/notifications': Notifications,
};

function WorkspaceRouter() {
  const { isAuthenticated, hasPermission } = useAuth();
  const { path } = useHashRoute();

  useEffect(() => {
    if (!isAuthenticated && path !== '/login') {
      navigate('/login', { replace: true });
    } else if (isAuthenticated && path === '/login') {
      navigate('/dashboard', { replace: true });
    }
  }, [isAuthenticated, path]);

  if (!isAuthenticated || path === '/login') {
    return <Login />;
  }

  const Page = ROUTES[path];

  if (!Page) {
    return (
      <AppShell>
        <NotFound path={path} />
      </AppShell>
    );
  }

  const requiredPermission = ROUTE_ACCESS[path];

  if (requiredPermission && !hasPermission(requiredPermission)) {
    return (
      <AppShell>
        <AccessDenied permission={requiredPermission} />
      </AppShell>
    );
  }

  return (
    <AppShell>
      <Page />
    </AppShell>
  );
}

export default function App() {
  return (
    <ToastProvider>
      <AuthProvider>
        <AppDataProvider>
          <WorkspaceRouter />
        </AppDataProvider>
      </AuthProvider>
    </ToastProvider>
  );
}
