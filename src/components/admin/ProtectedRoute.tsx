'use client';

import { useAuth } from '@/lib/auth-context';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { Loader2, ShieldAlert } from 'lucide-react';
import {
  canAccessRoute,
  getFacultySlug,
  getFirstPermittedHref,
  isFacultyUser,
  normalizeToAdminPath,
} from '@/lib/rbac';

export function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { adminUser, isAdmin, loading, logout } = useAuth();
  const router = useRouter();
  const pathname = usePathname() || '/admin';

  useEffect(() => {
    if (!loading && !isAdmin) {
      router.push('/login');
      return;
    }

    if (!loading && adminUser && isFacultyUser(adminUser)) {
      const mySlug = getFacultySlug(adminUser);
      const expectedPrefix = `/faculty/${mySlug}`;

      // If faculty landed on /admin/... or another slug or /facuilty/..., redirect to /faculty/<their-slug>/...
      if (pathname.startsWith('/admin')) {
        const suffix = pathname === '/admin' ? '' : pathname.slice('/admin'.length);
        router.replace(`${expectedPrefix}${suffix}`);
        return;
      }

      const slugMatch = pathname.match(/^\/(?:faculty|facuilty)\/([^/]+)(\/.*)?$/);
      if (!slugMatch || slugMatch[1] !== mySlug || pathname.startsWith('/facuilty/')) {
        const suffix = slugMatch?.[2] || '';
        router.replace(`${expectedPrefix}${suffix}`);
        return;
      }

      // If on faculty root (/faculty/<slug>) without dashboard permission, redirect to first permitted module
      const normalized = normalizeToAdminPath(pathname);
      if ((normalized === '/admin' || normalized === '/admin/') && !canAccessRoute(pathname, adminUser)) {
        const firstHref = getFirstPermittedHref(adminUser);
        if (firstHref && firstHref !== pathname) {
          router.replace(firstHref);
        }
      }
    }
  }, [isAdmin, adminUser, loading, pathname, router]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <Loader2 className="w-12 h-12 text-blue-600 animate-spin" />
          <p className="text-gray-600">Loading...</p>
        </div>
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="text-center">
          <h1 className="text-2xl font-bold text-gray-900 mb-2">Access Denied</h1>
          <p className="text-gray-600">You are not authorized to access this page.</p>
        </div>
      </div>
    );
  }

  if (adminUser && !canAccessRoute(pathname, adminUser)) {
    const firstHref = getFirstPermittedHref(adminUser);
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50 p-6">
        <div className="max-w-md w-full bg-white border border-gray-200 rounded-2xl p-8 text-center shadow-sm">
          <div className="mx-auto mb-4 w-14 h-14 rounded-2xl bg-red-50 flex items-center justify-center text-red-600">
            <ShieldAlert className="w-7 h-7" />
          </div>
          <h1 className="text-xl font-bold text-gray-900 mb-2">Module Access Restricted</h1>
          <p className="text-sm text-gray-600 mb-6">
            You do not have permission to view this section. Please contact your Super Admin if you need access.
          </p>
          <div className="flex items-center justify-center gap-3">
            {firstHref ? (
              <button
                onClick={() => router.replace(firstHref)}
                className="px-4 py-2.5 rounded-xl bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700 transition-colors"
              >
                Go to My Workspace
              </button>
            ) : (
              <button
                onClick={() => {
                  logout();
                  router.replace('/login');
                }}
                className="px-4 py-2.5 rounded-xl bg-gray-900 text-white text-sm font-semibold hover:bg-gray-800 transition-colors"
              >
                Back to Login
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
