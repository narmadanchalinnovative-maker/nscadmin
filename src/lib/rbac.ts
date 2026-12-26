import { AdminUser } from '@/types';

export interface PermissionDefinition {
  key: string;
  label: string;
  description: string;
  group: string;
  adminHref: string;
}

export const PERMISSION_DEFINITIONS: PermissionDefinition[] = [
  { key: 'dashboard', label: 'Dashboard', description: 'Executive overview & quick stats', group: 'Overview', adminHref: '/admin' },
  { key: 'courses', label: 'Courses & Videos', description: 'Create courses, subjects, chapters & upload lecture videos', group: 'Academics & Content', adminHref: '/admin/courses' },
  { key: 'batches', label: 'Batches', description: 'Create & manage batches across subjects', group: 'Academics & Content', adminHref: '/admin/batches' },
  { key: 'notes', label: 'Batch Notes', description: 'Upload & organize PDF notes for batches', group: 'Academics & Content', adminHref: '/admin/notes' },
  { key: 'live_classes', label: 'Live Classes', description: 'Schedule & host live classes and streams', group: 'Academics & Content', adminHref: '/admin/live-classes' },
  { key: 'doubts', label: 'Doubts', description: 'Reply to student doubts & discussions', group: 'Academics & Content', adminHref: '/admin/doubts' },
  { key: 'p2p_network', label: 'P2P Mesh Network', description: 'Monitor real-time WebRTC P2P swarms & server offloading', group: 'Academics & Content', adminHref: '/admin/p2p-network' },
  { key: 'premium_tests', label: 'Premium Test Series', description: 'Manage PRO test series, purchases, results & coupons', group: 'Tests & Assessments', adminHref: '/admin/premium-test-series' },
  { key: 'tests', label: 'Standard Tests', description: 'Create & edit standard tests & questions', group: 'Tests & Assessments', adminHref: '/admin/tests' },
  { key: 'test_results', label: 'Test Results', description: 'View student test attempts & scores', group: 'Tests & Assessments', adminHref: '/admin/test-results' },
  { key: 'exam_goals', label: 'Exam Goals', description: 'Manage exam goal categories', group: 'Tests & Assessments', adminHref: '/admin/exam-goals' },
  { key: 'goal_logs', label: 'Goal Logs', description: 'Audit student exam goal changes', group: 'Tests & Assessments', adminHref: '/admin/goal-logs' },
  { key: 'student_tracking', label: 'Student Tracking', description: 'View student roster & course access', group: 'Students & Engagement', adminHref: '/admin/student-tracking' },
  { key: 'analytics', label: 'Analytics Hub', description: 'Platform & engagement analytics', group: 'Students & Engagement', adminHref: '/admin/analytics' },
  { key: 'notifications', label: 'Notifications', description: 'Send push notifications & manage templates', group: 'Students & Engagement', adminHref: '/admin/notifications' },
  { key: 'support_tickets', label: 'Support Tickets', description: 'Resolve student support tickets', group: 'Students & Engagement', adminHref: '/admin/support-tickets' },
  { key: 'home_builder', label: 'Home Builder', description: 'Customize app home screen layout', group: 'Portal & Marketing', adminHref: '/admin/home-builder' },
  { key: 'ui_studio', label: 'App UI Studio', description: 'Visual editor, 12 screen groups, design system, rules, releases & team roles', group: 'Portal & Marketing', adminHref: '/admin/ui-studio' },
  { key: 'banners', label: 'Banners', description: 'Manage promotional banners & events', group: 'Portal & Marketing', adminHref: '/admin/banners' },
  { key: 'coupons', label: 'Coupons', description: 'Create & manage discount coupons', group: 'Portal & Marketing', adminHref: '/admin/coupons' },
  { key: 'smtp_suite', label: 'SMTP & Email Suite', description: 'Manage SMTP providers, templates, domains, campaigns & automations', group: 'SMTP & Email Suite', adminHref: '/admin/smtp' },
  { key: 'whatsapp_crm', label: 'WhatsApp CRM', description: 'Full WhatsApp Business Cloud API CRM, Inbox, Campaigns, Automation & Commerce', group: 'WhatsApp CRM', adminHref: '/admin/whatsapp' },
  { key: 'vps_panel', label: 'VPS Command Centre', description: 'Monitor VPS CPU/RAM, files, PM2 services, Docker, SSL & logs (PIN protected)', group: 'VPS & Infrastructure', adminHref: '/admin/vps' },
  { key: 'languages', label: 'Languages & Plugins', description: 'Install & manage app languages and localization packs', group: 'System & Security', adminHref: '/admin/languages' },
  { key: 'storage', label: 'Storage Manager', description: 'Inspect & clean up uploaded media files', group: 'System & Security', adminHref: '/admin/storage' },
  { key: 'apis', label: 'API Directory', description: 'View backend API documentation (PIN protected)', group: 'System & Security', adminHref: '/admin/apis' },
  { key: 'support', label: 'Support Info', description: 'Update support contact details', group: 'System & Security', adminHref: '/admin/support' },
  { key: 'settings', label: 'Settings', description: 'Portal branding & global settings', group: 'System & Security', adminHref: '/admin/settings' },
];

