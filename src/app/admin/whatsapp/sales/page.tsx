'use client';

import { Suspense, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import WhatsAppSubNav from '@/components/admin/whatsapp/WhatsAppSubNav';
import { useWhatsAppCrm } from '@/lib/whatsapp/useWhatsAppCrm';
import type { SalesLead } from '@/types/whatsapp';
import {
  Briefcase,
  Calendar,
  CheckCircle2,
  CreditCard,
  FileText,
  Kanban,
  List,
  Plus,
  Printer,
  Target,
  UserCheck,
} from 'lucide-react';
import { toast } from 'sonner';

function SalesCrmContent() {
  const searchParams = useSearchParams();
  const [tab, setTab] = useState<'leads' | 'pipeline' | 'tasks' | 'deals'>('pipeline');

  useEffect(() => {
    const t = searchParams.get('tab');
    if (t === 'leads' || t === 'pipeline' || t === 'tasks' || t === 'deals') setTab(t);
  }, [searchParams]);

  const { data, mutate } = useWhatsAppCrm();
  const [ownerFilter, setOwnerFilter] = useState('all');
  const [dragLeadId, setDragLeadId] = useState<string | null>(null);
  const [lostModalLead, setLostModalLead] = useState<SalesLead | null>(null);
  const [lostReason, setLostReason] = useState('Price too high');
  const [showAddLead, setShowAddLead] = useState(false);
  const [leadName, setLeadName] = useState('');
  const [leadPhone, setLeadPhone] = useState('');
  const [leadValue, setLeadValue] = useState('18000');
  const [leadSource, setLeadSource] = useState('WhatsApp Inbound');

  // Task form
  const [taskTitle, setTaskTitle] = useState('');
  const [taskType, setTaskType] = useState<'whatsapp_followup' | 'call' | 'meeting' | 'demo'>('whatsapp_followup');
  const [taskDue, setTaskDue] = useState(new Date(Date.now() + 3600_000).toISOString().slice(0, 16));

  // Deal / Quotation form
  const [showDealModal, setShowDealModal] = useState(false);
  const [dealTitle, setDealTitle] = useState('');
  const [dealContact, setDealContact] = useState('');
  const [dealPhone, setDealPhone] = useState('');
  const [dealValue, setDealValue] = useState('24000');

  const pipeline = data?.pipelines[0];

  const filteredLeads = useMemo(() => {
    if (!data) return [];
    return data.leads.filter((l) => (ownerFilter === 'all' ? true : l.ownerId === ownerFilter));
  }, [data, ownerFilter]);

  const handleMoveStage = async (lead: SalesLead, targetStageId: string) => {
    if (targetStageId === 'st_lost') {
      setLostModalLead(lead);
      return;
    }
    await mutate(
      { action: 'update', resource: 'leads', id: lead.id, patch: { stageId: targetStageId, daysInStage: 0 } },
      targetStageId === 'st_won' ? 'Deal marked Won! 🎉' : 'Lead stage updated'
    );
  };

  const handleCreateLead = async () => {
    if (!leadName.trim() || !leadPhone.trim()) return toast.error('Name and phone required');
    const existing = data?.leads.find((l) => l.phone.endsWith(leadPhone.replace(/\D/g, '').slice(-10)));
    if (existing) {
      toast.warning(`Dedupe check: Open lead already exists for ${existing.name}`);
      return;
    }
    await mutate(
      {
        action: 'create',
        resource: 'leads',
        item: {
          name: leadName,
          phone: leadPhone.startsWith('+') ? leadPhone : `+91${leadPhone.replace(/\D/g, '')}`,
          source: leadSource,
          pipelineId: pipeline?.id || 'pipe_sales',
          stageId: 'st_new',
          ownerId: 'agt_1',
          ownerName: 'Priya Verma',
          value: Number(leadValue) || 0,
          score: 50,
          tags: ['New'],
          lastContactedAt: new Date().toISOString(),
          daysInStage: 0,
        },
      },
      'Lead created & auto-assigned'
    );
    setShowAddLead(false);
    setLeadName('');
    setLeadPhone('');
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-xl font-bold text-gray-900">Sales CRM &amp; Pipeline</h1>
          <p className="text-xs text-gray-500">Leads, Drag-Drop Kanban Pipeline, Tasks &amp; Follow-ups, Branded Quotations &amp; Payment Links</p>
        </div>
        <div className="flex items-center gap-2">
          <button type="button" onClick={() => setShowDealModal(true)} className="px-3 py-1.5 rounded-lg border border-gray-200 bg-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer">
            <FileText className="w-3.5 h-3.5" /> New Quotation
          </button>
          <button type="button" onClick={() => setShowAddLead(true)} className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer">
            <Plus className="w-3.5 h-3.5" /> Add Lead
          </button>
        </div>
      </div>

      <WhatsAppSubNav />

      {/* Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-gray-200 pb-2">
        <div className="flex items-center gap-2">
          {[
            { id: 'leads', label: 'Leads', icon: UserCheck },
            { id: 'pipeline', label: 'Pipeline (Kanban)', icon: Kanban },
            { id: 'tasks', label: 'Tasks & Follow-ups', icon: Calendar },
            { id: 'deals', label: 'Deals / Quotations', icon: Briefcase },
          ].map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id as any)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer ${tab === t.id ? 'bg-gray-900 text-white' : 'bg-white border border-gray-200 text-gray-700'}`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>

        <select value={ownerFilter} onChange={(e) => setOwnerFilter(e.target.value)} className="border border-gray-200 rounded-lg px-2.5 py-1.5 text-xs bg-white">
          <option value="all">All Owners</option>
          {data?.team.map((a) => (
            <option key={a.id} value={a.id}>{a.name}</option>
          ))}
        </select>
      </div>

      {/* LEADS TABLE */}
      {tab === 'leads' && (
        <div className="bg-white border border-gray-200 rounded-xl overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-gray-50 border-b text-gray-500">
              <tr>
                <th className="p-3">Lead</th>
                <th className="p-3">Phone</th>
                <th className="p-3">Source</th>
                <th className="p-3">Stage</th>
                <th className="p-3">Owner</th>
                <th className="p-3">Value</th>
                <th className="p-3">Score</th>
                <th className="p-3">Days in Stage</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {filteredLeads.map((l) => {
                const st = pipeline?.stages.find((s) => s.id === l.stageId);
                return (
                  <tr key={l.id} className="hover:bg-gray-50">
                    <td className="p-3 font-bold text-gray-900">{l.name}</td>
                    <td className="p-3 font-mono">{l.phone}</td>
                    <td className="p-3">{l.source}</td>
                    <td className="p-3">
                      <span className="px-2 py-0.5 rounded-full text-white text-[10px] font-bold" style={{ backgroundColor: st?.color || '#64748b' }}>
                        {st?.name || l.stageId}
                      </span>
                    </td>
                    <td className="p-3">{l.ownerName}</td>
                    <td className="p-3 font-bold">₹{l.value.toLocaleString()}</td>
                    <td className="p-3">{l.score}</td>
                    <td className="p-3">{l.daysInStage}d</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* KANBAN PIPELINE */}
      {tab === 'pipeline' && pipeline && (
        <div className="flex gap-3 overflow-x-auto pb-4">
          {pipeline.stages.map((st) => {
            const stageLeads = filteredLeads.filter((l) => l.stageId === st.id);
            const totalVal = stageLeads.reduce((s, l) => s + l.value, 0);
            return (
              <div
                key={st.id}
                onDragOver={(e) => e.preventDefault()}
                onDrop={() => {
                  const lead = data?.leads.find((l) => l.id === dragLeadId);
                  if (lead && lead.stageId !== st.id) handleMoveStage(lead, st.id);
                  setDragLeadId(null);
                }}
                className="w-72 shrink-0 bg-gray-100 rounded-xl p-2.5 space-y-2.5 border border-gray-200"
              >
                <div className="flex items-center justify-between px-1">
                  <div className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: st.color }} />
                    <span className="text-xs font-bold text-gray-900">{st.name}</span>
                    <span className="px-1.5 py-0.5 rounded bg-white text-[10px] font-bold text-gray-600">{stageLeads.length}</span>
                  </div>
                  <span className="text-[11px] font-bold text-gray-700">₹{totalVal.toLocaleString()}</span>
                </div>

                <div className="space-y-2 min-h-[120px]">
                  {stageLeads.map((l) => {
                    const rotting = l.daysInStage > st.rottingDays;
                    return (
                      <div
                        key={l.id}
                        draggable
                        onDragStart={() => setDragLeadId(l.id)}
                        className={`bg-white rounded-lg p-3 shadow-xs border cursor-grab space-y-1.5 ${rotting ? 'border-red-400 bg-red-50/30' : 'border-gray-200'}`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-gray-900">{l.name}</span>
                          <span className="text-xs font-bold text-emerald-700">₹{l.value.toLocaleString()}</span>
                        </div>
                        <div className="text-[10px] text-gray-500">{l.source} · {l.ownerName}</div>
                        {l.lastMessageSnippet && <p className="text-[11px] text-gray-600 line-clamp-1">“{l.lastMessageSnippet}”</p>}
                        <div className="flex items-center justify-between pt-1">
                          <span className={`text-[10px] font-semibold ${rotting ? 'text-red-600' : 'text-gray-400'}`}>
                            {l.daysInStage}d in stage {rotting ? '(Rotting!)' : ''}
                          </span>
                          <span className="px-1.5 py-0.5 rounded bg-gray-100 text-[10px] font-semibold">Score {l.score}</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* TASKS & FOLLOW-UPS */}
      {tab === 'tasks' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className="bg-white border border-gray-200 rounded-xl p-4 space-y-3">
            <h3 className="text-sm font-bold text-gray-900">Create Follow-up Task</h3>
            <input value={taskTitle} onChange={(e) => setTaskTitle(e.target.value)} placeholder="Task title..." className="w-full border rounded-lg p-2 text-xs" />
            <select value={taskType} onChange={(e) => setTaskType(e.target.value as any)} className="w-full border rounded-lg p-2 text-xs">
              <option value="whatsapp_followup">WhatsApp Follow-up</option>
              <option value="call">Call</option>
              <option value="meeting">Meeting</option>
              <option value="demo">Demo</option>
            </select>
            <input type="datetime-local" value={taskDue} onChange={(e) => setTaskDue(e.target.value)} className="w-full border rounded-lg p-2 text-xs" />
            <button
              type="button"
              onClick={async () => {
                if (!taskTitle.trim()) return;
                await mutate({
                  action: 'create',
                  resource: 'tasks',
                  item: {
                    title: taskTitle,
                    type: taskType,
                    dueAt: new Date(taskDue).toISOString(),
                    assigneeId: 'agt_1',
                    assigneeName: 'Priya Verma',
                    priority: 'high',
                    reminder: '15m',
                    completed: false,
                  },
                }, 'Task created');
                setTaskTitle('');
              }}
              className="w-full py-2 rounded-lg bg-emerald-600 text-white text-xs font-bold cursor-pointer"
            >
              Add Task
            </button>
          </div>

          <div className="lg:col-span-2 bg-white border border-gray-200 rounded-xl p-4 space-y-2">
            <h3 className="text-sm font-bold text-gray-900">Scheduled Tasks</h3>
            {data?.tasks.map((t) => (
              <div key={t.id} className="p-3 rounded-lg border border-gray-200 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <input
                    type="checkbox"
                    checked={t.completed}
                    onChange={(e) => mutate({ action: 'update', resource: 'tasks', id: t.id, patch: { completed: e.target.checked } })}
                  />
                  <div>
                    <div className={`text-xs font-bold ${t.completed ? 'line-through text-gray-400' : 'text-gray-900'}`}>{t.title}</div>
                    <div className="text-[11px] text-gray-500">
                      {t.type} · Due {new Date(t.dueAt).toLocaleString('en-IN')} · {t.assigneeName}
                    </div>
                  </div>
                </div>
                <span className="px-2 py-0.5 rounded bg-amber-50 text-amber-700 text-[10px] font-bold uppercase">{t.priority}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* DEALS & QUOTATIONS */}
      {tab === 'deals' && (
        <div className="space-y-3">
          {data?.deals.map((d) => (
            <div key={d.id} className="bg-white border border-gray-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 rounded bg-gray-900 text-white text-[10px] font-mono">{d.quoteNumber}</span>
                  <span className="font-bold text-sm text-gray-900">{d.title}</span>
                </div>
                <div className="text-xs text-gray-500 mt-1">
                  {d.contactName} ({d.contactPhone}) · Value: <strong>₹{d.value.toLocaleString()}</strong> (GST {d.gstPercent}%) · Payment: <strong>{d.paymentStatus}</strong>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button type="button" onClick={() => window.print()} className="px-3 py-1.5 rounded-lg border text-xs font-semibold flex items-center gap-1 cursor-pointer">
                  <Printer className="w-3.5 h-3.5" /> Quotation PDF
                </button>
                <button
                  type="button"
                  onClick={() => toast.success(`Payment link sent on WhatsApp to ${d.contactPhone}`)}
                  className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold flex items-center gap-1 cursor-pointer"
                >
                  <CreditCard className="w-3.5 h-3.5" /> Send Razorpay Link
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Lost Reason Modal */}
      {lostModalLead && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-sm w-full p-4 space-y-3">
            <h3 className="text-sm font-bold text-gray-900">Mark Lead Lost — Mandatory Reason</h3>
            <select value={lostReason} onChange={(e) => setLostReason(e.target.value)} className="w-full border rounded-lg p-2 text-xs">
              <option>Price too high</option>
              <option>Joined competitor</option>
              <option>Not reachable</option>
              <option>Postponed exam</option>
            </select>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setLostModalLead(null)} className="px-3 py-1.5 rounded border text-xs font-semibold cursor-pointer">Cancel</button>
              <button
                type="button"
                onClick={async () => {
                  await mutate({ action: 'update', resource: 'leads', id: lostModalLead.id, patch: { stageId: 'st_lost', lostReason } }, 'Marked Lost');
                  setLostModalLead(null);
                }}
                className="px-3 py-1.5 rounded bg-red-600 text-white text-xs font-semibold cursor-pointer"
              >
                Confirm Lost
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add Lead Modal */}
      {showAddLead && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-md w-full p-4 space-y-3">
            <h3 className="text-sm font-bold text-gray-900">Add Sales Lead (with Dedupe Check)</h3>
            <input value={leadName} onChange={(e) => setLeadName(e.target.value)} placeholder="Lead Name" className="w-full border rounded-lg p-2 text-xs" />
            <input value={leadPhone} onChange={(e) => setLeadPhone(e.target.value)} placeholder="Phone (+91...)" className="w-full border rounded-lg p-2 text-xs" />
            <input value={leadValue} onChange={(e) => setLeadValue(e.target.value)} placeholder="Deal Value (INR)" type="number" className="w-full border rounded-lg p-2 text-xs" />
            <select value={leadSource} onChange={(e) => setLeadSource(e.target.value)} className="w-full border rounded-lg p-2 text-xs">
              <option>WhatsApp Inbound</option>
              <option>Click-to-WhatsApp Ad</option>
              <option>Meta Lead Ads</option>
              <option>Website Form</option>
              <option>QR Code</option>
            </select>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setShowAddLead(false)} className="px-3 py-1.5 rounded border text-xs font-semibold cursor-pointer">Cancel</button>
              <button type="button" onClick={handleCreateLead} className="px-3 py-1.5 rounded bg-emerald-600 text-white text-xs font-semibold cursor-pointer">Create Lead</button>
            </div>
          </div>
        </div>
      )}

      {/* New Quotation Modal */}
      {showDealModal && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-md w-full p-4 space-y-3">
            <h3 className="text-sm font-bold text-gray-900">Create Deal / Quotation</h3>
            <input value={dealTitle} onChange={(e) => setDealTitle(e.target.value)} placeholder="Deal Title (e.g. Lakshya NEET Pro)" className="w-full border rounded-lg p-2 text-xs" />
            <input value={dealContact} onChange={(e) => setDealContact(e.target.value)} placeholder="Contact Name" className="w-full border rounded-lg p-2 text-xs" />
            <input value={dealPhone} onChange={(e) => setDealPhone(e.target.value)} placeholder="Phone (+91...)" className="w-full border rounded-lg p-2 text-xs" />
            <input value={dealValue} onChange={(e) => setDealValue(e.target.value)} placeholder="Amount (INR)" type="number" className="w-full border rounded-lg p-2 text-xs" />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setShowDealModal(false)} className="px-3 py-1.5 rounded border text-xs font-semibold cursor-pointer">Cancel</button>
              <button
                type="button"
                onClick={async () => {
                  if (!dealTitle.trim()) return;
                  await mutate({
                    action: 'create',
                    resource: 'deals',
                    item: {
                      quoteNumber: `QT-2026-${Math.floor(1000 + Math.random() * 9000)}`,
                      title: dealTitle,
                      value: Number(dealValue) || 0,
                      discount: 0,
                      gstPercent: 18,
                      currency: 'INR',
                      stage: 'Payment Link Sent',
                      probability: 80,
                      expectedCloseDate: new Date().toISOString().slice(0, 10),
                      ownerName: 'Priya Verma',
                      contactName: dealContact || 'Student',
                      contactPhone: dealPhone || '+919800000000',
                      paymentStatus: 'link_sent',
                      items: [{ sku: 'COURSE-1', name: dealTitle, qty: 1, price: Number(dealValue) || 0 }],
                    },
                  }, 'Quotation created');
                  setShowDealModal(false);
                }}
                className="px-3 py-1.5 rounded bg-emerald-600 text-white text-xs font-semibold cursor-pointer"
              >
                Create Quotation
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function WhatsAppSalesPage() {
  return (
    <Suspense fallback={<div className="p-6 text-xs text-gray-500">Loading Sales CRM...</div>}>
      <SalesCrmContent />
    </Suspense>
  );
}
