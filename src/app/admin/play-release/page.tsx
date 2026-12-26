'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  Cloud,
  ExternalLink,
  GitBranch,
  KeyRound,
  Layers,
  Loader2,
  PauseCircle,
  Play,
  RefreshCw,
  Rocket,
  RotateCcw,
  Settings,
  ShieldCheck,
  Sparkles,
  UploadCloud,
  Wrench,
  XCircle,
} from 'lucide-react';
import { toast } from 'sonner';
import { ApiService } from '@/lib/api-service';
import { useAuth } from '@/lib/auth-context';
import { hasPermission, isFullAdmin } from '@/lib/rbac';

type TabId = 'cicd' | 'tracks' | 'doctor' | 'credentials';

const TRACK_ORDER = ['internal', 'alpha', 'beta', 'production'] as const;

export default function PlayReleaseCenterPage() {
  const { adminUser } = useAuth();
  const canAccess = isFullAdmin(adminUser) || hasPermission(adminUser, 'settings') || hasPermission(adminUser, 'ui_studio');

  const [tab, setTab] = useState<TabId>('cicd');
  const [loading, setLoading] = useState(true);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [data, setData] = useState<any>(null);

  // Cloud CI/CD trigger controls
  const [track, setTrack] = useState<'internal' | 'alpha' | 'beta' | 'production'>('internal');
  const [releaseStatus, setReleaseStatus] = useState<'completed' | 'draft' | 'inProgress'>('completed');
  const [userFraction, setUserFraction] = useState<number>(0.25);
  const [versionBump, setVersionBump] = useState<'none' | 'build' | 'patch' | 'minor'>('build');
  const [runTests, setRunTests] = useState(true);
  const [syncVpsIcons, setSyncVpsIcons] = useState(true);
  const [pushPendingFirst, setPushPendingFirst] = useState(true);
  const [commitMessage, setCommitMessage] = useState('chore(release): cloud Play Store CI/CD build');
  const [releaseNotesEn, setReleaseNotesEn] = useState(
    'Performance improvements, bug fixes, and seasonal UI/icon enhancements.'
  );
  const [releaseNotesHi, setReleaseNotesHi] = useState(
    'बेहतर स्पीड, स्थिरता और नए ऐप फीचर्स।'
  );

  // Credentials form
  const [ghOwner, setGhOwner] = useState('Minzor');
  const [ghRepo, setGhRepo] = useState('narmadanchalsmartclassess');
  const [ghBranch, setGhBranch] = useState('main');
  const [ghToken, setGhToken] = useState('');

  // Selected run inspection
  const [selectedRunId, setSelectedRunId] = useState<number | null>(null);

  // Live Play Track rollout/notes inline editor
  const [promoteTarget, setPromoteTarget] = useState<Record<string, string>>({
    internal: 'production',
    alpha: 'production',
    beta: 'production',
  });
  const [rolloutEditTrack, setRolloutEditTrack] = useState<string | null>(null);
  const [rolloutPct, setRolloutPct] = useState<number>(50);

  const loadState = useCallback(async (withTracks = false, runId?: number | null) => {
    try {
      const qs = new URLSearchParams();
      qs.set('includeLogs', '1');
      if (withTracks) qs.set('includeTracks', '1');
      if (runId) qs.set('runId', String(runId));
      const tok =
        ApiService.token ||
        (typeof window !== 'undefined'
          ? localStorage.getItem('admin_token') || localStorage.getItem('adminToken')
          : null);
      const headers: Record<string, string> = tok
        ? { Authorization: `Bearer ${tok}` }
        : {};
      const res = await fetch(`/api/play-cicd?${qs.toString()}`, { headers, cache: 'no-store' }).then((r) => r.json());
      if (res?.success) {
        setData(res);
        setGhOwner(res.config?.owner || 'Minzor');
        setGhRepo(res.config?.repo || 'narmadanchalsmartclassess');
        setGhBranch(res.config?.branch || 'main');
      }
    } catch (e: any) {
      toast.error(e?.message || 'Failed loading Play CI/CD state');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadState(true);
  }, [loadState]);

  // Auto-poll while any GitHub Actions run is queued or in_progress
  const hasActiveRun = (data?.workflowRuns || []).some(
    (r: any) => r.status === 'queued' || r.status === 'in_progress'
  );
  useEffect(() => {
    if (!hasActiveRun) return;
    const t = setInterval(() => loadState(false, selectedRunId), 2500);
    return () => clearInterval(t);
  }, [hasActiveRun, loadState, selectedRunId]);

  const callApi = async (actionKey: string, payload: Record<string, any>, reloadTracks = false) => {
    setBusyAction(actionKey);
    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      const tok =
        ApiService.token ||
        (typeof window !== 'undefined'
          ? localStorage.getItem('admin_token') || localStorage.getItem('adminToken')
          : null);
      if (tok) headers['Authorization'] = `Bearer ${tok}`;
      const res = await fetch('/api/play-cicd', {
        method: 'POST',
        headers,
        body: JSON.stringify(payload),
      }).then((r) => r.json());
      if (res?.success) {
        toast.success(res.message || 'Action completed');
        await loadState(reloadTracks, selectedRunId);
      } else {
        toast.error(res?.message || 'Action failed');
      }
      return res;
    } finally {
      setBusyAction(null);
    }
  };

  if (!canAccess) {
    return (
      <div className="p-8 bg-white border border-slate-200 rounded-xl text-center">
        <ShieldCheck className="w-10 h-10 text-red-500 mx-auto mb-2" />
        <h2 className="text-base font-bold text-slate-900">Access Restricted</h2>
        <p className="text-xs text-slate-500 mt-1">You do not have permission to manage Play Store CI/CD.</p>
      </div>
    );
  }

  const checks: any[] = data?.checks || [];
  const failCount = checks.filter((c) => c.status === 'fail').length;
  const warnCount = checks.filter((c) => c.status === 'warn').length;
  const pendingGitCount = data?.app?.pendingGitChanges?.length || 0;

  return (
    <div className="space-y-5">
      {/* Header Banner */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4 shadow-xs">
        <div className="flex items-start gap-3">
          <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-emerald-600 to-blue-600 text-white flex items-center justify-center shrink-0">
            <Rocket className="w-5 h-5" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-lg font-extrabold text-slate-900">
                Play Store CI/CD &amp; Release Manager
              </h1>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200 flex items-center gap-1">
                <Cloud className="w-3 h-3" /> Runs on GitHub Actions (Zero VPS CPU)
              </span>
              {data?.app && (
                <span className="text-[11px] font-mono font-bold px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                  App v{data.app.versionName}+{data.app.buildNumber}
                </span>
              )}
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Isolated cloud release pipeline — completely separate from local dev/ADB builds. Build, sign, test, push to Google Play tracks, and auto-fix issues in one place.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => loadState(true, selectedRunId)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <RefreshCw className="w-3.5 h-3.5" /> Refresh All
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-2">
        {(
          [
            { id: 'cicd', label: 'Cloud CI/CD Pipeline', icon: Cloud },
            { id: 'tracks', label: 'Play Console Tracks', icon: Layers },
            {
              id: 'doctor',
              label: `Auto-Fix & Doctor${failCount + warnCount > 0 ? ` (${failCount + warnCount})` : ''}`,
              icon: Wrench,
            },
            { id: 'credentials', label: 'Credentials & Secrets', icon: KeyRound },
          ] as const
        ).map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold transition-colors ${
                active
                  ? 'bg-slate-900 text-white shadow-xs'
                  : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-50'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {t.label}
            </button>
          );
        })}
      </div>

      {loading ? (
        <div className="p-12 bg-white border border-slate-200 rounded-xl flex items-center justify-center">
          <Loader2 className="w-6 h-6 animate-spin text-blue-600" />
        </div>
      ) : (
        <>
          {/* Quick Status Banner if Setup Needed */}
          {(!data?.config?.githubConnected || failCount > 0) && tab !== 'credentials' && tab !== 'doctor' && (
            <div className="p-3.5 bg-amber-50 border border-amber-200 rounded-xl flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-xs text-amber-950">
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                <span>
                  {data?.config?.bridgeAuthError
                    ? 'Admin session could not unlock saved CI/CD credentials from VPS (session expired or missing). Refresh or re-login to restore your saved GitHub PAT automatically.'
                    : data?.config?.configured && !data?.config?.githubConnected
                      ? `Saved GitHub token failed repo check (${data?.config?.githubError || 'check network or token scopes'}).`
                      : !data?.config?.githubConnected
                        ? 'Connect your GitHub Token once in Credentials & Secrets so cloud CI/CD can sync secrets & trigger builds.'
                        : `${failCount} preflight item(s) need attention before publishing to Play Store.`}
                </span>
              </div>
              <button
                type="button"
                onClick={() =>
                  data?.config?.bridgeAuthError
                    ? loadState(true, selectedRunId)
                    : setTab(!data?.config?.githubConnected ? 'credentials' : 'doctor')
                }
                className="px-3 py-1.5 rounded-lg bg-amber-600 text-white text-xs font-bold hover:bg-amber-700"
              >
                {data?.config?.bridgeAuthError
                  ? 'Retry Sync'
                  : !data?.config?.githubConnected
                    ? 'Connect GitHub PAT'
                    : 'Open Auto-Fix Doctor'}
              </button>
            </div>
          )}

          {/* ================= TAB 1: CLOUD CI/CD PIPELINE ================= */}
          {tab === 'cicd' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
              {/* Left: Custom Cloud Release Controls */}
              <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-4 space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                    <GitBranch className="w-4 h-4 text-blue-600" /> Cloud Release Controls
                  </h2>
                  <span className="text-[11px] font-mono text-slate-500">
                    {data?.config?.owner}/{data?.config?.repo}:{data?.config?.branch}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="text-[11px] font-bold text-slate-600">Play Track</label>
                    <select
                      value={track}
                      onChange={(e) => setTrack(e.target.value as any)}
                      className="w-full text-xs border border-slate-200 rounded-lg px-2.5 py-2 mt-1 font-semibold"
                    >
                      <option value="internal">Internal Testing</option>
                      <option value="alpha">Closed Track (Alpha)</option>
                      <option value="beta">Open Track (Beta)</option>
                      <option value="production">Production (All Users)</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-[11px] font-bold text-slate-600">Release Mode</label>
                    <select
                      value={releaseStatus}
                      onChange={(e) => setReleaseStatus(e.target.value as any)}
                      className="w-full text-xs border border-slate-200 rounded-lg px-2.5 py-2 mt-1 font-semibold"
                    >
                      <option value="completed">Auto Rollout (100%)</option>
                      <option value="inProgress">Staged Rollout (%)</option>
                      <option value="draft">Draft (Manual Review)</option>
                    </select>
                  </div>
                </div>

                {releaseStatus === 'inProgress' && (
                  <div className="p-3 bg-blue-50 border border-blue-200 rounded-lg space-y-1">
                    <div className="flex justify-between text-xs font-bold text-blue-900">
                      <span>Staged Rollout Share</span>
                      <span>{Math.round(userFraction * 100)}% of users</span>
                    </div>
                    <input
                      type="range"
                      min={0.05}
                      max={1}
                      step={0.05}
                      value={userFraction}
                      onChange={(e) => setUserFraction(Number(e.target.value))}
                      className="w-full"
                    />
                  </div>
                )}

                <div>
                  <label className="text-[11px] font-bold text-slate-600">Auto Version Bump (Inside Cloud Runner)</label>
                  <select
                    value={versionBump}
                    onChange={(e) => setVersionBump(e.target.value as any)}
                    className="w-full text-xs border border-slate-200 rounded-lg px-2.5 py-2 mt-1 font-semibold"
                  >
                    <option value="build">Bump Build Number (+{data?.app?.buildNumber} → +{Number(data?.app?.buildNumber || 0) + 1})</option>
                    <option value="patch">Bump Patch Version + Build</option>
                    <option value="minor">Bump Minor Version + Build</option>
                    <option value="none">No Bump (Use Current pubspec.yaml)</option>
                  </select>
                </div>

                <div className="space-y-2">
                  <div>
                    <label className="text-[11px] font-bold text-slate-600">Release Notes (English — Play Store)</label>
                    <textarea
                      rows={2}
                      value={releaseNotesEn}
                      onChange={(e) => setReleaseNotesEn(e.target.value)}
                      className="w-full text-xs border border-slate-200 rounded-lg px-2.5 py-1.5 mt-0.5"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-bold text-slate-600">Release Notes (Hindi — Play Store)</label>
                    <textarea
                      rows={2}
                      value={releaseNotesHi}
                      onChange={(e) => setReleaseNotesHi(e.target.value)}
                      className="w-full text-xs border border-slate-200 rounded-lg px-2.5 py-1.5 mt-0.5"
                    />
                  </div>
                </div>

                <div className="space-y-1.5 text-xs bg-slate-50 p-3 rounded-xl border border-slate-200">
                  <label className="flex items-center justify-between cursor-pointer">
                    <span>Run Flutter unit tests before build</span>
                    <input type="checkbox" checked={runTests} onChange={(e) => setRunTests(e.target.checked)} />
                  </label>
                  <label className="flex items-center justify-between cursor-pointer">
                    <span>Sync shipped icon catalogue to VPS</span>
                    <input type="checkbox" checked={syncVpsIcons} onChange={(e) => setSyncVpsIcons(e.target.checked)} />
                  </label>
                  <label className="flex items-center justify-between cursor-pointer">
                    <span>
                      Push local mobile changes first ({pendingGitCount} modified)
                    </span>
                    <input
                      type="checkbox"
                      checked={pushPendingFirst}
                      onChange={(e) => setPushPendingFirst(e.target.checked)}
                    />
                  </label>
                  {pushPendingFirst && pendingGitCount > 0 && (
                    <input
                      type="text"
                      value={commitMessage}
                      onChange={(e) => setCommitMessage(e.target.value)}
                      placeholder="Git commit message"
                      className="w-full text-xs border border-slate-200 rounded px-2 py-1 mt-1 bg-white"
                    />
                  )}
                </div>

                <div className="space-y-2 pt-1">
                  <button
                    type="button"
                    disabled={!data?.config?.githubConnected || busyAction !== null}
                    onClick={() =>
                      callApi('trigger', {
                        action: 'trigger_cloud_build',
                        track,
                        releaseStatus,
                        userFraction: String(userFraction),
                        versionBump,
                        runTests,
                        syncVpsIcons,
                        pushPendingFirst,
                        commitMessage,
                        releaseNotesEn,
                        releaseNotesHi,
                      })
                    }
                    className="w-full py-2.5 rounded-xl bg-gradient-to-r from-emerald-600 to-blue-600 text-white text-xs font-bold hover:opacity-95 disabled:opacity-50 flex items-center justify-center gap-2 shadow-sm"
                  >
                    {busyAction === 'trigger' ? <Loader2 className="w-4 h-4 animate-spin" /> : <Rocket className="w-4 h-4" />}
                    Trigger Cloud Build &amp; Auto-Publish to Play Store
                  </button>

                  <button
                    type="button"
                    disabled={!data?.config?.githubConnected || busyAction !== null}
                    onClick={() =>
                      callApi('push_only', {
                        action: 'push_mobile_changes',
                        commitMessage,
                      })
                    }
                    className="w-full py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 flex items-center justify-center gap-1.5"
                  >
                    <UploadCloud className="w-3.5 h-3.5" />
                    Commit &amp; Push Safe Mobile Changes Only ({pendingGitCount})
                  </button>
                </div>
              </div>

              {/* Right: Live GitHub Actions Runs & Step Inspector */}
              <div className="lg:col-span-7 space-y-4">
                <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <h2 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                      <Activity className="w-4 h-4 text-emerald-600" /> Live GitHub Actions Runs
                    </h2>
                    {data?.config?.repoInfo?.htmlUrl && (
                      <a
                        href={`${data.config.repoInfo.htmlUrl}/actions`}
                        target="_blank"
                        rel="noreferrer"
                        className="text-xs font-semibold text-blue-600 hover:underline flex items-center gap-1"
                      >
                        Open on GitHub <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                  </div>

                  {!data?.config?.githubConnected ? (
                    <div className="p-6 text-center bg-slate-50 rounded-xl text-xs text-slate-500">
                      {data?.config?.bridgeAuthError
                        ? 'Re-authenticate or click Refresh All to load saved GitHub Actions credentials from VPS.'
                        : data?.config?.configured
                          ? `GitHub check failed: ${data?.config?.githubError || 'Verify PAT in Credentials & Secrets.'}`
                          : <>Connect your GitHub Token in <b>Credentials &amp; Secrets</b> to view and trigger GitHub Actions runs here.</>}
                    </div>
                  ) : (data?.workflowRuns || []).length === 0 ? (
                    <div className="p-6 text-center bg-slate-50 rounded-xl text-xs text-slate-500">
                      No Play Store CI/CD runs yet. Click <b>Trigger Cloud Build &amp; Auto-Publish</b> on the left.
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      {data.workflowRuns.map((run: any) => {
                        const isSelected = (selectedRunId || data.workflowRuns[0]?.id) === run.id;
                        return (
                          <div
                            key={run.id}
                            onClick={() => {
                              setSelectedRunId(run.id);
                              loadState(false, run.id);
                            }}
                            className={`p-3 rounded-xl border cursor-pointer transition-colors ${
                              isSelected ? 'border-blue-500 bg-blue-50/40' : 'border-slate-200 hover:bg-slate-50'
                            }`}
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="flex items-center gap-2">
                                <span
                                  className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full ${
                                    run.conclusion === 'success'
                                      ? 'bg-emerald-100 text-emerald-700'
                                      : run.conclusion === 'failure'
                                      ? 'bg-red-100 text-red-700'
                                      : run.status === 'in_progress' || run.status === 'queued'
                                      ? 'bg-blue-100 text-blue-700'
                                      : 'bg-slate-100 text-slate-600'
                                  }`}
                                >
                                  {run.conclusion || run.status}
                                </span>
                                <span className="text-xs font-bold text-slate-900">
                                  #{run.runNumber} • {run.title}
                                </span>
                              </div>
                              <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                                {(run.status === 'in_progress' || run.status === 'queued') ? (
                                  <button
                                    type="button"
                                    onClick={() => callApi(`cancel_${run.id}`, { action: 'cancel_workflow', runId: run.id })}
                                    className="px-2 py-1 rounded bg-red-50 text-red-700 text-[10px] font-bold hover:bg-red-100"
                                  >
                                    Cancel
                                  </button>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => callApi(`rerun_${run.id}`, { action: 'rerun_workflow', runId: run.id })}
                                    className="px-2 py-1 rounded bg-slate-100 text-slate-700 text-[10px] font-bold hover:bg-slate-200 flex items-center gap-1"
                                  >
                                    <RotateCcw className="w-3 h-3" /> Re-run
                                  </button>
                                )}
                                <a
                                  href={run.htmlUrl}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="px-2 py-1 rounded border border-slate-200 text-[10px] font-semibold text-slate-700"
                                >
                                  Logs
                                </a>
                              </div>
                            </div>
                            <div className="text-[11px] text-slate-500 mt-1 font-mono">
                              {run.branch} ({run.sha}) • {run.event} • by {run.actor}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Live Steps Breakdown + Process Logs of Selected Run */}
                {(data?.selectedRunJobs || []).length > 0 && (
                  <div className="bg-slate-950 text-slate-100 border border-slate-800 rounded-xl p-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className="text-xs font-bold text-slate-200 uppercase tracking-wider flex items-center gap-1.5">
                          {data.selectedRunJobs[0].status === 'in_progress' && (
                            <Loader2 className="w-3.5 h-3.5 text-sky-400 animate-spin" />
                          )}
                          Cloud Job Process ({data.selectedRunJobs[0].name})
                        </div>
                        <div className="text-[11px] text-slate-400 mt-0.5">
                          Current Step: <b className="text-sky-300">{data.selectedRunJobs[0].currentStepName || 'Initializing'}</b>
                        </div>
                      </div>
                      <span className="font-mono text-xs font-bold px-2 py-0.5 rounded bg-slate-900 border border-slate-700 text-sky-300">
                        {data.selectedRunJobs[0].progressPercent ?? 0}%
                      </span>
                    </div>

                    <div className="w-full h-2 bg-slate-900 rounded-full overflow-hidden border border-slate-800">
                      <div
                        className={`h-full transition-all duration-500 ${
                          data.selectedRunJobs[0].conclusion === 'failure'
                            ? 'bg-rose-500'
                            : data.selectedRunJobs[0].conclusion === 'success'
                            ? 'bg-emerald-500'
                            : 'bg-gradient-to-r from-sky-400 to-blue-500'
                        }`}
                        style={{ width: `${data.selectedRunJobs[0].progressPercent ?? 0}%` }}
                      />
                    </div>

                    <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1">
                      {(data.selectedRunJobs[0].steps || []).map((st: any) => (
                        <div
                          key={st.number}
                          className="flex items-center justify-between text-xs px-2.5 py-1.5 rounded bg-slate-900 border border-slate-800"
                        >
                          <span className="font-mono text-slate-200">
                            {st.number}. {st.name}
                          </span>
                          <span
                            className={`text-[10px] font-bold uppercase ${
                              st.conclusion === 'success'
                                ? 'text-emerald-400'
                                : st.conclusion === 'failure'
                                ? 'text-red-400'
                                : st.status === 'in_progress'
                                ? 'text-sky-400'
                                : 'text-slate-500'
                            }`}
                          >
                            {st.conclusion || st.status}
                          </span>
                        </div>
                      ))}
                    </div>

                    <div className="space-y-1 pt-2 border-t border-slate-800">
                      <div className="flex items-center justify-between text-[11px] text-slate-400">
                        <span className="font-bold uppercase tracking-wider">Live Build Terminal Logs</span>
                        <span>{(data?.selectedRunLogs?.lines || []).length} lines</span>
                      </div>
                      <div className="h-52 overflow-y-auto bg-black/80 border border-slate-800 rounded-lg p-2.5 font-mono text-[10.5px] leading-relaxed text-slate-200 space-y-0.5">
                        {data?.selectedRunLogs?.available && (data.selectedRunLogs.lines || []).length > 0 ? (
                          data.selectedRunLogs.lines.map((ln: string, idx: number) => (
                            <div
                              key={idx}
                              className={`whitespace-pre-wrap break-all ${
                                /error|failed|exception/i.test(ln)
                                  ? 'text-rose-400'
                                  : /✓|success|built|uploaded/i.test(ln)
                                  ? 'text-emerald-300'
                                  : 'text-slate-300'
                              }`}
                            >
                              {ln}
                            </div>
                          ))
                        ) : (
                          <div className="text-slate-400">
                            {data?.selectedRunLogs?.note || 'Select a workflow run above to inspect terminal logs.'}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ================= TAB 2: PLAY CONSOLE LIVE TRACKS ================= */}
          {tab === 'tracks' && (
            <div className="space-y-4">
              {data?.playTracksError && (
                <div className="p-4 bg-red-50 border border-red-200 rounded-xl text-xs text-red-800">
                  {data.playTracksError}
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {TRACK_ORDER.map((tName) => {
                  const found = (data?.playTracks || []).find((t: any) => t.track === tName);
                  const latest = found?.releases?.[0];
                  const notesEn =
                    (latest?.releaseNotes || []).find((n: any) => n.language === 'en-US')?.text || '';
                  return (
                    <div key={tName} className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
                      <div className="flex items-center justify-between">
                        <div>
                          <div className="text-sm font-extrabold uppercase tracking-wide text-slate-900">
                            {tName} Track
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {latest
                              ? `VersionCode(s): ${(latest.versionCodes || []).join(', ')}`
                              : 'No active release on this track'}
                          </div>
                        </div>
                        {latest && (
                          <span
                            className={`text-[10px] font-bold uppercase px-2.5 py-0.5 rounded-full ${
                              latest.status === 'completed'
                                ? 'bg-emerald-100 text-emerald-700'
                                : latest.status === 'inProgress'
                                ? 'bg-blue-100 text-blue-700'
                                : latest.status === 'halted'
                                ? 'bg-red-100 text-red-700'
                                : 'bg-amber-100 text-amber-800'
                            }`}
                          >
                            {latest.status}
                            {latest.userFraction ? ` (${Math.round(latest.userFraction * 100)}%)` : ''}
                          </span>
                        )}
                      </div>

                      {notesEn && (
                        <p className="text-xs bg-slate-50 border border-slate-100 p-2.5 rounded-lg text-slate-600">
                          {notesEn}
                        </p>
                      )}

                      {latest && (
                        <div className="space-y-2 pt-2 border-t border-slate-100">
                          <div className="flex flex-wrap gap-2">
                            {tName !== 'production' && (
                              <div className="flex items-center gap-1">
                                <select
                                  value={promoteTarget[tName] || 'production'}
                                  onChange={(e) =>
                                    setPromoteTarget((p) => ({ ...p, [tName]: e.target.value }))
                                  }
                                  className="text-xs border border-slate-200 rounded-lg px-2 py-1"
                                >
                                  {TRACK_ORDER.filter((x) => x !== tName).map((target) => (
                                    <option key={target} value={target}>
                                      → {target}
                                    </option>
                                  ))}
                                </select>
                                <button
                                  type="button"
                                  disabled={busyAction !== null}
                                  onClick={() =>
                                    callApi(
                                      `promote_${tName}`,
                                      {
                                        action: 'promote_track',
                                        fromTrack: tName,
                                        toTrack: promoteTarget[tName] || 'production',
                                        status: 'completed',
                                      },
                                      true
                                    )
                                  }
                                  className="px-2.5 py-1 rounded-lg bg-blue-600 text-white text-xs font-bold hover:bg-blue-700 flex items-center gap-1"
                                >
                                  <ArrowUpRight className="w-3.5 h-3.5" /> Promote
                                </button>
                              </div>
                            )}

                            {latest.status === 'inProgress' && (
                              <button
                                type="button"
                                disabled={busyAction !== null}
                                onClick={() =>
                                  callApi(`halt_${tName}`, { action: 'halt_track', track: tName }, true)
                                }
                                className="px-2.5 py-1 rounded-lg bg-red-100 text-red-700 text-xs font-bold hover:bg-red-200 flex items-center gap-1"
                              >
                                <PauseCircle className="w-3.5 h-3.5" /> Halt
                              </button>
                            )}

                            {latest.status === 'halted' && (
                              <button
                                type="button"
                                disabled={busyAction !== null}
                                onClick={() =>
                                  callApi(
                                    `resume_${tName}`,
                                    { action: 'resume_track', track: tName, fraction: '1.0' },
                                    true
                                  )
                                }
                                className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700 flex items-center gap-1"
                              >
                                <Play className="w-3.5 h-3.5" /> Resume 100%
                              </button>
                            )}

                            <button
                              type="button"
                              onClick={() => {
                                setRolloutEditTrack(rolloutEditTrack === tName ? null : tName);
                                setRolloutPct(Math.round((latest.userFraction || 0.5) * 100));
                              }}
                              className="px-2.5 py-1 rounded-lg border border-slate-200 text-xs font-semibold hover:bg-slate-50"
                            >
                              Adjust Rollout %
                            </button>
                          </div>

                          {rolloutEditTrack === tName && (
                            <div className="p-2.5 bg-slate-50 rounded-lg border border-slate-200 flex items-center gap-3">
                              <input
                                type="range"
                                min={10}
                                max={100}
                                step={10}
                                value={rolloutPct}
                                onChange={(e) => setRolloutPct(Number(e.target.value))}
                                className="flex-1"
                              />
                              <span className="text-xs font-bold w-10">{rolloutPct}%</span>
                              <button
                                type="button"
                                onClick={() => {
                                  const f = rolloutPct / 100;
                                  callApi(
                                    `rollout_${tName}`,
                                    {
                                      action: 'set_rollout',
                                      track: tName,
                                      fraction: String(f),
                                      status: f >= 1 ? 'completed' : 'inProgress',
                                    },
                                    true
                                  );
                                  setRolloutEditTrack(null);
                                }}
                                className="px-2.5 py-1 rounded bg-slate-900 text-white text-xs font-bold"
                              >
                                Apply
                              </button>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* ================= TAB 3: PREFLIGHT DOCTOR & AUTO-FIX ================= */}
          {tab === 'doctor' && (
            <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                    <Sparkles className="w-4 h-4 text-violet-600" /> CI/CD Preflight Doctor &amp; 1-Click Auto-Fix
                  </h2>
                  <p className="text-xs text-slate-500">
                    Automatically detects and fixes GitHub Secrets, versionCode conflicts against Play Console, and icon catalogue desync.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => loadState(true, selectedRunId)}
                  className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold hover:bg-slate-50"
                >
                  Re-Scan Diagnostics
                </button>
              </div>

              <div className="space-y-2.5">
                {checks.map((c) => (
                  <div
                    key={c.id}
                    className="p-3.5 rounded-xl border border-slate-200 flex flex-wrap items-center justify-between gap-3"
                  >
                    <div className="flex items-start gap-2.5">
                      {c.status === 'ok' ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 mt-0.5 shrink-0" />
                      ) : c.status === 'fail' ? (
                        <XCircle className="w-4 h-4 text-red-600 mt-0.5 shrink-0" />
                      ) : (
                        <AlertTriangle className="w-4 h-4 text-amber-500 mt-0.5 shrink-0" />
                      )}
                      <div>
                        <div className="text-xs font-bold text-slate-900">{c.title}</div>
                        <div className="text-xs text-slate-500">{c.detail}</div>
                      </div>
                    </div>

                    {c.autoFixId && (
                      <button
                        type="button"
                        disabled={busyAction !== null}
                        onClick={() => callApi(`fix_${c.autoFixId}`, { action: 'auto_fix', fixId: c.autoFixId }, true)}
                        className="px-3 py-1.5 rounded-lg bg-violet-600 text-white text-xs font-bold hover:bg-violet-700 flex items-center gap-1.5 shrink-0"
                      >
                        <Wrench className="w-3.5 h-3.5" /> Auto-Fix Now
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ================= TAB 4: CREDENTIALS & SECRETS ================= */}
          {tab === 'credentials' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
                <h2 className="text-sm font-bold text-slate-900">1. GitHub Repository &amp; Token (PAT)</h2>
                <p className="text-xs text-slate-500">
                  Create a GitHub Personal Access Token (classic with <code>repo</code> + <code>workflow</code>, or fine-grained with Actions/Secrets/Contents read+write). Saved locally with chmod 600 and never sent to VPS.
                </p>
                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label className="text-[11px] font-semibold text-slate-600">Owner</label>
                    <input
                      type="text"
                      value={ghOwner}
                      onChange={(e) => setGhOwner(e.target.value)}
                      className="w-full text-xs border border-slate-200 rounded-lg px-2.5 py-1.5 mt-0.5 font-mono"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-semibold text-slate-600">Repo</label>
                    <input
                      type="text"
                      value={ghRepo}
                      onChange={(e) => setGhRepo(e.target.value)}
                      className="w-full text-xs border border-slate-200 rounded-lg px-2.5 py-1.5 mt-0.5 font-mono"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-semibold text-slate-600">Branch</label>
                    <input
                      type="text"
                      value={ghBranch}
                      onChange={(e) => setGhBranch(e.target.value)}
                      className="w-full text-xs border border-slate-200 rounded-lg px-2.5 py-1.5 mt-0.5 font-mono"
                    />
                  </div>
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-slate-600">
                    GitHub Personal Access Token {data?.config?.maskedToken ? `(Saved: ${data.config.maskedToken})` : ''}
                  </label>
                  <input
                    type="password"
                    value={ghToken}
                    onChange={(e) => setGhToken(e.target.value)}
                    placeholder="ghp_... or github_pat_..."
                    className="w-full text-xs border border-slate-200 rounded-lg px-2.5 py-2 mt-0.5 font-mono"
                  />
                </div>
                <div className="flex flex-wrap gap-2 pt-1">
                  <button
                    type="button"
                    disabled={busyAction !== null}
                    onClick={() =>
                      callApi('save_gh', {
                        action: 'save_github_config',
                        owner: ghOwner,
                        repo: ghRepo,
                        branch: ghBranch,
                        ...(ghToken.trim() ? { githubToken: ghToken.trim() } : {}),
                      })
                    }
                    className="px-4 py-2 rounded-lg bg-slate-900 text-white text-xs font-bold hover:bg-slate-800"
                  >
                    Save &amp; Verify GitHub Token
                  </button>
                  <button
                    type="button"
                    disabled={!data?.config?.githubConnected || busyAction !== null}
                    onClick={() => callApi('sync_sec', { action: 'sync_github_secrets' })}
                    className="px-4 py-2 rounded-lg bg-blue-600 text-white text-xs font-bold hover:bg-blue-700 disabled:opacity-50"
                  >
                    Auto-Encrypt &amp; Sync All Secrets to GitHub
                  </button>
                </div>
              </div>

              <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
                <h2 className="text-sm font-bold text-slate-900">2. Google Play Store Service Account Key</h2>
                <p className="text-xs text-slate-500">
                  {data?.app?.playStoreConfigured
                    ? `Active Service Account: ${data.app.playClientEmail}`
                    : 'Upload your Google Play Console Service Account JSON key.'}
                </p>
                <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-emerald-600 text-white text-xs font-bold cursor-pointer hover:bg-emerald-700">
                  <UploadCloud className="w-4 h-4" /> Upload / Replace Play Store JSON Key
                  <input
                    type="file"
                    accept=".json,application/json"
                    className="hidden"
                    onChange={async (e) => {
                      const f = e.target.files?.[0];
                      if (!f) return;
                      const txt = await f.text();
                      await callApi('save_play', { action: 'save_play_key', serviceAccountJson: txt }, true);
                    }}
                  />
                </label>

                <div className="pt-3 border-t border-slate-100 space-y-1.5">
                  <div className="text-xs font-bold text-slate-700">Secrets Synced on GitHub Actions</div>
                  <div className="flex flex-wrap gap-1.5">
                    {(data?.config?.githubSecrets || []).length > 0 ? (
                      data.config.githubSecrets.map((s: string) => (
                        <span key={s} className="text-[11px] font-mono bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded">
                          {s}
                        </span>
                      ))
                    ) : (
                      <span className="text-xs text-slate-400">No secrets verified yet.</span>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
