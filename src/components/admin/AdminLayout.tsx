'use client';

import { Sidebar } from './Sidebar';
import { Topbar } from './Topbar';
import { ProtectedRoute } from './ProtectedRoute';

export function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <ProtectedRoute>
      <div className="min-h-screen bg-gray-50 overflow-x-hidden">
        <Sidebar />
        <div className="lg:ml-64 min-w-0 flex flex-col min-h-screen">
          <Topbar />
          <main className="flex-1 p-3 sm:p-4 md:p-6 min-w-0 max-w-full">{children}</main>
        </div>
      </div>
    </ProtectedRoute>
  );
}
