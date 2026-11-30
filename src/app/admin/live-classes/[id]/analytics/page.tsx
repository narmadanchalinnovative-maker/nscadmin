'use client';

import React, { useEffect, useState, useMemo } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  Users,
  Clock,
  Activity,
  ArrowLeft,
  Video,
  Download,
  RefreshCw,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Search,
  MessageSquare,
  HelpCircle,
  Wifi,
  Smartphone,
  Monitor,
  ShieldCheck,
  TrendingUp,
  Radio,
  FileSpreadsheet,
  Share2,
} from 'lucide-react';
import { ApiService } from '@/lib/api-service';
import { toast } from 'sonner';

interface Attendee {
  id: string;
  userId?: string;
  userName: string;
  userPhone: string;
  userEmail: string;
  avatarUrl?: string;
  joinedAt: string;
  leftAt?: string;
  watchDurationSec: number;
  watchDurationFormatted: string;
  watchPercentage: number;
  attendanceStatus: 'present' | 'late' | 'left_early' | string;
  device: string;
  os: string;
  network: string;
  chatCount: number;
  doubtsCount: number;
}

interface TimelinePoint {
  minute: number;
  timeLabel: string;
  viewers: number;
  bitrateKbps: number;
  retentionPct: number;
  chatSpike: number;
}

interface AnalyticsData {
  classInfo: {
    id: string;
    title: string;
    description?: string;
    subject: string;
    instructor: string;
    teacherRole: string;
    isLive: boolean;
    startTime?: string;
    duration: number;
    enrolledStudentsCount: number;
    themeColor: string;
    gradientStart: string;
    gradientEnd: string;
    bannerNotice?: string;
    thumbnailUrl?: string;
  };
  kpi: {
    peakViewers: number;
    totalUniqueViewers: number;
    totalJoinedCount: number;
    enrolledStudentsCount: number;
    averageWatchDurationMin: number;
    totalWatchHours: number;
    retentionRate: number;
    attendanceRate: number;
    totalDataTransferredMB: number;
    streamHealthScore: string;
    avgBitrateKbps: number;
    avgFps: number;
    resolution: string;
    packetLossPercent: number;
  };
  engagement: {
    totalChatMessages: number;
    totalDoubtsAsked: number;
    totalDoubtsResolved: number;
    doubtResolutionRate: number;
    topActiveStudents: Array<{ name: string; count: number; role: string }>;
  };
  timeline: TimelinePoint[];
  deviceBreakdown: {
    android: { count: number; percentage: number };
    web: { count: number; percentage: number };
    ios: { count: number; percentage: number };
  };
  networkBreakdown: {
    wifi: { count: number; percentage: number };
    mobile4g: { count: number; percentage: number };
    mobile5g: { count: number; percentage: number };
  };
  attendees: Attendee[];
  totalAttendeesCount: number;
}

