'use client';

import { useEffect, useState } from 'react';
import { ApiService } from '@/lib/api-service';
import SmtpSubNav from '@/components/admin/smtp/SmtpSubNav';
import { RefreshCw, AlertTriangle, CheckCircle2, Server, Activity, Cpu } from 'lucide-react';
import { toast } from 'sonner';

export default function SmtpOverviewPage() {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    try {
      const res = await ApiService.get('/admin/smtp-suite/overview');
      if (res?.success) setData(res);
    } catch (e: any) {
      toast.error(e?.message || 'Failed to load SMTP overview');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const k = data?.kpis || {};
  const w = data?.worker || {};

  const kpiCards = [
    { label: 'Total Emails Sent', value: k.totalSent ?? 0 },
    { label: 'Delivered', value: k.delivered ?? 0 },
    { label: 'Failed / Rejected', value: k.failed ?? 0 },
    { label: 'Pending Queue', value: k.pending ?? 0 },
    { label: 'Bounced', value: k.bounced ?? 0 },
    { label: 'Deferred', value: k.deferred ?? 0 },
    { label: 'Opened', value: k.opened ?? 0 },
    { label: 'Clicked', value: k.clicked ?? 0 },
    { label: 'Spam Complaints', value: k.complained ?? 0 },
    { label: 'Unsubscribes', value: k.unsubscribed ?? 0 },
    { label: 'Delivery Rate', value: `${k.deliverySuccessRate ?? 0}%` },
    { label: 'Failure Rate', value: `${k.failureRate ?? 0}%` },
    { label: 'Bounce Rate', value: `${k.bounceRate ?? 0}%` },
    { label: 'Open Rate', value: `${k.openRate ?? 0}%` },
    { label: 'Click Rate', value: `${k.clickRate ?? 0}%` },
    { label: 'Avg Delivery Time', value: `${k.avgDeliveryMs ?? 0} ms` },
    { label: 'Active Providers', value: k.activeProviders ?? 0 },
    { label: 'Inactive Providers', value: k.inactiveProviders ?? 0 },
    { label: 'Quota Used Today', value: `${k.quotaUsedToday ?? 0} / ${k.quotaTotalDaily ?? 0}` },
    { label: 'Daily / Weekly / Monthly', value: `${k.dailySent ?? 0} / ${k.weeklySent ?? 0} / ${k.monthlySent ?? 0}` },
    { label: 'Active Workflows', value: k.activeWorkflows ?? 0 },
    { label: 'Running / Failed Auto', value: `${k.runningWorkflows ?? 0} / ${k.failedAutomations ?? 0}` },
    { label: 'Automation Success', value: `${k.automationSuccessRate ?? 100}%` },
    { label: 'Worker Processed / Fail', value: `${w.processedCount ?? 0} / ${w.failedCount ?? 0}` },
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-xl font-bold text-gray-900">SMTP &amp; Email Automation Command Center</h1>
          <p className="text-xs text-gray-500">Real-time delivery metrics, provider health, queue worker, and automation telemetry</p>
        </div>
        <button
          type="button"
          onClick={load}
          className="px-3 py-1.5 rounded-lg bg-gray-100 hover:bg-gray-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh</span>
        </button>
      </div>

      <SmtpSubNav />

      {/* Real-time Alerts */}
      {Array.isArray(data?.alerts) && data.alerts.length > 0 && (
        <div className="space-y-2">
          {data.alerts.map((a: any, i: number) => (
            <div
              key={i}
              className={`p-3 rounded-xl border text-xs font-semibold flex items-center gap-2 ${
                a.level === 'error' ? 'bg-red-50 border-red-200 text-red-800' : 'bg-amber-50 border-amber-200 text-amber-800'
              }`}
            >
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{a.message}</span>
            </div>
          ))}
        </div>
      )}

      {/* System Infrastructure Health */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
        <div className="bg-white border border-gray-200 rounded-xl p-3 flex items-center gap-3">
          <CheckCircle2 className="w-5 h-5 text-emerald-600" />
          <div>
            <div className="text-[11px] text-gray-500">PostgreSQL Database</div>
            <div className="text-sm font-bold text-gray-900">{data?.dbHealthy ? 'Healthy (Connected)' : 'Checking...'}</div>
          </div>
        </div>
        <div className="bg-white border border-gray-200 rounded-xl p-3 flex items-center gap-3">
          <Activity className={`w-5 h-5 ${w.running && !w.paused ? 'text-emerald-600' : 'text-amber-600'}`} />
          <div>
            <div className="text-[11px] text-gray-500">Queue Worker Status</div>
            <div className="text-sm font-bold text-gray-900">{w.paused ? 'Paused' : w.running ? 'Running' : 'Stopped'}</div>
          </div>
        </div>
        <div className="bg-white border border-gray-200 rounded-xl p-3 flex items-center gap-3">
          <Cpu className="w-5 h-5 text-blue-600" />
          <div>
            <div className="text-[11px] text-gray-500">Server CPU Load / RAM</div>
            <div className="text-sm font-bold text-gray-900">{w.cpuLoad1m ?? 0} load • {w.ramUsedPercent ?? 0}% RAM</div>
          </div>
        </div>
        <div className="bg-white border border-gray-200 rounded-xl p-3 flex items-center gap-3">
          <Server className="w-5 h-5 text-indigo-600" />
          <div>
            <div className="text-[11px] text-gray-500">Active SMTP Providers</div>
            <div className="text-sm font-bold text-gray-900">{k.activeProviders ?? 0} Active</div>
          </div>
        </div>
      </div>

      {/* All Email & Automation KPIs */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-2.5">
        {kpiCards.map((c) => (
          <div key={c.label} className="bg-white border border-gray-200 rounded-xl p-3">
            <div className="text-[11px] text-gray-500 truncate">{c.label}</div>
            <div className="text-lg font-extrabold text-gray-900 mt-0.5">{c.value}</div>
          </div>
        ))}
      </div>

      {/* Provider Performance & Live Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-white border border-gray-200 rounded-xl p-4 space-y-2.5">
          <h3 className="text-sm font-bold text-gray-900">Provider-Wise Performance</h3>
          {(data?.providers || []).map((p: any) => (
            <div key={p.id} className="p-2.5 rounded-lg bg-gray-50 border border-gray-200 flex items-center justify-between text-xs">
              <div>
                <div className="font-bold text-gray-900">{p.name} ({p.preset})</div>
                <div className="text-[11px] text-gray-500">{p.host}:{p.port} • Sent: {p.sentToday}/{p.dailyLimit}</div>
              </div>
              <span className={`px-2 py-0.5 rounded font-bold uppercase text-[10px] ${
                p.healthStatus === 'healthy' ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-700'
              }`}>
                {p.healthStatus} {p.lastLatencyMs ? `(${p.lastLatencyMs}ms)` : ''}
              </span>
            </div>
          ))}
        </div>

        <div className="bg-white border border-gray-200 rounded-xl p-4 space-y-2.5">
          <h3 className="text-sm font-bold text-gray-900">Live Email Activity</h3>
          {(data?.recentLogs || []).length === 0 ? (
            <p className="text-xs text-gray-500">No emails sent yet.</p>
          ) : (
            (data?.recentLogs || []).slice(0, 8).map((l: any) => (
              <div key={l.id} className="p-2 rounded-lg bg-gray-50 border border-gray-200 flex items-center justify-between text-xs">
                <div className="min-w-0">
                  <div className="font-semibold text-gray-900 truncate">{l.toEmail} — {l.subject}</div>
                  <div className="text-[11px] text-gray-500">{l.providerName || 'System'} • {l.latencyMs || 0} ms</div>
                </div>
                <span className={`px-2 py-0.5 rounded font-bold uppercase text-[10px] ${
                  l.status === 'delivered' || l.status === 'opened' ? 'bg-emerald-100 text-emerald-700' :
                  l.status === 'failed' || l.status === 'bounced' ? 'bg-red-100 text-red-700' : 'bg-blue-100 text-blue-700'
                }`}>
                  {l.status}
                </span>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
