'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  ChevronRight,
  Clock,
  Eye,
  Grid,
  Hammer,
  History,
  List,
  Loader2,
  Paintbrush,
  PauseCircle,
  PlayCircle,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Settings,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Upload,
  Wand2,
  XCircle,
  Zap,
} from 'lucide-react';
import { toast } from 'sonner';
import { ApiService } from '@/lib/api-service';
import { useAuth } from '@/lib/auth-context';
import { hasPermission, isFullAdmin, toPortalHref } from '@/lib/rbac';
import { IconDesignStudio, IconDesignSpec } from './IconDesignStudio';
import { AUTO_OCCASION_TEMPLATES, autoGenerateIconMetadata } from './icon-auto-gen';

type IconTab = 'overview' | 'library' | 'studio' | 'schedules' | 'history' | 'settings';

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

function toIstInputValue(isoOrDate?: string | Date | null): string {
  if (!isoOrDate) return '';
  const d = new Date(isoOrDate);
  if (Number.isNaN(d.getTime())) return '';
  // Convert UTC date to IST (+05:30) for datetime-local input
  const istMs = d.getTime() + 330 * 60 * 1000;
  return new Date(istMs).toISOString().slice(0, 16);
}

function istInputToUtcIso(localStr: string): string {
  if (!localStr) return '';
  // Interpret YYYY-MM-DDTHH:mm as Asia/Kolkata (+05:30)
  return new Date(`${localStr}:00+05:30`).toISOString();
}

function formatIst(iso?: string | null): string {
  if (!iso) return 'No end date';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return String(iso);
  return d.toLocaleString('en-IN', {
    timeZone: 'Asia/Kolkata',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }) + ' IST';
}

function IconMaskPreview({
  src,
  label,
  mask = 'squircle',
  size = 64,
}: {
  src: string;
  label: string;
  mask?: 'round' | 'squircle' | 'square';
  size?: number;
}) {
  const radiusClass =
    mask === 'round' ? 'rounded-full' : mask === 'square' ? 'rounded-lg' : 'rounded-2xl';
  return (
    <div
      className={`overflow-hidden border border-slate-200 bg-slate-100 flex items-center justify-center shrink-0 shadow-xs ${radiusClass}`}
      style={{ width: size, height: size }}
    >
      {src ? (
        <img src={src} alt={label} className="w-full h-full object-cover" />
      ) : (
        <Smartphone className="w-6 h-6 text-slate-400" />
      )}
    </div>
  );
}

