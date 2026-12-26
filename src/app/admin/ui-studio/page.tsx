'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  Activity,
  Compass,
  Eye,
  Image as ImageIcon,
  LayoutTemplate,
  Loader2,
  Palette,
  Rocket,
  ShieldCheck,
  Sliders,
  Smartphone,
  TrendingUp,
} from 'lucide-react';
import { toast } from 'sonner';
import { ApiService } from '@/lib/api-service';
import { StudioBundle, StudioLiveState, StudioTabId } from './types';
import { ScreenManagerModule, VisualEditorModule } from './VisualEditorModule';
import { ContentMediaModule, DataRulesModule, DesignSystemModule, NavigationModule } from './StudioConfigModules';
import { InsightsModule, OverviewModule, PreviewQaModule, ReleasesModule, TeamSettingsModule } from './StudioOpsModules';

const STUDIO_NAV_GROUPS: Array<{
  title: string;
  items: Array<{ id: StudioTabId; label: string; icon: any }>;
}> = [
  {
    title: 'Workspace',
    items: [
      { id: 'overview', label: 'Overview', icon: Activity },
      { id: 'editor', label: 'Visual Editor', icon: LayoutTemplate },
      { id: 'screens', label: 'Screen Manager', icon: Smartphone },
    ],
  },
  {
    title: 'Design & Content',
    items: [
      { id: 'design-system', label: 'Design System', icon: Palette },
      { id: 'navigation', label: 'Navigation', icon: Compass },
      { id: 'content', label: 'Content & Media', icon: ImageIcon },
      { id: 'rules', label: 'Data & Rules', icon: Sliders },
    ],
  },
  {
    title: 'Publish & Monitor',
    items: [
      { id: 'qa', label: 'Preview & QA', icon: Eye },
      { id: 'releases', label: 'Releases', icon: Rocket },
      { id: 'insights', label: 'Insights', icon: TrendingUp },
      { id: 'team', label: 'Team & Settings', icon: ShieldCheck },
    ],
  },
];

