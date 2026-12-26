'use client';

import React, { useState } from 'react';
import {
  Award,
  Bell,
  BookOpen,
  Calendar,
  ChevronRight,
  Download,
  FileText,
  Headset,
  Heart,
  HelpCircle,
  History,
  Home,
  Lock,
  Search,
  Sparkles,
  User,
  Video,
  WifiOff,
} from 'lucide-react';
import {
  StudioBackgroundConfig,
  StudioBlock,
  StudioBundle,
  StudioCardItemOverride,
  StudioCardStyleConfig,
  StudioLiveState,
  StudioStudentState,
} from './types';

interface PhonePreviewProps {
  bundle: StudioBundle;
  screenId: string;
  selectedBlockId: string | null;
  onSelectBlock: (blockId: string) => void;
  selectedCardKey?: string | null;
  onSelectCardKey?: (cardKey: string) => void;
  liveState?: StudioLiveState | null;
  device: 'small' | 'standard' | 'tablet';
  lang: 'en' | 'hi';
  studentState: StudioStudentState;
  networkState: 'online' | 'offline' | 'empty' | 'error';
  onChangeScreen?: (screenId: string) => void;
  onDropPaletteType?: (type: string) => void;
  onReorderBlock?: (fromIndex: number, toIndex: number) => void;
}

function resolveStudioMediaUrl(raw?: string): string {
  const s = String(raw || '').trim();
  if (!s) return '';
  const rewritten = s.replace(
    /https?:\/\/(?:201\.18\.192\.154|localhost|127\.0\.0\.1):3001(\/(?:uploads|icon-previews)\/)/gi,
    '$1'
  );
  return rewritten;
}

function rewriteHtmlMediaUrls(raw: string): string {
  return String(raw || '').replace(
    /https?:\/\/(?:201\.18\.192\.154|localhost|127\.0\.0\.1):3001(\/(?:uploads|icon-previews)\/)/gi,
    '$1'
  );
}

function buildBackgroundStyle(
  screenBg: StudioBackgroundConfig | undefined,
  globalBg: StudioBackgroundConfig | undefined,
  fallbackCanvas: string
): React.CSSProperties {
  const effective =
    screenBg && screenBg.type && screenBg.type !== 'inherit' ? screenBg : globalBg;
  if (!effective || !effective.type || effective.type === 'inherit') {
    return { backgroundColor: fallbackCanvas };
  }
  if (effective.type === 'solid') {
    return { backgroundColor: effective.color || fallbackCanvas };
  }
  if (effective.type === 'gradient') {
    const angle = effective.gradientAngle ?? 135;
    return {
      background: `linear-gradient(${angle}deg, ${effective.gradientStart || '#F4F6FA'}, ${
        effective.gradientEnd || '#DBEAFE'
      })`,
    };
  }
  if ((effective.type === 'image' || effective.type === 'gif') && effective.imageUrl) {
    return {
      backgroundColor: effective.color || fallbackCanvas,
    };
  }
  return { backgroundColor: fallbackCanvas };
}

function buildCardSurfaceStyle(
  cardStyle: StudioCardStyleConfig | undefined,
  colors: Record<string, string>,
  defaultRadius: number,
  itemOverride?: StudioCardItemOverride
): React.CSSProperties {
  const merged = { ...(cardStyle || {}), ...(itemOverride || {}) };
  const radius = merged.radius ?? defaultRadius;
  const padding = merged.padding ?? 12;
  const borderWidth = merged.borderWidth ?? 1;
  const borderColor = merged.borderColor || colors.outline;
  const style: React.CSSProperties = {
    borderRadius: radius,
    padding,
    border: `${borderWidth}px solid ${borderColor}`,
  };

  if (merged.bgType === 'gradient') {
    const angle = itemOverride?.gradientAngle ?? 135;
    style.background = `linear-gradient(${angle}deg, ${merged.gradientStart || colors.surface}, ${
      merged.gradientEnd || colors.lavenderTile
    })`;
  } else if ((merged.bgType === 'image' || merged.bgType === 'gif') && merged.bgImageUrl) {
    const resolvedCardBg = resolveStudioMediaUrl(merged.bgImageUrl);
    style.backgroundImage = `url("${resolvedCardBg}")`;
    style.backgroundSize = 'cover';
    style.backgroundPosition = 'center';
  } else if (merged.bgColor) {
    style.backgroundColor = merged.bgColor;
  } else {
    style.backgroundColor = colors.surface;
  }
  return style;
}

function CodeNodeRenderer({ node }: { node: any }) {
  if (!node || typeof node !== 'object') return null;
  const type = String(node.type || 'column');

  if (type === 'spacer') {
    return <div style={{ height: Number(node.height || 8) }} />;
  }
  if (type === 'divider') {
    return <hr className="border-slate-200 my-1" />;
  }
  if (type === 'badge') {
    return (
      <span
        className="inline-block px-2 py-0.5 text-[10px] font-bold rounded"
        style={{ backgroundColor: node.bg || '#FA7A19', color: node.color || '#FFFFFF' }}
      >
        {node.text || 'BADGE'}
      </span>
    );
  }
  if (type === 'text') {
    return (
      <div
        style={{
          fontSize: Number(node.size || 13),
          fontWeight: node.bold ? 700 : 500,
          color: node.color || '#1D2738',
        }}
      >
        {node.text || ''}
      </div>
    );
  }
  if (type === 'image' || type === 'gif') {
    if (!node.url) return null;
    return (
      <img
        src={node.url}
        alt={node.alt || 'Media'}
        className="w-full object-cover"
        style={{ height: Number(node.height || 110), borderRadius: Number(node.radius || 10) }}
      />
    );
  }
  if (type === 'button') {
    return (
      <button
        type="button"
        className="w-full py-2 text-xs font-bold"
        style={{
          backgroundColor: node.bg || '#176CAB',
          color: node.color || '#FFFFFF',
          borderRadius: Number(node.radius || 10),
        }}
      >
        {node.label || 'Button'}
      </button>
    );
  }
  if (type === 'row') {
    const children = Array.isArray(node.children) ? node.children : [];
    return (
      <div className="flex items-stretch" style={{ gap: Number(node.gap || 8) }}>
        {children.map((ch: any, i: number) => (
          <div key={i} className="flex-1 min-w-0">
            <CodeNodeRenderer node={ch} />
          </div>
        ))}
      </div>
    );
  }

  // Default: card / container / column
  const children = Array.isArray(node.children) ? node.children : [];
  const boxStyle: React.CSSProperties = {
    borderRadius: Number(node.radius ?? 14),
    padding: Number(node.padding ?? 12),
    border: node.borderColor ? `1px solid ${node.borderColor}` : undefined,
  };
  if (node.bgType === 'gradient') {
    boxStyle.background = `linear-gradient(135deg, ${node.gradientStart || '#176CAB'}, ${
      node.gradientEnd || '#0F172A'
    })`;
  } else if ((node.bgType === 'image' || node.bgType === 'gif') && node.bgImageUrl) {
    boxStyle.backgroundImage = `url("${node.bgImageUrl}")`;
    boxStyle.backgroundSize = 'cover';
    boxStyle.backgroundPosition = 'center';
  } else if (node.bgColor || type === 'card') {
    boxStyle.backgroundColor = node.bgColor || '#FFFFFF';
  }

  return (
    <div style={boxStyle} className="space-y-1">
      {children.map((ch: any, i: number) => (
        <CodeNodeRenderer key={i} node={ch} />
      ))}
    </div>
  );
}

