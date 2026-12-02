'use client';

import { useEffect, useState } from 'react';
import { ApiService } from '@/lib/api-service';
import { toast } from 'sonner';
import { Globe, Plus, Download, Upload, Save, Trash2, CheckCircle2, Sparkles } from 'lucide-react';

export default function AdminLanguagesPage() {
  const [languages, setLanguages] = useState<any[]>([]);
  const [packs, setPacks] = useState<any[]>([]);
  const [selected, setSelected] = useState<any>(null);
  const [newKey, setNewKey] = useState('');
  const [newVal, setNewVal] = useState('');

  const [customForm, setCustomForm] = useState({
    code: '',
    name: '',
    nativeName: '',
    isRtl: false,
  });

  const load = async () => {
    try {
      const res = await ApiService.get('/admin/languages');
      if (res?.success) {
        setLanguages(res.languages || []);
        setPacks(res.availablePacks || []);
        if (!selected && res.languages?.[0]) setSelected(res.languages[0]);
      }
    } catch (e: any) {
      toast.error(e?.message || 'Failed to load languages');
    }
  };

  useEffect(() => {
    load();
  }, []);

  const installPack = async (code: string) => {
    const res = await ApiService.post('/admin/languages/install-pack', { code });
    if (res?.success) {
      toast.success(`Installed "${res.language.nativeName}" language plugin!`);
      setSelected(res.language);
      load();
    } else toast.error(res?.message || 'Install failed');
  };

  const createCustom = async () => {
    if (!customForm.code.trim() || !customForm.name.trim()) {
      return toast.error('Language code and name required');
    }
    const res = await ApiService.post('/admin/languages', customForm);
    if (res?.success) {
      toast.success(`Added custom language "${res.language.nativeName}"`);
      setCustomForm({ code: '', name: '', nativeName: '', isRtl: false });
      setSelected(res.language);
      load();
    } else toast.error(res?.message || 'Failed');
  };

  const saveSelected = async () => {
    if (!selected) return;
    const res = await ApiService.put(`/admin/languages/${selected.id}`, {
      name: selected.name,
      nativeName: selected.nativeName,
      isRtl: selected.isRtl,
      isActive: selected.isActive,
      isDefault: selected.isDefault,
      translations: selected.translations,
    });
    if (res?.success) {
      toast.success('Language translations saved & live for Flutter app!');
      setSelected(res.language);
      load();
    } else toast.error(res?.message || 'Save failed');
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
          <Globe className="w-6 h-6 text-blue-600" />
          <span>App Languages &amp; Localization Plugins</span>
        </h1>
        <p className="text-xs text-gray-500 mt-0.5">
          Install 1-click language packs or add custom languages — changes sync directly to the Flutter app Settings &amp; UI
        </p>
      </div>

      {/* 1-Click Language Plugin Packs */}
      <div className="bg-white border border-gray-200 rounded-xl p-4 space-y-3">
        <h2 className="text-sm font-bold text-gray-900 flex items-center gap-1.5">
          <Sparkles className="w-4 h-4 text-amber-500" />
          <span>Available Language Plugin Packs (1-Click Install)</span>
        </h2>
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-2.5">
          {packs.map((p) => (
            <div key={p.code} className="p-2.5 rounded-xl border border-gray-200 bg-gray-50 flex flex-col justify-between gap-2 text-xs">
              <div>
                <div className="font-bold text-gray-900">{p.nativeName}</div>
                <div className="text-[11px] text-gray-500">{p.name} ({p.code}) • {p.keyCount} keys</div>
              </div>
              <button
                type="button"
                onClick={() => installPack(p.code)}
                className={`w-full py-1.5 rounded-lg font-bold text-[11px] cursor-pointer ${
                  p.installed ? 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200' : 'bg-blue-600 text-white hover:bg-blue-700'
                }`}
              >
                {p.installed ? 'Re-install / Update' : '+ Install Plugin'}
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Add Custom Language */}
      <div className="bg-white border border-gray-200 rounded-xl p-4 space-y-3 text-xs">
        <h2 className="text-sm font-bold text-gray-900">Add Custom Language</h2>
        <div className="grid grid-cols-1 md:grid-cols-5 gap-2">
          <input placeholder="Code (e.g. bho, raj, fr)" value={customForm.code} onChange={(e) => setCustomForm({ ...customForm, code: e.target.value })} className="px-3 py-2 border rounded-lg" />
          <input placeholder="English Name (e.g. Bhojpuri)" value={customForm.name} onChange={(e) => setCustomForm({ ...customForm, name: e.target.value })} className="px-3 py-2 border rounded-lg" />
          <input placeholder="Native Script (e.g. भोजपुरी)" value={customForm.nativeName} onChange={(e) => setCustomForm({ ...customForm, nativeName: e.target.value })} className="px-3 py-2 border rounded-lg" />
          <label className="flex items-center gap-2 font-semibold px-2"><input type="checkbox" checked={customForm.isRtl} onChange={(e) => setCustomForm({ ...customForm, isRtl: e.target.checked })} /> Right-to-Left (RTL)</label>
          <button type="button" onClick={createCustom} className="px-4 py-2 rounded-lg bg-slate-900 text-white font-bold flex items-center justify-center gap-1 cursor-pointer">
            <Plus className="w-3.5 h-3.5" /> Add Language
          </button>
        </div>
      </div>

      {/* Installed Languages & Live Dictionary Editor */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="bg-white border border-gray-200 rounded-xl p-3 space-y-2 text-xs">
          <h3 className="font-bold text-gray-900">Installed Languages ({languages.length})</h3>
          {languages.map((l) => (
            <div
              key={l.id}
              onClick={() => setSelected(l)}
              className={`p-2.5 rounded-lg border cursor-pointer flex items-center justify-between ${
                selected?.id === l.id ? 'bg-blue-50 border-blue-400' : 'bg-gray-50 border-gray-200'
              }`}
            >
              <div>
                <div className="font-bold text-gray-900">{l.nativeName} <span className="text-gray-500">({l.code})</span></div>
                <div className="text-[11px] text-gray-500">{l.name} {l.isDefault && '• DEFAULT'} {!l.isActive && '• DISABLED'}</div>
              </div>
              {l.isActive && <CheckCircle2 className="w-4 h-4 text-emerald-600" />}
            </div>
          ))}
        </div>

        <div className="lg:col-span-2 bg-white border border-gray-200 rounded-xl p-4 space-y-3 text-xs">
          {selected ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b">
                <div>
                  <h3 className="text-sm font-bold text-gray-900">{selected.nativeName} ({selected.code})</h3>
                  <div className="flex flex-wrap gap-3 mt-1">
                    <label className="flex items-center gap-1.5 font-semibold"><input type="checkbox" checked={selected.isActive} onChange={(e) => setSelected({ ...selected, isActive: e.target.checked })} /> Active in App</label>
                    <label className="flex items-center gap-1.5 font-semibold"><input type="checkbox" checked={selected.isDefault} onChange={(e) => setSelected({ ...selected, isDefault: e.target.checked })} /> Default Language</label>
                    <label className="flex items-center gap-1.5 font-semibold"><input type="checkbox" checked={selected.isRtl} onChange={(e) => setSelected({ ...selected, isRtl: e.target.checked })} /> RTL</label>
                  </div>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      const blob = new Blob([JSON.stringify(selected.translations || {}, null, 2)], { type: 'application/json' });
                      const a = document.createElement('a');
                      a.href = URL.createObjectURL(blob);
                      a.download = `lang-${selected.code}.json`;
                      a.click();
                    }}
                    className="px-2.5 py-1.5 rounded-lg bg-gray-100 font-bold flex items-center gap-1 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" /> Export JSON
                  </button>
                  <label className="px-2.5 py-1.5 rounded-lg bg-gray-100 font-bold flex items-center gap-1 cursor-pointer">
                    <Upload className="w-3.5 h-3.5" /> Import JSON
                    <input
                      type="file"
                      accept=".json"
                      className="hidden"
                      onChange={async (e) => {
                        const f = e.target.files?.[0];
                        if (!f) return;
                        try {
                          const parsed = JSON.parse(await f.text());
                          setSelected({ ...selected, translations: { ...(selected.translations || {}), ...parsed } });
                          toast.success('Imported JSON keys — click Save Changes');
                        } catch {
                          toast.error('Invalid JSON file');
                        }
                      }}
                    />
                  </label>
                  <button type="button" onClick={saveSelected} className="px-3 py-1.5 rounded-lg bg-blue-600 text-white font-bold flex items-center gap-1 cursor-pointer">
                    <Save className="w-3.5 h-3.5" /> Save Changes
                  </button>
                  {!selected.isDefault && (
                    <button
                      type="button"
                      onClick={() => ApiService.delete(`/admin/languages/${selected.id}`).then(() => { setSelected(null); load(); })}
                      className="p-1.5 rounded-lg bg-red-100 text-red-600 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>

              {/* Add new translation key */}
              <div className="flex gap-2">
                <input placeholder="New key (e.g. welcome_title)" value={newKey} onChange={(e) => setNewKey(e.target.value)} className="px-2.5 py-1.5 border rounded-lg w-48 font-mono" />
                <input placeholder="Translated text" value={newVal} onChange={(e) => setNewVal(e.target.value)} className="px-2.5 py-1.5 border rounded-lg flex-1" />
                <button
                  type="button"
                  onClick={() => {
                    if (!newKey.trim()) return;
                    setSelected({ ...selected, translations: { ...(selected.translations || {}), [newKey.trim()]: newVal } });
                    setNewKey(''); setNewVal('');
                  }}
                  className="px-3 py-1.5 rounded-lg bg-slate-800 text-white font-bold cursor-pointer"
                >
                  + Key
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-2 max-h-[420px] overflow-y-auto pr-1">
                {Object.entries((selected.translations || {}) as Record<string, string>).map(([k, v]) => (
                  <div key={k} className="p-2 rounded-lg bg-gray-50 border">
                    <div className="text-[10px] font-mono text-gray-500 mb-1">{k}</div>
                    <input
                      value={v}
                      onChange={(e) =>
                        setSelected({
                          ...selected,
                          translations: { ...(selected.translations || {}), [k]: e.target.value },
                        })
                      }
                      className="w-full px-2 py-1 border rounded bg-white text-xs"
                    />
                  </div>
                ))}
              </div>
            </>
          ) : (
            <p className="text-gray-500">Select a language to edit translations.</p>
          )}
        </div>
      </div>
    </div>
  );
}
