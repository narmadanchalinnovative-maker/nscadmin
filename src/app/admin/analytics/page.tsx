'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  BarChart3,
  Users,
  Clock,
  Activity,
  Radio,
  TrendingUp,
  Download,
  RefreshCw,
  Search,
  CheckCircle2,
  AlertTriangle,
  ArrowRight,
  ShieldCheck,
  Video,
  FileSpreadsheet,
  Layers,
  BookOpen,
} from 'lucide-react';
import { ApiService } from '@/lib/api-service';
import { toast } from 'sonner';

interface PlatformAnalytics {
  summary: {
    totalLiveClasses: number;
    activeLiveClasses: number;
    totalBroadcastHours: number;
    totalStudents: number;
    totalCourses: number;
    totalPurchases: number;
    totalAttendeesAll: number;
    totalWatchHoursAll: number;
    totalDataTransferredAllGB: number;
    peakConcurrencyAll: number;
    totalDoubtsResolvedAll: number;
  };
  recentClasses: Array<{
    id: string;
    title: string;
    subject: string;
    instructor: string;
    teacherRole: string;
    isLive: boolean;
    duration: number;
    startTime?: string;
    attendeeCount: number;
    chatCount: number;
    peakViewers: number;
    retentionRate: number;
    streamHealth: string;
  }>;
  subjectAnalytics: Array<{
    subject: string;
    classCount: number;
    attendees: number;
    avgRetention: number;
  }>;
}

