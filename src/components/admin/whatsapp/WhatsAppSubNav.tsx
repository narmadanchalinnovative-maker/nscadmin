'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  BarChart3,
  MessageSquare,
  Users,
  Target,
  Megaphone,
  Bot,
  FileCheck,
  ShoppingBag,
  TrendingUp,
  Plug,
  UserCog,
  Settings,
} from 'lucide-react';

const NAV_ITEMS = [
  { label: 'Dashboard', href: '/admin/whatsapp', icon: BarChart3 },
  { label: 'Inbox', href: '/admin/whatsapp/inbox', icon: MessageSquare },
  { label: 'Contacts', href: '/admin/whatsapp/contacts', icon: Users },
  { label: 'Sales CRM', href: '/admin/whatsapp/sales', icon: Target },
  { label: 'Campaigns', href: '/admin/whatsapp/campaigns', icon: Megaphone },
  { label: 'Automation & AI', href: '/admin/whatsapp/automation', icon: Bot },
  { label: 'Templates', href: '/admin/whatsapp/templates', icon: FileCheck },
  { label: 'Commerce', href: '/admin/whatsapp/commerce', icon: ShoppingBag },
  { label: 'Analytics', href: '/admin/whatsapp/analytics', icon: TrendingUp },
  { label: 'Integrations & API', href: '/admin/whatsapp/integrations', icon: Plug },
  { label: 'Team & Roles', href: '/admin/whatsapp/team', icon: UserCog },
  { label: 'Settings', href: '/admin/whatsapp/settings', icon: Settings },
];

export default function WhatsAppSubNav() {
  const pathname = usePathname();

  return (
    <div className="bg-white border border-gray-200 rounded-xl p-1.5 shadow-xs overflow-x-auto">
      <div className="flex items-center gap-1 min-w-max">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active =
            item.href === '/admin/whatsapp'
              ? pathname === '/admin/whatsapp'
              : pathname.startsWith(item.href);

          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all whitespace-nowrap ${
                active
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'text-gray-600 hover:bg-gray-100 hover:text-gray-900'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
