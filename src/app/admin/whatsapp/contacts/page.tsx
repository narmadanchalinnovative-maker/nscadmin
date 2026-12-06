'use client';

import { Suspense, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import WhatsAppSubNav from '@/components/admin/whatsapp/WhatsAppSubNav';
import { useWhatsAppCrm } from '@/lib/whatsapp/useWhatsAppCrm';
import type { LifecycleStage, WhatsAppContact } from '@/types/whatsapp';
import {
  CheckSquare,
  Download,
  Filter,
  Grid,
  List,
  MessageSquare,
  Plus,
  Search,
  ShieldCheck,
  Tag,
  Trash2,
  Upload,
  UserPlus,
  X,
} from 'lucide-react';
import { toast } from 'sonner';

function ContactsContent() {
  const searchParams = useSearchParams();
  const initialTab = (searchParams.get('tab') as any) || 'all';
  const [tab, setTab] = useState<'all' | 'segments' | 'tags' | 'import-export'>(initialTab);

  useEffect(() => {
    const t = searchParams.get('tab');
    if (t === 'segments' || t === 'tags' || t === 'import-export') setTab(t);
    else setTab('all');
  }, [searchParams]);

  const { data, mutate } = useWhatsAppCrm();
  const [viewMode, setViewMode] = useState<'table' | 'card'>('table');
  const [search, setSearch] = useState('');
  const [lifecycleFilter, setLifecycleFilter] = useState('all');
  const [optInFilter, setOptInFilter] = useState('all');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [detailContact, setDetailContact] = useState<WhatsAppContact | null>(null);
  const [detailSection, setDetailSection] = useState('Overview');
  const [showAddModal, setShowAddModal] = useState(false);

  // Add Contact form
  const [newName, setNewName] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newCity, setNewCity] = useState('');
  const [newOptIn, setNewOptIn] = useState(true);

  // Segment builder
  const [segName, setSegName] = useState('');
  const [segLogic, setSegLogic] = useState<'AND' | 'OR'>('AND');
  const [segField, setSegField] = useState('optInStatus');
  const [segVal, setSegVal] = useState('opted_in');

  // Tag / Attribute creation
  const [tagName, setTagName] = useState('');
  const [tagColor, setTagColor] = useState('#10b981');
  const [tagDesc, setTagDesc] = useState('');
  const [attrLabel, setAttrLabel] = useState('');
  const [attrType, setAttrType] = useState<'text' | 'number' | 'date' | 'dropdown' | 'boolean' | 'currency'>('text');
  const [attrGroup, setAttrGroup] = useState<'Personal' | 'Business' | 'Address'>('Business');

  // Import Wizard
  const [csvText, setCsvText] = useState('Name,Phone,Email,City\nKaran Malhotra,9810011223,karan@gmail.com,Delhi\nDivya Joshi,+919822334455,divya@yahoo.com,Mumbai');
  const [dupMode, setDupMode] = useState<'skip' | 'update'>('skip');
  const [importConsent, setImportConsent] = useState(true);

  const filteredContacts = useMemo(() => {
    if (!data) return [];
    return data.contacts.filter((c) => {
      if (lifecycleFilter !== 'all' && c.lifecycle !== lifecycleFilter) return false;
      if (optInFilter !== 'all' && c.optInStatus !== optInFilter) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        return (
          c.name.toLowerCase().includes(q) ||
          c.phone.toLowerCase().includes(q) ||
          (c.email || '').toLowerCase().includes(q) ||
          c.tags.some((t) => t.toLowerCase().includes(q))
        );
      }
      return true;
    });
  }, [data, lifecycleFilter, optInFilter, search]);

  const handleBulkLifecycle = async (lc: LifecycleStage) => {
    for (const id of selectedIds) {
      await mutate({ action: 'update', resource: 'contacts', id, patch: { lifecycle: lc } });
    }
    toast.success(`Updated ${selectedIds.length} contacts to ${lc}`);
    setSelectedIds([]);
  };

  const handleBulkOptOut = async () => {
    for (const id of selectedIds) {
      await mutate({ action: 'update', resource: 'contacts', id, patch: { optInStatus: 'opted_out', optOutReason: 'Bulk Admin Opt-Out' } });
    }
    toast.success(`Opted out ${selectedIds.length} contacts`);
    setSelectedIds([]);
  };

  const handleExportCsv = () => {
    const list = selectedIds.length > 0 ? filteredContacts.filter((c) => selectedIds.includes(c.id)) : filteredContacts;
    const rows = [
      ['Name', 'Phone', 'Email', 'City', 'Lifecycle', 'OptIn', 'Score', 'Tags'],
      ...list.map((c) => [c.name, c.phone, c.email || '', c.city || '', c.lifecycle, c.optInStatus, String(c.leadScore), c.tags.join('|')]),
    ];
    const blob = new Blob([rows.map((r) => r.join(',')).join('\n')], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'whatsapp-contacts-export.csv';
    a.click();
    toast.success(`Exported ${list.length} contacts`);
  };

  const handleImportRun = async () => {
    if (!importConsent) return toast.error('Opt-in consent confirmation is mandatory for marketing eligibility');
    const lines = csvText.trim().split('\n').slice(1);
    const contacts = lines
      .map((l) => l.split(','))
      .filter((cols) => cols.length >= 2)
      .map((cols) => ({
        name: cols[0]?.trim(),
        phone: cols[1]?.trim(),
        email: cols[2]?.trim(),
        city: cols[3]?.trim(),
      }));
    const res = await mutate({
      action: 'bulk_contacts_import',
      contacts,
      duplicateMode: dupMode,
      optInConfirmed: importConsent,
    });
    if (res) {
      toast.success(`Import complete: ${res.created} created, ${res.updated} updated, ${res.skipped} skipped`);
      setTab('all');
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-xl font-bold text-gray-900">Contacts (Customer 360)</h1>
          <p className="text-xs text-gray-500">E.164 normalized directory, dynamic segments, custom attributes, consent register &amp; CSV wizard</p>
        </div>
        <div className="flex items-center gap-2">
          <button type="button" onClick={handleExportCsv} className="px-3 py-1.5 rounded-lg border border-gray-200 bg-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer">
            <Download className="w-3.5 h-3.5" /> Export
          </button>
          <button type="button" onClick={() => setShowAddModal(true)} className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer">
            <UserPlus className="w-3.5 h-3.5" /> Add Contact
          </button>
        </div>
      </div>

      <WhatsAppSubNav />

      {/* Section Tabs */}
      <div className="flex items-center gap-2 border-b border-gray-200 pb-2">
        {[
          { id: 'all', label: 'All Contacts' },
          { id: 'segments', label: 'Segments / Lists' },
          { id: 'tags', label: 'Tags & Attributes' },
          { id: 'import-export', label: 'Import / Export Wizard' },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id as any)}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${tab === t.id ? 'bg-gray-900 text-white' : 'bg-white border border-gray-200 text-gray-700'}`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'all' && (
        <div className="space-y-3">
          {/* Toolbar */}
          <div className="bg-white border border-gray-200 rounded-xl p-3 flex flex-wrap items-center gap-2">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="w-3.5 h-3.5 text-gray-400 absolute left-2.5 top-2.5" />
              <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search name, E.164 phone, email, tag..." className="w-full pl-8 pr-3 py-1.5 border border-gray-200 rounded-lg text-xs" />
            </div>
            <select value={lifecycleFilter} onChange={(e) => setLifecycleFilter(e.target.value)} className="border border-gray-200 rounded-lg px-2.5 py-1.5 text-xs bg-white">
              <option value="all">All Lifecycle Stages</option>
              {['Subscriber', 'Lead', 'Qualified', 'Customer', 'Repeat', 'Churned'].map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
            <select value={optInFilter} onChange={(e) => setOptInFilter(e.target.value)} className="border border-gray-200 rounded-lg px-2.5 py-1.5 text-xs bg-white">
              <option value="all">All Opt-in States</option>
              <option value="opted_in">Opted In</option>
              <option value="opted_out">Opted Out</option>
              <option value="pending">Pending</option>
            </select>
            <div className="flex items-center border border-gray-200 rounded-lg overflow-hidden">
              <button type="button" onClick={() => setViewMode('table')} className={`p-1.5 cursor-pointer ${viewMode === 'table' ? 'bg-gray-900 text-white' : 'bg-white text-gray-600'}`}><List className="w-3.5 h-3.5" /></button>
              <button type="button" onClick={() => setViewMode('card')} className={`p-1.5 cursor-pointer ${viewMode === 'card' ? 'bg-gray-900 text-white' : 'bg-white text-gray-600'}`}><Grid className="w-3.5 h-3.5" /></button>
            </div>
          </div>

          {selectedIds.length > 0 && (
            <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-bold text-emerald-900">{selectedIds.length} contacts selected</span>
              <div className="flex items-center gap-2">
                <button type="button" onClick={() => handleBulkLifecycle('Qualified')} className="px-2.5 py-1 rounded bg-white border font-semibold cursor-pointer">Mark Qualified</button>
                <button type="button" onClick={handleBulkOptOut} className="px-2.5 py-1 rounded bg-white border text-red-600 font-semibold cursor-pointer">Opt-Out</button>
                <button type="button" onClick={handleExportCsv} className="px-2.5 py-1 rounded bg-emerald-600 text-white font-semibold cursor-pointer">Export Selected</button>
              </div>
            </div>
          )}

          {viewMode === 'table' ? (
            <div className="bg-white border border-gray-200 rounded-xl overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-gray-50 border-b border-gray-200 text-gray-500">
                  <tr>
                    <th className="p-3"><input type="checkbox" onChange={(e) => setSelectedIds(e.target.checked ? filteredContacts.map((c) => c.id) : [])} /></th>
                    <th className="p-3">Name</th>
                    <th className="p-3">Phone (E.164)</th>
                    <th className="p-3">Tags</th>
                    <th className="p-3">Owner</th>
                    <th className="p-3">Lifecycle</th>
                    <th className="p-3">Score</th>
                    <th className="p-3">Opt-In</th>
                    <th className="p-3">Source</th>
                    <th className="p-3">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {filteredContacts.map((c) => (
                    <tr key={c.id} className="hover:bg-gray-50">
                      <td className="p-3">
                        <input
                          type="checkbox"
                          checked={selectedIds.includes(c.id)}
                          onChange={(e) => setSelectedIds((prev) => (e.target.checked ? [...prev, c.id] : prev.filter((x) => x !== c.id)))}
                        />
                      </td>
                      <td className="p-3 font-bold text-gray-900 cursor-pointer hover:text-emerald-600" onClick={() => setDetailContact(c)}>
                        {c.name}
                        {c.email && <div className="text-[10px] font-normal text-gray-400">{c.email}</div>}
                      </td>
                      <td className="p-3 font-mono">{c.phone}</td>
                      <td className="p-3">
                        <div className="flex flex-wrap gap-1">
                          {c.tags.map((t) => (
                            <span key={t} className="px-1.5 py-0.5 rounded bg-gray-100 text-gray-700 text-[10px] font-semibold">{t}</span>
                          ))}
                        </div>
                      </td>
                      <td className="p-3">{c.ownerName || 'Unassigned'}</td>
                      <td className="p-3"><span className="px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 font-semibold text-[10px]">{c.lifecycle}</span></td>
                      <td className="p-3 font-bold">{c.leadScore}</td>
                      <td className="p-3">
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${c.optInStatus === 'opted_in' ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-700'}`}>
                          {c.optInStatus}
                        </span>
                      </td>
                      <td className="p-3 text-gray-500">{c.source}</td>
                      <td className="p-3">
                        <div className="flex items-center gap-1.5">
                          <button type="button" onClick={() => setDetailContact(c)} className="px-2 py-1 rounded bg-gray-100 hover:bg-gray-200 font-semibold cursor-pointer">360°</button>
                          <Link href="/admin/whatsapp/inbox" className="p-1 rounded bg-emerald-50 text-emerald-700 hover:bg-emerald-100"><MessageSquare className="w-3.5 h-3.5" /></Link>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {filteredContacts.map((c) => (
                <div key={c.id} onClick={() => setDetailContact(c)} className="bg-white border border-gray-200 rounded-xl p-4 cursor-pointer hover:border-emerald-400 space-y-2">
                  <div className="flex justify-between items-start">
                    <div>
                      <div className="font-bold text-gray-900">{c.name}</div>
                      <div className="text-xs text-gray-500 font-mono">{c.phone}</div>
                    </div>
                    <span className="px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 text-[10px] font-bold">{c.lifecycle}</span>
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {c.tags.map((t) => <span key={t} className="px-1.5 py-0.5 rounded bg-gray-100 text-[10px] font-semibold">{t}</span>)}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === 'segments' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className="bg-white border border-gray-200 rounded-xl p-4 space-y-3">
            <h3 className="text-sm font-bold text-gray-900">Create Dynamic Segment</h3>
            <input value={segName} onChange={(e) => setSegName(e.target.value)} placeholder="Segment name (e.g. Delhi VIP Opted-In)" className="w-full border rounded-lg p-2 text-xs" />
            <div className="grid grid-cols-3 gap-2">
              <select value={segLogic} onChange={(e) => setSegLogic(e.target.value as any)} className="border rounded-lg p-2 text-xs">
                <option value="AND">Match ALL (AND)</option>
                <option value="OR">Match ANY (OR)</option>
              </select>
              <select value={segField} onChange={(e) => setSegField(e.target.value)} className="border rounded-lg p-2 text-xs">
                <option value="optInStatus">Opt-In Status</option>
                <option value="lifecycle">Lifecycle</option>
                <option value="city">City</option>
              </select>
              <input value={segVal} onChange={(e) => setSegVal(e.target.value)} placeholder="Value" className="border rounded-lg p-2 text-xs" />
            </div>
            <button
              type="button"
              onClick={async () => {
                if (!segName.trim()) return toast.error('Enter segment name');
                await mutate(
                  {
                    action: 'create',
                    resource: 'segments',
                    item: {
                      name: segName,
                      type: 'dynamic',
                      logic: segLogic,
                      conditions: [{ field: segField, operator: 'equals', value: segVal }],
                      contactCount: filteredContacts.length,
                      usedInCampaigns: 0,
                    },
                  },
                  'Segment created'
                );
                setSegName('');
              }}
              className="w-full py-2 rounded-lg bg-emerald-600 text-white text-xs font-bold cursor-pointer"
            >
              Save Dynamic Segment
            </button>
          </div>

          <div className="lg:col-span-2 bg-white border border-gray-200 rounded-xl p-4 space-y-2.5">
            <h3 className="text-sm font-bold text-gray-900">Saved Segments &amp; Lists</h3>
            {data?.segments.map((s) => (
              <div key={s.id} className="p-3 rounded-lg border border-gray-200 flex items-center justify-between">
                <div>
                  <div className="font-bold text-xs text-gray-900">{s.name}</div>
                  <div className="text-[11px] text-gray-500">
                    {s.type.toUpperCase()} · {s.logic} · {s.contactCount} contacts ·{' '}
                    <span className="text-amber-700 font-semibold">Used in {s.usedInCampaigns} campaigns</span>
                  </div>
                </div>
                <button type="button" onClick={() => mutate({ action: 'delete', resource: 'segments', id: s.id }, 'Segment deleted')} className="p-1.5 text-red-500 hover:bg-red-50 rounded cursor-pointer">
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'tags' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Tags */}
          <div className="bg-white border border-gray-200 rounded-xl p-4 space-y-3">
            <h3 className="text-sm font-bold text-gray-900">Contact Tags</h3>
            <div className="flex gap-2">
              <input value={tagName} onChange={(e) => setTagName(e.target.value)} placeholder="Tag name" className="border rounded-lg px-2.5 py-1.5 text-xs flex-1" />
              <input type="color" value={tagColor} onChange={(e) => setTagColor(e.target.value)} className="w-9 h-8 rounded border" />
              <input value={tagDesc} onChange={(e) => setTagDesc(e.target.value)} placeholder="Description" className="border rounded-lg px-2.5 py-1.5 text-xs flex-1" />
              <button
                type="button"
                onClick={async () => {
                  if (!tagName.trim()) return;
                  await mutate({ action: 'create', resource: 'tags', item: { name: tagName, color: tagColor, description: tagDesc, count: 0 } }, 'Tag created');
                  setTagName('');
                  setTagDesc('');
                }}
                className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-bold cursor-pointer"
              >
                Add
              </button>
            </div>
            <div className="space-y-1.5">
              {data?.tags.map((t) => (
                <div key={t.id} className="flex items-center justify-between p-2 rounded-lg bg-gray-50 text-xs">
                  <div className="flex items-center gap-2">
                    <span className="w-3 h-3 rounded-full" style={{ backgroundColor: t.color }} />
                    <span className="font-bold">{t.name}</span>
                    <span className="text-gray-400">{t.description}</span>
                  </div>
                  <span className="font-semibold text-gray-600">{t.count} contacts</span>
                </div>
              ))}
            </div>
          </div>

          {/* Custom Attributes */}
          <div className="bg-white border border-gray-200 rounded-xl p-4 space-y-3">
            <h3 className="text-sm font-bold text-gray-900">Custom Attributes (Schema)</h3>
            <div className="grid grid-cols-4 gap-2">
              <input value={attrLabel} onChange={(e) => setAttrLabel(e.target.value)} placeholder="Field Label" className="border rounded-lg px-2 py-1.5 text-xs col-span-2" />
              <select value={attrType} onChange={(e) => setAttrType(e.target.value as any)} className="border rounded-lg px-2 py-1.5 text-xs">
                <option value="text">Text</option>
                <option value="number">Number</option>
                <option value="date">Date</option>
                <option value="dropdown">Dropdown</option>
                <option value="boolean">Boolean</option>
                <option value="currency">Currency</option>
              </select>
              <button
                type="button"
                onClick={async () => {
                  if (!attrLabel.trim()) return;
                  await mutate({
                    action: 'create',
                    resource: 'attributes',
                    item: { key: attrLabel.toLowerCase().replace(/\s+/g, '_'), label: attrLabel, type: attrType, group: attrGroup },
                  }, 'Attribute added');
                  setAttrLabel('');
                }}
                className="px-3 py-1.5 rounded-lg bg-gray-900 text-white text-xs font-bold cursor-pointer"
              >
                Add Field
              </button>
            </div>
            <div className="space-y-1.5">
              {data?.attributes.map((a) => (
                <div key={a.id} className="flex items-center justify-between p-2 rounded-lg bg-gray-50 text-xs">
                  <div>
                    <span className="font-bold">{a.label}</span>{' '}
                    <span className="font-mono text-[10px] text-gray-400">{`{{${a.key}}}`}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="px-1.5 py-0.5 rounded bg-white border text-[10px]">{a.type}</span>
                    <span className="text-[10px] text-gray-500">{a.group}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {tab === 'import-export' && (
        <div className="bg-white border border-gray-200 rounded-xl p-5 max-w-2xl space-y-4">
          <h3 className="text-sm font-bold text-gray-900 flex items-center gap-2"><Upload className="w-4 h-4 text-emerald-600" /> CSV / XLSX Bulk Contact Import Wizard</h3>
          <p className="text-xs text-gray-500">Auto-normalizes Indian &amp; international numbers to canonical E.164 (`+91...`) and deduplicates by phone.</p>
          <textarea rows={5} value={csvText} onChange={(e) => setCsvText(e.target.value)} className="w-full border border-gray-200 rounded-lg p-2.5 font-mono text-xs" />
          <div className="flex items-center gap-4 text-xs">
            <label className="font-semibold">Duplicate handling:</label>
            <select value={dupMode} onChange={(e) => setDupMode(e.target.value as any)} className="border rounded-lg px-2 py-1">
              <option value="skip">Skip existing phone</option>
              <option value="update">Update existing contact</option>
            </select>
          </div>
          <label className="flex items-center gap-2 text-xs font-semibold text-emerald-900 bg-emerald-50 p-3 rounded-lg border border-emerald-200 cursor-pointer">
            <input type="checkbox" checked={importConsent} onChange={(e) => setImportConsent(e.target.checked)} />
            <span>I confirm these contacts have provided explicit WhatsApp Opt-In consent (required for Marketing campaigns).</span>
          </label>
          <button type="button" onClick={handleImportRun} className="px-4 py-2 rounded-lg bg-emerald-600 text-white text-xs font-bold cursor-pointer">
            Run Import &amp; Normalize E.164
          </button>
        </div>
      )}

      {/* Contact 360 Detail Drawer */}
      {detailContact && (
        <div className="fixed inset-0 z-50 bg-black/40 flex justify-end">
          <div className="bg-white w-full max-w-xl h-full overflow-y-auto p-5 space-y-4 shadow-2xl">
            <div className="flex items-start justify-between border-b pb-3">
              <div>
                <h2 className="text-lg font-bold text-gray-900">{detailContact.name}</h2>
                <div className="text-xs text-gray-500 font-mono">{detailContact.phone} · {detailContact.email || 'No email'}</div>
              </div>
              <button type="button" onClick={() => setDetailContact(null)} className="p-1 rounded hover:bg-gray-100 cursor-pointer"><X className="w-5 h-5" /></button>
            </div>
            <div className="flex flex-wrap gap-1">
              {['Overview', 'Attributes', 'Conversations', 'Timeline', 'Deals', 'Orders', 'Notes', 'Files', 'Campaigns', 'Automations', 'Audit'].map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setDetailSection(s)}
                  className={`px-2 py-1 rounded text-[11px] font-semibold cursor-pointer ${detailSection === s ? 'bg-emerald-600 text-white' : 'bg-gray-100 text-gray-700'}`}
                >
                  {s}
                </button>
              ))}
            </div>
            <div className="bg-gray-50 rounded-xl p-4 text-xs space-y-2">
              <div className="font-bold text-gray-800">{detailSection}</div>
              <p className="text-gray-600">
                Lifecycle: <strong>{detailContact.lifecycle}</strong> · Lead Score: <strong>{detailContact.leadScore}</strong> · Opt-In: <strong>{detailContact.optInStatus}</strong>
              </p>
              <p className="text-gray-500">Opt-in Source: {detailContact.optInSource || 'N/A'} · Proof: {detailContact.optInProof || 'Recorded'}</p>
              <div className="pt-2 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => {
                    mutate({ action: 'delete', resource: 'contacts', id: detailContact.id }, 'DPDP Erasure: Contact hard-deleted with audit log');
                    setDetailContact(null);
                  }}
                  className="px-3 py-1.5 rounded-lg bg-red-600 text-white font-semibold cursor-pointer"
                >
                  DPDP Hard Delete
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Add Contact Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-md w-full p-4 space-y-3">
            <h3 className="text-sm font-bold text-gray-900">Add New Contact</h3>
            <input value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="Full Name" className="w-full border rounded-lg p-2 text-xs" />
            <input value={newPhone} onChange={(e) => setNewPhone(e.target.value)} placeholder="Phone (+91...)" className="w-full border rounded-lg p-2 text-xs" />
            <input value={newEmail} onChange={(e) => setNewEmail(e.target.value)} placeholder="Email" className="w-full border rounded-lg p-2 text-xs" />
            <input value={newCity} onChange={(e) => setNewCity(e.target.value)} placeholder="City" className="w-full border rounded-lg p-2 text-xs" />
            <label className="flex items-center gap-2 text-xs"><input type="checkbox" checked={newOptIn} onChange={(e) => setNewOptIn(e.target.checked)} /> WhatsApp Opt-In Recorded</label>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setShowAddModal(false)} className="px-3 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer">Cancel</button>
              <button
                type="button"
                onClick={async () => {
                  if (!newName.trim() || !newPhone.trim()) return toast.error('Name & Phone required');
                  await mutate({
                    action: 'create',
                    resource: 'contacts',
                    item: {
                      name: newName,
                      phone: newPhone,
                      email: newEmail,
                      city: newCity,
                      source: 'manual',
                      lifecycle: 'Lead',
                      leadScore: 40,
                      tags: [],
                      lists: [],
                      attributes: {},
                      optInStatus: newOptIn ? 'opted_in' : 'pending',
                      optInSource: 'Admin Manual Entry',
                      optInTimestamp: newOptIn ? new Date().toISOString() : undefined,
                      language: 'English',
                      firstSeenAt: new Date().toISOString(),
                      lastSeenAt: new Date().toISOString(),
                    },
                  }, 'Contact added');
                  setShowAddModal(false);
                  setNewName('');
                  setNewPhone('');
                }}
                className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold cursor-pointer"
              >
                Save Contact
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function WhatsAppContactsPage() {
  return (
    <Suspense fallback={<div className="p-6 text-xs text-gray-500">Loading Contacts...</div>}>
      <ContactsContent />
    </Suspense>
  );
}
