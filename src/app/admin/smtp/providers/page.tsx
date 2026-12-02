'use client';

import { useEffect, useState } from 'react';
import { ApiService } from '@/lib/api-service';
import SmtpSubNav from '@/components/admin/smtp/SmtpSubNav';
import { toast } from 'sonner';
import { Plus, Play, Copy, Trash2, ShieldAlert, CheckCircle2 } from 'lucide-react';

const PRESETS: Record<string, { host: string; port: number; secure: boolean }> = {
  brevo: { host: 'smtp-relay.brevo.com', port: 587, secure: false },
  gmail: { host: 'smtp.gmail.com', port: 465, secure: true },
  google_workspace: { host: 'smtp.gmail.com', port: 587, secure: false },
  outlook: { host: 'smtp-mail.outlook.com', port: 587, secure: false },
  m365: { host: 'smtp.office365.com', port: 587, secure: false },
  zoho: { host: 'smtp.zoho.in', port: 465, secure: true },
  ses: { host: 'email-smtp.ap-south-1.amazonaws.com', port: 587, secure: false },
  sendgrid: { host: 'smtp.sendgrid.net', port: 587, secure: false },
  mailgun: { host: 'smtp.mailgun.org', port: 587, secure: false },
  postmark: { host: 'smtp.postmarkapp.com', port: 587, secure: false },
  custom: { host: '', port: 587, secure: false },
};

