export function isAdmin(user) {
  return user?.level === 'admin';
}

export function hasPermission(user, permission) {
  if (!user || !permission) return false;
  if (isAdmin(user)) return true;
  return Array.isArray(user.permissions) && user.permissions.includes(permission);
}

export function hasAnyPermission(user, permissions = []) {
  return permissions.some((permission) => hasPermission(user, permission));
}

export const NAV_SECTIONS = [
  {
    label: 'Workspace',
    items: [
      { path: '/dashboard', label: 'Dashboard', icon: 'grid', permission: 'view_dashboard' },
      { path: '/attendance', label: 'Attendance', icon: 'calendar', permission: 'view_attendance' },
      { path: '/permission-requests', label: 'Permission Requests', icon: 'file-text', permission: 'view_permission_requests' },
      { path: '/field-work', label: 'Field Work', icon: 'map-pin', permission: 'view_field_work' },
      { path: '/reports', label: 'Reports & Analytics', icon: 'chart', permission: 'view_reports' },
    ],
  },
  {
    label: 'Organization',
    items: [
      { path: '/staff', label: 'Staff', icon: 'users', permission: 'manage_staff' },
      { path: '/offices', label: 'Offices', icon: 'briefcase', permission: 'manage_offices' },
      { path: '/departments', label: 'Departments', icon: 'building', permission: 'manage_departments' },
      { path: '/department-users', label: 'Department Users', icon: 'user-check', permission: 'manage_department_users' },
      { path: '/office-users', label: 'Office Users', icon: 'id-card', permission: 'manage_office_users' },
    ],
  },
  {
    label: 'Administration',
    items: [
      { path: '/roles', label: 'Roles & Permissions', icon: 'shield', permission: 'manage_roles' },
      { path: '/company-ips', label: 'Company IPs', icon: 'globe', permission: 'manage_company_ips' },
      { path: '/activity-logs', label: 'Activity Logs', icon: 'activity', permission: 'view_activity_logs' },
      { path: '/profile', label: 'My Profile', icon: 'user' },
    ],
  },
];

export const ROUTE_TITLES = {
  '/dashboard': { title: 'Dashboard', subtitle: 'Your daily attendance overview' },
  '/attendance': { title: 'Attendance', subtitle: 'Check in, check out and review records' },
  '/permission-requests': { title: 'Permission Requests', subtitle: 'Submit and review time-away requests' },
  '/field-work': { title: 'Field Work', subtitle: 'Manage off-site work requests and evidence' },
  '/reports': { title: 'Reports & Analytics', subtitle: 'Attendance performance across your organization' },
  '/staff': { title: 'Staff Directory', subtitle: 'Manage staff accounts and assignments' },
  '/staff/add': { title: 'Add Staff', subtitle: 'Create a new staff account' },
  '/offices': { title: 'Offices', subtitle: 'Manage offices and working hours' },
  '/departments': { title: 'Departments', subtitle: 'Structure and manage the organization' },
  '/department-users': { title: 'Department Users', subtitle: 'Manage department-level access' },
  '/office-users': { title: 'Office Users', subtitle: 'Manage office-level access' },
  '/roles': { title: 'Roles & Permissions', subtitle: 'Fine-grained access control' },
  '/company-ips': { title: 'Company IP Addresses', subtitle: 'Authorized networks for attendance validation' },
  '/activity-logs': { title: 'Activity Logs', subtitle: 'Security and accountability trail' },
  '/profile': { title: 'My Profile', subtitle: 'Personal information and account security' },
  '/notifications': { title: 'Notifications', subtitle: 'Request updates and system alerts' },
};

export const ROUTE_ACCESS = {
  '/dashboard': 'view_dashboard',
  '/attendance': 'view_attendance',
  '/permission-requests': 'view_permission_requests',
  '/field-work': 'view_field_work',
  '/reports': 'view_reports',
  '/staff': 'manage_staff',
  '/staff/add': 'manage_staff',
  '/offices': 'manage_offices',
  '/departments': 'manage_departments',
  '/department-users': 'manage_department_users',
  '/office-users': 'manage_office_users',
  '/roles': 'manage_roles',
  '/company-ips': 'manage_company_ips',
  '/activity-logs': 'view_activity_logs',
};

export function canAccessRoute(user, path) {
  const permission = ROUTE_ACCESS[path];
  if (!permission) return true;
  return hasPermission(user, permission);
}
