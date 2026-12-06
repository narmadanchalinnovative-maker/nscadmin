'use client';

import { useState } from 'react';
import WhatsAppSubNav from '@/components/admin/whatsapp/WhatsAppSubNav';
import { useWhatsAppCrm } from '@/lib/whatsapp/useWhatsAppCrm';
import type { TeamAgent } from '@/types/whatsapp';
import { Download, Lock, Plus, ShieldCheck, UserCog } from 'lucide-react';
import { toast } from 'sonner';

const ROLES_MATRIX: { role: TeamAgent['role']; access: string }[] = [
  { role: 'Super Admin', access: 'Full access + Billing + Delete Workspace (Protected)' },
  { role: 'Admin', access: 'All modules except Billing / Ownership Transfer' },
  { role: 'Manager', access: 'Team chats, Reports, Assign, Approve Campaigns' },
  { role: 'Agent', access: 'Assigned + Team chats, Quick Replies, Notes' },
  { role: 'Marketer', access: 'Campaigns, Templates, Segments; Inbox read-only' },
  { role: 'Developer', access: 'API keys, Webhooks, Logs; no customer chats' },
  { role: 'Viewer', access: 'Read-only Analytics & Reports' },
];

export default function WhatsAppTeamPage() {
  const { data, mutate } = useWhatsAppCrm();
  const [subTab, setSubTab] = useState<'users' | 'roles' | 'audit'>('users');
  const [showInvite, setShowInvite] = useState(false);
  const [invName, setInvName] = useState('');
  const [invEmail, setInvEmail] = useState('');
  const [invRole, setInvRole] = useState<TeamAgent['role']>('Agent');
  const [invTeam, setInvTeam] = useState('Admissions');

  const exportAudit = () => {
    if (!data) return;
    const rows = [
      ['Actor', 'Action', 'Entity', 'Details', 'IP', 'Timestamp'],
      ...data.auditLogs.map((l) => [l.actor, l.action, l.entity, l.details, l.ip, l.timestamp]),
    ];
    const blob = new Blob([rows.map((r) => r.join(',')).join('\n')], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'whatsapp-audit-logs.csv';
    a.click();
    toast.success('Audit logs exported');
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-xl font-bold text-gray-900">Team, RBAC Roles &amp; Security</h1>
          <p className="text-xs text-gray-500">Agents, Concurrent Chat Capacity, 7-Role Permission Matrix, 2FA &amp; Immutable Audit Logs</p>
        </div>
        <button type="button" onClick={() => setShowInvite(true)} className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer">
          <Plus className="w-3.5 h-3.5" /> Invite Agent
        </button>
      </div>

      <WhatsAppSubNav />

      <div className="flex items-center gap-2 border-b border-gray-200 pb-2">
        {[
          { id: 'users', label: 'Users & Agents', icon: UserCog },
          { id: 'roles', label: 'RBAC Permission Matrix', icon: ShieldCheck },
          { id: 'audit', label: 'Audit Logs (1-Year)', icon: Lock },
        ].map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setSubTab(t.id as any)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer ${subTab === t.id ? 'bg-gray-900 text-white' : 'bg-white border border-gray-200 text-gray-700'}`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {subTab === 'users' && (
        <div className="bg-white border border-gray-200 rounded-xl overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-gray-50 border-b text-gray-500">
              <tr>
                <th className="p-3">Agent</th>
                <th className="p-3">Role</th>
                <th className="p-3">Team</th>
                <th className="p-3">Presence</th>
                <th className="p-3">Capacity</th>
                <th className="p-3">2FA</th>
                <th className="p-3">Status</th>
                <th className="p-3">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {data?.team.map((a) => (
                <tr key={a.id}>
                  <td className="p-3">
                    <div className="font-bold text-gray-900">{a.name}</div>
                    <div className="text-[10px] text-gray-400">{a.email} · {a.languages.join(', ')}</div>
                  </td>
                  <td className="p-3 font-semibold">{a.role}</td>
                  <td className="p-3">{a.team}</td>
                  <td className="p-3">
                    <select
                      value={a.presence}
                      onChange={(e) => mutate({ action: 'update', resource: 'team', id: a.id, patch: { presence: e.target.value } })}
                      className="border rounded px-1.5 py-0.5 text-xs bg-white"
                    >
                      <option>Online</option><option>Busy</option><option>Away</option><option>Offline</option>
                    </select>
                  </td>
                  <td className="p-3 font-mono">{a.openChats}/{a.maxChats}</td>
                  <td className="p-3">{a.twoFaEnabled ? '✅ TOTP' : '⚠️ Off'}</td>
                  <td className="p-3"><span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 text-[10px] font-bold">{a.status}</span></td>
                  <td className="p-3">
                    <button
                      type="button"
                      onClick={() => {
                        if (a.role === 'Super Admin') return toast.error('Last Super Admin / Owner cannot be deleted or demoted');
                        mutate({ action: 'update', resource: 'team', id: a.id, patch: { status: a.status === 'Active' ? 'Suspended' : 'Active' } }, 'Agent status updated');
                      }}
                      className="px-2 py-1 rounded border text-[11px] font-semibold cursor-pointer"
                    >
                      {a.status === 'Active' ? 'Suspend' : 'Activate'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {subTab === 'roles' && (
        <div className="bg-white border border-gray-200 rounded-xl p-4 space-y-2.5 text-xs">
          <h3 className="text-sm font-bold text-gray-900">Role-Based Access Control (RBAC)</h3>
          {ROLES_MATRIX.map((r) => (
            <div key={r.role} className="p-3 rounded-lg border bg-gray-50 flex items-center justify-between">
              <span className="font-bold text-gray-900 w-36">{r.role}</span>
              <span className="text-gray-600 flex-1">{r.access}</span>
            </div>
          ))}
        </div>
      )}

      {subTab === 'audit' && (
        <div className="bg-white border border-gray-200 rounded-xl p-4 space-y-3 text-xs">
          <div className="flex justify-between items-center">
            <h3 className="text-sm font-bold text-gray-900">Immutable Security Audit Log</h3>
            <button type="button" onClick={exportAudit} className="px-3 py-1.5 rounded-lg border font-semibold flex items-center gap-1 cursor-pointer">
              <Download className="w-3.5 h-3.5" /> Export CSV
            </button>
          </div>
          <div className="space-y-1.5">
            {data?.auditLogs.map((l) => (
              <div key={l.id} className="p-2.5 rounded-lg border border-gray-100 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="font-mono font-bold text-emerald-700">{l.action}</span> · <strong>{l.actor}</strong> → {l.entity}
                  <div className="text-gray-500 text-[11px]">{l.details}</div>
                </div>
                <div className="text-[10px] text-gray-400">{l.ip} · {new Date(l.timestamp).toLocaleString('en-IN')}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {showInvite && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-md w-full p-4 space-y-3">
            <h3 className="text-sm font-bold">Invite Team Member</h3>
            <input value={invName} onChange={(e) => setInvName(e.target.value)} placeholder="Full Name" className="w-full border rounded-lg p-2 text-xs" />
            <input value={invEmail} onChange={(e) => setInvEmail(e.target.value)} placeholder="Email Address" className="w-full border rounded-lg p-2 text-xs" />
            <div className="grid grid-cols-2 gap-2">
              <select value={invRole} onChange={(e) => setInvRole(e.target.value as any)} className="border rounded-lg p-2 text-xs">
                {ROLES_MATRIX.map((r) => <option key={r.role} value={r.role}>{r.role}</option>)}
              </select>
              <input value={invTeam} onChange={(e) => setInvTeam(e.target.value)} placeholder="Team" className="border rounded-lg p-2 text-xs" />
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setShowInvite(false)} className="px-3 py-1.5 border rounded text-xs cursor-pointer">Cancel</button>
              <button
                type="button"
                onClick={async () => {
                  if (!invName.trim() || !invEmail.trim()) return;
                  await mutate({
                    action: 'create',
                    resource: 'team',
                    item: { name: invName, displayName: invName, email: invEmail, role: invRole, team: invTeam, status: 'Invited', presence: 'Offline', openChats: 0, maxChats: 10, languages: ['English'], skills: [], twoFaEnabled: false, lastLoginAt: new Date().toISOString() },
                  }, 'Invite sent (48h single-use link)');
                  setShowInvite(false);
                }}
                className="px-3 py-1.5 bg-emerald-600 text-white rounded text-xs font-bold cursor-pointer"
              >
                Send Invite
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