export default function SmtpProvidersPage() {
  const [providers, setProviders] = useState<any[]>([]);
  const [rules, setRules] = useState<any[]>([]);
  const [testEmail, setTestEmail] = useState('narmadanchalinnovative@gmail.com');

  const [form, setForm] = useState({
    name: '',
    preset: 'brevo',
    host: 'smtp-relay.brevo.com',
    port: 587,
    secure: false,
    username: '',
    password: '',
    fromName: 'Narmadanchal Smart Classes',
    fromEmail: 'narmadanchalinnovative@gmail.com',
    priority: 1,
    weight: 100,
    dailyLimit: 1000,
    isDefault: false,
    isBackup: false,
  });

  const [ruleForm, setRuleForm] = useState({
    name: '',
    strategy: 'domain',
    priority: 1,
    conditionField: 'domain',
    conditionValue: 'gmail.com',
    providerId: '',
    fallbackProviderId: '',
  });

  const load = async () => {
    const [pRes, rRes] = await Promise.all([
      ApiService.get('/admin/smtp-suite/providers'),
      ApiService.get('/admin/smtp-suite/routing'),
    ]);
    if (pRes?.providers) {
      setProviders(pRes.providers);
      if (!ruleForm.providerId && pRes.providers[0]) {
        setRuleForm((f) => ({ ...f, providerId: pRes.providers[0].id }));
      }
    }
    if (rRes?.rules) setRules(rRes.rules);
  };

  useEffect(() => {
    load();
  }, []);

  const handlePresetChange = (preset: string) => {
    const p = PRESETS[preset] || PRESETS.custom;
    setForm((f) => ({ ...f, preset, host: p.host, port: p.port, secure: p.secure }));
  };

  const handleCreateProvider = async () => {
    if (!form.name || !form.host) return toast.error('Name and Host required');
    const res = await ApiService.post('/admin/smtp-suite/providers', form);
    if (res?.success) {
      toast.success('SMTP Provider added!');
      setForm((f) => ({ ...f, name: '', password: '' }));
      load();
    } else {
      toast.error(res?.message || 'Failed');
    }
  };

  const handleTest = async (id: string) => {
    try {
      const res = await ApiService.post(`/admin/smtp-suite/providers/${id}/test`, { testEmail });
      if (res?.ok) toast.success(`Connected & Test Email Sent (${res.latencyMs}ms)`);
      else toast.error(res?.message || 'Test failed');
      load();
    } catch (e: any) {
      toast.error(e?.message || 'Connection test failed');
      load();
    }
  };

  const handleCreateRule = async () => {
    if (!ruleForm.name || !ruleForm.providerId) return toast.error('Rule name and provider required');
    const res = await ApiService.post('/admin/smtp-suite/routing', ruleForm);
    if (res?.success) {
      toast.success('Routing rule added');
      setRuleForm((f) => ({ ...f, name: '' }));
      load();
    }
  };

  return (
    <div className="space-y-5">
      <h1 className="text-xl font-bold text-gray-900">SMTP Providers, Smart Routing &amp; Failover</h1>
      <SmtpSubNav />

      {/* Add Provider Form */}
      <div className="bg-white border border-gray-200 rounded-xl p-4 space-y-3">
        <h2 className="text-sm font-bold text-gray-900">Add Unlimited SMTP Provider</h2>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3 text-xs">
          <input placeholder="Provider Name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="px-3 py-2 border rounded-lg" />
          <select value={form.preset} onChange={(e) => handlePresetChange(e.target.value)} className="px-3 py-2 border rounded-lg bg-white">
            {Object.keys(PRESETS).map((k) => (
              <option key={k} value={k}>{k.toUpperCase()}</option>
            ))}
          </select>
          <input placeholder="SMTP Host" value={form.host} onChange={(e) => setForm({ ...form, host: e.target.value })} className="px-3 py-2 border rounded-lg" />
          <input type="number" placeholder="Port" value={form.port} onChange={(e) => setForm({ ...form, port: Number(e.target.value), secure: Number(e.target.value) === 465 })} className="px-3 py-2 border rounded-lg" />
          <input placeholder="SMTP Username / Login" value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value })} className="px-3 py-2 border rounded-lg" />
          <input type="password" placeholder="Password / App Password / API Key" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} className="px-3 py-2 border rounded-lg" />
          <input placeholder="From Name" value={form.fromName} onChange={(e) => setForm({ ...form, fromName: e.target.value })} className="px-3 py-2 border rounded-lg" />
          <input placeholder="From Email" value={form.fromEmail} onChange={(e) => setForm({ ...form, fromEmail: e.target.value })} className="px-3 py-2 border rounded-lg" />
          <input type="number" placeholder="Priority (1=High)" value={form.priority} onChange={(e) => setForm({ ...form, priority: Number(e.target.value) })} className="px-3 py-2 border rounded-lg" />
          <input type="number" placeholder="Daily Limit" value={form.dailyLimit} onChange={(e) => setForm({ ...form, dailyLimit: Number(e.target.value) })} className="px-3 py-2 border rounded-lg" />
          <label className="flex items-center gap-2 font-semibold"><input type="checkbox" checked={form.isDefault} onChange={(e) => setForm({ ...form, isDefault: e.target.checked })} /> Primary Default</label>
          <label className="flex items-center gap-2 font-semibold"><input type="checkbox" checked={form.isBackup} onChange={(e) => setForm({ ...form, isBackup: e.target.checked })} /> Backup Failover</label>
        </div>
        <button type="button" onClick={handleCreateProvider} className="px-4 py-2 rounded-lg bg-blue-600 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer">
          <Plus className="w-4 h-4" /> Add SMTP Provider
        </button>
      </div>

      {/* Providers List */}
      <div className="bg-white border border-gray-200 rounded-xl p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-gray-900">Configured Providers ({providers.length})</h2>
          <input value={testEmail} onChange={(e) => setTestEmail(e.target.value)} placeholder="Test recipient email" className="px-3 py-1.5 text-xs border rounded-lg w-64" />
        </div>
        <div className="space-y-2">
          {providers.map((p) => (
            <div key={p.id} className="p-3 rounded-xl border border-gray-200 bg-gray-50 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div>
                <div className="font-bold text-gray-900 flex items-center gap-2">
                  <span>{p.name}</span>
                  <span className="px-1.5 py-0.5 rounded bg-slate-200 text-[10px] uppercase">{p.preset}</span>
                  {p.isDefault && <span className="px-1.5 py-0.5 rounded bg-blue-100 text-blue-700 text-[10px]">PRIMARY</span>}
                  {p.isBackup && <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-700 text-[10px]">BACKUP</span>}
                  {p.maintenanceMode && <span className="px-1.5 py-0.5 rounded bg-rose-100 text-rose-700 text-[10px]">MAINTENANCE</span>}
                </div>
                <div className="text-[11px] text-gray-500">
                  {p.host}:{p.port} • User: {p.username} • From: {p.fromEmail} • Sent: {p.sentToday}/{p.dailyLimit} • Priority: {p.priority}
                </div>
                {p.lastError && <div className="text-[11px] text-red-600 mt-0.5">{p.lastError}</div>}
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <button type="button" onClick={() => handleTest(p.id)} className="px-2.5 py-1 rounded bg-emerald-600 text-white font-bold flex items-center gap-1 cursor-pointer">
                  <Play className="w-3 h-3" /> Test
                </button>
                <button
                  type="button"
                  onClick={() => ApiService.put(`/admin/smtp-suite/providers/${p.id}`, { isEnabled: !p.isEnabled }).then(load)}
                  className={`px-2.5 py-1 rounded font-bold cursor-pointer ${p.isEnabled ? 'bg-blue-100 text-blue-700' : 'bg-gray-200 text-gray-600'}`}
                >
                  {p.isEnabled ? 'Enabled' : 'Disabled'}
                </button>
                <button
                  type="button"
                  onClick={() => ApiService.put(`/admin/smtp-suite/providers/${p.id}`, { maintenanceMode: !p.maintenanceMode }).then(load)}
                  className="px-2.5 py-1 rounded bg-amber-100 text-amber-800 font-bold cursor-pointer"
                  title="Maintenance Mode"
                >
                  <ShieldAlert className="w-3.5 h-3.5" />
                </button>
                <button type="button" onClick={() => ApiService.post(`/admin/smtp-suite/providers/${p.id}/duplicate`, {}).then(load)} className="p-1.5 rounded bg-gray-200 cursor-pointer" title="Duplicate">
                  <Copy className="w-3.5 h-3.5" />
                </button>
                <button type="button" onClick={() => ApiService.delete(`/admin/smtp-suite/providers/${p.id}`).then(load)} className="p-1.5 rounded bg-red-100 text-red-600 cursor-pointer" title="Delete">
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Smart Routing Rules */}
      <div className="bg-white border border-gray-200 rounded-xl p-4 space-y-3">
        <h2 className="text-sm font-bold text-gray-900">Smart Routing &amp; Automatic Failover Rules</h2>
        <div className="grid grid-cols-1 md:grid-cols-6 gap-2 text-xs">
          <input placeholder="Rule Name" value={ruleForm.name} onChange={(e) => setRuleForm({ ...ruleForm, name: e.target.value })} className="px-2.5 py-2 border rounded-lg" />
          <select value={ruleForm.strategy} onChange={(e) => setRuleForm({ ...ruleForm, strategy: e.target.value })} className="px-2.5 py-2 border rounded-lg bg-white">
            <option value="domain">Domain-Based</option>
            <option value="email_type">Email-Type Based</option>
            <option value="priority">Priority</option>
            <option value="round_robin">Round-Robin</option>
            <option value="weighted">Weighted</option>
            <option value="least_used">Least Used</option>
          </select>
          <input placeholder="Condition Value (e.g. gmail.com)" value={ruleForm.conditionValue} onChange={(e) => setRuleForm({ ...ruleForm, conditionValue: e.target.value })} className="px-2.5 py-2 border rounded-lg" />
          <select value={ruleForm.providerId} onChange={(e) => setRuleForm({ ...ruleForm, providerId: e.target.value })} className="px-2.5 py-2 border rounded-lg bg-white">
            <option value="">Primary Provider</option>
            {providers.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
          <select value={ruleForm.fallbackProviderId} onChange={(e) => setRuleForm({ ...ruleForm, fallbackProviderId: e.target.value })} className="px-2.5 py-2 border rounded-lg bg-white">
            <option value="">Fallback Backup (Optional)</option>
            {providers.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
          <button type="button" onClick={handleCreateRule} className="px-3 py-2 rounded-lg bg-indigo-600 text-white font-bold cursor-pointer">
            + Add Rule
          </button>
        </div>
        <div className="space-y-1.5">
          {rules.map((r) => (
            <div key={r.id} className="p-2.5 rounded-lg bg-gray-50 border flex items-center justify-between text-xs">
              <span><b>{r.name}</b> • {r.strategy} ({r.conditionField}={r.conditionValue}) • Matches: {r.matchCount}</span>
              <button type="button" onClick={() => ApiService.delete(`/admin/smtp-suite/routing/${r.id}`).then(load)} className="text-red-600 font-bold cursor-pointer">Delete</button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
