'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Code2,
  Copy,
  Download,
  Image as ImageIcon,
  Layers,
  Loader2,
  Paintbrush,
  RefreshCw,
  Save,
  Sparkles,
  Upload,
  Wand2,
} from 'lucide-react';
import { toast } from 'sonner';
import { ApiService } from '@/lib/api-service';
import {
  AUTO_OCCASION_TEMPLATES,
  autoGenerateIconMetadata,
  extractPaletteFromImageDataUrl,
  generateRandomizedDesignSpec,
} from './icon-auto-gen';

export interface IconDesignSpec {
  iconKey: string;
  labelEn: string;
  labelHi: string;
  bgType: 'solid' | 'linear' | 'radial' | 'image';
  bgColor1: string;
  bgColor2: string;
  bgColor3: string;
  bgAngle: number;
  bgImageDataUrl: string;
  fgMode: 'nsc_logo' | 'upload_image' | 'svg_code';
  fgImageDataUrl: string;
  svgCode: string;
  insetPct: number;
  fgScale: number;
  overlayStyle: 'none' | 'sparkles' | 'diyas' | 'confetti' | 'glow_ring';
  badgeText: string;
  badgeBg: string;
  badgeTextColor: string;
  badgePosition: 'top-right' | 'bottom-right' | 'top-left';
  showSafeZone: boolean;
}

