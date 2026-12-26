'use client';

import React, { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  ArrowLeft,
  CheckCircle2,
  ChevronRight,
  Clock,
  Download,
  ExternalLink,
  FileCode2,
  FolderGit2,
  Hammer,
  Loader2,
  Play,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  Terminal,
  UploadCloud,
  XCircle,
} from 'lucide-react';
import { toast } from 'sonner';
import { ApiService } from '@/lib/api-service';
import { useAuth } from '@/lib/auth-context';
import { hasPermission, isFullAdmin, toPortalHref } from '@/lib/rbac';

function resolvePreviewUrl(previewPath?: string) {
  if (!previewPath) return '';
  const rewritten = previewPath.replace(
    /^https?:\/\/(?:201\.18\.192\.154|localhost|127\.0\.0\.1):3001(\/(?:icon-previews|uploads)\/)/i,
    '$1'
  );
  if (rewritten.startsWith('http://') || rewritten.startsWith('https://')) {
    return rewritten;
  }
  if (rewritten.startsWith('/icon-previews/') || rewritten.startsWith('/uploads/')) {
    return rewritten;
  }
  return rewritten;
}

function toPascal(key: string) {
  return key
    .split('_')
    .filter(Boolean)
    .map((w) => w[0].toUpperCase() + w.slice(1))
    .join('');
}