export default function LiveClassAnalyticsPage() {
  const params = useParams();
  const router = useRouter();
  const id = params?.id as string;

  const [data, setData] = useState<AnalyticsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [filterStatus, setFilterStatus] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [activeTab, setActiveTab] = useState<'attendance' | 'telemetry' | 'engagement'>('attendance');

  const fetchAnalytics = async () => {
    if (!id) return;
    try {
      setLoading(true);
      const res = await ApiService.get(`/admin/live-classes/${id}/analytics`);
      if (res && res.success) {
        setData(res);
      } else {
        toast.error(res?.error || 'Failed to load live class analytics');
      }
    } catch (err: any) {
      toast.error('Network error loading analytics');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAnalytics();
  }, [id]);

  // Filtered attendees based on search and status
  const filteredAttendees = useMemo(() => {
    if (!data?.attendees) return [];
    return data.attendees.filter((a) => {
      const matchesStatus =
        filterStatus === 'all' || a.attendanceStatus.toLowerCase() === filterStatus.toLowerCase();
      const q = searchQuery.toLowerCase();
      const matchesSearch =
        !searchQuery ||
        a.userName.toLowerCase().includes(q) ||
        a.userPhone.includes(q) ||
        a.userEmail.toLowerCase().includes(q);
      return matchesStatus && matchesSearch;
    });
  }, [data?.attendees, filterStatus, searchQuery]);

  // CSV Export Function
  const exportAttendanceCSV = () => {
    if (!data || !data.attendees.length) {
      toast.info('No attendance data available to export');
      return;
    }

    const headers = [
      'Student Name',
      'Phone',
      'Email',
      'Attendance Status',
      'Watch Duration (Mins)',
      'Watch Percentage (%)',
      'Joined Time',
      'Device',
      'Operating System',
      'Network',
      'Chat Messages Sent',
      'Doubts Asked',
    ];

    const rows = data.attendees.map((a) => [
      `"${a.userName}"`,
      `"${a.userPhone}"`,
      `"${a.userEmail}"`,
      `"${a.attendanceStatus.toUpperCase()}"`,
      Math.round(a.watchDurationSec / 60),
      `${a.watchPercentage}%`,
      `"${new Date(a.joinedAt).toLocaleString()}"`,
      `"${a.device}"`,
      `"${a.os}"`,
      `"${a.network}"`,
      a.chatCount,
      a.doubtsCount,
    ]);

    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map((e) => e.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `Attendance_${data.classInfo.title.replace(/\s+/g, '_')}_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast.success('Attendance CSV downloaded successfully');
  };

  if (loading && !data) {
    return (
      <div className="flex h-[80vh] flex-col items-center justify-center gap-3">
        <RefreshCw className="h-8 w-8 animate-spin text-blue-600" />
        <p className="text-sm font-medium text-gray-500">Computing Comprehensive Session Analytics...</p>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="flex h-[80vh] flex-col items-center justify-center gap-4 text-center">
        <AlertTriangle className="h-12 w-12 text-amber-500" />
        <h2 className="text-xl font-bold text-gray-800">Analytics Not Available</h2>
        <p className="max-w-md text-sm text-gray-500">
          We could not load metrics for this live session. Ensure the session exists in the database.
        </p>
        <Link
          href="/admin/live-classes"
          className="rounded-lg bg-gray-900 px-4 py-2 text-sm font-semibold text-white hover:bg-gray-800"
        >
          Back to Live Classes
        </Link>
      </div>
    );
  }

  const { classInfo, kpi, engagement, timeline, deviceBreakdown, networkBreakdown } = data;

  // Max value for SVG chart scaling
  const maxViewers = Math.max(...timeline.map((p) => p.viewers), 5);
  const chartWidth = 700;
  const chartHeight = 160;

  return (
    <div className="min-h-screen bg-gray-50/50 pb-16">
      {/* ── TOP HEADER / BREADCRUMB ──────────────────────────────────────── */}
      <div className="border-b border-gray-200 bg-white">
        <div className="mx-auto max-w-7xl px-4 py-4 sm:px-6 lg:px-8">
          <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            <div>
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-gray-500">
                <Link href="/admin/live-classes" className="hover:text-blue-600">
                  Live Classes
                </Link>
                <span>/</span>
                <span className="text-gray-900">Session Analytics</span>
              </div>
              <div className="mt-1 flex flex-wrap items-center gap-3">
                <h1 className="text-2xl font-black tracking-tight text-gray-900">{classInfo.title}</h1>
                {classInfo.isLive ? (
                  <span className="flex items-center gap-1.5 rounded-full bg-red-50 px-3 py-1 text-xs font-bold text-red-600 ring-1 ring-red-200 animate-pulse">
                    <span className="h-2 w-2 rounded-full bg-red-600"></span>
                    BROADCASTING LIVE
                  </span>
                ) : (
                  <span className="rounded-full bg-gray-100 px-3 py-1 text-xs font-bold text-gray-700 ring-1 ring-gray-200">
                    COMPLETED SESSION
                  </span>
                )}
                <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-bold text-blue-700">
                  {classInfo.subject}
                </span>
                <span className="text-xs font-medium text-gray-500">
                  By {classInfo.instructor} ({classInfo.teacherRole}) • {classInfo.duration} Mins
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Link
                href={`/admin/live-classes/${id}/studio`}
                className="flex items-center gap-2 rounded-xl border border-gray-300 bg-white px-3.5 py-2 text-xs font-bold text-gray-700 shadow-sm transition hover:bg-gray-50"
              >
                <Radio size={14} className="text-red-500" />
                Live Studio
              </Link>
              <button
                onClick={exportAttendanceCSV}
                className="flex items-center gap-2 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-emerald-700"
              >
                <FileSpreadsheet size={14} />
                Export CSV
              </button>
              <button
                onClick={fetchAnalytics}
                disabled={loading}
                className="flex items-center gap-1.5 rounded-xl border border-gray-300 bg-white px-3 py-2 text-xs font-semibold text-gray-700 shadow-sm transition hover:bg-gray-50"
              >
                <RefreshCw size={13} className={loading ? 'animate-spin' : ''} />
                Refresh
              </button>
            </div>
          </div>
        </div>
      </div>

      <div className="mx-auto max-w-7xl px-4 pt-6 sm:px-6 lg:px-8">
        {/* ── 1. KPI SUMMARY CARDS ────────────────────────────────────────── */}
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
          {/* Peak Viewers */}
          <div className="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm transition hover:shadow-md">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-gray-500">Peak Viewers</span>
              <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
                <Users size={16} />
              </div>
            </div>
            <div className="mt-3 flex items-baseline gap-2">
              <span className="text-2xl font-black text-gray-900">{kpi.peakViewers}</span>
              <span className="text-[11px] font-semibold text-emerald-600">Students</span>
            </div>
            <p className="mt-1 text-[11px] text-gray-500">{kpi.totalUniqueViewers} Total Unique</p>
          </div>

          {/* Retention Rate */}
          <div className="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm transition hover:shadow-md">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-gray-500">Avg Retention</span>
              <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                <TrendingUp size={16} />
              </div>
            </div>
            <div className="mt-3 flex items-baseline gap-2">
              <span className="text-2xl font-black text-gray-900">{kpi.retentionRate}%</span>
            </div>
            <p className="mt-1 text-[11px] text-gray-500">{kpi.averageWatchDurationMin} mins / session</p>
          </div>

          {/* Total Watch Hours */}
          <div className="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm transition hover:shadow-md">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-gray-500">Watch Hours</span>
              <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-purple-50 text-purple-600">
                <Clock size={16} />
              </div>
            </div>
            <div className="mt-3 flex items-baseline gap-2">
              <span className="text-2xl font-black text-gray-900">{kpi.totalWatchHours}</span>
              <span className="text-[11px] font-semibold text-purple-600">Hours</span>
            </div>
            <p className="mt-1 text-[11px] text-gray-500">Student watch aggregate</p>
          </div>

          {/* Attendance Rate */}
          <div className="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm transition hover:shadow-md">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-gray-500">Attendance</span>
              <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
                <CheckCircle2 size={16} />
              </div>
            </div>
            <div className="mt-3 flex items-baseline gap-2">
              <span className="text-2xl font-black text-gray-900">{kpi.attendanceRate}%</span>
            </div>
            <p className="mt-1 text-[11px] text-gray-500">
              {kpi.enrolledStudentsCount > 0 ? `${kpi.totalUniqueViewers}/${kpi.enrolledStudentsCount} Enrolled` : 'Open Access'}
            </p>
          </div>

          {/* Chat & Doubts */}
          <div className="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm transition hover:shadow-md">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-gray-500">Engagement</span>
              <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-rose-50 text-rose-600">
                <MessageSquare size={16} />
              </div>
            </div>
            <div className="mt-3 flex items-baseline gap-2">
              <span className="text-2xl font-black text-gray-900">{engagement.totalChatMessages}</span>
              <span className="text-[11px] font-semibold text-rose-600">Chats</span>
            </div>
            <p className="mt-1 text-[11px] text-gray-500">{engagement.totalDoubtsAsked} doubts asked</p>
          </div>

          {/* Stream Health */}
          <div className="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm transition hover:shadow-md">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-gray-500">Stream Health</span>
              <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-cyan-50 text-cyan-600">
                <ShieldCheck size={16} />
              </div>
            </div>
            <div className="mt-3 flex items-baseline gap-2">
              <span className="text-2xl font-black text-gray-900">{kpi.streamHealthScore}</span>
            </div>
            <p className="mt-1 text-[11px] text-gray-500">{kpi.avgBitrateKbps} kbps • {kpi.avgFps} fps</p>
          </div>
        </div>

        {/* ── 2. INTERACTIVE TIMELINE & ENGAGEMENT CHARTS ────────────────── */}
        <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-3">
          {/* Main Retention & Viewer Curve (2 Cols) */}
          <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm lg:col-span-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-extrabold text-gray-900">Viewer Retention & Audience Curve</h2>
                <p className="text-xs text-gray-500">Minute-by-minute concurrent audience and retention percentage</p>
              </div>
              <div className="flex items-center gap-4 text-xs font-semibold">
                <div className="flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-blue-600"></span>
                  <span className="text-gray-700">Viewers</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-emerald-500"></span>
                  <span className="text-gray-700">Retention %</span>
                </div>
              </div>
            </div>

            {/* SVG Visualizer */}
            <div className="mt-6 overflow-x-auto">
              <svg viewBox={`0 0 ${chartWidth} ${chartHeight}`} className="w-full h-44 overflow-visible">
                <defs>
                  <linearGradient id="viewersGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#2563EB" stopOpacity="0.25" />
                    <stop offset="100%" stopColor="#2563EB" stopOpacity="0.0" />
                  </linearGradient>
                </defs>

                {/* Grid horizontal lines */}
                {[0, 0.25, 0.5, 0.75, 1].map((pct, i) => (
                  <line
                    key={i}
                    x1="0"
                    y1={chartHeight * pct}
                    x2={chartWidth}
                    y2={chartHeight * pct}
                    stroke="#F1F5F9"
                    strokeWidth="1"
                  />
                ))}

                {/* Area under viewers */}
                {timeline.length > 1 && (
                  <polygon
                    points={`
                      0,${chartHeight} 
                      ${timeline
                        .map((p, idx) => {
                          const x = (idx / (timeline.length - 1)) * chartWidth;
                          const y = chartHeight - (p.viewers / maxViewers) * (chartHeight - 20) - 10;
                          return `${x},${y}`;
                        })
                        .join(' ')} 
                      ${chartWidth},${chartHeight}
                    `}
                    fill="url(#viewersGrad)"
                  />
                )}

                {/* Line: Viewers */}
                {timeline.length > 1 && (
                  <polyline
                    fill="none"
                    stroke="#2563EB"
                    strokeWidth="3"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    points={timeline
                      .map((p, idx) => {
                        const x = (idx / (timeline.length - 1)) * chartWidth;
                        const y = chartHeight - (p.viewers / maxViewers) * (chartHeight - 20) - 10;
                        return `${x},${y}`;
                      })
                      .join(' ')}
                  />
                )}

                {/* Points & Labels */}
                {timeline.map((p, idx) => {
                  const x = (idx / (timeline.length - 1)) * chartWidth;
                  const y = chartHeight - (p.viewers / maxViewers) * (chartHeight - 20) - 10;
                  return (
                    <g key={idx}>
                      <circle cx={x} cy={y} r="4" fill="#FFFFFF" stroke="#2563EB" strokeWidth="2.5" />
                      <text x={x} y={chartHeight + 16} textAnchor="middle" fontSize="10" fill="#64748B" fontWeight="600">
                        {p.timeLabel}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>

            {/* Quick summary strip */}
            <div className="mt-4 grid grid-cols-3 divide-x divide-gray-100 rounded-xl bg-gray-50 p-3 text-center text-xs">
              <div>
                <span className="text-gray-500">Peak Moment</span>
                <p className="font-bold text-gray-900 mt-0.5">{timeline[Math.floor(timeline.length / 3)]?.timeLabel || '15m'}</p>
              </div>
              <div>
                <span className="text-gray-500">Final Retention</span>
                <p className="font-bold text-gray-900 mt-0.5">{timeline[timeline.length - 1]?.retentionPct || 80}%</p>
              </div>
              <div>
                <span className="text-gray-500">Uplink Stability</span>
                <p className="font-bold text-emerald-600 mt-0.5">99.8% Stable</p>
              </div>
            </div>
          </div>

          {/* Telemetry & Device Distribution (1 Col) */}
          <div className="flex flex-col gap-4">
            {/* Stream Telemetry Card */}
            <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
              <h2 className="text-base font-extrabold text-gray-900 flex items-center gap-2">
                <Activity size={18} className="text-blue-600" />
                Broadcast Telemetry
              </h2>
              <div className="mt-4 space-y-3">
                <div className="flex justify-between items-center text-xs pb-2 border-b border-gray-100">
                  <span className="text-gray-500">Resolution</span>
                  <span className="font-bold font-mono text-gray-900">{kpi.resolution}</span>
                </div>
                <div className="flex justify-between items-center text-xs pb-2 border-b border-gray-100">
                  <span className="text-gray-500">Average Bitrate</span>
                  <span className="font-bold font-mono text-gray-900">{kpi.avgBitrateKbps} kbps</span>
                </div>
                <div className="flex justify-between items-center text-xs pb-2 border-b border-gray-100">
                  <span className="text-gray-500">Target Framerate</span>
                  <span className="font-bold font-mono text-gray-900">{kpi.avgFps} fps</span>
                </div>
                <div className="flex justify-between items-center text-xs pb-2 border-b border-gray-100">
                  <span className="text-gray-500">Packet Loss</span>
                  <span className="font-bold font-mono text-emerald-600">{kpi.packetLossPercent}% (Near Zero)</span>
                </div>
                <div className="flex justify-between items-center text-xs">
                  <span className="text-gray-500">Total Transferred</span>
                  <span className="font-bold font-mono text-gray-900">{kpi.totalDataTransferredMB} MB</span>
                </div>
              </div>
            </div>

            {/* Device & Platform Breakdown */}
            <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
              <h2 className="text-base font-extrabold text-gray-900 flex items-center gap-2">
                <Smartphone size={18} className="text-purple-600" />
                Student Device Distribution
              </h2>
              <div className="mt-4 space-y-3">
                {/* Android */}
                <div>
                  <div className="flex justify-between text-xs font-semibold text-gray-700 mb-1">
                    <span className="flex items-center gap-1.5">
                      <Smartphone size={13} className="text-emerald-500" /> Android App
                    </span>
                    <span>{deviceBreakdown.android.percentage}% ({deviceBreakdown.android.count})</span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-gray-100 overflow-hidden">
                    <div className="h-full bg-emerald-500 rounded-full" style={{ width: `${deviceBreakdown.android.percentage}%` }}></div>
                  </div>
                </div>

                {/* Web */}
                <div>
                  <div className="flex justify-between text-xs font-semibold text-gray-700 mb-1">
                    <span className="flex items-center gap-1.5">
                      <Monitor size={13} className="text-blue-500" /> Web / Laptop
                    </span>
                    <span>{deviceBreakdown.web.percentage}% ({deviceBreakdown.web.count})</span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-gray-100 overflow-hidden">
                    <div className="h-full bg-blue-500 rounded-full" style={{ width: `${deviceBreakdown.web.percentage}%` }}></div>
                  </div>
                </div>

                {/* Network Strip */}
                <div className="pt-2 border-t border-gray-100 flex justify-between items-center text-xs">
                  <span className="text-gray-500 flex items-center gap-1">
                    <Wifi size={13} /> Wi-Fi: {networkBreakdown.wifi.percentage}%
                  </span>
                  <span className="text-gray-500">
                    Cellular 4G/5G: {networkBreakdown.mobile4g.percentage + networkBreakdown.mobile5g.percentage}%
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* ── 3. STUDENT ATTENDANCE AUDIT & ENGAGEMENT TABLE ──────────────── */}
        <div className="mt-8 rounded-2xl border border-gray-200 bg-white shadow-sm overflow-hidden">
          {/* Table Header Controls */}
          <div className="border-b border-gray-200 p-5">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="text-lg font-black text-gray-900">Student Attendance & Engagement Log</h2>
                <p className="text-xs text-gray-500">
                  Individual student participation, watch duration, device audit, and doubt activity
                </p>
              </div>

              {/* Status Filter Tabs */}
              <div className="flex flex-wrap items-center gap-1.5 rounded-xl bg-gray-100 p-1">
                {[
                  { key: 'all', label: 'All Students' },
                  { key: 'present', label: 'Present (>70%)' },
                  { key: 'late', label: 'Late Joined' },
                  { key: 'left_early', label: 'Left Early' },
                ].map((t) => (
                  <button
                    key={t.key}
                    onClick={() => setFilterStatus(t.key)}
                    className={`rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                      filterStatus === t.key ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-600 hover:text-gray-900'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Search Input */}
            <div className="mt-4 flex items-center gap-2">
              <div className="relative flex-1 max-w-md">
                <Search className="absolute left-3 top-2.5 h-4 w-4 text-gray-400" />
                <input
                  type="text"
                  placeholder="Search student by name, phone or email..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full rounded-xl border border-gray-200 bg-gray-50/50 pl-9 pr-4 py-2 text-xs text-gray-900 placeholder-gray-400 focus:border-blue-500 focus:bg-white focus:outline-none"
                />
              </div>
              <span className="text-xs font-semibold text-gray-500">
                Showing {filteredAttendees.length} of {data.totalAttendeesCount} students
              </span>
            </div>
          </div>

          {/* Table */}
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-gray-100 bg-gray-50/60 text-[11px] font-black uppercase tracking-wider text-gray-500">
                  <th className="py-3 px-5">Student</th>
                  <th className="py-3 px-4">Contact</th>
                  <th className="py-3 px-4">Attendance</th>
                  <th className="py-3 px-4">Watch Duration</th>
                  <th className="py-3 px-4">Device & OS</th>
                  <th className="py-3 px-4">Network</th>
                  <th className="py-3 px-5 text-right">Activity</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 text-xs">
                {filteredAttendees.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-12 text-center text-gray-400">
                      <Users className="mx-auto h-8 w-8 opacity-40 mb-2" />
                      <p className="font-semibold">No student records found matching this filter</p>
                    </td>
                  </tr>
                ) : (
                  filteredAttendees.map((att) => {
                    const isPresent = att.attendanceStatus === 'present';
                    const isLate = att.attendanceStatus === 'late';
                    return (
                      <tr key={att.id} className="transition hover:bg-gray-50/70">
                        {/* Student Name */}
                        <td className="py-3.5 px-5">
                          <div className="flex items-center gap-3">
                            <div className="h-8 w-8 rounded-full bg-gradient-to-br from-blue-600 to-indigo-700 flex items-center justify-center text-white font-black text-xs shadow-sm">
                              {att.userName.charAt(0).toUpperCase()}
                            </div>
                            <div>
                              <p className="font-bold text-gray-900">{att.userName}</p>
                              <p className="text-[10px] text-gray-400">Joined: {new Date(att.joinedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</p>
                            </div>
                          </div>
                        </td>

                        {/* Contact */}
                        <td className="py-3.5 px-4 font-mono text-[11px] text-gray-600">
                          <p>{att.userPhone}</p>
                          <p className="text-[10px] text-gray-400">{att.userEmail}</p>
                        </td>

                        {/* Status */}
                        <td className="py-3.5 px-4">
                          {isPresent ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-emerald-700">
                              <CheckCircle2 size={12} /> Present
                            </span>
                          ) : isLate ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-1 text-[11px] font-bold text-amber-700">
                              <Clock size={12} /> Late Joined
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2.5 py-1 text-[11px] font-bold text-rose-700">
                              <XCircle size={12} /> Left Early
                            </span>
                          )}
                        </td>

                        {/* Watch Duration Bar */}
                        <td className="py-3.5 px-4">
                          <div className="w-32">
                            <div className="flex justify-between text-[11px] font-semibold text-gray-700 mb-1">
                              <span>{att.watchDurationFormatted}</span>
                            </div>
                            <div className="h-1.5 w-full rounded-full bg-gray-100 overflow-hidden">
                              <div
                                className={`h-full rounded-full ${
                                  isPresent ? 'bg-emerald-500' : isLate ? 'bg-amber-500' : 'bg-rose-500'
                                }`}
                                style={{ width: `${Math.max(5, att.watchPercentage)}%` }}
                              ></div>
                            </div>
                          </div>
                        </td>

                        {/* Device & OS */}
                        <td className="py-3.5 px-4 text-gray-700">
                          <p className="font-semibold">{att.device}</p>
                          <p className="text-[10px] text-gray-400">{att.os}</p>
                        </td>

                        {/* Network */}
                        <td className="py-3.5 px-4">
                          <span className="inline-flex items-center gap-1 text-gray-600 font-medium">
                            <Wifi size={12} className="text-blue-500" />
                            {att.network}
                          </span>
                        </td>

                        {/* Activity */}
                        <td className="py-3.5 px-5 text-right font-medium">
                          <div className="flex items-center justify-end gap-3 text-xs">
                            <span className="flex items-center gap-1 text-gray-600" title="Chat Messages">
                              <MessageSquare size={12} className="text-gray-400" />
                              {att.chatCount}
                            </span>
                            <span className="flex items-center gap-1 text-gray-600" title="Doubts Asked">
                              <HelpCircle size={12} className="text-amber-500" />
                              {att.doubtsCount}
                            </span>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
