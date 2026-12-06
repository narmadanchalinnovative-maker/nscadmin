'use client';

import { Suspense, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import WhatsAppSubNav from '@/components/admin/whatsapp/WhatsAppSubNav';
import { useWhatsAppCrm } from '@/lib/whatsapp/useWhatsAppCrm';
import type { AutomationFlow } from '@/types/whatsapp';
import {
  Activity,
  Bot,
  CheckCircle2,
  MessageSquare,
  Play,
  Plus,
  Sparkles,
  Workflow,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { toast } from 'sonner';

function AutomationContent() {
  const searchParams = useSearchParams();
  const [tab, setTab] = useState<'flows' | 'workflows' | 'auto-replies' | 'ai-agent'>('flows');

  useEffect(() => {
    const t = searchParams.get('tab');
    if (t === 'flows' || t === 'workflows' || t === 'auto-replies' || t === 'ai-agent') setTab(t);
  }, [searchParams]);

  const { data, mutate } = useWhatsAppCrm();
  const [selectedFlowId, setSelectedFlowId] = useState('flow_1');
  const [zoom, setZoom] = useState(1);
  const [simInput, setSimInput] = useState('');
  const [simLog, setSimLog] = useState<string[]>(['Simulator ready. Type "JEE" or "HI" to test flow.']);

  // AI Playground
  const [aiQuery, setAiQuery] = useState('What is the fee for Arjuna JEE 2027 and is scholarship available?');
  const [aiResponse, setAiResponse] = useState<{ answer: string; citation: string; confidence: number } | null>(null);
  const [kbTitle, setKbTitle] = useState('');

  const activeFlow: AutomationFlow | undefined = data?.flows.find((f) => f.id === selectedFlowId) || data?.flows[0];

  const handleAddNode = async (type: AutomationFlow['nodes'][number]['type']) => {
    if (!activeFlow) return;
    const newNode = {
      id: `n_${Date.now()}`,
      type,
      label: `New ${type.toUpperCase()} Node`,
      config: {},
      x: 100 + activeFlow.nodes.length * 160,
      y: 90,
      nextIds: [],
    };
    await mutate(
      {
        action: 'update',
        resource: 'flows',
        id: activeFlow.id,
        patch: { nodes: [...activeFlow.nodes, newNode], lastEditedAt: new Date().toISOString() },
      },
      `Added ${type} node`
    );
  };

  const runSimulator = () => {
    if (!simInput.trim()) return;
    setSimLog((prev) => [
      ...prev,
      `👤 User: ${simInput}`,
      `🤖 Bot: Welcome to EduPulse! Detected keyword "${simInput}". Saving to {{contact.target_exam}} & routing to Admissions.`,
    ]);
    setSimInput('');
  };

  const runAiPlayground = () => {
    if (!aiQuery.trim()) return;
    const lower = aiQuery.toLowerCase();
    if (lower.includes('refund') || lower.includes('legal')) {
      setAiResponse({
        answer: 'I cannot make refund or legal guarantees. Let me connect you with a human counsellor.',
        citation: 'Guardrail Policy (Blocked Topic)',
        confidence: 0.45,
      });
      return;
    }
    setAiResponse({
      answer:
        'Arjuna JEE 2027 Live Batch fee is ₹18,000 (with Zero-Cost EMI). Students scoring 90%+ in 10th/12th boards are eligible for up to 30% instant merit scholarship.',
      citation: 'Arjuna JEE 2027 Brochure & Fee Structure.pdf (Chunk #4)',
      confidence: 0.94,
    });
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-xl font-bold text-gray-900">Automation, Flow Builder &amp; AI Layer</h1>
          <p className="text-xs text-gray-500">Visual Chatbot Canvas, Workflows, Business-Hours Auto-Replies &amp; KB-Grounded AI AnswerBot</p>
        </div>
      </div>

      <WhatsAppSubNav />

      <div className="flex flex-wrap items-center gap-2 border-b border-gray-200 pb-2">
        {[
          { id: 'flows', label: 'Chatbot Flow Builder', icon: Workflow },
          { id: 'workflows', label: 'Workflows (Trigger → Action)', icon: Activity },
          { id: 'auto-replies', label: 'Auto-replies / Away / Welcome', icon: MessageSquare },
          { id: 'ai-agent', label: 'AI Agent / AnswerBot', icon: Sparkles },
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

      {/* CHATBOT FLOW BUILDER */}
      {tab === 'flows' && activeFlow && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-8 bg-white border border-gray-200 rounded-xl p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <select value={activeFlow.id} onChange={(e) => setSelectedFlowId(e.target.value)} className="border rounded-lg px-2.5 py-1.5 text-xs font-bold">
                  {data?.flows.map((f) => <option key={f.id} value={f.id}>{f.name} (v{f.version})</option>)}
                </select>
                <button
                  type="button"
                  onClick={() =>
                    mutate({ action: 'update', resource: 'flows', id: activeFlow.id, patch: { status: activeFlow.status === 'active' ? 'draft' : 'active' } }, 'Flow status updated')
                  }
                  className={`px-2.5 py-1 rounded-full text-[11px] font-bold cursor-pointer ${activeFlow.status === 'active' ? 'bg-emerald-100 text-emerald-700' : 'bg-gray-100 text-gray-600'}`}
                >
                  {activeFlow.status.toUpperCase()}
                </button>
              </div>

              <div className="flex items-center gap-1">
                <button type="button" onClick={() => setZoom((z) => Math.max(0.6, z - 0.1))} className="p-1.5 border rounded cursor-pointer"><ZoomOut className="w-3.5 h-3.5" /></button>
                <button type="button" onClick={() => setZoom((z) => Math.min(1.4, z + 0.1))} className="p-1.5 border rounded cursor-pointer"><ZoomIn className="w-3.5 h-3.5" /></button>
              </div>
            </div>

            {/* Node Palette */}
            <div className="flex flex-wrap gap-1.5 text-[11px]">
              {(['message', 'question', 'condition', 'action', 'integration', 'ai', 'delay'] as const).map((nt) => (
                <button key={nt} type="button" onClick={() => handleAddNode(nt)} className="px-2.5 py-1 rounded bg-gray-100 hover:bg-emerald-50 hover:text-emerald-700 font-semibold capitalize cursor-pointer">
                  + {nt}
                </button>
              ))}
            </div>

            {/* Canvas */}
            <div className="border border-gray-200 rounded-xl bg-[#f8fafc] p-4 overflow-x-auto min-h-[260px]">
              <div className="flex items-center gap-4 origin-left transition-transform" style={{ transform: `scale(${zoom})` }}>
                {activeFlow.nodes.map((n, idx) => (
                  <div key={n.id} className="flex items-center gap-2 shrink-0">
                    <div className="w-48 bg-white border-2 border-emerald-500/40 rounded-xl p-3 shadow-xs text-xs space-y-1">
                      <div className="text-[10px] font-bold uppercase text-emerald-700">{n.type}</div>
                      <div className="font-bold text-gray-900">{n.label}</div>
                    </div>
                    {idx < activeFlow.nodes.length - 1 && <span className="text-gray-400 font-bold">→</span>}
                  </div>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-between text-[11px] text-gray-500">
              <span>Validation: No dead-end loops detected · Max step guard: 200</span>
              <span>Runs: {activeFlow.runsCount} · Success: {activeFlow.successRate}%</span>
            </div>
          </div>

          {/* In-App Phone Flow Simulator */}
          <div className="lg:col-span-4 bg-white border border-gray-200 rounded-xl p-4 flex flex-col justify-between space-y-3">
            <div>
              <h3 className="text-sm font-bold text-gray-900 flex items-center gap-1.5 mb-2">
                <Play className="w-4 h-4 text-emerald-600" /> Flow Simulator
              </h3>
              <div className="bg-[#efeae2] rounded-xl p-3 h-56 overflow-y-auto space-y-2 text-xs">
                {simLog.map((line, i) => (
                  <div key={i} className="bg-white p-2 rounded-lg shadow-2xs">{line}</div>
                ))}
              </div>
            </div>
            <div className="flex gap-1.5">
              <input value={simInput} onChange={(e) => setSimInput(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && runSimulator()} placeholder="Test message..." className="flex-1 border rounded-lg px-2.5 py-1.5 text-xs" />
              <button type="button" onClick={runSimulator} className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-bold cursor-pointer">Send</button>
            </div>
          </div>
        </div>
      )}

      {/* WORKFLOWS */}
      {tab === 'workflows' && (
        <div className="bg-white border border-gray-200 rounded-xl p-4 space-y-3">
          <div className="flex justify-between items-center">
            <h3 className="text-sm font-bold text-gray-900">Non-Chat Workflows (Trigger → Condition → Action)</h3>
            <button
              type="button"
              onClick={() =>
                mutate({
                  action: 'create',
                  resource: 'flows',
                  item: {
                    name: 'New Lead → Welcome + 1h Task',
                    kind: 'workflow',
                    status: 'active',
                    triggerType: 'Lead Created',
                    triggerValue: 'lead.created',
                    runsCount: 0,
                    successRate: 100,
                    owner: 'Adarsh Kumar',
                    lastEditedAt: new Date().toISOString(),
                    version: 1,
                    nodes: [],
                  },
                }, 'Workflow created')
              }
              className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-bold flex items-center gap-1 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" /> New Workflow
            </button>
          </div>
          {data?.flows.map((f) => (
            <div key={f.id} className="p-3 rounded-lg border border-gray-200 flex items-center justify-between text-xs">
              <div>
                <div className="font-bold text-gray-900">{f.name}</div>
                <div className="text-gray-500">Trigger: {f.triggerType} ({f.triggerValue}) · {f.runsCount} runs · {f.successRate}% success</div>
              </div>
              <button
                type="button"
                onClick={() => mutate({ action: 'update', resource: 'flows', id: f.id, patch: { status: f.status === 'active' ? 'draft' : 'active' } })}
                className={`px-2.5 py-1 rounded-full font-bold cursor-pointer ${f.status === 'active' ? 'bg-emerald-100 text-emerald-700' : 'bg-gray-100 text-gray-600'}`}
              >
                {f.status}
              </button>
            </div>
          ))}
        </div>
      )}

      {/* AUTO-REPLIES */}
      {tab === 'auto-replies' && (
        <div className="bg-white border border-gray-200 rounded-xl p-4 space-y-2.5">
          <h3 className="text-sm font-bold text-gray-900">Welcome, Away, Delay &amp; Keyword Auto-Replies</h3>
          {data?.autoReplies.map((ar) => (
            <div key={ar.id} className="p-3 rounded-lg border border-gray-200 flex items-start justify-between gap-3 text-xs">
              <div>
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 rounded bg-gray-900 text-white text-[10px] font-bold uppercase">{ar.type}</span>
                  <span className="font-bold text-gray-900">{ar.name}</span>
                  <span className="text-[10px] text-gray-400">Priority #{ar.priority}</span>
                </div>
                <p className="text-gray-600 mt-1">{ar.replyText}</p>
              </div>
              <input
                type="checkbox"
                checked={ar.enabled}
                onChange={(e) => mutate({ action: 'update', resource: 'autoReplies', id: ar.id, patch: { enabled: e.target.checked } })}
              />
            </div>
          ))}
        </div>
      )}

      {/* AI AGENT / ANSWERBOT */}
      {tab === 'ai-agent' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-6 bg-white border border-gray-200 rounded-xl p-4 space-y-3">
            <h3 className="text-sm font-bold text-gray-900 flex items-center gap-1.5"><Bot className="w-4 h-4 text-purple-600" /> Knowledge Base Sources</h3>
            <div className="flex gap-2">
              <input value={kbTitle} onChange={(e) => setKbTitle(e.target.value)} placeholder="Add URL, PDF or FAQ title..." className="flex-1 border rounded-lg px-2.5 py-1.5 text-xs" />
              <button
                type="button"
                onClick={async () => {
                  if (!kbTitle.trim()) return;
                  await mutate({
                    action: 'create',
                    resource: 'knowledgeBase',
                    item: { title: kbTitle, type: 'faq', status: 'ready', chunkCount: 12, enabled: true, lastSyncedAt: new Date().toISOString(), contentPreview: 'Indexed & ready for AnswerBot.' },
                  }, 'KB Source indexed');
                  setKbTitle('');
                }}
                className="px-3 py-1.5 rounded-lg bg-purple-600 text-white text-xs font-bold cursor-pointer"
              >
                Add Source
              </button>
            </div>
            <div className="space-y-2">
              {data?.knowledgeBase.map((kb) => (
                <div key={kb.id} className="p-2.5 rounded-lg border bg-gray-50 text-xs flex items-center justify-between">
                  <div>
                    <div className="font-bold text-gray-900">{kb.title}</div>
                    <div className="text-[11px] text-gray-500">{kb.type.toUpperCase()} · {kb.chunkCount} chunks · {kb.status}</div>
                  </div>
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-6 bg-white border border-gray-200 rounded-xl p-4 space-y-3">
            <h3 className="text-sm font-bold text-gray-900 flex items-center gap-1.5"><Sparkles className="w-4 h-4 text-purple-600" /> AnswerBot Playground &amp; Guardrails</h3>
            <div className="text-[11px] text-gray-500">
              Persona: <strong>{data?.settings.aiAgent.name}</strong> · Confidence Threshold: <strong>{data?.settings.aiAgent.confidenceThreshold}</strong> · Tokens: {data?.settings.aiAgent.tokensUsed.toLocaleString()} / {data?.settings.aiAgent.monthlyTokenCap.toLocaleString()}
            </div>
            <textarea rows={2} value={aiQuery} onChange={(e) => setAiQuery(e.target.value)} className="w-full border rounded-lg p-2 text-xs" />
            <button type="button" onClick={runAiPlayground} className="px-4 py-1.5 rounded-lg bg-purple-600 text-white text-xs font-bold cursor-pointer">
              Test KB Answer
            </button>
            {aiResponse && (
              <div className="p-3 rounded-lg bg-purple-50 border border-purple-200 text-xs space-y-1.5">
                <div className="font-semibold text-purple-950">{aiResponse.answer}</div>
                <div className="text-[11px] text-purple-700">Citation: {aiResponse.citation} · Confidence: {(aiResponse.confidence * 100).toFixed(0)}%</div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default function WhatsAppAutomationPage() {
  return (
    <Suspense fallback={<div className="p-6 text-xs text-gray-500">Loading Automation...</div>}>
      <AutomationContent />
    </Suspense>
  );
}