export interface RolePreset {
  id: string;
  label: string;
  description: string;
  permissions: string[];
}

export const FACULTY_ROLE_PRESETS: RolePreset[] = [
  {
    id: 'teaching_faculty',
    label: 'Teaching Faculty',
    description: 'Courses, Batches, Notes, Live Classes, Video Uploads & Doubts',
    permissions: ['dashboard', 'courses', 'batches', 'notes', 'live_classes', 'doubts'],
  },
  {
    id: 'test_faculty',
    label: 'Test & Assessment Faculty',
    description: 'Standard Tests, Premium Test Series, Test Results & Exam Goals',
    permissions: ['dashboard', 'tests', 'premium_tests', 'test_results', 'exam_goals'],
  },
  {
    id: 'doubt_mentor',
    label: 'Doubt & Student Mentor',
    description: 'Doubts, Batch Notes, Support Tickets & Student Tracking',
    permissions: ['doubts', 'notes', 'support_tickets', 'student_tracking'],
  },
  {
    id: 'full_academic',
    label: 'HOD / Full Academic',
    description: 'All academic, test, and student engagement modules',
    permissions: [
      'dashboard',
      'courses',
      'batches',
      'notes',
      'live_classes',
      'doubts',
      'premium_tests',
      'tests',
      'test_results',
      'exam_goals',
      'student_tracking',
      'analytics',
    ],
  },
  {
    id: 'ui_studio_team',
    label: 'UI Studio Designer / Editor',
    description: 'App UI Studio, Home Builder, Banners & Languages (governed by Studio sub-roles)',
    permissions: ['dashboard', 'ui_studio', 'home_builder', 'banners', 'languages'],
  },
  {
    id: 'all_modules',
    label: 'All Modules (Full Access)',
    description: 'Every academic, test, marketing, SMTP, VPS, language & system module',
    permissions: [
      'dashboard',
      'courses',
      'batches',
      'notes',
      'live_classes',
      'doubts',
      'p2p_network',
      'premium_tests',
      'tests',
      'test_results',
      'exam_goals',
      'goal_logs',
      'student_tracking',
      'analytics',
      'notifications',
      'support_tickets',
      'home_builder',
      'ui_studio',
      'banners',
      'coupons',
      'smtp_suite',
      'whatsapp_crm',
      'vps_panel',
      'languages',
      'storage',
      'apis',
      'support',
      'settings',
    ],
  },
];

export function isFullAdmin(user: AdminUser | null | undefined): boolean {
  if (!user) return false;
  if (user.email?.toLowerCase() === 'admin@nsc.com') return true;
  return user.role === 'super_admin' || user.role === 'admin';
}

export function isFacultyUser(user: AdminUser | null | undefined): boolean {
  if (!user) return false;
  if (user.email?.toLowerCase() === 'admin@nsc.com') return false;
  return user.role === 'faculty';
}

export function getFacultySlug(user: AdminUser | null | undefined): string {
  if (!user) return 'faculty';
  if (user.slug) return user.slug;
  const base = (user.name || user.email?.split('@')[0] || 'faculty')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-');
  return base || 'faculty';
}

export function hasPermission(user: AdminUser | null | undefined, permission?: string): boolean {
  if (!user) return false;
  if (isFullAdmin(user)) return true;
  if (!permission) return false;
  const perms = Array.isArray(user.permissions) ? user.permissions : [];
  return perms.includes(permission) || perms.includes('*');
}

