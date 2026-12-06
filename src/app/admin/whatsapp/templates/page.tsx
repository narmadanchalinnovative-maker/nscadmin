'use client';

import { useMemo, useState } from 'react';
import WhatsAppSubNav from '@/components/admin/whatsapp/WhatsAppSubNav';
import { useWhatsAppCrm } from '@/lib/whatsapp/useWhatsAppCrm';
import type { WhatsAppTemplate } from '@/types/whatsapp';
import {
  AlertTriangle,
  CheckCircle2,
  Moon,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  Sun,
  Trash2,
} from 'lucide-react';
import { toast } from 'sonner';

const INDIAN_PRESETS = [
  { name: 'fee_reminder_monthly', category: 'UTILITY' as const, body: 'Namaste {{1}}, your monthly batch fee of ₹{{2}} is due on {{3}}. Pay securely via the link below.' },
  { name: 'cod_order_verify', category: 'UTILITY' as const, body: 'Hi {{1}}, please confirm your Cash-on-Delivery order #{{2}} worth ₹{{3}}.' },
  { name: 'festival_scholarship_offer', category: 'MARKETING' as const, body: 'Celebrate this festive season with {{1}}% off on {{2}}! Valid till {{3}}.' },
  { name: 'otp_login_verify', category: 'AUTHENTICATION' as const, body: '{{1}} is your EduPulse login OTP. Valid for 10 minutes.' },
];

