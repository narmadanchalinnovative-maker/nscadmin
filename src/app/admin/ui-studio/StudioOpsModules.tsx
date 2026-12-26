'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Eye,
  GitCompare,
  Link2,
  Lock,
  RotateCcw,
  Rocket,
  ShieldCheck,
  Trash2,
  TrendingUp,
  X,
  XCircle,
} from 'lucide-react';
import { ApiService } from '@/lib/api-service';
import { PhonePreview } from './PhonePreview';
import { StudioBundle, StudioLiveState, StudioTabId } from './types';

export function OverviewModule({
  overview,
  drafts,
  onNavigateTab,
  onSelectDraft,
  onCreateDraft,
  canEdit,
}: {
  overview: any;
  drafts: any[];
  onNavigateTab: (tab: StudioTabId) => void;
  onSelectDraft: (draft: any) => void;
  onCreateDraft: () => void;
  canEdit: boolean;
}) {
  const activeRel = overview?.activeRelease;
  const counts = overview?.counts || {};
  const myRole = overview?.myStudioRole?.studioRole || 'content_editor';

  return (
    <div className="space-y-4">
      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-1">
          <div className="text-xs font-semibold text-slate-500">Live UI Version ({overview?.env || 'production'})</div>
          <div className="text-2xl font-black text-slate-900">v{activeRel?.version || 1}</div>
          <div className="text-[11px] text-emerald-600 font-semibold">
            {activeRel?.rollout_percent ?? 100}% rollout • Min Build {activeRel?.min_app_build ?? 1}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-1">
          <div className="text-xs font-semibold text-slate-500">Active Drafts & Reviews</div>
          <div className="text-2xl font-black text-slate-900">{counts.drafts ?? 0}</div>
          <div className="text-[11px] text-amber-600 font-semibold">
            {counts.pendingReviews ?? 0} pending approval
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-1">
          <div className="text-xs font-semibold text-slate-500">Screen & Checklist QA</div>
          <div className="text-2xl font-black text-slate-900">
            {counts.checklistChecked ?? 0} / 144
          </div>
          <div className="text-[11px] text-blue-600 font-semibold">12 screen groups mapped</div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-1">
          <div className="text-xs font-semibold text-slate-500">Your Studio Role</div>
          <div className="text-2xl font-black text-slate-900 capitalize">{myRole.replace('_', ' ')}</div>
          <div className="text-[11px] text-slate-500 font-medium">
            Enforced by server RBAC
          </div>
        </div>
      </div>

      {/* Quick Actions & Recent Drafts */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900">Recent Drafts</h3>
            <div className="flex items-center gap-2">
              <Link
                href="/admin/app-ui-studio/design-system/app-icons"
                className="px-3 py-1.5 rounded-lg border border-slate-200 text-slate-700 text-xs font-semibold hover:bg-slate-50"
              >
                App Icon Manager →
              </Link>
              {canEdit && (
                <button
                  type="button"
                  onClick={onCreateDraft}
                  className="px-3 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700"
                >
                  + New Draft from Live
                </button>
              )}
            </div>
          </div>
          {drafts.length === 0 ? (
            <div className="p-6 text-center text-xs text-slate-500 bg-slate-50 rounded-lg">
              No drafts yet. Create a draft to edit screens safely without affecting live students.
            </div>
          ) : (
            <div className="space-y-2">
              {drafts.slice(0, 6).map((d) => (
                <div
                  key={d.id}
                  onClick={() => {
                    onSelectDraft(d);
                    onNavigateTab('editor');
                  }}
                  className="p-3 border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer flex items-center justify-between gap-2"
                >
                  <div>
                    <div className="text-xs font-bold text-slate-900">{d.name}</div>
                    <div className="text-[11px] text-slate-500">
                      By {d.author_name || 'Admin'} • Base v{d.base_version} • Rev {d.revision}
                    </div>
                  </div>
                  <span
                    className={`text-[10px] font-bold px-2 py-0.5 rounded uppercase ${
                      d.status === 'approved'
                        ? 'bg-emerald-100 text-emerald-700'
                        : d.status === 'in_review'
                        ? 'bg-amber-100 text-amber-700'
                        : d.status === 'rejected'
                        ? 'bg-red-100 text-red-700'
                        : 'bg-slate-100 text-slate-700'
                    }`}
                  >
                    {d.status}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-4 space-y-3">
          <h3 className="text-sm font-bold text-slate-900">Recent Audit Activity</h3>
          <div className="space-y-2 max-h-72 overflow-y-auto">
            {(overview?.recentAudit || []).slice(0, 10).map((log: any) => (
              <div key={log.id} className="p-2.5 bg-slate-50 rounded-lg text-xs space-y-0.5">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-800">{log.action}</span>
                  <span className="text-[10px] text-slate-400">
                    {new Date(log.created_at).toLocaleString()}
                  </span>
                </div>
                <div className="text-slate-600">{log.summary}</div>
                <div className="text-[10px] text-slate-400">Actor: {log.actor_name}</div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

export function PreviewQaModule({
  bundle,
  liveBundle,
  validationIssues,
  onRunValidation,
  onCreatePreviewLink,
  previewLink,
}: {
  bundle: StudioBundle;
  liveBundle: StudioBundle | null;
  validationIssues: any[];
  onRunValidation: () => void;
  onCreatePreviewLink: () => void;
  previewLink: { token: string; expiresAt: number } | null;
}) {
  const diffKeys: string[] = [];
  if (liveBundle) {
    if (JSON.stringify(liveBundle.designSystem) !== JSON.stringify(bundle.designSystem)) {
      diffKeys.push('Design System (Colors / Typography / Spacing)');
    }
    if (JSON.stringify(liveBundle.navigation) !== JSON.stringify(bundle.navigation)) {
      diffKeys.push('Navigation (Bottom Tabs / Top Bar)');
    }
    if (JSON.stringify(liveBundle.content) !== JSON.stringify(bundle.content)) {
      diffKeys.push('Content & Media (Banners / Popups / Strings)');
    }
    if (JSON.stringify(liveBundle.rules) !== JSON.stringify(bundle.rules)) {
      diffKeys.push('Data & Rules (Maintenance / Update Policy / Experiments)');
    }
    for (const k of Object.keys(bundle.screens || {})) {
      if (JSON.stringify(liveBundle.screens?.[k]) !== JSON.stringify(bundle.screens?.[k])) {
        diffKeys.push(`Screen: ${bundle.screens[k]?.title || k}`);
      }
    }
  }

  return (
    <div className="space-y-4">
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
            <Eye className="w-4 h-4 text-blue-600" /> Preview, QA Checks & Version Diff
          </h2>
          <p className="text-xs text-slate-500">
            Verify accessibility contrast, route targets, protected slots, and Hindi translations before publishing.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onCreatePreviewLink}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold hover:bg-slate-50"
          >
            <Link2 className="w-3.5 h-3.5" /> Generate On-Device Preview Link
          </button>
          <button
            type="button"
            onClick={onRunValidation}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700"
          >
            <CheckCircle2 className="w-3.5 h-3.5" /> Run Full QA Check
          </button>
        </div>
      </div>

      {previewLink && (
        <div className="bg-blue-50 border border-blue-200 rounded-xl p-3 text-xs flex flex-wrap items-center justify-between gap-2">
          <div>
            <span className="font-bold text-blue-900">Expiring Preview Endpoint: </span>
            <code className="bg-white px-2 py-0.5 rounded border border-blue-200">
              /api/ui-studio/preview/{previewLink.token}
            </code>
          </div>
          <span className="text-blue-700">
            Expires at {new Date(previewLink.expiresAt).toLocaleTimeString()}
          </span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
          <h3 className="text-sm font-bold text-slate-900">
            Quality Checks ({validationIssues.length} issue{validationIssues.length === 1 ? '' : 's'})
          </h3>
          {validationIssues.length === 0 ? (
            <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-lg text-xs text-emerald-800 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4" /> All routes, protected slots, contrast checks, and tabs passed!
            </div>
          ) : (
            <div className="space-y-2">
              {validationIssues.map((iss, idx) => (
                <div
                  key={idx}
                  className={`p-3 rounded-lg border text-xs flex items-start gap-2 ${
                    iss.severity === 'error'
                      ? 'bg-red-50 border-red-200 text-red-800'
                      : 'bg-amber-50 border-amber-200 text-amber-800'
                  }`}
                >
                  {iss.severity === 'error' ? (
                    <XCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  ) : (
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  )}
                  <div>
                    <div className="font-bold">{iss.code}</div>
                    <div>{iss.message}</div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
          <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <GitCompare className="w-4 h-4 text-blue-600" /> Draft vs Live Comparison
          </h3>
          {diffKeys.length === 0 ? (
            <div className="p-4 bg-slate-50 rounded-lg text-xs text-slate-500">
              Current workspace matches the live published revision.
            </div>
          ) : (
            <div className="space-y-2">
              {diffKeys.map((k) => (
                <div key={k} className="p-2.5 bg-amber-50 border border-amber-200 rounded-lg text-xs font-semibold text-amber-900">
                  Modified: {k}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export function ReleasesModule({
  env,
  drafts,
  releases,
  liveState,
  canReview,
  canPublish,
  onReviewDraft,
  onPublishDraft,
  onPublishCurrent,
  onRollback,
  onDeleteRelease,
  onLoadBundleInEditor,
  publishing,
}: {
  env: string;
  drafts: any[];
  releases: any[];
  liveState?: StudioLiveState | null;
  canReview: boolean;
  canPublish: boolean;
  onReviewDraft: (draftId: string, decision: 'approved' | 'rejected', notes: string) => void;
  onPublishDraft: (draftId: string, opts: { releaseNotes: string; rolloutPercent: number; minAppBuild: number; scheduledAt?: string }) => void;
  onPublishCurrent: (opts: { releaseNotes: string; rolloutPercent: number; minAppBuild: number; scheduledAt?: string }) => void;
  onRollback: (releaseId: string) => void;
  onDeleteRelease: (releaseId: string) => void;
  onLoadBundleInEditor?: (bundle: StudioBundle, screenId?: string) => void;
  publishing: boolean;
}) {
  const [releaseNotes, setReleaseNotes] = useState('');
  const [rolloutPercent, setRolloutPercent] = useState(100);
  const [minAppBuild, setMinAppBuild] = useState(1);
  const [scheduledAt, setScheduledAt] = useState('');
  const [reviewNotes, setReviewNotes] = useState('');
  const [sectionFilter, setSectionFilter] = useState<string>('all');
  const [groupBySection, setGroupBySection] = useState<boolean>(true);
  const [previewRelease, setPreviewRelease] = useState<any | null>(null);
  const [previewLoading, setPreviewLoading] = useState<boolean>(false);
  const [previewScreenId, setPreviewScreenId] = useState<string>('home');
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const reviewQueue = drafts.filter((d) => d.status === 'in_review' || d.status === 'approved');

  // Detect which sections changed between each release and its predecessor
  const sortedAsc = [...releases].sort((a, b) => Number(a.version) - Number(b.version));
  const releaseSectionsMap = new Map<string, Array<{ key: string; label: string; screenId?: string }>>();

  sortedAsc.forEach((rel, idx) => {
    const cur: StudioBundle | undefined = rel.bundle_json;
    const prev: StudioBundle | undefined = idx > 0 ? sortedAsc[idx - 1]?.bundle_json : undefined;
    const sections: Array<{ key: string; label: string; screenId?: string }> = [];

    if (cur?.screens) {
      if (!prev) {
        sections.push({ key: 'baseline', label: 'Baseline Release', screenId: 'home' });
      } else {
        Object.entries(cur.screens).forEach(([sid, scr]) => {
          const prevScr = prev.screens?.[sid];
          if (JSON.stringify(scr) !== JSON.stringify(prevScr)) {
            sections.push({
              key: `screen:${sid}`,
              label: scr.title || sid,
              screenId: sid,
            });
          }
        });
        if (JSON.stringify(cur.designSystem) !== JSON.stringify(prev.designSystem)) {
          sections.push({ key: 'design_system', label: 'Design System & Global Bg' });
        }
        if (JSON.stringify(cur.navigation) !== JSON.stringify(prev.navigation)) {
          sections.push({ key: 'navigation', label: 'Navigation & Top Bar' });
        }
        if (JSON.stringify(cur.content) !== JSON.stringify(prev.content)) {
          sections.push({ key: 'content', label: 'Content & Banners' });
        }
        if (JSON.stringify(cur.rules) !== JSON.stringify(prev.rules)) {
          sections.push({ key: 'rules', label: 'Rules & Rollout Policy' });
        }
      }
    }
    if (sections.length === 0) {
      sections.push({ key: 'general', label: 'General Release', screenId: 'home' });
    }
    releaseSectionsMap.set(rel.id, sections);
  });

  const allSectionOptions = Array.from(
    new Map(
      Array.from(releaseSectionsMap.values())
        .flat()
        .map((s) => [s.key, s])
    ).values()
  );

  const filteredReleases = releases.filter((rel) => {
    if (sectionFilter === 'all') return true;
    return (releaseSectionsMap.get(rel.id) || []).some((s) => s.key === sectionFilter);
  });

  // Group releases by primary changed section (or filtered section)
  const groupedSections: Array<{
    key: string;
    label: string;
    items: any[];
  }> = [];

  if (groupBySection) {
    const bucket = new Map<string, { key: string; label: string; items: any[] }>();
    filteredReleases.forEach((rel) => {
      const secs = releaseSectionsMap.get(rel.id) || [];
      const chosen =
        sectionFilter !== 'all'
          ? secs.find((s) => s.key === sectionFilter) || secs[0]
          : secs[0];
      const k = chosen?.key || 'general';
      const lbl = chosen?.label || 'General Release';
      if (!bucket.has(k)) {
        bucket.set(k, { key: k, label: lbl, items: [] });
      }
      bucket.get(k)!.items.push(rel);
    });
    groupedSections.push(...Array.from(bucket.values()));
  } else {
    groupedSections.push({
      key: 'all',
      label: 'All Releases (Timeline)',
      items: filteredReleases,
    });
  }

  const openPreview = async (rel: any) => {
    const secs = releaseSectionsMap.get(rel.id) || [];
    const firstScreen = secs.find((s) => s.screenId)?.screenId || 'home';
    setPreviewScreenId(firstScreen);

    if (rel.bundle_json) {
      setPreviewRelease(rel);
      return;
    }

    setPreviewLoading(true);
    setPreviewRelease(rel);
    try {
      const res = await ApiService.get(`/admin/ui-studio/releases/${rel.id}`);
      if (res?.success && res.data?.bundle_json) {
        setPreviewRelease(res.data);
      }
    } finally {
      setPreviewLoading(false);
    }
  };

  const renderReleaseRow = (rel: any) => {
    const secs = releaseSectionsMap.get(rel.id) || [];
    const displayName = (rel.release_notes || '').trim() || `Release v${rel.version}`;
    return (
      <div
        key={rel.id}
        className={`p-3 border rounded-lg flex flex-wrap items-center justify-between gap-2 ${
          rel.is_active ? 'bg-emerald-50/70 border-emerald-300' : 'border-slate-200 bg-white'
        }`}
      >
        <div className="space-y-1 min-w-0">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs font-black text-slate-900">{displayName}</span>
            <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-200 text-slate-700">
              v{rel.version}
            </span>
            {rel.is_active && (
              <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-600 text-white">
                LIVE NOW
              </span>
            )}
            <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-slate-100 text-slate-700">
              {rel.status} • {rel.rollout_percent}%
            </span>
            {secs.map((s) => (
              <span
                key={s.key}
                className="text-[10px] font-bold px-2 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-200"
              >
                {s.label}
              </span>
            ))}
          </div>
          <div className="text-[10px] text-slate-500">
            By {rel.published_by_name} • {new Date(rel.created_at).toLocaleString()} • Min Build{' '}
            {rel.min_app_build}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => openPreview(rel)}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-blue-200 bg-blue-50 text-blue-700 text-xs font-bold hover:bg-blue-100"
          >
            <Eye className="w-3.5 h-3.5" /> Preview
          </button>

          {!rel.is_active && canPublish && (
            <>
              <button
                type="button"
                onClick={() => onRollback(rel.id)}
                className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-amber-300 bg-amber-50 text-amber-800 text-xs font-bold hover:bg-amber-100"
              >
                <RotateCcw className="w-3.5 h-3.5" /> Rollback to v{rel.version}
              </button>
              <button
                type="button"
                disabled={deletingId === rel.id}
                onClick={async () => {
                  if (!window.confirm(`Delete release v${rel.version} permanently?`)) return;
                  setDeletingId(rel.id);
                  try {
                    await onDeleteRelease(rel.id);
                  } finally {
                    setDeletingId(null);
                  }
                }}
                className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-red-200 bg-red-50 text-red-700 text-xs font-bold hover:bg-red-100 disabled:opacity-50"
              >
                <Trash2 className="w-3.5 h-3.5" /> Delete
              </button>
            </>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-4">
      {/* Publish Box */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div>
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Rocket className="w-4 h-4 text-blue-600" /> Publish Release ({env})
            </h2>
            <p className="text-xs text-slate-500">
              Publish validated UI bundle with build compatibility, rollout percentage, or scheduled release time.
            </p>
          </div>
          {!canPublish && (
            <span className="text-xs font-semibold text-amber-700 bg-amber-50 px-2.5 py-1 rounded-full">
              Publisher or Owner Studio role required to publish
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
          <input
            type="text"
            placeholder="Release Name (e.g. Christmas Splash & Snow Home)"
            value={releaseNotes}
            onChange={(e) => setReleaseNotes(e.target.value)}
            className="md:col-span-2 text-xs border border-slate-200 rounded-lg px-3 py-2"
          />
          <div>
            <label className="text-[10px] font-bold text-slate-500 block">Rollout %</label>
            <input
              type="number"
              min={1}
              max={100}
              value={rolloutPercent}
              onChange={(e) => setRolloutPercent(Number(e.target.value))}
              className="w-full text-xs border border-slate-200 rounded-lg px-2.5 py-1.5"
            />
          </div>
          <div>
            <label className="text-[10px] font-bold text-slate-500 block">Min App Build</label>
            <input
              type="number"
              min={1}
              value={minAppBuild}
              onChange={(e) => setMinAppBuild(Number(e.target.value))}
              className="w-full text-xs border border-slate-200 rounded-lg px-2.5 py-1.5"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <div className="flex items-center gap-2 text-xs">
            <Clock className="w-3.5 h-3.5 text-slate-500" />
            <span>Schedule (optional):</span>
            <input
              type="datetime-local"
              value={scheduledAt}
              onChange={(e) => setScheduledAt(e.target.value)}
              className="text-xs border border-slate-200 rounded-lg px-2 py-1"
            />
          </div>
          <button
            type="button"
            disabled={!canPublish || publishing || !releaseNotes.trim()}
            onClick={() =>
              onPublishCurrent({
                releaseNotes: releaseNotes.trim(),
                rolloutPercent,
                minAppBuild,
                scheduledAt: scheduledAt || undefined,
              })
            }
            className="px-4 py-2 rounded-lg bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700 disabled:opacity-50"
          >
            {publishing ? 'Publishing...' : scheduledAt ? 'Schedule Release' : 'Publish Current Workspace'}
          </button>
        </div>
      </div>

      {/* Review Queue */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
        <h3 className="text-sm font-bold text-slate-900">Approval & Review Queue ({reviewQueue.length})</h3>
        {reviewQueue.length === 0 ? (
          <div className="text-xs text-slate-500 bg-slate-50 p-3 rounded-lg">
            No drafts waiting in the review queue.
          </div>
        ) : (
          <div className="space-y-2">
            {reviewQueue.map((d) => (
              <div key={d.id} className="p-3 border border-slate-200 rounded-lg flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="text-xs font-bold text-slate-900">{d.name}</div>
                  <div className="text-[11px] text-slate-500">
                    Author: {d.author_name} • Status: <span className="font-semibold uppercase">{d.status}</span>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {d.status === 'in_review' && canReview && (
                    <>
                      <input
                        type="text"
                        placeholder="Reviewer note..."
                        value={reviewNotes}
                        onChange={(e) => setReviewNotes(e.target.value)}
                        className="text-xs border border-slate-200 rounded px-2 py-1"
                      />
                      <button
                        type="button"
                        onClick={() => onReviewDraft(d.id, 'approved', reviewNotes)}
                        className="px-2.5 py-1 rounded bg-emerald-600 text-white text-xs font-semibold"
                      >
                        Approve
                      </button>
                      <button
                        type="button"
                        onClick={() => onReviewDraft(d.id, 'rejected', reviewNotes)}
                        className="px-2.5 py-1 rounded bg-red-600 text-white text-xs font-semibold"
                      >
                        Reject
                      </button>
                    </>
                  )}
                  {canPublish && (
                    <button
                      type="button"
                      onClick={() =>
                        onPublishDraft(d.id, {
                          releaseNotes: releaseNotes || `Published draft: ${d.name}`,
                          rolloutPercent,
                          minAppBuild,
                          scheduledAt: scheduledAt || undefined,
                        })
                      }
                      className="px-2.5 py-1 rounded bg-blue-600 text-white text-xs font-semibold"
                    >
                      Publish Draft
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Version History & Rollback (Grouped by Section) */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              Version History &amp; Emergency Rollback ({filteredReleases.length})
            </h3>
            <p className="text-[11px] text-slate-500">
              Organized by changed section/screen. Preview any version or delete old non-live releases.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setGroupBySection((v) => !v)}
            className={`px-3 py-1.5 rounded-lg border text-xs font-bold ${
              groupBySection
                ? 'bg-slate-900 text-white border-slate-900'
                : 'bg-slate-50 text-slate-700 border-slate-200'
            }`}
          >
            {groupBySection ? 'Grouped by Section' : 'Flat Timeline'}
          </button>
        </div>

        {/* Section Filter Pills */}
        <div className="flex flex-wrap gap-1.5 pb-1">
          <button
            type="button"
            onClick={() => setSectionFilter('all')}
            className={`px-2.5 py-1 rounded-full text-[11px] font-bold border ${
              sectionFilter === 'all'
                ? 'bg-blue-600 text-white border-blue-600'
                : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
            }`}
          >
            All Sections ({releases.length})
          </button>
          {allSectionOptions.map((sec) => {
            const count = releases.filter((r) =>
              (releaseSectionsMap.get(r.id) || []).some((s) => s.key === sec.key)
            ).length;
            return (
              <button
                key={sec.key}
                type="button"
                onClick={() => setSectionFilter(sec.key)}
                className={`px-2.5 py-1 rounded-full text-[11px] font-bold border ${
                  sectionFilter === sec.key
                    ? 'bg-blue-600 text-white border-blue-600'
                    : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                }`}
              >
                {sec.label} ({count})
              </button>
            );
          })}
        </div>

        <div className="space-y-4">
          {groupedSections.map((grp) => (
            <div key={grp.key} className="space-y-2">
              {groupBySection && (
                <div className="flex items-center justify-between px-2.5 py-1.5 bg-slate-100 rounded-lg">
                  <span className="text-xs font-extrabold text-slate-800">{grp.label}</span>
                  <span className="text-[11px] font-bold text-slate-500">
                    {grp.items.length} release(s)
                  </span>
                </div>
              )}
              <div className="space-y-2">{grp.items.map(renderReleaseRow)}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Release Preview Modal */}
      {previewRelease && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-2xl w-full max-h-[92vh] overflow-y-auto p-5 space-y-4 shadow-2xl">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-sm font-black text-slate-900">
                    {(previewRelease.release_notes || '').trim() || `Release v${previewRelease.version}`}
                  </span>
                  <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-200 text-slate-700">
                    v{previewRelease.version}
                  </span>
                  {previewRelease.is_active && (
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-600 text-white">
                      LIVE NOW
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-500">
                  By {previewRelease.published_by_name} • {new Date(previewRelease.created_at).toLocaleString()}
                </p>
              </div>
              <div className="flex items-center gap-2">
                {previewRelease.bundle_json && (
                  <>
                    <select
                      value={previewScreenId}
                      onChange={(e) => setPreviewScreenId(e.target.value)}
                      className="text-xs font-semibold border border-slate-200 rounded-lg px-2.5 py-1.5 bg-slate-50"
                    >
                      {Object.values(previewRelease.bundle_json.screens || {}).map((s: any) => (
                        <option key={s.id} value={s.id}>
                          {s.title}
                        </option>
                      ))}
                    </select>
                    {onLoadBundleInEditor && (
                      <button
                        type="button"
                        onClick={() => {
                          onLoadBundleInEditor(previewRelease.bundle_json, previewScreenId);
                          setPreviewRelease(null);
                        }}
                        className="px-3 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-bold hover:bg-blue-700"
                      >
                        Load in Editor
                      </button>
                    )}
                  </>
                )}
                <button
                  type="button"
                  onClick={() => setPreviewRelease(null)}
                  className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="flex justify-center bg-slate-50 rounded-xl p-4 border border-slate-100 min-h-[340px] items-center">
              {previewLoading ? (
                <div className="text-xs font-semibold text-slate-500">Loading release snapshot...</div>
              ) : previewRelease.bundle_json ? (
                <PhonePreview
                  bundle={previewRelease.bundle_json}
                  screenId={previewScreenId}
                  selectedBlockId={null}
                  onSelectBlock={() => {}}
                  liveState={liveState}
                  device="standard"
                  lang="en"
                  studentState="all"
                  networkState="online"
                  onChangeScreen={(id) => setPreviewScreenId(id)}
                />
              ) : (
                <div className="text-xs font-semibold text-red-600">
                  Failed to load snapshot bundle for this release.
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export function InsightsModule({ insights }: { insights: any }) {
  const summary = insights?.summary || { total_events: 0, unique_users: 0, total_errors: 0 };
  const byScreen = insights?.byScreen || [];
  const byBlock = insights?.byBlock || [];
  const byBuild = insights?.byBuild || [];

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500 font-semibold">Studio Tracked Events (7d)</div>
          <div className="text-2xl font-black text-slate-900">{summary.total_events}</div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500 font-semibold">Active Students Measured</div>
          <div className="text-2xl font-black text-slate-900">{summary.unique_users}</div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500 font-semibold">Render Errors & Fallbacks</div>
          <div className="text-2xl font-black text-red-600">{summary.total_errors}</div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-2">
          <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-blue-600" /> Screen Usage & Health
          </h3>
          {byScreen.length === 0 ? (
            <div className="text-xs text-slate-500 p-4 bg-slate-50 rounded-lg">
              Waiting for app telemetry events from students (`POST /api/ui-studio/analytics`).
            </div>
          ) : (
            <div className="space-y-1.5">
              {byScreen.map((row: any) => (
                <div key={row.screen_id} className="flex items-center justify-between text-xs p-2 bg-slate-50 rounded">
                  <span className="font-bold text-slate-800">{row.screen_id}</span>
                  <span className="text-slate-600">
                    {row.views} views • {row.taps} taps • {row.errors} errors
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-2">
          <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <Activity className="w-4 h-4 text-emerald-600" /> Top Block Taps & Build Breakdown
          </h3>
          {byBlock.length === 0 && byBuild.length === 0 ? (
            <div className="text-xs text-slate-500 p-4 bg-slate-50 rounded-lg">
              No block tap metrics recorded yet.
            </div>
          ) : (
            <div className="space-y-1.5">
              {byBlock.map((b: any, i: number) => (
                <div key={i} className="flex items-center justify-between text-xs p-2 bg-slate-50 rounded">
                  <span className="font-mono text-slate-800">
                    {b.screen_id}.{b.block_id}
                  </span>
                  <span className="font-semibold text-blue-700">
                    {b.taps} taps / {b.impressions} impr
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export function TeamSettingsModule({
  teamMembers,
  auditLogs,
  isOwner,
  onUpdateTeamRole,
}: {
  teamMembers: any[];
  auditLogs: any[];
  isOwner: boolean;
  onUpdateTeamRole: (userId: string, payload: any) => void;
}) {
  return (
    <div className="space-y-4">
      <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div>
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-blue-600" /> Studio Team Roles & Existing RBAC Integration
            </h2>
            <p className="text-xs text-slate-500">
              Accounts shown below come from Faculty Access & Admin RBAC (`ui_studio` permission). Sub-roles control Edit, Approve, and Publish authority on the server.
            </p>
          </div>
          <span className="text-xs font-semibold text-amber-700 bg-amber-50 px-2.5 py-1 rounded-full flex items-center gap-1">
            <Lock className="w-3.5 h-3.5" /> Auth, Payments & Exam Rules Protected
          </span>
        </div>

        <div className="space-y-2">
          {teamMembers.map((m) => {
            const isSystemAdmin = m.role === 'super_admin' || m.role === 'admin';
            return (
              <div key={m.id} className="p-3 border border-slate-200 rounded-lg flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="text-xs font-bold text-slate-900">
                    {m.name} <span className="text-slate-400 font-normal">({m.email})</span>
                  </div>
                  <div className="text-[11px] text-slate-500">
                    RBAC Role: <span className="font-semibold">{m.role}</span> • Envs:{' '}
                    {(m.allowedEnvs || []).join(', ')}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <select
                    disabled={!isOwner || isSystemAdmin}
                    value={m.studioRole}
                    onChange={(e) =>
                      onUpdateTeamRole(m.id, {
                        studioRole: e.target.value,
                        allowedEnvs: m.allowedEnvs || ['development', 'staging'],
                      })
                    }
                    className="text-xs border border-slate-200 rounded-lg px-2.5 py-1.5 font-semibold disabled:bg-slate-100"
                  >
                    <option value="owner">Owner (Full Control)</option>
                    <option value="publisher">Publisher (Approve & Publish)</option>
                    <option value="reviewer">Reviewer (Preview & Approve)</option>
                    <option value="designer">Designer (Themes & Templates)</option>
                    <option value="content_editor">Content Editor (Copy & Banners)</option>
                    <option value="analyst">Analyst (Read-Only)</option>
                  </select>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
        <h3 className="text-sm font-bold text-slate-900">Studio Audit Trail</h3>
        <div className="space-y-1.5 max-h-80 overflow-y-auto">
          {auditLogs.map((log) => (
            <div key={log.id} className="p-2.5 bg-slate-50 rounded-lg text-xs flex flex-wrap items-center justify-between gap-2">
              <div>
                <span className="font-bold text-slate-800">{log.action}</span>{' '}
                <span className="text-slate-600">— {log.summary}</span>
                <div className="text-[10px] text-slate-400">
                  Actor: {log.actor_name} ({log.actor_role}) • Target: {log.target}
                </div>
              </div>
              <span className="text-[10px] text-slate-400">
                {new Date(log.created_at).toLocaleString()}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
