'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Code2,
  Copy,
  Eye,
  EyeOff,
  GripVertical,
  Image as ImageIcon,
  Layers,
  Lock,
  Paintbrush,
  Plus,
  Redo2,
  Rocket,
  Save,
  Send,
  Smartphone,
  Tablet,
  Trash2,
  Undo2,
  Wrench,
} from 'lucide-react';
import { ImageUpload } from '@/components/admin/ImageUpload';
import { RouteSelect } from '@/components/admin/RouteSelect';
import {
  ANDROID_DEVICE_PROFILES,
  AndroidEmulatorView,
  AndroidHardwareProfile,
  StudioEmulatorSelection,
} from './AndroidEmulatorView';
import { PhonePreview } from './PhonePreview';
import {
  CODE_WIDGET_TEMPLATES,
  DRAGGABLE_PALETTE,
  HTML_BLOCK_TEMPLATES,
  SCREEN_DEFAULT_CARDS,
  SCREEN_GROUP_CHECKLISTS,
  StudioBlock,
  StudioBundle,
  StudioCardItemOverride,
  StudioLiveState,
  StudioStudentState,
} from './types';

interface VisualEditorProps {
  bundle: StudioBundle;
  onChangeBundle: (next: StudioBundle) => void;
  selectedScreenId: string;
  onSelectScreen: (id: string) => void;
  selectedBlockId: string | null;
  onSelectBlock: (id: string | null) => void;
  selectedCardKey?: string | null;
  onSelectCardKey?: (key: string | null) => void;
  liveState?: StudioLiveState | null;
  canEdit: boolean;
  canPublish?: boolean;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  onSaveDraft: () => void;
  onSubmitReview: () => void;
  onPublishLive?: (releaseName: string) => void;
  saving: boolean;
  publishing?: boolean;
  dirty: boolean;
  revision: number;
  validationIssues: any[];
}

