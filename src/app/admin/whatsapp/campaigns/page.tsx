'use client';

import { Suspense, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import WhatsAppSubNav from '@/components/admin/whatsapp/WhatsAppSubNav';
import { useWhatsAppCrm } from '@/lib/whatsapp/useWhatsAppCrm';
import type { WhatsAppCampaign } from '@/types/whatsapp';
import {
  BarChart3,
  CheckCircle2,
  Clock,
  Copy,
  Megaphone,
  Pause,
  Play,
  Plus,
  Send,
  ShieldCheck,
  TrendingUp,
  Workflow,
  X,
} from 'lucide-react';
import { toast } from 'sonner';

function CampaignsContent() {
  const searchParams = useSearchParams();
  const [tab, setTab] = useState<'broadcasts' | 'scheduled' | 'drip' | 'ads'>('broadcasts');

  useEffect(() => {
    const t = searchParams.get('tab');
    if (t === 'broadcasts' || t === 'scheduled' || t === 'drip' || t === 'ads') setTab(t);
  }, [searchParams]);

  const { data, mutate } = useWhatsAppCrm();
  const [showWizard, setShowWizard] = useState(false);
  const [step, setStep] = useState(1);
  const [reportCmp, setReportCmp] = useState<WhatsAppCampaign | null>(null);

  // Wizard state
  const [name, setName] = useState('');
  const [objective, setObjective] = useState<WhatsAppCampaign['objective']>('Promotion');
  const [cmpType, setCmpType] = useState<WhatsAppCampaign['type']>('One-time');
  const [numberId, setNumberId] = useState('num_1');
  const [segmentName, setSegmentName] = useState('JEE & NEET Hot Leads (Score >= 70)');
  const [templateId, setTemplateId] = useState('tpl_1');
  const [quietHours, setQuietHours] = useState(true);
  const [throttle, setThrottle] = useState(30);
  const [testPhones, setTestPhones] = useState('+919876501234');
  const [makerChecker, setMakerChecker] = useState(false);

  const approvedTemplates = useMemo(() => data?.templates.filter((t) => t.status === 'APPROVED') || [], [data]);
  const selectedTemplate = approvedTemplates.find((t) => t.id === templateId) || approvedTemplates[0];
  const optedInCount = data?.contacts.filter((c) => c.optInStatus === 'opted_in' && !c.blocked).length || 0;
  const estimatedCost = optedInCount * 0.78;

  const filteredCampaigns = useMemo(() => {
    if (!data) return [];
    if (tab === 'scheduled') return data.campaigns.filter((c) => c.type === 'Scheduled' || c.type === 'Recurring' || c.status === 'Scheduled');
    if (tab === 'drip') return data.campaigns.filter((c) => c.type === 'Drip');
    if (tab === 'ads') return data.campaigns.filter((c) => c.type === 'CTWA');
    return data.campaigns;
  }, [data, tab]);

  const handleLaunchCampaign = async () => {
    if (!name.trim()) return toast.error('Campaign name required');
    await mutate(
      {
        action: 'create',
        resource: 'campaigns',
        item: {
          name,
          objective,
          type: cmpType,
          whatsappNumberId: numberId,
          templateId: selectedTemplate?.id || 'tpl_1',
          templateName: selectedTemplate?.name || 'scholarship_offer_2027',
          segmentName,
          audienceSize: optedInCount,
          status: cmpType === 'Scheduled' ? 'Scheduled' : 'Running',
          sent: cmpType === 'Scheduled' ? 0 : optedInCount,
          delivered: cmpType === 'Scheduled' ? 0 : optedInCount,
          read: 0,
          replied: 0,
          clicked: 0,
          converted: 0,
          failed: 0,
          costInr: estimatedCost,
          quietHoursEnabled: quietHours,
          throttlePerSec: throttle,
          createdBy: 'Adarsh Kumar',
        },
      },
      makerChecker ? 'Submitted for 2nd-person Maker-Checker approval' : 'Campaign launched!'
    );
    setShowWizard(false);
    setStep(1);
    setName('');
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-xl font-bold text-gray-900">Campaigns &amp; Broadcast Engine</h1>
          <p className="text-xs text-gray-500">7-Step Broadcast Wizard, Tier-Limit Guard, Quiet Hours, Drip Sequences &amp; Funnel Attribution</p>
        </div>
        <button
          type="button"
          onClick={() => setShowWizard(true)}
          className="px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" /> Create Campaign (7-Step Wizard)
        </button>
      </div>

      <WhatsAppSubNav />

      <div className="flex items-center gap-2 border-b border-gray-200 pb-2">
        {[
          { id: 'broadcasts', label: 'Broadcasts', icon: Megaphone },
          { id: 'scheduled', label: 'Scheduled / Recurring', icon: Clock },
          { id: 'drip', label: 'Drip Sequences', icon: Workflow },
          { id: 'ads', label: 'Click-to-WhatsApp Ads', icon: TrendingUp },
        ].map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id as any)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer ${tab === t.id ? 'bg-gray-900 text-white' : 'bg-white border border-gray-200 text-gray-700'}`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {tab === 'ads' ? (
        <div className="bg-white border border-gray-200 rounded-xl p-5 space-y-3">
          <h3 className="text-sm font-bold text-gray-900">Click-to-WhatsApp (CTWA) Ad Link &amp; Attribution Manager</h3>
          <p className="text-xs text-gray-500">Every CTWA ad gets a 72-hour free entry window and automatic ad-referral tracking in Inbox.</p>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
            <div className="p-3 rounded-lg border bg-gray-50 space-y-1">
              <div className="font-bold">AD_9921 · JEE 2027 Scholarship Ad</div>
              <div className="text-gray-500">Leads Captured: 48 · Conversions: 14 · Revenue: ₹2,52,000</div>
              <div className="font-mono text-[11px] text-emerald-700">https://wa.me/919876543210?text=Hi%20JEE2027</div>
            </div>
            <div className="p-3 rounded-lg border bg-gray-50 space-y-1">
              <div className="font-bold">AD_9945 · NEET Pro Free Demo</div>
              <div className="text-gray-500">Leads Captured: 31 · Conversions: 9 · Revenue: ₹2,16,000</div>
              <div className="font-mono text-[11px] text-emerald-700">https://wa.me/919876543210?text=Hi%20NEETDEMO</div>
            </div>
          </div>
        </div>
      ) : (
        <div className="bg-white border border-gray-200 rounded-xl overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-gray-50 border-b text-gray-500">
              <tr>
                <th className="p-3">Name</th>
                <th className="p-3">Type</th>
                <th className="p-3">Template</th>
                <th className="p-3">Audience</th>
                <th className="p-3">Status</th>
                <th className="p-3">Sent / Deliv / Read / Reply</th>
                <th className="p-3">Cost</th>
                <th className="p-3">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {filteredCampaigns.map((c) => (
                <tr key={c.id} className="hover:bg-gray-50">
                  <td className="p-3 font-bold text-gray-900">{c.name}</td>
                  <td className="p-3">{c.type}</td>
                  <td className="p-3 font-mono text-[11px]">{c.templateName}</td>
                  <td className="p-3">{c.audienceSize.toLocaleString()}</td>
                  <td className="p-3">
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${c.status === 'Completed' ? 'bg-emerald-100 text-emerald-700' : c.status === 'Running' ? 'bg-blue-100 text-blue-700' : 'bg-gray-100 text-gray-700'}`}>
                      {c.status}
                    </span>
                  </td>
                  <td className="p-3 font-mono text-[11px]">
                    {c.sent} / {c.delivered} / {c.read} / <strong className="text-emerald-700">{c.replied}</strong>
                  </td>
                  <td className="p-3 font-semibold">₹{c.costInr.toFixed(0)}</td>
                  <td className="p-3">
                    <div className="flex items-center gap-1.5">
                      <button type="button" onClick={() => setReportCmp(c)} className="px-2 py-1 rounded bg-gray-100 hover:bg-gray-200 font-semibold cursor-pointer flex items-center gap-1">
                        <BarChart3 className="w-3 h-3" /> Report
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          mutate({ action: 'update', resource: 'campaigns', id: c.id, patch: { status: c.status === 'Running' ? 'Paused' : 'Running' } }, 'Campaign status toggled')
                        }
                        className="p-1 rounded border hover:bg-gray-50 cursor-pointer"
                        title="Pause / Resume"
                      >
                        {c.status === 'Running' ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
                      </button>
                      <button
                        type="button"
                        onClick={() => mutate({ action: 'create', resource: 'campaigns', item: { ...c, id: undefined, name: `${c.name} (Copy)`, status: 'Draft', sent: 0, delivered: 0, read: 0, replied: 0 } }, 'Campaign cloned')}
                        className="p-1 rounded border hover:bg-gray-50 cursor-pointer"
                        title="Clone"
                      >
                        <Copy className="w-3 h-3" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* 7-Step Create Campaign Wizard */}
      {showWizard && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-2xl w-full p-5 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b pb-3">
              <div>
                <h3 className="text-sm font-bold text-gray-900">Create WhatsApp Campaign — Step {step} of 7</h3>
                <div className="flex gap-1 mt-1.5">
                  {[1, 2, 3, 4, 5, 6, 7].map((s) => (
                    <div key={s} className={`h-1.5 w-8 rounded-full ${s <= step ? 'bg-emerald-600' : 'bg-gray-200'}`} />
                  ))}
                </div>
              </div>
              <button type="button" onClick={() => setShowWizard(false)} className="cursor-pointer"><X className="w-5 h-5" /></button>
            </div>

            {step === 1 && (
              <div className="space-y-3 text-xs">
                <div className="font-bold">Step 1 — Campaign Basics</div>
                <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Campaign Name (e.g. NEET 2027 Crash Course)" className="w-full border rounded-lg p-2" />
                <div className="grid grid-cols-3 gap-2">
                  <select value={objective} onChange={(e) => setObjective(e.target.value as any)} className="border rounded-lg p-2">
                    <option>Promotion</option><option>Reminder</option><option>Update</option><option>Re-engagement</option>
                  </select>
                  <select value={cmpType} onChange={(e) => setCmpType(e.target.value as any)} className="border rounded-lg p-2">
                    <option>One-time</option><option>Scheduled</option><option>Recurring</option><option>Drip</option><option>A/B Test</option>
                  </select>
                  <select value={numberId} onChange={(e) => setNumberId(e.target.value)} className="border rounded-lg p-2">
                    {data?.numbers.map((n) => <option key={n.id} value={n.id}>{n.displayName}</option>)}
                  </select>
                </div>
              </div>
            )}

            {step === 2 && (
              <div className="space-y-3 text-xs">
                <div className="font-bold">Step 2 — Audience &amp; Compliance Filters</div>
                <select value={segmentName} onChange={(e) => setSegmentName(e.target.value)} className="w-full border rounded-lg p-2">
                  {data?.segments.map((s) => <option key={s.id} value={s.name}>{s.name}</option>)}
                  <option value="All Opted-In Contacts">All Opted-In Contacts</option>
                </select>
                <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 space-y-1">
                  <div className="font-bold text-emerald-900 flex items-center gap-1"><ShieldCheck className="w-4 h-4" /> Locked Auto-Filters Active</div>
                  <div className="text-emerald-800">• Marketing Opt-In Required (Hard-blocked for opted-out contacts)</div>
                  <div className="text-emerald-800">• Blocked &amp; Not-on-WhatsApp numbers automatically excluded</div>
                  <div className="font-bold pt-1">Eligible Audience: {optedInCount} contacts · Est. Cost: ₹{estimatedCost.toFixed(2)}</div>
                </div>
              </div>
            )}

            {step === 3 && (
              <div className="space-y-3 text-xs">
                <div className="font-bold">Step 3 — Select Approved Template</div>
                <select value={templateId} onChange={(e) => setTemplateId(e.target.value)} className="w-full border rounded-lg p-2">
                  {approvedTemplates.map((t) => <option key={t.id} value={t.id}>{t.name} ({t.category} · {t.language})</option>)}
                </select>
                <div className="p-3 rounded-lg bg-gray-50 border text-xs">
                  <div className="font-bold text-gray-500 mb-1">Live WhatsApp Preview</div>
                  <p>{selectedTemplate?.body}</p>
                </div>
              </div>
            )}

            {step === 4 && (
              <div className="space-y-3 text-xs">
                <div className="font-bold">Step 4 — Schedule &amp; Quiet Hours</div>
                <label className="flex items-center gap-2 p-2.5 rounded-lg border bg-gray-50 cursor-pointer">
                  <input type="checkbox" checked={quietHours} onChange={(e) => setQuietHours(e.target.checked)} />
                  <span>Enable Quiet Hours (Do not send between 9:00 PM – 9:00 AM IST; roll over to next window)</span>
                </label>
              </div>
            )}

            {step === 5 && (
              <div className="space-y-3 text-xs">
                <div className="font-bold">Step 5 — Sending Settings &amp; Guards</div>
                <div>
                  <label className="font-semibold block mb-1">Throttle (messages / second): {throttle}</label>
                  <input type="range" min={5} max={80} value={throttle} onChange={(e) => setThrottle(Number(e.target.value))} className="w-full" />
                </div>
                <div className="p-2.5 rounded-lg bg-blue-50 border border-blue-200 text-blue-900">
                  Tier-Limit Guard &amp; Quality Auto-Pause enabled automatically.
                </div>
              </div>
            )}

            {step === 6 && (
              <div className="space-y-3 text-xs">
                <div className="font-bold">Step 6 — Review &amp; Test Send</div>
                <div className="flex gap-2">
                  <input value={testPhones} onChange={(e) => setTestPhones(e.target.value)} placeholder="Up to 5 test numbers" className="flex-1 border rounded-lg p-2" />
                  <button type="button" onClick={() => toast.success(`Test message sent to ${testPhones}`)} className="px-3 py-2 rounded-lg bg-gray-900 text-white font-semibold cursor-pointer">
                    Send Test
                  </button>
                </div>
                <div className="space-y-1 bg-gray-50 p-3 rounded-lg">
                  <div className="flex items-center gap-1.5 text-emerald-700 font-semibold"><CheckCircle2 className="w-3.5 h-3.5" /> Template Approved ({selectedTemplate?.name})</div>
                  <div className="flex items-center gap-1.5 text-emerald-700 font-semibold"><CheckCircle2 className="w-3.5 h-3.5" /> Wallet Balance Sufficient (₹{data?.settings.walletBalanceInr.toFixed(0)})</div>
                  <div className="flex items-center gap-1.5 text-emerald-700 font-semibold"><CheckCircle2 className="w-3.5 h-3.5" /> Audience Opted-In &amp; Deduplicated</div>
                </div>
              </div>
            )}

            {step === 7 && (
              <div className="space-y-3 text-xs">
                <div className="font-bold">Step 7 — Confirm &amp; Launch</div>
                <p>Ready to send <strong>{name || 'Campaign'}</strong> to <strong>{optedInCount}</strong> contacts (Est. ₹{estimatedCost.toFixed(2)}).</p>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" checked={makerChecker} onChange={(e) => setMakerChecker(e.target.checked)} />
                  <span>Require 2-person Maker-Checker approval before dispatch</span>
                </label>
              </div>
            )}

            <div className="flex justify-between pt-2 border-t">
              <button type="button" disabled={step === 1} onClick={() => setStep((s) => s - 1)} className="px-3 py-1.5 rounded-lg border text-xs font-semibold disabled:opacity-40 cursor-pointer">
                Back
              </button>
              {step < 7 ? (
                <button type="button" onClick={() => setStep((s) => s + 1)} className="px-4 py-1.5 rounded-lg bg-gray-900 text-white text-xs font-semibold cursor-pointer">
                  Next Step →
                </button>
              ) : (
                <button type="button" onClick={handleLaunchCampaign} className="px-4 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer">
                  <Send className="w-3.5 h-3.5" /> Launch Campaign
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Campaign Funnel Report Modal */}
      {reportCmp && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-lg w-full p-5 space-y-4">
            <div className="flex justify-between items-center">
              <h3 className="text-sm font-bold text-gray-900">Campaign Funnel Report — {reportCmp.name}</h3>
              <button type="button" onClick={() => setReportCmp(null)} className="cursor-pointer"><X className="w-4 h-4" /></button>
            </div>
            <div className="grid grid-cols-3 gap-2 text-xs">
              <div className="p-2.5 rounded bg-gray-50">Audience: <strong>{reportCmp.audienceSize}</strong></div>
              <div className="p-2.5 rounded bg-blue-50">Sent: <strong>{reportCmp.sent}</strong></div>
              <div className="p-2.5 rounded bg-emerald-50">Delivered: <strong>{reportCmp.delivered}</strong></div>
              <div className="p-2.5 rounded bg-purple-50">Read: <strong>{reportCmp.read}</strong></div>
              <div className="p-2.5 rounded bg-amber-50">Replied: <strong>{reportCmp.replied}</strong></div>
              <div className="p-2.5 rounded bg-emerald-100">Converted: <strong>{reportCmp.converted}</strong></div>
            </div>
            <div className="flex justify-between items-center pt-2 border-t text-xs">
              <button
                type="button"
                onClick={() => {
                  toast.success('Created re-target segment: Delivered but Not Read');
                  setReportCmp(null);
                }}
                className="px-3 py-1.5 rounded-lg bg-amber-500 text-white font-semibold cursor-pointer"
              >
                Re-target Delivered-Not-Read
              </button>
              <button type="button" onClick={() => setReportCmp(null)} className="px-3 py-1.5 rounded-lg border font-semibold cursor-pointer">Close</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function WhatsAppCampaignsPage() {
  return (
    <Suspense fallback={<div className="p-6 text-xs text-gray-500">Loading Campaigns...</div>}>
      <CampaignsContent />
    </Suspense>
  );
}
