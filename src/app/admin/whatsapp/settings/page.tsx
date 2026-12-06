'use client';

import { Suspense, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import WhatsAppSubNav from '@/components/admin/whatsapp/WhatsAppSubNav';
import { useWhatsAppCrm } from '@/lib/whatsapp/useWhatsAppCrm';
import { Clock, CreditCard, MessageSquare, Plus, ShieldCheck, Smartphone } from 'lucide-react';
import { toast } from 'sonner';

function SettingsContent() {
  const searchParams = useSearchParams();
  const [tab, setTab] = useState<'numbers' | 'hours' | 'quick-replies' | 'billing' | 'compliance'>('numbers');

  useEffect(() => {
    const t = searchParams.get('tab');
    if (t === 'numbers' || t === 'hours' || t === 'quick-replies' || t === 'billing' || t === 'compliance') setTab(t);
  }, [searchParams]);

  const { data, mutate } = useWhatsAppCrm();
  const [qrShortcut, setQrShortcut] = useState('');
  const [qrTitle, setQrTitle] = useState('');
  const [qrBody, setQrBody] = useState('');
  const [topupAmount, setTopupAmount] = useState('5000');

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-bold text-gray-900">WhatsApp Settings, Billing &amp; Compliance</h1>
        <p className="text-xs text-gray-500">Numbers &amp; Green Tick Profile, IST Business Hours, Quick Replies, INR Wallet &amp; DPDP Compliance</p>
      </div>

      <WhatsAppSubNav />

      <div className="flex flex-wrap items-center gap-2 border-b border-gray-200 pb-2">
        {[
          { id: 'numbers', label: 'WhatsApp Number & Profile', icon: Smartphone },
          { id: 'hours', label: 'Business Hours', icon: Clock },
          { id: 'quick-replies', label: 'Quick Replies & Inbox', icon: MessageSquare },
          { id: 'billing', label: 'Billing / Wallet', icon: CreditCard },
          { id: 'compliance', label: 'Compliance (Opt-in/Opt-out)', icon: ShieldCheck },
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

      {/* NUMBERS & PROFILE */}
      {tab === 'numbers' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {data?.numbers.map((n) => (
            <div key={n.id} className="bg-white border border-gray-200 rounded-xl p-4 space-y-2.5 text-xs">
              <div className="flex items-center justify-between">
                <div>
                  <div className="font-bold text-sm text-gray-900">{n.displayName}</div>
                  <div className="font-mono text-gray-500">{n.phoneNumber} · ID: {n.phoneNumberId}</div>
                </div>
                <span className={`px-2 py-0.5 rounded-full font-bold text-[10px] ${n.qualityRating === 'Green' ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'}`}>
                  {n.qualityRating} · Tier {n.messagingTier}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2 bg-gray-50 p-2.5 rounded-lg">
                <div>Green Tick: <strong className="uppercase">{n.greenTickStatus}</strong></div>
                <div>Throughput: <strong>{n.throughputPerSec} msg/s</strong></div>
                <div>Category: <strong>{n.category}</strong></div>
                <div>2FA PIN: <strong>{n.twoStepPinSet ? 'Set' : 'Missing'}</strong></div>
              </div>
              <div className="text-gray-600">
                <div><strong>About:</strong> {n.about}</div>
                <div><strong>Address:</strong> {n.address}</div>
                <div><strong>Website:</strong> {n.website}</div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* BUSINESS HOURS */}
      {tab === 'hours' && data && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="bg-white border border-gray-200 rounded-xl p-4 space-y-2 text-xs">
            <h3 className="text-sm font-bold text-gray-900">Weekly Schedule ({data.settings.timezone})</h3>
            {data.settings.businessHours.map((bh) => (
              <div key={bh.day} className="flex items-center justify-between p-2 rounded bg-gray-50">
                <span className="font-bold w-24">{bh.day}</span>
                <span className={bh.enabled ? 'text-emerald-700 font-semibold' : 'text-gray-400'}>
                  {bh.enabled ? `${bh.start} – ${bh.end} IST` : 'Closed (Away Message Active)'}
                </span>
              </div>
            ))}
          </div>
          <div className="bg-white border border-gray-200 rounded-xl p-4 space-y-2 text-xs">
            <h3 className="text-sm font-bold text-gray-900">India Holiday Calendar</h3>
            {data.settings.holidays.map((h) => (
              <div key={h.date} className="flex justify-between p-2 rounded bg-gray-50">
                <span className="font-semibold">{h.name}</span>
                <span className="font-mono text-gray-500">{h.date}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* QUICK REPLIES & INBOX SETTINGS */}
      {tab === 'quick-replies' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="bg-white border border-gray-200 rounded-xl p-4 space-y-3 text-xs">
            <h3 className="text-sm font-bold text-gray-900">Quick Replies Library (`/shortcut`)</h3>
            <div className="grid grid-cols-3 gap-2">
              <input value={qrShortcut} onChange={(e) => setQrShortcut(e.target.value)} placeholder="/fees" className="border rounded-lg p-2" />
              <input value={qrTitle} onChange={(e) => setQrTitle(e.target.value)} placeholder="Title" className="border rounded-lg p-2 col-span-2" />
            </div>
            <textarea rows={2} value={qrBody} onChange={(e) => setQrBody(e.target.value)} placeholder="Hi {{name}}, ..." className="w-full border rounded-lg p-2" />
            <button
              type="button"
              onClick={async () => {
                if (!qrShortcut.trim() || !qrBody.trim()) return;
                await mutate({
                  action: 'create',
                  resource: 'quickReplies',
                  item: { shortcut: qrShortcut.startsWith('/') ? qrShortcut : `/${qrShortcut}`, title: qrTitle || qrShortcut, body: qrBody, scope: 'shared' },
                }, 'Quick Reply added');
                setQrShortcut('');
                setQrTitle('');
                setQrBody('');
              }}
              className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-bold flex items-center gap-1 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" /> Save Quick Reply
            </button>

            <div className="space-y-1.5 pt-2">
              {data?.quickReplies.map((qr) => (
                <div key={qr.id} className="p-2.5 rounded-lg border bg-gray-50">
                  <div className="font-bold text-emerald-700">{qr.shortcut} — {qr.title}</div>
                  <div className="text-gray-600 mt-0.5">{qr.body}</div>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-white border border-gray-200 rounded-xl p-4 space-y-3 text-xs">
            <h3 className="text-sm font-bold text-gray-900">Inbox Assignment &amp; SLA Defaults</h3>
            <div className="grid grid-cols-2 gap-3">
              <div className="p-2.5 rounded bg-gray-50">Assignment Mode: <strong className="uppercase">{data?.settings.assignmentMode}</strong></div>
              <div className="p-2.5 rounded bg-gray-50">Max Capacity: <strong>{data?.settings.agentCapacity} chats/agent</strong></div>
              <div className="p-2.5 rounded bg-gray-50">FRT SLA: <strong>{data?.settings.slaFirstResponseMin} mins</strong></div>
              <div className="p-2.5 rounded bg-gray-50">Auto-Resolve: <strong>{data?.settings.autoResolveDays} days</strong></div>
            </div>
          </div>
        </div>
      )}

      {/* BILLING & WALLET */}
      {tab === 'billing' && data && (
        <div className="space-y-4">
          <div className="bg-white border border-gray-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="text-xs text-gray-500 font-semibold">WhatsApp Conversation Wallet Balance</div>
              <div className="text-3xl font-bold text-emerald-700">₹{data.settings.walletBalanceInr.toLocaleString('en-IN', { maximumFractionDigits: 2 })}</div>
              <div className="text-[11px] text-gray-400">Auto top-up ₹{data.settings.autoTopupAmountInr} when below ₹{data.settings.autoTopupThresholdInr}</div>
            </div>
            <div className="flex items-center gap-2">
              <input value={topupAmount} onChange={(e) => setTopupAmount(e.target.value)} type="number" className="border rounded-lg px-3 py-1.5 text-xs w-28" />
              <button
                type="button"
                onClick={() => mutate({ action: 'topup', amount: Number(topupAmount) || 5000 }, `Added ₹${topupAmount} to wallet`)}
                className="px-4 py-2 rounded-lg bg-emerald-600 text-white text-xs font-bold cursor-pointer"
              >
                Top-Up via Razorpay/UPI
              </button>
            </div>
          </div>

          <div className="bg-white border border-gray-200 rounded-xl overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-gray-50 border-b text-gray-500">
                <tr>
                  <th className="p-3">Date</th>
                  <th className="p-3">Category</th>
                  <th className="p-3">Description</th>
                  <th className="p-3">Amount</th>
                  <th className="p-3">Balance After</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {data.walletTransactions.map((tx) => (
                  <tr key={tx.id}>
                    <td className="p-3 text-gray-500">{new Date(tx.date).toLocaleString('en-IN')}</td>
                    <td className="p-3 uppercase font-semibold">{tx.category}</td>
                    <td className="p-3">{tx.description}</td>
                    <td className={`p-3 font-bold ${tx.type === 'topup' ? 'text-emerald-600' : 'text-red-600'}`}>
                      {tx.type === 'topup' ? '+' : ''}₹{tx.amountInr}
                    </td>
                    <td className="p-3 font-mono">₹{tx.balanceAfterInr}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* COMPLIANCE */}
      {tab === 'compliance' && data && (
        <div className="bg-white border border-gray-200 rounded-xl p-5 space-y-4 text-xs">
          <h3 className="text-sm font-bold text-gray-900 flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-emerald-600" /> WhatsApp Business Policy &amp; India DPDP Act Compliance
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="p-3 rounded-lg bg-gray-50 border space-y-1.5">
              <div className="font-bold text-gray-900">Opt-Out Keywords (Instant Suppression)</div>
              <div className="flex flex-wrap gap-1.5">
                {data.settings.optOutKeywords.map((kw) => (
                  <span key={kw} className="px-2 py-0.5 rounded bg-red-100 text-red-700 font-bold">{kw}</span>
                ))}
              </div>
              <p className="text-gray-500 pt-1">When a contact replies any of these keywords, they are immediately opted out and removed from running campaigns.</p>
            </div>
            <div className="p-3 rounded-lg bg-gray-50 border space-y-1.5">
              <div className="font-bold text-gray-900">Data Retention &amp; Legal Links</div>
              <div>Retention Policy: <strong>{data.settings.dataRetentionDays} days</strong></div>
              <div>Privacy Policy: <span className="text-emerald-700">{data.settings.privacyPolicyUrl}</span></div>
              <div>Terms: <span className="text-emerald-700">{data.settings.termsUrl}</span></div>
              <button type="button" onClick={() => toast.success('DPDP Compliance Audit Snapshot Downloaded')} className="mt-1 px-3 py-1 rounded bg-gray-900 text-white font-semibold cursor-pointer">
                Export Consent Register
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function WhatsAppSettingsPage() {
  return (
    <Suspense fallback={<div className="p-6 text-xs text-gray-500">Loading Settings...</div>}>
      <SettingsContent />
    </Suspense>
  );
}
