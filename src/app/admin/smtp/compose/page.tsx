'use client';

import { useEffect, useState } from 'react';
import { ApiService } from '@/lib/api-service';
import SmtpSubNav from '@/components/admin/smtp/SmtpSubNav';
import { toast } from 'sonner';
import { Send, RefreshCw, Download, RotateCcw, Smartphone, Monitor } from 'lucide-react';

export default function SmtpComposeQueuePage() {
  const [tab, setTab] = useState<'compose' | 'bulk' | 'queue' | 'logs'>('compose');
  const [providers, setProviders] = useState<any[]>([]);
  const [templates, setTemplates] = useState<any[]>([]);
  const [jobs, setJobs] = useState<any[]>([]);
  const [worker, setWorker] = useState<any>({});
  const [logs, setLogs] = useState<any[]>([]);
  const [previewMode, setPreviewMode] = useState<'desktop' | 'mobile'>('desktop');
  const [sending, setSending] = useState(false);

  const [form, setForm] = useState({
    to: '',
    cc: '',
    bcc: '',
    replyTo: 'narmadanchalinnovative@gmail.com',
    subject: '',
    html: '<div style="font-family:Inter,Arial,sans-serif;padding:20px;"><h2>Hello {{name}},</h2><p>Welcome to Narmadanchal Smart Classes.</p></div>',
    templateId: '',
    providerId: '',
    mode: 'now',
    scheduledAt: '',
    variablesJson: '{"name":"Student"}',
  });

  const [bulkRecipients, setBulkRecipients] = useState('');

  const loadAll = async () => {
    const [p, t, q, l] = await Promise.all([
      ApiService.get('/admin/smtp-suite/providers'),
      ApiService.get('/admin/smtp-suite/templates'),
      ApiService.get('/admin/smtp-suite/queue'),
      ApiService.get('/admin/smtp-suite/logs'),
    ]);
    if (p?.providers) setProviders(p.providers);
    if (t?.templates) setTemplates(t.templates);
    if (q?.jobs) {
      setJobs(q.jobs);
      setWorker(q.worker || {});
    }
    if (l?.logs) setLogs(l.logs);
  };

  useEffect(() => {
    loadAll();
  }, []);

  const handleSend = async () => {
    if (!form.to || !form.subject) return toast.error('Recipient and Subject are required');
    setSending(true);
    try {
      let vars = {};
      try { vars = JSON.parse(form.variablesJson || '{}'); } catch {}
      const res = await ApiService.post('/admin/smtp-suite/send', { ...form, variables: vars });
      if (res?.success) {
        toast.success(res.queued ? 'Queued for delivery!' : 'Email delivered!');
        loadAll();
      } else {
        toast.error(res?.message || 'Send failed');
      }
    } catch (e: any) {
      toast.error(e?.message || 'Send failed');
    } finally {
      setSending(false);
    }
  };

  const handleBulkSend = async () => {
    if (!bulkRecipients.trim() || !form.subject) return toast.error('Recipients and Subject required');
    setSending(true);
    try {
      const res = await ApiService.post('/admin/smtp-suite/send/bulk', {
        recipients: bulkRecipients,
        subject: form.subject,
        html: form.html,
        templateId: form.templateId || undefined,
        providerId: form.providerId || undefined,
        scheduledAt: form.scheduledAt || undefined,
      });
      if (res?.success) {
        toast.success(`Queued ${res.queuedCount} emails!`);
        setBulkRecipients('');
        loadAll();
      }
    } finally {
      setSending(false);
    }
  };

  const controlWorker = async (action: string) => {
    const res = await ApiService.post('/admin/smtp-suite/worker/control', { action });
    if (res?.worker) setWorker(res.worker);
    toast.success(`Worker: ${action}`);
    loadAll();
  };

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-bold text-gray-900">Compose, Bulk Send, Queue Worker &amp; Delivery Logs</h1>
      <SmtpSubNav />

      <div className="flex flex-wrap gap-2">
        {(['compose', 'bulk', 'queue', 'logs'] as const).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setTab(t)}
            className={`px-3.5 py-2 rounded-lg text-xs font-bold uppercase cursor-pointer ${
              tab === t ? 'bg-slate-900 text-white' : 'bg-white border border-gray-200 text-gray-700'
            }`}
          >
            {t === 'compose' ? 'Single Compose' : t === 'bulk' ? 'Bulk Send' : t === 'queue' ? `Queue & Worker (${jobs.length})` : `Delivery Logs (${logs.length})`}
          </button>
        ))}
      </div>

      {(tab === 'compose' || tab === 'bulk') && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="bg-white border border-gray-200 rounded-xl p-4 space-y-3 text-xs">
            {tab === 'compose' ? (
              <input placeholder="To Email *" value={form.to} onChange={(e) => setForm({ ...form, to: e.target.value })} className="w-full px-3 py-2 border rounded-lg" />
            ) : (
              <textarea rows={3} placeholder="Bulk Recipients (comma or newline separated)" value={bulkRecipients} onChange={(e) => setBulkRecipients(e.target.value)} className="w-full px-3 py-2 border rounded-lg" />
            )}
            <div className="grid grid-cols-3 gap-2">
              <input placeholder="CC" value={form.cc} onChange={(e) => setForm({ ...form, cc: e.target.value })} className="px-2.5 py-2 border rounded-lg" />
              <input placeholder="BCC" value={form.bcc} onChange={(e) => setForm({ ...form, bcc: e.target.value })} className="px-2.5 py-2 border rounded-lg" />
              <input placeholder="Reply-To" value={form.replyTo} onChange={(e) => setForm({ ...form, replyTo: e.target.value })} className="px-2.5 py-2 border rounded-lg" />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <select
                value={form.templateId}
                onChange={(e) => {
                  const tid = e.target.value;
                  const tpl = templates.find((x) => x.id === tid);
                  setForm((f) => ({
                    ...f,
                    templateId: tid,
                    ...(tpl ? { subject: tpl.subject, html: tpl.htmlContent } : {}),
                  }));
                }}
                className="px-2.5 py-2 border rounded-lg bg-white"
              >
                <option value="">-- Optional Template --</option>
                {templates.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
              </select>
              <select value={form.providerId} onChange={(e) => setForm({ ...form, providerId: e.target.value })} className="px-2.5 py-2 border rounded-lg bg-white">
                <option value="">Auto Smart Routing</option>
                {providers.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            </div>
            <input placeholder="Subject *" value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} className="w-full px-3 py-2 border rounded-lg font-semibold" />
            <textarea rows={7} placeholder="HTML Body" value={form.html} onChange={(e) => setForm({ ...form, html: e.target.value })} className="w-full px-3 py-2 border rounded-lg font-mono" />
            <div className="grid grid-cols-2 gap-2">
              <input placeholder='Variables JSON e.g. {"name":"Adarsh"}' value={form.variablesJson} onChange={(e) => setForm({ ...form, variablesJson: e.target.value })} className="px-2.5 py-2 border rounded-lg font-mono" />
              <input type="datetime-local" value={form.scheduledAt} onChange={(e) => setForm({ ...form, scheduledAt: e.target.value })} className="px-2.5 py-2 border rounded-lg" />
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={sending}
                onClick={tab === 'compose' ? handleSend : handleBulkSend}
                className="px-4 py-2 rounded-lg bg-blue-600 text-white font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <Send className="w-3.5 h-3.5" />
                <span>{sending ? 'Sending...' : tab === 'compose' ? 'Send Email Now' : 'Queue Bulk Send'}</span>
              </button>
              {tab === 'compose' && (
                <button
                  type="button"
                  disabled={sending}
                  onClick={() => { setForm((f) => ({ ...f, mode: 'queue' })); handleSend(); }}
                  className="px-4 py-2 rounded-lg bg-slate-800 text-white font-bold cursor-pointer"
                >
                  Enqueue Job
                </button>
              )}
            </div>
          </div>

          <div className="bg-white border border-gray-200 rounded-xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-gray-800">Live Email Preview</span>
              <div className="flex gap-1">
                <button type="button" onClick={() => setPreviewMode('desktop')} className={`p-1.5 rounded ${previewMode === 'desktop' ? 'bg-blue-100 text-blue-700' : 'bg-gray-100'}`}><Monitor className="w-4 h-4" /></button>
                <button type="button" onClick={() => setPreviewMode('mobile')} className={`p-1.5 rounded ${previewMode === 'mobile' ? 'bg-blue-100 text-blue-700' : 'bg-gray-100'}`}><Smartphone className="w-4 h-4" /></button>
              </div>
            </div>
            <div className={`border rounded-xl bg-gray-50 p-3 mx-auto overflow-auto min-h-[300px] ${previewMode === 'mobile' ? 'max-w-[340px]' : 'w-full'}`}>
              <div className="text-xs font-bold text-gray-800 pb-2 mb-2 border-b">Subject: {form.subject || '(No Subject)'}</div>
              <div dangerouslySetInnerHTML={{ __html: form.html }} />
            </div>
          </div>
        </div>
      )}

      {tab === 'queue' && (
        <div className="bg-white border border-gray-200 rounded-xl p-4 space-y-3 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b">
            <div>
              <b>Worker:</b> {worker.paused ? 'PAUSED' : worker.running ? 'RUNNING' : 'STOPPED'} • Processed: {worker.processedCount ?? 0} • Failed: {worker.failedCount ?? 0}
            </div>
            <div className="flex flex-wrap gap-1.5">
              <button type="button" onClick={() => controlWorker(worker.paused ? 'resume' : 'pause')} className="px-2.5 py-1 rounded bg-amber-100 text-amber-800 font-bold cursor-pointer">{worker.paused ? 'Resume' : 'Pause'}</button>
              <button type="button" onClick={() => controlWorker('restart')} className="px-2.5 py-1 rounded bg-blue-100 text-blue-800 font-bold cursor-pointer">Restart</button>
              <button type="button" onClick={() => controlWorker('cleanup')} className="px-2.5 py-1 rounded bg-gray-100 text-gray-800 font-bold cursor-pointer">Cleanup Completed</button>
              <button type="button" onClick={loadAll} className="p-1.5 rounded bg-gray-100 cursor-pointer"><RefreshCw className="w-3.5 h-3.5" /></button>
            </div>
          </div>
          {jobs.map((j) => (
            <div key={j.id} className="p-2.5 rounded-lg bg-gray-50 border flex items-center justify-between">
              <div>
                <b>{j.toEmail}</b> — {j.subject} <span className="text-gray-500">({j.status} • attempts {j.attempts}/{j.maxAttempts})</span>
                {j.lastError && <div className="text-red-600">{j.lastError}</div>}
              </div>
              <div className="flex gap-1.5">
                <button type="button" onClick={() => ApiService.post(`/admin/smtp-suite/queue/${j.id}/retry`, {}).then(loadAll)} className="px-2 py-1 rounded bg-blue-600 text-white font-bold cursor-pointer">Retry</button>
                <button type="button" onClick={() => ApiService.post(`/admin/smtp-suite/queue/${j.id}/cancel`, {}).then(loadAll)} className="px-2 py-1 rounded bg-red-100 text-red-700 font-bold cursor-pointer">Cancel</button>
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === 'logs' && (
        <div className="bg-white border border-gray-200 rounded-xl p-4 space-y-3 text-xs">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-gray-900">Email Delivery &amp; Tracking History</h3>
            <a href="/external-api/admin/smtp-suite/logs/export/csv" target="_blank" rel="noreferrer" className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-bold flex items-center gap-1">
              <Download className="w-3.5 h-3.5" /> Export CSV
            </a>
          </div>
          {logs.map((l) => (
            <div key={l.id} className="p-2.5 rounded-lg bg-gray-50 border flex flex-wrap items-center justify-between gap-2">
              <div>
                <b>{l.toEmail}</b> — {l.subject}
                <div className="text-[11px] text-gray-500">
                  {l.providerName} • Code: {l.smtpCode || '-'} • Opens: {l.openCount} • Clicks: {l.clickCount} • {l.latencyMs || 0}ms
                </div>
                {l.errorMessage && <div className="text-red-600 text-[11px]">{l.errorMessage}</div>}
              </div>
              <div className="flex items-center gap-2">
                <span className="px-2 py-0.5 rounded bg-slate-200 font-bold uppercase text-[10px]">{l.status}</span>
                <button type="button" onClick={() => ApiService.post(`/admin/smtp-suite/logs/${l.id}/resend`, {}).then(() => { toast.success('Resent!'); loadAll(); })} className="px-2 py-1 rounded bg-blue-100 text-blue-700 font-bold flex items-center gap-1 cursor-pointer">
                  <RotateCcw className="w-3 h-3" /> Resend
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
