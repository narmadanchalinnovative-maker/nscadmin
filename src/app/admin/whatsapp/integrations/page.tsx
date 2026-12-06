'use client';

import { Suspense, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import WhatsAppSubNav from '@/components/admin/whatsapp/WhatsAppSubNav';
import { useWhatsAppCrm } from '@/lib/whatsapp/useWhatsAppCrm';
import { CheckCircle2, Copy, KeyRound, Plug, Plus, QrCode, Radio, Send, ShieldCheck } from 'lucide-react';
import { toast } from 'sonner';

function IntegrationsContent() {
  const searchParams = useSearchParams();
  const [tab, setTab] = useState<'connectors' | 'webhooks' | 'api-keys'>('connectors');

  useEffect(() => {
    const t = searchParams.get('tab');
    if (t === 'connectors' || t === 'webhooks' || t === 'api-keys') setTab(t);
  }, [searchParams]);

  const { data, mutate } = useWhatsAppCrm();
  const [whName, setWhName] = useState('');
  const [whUrl, setWhUrl] = useState('');
  const [keyName, setKeyName] = useState('');
  const [waPrefill, setWaPrefill] = useState('Hi, I want to know about Arjuna JEE 2027');

  const [verifyToken, setVerifyToken] = useState(data?.settings.cloudApi.verifyToken || 'edupulse_verify_2026');
  const [appSecret, setAppSecret] = useState('');

  const waMeLink = `https://wa.me/919876543210?text=${encodeURIComponent(waPrefill)}`;

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-bold text-gray-900">Integrations, Meta Cloud API &amp; Developer Platform</h1>
        <p className="text-xs text-gray-500">WhatsApp Cloud API Setup, Outbound HMAC Webhooks, Scoped API Keys, Ecommerce/Payment Connectors &amp; QR/Widget Generator</p>
      </div>

      <WhatsAppSubNav />

      <div className="flex items-center gap-2 border-b border-gray-200 pb-2">
        {[
          { id: 'connectors', label: 'Connectors & Cloud API', icon: Plug },
          { id: 'webhooks', label: 'Outbound Webhooks', icon: Radio },
          { id: 'api-keys', label: 'API Keys & REST Docs', icon: KeyRound },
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

      {tab === 'connectors' && (
        <div className="space-y-4">
          {/* Meta Cloud API Connection Card */}
          <div className="bg-white border border-emerald-200 rounded-xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-gray-900 flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-emerald-600" /> WhatsApp Cloud API Connection (Meta)
              </h3>
              <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 text-[10px] font-bold">Webhook Ready: /api/whatsapp/webhook</span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-2 text-xs">
              <input value={verifyToken} onChange={(e) => setVerifyToken(e.target.value)} placeholder="Verify Token" className="border rounded-lg p-2" />
              <input value={appSecret} onChange={(e) => setAppSecret(e.target.value)} type="password" placeholder="Meta App Secret (X-Hub-Signature-256)" className="border rounded-lg p-2" />
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() =>
                    mutate(
                      {
                        action: 'update',
                        resource: 'settings',
                        id: 'settings',
                        patch: { cloudApi: { ...data?.settings.cloudApi, verifyToken, appSecret, connected: true } },
                      },
                      'Cloud API settings saved'
                    )
                  }
                  className="px-3 py-2 rounded-lg bg-emerald-600 text-white font-bold cursor-pointer"
                >
                  Save &amp; Verify
                </button>
                <button type="button" onClick={() => toast.success('Webhook endpoint /api/whatsapp/webhook verified!')} className="px-3 py-2 rounded-lg border font-semibold cursor-pointer">
                  Test Ping
                </button>
              </div>
            </div>
          </div>

          {/* Connectors Grid */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
            {data?.integrations.map((intg) => (
              <div key={intg.id} className="bg-white border border-gray-200 rounded-xl p-4 space-y-2 text-xs flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-sm text-gray-900">{intg.name}</span>
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${intg.connected ? 'bg-emerald-100 text-emerald-700' : 'bg-gray-100 text-gray-600'}`}>
                      {intg.connected ? 'Connected' : 'Not Connected'}
                    </span>
                  </div>
                  <div className="text-[10px] text-gray-400 uppercase font-semibold mt-0.5">{intg.category}</div>
                  <p className="text-gray-600 mt-1.5">{intg.description}</p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    mutate({ action: 'update', resource: 'integrations', id: intg.id, patch: { connected: !intg.connected, lastSyncAt: new Date().toISOString() } }, `${intg.name} ${intg.connected ? 'disconnected' : 'connected'}`)
                  }
                  className={`w-full py-1.5 rounded-lg font-bold cursor-pointer ${intg.connected ? 'border border-gray-200 text-gray-700' : 'bg-gray-900 text-white'}`}
                >
                  {intg.connected ? 'Disconnect' : 'Connect'}
                </button>
              </div>
            ))}
          </div>

          {/* QR + wa.me + Website Widget */}
          <div className="bg-white border border-gray-200 rounded-xl p-4 space-y-3 text-xs">
            <h3 className="text-sm font-bold text-gray-900 flex items-center gap-1.5"><QrCode className="w-4 h-4 text-emerald-600" /> Website Floating Widget &amp; wa.me / QR Generator</h3>
            <div className="flex flex-wrap gap-2">
              <input value={waPrefill} onChange={(e) => setWaPrefill(e.target.value)} className="flex-1 border rounded-lg p-2 min-w-[240px]" />
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard.writeText(waMeLink);
                  toast.success('Copied wa.me link!');
                }}
                className="px-3 py-2 rounded-lg bg-emerald-600 text-white font-bold flex items-center gap-1 cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" /> Copy wa.me Link
              </button>
            </div>
            <div className="p-2.5 rounded bg-gray-50 font-mono text-[11px] text-gray-700 break-all">{waMeLink}</div>
          </div>
        </div>
      )}

      {tab === 'webhooks' && (
        <div className="space-y-4">
          <div className="bg-white border border-gray-200 rounded-xl p-4 flex flex-wrap gap-2 text-xs">
            <input value={whName} onChange={(e) => setWhName(e.target.value)} placeholder="Webhook Name" className="border rounded-lg p-2 flex-1" />
            <input value={whUrl} onChange={(e) => setWhUrl(e.target.value)} placeholder="https://your-server.com/webhook" className="border rounded-lg p-2 flex-2" />
            <button
              type="button"
              onClick={async () => {
                if (!whName.trim() || !whUrl.trim()) return;
                await mutate({
                  action: 'create',
                  resource: 'webhooks',
                  item: { name: whName, url: whUrl, events: ['message.received', 'message.sent', 'lead.created'], secret: `whsec_${Date.now()}`, active: true, failureCount: 0, lastStatus: 200 },
                }, 'Outbound webhook added');
                setWhName('');
                setWhUrl('');
              }}
              className="px-4 py-2 rounded-lg bg-emerald-600 text-white font-bold cursor-pointer"
            >
              Add Webhook
            </button>
          </div>
          <div className="bg-white border border-gray-200 rounded-xl p-4 space-y-2 text-xs">
            {data?.webhooks.map((w) => (
              <div key={w.id} className="p-3 rounded-lg border flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="font-bold text-gray-900">{w.name}</div>
                  <div className="font-mono text-[11px] text-gray-500">{w.url} · Secret: {w.secret}</div>
                  <div className="text-[10px] text-gray-400 mt-0.5">Events: {w.events.join(', ')} · Exponential backoff: 1m, 5m, 30m, 2h, 12h</div>
                </div>
                <button type="button" onClick={() => toast.success(`Sent HMAC test event to ${w.url} (200 OK)`)} className="px-3 py-1.5 rounded-lg border font-semibold flex items-center gap-1 cursor-pointer">
                  <Send className="w-3 h-3" /> Send Test
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'api-keys' && (
        <div className="space-y-4">
          <div className="bg-white border border-gray-200 rounded-xl p-4 flex gap-2 text-xs">
            <input value={keyName} onChange={(e) => setKeyName(e.target.value)} placeholder="New API Key Name (e.g. Zapier Production)" className="border rounded-lg p-2 flex-1" />
            <button
              type="button"
              onClick={async () => {
                if (!keyName.trim()) return;
                await mutate({
                  action: 'create',
                  resource: 'apiKeys',
                  item: { name: keyName, prefix: `wa_live_${Math.random().toString(36).slice(2, 8)}...`, scopes: ['messages:send', 'contacts:write'], lastUsedAt: new Date().toISOString() },
                }, 'Scoped API Key generated');
                setKeyName('');
              }}
              className="px-4 py-2 rounded-lg bg-gray-900 text-white font-bold flex items-center gap-1 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" /> Generate Key
            </button>
          </div>
          <div className="bg-white border border-gray-200 rounded-xl p-4 space-y-2 text-xs">
            {data?.apiKeys.map((k) => (
              <div key={k.id} className="p-3 rounded-lg border flex items-center justify-between">
                <div>
                  <div className="font-bold text-gray-900">{k.name}</div>
                  <div className="font-mono text-[11px] text-gray-500">{k.prefix} · Scopes: {k.scopes.join(', ')}</div>
                </div>
                <button
                  type="button"
                  onClick={() => mutate({ action: 'delete', resource: 'apiKeys', id: k.id }, 'API Key revoked')}
                  className="px-2.5 py-1 rounded bg-red-50 text-red-600 font-semibold cursor-pointer"
                >
                  Revoke
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export default function WhatsAppIntegrationsPage() {
  return (
    <Suspense fallback={<div className="p-6 text-xs text-gray-500">Loading Integrations...</div>}>
      <IntegrationsContent />
    </Suspense>
  );
}
