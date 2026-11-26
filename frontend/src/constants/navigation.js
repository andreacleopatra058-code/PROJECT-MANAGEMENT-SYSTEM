/**
 * Sidebar navigation ordered to follow SN1 Planning → SN2 Execution → SN3 Closure.
 */
export const navigationItems = [
  {
    key: 'dashboard',
    label: 'Dashboard',
    path: '/dashboard',
    iconName: 'LayoutDashboard',
    roles: ['admin', 'user', 'pr', 'pp', 'pc', 'aud'],
    workflowStage: 'all',
  },
  // —— SN1 Planning (PR) ——
  {
    key: 'registration',
    label: 'Initiate  Registration',
    breadcrumbLabel: 'Initiate Registration',
    path: '/initiate-registration',
    iconName: 'FolderPlus',
    roles: ['pr'],
    workflowStage: 'sn1',
  },
  {
    key: 'review-implementation-plan',
    label: 'Review Plan',
    breadcrumbLabel: 'Review Plan',
    path: '/review-implementation-plan',
    iconName: 'ClipboardList',
    roles: ['pr'],
    workflowStage: 'sn1',
  },
  {
    key: 'rtm',
    label: 'Review RTM',
    breadcrumbLabel: 'Review RTM',
    path: '/approve-rtm-items',
    iconName: 'CheckSquare',
    roles: ['pr'],
    workflowStage: 'sn1',
  },
  // —— SN1 Planning (PP) ——
  {
    key: 'prepare-implementation-plan',
    label: 'Prepare Plan',
    breadcrumbLabel: 'Prepare Plan',
    path: '/prepare-implementation-plan',
    iconName: 'ClipboardList',
    roles: ['pp'],
    workflowStage: 'sn1',
  },
  {
    key: 'prepare-rtm',
    label: 'Prepare RTM',
    breadcrumbLabel: 'Prepare Requirements Traceability Matrix',
    path: '/prepare-rtm',
    iconName: 'ListChecks',
    roles: ['pp'],
    workflowStage: 'sn1',
  },
  // —— SN1 Planning (PCA) ——
  {
    key: 'provide-recommendation',
    label: 'Provide Recommendation',
    breadcrumbLabel: 'Provide Recommendation',
    path: '/provide-recommendation',
    iconName: 'MessageSquareQuote',
    roles: ['pc'],
    workflowStage: 'sn1',
  },
  // —— SN2 Execution (PP) ——
  {
    key: 'execution',
    label: 'Update Project Status',
    breadcrumbLabel: 'Update Project Status',
    path: '/update-project-progress',
    iconName: 'Activity',
    roles: ['pp'],
    workflowStage: 'sn2',
  },
  {
    key: 'update-requirements',
    label: 'Update Requirements',
    breadcrumbLabel: 'Update Requirements',
    path: '/update-requirements',
    iconName: 'ClipboardCheck',
    roles: ['pp'],
    workflowStage: 'sn2',
  },
  // —— SN2 Execution (PR) ——
  {
    key: 'finalize-uat',
    label: 'Finalize UAT',
    breadcrumbLabel: 'Finalize UAT',
    path: '/finalize-uat',
    iconName: 'CheckSquare',
    roles: ['pr'],
    workflowStage: 'sn2',
  },
  // —— SN3 Closure (PR) ——
  {
    key: 'closure',
    label: 'Close Project',
    breadcrumbLabel: 'Close Project',
    path: '/close-project',
    iconName: 'Archive',
    roles: ['pr'],
    workflowStage: 'sn3',
  },
  // —— Administration ——
  {
    key: 'documents',
    label: 'Documents',
    breadcrumbLabel: 'Project Documents',
    path: '/manage-documents',
    iconName: 'FileText',
    roles: ['pp', 'pr', 'aud'],
    workflowStage: 'all',
  },
  {
    key: 'projects',
    label: 'Projects',
    path: '/projects',
    iconName: 'FolderKanban',
    roles: ['admin', 'user', 'aud'],
    workflowStage: 'all',
  },
  {
    key: 'reports',
    label: 'Reports',
    path: '/reports',
    iconName: 'FileText',
    roles: ['admin', 'user', 'pr', 'pp', 'pc', 'aud'],
    workflowStage: 'all',
  },
  {
    key: 'system-setup',
    label: 'System Setup',
    breadcrumbLabel: 'System Setup',
    path: '/system-setup',
    iconName: 'Settings',
    roles: ['admin'],
    workflowStage: 'all',
  },
  {
    key: 'audit-logs',
    label: 'Audit Logs',
    breadcrumbLabel: 'Audit Logs',
    path: '/audit-logs',
    iconName: 'ScrollText',
    roles: ['admin', 'aud'],
    workflowStage: 'all',
  },
  {
    key: 'users',
    label: 'Manage Users',
    breadcrumbLabel: 'Manage Users',
    path: '/users',
    iconName: 'Users',
    roles: ['admin'],
    workflowStage: 'all',
  },
  {
    key: 'roles',
    label: 'Assign Role',
    breadcrumbLabel: 'Assign Role',
    path: '/roles',
    iconName: 'ShieldAlert',
    roles: ['admin'],
    workflowStage: 'all',
  },
];

export function isPathAllowedForRole(pathname, role) {
  if (!role) return true;

  if (role === 'pr' && pathname.startsWith('/projects/')) {
    return true;
  }

  return navigationItems.some(
    (item) =>
      item.roles.includes(role) &&
      (pathname === item.path || pathname.startsWith(`${item.path}/`))
  );
}

/** @type {Record<string, typeof navigationItems>} */
export const roleNavigation = navigationItems.reduce((acc, item) => {
  item.roles.forEach((roleKey) => {
    if (!acc[roleKey]) {
      acc[roleKey] = [];
    }
    acc[roleKey].push(item);
  });
  return acc;
}, {});

export default navigationItems;