export default function WhatsAppTemplatesPage() {
  const { data, mutate } = useWhatsAppCrm();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [catFilter, setCatFilter] = useState('all');
  const [showEditor, setShowEditor] = useState(false);
  const [previewDark, setPreviewDark] = useState(false);

  // Editor state
  const [tplName, setTplName] = useState('');
  const [tplCat, setTplCat] = useState<WhatsAppTemplate['category']>('MARKETING');
  const [tplLang, setTplLang] = useState('en');
  const [tplHeaderType, setTplHeaderType] = useState<WhatsAppTemplate['headerType']>('TEXT');
  const [tplHeaderText, setTplHeaderText] = useState('');
  const [tplBody, setTplBody] = useState('Hi {{1}}, your batch {{2}} starts on {{3}}.');
  const [tplFooter, setTplFooter] = useState('Reply STOP to opt out');
  const [tplBtnText, setTplBtnText] = useState('Open Link');
  const [tplBtnUrl, setTplBtnUrl] = useState('https://edupulse.in');

  const filtered = useMemo(() => {
    if (!data) return [];
    return data.templates.filter((t) => {
      if (statusFilter !== 'all' && t.status !== statusFilter) return false;
      if (catFilter !== 'all' && t.category !== catFilter) return false;
      if (search.trim() && !t.name.toLowerCase().includes(search.toLowerCase()) && !t.body.toLowerCase().includes(search.toLowerCase())) return false;
      return true;
    });
  }, [data, statusFilter, catFilter, search]);

  const bodyValidationError = useMemo(() => {
    if (!tplBody.trim()) return 'Body cannot be empty';
    if (tplBody.length > 1024) return 'Body exceeds 1024 characters';
    if (/^\{\{\d+\}\}/.test(tplBody.trim()) || /\{\{\d+\}\}$/.test(tplBody.trim())) {
      if (tplCat !== 'AUTHENTICATION') return 'Variables cannot be at the very start or end of body (Meta rule)';
    }
    if (/\{\{\d+\}\}\s*\{\{\d+\}\}/.test(tplBody)) return 'Variables cannot be directly adjacent';
    return null;
  }, [tplBody, tplCat]);

  const handleSaveTemplate = async (submitForApproval: boolean) => {
    if (!/^[a-z0-9_]+$/.test(tplName)) return toast.error('Template name must be lowercase letters, numbers & underscores only');
    if (bodyValidationError) return toast.error(bodyValidationError);

    await mutate(
      {
        action: 'create',
        resource: 'templates',
        item: {
          name: tplName,
          category: tplCat,
          language: tplLang,
          status: submitForApproval ? 'PENDING' : 'DRAFT',
          qualityRating: 'PENDING',
          headerType: tplHeaderType,
          headerText: tplHeaderText,
          body: tplBody,
          sampleValues: ['Student', 'Arjuna JEE', 'Monday'],
          footer: tplFooter,
          buttons: tplBtnText ? [{ type: 'URL', text: tplBtnText, value: tplBtnUrl }] : [],
          sentCount: 0,
          readRate: 0,
          replyRate: 0,
          blockRate: 0,
          editsUsedThisMonth: 0,
        },
      },
      submitForApproval ? 'Submitted to Meta for approval' : 'Saved as Draft'
    );
    setShowEditor(false);
    setTplName('');
  };

  const handleDeleteTemplate = async (t: WhatsAppTemplate) => {
    const usedInCampaign = data?.campaigns.some((c) => c.templateId === t.id && (c.status === 'Running' || c.status === 'Scheduled'));
    if (usedInCampaign) {
      return toast.error('Cannot delete: Template is used in an active/scheduled campaign');
    }
    await mutate({ action: 'delete', resource: 'templates', id: t.id }, 'Template deleted');
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-xl font-bold text-gray-900">WhatsApp Template Manager</h1>
          <p className="text-xs text-gray-500">Meta Cloud API Templates, Live WhatsApp Bubble Preview, Validation &amp; Indian Use-Case Library</p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => toast.success('Synced templates with Meta WABA')}
            className="px-3 py-1.5 rounded-lg border border-gray-200 bg-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" /> Sync with Meta
          </button>
          <button
            type="button"
            onClick={() => setShowEditor((v) => !v)}
            className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" /> {showEditor ? 'Close Editor' : 'New Template'}
          </button>
        </div>
      </div>

      <WhatsAppSubNav />

      {showEditor && (
        <div className="bg-white border border-gray-200 rounded-xl p-5 grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-7 space-y-3 text-xs">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-gray-900">Template Editor</h3>
              <button
                type="button"
                onClick={() => {
                  setTplName('ai_batch_welcome');
                  setTplBody('Namaste {{1}}, welcome to {{2}}! Your orientation session is scheduled for {{3}}.');
                  toast.success('AI Template Writer drafted a Meta-compliant template');
                }}
                className="px-2.5 py-1 rounded-lg bg-purple-50 text-purple-700 font-semibold flex items-center gap-1 cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" /> AI Template Writer
              </button>
            </div>

            {/* Presets */}
            <div className="flex flex-wrap gap-1.5">
              {INDIAN_PRESETS.map((p) => (
                <button
                  key={p.name}
                  type="button"
                  onClick={() => {
                    setTplName(p.name);
                    setTplCat(p.category);
                    setTplBody(p.body);
                  }}
                  className="px-2 py-1 rounded bg-gray-100 hover:bg-gray-200 text-[11px] font-semibold cursor-pointer"
                >
                  Preset: {p.name}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-3 gap-2">
              <input value={tplName} onChange={(e) => setTplName(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, '_'))} placeholder="lowercase_underscore_name" className="border rounded-lg p-2 font-mono" />
              <select value={tplCat} onChange={(e) => setTplCat(e.target.value as any)} className="border rounded-lg p-2">
                <option value="MARKETING">Marketing</option>
                <option value="UTILITY">Utility</option>
                <option value="AUTHENTICATION">Authentication</option>
              </select>
              <select value={tplLang} onChange={(e) => setTplLang(e.target.value)} className="border rounded-lg p-2">
                <option value="en">English (en)</option>
                <option value="hi">Hindi (hi)</option>
                <option value="mr">Marathi (mr)</option>
                <option value="ta">Tamil (ta)</option>
              </select>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <select value={tplHeaderType} onChange={(e) => setTplHeaderType(e.target.value as any)} className="border rounded-lg p-2">
                <option value="NONE">Header: None</option>
                <option value="TEXT">Header: Text</option>
                <option value="IMAGE">Header: Image</option>
                <option value="VIDEO">Header: Video</option>
                <option value="DOCUMENT">Header: Document</option>
              </select>
              {tplHeaderType === 'TEXT' && (
                <input value={tplHeaderText} onChange={(e) => setTplHeaderText(e.target.value)} placeholder="Header text..." className="border rounded-lg p-2 col-span-2" />
              )}
            </div>

            <div>
              <textarea rows={4} value={tplBody} onChange={(e) => setTplBody(e.target.value)} className="w-full border rounded-lg p-2.5" />
              <div className="flex justify-between text-[11px] mt-1">
                <span className={bodyValidationError ? 'text-red-600 font-semibold' : 'text-emerald-600 font-semibold'}>
                  {bodyValidationError || 'Meta Body Validation Passed ✓'}
                </span>
                <span className="text-gray-400">{tplBody.length}/1024</span>
              </div>
            </div>

            <input value={tplFooter} onChange={(e) => setTplFooter(e.target.value.slice(0, 60))} placeholder="Footer (max 60 chars)" className="w-full border rounded-lg p-2" />

            <div className="grid grid-cols-2 gap-2">
              <input value={tplBtnText} onChange={(e) => setTplBtnText(e.target.value)} placeholder="CTA Button Text" className="border rounded-lg p-2" />
              <input value={tplBtnUrl} onChange={(e) => setTplBtnUrl(e.target.value)} placeholder="CTA URL" className="border rounded-lg p-2" />
            </div>

            <div className="flex gap-2 pt-2">
              <button type="button" onClick={() => handleSaveTemplate(false)} className="px-4 py-2 rounded-lg border font-semibold cursor-pointer">Save Draft</button>
              <button type="button" onClick={() => handleSaveTemplate(true)} className="px-4 py-2 rounded-lg bg-emerald-600 text-white font-bold cursor-pointer">Submit for Approval</button>
            </div>
          </div>

          {/* Live WhatsApp Bubble Preview */}
          <div className="lg:col-span-5 flex flex-col">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-bold text-gray-700">Live WhatsApp Preview</span>
              <button type="button" onClick={() => setPreviewDark((v) => !v)} className="p-1.5 rounded border text-xs cursor-pointer">
                {previewDark ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
              </button>
            </div>
            <div className={`flex-1 rounded-2xl p-5 flex items-center justify-center ${previewDark ? 'bg-[#0b141a]' : 'bg-[#efeae2]'}`}>
              <div className={`max-w-xs w-full rounded-xl p-3 shadow-sm text-xs space-y-1.5 ${previewDark ? 'bg-[#202c33] text-gray-100' : 'bg-white text-gray-900'}`}>
                {tplHeaderType === 'TEXT' && tplHeaderText && <div className="font-bold">{tplHeaderText}</div>}
                <p className="whitespace-pre-wrap">{tplBody}</p>
                {tplFooter && <div className="text-[10px] opacity-60">{tplFooter}</div>}
                {tplBtnText && (
                  <div className="pt-2 border-t border-gray-200/30 text-center font-semibold text-sky-500">{tplBtnText}</div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Filter Bar */}
      <div className="bg-white border border-gray-200 rounded-xl p-3 flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-3.5 h-3.5 text-gray-400 absolute left-2.5 top-2.5" />
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search templates..." className="w-full pl-8 pr-3 py-1.5 border rounded-lg text-xs" />
        </div>
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="border rounded-lg px-2.5 py-1.5 text-xs bg-white">
          <option value="all">All Statuses</option>
          <option value="APPROVED">Approved</option>
          <option value="PENDING">Pending</option>
          <option value="REJECTED">Rejected</option>
          <option value="DRAFT">Draft</option>
        </select>
        <select value={catFilter} onChange={(e) => setCatFilter(e.target.value)} className="border rounded-lg px-2.5 py-1.5 text-xs bg-white">
          <option value="all">All Categories</option>
          <option value="MARKETING">Marketing</option>
          <option value="UTILITY">Utility</option>
          <option value="AUTHENTICATION">Authentication</option>
        </select>
      </div>

      {/* Templates Table */}
      <div className="bg-white border border-gray-200 rounded-xl overflow-x-auto">
        <table className="w-full text-xs text-left">
          <thead className="bg-gray-50 border-b text-gray-500">
            <tr>
              <th className="p-3">Template Name</th>
              <th className="p-3">Category</th>
              <th className="p-3">Language</th>
              <th className="p-3">Status</th>
              <th className="p-3">Quality</th>
              <th className="p-3">Sent / Read% / Reply%</th>
              <th className="p-3">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {filtered.map((t) => (
              <tr key={t.id} className="hover:bg-gray-50">
                <td className="p-3">
                  <div className="font-mono font-bold text-gray-900">{t.name}</div>
                  <div className="text-[11px] text-gray-500 line-clamp-1">{t.body}</div>
                  {t.rejectionReason && (
                    <div className="text-[10px] text-red-600 font-semibold mt-0.5 flex items-center gap-1">
                      <AlertTriangle className="w-3 h-3" /> {t.rejectionReason}
                    </div>
                  )}
                </td>
                <td className="p-3 font-semibold">{t.category}</td>
                <td className="p-3 uppercase">{t.language}</td>
                <td className="p-3">
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${t.status === 'APPROVED' ? 'bg-emerald-100 text-emerald-700' : t.status === 'REJECTED' ? 'bg-red-100 text-red-700' : 'bg-amber-100 text-amber-700'}`}>
                    {t.status}
                  </span>
                </td>
                <td className="p-3 font-semibold">{t.qualityRating}</td>
                <td className="p-3 font-mono text-[11px]">{t.sentCount} / {t.readRate}% / {t.replyRate}%</td>
                <td className="p-3">
                  <div className="flex items-center gap-1.5">
                    {t.status === 'REJECTED' && (
                      <button
                        type="button"
                        onClick={() => mutate({ action: 'update', resource: 'templates', id: t.id, patch: { status: 'PENDING', rejectionReason: undefined } }, 'Fixed & Resubmitted')}
                        className="px-2 py-1 rounded bg-amber-100 text-amber-800 font-semibold cursor-pointer"
                      >
                        Fix &amp; Resubmit
                      </button>
                    )}
                    <button type="button" onClick={() => handleDeleteTemplate(t)} className="p-1 rounded text-red-500 hover:bg-red-50 cursor-pointer">
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