export function PhonePreview({
  bundle,
  screenId,
  selectedBlockId,
  onSelectBlock,
  selectedCardKey,
  onSelectCardKey,
  liveState,
  device,
  lang,
  studentState,
  networkState,
  onChangeScreen,
  onDropPaletteType,
  onReorderBlock,
}: PhonePreviewProps) {
  const [canvasDragOver, setCanvasDragOver] = useState(false);
  const [bannerImgFailed, setBannerImgFailed] = useState<Record<string, boolean>>({});

  const colors = bundle.designSystem.colors;
  const spacing = bundle.designSystem.spacing;
  const screen = bundle.screens[screenId] || bundle.screens.home;
  const strings = bundle.content.strings?.[lang] || {};
  const t = (key: string, fallback?: string) => strings[key] || fallback || key;

  const widthPx = device === 'small' ? 320 : device === 'tablet' ? 440 : 365;
  const radiusPx = spacing.cardRadius ?? 14;
  const btnRadius = spacing.buttonRadius ?? 10;

  const isSplashScreen = screenId === 'splash_onboarding';
  const fallbackSplashBg: StudioBackgroundConfig = { type: 'solid', color: '#156FB2' };
  const effectiveBg =
    screen?.background && screen.background.type !== 'inherit'
      ? screen.background
      : isSplashScreen
      ? fallbackSplashBg
      : bundle.designSystem.background;
  const canvasStyle = buildBackgroundStyle(
    screen?.background,
    isSplashScreen ? fallbackSplashBg : bundle.designSystem.background,
    isSplashScreen ? '#156FB2' : colors.canvas
  );

  const wrapBlock = (block: StudioBlock, index: number, children: React.ReactNode) => {
    if (block.visible === false) return null;
    const isSelected = selectedBlockId === block.id;
    return (
      <div
        key={block.id}
        draggable={!block.locked && Boolean(onReorderBlock)}
        onDragStart={(e) => {
          e.dataTransfer.setData('application/x-studio-block-idx', String(index));
        }}
        onDragOver={(e) => {
          e.preventDefault();
        }}
        onDrop={(e) => {
          e.stopPropagation();
          const paletteType = e.dataTransfer.getData('application/x-studio-palette');
          if (paletteType && onDropPaletteType) {
            onDropPaletteType(paletteType);
            setCanvasDragOver(false);
            return;
          }
          const fromIdxStr = e.dataTransfer.getData('application/x-studio-block-idx');
          if (fromIdxStr !== '' && onReorderBlock) {
            const fromIdx = Number(fromIdxStr);
            if (!Number.isNaN(fromIdx) && fromIdx !== index) {
              onReorderBlock(fromIdx, index);
            }
          }
          setCanvasDragOver(false);
        }}
        onClick={(e) => {
          e.stopPropagation();
          onSelectBlock(block.id);
        }}
        className={`relative cursor-pointer transition-all rounded-xl ${
          isSelected
            ? 'ring-2 ring-blue-500 ring-offset-2'
            : 'hover:ring-1 hover:ring-blue-300'
        }`}
      >
        {isSelected && (
          <span className="absolute -top-2.5 right-2 z-20 px-1.5 py-0.5 text-[9px] font-bold bg-blue-600 text-white rounded shadow-xs flex items-center gap-1">
            {block.locked && <Lock className="w-2.5 h-2.5" />}
            {block.label}
          </span>
        )}
        {children}
      </div>
    );
  };

  const renderCustomStudioBlock = (block: StudioBlock, index: number) => {
    if (block.type === 'image_gif' || block.type === 'custom_image') {
      const imgUrl = block.content?.imageUrl || '';
      const h = Number(block.layout?.height || 140);
      const r = Number(block.layout?.borderRadius ?? radiusPx);
      return wrapBlock(
        block,
        index,
        <div
          className="relative overflow-hidden border"
          style={{
            height: h,
            borderRadius: r,
            borderColor: block.style?.borderColor || colors.outline,
            borderWidth: Number(block.style?.borderWidth ?? 1),
            backgroundColor: colors.surface,
          }}
        >
          {imgUrl ? (
            <img
              src={resolveStudioMediaUrl(imgUrl)}
              alt={block.content?.caption || block.label}
              className="w-full h-full"
              style={{
                objectFit: block.content?.fit || 'cover',
              }}
            />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center bg-slate-100 text-slate-400 text-xs">
              <span>Image / Animated GIF</span>
              <span className="text-[10px]">Upload or paste .gif / .png URL</span>
            </div>
          )}
          {Number(block.style?.overlayOpacity || 0) > 0 && (
            <div
              className="absolute inset-0"
              style={{
                backgroundColor: block.style?.overlayColor || '#000000',
                opacity: Number(block.style?.overlayOpacity || 0),
              }}
            />
          )}
          {(block.content?.badge || block.content?.caption) && (
            <div className="absolute bottom-2 left-2 right-2 flex items-center justify-between gap-2">
              {block.content?.caption && (
                <span className="px-2 py-0.5 bg-black/60 text-white text-[11px] font-bold rounded">
                  {block.content.caption}
                </span>
              )}
              {block.content?.badge && (
                <span
                  className="px-2 py-0.5 text-[10px] font-bold rounded text-white"
                  style={{ backgroundColor: colors.accent }}
                >
                  {block.content.badge}
                </span>
              )}
            </div>
          )}
        </div>
      );
    }

    if (block.type === 'html_block') {
      const html = rewriteHtmlMediaUrls(String(block.content?.html || ''));
      const css = rewriteHtmlMediaUrls(String(block.content?.css || ''));
      const h = Number(block.layout?.height || 120);
      const r = Number(block.layout?.borderRadius ?? radiusPx);
      const srcDoc = `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"/><style>html,body{margin:0;padding:0;background:${
        block.content?.transparentBg !== false ? 'transparent' : '#ffffff'
      };overflow:hidden;}${css}</style></head><body>${html}</body></html>`;
      return wrapBlock(
        block,
        index,
        <div className="overflow-hidden" style={{ borderRadius: r }}>
          <iframe
            title={block.label}
            sandbox="allow-scripts"
            srcDoc={srcDoc}
            style={{ width: '100%', height: h, border: 'none', pointerEvents: 'none' }}
          />
        </div>
      );
    }

    if (block.type === 'code_widget') {
      return wrapBlock(
        block,
        index,
        <CodeNodeRenderer node={block.content?.codeTree} />
      );
    }

    if (block.type === 'custom_card') {
      const st = block.style || {};
      const cardCss: React.CSSProperties = {
        borderRadius: Number(block.layout?.borderRadius ?? radiusPx),
        padding: Number(block.layout?.padding ?? 14),
        border: `${Number(st.borderWidth ?? 0)}px solid ${st.borderColor || colors.outline}`,
      };
      if (st.bgType === 'gradient') {
        cardCss.background = `linear-gradient(135deg, ${st.gradientStart || colors.primary}, ${
          st.gradientEnd || '#0F172A'
        })`;
      } else if ((st.bgType === 'image' || st.bgType === 'gif') && st.bgImageUrl) {
        cardCss.backgroundImage = `url("${st.bgImageUrl}")`;
        cardCss.backgroundSize = 'cover';
        cardCss.backgroundPosition = 'center';
      } else {
        cardCss.backgroundColor = st.bgColor || colors.surface;
      }

      return wrapBlock(
        block,
        index,
        <div style={cardCss} className="space-y-2">
          {block.content?.badge && (
            <span
              className="inline-block px-2 py-0.5 text-[10px] font-bold rounded"
              style={{ backgroundColor: st.badgeBg || colors.accent, color: st.badgeText || '#FFFFFF' }}
            >
              {block.content.badge}
            </span>
          )}
          <div className="text-sm font-extrabold" style={{ color: st.titleColor || colors.textPrimary }}>
            {block.content?.title || block.label}
          </div>
          {block.content?.subtitle && (
            <div className="text-xs" style={{ color: st.subtitleColor || colors.textSecondary }}>
              {block.content.subtitle}
            </div>
          )}
          {block.content?.buttonLabel && (
            <button
              type="button"
              className="w-full py-2 text-xs font-bold"
              style={{
                backgroundColor: st.buttonColor || colors.primary,
                color: st.buttonTextColor || '#FFFFFF',
                borderRadius: Number(st.buttonRadius ?? btnRadius),
              }}
            >
              {block.content.buttonLabel}
            </button>
          )}
        </div>
      );
    }

    if (block.type === 'action_button') {
      return wrapBlock(
        block,
        index,
        <button
          type="button"
          className="w-full font-bold text-xs flex items-center justify-center"
          style={{
            height: Number(block.layout?.height || 44),
            borderRadius: Number(block.layout?.borderRadius ?? btnRadius),
            backgroundColor: block.style?.backgroundColor || colors.primary,
            color: block.style?.textColor || '#FFFFFF',
          }}
        >
          {block.content?.label || block.label}
        </button>
      );
    }

    if (block.type === 'spacer') {
      return wrapBlock(
        block,
        index,
        <div
          className="border border-dashed border-slate-300/70 rounded flex items-center justify-center text-[9px] text-slate-400"
          style={{ height: Number(block.layout?.height || 16) }}
        >
          Spacer ({block.layout?.height || 16}px)
        </div>
      );
    }

    return null;
  };

  const renderMaintenanceOrNetwork = () => {
    if (bundle.rules.maintenance.enabled) {
      return (
        <div
          className="m-3 p-4 border rounded-xl text-center space-y-2"
          style={{ backgroundColor: colors.surface, borderColor: colors.warning }}
        >
          <div className="text-xs font-bold uppercase tracking-wider" style={{ color: colors.warning }}>
            {bundle.rules.maintenance.fullScreen ? 'Maintenance Mode' : 'Service Notice'}
          </div>
          <div className="text-sm font-bold" style={{ color: colors.textPrimary }}>
            {bundle.rules.maintenance.title}
          </div>
          <p className="text-xs" style={{ color: colors.textSecondary }}>
            {bundle.rules.maintenance.message}
          </p>
        </div>
      );
    }

    if (networkState === 'offline') {
      return (
        <div
          className="m-3 p-5 border text-center space-y-2"
          style={{ backgroundColor: colors.surface, borderColor: colors.outline, borderRadius: radiusPx }}
        >
          <WifiOff className="w-8 h-8 mx-auto" style={{ color: colors.warning }} />
          <div className="text-sm font-bold" style={{ color: colors.textPrimary }}>
            {bundle.screens.splash_onboarding?.overrides?.offlineTitle || 'You are offline'}
          </div>
          <p className="text-xs" style={{ color: colors.textSecondary }}>
            {bundle.screens.splash_onboarding?.overrides?.offlineMessage || 'Open your saved offline downloads.'}
          </p>
        </div>
      );
    }

    if (networkState === 'error') {
      return (
        <div
          className="m-3 p-5 border text-center space-y-2"
          style={{ backgroundColor: colors.surface, borderColor: colors.error, borderRadius: radiusPx }}
        >
          <div className="text-sm font-bold" style={{ color: colors.error }}>
            Unable to load content
          </div>
        </div>
      );
    }

    return null;
  };

  const itemOverrides = screen?.itemOverrides || {};
  const itemOv = (cardKey: string): StudioCardItemOverride | undefined => itemOverrides[cardKey];

  const wrapDefaultCard = (
    cardKey: string,
    cardLabel: string,
    defaultRender: (ov?: StudioCardItemOverride) => React.ReactNode
  ) => {
    const ov = itemOv(cardKey);
    const isSelected = selectedCardKey === cardKey;
    const audienceMismatch =
      ov?.audience &&
      ov.audience !== 'all' &&
      studentState !== 'all' &&
      ov.audience !== studentState;

    if ((ov?.visible === false || audienceMismatch) && !isSelected) return null;

    let body: React.ReactNode;
    if (ov?.useCustomHtml && (ov.customHtml || '').trim()) {
      const cardHeight =
        cardKey === 'home_hero_banner'
          ? 132
          : cardKey === 'home_top_bar'
            ? 50
            : cardKey === 'home_greeting'
              ? 54
              : cardKey.startsWith('quick_')
                ? 78
                : 88;
      const safeHtml = rewriteHtmlMediaUrls(ov.customHtml || '');
      const safeCss = rewriteHtmlMediaUrls(ov.customCss || '');
      const srcDoc = `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"/><style>html,body{margin:0;padding:0;background:transparent;overflow:hidden;}${safeCss}</style></head><body>${safeHtml}</body></html>`;
      body = (
        <div className="overflow-hidden" style={{ borderRadius: ov.radius ?? radiusPx }}>
          <iframe
            title={cardLabel}
            sandbox="allow-scripts"
            srcDoc={srcDoc}
            style={{ width: '100%', height: cardHeight, border: 'none', pointerEvents: 'none' }}
          />
        </div>
      );
    } else if (ov?.customCodeTree && Object.keys(ov.customCodeTree).length > 0 && !ov.bgType && !ov.title) {
      body = <CodeNodeRenderer node={ov.customCodeTree} />;
    } else {
      body = defaultRender(ov);
    }

    return (
      <div
        key={cardKey}
        onClick={(e) => {
          if (!onSelectCardKey) return;
          e.stopPropagation();
          onSelectCardKey(cardKey);
        }}
        className={`relative transition-all ${onSelectCardKey ? 'cursor-pointer' : ''} ${
          ov?.visible === false || audienceMismatch ? 'opacity-45' : ''
        } ${
          isSelected
            ? 'ring-2 ring-violet-600 ring-offset-1 rounded-xl'
            : onSelectCardKey
              ? 'hover:ring-1 hover:ring-violet-400 rounded-xl'
              : ''
        }`}
      >
        {isSelected && (
          <span className="absolute -top-2.5 left-2 z-30 px-1.5 py-0.5 text-[9px] font-bold bg-violet-600 text-white rounded shadow-xs whitespace-nowrap">
            {cardLabel}
          </span>
        )}
        {body}
      </div>
    );
  };

  const renderHomeScreen = () => {
    const blocks = screen?.blocks || [];
    const studentName =
      studentState === 'all'
        ? `All Users (${liveState?.counts?.users ?? 183} Students)`
        : studentState === 'guest'
        ? 'Guest Learner'
        : studentState === 'new'
        ? 'Priya Verma'
        : studentState === 'paid'
        ? 'Aarav Sharma (Paid)'
        : studentState === 'expired'
        ? 'Aarav Sharma (Expired)'
        : 'Aarav Sharma';
    const liveGoal = liveState?.examGoals?.[0]?.title || 'MPPSC 2026';
    const liveBanner = liveState?.banners?.[0] || bundle.content.placements.home?.[0];

    return (
      <div className="p-3 space-y-3">
        {blocks.map((block, index) => {
          const customRendered = renderCustomStudioBlock(block, index);
          if (customRendered) return customRendered;

          if (block.type === 'top_bar') {
            return wrapDefaultCard('home_top_bar', 'Top Bar Header', (ov) => (
              <div
                className="flex items-center justify-between px-2.5 py-2 border"
                style={buildCardSurfaceStyle(undefined, colors, radiusPx, {
                  padding: 8,
                  ...ov,
                })}
              >
                <div className="flex items-center gap-2 min-w-0">
                  {bundle.navigation.topBar.showAvatar && (
                    <div
                      className="w-7 h-7 rounded-full flex items-center justify-center text-[11px] font-bold text-white shrink-0"
                      style={{ backgroundColor: ov?.iconBgColor || colors.primary }}
                    >
                      {studentName[0]}
                    </div>
                  )}
                  {bundle.navigation.topBar.showExamSelector && (
                    <span
                      className="text-xs font-bold truncate px-2 py-0.5 rounded-full border"
                      style={{ color: ov?.titleColor || colors.textPrimary, borderColor: colors.outline }}
                    >
                      {ov?.title || liveGoal} ▾
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  {bundle.navigation.topBar.showTestShortcut && (
                    <span
                      className="px-2 py-0.5 text-[10px] font-extrabold rounded-md"
                      style={{
                        backgroundColor: ov?.badgeBg || colors.accent,
                        color: ov?.badgeTextColor || '#FFFFFF',
                      }}
                    >
                      {ov?.badgeText || bundle.navigation.topBar.testShortcutLabel || 'TEST'}
                    </span>
                  )}
                  {bundle.navigation.topBar.showNotificationBell && (
                    <Bell className="w-4 h-4" style={{ color: ov?.titleColor || colors.textPrimary }} />
                  )}
                  {bundle.navigation.topBar.showSupportIcon && (
                    <Headset className="w-4 h-4" style={{ color: ov?.titleColor || colors.textPrimary }} />
                  )}
                </div>
              </div>
            ));
          }

          if (block.type === 'greeting') {
            return wrapDefaultCard('home_greeting', 'Greeting Card', (ov) => (
              <div
                className="px-1.5 py-1 rounded-lg"
                style={ov?.bgType ? buildCardSurfaceStyle(undefined, colors, radiusPx, ov) : undefined}
              >
                <div className="text-[11px] font-medium" style={{ color: ov?.subtitleColor || colors.textSecondary }}>
                  {ov?.subtitle || block.content?.morningText || 'Good Morning,'}
                </div>
                <div className="text-base font-extrabold" style={{ color: ov?.titleColor || colors.textPrimary }}>
                  {ov?.title || studentName}
                </div>
              </div>
            ));
          }

          if (block.type === 'banner_carousel') {
            return wrapDefaultCard('home_hero_banner', 'Hero Banner Card', (ov) => {
              const cardCss = buildCardSurfaceStyle(
                undefined,
                colors,
                radiusPx,
                ov?.bgType
                  ? ov
                  : {
                      bgType: 'gradient',
                      gradientStart: colors.primary,
                      gradientEnd: colors.accent,
                      padding: 0,
                      borderWidth: 0,
                    }
              );
              const resolvedBannerImg = resolveStudioMediaUrl(liveBanner?.imageUrl);
              const showBannerImg =
                Boolean(resolvedBannerImg) && !bannerImgFailed[resolvedBannerImg] && !ov?.bgImageUrl;
              return (
                <div className="overflow-hidden border relative min-h-[112px]" style={cardCss}>
                  {showBannerImg ? (
                    <img
                      src={resolvedBannerImg}
                      alt={liveBanner.title || 'Banner'}
                      onError={() =>
                        setBannerImgFailed((prev) => ({ ...prev, [resolvedBannerImg]: true }))
                      }
                      className="w-full h-28 object-cover"
                    />
                  ) : (
                    <div className="p-4 text-white flex flex-col justify-between h-28">
                      <span
                        className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded w-fit"
                        style={{
                          backgroundColor: ov?.badgeBg || 'rgba(255,255,255,0.2)',
                          color: ov?.badgeTextColor || '#FFFFFF',
                        }}
                      >
                        {ov?.badgeText || 'Featured Batch'}
                      </span>
                      <div>
                        <div className="text-sm font-extrabold" style={{ color: ov?.titleColor || '#FFFFFF' }}>
                          {ov?.title || liveBanner?.title || 'Target MPPSC & Vyapam 2026'}
                        </div>
                        <div
                          className="text-[11px]"
                          style={{ color: ov?.subtitleColor || 'rgba(255,255,255,0.85)' }}
                        >
                          {ov?.subtitle || 'Live classes, PDF notes & test series'}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              );
            });
          }

          if (block.type === 'learning_cards') {
            const liveCourses = liveState?.counts?.courses ?? 3;
            const liveDoubts = liveState?.counts?.doubts ?? 2;
            const coursesCount = studentState === 'guest' || studentState === 'new' ? 0 : liveCourses;
            const doubtsCount = studentState === 'guest' ? 0 : liveDoubts;
            const tiles = [
              {
                key: 'learning_my_courses',
                label: t('My Courses', block.content?.myCoursesLabel || 'My Courses'),
                sub: coursesCount === 0 ? 'Browse Batches' : `${coursesCount} Active`,
                bg: block.style?.coursesColor || colors.lavenderTile,
                icon: BookOpen,
              },
              {
                key: 'learning_my_doubts',
                label: block.content?.myDoubtsLabel || 'My Doubts',
                sub: doubtsCount === 0 ? block.content?.myDoubtsZeroLabel || 'Ask a Doubt' : `${doubtsCount} Open`,
                bg: block.style?.doubtsColor || colors.mintTile,
                icon: HelpCircle,
              },
              {
                key: 'learning_view_history',
                label: block.content?.historyLabel || 'View History',
                sub: studentState === 'guest' ? 'No Activity' : '4 Watched',
                bg: block.style?.historyColor || colors.amberTile,
                icon: History,
              },
              {
                key: 'learning_downloads',
                label: block.content?.downloadsLabel || 'Downloads',
                sub: studentState === 'guest' ? block.content?.downloadsEmptyLabel || 'No Videos' : '2 Saved',
                bg: block.style?.downloadsColor || colors.peachTile,
                icon: Download,
              },
            ];
            return (
              <div key={block.id} className="space-y-2">
                <div className="text-xs font-extrabold px-1" style={{ color: colors.textPrimary }}>
                  {t('Start Learning', block.content?.title || 'Start Learning')}
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {tiles.map((tile) => {
                    const Icon = tile.icon;
                    return wrapDefaultCard(tile.key, tile.label, (ov) => (
                      <div
                        className="p-2.5 border h-full"
                        style={buildCardSurfaceStyle(undefined, colors, radiusPx, {
                          bgColor: tile.bg,
                          padding: 10,
                          ...ov,
                        })}
                      >
                        <div className="flex items-center justify-between mb-1">
                          <Icon className="w-4 h-4" style={{ color: ov?.iconColor || colors.textPrimary }} />
                          {ov?.badgeText && (
                            <span
                              className="text-[8px] font-bold px-1.5 py-0.5 rounded"
                              style={{
                                backgroundColor: ov.badgeBg || colors.accent,
                                color: ov.badgeTextColor || '#FFFFFF',
                              }}
                            >
                              {ov.badgeText}
                            </span>
                          )}
                        </div>
                        <div className="text-xs font-bold truncate" style={{ color: ov?.titleColor || colors.textPrimary }}>
                          {ov?.title || tile.label}
                        </div>
                        <div className="text-[10px] truncate" style={{ color: ov?.subtitleColor || colors.textSecondary }}>
                          {studentState === 'guest' && ov?.zeroLabel ? ov.zeroLabel : ov?.subtitle || tile.sub}
                        </div>
                      </div>
                    ));
                  })}
                </div>
              </div>
            );
          }

          if (block.type === 'quick_access') {
            const items = (block.content?.items || []).filter((i: any) => i.visible !== false);
            return (
              <div key={block.id} className="space-y-2">
                <div className="text-xs font-extrabold px-1" style={{ color: colors.textPrimary }}>
                  {t('Quick Access', block.content?.title || 'Quick Access')}
                </div>
                <div className="grid grid-cols-4 gap-1.5">
                  {items.map((item: any) => {
                    const qKey = `quick_${String(item.id || '').replace(/[^a-z0-9_]/gi, '_')}`;
                    return wrapDefaultCard(qKey, `Quick: ${item.label}`, (ov) => (
                      <div
                        className="p-2 border text-center h-full"
                        style={buildCardSurfaceStyle(undefined, colors, radiusPx, {
                          padding: 8,
                          ...ov,
                        })}
                      >
                        <Sparkles className="w-4 h-4 mx-auto mb-1" style={{ color: ov?.iconColor || colors.primary }} />
                        <div className="text-[10px] font-semibold truncate" style={{ color: ov?.titleColor || colors.textPrimary }}>
                          {ov?.title || item.label}
                        </div>
                      </div>
                    ));
                  })}
                </div>
              </div>
            );
          }

          return wrapBlock(
            block,
            index,
            <div
              className="p-3 border text-xs"
              style={{ backgroundColor: colors.surface, borderColor: colors.outline, borderRadius: radiusPx, color: colors.textPrimary }}
            >
              <div className="font-bold">{block.label}</div>
              <div className="text-[10px]" style={{ color: colors.textSecondary }}>
                Type: {block.type}
              </div>
            </div>
          );
        })}
      </div>
    );
  };

  const renderExtraBlocks = () => {
    const customBlocks = (screen?.blocks || []).filter((b) =>
      ['image_gif', 'custom_image', 'html_block', 'custom_card', 'code_widget', 'action_button', 'spacer'].includes(b.type)
    );
    if (customBlocks.length === 0) return null;
    return (
      <div className="space-y-2.5">
        {customBlocks.map((b) => {
          const realIdx = (screen?.blocks || []).findIndex((x) => x.id === b.id);
          return renderCustomStudioBlock(b, realIdx);
        })}
      </div>
    );
  };

  const renderTestsHomeScreen = () => {
    const ov = screen?.overrides || {};
    const cs = screen?.cardStyle;
    const sampleTests =
      networkState === 'empty'
        ? []
        : liveState?.tests?.length
          ? liveState.tests.slice(0, 3).map((tst) => ({
              title: tst.title,
              subtitle: `${tst.totalQuestions} Questions • ${tst.duration} Mins`,
              info: ov.detailsHint || 'Tap to open test details',
            }))
          : [
              { title: 'MP POLICE GK GS', subtitle: '200 Questions • 90 Mins', info: ov.detailsHint || 'Tap to open test details' },
              { title: 'Physics Test', subtitle: '50 Questions • 60 Mins', info: ov.detailsHint || 'Tap to open test details' },
            ];

    return (
      <div className="p-3 space-y-3">
        {wrapDefaultCard('tests_header_card', 'Tests Header', (cardOv) => (
          <div
            className="text-base font-extrabold px-1"
            style={{ color: cardOv?.titleColor || colors.textPrimary }}
          >
            {cardOv?.title || t('Tests Home', ov.pageTitle || 'Tests Home')}
          </div>
        ))}
        {renderExtraBlocks()}
        {sampleTests.length === 0 ? (
          <div
            className="p-6 text-center border text-xs"
            style={{ backgroundColor: colors.surface, borderColor: colors.outline, borderRadius: radiusPx, color: colors.textSecondary }}
          >
            {t('No tests available', ov.emptyMessage || 'No tests available')}
          </div>
        ) : (
          sampleTests.map((tst, idx) =>
            wrapDefaultCard(idx === 0 ? 'tests_item_card' : `tests_item_${idx}`, idx === 0 ? 'Mock Test Card' : `Test Card ${idx + 1}`, (cardOv) => {
              const cardSurface = buildCardSurfaceStyle(cs, colors, radiusPx, cardOv);
              const mergedBtnBg = cardOv?.buttonColor || cs?.buttonColor || colors.primary;
              const mergedBtnFg = cardOv?.buttonTextColor || cs?.buttonTextColor || '#FFFFFF';
              return (
                <div className="space-y-2" style={cardSurface}>
                  <span
                    className="inline-block px-2 py-0.5 text-[10px] font-bold rounded"
                    style={{
                      backgroundColor: cardOv?.badgeBg || cs?.badgeBg || colors.mintTile,
                      color: cardOv?.badgeTextColor || cs?.badgeText || colors.success,
                    }}
                  >
                    {cardOv?.badgeText || ov.badgeLabel || 'New Mock Test'}
                  </span>
                  <div className="text-sm font-extrabold" style={{ color: cardOv?.titleColor || cs?.titleColor || colors.textPrimary }}>
                    {idx === 0 && cardOv?.title ? cardOv.title : tst.title}
                  </div>
                  <div className="text-xs" style={{ color: cardOv?.subtitleColor || cs?.subtitleColor || colors.textSecondary }}>
                    {idx === 0 && cardOv?.subtitle ? cardOv.subtitle : tst.subtitle}
                  </div>
                  <div className="text-[11px] flex items-center gap-1" style={{ color: cardOv?.subtitleColor || cs?.subtitleColor || colors.textSecondary }}>
                    <FileText className="w-3 h-3" /> {tst.info}
                  </div>
                  <button
                    className="w-full py-2 text-xs font-bold"
                    style={{
                      backgroundColor: mergedBtnBg,
                      color: mergedBtnFg,
                      borderRadius: cardOv?.buttonRadius ?? cs?.buttonRadius ?? btnRadius,
                    }}
                  >
                    {t('Start Test', ov.startButtonLabel || 'Start Test')}
                  </button>
                </div>
              );
            })
          )
        )}
      </div>
    );
  };

  const renderPaidSeriesScreen = () => {
    const ov = screen?.overrides || {};
    const cs = screen?.cardStyle;
    const isOwned = studentState === 'paid';
    const liveSeries = liveState?.premiumTests?.length
      ? liveState.premiumTests.slice(0, 2)
      : [
          {
            id: 'demo',
            title: 'MP POLICE GK GS',
            description: '200 Questions • 90 Mins',
            price: 1,
            originalPrice: 10,
            discount: '90% OFF',
            examGoal: 'COMPETITIVE EXAMS',
          },
        ];

    return (
      <div className="p-3 space-y-3">
        {wrapDefaultCard('pts_toppers_bar', 'Toppers Header Strip', (cardOv) => (
          <div
            className="flex items-center justify-between p-1.5 rounded-xl"
            style={cardOv?.bgType ? buildCardSurfaceStyle(undefined, colors, radiusPx, cardOv) : undefined}
          >
            <div className="text-base font-extrabold" style={{ color: cardOv?.titleColor || colors.textPrimary }}>
              {cardOv?.title || t('Paid Test Series', ov.pageTitle || 'Paid Test Series')}
            </div>
            <span
              className="px-2 py-0.5 text-[10px] font-extrabold rounded-full flex items-center gap-1"
              style={{
                backgroundColor: cardOv?.badgeBg || colors.accent,
                color: cardOv?.badgeTextColor || '#FFFFFF',
              }}
            >
              <Award className="w-3 h-3" /> {cardOv?.badgeText || ov.toppersLabel || 'TOPPERS'}
            </span>
          </div>
        ))}
        {renderExtraBlocks()}
        {liveSeries.map((pkg, idx) =>
          wrapDefaultCard(idx === 0 ? 'pts_package_card' : `pts_pkg_${idx}`, idx === 0 ? 'Paid Series Package Card' : `Series Card ${idx + 1}`, (cardOv) => {
            const cardSurface = buildCardSurfaceStyle(cs, colors, radiusPx, cardOv);
            return (
              <div style={cardSurface} className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <span
                    className="px-2 py-0.5 text-[10px] font-bold rounded"
                    style={{
                      backgroundColor: cardOv?.badgeBg || cs?.badgeBg || colors.peachTile,
                      color: cardOv?.badgeTextColor || cs?.badgeText || colors.accent,
                    }}
                  >
                    {cardOv?.badgeText || `${ov.curatedBadge || 'Curated'} • ${pkg.discount || '50% OFF'}`}
                  </span>
                  <span className="text-[10px] font-semibold" style={{ color: colors.success }}>
                    {ov.instantAccessLabel || 'Instant Access'}
                  </span>
                </div>
                <div className="text-sm font-extrabold" style={{ color: cardOv?.titleColor || cs?.titleColor || colors.textPrimary }}>
                  {idx === 0 && cardOv?.title ? cardOv.title : pkg.title}
                </div>
                <div className="text-[11px]" style={{ color: cardOv?.subtitleColor || cs?.subtitleColor || colors.textSecondary }}>
                  {idx === 0 && cardOv?.subtitle ? cardOv.subtitle : pkg.description || pkg.examGoal}
                </div>
                <div className="flex items-baseline gap-2">
                  <span className="text-base font-black" style={{ color: cardOv?.titleColor || cs?.titleColor || colors.textPrimary }}>
                    ₹{pkg.price}
                  </span>
                  {pkg.originalPrice > pkg.price && (
                    <span className="text-xs line-through" style={{ color: cardOv?.subtitleColor || cs?.subtitleColor || colors.textSecondary }}>
                      ₹{pkg.originalPrice}
                    </span>
                  )}
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    className="py-2 text-xs font-bold border"
                    style={{
                      color: cardOv?.buttonColor || cs?.buttonColor || colors.primary,
                      borderColor: cardOv?.buttonColor || cs?.buttonColor || colors.primary,
                      borderRadius: cardOv?.buttonRadius ?? cs?.buttonRadius ?? btnRadius,
                    }}
                  >
                    {ov.freeDemoLabel || 'Free Demo'}
                  </button>
                  <button
                    className="py-2 text-xs font-bold"
                    style={{
                      backgroundColor: isOwned ? colors.success : cardOv?.buttonColor || cs?.buttonColor || colors.primary,
                      color: cardOv?.buttonTextColor || cs?.buttonTextColor || '#FFFFFF',
                      borderRadius: cardOv?.buttonRadius ?? cs?.buttonRadius ?? btnRadius,
                    }}
                  >
                    {isOwned ? ov.openOwnedLabel || 'Open Series' : `${ov.unlockLabel || 'Unlock'} ₹${pkg.price}`}
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>
    );
  };

  const renderBatchesScreen = () => {
    const ov = screen?.overrides || {};
    const cs = screen?.cardStyle;
    const liveBatches = liveState?.batches?.length
      ? liveState.batches.slice(0, 2)
      : [{ id: 'b1', title: 'MP Police Constable Target 2026', examGoal: 'MPPSC', price: 999, duration: '1 Year', thumbnail: '' }];
    const liveGoal = liveState?.examGoals?.[0]?.title || 'MPPSC & Vyapam';

    return (
      <div className="p-3 space-y-3">
        <div className="text-base font-extrabold" style={{ color: colors.textPrimary }}>
          {ov.pageTitle || 'Batches'}
        </div>
        {wrapDefaultCard('batches_search_bar', 'Search Bar', (cardOv) => (
          <div
            className="px-3 py-2 border flex items-center gap-2 text-xs"
            style={buildCardSurfaceStyle(undefined, colors, btnRadius, { padding: 9, ...cardOv })}
          >
            <Search className="w-3.5 h-3.5" style={{ color: cardOv?.iconColor || colors.textSecondary }} />
            <span className="truncate" style={{ color: cardOv?.subtitleColor || colors.textSecondary }}>
              {cardOv?.title || ov.searchPlaceholder || 'Search batches, exams...'}
            </span>
          </div>
        ))}
        {wrapDefaultCard('batches_goal_strip', 'Selected Goal Strip', (cardOv) => (
          <div
            className="px-3 py-1.5 border flex items-center justify-between text-[11px] font-bold"
            style={buildCardSurfaceStyle(undefined, colors, btnRadius, {
              bgColor: '#EFF6FF',
              padding: 8,
              ...cardOv,
            })}
          >
            <span style={{ color: cardOv?.titleColor || colors.primary }}>Goal: {cardOv?.title || liveGoal}</span>
            <span style={{ color: cardOv?.subtitleColor || colors.accent }}>Change</span>
          </div>
        ))}
        {renderExtraBlocks()}
        {liveBatches.map((batch, idx) =>
          wrapDefaultCard(idx === 0 ? 'batches_featured_card' : `batches_card_${idx}`, idx === 0 ? 'Batch Listing Card' : `Batch ${idx + 1}`, (cardOv) => {
            const cardSurface = buildCardSurfaceStyle(cs, colors, radiusPx, cardOv);
            return (
              <div style={cardSurface} className="space-y-2">
                <div
                  className="h-24 rounded-lg p-2.5 flex items-start justify-between text-white overflow-hidden relative"
                  style={{
                    background: batch.thumbnail
                      ? undefined
                      : `linear-gradient(135deg, ${colors.primary}, #0F172A)`,
                  }}
                >
                  {batch.thumbnail && (
                    <img src={batch.thumbnail} alt={batch.title} className="absolute inset-0 w-full h-full object-cover" />
                  )}
                  <span
                    className="relative z-10 text-[10px] font-bold px-2 py-0.5 rounded"
                    style={{
                      backgroundColor: cardOv?.badgeBg || 'rgba(15,23,42,0.65)',
                      color: cardOv?.badgeTextColor || '#FFFFFF',
                    }}
                  >
                    {cardOv?.badgeText || batch.examGoal || 'LIVE BATCH'}
                  </span>
                  <Heart className="w-4 h-4 relative z-10" />
                </div>
                <div className="text-sm font-extrabold" style={{ color: cardOv?.titleColor || cs?.titleColor || colors.textPrimary }}>
                  {idx === 0 && cardOv?.title ? cardOv.title : batch.title}
                </div>
                <div className="flex items-center justify-between text-[11px] font-semibold" style={{ color: cardOv?.buttonColor || cs?.buttonColor || colors.primary }}>
                  <span>{ov.viewAllCoursesLabel || 'View all courses'}</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </div>
                <button
                  className="w-full py-2 text-xs font-bold"
                  style={{
                    backgroundColor:
                      studentState === 'enrolled' || studentState === 'paid' || studentState === 'all'
                        ? colors.success
                        : cardOv?.buttonColor || cs?.buttonColor || colors.primary,
                    color: cardOv?.buttonTextColor || cs?.buttonTextColor || '#FFFFFF',
                    borderRadius: cardOv?.buttonRadius ?? cs?.buttonRadius ?? btnRadius,
                  }}
                >
                  {studentState === 'enrolled' || studentState === 'paid' || studentState === 'all'
                    ? ov.continueBatchLabel || 'Continue Learning'
                    : t('View Batch', ov.viewBatchLabel || 'View Batch')}
                </button>
              </div>
            );
          })
        )}
      </div>
    );
  };

  const renderSplashOnboardingScreen = () => {
    const activeIconLabel =
      liveState?.activeIcon?.labelEn || 'Festive Reader App Icon With Santa Hat';
    return (
      <div className="min-h-full flex flex-col items-center justify-center px-5 py-8 text-center space-y-4">
        {renderExtraBlocks()}

        {wrapDefaultCard('splash_logo_card', 'Splash Logo Card', (cardOv) => {
          const customCenterUrl = (cardOv?.centerMediaUrl || '').trim();
          const hideDefaultSvg = Boolean(cardOv?.hideDefaultSvg);
          const hasExplicitCardBg =
            cardOv &&
            (cardOv.bgColor ||
              cardOv.bgType === 'gradient' ||
              ((cardOv.bgType === 'image' || cardOv.bgType === 'gif') && cardOv.bgImageUrl));

          return (
            <div
              className="p-4 text-center space-y-3 w-full"
              style={
                hasExplicitCardBg
                  ? buildCardSurfaceStyle(undefined, colors, 24, {
                      bgColor: 'transparent',
                      borderWidth: 0,
                      ...cardOv,
                    })
                  : { backgroundColor: 'transparent' }
              }
            >
              {customCenterUrl ? (
                <img
                  src={customCenterUrl}
                  alt="Custom Splash Art"
                  className="w-40 h-40 object-contain mx-auto rounded-2xl"
                />
              ) : !hideDefaultSvg ? (
                <img
                  src="/assets/books-stack.svg"
                  alt="Books Stack Animation"
                  className="w-36 h-44 object-contain mx-auto"
                />
              ) : null}

              <div
                className="text-2xl font-extrabold tracking-wide"
                style={{ color: cardOv?.titleColor || '#FFFFFF' }}
              >
                {cardOv?.title || 'NSC Classes'}
              </div>
              {cardOv?.subtitle && (
                <div
                  className="text-xs font-medium"
                  style={{ color: cardOv?.subtitleColor || 'rgba(255,255,255,0.85)' }}
                >
                  {cardOv.subtitle}
                </div>
              )}
            </div>
          );
        })}

        {wrapDefaultCard('splash_festival_pill', 'Festival Badge Pill', (cardOv) => (
          <div
            className="inline-flex items-center justify-center px-3.5 py-1.5 rounded-full text-[11px] font-semibold mx-auto"
            style={{
              backgroundColor: cardOv?.bgColor || cardOv?.badgeBg || 'rgba(255,255,255,0.16)',
              color: cardOv?.titleColor || cardOv?.badgeTextColor || '#FFFFFF',
            }}
          >
            {cardOv?.title || activeIconLabel}
          </div>
        ))}

        {liveState?.appUpdate &&
          wrapDefaultCard('splash_update_banner', 'Play Store Update Prompt', (cardOv) => (
            <div
              className="w-full p-3 border text-left space-y-1.5 bg-white/95 shadow-sm"
              style={buildCardSurfaceStyle(undefined, colors, radiusPx, cardOv)}
            >
              <div
                className="text-xs font-extrabold"
                style={{ color: cardOv?.titleColor || colors.textPrimary }}
              >
                {cardOv?.title || 'Play Store Update Ready'}
              </div>
              <div
                className="text-[11px]"
                style={{ color: cardOv?.subtitleColor || colors.textSecondary }}
              >
                {cardOv?.subtitle ||
                  `Target Build #${liveState.appUpdate?.latestBuildNumber || 77} • ${
                    liveState.appUpdate?.forceUpdate ? 'Mandatory' : 'Optional'
                  }`}
              </div>
            </div>
          ))}
      </div>
    );
  };

  const renderAuthLoginScreen = () => {
    const iconPreview = liveState?.activeIcon?.previewPath
      ? `http://201.18.192.154:3001${liveState.activeIcon.previewPath}`
      : '';
    return (
      <div className="p-3 space-y-3">
        {wrapDefaultCard('auth_header_wave', 'Top Brand Header Wave', (cardOv) => (
          <div
            className="p-5 text-center space-y-2 border"
            style={buildCardSurfaceStyle(undefined, colors, 20, {
              bgColor: '#176CAB',
              borderWidth: 0,
              ...cardOv,
            })}
          >
            {iconPreview ? (
              <img src={iconPreview} alt="Logo" className="w-16 h-16 rounded-full mx-auto border-2 border-white/40 object-cover" />
            ) : (
              <div className="w-14 h-14 rounded-full mx-auto bg-white/20 flex items-center justify-center text-white font-black">
                NSC
              </div>
            )}
            <div className="text-sm font-extrabold" style={{ color: cardOv?.titleColor || '#FFFFFF' }}>
              {cardOv?.title || 'NSC Classes'}
            </div>
          </div>
        ))}
        {wrapDefaultCard('auth_mobile_card', 'Mobile Number Card', (cardOv) => (
          <div className="p-4 border space-y-3" style={buildCardSurfaceStyle(undefined, colors, radiusPx, cardOv)}>
            <div className="text-xs font-extrabold" style={{ color: cardOv?.titleColor || colors.textPrimary }}>
              {cardOv?.title || 'Please Enter Your Mobile Number'}
            </div>
            <div className="flex items-center gap-2 border rounded-lg px-3 py-2 text-xs text-slate-400 bg-slate-50">
              <span className="font-bold text-slate-700">+91</span>
              <span>98765 43210</span>
            </div>
            {wrapDefaultCard('auth_continue_btn', 'Continue CTA Button', (btnOv) => (
              <button
                className="w-full py-2.5 text-xs font-bold"
                style={{
                  backgroundColor: btnOv?.bgColor || btnOv?.buttonColor || colors.primary,
                  color: btnOv?.buttonTextColor || '#FFFFFF',
                  borderRadius: btnOv?.radius ?? btnRadius,
                }}
              >
                {btnOv?.title || 'Continue'}
              </button>
            ))}
          </div>
        ))}
        {renderExtraBlocks()}
      </div>
    );
  };

  const renderMyCoursesScreen = () => {
    const cs = screen?.cardStyle;
    const liveCourses = liveState?.courses?.length
      ? liveState.courses.slice(0, 3)
      : [{ id: 'c1', title: 'MPPSC Prelims Foundation Course', examGoal: 'MPPSC', price: 1499, originalPrice: 2999, thumbnail: '' }];
    return (
      <div className="p-3 space-y-3">
        <div className="text-base font-extrabold" style={{ color: colors.textPrimary }}>
          My Courses ({liveState?.counts?.courses ?? liveCourses.length})
        </div>
        {wrapDefaultCard('courses_continue_card', 'Continue Learning Card', (cardOv) => (
          <div
            className="p-3.5 text-white space-y-1.5"
            style={buildCardSurfaceStyle(cs, colors, radiusPx, {
              bgType: 'gradient',
              gradientStart: '#1E3A8A',
              gradientEnd: '#176CAB',
              borderWidth: 0,
              ...cardOv,
            })}
          >
            <span className="text-[10px] font-bold uppercase bg-white/20 px-2 py-0.5 rounded">Resume Lesson</span>
            <div className="text-sm font-extrabold" style={{ color: cardOv?.titleColor || '#FFFFFF' }}>
              {cardOv?.title || liveCourses[0]?.title}
            </div>
            <div className="w-full h-1.5 bg-white/25 rounded-full overflow-hidden">
              <div className="w-2/3 h-full bg-amber-400" />
            </div>
          </div>
        ))}
        {renderExtraBlocks()}
        {liveCourses.map((c, idx) =>
          wrapDefaultCard(idx === 0 ? 'courses_item_card' : `courses_item_${idx}`, idx === 0 ? 'Course Module Card' : `Course ${idx + 1}`, (cardOv) => (
            <div style={buildCardSurfaceStyle(cs, colors, radiusPx, cardOv)} className="space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-blue-50 text-blue-700">
                  {c.examGoal || 'COURSE'}
                </span>
                <span className="text-xs font-extrabold text-emerald-700">₹{c.price}</span>
              </div>
              <div className="text-sm font-bold" style={{ color: cardOv?.titleColor || colors.textPrimary }}>
                {idx === 0 && cardOv?.title ? cardOv.title : c.title}
              </div>
            </div>
          ))
        )}
      </div>
    );
  };

  const renderLiveDownloadsScreen = () => {
    const cs = screen?.cardStyle;
    const classes = liveState?.liveClasses?.length
      ? liveState.liveClasses.slice(0, 2)
      : [{ id: 'l1', title: 'MP GK Rapid Revision Live', instructor: 'NSC Faculty', status: 'live' }];
    return (
      <div className="p-3 space-y-3">
        <div className="text-base font-extrabold" style={{ color: colors.textPrimary }}>
          Live Classes ({liveState?.counts?.liveClasses ?? classes.length}) &amp; Downloads
        </div>
        {renderExtraBlocks()}
        {classes.map((cls, idx) =>
          wrapDefaultCard(idx === 0 ? 'live_class_card' : `live_card_${idx}`, 'Live Class Card', (cardOv) => (
            <div style={buildCardSurfaceStyle(cs, colors, radiusPx, cardOv)} className="space-y-1.5">
              <span
                className="inline-block text-[10px] font-bold px-2 py-0.5 rounded"
                style={{
                  backgroundColor: cardOv?.badgeBg || '#FEE2E2',
                  color: cardOv?.badgeTextColor || '#DC2626',
                }}
              >
                {cardOv?.badgeText || cls.status.toUpperCase()}
              </span>
              <div className="text-sm font-bold" style={{ color: cardOv?.titleColor || colors.textPrimary }}>
                {idx === 0 && cardOv?.title ? cardOv.title : cls.title}
              </div>
              <div className="text-[11px]" style={{ color: cardOv?.subtitleColor || colors.textSecondary }}>
                By {cls.instructor}
              </div>
            </div>
          ))
        )}
        {wrapDefaultCard('downloads_item_card', 'Offline Video Card', (cardOv) => (
          <div style={buildCardSurfaceStyle(cs, colors, radiusPx, cardOv)} className="flex items-center justify-between">
            <div>
              <div className="text-xs font-bold" style={{ color: cardOv?.titleColor || colors.textPrimary }}>
                {cardOv?.title || 'Saved Offline Lectures'}
              </div>
              <div className="text-[11px]" style={{ color: cardOv?.subtitleColor || colors.textSecondary }}>
                {cardOv?.subtitle || 'Available without internet'}
              </div>
            </div>
            <Download className="w-4 h-4" style={{ color: cardOv?.iconColor || colors.primary }} />
          </div>
        ))}
      </div>
    );
  };

  const renderCheckoutScreen = () => {
    const cs = screen?.cardStyle;
    const pkg = liveState?.premiumTests?.[0];
    return (
      <div className="p-3 space-y-3">
        <div className="text-base font-extrabold" style={{ color: colors.textPrimary }}>
          Order Summary &amp; Checkout
        </div>
        {wrapDefaultCard('checkout_summary_card', 'Order Summary Card', (cardOv) => (
          <div style={buildCardSurfaceStyle(cs, colors, radiusPx, cardOv)} className="space-y-2">
            <div className="text-xs font-bold" style={{ color: cardOv?.titleColor || colors.textPrimary }}>
              {cardOv?.title || pkg?.title || 'MPPSC Test Series Bundle'}
            </div>
            <div className="flex justify-between text-xs pt-1 border-t border-slate-100">
              <span style={{ color: cardOv?.subtitleColor || colors.textSecondary }}>Total Payable</span>
              <span className="font-extrabold text-emerald-700">₹{pkg?.price ?? 499}</span>
            </div>
          </div>
        ))}
        {wrapDefaultCard('checkout_coupon_card', 'Coupon Code Card', (cardOv) => (
          <div
            style={buildCardSurfaceStyle(cs, colors, radiusPx, { bgColor: '#FFFBEB', ...cardOv })}
            className="flex items-center justify-between text-xs"
          >
            <span className="font-bold" style={{ color: cardOv?.titleColor || '#92400E' }}>
              {cardOv?.title || 'Apply Promo Coupon'}
            </span>
            <span className="font-bold text-blue-600">Apply</span>
          </div>
        ))}
        {renderExtraBlocks()}
        {wrapDefaultCard('checkout_pay_btn', 'Pay Now Button', (cardOv) => (
          <button
            className="w-full py-2.5 text-xs font-bold"
            style={{
              backgroundColor: cardOv?.bgColor || cardOv?.buttonColor || colors.primary,
              color: cardOv?.buttonTextColor || '#FFFFFF',
              borderRadius: cardOv?.radius ?? btnRadius,
            }}
          >
            {cardOv?.title || `Proceed to Pay ₹${pkg?.price ?? 499}`}
          </button>
        ))}
      </div>
    );
  };

  const renderDoubtsAlertsScreen = () => {
    const cs = screen?.cardStyle;
    const alerts = liveState?.notifications?.length
      ? liveState.notifications.slice(0, 3)
      : [{ id: 'n1', title: 'Welcome to NSC Smart Classes!', body: 'Dynamic notifications are live.', type: 'info' }];
    return (
      <div className="p-3 space-y-3">
        <div className="text-base font-extrabold" style={{ color: colors.textPrimary }}>
          Doubts ({liveState?.counts?.doubts ?? 0}) &amp; Alerts ({liveState?.counts?.notifications ?? alerts.length})
        </div>
        {wrapDefaultCard('doubts_ask_card', 'Ask a Doubt Banner', (cardOv) => (
          <div
            style={buildCardSurfaceStyle(cs, colors, radiusPx, { bgColor: '#EFF6FF', ...cardOv })}
            className="flex items-center justify-between"
          >
            <div>
              <div className="text-xs font-extrabold" style={{ color: cardOv?.titleColor || colors.primary }}>
                {cardOv?.title || 'Ask a Doubt'}
              </div>
              <div className="text-[11px]" style={{ color: cardOv?.subtitleColor || colors.textSecondary }}>
                {cardOv?.subtitle || 'Chat directly with faculty'}
              </div>
            </div>
            <HelpCircle className="w-5 h-5" style={{ color: cardOv?.iconColor || colors.primary }} />
          </div>
        ))}
        {renderExtraBlocks()}
        {alerts.map((n, idx) =>
          wrapDefaultCard(idx === 0 ? 'alerts_notification_card' : `alert_${idx}`, 'Notification Item Card', (cardOv) => (
            <div style={buildCardSurfaceStyle(cs, colors, radiusPx, cardOv)} className="space-y-1">
              <div className="text-xs font-bold" style={{ color: cardOv?.titleColor || colors.textPrimary }}>
                {idx === 0 && cardOv?.title ? cardOv.title : n.title}
              </div>
              <div className="text-[11px] line-clamp-2" style={{ color: cardOv?.subtitleColor || colors.textSecondary }}>
                {n.body}
              </div>
            </div>
          ))
        )}
      </div>
    );
  };

  const renderSearchStatesScreen = () => {
    const cs = screen?.cardStyle;
    return (
      <div className="p-3 space-y-3">
        <div className="text-base font-extrabold" style={{ color: colors.textPrimary }}>
          Global Search &amp; Saved
        </div>
        {wrapDefaultCard('search_input_card', 'Global Search Input', (cardOv) => (
          <div
            className="px-3 py-2 border flex items-center gap-2 text-xs"
            style={buildCardSurfaceStyle(cs, colors, btnRadius, { padding: 10, ...cardOv })}
          >
            <Search className="w-3.5 h-3.5" style={{ color: cardOv?.iconColor || colors.textSecondary }} />
            <span style={{ color: cardOv?.subtitleColor || colors.textSecondary }}>
              {cardOv?.title || 'Search courses, batches, tests...'}
            </span>
          </div>
        ))}
        {renderExtraBlocks()}
        {wrapDefaultCard('search_wishlist_card', 'Saved / History Card', (cardOv) => (
          <div style={buildCardSurfaceStyle(cs, colors, radiusPx, cardOv)} className="space-y-1">
            <div className="text-xs font-bold" style={{ color: cardOv?.titleColor || colors.textPrimary }}>
              {cardOv?.title || liveState?.batches?.[0]?.title || 'Saved Courses & History'}
            </div>
            <div className="text-[11px]" style={{ color: cardOv?.subtitleColor || colors.textSecondary }}>
              {cardOv?.subtitle || `${liveState?.counts?.courses ?? 0} Courses • ${liveState?.counts?.tests ?? 0} Tests available`}
            </div>
          </div>
        ))}
      </div>
    );
  };

  const renderProfileScreen = () => {
    const ov = screen?.overrides || {};
    const cs = screen?.cardStyle;
    return (
      <div className="p-3 space-y-3">
        <div className="text-base font-extrabold" style={{ color: colors.textPrimary }}>
          {ov.pageTitle || 'Profile'}
        </div>
        {wrapDefaultCard('profile_header_card', 'Student Profile Card', (cardOv) => (
          <div style={buildCardSurfaceStyle(cs, colors, radiusPx, cardOv)} className="flex items-center gap-3">
            <div
              className="w-11 h-11 rounded-full flex items-center justify-center text-white font-bold"
              style={{ backgroundColor: cardOv?.iconBgColor || colors.primary }}
            >
              {studentState === 'guest' ? 'G' : studentState === 'all' ? 'U' : 'A'}
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-sm font-bold truncate" style={{ color: cardOv?.titleColor || cs?.titleColor || colors.textPrimary }}>
                {cardOv?.title ||
                  (studentState === 'guest'
                    ? 'Guest Student'
                    : studentState === 'all'
                    ? 'All Students View'
                    : 'Aarav Sharma')}
              </div>
              <div className="text-[11px]" style={{ color: cardOv?.subtitleColor || cs?.subtitleColor || colors.textSecondary }}>
                {cardOv?.subtitle || (studentState === 'guest' ? 'Not signed in' : `${liveState?.counts?.users ?? 1} Registered Users`)}
              </div>
            </div>
          </div>
        ))}
        {renderExtraBlocks()}
        <div className="space-y-1.5">
          {[
            { key: 'profile_menu_courses', label: 'My Courses' },
            { key: 'profile_menu_payments', label: 'Payment History' },
            { key: 'profile_menu_settings', label: 'Settings (App Icon & Theme)' },
          ].map((row) =>
            wrapDefaultCard(row.key, `Menu: ${row.label}`, (cardOv) => (
              <div
                style={buildCardSurfaceStyle(cs, colors, radiusPx, { padding: 10, ...cardOv })}
                className="flex items-center justify-between text-xs"
              >
                <span className="font-semibold" style={{ color: cardOv?.titleColor || cs?.titleColor || colors.textPrimary }}>
                  {cardOv?.title || row.label}
                </span>
                <ChevronRight className="w-3.5 h-3.5" style={{ color: cardOv?.subtitleColor || cs?.subtitleColor || colors.textSecondary }} />
              </div>
            ))
          )}
        </div>
      </div>
    );
  };

  const renderScreenBody = () => {
    const notice = renderMaintenanceOrNetwork();
    if (notice && (bundle.rules.maintenance.fullScreen || networkState === 'offline' || networkState === 'error')) {
      return notice;
    }

    return (
      <>
        {notice}
        {screenId === 'home'
          ? renderHomeScreen()
          : screenId === 'tests_home'
          ? renderTestsHomeScreen()
          : screenId === 'paid_test_series'
          ? renderPaidSeriesScreen()
          : screenId === 'batches'
          ? renderBatchesScreen()
          : screenId === 'profile'
          ? renderProfileScreen()
          : screenId === 'splash_onboarding'
          ? renderSplashOnboardingScreen()
          : screenId === 'auth_login'
          ? renderAuthLoginScreen()
          : screenId === 'my_courses'
          ? renderMyCoursesScreen()
          : screenId === 'live_downloads'
          ? renderLiveDownloadsScreen()
          : screenId === 'checkout'
          ? renderCheckoutScreen()
          : screenId === 'doubts_alerts'
          ? renderDoubtsAlertsScreen()
          : renderSearchStatesScreen()}
      </>
    );
  };

  const visibleTabs = [...(bundle.navigation.tabs || [])]
    .filter((t) => t.visible !== false)
    .sort((a, b) => a.order - b.order);

  const tabIconMap: Record<string, any> = {
    home: Home,
    batches: BookOpen,
    tests: Calendar,
    profile: User,
  };

  return (
    <div className="flex flex-col items-center">
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setCanvasDragOver(true);
        }}
        onDragLeave={() => setCanvasDragOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setCanvasDragOver(false);
          const paletteType = e.dataTransfer.getData('application/x-studio-palette');
          if (paletteType && onDropPaletteType) {
            onDropPaletteType(paletteType);
          }
        }}
        className={`border-[8px] border-slate-900 rounded-[32px] shadow-2xl overflow-hidden flex flex-col relative transition-all ${
          canvasDragOver ? 'ring-4 ring-blue-500 ring-offset-2' : ''
        }`}
        style={{
          width: widthPx,
          height: 640,
          ...canvasStyle,
        }}
      >
        {/* Animated Image / GIF / SVG Screen Background */}
        {effectiveBg &&
          (effectiveBg.type === 'image' || effectiveBg.type === 'gif') &&
          Boolean(resolveStudioMediaUrl(effectiveBg.imageUrl)) && (
            <img
              src={resolveStudioMediaUrl(effectiveBg.imageUrl)}
              alt="Screen Background"
              className="absolute inset-0 w-full h-full pointer-events-none z-0"
              style={{
                objectFit:
                  effectiveBg.fit === 'contain'
                    ? 'contain'
                    : effectiveBg.fit === 'fill'
                      ? 'fill'
                      : 'cover',
              }}
            />
          )}

        {/* Background Overlay */}
        {effectiveBg && Number(effectiveBg.overlayOpacity || 0) > 0 && (
          <div
            className="absolute inset-0 pointer-events-none"
            style={{
              backgroundColor: effectiveBg.overlayColor || '#000000',
              opacity: Number(effectiveBg.overlayOpacity || 0),
            }}
          />
        )}

        {/* Status Bar */}
        <div
          className="px-5 py-1.5 flex items-center justify-between text-[10px] font-bold relative z-10"
          style={
            isSplashScreen
              ? { backgroundColor: 'transparent', color: '#FFFFFF' }
              : { backgroundColor: colors.surface, color: colors.textPrimary }
          }
        >
          <span>3:27</span>
          <div className="w-16 h-3.5 bg-slate-900 rounded-full" />
          <span>5G • 88%</span>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto relative z-10">{renderScreenBody()}</div>

        {/* Drop Indicator */}
        {canvasDragOver && (
          <div className="absolute inset-x-3 bottom-14 z-30 py-2 bg-blue-600/90 text-white text-xs font-bold text-center rounded-xl pointer-events-none">
            Drop component onto {screen?.title}
          </div>
        )}

        {/* Bottom Tabs */}
        {!isSplashScreen && (
          <div
            className="border-t px-2 py-1.5 flex items-center justify-around shrink-0 relative z-10"
            style={{ backgroundColor: colors.surface, borderColor: colors.outline }}
          >
          {visibleTabs.map((tab) => {
            const Icon = tabIconMap[tab.id] || Video;
            const isTabActive =
              (tab.id === 'home' && screenId === 'home') ||
              (tab.id === 'batches' && screenId === 'batches') ||
              (tab.id === 'tests' && screenId === 'tests_home') ||
              (tab.id === 'profile' && screenId === 'profile');

            const targetScreen =
              tab.id === 'home'
                ? 'home'
                : tab.id === 'batches'
                ? 'batches'
                : tab.id === 'tests'
                ? 'tests_home'
                : tab.id === 'profile'
                ? 'profile'
                : screenId;

            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onChangeScreen && onChangeScreen(targetScreen)}
                className="flex flex-col items-center gap-0.5 px-2 py-0.5"
              >
                <Icon
                  className="w-4 h-4"
                  style={{ color: isTabActive ? colors.accent : colors.textSecondary }}
                />
                <span
                  className="text-[10px] font-semibold"
                  style={{ color: isTabActive ? colors.accent : colors.textSecondary }}
                >
                  {tab.label}
                </span>
              </button>
            );
          })}
          </div>
        )}
      </div>
    </div>
  );
}
