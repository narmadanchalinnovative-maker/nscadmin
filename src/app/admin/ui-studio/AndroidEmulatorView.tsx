'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  CloudDownload,
  Copy,
  ExternalLink,
  GitBranch,
  GitCommit,
  Globe,
  Grid,
  Home,
  Loader2,
  Maximize2,
  Play,
  RefreshCw,
  RotateCcw,
  RotateCw,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Square,
  Tablet,
  Terminal,
  Wifi,
  XCircle,
  Pencil,
  PauseCircle,
  Paintbrush,
  Code2,
  Rocket,
  Save,
  Wrench,
} from 'lucide-react';
import { ApiService } from '@/lib/api-service';
import { StudioBundle } from './types';

export interface StudioEmulatorSelection {
  screenId: string;
  route: string;
  kind: 'card' | 'block' | 'screen';
  cardKey?: string | null;
  blockId?: string | null;
  label: string;
  geometry: {
    xDp: number;
    yDp: number;
    widthDp: number;
    heightDp: number;
    screenWidthDp: number;
    screenHeightDp: number;
    dpr: number;
    widthPx: number;
    heightPx: number;
    widthPercent: number;
    heightPercent: number;
    safeTopDp: number;
    safeBottomDp: number;
  };
  styles?: Record<string, any>;
}

export interface AndroidHardwareProfile {
  id: 'xiaomi_21091116ai' | 'pixel_8' | 'compact_android' | 'android_tablet';
  name: string;
  modelCode: string;
  dpWidth: number;
  dpHeight: number;
  pxWidth: number;
  pxHeight: number;
  dpr: number;
  dpiBucket: string;
  aspectLabel: string;
  screenRadiusPx: number;
  outerRadiusPx: number;
  statusBarDp: number;
  gestureBarDp: number;
  cameraType: 'punch_center' | 'punch_left' | 'none';
  studioDeviceMap: 'small' | 'standard' | 'tablet';
}

export const ANDROID_DEVICE_PROFILES: AndroidHardwareProfile[] = [
  {
    id: 'xiaomi_21091116ai',
    name: 'Redmi Note / 21091116AI',
    modelCode: '21091116AI',
    dpWidth: 393,
    dpHeight: 873,
    pxWidth: 1080,
    pxHeight: 2400,
    dpr: 2.75,
    dpiBucket: 'xxhdpi (395dpi)',
    aspectLabel: '20:9',
    screenRadiusPx: 32,
    outerRadiusPx: 40,
    statusBarDp: 28,
    gestureBarDp: 20,
    cameraType: 'punch_center',
    studioDeviceMap: 'standard',
  },
  {
    id: 'pixel_8',
    name: 'Google Pixel 8',
    modelCode: 'Pixel 8',
    dpWidth: 412,
    dpHeight: 915,
    pxWidth: 1080,
    pxHeight: 2400,
    dpr: 2.625,
    dpiBucket: '420dpi',
    aspectLabel: '20:9',
    screenRadiusPx: 36,
    outerRadiusPx: 44,
    statusBarDp: 28,
    gestureBarDp: 20,
    cameraType: 'punch_center',
    studioDeviceMap: 'standard',
  },
  {
    id: 'compact_android',
    name: 'Compact Android 5.5"',
    modelCode: 'Compact 720p',
    dpWidth: 360,
    dpHeight: 800,
    pxWidth: 720,
    pxHeight: 1600,
    dpr: 2.0,
    dpiBucket: 'xhdpi (320dpi)',
    aspectLabel: '20:9',
    screenRadiusPx: 24,
    outerRadiusPx: 32,
    statusBarDp: 24,
    gestureBarDp: 18,
    cameraType: 'punch_left',
    studioDeviceMap: 'small',
  },
  {
    id: 'android_tablet',
    name: 'Android Tablet 10.5"',
    modelCode: 'Tab 10.5',
    dpWidth: 768,
    dpHeight: 1024,
    pxWidth: 1536,
    pxHeight: 2048,
    dpr: 2.0,
    dpiBucket: 'xhdpi (280dpi)',
    aspectLabel: '4:3',
    screenRadiusPx: 18,
    outerRadiusPx: 28,
    statusBarDp: 24,
    gestureBarDp: 18,
    cameraType: 'none',
    studioDeviceMap: 'tablet',
  },
];

interface BuildStep {
  number: number;
  name: string;
  status: string;
  conclusion: string | null;
}

interface WorkflowRunItem {
  id: number;
  kind: 'apk' | 'web_preview' | 'ci';
  name: string;
  runNumber: number;
  status: string;
  conclusion: string | null;
  shortSha: string;
  title: string;
  htmlUrl: string;
}

interface AndroidDeviceInfo {
  serial: string;
  state: string;
  model: string;
  isEmulator: boolean;
}

interface EmulatorApiState {
  ok: boolean;
  sandboxOnly?: boolean;
  playStoreBlocked?: boolean;
  repo: string;
  branch: string;
  repoHtmlUrl: string;
  githubTokenConfigured: boolean;
  githubConnected: boolean;
  pubspec: { versionName: string; buildNumber: number };
  localGit: {
    available: boolean;
    shortSha: string | null;
    message: string | null;
    branch: string | null;
  };
  latestCommit: {
    shortSha: string;
    message: string;
    author: string;
    htmlUrl: string;
  } | null;
  androidEnv?: {
    devices: AndroidDeviceInfo[];
    avds: string[];
    hasAndroidEmulatorBin: boolean;
  };
  workflowRuns: WorkflowRunItem[];
  selectedRun: WorkflowRunItem | null;
  selectedRunJobs: Array<{
    id: number;
    name: string;
    status: string;
    conclusion: string | null;
    progressPercent: number;
    currentStepName: string;
    steps: BuildStep[];
  }>;
  selectedRunLogs: {
    available: boolean;
    lines: string[];
    note?: string;
  };
  localBuild: {
    active: boolean;
    mode?: 'web' | 'apk';
    status: 'idle' | 'running' | 'success' | 'failed';
    stage: string;
    stepIndex: number;
    totalSteps: number;
    percent: number;
    error?: string;
    targetSerial?: string;
    logLines: string[];
  };
  webPreviewArtifacts: Array<{
    id: number;
    name: string;
    shortSha: string;
    expired: boolean;
  }>;
  emulator: {
    ready: boolean;
    url: string;
    meta: {
      shortSha?: string;
      builtAt?: string;
    } | null;
    debugApkMeta?: {
      exists: boolean;
      updatedAt?: string;
      sizeMb?: string;
    };
  };
  syncState: 'not_built' | 'behind_github' | 'synced';
}

