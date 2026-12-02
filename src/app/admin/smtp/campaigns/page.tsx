'use client';

import { useEffect, useState } from 'react';
import { ApiService } from '@/lib/api-service';
import SmtpSubNav from '@/components/admin/smtp/SmtpSubNav';
import { toast } from 'sonner';
import { Rocket, Plus, Trash2 } from 'lucide-react';

export default function SmtpCampaignsPage() {
  const [campaigns, setCampaigns] = useState<any[]>([]);
  const [form, setForm] = useState({
    name: '',
    subject: 'Important Class Update for {{name}}',
    htmlContent: '<h2>Hello {{name}},</h2><p>Join our upcoming live class in the app!</p>',
    segmentType: 'verified_email',
    speedPerMin: 60,
  });

  const load = async () => {
    const res = await ApiService.get('/admin/smtp-suite/campaigns');
    if (res?.campaigns) setCampaigns(res.campaigns);
  };

  useEffect(() => {
    load();
  }, []);

  const createCampaign = async () => {
    if (!form.name || !form.subject) return toast.error('Campaign name & subject required');
    const res = await ApiService.post('/admin/smtp-suite/campaigns', form);
    if (res?.success) {
      toast.success('Campaign created');
      setForm((f) => ({ ...f, name: '' }));
      load();
    }
  };

  const launchCampaign = async (id: string) => {
    const res = await ApiService.post(`/admin/smtp-suite/campaigns/${id}/launch`, {});
    if (res?.success) {
      toast.success(`Campaign launched! Queued ${res.queued} student emails.`);
      load();
    } else toast.error(res?.message || 'Launch failed');
  };

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-bold text-gray-900">Email Campaigns &amp; Audience Segmentation</h1>
      <SmtpSubNav />

      <div className="bg-white border border-gray-200 rounded-xl p-4 space-y-3 text-xs">
        <h2 className="text-sm font-bold text-gray-900">Create Campaign</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
          <input placeholder="Campaign Name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="px-3 py-2 border rounded-lg" />
          <input placeholder="Subject (supports {{name}})" value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} className="px-3 py-2 border rounded-lg" />
          <select value={form.segmentType} onChange={(e) => setForm({ ...form, segmentType: e.target.value })} className="px-3 py-2 border rounded-lg bg-white">
            <option value="verified_email">All Students with Email</option>
            <option value="all_students">All Students</option>
          </select>
        </div>
        <textarea rows={4} value={form.htmlContent} onChange={(e) => setForm({ ...form, htmlContent: e.target.value })} className="w-full px-3 py-2 border rounded-lg font-mono" />
        <button type="button" onClick={createCampaign} className="px-4 py-2 rounded-lg bg-blue-600 text-white font-bold flex items-center gap-1.5 cursor-pointer">
          <Plus className="w-3.5 h-3.5" /> Create Campaign
        </button>
      </div>

      <div className="bg-white border border-gray-200 rounded-xl p-4 space-y-2.5 text-xs">
        <h2 className="text-sm font-bold text-gray-900">Campaigns ({campaigns.length})</h2>
        {campaigns.map((c) => (
          <div key={c.id} className="p-3 rounded-lg bg-gray-50 border flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="font-bold text-sm text-gray-900">{c.name} <span className="text-[10px] px-2 py-0.5 rounded bg-slate-200 uppercase ml-1">{c.status}</span></div>
              <div className="text-gray-500">{c.subject} • Recipients: {c.totalRecipients} • Segment: {c.segmentType}</div>
            </div>
            <div className="flex gap-1.5">
              <button type="button" onClick={() => launchCampaign(c.id)} className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-bold flex items-center gap-1 cursor-pointer">
                <Rocket className="w-3.5 h-3.5" /> Launch Now
              </button>
              <button type="button" onClick={() => ApiService.delete(`/admin/smtp-suite/campaigns/${c.id}`).then(load)} className="p-1.5 rounded-lg bg-red-100 text-red-600 cursor-pointer"><Trash2 className="w-3.5 h-3.5" /></button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
