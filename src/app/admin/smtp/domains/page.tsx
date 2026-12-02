'use client';

import { useEffect, useState } from 'react';
import { ApiService } from '@/lib/api-service';
import SmtpSubNav from '@/components/admin/smtp/SmtpSubNav';
import { toast } from 'sonner';
import { RefreshCw, Trash2 } from 'lucide-react';

export default function SmtpDomainsSuppressionPage() {
  const [domains, setDomains] = useState<any[]>([]);
  const [suppressions, setSuppressions] = useState<any[]>([]);
  const [domainInput, setDomainInput] = useState('');
  const [dkimSelector, setDkimSelector] = useState('default');
  const [suppEmail, setSuppEmail] = useState('');
  const [suppReason, setSuppReason] = useState('manual');

  const load = async () => {
    const [d, s] = await Promise.all([
      ApiService.get('/admin/smtp-suite/domains'),
      ApiService.get('/admin/smtp-suite/suppressions'),
    ]);
    if (d?.domains) setDomains(d.domains);
    if (s?.list) setSuppressions(s.list);
  };

  useEffect(() => {
    load();
  }, []);

  return (
    <div className="space-y-5">
      <h1 className="text-xl font-bold text-gray-900">Sending Domains (SPF / DKIM / DMARC / MX) &amp; Suppression</h1>
      <SmtpSubNav />

      {/* Sending Domains */}
      <div className="bg-white border border-gray-200 rounded-xl p-4 space-y-3 text-xs">
        <h2 className="text-sm font-bold text-gray-900">Sending Domains &amp; Live DNS Verification</h2>
        <div className="flex flex-wrap gap-2">
          <input placeholder="e.g. narmadanchal.in" value={domainInput} onChange={(e) => setDomainInput(e.target.value)} className="px-3 py-2 border rounded-lg flex-1 min-w-[200px]" />
          <input placeholder="DKIM Selector (default)" value={dkimSelector} onChange={(e) => setDkimSelector(e.target.value)} className="px-3 py-2 border rounded-lg w-44" />
          <button
            type="button"
            onClick={async () => {
              if (!domainInput.trim()) return;
              const res = await ApiService.post('/admin/smtp-suite/domains', { domain: domainInput.trim(), dkimSelector });
              if (res?.success) {
                toast.success('Domain added & DNS checked');
                setDomainInput('');
                load();
              } else toast.error(res?.message || 'Failed');
            }}
            className="px-4 py-2 rounded-lg bg-blue-600 text-white font-bold cursor-pointer"
          >
            + Add &amp; Verify DNS
          </button>
        </div>

        {domains.map((d) => (
          <div key={d.id} className="p-3 rounded-lg bg-gray-50 border flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="font-bold text-sm text-gray-900">{d.domain}</div>
              <div className="flex flex-wrap gap-2 mt-1">
                {(['spfValid', 'dkimValid', 'dmarcValid', 'mxValid'] as const).map((k) => (
                  <span key={k} className={`px-2 py-0.5 rounded font-bold text-[10px] ${d[k] ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700'}`}>
                    {k.replace('Valid', '').toUpperCase()}: {d[k] ? 'PASS' : 'MISSING'}
                  </span>
                ))}
              </div>
            </div>
            <div className="flex gap-1.5">
              <button type="button" onClick={() => ApiService.post(`/admin/smtp-suite/domains/${d.id}/verify`, {}).then(() => { toast.success('DNS re-checked'); load(); })} className="px-2.5 py-1.5 rounded bg-blue-100 text-blue-700 font-bold flex items-center gap-1 cursor-pointer">
                <RefreshCw className="w-3 h-3" /> Recheck DNS
              </button>
              <button type="button" onClick={() => ApiService.delete(`/admin/smtp-suite/domains/${d.id}`).then(load)} className="p-1.5 rounded bg-red-100 text-red-600 cursor-pointer"><Trash2 className="w-3.5 h-3.5" /></button>
            </div>
          </div>
        ))}
      </div>

      {/* Bounce & Suppression List */}
      <div className="bg-white border border-gray-200 rounded-xl p-4 space-y-3 text-xs">
        <h2 className="text-sm font-bold text-gray-900">Bounce &amp; Suppression List ({suppressions.length})</h2>
        <div className="flex flex-wrap gap-2">
          <input placeholder="Email to suppress" value={suppEmail} onChange={(e) => setSuppEmail(e.target.value)} className="px-3 py-2 border rounded-lg flex-1 min-w-[220px]" />
          <select value={suppReason} onChange={(e) => setSuppReason(e.target.value)} className="px-3 py-2 border rounded-lg bg-white">
            <option value="manual">Manual</option>
            <option value="hard_bounce">Hard Bounce</option>
            <option value="soft_bounce">Soft Bounce</option>
            <option value="spam_complaint">Spam Complaint</option>
            <option value="unsubscribe">Unsubscribe</option>
          </select>
          <button
            type="button"
            onClick={async () => {
              if (!suppEmail.trim()) return;
              const res = await ApiService.post('/admin/smtp-suite/suppressions', { email: suppEmail.trim(), reason: suppReason });
              if (res?.success) {
                toast.success('Added to suppression list');
                setSuppEmail('');
                load();
              } else toast.error(res?.message || 'Failed');
            }}
            className="px-4 py-2 rounded-lg bg-rose-600 text-white font-bold cursor-pointer"
          >
            + Suppress Email
          </button>
        </div>
        {suppressions.map((s) => (
          <div key={s.id} className="p-2.5 rounded-lg bg-gray-50 border flex items-center justify-between">
            <span><b>{s.email}</b> • {s.reason} ({s.scope})</span>
            <button type="button" onClick={() => ApiService.delete(`/admin/smtp-suite/suppressions/${s.id}`).then(load)} className="text-red-600 font-bold cursor-pointer">Release</button>
          </div>
        ))}
      </div>
    </div>
  );
}