interface AndroidEmulatorViewProps {
  profile: AndroidHardwareProfile;
  onChangeProfile: (p: AndroidHardwareProfile) => void;
  spacing?: Record<string, number>;
  currentScreenRoute?: string;
  revision?: number;
  bundle?: StudioBundle;
  selectedScreenId?: string;
  selectedCardKey?: string | null;
  selectedBlockId?: string | null;
  editMode?: boolean;
  onToggleEditMode?: (next: boolean) => void;
  onSelectFromEmulator?: (sel: StudioEmulatorSelection) => void;
  onScreenActiveFromEmulator?: (screenId: string) => void;
  onDropPaletteType?: (type: string) => void;
  onOpenRightMode?: (mode: 'block' | 'card_override' | 'screen_design') => void;
  onSaveDraft?: () => void;
  onQuickPublish?: () => void;
  dirty?: boolean;
  saving?: boolean;
  canPublish?: boolean;
}

export function AndroidEmulatorView({
  profile,
  onChangeProfile,
  spacing,
  currentScreenRoute,
  revision = 0,
  bundle,
  selectedScreenId,
  selectedCardKey,
  selectedBlockId,
  editMode = false,
  onToggleEditMode,
  onSelectFromEmulator,
  onScreenActiveFromEmulator,
  onDropPaletteType,
  onOpenRightMode,
  onSaveDraft,
  onQuickPublish,
  dirty = false,
  saving = false,
  canPublish = false,
}: AndroidEmulatorViewProps) {
  const [status, setStatus] = useState<EmulatorApiState | null>(null);
  const [loading, setLoading] = useState(true);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [actionMsg, setActionMsg] = useState<{ ok: boolean; text: string } | null>(null);

  // Runtime engine inside the phone frame:
  // - 'web': Instant interactive Flutter Web engine in browser iframe
  // - 'apk': Real Android Debug APK running on Android Studio AVD / ADB Device mirrored live
  const [runtimeMode, setRuntimeMode] = useState<'web' | 'apk'>('web');
  const [selectedAdbTarget, setSelectedAdbTarget] = useState<string>('auto');
  const [apkStreamTick, setApkStreamTick] = useState<number>(1);
  const [apkLiveStream, setApkLiveStream] = useState<boolean>(true);
  const [apkScreenError, setApkScreenError] = useState<boolean>(false);

  const [zoom, setZoom] = useState<number>(profile.id === 'android_tablet' ? 0.46 : 0.68);
  const [rotated, setRotated] = useState(false);
  const [showGridOverlay, setShowGridOverlay] = useState(false);
  const [frameKey, setFrameKey] = useState(1);
  const [isPaletteDragging, setIsPaletteDragging] = useState(false);
  const [dropActive, setDropActive] = useState(false);

  // Build monitor & logs UI state
  const [showBuildDrawer, setShowBuildDrawer] = useState(false);
  const [logTab, setLogTab] = useState<'local' | 'ci'>('local');
  const [selectedRunId, setSelectedRunId] = useState<number | null>(null);
  const [autoScrollLogs, setAutoScrollLogs] = useState(true);
  const [copiedLogs, setCopiedLogs] = useState(false);
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const [bridgeReady, setBridgeReady] = useState(false);
  const logBoxRef = useRef<HTMLDivElement | null>(null);
  const buildSectionRef = useRef<HTMLDivElement | null>(null);
  const prevLocalActiveRef = useRef(false);

  const onlineDevices = useMemo(
    () => (status?.androidEnv?.devices || []).filter((d) => d.state === 'device'),
    [status?.androidEnv?.devices]
  );

  const resolvedSerial = useMemo(() => {
    if (selectedAdbTarget !== 'auto' && !selectedAdbTarget.startsWith('avd:')) {
      return selectedAdbTarget;
    }
    return onlineDevices.find((d) => d.isEmulator)?.serial || onlineDevices[0]?.serial || '';
  }, [selectedAdbTarget, onlineDevices]);

  const fetchStatus = useCallback(
    async (withLogs = true, runIdOverride?: number | null) => {
      try {
        const qs = new URLSearchParams();
        if (withLogs) qs.set('includeLogs', '1');
        const targetRun = runIdOverride !== undefined ? runIdOverride : selectedRunId;
        if (targetRun) qs.set('runId', String(targetRun));
        const headers: Record<string, string> = ApiService.token
          ? { Authorization: `Bearer ${ApiService.token}` }
          : {};
        const res = await fetch(`/api/emulator?${qs.toString()}`, { headers, cache: 'no-store' });
        const data: EmulatorApiState = await res.json();
        if (data?.ok) {
          setStatus(data);

          if (data.localBuild?.active) {
            setShowBuildDrawer(true);
            setLogTab('local');
          }
          if (prevLocalActiveRef.current && !data.localBuild?.active && data.localBuild?.status === 'success') {
            if (data.localBuild?.mode === 'apk') {
              setRuntimeMode('apk');
              setApkLiveStream(true);
              setApkScreenError(false);
              setApkStreamTick((t) => t + 1);
            } else {
              setFrameKey((k) => k + 1);
            }
          }
          prevLocalActiveRef.current = Boolean(data.localBuild?.active);

          const hasActiveCi = (data.workflowRuns || []).some(
            (r) => r.status === 'in_progress' || r.status === 'queued' || r.status === 'waiting'
          );
          if (hasActiveCi && !data.localBuild?.active) {
            setShowBuildDrawer(true);
            setLogTab('ci');
          }
        }
      } catch {
        // ignore transient errors
      } finally {
        setLoading(false);
      }
    },
    [selectedRunId]
  );

  useEffect(() => {
    fetchStatus(true);
  }, [fetchStatus]);

  useEffect(() => {
    const isNarrow = typeof window !== 'undefined' && window.innerWidth < 640;
    if (profile.id === 'android_tablet') {
      setZoom(isNarrow ? 0.36 : 0.46);
    } else {
      setZoom(isNarrow ? 0.62 : 0.68);
      setRotated(false);
    }
  }, [profile.id]);

  // Listen for HTML5 drag from Left Palette so we can catch drops over the iframe!
  useEffect(() => {
    const onDragStart = () => setIsPaletteDragging(true);
    const onDragEnd = () => {
      setIsPaletteDragging(false);
      setDropActive(false);
    };
    window.addEventListener('dragstart', onDragStart);
    window.addEventListener('dragend', onDragEnd);
    return () => {
      window.removeEventListener('dragstart', onDragStart);
      window.removeEventListener('dragend', onDragEnd);
    };
  }, []);

  const activeCiRun = useMemo(
    () =>
      status?.workflowRuns?.find(
        (r) => r.status === 'in_progress' || r.status === 'queued' || r.status === 'waiting'
      ) || null,
    [status?.workflowRuns]
  );
  const isAnyBuildRunning = Boolean(status?.localBuild?.active || activeCiRun);

  // Poll build logs & step status rapidly while building
  useEffect(() => {
    if (!isAnyBuildRunning && !showBuildDrawer) return;
    const ms = isAnyBuildRunning ? 2000 : 12000;
    const id = setInterval(() => {
      fetchStatus(true);
    }, ms);
    return () => clearInterval(id);
  }, [isAnyBuildRunning, showBuildDrawer, fetchStatus]);

  // Live screen polling when in Real Android APK mode and device is online
  useEffect(() => {
    if (runtimeMode !== 'apk' || !apkLiveStream || !resolvedSerial) return;
    const id = setInterval(() => {
      setApkStreamTick((t) => t + 1);
    }, 1100);
    return () => clearInterval(id);
  }, [runtimeMode, apkLiveStream, resolvedSerial]);

  // Note: We do NOT cold-reload the Flutter Web iframe on Save/Publish because
  // NSC_STUDIO_SYNC pushes live changes directly into memory in <16ms cleanly.

  // Instant sync for Edit Mode / selected element / bezel safe area (0ms)
  const pushFastUiState = useCallback(() => {
    const win = iframeRef.current?.contentWindow;
    if (!win) return;
    win.postMessage(
      {
        type: 'NSC_STUDIO_SYNC',
        editMode: Boolean(editMode),
        selectedScreenId,
        selectedCardKey: selectedCardKey || null,
        selectedBlockId: selectedBlockId || null,
        safeTopDp: rotated ? 16 : profile.statusBarDp,
        safeBottomDp: profile.gestureBarDp,
      },
      '*'
    );
  }, [editMode, selectedScreenId, selectedCardKey, selectedBlockId, profile.statusBarDp, profile.gestureBarDp, rotated]);

  // Full bundle push (used on initial boot + debounced live edits)
  const pushSyncToIframe = useCallback(() => {
    const win = iframeRef.current?.contentWindow;
    if (!win) return;
    win.postMessage(
      {
        type: 'NSC_STUDIO_SYNC',
        editMode: Boolean(editMode),
        bundle: bundle || undefined,
        selectedScreenId,
        selectedCardKey: selectedCardKey || null,
        selectedBlockId: selectedBlockId || null,
        safeTopDp: rotated ? 16 : profile.statusBarDp,
        safeBottomDp: profile.gestureBarDp,
      },
      '*'
    );
  }, [editMode, bundle, selectedScreenId, selectedCardKey, selectedBlockId, profile.statusBarDp, profile.gestureBarDp, rotated]);

  useEffect(() => {
    if (runtimeMode === 'web' && bridgeReady) {
      pushFastUiState();
    }
  }, [runtimeMode, bridgeReady, pushFastUiState]);

  // Debounce heavy bundle serialization/postMessage by 180ms for silky 60fps typing & color picking
  useEffect(() => {
    if (runtimeMode !== 'web' || !bridgeReady) return;
    const t = setTimeout(() => {
      const win = iframeRef.current?.contentWindow;
      if (!win || !bundle) return;
      win.postMessage({ type: 'NSC_STUDIO_SYNC', bundle }, '*');
    }, 180);
    return () => clearTimeout(t);
  }, [runtimeMode, bridgeReady, bundle]);

  const navigateEmulatorRoute = (route: string) => {
    const win = iframeRef.current?.contentWindow;
    if (!win || !route) return;
    win.postMessage({ type: 'NSC_STUDIO_NAVIGATE', route }, '*');
  };

  useEffect(() => {
    const onWindowMessage = (event: MessageEvent) => {
      const data = event.data;
      if (!data || typeof data !== 'object') return;
      if (data.type === 'NSC_STUDIO_READY') {
        setBridgeReady(true);
        pushSyncToIframe();
      } else if (data.type === 'NSC_STUDIO_SCREEN_ACTIVE' && data.screenId) {
        onScreenActiveFromEmulator?.(String(data.screenId));
      } else if (data.type === 'NSC_STUDIO_ELEMENT_SELECTED') {
        onSelectFromEmulator?.(data as StudioEmulatorSelection);
      }
    };
    window.addEventListener('message', onWindowMessage);
    return () => window.removeEventListener('message', onWindowMessage);
  }, [pushSyncToIframe, onSelectFromEmulator, onScreenActiveFromEmulator]);

  useEffect(() => {
    if (!autoScrollLogs || !logBoxRef.current) return;
    logBoxRef.current.scrollTop = logBoxRef.current.scrollHeight;
  }, [status?.localBuild?.logLines, status?.selectedRunLogs?.lines, status?.selectedRunJobs, logTab, autoScrollLogs]);

  const runAction = async (action: string, extra?: Record<string, any>) => {
    setBusyAction(action);
    setActionMsg(null);
    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (ApiService.token) headers['Authorization'] = `Bearer ${ApiService.token}`;
      const res = await fetch('/api/emulator', {
        method: 'POST',
        headers,
        body: JSON.stringify({ action, ...extra }),
      });
      const data = await res.json();
      if (!res.ok || !data?.ok) {
        setActionMsg({ ok: false, text: data?.error || 'Action failed.' });
      } else {
        setActionMsg({ ok: true, text: data.message || 'Done!' });
        if (data.cloudTriggered || action === 'trigger_github_web_preview') {
          setShowBuildDrawer(true);
          setLogTab('ci');
        } else if (action === 'sync_and_build_local' || action === 'run_apk_emulator') {
          setShowBuildDrawer(true);
          setLogTab('local');
        }
        await fetchStatus(true);
        if (action === 'download_github_artifact') {
          setFrameKey((k) => k + 1);
        }
      }
    } catch (e: any) {
      setActionMsg({ ok: false, text: e?.message || 'Request failed.' });
    } finally {
      setBusyAction(null);
    }
  };

  const handleRealScreenTap = async (e: React.MouseEvent<HTMLDivElement>) => {
    if (!resolvedSerial) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const fx = (e.clientX - rect.left) / rect.width;
    const fy = (e.clientY - rect.top) / rect.height;
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (ApiService.token) headers['Authorization'] = `Bearer ${ApiService.token}`;
    await fetch('/api/emulator', {
      method: 'POST',
      headers,
      body: JSON.stringify({ action: 'adb_input', serial: resolvedSerial, type: 'tap', fx, fy }),
    }).catch(() => {});
    setTimeout(() => setApkStreamTick((t) => t + 1), 350);
  };

  const sendAdbNav = async (type: 'key' | 'swipe', payload: Record<string, any>) => {
    if (!resolvedSerial) return;
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (ApiService.token) headers['Authorization'] = `Bearer ${ApiService.token}`;
    await fetch('/api/emulator', {
      method: 'POST',
      headers,
      body: JSON.stringify({ action: 'adb_input', serial: resolvedSerial, type, ...payload }),
    }).catch(() => {});
    setTimeout(() => setApkStreamTick((t) => t + 1), 400);
  };

  const launchApkBuild = () => {
    const isAvdSelection = selectedAdbTarget.startsWith('avd:');
    runAction('run_apk_emulator', {
      targetSerial: !isAvdSelection && selectedAdbTarget !== 'auto' ? selectedAdbTarget : undefined,
      avdName: isAvdSelection ? selectedAdbTarget.slice(4) : undefined,
    });
  };

  const dpW = rotated ? profile.dpHeight : profile.dpWidth;
  const dpH = rotated ? profile.dpWidth : profile.dpHeight;
  const pxW = rotated ? profile.pxHeight : profile.pxWidth;
  const pxH = rotated ? profile.pxWidth : profile.pxHeight;
  const scaledW = Math.round(dpW * zoom);
  const scaledH = Math.round(dpH * zoom);

  const iframeSrc = useMemo(() => {
    const base = status?.emulator?.url || '/flutter-emulator/index.html';
    return `${base}?v=${frameKey}&rev=${revision}`;
  }, [status?.emulator?.url, frameKey, revision]);

  const apkScreenSrc = useMemo(() => {
    if (!resolvedSerial) return '';
    return `/api/emulator?screen=1&serial=${encodeURIComponent(resolvedSerial)}&t=${apkStreamTick}`;
  }, [resolvedSerial, apkStreamTick]);

  const latestWebArtifact = status?.webPreviewArtifacts?.find((a) => !a.expired);
  const activeJob = status?.selectedRunJobs?.[0];

  const displayedLogLines = useMemo(() => {
    if (logTab === 'local') {
      return status?.localBuild?.logLines || [];
    }
    if (status?.selectedRunLogs?.available && status.selectedRunLogs.lines.length > 0) {
      return status.selectedRunLogs.lines;
    }
    if (activeJob?.steps?.length) {
      return activeJob.steps.map((s) => {
        const icon =
          s.conclusion === 'success'
            ? '✓'
            : s.conclusion === 'failure'
            ? '✕'
            : s.status === 'in_progress'
            ? '⟳'
            : '•';
        const stateLabel = (s.conclusion || s.status || 'pending').toUpperCase();
        return `[Step ${s.number}/${activeJob.steps.length}] ${icon} ${s.name} — ${stateLabel}`;
      });
    }
    return [];
  }, [logTab, status?.localBuild?.logLines, status?.selectedRunLogs, activeJob]);

  const copyDisplayedLogs = async () => {
    try {
      await navigator.clipboard.writeText(displayedLogLines.join('\n'));
      setCopiedLogs(true);
      setTimeout(() => setCopiedLogs(false), 1800);
    } catch {}
  };

  const openLogsPanel = () => {
    setShowBuildDrawer(true);
    setTimeout(() => {
      buildSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }, 60);
  };

  return (
    <div className="w-full space-y-2">
      {/* 1. COMPACT TOP SANDBOX BAR (Phone sits immediately right under this!) */}
      <div className="bg-white border border-slate-200 rounded-xl px-2.5 py-1.5 flex flex-wrap items-center justify-between gap-1.5 shadow-xs">
        <div className="flex flex-wrap items-center gap-1.5 min-w-0">
          {/* Runtime Engine Toggle: Browser App vs Real Android APK */}
          <div className="flex items-center bg-slate-100 p-0.5 rounded-lg border border-slate-200">
            <button
              type="button"
              onClick={() => setRuntimeMode('web')}
              className={`px-2 py-1 rounded-md text-[11px] font-bold flex items-center gap-1 ${
                runtimeMode === 'web' ? 'bg-slate-900 text-white shadow-xs' : 'text-slate-600'
              }`}
              title="Run instant interactive Flutter app directly inside browser"
            >
              <Globe className="w-3 h-3 text-sky-400" /> Browser App
            </button>
            <button
              type="button"
              onClick={() => setRuntimeMode('apk')}
              className={`px-2 py-1 rounded-md text-[11px] font-bold flex items-center gap-1 ${
                runtimeMode === 'apk' ? 'bg-emerald-600 text-white shadow-xs' : 'text-slate-600'
              }`}
              title="Compile & run real Debug APK on Android Emulator / ADB (Play Store Disabled)"
            >
              <Smartphone className="w-3 h-3" /> Real APK
            </button>
          </div>

          <select
            value={profile.id}
            onChange={(e) => {
              const found = ANDROID_DEVICE_PROFILES.find((d) => d.id === e.target.value);
              if (found) onChangeProfile(found);
            }}
            className="text-[11px] font-bold bg-slate-50 border border-slate-200 rounded-lg px-2 py-1 text-slate-800 max-w-[165px]"
          >
            {ANDROID_DEVICE_PROFILES.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => setShowGridOverlay((v) => !v)}
            className={`px-2 py-1 rounded-lg text-[11px] font-bold flex items-center gap-1 border ${
              showGridOverlay
                ? 'bg-violet-600 text-white border-violet-600'
                : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
            }`}
            title="Show Android safe zones & dp margin rulers"
          >
            <Grid className="w-3 h-3" /> Rulers
          </button>

          {runtimeMode === 'web' && onToggleEditMode && (
            <button
              type="button"
              onClick={() => onToggleEditMode(!editMode)}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold flex items-center gap-1 border transition-all ${
                editMode
                  ? 'bg-amber-500 text-slate-950 border-amber-500 shadow-xs'
                  : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
              }`}
              title={
                editMode
                  ? 'Editing Mode ON: Screen paused. Click cards/widgets to customize. Turn OFF to browse screens!'
                  : 'Turn ON Editing Mode to pause screen and click any card or widget to customize'
              }
            >
              {editMode ? <PauseCircle className="w-3.5 h-3.5" /> : <Pencil className="w-3 h-3" />}
              {editMode ? 'Editing ON' : 'Edit Mode'}
            </button>
          )}

          {runtimeMode === 'web' && currentScreenRoute && (
            <button
              type="button"
              onClick={() => navigateEmulatorRoute(currentScreenRoute)}
              className="px-2 py-1 rounded-lg text-[11px] font-bold bg-indigo-50 text-indigo-700 border border-indigo-200 hover:bg-indigo-100"
              title={`Open ${currentScreenRoute} inside live emulator`}
            >
              Go Screen
            </button>
          )}
        </div>

        <div className="flex items-center gap-1">
          {isAnyBuildRunning ? (
            <button
              type="button"
              onClick={openLogsPanel}
              className="px-2 py-1 rounded-full bg-blue-600 text-white text-[10px] font-bold flex items-center gap-1 animate-pulse"
            >
              <Loader2 className="w-3 h-3 animate-spin" />
              {status?.localBuild?.active
                ? `${status.localBuild.mode === 'apk' ? 'APK' : 'UI'} ${status.localBuild.percent}%`
                : `CI ${activeJob?.progressPercent ?? 15}%`}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setShowBuildDrawer((v) => !v)}
              className={`px-2 py-1 rounded-lg text-[11px] font-bold border flex items-center gap-1 ${
                showBuildDrawer
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
              }`}
              title="Open Sandbox Build & Process Logs"
            >
              <Terminal className="w-3 h-3" /> Logs
              {showBuildDrawer ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              if (runtimeMode === 'apk') setApkStreamTick((t) => t + 1);
              else setFrameKey((k) => k + 1);
            }}
            className="p-1 rounded-lg bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-700"
            title="Refresh Emulator View"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Editing Mode Freeze + Quick Canvas Action Strip */}
      {runtimeMode === 'web' && editMode && (
        <div className="bg-amber-50 border border-amber-300 text-amber-950 rounded-xl px-2.5 py-1.5 space-y-1.5 shadow-xs">
          <div className="flex items-center justify-between gap-2 text-[11px]">
            <div className="flex items-center gap-1.5 font-semibold truncate">
              <PauseCircle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
              <span className="truncate">
                <b>Canvas Active ({selectedScreenId || 'home'}):</b> Click any card, drag blocks, edit &amp; publish live!
              </span>
            </div>
            {onToggleEditMode && (
              <button
                type="button"
                onClick={() => onToggleEditMode(false)}
                className="px-2 py-0.5 rounded bg-slate-900 text-white text-[10px] font-bold shrink-0"
              >
                Resume App
              </button>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-1">
            {onOpenRightMode && (
              <>
                <button
                  type="button"
                  onClick={() => onOpenRightMode('card_override')}
                  className="px-2 py-0.5 rounded bg-violet-600 text-white text-[10px] font-bold flex items-center gap-1"
                >
                  <Wrench className="w-2.5 h-2.5" /> Card Style &amp; Code
                </button>
                <button
                  type="button"
                  onClick={() => onOpenRightMode('screen_design')}
                  className="px-2 py-0.5 rounded bg-white border border-amber-300 text-slate-800 text-[10px] font-bold flex items-center gap-1"
                >
                  <Paintbrush className="w-2.5 h-2.5 text-blue-600" /> Screen Bg
                </button>
                <button
                  type="button"
                  onClick={() => onOpenRightMode('block')}
                  className="px-2 py-0.5 rounded bg-white border border-amber-300 text-slate-800 text-[10px] font-bold flex items-center gap-1"
                >
                  <Code2 className="w-2.5 h-2.5 text-indigo-600" /> Custom Blocks
                </button>
              </>
            )}
            <div className="ml-auto flex items-center gap-1">
              {onSaveDraft && (
                <button
                  type="button"
                  disabled={!dirty || saving}
                  onClick={onSaveDraft}
                  className="px-2 py-0.5 rounded bg-slate-900 text-white text-[10px] font-bold disabled:opacity-40 flex items-center gap-1"
                >
                  <Save className="w-2.5 h-2.5" /> {saving ? '...' : dirty ? 'Save*' : 'Saved'}
                </button>
              )}
              {canPublish && onQuickPublish && (
                <button
                  type="button"
                  onClick={onQuickPublish}
                  className="px-2 py-0.5 rounded bg-emerald-600 text-white text-[10px] font-bold flex items-center gap-1"
                >
                  <Rocket className="w-2.5 h-2.5" /> Publish
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Inline Live Progress Strip whenever Debug APK / Browser build is running */}
      {isAnyBuildRunning && (
        <div
          onClick={openLogsPanel}
          className="cursor-pointer bg-slate-900 text-white rounded-xl px-3 py-1.5 border border-blue-500/50 shadow-sm space-y-1"
        >
          <div className="flex items-center justify-between gap-2 text-[11px]">
            <div className="flex items-center gap-1.5 font-bold truncate">
              <Loader2 className="w-3.5 h-3.5 text-sky-400 animate-spin shrink-0" />
              <span className="truncate">
                {status?.localBuild?.active
                  ? status.localBuild.stage
                  : `${activeCiRun?.title || 'Sandbox CI'} — ${activeJob?.currentStepName || 'Running'}`}
              </span>
            </div>
            <span className="font-mono text-sky-300 font-bold shrink-0">
              {status?.localBuild?.active
                ? `${status.localBuild.percent}%`
                : `${activeJob?.progressPercent ?? 10}%`}
            </span>
          </div>
          <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-sky-400 to-emerald-400 transition-all duration-500"
              style={{
                width: `${
                  status?.localBuild?.active
                    ? status.localBuild.percent
                    : activeJob?.progressPercent ?? 10
                }%`,
              }}
            />
          </div>
        </div>
      )}

      {/* 2. ANDROID HARDWARE EMULATOR PHONE FRAME (At top!) */}
      <div className="flex justify-center py-0.5 overflow-x-auto max-w-full">
        <div
          className="relative bg-slate-950 p-2.5 shadow-[0_18px_48px_rgba(15,23,42,0.38)] border-[3px] border-slate-800 transition-all duration-200 shrink-0"
          style={{
            width: scaledW + 24,
            height: scaledH + 24,
            borderRadius: Math.round(profile.outerRadiusPx * zoom),
          }}
        >
          <div className="hidden sm:block absolute -right-1.5 top-20 w-1 h-10 bg-slate-700 rounded-r-sm" />
          <div className="hidden sm:block absolute -right-1.5 top-34 w-1 h-14 bg-slate-700 rounded-r-sm" />

          <div
            className="relative w-full h-full bg-white overflow-hidden"
            style={{
              borderRadius: Math.round(profile.screenRadiusPx * zoom),
            }}
          >
            <div
              style={{
                width: dpW,
                height: dpH,
                transform: `scale(${zoom})`,
                transformOrigin: 'top left',
              }}
              className="relative bg-slate-50"
            >
              {profile.cameraType === 'punch_center' && !rotated && (
                <div className="pointer-events-none absolute top-2 left-1/2 -translate-x-1/2 z-40 w-3.5 h-3.5 rounded-full bg-slate-950 ring-2 ring-slate-800/60" />
              )}
              {profile.cameraType === 'punch_left' && !rotated && (
                <div className="pointer-events-none absolute top-2.5 left-4 z-40 w-3.5 h-3.5 rounded-full bg-slate-950 ring-2 ring-slate-800/60" />
              )}

              {/* Realistic Android Status Bar (aligns cleanly with simulated top safe area) */}
              {runtimeMode === 'web' && (
                <div
                  style={{ height: rotated ? 16 : profile.statusBarDp }}
                  className="pointer-events-none absolute top-0 inset-x-0 z-30 flex items-center justify-between px-4 text-[10px] font-semibold text-slate-800/90"
                >
                  <span>9:41</span>
                  <span className="flex items-center gap-1.5 font-mono text-[9px]">
                    <span>5G</span>
                    <span>92%</span>
                  </span>
                </div>
              )}

              {/* HTML5 Drop Catcher when dragging from Left Block Palette onto live iframe */}
              {runtimeMode === 'web' && isPaletteDragging && (
                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDropActive(true);
                  }}
                  onDragLeave={() => setDropActive(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setDropActive(false);
                    setIsPaletteDragging(false);
                    const pType = e.dataTransfer.getData('application/x-studio-palette');
                    if (pType && onDropPaletteType) {
                      onDropPaletteType(pType);
                      if (!editMode && onToggleEditMode) onToggleEditMode(true);
                    }
                  }}
                  className={`absolute inset-0 z-50 flex items-center justify-center transition-colors ${
                    dropActive
                      ? 'bg-blue-600/25 border-4 border-dashed border-blue-600'
                      : 'bg-blue-500/10 border-2 border-dashed border-blue-400'
                  }`}
                >
                  <div className="px-4 py-2 rounded-xl bg-blue-700 text-white text-xs font-bold shadow-lg">
                    Drop Block onto Live Screen
                  </div>
                </div>
              )}

              {runtimeMode === 'web' ? (
                status?.emulator?.ready ? (
                  <iframe
                    ref={iframeRef}
                    key={frameKey}
                    src={iframeSrc}
                    onLoad={() => setTimeout(pushSyncToIframe, 400)}
                    title="NSC Browser Emulator"
                    style={{ width: dpW, height: dpH, border: 'none' }}
                    className="block bg-white"
                    allow="clipboard-read; clipboard-write"
                  />
                ) : (
                  <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center bg-gradient-to-b from-slate-900 to-indigo-950 text-white space-y-4">
                    <Smartphone className="w-10 h-10 text-sky-400" />
                    <div className="text-sm font-bold">Browser App Emulator Ready</div>
                    <button
                      type="button"
                      disabled={busyAction !== null || status?.localBuild?.active}
                      onClick={() => runAction('sync_and_build_local', { pullFromGitHub: false })}
                      className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-xs font-bold text-white flex items-center gap-2"
                    >
                      <Play className="w-4 h-4" /> Compile Browser App
                    </button>
                  </div>
                )
              ) : resolvedSerial && !apkScreenError ? (
                <div
                  onClick={handleRealScreenTap}
                  className="relative w-full h-full bg-black cursor-pointer select-none"
                  title="Click anywhere on screen to tap inside Android APK!"
                >
                  {/* Real live Android APK OS stream */}
                  <img
                    src={apkScreenSrc}
                    alt="Live Android APK Screen"
                    onError={() => setApkScreenError(true)}
                    draggable={false}
                    className="w-full h-full object-fill"
                  />
                </div>
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center bg-gradient-to-b from-slate-900 via-slate-900 to-emerald-950 text-white space-y-3.5">
                  <div className="w-14 h-14 rounded-2xl bg-emerald-500/20 border border-emerald-400/30 flex items-center justify-center">
                    <Smartphone className="w-7 h-7 text-emerald-400" />
                  </div>
                  <div>
                    <div className="text-sm font-bold">Real Android APK Sandbox</div>
                    <p className="text-[11px] text-slate-300 mt-1 leading-relaxed">
                      Builds <b>app-debug.apk</b> locally &amp; runs on Android Emulator (
                      {status?.androidEnv?.avds?.[0] || 'AVD'}) or connected device.
                      <br />
                      <span className="text-emerald-300 font-semibold">
                        Play Store upload is strictly disabled.
                      </span>
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={busyAction !== null || status?.localBuild?.active}
                    onClick={launchApkBuild}
                    className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-xs font-bold text-white flex items-center gap-2 shadow-lg disabled:opacity-50"
                  >
                    {status?.localBuild?.active ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Play className="w-4 h-4" />
                    )}
                    Build &amp; Run Sandbox APK
                  </button>
                  <div className="text-[10px] text-slate-400 font-mono">
                    {onlineDevices.length > 0
                      ? `Ready device: ${onlineDevices[0].model} (${onlineDevices[0].serial})`
                      : status?.androidEnv?.avds?.length
                      ? `Auto-boot AVD: ${status.androidEnv.avds[0]}`
                      : 'Connect Android device or AVD'}
                  </div>
                </div>
              )}

              {showGridOverlay && (
                <div className="pointer-events-none absolute inset-0 z-30">
                  <div
                    style={{ height: profile.statusBarDp }}
                    className="w-full border-b border-dashed border-rose-500/70 bg-rose-500/10 flex items-center justify-between px-3 text-[9px] font-mono font-bold text-rose-600"
                  >
                    <span>TOP SAFE {profile.statusBarDp}dp</span>
                    <span className="flex items-center gap-1">
                      <Wifi className="w-2.5 h-2.5" /> {profile.dpr}x
                    </span>
                  </div>
                  <div className="absolute inset-y-0 left-4 border-l border-dashed border-sky-500/50" />
                  <div className="absolute inset-y-0 right-4 border-r border-dashed border-sky-500/50" />
                  <div
                    className="absolute inset-0 opacity-15"
                    style={{
                      backgroundImage:
                        'linear-gradient(to right, rgba(59,130,246,0.35) 1px, transparent 1px), linear-gradient(to bottom, rgba(59,130,246,0.35) 1px, transparent 1px)',
                      backgroundSize: '16px 16px',
                    }}
                  />
                  <div
                    style={{ height: profile.gestureBarDp }}
                    className="absolute bottom-0 inset-x-0 border-t border-dashed border-amber-500/75 bg-amber-500/10 flex items-center justify-center text-[9px] font-mono font-bold text-amber-700"
                  >
                    GESTURE SAFE {profile.gestureBarDp}dp
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Real Android APK Interactive Remote Bar (only shown in Real APK mode) */}
      {runtimeMode === 'apk' && (
        <div className="bg-emerald-950 text-emerald-50 rounded-xl px-3 py-2 border border-emerald-800 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
            <select
              value={selectedAdbTarget}
              onChange={(e) => {
                setSelectedAdbTarget(e.target.value);
                setApkScreenError(false);
              }}
              className="text-[11px] font-bold bg-emerald-900 border border-emerald-700 rounded-lg px-2 py-1 text-white max-w-[200px]"
            >
              <option value="auto">Auto (Connected / AVD)</option>
              {onlineDevices.map((d) => (
                <option key={d.serial} value={d.serial}>
                  {d.isEmulator ? 'Emulator' : 'Device'}: {d.model} ({d.serial.slice(0, 14)})
                </option>
              ))}
              {(status?.androidEnv?.avds || []).map((avd) => (
                <option key={avd} value={`avd:${avd}`}>
                  Boot AVD: {avd}
                </option>
              ))}
            </select>

            <div className="flex items-center gap-1">
              <button
                type="button"
                disabled={!resolvedSerial}
                onClick={() => sendAdbNav('key', { keyCode: 'KEYCODE_BACK' })}
                className="p-1.5 rounded bg-emerald-900 hover:bg-emerald-800 border border-emerald-700 disabled:opacity-40"
                title="Android Back"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                disabled={!resolvedSerial}
                onClick={() => sendAdbNav('key', { keyCode: 'KEYCODE_HOME' })}
                className="p-1.5 rounded bg-emerald-900 hover:bg-emerald-800 border border-emerald-700 disabled:opacity-40"
                title="Android Home"
              >
                <Home className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                disabled={!resolvedSerial}
                onClick={() => sendAdbNav('swipe', { x1: 500, y1: 1500, x2: 500, y2: 700 })}
                className="p-1.5 rounded bg-emerald-900 hover:bg-emerald-800 border border-emerald-700 disabled:opacity-40"
                title="Scroll Down"
              >
                <ArrowDown className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                disabled={!resolvedSerial}
                onClick={() => sendAdbNav('swipe', { x1: 500, y1: 700, x2: 500, y2: 1500 })}
                className="p-1.5 rounded bg-emerald-900 hover:bg-emerald-800 border border-emerald-700 disabled:opacity-40"
                title="Scroll Up"
              >
                <ArrowUp className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setApkLiveStream((v) => !v)}
                className={`px-2 py-1 rounded text-[10px] font-bold border ${
                  apkLiveStream
                    ? 'bg-emerald-500 text-slate-950 border-emerald-400'
                    : 'bg-emerald-900 text-emerald-200 border-emerald-700'
                }`}
              >
                {apkLiveStream ? 'Live Mirror ON' : 'Paused'}
              </button>
            </div>
          </div>
          <div className="text-[10px] text-emerald-200/90 flex items-center justify-between gap-2">
            <span>Tap anywhere on the phone screen above to interact with the real APK.</span>
            {resolvedSerial && (
              <button
                type="button"
                onClick={() => runAction('launch_apk_only', { targetSerial: resolvedSerial })}
                className="underline font-bold text-white shrink-0"
              >
                Open NSC App
              </button>
            )}
          </div>
        </div>
      )}

      {/* 3. COMPACT CONTROLS, ZOOM, SANDBOX SHIELD & ACTIONS BELOW PHONE */}
      <div className="bg-white border border-slate-200 rounded-xl px-3 py-2 space-y-2 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
          <div className="flex flex-wrap items-center gap-1.5 font-mono text-[10px]">
            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 border border-emerald-300 font-bold">
              <ShieldCheck className="w-3 h-3" /> Sandbox Only · Play Store OFF
            </span>
            <span className="px-1.5 py-0.5 rounded bg-blue-50 text-blue-800 border border-blue-200 font-bold">
              {dpW}×{dpH}dp ({profile.dpr}x)
            </span>
            {spacing && (
              <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 border border-slate-200">
                R{spacing.cardRadius ?? 18} · Pad {spacing.cardPadding ?? 16}
              </span>
            )}
          </div>

          <div className="flex items-center gap-1.5 text-slate-600 ml-auto">
            <button
              type="button"
              onClick={() => setRotated((r) => !r)}
              className="p-1 rounded border border-slate-200 hover:bg-slate-100"
              title="Rotate"
            >
              <RotateCw className="w-3 h-3" />
            </button>
            <input
              type="range"
              min={0.4}
              max={1}
              step={0.02}
              value={zoom}
              onChange={(e) => setZoom(Number(e.target.value))}
              className="w-16 accent-blue-600"
            />
            <span className="font-mono font-bold w-8 text-right">{Math.round(zoom * 100)}%</span>
            {status?.emulator?.ready && runtimeMode === 'web' && (
              <a
                href={iframeSrc}
                target="_blank"
                rel="noreferrer"
                className="p-1 rounded border border-slate-200 hover:bg-slate-100"
                title="Open Browser Emulator in Full Tab"
              >
                <Maximize2 className="w-3 h-3" />
              </a>
            )}
          </div>
        </div>

        {/* Action Row: Build Sandbox APK OR Rebuild Browser App */}
        <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-slate-100">
          <button
            type="button"
            disabled={busyAction !== null || status?.localBuild?.active}
            onClick={launchApkBuild}
            className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold flex items-center gap-1.5 disabled:opacity-50"
            title="Compiles Debug APK locally & runs on Android Emulator/Device — NEVER uploads to Play Store"
          >
            {status?.localBuild?.active && status.localBuild.mode === 'apk' ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Smartphone className="w-3.5 h-3.5" />
            )}
            Run Debug APK (No Play Store)
          </button>

          <button
            type="button"
            disabled={busyAction !== null || status?.localBuild?.active}
            onClick={() => runAction('sync_and_build_local', { pullFromGitHub: false })}
            className="px-2.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-bold flex items-center gap-1.5 disabled:opacity-50"
          >
            {status?.localBuild?.active && status.localBuild.mode === 'web' ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Play className="w-3.5 h-3.5" />
            )}
            Rebuild Browser App
          </button>

          <button
            type="button"
            onClick={() => setShowBuildDrawer((v) => !v)}
            className="ml-auto px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-[11px] font-bold flex items-center gap-1"
          >
            <Terminal className="w-3.5 h-3.5 text-slate-600" />
            {showBuildDrawer ? 'Hide Logs' : 'Process & Logs'}
            {showBuildDrawer ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>
        </div>

        {actionMsg && (
          <div
            className={`text-[11px] px-2.5 py-1.5 rounded-lg border ${
              actionMsg.ok
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                : 'bg-rose-50 border-rose-200 text-rose-800'
            }`}
          >
            {actionMsg.text}
          </div>
        )}
      </div>

      {/* 4. SANDBOX BUILD PROCESS & LOGS CONSOLE */}
      {showBuildDrawer && (
        <div
          ref={buildSectionRef}
          className="bg-slate-950 text-slate-100 rounded-xl p-3 border border-slate-800 space-y-2.5 shadow-md"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-800">
            <div className="flex items-center gap-2 min-w-0">
              <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
              <span className="text-xs font-bold truncate">
                UI Design Sandbox · {status?.repo || 'Minzor/narmadanchalsmartclassess'}
              </span>
              {status?.pubspec && (
                <span className="text-[10px] font-mono bg-slate-900 text-sky-300 px-1.5 py-0.5 rounded border border-slate-700">
                  v{status.pubspec.versionName}+{status.pubspec.buildNumber}
                </span>
              )}
            </div>
            <div className="flex items-center gap-1.5">
              {status?.latestCommit && (
                <a
                  href={status.latestCommit.htmlUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="text-[10px] font-mono text-emerald-300 hover:underline flex items-center gap-1 bg-slate-900 px-2 py-0.5 rounded border border-slate-800"
                >
                  <GitCommit className="w-3 h-3" /> {status.latestCommit.shortSha}
                </a>
              )}
              <button
                type="button"
                onClick={() => fetchStatus(true)}
                className="p-1 rounded bg-slate-900 hover:bg-slate-800 text-slate-300 border border-slate-800"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-1 bg-slate-900 p-1 rounded-lg border border-slate-800">
            <button
              type="button"
              onClick={() => setLogTab('local')}
              className={`py-1.5 px-2 rounded-md text-[11px] font-bold flex items-center justify-center gap-1.5 ${
                logTab === 'local' ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              <Terminal className="w-3.5 h-3.5" />
              Local APK / Web Build
              {status?.localBuild?.active && <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />}
            </button>
            <button
              type="button"
              onClick={() => setLogTab('ci')}
              className={`py-1.5 px-2 rounded-md text-[11px] font-bold flex items-center justify-center gap-1.5 ${
                logTab === 'ci' ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              <GitBranch className="w-3.5 h-3.5" />
              GitHub Preview Runs
              {activeCiRun && <span className="w-2 h-2 rounded-full bg-sky-400 animate-ping" />}
            </button>
          </div>

          {logTab === 'local' ? (
            <div className="bg-slate-900 border border-slate-800 rounded-lg p-2.5 space-y-1.5">
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-bold text-slate-200 truncate">
                  {status?.localBuild?.stage || 'Ready'}
                </span>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="font-mono text-sky-300 font-bold">
                    {status?.localBuild?.percent ?? 0}%
                  </span>
                  {status?.localBuild?.active && (
                    <button
                      type="button"
                      onClick={() => runAction('cancel_local_build')}
                      className="px-2 py-0.5 rounded bg-rose-600/80 hover:bg-rose-600 text-white text-[10px] font-bold flex items-center gap-1"
                    >
                      <Square className="w-2.5 h-2.5" /> Stop
                    </button>
                  )}
                </div>
              </div>
              <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden">
                <div
                  className={`h-full transition-all duration-500 ${
                    status?.localBuild?.status === 'failed'
                      ? 'bg-rose-500'
                      : status?.localBuild?.status === 'success'
                      ? 'bg-emerald-500'
                      : 'bg-sky-400'
                  }`}
                  style={{ width: `${status?.localBuild?.percent ?? 0}%` }}
                />
              </div>
            </div>
          ) : (
            <div className="space-y-2">
              {(status?.workflowRuns || []).length === 0 ? (
                <div className="p-3 text-center bg-slate-900 rounded-lg border border-slate-800 text-xs text-slate-400">
                  No Sandbox UI/APK GitHub runs yet (Play Store releases are separated into Play Release Center).
                </div>
              ) : (
                <div className="flex items-center gap-2">
                  <select
                    value={selectedRunId || status?.selectedRun?.id || ''}
                    onChange={(e) => {
                      const id = Number(e.target.value);
                      setSelectedRunId(id);
                      fetchStatus(true, id);
                    }}
                    className="flex-1 text-xs bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-slate-100 font-semibold"
                  >
                    {status?.workflowRuns.map((run) => (
                      <option key={run.id} value={run.id}>
                        #{run.runNumber} [{(run.conclusion || run.status).toUpperCase()}] {run.name} ({run.shortSha})
                      </option>
                    ))}
                  </select>
                  {status?.selectedRun?.htmlUrl && (
                    <a
                      href={status.selectedRun.htmlUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-[11px] font-semibold text-sky-300 hover:bg-slate-800 flex items-center gap-1 shrink-0"
                    >
                      GitHub <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                </div>
              )}

              {activeJob && (
                <div className="bg-slate-900/90 border border-slate-800 rounded-lg p-2.5 space-y-2">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-bold text-slate-200 truncate">
                      {activeJob.name} — {activeJob.currentStepName}
                    </span>
                    <span className="font-mono font-bold text-sky-300 shrink-0">
                      {activeJob.progressPercent}%
                    </span>
                  </div>
                  <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden">
                    <div
                      className={`h-full transition-all duration-500 ${
                        activeJob.conclusion === 'failure'
                          ? 'bg-rose-500'
                          : activeJob.conclusion === 'success'
                          ? 'bg-emerald-500'
                          : 'bg-sky-400'
                      }`}
                      style={{ width: `${activeJob.progressPercent}%` }}
                    />
                  </div>
                  <div className="max-h-36 overflow-y-auto space-y-1 pr-1">
                    {activeJob.steps.map((st) => (
                      <div
                        key={st.number}
                        className="flex items-center justify-between text-[11px] px-2 py-1 rounded bg-slate-950/70 border border-slate-800/80"
                      >
                        <div className="flex items-center gap-1.5 min-w-0">
                          {st.conclusion === 'success' ? (
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                          ) : st.conclusion === 'failure' ? (
                            <XCircle className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                          ) : st.status === 'in_progress' ? (
                            <Loader2 className="w-3.5 h-3.5 text-sky-400 animate-spin shrink-0" />
                          ) : (
                            <AlertCircle className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                          )}
                          <span className="truncate text-slate-200">
                            {st.number}. {st.name}
                          </span>
                        </div>
                        <span className="text-[9px] font-mono uppercase font-bold text-slate-400">
                          {st.conclusion || st.status}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex flex-wrap items-center gap-2">
                {latestWebArtifact && (
                  <button
                    type="button"
                    disabled={busyAction !== null}
                    onClick={() =>
                      runAction('download_github_artifact', {
                        artifactId: latestWebArtifact.id,
                        shortSha: latestWebArtifact.shortSha,
                      })
                    }
                    className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-bold flex items-center gap-1.5"
                  >
                    <CloudDownload className="w-3.5 h-3.5" /> Pull GitHub Web Preview ({latestWebArtifact.shortSha})
                  </button>
                )}
                <button
                  type="button"
                  disabled={busyAction !== null || !status?.githubTokenConfigured}
                  onClick={() => runAction('trigger_github_web_preview')}
                  className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-[11px] font-semibold text-slate-200 flex items-center gap-1.5 disabled:opacity-40"
                >
                  <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                  Run GitHub UI Preview CI
                </button>
              </div>
            </div>
          )}

          {/* Terminal Log Viewer */}
          <div className="space-y-1">
            <div className="flex items-center justify-between text-[10px] text-slate-400">
              <span className="font-mono uppercase tracking-wider font-bold">
                Live Process Logs ({displayedLogLines.length} lines)
              </span>
              <div className="flex items-center gap-2">
                <label className="flex items-center gap-1 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={autoScrollLogs}
                    onChange={(e) => setAutoScrollLogs(e.target.checked)}
                    className="rounded"
                  />
                  Auto-scroll
                </label>
                <button
                  type="button"
                  onClick={copyDisplayedLogs}
                  className="px-1.5 py-0.5 rounded bg-slate-900 border border-slate-800 hover:bg-slate-800 text-slate-200 flex items-center gap-1"
                >
                  <Copy className="w-3 h-3" /> {copiedLogs ? 'Copied!' : 'Copy'}
                </button>
              </div>
            </div>
            <div
              ref={logBoxRef}
              className="h-44 overflow-y-auto bg-black/80 border border-slate-800 rounded-lg p-2.5 font-mono text-[10.5px] leading-relaxed text-slate-200 space-y-0.5"
            >
              {displayedLogLines.length === 0 ? (
                <div className="text-slate-500">
                  No logs yet. Click <b>Run Debug APK (No Play Store)</b> or <b>Rebuild Browser App</b> to stream live process output.
                </div>
              ) : (
                displayedLogLines.map((line, i) => {
                  const isErr = /error|failed|exception|✕/i.test(line);
                  const isOk = /✓|success|ready|built|running|completed/i.test(line);
                  return (
                    <div
                      key={i}
                      className={`whitespace-pre-wrap break-all ${
                        isErr ? 'text-rose-400' : isOk ? 'text-emerald-300' : 'text-slate-300'
                      }`}
                    >
                      {line}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
