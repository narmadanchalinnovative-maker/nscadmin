'use client';

import { useEffect, useState } from 'react';
import { ApiService } from '@/lib/api-service';
import SmtpSubNav from '@/components/admin/smtp/SmtpSubNav';
import { toast } from 'sonner';
import { Plus, Copy, Trash2, Save } from 'lucide-react';

export default function SmtpTemplatesPage() {
  const [templates, setTemplates] = useState<any[]>([]);
  const [selected, setSelected] = useState<any>(null);
  const [search, setSearch] = useState('');

  const load = async () => {
    const res = await ApiService.get('/admin/smtp-suite/templates');
    if (res?.templates) {
      setTemplates(res.templates);
      if (!selected && res.templates[0]) setSelected(res.templates[0]);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleSave = async () => {
    if (!selected) return;
    if (selected.id) {
      const res = await ApiService.put(`/admin/smtp-suite/templates/${selected.id}`, {
        name: selected.name,
        category: selected.category,
        subject: selected.subject,
        htmlContent: selected.htmlContent,
        headerHtml: selected.headerHtml,
        footerHtml: selected.footerHtml,
        status: selected.status,
      });
      if (res?.success) {
        toast.success(`Saved v${res.template.version}`);
        setSelected(res.template);
        load();
      }
    } else {
      const res = await ApiService.post('/admin/smtp-suite/templates', selected);
      if (res?.success) {
        toast.success('Template created');
        setSelected(res.template);
        load();
      }
    }
  };

  const filtered = templates.filter((t) =>
    `${t.name} ${t.category} ${t.subject}`.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-bold text-gray-900">Email Template Library &amp; Visual HTML Editor</h1>
      <SmtpSubNav />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="bg-white border border-gray-200 rounded-xl p-3 space-y-2.5">
          <div className="flex gap-2">
            <input placeholder="Search templates..." value={search} onChange={(e) => setSearch(e.target.value)} className="flex-1 px-2.5 py-1.5 text-xs border rounded-lg" />
            <button
              type="button"
              onClick={() => setSelected({ name: 'New Template', category: 'transactional', subject: 'Hello {{name}}', htmlContent: '<p>Write HTML here...</p>', status: 'draft' })}
              className="px-2.5 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-bold flex items-center gap-1 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" /> New
            </button>
          </div>
          <div className="space-y-1.5 max-h-[540px] overflow-y-auto">
            {filtered.map((t) => (
              <div
                key={t.id}
                onClick={() => setSelected(t)}
                className={`p-2.5 rounded-lg border cursor-pointer text-xs ${
                  selected?.id === t.id ? 'bg-blue-50 border-blue-400' : 'bg-gray-50 border-gray-200'
                }`}
              >
                <div className="font-bold text-gray-900">{t.name}</div>
                <div className="text-[11px] text-gray-500">{t.category} • v{t.version} • {t.status}</div>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-2 bg-white border border-gray-200 rounded-xl p-4 space-y-3 text-xs">
          {selected ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <input value={selected.name} onChange={(e) => setSelected({ ...selected, name: e.target.value })} className="text-sm font-bold border-b px-1 py-0.5 flex-1" />
                <div className="flex gap-1.5">
                  <button type="button" onClick={handleSave} className="px-3 py-1.5 rounded-lg bg-blue-600 text-white font-bold flex items-center gap-1 cursor-pointer">
                    <Save className="w-3.5 h-3.5" /> Save
                  </button>
                  {selected.id && (
                    <>
                      <button type="button" onClick={() => ApiService.post(`/admin/smtp-suite/templates/${selected.id}/duplicate`, {}).then(load)} className="p-1.5 rounded-lg bg-gray-100 cursor-pointer"><Copy className="w-3.5 h-3.5" /></button>
                      <button type="button" onClick={() => ApiService.delete(`/admin/smtp-suite/templates/${selected.id}`).then(() => { setSelected(null); load(); })} className="p-1.5 rounded-lg bg-red-100 text-red-600 cursor-pointer"><Trash2 className="w-3.5 h-3.5" /></button>
                    </>
                  )}
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <input placeholder="Subject" value={selected.subject} onChange={(e) => setSelected({ ...selected, subject: e.target.value })} className="px-2.5 py-2 border rounded-lg" />
                <select value={selected.status} onChange={(e) => setSelected({ ...selected, status: e.target.value })} className="px-2.5 py-2 border rounded-lg bg-white">
                  <option value="published">Published</option>
                  <option value="draft">Draft</option>
                </select>
              </div>
              <textarea rows={9} value={selected.htmlContent} onChange={(e) => setSelected({ ...selected, htmlContent: e.target.value })} className="w-full px-3 py-2 border rounded-lg font-mono" />
              <div className="border rounded-xl p-3 bg-gray-50">
                <div className="text-[11px] font-bold text-gray-500 mb-2">LIVE RENDER PREVIEW</div>
                <div dangerouslySetInnerHTML={{ __html: selected.htmlContent }} />
              </div>
            </>
          ) : (
            <p className="text-gray-500">Select or create a template.</p>
          )}
        </div>
      </div>
    </div>
  );
}