/**
 * Converts a canonical /admin/... path into /faculty/<slug>/... for faculty users.
 */
export function toPortalHref(adminHref: string, user: AdminUser | null | undefined): string {
  if (!isFacultyUser(user)) return adminHref;
  const slug = getFacultySlug(user);
  if (adminHref === '/admin' || adminHref === '/admin/') {
    return `/faculty/${slug}`;
  }
  if (adminHref.startsWith('/admin/')) {
    return `/faculty/${slug}${adminHref.slice('/admin'.length)}`;
  }
  return adminHref;
}

/**
 * Strips /faculty/<slug> or /facuilty/<slug> prefix to normalize back to /admin/... for permission checks.
 */
export function normalizeToAdminPath(pathname: string): string {
  const facultyMatch = pathname.match(/^\/(?:faculty|facuilty)\/[^/]+(\/.*)?$/);
  if (facultyMatch) {
    const rest = facultyMatch[1] || '';
    return rest ? `/admin${rest}` : '/admin';
  }
  return pathname;
}

const ROUTE_PERMISSION_RULES: { prefix: string; permission: string; adminOnly?: boolean }[] = [
  { prefix: '/admin/faculty-access', permission: 'faculty_access', adminOnly: true },
  { prefix: '/admin/courses', permission: 'courses' },
  { prefix: '/admin/batches', permission: 'batches' },
  { prefix: '/admin/notes', permission: 'notes' },
  { prefix: '/admin/live-classes', permission: 'live_classes' },
  { prefix: '/admin/doubts', permission: 'doubts' },
  { prefix: '/admin/p2p-network', permission: 'p2p_network' },
  { prefix: '/admin/premium-test-series', permission: 'premium_tests' },
  { prefix: '/admin/tests', permission: 'tests' },
  { prefix: '/admin/test-results', permission: 'test_results' },
  { prefix: '/admin/exam-goals', permission: 'exam_goals' },
  { prefix: '/admin/goal-logs', permission: 'goal_logs' },
  { prefix: '/admin/student-tracking', permission: 'student_tracking' },
  { prefix: '/admin/analytics', permission: 'analytics' },
  { prefix: '/admin/notifications', permission: 'notifications' },
  { prefix: '/admin/support-tickets', permission: 'support_tickets' },
  { prefix: '/admin/home-builder', permission: 'home_builder' },
  { prefix: '/admin/ui-studio', permission: 'ui_studio' },
  { prefix: '/admin/app-ui-studio', permission: 'ui_studio' },
  { prefix: '/admin/banners', permission: 'banners' },
  { prefix: '/admin/events', permission: 'banners' },
  { prefix: '/admin/coupons', permission: 'coupons' },
  { prefix: '/admin/smtp', permission: 'smtp_suite' },
  { prefix: '/admin/vps', permission: 'vps_panel' },
  { prefix: '/admin/languages', permission: 'languages' },
  { prefix: '/admin/storage', permission: 'storage' },
  { prefix: '/admin/cloudinary', permission: 'storage' },
  { prefix: '/admin/apis', permission: 'apis' },
  { prefix: '/admin/support', permission: 'support' },
  { prefix: '/admin/settings', permission: 'settings' },
];

export function canAccessRoute(pathname: string, user: AdminUser | null | undefined): boolean {
  if (!user) return false;
  if (isFullAdmin(user)) return true;

  const adminPath = normalizeToAdminPath(pathname);
  if (adminPath === '/admin' || adminPath === '/admin/') {
    return hasPermission(user, 'dashboard');
  }

  const rule = ROUTE_PERMISSION_RULES.find(
    (r) => adminPath === r.prefix || adminPath.startsWith(`${r.prefix}/`)
  );
  if (!rule) return false;
  if (rule.adminOnly) return false;
  return hasPermission(user, rule.permission);
}

export function getFirstPermittedHref(user: AdminUser | null | undefined): string | null {
  if (!user) return null;
  if (isFullAdmin(user)) return '/admin';
  for (const def of PERMISSION_DEFINITIONS) {
    if (hasPermission(user, def.key)) {
      return toPortalHref(def.adminHref, user);
    }
  }
  return null;
}