export default function AppUiStudioPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const rawTab = (searchParams.get('tab') as StudioTabId) || 'overview';
  const activeTab: StudioTabId = STUDIO_NAV_GROUPS.some((g) => g.items.some((i) => i.id === rawTab))
    ? rawTab
    : 'overview';

  const [env, setEnv] = useState<'production' | 'staging' | 'development'>('production');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [publishing, setPublishing] = useState(false);

  const [overview, setOverview] = useState<any>(null);
  const [drafts, setDrafts] = useState<any[]>([]);
  const [releases, setReleases] = useState<any[]>([]);
  const [activeDraft, setActiveDraft] = useState<any>(null);
  const [bundle, setBundle] = useState<StudioBundle | null>(null);
  const [liveBundle, setLiveBundle] = useState<StudioBundle | null>(null);

  const [undoStack, setUndoStack] = useState<StudioBundle[]>([]);
  const [redoStack, setRedoStack] = useState<StudioBundle[]>([]);
  const [dirty, setDirty] = useState(false);

  const [selectedScreenId, setSelectedScreenId] = useState('home');
  const [selectedBlockId, setSelectedBlockId] = useState<string | null>(null);
  const [selectedCardKey, setSelectedCardKey] = useState<string | null>(null);
  const [liveState, setLiveState] = useState<StudioLiveState | null>(null);
  const [validationIssues, setValidationIssues] = useState<any[]>([]);
  const [checklist, setChecklist] = useState<Record<string, boolean>>({});
  const [dataSources, setDataSources] = useState<any[]>([]);
  const [insights, setInsights] = useState<any>(null);
  const [teamMembers, setTeamMembers] = useState<any[]>([]);
  const [auditLogs, setAuditLogs] = useState<any[]>([]);
  const [previewLink, setPreviewLink] = useState<{ token: string; expiresAt: number } | null>(null);

  const setTab = (tab: StudioTabId) => {
    router.replace(`?tab=${tab}`);
  };

  const refreshLiveStateOnly = useCallback(async () => {
    try {
      const liveRes = await ApiService.get('/admin/ui-studio/live-state');
      if (liveRes?.success && liveRes.data) setLiveState(liveRes.data);
    } catch {}
  }, []);

  const loadWorkspace = useCallback(async () => {
    setLoading(true);
    try {
      const [ovRes, drRes, relRes, chkRes, dsRes, insRes, tmRes, audRes, liveRes] = await Promise.all([
        ApiService.get(`/admin/ui-studio/overview?env=${env}`),
        ApiService.get(`/admin/ui-studio/drafts?env=${env}`),
        ApiService.get(`/admin/ui-studio/releases?env=${env}`),
        ApiService.get('/admin/ui-studio/checklist'),
        ApiService.get('/admin/ui-studio/data-sources'),
        ApiService.get('/admin/ui-studio/insights?days=7'),
        ApiService.get('/admin/ui-studio/team'),
        ApiService.get('/admin/ui-studio/audit?limit=50'),
        ApiService.get('/admin/ui-studio/live-state'),
      ]);

      if (ovRes?.success) setOverview(ovRes);
      const draftList = Array.isArray(drRes?.data) ? drRes.data : [];
      setDrafts(draftList);
      setReleases(Array.isArray(relRes?.data) ? relRes.data : []);
      if (chkRes?.success && chkRes.data) setChecklist(chkRes.data);
      if (dsRes?.success && Array.isArray(dsRes.data)) setDataSources(dsRes.data);
      if (insRes?.success) setInsights(insRes.data);
      if (tmRes?.success && Array.isArray(tmRes.data)) setTeamMembers(tmRes.data);
      if (audRes?.success && Array.isArray(audRes.data)) setAuditLogs(audRes.data);
      if (liveRes?.success && liveRes.data) setLiveState(liveRes.data);

      const liveRelBundle = ovRes?.activeRelease?.bundle_json || null;
      setLiveBundle(liveRelBundle);

      const openDraft =
        draftList.find((d: any) => d.status === 'draft' || d.status === 'in_review' || d.status === 'approved') ||
        null;
      setActiveDraft(openDraft);
      const initialBundle = openDraft?.bundle_json || liveRelBundle;
      if (initialBundle) {
        setBundle(initialBundle);
        setUndoStack([]);
        setRedoStack([]);
        setDirty(false);
        const valRes = await ApiService.post('/admin/ui-studio/validate', { bundle: initialBundle });
        if (valRes?.success) setValidationIssues(valRes.issues || []);
      }
    } catch (e: any) {
      toast.error(e?.message || 'Failed to load App UI Studio');
    } finally {
      setLoading(false);
    }
  }, [env]);

  useEffect(() => {
    loadWorkspace();
  }, [loadWorkspace]);

  const studioRole = overview?.myStudioRole?.studioRole || 'owner';
  const canEdit = studioRole !== 'analyst';
  const canReview = studioRole === 'owner' || studioRole === 'publisher' || studioRole === 'reviewer';
  const canPublish = studioRole === 'owner' || studioRole === 'publisher';
  const isOwner = studioRole === 'owner';

  const handleChangeBundle = (next: StudioBundle) => {
    if (!bundle) return;
    setUndoStack((prev) => [...prev.slice(-24), bundle]);
    setRedoStack([]);
    setBundle(next);
    setDirty(true);
  };

  const handleUndo = () => {
    if (undoStack.length === 0 || !bundle) return;
    const prev = undoStack[undoStack.length - 1];
    setUndoStack((s) => s.slice(0, -1));
    setRedoStack((r) => [...r, bundle]);
    setBundle(prev);
    setDirty(true);
  };

  const handleRedo = () => {
    if (redoStack.length === 0 || !bundle) return;
    const next = redoStack[redoStack.length - 1];
    setRedoStack((r) => r.slice(0, -1));
    setUndoStack((s) => [...s, bundle]);
    setBundle(next);
    setDirty(true);
  };

  const ensureDraftAndSave = async (
    targetBundle: StudioBundle,
    opts?: { skipReload?: boolean }
  ): Promise<any | null> => {
    setSaving(true);
    try {
      let savedDraft: any = null;
      if (activeDraft?.id) {
        const res = await ApiService.put(`/admin/ui-studio/drafts/${activeDraft.id}`, {
          bundle: targetBundle,
          expectedRevision: activeDraft.revision,
        });
        if (!res?.success) {
          toast.error(res?.message || 'Failed to save draft');
          return null;
        }
        savedDraft = res.data;
      } else {
        const res = await ApiService.post('/admin/ui-studio/drafts', {
          env,
          name: `Studio Draft (${new Date().toLocaleDateString()})`,
          bundle: targetBundle,
        });
        if (!res?.success) {
          toast.error(res?.message || 'Failed to create draft');
          return null;
        }
        savedDraft = res.data;
      }
      setActiveDraft(savedDraft);
      setDirty(false);
      if (!opts?.skipReload) {
        toast.success(`Draft saved (rev ${savedDraft.revision})`);
        const [valRes, drRes] = await Promise.all([
          ApiService.post('/admin/ui-studio/validate', { bundle: targetBundle }),
          ApiService.get(`/admin/ui-studio/drafts?env=${env}`),
        ]);
        if (valRes?.success) setValidationIssues(valRes.issues || []);
        if (Array.isArray(drRes?.data)) setDrafts(drRes.data);
      }
      return savedDraft;
    } finally {
      setSaving(false);
    }
  };

  const handleSubmitReview = async () => {
    if (!bundle) return;
    const saved = await ensureDraftAndSave(bundle);
    if (!saved) return;
    const res = await ApiService.post(`/admin/ui-studio/drafts/${saved.id}/submit-review`, {});
    if (res?.success) {
      toast.success('Submitted draft for review!');
      await loadWorkspace();
    } else {
      toast.error(res?.message || 'Submit failed');
    }
  };

  const handleCreateDraft = async () => {
    const res = await ApiService.post('/admin/ui-studio/drafts', {
      env,
      name: `Studio Draft ${new Date().toLocaleTimeString()}`,
    });
    if (res?.success) {
      toast.success('Created new draft');
      await loadWorkspace();
    } else {
      toast.error(res?.message || 'Failed to create draft');
    }
  };

  const handleToggleCheck = async (key: string) => {
    const next = { ...checklist, [key]: !checklist[key] };
    setChecklist(next);
    const res = await ApiService.put('/admin/ui-studio/checklist', { checks: next });
    if (!res?.success) toast.error(res?.message || 'Failed to save checklist');
  };

  const handleRunValidation = async () => {
    if (!bundle) return;
    const res = await ApiService.post('/admin/ui-studio/validate', { bundle });
    if (res?.success) {
      setValidationIssues(res.issues || []);
      toast.success(res.valid ? 'QA Passed!' : `Found ${(res.issues || []).length} issue(s)`);
    }
  };

  const handleCreatePreviewLink = async () => {
    if (!bundle) return;
    const res = await ApiService.post('/admin/ui-studio/preview-link', { bundle, env });
    if (res?.success) {
      setPreviewLink({ token: res.token, expiresAt: res.expiresAt });
      toast.success('Expiring preview link generated');
    }
  };

  const handlePublish = async (
    opts: { releaseNotes: string; rolloutPercent: number; minAppBuild: number; scheduledAt?: string },
    draftId?: string
  ) => {
    if (!bundle) return;
    setPublishing(true);
    try {
      const res = await ApiService.post('/admin/ui-studio/releases/publish', {
        env,
        ...(draftId ? { draftId } : { bundle }),
        ...opts,
      });
      if (res?.success) {
        toast.success(`Published UI Studio v${res.data?.version} to ${env}!`);
        setLiveBundle(bundle);
        // Fast selective refresh instead of reloading all 9 admin APIs + full spinner
        const [ovRes, relRes] = await Promise.all([
          ApiService.get(`/admin/ui-studio/overview?env=${env}`),
          ApiService.get(`/admin/ui-studio/releases?env=${env}`),
        ]);
        if (ovRes?.success) setOverview(ovRes);
        if (Array.isArray(relRes?.data)) setReleases(relRes.data);
      } else {
        toast.error(res?.message || 'Publish failed');
      }
    } finally {
      setPublishing(false);
    }
  };

  const handleRollback = async (releaseId: string) => {
    const res = await ApiService.post(`/admin/ui-studio/releases/${releaseId}/rollback`, {
      reason: 'Admin Studio rollback',
    });
    if (res?.success) {
      toast.success(`Rolled back to v${res.data?.version}`);
      await loadWorkspace();
    } else {
      toast.error(res?.message || 'Rollback failed');
    }
  };

  if (loading && !bundle) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <Loader2 className="w-7 h-7 animate-spin text-blue-600" />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Studio Header */}
      <div className="bg-gradient-to-r from-slate-900 via-slate-800 to-blue-950 text-white rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3 shadow-sm">
        <div>
          <div className="flex items-center gap-2">
            <Palette className="w-5 h-5 text-amber-400" />
            <h1 className="text-lg font-extrabold tracking-tight">NSC Classes | App UI Studio</h1>
            <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-amber-500 text-slate-950">
              v{overview?.activeRelease?.version || 1} LIVE
            </span>
          </div>
          <p className="text-xs text-slate-300 mt-0.5">
            Backend-driven server UI, 12 screen groups, design system, rules, staged releases & role governance.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={env}
            onChange={(e) => setEnv(e.target.value as any)}
            className="text-xs font-bold bg-slate-800 border border-slate-700 text-white rounded-lg px-2.5 py-1.5"
          >
            <option value="production">Env: Production</option>
            <option value="staging">Env: Staging</option>
            <option value="development">Env: Development</option>
          </select>
          <span className="text-xs font-semibold px-2.5 py-1.5 rounded-lg bg-slate-800 border border-slate-700">
            Role: <span className="text-amber-400 uppercase">{studioRole}</span>
          </span>
        </div>
      </div>

      {/* Studio Layout: Dedicated Studio Sidebar + Main Canvas */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        <aside className="lg:col-span-2 bg-white border border-slate-200 rounded-xl p-2.5 space-y-3 lg:sticky lg:top-4">
          {STUDIO_NAV_GROUPS.map((grp) => (
            <div key={grp.title} className="space-y-1">
              <div className="px-2 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                {grp.title}
              </div>
              {grp.items.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setTab(item.id)}
                    className={`w-full flex items-center gap-2 px-2.5 py-2 rounded-lg text-xs font-semibold transition-colors ${
                      active
                        ? 'bg-blue-600 text-white shadow-xs'
                        : 'text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </button>
                );
              })}
            </div>
          ))}
        </aside>

        <main className="lg:col-span-10 min-w-0">
          {activeTab === 'overview' && (
            <OverviewModule
              overview={overview}
              drafts={drafts}
              onNavigateTab={setTab}
              onSelectDraft={(d) => {
                setActiveDraft(d);
                setBundle(d.bundle_json);
                setDirty(false);
              }}
              onCreateDraft={handleCreateDraft}
              canEdit={canEdit}
            />
          )}

          {activeTab === 'editor' && bundle && (
            <VisualEditorModule
              bundle={bundle}
              onChangeBundle={handleChangeBundle}
              selectedScreenId={selectedScreenId}
              onSelectScreen={setSelectedScreenId}
              selectedBlockId={selectedBlockId}
              onSelectBlock={setSelectedBlockId}
              selectedCardKey={selectedCardKey}
              onSelectCardKey={setSelectedCardKey}
              liveState={liveState}
              canEdit={canEdit}
              canPublish={canPublish}
              canUndo={undoStack.length > 0}
              canRedo={redoStack.length > 0}
              onUndo={handleUndo}
              onRedo={handleRedo}
              onSaveDraft={() => ensureDraftAndSave(bundle)}
              onSubmitReview={handleSubmitReview}
              onPublishLive={async (releaseName: string) => {
                if (dirty) {
                  await ensureDraftAndSave(bundle, { skipReload: true });
                }
                await handlePublish({
                  releaseNotes: releaseName,
                  rolloutPercent: 100,
                  minAppBuild: 1,
                });
              }}
              saving={saving}
              publishing={publishing}
              dirty={dirty}
              revision={activeDraft?.revision || 1}
              validationIssues={validationIssues}
            />
          )}

          {activeTab === 'screens' && bundle && (
            <ScreenManagerModule
              bundle={bundle}
              checklist={checklist}
              liveState={liveState}
              onRefreshLiveState={refreshLiveStateOnly}
              onToggleCheck={handleToggleCheck}
              onOpenInEditor={(screenId, cardKey) => {
                setSelectedScreenId(screenId);
                setSelectedBlockId(null);
                setSelectedCardKey(cardKey || null);
                setTab('editor');
              }}
              canEdit={canEdit}
            />
          )}

          {activeTab === 'design-system' && bundle && (
            <DesignSystemModule bundle={bundle} onChangeBundle={handleChangeBundle} canEdit={canEdit} />
          )}

          {activeTab === 'navigation' && bundle && (
            <NavigationModule bundle={bundle} onChangeBundle={handleChangeBundle} canEdit={canEdit} />
          )}

          {activeTab === 'content' && bundle && (
            <ContentMediaModule bundle={bundle} onChangeBundle={handleChangeBundle} canEdit={canEdit} />
          )}

          {activeTab === 'rules' && bundle && (
            <DataRulesModule
              bundle={bundle}
              onChangeBundle={handleChangeBundle}
              canEdit={canEdit}
              dataSources={dataSources}
            />
          )}

          {activeTab === 'qa' && bundle && (
            <PreviewQaModule
              bundle={bundle}
              liveBundle={liveBundle}
              validationIssues={validationIssues}
              onRunValidation={handleRunValidation}
              onCreatePreviewLink={handleCreatePreviewLink}
              previewLink={previewLink}
            />
          )}

          {activeTab === 'releases' && (
            <ReleasesModule
              env={env}
              drafts={drafts}
              releases={releases}
              liveState={liveState}
              canReview={canReview}
              canPublish={canPublish}
              onReviewDraft={async (draftId, decision, notes) => {
                const res = await ApiService.post(`/admin/ui-studio/drafts/${draftId}/review`, {
                  decision,
                  notes,
                });
                if (res?.success) {
                  toast.success(`Draft ${decision}`);
                  await loadWorkspace();
                } else {
                  toast.error(res?.message || 'Review failed');
                }
              }}
              onPublishDraft={(draftId, opts) => handlePublish(opts, draftId)}
              onPublishCurrent={(opts) => handlePublish(opts)}
              onRollback={handleRollback}
              onDeleteRelease={async (releaseId) => {
                const res = await ApiService.delete(`/admin/ui-studio/releases/${releaseId}`);
                if (res?.success) {
                  toast.success('Release deleted');
                  await loadWorkspace();
                } else {
                  toast.error(res?.message || 'Delete failed');
                }
              }}
              onLoadBundleInEditor={(relBundle, screenId) => {
                handleChangeBundle(relBundle);
                if (screenId) setSelectedScreenId(screenId);
                setTab('editor');
                toast.success('Loaded release into Visual Editor');
              }}
              publishing={publishing}
            />
          )}

          {activeTab === 'insights' && <InsightsModule insights={insights} />}

          {activeTab === 'team' && (
            <TeamSettingsModule
              teamMembers={teamMembers}
              auditLogs={auditLogs}
              isOwner={isOwner}
              onUpdateTeamRole={async (userId, payload) => {
                const res = await ApiService.put(`/admin/ui-studio/team/${userId}`, payload);
                if (res?.success) {
                  toast.success('Updated Studio team role');
                  await loadWorkspace();
                } else {
                  toast.error(res?.message || 'Role update failed');
                }
              }}
            />
          )}
        </main>
      </div>
    </div>
  );
}