function AppIconBuildsContent() {
  const searchParams = useSearchParams();
  const focusIconKey = searchParams.get('icon') || '';
  const { adminUser } = useAuth();

  const canAccess = isFullAdmin(adminUser) || hasPermission(adminUser, 'ui_studio');

  const [loading, setLoading] = useState(true);
  const [icons, setIcons] = useState<any[]>([]);
  const [envInfo, setEnvInfo] = useState<any>(null);
  const [job, setJob] = useState<any>(null);

  const [selectedKeys, setSelectedKeys] = useState<string[]>([]);
  const [buildType, setBuildType] = useState<'debug' | 'release' | 'appbundle'>('debug');
  const [bumpBuildNumber, setBumpBuildNumber] = useState(true);
  const [installDeviceId, setInstallDeviceId] = useState('');
  const [publishToPlayStore, setPublishToPlayStore] = useState(false);
  const [playTrack, setPlayTrack] = useState<'internal' | 'alpha' | 'beta' | 'production'>('internal');
  const [playStatus, setPlayStatus] = useState<'completed' | 'draft'>('completed');
  const [savingPlayKey, setSavingPlayKey] = useState(false);
  const [testingPlayKey, setTestingPlayKey] = useState(false);
  const [pushingCicd, setPushingCicd] = useState(false);
  const [starting, setStarting] = useState(false);
  const [installingAdb, setInstallingAdb] = useState(false);
  const logEndRef = useRef<HTMLDivElement | null>(null);

  const pendingIcons = useMemo(
    () => icons.filter((i) => i.status === 'requires_app_build'),
    [icons]
  );
  const shippedIcons = useMemo(
    () => icons.filter((i) => i.status === 'shipped'),
    [icons]
  );

  const fetchAll = useCallback(async () => {
    try {
      const authHeaders: Record<string, string> = ApiService.token
        ? { Authorization: `Bearer ${ApiService.token}` }
        : {};
      const [iconsRes, buildRes] = await Promise.all([
        ApiService.get('/v1/admin/app-icons'),
        fetch('/api/icon-builds', { headers: authHeaders, cache: 'no-store' }).then((r) => r.json()),
      ]);
      if (iconsRes?.success) {
        const list = iconsRes.icons || [];
        setIcons(list);
        setSelectedKeys((prev) => {
          if (prev.length > 0) return prev;
          const pending = list.filter((i: any) => i.status === 'requires_app_build');
          if (focusIconKey && pending.some((i: any) => i.iconKey === focusIconKey)) {
            return [focusIconKey];
          }
          return pending.map((i: any) => i.iconKey);
        });
      }
      if (buildRes?.success) {
        setEnvInfo(buildRes.env);
        setJob(buildRes.job);
        if (buildRes.env?.adbDevices?.length > 0) {
          setInstallDeviceId((prev) => prev || buildRes.env.adbDevices[0].id);
        }
      }
    } catch (e: any) {
      toast.error(e?.message || 'Failed to load build environment');
    } finally {
      setLoading(false);
    }
  }, [focusIconKey]);

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  // Poll live status every 1.5s while running
  useEffect(() => {
    if (job?.status !== 'running') return;
    const timer = setInterval(async () => {
      try {
        const headers: Record<string, string> = ApiService.token
          ? { Authorization: `Bearer ${ApiService.token}` }
          : {};
        const res = await fetch('/api/icon-builds', { headers, cache: 'no-store' }).then((r) => r.json());
        if (res?.success) {
          setEnvInfo(res.env);
          setJob(res.job);
          if (res.job?.status === 'success') {
            toast.success('App Build finished & synced! Selected icons are now Shipped.');
            const iconsRes = await ApiService.get('/v1/admin/app-icons');
            if (iconsRes?.success) setIcons(iconsRes.icons || []);
          } else if (res.job?.status === 'failed') {
            toast.error(res.job?.error || 'Build failed — inspect terminal logs.');
          }
        }
      } catch (_) {}
    }, 1500);
    return () => clearInterval(timer);
  }, [job?.status]);

  useEffect(() => {
    logEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [job?.logs?.length]);

  const toggleKey = (key: string) => {
    setSelectedKeys((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
    );
  };

  const handleStartBuild = async () => {
    setStarting(true);
    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (ApiService.token) headers['Authorization'] = `Bearer ${ApiService.token}`;

      const res = await fetch('/api/icon-builds', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          action: 'start_build',
          iconKeys: selectedKeys,
          buildType: publishToPlayStore ? 'appbundle' : buildType,
          bumpBuildNumber,
          installDeviceId: publishToPlayStore || buildType === 'appbundle' ? '' : installDeviceId,
          publishToPlayStore,
          playTrack,
          playStatus,
        }),
      }).then((r) => r.json());

      if (res?.success) {
        if (res.job) setJob(res.job);
        toast.success(res.message || 'App Build started! Tracking live progress below.');
      } else {
        toast.error(res?.message || 'Failed to start build');
      }
    } finally {
      setStarting(false);
    }
  };

  const handleInstallAdb = async () => {
    if (!installDeviceId) {
      toast.error('Select a connected Android phone first.');
      return;
    }
    setInstallingAdb(true);
    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (ApiService.token) headers['Authorization'] = `Bearer ${ApiService.token}`;
      const res = await fetch('/api/icon-builds', {
        method: 'POST',
        headers,
        body: JSON.stringify({ action: 'install_adb', deviceId: installDeviceId }),
      }).then((r) => r.json());
      if (res?.success) {
        toast.success(`Installed built APK onto ${installDeviceId} & launched app!`);
        await fetchAll();
      } else {
        toast.error(res?.message || 'ADB install failed');
      }
    } finally {
      setInstallingAdb(false);
    }
  };

  const handleUploadPlayJson = async (file: File) => {
    setSavingPlayKey(true);
    try {
      const text = await file.text();
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (ApiService.token) headers['Authorization'] = `Bearer ${ApiService.token}`;
      const res = await fetch('/api/icon-builds', {
        method: 'POST',
        headers,
        body: JSON.stringify({ action: 'save_play_key', serviceAccountJson: text }),
      }).then((r) => r.json());
      if (res?.success) {
        toast.success(`Saved Play Console key (${res.clientEmail})`);
        await fetchAll();
      } else {
        toast.error(res?.message || 'Invalid Service Account JSON');
      }
    } finally {
      setSavingPlayKey(false);
    }
  };

  const handleTestPlayConnection = async () => {
    setTestingPlayKey(true);
    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (ApiService.token) headers['Authorization'] = `Bearer ${ApiService.token}`;
      const res = await fetch('/api/icon-builds', {
        method: 'POST',
        headers,
        body: JSON.stringify({ action: 'test_play_key' }),
      }).then((r) => r.json());
      if (res?.success) {
        toast.success('Google Play Console connection verified!');
      } else {
        toast.error(res?.message || 'Play Console verification failed');
      }
    } finally {
      setTestingPlayKey(false);
    }
  };

  const handlePushToGitHubCicd = async () => {
    setPushingCicd(true);
    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (ApiService.token) headers['Authorization'] = `Bearer ${ApiService.token}`;
      const res = await fetch('/api/icon-builds', {
        method: 'POST',
        headers,
        body: JSON.stringify({ action: 'push_cicd' }),
      }).then((r) => r.json());
      if (res?.success) {
        toast.success(res.message || 'Pushed to GitHub Actions CI/CD!');
      } else {
        toast.error(res?.message || 'GitHub push failed');
      }
    } finally {
      setPushingCicd(false);
    }
  };

  if (!canAccess) {
    return (
      <div className="p-8 bg-white border border-slate-200 rounded-xl text-center">
        <ShieldCheck className="w-10 h-10 text-red-500 mx-auto mb-2" />
        <h2 className="text-base font-bold text-slate-900">Access Restricted</h2>
        <p className="text-xs text-slate-500 mt-1">You do not have permission to manage App Builds.</p>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Breadcrumb & Header */}
      <div className="space-y-2">
        <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs text-slate-500">
          <Link href={toPortalHref('/admin/ui-studio', adminUser)} className="hover:text-blue-600 font-medium">
            App UI Studio
          </Link>
          <ChevronRight className="w-3.5 h-3.5" />
          <Link
            href={toPortalHref('/admin/app-ui-studio/design-system/app-icons', adminUser)}
            className="hover:text-blue-600 font-medium"
          >
            App Icon Manager
          </Link>
          <ChevronRight className="w-3.5 h-3.5" />
          <span className="font-semibold text-slate-800">App Build & Release Center</span>
        </nav>

        <div className="bg-white border border-slate-200 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3 shadow-xs">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-600 text-white flex items-center justify-center shrink-0">
              <Hammer className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-lg font-extrabold text-slate-900">
                Android App Build & Icon Bundler
              </h1>
              <p className="text-xs text-slate-500">
                Bundles new icons into Android APK resources, updates Manifest & Kotlin aliases, compiles APK/AAB, and syncs to VPS automatically.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Link
              href={toPortalHref('/admin/app-ui-studio/design-system/app-icons?tab=library', adminUser)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> Back to Icon Library
            </Link>
            <button
              type="button"
              onClick={fetchAll}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <RefreshCw className="w-3.5 h-3.5" /> Refresh
            </button>
          </div>
        </div>
      </div>

      {loading ? (
        <div className="p-12 bg-white border border-slate-200 rounded-xl flex items-center justify-center">
          <Loader2 className="w-6 h-6 animate-spin text-blue-600" />
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Left: Build Details, Pending Icons & Config */}
          <div className="lg:col-span-5 space-y-4">
            {/* Environment Details */}
            <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                  <FolderGit2 className="w-4 h-4 text-blue-600" /> Build Environment Details
                </h2>
                <span
                  className={`text-[10px] font-bold px-2 py-0.5 rounded ${
                    envInfo?.flutterAvailable
                      ? 'bg-emerald-100 text-emerald-700'
                      : 'bg-amber-100 text-amber-800'
                  }`}
                >
                  {envInfo?.flutterAvailable ? 'Flutter SDK Ready' : 'CI Mode Only'}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs bg-slate-50 p-3 rounded-xl border border-slate-100">
                <div>
                  <div className="text-[10px] text-slate-500">Package / App ID</div>
                  <div className="font-mono font-bold text-slate-800 truncate">
                    {envInfo?.applicationId}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] text-slate-500">Version & Build</div>
                  <div className="font-mono font-bold text-slate-800">
                    v{envInfo?.versionName} (+{envInfo?.currentBuildNumber} → +
                    {bumpBuildNumber ? envInfo?.nextBuildNumber : envInfo?.currentBuildNumber})
                  </div>
                </div>
                <div className="col-span-2">
                  <div className="text-[10px] text-slate-500">Workspace Directory</div>
                  <div className="font-mono text-[11px] text-slate-700 truncate">
                    {envInfo?.workspaceRoot}
                  </div>
                </div>
                <div className="col-span-2">
                  <div className="text-[10px] text-slate-500">Already Bundled Icons ({shippedIcons.length})</div>
                  <div className="flex flex-wrap gap-1 mt-1">
                    {shippedIcons.map((ic) => (
                      <span
                        key={ic.iconKey}
                        className="text-[10px] font-mono bg-emerald-100 text-emerald-800 px-1.5 py-0.5 rounded"
                      >
                        {ic.iconKey}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            {/* Select Icons to Bundle */}
            <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-slate-900">
                  1. Icons Pending App Build ({pendingIcons.length})
                </h2>
                {pendingIcons.length > 0 && (
                  <button
                    type="button"
                    onClick={() =>
                      setSelectedKeys(
                        selectedKeys.length === pendingIcons.length
                          ? []
                          : pendingIcons.map((i) => i.iconKey)
                      )
                    }
                    className="text-xs font-semibold text-blue-600 hover:underline"
                  >
                    {selectedKeys.length === pendingIcons.length ? 'Deselect All' : 'Select All'}
                  </button>
                )}
              </div>

              {pendingIcons.length === 0 ? (
                <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-xl text-xs text-emerald-900">
                  All icons in your Icon Library are already bundled & <b>Shipped</b>! You can still trigger a fresh build below if needed.
                </div>
              ) : (
                <div className="space-y-2">
                  {pendingIcons.map((ic) => {
                    const checked = selectedKeys.includes(ic.iconKey);
                    return (
                      <label
                        key={ic.iconKey}
                        className={`flex items-start gap-3 p-3 rounded-xl border cursor-pointer transition-colors ${
                          checked
                            ? 'border-blue-500 bg-blue-50/50'
                            : 'border-slate-200 hover:bg-slate-50'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleKey(ic.iconKey)}
                          className="mt-1"
                        />
                        <img
                          src={resolvePreviewUrl(ic.previewPath)}
                          alt={ic.labelEn}
                          className="w-11 h-11 rounded-xl border border-slate-200 object-cover shrink-0"
                        />
                        <div className="min-w-0 flex-1 space-y-0.5">
                          <div className="text-xs font-bold text-slate-900 truncate">{ic.labelEn}</div>
                          <div className="text-[11px] font-mono text-blue-700 truncate">
                            {ic.iconKey} → .MainActivity{toPascal(ic.iconKey)}
                          </div>
                          <div className="text-[10px] text-slate-500 truncate">
                            Will generate mipmaps, adaptive XML, & Manifest alias
                          </div>
                        </div>
                      </label>
                    );
                  })}
                </div>
              )}

              {/* Build Configuration */}
              <div className="space-y-3 pt-2 border-t border-slate-100">
                <div>
                  <label className="text-xs font-bold text-slate-700">2. Build Output Type</label>
                  <select
                    value={buildType}
                    onChange={(e) => setBuildType(e.target.value as any)}
                    className="w-full text-xs border border-slate-200 rounded-lg px-2.5 py-2 mt-1 font-semibold"
                  >
                    <option value="debug">Debug APK — Fast Build (For Testing / ADB Phone Install)</option>
                    <option value="release">Release APK — Production APK</option>
                    <option value="appbundle">Release AAB — Google Play Store Bundle (.aab)</option>
                  </select>
                </div>

                <label className="flex items-center justify-between p-2.5 bg-slate-50 rounded-lg border border-slate-200 text-xs cursor-pointer">
                  <span className="font-semibold text-slate-700">
                    Auto-bump Build Number (+{envInfo?.currentBuildNumber} → +{envInfo?.nextBuildNumber})
                  </span>
                  <input
                    type="checkbox"
                    checked={bumpBuildNumber}
                    onChange={(e) => setBumpBuildNumber(e.target.checked)}
                  />
                </label>

                {/* Auto-Publish to Google Play Store Toggle */}
                <div className="p-3 rounded-xl border border-emerald-200 bg-emerald-50/50 space-y-2.5">
                  <label className="flex items-center justify-between text-xs cursor-pointer">
                    <div>
                      <div className="font-bold text-emerald-950">Auto-Publish to Google Play Store</div>
                      <div className="text-[11px] text-emerald-700">
                        Automatically builds signed .aab &amp; uploads directly to Play Console
                      </div>
                    </div>
                    <input
                      type="checkbox"
                      checked={publishToPlayStore}
                      onChange={(e) => {
                        const checked = e.target.checked;
                        setPublishToPlayStore(checked);
                        if (checked) setBuildType('appbundle');
                      }}
                    />
                  </label>

                  {publishToPlayStore && (
                    <div className="grid grid-cols-2 gap-2 pt-1 border-t border-emerald-200/70">
                      <div>
                        <label className="text-[10px] font-bold text-emerald-900">Play Track</label>
                        <select
                          value={playTrack}
                          onChange={(e) => setPlayTrack(e.target.value as any)}
                          className="w-full text-xs border border-emerald-200 rounded-lg px-2 py-1.5 bg-white mt-0.5 font-semibold"
                        >
                          <option value="internal">Internal Testing</option>
                          <option value="alpha">Closed Track (Alpha)</option>
                          <option value="beta">Open Track (Beta)</option>
                          <option value="production">Production (Live Users)</option>
                        </select>
                      </div>
                      <div>
                        <label className="text-[10px] font-bold text-emerald-900">Release Mode</label>
                        <select
                          value={playStatus}
                          onChange={(e) => setPlayStatus(e.target.value as any)}
                          className="w-full text-xs border border-emerald-200 rounded-lg px-2 py-1.5 bg-white mt-0.5 font-semibold"
                        >
                          <option value="completed">Auto Rollout (Completed)</option>
                          <option value="draft">Save as Draft Review</option>
                        </select>
                      </div>
                    </div>
                  )}
                </div>

                {buildType !== 'appbundle' && !publishToPlayStore && (
                  <div>
                    <label className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                      <Smartphone className="w-3.5 h-3.5 text-emerald-600" /> Connected Phone (Auto-Install via ADB)
                    </label>
                    {envInfo?.adbDevices?.length > 0 ? (
                      <select
                        value={installDeviceId}
                        onChange={(e) => setInstallDeviceId(e.target.value)}
                        className="w-full text-xs border border-slate-200 rounded-lg px-2.5 py-2 mt-1 font-mono"
                      >
                        <option value="">Do not auto-install (Build APK only)</option>
                        {envInfo.adbDevices.map((d: any) => (
                          <option key={d.id} value={d.id}>
                            {d.model} ({d.id})
                          </option>
                        ))}
                      </select>
                    ) : (
                      <div className="text-[11px] text-slate-500 mt-1 bg-slate-50 p-2 rounded-lg border border-slate-200">
                        No phone currently connected via ADB. APK will still be built for download.
                      </div>
                    )}
                  </div>
                )}

                <button
                  type="button"
                  disabled={starting || job?.status === 'running' || !envInfo?.flutterAvailable}
                  onClick={handleStartBuild}
                  className="w-full py-2.5 rounded-xl bg-blue-600 text-white text-xs font-bold hover:bg-blue-700 disabled:opacity-50 flex items-center justify-center gap-2 shadow-sm"
                >
                  {job?.status === 'running' || starting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" /> Build Running...
                    </>
                  ) : (
                    <>
                      <Play className="w-4 h-4" /> Start App Build & Ship Icons
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* Play Store CI/CD Credentials & GitHub Auto-Deploy */}
            <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="text-xs font-bold text-slate-900">Play Store CI/CD Credentials</div>
                <div className="flex items-center gap-1.5">
                  <span
                    className={`text-[10px] font-bold px-2 py-0.5 rounded ${
                      envInfo?.hasReleaseKeystore
                        ? 'bg-emerald-100 text-emerald-700'
                        : 'bg-red-100 text-red-700'
                    }`}
                  >
                    {envInfo?.hasReleaseKeystore ? 'Keystore Signed' : 'No Keystore'}
                  </span>
                  <span
                    className={`text-[10px] font-bold px-2 py-0.5 rounded ${
                      envInfo?.playStoreConfigured
                        ? 'bg-emerald-100 text-emerald-700'
                        : 'bg-amber-100 text-amber-800'
                    }`}
                  >
                    {envInfo?.playStoreConfigured ? 'Play API Linked' : 'Play Key Missing'}
                  </span>
                </div>
              </div>

              {envInfo?.playStoreConfigured ? (
                <div className="p-2.5 rounded-lg bg-emerald-50 border border-emerald-200 text-[11px] text-emerald-900 space-y-1.5">
                  <div className="font-semibold truncate">
                    Service Account: <span className="font-mono">{envInfo.playClientEmail}</span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={testingPlayKey}
                      onClick={handleTestPlayConnection}
                      className="px-2.5 py-1 rounded bg-emerald-600 text-white font-bold hover:bg-emerald-700 disabled:opacity-50"
                    >
                      {testingPlayKey ? 'Verifying...' : 'Test Play Console Connection'}
                    </button>
                    <label className="px-2.5 py-1 rounded bg-white border border-emerald-300 text-emerald-800 font-semibold cursor-pointer hover:bg-emerald-100">
                      Replace JSON Key
                      <input
                        type="file"
                        accept=".json,application/json"
                        className="hidden"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f) handleUploadPlayJson(f);
                        }}
                      />
                    </label>
                  </div>
                </div>
              ) : (
                <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-[11px] text-amber-950 space-y-2">
                  <div className="font-bold">1-Time Google Play API Setup (Required Once):</div>
                  <ol className="list-decimal ml-4 space-y-0.5 text-amber-900">
                    <li>Open Google Cloud Console → Enable <b>Google Play Android Developer API</b></li>
                    <li>Create a Service Account → Download JSON Key</li>
                    <li>Play Console → Users &amp; permissions → Invite that email with <b>Release apps</b> access</li>
                    <li>Upload the JSON key below for 1-click zero-manual Play Store uploads</li>
                  </ol>
                  <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-600 text-white font-bold cursor-pointer hover:bg-amber-700">
                    <UploadCloud className="w-3.5 h-3.5" />
                    {savingPlayKey ? 'Saving...' : 'Upload Play Service Account JSON'}
                    <input
                      type="file"
                      accept=".json,application/json"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) handleUploadPlayJson(f);
                      }}
                    />
                  </label>
                </div>
              )}

              <div className="pt-2 border-t border-slate-100 flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={pushingCicd}
                  onClick={handlePushToGitHubCicd}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-bold hover:bg-slate-800 disabled:opacity-50"
                >
                  <UploadCloud className="w-3.5 h-3.5" />
                  {pushingCicd ? 'Pushing...' : 'Push & Trigger GitHub Play CI/CD'}
                </button>
                <a
                  href={envInfo?.githubActionsUrl || '#'}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <ExternalLink className="w-3.5 h-3.5" /> GitHub Actions
                </a>
                <Link
                  href={toPortalHref('/admin/settings', adminUser)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <ExternalLink className="w-3.5 h-3.5" /> Settings CI
                </Link>
              </div>
            </div>
          </div>

          {/* Right: Live Build Progress, Technical File Manifest & Terminal Logs */}
          <div className="lg:col-span-7 space-y-4">
            {/* Step-by-step Build Progress */}
            <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                  <Clock className="w-4 h-4 text-blue-600" /> Live Build Pipeline Status
                </h2>
                <span
                  className={`text-[11px] font-bold uppercase px-2.5 py-0.5 rounded-full ${
                    job?.status === 'running'
                      ? 'bg-blue-100 text-blue-700'
                      : job?.status === 'success'
                      ? 'bg-emerald-100 text-emerald-700'
                      : job?.status === 'failed'
                      ? 'bg-red-100 text-red-700'
                      : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  {job?.status || 'idle'}
                </span>
              </div>

              {job?.steps?.length > 0 ? (
                <div className="space-y-2">
                  {job.steps.map((s: any) => (
                    <div
                      key={s.id}
                      className="flex items-center justify-between p-2.5 rounded-lg border border-slate-100 bg-slate-50 text-xs"
                    >
                      <span className="font-semibold text-slate-800">{s.label}</span>
                      <span className="flex items-center gap-1 font-bold text-[11px]">
                        {s.status === 'done' && (
                          <span className="text-emerald-600 flex items-center gap-1">
                            <CheckCircle2 className="w-3.5 h-3.5" /> Done
                          </span>
                        )}
                        {s.status === 'running' && (
                          <span className="text-blue-600 flex items-center gap-1">
                            <Loader2 className="w-3.5 h-3.5 animate-spin" /> Running
                          </span>
                        )}
                        {s.status === 'failed' && (
                          <span className="text-red-600 flex items-center gap-1">
                            <XCircle className="w-3.5 h-3.5" /> Failed
                          </span>
                        )}
                        {s.status === 'skipped' && (
                          <span className="text-slate-400">Skipped</span>
                        )}
                        {s.status === 'pending' && (
                          <span className="text-slate-400">Waiting</span>
                        )}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="p-4 bg-slate-50 border border-slate-100 rounded-xl text-xs text-slate-500">
                  Select pending icons on the left and click <b>Start App Build & Ship Icons</b> to watch every step live.
                </div>
              )}

              {/* Built Artifact Actions */}
              {job?.artifactPath && job?.status === 'success' && (
                <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="text-xs font-extrabold text-emerald-900">
                        Build Output Ready ({((job.artifactSizeBytes || 0) / (1024 * 1024)).toFixed(2)} MB)
                      </div>
                      <div className="text-[11px] font-mono text-emerald-800 break-all">
                        {job.artifactPath}
                      </div>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <a
                      href="/api/icon-builds?download=1"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700"
                    >
                      <Download className="w-3.5 h-3.5" /> Download Built APK / AAB
                    </a>
                    {job.artifactPath.endsWith('.apk') && envInfo?.adbDevices?.length > 0 && (
                      <button
                        type="button"
                        disabled={installingAdb}
                        onClick={handleInstallAdb}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-bold hover:bg-slate-800 disabled:opacity-50"
                      >
                        <Smartphone className="w-3.5 h-3.5" />
                        {installingAdb ? 'Installing...' : 'Install on Connected Phone (ADB)'}
                      </button>
                    )}
                    <Link
                      href={toPortalHref('/admin/app-ui-studio/design-system/app-icons?tab=overview', adminUser)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-bold hover:bg-blue-700"
                    >
                      Open Icon Manager (Instant Switch Now!)
                    </Link>
                  </div>
                </div>
              )}
            </div>

            {/* Technical Files Planned / Updated Preview */}
            {selectedKeys.length > 0 && (
              <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-2">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                  <FileCode2 className="w-3.5 h-3.5 text-blue-600" /> Files Auto-Generated For Selected Icons
                </h3>
                <div className="text-[11px] font-mono bg-slate-50 border border-slate-200 rounded-lg p-3 space-y-1 text-slate-700 max-h-40 overflow-y-auto">
                  {selectedKeys.map((k) => (
                    <div key={k}>
                      • assets/app_icons/{k}.png + mipmap-&#123;mdpi..xxxhdpi&#125;/launcher_icon_{k}.png
                      <br />
                      • res/mipmap-anydpi-v26/launcher_icon_{k}.xml + AndroidManifest (.MainActivity{toPascal(k)})
                    </div>
                  ))}
                  <div>• MainActivity.kt (ICON_ALIAS_MAP) & android/app/icon-catalogue.json → VPS Sync</div>
                </div>
              </div>
            )}

            {/* Live Build Console Logs */}
            <div className="bg-slate-950 border border-slate-800 rounded-xl p-4 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-slate-200 flex items-center gap-1.5">
                  <Terminal className="w-4 h-4 text-emerald-400" /> Live Build Logs
                </span>
                <span className="text-[10px] font-mono text-slate-400">
                  {job?.logs?.length || 0} lines
                </span>
              </div>
              <pre className="text-[11px] font-mono text-emerald-300 max-h-[380px] overflow-y-auto whitespace-pre-wrap break-all leading-relaxed">
                {job?.logs?.length > 0
                  ? job.logs.join('\n')
                  : 'Waiting to start build...'}
                <div ref={logEndRef} />
              </pre>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function AppIconBuildsPage() {
  return (
    <Suspense
      fallback={
        <div className="p-12 bg-white border border-slate-200 rounded-xl flex items-center justify-center">
          <Loader2 className="w-6 h-6 animate-spin text-blue-600" />
        </div>
      }
    >
      <AppIconBuildsContent />
    </Suspense>
  );
}
