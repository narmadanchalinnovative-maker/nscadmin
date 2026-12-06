'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useAuth } from '@/lib/auth-context';
import { normalizeToAdminPath, toPortalHref } from '@/lib/rbac';
import {
  Activity,
  Server,
  Send,
  FileText,
  Globe,
  Megaphone,
  Workflow,
  Code2,
} from 'lucide-react';

const SMTP_TABS = [
  { label: 'Overview', href: '/admin/smtp', icon: Activity },
  { label: 'Providers & Routing', href: '/admin/smtp/providers', icon: Server },
  { label: 'Compose, Queue & Logs', href: '/admin/smtp/compose', icon: Send },
  { label: 'Templates', href: '/admin/smtp/templates', icon: FileText },
  { label: 'Domains & Suppression', href: '/admin/smtp/domains', icon: Globe },
  { label: 'Campaigns', href: '/admin/smtp/campaigns', icon: Megaphone },
  { label: 'Automation Builder', href: '/admin/smtp/automation', icon: Workflow },
  { label: 'Developer & Security', href: '/admin/smtp/developer', icon: Code2 },
];

export default function SmtpSubNav() {
  const pathname = usePathname();
  const { adminUser } = useAuth();
  const normalizedPath = normalizeToAdminPath(pathname || '/admin/smtp');
  return (
    <div className="bg-white border border-gray-200 rounded-xl p-1.5 flex overflow-x-auto sm:flex-wrap gap-1 mb-4 sm:mb-5 no-scrollbar">
      {SMTP_TABS.map((t) => {
        const Icon = t.icon;
        const active = normalizedPath === t.href;
        const portalHref = toPortalHref(t.href, adminUser);
        return (
          <Link
            key={t.href}
            href={portalHref}
            className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
              active
                ? 'bg-blue-600 text-white shadow-xs'
                : 'text-gray-700 hover:bg-gray-100'
            }`}
          >
            <Icon className="w-3.5 h-3.5" />
            <span>{t.label}</span>
          </Link>
        );
      })}
    </div>
  );
}
