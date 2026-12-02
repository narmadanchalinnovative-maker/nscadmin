'use client';

import { useEffect, useState } from 'react';
import { ApiService } from '@/lib/api-service';
import SmtpSubNav from '@/components/admin/smtp/SmtpSubNav';
import { toast } from 'sonner';
import { KeyRound, Webhook, ShieldCheck, Download, Save } from 'lucide-react';

export default function SmtpDeveloperSecurityPage() {
  const [data, setData] = useState<any>({ webhooks: [], apiKeys: [], auditLogs: [], globalSettings: {} });
  const [keyName, setKeyName] = useState('');
  const [newPlainKey, setNewPlainKey] = useState('');
  const [hookName, setHookName] = useState('');
  const [hookUrl, setHookUrl] = useState('');

  const load = async () => {
    const res = await ApiService.get('/admin/smtp-suite/developer');
    if (res?.success) setData(res);
  };

  useEffect(() => {
    load();
  }, []);

  const g = data.globalSettings || {};

  return (
    <div className="space-y-5">
      <h1 className="text-xl font-bold text-gray-900">Developer API Keys, Webhooks, Security Audit &amp; Global Settings</h1>
      <SmtpSubNav />

      {/* API Keys */}
      <div className="bg-white border border-gray-200 rounded-xl p-4 space-y-3 text-xs">
        <h2 className="text-sm font-bold text-gray-900 flex items-center gap-1.5"><KeyRound className="w-4 h-4 text-blue-600" /> REST API Keys (<code className="font-mono">POST /api/smtp/v1/email/send</code>)</h2>
        <div className="flex gap-2">
          <input placeholder="Key Name (e.g. Mobile App Backend)" value={keyName} onChange={(e) => setKeyName(e.target.value)} className="flex-1 px-3 py-2 border rounded-lg" />
          <button
            type="button"
            onClick={async () => {
              const res = await ApiService.post('/admin/smtp-suite/api-keys', { name: keyName || 'API Key' });
              if (res?.success) {
                setNewPlainKey(res.plainKey);
                setKeyName('');
                toast.success('API Key generated! Copy it now.');
                load();
              }
            }}
            className="px-4 py-2 rounded-lg bg-blue-600 text-white font-bold cursor-pointer"
          >
            + Generate API Key
          </button>
        </div>
        {newPlainKey && (
          <div className="p-2.5 rounded-lg bg-emerald-50 border border-emerald-200 font-mono text-emerald-900">
            Copy API Key now (shown once): <b>{newPlainKey}</b>
          </div>
        )}
        {data.apiKeys.map((k: any) => (
          <div key={k.id} className="p-2.5 rounded-lg bg-gray-50 border flex items-center justify-between">
            <span><b>{k.name}</b> • {k.keyPrefix}... • Rate Limit: {k.rateLimitPerMin}/min</span>
            <button type="button" onClick={() => ApiService.delete(`/admin/smtp-suite/api-keys/${k.id}`).then(load)} className="text-red-600 font-bold cursor-pointer">Revoke</button>
          </div>
        ))}
      </div>

      {/* Webhooks */}
      <div className="bg-white border border-gray-200 rounded-xl p-4 space-y-3 text-xs">
        <h2 className="text-sm font-bold text-gray-900 flex items-center gap-1.5"><Webhook className="w-4 h-4 text-indigo-600" /> Outgoing Webhooks (HMAC-SHA256 Signed)</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
          <input placeholder="Webhook Name" value={hookName} onChange={(e) => setHookName(e.target.value)} className="px-3 py-2 border rounded-lg" />
          <input placeholder="https://your-server.com/webhook" value={hookUrl} onChange={(e) => setHookUrl(e.target.value)} className="px-3 py-2 border rounded-lg" />
          <button
            type="button"
            onClick={async () => {
              if (!hookName || !hookUrl) return;
              await ApiService.post('/admin/smtp-suite/webhooks', { name: hookName, url: hookUrl, events: ['*'] });
              setHookName(''); setHookUrl('');
              toast.success('Webhook added');
              load();
            }}
            className="px-4 py-2 rounded-lg bg-indigo-600 text-white font-bold cursor-pointer"
          >
            + Add Webhook
          </button>
        </div>
        {data.webhooks.map((w: any) => (
          <div key={w.id} className="p-2.5 rounded-lg bg-gray-50 border flex items-center justify-between">
            <span><b>{w.name}</b> • {w.url} • Last Status: {w.lastStatusCode || '-'}</span>
            <button type="button" onClick={() => ApiService.delete(`/admin/smtp-suite/webhooks/${w.id}`).then(load)} className="text-red-600 font-bold cursor-pointer">Delete</button>
          </div>
        ))}
      </div>

      {/* Global Settings & Backup */}
      <div className="bg-white border border-gray-200 rounded-xl p-4 space-y-3 text-xs">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold text-gray-900">Global System Controls &amp; Backup</h2>
          <button
            type="button"
            onClick={async () => {
              const res = await ApiService.get('/admin/smtp-suite/backup');
              const blob = new Blob([JSON.stringify(res.backup, null, 2)], { type: 'application/json' });
              const a = document.createElement('a');
              a.href = URL.createObjectURL(blob);
              a.download = `smtp-backup-${Date.now()}.json`;
              a.click();
            }}
            className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-bold flex items-center gap-1 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" /> Export Backup JSON
          </button>
        </div>
        <div className="flex flex-wrap gap-4">
          <label className="flex items-center gap-2 font-bold">
            <input type="checkbox" checked={g.globalEnabled ?? true} onChange={(e) => setData((d: any) => ({ ...d, globalSettings: { ...d.globalSettings, globalEnabled: e.target.checked } }))} />
            Global Email Sending Enabled
          </label>
          <label className="flex items-center gap-2 font-bold text-red-700">
            <input type="checkbox" checked={g.emergencyShutdown ?? false} onChange={(e) => setData((d: any) => ({ ...d, globalSettings: { ...d.globalSettings, emergencyShutdown: e.target.checked } }))} />
            Emergency Shutdown Kill Switch
          </label>
        </div>
        <button
          type="button"
          onClick={() => ApiService.put('/admin/smtp-suite/settings', data.globalSettings).then(() => toast.success('Global settings saved'))}
          className="px-4 py-2 rounded-lg bg-blue-600 text-white font-bold flex items-center gap-1.5 cursor-pointer"
        >
          <Save className="w-3.5 h-3.5" /> Save Global Settings
        </button>
      </div>

      {/* Security Audit Logs */}
      <div className="bg-white border border-gray-200 rounded-xl p-4 space-y-2 text-xs">
        <h2 className="text-sm font-bold text-gray-900 flex items-center gap-1.5"><ShieldCheck className="w-4 h-4 text-emerald-600" /> Immutable Security Audit Logs</h2>
        {data.auditLogs.map((a: any) => (
          <div key={a.id} className="p-2 rounded bg-gray-50 border flex items-center justify-between">
            <span><b>{a.action}</b> on {a.resourceType} by {a.actorEmail}</span>
            <span className="text-gray-500">{new Date(a.createdAt).toLocaleString()}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