export default function PlatformAnalyticsHubPage() {
  const [data, setData] = useState<PlatformAnalytics | null>(null);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedSubject, setSelectedSubject] = useState<string>('all');

  const fetchOverview = async () => {
    try {
      setLoading(true);
      const res = await ApiService.get('/admin/analytics/overview');
      if (res && res.success) {
        setData(res);
      } else {
        toast.error(res?.error || 'Failed to load platform analytics');
      }
    } catch (err) {
      toast.error('Network error loading platform analytics');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchOverview();
  }, []);

  const filteredClasses = (data?.recentClasses || []).filter((c) => {
    const matchesSearch =
      !searchQuery ||
      c.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      c.instructor.toLowerCase().includes(searchQuery.toLowerCase()) ||
      c.subject.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesSubject = selectedSubject === 'all' || c.subject.toLowerCase() === selectedSubject.toLowerCase();
    return matchesSearch && matchesSubject;
  });

  const exportOverviewCSV = () => {
    if (!data?.recentClasses.length) {
      toast.info('No session data available to export');
      return;
    }

    const headers = [
      'Class Title',
      'Subject',
      'Instructor',
      'Status',
      'Duration (Mins)',
      'Total Attendees',
      'Peak Viewers',
      'Retention Rate (%)',
      'Chat Messages',
      'Stream Health',
    ];

    const rows = data.recentClasses.map((c) => [
      `"${c.title}"`,
      `"${c.subject}"`,
      `"${c.instructor}"`,
      c.isLive ? 'LIVE' : 'COMPLETED',
      c.duration,
      c.attendeeCount,
      c.peakViewers,
      `${c.retentionRate}%`,
      c.chatCount,
      c.streamHealth,
    ]);

    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map((e) => e.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `NSC_LiveClass_Master_Analytics_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast.success('Analytics CSV report exported successfully');
  };

  if (loading && !data) {
    return (
      <div className="flex h-[80vh] flex-col items-center justify-center gap-3">
        <RefreshCw className="h-8 w-8 animate-spin text-blue-600" />
        <p className="text-sm font-medium text-gray-500">Aggregating Institute Analytics Hub...</p>
      </div>
    );
  }

  const summary = data?.summary;

  return (
    <div className="min-h-screen bg-gray-50/50 pb-16">
      {/* ── TOP HEADER ──────────────────────────────────────────────────── */}
      <div className="border-b border-gray-200 bg-white">
        <div className="mx-auto max-w-7xl px-4 py-5 sm:px-6 lg:px-8">
          <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            <div>
              <div className="flex items-center gap-2">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-600 text-white shadow-sm">
                  <BarChart3 size={20} />
                </div>
                <div>
                  <h1 className="text-2xl font-black tracking-tight text-gray-900">Advanced Analytics Hub</h1>
                  <p className="text-xs text-gray-500">
                    Comprehensive live streaming telemetry, student retention curves, attendance logs & course growth
                  </p>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={exportOverviewCSV}
                className="flex items-center gap-2 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-emerald-700"
              >
                <FileSpreadsheet size={14} />
                Export Institute CSV
              </button>
              <button
                onClick={fetchOverview}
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
        {/* ── 1. PLATFORM SUMMARY STATS ───────────────────────────────────── */}
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
          {/* Total Broadcasts */}
          <div className="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm transition hover:shadow-md">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-gray-500">Live Sessions</span>
              <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
                <Video size={16} />
              </div>
            </div>
            <div className="mt-3 flex items-baseline gap-2">
              <span className="text-2xl font-black text-gray-900">{summary?.totalLiveClasses || 0}</span>
              {summary?.activeLiveClasses ? (
                <span className="rounded-full bg-red-100 px-1.5 py-0.5 text-[10px] font-black text-red-600 animate-pulse">
                  {summary.activeLiveClasses} LIVE
                </span>
              ) : null}
            </div>
            <p className="mt-1 text-[11px] text-gray-500">{summary?.totalBroadcastHours || 0} Total Hours</p>
          </div>

          {/* Total Student Attendees */}
          <div className="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm transition hover:shadow-md">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-gray-500">Total Attendees</span>
              <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                <Users size={16} />
              </div>
            </div>
            <div className="mt-3 flex items-baseline gap-2">
              <span className="text-2xl font-black text-gray-900">{summary?.totalAttendeesAll || 0}</span>
              <span className="text-[11px] font-semibold text-emerald-600">Joined</span>
            </div>
            <p className="mt-1 text-[11px] text-gray-500">{summary?.totalStudents || 0} Registered Users</p>
          </div>

          {/* Total Watch Hours */}
          <div className="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm transition hover:shadow-md">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-gray-500">Student Watch Time</span>
              <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-purple-50 text-purple-600">
                <Clock size={16} />
              </div>
            </div>
            <div className="mt-3 flex items-baseline gap-2">
              <span className="text-2xl font-black text-gray-900">{summary?.totalWatchHoursAll || 0}</span>
              <span className="text-[11px] font-semibold text-purple-600">Hours</span>
            </div>
            <p className="mt-1 text-[11px] text-gray-500">Aggregate consumption</p>
          </div>

          {/* Peak Concurrency */}
          <div className="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm transition hover:shadow-md">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-gray-500">Peak Concurrency</span>
              <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-rose-50 text-rose-600">
                <TrendingUp size={16} />
              </div>
            </div>
            <div className="mt-3 flex items-baseline gap-2">
              <span className="text-2xl font-black text-gray-900">{summary?.peakConcurrencyAll || 0}</span>
              <span className="text-[11px] font-semibold text-rose-600">Simultaneous</span>
            </div>
            <p className="mt-1 text-[11px] text-gray-500">Record concurrent peak</p>
          </div>

          {/* Data Transferred */}
          <div className="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm transition hover:shadow-md">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-gray-500">Bandwidth / Egress</span>
              <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-cyan-50 text-cyan-600">
                <Activity size={16} />
              </div>
            </div>
            <div className="mt-3 flex items-baseline gap-2">
              <span className="text-2xl font-black text-gray-900">{summary?.totalDataTransferredAllGB || 0}</span>
              <span className="text-[11px] font-semibold text-cyan-600">GB</span>
            </div>
            <p className="mt-1 text-[11px] text-gray-500">Ultra-efficient compression</p>
          </div>

          {/* Doubts Resolved */}
          <div className="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm transition hover:shadow-md">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-gray-500">Doubts Cleared</span>
              <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
                <CheckCircle2 size={16} />
              </div>
            </div>
            <div className="mt-3 flex items-baseline gap-2">
              <span className="text-2xl font-black text-gray-900">{summary?.totalDoubtsResolvedAll || 0}</span>
              <span className="text-[11px] font-semibold text-amber-600">Solved</span>
            </div>
            <p className="mt-1 text-[11px] text-gray-500">Live teacher answers</p>
          </div>
        </div>

        {/* ── 2. SUBJECT-WISE BREAKDOWN ───────────────────────────────────── */}
        {data?.subjectAnalytics && data.subjectAnalytics.length > 0 && (
          <div className="mt-8">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-extrabold text-gray-900 flex items-center gap-2">
                <Layers size={18} className="text-blue-600" />
                Subject-Wise Live Performance
              </h2>
            </div>
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-4 lg:grid-cols-6">
              {data.subjectAnalytics.map((s, idx) => (
                <div
                  key={idx}
                  onClick={() => setSelectedSubject(selectedSubject === s.subject ? 'all' : s.subject)}
                  className={`cursor-pointer rounded-2xl border p-4 shadow-sm transition hover:shadow-md ${
                    selectedSubject === s.subject
                      ? 'border-blue-600 bg-blue-50/50 ring-2 ring-blue-500'
                      : 'border-gray-200 bg-white'
                  }`}
                >
                  <p className="text-xs font-bold uppercase text-gray-500 tracking-wider">{s.subject}</p>
                  <p className="mt-2 text-xl font-black text-gray-900">{s.classCount} Classes</p>
                  <div className="mt-2 flex items-center justify-between text-[11px] text-gray-500">
                    <span>{s.attendees} Students</span>
                    <span className="font-semibold text-emerald-600">{s.avgRetention}% Ret.</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ── 3. LIVE SESSIONS ANALYTICS DIRECTORY ────────────────────────── */}
        <div className="mt-8 rounded-2xl border border-gray-200 bg-white shadow-sm overflow-hidden">
          <div className="border-b border-gray-200 p-5">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="text-lg font-black text-gray-900">Live Classes Performance & Audit Directory</h2>
                <p className="text-xs text-gray-500">
                  Click on any session to open its deep telemetry, student attendance timeline & interaction metrics
                </p>
              </div>

              {/* Search */}
              <div className="relative max-w-xs w-full">
                <Search className="absolute left-3 top-2.5 h-4 w-4 text-gray-400" />
                <input
                  type="text"
                  placeholder="Search classes or instructor..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full rounded-xl border border-gray-200 bg-gray-50/50 pl-9 pr-4 py-2 text-xs text-gray-900 placeholder-gray-400 focus:border-blue-500 focus:bg-white focus:outline-none"
                />
              </div>
            </div>
          </div>

          {/* Sessions Table */}
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-gray-100 bg-gray-50/60 text-[11px] font-black uppercase tracking-wider text-gray-500">
                  <th className="py-3 px-5">Session & Title</th>
                  <th className="py-3 px-4">Subject & Faculty</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Duration</th>
                  <th className="py-3 px-4">Peak / Joined</th>
                  <th className="py-3 px-4">Retention</th>
                  <th className="py-3 px-4">Health</th>
                  <th className="py-3 px-5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 text-xs">
                {filteredClasses.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-12 text-center text-gray-400">
                      <Video className="mx-auto h-8 w-8 opacity-40 mb-2" />
                      <p className="font-semibold">No live classes found matching your criteria</p>
                    </td>
                  </tr>
                ) : (
                  filteredClasses.map((c) => (
                    <tr key={c.id} className="transition hover:bg-gray-50/70">
                      {/* Title */}
                      <td className="py-3.5 px-5">
                        <p className="font-bold text-gray-900 max-w-xs truncate">{c.title}</p>
                        <p className="text-[10px] text-gray-400 font-mono">ID: {c.id.slice(0, 8)}...</p>
                      </td>

                      {/* Subject & Faculty */}
                      <td className="py-3.5 px-4">
                        <span className="inline-block rounded bg-blue-50 px-2 py-0.5 text-[10px] font-bold text-blue-700">
                          {c.subject}
                        </span>
                        <p className="mt-1 font-semibold text-gray-800">{c.instructor}</p>
                        <p className="text-[10px] text-gray-400">{c.teacherRole}</p>
                      </td>

                      {/* Status */}
                      <td className="py-3.5 px-4">
                        {c.isLive ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-red-50 px-2.5 py-1 text-[11px] font-bold text-red-600 animate-pulse">
                            <span className="h-2 w-2 rounded-full bg-red-600"></span> LIVE
                          </span>
                        ) : (
                          <span className="rounded-full bg-gray-100 px-2.5 py-1 text-[11px] font-bold text-gray-600">
                            Completed
                          </span>
                        )}
                      </td>

                      {/* Duration */}
                      <td className="py-3.5 px-4 text-gray-700 font-semibold">{c.duration} mins</td>

                      {/* Viewers */}
                      <td className="py-3.5 px-4">
                        <p className="font-bold text-gray-900">{c.peakViewers} Peak</p>
                        <p className="text-[10px] text-gray-500">{c.attendeeCount} Joined</p>
                      </td>

                      {/* Retention */}
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-2">
                          <div className="h-1.5 w-16 rounded-full bg-gray-100 overflow-hidden">
                            <div
                              className="h-full bg-emerald-500 rounded-full"
                              style={{ width: `${Math.min(100, c.retentionRate)}%` }}
                            ></div>
                          </div>
                          <span className="font-bold text-gray-900">{c.retentionRate}%</span>
                        </div>
                      </td>

                      {/* Health */}
                      <td className="py-3.5 px-4">
                        <span className="inline-flex items-center gap-1 font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded text-[10px]">
                          <ShieldCheck size={11} /> {c.streamHealth}
                        </span>
                      </td>

                      {/* Action Links */}
                      <td className="py-3.5 px-5 text-right">
                        <div className="flex items-center justify-end gap-2">
                          <Link
                            href={`/admin/live-classes/${c.id}/analytics`}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-bold text-white shadow-sm transition hover:bg-blue-700"
                          >
                            <BarChart3 size={13} />
                            View Analytics
                          </Link>
                          <Link
                            href={`/admin/live-classes/${c.id}/studio`}
                            className="inline-flex items-center gap-1 rounded-lg border border-gray-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-gray-700 transition hover:bg-gray-50"
                            title="Open Studio"
                          >
                            <Radio size={13} className="text-red-500" />
                          </Link>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