export default function AppIconManagerPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { adminUser } = useAuth();

  const rawTab = (searchParams.get('tab') as IconTab) || 'overview';
  const activeTab: IconTab = ['overview', 'library', 'studio', 'schedules', 'history', 'settings'].includes(rawTab)
    ? rawTab
    : 'overview';

  const setTab = (t: IconTab) => router.replace(`?tab=${t}`);
  const [studioInitialSpec, setStudioInitialSpec] = useState<Partial<IconDesignSpec> | null>(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [icons, setIcons] = useState<any[]>([]);
  const [knownBuilds, setKnownBuilds] = useState<number[]>([]);
  const [offers, setOffers] = useState<any[]>([]);
  const [settings, setSettings] = useState<any>({ isPaused: false, refreshIntervalSeconds: 21600, revision: 1 });
  const [history, setHistory] = useState<any>({ items: [], total: 0, page: 1 });
  const [studioRole, setStudioRole] = useState<string>('owner');

  // Library filters
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [buildFilter, setBuildFilter] = useState<string>('all');
  const [sortBy, setSortBy] = useState<'default' | 'name' | 'lastUsed'>('default');

  // Upload preview modal
  const [showUploadModal, setShowUploadModal] = useState(false);
  const [uploadKey, setUploadKey] = useState('');
  const [uploadLabelEn, setUploadLabelEn] = useState('');
  const [uploadLabelHi, setUploadLabelHi] = useState('');
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [uploadAutoSync, setUploadAutoSync] = useState(true);
  const [showUploadTech, setShowUploadTech] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [instantSwitchingKey, setInstantSwitchingKey] = useState<string | null>(null);
  const [showBuildExplain, setShowBuildExplain] = useState(false);

  // Edit safe metadata modal
  const [editingIcon, setEditingIcon] = useState<any>(null);
  const [editLabelEn, setEditLabelEn] = useState('');
  const [editLabelHi, setEditLabelHi] = useState('');
  const [editDesc, setEditDesc] = useState('');

  // Offer draft form
  const [editingOfferId, setEditingOfferId] = useState<string | null>(null);
  const [editingOfferRev, setEditingOfferRev] = useState<number | undefined>(undefined);
  const [offerForm, setOfferForm] = useState({
    internalName: '',
    iconKey: 'diwali',
    labelEn: 'Diwali icon',
    labelHi: 'दिवाली आइकन',
    minBuild: 74,
    maxBuild: 999,
    startIst: toIstInputValue(new Date()),
    endIst: '',
  });
  const [savingOffer, setSavingOffer] = useState(false);

  // Publish confirmation modal
  const [confirmPublishOffer, setConfirmPublishOffer] = useState<any>(null);

  // Simulator
  const [simBuild, setSimBuild] = useState(74);
  const [simLocale, setSimLocale] = useState<'en' | 'hi'>('en');
  const [simDateIst, setSimDateIst] = useState(toIstInputValue(new Date()));
  const [simResult, setSimResult] = useState<any>(null);

  // Settings form
  const [settingsPaused, setSettingsPaused] = useState(false);
  const [settingsInterval, setSettingsInterval] = useState(21600);
  const [settingsDirty, setSettingsDirty] = useState(false);
  const [savingSettings, setSavingSettings] = useState(false);

  const canAccess = isFullAdmin(adminUser) || hasPermission(adminUser, 'ui_studio') || hasPermission(adminUser, 'home_builder');

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [icRes, ofRes, stRes, hiRes, ovRes] = await Promise.all([
        ApiService.get('/v1/admin/app-icons'),
        ApiService.get('/v1/admin/icon-offers'),
        ApiService.get('/v1/admin/icon-settings'),
        ApiService.get('/v1/admin/icon-history?page=1&limit=30'),
        ApiService.get('/admin/ui-studio/overview'),
      ]);

      if (!icRes?.success) {
        throw new Error(icRes?.message || 'Failed to load App Icon Manager');
      }
      setIcons(icRes.icons || []);
      setKnownBuilds(icRes.knownBuilds || []);
      setOffers(Array.isArray(ofRes?.data) ? ofRes.data : []);
      if (stRes?.success && stRes.data) {
        setSettings(stRes.data);
        setSettingsPaused(Boolean(stRes.data.isPaused));
        setSettingsInterval(Number(stRes.data.refreshIntervalSeconds || 21600));
        setSettingsDirty(false);
      }
      if (hiRes?.success) {
        setHistory({ items: hiRes.items || [], total: hiRes.total || 0, page: hiRes.page || 1 });
      }
      if (ovRes?.myStudioRole?.studioRole) {
        setStudioRole(ovRes.myStudioRole.studioRole);
      }
    } catch (e: any) {
      setError(e?.message || 'Failed to load App Icon Manager');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (canAccess) loadAll();
  }, [canAccess, loadAll]);

  const canEdit = studioRole !== 'analyst';
  const canPublish = isFullAdmin(adminUser) || studioRole === 'owner' || studioRole === 'publisher';

  const activeOffer = useMemo(
    () => offers.find((o) => o.status === 'active') || null,
    [offers]
  );
  const nextScheduledOffer = useMemo(
    () =>
      [...offers]
        .filter((o) => o.status === 'scheduled')
        .sort((a, b) => new Date(a.startAt).getTime() - new Date(b.startAt).getTime())[0] || null,
    [offers]
  );
  const defaultIcon = useMemo(() => icons.find((i) => i.isDefault) || icons[0], [icons]);
  const offeredIconObj = useMemo(
    () => (activeOffer ? icons.find((i) => i.iconKey === activeOffer.iconKey) : defaultIcon),
    [activeOffer, icons, defaultIcon]
  );

  const filteredIcons = useMemo(() => {
    const list = icons.filter((ic) => {
      if (statusFilter !== 'all' && ic.status !== statusFilter) return false;
      if (buildFilter !== 'all' && !(ic.supportedBuilds || []).includes(Number(buildFilter))) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        return (
          ic.iconKey.toLowerCase().includes(q) ||
          ic.labelEn.toLowerCase().includes(q) ||
          (ic.labelHi || '').toLowerCase().includes(q)
        );
      }
      return true;
    });
    if (sortBy === 'name') list.sort((a, b) => a.labelEn.localeCompare(b.labelEn));
    if (sortBy === 'lastUsed') {
      list.sort(
        (a, b) =>
          (b.lastUsedAt ? new Date(b.lastUsedAt).getTime() : 0) -
          (a.lastUsedAt ? new Date(a.lastUsedAt).getTime() : 0)
      );
    }
    return list;
  }, [icons, statusFilter, buildFilter, search, sortBy]);

  const runPreviewSimulation = async () => {
    const iso = simDateIst ? istInputToUtcIso(simDateIst) : new Date().toISOString();
    const res = await ApiService.get(
      `/v1/admin/icon-offers/preview?build=${simBuild}&locale=${simLocale}&date=${encodeURIComponent(iso)}`
    );
    if (res?.success) {
      setSimResult(res);
    } else {
      toast.error(res?.message || 'Preview failed');
    }
  };

  const handleSaveOfferDraft = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingOffer(true);
    try {
      const payload = {
        internalName: offerForm.internalName,
        iconKey: offerForm.iconKey,
        labelEn: offerForm.labelEn,
        labelHi: offerForm.labelHi,
        minBuild: Number(offerForm.minBuild),
        maxBuild: Number(offerForm.maxBuild),
        startAt: istInputToUtcIso(offerForm.startIst),
        endAt: offerForm.endIst ? istInputToUtcIso(offerForm.endIst) : null,
        timezone: 'Asia/Kolkata',
        ...(editingOfferId ? { expectedRevision: editingOfferRev } : {}),
      };

      const res = editingOfferId
        ? await ApiService.fetchWithRetry(`/v1/admin/icon-offers/${editingOfferId}`, {
            method: 'PATCH',
            headers: ApiService.headers,
            body: JSON.stringify(payload),
          }).then((r) => r.json())
        : await ApiService.post('/v1/admin/icon-offers', payload);

      if (!res?.success) {
        toast.error(res?.message || 'Failed to save draft');
        return;
      }

      toast.success(editingOfferId ? 'Offer draft updated' : 'Offer draft created (live data unchanged)');
      setEditingOfferId(null);
      setEditingOfferRev(undefined);
      setOfferForm((p) => ({ ...p, internalName: '' }));
      await loadAll();
    } finally {
      setSavingOffer(false);
    }
  };

  const handleOfferAction = async (id: string, action: 'publish' | 'pause' | 'resume' | 'cancel', reason = '') => {
    const res = await ApiService.post(`/v1/admin/icon-offers/${id}/${action}`, { reason });
    if (res?.success) {
      toast.success(`Offer ${action}ed successfully`);
      setConfirmPublishOffer(null);
      await loadAll();
    } else {
      toast.error(res?.message || `Failed to ${action} offer`);
    }
  };

  const existingIconKeys = useMemo(
    () => icons.map((ic) => String(ic.iconKey || '')).filter(Boolean),
    [icons]
  );

  const handleAutoFillUploadFields = (opts?: { fileName?: string; englishName?: string }) => {
    const meta = autoGenerateIconMetadata({
      fileName: opts?.fileName ?? uploadFile?.name,
      englishName: opts?.englishName,
      existingKeys: existingIconKeys,
    });
    setUploadLabelEn(meta.labelEn);
    setUploadLabelHi(meta.labelHi);
    setUploadKey(meta.iconKey);
    setUploadAutoSync(true);
  };

  const handleAutoFillOfferSchedule = (chosenIconKey?: string) => {
    const key = chosenIconKey || offerForm.iconKey;
    const chosen = icons.find((i) => i.iconKey === key);
    const baseName = chosen?.labelEn || 'Festival Offer';
    const monthLabel = new Date().toLocaleString('en-IN', { month: 'short', year: 'numeric' });
    const now = new Date();
    const weekLater = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
    const minSupported =
      chosen?.supportedBuilds?.length > 0
        ? Math.min(...chosen.supportedBuilds)
        : knownBuilds.length > 0
          ? Math.min(...knownBuilds)
          : 74;
    setOfferForm((p) => ({
      ...p,
      iconKey: key,
      internalName: `${baseName} (${monthLabel})`,
      labelEn: chosen?.labelEn || p.labelEn,
      labelHi: chosen?.labelHi || autoGenerateIconMetadata({ englishName: chosen?.labelEn || p.labelEn }).labelHi,
      minBuild: minSupported,
      maxBuild: 999,
      startIst: toIstInputValue(now),
      endIst: toIstInputValue(weekLater),
    }));
  };

  const handleInstantSwitch = async (iconKey: string, labelEn?: string) => {
    setInstantSwitchingKey(iconKey);
    try {
      const res = await ApiService.post('/v1/admin/icon-offers/instant', {
        iconKey,
        reason: `Instant switch to ${labelEn || iconKey}`,
      });
      if (res?.success) {
        if (res.mode === 'default') {
          toast.success('Reverted live offer to Default icon immediately!');
        } else {
          toast.success(`"${labelEn || iconKey}" is now LIVE immediately for students!`);
        }
        await loadAll();
      } else {
        toast.error(res?.message || 'Instant switch failed');
      }
    } finally {
      setInstantSwitchingKey(null);
    }
  };

  const handleUploadPreview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!uploadFile) {
      toast.error('Please select a PNG, WebP, or SVG artwork file.');
      return;
    }
    const autoMeta = autoGenerateIconMetadata({
      fileName: uploadFile.name,
      englishName: uploadLabelEn,
      existingKeys: existingIconKeys,
    });
    const finalKey = (uploadKey.trim() || autoMeta.iconKey)
      .toLowerCase()
      .replace(/[^a-z0-9_]/g, '_')
      .replace(/^_+|_+$/g, '');
    const finalLabelEn = uploadLabelEn.trim() || autoMeta.labelEn;
    const finalLabelHi = uploadLabelHi.trim() || autoMeta.labelHi;

    if (!['image/png', 'image/webp', 'image/svg+xml'].includes(uploadFile.type)) {
      toast.error('Only PNG, WebP, or SVG files are allowed.');
      return;
    }
    if (uploadFile.size > 2 * 1024 * 1024) {
      toast.error('Preview file must be <= 2MB.');
      return;
    }

    setUploading(true);
    try {
      const fd = new FormData();
      fd.append('image', uploadFile);
      fd.append('iconKey', finalKey);
      fd.append('labelEn', finalLabelEn);
      fd.append('labelHi', finalLabelHi);
      fd.append('description', autoMeta.description);

      const headers: Record<string, string> = {};
      if (ApiService.token) headers['Authorization'] = `Bearer ${ApiService.token}`;

      const res = await fetch('/external-api/v1/admin/app-icons/upload-preview', {
        method: 'POST',
        headers,
        body: fd,
      }).then((r) => r.json());

      if (res?.success) {
        toast.success(`Uploaded "${finalLabelEn}" (${finalKey}) — auto-generated metadata saved.`);
        setShowUploadModal(false);
        setUploadKey('');
        setUploadLabelEn('');
        setUploadLabelHi('');
        setUploadFile(null);
        setUploadAutoSync(true);
        setShowUploadTech(false);
        await loadAll();
      } else {
        toast.error(res?.message || 'Upload failed');
      }
    } finally {
      setUploading(false);
    }
  };

  const handleSaveMetadata = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingIcon) return;
    const res = await ApiService.fetchWithRetry(`/v1/admin/app-icons/${editingIcon.id}`, {
      method: 'PATCH',
      headers: ApiService.headers,
      body: JSON.stringify({
        labelEn: editLabelEn,
        labelHi: editLabelHi,
        description: editDesc,
      }),
    }).then((r) => r.json());
    if (res?.success) {
      toast.success('Icon metadata updated');
      setEditingIcon(null);
      await loadAll();
    } else {
      toast.error(res?.message || 'Update failed');
    }
  };

  const handleSaveSettings = async () => {
    if (settingsInterval < 900) {
      toast.error('Refresh interval must be at least 900 seconds (15 minutes).');
      return;
    }
    setSavingSettings(true);
    try {
      const res = await ApiService.fetchWithRetry('/v1/admin/icon-settings', {
        method: 'PATCH',
        headers: ApiService.headers,
        body: JSON.stringify({
          isPaused: settingsPaused,
          refreshIntervalSeconds: Number(settingsInterval),
          expectedRevision: settings.revision,
          reason: 'Admin settings update',
        }),
      }).then((r) => r.json());
      if (res?.success) {
        toast.success('Icon settings updated');
        await loadAll();
      } else {
        toast.error(res?.message || 'Failed to update settings');
      }
    } finally {
      setSavingSettings(false);
    }
  };

  const handleRollback = async (rev: number) => {
    const reason = window.prompt(`Reason for rolling back to revision v${rev}:`) || `Rollback to v${rev}`;
    const res = await ApiService.post(`/v1/admin/icon-history/${rev}/rollback`, { reason });
    if (res?.success) {
      toast.success(`Restored revision v${rev} as new revision v${res.data?.revision}`);
      await loadAll();
    } else {
      toast.error(res?.message || 'Rollback rejected');
    }
  };

  if (!canAccess) {
    return (
      <div className="p-8 bg-white border border-slate-200 rounded-xl text-center">
        <ShieldCheck className="w-10 h-10 text-red-500 mx-auto mb-2" />
        <h2 className="text-base font-bold text-slate-900">Access Restricted</h2>
        <p className="text-xs text-slate-500 mt-1">You do not have permission to manage App Icons.</p>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Breadcrumb & Page Header */}
      <div className="space-y-2">
        <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs text-slate-500">
          <Link href={toPortalHref('/admin/ui-studio', adminUser)} className="hover:text-blue-600 font-medium">
            App UI Studio
          </Link>
          <ChevronRight className="w-3.5 h-3.5" />
          <Link href={toPortalHref('/admin/ui-studio?tab=design-system', adminUser)} className="hover:text-blue-600 font-medium">
            Design System
          </Link>
          <ChevronRight className="w-3.5 h-3.5" />
          <span className="font-semibold text-slate-800">App Icon Manager</span>
        </nav>

        <div className="bg-white border border-slate-200 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3 shadow-xs">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-lg font-extrabold text-slate-900">Android Launcher Icon Manager</h1>
              <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-200">
                Rev v{settings.revision}
              </span>
              {settings.isPaused && (
                <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-amber-100 text-amber-800">
                  MASTER PAUSED
                </span>
              )}
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Play Store compliant, user-consented launcher icon offers backed by VPS PostgreSQL. Never switches icons silently.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={loadAll}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <RefreshCw className="w-3.5 h-3.5" /> Refresh
            </button>
          </div>
        </div>
      </div>

      {/* Nested Tabs */}
      <div className="flex flex-wrap gap-1.5 border-b border-slate-200 pb-2">
        {(
          [
            { id: 'overview', label: 'Overview', icon: Eye },
            { id: 'library', label: 'Icon Library', icon: Grid },
            { id: 'studio', label: 'Icon Design Studio', icon: Paintbrush },
            { id: 'schedules', label: 'Schedules', icon: Calendar },
            { id: 'history', label: 'History', icon: History },
            { id: 'settings', label: 'Settings', icon: Settings },
          ] as const
        ).map((t) => {
          const Icon = t.icon;
          const active = activeTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                active
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-50'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {t.label}
            </button>
          );
        })}
        <Link
          href={toPortalHref('/admin/app-ui-studio/design-system/app-icons/builds', adminUser)}
          className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold bg-amber-50 text-amber-800 border border-amber-300 hover:bg-amber-100"
        >
          <Hammer className="w-3.5 h-3.5" />
          App Builds
          {icons.filter((i) => i.status === 'requires_app_build').length > 0 && (
            <span className="px-1.5 py-0.2 rounded-full bg-amber-600 text-white text-[10px]">
              {icons.filter((i) => i.status === 'requires_app_build').length}
            </span>
          )}
        </Link>
      </div>

      {loading ? (
        <div className="p-12 bg-white border border-slate-200 rounded-xl flex items-center justify-center">
          <Loader2 className="w-6 h-6 animate-spin text-blue-600" />
        </div>
      ) : error ? (
        <div className="p-6 bg-red-50 border border-red-200 rounded-xl flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-red-800 text-xs font-semibold">
            <AlertTriangle className="w-4 h-4" /> {error}
          </div>
          <button
            type="button"
            onClick={loadAll}
            className="px-3 py-1.5 bg-red-600 text-white rounded-lg text-xs font-bold"
          >
            Retry
          </button>
        </div>
      ) : (
        <>
          {/* ================= OVERVIEW TAB ================= */}
          {activeTab === 'overview' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-amber-700 bg-amber-50 px-2 py-0.5 rounded">
                      Offered to students
                    </span>
                    <span className="text-[11px] text-slate-400">Rev v{settings.revision}</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <IconMaskPreview
                      src={resolvePreviewUrl(offeredIconObj?.previewPath)}
                      label={offeredIconObj?.labelEn || 'Default'}
                      size={60}
                    />
                    <div className="min-w-0">
                      <div className="text-sm font-extrabold text-slate-900 truncate">
                        {activeOffer ? activeOffer.labelEn : defaultIcon?.labelEn || 'NSC Classes (Default)'}
                      </div>
                      <div className="text-xs text-slate-500">
                        {activeOffer ? `Offer: ${activeOffer.internalName}` : 'No seasonal offer active'}
                      </div>
                    </div>
                  </div>
                  <p className="text-[11px] text-slate-500 bg-slate-50 p-2 rounded-lg">
                    The icon actually active on each phone is a <b>local student choice</b> inside Profile → Settings → Appearance → App Icon.
                  </p>
                </div>

                <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-2">
                  <div className="text-xs font-bold text-slate-500">Default & Next Scheduled</div>
                  <div className="text-sm font-bold text-slate-900">
                    Default: {defaultIcon?.labelEn || 'NSC Classes (Default)'}
                  </div>
                  <div className="text-xs text-slate-600">
                    Next scheduled:{' '}
                    {nextScheduledOffer
                      ? `${nextScheduledOffer.internalName} (${formatIst(nextScheduledOffer.startAt)})`
                      : 'None scheduled'}
                  </div>
                  <div className="text-xs text-slate-600">
                    Supported Android builds:{' '}
                    <span className="font-mono font-bold">{knownBuilds.join(', ') || '74'}</span>
                  </div>
                  <div className="text-[11px] text-slate-400">
                    Last updated: {settings.updatedAt ? formatIst(settings.updatedAt) : '—'} by {settings.updatedBy || 'system'}
                  </div>
                </div>

                <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-2">
                  <div className="text-xs font-bold text-slate-500">Quick Actions</div>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setTab('studio')}
                      className="px-2.5 py-2 rounded-lg bg-gradient-to-r from-violet-600 to-blue-600 text-white text-xs font-bold hover:opacity-95 text-left flex items-center gap-1.5"
                    >
                      <Wand2 className="w-3.5 h-3.5" /> Open Design Studio
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setTab('schedules');
                        runPreviewSimulation();
                      }}
                      className="px-2.5 py-2 rounded-lg border border-slate-200 text-xs font-semibold hover:bg-slate-50 text-left"
                    >
                      Preview as student
                    </button>
                    <button
                      type="button"
                      disabled={!canEdit}
                      onClick={() => setTab('schedules')}
                      className="px-2.5 py-2 rounded-lg bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700 disabled:opacity-50 text-left"
                    >
                      Create draft / Schedule
                    </button>
                    {activeOffer && (
                      <button
                        type="button"
                        disabled={!canPublish}
                        onClick={() => handleOfferAction(activeOffer.id, 'pause', 'Paused from Overview')}
                        className="px-2.5 py-2 rounded-lg bg-amber-50 border border-amber-200 text-amber-800 text-xs font-semibold disabled:opacity-50 text-left"
                      >
                        Pause active offer
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setTab('history')}
                      className="px-2.5 py-2 rounded-lg border border-slate-200 text-xs font-semibold hover:bg-slate-50 text-left"
                    >
                      Roll back revision
                    </button>
                  </div>
                </div>
              </div>

              {/* Instant Live Icon Switcher */}
              <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                      <Zap className="w-4 h-4 text-amber-500" /> Instant Icon Switcher (Live Without App Update)
                    </h3>
                    <p className="text-xs text-slate-500">
                      1-click activates any <b>Shipped</b> icon immediately. Students confirm with 1 tap in App Settings (Play Store policy).
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowBuildExplain((v) => !v)}
                    className="text-xs font-semibold text-blue-600 bg-blue-50 border border-blue-200 px-2.5 py-1 rounded-lg hover:bg-blue-100"
                  >
                    {showBuildExplain ? 'Hide Explanation' : 'What does "Requires app build" mean?'}
                  </button>
                </div>

                {showBuildExplain && (
                  <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-950 space-y-1">
                    <div className="font-bold">Shipped vs Requires app build:</div>
                    <p>
                      <b>• Shipped (Green):</b> Icon Android APK ke andar already compiled hai — aap isse yaha se <b>1-click ⚡ Instant Now</b> se turant live kar sakte ho (no Play Store update needed).
                    </p>
                    <p>
                      <b>• Requires app build (Yellow):</b> Aapne abhi naya icon upload/design kiya hai. Android OS internet se naya launcher icon download nahi karne deta — jab tak naya icon next APK/Play Store release me bundle na ho, phone usse switch nahi kar sakta.
                    </p>
                  </div>
                )}

                <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 gap-3">
                  {icons
                    .filter((ic) => ic.status === 'shipped')
                    .map((ic) => {
                      const isLive = ic.isDefault ? !activeOffer : activeOffer?.iconKey === ic.iconKey;
                      return (
                        <button
                          key={ic.id}
                          type="button"
                          disabled={!canPublish || instantSwitchingKey === ic.iconKey || isLive}
                          onClick={() => handleInstantSwitch(ic.iconKey, ic.labelEn)}
                          className={`p-3 rounded-xl border text-left space-y-2 transition-all ${
                            isLive
                              ? 'border-emerald-500 bg-emerald-50/70 ring-1 ring-emerald-400'
                              : 'border-slate-200 bg-white hover:border-blue-400 hover:bg-blue-50/40'
                          } disabled:opacity-75`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <IconMaskPreview src={resolvePreviewUrl(ic.previewPath)} label={ic.labelEn} size={40} />
                            <span
                              className={`text-[10px] font-bold px-2 py-0.5 rounded ${
                                isLive ? 'bg-emerald-600 text-white' : 'bg-blue-600 text-white'
                              }`}
                            >
                              {instantSwitchingKey === ic.iconKey
                                ? 'Switching...'
                                : isLive
                                ? 'ACTIVE'
                                : '⚡ Instant'}
                            </span>
                          </div>
                          <div>
                            <div className="text-xs font-bold text-slate-900 truncate">{ic.labelEn}</div>
                            <div className="text-[10px] font-mono text-slate-500 truncate">{ic.iconKey}</div>
                          </div>
                        </button>
                      );
                    })}
                </div>
              </div>
            </div>
          )}

          {/* ================= ICON LIBRARY TAB ================= */}
          {activeTab === 'library' && (
            <div className="space-y-4">
              <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
                    <input
                      type="text"
                      placeholder="Search icon key or name..."
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      className="pl-8 pr-3 py-1.5 text-xs border border-slate-200 rounded-lg w-52"
                    />
                  </div>
                  <select
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value)}
                    className="text-xs border border-slate-200 rounded-lg px-2.5 py-1.5"
                  >
                    <option value="all">All Statuses</option>
                    <option value="shipped">Shipped (Ready)</option>
                    <option value="requires_app_build">Requires app build</option>
                    <option value="unavailable">Unavailable</option>
                  </select>
                  <select
                    value={buildFilter}
                    onChange={(e) => setBuildFilter(e.target.value)}
                    className="text-xs border border-slate-200 rounded-lg px-2.5 py-1.5"
                  >
                    <option value="all">All Builds</option>
                    {knownBuilds.map((b) => (
                      <option key={b} value={String(b)}>
                        Build {b}
                      </option>
                    ))}
                  </select>
                  <select
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value as any)}
                    className="text-xs border border-slate-200 rounded-lg px-2.5 py-1.5"
                  >
                    <option value="default">Sort: Default first</option>
                    <option value="name">Sort: Name (A-Z)</option>
                    <option value="lastUsed">Sort: Last used</option>
                  </select>
                </div>

                <div className="flex items-center gap-2">
                  <div className="flex border border-slate-200 rounded-lg overflow-hidden">
                    <button
                      type="button"
                      onClick={() => setViewMode('grid')}
                      className={`p-1.5 ${viewMode === 'grid' ? 'bg-blue-600 text-white' : 'bg-white text-slate-600'}`}
                    >
                      <Grid className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setViewMode('list')}
                      className={`p-1.5 ${viewMode === 'list' ? 'bg-blue-600 text-white' : 'bg-white text-slate-600'}`}
                    >
                      <List className="w-4 h-4" />
                    </button>
                  </div>
                  {icons.filter((i) => i.status === 'requires_app_build').length > 0 && (
                    <button
                      type="button"
                      onClick={() =>
                        router.push(
                          toPortalHref('/admin/app-ui-studio/design-system/app-icons/builds', adminUser)
                        )
                      }
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500 text-white text-xs font-bold hover:bg-amber-600"
                    >
                      <Hammer className="w-3.5 h-3.5" /> Build App (
                      {icons.filter((i) => i.status === 'requires_app_build').length})
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setTab('studio')}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-gradient-to-r from-violet-600 to-blue-600 text-white text-xs font-bold hover:opacity-95"
                  >
                    <Wand2 className="w-3.5 h-3.5" /> Design Studio
                  </button>
                  <button
                    type="button"
                    disabled={!canEdit}
                    onClick={() => {
                      handleAutoFillUploadFields({ englishName: 'Festival Special Icon' });
                      setShowUploadModal(true);
                    }}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 disabled:opacity-50"
                  >
                    <Upload className="w-3.5 h-3.5" /> Upload Preview Asset
                  </button>
                </div>
              </div>

              {filteredIcons.length === 0 ? (
                <div className="p-10 bg-white border border-slate-200 rounded-xl text-center text-xs text-slate-500">
                  No icons match the current filter.
                </div>
              ) : viewMode === 'grid' ? (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                  {filteredIcons.map((ic) => (
                    <div key={ic.id} className="bg-white border border-slate-200 rounded-xl p-4 space-y-3 flex flex-col justify-between overflow-hidden">
                      <div className="space-y-3">
                        <div className="flex items-center justify-between gap-2">
                          <span
                            title={ic.iconKey}
                            className="font-mono text-[11px] font-bold text-slate-600 bg-slate-100 px-2 py-0.5 rounded truncate min-w-0"
                          >
                            {ic.iconKey}
                          </span>
                          <span
                            title={
                              ic.status === 'requires_app_build'
                                ? 'New artwork stored on VPS. Bundle into next APK release to switch live.'
                                : 'Bundled inside Android APK — ready for 1-click Instant Switch'
                            }
                            className={`text-[10px] font-bold px-2 py-0.5 rounded shrink-0 whitespace-nowrap ${
                              ic.status === 'shipped'
                                ? 'bg-emerald-100 text-emerald-700'
                                : ic.status === 'requires_app_build'
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-slate-100 text-slate-600'
                            }`}
                          >
                            {ic.status === 'shipped'
                              ? 'Shipped'
                              : ic.status === 'requires_app_build'
                              ? 'Needs App Build'
                              : 'Unavailable'}
                          </span>
                        </div>

                        {/* Round / Squircle / Square Masks */}
                        <div className="flex items-center justify-around py-2 bg-slate-50 rounded-xl border border-slate-100">
                          <div className="text-center space-y-1">
                            <IconMaskPreview src={resolvePreviewUrl(ic.previewPath)} label={ic.labelEn} mask="round" size={50} />
                            <div className="text-[9px] text-slate-500">Round</div>
                          </div>
                          <div className="text-center space-y-1">
                            <IconMaskPreview src={resolvePreviewUrl(ic.previewPath)} label={ic.labelEn} mask="squircle" size={50} />
                            <div className="text-[9px] text-slate-500">Squircle</div>
                          </div>
                          <div className="text-center space-y-1">
                            <IconMaskPreview src={resolvePreviewUrl(ic.previewPath)} label={ic.labelEn} mask="square" size={50} />
                            <div className="text-[9px] text-slate-500">Square</div>
                          </div>
                        </div>

                        <div>
                          <div className="text-sm font-bold text-slate-900 line-clamp-1">{ic.labelEn}</div>
                          {ic.labelHi && <div className="text-xs text-slate-500 line-clamp-1">{ic.labelHi}</div>}
                          <div className="text-[11px] text-slate-500 mt-1">
                            Builds: {(ic.supportedBuilds || []).length > 0 ? ic.supportedBuilds.join(', ') : 'None yet'}
                          </div>
                          <div className="text-[10px] text-slate-400">
                            Last used: {ic.lastUsedAt ? formatIst(ic.lastUsedAt) : 'Never'}
                          </div>
                          {ic.status === 'requires_app_build' && (
                            <div className="mt-2 p-2 rounded-lg bg-amber-50 border border-amber-200 text-[10px] text-amber-900 leading-snug">
                              <b>Requires app build:</b> Saved on VPS preview server; include in next Android APK build to enable Instant Switch.
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="space-y-1.5 pt-2 border-t border-slate-100">
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={!canEdit}
                            onClick={() => {
                              setEditingIcon(ic);
                              setEditLabelEn(ic.labelEn);
                              setEditLabelHi(ic.labelHi || '');
                              setEditDesc(ic.description || '');
                            }}
                            className="flex-1 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold hover:bg-slate-50 disabled:opacity-50"
                          >
                            Edit Labels
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setStudioInitialSpec(
                                ic.designSpec || {
                                  iconKey: ic.isDefault ? `${ic.iconKey}_variant` : ic.iconKey,
                                  labelEn: ic.labelEn,
                                  labelHi: ic.labelHi || '',
                                }
                              );
                              setTab('studio');
                            }}
                            className="py-1.5 px-2.5 rounded-lg border border-blue-200 bg-blue-50 text-blue-700 text-xs font-semibold hover:bg-blue-100"
                            title="Customize in Icon Design Studio"
                          >
                            Design
                          </button>
                          <button
                            type="button"
                            disabled={!canEdit || ic.isDefault || ic.status !== 'shipped'}
                            title={
                              ic.isDefault
                                ? 'Default icon is permanently available without scheduling'
                                : ic.status !== 'shipped'
                                ? 'Requires a compatible Android app build before scheduling'
                                : 'Schedule offer'
                            }
                            onClick={() => {
                              setOfferForm((p) => ({
                                ...p,
                                iconKey: ic.iconKey,
                                labelEn: ic.labelEn,
                                labelHi: ic.labelHi || '',
                              }));
                              setTab('schedules');
                            }}
                            className="flex-1 py-1.5 rounded-lg bg-slate-800 text-white text-xs font-semibold hover:bg-slate-900 disabled:opacity-40"
                          >
                            Schedule
                          </button>
                        </div>

                        {ic.status === 'shipped' && (
                          <button
                            type="button"
                            disabled={!canPublish || instantSwitchingKey === ic.iconKey}
                            onClick={() => handleInstantSwitch(ic.iconKey, ic.labelEn)}
                            className={`w-full py-1.5 rounded-lg text-xs font-bold flex items-center justify-center gap-1 transition-colors ${
                              (ic.isDefault ? !activeOffer : activeOffer?.iconKey === ic.iconKey)
                                ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                                : 'bg-blue-600 text-white hover:bg-blue-700'
                            } disabled:opacity-50`}
                          >
                            <Zap className="w-3.5 h-3.5" />
                            {instantSwitchingKey === ic.iconKey
                              ? 'Switching Live...'
                              : (ic.isDefault ? !activeOffer : activeOffer?.iconKey === ic.iconKey)
                              ? 'Currently Active Live'
                              : ic.isDefault
                              ? 'Instant Revert to Default'
                              : 'Instant Switch Now'}
                          </button>
                        )}

                        {ic.status === 'requires_app_build' && (
                          <button
                            type="button"
                            onClick={() =>
                              router.push(
                                toPortalHref(
                                  `/admin/app-ui-studio/design-system/app-icons/builds?icon=${encodeURIComponent(
                                    ic.iconKey
                                  )}`,
                                  adminUser
                                )
                              )
                            }
                            className="w-full py-1.5 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 bg-amber-500 text-white hover:bg-amber-600 transition-colors"
                          >
                            <Hammer className="w-3.5 h-3.5" /> Build App (Bundle &amp; Track Live)
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
                  <table className="w-full text-xs text-left">
                    <thead className="bg-slate-50 text-slate-500 uppercase text-[10px]">
                      <tr>
                        <th className="p-3">Icon</th>
                        <th className="p-3">ID</th>
                        <th className="p-3">Name (EN / HI)</th>
                        <th className="p-3">Builds</th>
                        <th className="p-3">Status</th>
                        <th className="p-3">Last Use</th>
                        <th className="p-3 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredIcons.map((ic) => (
                        <tr key={ic.id}>
                          <td className="p-3">
                            <IconMaskPreview src={resolvePreviewUrl(ic.previewPath)} label={ic.labelEn} size={36} />
                          </td>
                          <td className="p-3 font-mono font-bold">{ic.iconKey}</td>
                          <td className="p-3">
                            <div className="font-bold text-slate-900">{ic.labelEn}</div>
                            <div className="text-slate-500">{ic.labelHi}</div>
                          </td>
                          <td className="p-3">{(ic.supportedBuilds || []).join(', ') || '—'}</td>
                          <td className="p-3">{ic.status}</td>
                          <td className="p-3">{ic.lastUsedAt ? formatIst(ic.lastUsedAt) : 'Never'}</td>
                          <td className="p-3 text-right">
                            <button
                              type="button"
                              disabled={!canEdit}
                              onClick={() => {
                                setEditingIcon(ic);
                                setEditLabelEn(ic.labelEn);
                                setEditLabelHi(ic.labelHi || '');
                                setEditDesc(ic.description || '');
                              }}
                              className="text-blue-600 font-semibold hover:underline"
                            >
                              Edit
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* ================= ICON DESIGN STUDIO TAB ================= */}
          {activeTab === 'studio' && (
            <IconDesignStudio
              existingIcons={icons}
              initialSpec={studioInitialSpec}
              canEdit={canEdit}
              onSaved={loadAll}
            />
          )}

          {/* ================= SCHEDULES TAB ================= */}
          {activeTab === 'schedules' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
              {/* Offer Draft Form */}
              <form
                onSubmit={handleSaveOfferDraft}
                className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-4 space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-sm font-bold text-slate-900">
                    {editingOfferId ? 'Edit Offer Draft' : 'Create Scheduled Offer Draft'}
                  </h2>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        handleAutoFillOfferSchedule();
                        toast.success('Auto-filled schedule dates, builds & bilingual labels!');
                      }}
                      className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-violet-50 text-violet-700 border border-violet-200 text-[11px] font-bold hover:bg-violet-100"
                    >
                      <Wand2 className="w-3 h-3" /> Auto-Fill
                    </button>
                    {editingOfferId && (
                      <button
                        type="button"
                        onClick={() => {
                          setEditingOfferId(null);
                          setEditingOfferRev(undefined);
                        }}
                        className="text-xs text-slate-500 underline"
                      >
                        Cancel Edit
                      </button>
                    )}
                  </div>
                </div>

                <div>
                  <label className="text-xs font-semibold text-slate-600">Internal Name</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Diwali Festival 2026"
                    value={offerForm.internalName}
                    onChange={(e) => setOfferForm((p) => ({ ...p, internalName: e.target.value }))}
                    className="w-full text-xs border border-slate-200 rounded-lg px-2.5 py-2 mt-1"
                  />
                </div>

                <div>
                  <label className="text-xs font-semibold text-slate-600">Eligible Shipped Icon</label>
                  <select
                    value={offerForm.iconKey}
                    onChange={(e) => {
                      const chosen = icons.find((i) => i.iconKey === e.target.value);
                      setOfferForm((p) => ({
                        ...p,
                        iconKey: e.target.value,
                        labelEn: chosen?.labelEn || p.labelEn,
                        labelHi: chosen?.labelHi || p.labelHi,
                      }));
                    }}
                    className="w-full text-xs border border-slate-200 rounded-lg px-2.5 py-2 mt-1"
                  >
                    {icons
                      .filter((i) => !i.isDefault && i.status === 'shipped')
                      .map((i) => (
                        <option key={i.iconKey} value={i.iconKey}>
                          {i.labelEn} ({i.iconKey})
                        </option>
                      ))}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-xs font-semibold text-slate-600">Display Text (English)</label>
                    <input
                      type="text"
                      required
                      value={offerForm.labelEn}
                      onChange={(e) => setOfferForm((p) => ({ ...p, labelEn: e.target.value }))}
                      className="w-full text-xs border border-slate-200 rounded-lg px-2.5 py-2 mt-1"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-slate-600">Display Text (Hindi)</label>
                    <input
                      type="text"
                      value={offerForm.labelHi}
                      onChange={(e) => setOfferForm((p) => ({ ...p, labelHi: e.target.value }))}
                      className="w-full text-xs border border-slate-200 rounded-lg px-2.5 py-2 mt-1"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-xs font-semibold text-slate-600">Min Android Build</label>
                    <input
                      type="number"
                      min={1}
                      required
                      value={offerForm.minBuild}
                      onChange={(e) => setOfferForm((p) => ({ ...p, minBuild: Number(e.target.value) }))}
                      className="w-full text-xs border border-slate-200 rounded-lg px-2.5 py-2 mt-1"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-slate-600">Max Android Build</label>
                    <input
                      type="number"
                      min={1}
                      required
                      value={offerForm.maxBuild}
                      onChange={(e) => setOfferForm((p) => ({ ...p, maxBuild: Number(e.target.value) }))}
                      className="w-full text-xs border border-slate-200 rounded-lg px-2.5 py-2 mt-1"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-2">
                  <div>
                    <label className="text-xs font-semibold text-slate-600">
                      Start Time (Asia/Kolkata • stored in UTC)
                    </label>
                    <input
                      type="datetime-local"
                      required
                      value={offerForm.startIst}
                      onChange={(e) => setOfferForm((p) => ({ ...p, startIst: e.target.value }))}
                      className="w-full text-xs border border-slate-200 rounded-lg px-2.5 py-2 mt-1"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-slate-600">
                      End Time (Optional, Asia/Kolkata • exclusive)
                    </label>
                    <input
                      type="datetime-local"
                      value={offerForm.endIst}
                      onChange={(e) => setOfferForm((p) => ({ ...p, endIst: e.target.value }))}
                      className="w-full text-xs border border-slate-200 rounded-lg px-2.5 py-2 mt-1"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={!canEdit || savingOffer}
                  className="w-full py-2.5 rounded-lg bg-slate-900 text-white text-xs font-bold hover:bg-slate-800 disabled:opacity-50"
                >
                  {savingOffer ? 'Saving...' : editingOfferId ? 'Save Draft Changes' : 'Save Draft (No Live Impact)'}
                </button>
              </form>

              {/* Timeline & Simulator */}
              <div className="lg:col-span-7 space-y-4">
                <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
                  <h3 className="text-sm font-bold text-slate-900">Simulate Eligibility (Build, Date & Locale)</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-2 items-end">
                    <div>
                      <label className="text-[10px] font-bold text-slate-500">Build</label>
                      <input
                        type="number"
                        value={simBuild}
                        onChange={(e) => setSimBuild(Number(e.target.value))}
                        className="w-full text-xs border border-slate-200 rounded-lg px-2 py-1.5"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] font-bold text-slate-500">Locale</label>
                      <select
                        value={simLocale}
                        onChange={(e) => setSimLocale(e.target.value as any)}
                        className="w-full text-xs border border-slate-200 rounded-lg px-2 py-1.5"
                      >
                        <option value="en">en</option>
                        <option value="hi">hi</option>
                      </select>
                    </div>
                    <div>
                      <label className="text-[10px] font-bold text-slate-500">Date (IST)</label>
                      <input
                        type="datetime-local"
                        value={simDateIst}
                        onChange={(e) => setSimDateIst(e.target.value)}
                        className="w-full text-xs border border-slate-200 rounded-lg px-2 py-1.5"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={runPreviewSimulation}
                      className="py-1.5 px-3 rounded-lg bg-blue-600 text-white text-xs font-bold hover:bg-blue-700"
                    >
                      Check Decision
                    </button>
                  </div>
                  {simResult && (
                    <pre className="text-[11px] bg-slate-900 text-emerald-300 p-3 rounded-lg overflow-x-auto">
                      {JSON.stringify(simResult, null, 2)}
                    </pre>
                  )}
                </div>

                <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
                  <h3 className="text-sm font-bold text-slate-900">Offer Timeline ({offers.length})</h3>
                  {offers.length === 0 ? (
                    <div className="p-6 text-center text-xs text-slate-500 bg-slate-50 rounded-lg">
                      No offers created yet.
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      {offers.map((o) => (
                        <div key={o.id} className="p-3 border border-slate-200 rounded-xl space-y-2">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <span className="text-xs font-extrabold text-slate-900">{o.internalName}</span>
                              <span
                                className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded ${
                                  o.status === 'active'
                                    ? 'bg-emerald-100 text-emerald-700'
                                    : o.status === 'scheduled'
                                    ? 'bg-blue-100 text-blue-700'
                                    : o.status === 'paused'
                                    ? 'bg-amber-100 text-amber-800'
                                    : o.status === 'draft'
                                    ? 'bg-slate-100 text-slate-700'
                                    : 'bg-red-100 text-red-700'
                                }`}
                              >
                                {o.status}
                              </span>
                            </div>
                            <span className="text-[10px] font-mono text-slate-500">
                              {o.iconKey} • Builds {o.minBuild}-{o.maxBuild} • Rev {o.revision}
                            </span>
                          </div>
                          <div className="text-xs text-slate-600">
                            {o.labelEn} {o.labelHi ? `• ${o.labelHi}` : ''}
                          </div>
                          <div className="text-[11px] text-slate-500 flex items-center gap-1">
                            <Clock className="w-3 h-3" /> {formatIst(o.startAt)} → {formatIst(o.endAt)}
                          </div>
                          <div className="flex flex-wrap gap-2 pt-1">
                            {o.status === 'draft' && canEdit && (
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingOfferId(o.id);
                                  setEditingOfferRev(o.revision);
                                  setOfferForm({
                                    internalName: o.internalName,
                                    iconKey: o.iconKey,
                                    labelEn: o.labelEn,
                                    labelHi: o.labelHi || '',
                                    minBuild: o.minBuild,
                                    maxBuild: o.maxBuild,
                                    startIst: toIstInputValue(o.startAt),
                                    endIst: toIstInputValue(o.endAt),
                                  });
                                }}
                                className="px-2.5 py-1 rounded border border-slate-200 text-xs font-semibold"
                              >
                                Edit Draft
                              </button>
                            )}
                            {o.status === 'draft' && canPublish && (
                              <button
                                type="button"
                                onClick={() => setConfirmPublishOffer(o)}
                                className="px-2.5 py-1 rounded bg-emerald-600 text-white text-xs font-semibold"
                              >
                                Publish
                              </button>
                            )}
                            {(o.status === 'active' || o.status === 'scheduled') && canPublish && (
                              <button
                                type="button"
                                onClick={() => handleOfferAction(o.id, 'pause')}
                                className="px-2.5 py-1 rounded bg-amber-100 text-amber-800 text-xs font-semibold"
                              >
                                Pause
                              </button>
                            )}
                            {o.status === 'paused' && canPublish && (
                              <button
                                type="button"
                                onClick={() => handleOfferAction(o.id, 'resume')}
                                className="px-2.5 py-1 rounded bg-blue-600 text-white text-xs font-semibold"
                              >
                                Resume
                              </button>
                            )}
                            {o.status !== 'cancelled' && o.status !== 'expired' && canPublish && (
                              <button
                                type="button"
                                onClick={() => handleOfferAction(o.id, 'cancel')}
                                className="px-2.5 py-1 rounded bg-red-50 text-red-700 text-xs font-semibold"
                              >
                                Cancel
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* ================= HISTORY TAB ================= */}
          {activeTab === 'history' && (
            <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
              <h2 className="text-sm font-bold text-slate-900">Immutable Audit Log & Rollback ({history.total})</h2>
              <div className="space-y-2">
                {history.items.map((h: any) => (
                  <div key={h.id} className="p-3 border border-slate-200 rounded-xl flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="space-y-0.5">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-slate-900">{h.action}</span>
                        <span className="text-[10px] font-mono bg-slate-100 px-1.5 py-0.5 rounded">
                          v{h.revision}
                        </span>
                        <span className="text-[10px] text-slate-400">{formatIst(h.createdAt)}</span>
                      </div>
                      <div className="text-slate-600">{h.reason}</div>
                      <div className="text-[10px] text-slate-400">
                        Actor: {h.actorName} ({h.actorRole}) • Target: {h.targetId}
                      </div>
                    </div>
                    {canPublish && h.after && (
                      <button
                        type="button"
                        onClick={() => handleRollback(h.revision)}
                        className="flex items-center gap-1 px-3 py-1.5 rounded-lg border border-amber-300 bg-amber-50 text-amber-800 text-xs font-bold hover:bg-amber-100"
                      >
                        <RotateCcw className="w-3.5 h-3.5" /> Restore v{h.revision}
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ================= SETTINGS TAB ================= */}
          {activeTab === 'settings' && (
            <div className="bg-white border border-slate-200 rounded-xl p-5 max-w-2xl space-y-4">
              <div>
                <h2 className="text-sm font-bold text-slate-900">Global Icon Delivery Settings</h2>
                <p className="text-xs text-slate-500">
                  Pausing or changing refresh interval never forcibly changes any student&apos;s already selected home-screen icon.
                </p>
              </div>

              <label className="flex items-center justify-between p-3 border border-slate-200 rounded-xl cursor-pointer">
                <div>
                  <div className="text-xs font-bold text-slate-900">Master Pause Switch</div>
                  <div className="text-[11px] text-slate-500">
                    Immediately hides optional festival offers from future student refreshes (returns null offer).
                  </div>
                </div>
                <input
                  type="checkbox"
                  disabled={!canPublish}
                  checked={settingsPaused}
                  onChange={(e) => {
                    setSettingsPaused(e.target.checked);
                    setSettingsDirty(true);
                  }}
                />
              </label>

              <div>
                <label className="text-xs font-bold text-slate-700">
                  Client Refresh Interval (seconds, minimum 900s = 15 minutes)
                </label>
                <input
                  type="number"
                  min={900}
                  disabled={!canPublish}
                  value={settingsInterval}
                  onChange={(e) => {
                    setSettingsInterval(Number(e.target.value));
                    setSettingsDirty(true);
                  }}
                  className="w-full text-xs border border-slate-200 rounded-lg px-3 py-2 mt-1"
                />
              </div>

              <div className="flex items-center justify-between pt-2">
                <span className="text-[11px] text-slate-500">
                  Config Revision: v{settings.revision} {settingsDirty ? '• Unsaved changes' : ''}
                </span>
                <button
                  type="button"
                  disabled={!canPublish || savingSettings}
                  onClick={handleSaveSettings}
                  className="px-4 py-2 rounded-lg bg-blue-600 text-white text-xs font-bold hover:bg-blue-700 disabled:opacity-50"
                >
                  {savingSettings ? 'Saving...' : 'Save Settings'}
                </button>
              </div>
            </div>
          )}
        </>
      )}

      {/* Upload Preview Asset Modal (Zero-Tech Auto-Generation) */}
      {showUploadModal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form onSubmit={handleUploadPreview} className="bg-white rounded-2xl max-w-md w-full p-5 space-y-3 shadow-xl">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-slate-900">Upload Preview Artwork</h3>
              <button
                type="button"
                onClick={() => {
                  const pick = AUTO_OCCASION_TEMPLATES[Math.floor(Math.random() * AUTO_OCCASION_TEMPLATES.length)];
                  handleAutoFillUploadFields({ englishName: pick.spec.labelEn || pick.name });
                }}
                className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-violet-50 text-violet-700 border border-violet-200 text-[11px] font-bold hover:bg-violet-100"
              >
                <Wand2 className="w-3 h-3" /> Auto-Generate
              </button>
            </div>
            <p className="text-xs text-slate-500">
              Just pick an image file or theme — technical IDs, Hindi name, and metadata auto-generate automatically. (Marked <b>Requires app build</b> until shipped in Android.)
            </p>

            {/* One-Click Theme Auto-Fill Chips */}
            <div className="flex flex-wrap gap-1.5">
              {AUTO_OCCASION_TEMPLATES.slice(0, 6).map((tpl) => (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => handleAutoFillUploadFields({ englishName: tpl.spec.labelEn || tpl.name })}
                  className="px-2 py-0.5 rounded-md bg-slate-100 hover:bg-blue-50 hover:text-blue-700 text-[11px] font-semibold text-slate-700"
                >
                  {tpl.name}
                </button>
              ))}
            </div>

            <div>
              <label className="text-[11px] font-semibold text-slate-600">
                1. Choose Image (PNG / WebP / SVG — auto-names everything)
              </label>
              <input
                type="file"
                accept="image/png,image/webp,image/svg+xml"
                required
                onChange={(e) => {
                  const file = e.target.files?.[0] || null;
                  setUploadFile(file);
                  if (file && uploadAutoSync) {
                    handleAutoFillUploadFields({ fileName: file.name, englishName: '' });
                  }
                }}
                className="w-full text-xs mt-1 border border-slate-200 rounded-lg p-2 bg-slate-50"
              />
            </div>

            <div>
              <label className="text-[11px] font-semibold text-slate-600">
                2. Display Name (Optional — auto-filled)
              </label>
              <input
                type="text"
                placeholder="Auto-generated from file or theme"
                value={uploadLabelEn}
                onChange={(e) => {
                  const val = e.target.value;
                  setUploadLabelEn(val);
                  if (uploadAutoSync) {
                    const meta = autoGenerateIconMetadata({
                      fileName: uploadFile?.name,
                      englishName: val,
                      existingKeys: existingIconKeys,
                    });
                    setUploadKey(meta.iconKey);
                    setUploadLabelHi(meta.labelHi);
                  }
                }}
                className="w-full text-xs border border-slate-200 rounded-lg px-3 py-2 mt-1"
              />
            </div>

            {/* Auto-Generated Technical Fields Summary */}
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-2.5 space-y-2">
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-slate-600">
                  Auto Technical Key: <code className="font-mono font-bold text-blue-700">{uploadKey || 'auto_key'}</code>
                  <br />
                  Auto Hindi: <b>{uploadLabelHi || 'कस्टम आइकन'}</b>
                </span>
                <button
                  type="button"
                  onClick={() => setShowUploadTech((v) => !v)}
                  className="text-blue-600 font-semibold hover:underline shrink-0"
                >
                  {showUploadTech ? 'Hide tech' : 'Customize'}
                </button>
              </div>
              {showUploadTech && (
                <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-200">
                  <input
                    type="text"
                    placeholder="Icon Key"
                    value={uploadKey}
                    onChange={(e) => {
                      setUploadAutoSync(false);
                      setUploadKey(e.target.value);
                    }}
                    className="w-full text-xs font-mono border border-slate-200 rounded-lg px-2.5 py-1.5 bg-white"
                  />
                  <input
                    type="text"
                    placeholder="Hindi Name"
                    value={uploadLabelHi}
                    onChange={(e) => {
                      setUploadAutoSync(false);
                      setUploadLabelHi(e.target.value);
                    }}
                    className="w-full text-xs border border-slate-200 rounded-lg px-2.5 py-1.5 bg-white"
                  />
                </div>
              )}
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => {
                  setShowUploadModal(false);
                  setShowUploadTech(false);
                }}
                className="px-3 py-1.5 text-xs border rounded-lg"
              >
                Cancel
              </button>
              <button type="submit" disabled={uploading} className="px-4 py-1.5 text-xs bg-blue-600 text-white font-bold rounded-lg">
                {uploading ? 'Uploading...' : 'Auto-Upload Preview'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Edit Safe Display Metadata Modal */}
      {editingIcon && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form onSubmit={handleSaveMetadata} className="bg-white rounded-2xl max-w-md w-full p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-slate-900">Edit Display Metadata ({editingIcon.iconKey})</h3>
              <button
                type="button"
                onClick={() => {
                  const meta = autoGenerateIconMetadata({
                    englishName: editLabelEn || editingIcon.iconKey,
                    preserveUniqueCheck: false,
                  });
                  setEditLabelHi(meta.labelHi);
                  if (!editDesc.trim()) setEditDesc(meta.description);
                }}
                className="flex items-center gap-1 px-2 py-1 rounded-lg bg-violet-50 text-violet-700 border border-violet-200 text-[11px] font-bold hover:bg-violet-100"
              >
                <Sparkles className="w-3 h-3" /> Auto-Translate Hindi
              </button>
            </div>
            <p className="text-[11px] text-slate-500">
              Native Android component/alias names are locked in the APK and cannot be edited here.
            </p>
            <input
              type="text"
              required
              value={editLabelEn}
              onChange={(e) => setEditLabelEn(e.target.value)}
              placeholder="English Label"
              className="w-full text-xs border border-slate-200 rounded-lg px-3 py-2"
            />
            <input
              type="text"
              value={editLabelHi}
              onChange={(e) => setEditLabelHi(e.target.value)}
              placeholder="Hindi Label"
              className="w-full text-xs border border-slate-200 rounded-lg px-3 py-2"
            />
            <textarea
              rows={2}
              value={editDesc}
              onChange={(e) => setEditDesc(e.target.value)}
              placeholder="Description"
              className="w-full text-xs border border-slate-200 rounded-lg px-3 py-2"
            />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setEditingIcon(null)} className="px-3 py-1.5 text-xs border rounded-lg">
                Cancel
              </button>
              <button type="submit" className="px-3 py-1.5 text-xs bg-blue-600 text-white font-bold rounded-lg">
                Save Metadata
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Publish Confirmation Modal */}
      {confirmPublishOffer && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-5 space-y-3">
            <h3 className="text-sm font-bold text-slate-900">Confirm Offer Publish</h3>
            <p className="text-xs text-slate-600">
              Make <b>{confirmPublishOffer.labelEn}</b> ({confirmPublishOffer.iconKey}) available as an optional choice to Android builds{' '}
              <b>{confirmPublishOffer.minBuild}–{confirmPublishOffer.maxBuild}</b> from{' '}
              <b>{formatIst(confirmPublishOffer.startAt)}</b> to <b>{formatIst(confirmPublishOffer.endAt)}</b>?
            </p>
            <p className="text-[11px] text-slate-500 bg-slate-50 p-2 rounded">
              Students must still explicitly choose and confirm the icon in App Settings.
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setConfirmPublishOffer(null)} className="px-3 py-1.5 text-xs border rounded-lg">
                Cancel
              </button>
              <button
                type="button"
                onClick={() => handleOfferAction(confirmPublishOffer.id, 'publish', 'Confirmed publish')}
                className="px-3 py-1.5 text-xs bg-emerald-600 text-white font-bold rounded-lg"
              >
                Confirm Publish
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