const DEFAULT_SVG_TEMPLATES: Array<{ id: string; name: string; svg: string }> = [
  {
    id: 'nsc_crest',
    name: 'NSC Shield Crest',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256">
  <path d="M128 20 L216 56 V126 C216 182 178 224 128 240 C78 224 40 182 40 126 V56 Z" fill="#FFFFFF" fill-opacity="0.18" stroke="#FFFFFF" stroke-width="8"/>
  <path d="M78 168 V88 H102 L154 140 V88 H178 V168 H154 L102 116 V168 Z" fill="#FFFFFF"/>
</svg>`,
  },
  {
    id: 'diwali_diya',
    name: 'Diwali Diya & Flame',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256">
  <path d="M128 42 C148 76 152 102 128 122 C104 102 108 76 128 42 Z" fill="#FFF59D"/>
  <path d="M128 66 C138 86 140 104 128 116 C116 104 118 86 128 66 Z" fill="#F97316"/>
  <path d="M52 132 H204 C196 176 164 202 128 202 C92 202 60 176 52 132 Z" fill="#FFFFFF"/>
  <rect x="86" y="206" width="84" height="14" rx="7" fill="#FDE047"/>
</svg>`,
  },
  {
    id: 'trophy_star',
    name: 'Toppers Trophy',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256">
  <path d="M80 56 H176 V112 C176 144 155 168 128 168 C101 168 80 144 80 112 Z" fill="#FFFFFF"/>
  <path d="M80 72 H52 C52 104 64 120 80 120 M176 72 H204 C204 104 192 120 176 120" fill="none" stroke="#FDE047" stroke-width="10"/>
  <rect x="116" y="168" width="24" height="28" fill="#FFFFFF"/>
  <rect x="88" y="196" width="80" height="16" rx="8" fill="#FDE047"/>
</svg>`,
  },
];

const DESIGN_PRESETS: Array<{ id: string; name: string; patch: Partial<IconDesignSpec> }> = [
  {
    id: 'diwali',
    name: 'Diwali Gold',
    patch: {
      iconKey: 'diwali_custom',
      labelEn: 'Diwali Special',
      labelHi: 'दिवाली विशेष',
      bgType: 'radial',
      bgColor1: '#FDE047',
      bgColor2: '#F59E0B',
      bgColor3: '#9A3412',
      overlayStyle: 'diyas',
      badgeText: '',
    },
  },
  {
    id: 'holi',
    name: 'Holi Gulal',
    patch: {
      iconKey: 'holi_custom',
      labelEn: 'Holi Celebration',
      labelHi: 'होली उत्सव',
      bgType: 'linear',
      bgColor1: '#EC4899',
      bgColor2: '#8B5CF6',
      bgColor3: '#06B6D4',
      bgAngle: 135,
      overlayStyle: 'confetti',
      badgeText: '',
    },
  },
  {
    id: 'new_year',
    name: 'New Year Gold',
    patch: {
      iconKey: 'new_year_2027',
      labelEn: 'New Year 2027',
      labelHi: 'नव वर्ष 2027',
      bgType: 'linear',
      bgColor1: '#0F172A',
      bgColor2: '#1E3A8A',
      bgColor3: '#176CAB',
      bgAngle: 135,
      overlayStyle: 'sparkles',
      badgeText: '2027',
      badgeBg: '#F59E0B',
      badgeTextColor: '#0F172A',
    },
  },
  {
    id: 'republic_day',
    name: 'Republic Day',
    patch: {
      iconKey: 'republic_day',
      labelEn: 'Republic Day',
      labelHi: 'गणतंत्र दिवस',
      bgType: 'linear',
      bgColor1: '#FF9933',
      bgColor2: '#1E3A8A',
      bgColor3: '#138808',
      bgAngle: 180,
      overlayStyle: 'glow_ring',
      badgeText: '26 JAN',
      badgeBg: '#FFFFFF',
      badgeTextColor: '#1E3A8A',
    },
  },
];

const INITIAL_SPEC: IconDesignSpec = {
  iconKey: 'custom_festival',
  labelEn: 'Festival Special Icon',
  labelHi: 'उत्सव विशेष आइकन',
  bgType: 'linear',
  bgColor1: '#176CAB',
  bgColor2: '#1E3A8A',
  bgColor3: '#FA7A19',
  bgAngle: 135,
  bgImageDataUrl: '',
  fgMode: 'nsc_logo',
  fgImageDataUrl: '',
  svgCode: DEFAULT_SVG_TEMPLATES[0].svg,
  insetPct: 16,
  fgScale: 1.0,
  overlayStyle: 'sparkles',
  badgeText: '',
  badgeBg: '#FA7A19',
  badgeTextColor: '#FFFFFF',
  badgePosition: 'top-right',
  showSafeZone: false,
};

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Failed to read image file'));
    reader.readAsDataURL(file);
  });
}

function loadImg(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = (e) => reject(e);
    img.src = src;
  });
}

function generateAndroidAdaptiveXml(spec: IconDesignSpec): string {
  const safeKey = (spec.iconKey || 'custom')
    .toLowerCase()
    .replace(/[^a-z0-9_]/g, '_')
    .replace(/^_+|_+$/g, '') || 'custom';
  const aliasName =
    '.MainActivity' +
    safeKey
      .split('_')
      .map((w) => (w ? w[0].toUpperCase() + w.slice(1) : ''))
      .join('');

  const bgDrawableXml =
    spec.bgType === 'solid'
      ? `<!-- res/values/colors.xml -->\n<color name="ic_launcher_bg_${safeKey}">${spec.bgColor1}</color>`
      : spec.bgType === 'radial'
        ? `<!-- res/drawable/ic_launcher_bg_${safeKey}.xml -->
<vector xmlns:android="http://schemas.android.com/apk/res/android"
    xmlns:aapt="http://schemas.android.com/aapt"
    android:width="108dp" android:height="108dp"
    android:viewportWidth="108" android:viewportHeight="108">
  <path android:pathData="M0,0h108v108h-108z">
    <aapt:attr name="android:fillColor">
      <gradient android:type="radial" android:centerX="54" android:centerY="54"
          android:gradientRadius="72"
          android:startColor="${spec.bgColor1}"
          android:centerColor="${spec.bgColor2}"
          android:endColor="${spec.bgColor3}" />
    </aapt:attr>
  </path>
</vector>`
        : `<!-- res/drawable/ic_launcher_bg_${safeKey}.xml -->
<vector xmlns:android="http://schemas.android.com/apk/res/android"
    xmlns:aapt="http://schemas.android.com/aapt"
    android:width="108dp" android:height="108dp"
    android:viewportWidth="108" android:viewportHeight="108">
  <path android:pathData="M0,0h108v108h-108z">
    <aapt:attr name="android:fillColor">
      <gradient android:type="linear" android:startX="0" android:startY="0"
          android:endX="108" android:endY="108"
          android:startColor="${spec.bgColor1}"
          android:centerColor="${spec.bgColor2}"
          android:endColor="${spec.bgColor3}" />
    </aapt:attr>
  </path>
</vector>`;

  const bgRef = spec.bgType === 'solid' ? `@color/ic_launcher_bg_${safeKey}` : `@drawable/ic_launcher_bg_${safeKey}`;

  return `${bgDrawableXml}

<!-- res/mipmap-anydpi-v26/launcher_icon_${safeKey}.xml -->
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
  <background android:drawable="${bgRef}" />
  <foreground>
    <inset android:drawable="@drawable/ic_launcher_foreground" android:inset="${spec.insetPct}%" />
  </foreground>
  <monochrome android:drawable="@drawable/ic_launcher_monochrome" />
</adaptive-icon>

<!-- AndroidManifest.xml -->
<activity-alias
    android:name="${aliasName}"
    android:enabled="false"
    android:exported="true"
    android:icon="@mipmap/launcher_icon_${safeKey}"
    android:roundIcon="@mipmap/launcher_icon_${safeKey}"
    android:label="NSC Classes"
    android:targetActivity=".MainActivity">
  <intent-filter>
    <action android:name="android.intent.action.MAIN" />
    <category android:name="android.intent.category.LAUNCHER" />
  </intent-filter>
</activity-alias>`;
}

export function IconDesignStudio({
  existingIcons,
  initialSpec,
  canEdit,
  onSaved,
}: {
  existingIcons: any[];
  initialSpec?: Partial<IconDesignSpec> | null;
  canEdit: boolean;
  onSaved: () => Promise<void>;
}) {
  const [spec, setSpec] = useState<IconDesignSpec>({ ...INITIAL_SPEC, ...(initialSpec || {}) });
  const [autoSyncTech, setAutoSyncTech] = useState(true);
  const [showTechIdentity, setShowTechIdentity] = useState(false);
  const [codeTab, setCodeTab] = useState<'svg' | 'android_xml' | 'json'>('android_xml');
  const [renderedDataUrl, setRenderedDataUrl] = useState<string>('');
  const [saving, setSaving] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const existingKeys = useMemo(
    () => (existingIcons || []).map((i) => String(i.iconKey || '')).filter(Boolean),
    [existingIcons]
  );

  useEffect(() => {
    if (initialSpec) {
      setSpec((prev) => ({ ...prev, ...initialSpec }));
      if (initialSpec.iconKey && initialSpec.iconKey !== 'custom_festival') {
        setAutoSyncTech(false);
      }
    }
  }, [initialSpec]);

  const androidXml = useMemo(() => generateAndroidAdaptiveXml(spec), [spec]);

  const applyAutoGenerateFull = (templateId?: string) => {
    if (templateId) {
      const tpl = AUTO_OCCASION_TEMPLATES.find((t) => t.id === templateId);
      if (tpl) {
        const meta = autoGenerateIconMetadata({
          englishName: tpl.spec.labelEn || tpl.name,
          existingKeys,
        });
        setSpec((prev) => ({
          ...prev,
          ...tpl.spec,
          iconKey: meta.iconKey,
          labelEn: meta.labelEn,
          labelHi: meta.labelHi,
        }));
        setAutoSyncTech(true);
        toast.success(`Auto-generated "${meta.labelEn}" (${meta.iconKey})`);
        return;
      }
    }
    const patch = generateRandomizedDesignSpec(existingKeys);
    setSpec((prev) => ({ ...prev, ...patch }));
    setAutoSyncTech(true);
    toast.success(`Auto-generated "${patch.labelEn}" (${patch.iconKey})`);
  };

  const handleDownloadAndroidBundle = () => {
    const cleanKey = spec.iconKey.toLowerCase().replace(/[^a-z0-9_]/g, '_') || 'custom';
    const bundle = {
      generatedAt: new Date().toISOString(),
      iconKey: cleanKey,
      labelEn: spec.labelEn,
      labelHi: spec.labelHi,
      manifestAlias: androidXml.slice(androidXml.indexOf('<!-- AndroidManifest.xml -->')),
      adaptiveIconXml: androidXml,
      svgSource: spec.svgCode,
      designSpec: { ...spec, showSafeZone: false },
    };
    const blob = new Blob([JSON.stringify(bundle, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `android_icon_bundle_${cleanKey}.json`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success(`Downloaded auto-generated bundle for ${cleanKey}`);
  };

  const renderCanvas = useCallback(async () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const size = 512;
    canvas.width = size;
    canvas.height = size;
    ctx.clearRect(0, 0, size, size);

    // 1. Background
    if (spec.bgType === 'solid') {
      ctx.fillStyle = spec.bgColor1;
      ctx.fillRect(0, 0, size, size);
    } else if (spec.bgType === 'radial') {
      const g = ctx.createRadialGradient(size / 2, size / 2, 16, size / 2, size / 2, size * 0.65);
      g.addColorStop(0, spec.bgColor1);
      g.addColorStop(0.55, spec.bgColor2);
      g.addColorStop(1, spec.bgColor3);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, size, size);
    } else if (spec.bgType === 'image' && spec.bgImageDataUrl) {
      ctx.fillStyle = spec.bgColor1;
      ctx.fillRect(0, 0, size, size);
      try {
        const bgImg = await loadImg(spec.bgImageDataUrl);
        ctx.drawImage(bgImg, 0, 0, size, size);
      } catch (_) {}
    } else {
      const rad = (spec.bgAngle * Math.PI) / 180;
      const cx = size / 2;
      const cy = size / 2;
      const dx = Math.cos(rad) * cx;
      const dy = Math.sin(rad) * cy;
      const g = ctx.createLinearGradient(cx - dx, cy - dy, cx + dx, cy + dy);
      g.addColorStop(0, spec.bgColor1);
      g.addColorStop(0.5, spec.bgColor2);
      g.addColorStop(1, spec.bgColor3);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, size, size);
    }

    // 2. Decorative Overlays
    if (spec.overlayStyle === 'sparkles') {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
      const pts = [
        [0.18, 0.2, 8],
        [0.82, 0.22, 7],
        [0.2, 0.8, 6],
        [0.8, 0.82, 9],
        [0.5, 0.14, 5],
      ];
      for (const [nx, ny, r] of pts) {
        ctx.beginPath();
        ctx.arc(nx * size, ny * size, r, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (spec.overlayStyle === 'diyas') {
      ctx.fillStyle = 'rgba(255, 245, 157, 0.35)';
      for (const [nx, ny] of [[0.18, 0.2], [0.82, 0.2], [0.18, 0.82], [0.82, 0.82]]) {
        ctx.beginPath();
        ctx.arc(nx * size, ny * size, 28, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (spec.overlayStyle === 'confetti') {
      const colors = ['#FACC15', '#22C55E', '#38BDF8', '#FB7185'];
      const spots = [
        [0.15, 0.22], [0.3, 0.14], [0.74, 0.16], [0.86, 0.28],
        [0.14, 0.74], [0.28, 0.86], [0.76, 0.84], [0.88, 0.7],
      ];
      spots.forEach(([nx, ny], i) => {
        ctx.fillStyle = colors[i % colors.length];
        ctx.save();
        ctx.translate(nx * size, ny * size);
        ctx.rotate((i * 25 * Math.PI) / 180);
        ctx.fillRect(-10, -4, 20, 8);
        ctx.restore();
      });
    } else if (spec.overlayStyle === 'glow_ring') {
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.32)';
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.arc(size / 2, size / 2, size * 0.38, 0, Math.PI * 2);
      ctx.stroke();
    }

    // 3. Foreground (NSC Logo / Uploaded Image / Custom SVG Code)
    const insetPx = (spec.insetPct / 100) * size;
    const fgBox = (size - insetPx * 2) * spec.fgScale;
    const fgOffset = (size - fgBox) / 2;

    try {
      let fgSrc = '';
      if (spec.fgMode === 'nsc_logo') {
        fgSrc = 'http://201.18.192.154:3001/icon-previews/default.png';
      } else if (spec.fgMode === 'upload_image' && spec.fgImageDataUrl) {
        fgSrc = spec.fgImageDataUrl;
      } else if (spec.fgMode === 'svg_code' && spec.svgCode.trim()) {
        fgSrc = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(spec.svgCode)}`;
      }
      if (fgSrc) {
        const fgImg = await loadImg(fgSrc);
        if (spec.fgMode === 'nsc_logo') {
          ctx.save();
          ctx.beginPath();
          ctx.arc(size / 2, size / 2, fgBox / 2, 0, Math.PI * 2);
          ctx.clip();
          ctx.drawImage(fgImg, fgOffset, fgOffset, fgBox, fgBox);
          ctx.restore();
        } else {
          ctx.drawImage(fgImg, fgOffset, fgOffset, fgBox, fgBox);
        }
      }
    } catch (_) {}

    // 4. Optional Corner Badge
    if (spec.badgeText.trim()) {
      const text = spec.badgeText.trim().slice(0, 10);
      ctx.font = 'bold 34px system-ui, sans-serif';
      const metrics = ctx.measureText(text);
      const padX = 22;
      const bw = metrics.width + padX * 2;
      const bh = 54;
      const bx =
        spec.badgePosition === 'top-left'
          ? 44
          : size - bw - 44;
      const by =
        spec.badgePosition === 'bottom-right'
          ? size - bh - 44
          : 44;

      ctx.fillStyle = spec.badgeBg || '#FA7A19';
      ctx.beginPath();
      ctx.roundRect(bx, by, bw, bh, 16);
      ctx.fill();

      ctx.fillStyle = spec.badgeTextColor || '#FFFFFF';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, bx + padX, by + bh / 2 + 2);
    }

    // 5. Optional Adaptive Safe Zone Overlay (for preview only)
    if (spec.showSafeZone) {
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.75)';
      ctx.setLineDash([10, 8]);
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(size / 2, size / 2, size * 0.34, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    try {
      setRenderedDataUrl(canvas.toDataURL('image/png'));
    } catch (_) {}
  }, [spec]);

  useEffect(() => {
    renderCanvas();
  }, [renderCanvas]);

  const handleSaveToLibrary = async () => {
    if (!canEdit) return;
    const cleanKey = spec.iconKey
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9_]/g, '_')
      .replace(/^_+|_+$/g, '');
    if (!cleanKey || cleanKey === 'default') {
      toast.error('Please enter a non-default iconKey (e.g. diwali_2027, exam_week).');
      return;
    }

    const canvas = canvasRef.current;
    if (!canvas) return;

    setSaving(true);
    try {
      const blob: Blob = await new Promise((resolve, reject) => {
        canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Canvas export failed'))), 'image/png');
      });
      const fd = new FormData();
      fd.append('image', new File([blob], `${cleanKey}.png`, { type: 'image/png' }));
      fd.append('iconKey', cleanKey);
      fd.append('labelEn', spec.labelEn.trim() || cleanKey);
      fd.append('labelHi', spec.labelHi.trim());
      fd.append('description', `Designed in Icon Studio (${spec.bgType} / ${spec.fgMode})`);
      fd.append('designSpec', JSON.stringify({ ...spec, iconKey: cleanKey, showSafeZone: false }));

      const headers: Record<string, string> = {};
      if (ApiService.token) headers['Authorization'] = `Bearer ${ApiService.token}`;

      const res = await fetch('/external-api/v1/admin/app-icons/upload-preview', {
        method: 'POST',
        headers,
        body: fd,
      }).then((r) => r.json());

      if (res?.success) {
        toast.success(`Saved "${cleanKey}" to Icon Library (marked "Requires app build" until shipped in APK).`);
        await onSaved();
      } else {
        toast.error(res?.message || 'Failed to save icon design');
      }
    } catch (e: any) {
      toast.error(e?.message || 'Save failed');
    } finally {
      setSaving(false);
    }
  };

  const handleDownloadPng = () => {
    if (!renderedDataUrl) return;
    const a = document.createElement('a');
    a.href = renderedDataUrl;
    a.download = `launcher_icon_${spec.iconKey || 'custom'}_512.png`;
    a.click();
  };

  return (
    <div className="space-y-4">
      {/* Studio Top Auto-Gen & Presets Bar */}
      <div className="bg-white border border-slate-200 rounded-xl p-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => applyAutoGenerateFull()}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-gradient-to-r from-violet-600 to-blue-600 text-white text-xs font-bold shadow-xs hover:opacity-95"
          >
            <Wand2 className="w-3.5 h-3.5" /> Auto-Generate Design
          </button>
          <span className="text-xs font-bold text-slate-500 flex items-center gap-1 ml-1">
            <Sparkles className="w-3.5 h-3.5 text-amber-500" /> Quick Themes:
          </span>
          {AUTO_OCCASION_TEMPLATES.slice(0, 6).map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => applyAutoGenerateFull(p.id)}
              className="px-2.5 py-1 rounded-lg border border-slate-200 bg-slate-50 hover:bg-blue-50 hover:border-blue-300 text-xs font-semibold text-slate-700"
            >
              {p.name}
            </button>
          ))}
          {existingIcons.filter((i) => i.designSpec).length > 0 && (
            <select
              defaultValue=""
              onChange={(e) => {
                const found = existingIcons.find((i) => i.iconKey === e.target.value);
                if (found?.designSpec) {
                  setSpec((prev) => ({ ...prev, ...found.designSpec }));
                  setAutoSyncTech(false);
                }
              }}
              className="text-xs border border-slate-200 rounded-lg px-2 py-1 bg-white"
            >
              <option value="" disabled>
                Load saved Studio design...
              </option>
              {existingIcons
                .filter((i) => i.designSpec)
                .map((i) => (
                  <option key={i.iconKey} value={i.iconKey}>
                    {i.labelEn} ({i.iconKey})
                  </option>
                ))}
            </select>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleDownloadPng}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold hover:bg-slate-50"
          >
            <Download className="w-3.5 h-3.5" /> Export 512px PNG
          </button>
          <button
            type="button"
            disabled={!canEdit || saving}
            onClick={handleSaveToLibrary}
            className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-bold hover:bg-blue-700 disabled:opacity-50"
          >
            {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
            Save to Icon Library
          </button>
        </div>
      </div>

      {/* 3-Column Advanced Studio */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
        {/* Left: Design Controls */}
        <div className="xl:col-span-4 bg-white border border-slate-200 rounded-xl p-4 space-y-4 max-h-[700px] overflow-y-auto">
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <div className="text-xs font-bold uppercase tracking-wider text-slate-500">
                1. Icon Name
              </div>
              <button
                type="button"
                onClick={() => {
                  const meta = autoGenerateIconMetadata({
                    englishName: spec.labelEn,
                    existingKeys,
                  });
                  setSpec((p) => ({
                    ...p,
                    iconKey: meta.iconKey,
                    labelEn: meta.labelEn,
                    labelHi: meta.labelHi,
                  }));
                  setAutoSyncTech(true);
                }}
                className="text-[11px] font-semibold text-blue-600 hover:underline flex items-center gap-1"
              >
                <RefreshCw className="w-3 h-3" /> Auto-Fill Key & Hindi
              </button>
            </div>
            <div>
              <label className="text-[11px] font-semibold text-slate-600">
                Display Name (English — Key & Hindi auto-generate)
              </label>
              <input
                type="text"
                value={spec.labelEn}
                onChange={(e) => {
                  const nextEn = e.target.value;
                  if (autoSyncTech) {
                    const meta = autoGenerateIconMetadata({
                      englishName: nextEn,
                      existingKeys,
                    });
                    setSpec((p) => ({
                      ...p,
                      labelEn: nextEn,
                      iconKey: meta.iconKey,
                      labelHi: meta.labelHi,
                    }));
                  } else {
                    setSpec((p) => ({ ...p, labelEn: nextEn }));
                  }
                }}
                className="w-full text-xs border border-slate-200 rounded-lg px-2.5 py-1.5 mt-0.5"
              />
            </div>

            <div className="bg-slate-50 border border-slate-200 rounded-lg p-2.5 space-y-2">
              <button
                type="button"
                onClick={() => setShowTechIdentity((v) => !v)}
                className="w-full flex items-center justify-between text-[11px] font-semibold text-slate-700"
              >
                <span className="flex items-center gap-1.5">
                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                  Auto Technical IDs: <code className="font-mono text-blue-700">{spec.iconKey}</code> • {spec.labelHi}
                </span>
                {showTechIdentity ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
              </button>

              {showTechIdentity && (
                <div className="grid grid-cols-2 gap-2 pt-1 border-t border-slate-200">
                  <div>
                    <label className="text-[10px] font-semibold text-slate-500">Technical Icon Key</label>
                    <input
                      type="text"
                      value={spec.iconKey}
                      onChange={(e) => {
                        setAutoSyncTech(false);
                        setSpec((p) => ({ ...p, iconKey: e.target.value }));
                      }}
                      className="w-full text-xs font-mono border border-slate-200 rounded-lg px-2 py-1 mt-0.5 bg-white"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-semibold text-slate-500">Label (Hindi)</label>
                    <input
                      type="text"
                      value={spec.labelHi}
                      onChange={(e) => {
                        setAutoSyncTech(false);
                        setSpec((p) => ({ ...p, labelHi: e.target.value }));
                      }}
                      className="w-full text-xs border border-slate-200 rounded-lg px-2 py-1 mt-0.5 bg-white"
                    />
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Background Layer */}
          <div className="space-y-2 pt-3 border-t border-slate-100">
            <div className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
              <Paintbrush className="w-3.5 h-3.5" /> 2. Background Layer
            </div>
            <select
              value={spec.bgType}
              onChange={(e) => setSpec((p) => ({ ...p, bgType: e.target.value as any }))}
              className="w-full text-xs border border-slate-200 rounded-lg px-2.5 py-1.5 font-semibold"
            >
              <option value="solid">Solid Color</option>
              <option value="linear">Linear Gradient</option>
              <option value="radial">Radial Glow Gradient</option>
              <option value="image">Upload Background Image</option>
            </select>

            {spec.bgType === 'image' ? (
              <label className="flex items-center justify-center gap-2 p-3 border-2 border-dashed border-slate-300 rounded-lg cursor-pointer hover:border-blue-500 text-xs font-semibold text-slate-600">
                <Upload className="w-4 h-4" /> Choose Background PNG / JPG / SVG
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (file) {
                      const dataUrl = await readFileAsDataUrl(file);
                      const meta = autoSyncTech
                        ? autoGenerateIconMetadata({ fileName: file.name, existingKeys })
                        : null;
                      setSpec((p) => ({
                        ...p,
                        bgImageDataUrl: dataUrl,
                        ...(meta ? { iconKey: meta.iconKey, labelEn: meta.labelEn, labelHi: meta.labelHi } : {}),
                      }));
                    }
                  }}
                />
              </label>
            ) : (
              <div className="grid grid-cols-3 gap-2">
                {(['bgColor1', 'bgColor2', 'bgColor3'] as const).map((k, idx) =>
                  spec.bgType === 'solid' && idx > 0 ? null : (
                    <div key={k} className="space-y-0.5">
                      <label className="text-[10px] font-semibold text-slate-500">Color {idx + 1}</label>
                      <input
                        type="color"
                        value={spec[k]}
                        onChange={(e) => setSpec((p) => ({ ...p, [k]: e.target.value }))}
                        className="w-full h-8 rounded border border-slate-200 cursor-pointer"
                      />
                    </div>
                  )
                )}
              </div>
            )}

            {spec.bgType === 'linear' && (
              <div>
                <label className="text-[11px] font-semibold text-slate-600">
                  Gradient Angle: {spec.bgAngle}°
                </label>
                <input
                  type="range"
                  min={0}
                  max={360}
                  value={spec.bgAngle}
                  onChange={(e) => setSpec((p) => ({ ...p, bgAngle: Number(e.target.value) }))}
                  className="w-full"
                />
              </div>
            )}
          </div>

          {/* Foreground Layer */}
          <div className="space-y-2 pt-3 border-t border-slate-100">
            <div className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
              <ImageIcon className="w-3.5 h-3.5" /> 3. Foreground & Image Upload
            </div>
            <select
              value={spec.fgMode}
              onChange={(e) => setSpec((p) => ({ ...p, fgMode: e.target.value as any }))}
              className="w-full text-xs border border-slate-200 rounded-lg px-2.5 py-1.5 font-semibold"
            >
              <option value="nsc_logo">Official NSC Classes Logo</option>
              <option value="upload_image">Upload Custom Image (PNG / WebP / SVG)</option>
              <option value="svg_code">Custom SVG Vector Code (Right Panel)</option>
            </select>

            {spec.fgMode === 'upload_image' && (
              <label className="flex items-center justify-center gap-2 p-3 border-2 border-dashed border-slate-300 rounded-lg cursor-pointer hover:border-blue-500 text-xs font-semibold text-slate-600">
                <Upload className="w-4 h-4" /> Upload Foreground Logo / Artwork
                <input
                  type="file"
                  accept="image/png,image/webp,image/svg+xml"
                  className="hidden"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (file) {
                      const dataUrl = await readFileAsDataUrl(file);
                      const palette = await extractPaletteFromImageDataUrl(dataUrl);
                      const meta = autoSyncTech
                        ? autoGenerateIconMetadata({ fileName: file.name, existingKeys })
                        : null;
                      setSpec((p) => ({
                        ...p,
                        fgImageDataUrl: dataUrl,
                        ...(palette && p.bgType !== 'image' ? palette : {}),
                        ...(meta ? { iconKey: meta.iconKey, labelEn: meta.labelEn, labelHi: meta.labelHi } : {}),
                      }));
                      if (palette) {
                        toast.success('Auto-extracted matching gradient palette & icon metadata from image!');
                      }
                    }
                  }}
                />
              </label>
            )}

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-[11px] font-semibold text-slate-600">Inset: {spec.insetPct}%</label>
                <input
                  type="range"
                  min={4}
                  max={34}
                  value={spec.insetPct}
                  onChange={(e) => setSpec((p) => ({ ...p, insetPct: Number(e.target.value) }))}
                  className="w-full"
                />
              </div>
              <div>
                <label className="text-[11px] font-semibold text-slate-600">Scale: {spec.fgScale.toFixed(2)}x</label>
                <input
                  type="range"
                  min={0.5}
                  max={1.3}
                  step={0.05}
                  value={spec.fgScale}
                  onChange={(e) => setSpec((p) => ({ ...p, fgScale: Number(e.target.value) }))}
                  className="w-full"
                />
              </div>
            </div>
          </div>

          {/* Overlays & Badge */}
          <div className="space-y-2 pt-3 border-t border-slate-100">
            <div className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
              <Layers className="w-3.5 h-3.5" /> 4. Overlays & Badge
            </div>
            <select
              value={spec.overlayStyle}
              onChange={(e) => setSpec((p) => ({ ...p, overlayStyle: e.target.value as any }))}
              className="w-full text-xs border border-slate-200 rounded-lg px-2.5 py-1.5"
            >
              <option value="none">Overlay: None</option>
              <option value="sparkles">Overlay: Stars & Sparkles</option>
              <option value="diyas">Overlay: Warm Diya Glows</option>
              <option value="confetti">Overlay: Festive Confetti</option>
              <option value="glow_ring">Overlay: Subtle Ring</option>
            </select>

            <div className="grid grid-cols-3 gap-2">
              <input
                type="text"
                placeholder="Badge (e.g. 2027)"
                value={spec.badgeText}
                onChange={(e) => setSpec((p) => ({ ...p, badgeText: e.target.value }))}
                className="col-span-2 text-xs border border-slate-200 rounded-lg px-2 py-1.5"
              />
              <select
                value={spec.badgePosition}
                onChange={(e) => setSpec((p) => ({ ...p, badgePosition: e.target.value as any }))}
                className="text-[11px] border border-slate-200 rounded-lg px-1.5 py-1.5"
              >
                <option value="top-right">Top-R</option>
                <option value="bottom-right">Bot-R</option>
                <option value="top-left">Top-L</option>
              </select>
            </div>
            {spec.badgeText && (
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-[10px] text-slate-500">Badge Fill</label>
                  <input
                    type="color"
                    value={spec.badgeBg}
                    onChange={(e) => setSpec((p) => ({ ...p, badgeBg: e.target.value }))}
                    className="w-full h-7 rounded border border-slate-200"
                  />
                </div>
                <div>
                  <label className="text-[10px] text-slate-500">Badge Text</label>
                  <input
                    type="color"
                    value={spec.badgeTextColor}
                    onChange={(e) => setSpec((p) => ({ ...p, badgeTextColor: e.target.value }))}
                    className="w-full h-7 rounded border border-slate-200"
                  />
                </div>
              </div>
            )}

            <label className="flex items-center gap-2 text-xs pt-1">
              <input
                type="checkbox"
                checked={spec.showSafeZone}
                onChange={(e) => setSpec((p) => ({ ...p, showSafeZone: e.target.checked }))}
              />
              Show Adaptive Safe-Zone Circle (66% guide)
            </label>
          </div>
        </div>

        {/* Center: Live Multi-Mask Preview */}
        <div className="xl:col-span-4 bg-white border border-slate-200 rounded-xl p-4 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Live Multi-Mask Preview
            </h3>
            <span className="text-[10px] font-mono text-slate-400">512×512 Adaptive</span>
          </div>

          <div className="flex justify-center bg-slate-50 p-4 rounded-xl border border-slate-100">
            <canvas
              ref={canvasRef}
              className="w-44 h-44 rounded-3xl shadow-md border border-slate-200"
            />
          </div>

          {/* 4 Shape Masks */}
          <div className="grid grid-cols-4 gap-2 text-center">
            {[
              { name: 'Circle', cls: 'rounded-full' },
              { name: 'Squircle', cls: 'rounded-2xl' },
              { name: 'Rounded', cls: 'rounded-xl' },
              { name: 'Square', cls: 'rounded-sm' },
            ].map((m) => (
              <div key={m.name} className="space-y-1">
                <div className={`w-14 h-14 mx-auto overflow-hidden border border-slate-200 shadow-xs ${m.cls}`}>
                  {renderedDataUrl && (
                    <img src={renderedDataUrl} alt={m.name} className="w-full h-full object-cover" />
                  )}
                </div>
                <div className="text-[10px] font-semibold text-slate-600">{m.name}</div>
              </div>
            ))}
          </div>

          {/* Android Home Screen Mockup */}
          <div className="p-4 rounded-2xl bg-gradient-to-br from-slate-800 to-slate-950 text-white space-y-2">
            <div className="text-[10px] text-slate-400 uppercase tracking-wider">
              Home Screen Mockup
            </div>
            <div className="flex items-center justify-around pt-1">
              <div className="flex flex-col items-center gap-1 opacity-55">
                <div className="w-11 h-11 rounded-2xl bg-emerald-500/30 border border-white/10" />
                <span className="text-[10px]">Messages</span>
              </div>
              <div className="flex flex-col items-center gap-1">
                <div className="w-12 h-12 rounded-2xl overflow-hidden shadow-lg ring-2 ring-white/30">
                  {renderedDataUrl && (
                    <img src={renderedDataUrl} alt="NSC Classes" className="w-full h-full object-cover" />
                  )}
                </div>
                <span className="text-[10px] font-bold">NSC Classes</span>
              </div>
              <div className="flex flex-col items-center gap-1 opacity-55">
                <div className="w-11 h-11 rounded-2xl bg-sky-500/30 border border-white/10" />
                <span className="text-[10px]">Browser</span>
              </div>
            </div>
          </div>

          <p className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 p-2.5 rounded-lg">
            Play Store compliance: New designs saved here are labeled <b>Requires app build</b> until packaged into an Android APK/AAB release.
          </p>
        </div>

        {/* Right: Auto-Generated Technical Code & Export */}
        <div className="xl:col-span-4 bg-white border border-slate-200 rounded-xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
              <Code2 className="w-3.5 h-3.5 text-blue-600" /> Auto-Generated Technical Code
            </h3>
            <button
              type="button"
              onClick={handleDownloadAndroidBundle}
              className="flex items-center gap-1 px-2 py-1 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-bold hover:bg-emerald-100"
            >
              <Download className="w-3 h-3" /> Export Tech Bundle
            </button>
          </div>
          <div className="flex items-center justify-between gap-2 bg-blue-50/70 border border-blue-100 rounded-lg px-2.5 py-1.5">
            <span className="text-[11px] text-blue-800">
              Android XML, Manifest alias, SVG & JSON update automatically as you design.
            </span>
            <div className="flex gap-1 shrink-0">
              {(
                [
                  ['android_xml', 'Android XML'],
                  ['svg', 'SVG'],
                  ['json', 'JSON'],
                ] as const
              ).map(([id, lbl]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setCodeTab(id)}
                  className={`px-2 py-1 rounded text-[10px] font-bold ${
                    codeTab === id ? 'bg-blue-600 text-white' : 'bg-white text-slate-600 border border-slate-200'
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>
          </div>

          {codeTab === 'svg' && (
            <div className="space-y-2">
              <div className="flex flex-wrap gap-1">
                {DEFAULT_SVG_TEMPLATES.map((tpl) => (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => setSpec((p) => ({ ...p, fgMode: 'svg_code', svgCode: tpl.svg }))}
                    className="px-2 py-1 rounded bg-purple-50 border border-purple-200 text-purple-700 text-[10px] font-bold"
                  >
                    {tpl.name}
                  </button>
                ))}
              </div>
              <textarea
                rows={18}
                value={spec.svgCode}
                onChange={(e) => setSpec((p) => ({ ...p, fgMode: 'svg_code', svgCode: e.target.value }))}
                className="w-full text-[11px] font-mono bg-slate-900 text-emerald-300 p-3 rounded-xl border border-slate-800"
              />
            </div>
          )}

          {codeTab === 'android_xml' && (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] text-slate-500">
                  Generated Adaptive Icon XML + Manifest Alias
                </span>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard.writeText(androidXml);
                    toast.success('Copied Android XML & Manifest alias');
                  }}
                  className="flex items-center gap-1 px-2 py-1 rounded bg-slate-100 text-xs font-semibold hover:bg-slate-200"
                >
                  <Copy className="w-3 h-3" /> Copy
                </button>
              </div>
              <pre className="text-[10.5px] font-mono bg-slate-900 text-sky-300 p-3 rounded-xl overflow-auto max-h-[440px]">
                {androidXml}
              </pre>
            </div>
          )}

          {codeTab === 'json' && (
            <div className="space-y-2">
              <textarea
                rows={18}
                value={JSON.stringify(spec, null, 2)}
                onChange={(e) => {
                  try {
                    const parsed = JSON.parse(e.target.value);
                    setSpec((p) => ({ ...p, ...parsed }));
                  } catch (_) {}
                }}
                className="w-full text-[11px] font-mono bg-slate-900 text-amber-200 p-3 rounded-xl border border-slate-800"
              />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
