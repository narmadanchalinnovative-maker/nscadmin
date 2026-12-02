'use client';

import { useAuth } from '@/lib/auth-context';
import { Settings } from 'lucide-react';
import Link from 'next/link';
import { AdminNotificationCenter } from './AdminNotificationCenter';
import { hasPermission, isFacultyUser, toPortalHref } from '@/lib/rbac';

export function Topbar() {
  const { adminUser } = useAuth();
  const displayName = adminUser?.name || adminUser?.displayName || (isFacultyUser(adminUser) ? 'Faculty Member' : 'Admin User');
  const displayRole = isFacultyUser(adminUser)
    ? adminUser?.designation || 'Faculty'
    : adminUser?.role?.replace('_', ' ') || 'Super Admin';
  const initial = (adminUser?.name || adminUser?.email || 'A')[0].toUpperCase();

  return (
    <header className="bg-white border-b border-gray-200 pl-14 pr-3 py-3 sm:pl-16 sm:pr-5 lg:px-6 lg:py-4 sticky top-0 z-30 shadow-xs">
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <h2 className="text-base sm:text-xl lg:text-2xl font-bold text-gray-900 tracking-tight truncate">
            Welcome back, {displayName.split(' ')[0]}!
          </h2>
          <p className="text-xs sm:text-sm text-gray-600 truncate">{adminUser?.email || 'admin@nsc.com'}</p>
        </div>
        <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
          {hasPermission(adminUser, 'notifications') && <AdminNotificationCenter />}

          {hasPermission(adminUser, 'settings') && (
            <Link
              href={toPortalHref('/admin/settings', adminUser)}
              className="p-2.5 hover:bg-gray-100 rounded-xl border border-transparent hover:border-gray-200 text-gray-600 transition-colors"
              title="Settings"
            >
              <Settings className="w-5 h-5 text-gray-600" />
            </Link>
          )}

          <div className="flex items-center gap-3 pl-3 border-l border-gray-200">
            <div className="w-10 h-10 bg-gradient-to-tr from-blue-600 to-indigo-600 rounded-xl flex items-center justify-center text-white font-bold shadow-xs">
              {initial}
            </div>
            <div className="hidden sm:block">
              <p className="text-sm font-semibold text-gray-900 leading-none mb-1">{displayName}</p>
              <p className="text-xs text-gray-500 capitalize leading-none">{displayRole}</p>
            </div>
          </div>
        </div>
      </div>
    </header>
  );
}
