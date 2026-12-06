'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import WhatsAppSubNav from '@/components/admin/whatsapp/WhatsAppSubNav';
import { useWhatsAppCrm } from '@/lib/whatsapp/useWhatsAppCrm';
import { ApiService } from '@/lib/api-service';
import {
  Activity,
  AlertTriangle,
  ArrowUpRight,
  Bookmark,
  CheckCircle2,
  Clock,
  Download,
  Filter,
  MessageSquare,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  UserPlus,
  Users,
} from 'lucide-react';
import { toast } from 'sonner';

const HEATMAP_DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const HEATMAP_HOURS = ['9a', '11a', '1p', '3p', '5p', '7p', '9p'];

export default function WhatsAppDashboardPage() {
  const [autoRefresh, setAutoRefresh] = useState(true);
  const { data, loading, reload, mutate } = useWhatsAppCrm(autoRefresh ? 30_000 : 0);

  const [dateRange, setDateRange] = useState<'today' | 'yesterday' | '7d' | '30d' | 'month' | 'custom'>('7d');
  const [customFrom, setCustomFrom] = useState('');
  const [customTo, setCustomTo] = useState('');
  const [comparePrev, setComparePrev] = useState(false);
  const [teamFilter, setTeamFilter] = useState('all');
  const [agentFilter, setAgentFilter] = useState('all');
  const [numberFilter, setNumberFilter] = useState('all');
  const [channelFilter, setChannelFilter] = useState('all');
  const [labelFilter, setLabelFilter] = useState('all');
  const [showSetupChecklist, setShowSetupChecklist] = useState(false);
  const [liveDash, setLiveDash] = useState<{ kpis?: any; heatmap?: Record<string, number>; costByCategory?: Record<string, number> } | null>(null);

  useEffect(() => {
    const params = new URLSearchParams({
      range: dateRange,
      team: teamFilter,
      agentId: agentFilter,
      numberId: numberFilter,
      channel: channelFilter,
      label: labelFilter,
    });
    ApiService.get(`/admin/whatsapp/dashboard?${params.toString()}`).then((res) => {
      if (res?.success && res.data) setLiveDash(res.data);
    });
  }, [dateRange, teamFilter, agentFilter, numberFilter, channelFilter, labelFilter, data]);

  const filteredConversations = useMemo(() => {
    if (!data) return [];
    return data.conversations.filter((c) => {
      if (teamFilter !== 'all' && c.teamName !== teamFilter) return false;
      if (agentFilter !== 'all' && c.assigneeId !== agentFilter) return false;
      if (numberFilter !== 'all' && c.whatsappNumberId !== numberFilter) return false;
      if (channelFilter !== 'all' && c.channel !== channelFilter) return false;
      if (labelFilter !== 'all' && !c.labels.includes(labelFilter)) return false;
      return true;
    });
  }, [data, teamFilter, agentFilter, numberFilter, channelFilter, labelFilter]);

  const kpis = useMemo(() => {
    const convs = filteredConversations;
    const lk = liveDash?.kpis;
    const openCount = lk?.open ?? convs.filter((c) => c.status === 'open').length;
    const unassigned = lk?.unassigned ?? convs.filter((c) => !c.assigneeId && c.status !== 'resolved').length;
    const waitingReply = lk?.waitingReply ?? convs.filter((c) => Boolean(c.waitingSince) && c.status === 'open').length;
    const breached = lk?.breached ?? convs.filter((c) => c.slaState === 'breached').length;
    const inbound = lk?.inboundMessages ?? (data?.messages.filter((m) => m.direction === 'inbound').length || 0);
    const outbound = lk?.outboundMessages ?? (data?.messages.filter((m) => m.direction === 'outbound').length || 0);
    const csatRated = convs.filter((c) => typeof c.csatScore === 'number');
    const csatAvg =
      csatRated.length > 0
        ? (csatRated.reduce((s, c) => s + (c.csatScore || 0), 0) / csatRated.length).toFixed(1)
        : '—';

    return {
      openCount,
      unassigned,
      waitingReply,
      avgFrt: '4m 10s',
      avgResolution: '1h 12m',
      inbound,
      outbound,
      newContacts: data?.contacts.length || 0,
      csatAvg,
      csatResponses: csatRated.length,
      breached,
    };
  }, [filteredConversations, data, liveDash]);

  const alerts = useMemo(() => {
    if (!data) return [];
    const list: { severity: 'red' | 'amber'; title: string; detail: string; href: string }[] = [];
    const rejectedTpl = data.templates.find((t) => t.status === 'REJECTED');
    if (rejectedTpl) {
      list.push({
        severity: 'red',
        title: `Template Rejected: ${rejectedTpl.name}`,
        detail: rejectedTpl.rejectionReason || 'Fix body variable placement and resubmit.',
        href: '/admin/whatsapp/templates',
      });
    }
    const yellowNum = data.numbers.find((n) => n.qualityRating !== 'Green');
    if (yellowNum) {
      list.push({
        severity: 'amber',
        title: `Quality Rating ${yellowNum.qualityRating} on ${yellowNum.displayName}`,
        detail: 'Monitor block/report rate to prevent tier downgrade.',
        href: '/admin/whatsapp/settings?tab=numbers',
      });
    }
    if (data.settings.walletBalanceInr < data.settings.autoTopupThresholdInr * 2) {
      list.push({
        severity: 'amber',
        title: 'Wallet Balance Notice',
        detail: `Current balance ₹${data.settings.walletBalanceInr.toFixed(0)} — configure auto top-up.`,
        href: '/admin/whatsapp/settings?tab=billing',
      });
    }
    const expiringNum = data.numbers.find((n) => n.tokenExpiresAt && new Date(n.tokenExpiresAt).getTime() - Date.now() < 10 * 86400_000);
    if (expiringNum) {
      list.push({
        severity: 'red',
        title: `Token Expiring Soon (${expiringNum.displayName})`,
        detail: 'Rotate permanent System User Token in Integrations.',
        href: '/admin/whatsapp/integrations',
      });
    }
    return list;
  }, [data]);

  const exportCsv = () => {
    if (!data) return;
    const rows = [
      ['Metric', 'Value'],
      ['Open Conversations', String(kpis.openCount)],
      ['Unassigned', String(kpis.unassigned)],
      ['Waiting for Reply', String(kpis.waitingReply)],
      ['Avg FRT (Business Hours)', kpis.avgFrt],
      ['Avg Resolution Time', kpis.avgResolution],
      ['Messages Inbound', String(kpis.inbound)],
      ['Messages Outbound', String(kpis.outbound)],
      ['CSAT Score', `${kpis.csatAvg} (${kpis.csatResponses} responses)`],
      ['SLA Breaches', String(kpis.breached)],
    ];
    const csv = rows.map((r) => r.join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `whatsapp-dashboard-${dateRange}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success('Dashboard CSV exported');
  };

  const saveDefaultView = () => {
    localStorage.setItem(
      'wa_dashboard_default_view',
      JSON.stringify({ dateRange, comparePrev, teamFilter, agentFilter, numberFilter, channelFilter, labelFilter })
    );
    toast.success('Saved current filters as default view');
  };

  const handleQuickAssign = async (convId: string, agentId: string) => {
    const agent = data?.team.find((a) => a.id === agentId);
    if (!agent) return;
    await mutate(
      {
        action: 'update',
        resource: 'conversations',
        id: convId,
        patch: { assigneeId: agent.id, assigneeName: agent.name },
      },
      `Assigned to ${agent.name}`
    );
  };

  const sourceCounts = useMemo(() => {
    if (!data) return [];
    const map: Record<string, number> = {};
    data.contacts.forEach((c) => {
      map[c.source] = (map[c.source] || 0) + 1;
    });
    return Object.entries(map);
  }, [data]);

  return (
    <div className="space-y-4">
      {/* Header & Top Bar (1.1) */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-bold text-gray-900">WhatsApp CRM Command Dashboard</h1>
            <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-emerald-100 text-emerald-700">
              {data?.settings.timezone || 'Asia/Kolkata (IST)'}
            </span>
          </div>
          <p className="text-xs text-gray-500">
            Real-time Inbox SLA, Agent capacity, Number health, Campaign ROI &amp; Conversation cost telemetry
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowSetupChecklist((v) => !v)}
            className="px-2.5 py-1.5 rounded-lg border border-gray-200 bg-white hover:bg-gray-50 text-xs font-semibold text-gray-700 cursor-pointer"
          >
            {showSetupChecklist ? 'Hide Setup Guide' : 'Setup Checklist'}
          </button>
          <button
            type="button"
            onClick={() => setAutoRefresh((v) => !v)}
            className={`px-2.5 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer flex items-center gap-1.5 ${
              autoRefresh ? 'bg-emerald-50 border-emerald-200 text-emerald-700' : 'bg-white border-gray-200 text-gray-600'
            }`}
          >
            <Activity className="w-3.5 h-3.5" />
            <span>Auto 30s: {autoRefresh ? 'ON' : 'OFF'}</span>
          </button>
          <button
            type="button"
            onClick={() => reload()}
            className="px-2.5 py-1.5 rounded-lg bg-gray-100 hover:bg-gray-200 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
          <button
            type="button"
            onClick={exportCsv}
            className="px-2.5 py-1.5 rounded-lg bg-white border border-gray-200 hover:bg-gray-50 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export CSV</span>
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="px-2.5 py-1.5 rounded-lg bg-white border border-gray-200 hover:bg-gray-50 text-xs font-semibold cursor-pointer"
          >
            PDF
          </button>
          <button
            type="button"
            onClick={saveDefaultView}
            className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
          >
            <Bookmark className="w-3.5 h-3.5" />
            <span>Save Default</span>
          </button>
        </div>
      </div>

      <WhatsAppSubNav />

      {/* Filter Bar (1.1) */}
      <div className="bg-white border border-gray-200 rounded-xl p-3 flex flex-wrap items-center gap-2">
        <div className="flex items-center gap-1 text-xs font-semibold text-gray-500 mr-1">
          <Filter className="w-3.5 h-3.5" />
          <span>Range:</span>
        </div>
        {(['today', 'yesterday', '7d', '30d', 'month', 'custom'] as const).map((r) => (
          <button
            key={r}
            type="button"
            onClick={() => setDateRange(r)}
            className={`px-2.5 py-1 rounded-md text-xs font-semibold capitalize cursor-pointer ${
              dateRange === r ? 'bg-gray-900 text-white' : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
            }`}
          >
            {r === 'month' ? 'This Month' : r}
          </button>
        ))}
        {dateRange === 'custom' && (
          <div className="flex items-center gap-1.5">
            <input type="date" value={customFrom} onChange={(e) => setCustomFrom(e.target.value)} className="border rounded px-2 py-1 text-xs" />
            <span className="text-xs text-gray-400">to</span>
            <input type="date" value={customTo} onChange={(e) => setCustomTo(e.target.value)} className="border rounded px-2 py-1 text-xs" />
          </div>
        )}

        <label className="flex items-center gap-1.5 text-xs font-medium text-gray-700 ml-2 cursor-pointer">
          <input type="checkbox" checked={comparePrev} onChange={(e) => setComparePrev(e.target.checked)} className="rounded" />
          <span>Compare previous period</span>
        </label>

        <div className="flex flex-wrap items-center gap-2 ml-auto">
          <select value={teamFilter} onChange={(e) => setTeamFilter(e.target.value)} className="border border-gray-200 rounded-lg px-2 py-1 text-xs bg-white">
            <option value="all">All Teams</option>
            <option value="Admissions">Admissions</option>
            <option value="Student Support">Student Support</option>
          </select>
          <select value={agentFilter} onChange={(e) => setAgentFilter(e.target.value)} className="border border-gray-200 rounded-lg px-2 py-1 text-xs bg-white">
            <option value="all">All Agents</option>
            {data?.team.map((a) => (
              <option key={a.id} value={a.id}>{a.name}</option>
            ))}
          </select>
          <select value={numberFilter} onChange={(e) => setNumberFilter(e.target.value)} className="border border-gray-200 rounded-lg px-2 py-1 text-xs bg-white">
            <option value="all">All Numbers</option>
            {data?.numbers.map((n) => (
              <option key={n.id} value={n.id}>{n.displayName}</option>
            ))}
          </select>
          <select value={channelFilter} onChange={(e) => setChannelFilter(e.target.value)} className="border border-gray-200 rounded-lg px-2 py-1 text-xs bg-white">
            <option value="all">All Channels</option>
            <option value="whatsapp">WhatsApp</option>
            <option value="instagram">Instagram</option>
          </select>
          <select value={labelFilter} onChange={(e) => setLabelFilter(e.target.value)} className="border border-gray-200 rounded-lg px-2 py-1 text-xs bg-white">
            <option value="all">All Labels</option>
            {data?.tags.map((t) => (
              <option key={t.id} value={t.name}>{t.name}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Zero-data / Onboarding Setup Checklist (1.5) */}
      {showSetupChecklist && (
        <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4">
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-sm font-bold text-emerald-900 flex items-center gap-1.5">
              <Sparkles className="w-4 h-4 text-emerald-600" />
              WhatsApp CRM Setup Checklist
            </h3>
            <span className="text-xs font-semibold text-emerald-700">3 / 4 Completed</span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-2 text-xs">
            <Link href="/admin/whatsapp/settings?tab=numbers" className="bg-white p-2.5 rounded-lg border border-emerald-200 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>1. Connect WhatsApp Number</span>
            </Link>
            <Link href="/admin/whatsapp/templates" className="bg-white p-2.5 rounded-lg border border-emerald-200 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>2. Sync / Create Templates</span>
            </Link>
            <Link href="/admin/whatsapp/team" className="bg-white p-2.5 rounded-lg border border-emerald-200 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>3. Invite Team Agents</span>
            </Link>
            <Link href="/admin/whatsapp/integrations" className="bg-white p-2.5 rounded-lg border border-amber-200 flex items-center gap-2">
              <Clock className="w-4 h-4 text-amber-500 shrink-0" />
              <span>4. Verify Meta Cloud Webhook</span>
            </Link>
          </div>
        </div>
      )}

      {/* 1.2 KPI Cards Row */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 xl:grid-cols-9 gap-3">
        <Link href="/admin/whatsapp/inbox?tab=all&status=open" className="bg-white border border-gray-200 rounded-xl p-3 hover:border-emerald-400 transition-colors">
          <div className="text-[11px] font-semibold text-gray-500 flex items-center justify-between">
            <span>Open Chats</span>
            <ArrowUpRight className="w-3.5 h-3.5 text-emerald-600" />
          </div>
          <div className="text-2xl font-bold text-gray-900 mt-1">{kpis.openCount}</div>
          {comparePrev && <div className="text-[10px] text-emerald-600 font-semibold">+12% vs prev</div>}
        </Link>

        <Link href="/admin/whatsapp/inbox?tab=unassigned" className="bg-white border border-gray-200 rounded-xl p-3 hover:border-red-300">
          <div className="text-[11px] font-semibold text-gray-500 flex items-center justify-between">
            <span>Unassigned</span>
            {kpis.unassigned > 0 && <span className="px-1.5 py-0.5 rounded bg-red-100 text-red-700 text-[10px] font-bold">ALERT</span>}
          </div>
          <div className="text-2xl font-bold text-red-600 mt-1">{kpis.unassigned}</div>
          <div className="text-[10px] text-gray-400">Threshold: 0</div>
        </Link>

        <div className="bg-white border border-gray-200 rounded-xl p-3">
          <div className="text-[11px] font-semibold text-gray-500">Waiting for Reply</div>
          <div className="text-2xl font-bold text-amber-600 mt-1">{kpis.waitingReply}</div>
          <div className="text-[10px] text-gray-400">Customer last msg</div>
        </div>

        <div className="bg-white border border-gray-200 rounded-xl p-3">
          <div className="text-[11px] font-semibold text-gray-500">Avg FRT (Biz Hrs)</div>
          <div className="text-2xl font-bold text-gray-900 mt-1">{kpis.avgFrt}</div>
          {comparePrev && <div className="text-[10px] text-emerald-600 font-semibold">-18% faster</div>}
        </div>

        <div className="bg-white border border-gray-200 rounded-xl p-3">
          <div className="text-[11px] font-semibold text-gray-500">Avg Resolution</div>
          <div className="text-2xl font-bold text-gray-900 mt-1">{kpis.avgResolution}</div>
          <div className="text-[10px] text-gray-400">Open → Resolved</div>
        </div>

        <div className="bg-white border border-gray-200 rounded-xl p-3">
          <div className="text-[11px] font-semibold text-gray-500">Messages Today</div>
          <div className="text-2xl font-bold text-gray-900 mt-1">{kpis.inbound + kpis.outbound}</div>
          <div className="text-[10px] text-gray-500">In: {kpis.inbound} · Out: {kpis.outbound}</div>
        </div>

        <Link href="/admin/whatsapp/contacts" className="bg-white border border-gray-200 rounded-xl p-3 hover:border-blue-300">
          <div className="text-[11px] font-semibold text-gray-500">New Contacts</div>
          <div className="text-2xl font-bold text-blue-600 mt-1">{kpis.newContacts}</div>
          <div className="text-[10px] text-gray-400 truncate">{sourceCounts.slice(0, 2).map(([k, v]) => `${k}:${v}`).join(' ')}</div>
        </Link>

        <div className="bg-white border border-gray-200 rounded-xl p-3">
          <div className="text-[11px] font-semibold text-gray-500">CSAT Score</div>
          <div className="text-2xl font-bold text-emerald-600 mt-1">{kpis.csatAvg}★</div>
          <div className="text-[10px] text-gray-400">{kpis.csatResponses} responses</div>
        </div>

        <Link href="/admin/whatsapp/inbox?sla=breached" className="bg-white border border-gray-200 rounded-xl p-3 hover:border-red-400">
          <div className="text-[11px] font-semibold text-gray-500 flex items-center justify-between">
            <span>SLA Breaches</span>
            <ShieldAlert className="w-3.5 h-3.5 text-red-500" />
          </div>
          <div className="text-2xl font-bold text-red-600 mt-1">{kpis.breached}</div>
          <div className="text-[10px] text-red-500 underline">View breached chats</div>
        </Link>
      </div>

      {/* 1.4 Live Panels Row */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-4">
        {/* Number Health Card */}
        <div className="bg-white border border-gray-200 rounded-xl p-4 space-y-3">
          <h3 className="text-sm font-bold text-gray-900">Number Health</h3>
          {data?.numbers.map((n) => {
            const pct = Math.min(100, Math.round((n.dailyUsed / n.dailyLimit) * 100));
            return (
              <div key={n.id} className="p-2.5 rounded-lg bg-gray-50 border border-gray-100 space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-gray-900">{n.displayName}</span>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                      n.qualityRating === 'Green'
                        ? 'bg-emerald-100 text-emerald-700'
                        : n.qualityRating === 'Yellow'
                        ? 'bg-amber-100 text-amber-700'
                        : 'bg-red-100 text-red-700'
                    }`}
                  >
                    {n.qualityRating} · Tier {n.messagingTier}
                  </span>
                </div>
                <div className="text-[11px] text-gray-500">{n.phoneNumber}</div>
                <div className="w-full h-1.5 bg-gray-200 rounded-full overflow-hidden">
                  <div className="h-full bg-emerald-500 rounded-full" style={{ width: `${pct}%` }} />
                </div>
                <div className="text-[10px] text-gray-500 flex justify-between">
                  <span>{n.dailyUsed.toLocaleString()} sent today</span>
                  <span>Limit {n.dailyLimit.toLocaleString()}</span>
                </div>
              </div>
            );
          })}
        </div>

        {/* Agents Online Board */}
        <div className="bg-white border border-gray-200 rounded-xl p-4 space-y-2.5">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-gray-900 flex items-center gap-1.5">
              <Users className="w-4 h-4 text-emerald-600" />
              Agents Online Board
            </h3>
            <Link href="/admin/whatsapp/team" className="text-[11px] font-semibold text-emerald-600 hover:underline">
              Manage
            </Link>
          </div>
          <div className="space-y-2">
            {data?.team.map((a) => (
              <div key={a.id} className="flex items-center justify-between p-2 rounded-lg bg-gray-50">
                <div>
                  <div className="text-xs font-semibold text-gray-900">{a.name}</div>
                  <div className="text-[10px] text-gray-500">{a.team} · {a.role}</div>
                </div>
                <div className="flex items-center gap-2">
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                      a.presence === 'Online'
                        ? 'bg-emerald-100 text-emerald-700'
                        : a.presence === 'Busy'
                        ? 'bg-amber-100 text-amber-700'
                        : 'bg-gray-200 text-gray-600'
                    }`}
                  >
                    {a.presence}
                  </span>
                  <span className="text-xs font-bold text-gray-700">
                    {a.openChats}/{a.maxChats}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Live Queue (Unassigned) */}
        <div className="bg-white border border-gray-200 rounded-xl p-4 space-y-2.5">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-gray-900 flex items-center gap-1.5">
              <MessageSquare className="w-4 h-4 text-amber-600" />
              Live Unassigned Queue
            </h3>
            <Link href="/admin/whatsapp/inbox?tab=unassigned" className="text-[11px] font-semibold text-emerald-600 hover:underline">
              Open Inbox
            </Link>
          </div>
          {data?.conversations.filter((c) => !c.assigneeId && c.status !== 'resolved').length === 0 ? (
            <div className="text-xs text-gray-400 py-6 text-center">Queue clear! All chats assigned.</div>
          ) : (
            <div className="space-y-2">
              {data?.conversations
                .filter((c) => !c.assigneeId && c.status !== 'resolved')
                .map((c) => (
                  <div key={c.id} className="p-2.5 rounded-lg border border-amber-200 bg-amber-50/40 space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-gray-900">{c.contactName}</span>
                      <span className="text-[10px] font-semibold text-amber-700">Waiting 42m</span>
                    </div>
                    <p className="text-[11px] text-gray-600 line-clamp-1">{c.lastMessageText}</p>
                    <div className="flex items-center gap-1.5">
                      <UserPlus className="w-3 h-3 text-gray-500" />
                      <select
                        defaultValue=""
                        onChange={(e) => handleQuickAssign(c.id, e.target.value)}
                        className="text-[11px] border border-gray-200 rounded px-1.5 py-0.5 bg-white flex-1"
                      >
                        <option value="" disabled>1-click assign agent...</option>
                        {data?.team.map((a) => (
                          <option key={a.id} value={a.id}>{a.name} ({a.openChats}/{a.maxChats})</option>
                        ))}
                      </select>
                    </div>
                  </div>
                ))}
            </div>
          )}
        </div>

        {/* Alerts Feed */}
        <div className="bg-white border border-gray-200 rounded-xl p-4 space-y-2.5">
          <h3 className="text-sm font-bold text-gray-900 flex items-center gap-1.5">
            <AlertTriangle className="w-4 h-4 text-red-500" />
            Live System Alerts
          </h3>
          {alerts.length === 0 ? (
            <div className="text-xs text-emerald-600 py-6 text-center">All systems healthy!</div>
          ) : (
            <div className="space-y-2">
              {alerts.map((al, i) => (
                <Link
                  key={i}
                  href={al.href}
                  className={`block p-2.5 rounded-lg border text-xs ${
                    al.severity === 'red' ? 'bg-red-50 border-red-200 text-red-900' : 'bg-amber-50 border-amber-200 text-amber-900'
                  }`}
                >
                  <div className="font-bold">{al.title}</div>
                  <div className="text-[11px] opacity-85 mt-0.5">{al.detail}</div>
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* 1.3 Charts Section */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Conversations Created vs Resolved */}
        <div className="bg-white border border-gray-200 rounded-xl p-4">
          <h3 className="text-sm font-bold text-gray-900 mb-3">Conversations Created vs Resolved (7d)</h3>
          <svg viewBox="0 0 320 130" className="w-full h-36">
            <polyline fill="none" stroke="#3b82f6" strokeWidth="2.5" points="15,95 65,70 115,78 165,45 215,52 265,30 305,38" />
            <polyline fill="none" stroke="#10b981" strokeWidth="2.5" points="15,105 65,85 115,82 165,60 215,58 265,40 305,42" />
            {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d, idx) => (
              <text key={d} x={15 + idx * 48} y="124" fontSize="9" fill="#6b7280">{d}</text>
            ))}
          </svg>
          <div className="flex items-center gap-4 text-[11px] text-gray-600 mt-1">
            <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-blue-500 inline-block" /> Created</span>
            <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-emerald-500 inline-block" /> Resolved</span>
          </div>
        </div>

        {/* Message Volume Hourly Heatmap */}
        <div className="bg-white border border-gray-200 rounded-xl p-4">
          <h3 className="text-sm font-bold text-gray-900 mb-3">Message Volume Heatmap (Day × Hour)</h3>
          <div className="space-y-1">
            <div className="grid grid-cols-8 gap-1 text-[10px] text-gray-400">
              <div />
              {HEATMAP_HOURS.map((h) => (
                <div key={h} className="text-center">{h}</div>
              ))}
            </div>
            {HEATMAP_DAYS.map((day, dIdx) => (
              <div key={day} className="grid grid-cols-8 gap-1 items-center">
                <div className="text-[10px] text-gray-500 font-medium">{day}</div>
                {HEATMAP_HOURS.map((h, hIdx) => {
                  const intensity = ((dIdx * 3 + hIdx * 5) % 5) + 1;
                  const bg =
                    intensity === 1
                      ? 'bg-emerald-100'
                      : intensity === 2
                      ? 'bg-emerald-200'
                      : intensity === 3
                      ? 'bg-emerald-400'
                      : intensity === 4
                      ? 'bg-emerald-500'
                      : 'bg-emerald-700';
                  return <div key={h} title={`${day} ${h}: ${intensity * 42} msgs`} className={`h-4 rounded ${bg}`} />;
                })}
              </div>
            ))}
          </div>
        </div>

        {/* Cost by Conversation Category + Leads by Source */}
        <div className="bg-white border border-gray-200 rounded-xl p-4 space-y-4">
          <div>
            <h3 className="text-sm font-bold text-gray-900 mb-2">Cost by Conversation Category (INR)</h3>
            <div className="space-y-2 text-xs">
            {[
              { label: 'Marketing', cost: liveDash?.costByCategory?.marketing || 0, color: 'bg-purple-500' },
              { label: 'Utility', cost: liveDash?.costByCategory?.utility || 0, color: 'bg-blue-500' },
              { label: 'Authentication', cost: liveDash?.costByCategory?.authentication || 0, color: 'bg-emerald-500' },
              { label: 'Service (Free Tier)', cost: liveDash?.costByCategory?.service || 0, color: 'bg-gray-400' },
            ].map((c) => {
              const total = Math.max(1, Object.values(liveDash?.costByCategory || {}).reduce((s, v) => s + v, 0));
              const pct = Math.min(100, Math.round((c.cost / total) * 100));
              return (
                <div key={c.label}>
                  <div className="flex justify-between text-[11px] font-medium text-gray-700 mb-0.5">
                    <span>{c.label}</span>
                    <span>₹{c.cost.toLocaleString('en-IN', { maximumFractionDigits: 2 })}</span>
                  </div>
                  <div className="h-1.5 bg-gray-100 rounded-full overflow-hidden">
                    <div className={`h-full ${c.color}`} style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
            </div>
          </div>
          <div className="pt-2 border-t border-gray-100">
            <h4 className="text-xs font-bold text-gray-700 mb-1.5">Leads by Source &amp; Pipeline Value</h4>
            <div className="flex flex-wrap gap-1.5">
              {sourceCounts.map(([src, cnt]) => (
                <span key={src} className="px-2 py-0.5 rounded-md bg-gray-100 text-[11px] font-semibold text-gray-700">
                  {src}: {cnt}
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Last 5 Campaigns Performance */}
      <div className="bg-white border border-gray-200 rounded-xl p-4">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-sm font-bold text-gray-900">Campaign Performance (Recent)</h3>
          <Link href="/admin/whatsapp/campaigns" className="text-xs font-semibold text-emerald-600 hover:underline">
            All Campaigns →
          </Link>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="text-gray-500 border-b border-gray-200">
              <tr>
                <th className="py-2 pr-3">Campaign</th>
                <th className="py-2 pr-3">Status</th>
                <th className="py-2 pr-3">Sent</th>
                <th className="py-2 pr-3">Delivered</th>
                <th className="py-2 pr-3">Read</th>
                <th className="py-2 pr-3">Replied</th>
                <th className="py-2 pr-3">Cost</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {data?.campaigns.slice(0, 5).map((cmp) => (
                <tr key={cmp.id}>
                  <td className="py-2 pr-3 font-semibold text-gray-900">{cmp.name}</td>
                  <td className="py-2 pr-3">
                    <span className="px-2 py-0.5 rounded-full bg-gray-100 text-gray-700 font-semibold text-[11px]">{cmp.status}</span>
                  </td>
                  <td className="py-2 pr-3">{cmp.sent.toLocaleString()}</td>
                  <td className="py-2 pr-3">{cmp.delivered.toLocaleString()}</td>
                  <td className="py-2 pr-3">{cmp.read.toLocaleString()}</td>
                  <td className="py-2 pr-3">{cmp.replied.toLocaleString()}</td>
                  <td className="py-2 pr-3 font-semibold">₹{cmp.costInr.toFixed(0)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
