'use client';

import React, { useState } from 'react';
import { Plus, Trash2, Sparkles, Lock, Globe, Sliders, Palette, Compass, Image as ImageIcon } from 'lucide-react';
import { ImageUpload } from '@/components/admin/ImageUpload';
import { RouteSelect } from '@/components/admin/RouteSelect';
import { StudioBundle, THEME_PRESETS } from './types';

interface Props {
  bundle: StudioBundle;
  onChangeBundle: (next: StudioBundle) => void;
  canEdit: boolean;
}

export function DesignSystemModule({ bundle, onChangeBundle, canEdit }: Props) {
  const ds = bundle.designSystem;

  const applyPreset = (presetKey: string) => {
    if (!canEdit) return;
    const preset = THEME_PRESETS[presetKey];
    if (!preset) return;
    onChangeBundle({
      ...bundle,
      designSystem: {
        ...ds,
        activePreset: presetKey,
        themeMode: preset.themeMode,
        colors: { ...ds.colors, ...preset.colors },
      },
    });
  };

  return (
    <div className="space-y-4">
      <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div>
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Palette className="w-4 h-4 text-blue-600" /> Theme Presets & Brand Kit
            </h2>
            <p className="text-xs text-slate-500">
              Global edits apply across Home, Batches, Tests Home, Paid Test Series, and Profile.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {Object.entries(THEME_PRESETS).map(([key, p]) => (
              <button
                key={key}
                type="button"
                disabled={!canEdit}
                onClick={() => applyPreset(key)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all ${
                  ds.activePreset === key
                    ? 'bg-blue-600 text-white border-blue-600'
                    : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-2">
          {(['appName', 'wordmark', 'logoUrl', 'compactMarkUrl', 'fallbackImageUrl'] as const).map((k) => (
            <div key={k} className="space-y-1">
              <label className="text-xs font-semibold text-slate-600">{k}</label>
              <input
                type="text"
                disabled={!canEdit}
                value={(ds.brandKit as any)[k] || ''}
                onChange={(e) =>
                  onChangeBundle({
                    ...bundle,
                    designSystem: {
                      ...ds,
                      brandKit: { ...ds.brandKit, [k]: e.target.value },
                    },
                  })
                }
                className="w-full text-xs border border-slate-200 rounded-lg px-2.5 py-1.5"
              />
            </div>
          ))}
          <div className="space-y-1">
            <label className="text-xs font-semibold text-slate-600">Theme Mode</label>
            <select
              disabled={!canEdit}
              value={ds.themeMode}
              onChange={(e) =>
                onChangeBundle({
                  ...bundle,
                  designSystem: { ...ds, themeMode: e.target.value as any },
                })
              }
              className="w-full text-xs border border-slate-200 rounded-lg px-2.5 py-1.5"
            >
              <option value="light">Light</option>
              <option value="dark">Dark</option>
              <option value="system">Follow System</option>
            </select>
          </div>
        </div>
      </div>

      {/* Global App Background Designer (Solid / Gradient / Image / GIF) */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div>
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <ImageIcon className="w-4 h-4 text-blue-600" /> Global App Background (Image, Animated GIF, Gradient or Solid)
            </h3>
            <p className="text-xs text-slate-500">
              Applies to every screen unless a screen sets its own background override in Visual Editor.
            </p>
          </div>
          <select
            disabled={!canEdit}
            value={ds.background?.type || 'solid'}
            onChange={(e) =>
              onChangeBundle({
                ...bundle,
                designSystem: {
                  ...ds,
                  background: { ...(ds.background || {}), type: e.target.value as any },
                },
              })
            }
            className="text-xs font-semibold border border-slate-200 rounded-lg px-2.5 py-1.5"
          >
            <option value="solid">Solid Color</option>
            <option value="gradient">Linear Gradient</option>
            <option value="image">Image Background</option>
            <option value="gif">Animated GIF Background</option>
          </select>
        </div>

        {ds.background?.type === 'gradient' && (
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="text-xs font-semibold text-slate-600">Gradient Start</label>
              <input
                type="color"
                disabled={!canEdit}
                value={ds.background?.gradientStart || '#F4F6FA'}
                onChange={(e) =>
                  onChangeBundle({
                    ...bundle,
                    designSystem: {
                      ...ds,
                      background: { ...(ds.background || { type: 'gradient' }), gradientStart: e.target.value },
                    },
                  })
                }
                className="w-full h-9 rounded border border-slate-200"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-600">Gradient End</label>
              <input
                type="color"
                disabled={!canEdit}
                value={ds.background?.gradientEnd || '#DBEAFE'}
                onChange={(e) =>
                  onChangeBundle({
                    ...bundle,
                    designSystem: {
                      ...ds,
                      background: { ...(ds.background || { type: 'gradient' }), gradientEnd: e.target.value },
                    },
                  })
                }
                className="w-full h-9 rounded border border-slate-200"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-600">Angle (deg)</label>
              <input
                type="number"
                disabled={!canEdit}
                value={ds.background?.gradientAngle ?? 135}
                onChange={(e) =>
                  onChangeBundle({
                    ...bundle,
                    designSystem: {
                      ...ds,
                      background: { ...(ds.background || { type: 'gradient' }), gradientAngle: Number(e.target.value) },
                    },
                  })
                }
                className="w-full text-xs border border-slate-200 rounded-lg px-2.5 py-2"
              />
            </div>
          </div>
        )}

        {(ds.background?.type === 'image' || ds.background?.type === 'gif') && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-start">
            <ImageUpload
              value={ds.background?.imageUrl || ''}
              onChange={(url) =>
                onChangeBundle({
                  ...bundle,
                  designSystem: {
                    ...ds,
                    background: { type: ds.background?.type || 'image', ...(ds.background || {}), imageUrl: url },
                  },
                })
              }
            />
            <div className="space-y-2">
              <label className="text-xs font-semibold text-slate-600">Background Image / .GIF URL</label>
              <input
                type="text"
                disabled={!canEdit}
                placeholder="https://.../animation.gif"
                value={ds.background?.imageUrl || ''}
                onChange={(e) =>
                  onChangeBundle({
                    ...bundle,
                    designSystem: {
                      ...ds,
                      background: { type: ds.background?.type || 'image', ...(ds.background || {}), imageUrl: e.target.value },
                    },
                  })
                }
                className="w-full text-xs border border-slate-200 rounded-lg px-2.5 py-1.5"
              />
              <div className="grid grid-cols-2 gap-2">
                <select
                  disabled={!canEdit}
                  value={ds.background?.fit || 'cover'}
                  onChange={(e) =>
                    onChangeBundle({
                      ...bundle,
                      designSystem: {
                        ...ds,
                        background: { ...(ds.background || { type: 'image' }), fit: e.target.value as any },
                      },
                    })
                  }
                  className="text-xs border border-slate-200 rounded-lg px-2 py-1.5"
                >
                  <option value="cover">Cover</option>
                  <option value="contain">Contain</option>
                  <option value="fill">Fill</option>
                </select>
                <input
                  type="number"
                  step={0.05}
                  min={0}
                  max={0.9}
                  disabled={!canEdit}
                  placeholder="Overlay opacity (0-0.9)"
                  value={ds.background?.overlayOpacity ?? 0}
                  onChange={(e) =>
                    onChangeBundle({
                      ...bundle,
                      designSystem: {
                        ...ds,
                        background: { ...(ds.background || { type: 'image' }), overlayOpacity: Number(e.target.value) },
                      },
                    })
                  }
                  className="text-xs border border-slate-200 rounded-lg px-2 py-1.5"
                />
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Color Roles */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
        <h3 className="text-sm font-bold text-slate-900">Color Roles</h3>
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
          {Object.entries(ds.colors).map(([role, hex]) => (
            <div key={role} className="p-2 border border-slate-200 rounded-lg space-y-1.5">
              <div className="text-[11px] font-semibold text-slate-700 truncate">{role}</div>
              <div className="flex items-center gap-1.5">
                <input
                  type="color"
                  disabled={!canEdit}
                  value={/^#[0-9a-fA-F]{6}$/.test(hex) ? hex : '#176CAB'}
                  onChange={(e) =>
                    onChangeBundle({
                      ...bundle,
                      designSystem: {
                        ...ds,
                        colors: { ...ds.colors, [role]: e.target.value.toUpperCase() },
                      },
                    })
                  }
                  className="w-7 h-7 rounded cursor-pointer border-0 p-0"
                />
                <input
                  type="text"
                  disabled={!canEdit}
                  value={hex}
                  onChange={(e) =>
                    onChangeBundle({
                      ...bundle,
                      designSystem: {
                        ...ds,
                        colors: { ...ds.colors, [role]: e.target.value },
                      },
                    })
                  }
                  className="w-full text-[11px] font-mono border border-slate-200 rounded px-1.5 py-1"
                />
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Typography & Spacing */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
          <h3 className="text-sm font-bold text-slate-900">Typography Scale</h3>
          <div className="grid grid-cols-2 gap-3">
            {Object.entries(ds.typography).map(([k, v]) => (
              <div key={k} className="space-y-1">
                <label className="text-xs font-semibold text-slate-600">{k}</label>
                <input
                  type={typeof v === 'number' ? 'number' : 'text'}
                  disabled={!canEdit}
                  value={v}
                  onChange={(e) =>
                    onChangeBundle({
                      ...bundle,
                      designSystem: {
                        ...ds,
                        typography: {
                          ...ds.typography,
                          [k]: typeof v === 'number' ? Number(e.target.value) : e.target.value,
                        },
                      },
                    })
                  }
                  className="w-full text-xs border border-slate-200 rounded-lg px-2.5 py-1.5"
                />
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
          <h3 className="text-sm font-bold text-slate-900">Spacing & Corner Radii</h3>
          <div className="grid grid-cols-2 gap-3">
            {Object.entries(ds.spacing).map(([k, v]) => (
              <div key={k} className="space-y-1">
                <label className="text-xs font-semibold text-slate-600">{k} (px)</label>
                <input
                  type="number"
                  disabled={!canEdit}
                  value={v}
                  onChange={(e) =>
                    onChangeBundle({
                      ...bundle,
                      designSystem: {
                        ...ds,
                        spacing: { ...ds.spacing, [k]: Number(e.target.value) },
                      },
                    })
                  }
                  className="w-full text-xs border border-slate-200 rounded-lg px-2.5 py-1.5"
                />
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

export function NavigationModule({ bundle, onChangeBundle, canEdit }: Props) {
  const nav = bundle.navigation;

  return (
    <div className="space-y-4">
      {/* Bottom Tabs */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div>
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Compass className="w-4 h-4 text-blue-600" /> Bottom Navigation Tabs
            </h2>
            <p className="text-xs text-slate-500">
              Control bottom tab labels, visibility, routes, and default landing tab.
            </p>
          </div>
          <select
            disabled={!canEdit}
            value={nav.defaultTab}
            onChange={(e) =>
              onChangeBundle({ ...bundle, navigation: { ...nav, defaultTab: e.target.value } })
            }
            className="text-xs border border-slate-200 rounded-lg px-2.5 py-1.5"
          >
            {nav.tabs.map((t) => (
              <option key={t.id} value={t.id}>
                Default Tab: {t.label}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-2">
          {nav.tabs.map((tab, idx) => (
            <div
              key={tab.id}
              className="grid grid-cols-1 sm:grid-cols-5 gap-2 items-center p-2.5 border border-slate-200 rounded-lg"
            >
              <input
                type="text"
                disabled={!canEdit}
                value={tab.label}
                onChange={(e) => {
                  const next = [...nav.tabs];
                  next[idx] = { ...tab, label: e.target.value };
                  onChangeBundle({ ...bundle, navigation: { ...nav, tabs: next } });
                }}
                className="text-xs font-semibold border border-slate-200 rounded px-2 py-1.5"
              />
              <RouteSelect
                disabled={!canEdit}
                value={tab.route}
                emptyLabel="-- Select Tab Path --"
                onChange={(nextRoute) => {
                  const next = [...nav.tabs];
                  next[idx] = { ...tab, route: nextRoute };
                  onChangeBundle({ ...bundle, navigation: { ...nav, tabs: next } });
                }}
                className="text-xs font-mono border border-slate-200 rounded px-2 py-1.5 bg-white"
              />
              <input
                type="number"
                disabled={!canEdit}
                value={tab.order}
                onChange={(e) => {
                  const next = [...nav.tabs];
                  next[idx] = { ...tab, order: Number(e.target.value) };
                  onChangeBundle({ ...bundle, navigation: { ...nav, tabs: next } });
                }}
                className="text-xs border border-slate-200 rounded px-2 py-1.5"
              />
              <label className="flex items-center gap-2 text-xs">
                <input
                  type="checkbox"
                  disabled={!canEdit}
                  checked={tab.visible}
                  onChange={(e) => {
                    const next = [...nav.tabs];
                    next[idx] = { ...tab, visible: e.target.checked };
                    onChangeBundle({ ...bundle, navigation: { ...nav, tabs: next } });
                  }}
                />
                Visible
              </label>
              <span className="text-[11px] font-mono text-slate-500">ID: {tab.id}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Top Bar Configuration */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
        <h3 className="text-sm font-bold text-slate-900">Home Header & TEST Shortcut</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div className="space-y-1">
            <label className="text-xs font-semibold text-slate-600">TEST Shortcut Label</label>
            <input
              type="text"
              disabled={!canEdit}
              value={nav.topBar.testShortcutLabel}
              onChange={(e) =>
                onChangeBundle({
                  ...bundle,
                  navigation: { ...nav, topBar: { ...nav.topBar, testShortcutLabel: e.target.value } },
                })
              }
              className="w-full text-xs border border-slate-200 rounded-lg px-2.5 py-1.5"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-semibold text-slate-600">
              TEST Shortcut Destination (e.g. Paid Test Series vs Tests Home)
            </label>
            <RouteSelect
              disabled={!canEdit}
              value={nav.topBar.testShortcutRoute}
              emptyLabel="-- Select Shortcut Screen --"
              onChange={(nextRoute) =>
                onChangeBundle({
                  ...bundle,
                  navigation: { ...nav, topBar: { ...nav.topBar, testShortcutRoute: nextRoute } },
                })
              }
            />
          </div>
        </div>
        <div className="flex flex-wrap gap-4 pt-2">
          {(
            [
              ['showAvatar', 'Show Avatar'],
              ['showExamSelector', 'Show Exam Selector'],
              ['showTestShortcut', 'Show TEST Shortcut'],
              ['showNotificationBell', 'Show Notification Bell'],
              ['showSupportIcon', 'Show Support Icon'],
            ] as const
          ).map(([k, lbl]) => (
            <label key={k} className="flex items-center gap-2 text-xs">
              <input
                type="checkbox"
                disabled={!canEdit}
                checked={Boolean((nav.topBar as any)[k])}
                onChange={(e) =>
                  onChangeBundle({
                    ...bundle,
                    navigation: { ...nav, topBar: { ...nav.topBar, [k]: e.target.checked } },
                  })
                }
              />
              {lbl}
            </label>
          ))}
        </div>
      </div>
    </div>
  );
}

export function ContentMediaModule({ bundle, onChangeBundle, canEdit }: Props) {
  const [newKey, setNewKey] = useState('');
  const [newEn, setNewEn] = useState('');
  const [newHi, setNewHi] = useState('');
  const content = bundle.content;

  const addBanner = (placement: 'home' | 'batches' | 'test_series') => {
    if (!canEdit) return;
    const item = {
      id: `pl_${Date.now()}`,
      title: 'New Promotional Slide',
      imageUrl: '',
      route: placement === 'test_series' ? '/premium-test-series' : '/batch-home',
      active: true,
      order: content.placements[placement].length,
    };
    onChangeBundle({
      ...bundle,
      content: {
        ...content,
        placements: {
          ...content.placements,
          [placement]: [...content.placements[placement], item],
        },
      },
    });
  };

  const addPopup = () => {
    if (!canEdit) return;
    onChangeBundle({
      ...bundle,
      content: {
        ...content,
        popups: [
          ...content.popups,
          {
            id: `pop_${Date.now()}`,
            title: 'New Scholarship Offer',
            body: 'Flat 30% OFF on MPPSC Test Series',
            ctaLabel: 'View Offer',
            ctaRoute: '/premium-test-series',
            placement: 'strip',
            priority: 1,
            active: true,
            dismissible: true,
            maxImpressionsPerDay: 2,
            blockedContexts: ['/onboarding', '/otp', '/pusches-order-summary', '/tests/'],
          },
        ],
      },
    });
  };

  const addTranslation = () => {
    if (!canEdit || !newKey.trim()) return;
    onChangeBundle({
      ...bundle,
      content: {
        ...content,
        strings: {
          en: { ...content.strings.en, [newKey.trim()]: newEn.trim() || newKey.trim() },
          hi: { ...content.strings.hi, [newKey.trim()]: newHi.trim() },
        },
      },
    });
    setNewKey('');
    setNewEn('');
    setNewHi('');
  };

  return (
    <div className="space-y-4">
      {/* Placement Banners */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-4">
        <h2 className="text-base font-bold text-slate-900">Placement Banner Collections</h2>
        {(['home', 'batches', 'test_series'] as const).map((placement) => (
          <div key={placement} className="border border-slate-200 rounded-lg p-3 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase text-slate-700">
                Placement: {placement.replace('_', ' ')} ({content.placements[placement].length})
              </span>
              {canEdit && (
                <button
                  type="button"
                  onClick={() => addBanner(placement)}
                  className="text-xs font-semibold text-blue-600 flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" /> Add Slide
                </button>
              )}
            </div>
            {content.placements[placement].map((b, idx) => (
              <div key={b.id} className="grid grid-cols-1 md:grid-cols-5 gap-2 items-center bg-slate-50 p-2 rounded">
                <input
                  type="text"
                  disabled={!canEdit}
                  placeholder="Title"
                  value={b.title}
                  onChange={(e) => {
                    const list = [...content.placements[placement]];
                    list[idx] = { ...b, title: e.target.value };
                    onChangeBundle({
                      ...bundle,
                      content: { ...content, placements: { ...content.placements, [placement]: list } },
                    });
                  }}
                  className="text-xs border border-slate-200 rounded px-2 py-1"
                />
                <input
                  type="text"
                  disabled={!canEdit}
                  placeholder="Image URL"
                  value={b.imageUrl}
                  onChange={(e) => {
                    const list = [...content.placements[placement]];
                    list[idx] = { ...b, imageUrl: e.target.value };
                    onChangeBundle({
                      ...bundle,
                      content: { ...content, placements: { ...content.placements, [placement]: list } },
                    });
                  }}
                  className="text-xs border border-slate-200 rounded px-2 py-1"
                />
                <RouteSelect
                  disabled={!canEdit}
                  value={b.route}
                  emptyLabel="-- Select Target Path --"
                  onChange={(nextRoute) => {
                    const list = [...content.placements[placement]];
                    list[idx] = { ...b, route: nextRoute };
                    onChangeBundle({
                      ...bundle,
                      content: { ...content, placements: { ...content.placements, [placement]: list } },
                    });
                  }}
                  className="text-xs font-mono border border-slate-200 rounded px-2 py-1 bg-white"
                />
                <label className="flex items-center gap-1.5 text-xs">
                  <input
                    type="checkbox"
                    disabled={!canEdit}
                    checked={b.active !== false}
                    onChange={(e) => {
                      const list = [...content.placements[placement]];
                      list[idx] = { ...b, active: e.target.checked };
                      onChangeBundle({
                        ...bundle,
                        content: { ...content, placements: { ...content.placements, [placement]: list } },
                      });
                    }}
                  />
                  Active
                </label>
                {canEdit && (
                  <button
                    type="button"
                    onClick={() => {
                      const list = content.placements[placement].filter((x) => x.id !== b.id);
                      onChangeBundle({
                        ...bundle,
                        content: { ...content, placements: { ...content.placements, [placement]: list } },
                      });
                    }}
                    className="text-xs text-red-600 flex items-center gap-1 justify-end"
                  >
                    <Trash2 className="w-3.5 h-3.5" /> Remove
                  </button>
                )}
              </div>
            ))}
          </div>
        ))}
      </div>

      {/* Popups & Strips */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold text-slate-900">Popups & Announcement Strips</h3>
            <p className="text-xs text-slate-500">
              Automatically suppressed during Login, Payment Checkout, and active Mock Tests.
            </p>
          </div>
          {canEdit && (
            <button
              type="button"
              onClick={addPopup}
              className="px-3 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-semibold flex items-center gap-1"
            >
              <Plus className="w-3.5 h-3.5" /> Add Announcement
            </button>
          )}
        </div>
        {content.popups.map((p, idx) => (
          <div key={p.id} className="grid grid-cols-1 md:grid-cols-5 gap-2 p-2.5 border border-slate-200 rounded-lg items-center">
            <input
              type="text"
              disabled={!canEdit}
              value={p.title}
              onChange={(e) => {
                const next = [...content.popups];
                next[idx] = { ...p, title: e.target.value };
                onChangeBundle({ ...bundle, content: { ...content, popups: next } });
              }}
              className="text-xs font-semibold border border-slate-200 rounded px-2 py-1"
            />
            <input
              type="text"
              disabled={!canEdit}
              value={p.body}
              onChange={(e) => {
                const next = [...content.popups];
                next[idx] = { ...p, body: e.target.value };
                onChangeBundle({ ...bundle, content: { ...content, popups: next } });
              }}
              className="text-xs border border-slate-200 rounded px-2 py-1"
            />
            <RouteSelect
              disabled={!canEdit}
              value={p.ctaRoute}
              emptyLabel="-- Select CTA Path --"
              onChange={(nextRoute) => {
                const next = [...content.popups];
                next[idx] = { ...p, ctaRoute: nextRoute };
                onChangeBundle({ ...bundle, content: { ...content, popups: next } });
              }}
              className="text-xs font-mono border border-slate-200 rounded px-2 py-1 bg-white"
            />
            <label className="flex items-center gap-1.5 text-xs">
              <input
                type="checkbox"
                disabled={!canEdit}
                checked={p.active !== false}
                onChange={(e) => {
                  const next = [...content.popups];
                  next[idx] = { ...p, active: e.target.checked };
                  onChangeBundle({ ...bundle, content: { ...content, popups: next } });
                }}
              />
              Active
            </label>
            {canEdit && (
              <button
                type="button"
                onClick={() =>
                  onChangeBundle({
                    ...bundle,
                    content: { ...content, popups: content.popups.filter((x) => x.id !== p.id) },
                  })
                }
                className="text-xs text-red-600 text-right"
              >
                Remove
              </button>
            )}
          </div>
        ))}
      </div>

      {/* Text & Translation Library (EN / HI) */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
        <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
          <Globe className="w-4 h-4 text-blue-600" /> Text & Translation Library (English ↔ Hindi)
        </h3>
        {canEdit && (
          <div className="grid grid-cols-1 md:grid-cols-4 gap-2">
            <input
              type="text"
              placeholder="String Key (e.g. Start Test)"
              value={newKey}
              onChange={(e) => setNewKey(e.target.value)}
              className="text-xs border border-slate-200 rounded px-2.5 py-1.5"
            />
            <input
              type="text"
              placeholder="English Value"
              value={newEn}
              onChange={(e) => setNewEn(e.target.value)}
              className="text-xs border border-slate-200 rounded px-2.5 py-1.5"
            />
            <input
              type="text"
              placeholder="Hindi Value (हिन्दी)"
              value={newHi}
              onChange={(e) => setNewHi(e.target.value)}
              className="text-xs border border-slate-200 rounded px-2.5 py-1.5"
            />
            <button
              type="button"
              onClick={addTranslation}
              className="px-3 py-1.5 bg-slate-900 text-white rounded-lg text-xs font-semibold"
            >
              Add / Update String
            </button>
          </div>
        )}
        <div className="space-y-1.5 max-h-72 overflow-y-auto">
          {Object.keys(content.strings.en).map((key) => (
            <div key={key} className="grid grid-cols-1 md:grid-cols-3 gap-2 items-center text-xs bg-slate-50 p-2 rounded">
              <span className="font-mono font-semibold text-slate-700">{key}</span>
              <input
                type="text"
                disabled={!canEdit}
                value={content.strings.en[key] || ''}
                onChange={(e) =>
                  onChangeBundle({
                    ...bundle,
                    content: {
                      ...content,
                      strings: {
                        ...content.strings,
                        en: { ...content.strings.en, [key]: e.target.value },
                      },
                    },
                  })
                }
                className="border border-slate-200 rounded px-2 py-1 bg-white"
              />
              <input
                type="text"
                disabled={!canEdit}
                value={content.strings.hi[key] || ''}
                onChange={(e) =>
                  onChangeBundle({
                    ...bundle,
                    content: {
                      ...content,
                      strings: {
                        ...content.strings,
                        hi: { ...content.strings.hi, [key]: e.target.value },
                      },
                    },
                  })
                }
                className="border border-slate-200 rounded px-2 py-1 bg-white"
              />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function DataRulesModule({
  bundle,
  onChangeBundle,
  canEdit,
  dataSources,
}: Props & { dataSources: any[] }) {
  const rules = bundle.rules;

  const addExperiment = () => {
    if (!canEdit) return;
    onChangeBundle({
      ...bundle,
      rules: {
        ...rules,
        experiments: [
          ...rules.experiments,
          {
            id: `exp_${Date.now()}`,
            name: 'Home CTA Copy Test',
            screenId: 'home',
            blockId: 'home_learning_cards',
            active: true,
            trafficPercent: 50,
            variantA: { content: { title: 'Start Learning' } },
            variantB: { content: { title: 'Continue Your Prep' } },
            goalMetric: 'tap_rate',
          },
        ],
      },
    });
  };

  return (
    <div className="space-y-4">
      {/* Conditional Maintenance & Update Policy */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900">Maintenance Notice</h3>
            <label className="flex items-center gap-2 text-xs font-semibold">
              <input
                type="checkbox"
                disabled={!canEdit}
                checked={rules.maintenance.enabled}
                onChange={(e) =>
                  onChangeBundle({
                    ...bundle,
                    rules: { ...rules, maintenance: { ...rules.maintenance, enabled: e.target.checked } },
                  })
                }
              />
              Enable Maintenance
            </label>
          </div>
          <label className="flex items-center gap-2 text-xs">
            <input
              type="checkbox"
              disabled={!canEdit}
              checked={rules.maintenance.fullScreen}
              onChange={(e) =>
                onChangeBundle({
                  ...bundle,
                  rules: { ...rules, maintenance: { ...rules.maintenance, fullScreen: e.target.checked } },
                })
              }
            />
            Full Screen Block (offline downloads stay accessible)
          </label>
          <input
            type="text"
            disabled={!canEdit}
            value={rules.maintenance.title}
            onChange={(e) =>
              onChangeBundle({
                ...bundle,
                rules: { ...rules, maintenance: { ...rules.maintenance, title: e.target.value } },
              })
            }
            placeholder="Title"
            className="w-full text-xs border border-slate-200 rounded-lg px-2.5 py-1.5"
          />
          <textarea
            rows={2}
            disabled={!canEdit}
            value={rules.maintenance.message}
            onChange={(e) =>
              onChangeBundle({
                ...bundle,
                rules: { ...rules, maintenance: { ...rules.maintenance, message: e.target.value } },
              })
            }
            className="w-full text-xs border border-slate-200 rounded-lg px-2.5 py-1.5"
          />
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
          <h3 className="text-sm font-bold text-slate-900">App Version & Update Policy</h3>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-slate-600">Latest Build</label>
              <input
                type="number"
                disabled={!canEdit}
                value={rules.updatePolicy.latestBuild}
                onChange={(e) =>
                  onChangeBundle({
                    ...bundle,
                    rules: {
                      ...rules,
                      updatePolicy: { ...rules.updatePolicy, latestBuild: Number(e.target.value) },
                    },
                  })
                }
                className="w-full text-xs border border-slate-200 rounded-lg px-2.5 py-1.5"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-600">Min Supported Build</label>
              <input
                type="number"
                disabled={!canEdit}
                value={rules.updatePolicy.minSupportedBuild}
                onChange={(e) =>
                  onChangeBundle({
                    ...bundle,
                    rules: {
                      ...rules,
                      updatePolicy: { ...rules.updatePolicy, minSupportedBuild: Number(e.target.value) },
                    },
                  })
                }
                className="w-full text-xs border border-slate-200 rounded-lg px-2.5 py-1.5"
              />
            </div>
          </div>
          <label className="flex items-center gap-2 text-xs font-semibold text-red-700">
            <input
              type="checkbox"
              disabled={!canEdit}
              checked={rules.updatePolicy.forceUpdate}
              onChange={(e) =>
                onChangeBundle({
                  ...bundle,
                  rules: {
                    ...rules,
                    updatePolicy: { ...rules.updatePolicy, forceUpdate: e.target.checked },
                  },
                })
              }
            />
            Require Update (blocking when client build &lt; minSupportedBuild)
          </label>
          <input
            type="text"
            disabled={!canEdit}
            value={rules.updatePolicy.releaseNotes}
            onChange={(e) =>
              onChangeBundle({
                ...bundle,
                rules: {
                  ...rules,
                  updatePolicy: { ...rules.updatePolicy, releaseNotes: e.target.value },
                },
              })
            }
            className="w-full text-xs border border-slate-200 rounded-lg px-2.5 py-1.5"
          />
        </div>
      </div>

      {/* Approved Data Source Catalogue */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Sliders className="w-4 h-4 text-blue-600" /> Approved Backend Data Sources
            </h3>
            <p className="text-xs text-slate-500">
              Live database collections exposed for field binding. Pricing, OTP, and exam rules remain protected on the server.
            </p>
          </div>
          <span className="text-[11px] font-semibold text-amber-700 bg-amber-50 px-2.5 py-1 rounded-full flex items-center gap-1">
            <Lock className="w-3 h-3" /> Server-verified access
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
          {dataSources.map((src) => (
            <div key={src.id} className="p-3 border border-slate-200 rounded-lg bg-slate-50 space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-900">{src.label}</span>
                {src.liveCount !== null && (
                  <span className="text-[10px] font-bold bg-blue-100 text-blue-700 px-1.5 py-0.5 rounded">
                    {src.liveCount} rows
                  </span>
                )}
              </div>
              <div className="text-[10px] font-mono text-slate-500">
                Fields: {(src.fields || []).join(', ')}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* A/B Experiments */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-orange-500" /> A/B Experiments
            </h3>
            <p className="text-xs text-slate-500">
              Checkout and active Mock Tests are automatically excluded from UI experiments.
            </p>
          </div>
          {canEdit && (
            <button
              type="button"
              onClick={addExperiment}
              className="px-3 py-1.5 bg-blue-600 text-white rounded-lg text-xs font-semibold flex items-center gap-1"
            >
              <Plus className="w-3.5 h-3.5" /> New Experiment
            </button>
          )}
        </div>

        {rules.experiments.map((exp, idx) => (
          <div key={exp.id} className="grid grid-cols-1 md:grid-cols-5 gap-2 p-2.5 border border-slate-200 rounded-lg items-center text-xs">
            <input
              type="text"
              disabled={!canEdit}
              value={exp.name}
              onChange={(e) => {
                const next = [...rules.experiments];
                next[idx] = { ...exp, name: e.target.value };
                onChangeBundle({ ...bundle, rules: { ...rules, experiments: next } });
              }}
              className="border border-slate-200 rounded px-2 py-1 font-semibold"
            />
            <span className="font-mono text-slate-600">
              {exp.screenId}.{exp.blockId}
            </span>
            <div className="flex items-center gap-1">
              <span>Split %:</span>
              <input
                type="number"
                disabled={!canEdit}
                min={1}
                max={99}
                value={exp.trafficPercent}
                onChange={(e) => {
                  const next = [...rules.experiments];
                  next[idx] = { ...exp, trafficPercent: Number(e.target.value) };
                  onChangeBundle({ ...bundle, rules: { ...rules, experiments: next } });
                }}
                className="w-16 border border-slate-200 rounded px-2 py-1"
              />
            </div>
            <label className="flex items-center gap-1.5">
              <input
                type="checkbox"
                disabled={!canEdit}
                checked={exp.active}
                onChange={(e) => {
                  const next = [...rules.experiments];
                  next[idx] = { ...exp, active: e.target.checked };
                  onChangeBundle({ ...bundle, rules: { ...rules, experiments: next } });
                }}
              />
              Active
            </label>
            {canEdit && (
              <button
                type="button"
                onClick={() =>
                  onChangeBundle({
                    ...bundle,
                    rules: { ...rules, experiments: rules.experiments.filter((x) => x.id !== exp.id) },
                  })
                }
                className="text-red-600 text-right"
              >
                Remove
              </button>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