export function VisualEditorModule({
  bundle,
  onChangeBundle,
  selectedScreenId,
  onSelectScreen,
  selectedBlockId,
  onSelectBlock,
  selectedCardKey: controlledCardKey,
  onSelectCardKey,
  liveState,
  canEdit,
  canPublish = false,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  onSaveDraft,
  onSubmitReview,
  onPublishLive,
  saving,
  publishing = false,
  dirty,
  revision,
  validationIssues,
}: VisualEditorProps) {
  const [device, setDevice] = useState<'small' | 'standard' | 'tablet'>('standard');
  const [centerMode, setCenterMode] = useState<'canvas' | 'emulator'>('emulator');
  const [hardwareProfile, setHardwareProfile] = useState<AndroidHardwareProfile>(
    ANDROID_DEVICE_PROFILES[0]
  );
  const [editMode, setEditMode] = useState<boolean>(false);
  const [liveAppScreenId, setLiveAppScreenId] = useState<string>('home');
  const [emulatorSelection, setEmulatorSelection] = useState<StudioEmulatorSelection | null>(null);
  const [copiedAiContext, setCopiedAiContext] = useState<boolean>(false);
  const [showAiContextRaw, setShowAiContextRaw] = useState<boolean>(false);
  const [cardJsonDraft, setCardJsonDraft] = useState<string>('');
  const [cardJsonError, setCardJsonError] = useState<string | null>(null);
  const [cardHtmlDraft, setCardHtmlDraft] = useState<string>('');
  const [cardCssDraft, setCardCssDraft] = useState<string>('');
  const htmlDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const cssDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [lang, setLang] = useState<'en' | 'hi'>('en');
  const [studentState, setStudentState] = useState<StudioStudentState>('all');
  const [networkState, setNetworkState] = useState<'online' | 'offline' | 'empty' | 'error'>('online');
  const [leftTab, setLeftTab] = useState<'palette' | 'layers'>('palette');
  const [publishModalOpen, setPublishModalOpen] = useState(false);
  const [publishNameInput, setPublishNameInput] = useState('');
  const [internalCardKey, setInternalCardKey] = useState<string | null>(null);
  const selectedCardKey = controlledCardKey !== undefined ? controlledCardKey : internalCardKey;
  const setCardKey = (k: string | null) => {
    if (onSelectCardKey) onSelectCardKey(k);
    else setInternalCardKey(k);
  };
  const [rightMode, setRightMode] = useState<'block' | 'card_override' | 'screen_design'>(
    controlledCardKey ? 'card_override' : 'block'
  );
  const [inspectorTab, setInspectorTab] = useState<
    'content' | 'layout' | 'style' | 'data' | 'actions' | 'visibility' | 'states' | 'tracking'
  >('content');

  const screensList = Object.values(bundle.screens || {});
  const screen = bundle.screens[selectedScreenId] || screensList[0];
  const blocks = screen?.blocks || [];
  const selectedBlock = blocks.find((b) => b.id === selectedBlockId) || blocks[0] || null;

  const updateScreen = (patch: Partial<typeof screen>) => {
    if (!canEdit || !screen) return;
    onChangeBundle({
      ...bundle,
      screens: {
        ...bundle.screens,
        [screen.id]: { ...screen, ...patch },
      },
    });
  };

  const updateBlock = (blockId: string, updater: (b: StudioBlock) => StudioBlock) => {
    if (!canEdit || !screen) return;
    const nextBlocks = (screen.blocks || []).map((b) => (b.id === blockId ? updater(b) : b));
    updateScreen({ blocks: nextBlocks });
  };

  const moveBlock = (fromIndex: number, toIndex: number) => {
    if (!canEdit || !screen) return;
    if (toIndex < 0 || toIndex >= blocks.length || fromIndex < 0 || fromIndex >= blocks.length) return;
    const copy = [...blocks];
    const [item] = copy.splice(fromIndex, 1);
    copy.splice(toIndex, 0, item);
    updateScreen({ blocks: copy });
  };

  const addPaletteBlock = (type: string) => {
    if (!canEdit || !screen) return;
    const def = DRAGGABLE_PALETTE.find((p) => p.type === type);
    if (!def) return;
    const newBlock = def.createBlock();
    updateScreen({ blocks: [...blocks, newBlock] });
    onSelectBlock(newBlock.id);
    setRightMode('block');
    setInspectorTab('content');
  };

  const duplicateBlock = (block: StudioBlock) => {
    if (!canEdit || block.locked) return;
    const copy: StudioBlock = {
      ...JSON.parse(JSON.stringify(block)),
      id: `${block.id}_copy_${Date.now().toString().slice(-4)}`,
      label: `${block.label} (Copy)`,
    };
    copy.tracking.blockId = copy.id;
    updateScreen({ blocks: [...blocks, copy] });
    onSelectBlock(copy.id);
  };

  const removeBlock = (block: StudioBlock) => {
    if (!canEdit || block.locked) return;
    updateScreen({ blocks: blocks.filter((b) => b.id !== block.id) });
    if (selectedBlockId === block.id) onSelectBlock(null);
  };

  const screenBg = screen?.background || { type: 'inherit' };
  const cardStyle = screen?.cardStyle || {};
  const screenDefaultCards = SCREEN_DEFAULT_CARDS[screen?.id || 'home'] || [];
  const activeCardKey =
    (selectedCardKey && screenDefaultCards.some((c) => c.key === selectedCardKey)
      ? selectedCardKey
      : screenDefaultCards[0]?.key) || '';
  const activeCardDef = screenDefaultCards.find((c) => c.key === activeCardKey) || null;
  const activeCardOverride: StudioCardItemOverride =
    (activeCardKey && screen?.itemOverrides?.[activeCardKey]) || {};

  useEffect(() => {
    setCardHtmlDraft(activeCardOverride.customHtml || '');
    setCardCssDraft(activeCardOverride.customCss || '');
    const serialized = JSON.stringify(activeCardOverride, null, 2);
    setCardJsonDraft((prev) => {
      try {
        if (prev && JSON.stringify(JSON.parse(prev), null, 2) === serialized) {
          return prev;
        }
      } catch {}
      return serialized;
    });
    setCardJsonError(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeCardKey, screen?.id]);

  // Build rich, exact External AI Design Context for whatever card/block/screen is currently selected
  const buildExternalAiContextText = () => {
    const targetKind =
      rightMode === 'block' && selectedBlock
        ? 'block'
        : rightMode === 'card_override' && activeCardKey
        ? 'card'
        : 'screen';
    const targetKey =
      targetKind === 'block'
        ? selectedBlock?.id
        : targetKind === 'card'
        ? activeCardKey
        : screen?.id;
    const targetLabel =
      emulatorSelection?.label ||
      (targetKind === 'block'
        ? selectedBlock?.label
        : targetKind === 'card'
        ? activeCardDef?.label || activeCardKey
        : screen?.title);

    const geom =
      emulatorSelection &&
      ((targetKind === 'card' && emulatorSelection.cardKey === activeCardKey) ||
        (targetKind === 'block' && emulatorSelection.blockId === selectedBlock?.id) ||
        (targetKind === 'screen' && emulatorSelection.screenId === screen?.id))
        ? emulatorSelection.geometry
        : {
            xDp: 16,
            yDp: 120,
            widthDp: hardwareProfile.dpWidth - 32,
            heightDp: targetKind === 'card' ? 110 : 180,
            screenWidthDp: hardwareProfile.dpWidth,
            screenHeightDp: hardwareProfile.dpHeight,
            dpr: hardwareProfile.dpr,
            widthPx: Math.round((hardwareProfile.dpWidth - 32) * hardwareProfile.dpr),
            heightPx: Math.round((targetKind === 'card' ? 110 : 180) * hardwareProfile.dpr),
            widthPercent: Number(
              (((hardwareProfile.dpWidth - 32) / hardwareProfile.dpWidth) * 100).toFixed(1)
            ),
            heightPercent: Number(
              (((targetKind === 'card' ? 110 : 180) / hardwareProfile.dpHeight) * 100).toFixed(1)
            ),
            safeTopDp: hardwareProfile.statusBarDp,
            safeBottomDp: hardwareProfile.gestureBarDp,
          };

    const currentStyles =
      targetKind === 'card'
        ? activeCardOverride
        : targetKind === 'block'
        ? { content: selectedBlock?.content, layout: selectedBlock?.layout, style: selectedBlock?.style }
        : screenBg;

    const contextObj = {
      appName: bundle.designSystem?.brandKit?.appName || 'NSC Classes',
      platform: 'Flutter Mobile + Web (Material 3 / Apple iOS Liquid Glass)',
      deviceProfile: {
        name: hardwareProfile.name,
        modelCode: hardwareProfile.modelCode,
        logicalViewportDp: `${hardwareProfile.dpWidth}x${hardwareProfile.dpHeight}`,
        physicalPixels: `${hardwareProfile.pxWidth}x${hardwareProfile.pxHeight}`,
        densityScale: hardwareProfile.dpr,
        dpiBucket: hardwareProfile.dpiBucket,
        safeAreaTopDp: hardwareProfile.statusBarDp,
        safeAreaBottomDp: hardwareProfile.gestureBarDp,
      },
      screen: {
        id: screen?.id || 'home',
        title: screen?.title || 'Home Dashboard',
        route: screen?.route || '/dashboard-home',
      },
      selectedElement: {
        kind: targetKind,
        key: targetKey,
        label: targetLabel,
        measuredGeometry: geom,
        currentOverrides: currentStyles,
      },
      designSystemTokens: {
        colors: bundle.designSystem?.colors || {},
        spacing: bundle.designSystem?.spacing || {},
      },
      compatibleOutputFormats: {
        RECOMMENDED_option1_nativeFlutterCodeTree: {
          note: '120fps native Flutter widgets — ZERO WebView lag on Android/iOS! Put inside customCodeTree.',
          schema: {
            type: 'card',
            bgType: 'gradient | solid | image',
            gradientStart: '#176CAB',
            gradientEnd: '#0F172A',
            radius: 18,
            padding: 14,
            children: [
              { type: 'badge', text: 'FEATURED', bg: '#FA7A19', color: '#FFFFFF' },
              { type: 'spacer', height: 6 },
              { type: 'text', text: 'Title Here', size: 15, bold: true, color: '#FFFFFF' },
              { type: 'text', text: 'Subtitle Here', size: 12, color: '#E2E8F0' },
              { type: 'spacer', height: 8 },
              { type: 'button', label: 'Open', bg: '#FA7A19', color: '#FFFFFF', radius: 10, route: '/batch-home' },
            ],
          },
        },
        option2_htmlCssFallback:
          'Only if SVG/CSS needed: keep width: 100%; height: ' +
          geom.heightDp +
          'px; box-sizing: border-box; avoid heavy backdrop-filter blur and complex keyframes so mobile scrolling stays 60fps.',
      },
    };

    return (
      `Design a lightweight, 120fps-smooth Apple-iOS Liquid Glass UI component for "${targetLabel}" in NSC Classes.\n` +
      `IMPORTANT PERFORMANCE & SIZE CONSTRAINTS:\n` +
      `- Container must fit exact logical size ${geom.widthDp} × ${geom.heightDp} dp (${geom.widthPx} × ${geom.heightPx} px at ${geom.dpr}x DPI) inside ${hardwareProfile.dpWidth}×${hardwareProfile.dpHeight} dp viewport.\n` +
      `- STRONGLY PREFER outputting "customCodeTree" JSON (option1_nativeFlutterCodeTree) inside Full Card JSON Override so it renders as pure native Flutter widgets with ZERO scroll lag.\n` +
      `- If using HTML/CSS, avoid heavy backdrop-filter blurs & continuous animations on mobile.\n\n` +
      `EXACT CONTEXT JSON:\n` +
      JSON.stringify(contextObj, null, 2)
    );
  };

  const copyAiDesignContext = async () => {
    try {
      await navigator.clipboard.writeText(buildExternalAiContextText());
      setCopiedAiContext(true);
      setTimeout(() => setCopiedAiContext(false), 2000);
    } catch {}
  };

  const updateActiveCard = (patch: Partial<StudioCardItemOverride>) => {
    if (!canEdit || !screen || !activeCardKey) return;
    updateScreen({
      itemOverrides: {
        ...(screen.itemOverrides || {}),
        [activeCardKey]: {
          ...activeCardOverride,
          ...patch,
        },
      },
    });
  };

  const resetActiveCard = () => {
    if (!canEdit || !screen || !activeCardKey) return;
    const nextMap = { ...(screen.itemOverrides || {}) };
    delete nextMap[activeCardKey];
    updateScreen({ itemOverrides: nextMap });
  };

  return (
    <div className="flex flex-col gap-3">
      {/* Top Editor Bar */}
      <div className="bg-white border border-slate-200 rounded-xl px-3 py-2 flex flex-wrap items-center justify-between gap-2 shadow-xs">
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={screen?.id || 'home'}
            onChange={(e) => {
              onSelectScreen(e.target.value);
              onSelectBlock(null);
            }}
            className="text-xs font-semibold bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5"
          >
            {screensList.map((s) => (
              <option key={s.id} value={s.id}>
                {s.title} ({s.route})
              </option>
            ))}
          </select>

          {centerMode === 'canvas' && (
            <div className="flex items-center border border-slate-200 rounded-lg overflow-hidden bg-slate-50">
              <button
                type="button"
                onClick={() => setDevice('small')}
                className={`px-2 py-1.5 text-xs ${device === 'small' ? 'bg-blue-600 text-white' : 'text-slate-600'}`}
                title="Small Phone"
              >
                <Smartphone className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setDevice('standard')}
                className={`px-2 py-1.5 text-xs font-medium ${device === 'standard' ? 'bg-blue-600 text-white' : 'text-slate-600'}`}
              >
                Phone
              </button>
              <button
                type="button"
                onClick={() => setDevice('tablet')}
                className={`px-2 py-1.5 text-xs ${device === 'tablet' ? 'bg-blue-600 text-white' : 'text-slate-600'}`}
                title="Tablet"
              >
                <Tablet className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          <select
            value={lang}
            onChange={(e) => setLang(e.target.value as 'en' | 'hi')}
            className="text-xs font-semibold bg-slate-50 border border-slate-200 rounded-lg px-2 py-1.5"
          >
            <option value="en">EN</option>
            <option value="hi">HI (हिन्दी)</option>
          </select>

          <select
            value={studentState}
            onChange={(e) => setStudentState(e.target.value as StudioStudentState)}
            className="text-xs font-semibold bg-slate-50 border border-slate-200 rounded-lg px-2 py-1.5"
          >
            <option value="all">All Users</option>
            <option value="guest">Guest</option>
            <option value="new">New Student</option>
            <option value="enrolled">Enrolled</option>
            <option value="paid">Paid Owner</option>
            <option value="expired">Expired</option>
          </select>

          <select
            value={networkState}
            onChange={(e) => setNetworkState(e.target.value as any)}
            className="text-xs font-semibold bg-slate-50 border border-slate-200 rounded-lg px-2 py-1.5"
          >
            <option value="online">Online</option>
            <option value="offline">Offline</option>
            <option value="empty">Empty</option>
            <option value="error">Error</option>
          </select>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={!canUndo}
            onClick={onUndo}
            className="p-1.5 rounded-lg border border-slate-200 text-slate-600 disabled:opacity-40 hover:bg-slate-50"
            title="Undo"
          >
            <Undo2 className="w-4 h-4" />
          </button>
          <button
            type="button"
            disabled={!canRedo}
            onClick={onRedo}
            className="p-1.5 rounded-lg border border-slate-200 text-slate-600 disabled:opacity-40 hover:bg-slate-50"
            title="Redo"
          >
            <Redo2 className="w-4 h-4" />
          </button>
          <button
            type="button"
            disabled={!canEdit || saving}
            onClick={onSaveDraft}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 disabled:opacity-50"
          >
            <Save className="w-3.5 h-3.5" />
            {saving ? 'Saving...' : dirty ? 'Save Draft *' : 'Saved'}
          </button>
          <button
            type="button"
            disabled={!canEdit || saving || publishing}
            onClick={onSubmitReview}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700 disabled:opacity-50"
          >
            <Send className="w-3.5 h-3.5" />
            Submit Review
          </button>
          {canPublish && onPublishLive && (
            <button
              type="button"
              disabled={saving || publishing}
              onClick={() => {
                setPublishNameInput(`${screen?.title || 'UI'} Update`);
                setPublishModalOpen(true);
              }}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 disabled:opacity-50"
            >
              <Rocket className="w-3.5 h-3.5" />
              {publishing ? 'Publishing...' : 'Publish Live'}
            </button>
          )}
        </div>
      </div>

      {publishModalOpen && onPublishLive && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-5 space-y-4 shadow-2xl border border-slate-200">
            <div>
              <h3 className="text-sm font-black text-slate-900">Name Your Release</h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Enter a clear name for this release (it will appear in Release History instead of just v1/v2).
              </p>
            </div>
            <input
              type="text"
              autoFocus
              value={publishNameInput}
              onChange={(e) => setPublishNameInput(e.target.value)}
              placeholder="e.g. Christmas Splash + Winter Snow Home"
              className="w-full text-xs border border-slate-300 rounded-lg px-3 py-2 font-semibold"
            />
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setPublishModalOpen(false)}
                className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={!publishNameInput.trim() || publishing}
                onClick={() => {
                  const name = publishNameInput.trim();
                  if (!name) return;
                  setPublishModalOpen(false);
                  onPublishLive(name);
                }}
                className="px-4 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700 disabled:opacity-50"
              >
                {publishing ? 'Publishing...' : 'Confirm & Publish Live'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Responsive 3-Column Visual Editor (Emulator stays at top on smaller viewports!) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-3 items-start">
        {/* Left: Drag & Drop Palette + Layers Tree */}
        <div className="order-2 xl:order-1 xl:col-span-3 bg-white border border-slate-200 rounded-xl p-3 space-y-3">
          <div className="grid grid-cols-2 gap-1 bg-slate-100 p-1 rounded-lg">
            <button
              type="button"
              onClick={() => setLeftTab('palette')}
              className={`py-1.5 rounded-md text-xs font-bold flex items-center justify-center gap-1 ${
                leftTab === 'palette' ? 'bg-white text-blue-700 shadow-xs' : 'text-slate-600'
              }`}
            >
              <Plus className="w-3.5 h-3.5" /> Drag Blocks
            </button>
            <button
              type="button"
              onClick={() => setLeftTab('layers')}
              className={`py-1.5 rounded-md text-xs font-bold flex items-center justify-center gap-1 ${
                leftTab === 'layers' ? 'bg-white text-blue-700 shadow-xs' : 'text-slate-600'
              }`}
            >
              <Layers className="w-3.5 h-3.5" /> Layers ({blocks.length})
            </button>
          </div>

          {leftTab === 'palette' ? (
            <div className="space-y-2">
              <div className="text-[11px] text-slate-500">
                Drag any component onto the Phone Preview, or click <b>+ Add</b>.
              </div>
              {DRAGGABLE_PALETTE.map((item) => (
                <div
                  key={item.type}
                  draggable={canEdit}
                  onDragStart={(e) => {
                    e.dataTransfer.setData('application/x-studio-palette', item.type);
                  }}
                  className="p-2.5 border border-slate-200 rounded-xl bg-slate-50 hover:border-blue-400 hover:bg-blue-50/40 cursor-grab active:cursor-grabbing flex items-center justify-between gap-2 transition-colors"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <GripVertical className="w-4 h-4 text-slate-400 shrink-0" />
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-slate-900 truncate">{item.label}</div>
                      <div className="text-[10px] text-slate-500 truncate">{item.description}</div>
                    </div>
                  </div>
                  {canEdit && (
                    <button
                      type="button"
                      onClick={() => addPaletteBlock(item.type)}
                      className="px-2 py-1 rounded bg-blue-600 text-white text-[10px] font-bold shrink-0 hover:bg-blue-700"
                    >
                      + Add
                    </button>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <div className="space-y-1.5 max-h-[420px] overflow-y-auto">
              {blocks.length === 0 ? (
                <div className="p-4 text-center bg-slate-50 rounded-lg text-xs text-slate-500">
                  No blocks yet. Drag a component from Drag Blocks!
                </div>
              ) : (
                blocks.map((block, idx) => (
                  <div
                    key={block.id}
                    draggable={canEdit && !block.locked}
                    onDragStart={(e) => e.dataTransfer.setData('application/x-studio-block-idx', String(idx))}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={(e) => {
                      const fromStr = e.dataTransfer.getData('application/x-studio-block-idx');
                      if (fromStr !== '') {
                        moveBlock(Number(fromStr), idx);
                      }
                    }}
                    onClick={() => {
                      onSelectBlock(block.id);
                      setRightMode('block');
                    }}
                    className={`p-2 rounded-lg border text-xs cursor-pointer flex items-center justify-between gap-2 transition-colors ${
                      selectedBlock?.id === block.id
                        ? 'bg-blue-50 border-blue-400 text-blue-900'
                        : 'bg-white border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    <div className="min-w-0 flex items-center gap-1.5">
                      <GripVertical className="w-3.5 h-3.5 text-slate-300 shrink-0" />
                      {block.locked && <Lock className="w-3.5 h-3.5 text-amber-500 shrink-0" />}
                      <span className="font-semibold truncate">{block.label}</span>
                    </div>
                    {canEdit && (
                      <div className="flex items-center gap-1 shrink-0" onClick={(e) => e.stopPropagation()}>
                        <button type="button" onClick={() => moveBlock(idx, idx - 1)} className="p-0.5 text-slate-400 hover:text-slate-700">
                          <ArrowUp className="w-3 h-3" />
                        </button>
                        <button type="button" onClick={() => moveBlock(idx, idx + 1)} className="p-0.5 text-slate-400 hover:text-slate-700">
                          <ArrowDown className="w-3 h-3" />
                        </button>
                        {!block.locked && (
                          <>
                            <button
                              type="button"
                              onClick={() => updateBlock(block.id, (b) => ({ ...b, visible: b.visible === false }))}
                              className="p-0.5 text-slate-400 hover:text-slate-700"
                            >
                              {block.visible === false ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                            </button>
                            <button type="button" onClick={() => duplicateBlock(block)} className="p-0.5 text-slate-400 hover:text-blue-600">
                              <Copy className="w-3 h-3" />
                            </button>
                            <button type="button" onClick={() => removeBlock(block)} className="p-0.5 text-slate-400 hover:text-red-600">
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </>
                        )}
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          )}

          {/* Screen-Level Copy Overrides */}
          <div className="pt-3 border-t border-slate-200 space-y-2">
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Text Overrides ({screen?.id})
            </div>
            {Object.entries(screen?.overrides || {}).map(([k, v]) =>
              typeof v === 'object' ? null : (
                <div key={k} className="space-y-0.5">
                  <label className="text-[11px] font-medium text-slate-600">{k}</label>
                  <input
                    type="text"
                    disabled={!canEdit}
                    value={String(v)}
                    onChange={(e) =>
                      updateScreen({
                        overrides: { ...screen.overrides, [k]: e.target.value },
                      })
                    }
                    className="w-full text-xs border border-slate-200 rounded-md px-2 py-1 disabled:bg-slate-50"
                  />
                </div>
              )
            )}
          </div>
        </div>

        {/* Center: Live Drag & Drop Phone Canvas OR Real Android Emulator */}
        <div className="order-1 xl:order-2 xl:col-span-5 bg-slate-100 border border-slate-200 rounded-xl p-2.5 flex flex-col items-center gap-2">
          <div className="w-full grid grid-cols-2 gap-1 bg-slate-200/80 p-1 rounded-xl">
            <button
              type="button"
              onClick={() => setCenterMode('emulator')}
              className={`py-1.5 px-2 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
                centerMode === 'emulator'
                  ? 'bg-slate-900 text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Smartphone className="w-3.5 h-3.5 text-emerald-400" /> Live App Emulator
            </button>
            <button
              type="button"
              onClick={() => setCenterMode('canvas')}
              className={`py-1.5 px-2 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
                centerMode === 'canvas'
                  ? 'bg-white text-blue-700 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Layers className="w-3.5 h-3.5" /> Edit Cards Canvas
            </button>
          </div>

          {centerMode === 'emulator' ? (
            <AndroidEmulatorView
              profile={hardwareProfile}
              onChangeProfile={(p) => {
                setHardwareProfile(p);
                setDevice(p.studioDeviceMap);
              }}
              spacing={bundle.designSystem?.spacing}
              currentScreenRoute={screen?.route}
              revision={revision}
              bundle={bundle}
              selectedScreenId={screen?.id}
              selectedCardKey={activeCardKey}
              selectedBlockId={selectedBlock?.id}
              editMode={editMode}
              onToggleEditMode={(next) => {
                setEditMode(next);
                if (next && liveAppScreenId && bundle.screens?.[liveAppScreenId]) {
                  onSelectScreen(liveAppScreenId);
                }
              }}
              onScreenActiveFromEmulator={(sid) => {
                setLiveAppScreenId(sid);
              }}
              onSelectFromEmulator={(sel) => {
                setEmulatorSelection(sel);
                if (sel.screenId && bundle.screens?.[sel.screenId]) {
                  onSelectScreen(sel.screenId);
                }
                if (sel.kind === 'block' && sel.blockId) {
                  onSelectBlock(sel.blockId);
                  setRightMode('block');
                } else if (sel.kind === 'card' && sel.cardKey) {
                  setCardKey(sel.cardKey);
                  setRightMode('card_override');
                } else {
                  setRightMode('screen_design');
                }
              }}
              onDropPaletteType={addPaletteBlock}
              onOpenRightMode={(mode) => setRightMode(mode)}
              onSaveDraft={onSaveDraft}
              dirty={dirty}
              saving={saving}
              canPublish={Boolean(canPublish && onPublishLive)}
              onQuickPublish={() => {
                setPublishNameInput(`Studio Release (${new Date().toLocaleDateString()})`);
                setPublishModalOpen(true);
              }}
            />
          ) : (
            <PhonePreview
              bundle={bundle}
              screenId={screen?.id || 'home'}
              selectedBlockId={selectedBlock?.id || null}
              onSelectBlock={(id) => {
                onSelectBlock(id);
                setRightMode('block');
              }}
              selectedCardKey={activeCardKey}
              onSelectCardKey={(cardKey) => {
                setCardKey(cardKey);
                setRightMode('card_override');
              }}
              liveState={liveState}
              device={device}
              lang={lang}
              studentState={studentState}
              networkState={networkState}
              onChangeScreen={(id) => {
                onSelectScreen(id);
                onSelectBlock(null);
                setCardKey(null);
              }}
              onDropPaletteType={addPaletteBlock}
              onReorderBlock={moveBlock}
            />
          )}
        </div>

        {/* Right: Block Inspector OR Individual Card Customizer OR Screen Bg & Cards */}
        <div className="order-3 xl:col-span-4 bg-white border border-slate-200 rounded-xl p-3 space-y-3">
          {/* Selected Widget Size & External AI Design Context Box */}
          <div className="bg-gradient-to-br from-slate-900 to-indigo-950 text-white rounded-xl p-2.5 border border-slate-800 space-y-2 shadow-xs">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="text-[10px] font-bold uppercase tracking-wider text-sky-300">
                  Selected Widget Size &amp; AI Context
                </div>
                <div className="text-xs font-bold truncate">
                  {emulatorSelection?.label ||
                    (rightMode === 'block' && selectedBlock
                      ? selectedBlock.label
                      : rightMode === 'card_override' && activeCardKey
                      ? activeCardDef?.label || activeCardKey
                      : screen?.title || 'Home Dashboard')}
                </div>
              </div>
              <button
                type="button"
                onClick={copyAiDesignContext}
                className="px-2.5 py-1.5 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 text-[11px] font-bold flex items-center gap-1 shrink-0"
                title="Copy full size, coordinates, colors & schema so any external AI designs pixel-perfect UI"
              >
                <Copy className="w-3 h-3" />
                {copiedAiContext ? 'Copied AI Context!' : 'Copy AI Context'}
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-mono">
              {emulatorSelection ? (
                <>
                  <span className="px-1.5 py-0.5 rounded bg-white/10 text-emerald-300 font-bold">
                    {emulatorSelection.geometry.widthDp} × {emulatorSelection.geometry.heightDp} dp
                  </span>
                  <span className="px-1.5 py-0.5 rounded bg-white/10 text-sky-200">
                    {emulatorSelection.geometry.widthPx} × {emulatorSelection.geometry.heightPx} px (@
                    {emulatorSelection.geometry.dpr}x)
                  </span>
                  <span className="px-1.5 py-0.5 rounded bg-white/10 text-amber-200">
                    Pos ({emulatorSelection.geometry.xDp}, {emulatorSelection.geometry.yDp}) ·{' '}
                    {emulatorSelection.geometry.widthPercent}% W
                  </span>
                </>
              ) : (
                <>
                  <span className="px-1.5 py-0.5 rounded bg-white/10 text-sky-200">
                    Viewport {hardwareProfile.dpWidth} × {hardwareProfile.dpHeight} dp (
                    {hardwareProfile.dpr}x)
                  </span>
                  <span className="px-1.5 py-0.5 rounded bg-white/10 text-slate-300">
                    Tip: Turn ON Edit Mode &amp; click card for exact box size
                  </span>
                </>
              )}
              <button
                type="button"
                onClick={() => setShowAiContextRaw((v) => !v)}
                className="ml-auto text-[10px] underline text-sky-300 hover:text-white"
              >
                {showAiContextRaw ? 'Hide Context JSON' : 'View AI Context'}
              </button>
            </div>

            {showAiContextRaw && (
              <textarea
                readOnly
                rows={6}
                value={buildExternalAiContextText()}
                className="w-full text-[10px] font-mono bg-black/70 text-emerald-200 border border-slate-700 rounded-lg p-2"
              />
            )}
          </div>

          <div className="grid grid-cols-3 gap-1 bg-slate-100 p-1 rounded-lg">
            <button
              type="button"
              onClick={() => setRightMode('card_override')}
              className={`py-1.5 rounded-md text-[11px] font-bold flex items-center justify-center gap-1 ${
                rightMode === 'card_override' ? 'bg-violet-600 text-white shadow-xs' : 'text-slate-600'
              }`}
            >
              <Wrench className="w-3 h-3" /> Card &amp; Code
            </button>
            <button
              type="button"
              onClick={() => setRightMode('block')}
              className={`py-1.5 rounded-md text-[11px] font-bold flex items-center justify-center gap-1 ${
                rightMode === 'block' ? 'bg-white text-blue-700 shadow-xs' : 'text-slate-600'
              }`}
            >
              <Code2 className="w-3 h-3" /> Blocks
            </button>
            <button
              type="button"
              onClick={() => setRightMode('screen_design')}
              className={`py-1.5 rounded-md text-[11px] font-bold flex items-center justify-center gap-1 ${
                rightMode === 'screen_design' ? 'bg-white text-blue-700 shadow-xs' : 'text-slate-600'
              }`}
            >
              <Paintbrush className="w-3 h-3" /> Screen Bg
            </button>
          </div>

          {rightMode === 'card_override' ? (
            <div className="space-y-3 max-h-[560px] overflow-y-auto pr-1">
              <div className="flex items-center justify-between gap-2">
                <div className="text-xs font-bold text-slate-900">
                  Individual Card Studio
                </div>
                {activeCardKey && Object.keys(activeCardOverride).length > 0 && (
                  <button
                    type="button"
                    disabled={!canEdit}
                    onClick={resetActiveCard}
                    className="text-[11px] font-semibold text-red-600 hover:underline"
                  >
                    Reset Card
                  </button>
                )}
              </div>

              {screenDefaultCards.length === 0 ? (
                <div className="p-4 text-xs text-slate-500 bg-slate-50 rounded-xl">
                  Select a screen from the dropdown to customize its default cards.
                </div>
              ) : (
                <>
                  <div>
                    <label className="text-[10px] font-bold uppercase text-slate-500">
                      Select Default Card (or click directly on phone)
                    </label>
                    <select
                      value={activeCardKey}
                      onChange={(e) => setCardKey(e.target.value)}
                      className="w-full text-xs border border-slate-200 rounded-lg px-2.5 py-2 mt-1 font-bold bg-violet-50/40"
                    >
                      {screenDefaultCards.map((c) => (
                        <option key={c.key} value={c.key}>
                          {c.label} ({c.key})
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Card Visibility & Labels */}
                  <div className="p-3 border border-slate-200 rounded-xl space-y-2 bg-slate-50/60">
                    <label className="flex items-center justify-between text-xs font-semibold text-slate-800 cursor-pointer">
                      <span>Show Card ({activeCardDef?.label})</span>
                      <input
                        type="checkbox"
                        disabled={!canEdit}
                        checked={activeCardOverride.visible !== false}
                        onChange={(e) => updateActiveCard({ visible: e.target.checked })}
                      />
                    </label>
                    <div>
                      <label className="text-[10px] font-semibold text-slate-600">
                        Show To Audience (User Group)
                      </label>
                      <select
                        disabled={!canEdit}
                        value={activeCardOverride.audience || 'all'}
                        onChange={(e) =>
                          updateActiveCard({ audience: e.target.value as StudioStudentState })
                        }
                        className="w-full text-xs border border-slate-200 rounded px-2 py-1 mt-0.5 bg-white font-semibold"
                      >
                        <option value="all">All Users (Everyone)</option>
                        <option value="guest">Guest Only</option>
                        <option value="new">New Student Only</option>
                        <option value="enrolled">Enrolled Students</option>
                        <option value="paid">Paid Owners Only</option>
                        <option value="expired">Expired Plan Users</option>
                      </select>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="text-[10px] font-semibold text-slate-600">Title</label>
                        <input
                          type="text"
                          disabled={!canEdit}
                          placeholder={activeCardDef?.defaultTitle}
                          value={activeCardOverride.title || ''}
                          onChange={(e) => updateActiveCard({ title: e.target.value })}
                          className="w-full text-xs border border-slate-200 rounded px-2 py-1 mt-0.5 bg-white"
                        />
                      </div>
                      <div>
                        <label className="text-[10px] font-semibold text-slate-600">Subtitle</label>
                        <input
                          type="text"
                          disabled={!canEdit}
                          placeholder="Optional subtitle"
                          value={activeCardOverride.subtitle || ''}
                          onChange={(e) => updateActiveCard({ subtitle: e.target.value })}
                          className="w-full text-xs border border-slate-200 rounded px-2 py-1 mt-0.5 bg-white"
                        />
                      </div>
                    </div>
                    {screen?.id === 'splash_onboarding' && activeCardKey === 'splash_logo_card' && (
                      <div className="mt-2 p-2.5 rounded-lg border border-blue-200 bg-blue-50/70 space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] font-bold text-blue-950">
                            Splash Center Art (Books stack.svg / Custom)
                          </span>
                          <label className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-700 cursor-pointer">
                            <input
                              type="checkbox"
                              disabled={!canEdit}
                              checked={Boolean(activeCardOverride.hideDefaultSvg)}
                              onChange={(e) => updateActiveCard({ hideDefaultSvg: e.target.checked })}
                            />
                            Hide Books SVG
                          </label>
                        </div>
                        <div className="flex items-center justify-between gap-2 bg-white px-2.5 py-1.5 rounded border border-blue-100">
                          <label className="text-[11px] font-semibold text-slate-700">
                            Splash Hold Duration (Seconds)
                          </label>
                          <input
                            type="number"
                            min={2}
                            max={20}
                            disabled={!canEdit}
                            value={Number(screen?.overrides?.splashDurationSeconds ?? 8)}
                            onChange={(e) =>
                              updateScreen({
                                overrides: {
                                  ...(screen?.overrides || {}),
                                  splashDurationSeconds: Math.max(2, Math.min(20, Number(e.target.value) || 8)),
                                },
                              })
                            }
                            className="w-16 text-xs font-bold text-center border border-slate-200 rounded px-1.5 py-1 bg-slate-50"
                          />
                        </div>
                        <div className="space-y-1">
                          <label className="text-[10px] font-semibold text-slate-600">
                            Custom Splash Center Media (Image / GIF / SVG / Lottie URL — empty = Books stack.svg)
                          </label>
                          <ImageUpload
                            value={activeCardOverride.centerMediaUrl || ''}
                            onChange={(url) => updateActiveCard({ centerMediaUrl: url })}
                          />
                          <div className="flex items-center gap-1.5">
                            <input
                              type="text"
                              disabled={!canEdit}
                              placeholder="Leave empty for Books stack.svg"
                              value={activeCardOverride.centerMediaUrl || ''}
                              onChange={(e) => updateActiveCard({ centerMediaUrl: e.target.value })}
                              className="w-full text-xs border border-slate-200 rounded px-2 py-1 bg-white"
                            />
                            {activeCardOverride.centerMediaUrl && canEdit && (
                              <button
                                type="button"
                                onClick={() => updateActiveCard({ centerMediaUrl: '' })}
                                className="px-2 py-1 text-[10px] font-bold bg-white border border-slate-200 rounded text-slate-700 hover:bg-slate-100 shrink-0"
                              >
                                Reset SVG
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    )}
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="text-[10px] font-semibold text-slate-600">Badge Text</label>
                        <input
                          type="text"
                          disabled={!canEdit}
                          placeholder="e.g. NEW / FREE"
                          value={activeCardOverride.badgeText || ''}
                          onChange={(e) => updateActiveCard({ badgeText: e.target.value })}
                          className="w-full text-xs border border-slate-200 rounded px-2 py-1 mt-0.5 bg-white"
                        />
                      </div>
                      <div>
                        <label className="text-[10px] font-semibold text-slate-600">Zero-Count Text</label>
                        <input
                          type="text"
                          disabled={!canEdit}
                          placeholder="e.g. Browse Batches"
                          value={activeCardOverride.zeroLabel || ''}
                          onChange={(e) => updateActiveCard({ zeroLabel: e.target.value })}
                          className="w-full text-xs border border-slate-200 rounded px-2 py-1 mt-0.5 bg-white"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Card Background Designer */}
                  <div className="p-3 border border-slate-200 rounded-xl space-y-2 bg-slate-50/60">
                    <div className="text-xs font-bold text-slate-900">Card Background &amp; Media</div>
                    <select
                      disabled={!canEdit}
                      value={activeCardOverride.bgType || 'solid'}
                      onChange={(e) => updateActiveCard({ bgType: e.target.value as any })}
                      className="w-full text-xs border border-slate-200 rounded-lg px-2.5 py-1.5 bg-white font-semibold"
                    >
                      <option value="solid">Solid Color</option>
                      <option value="gradient">Linear Gradient</option>
                      <option value="image">Custom Image Background</option>
                      <option value="gif">Animated GIF Background</option>
                    </select>

                    {activeCardOverride.bgType === 'gradient' && (
                      <div className="grid grid-cols-3 gap-2">
                        <div>
                          <label className="text-[10px] text-slate-500">Start</label>
                          <input
                            type="color"
                            disabled={!canEdit}
                            value={activeCardOverride.gradientStart || '#176CAB'}
                            onChange={(e) => updateActiveCard({ gradientStart: e.target.value })}
                            className="w-full h-7 rounded border border-slate-200"
                          />
                        </div>
                        <div>
                          <label className="text-[10px] text-slate-500">End</label>
                          <input
                            type="color"
                            disabled={!canEdit}
                            value={activeCardOverride.gradientEnd || '#0F172A'}
                            onChange={(e) => updateActiveCard({ gradientEnd: e.target.value })}
                            className="w-full h-7 rounded border border-slate-200"
                          />
                        </div>
                        <div>
                          <label className="text-[10px] text-slate-500">Angle°</label>
                          <input
                            type="number"
                            disabled={!canEdit}
                            value={activeCardOverride.gradientAngle ?? 135}
                            onChange={(e) => updateActiveCard({ gradientAngle: Number(e.target.value) })}
                            className="w-full text-xs border border-slate-200 rounded px-2 py-1 bg-white"
                          />
                        </div>
                      </div>
                    )}

                    {(activeCardOverride.bgType === 'image' || activeCardOverride.bgType === 'gif') && (
                      <div className="space-y-1.5">
                        <ImageUpload
                          value={activeCardOverride.bgImageUrl || ''}
                          onChange={(url) => updateActiveCard({ bgImageUrl: url })}
                        />
                        <input
                          type="text"
                          disabled={!canEdit}
                          placeholder="Paste Image / GIF URL"
                          value={activeCardOverride.bgImageUrl || ''}
                          onChange={(e) => updateActiveCard({ bgImageUrl: e.target.value })}
                          className="w-full text-xs border border-slate-200 rounded px-2 py-1 bg-white"
                        />
                      </div>
                    )}

                    <div className="grid grid-cols-2 gap-2 pt-1">
                      {(
                        [
                          ['bgColor', 'Bg Color', activeCardDef?.defaultBg && activeCardDef.defaultBg !== 'transparent' ? activeCardDef.defaultBg : '#FFFFFF'],
                          ['borderColor', 'Border Color', '#E2E8F0'],
                          ['titleColor', 'Title Color', '#1D2738'],
                          ['subtitleColor', 'Subtitle Color', '#667085'],
                          ['iconColor', 'Icon Color', '#176CAB'],
                          ['badgeBg', 'Badge Bg', '#FA7A19'],
                          ['badgeTextColor', 'Badge Text', '#FFFFFF'],
                          ['buttonColor', 'Button Color', '#176CAB'],
                        ] as const
                      ).map(([k, lbl, fallback]) => (
                        <div key={k} className="space-y-0.5">
                          <label className="text-[10px] font-semibold text-slate-600">{lbl}</label>
                          <div className="flex items-center gap-1">
                            <input
                              type="color"
                              disabled={!canEdit}
                              value={(activeCardOverride as any)[k] || fallback}
                              onChange={(e) => updateActiveCard({ [k]: e.target.value })}
                              className="w-6 h-6 rounded border-0 cursor-pointer"
                            />
                            <input
                              type="text"
                              disabled={!canEdit}
                              value={(activeCardOverride as any)[k] || ''}
                              placeholder={fallback}
                              onChange={(e) => updateActiveCard({ [k]: e.target.value })}
                              className="w-full text-[10px] font-mono border border-slate-200 rounded px-1.5 py-1 bg-white"
                            />
                          </div>
                        </div>
                      ))}
                    </div>

                    <div className="grid grid-cols-3 gap-2 pt-1 text-xs">
                      <div>
                        <label className="text-[10px] font-semibold text-slate-600">Radius</label>
                        <input
                          type="number"
                          disabled={!canEdit}
                          value={activeCardOverride.radius ?? 14}
                          onChange={(e) => updateActiveCard({ radius: Number(e.target.value) })}
                          className="w-full border border-slate-200 rounded px-2 py-1 bg-white"
                        />
                      </div>
                      <div>
                        <label className="text-[10px] font-semibold text-slate-600">Border Px</label>
                        <input
                          type="number"
                          disabled={!canEdit}
                          value={activeCardOverride.borderWidth ?? 1}
                          onChange={(e) => updateActiveCard({ borderWidth: Number(e.target.value) })}
                          className="w-full border border-slate-200 rounded px-2 py-1 bg-white"
                        />
                      </div>
                      <div>
                        <label className="text-[10px] font-semibold text-slate-600">Padding</label>
                        <input
                          type="number"
                          disabled={!canEdit}
                          value={activeCardOverride.padding ?? 12}
                          onChange={(e) => updateActiveCard({ padding: Number(e.target.value) })}
                          className="w-full border border-slate-200 rounded px-2 py-1 bg-white"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Full Code Control (HTML/CSS + JSON DSL Override) */}
                  <div className="p-3 border border-slate-200 rounded-xl space-y-2 bg-slate-50/60">
                    <label className="flex items-center justify-between text-xs font-bold text-slate-900 cursor-pointer">
                      <span>Replace Card with Custom HTML/CSS</span>
                      <input
                        type="checkbox"
                        disabled={!canEdit}
                        checked={Boolean(activeCardOverride.useCustomHtml)}
                        onChange={(e) => updateActiveCard({ useCustomHtml: e.target.checked })}
                      />
                    </label>
                    {activeCardOverride.useCustomHtml && (
                      <>
                        <textarea
                          rows={4}
                          disabled={!canEdit}
                          placeholder="<div class='card'>Custom Card HTML</div>"
                          value={cardHtmlDraft}
                          onChange={(e) => {
                            const nextVal = e.target.value;
                            setCardHtmlDraft(nextVal);
                            if (htmlDebounceRef.current) clearTimeout(htmlDebounceRef.current);
                            htmlDebounceRef.current = setTimeout(() => {
                              updateActiveCard({ customHtml: nextVal });
                            }, 160);
                          }}
                          className="w-full text-[11px] font-mono rounded-lg p-2 bg-slate-900 text-emerald-300 border border-slate-800"
                        />
                        <textarea
                          rows={3}
                          disabled={!canEdit}
                          placeholder=".card { padding: 14px; border-radius: 14px; background: linear-gradient(135deg,#176CAB,#0F172A); color:#fff; }"
                          value={cardCssDraft}
                          onChange={(e) => {
                            const nextVal = e.target.value;
                            setCardCssDraft(nextVal);
                            if (cssDebounceRef.current) clearTimeout(cssDebounceRef.current);
                            cssDebounceRef.current = setTimeout(() => {
                              updateActiveCard({ customCss: nextVal });
                            }, 160);
                          }}
                          className="w-full text-[11px] font-mono rounded-lg p-2 bg-slate-900 text-sky-300 border border-slate-800"
                        />
                      </>
                    )}
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <label className="text-[10px] font-bold text-slate-600">
                          Full Card JSON Override (Code Control)
                        </label>
                        {cardJsonError ? (
                          <span className="text-[9.5px] font-bold text-rose-600">{cardJsonError}</span>
                        ) : (
                          <span className="text-[9.5px] font-bold text-emerald-600">Valid JSON ✓</span>
                        )}
                      </div>
                      <textarea
                        rows={6}
                        disabled={!canEdit}
                        value={cardJsonDraft}
                        onChange={(e) => {
                          const raw = e.target.value;
                          setCardJsonDraft(raw);
                          try {
                            const parsed = JSON.parse(raw);
                            if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
                              setCardJsonError(null);
                              updateScreen({
                                itemOverrides: {
                                  ...(screen?.itemOverrides || {}),
                                  [activeCardKey]: parsed,
                                },
                              });
                            } else {
                              setCardJsonError('Must be a JSON object {...}');
                            }
                          } catch {
                            setCardJsonError('Waiting for valid JSON...');
                          }
                        }}
                        className={`w-full text-[10.5px] font-mono rounded-lg p-2 mt-1 bg-slate-900 text-amber-200 border ${
                          cardJsonError ? 'border-rose-500' : 'border-slate-800'
                        }`}
                      />
                    </div>
                  </div>
                </>
              )}
            </div>
          ) : rightMode === 'screen_design' ? (
            <div className="space-y-4 max-h-[540px] overflow-y-auto pr-1">
              {/* Screen Background Designer */}
              <div className="p-3 border border-slate-200 rounded-xl space-y-2.5 bg-slate-50/70">
                <div className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                  <ImageIcon className="w-3.5 h-3.5 text-blue-600" /> Screen Background ({screen?.title})
                </div>
                <select
                  disabled={!canEdit}
                  value={screenBg.type || 'inherit'}
                  onChange={(e) =>
                    updateScreen({
                      background: { ...screenBg, type: e.target.value as any },
                    })
                  }
                  className="w-full text-xs border border-slate-200 rounded-lg px-2.5 py-1.5 bg-white font-semibold"
                >
                  <option value="inherit">Inherit Global App Background</option>
                  <option value="solid">Solid Color</option>
                  <option value="gradient">Linear Gradient</option>
                  <option value="image">Image Background</option>
                  <option value="gif">Animated GIF Background</option>
                </select>

                {screenBg.type === 'solid' && (
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      disabled={!canEdit}
                      value={screenBg.color || '#F4F6FA'}
                      onChange={(e) =>
                        updateScreen({ background: { ...screenBg, color: e.target.value } })
                      }
                      className="w-8 h-8 rounded border-0 cursor-pointer"
                    />
                    <input
                      type="text"
                      disabled={!canEdit}
                      value={screenBg.color || '#F4F6FA'}
                      onChange={(e) =>
                        updateScreen({ background: { ...screenBg, color: e.target.value } })
                      }
                      className="flex-1 text-xs font-mono border border-slate-200 rounded px-2 py-1.5 bg-white"
                    />
                  </div>
                )}

                {screenBg.type === 'gradient' && (
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="text-[10px] font-bold text-slate-500">Start</label>
                      <input
                        type="color"
                        disabled={!canEdit}
                        value={screenBg.gradientStart || '#F4F6FA'}
                        onChange={(e) =>
                          updateScreen({ background: { ...screenBg, gradientStart: e.target.value } })
                        }
                        className="w-full h-8 rounded border border-slate-200"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] font-bold text-slate-500">End</label>
                      <input
                        type="color"
                        disabled={!canEdit}
                        value={screenBg.gradientEnd || '#DBEAFE'}
                        onChange={(e) =>
                          updateScreen({ background: { ...screenBg, gradientEnd: e.target.value } })
                        }
                        className="w-full h-8 rounded border border-slate-200"
                      />
                    </div>
                  </div>
                )}

                {(screenBg.type === 'image' || screenBg.type === 'gif') && (
                  <div className="space-y-2">
                    <ImageUpload
                      value={screenBg.imageUrl || ''}
                      onChange={(url) =>
                        updateScreen({ background: { ...screenBg, imageUrl: url } })
                      }
                    />
                    <input
                      type="text"
                      disabled={!canEdit}
                      placeholder="Or paste Image / .GIF URL"
                      value={screenBg.imageUrl || ''}
                      onChange={(e) =>
                        updateScreen({ background: { ...screenBg, imageUrl: e.target.value } })
                      }
                      className="w-full text-xs border border-slate-200 rounded px-2 py-1.5 bg-white"
                    />
                    <div className="grid grid-cols-2 gap-2">
                      <select
                        disabled={!canEdit}
                        value={screenBg.fit || 'cover'}
                        onChange={(e) =>
                          updateScreen({ background: { ...screenBg, fit: e.target.value as any } })
                        }
                        className="text-xs border border-slate-200 rounded px-2 py-1 bg-white"
                      >
                        <option value="cover">Cover</option>
                        <option value="contain">Contain</option>
                        <option value="fill">Fill</option>
                      </select>
                      <div className="flex items-center gap-1 text-[11px]">
                        <span>Dim:</span>
                        <input
                          type="number"
                          step={0.1}
                          min={0}
                          max={0.9}
                          disabled={!canEdit}
                          value={screenBg.overlayOpacity ?? 0}
                          onChange={(e) =>
                            updateScreen({
                              background: { ...screenBg, overlayOpacity: Number(e.target.value) },
                            })
                          }
                          className="w-16 border border-slate-200 rounded px-1.5 py-1 bg-white"
                        />
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Per-Screen Card Styler */}
              <div className="p-3 border border-slate-200 rounded-xl space-y-2.5 bg-slate-50/70">
                <div className="text-xs font-bold text-slate-900">
                  Card Design ({screen?.title})
                </div>
                <select
                  disabled={!canEdit}
                  value={cardStyle.bgType || 'solid'}
                  onChange={(e) =>
                    updateScreen({ cardStyle: { ...cardStyle, bgType: e.target.value as any } })
                  }
                  className="w-full text-xs border border-slate-200 rounded-lg px-2.5 py-1.5 bg-white font-semibold"
                >
                  <option value="solid">Card Bg: Solid Color</option>
                  <option value="gradient">Card Bg: Gradient</option>
                  <option value="image">Card Bg: Image</option>
                  <option value="gif">Card Bg: Animated GIF</option>
                </select>

                {(cardStyle.bgType === 'image' || cardStyle.bgType === 'gif') && (
                  <div className="space-y-1.5">
                    <ImageUpload
                      value={cardStyle.bgImageUrl || ''}
                      onChange={(url) =>
                        updateScreen({ cardStyle: { ...cardStyle, bgImageUrl: url } })
                      }
                    />
                    <input
                      type="text"
                      placeholder="Card background image/GIF URL"
                      value={cardStyle.bgImageUrl || ''}
                      onChange={(e) =>
                        updateScreen({ cardStyle: { ...cardStyle, bgImageUrl: e.target.value } })
                      }
                      className="w-full text-xs border border-slate-200 rounded px-2 py-1 bg-white"
                    />
                  </div>
                )}

                <div className="grid grid-cols-2 gap-2 text-xs">
                  {(
                    [
                      ['bgColor', 'Card Color', '#FFFFFF'],
                      ['borderColor', 'Border Color', '#E2E8F0'],
                      ['titleColor', 'Title Color', '#1D2738'],
                      ['subtitleColor', 'Subtitle Color', '#667085'],
                      ['buttonColor', 'Button Color', '#176CAB'],
                      ['buttonTextColor', 'Btn Text', '#FFFFFF'],
                      ['badgeBg', 'Badge Bg', '#E6F7EC'],
                      ['badgeText', 'Badge Text', '#19A65B'],
                    ] as const
                  ).map(([key, lbl, defHex]) => (
                    <div key={key} className="space-y-0.5">
                      <label className="text-[10px] font-semibold text-slate-600">{lbl}</label>
                      <div className="flex items-center gap-1">
                        <input
                          type="color"
                          disabled={!canEdit}
                          value={(cardStyle as any)[key] || defHex}
                          onChange={(e) =>
                            updateScreen({ cardStyle: { ...cardStyle, [key]: e.target.value } })
                          }
                          className="w-6 h-6 rounded border-0 cursor-pointer"
                        />
                        <input
                          type="text"
                          disabled={!canEdit}
                          value={(cardStyle as any)[key] || defHex}
                          onChange={(e) =>
                            updateScreen({ cardStyle: { ...cardStyle, [key]: e.target.value } })
                          }
                          className="w-full text-[10px] font-mono border border-slate-200 rounded px-1.5 py-1 bg-white"
                        />
                      </div>
                    </div>
                  ))}
                </div>

                <div className="grid grid-cols-3 gap-2 text-xs">
                  <div>
                    <label className="text-[10px] font-semibold text-slate-600">Radius</label>
                    <input
                      type="number"
                      disabled={!canEdit}
                      value={cardStyle.radius ?? 14}
                      onChange={(e) =>
                        updateScreen({ cardStyle: { ...cardStyle, radius: Number(e.target.value) } })
                      }
                      className="w-full border border-slate-200 rounded px-2 py-1 bg-white"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-semibold text-slate-600">Padding</label>
                    <input
                      type="number"
                      disabled={!canEdit}
                      value={cardStyle.padding ?? 12}
                      onChange={(e) =>
                        updateScreen({ cardStyle: { ...cardStyle, padding: Number(e.target.value) } })
                      }
                      className="w-full border border-slate-200 rounded px-2 py-1 bg-white"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-semibold text-slate-600">Btn Radius</label>
                    <input
                      type="number"
                      disabled={!canEdit}
                      value={cardStyle.buttonRadius ?? 10}
                      onChange={(e) =>
                        updateScreen({
                          cardStyle: { ...cardStyle, buttonRadius: Number(e.target.value) },
                        })
                      }
                      className="w-full border border-slate-200 rounded px-2 py-1 bg-white"
                    />
                  </div>
                </div>
              </div>
            </div>
          ) : !selectedBlock ? (
            <div className="p-6 text-center text-xs text-slate-500 bg-slate-50 rounded-lg">
              Click any block on the Phone Preview or Layers panel, or switch to <b>Bg & Cards</b> to design backgrounds & cards.
            </div>
          ) : selectedBlock.locked ? (
            <div className="p-4 bg-amber-50 border border-amber-200 rounded-xl space-y-2">
              <div className="flex items-center gap-2 text-amber-800 font-bold text-xs">
                <Lock className="w-4 h-4" /> Protected System Slot
              </div>
              <p className="text-xs text-amber-700">
                {selectedBlock.protectedReason || 'This critical flow is enforced by backend services.'}
              </p>
            </div>
          ) : (
            <>
              <div className="flex flex-wrap gap-1 border-b border-slate-200 pb-2">
                {(['content', 'layout', 'style', 'data', 'actions', 'visibility', 'states', 'tracking'] as const).map(
                  (t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setInspectorTab(t)}
                      className={`px-2 py-1 rounded text-[11px] font-semibold capitalize ${
                        inspectorTab === t
                          ? 'bg-blue-600 text-white'
                          : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                      }`}
                    >
                      {t}
                    </button>
                  )
                )}
              </div>

              <div className="space-y-2.5 max-h-[480px] overflow-y-auto pr-1">
                <div className="space-y-1">
                  <label className="text-[11px] font-semibold text-slate-600">Block Label</label>
                  <input
                    type="text"
                    disabled={!canEdit}
                    value={selectedBlock.label}
                    onChange={(e) =>
                      updateBlock(selectedBlock.id, (b) => ({ ...b, label: e.target.value }))
                    }
                    className="w-full text-xs border border-slate-200 rounded-lg px-2.5 py-1.5"
                  />
                </div>

                {/* Specialized Rich Editors for Image/GIF, HTML, and Custom Code */}
                {inspectorTab === 'content' && (selectedBlock.type === 'image_gif' || selectedBlock.type === 'custom_image') && (
                  <div className="space-y-2 p-2.5 bg-slate-50 border border-slate-200 rounded-lg">
                    <div className="text-[11px] font-bold text-slate-700">Upload Image or Animated GIF</div>
                    <ImageUpload
                      value={selectedBlock.content?.imageUrl || ''}
                      onChange={(url) =>
                        updateBlock(selectedBlock.id, (b) => ({
                          ...b,
                          content: { ...b.content, imageUrl: url },
                        }))
                      }
                    />
                  </div>
                )}

                {inspectorTab === 'style' && selectedBlock.type === 'custom_card' && (
                  <div className="space-y-2 p-2.5 bg-slate-50 border border-slate-200 rounded-lg">
                    <div className="text-[11px] font-bold text-slate-700">Card Background Image / GIF</div>
                    <ImageUpload
                      value={selectedBlock.style?.bgImageUrl || ''}
                      onChange={(url) =>
                        updateBlock(selectedBlock.id, (b) => ({
                          ...b,
                          style: { ...b.style, bgType: 'gif', bgImageUrl: url },
                        }))
                      }
                    />
                  </div>
                )}

                {inspectorTab === 'content' && selectedBlock.type === 'html_block' && (
                  <div className="space-y-2">
                    <div className="flex flex-wrap gap-1">
                      {HTML_BLOCK_TEMPLATES.map((tpl) => (
                        <button
                          key={tpl.id}
                          type="button"
                          disabled={!canEdit}
                          onClick={() =>
                            updateBlock(selectedBlock.id, (b) => ({
                              ...b,
                              content: { ...b.content, html: tpl.html, css: tpl.css },
                              layout: { ...b.layout, height: tpl.height },
                            }))
                          }
                          className="px-2 py-1 text-[10px] font-bold bg-blue-50 text-blue-700 rounded border border-blue-200"
                        >
                          Template: {tpl.name}
                        </button>
                      ))}
                    </div>
                    <div>
                      <label className="text-[11px] font-semibold text-slate-600">HTML Markup</label>
                      <textarea
                        rows={5}
                        disabled={!canEdit}
                        value={String(selectedBlock.content?.html || '')}
                        onChange={(e) =>
                          updateBlock(selectedBlock.id, (b) => ({
                            ...b,
                            content: { ...b.content, html: e.target.value },
                          }))
                        }
                        className="w-full text-[11px] font-mono border border-slate-200 rounded-lg p-2 bg-slate-900 text-emerald-300"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-semibold text-slate-600">CSS Styles</label>
                      <textarea
                        rows={4}
                        disabled={!canEdit}
                        value={String(selectedBlock.content?.css || '')}
                        onChange={(e) =>
                          updateBlock(selectedBlock.id, (b) => ({
                            ...b,
                            content: { ...b.content, css: e.target.value },
                          }))
                        }
                        className="w-full text-[11px] font-mono border border-slate-200 rounded-lg p-2 bg-slate-900 text-sky-300"
                      />
                    </div>
                  </div>
                )}

                {inspectorTab === 'content' && selectedBlock.type === 'code_widget' && (
                  <div className="space-y-2">
                    <div className="flex flex-wrap gap-1">
                      {CODE_WIDGET_TEMPLATES.map((tpl) => (
                        <button
                          key={tpl.id}
                          type="button"
                          disabled={!canEdit}
                          onClick={() =>
                            updateBlock(selectedBlock.id, (b) => ({
                              ...b,
                              content: { ...b.content, codeTree: tpl.tree },
                            }))
                          }
                          className="px-2 py-1 text-[10px] font-bold bg-purple-50 text-purple-700 rounded border border-purple-200"
                        >
                          {tpl.name}
                        </button>
                      ))}
                    </div>
                    <label className="text-[11px] font-semibold text-slate-600">
                      Native UI Code Tree (JSON DSL)
                    </label>
                    <textarea
                      rows={11}
                      disabled={!canEdit}
                      value={JSON.stringify(selectedBlock.content?.codeTree || {}, null, 2)}
                      onChange={(e) => {
                        try {
                          const parsed = JSON.parse(e.target.value);
                          updateBlock(selectedBlock.id, (b) => ({
                            ...b,
                            content: { ...b.content, codeTree: parsed },
                          }));
                        } catch {}
                      }}
                      className="w-full text-[11px] font-mono border border-slate-200 rounded-lg p-2 bg-slate-900 text-amber-200"
                    />
                  </div>
                )}

                {inspectorTab === 'tracking' ? (
                  <div className="space-y-2">
                    <div className="space-y-1">
                      <label className="text-[11px] font-semibold text-slate-600">Stable Block ID</label>
                      <input
                        type="text"
                        disabled
                        value={selectedBlock.tracking.blockId}
                        className="w-full text-xs font-mono bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5"
                      />
                    </div>
                    <label className="flex items-center gap-2 text-xs">
                      <input
                        type="checkbox"
                        disabled={!canEdit}
                        checked={selectedBlock.tracking.trackImpression}
                        onChange={(e) =>
                          updateBlock(selectedBlock.id, (b) => ({
                            ...b,
                            tracking: { ...b.tracking, trackImpression: e.target.checked },
                          }))
                        }
                      />
                      Track Block Impressions
                    </label>
                    <label className="flex items-center gap-2 text-xs">
                      <input
                        type="checkbox"
                        disabled={!canEdit}
                        checked={selectedBlock.tracking.trackTap}
                        onChange={(e) =>
                          updateBlock(selectedBlock.id, (b) => ({
                            ...b,
                            tracking: { ...b.tracking, trackTap: e.target.checked },
                          }))
                        }
                      />
                      Track Block Taps
                    </label>
                  </div>
                ) : (
                  Object.entries((selectedBlock as any)[inspectorTab] || {}).map(([fieldKey, fieldVal]) => {
                    if (
                      inspectorTab === 'content' &&
                      ((selectedBlock.type === 'html_block' && (fieldKey === 'html' || fieldKey === 'css')) ||
                        (selectedBlock.type === 'code_widget' && fieldKey === 'codeTree'))
                    ) {
                      return null;
                    }
                    if (Array.isArray(fieldVal) || (typeof fieldVal === 'object' && fieldVal !== null)) {
                      return (
                        <div key={fieldKey} className="space-y-1">
                          <label className="text-[11px] font-semibold text-slate-600">{fieldKey} (JSON)</label>
                          <textarea
                            rows={4}
                            disabled={!canEdit}
                            value={JSON.stringify(fieldVal, null, 2)}
                            onChange={(e) => {
                              try {
                                const parsed = JSON.parse(e.target.value);
                                updateBlock(selectedBlock.id, (b) => ({
                                  ...b,
                                  [inspectorTab]: { ...(b as any)[inspectorTab], [fieldKey]: parsed },
                                }));
                              } catch {}
                            }}
                            className="w-full text-[11px] font-mono border border-slate-200 rounded-lg p-2"
                          />
                        </div>
                      );
                    }
                    if (typeof fieldVal === 'boolean') {
                      return (
                        <label key={fieldKey} className="flex items-center gap-2 text-xs">
                          <input
                            type="checkbox"
                            disabled={!canEdit}
                            checked={fieldVal}
                            onChange={(e) =>
                              updateBlock(selectedBlock.id, (b) => ({
                                ...b,
                                [inspectorTab]: { ...(b as any)[inspectorTab], [fieldKey]: e.target.checked },
                              }))
                            }
                          />
                          {fieldKey}
                        </label>
                      );
                    }
                    const isColorField =
                      typeof fieldVal === 'string' &&
                      (fieldKey.toLowerCase().includes('color') ||
                        fieldKey.toLowerCase().includes('bg') ||
                        fieldKey.toLowerCase().includes('gradient'));
                    const isRouteField =
                      typeof fieldVal === 'string' &&
                      (fieldKey.toLowerCase().includes('route') || fieldKey === 'actionUrl');
                    if (isRouteField) {
                      return (
                        <div key={fieldKey} className="space-y-1">
                          <label className="text-[11px] font-semibold text-slate-600">{fieldKey}</label>
                          <RouteSelect
                            disabled={!canEdit}
                            value={String(fieldVal ?? '')}
                            emptyLabel="-- Select App Path --"
                            onChange={(nextRoute) =>
                              updateBlock(selectedBlock.id, (b) => ({
                                ...b,
                                [inspectorTab]: { ...(b as any)[inspectorTab], [fieldKey]: nextRoute },
                              }))
                            }
                          />
                        </div>
                      );
                    }
                    return (
                      <div key={fieldKey} className="space-y-1">
                        <label className="text-[11px] font-semibold text-slate-600">{fieldKey}</label>
                        <div className="flex items-center gap-1.5">
                          {isColorField && /^#[0-9a-fA-F]{6}$/.test(fieldVal) && (
                            <input
                              type="color"
                              disabled={!canEdit}
                              value={fieldVal}
                              onChange={(e) =>
                                updateBlock(selectedBlock.id, (b) => ({
                                  ...b,
                                  [inspectorTab]: { ...(b as any)[inspectorTab], [fieldKey]: e.target.value },
                                }))
                              }
                              className="w-7 h-7 rounded border-0 cursor-pointer shrink-0"
                            />
                          )}
                          <input
                            type={typeof fieldVal === 'number' ? 'number' : 'text'}
                            disabled={!canEdit}
                            value={String(fieldVal ?? '')}
                            onChange={(e) => {
                              const val =
                                typeof fieldVal === 'number' ? Number(e.target.value) : e.target.value;
                              updateBlock(selectedBlock.id, (b) => ({
                                ...b,
                                [inspectorTab]: { ...(b as any)[inspectorTab], [fieldKey]: val },
                              }));
                            }}
                            className="w-full text-xs border border-slate-200 rounded-lg px-2.5 py-1.5"
                          />
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </>
          )}
        </div>
      </div>

      {/* Bottom Status & Validation Bar */}
      <div className="bg-white border border-slate-200 rounded-xl px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-3 text-slate-600">
          <span className="font-mono">
            Path: {screen?.id} {selectedBlock ? `> ${selectedBlock.id}` : ''}
          </span>
          <span>•</span>
          <span>Draft Rev: v{revision}</span>
          <span>•</span>
          <span className={dirty ? 'text-amber-600 font-semibold' : 'text-emerald-600 font-semibold'}>
            {dirty ? 'Unsaved changes' : 'Synced with backend'}
          </span>
        </div>
        <div className="flex items-center gap-2">
          {validationIssues.length === 0 ? (
            <span className="flex items-center gap-1 text-emerald-600 font-semibold">
              <CheckCircle2 className="w-3.5 h-3.5" /> 0 QA Warnings
            </span>
          ) : (
            <span className="flex items-center gap-1 text-amber-600 font-semibold">
              <AlertTriangle className="w-3.5 h-3.5" /> {validationIssues.length} QA Notice(s)
            </span>
          )}
        </div>
      </div>
    </div>
  );
}

interface ScreenManagerProps {
  bundle: StudioBundle;
  checklist: Record<string, boolean>;
  liveState?: StudioLiveState | null;
  onRefreshLiveState?: () => void;
  onToggleCheck: (key: string) => void;
  onOpenInEditor: (screenId: string, cardKey?: string) => void;
  canEdit: boolean;
}

export function ScreenManagerModule({
  bundle,
  checklist,
  liveState,
  onRefreshLiveState,
  onToggleCheck,
  onOpenInEditor,
  canEdit,
}: ScreenManagerProps) {
  const [search, setSearch] = useState('');
  const [activeGroupId, setActiveGroupId] = useState<string>('all');
  const [previewLang, setPreviewLang] = useState<'en' | 'hi'>('en');
  const [previewStudent, setPreviewStudent] = useState<StudioStudentState>('all');

  const totalChecked = Object.values(checklist).filter(Boolean).length;
  const totalItems = SCREEN_GROUP_CHECKLISTS.reduce((acc, g) => acc + g.items.length, 0);

  const filtered = SCREEN_GROUP_CHECKLISTS.filter(
    (g) =>
      (activeGroupId === 'all' || g.id === activeGroupId) &&
      (!search.trim() ||
        g.title.toLowerCase().includes(search.toLowerCase()) ||
        g.items.some((i) => i.label.toLowerCase().includes(search.toLowerCase())))
  );

  const screenLiveBadge = (screenId: string): string => {
    const c = liveState?.counts;
    if (!c) return 'Syncing live state...';
    switch (screenId) {
      case 'splash_onboarding':
        return `Active Icon: ${liveState?.activeIcon?.iconKey || 'default'} • Update Target #${
          liveState?.appUpdate?.latestBuildNumber || 77
        }`;
      case 'auth_login':
        return `${c.users} Registered Students • ${c.examGoals} Exam Goals`;
      case 'home':
        return `${c.banners} Banners • ${c.courses} Courses • ${c.doubts} Doubts`;
      case 'batches':
        return `${c.batches} Live Batches • ${c.examGoals} Goals`;
      case 'my_courses':
        return `${c.courses} Active Courses in DB`;
      case 'live_downloads':
        return `${c.liveClasses} Live Sessions Scheduled`;
      case 'tests_home':
        return `${c.tests} Standard Mock Tests Live`;
      case 'paid_test_series':
        return `${c.premiumTests} Paid Test Series Live`;
      case 'checkout':
        return `${c.purchases} Orders Processed`;
      case 'doubts_alerts':
        return `${c.doubts} Doubts • ${c.notifications} Alerts Sent`;
      case 'profile':
        return `${c.users} Student Profiles`;
      default:
        return `${c.courses + c.batches + c.tests + c.premiumTests} Searchable Items`;
    }
  };

  return (
    <div className="space-y-4">
      {/* Live Backend Telemetry Banner */}
      <div className="bg-gradient-to-r from-slate-900 to-blue-950 text-white rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            <h2 className="text-sm font-extrabold">
              Real-Time App Screens Mirror (12 Screen Groups — Live VPS Data)
            </h2>
          </div>
          <p className="text-xs text-slate-300">
            Click any default card directly inside a screen or pick its pill below to open full Background, Media/GIF, Color &amp; Code Customization.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs">
          {liveState && (
            <div className="flex flex-wrap gap-1.5">
              <span className="px-2 py-1 rounded bg-white/10 font-mono">Users: {liveState.counts.users}</span>
              <span className="px-2 py-1 rounded bg-white/10 font-mono">Batches: {liveState.counts.batches}</span>
              <span className="px-2 py-1 rounded bg-white/10 font-mono">Tests: {liveState.counts.tests}</span>
              <span className="px-2 py-1 rounded bg-white/10 font-mono">Paid Series: {liveState.counts.premiumTests}</span>
              <span className="px-2 py-1 rounded bg-white/10 font-mono">Icon: {liveState.activeIcon?.iconKey || 'default'}</span>
            </div>
          )}
          {onRefreshLiveState && (
            <button
              type="button"
              onClick={onRefreshLiveState}
              className="px-2.5 py-1.5 rounded-lg bg-blue-600 text-white font-bold hover:bg-blue-500"
            >
              Sync Live State
            </button>
          )}
        </div>
      </div>

      {/* Filters & Preview State Controls */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-bold text-slate-900">Screen Manager &amp; QA Directory ({totalChecked}/{totalItems} verified)</h3>
          <p className="text-[11px] text-slate-500">
            Showing live rendered screens powered by PostgreSQL records + Studio overrides.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="text"
            placeholder="Search screen or feature..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="text-xs border border-slate-200 rounded-lg px-3 py-1.5 w-48"
          />
          <select
            value={activeGroupId}
            onChange={(e) => setActiveGroupId(e.target.value)}
            className="text-xs border border-slate-200 rounded-lg px-2.5 py-1.5"
          >
            <option value="all">All 12 Groups</option>
            {SCREEN_GROUP_CHECKLISTS.map((g) => (
              <option key={g.id} value={g.id}>
                {g.title}
              </option>
            ))}
          </select>
          <select
            value={previewStudent}
            onChange={(e) => setPreviewStudent(e.target.value as StudioStudentState)}
            className="text-xs border border-slate-200 rounded-lg px-2 py-1.5 font-semibold"
          >
            <option value="all">Show: All Users</option>
            <option value="enrolled">Show: Enrolled</option>
            <option value="paid">Show: Paid Owner</option>
            <option value="new">Show: New Student</option>
            <option value="guest">Show: Guest</option>
            <option value="expired">Show: Expired</option>
          </select>
          <select
            value={previewLang}
            onChange={(e) => setPreviewLang(e.target.value as any)}
            className="text-xs border border-slate-200 rounded-lg px-2 py-1.5 font-semibold"
          >
            <option value="en">EN</option>
            <option value="hi">HI</option>
          </select>
        </div>
      </div>

      {/* All 12 Screens Real Live Preview Cards */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        {filtered.map((grp) => {
          const scr = bundle.screens[grp.screenId];
          const grpChecked = grp.items.filter((i) => checklist[i.key]).length;
          const defaultCards = SCREEN_DEFAULT_CARDS[grp.screenId] || [];
          const customCardsCount = Object.keys(scr?.itemOverrides || {}).length;
          return (
            <div key={grp.id} className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3 shadow-xs">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-sm font-bold text-slate-900">{grp.title}</h3>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                      {scr?.supportStatus || 'editable'}
                    </span>
                    {customCardsCount > 0 && (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-violet-100 text-violet-700">
                        {customCardsCount} Customized Card(s)
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5">
                    Route: <code className="bg-slate-100 px-1 rounded">{scr?.route}</code> • {grpChecked}/{grp.items.length} QA
                  </div>
                  <div className="text-[11px] font-semibold text-emerald-700 mt-0.5">
                    Live Backend: {screenLiveBadge(grp.screenId)}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onOpenInEditor(grp.screenId)}
                  className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-bold hover:bg-blue-700 shrink-0"
                >
                  <Wrench className="w-3.5 h-3.5" /> Full Customize
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-start pt-2 border-t border-slate-100">
                {/* Real Scaled Interactive Phone Preview */}
                <div className="md:col-span-5 flex justify-center bg-slate-50 rounded-xl p-2 border border-slate-100 overflow-hidden">
                  <div
                    className="origin-top"
                    style={{
                      width: 365,
                      height: 360,
                      transform: 'scale(0.54)',
                      transformOrigin: 'top center',
                      marginBottom: -280,
                    }}
                  >
                    <PhonePreview
                      bundle={bundle}
                      screenId={grp.screenId}
                      selectedBlockId={null}
                      onSelectBlock={() => onOpenInEditor(grp.screenId)}
                      onSelectCardKey={(cardKey) => onOpenInEditor(grp.screenId, cardKey)}
                      liveState={liveState}
                      device="standard"
                      lang={previewLang}
                      studentState={previewStudent}
                      networkState="online"
                      onChangeScreen={(target) => onOpenInEditor(target)}
                    />
                  </div>
                </div>

                {/* Right side: Selectable Default Cards + Checklist */}
                <div className="md:col-span-7 space-y-3">
                  <div className="space-y-1.5">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                      Individual Default Cards (Click to Customize Card + BG + Code)
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {defaultCards.map((c) => {
                        const isCustomized = Boolean(scr?.itemOverrides?.[c.key]);
                        return (
                          <button
                            key={c.key}
                            type="button"
                            onClick={() => onOpenInEditor(grp.screenId, c.key)}
                            className={`px-2 py-1 rounded-lg border text-[11px] font-semibold transition-colors ${
                              isCustomized
                                ? 'bg-violet-50 border-violet-300 text-violet-800 hover:bg-violet-100'
                                : 'bg-white border-slate-200 text-slate-700 hover:border-blue-400 hover:text-blue-700'
                            }`}
                          >
                            {c.label} {isCustomized ? '★' : ''}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1 max-h-[245px] overflow-y-auto pr-1">
                    {grp.items.map((item) => (
                      <label
                        key={item.key}
                        className={`flex items-center gap-1.5 px-2 py-1 rounded-lg text-[11px] cursor-pointer border ${
                          checklist[item.key]
                            ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                            : 'bg-slate-50 border-slate-200 text-slate-700'
                        }`}
                      >
                        <input
                          type="checkbox"
                          disabled={!canEdit}
                          checked={Boolean(checklist[item.key])}
                          onChange={() => onToggleCheck(item.key)}
                        />
                        <span className="truncate">{item.label}</span>
                      </label>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
