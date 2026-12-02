'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ApiService } from '@/lib/api-service';
import SmtpSubNav from '@/components/admin/smtp/SmtpSubNav';
import { toast } from 'sonner';
import {
  Plus,
  Play,
  FlaskConical,
  Save,
  Trash2,
  Zap,
  GitBranch,
  Mail,
  Clock,
  Globe,
  Variable,
  ZoomIn,
  ZoomOut,
  Maximize2,
  Minimize2,
  LayoutGrid,
  X,
  CheckCircle2,
  AlertCircle,
  ChevronRight,
  History,
  Copy,
  Download,
  Upload,
  Bell,
  Shuffle,
  Sparkles,
  GripVertical,
  CopyPlus,
} from 'lucide-react';

type NodeType =
  | 'trigger'
  | 'condition'
  | 'send_email'
  | 'http_request'
  | 'transform'
  | 'push_notification'
  | 'delay'
  | 'set_variable';

interface WorkflowNode {
  id: string;
  type: NodeType;
  label: string;
  customColor?: string;
  position: { x: number; y: number };
  config: Record<string, any>;
}

interface WorkflowEdge {
  id: string;
  source: string;
  sourceHandle?: 'true' | 'false' | 'out';
  target: string;
}

interface CustomNodeTemplate {
  id: string;
  name: string;
  type: NodeType;
  color: string;
  config: Record<string, any>;
}

const NODE_WIDTH = 248;
const NODE_HEIGHT = 100;
const CUSTOM_NODES_KEY = 'nsc_flow_custom_nodes_v1';
const API_ORIGIN = process.env.NEXT_PUBLIC_API_URL || 'http://201.18.192.154:3001';

const TRIGGER_OPTIONS = [
  { value: 'user_registered', label: 'User Registered / Gmail Linked' },
  { value: 'user_login', label: 'Student Login' },
  { value: 'payment_success', label: 'Course / Test Purchase' },
  { value: 'test_submitted', label: 'Test Result Submitted' },
  { value: 'admin_login', label: 'Admin / Faculty Login' },
  { value: 'faculty_created', label: 'Faculty Role Assigned' },
  { value: 'doubt_created', label: 'Student Doubt Raised' },
  { value: 'live_class_started', label: 'Live Class Started' },
  { value: 'account_restricted', label: 'Account Ban / Course Revoke' },
  { value: 'webhook_received', label: 'Inbound Webhook (External API)' },
  { value: 'manual', label: 'Manual / API Trigger' },
];

const VARIABLE_CHIPS = [
  '{{name}}',
  '{{email}}',
  '{{phone}}',
  '{{amount}}',
  '{{courseTitle}}',
  '{{score}}',
  '{{testTitle}}',
  '{{userId}}',
];

const NODE_META: Record<
  NodeType,
  { title: string; bg: string; border: string; icon: any; desc: string }
> = {
  trigger: {
    title: 'Trigger',
    bg: 'bg-indigo-600',
    border: 'border-indigo-300',
    icon: Zap,
    desc: 'Workflow entry point',
  },
  condition: {
    title: 'IF / Condition',
    bg: 'bg-amber-500',
    border: 'border-amber-300',
    icon: GitBranch,
    desc: 'Branch TRUE / FALSE',
  },
  send_email: {
    title: 'Send Email',
    bg: 'bg-blue-600',
    border: 'border-blue-300',
    icon: Mail,
    desc: 'SMTP / Brevo email',
  },
  http_request: {
    title: 'External API / Webhook',
    bg: 'bg-orange-600',
    border: 'border-orange-300',
    icon: Globe,
    desc: 'REST GET/POST + Headers',
  },
  transform: {
    title: 'Transform / Map',
    bg: 'bg-cyan-600',
    border: 'border-cyan-300',
    icon: Shuffle,
    desc: 'Map & format fields',
  },
  push_notification: {
    title: 'Push Notification',
    bg: 'bg-pink-600',
    border: 'border-pink-300',
    icon: Bell,
    desc: 'In-app / student alert',
  },
  delay: {
    title: 'Delay / Wait',
    bg: 'bg-purple-600',
    border: 'border-purple-300',
    icon: Clock,
    desc: 'Pause execution',
  },
  set_variable: {
    title: 'Set Variable',
    bg: 'bg-teal-600',
    border: 'border-teal-300',
    icon: Variable,
    desc: 'Store context variable',
  },
};

const CUSTOM_COLORS = [
  { label: 'Blue', cls: 'bg-blue-600' },
  { label: 'Emerald', cls: 'bg-emerald-600' },
  { label: 'Violet', cls: 'bg-violet-600' },
  { label: 'Rose', cls: 'bg-rose-600' },
  { label: 'Orange', cls: 'bg-orange-600' },
  { label: 'Slate', cls: 'bg-slate-800' },
];

function normalizeGraph(wf: any): { nodes: WorkflowNode[]; edges: WorkflowEdge[] } {
  const rawNodes: any[] = Array.isArray(wf?.nodesJson) ? wf.nodesJson : [];
  const rawEdges: any[] = Array.isArray(wf?.edgesJson) ? wf.edgesJson : [];

  const nodes: WorkflowNode[] = rawNodes.map((n, idx) => ({
    id: n.id || `n-${idx + 1}`,
    type: (n.type || 'send_email') as NodeType,
    label: n.label || NODE_META[(n.type as NodeType) || 'send_email']?.title || 'Step',
    customColor: n.customColor,
    position:
      n.position && typeof n.position.x === 'number'
        ? n.position
        : { x: 80 + idx * 300, y: 140 + (idx % 2 === 0 ? 0 : 24) },
    config: n.config || {},
  }));

  if (nodes.length > 0 && !nodes.some((n) => n.type === 'trigger')) {
    const minX = Math.min(...nodes.map((n) => n.position.x));
    nodes.unshift({
      id: 'trigger-root',
      type: 'trigger',
      label: TRIGGER_OPTIONS.find((t) => t.value === wf?.triggerType)?.label || wf?.triggerType || 'Trigger',
      position: { x: Math.max(40, minX - 290), y: 140 },
      config: { triggerType: wf?.triggerType || 'manual' },
    });
  }

  let edges: WorkflowEdge[] = rawEdges;
  if (edges.length === 0 && nodes.length > 1) {
    edges = nodes.slice(0, -1).map((n, i) => ({
      id: `e-${n.id}-${nodes[i + 1].id}`,
      source: n.id,
      sourceHandle: n.type === 'condition' ? 'true' : 'out',
      target: nodes[i + 1].id,
    }));
  }

  return { nodes, edges };
}

function getOutputPortPos(node: WorkflowNode, handle: 'out' | 'true' | 'false' = 'out') {
  if (node.type === 'condition') {
    const offsetY = handle === 'true' ? NODE_HEIGHT * 0.34 : NODE_HEIGHT * 0.72;
    return { x: node.position.x + NODE_WIDTH, y: node.position.y + offsetY };
  }
  return { x: node.position.x + NODE_WIDTH, y: node.position.y + NODE_HEIGHT / 2 };
}

function getInputPortPos(node: WorkflowNode) {
  return { x: node.position.x, y: node.position.y + NODE_HEIGHT / 2 };
}

function makeBezier(x1: number, y1: number, x2: number, y2: number) {
  const dx = Math.max(64, Math.abs(x2 - x1) * 0.5);
  return `M ${x1} ${y1} C ${x1 + dx} ${y1}, ${x2 - dx} ${y2}, ${x2} ${y2}`;
}

export default function SmtpAutomationPage() {
  const [workflows, setWorkflows] = useState<any[]>([]);
  const [executions, setExecutions] = useState<any[]>([]);
  const [selected, setSelected] = useState<any>({
    name: 'Welcome Student Automation',
    triggerType: 'user_registered',
    status: 'active',
    nodesJson: [
      { id: 'trigger-1', type: 'trigger', label: 'User Registered / Gmail Linked', position: { x: 60, y: 160 }, config: {} },
      { id: 'n1', type: 'condition', label: 'Check Email Present', position: { x: 360, y: 160 }, config: { field: 'email', operator: 'not_empty', value: '' } },
      { id: 'n2', type: 'send_email', label: 'Send Welcome Email', position: { x: 680, y: 90 }, config: { to: '{{email}}', subject: 'Welcome {{name}}!', html: '<p>Welcome to Narmadanchal Smart Classes!</p>' } },
    ],
    edgesJson: [
      { id: 'e-t-n1', source: 'trigger-1', sourceHandle: 'out', target: 'n1' },
      { id: 'e-n1-n2', source: 'n1', sourceHandle: 'true', target: 'n2' },
    ],
  });

  const [nodes, setNodes] = useState<WorkflowNode[]>([]);
  const [edges, setEdges] = useState<WorkflowEdge[]>([]);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [selectedEdgeId, setSelectedEdgeId] = useState<string | null>(null);
  const [showExecutions, setShowExecutions] = useState(false);
  const [viewMode, setViewMode] = useState<'visual' | 'classic'>('visual');
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [showShortcuts, setShowShortcuts] = useState(false);

  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [history, setHistory] = useState<Array<{ nodes: WorkflowNode[]; edges: WorkflowEdge[] }>>([]);
  const [redoStack, setRedoStack] = useState<Array<{ nodes: WorkflowNode[]; edges: WorkflowEdge[] }>>([]);
  const [contextMenu, setContextMenu] = useState<{
    x: number;
    y: number;
    canvasX: number;
    canvasY: number;
    nodeId?: string;
  } | null>(null);
  const [testPayload, setTestPayload] = useState(
    '{"email":"narmadanchalinnovative@gmail.com","name":"Adarsh","phone":"+919999999999","amount":"999","courseTitle":"MP Police Batch"}'
  );
  const [lastTrace, setLastTrace] = useState<Record<string, any>>({});
  const [isRunning, setIsRunning] = useState(false);

  // Custom Node Templates (Admin-created reusable nodes)
  const [customTemplates, setCustomTemplates] = useState<CustomNodeTemplate[]>([]);
  const [showCustomModal, setShowCustomModal] = useState(false);
  const [newTpl, setNewTpl] = useState<CustomNodeTemplate>({
    id: '',
    name: 'WhatsApp Alert API',
    type: 'http_request',
    color: 'bg-emerald-600',
    config: {
      method: 'POST',
      url: 'https://api.example.com/send',
      headers: [{ key: 'Authorization', value: 'Bearer YOUR_TOKEN' }],
      body: '{"phone":"{{phone}}","message":"Hello {{name}}"}',
      saveAs: 'apiResponse',
    },
  });

  // Canvas Interaction State
  const studioRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLDivElement>(null);
  const importInputRef = useRef<HTMLInputElement>(null);
  const [draggingNode, setDraggingNode] = useState<{
    id: string;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
  } | null>(null);
  const [panning, setPanning] = useState<{ startX: number; startY: number; origX: number; origY: number } | null>(null);
  const [connecting, setConnecting] = useState<{
    sourceId: string;
    sourceHandle: 'out' | 'true' | 'false';
    x: number;
    y: number;
  } | null>(null);

  const load = async () => {
    const res = await ApiService.get('/admin/smtp-suite/automations');
    if (res?.workflows) setWorkflows(res.workflows);
    if (res?.executions) setExecutions(res.executions);
  };

  useEffect(() => {
    load();
    try {
      const saved = localStorage.getItem(CUSTOM_NODES_KEY);
      if (saved) setCustomTemplates(JSON.parse(saved));
    } catch {}
  }, []);

  const toggleFullscreen = async (force?: boolean) => {
    const next = typeof force === 'boolean' ? force : !isFullscreen;
    setIsFullscreen(next);
    try {
      if (next && !document.fullscreenElement && studioRef.current?.requestFullscreen) {
        await studioRef.current.requestFullscreen();
      } else if (!next && document.fullscreenElement && document.exitFullscreen) {
        await document.exitFullscreen();
      }
    } catch {
      // Fallback to CSS fixed fullscreen if browser blocks native fullscreen
    }
  };

  useEffect(() => {
    const onFsChange = () => {
      if (!document.fullscreenElement && isFullscreen) {
        // Keep CSS fullscreen only if user didn't press Esc
      }
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, [isFullscreen]);

  const pushHistory = (nextNodes: WorkflowNode[] = nodes, nextEdges: WorkflowEdge[] = edges) => {
    setHistory((h) => [...h.slice(-24), { nodes: JSON.parse(JSON.stringify(nextNodes)), edges: JSON.parse(JSON.stringify(nextEdges)) }]);
    setRedoStack([]);
  };

  const handleUndo = () => {
    if (!history.length) return;
    const prev = history[history.length - 1];
    setRedoStack((r) => [...r, { nodes: JSON.parse(JSON.stringify(nodes)), edges: JSON.parse(JSON.stringify(edges)) }]);
    setHistory((h) => h.slice(0, -1));
    setNodes(prev.nodes);
    setEdges(prev.edges);
  };

  const handleRedo = () => {
    if (!redoStack.length) return;
    const next = redoStack[redoStack.length - 1];
    setHistory((h) => [...h, { nodes: JSON.parse(JSON.stringify(nodes)), edges: JSON.parse(JSON.stringify(edges)) }]);
    setRedoStack((r) => r.slice(0, -1));
    setNodes(next.nodes);
    setEdges(next.edges);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName?.toLowerCase();
      const isTyping = tag === 'input' || tag === 'textarea' || tag === 'select' || (e.target as HTMLElement)?.isContentEditable;

      if (e.key === 'Escape') {
        setContextMenu(null);
        setConnecting(null);
        setShowShortcuts(false);
        if (isFullscreen) void toggleFullscreen(false);
        return;
      }

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        void saveWorkflow();
        return;
      }

      if (isTyping || viewMode !== 'visual') return;

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !e.shiftKey) {
        e.preventDefault();
        handleUndo();
      } else if ((e.ctrlKey || e.metaKey) && (e.key.toLowerCase() === 'y' || (e.shiftKey && e.key.toLowerCase() === 'z'))) {
        e.preventDefault();
        handleRedo();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'd') {
        e.preventDefault();
        if (selectedNode && selectedNode.type !== 'trigger') duplicateNode(selectedNode);
      } else if (e.key === 'Delete' || e.key === 'Backspace') {
        e.preventDefault();
        if (selectedEdgeId) {
          pushHistory();
          setEdges((prev) => prev.filter((x) => x.id !== selectedEdgeId));
          setSelectedEdgeId(null);
        } else if (selectedNodeId) {
          const target = nodes.find((n) => n.id === selectedNodeId);
          if (target && target.type !== 'trigger') deleteNode(selectedNodeId);
        }
      } else if (e.key.toLowerCase() === 'f') {
        e.preventDefault();
        void toggleFullscreen();
      } else if (e.key === '0') {
        e.preventDefault();
        setZoom(1);
        setPan({ x: 0, y: 0 });
      } else if (e.key === '=' || e.key === '+') {
        e.preventDefault();
        setZoom((z) => Math.min(2, +(z + 0.1).toFixed(2)));
      } else if (e.key === '-') {
        e.preventDefault();
        setZoom((z) => Math.max(0.3, +(z - 0.1).toFixed(2)));
      } else if (e.shiftKey && e.key.toLowerCase() === 't') {
        e.preventDefault();
        autoLayout();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isFullscreen, viewMode, selectedNodeId, selectedEdgeId, nodes, edges, history, redoStack, selected]);

  useEffect(() => {
    const norm = normalizeGraph(selected);
    setNodes(norm.nodes);
    setEdges(norm.edges);
    setSelectedNodeId(norm.nodes[0]?.id || null);
    setSelectedEdgeId(null);
    setLastTrace({});
  }, [selected?.id, selected?.name === 'New Visual Workflow' ? 'new' : '']);

  const selectedNode = useMemo(() => nodes.find((n) => n.id === selectedNodeId) || null, [nodes, selectedNodeId]);

  const selectWorkflow = (wf: any) => {
    setSelected(wf);
    const norm = normalizeGraph(wf);
    setNodes(norm.nodes);
    setEdges(norm.edges);
    setSelectedNodeId(norm.nodes[0]?.id || null);
    setLastTrace({});
  };

  const createNewWorkflow = () => {
    const fresh = {
      name: 'New Visual Workflow',
      triggerType: 'user_registered',
      status: 'draft',
      nodesJson: [
        { id: `t-${Date.now()}`, type: 'trigger', label: 'User Registered / Gmail Linked', position: { x: 80, y: 160 }, config: {} },
      ],
      edgesJson: [],
    };
    setSelected(fresh);
    setNodes(fresh.nodesJson as WorkflowNode[]);
    setEdges([]);
    setSelectedNodeId(fresh.nodesJson[0].id);
    setLastTrace({});
  };

  const defaultConfigFor = (type: NodeType): Record<string, any> => {
    const defaults: Record<NodeType, Record<string, any>> = {
      trigger: { triggerType: selected.triggerType || 'manual' },
      condition: { field: 'email', operator: 'not_empty', value: '' },
      send_email: {
        to: '{{email}}',
        subject: 'Update from Narmadanchal Smart Classes',
        html: '<p>Hello <b>{{name}}</b>,</p><p>Thank you for learning with us.</p>',
      },
      http_request: {
        method: 'POST',
        url: 'https://httpbin.org/post',
        headers: [{ key: 'X-Source', value: 'Virtual-Flow' }],
        body: '{"name":"{{name}}","email":"{{email}}"}',
        saveAs: 'apiResponse',
      },
      transform: {
        mappings: [{ key: 'summary', value: '{{name}} ({{phone}}) - {{courseTitle}}' }],
      },
      push_notification: {
        userId: '{{userId}}',
        title: 'Course Update',
        message: 'Hi {{name}}, check your new update in the app!',
      },
      delay: { seconds: 2 },
      set_variable: { key: 'tag', value: 'priority' },
    };
    return defaults[type] || {};
  };

  const addNodeAt = (
    type: NodeType,
    pos?: { x: number; y: number },
    override?: { label?: string; config?: Record<string, any>; customColor?: string },
    connectFrom?: { sourceId: string; handle: 'out' | 'true' | 'false' }
  ) => {
    const id = `n-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
    const sourceNode = connectFrom ? nodes.find((n) => n.id === connectFrom.sourceId) : nodes[nodes.length - 1];
    const finalPos =
      pos ||
      (sourceNode
        ? {
            x: sourceNode.position.x + 300,
            y: sourceNode.position.y + (connectFrom?.handle === 'false' ? 120 : connectFrom?.handle === 'true' ? -50 : 0),
          }
        : { x: 120, y: 140 });

    const newNode: WorkflowNode = {
      id,
      type,
      label: override?.label || NODE_META[type].title,
      customColor: override?.customColor,
      position: { x: Math.round(finalPos.x), y: Math.round(finalPos.y) },
      config: override?.config ? JSON.parse(JSON.stringify(override.config)) : defaultConfigFor(type),
    };

    setNodes((prev) => [...prev, newNode]);
    if (connectFrom) {
      setEdges((prev) => [
        ...prev,
        { id: `e-${connectFrom.sourceId}-${id}-${Date.now()}`, source: connectFrom.sourceId, sourceHandle: connectFrom.handle, target: id },
      ]);
    }
    setSelectedNodeId(id);
  };

  const duplicateNode = (node: WorkflowNode) => {
    if (node.type === 'trigger') return;
    addNodeAt(
      node.type,
      { x: node.position.x + 40, y: node.position.y + 130 },
      { label: `${node.label} (Copy)`, config: node.config, customColor: node.customColor }
    );
  };

  const updateSelectedNode = (patch: Partial<WorkflowNode>) => {
    if (!selectedNodeId) return;
    setNodes((prev) => prev.map((n) => (n.id === selectedNodeId ? { ...n, ...patch } : n)));
  };

  const updateNodeConfig = (key: string, value: any) => {
    if (!selectedNodeId) return;
    setNodes((prev) =>
      prev.map((n) => (n.id === selectedNodeId ? { ...n, config: { ...(n.config || {}), [key]: value } } : n))
    );
  };

  const deleteNode = (id: string) => {
    setNodes((prev) => prev.filter((n) => n.id !== id));
    setEdges((prev) => prev.filter((e) => e.source !== id && e.target !== id));
    if (selectedNodeId === id) setSelectedNodeId(null);
  };

  const autoLayout = () => {
    const sorted: WorkflowNode[] = [];
    const visited = new Set<string>();
    const triggers = nodes.filter((n) => n.type === 'trigger');
    const queue = [...(triggers.length ? triggers : nodes.slice(0, 1))];
    while (queue.length) {
      const cur = queue.shift()!;
      if (visited.has(cur.id)) continue;
      visited.add(cur.id);
      sorted.push(cur);
      edges
        .filter((e) => e.source === cur.id)
        .forEach((e) => {
          const tgt = nodes.find((n) => n.id === e.target);
          if (tgt) queue.push(tgt);
        });
    }
    nodes.forEach((n) => {
      if (!visited.has(n.id)) sorted.push(n);
    });
    setNodes(sorted.map((n, i) => ({ ...n, position: { x: 60 + i * 295, y: 140 + (i % 2) * 32 } })));
    setPan({ x: 0, y: 0 });
    setZoom(1);
  };

  const saveWorkflow = async () => {
    if (!selected.name?.trim()) return toast.error('Workflow name required');
    const payload = {
      name: selected.name,
      triggerType: selected.triggerType,
      status: selected.status,
      nodesJson: nodes,
      edgesJson: edges,
    };
    if (selected.id) {
      const res = await ApiService.put(`/admin/smtp-suite/automations/${selected.id}`, payload);
      if (res?.success) {
        toast.success(`Workflow saved (v${res.workflow.version})`);
        setSelected(res.workflow);
        load();
      } else toast.error(res?.message || 'Save failed');
    } else {
      const res = await ApiService.post('/admin/smtp-suite/automations', payload);
      if (res?.success) {
        toast.success('Workflow created');
        setSelected(res.workflow);
        load();
      } else toast.error(res?.message || 'Create failed');
    }
  };

  const runWorkflow = async (isDryRun: boolean) => {
    if (!selected.id) {
      toast.error('Save the workflow first before running.');
      return;
    }
    setIsRunning(true);
    try {
      await ApiService.put(`/admin/smtp-suite/automations/${selected.id}`, {
        name: selected.name,
        triggerType: selected.triggerType,
        status: selected.status,
        nodesJson: nodes,
        edgesJson: edges,
      });
      let payload = {};
      try {
        payload = JSON.parse(testPayload || '{}');
      } catch {}
      const res = await ApiService.post(`/admin/smtp-suite/automations/${selected.id}/run`, { payload, isDryRun });
      if (res?.success) {
        const traceMap: Record<string, any> = {};
        (res.execution?.traceLogs || []).forEach((t: any) => {
          traceMap[t.nodeId] = t;
        });
        setLastTrace(traceMap);
        toast.success(`${isDryRun ? 'Dry Run' : 'Live Execution'} ${res.execution.status} (${res.execution.durationMs}ms)`);
        load();
      } else {
        toast.error(res?.message || 'Execution failed');
      }
    } finally {
      setIsRunning(false);
    }
  };

  const saveCustomTemplate = () => {
    if (!newTpl.name.trim()) return toast.error('Custom node name required');
    const created: CustomNodeTemplate = { ...newTpl, id: `custom-${Date.now()}` };
    const next = [...customTemplates, created];
    setCustomTemplates(next);
    localStorage.setItem(CUSTOM_NODES_KEY, JSON.stringify(next));
    setShowCustomModal(false);
    toast.success(`Custom node "${created.name}" added to palette`);
  };

  const deleteCustomTemplate = (id: string) => {
    const next = customTemplates.filter((c) => c.id !== id);
    setCustomTemplates(next);
    localStorage.setItem(CUSTOM_NODES_KEY, JSON.stringify(next));
  };

  const exportWorkflowJson = () => {
    const blob = new Blob(
      [JSON.stringify({ name: selected.name, triggerType: selected.triggerType, nodesJson: nodes, edgesJson: edges }, null, 2)],
      { type: 'application/json' }
    );
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${(selected.name || 'workflow').toLowerCase().replace(/\s+/g, '-')}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const importWorkflowJson = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const data = JSON.parse(String(reader.result || '{}'));
        setSelected((s: any) => ({
          ...s,
          name: data.name || s.name,
          triggerType: data.triggerType || s.triggerType,
        }));
        setNodes(Array.isArray(data.nodesJson) ? data.nodesJson : []);
        setEdges(Array.isArray(data.edgesJson) ? data.edgesJson : []);
        toast.success('Workflow JSON imported');
      } catch {
        toast.error('Invalid workflow JSON');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const toCanvasCoords = (clientX: number, clientY: number) => {
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect) return { x: 0, y: 0 };
    return {
      x: (clientX - rect.left - pan.x) / zoom,
      y: (clientY - rect.top - pan.y) / zoom,
    };
  };

  const handleCanvasMouseMove = (e: React.MouseEvent) => {
    if (draggingNode) {
      const dx = (e.clientX - draggingNode.startX) / zoom;
      const dy = (e.clientY - draggingNode.startY) / zoom;
      setNodes((prev) =>
        prev.map((n) =>
          n.id === draggingNode.id
            ? { ...n, position: { x: Math.round(draggingNode.origX + dx), y: Math.round(draggingNode.origY + dy) } }
            : n
        )
      );
    } else if (panning) {
      setPan({
        x: panning.origX + (e.clientX - panning.startX),
        y: panning.origY + (e.clientY - panning.startY),
      });
    } else if (connecting) {
      const pt = toCanvasCoords(e.clientX, e.clientY);
      setConnecting((c) => (c ? { ...c, x: pt.x, y: pt.y } : null));
    }
  };

  const handleCanvasMouseUp = () => {
    setDraggingNode(null);
    setPanning(null);
    setConnecting(null);
  };

  const finishConnection = (targetId: string) => {
    if (!connecting || connecting.sourceId === targetId) {
      setConnecting(null);
      return;
    }
    const exists = edges.some(
      (e) => e.source === connecting.sourceId && e.sourceHandle === connecting.sourceHandle && e.target === targetId
    );
    if (!exists) {
      setEdges((prev) => [
        ...prev,
        {
          id: `e-${connecting.sourceId}-${connecting.sourceHandle}-${targetId}-${Date.now()}`,
          source: connecting.sourceId,
          sourceHandle: connecting.sourceHandle,
          target: targetId,
        },
      ]);
    }
    setConnecting(null);
  };

  const handleCanvasDrop = (e: React.DragEvent) => {
    e.preventDefault();
    const raw = e.dataTransfer.getData('application/nsc-node');
    if (!raw) return;
    try {
      const item = JSON.parse(raw);
      const pt = toCanvasCoords(e.clientX, e.clientY);
      addNodeAt(
        item.type as NodeType,
        { x: pt.x - NODE_WIDTH / 2, y: pt.y - NODE_HEIGHT / 2 },
        item.override
      );
    } catch {}
  };

  const webhookUrl = selected.id ? `${API_ORIGIN}/api/smtp/webhook/${selected.id}` : 'Save workflow first to generate Webhook URL';
  const selectedTrace = selectedNode ? lastTrace[selectedNode.id] : null;

  const handleCanvasWheel = (e: React.WheelEvent) => {
    e.preventDefault();
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect) return;
    const factor = e.deltaY < 0 ? 1.09 : 0.92;
    const nextZoom = Math.min(2, Math.max(0.3, +(zoom * factor).toFixed(3)));
    const mouseX = e.clientX - rect.left;
    const mouseY = e.clientY - rect.top;
    const scaleRatio = nextZoom / zoom;
    setPan({
      x: mouseX - (mouseX - pan.x) * scaleRatio,
      y: mouseY - (mouseY - pan.y) * scaleRatio,
    });
    setZoom(nextZoom);
  };

  return (
    <div
      ref={studioRef}
      className={
        isFullscreen
          ? 'fixed inset-0 z-50 bg-slate-100 p-3 flex flex-col gap-2.5 overflow-hidden'
          : 'space-y-3'
      }
    >
      <style>{`
        @keyframes nscFlowDash {
          to { stroke-dashoffset: -24; }
        }
        .nsc-wire-animated {
          stroke-dasharray: 6 6;
          animation: nscFlowDash 0.8s linear infinite;
        }
      `}</style>

      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 shrink-0">
        <div>
          <h1 className="text-xl font-bold text-gray-900">Virtual Flow — Visual Automation Builder</h1>
          {!isFullscreen && (
            <p className="text-xs text-gray-500">
              Drag &amp; drop nodes, connect ports, call external APIs &amp; webhooks, and create custom reusable nodes
            </p>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg border border-gray-200 bg-gray-100 p-0.5 text-xs font-semibold">
            <button
              type="button"
              onClick={() => setViewMode('visual')}
              className={`px-3 py-1 rounded-md transition cursor-pointer ${
                viewMode === 'visual' ? 'bg-blue-600 text-white shadow-sm' : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              Virtual Flow
            </button>
            <button
              type="button"
              onClick={() => {
                setIsFullscreen(false);
                setViewMode('classic');
              }}
              className={`px-3 py-1 rounded-md transition cursor-pointer ${
                viewMode === 'classic' ? 'bg-blue-600 text-white shadow-sm' : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              Classic List
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              setViewMode('visual');
              void toggleFullscreen();
            }}
            className="px-3 py-1.5 rounded-lg border bg-white hover:bg-gray-50 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
            title="Toggle Fullscreen (F)"
          >
            {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
            {isFullscreen ? 'Exit Fullscreen' : 'Fullscreen'}
          </button>

          <button
            type="button"
            onClick={() => setShowExecutions((v) => !v)}
            className="px-3 py-1.5 rounded-lg border bg-white hover:bg-gray-50 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
          >
            <History className="w-3.5 h-3.5" />
            Executions ({executions.length})
          </button>
        </div>
      </div>

      {!isFullscreen && <SmtpSubNav />}

      {/* Top Toolbar */}
      <div className="bg-white border border-gray-200 rounded-xl p-2.5 flex flex-wrap items-center justify-between gap-2 text-xs shadow-sm shrink-0">
        <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[260px]">
          <select
            value={selected?.id || '__new__'}
            onChange={(e) => {
              if (e.target.value === '__new__') createNewWorkflow();
              else {
                const found = workflows.find((w) => w.id === e.target.value);
                if (found) selectWorkflow(found);
              }
            }}
            className="px-2.5 py-1.5 border rounded-lg bg-slate-50 font-semibold max-w-[210px]"
          >
            {!selected?.id && <option value="__new__">+ New Unsaved Workflow</option>}
            {workflows.map((w) => (
              <option key={w.id} value={w.id}>
                {w.name} ({w.status})
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={createNewWorkflow}
            className="px-2.5 py-1.5 rounded-lg bg-slate-900 text-white font-semibold flex items-center gap-1 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" /> New
          </button>

          <input
            value={selected.name || ''}
            onChange={(e) => setSelected({ ...selected, name: e.target.value })}
            placeholder="Workflow Name"
            className="px-2.5 py-1.5 border rounded-lg font-bold text-gray-900 flex-1 min-w-[160px]"
          />

          <select
            value={selected.triggerType || 'manual'}
            onChange={(e) => {
              const val = e.target.value;
              setSelected({ ...selected, triggerType: val });
              setNodes((prev) =>
                prev.map((n) =>
                  n.type === 'trigger'
                    ? { ...n, label: TRIGGER_OPTIONS.find((t) => t.value === val)?.label || val }
                    : n
                )
              );
            }}
            className="px-2.5 py-1.5 border rounded-lg bg-white font-medium"
          >
            {TRIGGER_OPTIONS.map((t) => (
              <option key={t.value} value={t.value}>
                Trigger: {t.label}
              </option>
            ))}
          </select>

          <select
            value={selected.status || 'active'}
            onChange={(e) => setSelected({ ...selected, status: e.target.value })}
            className={`px-2.5 py-1.5 border rounded-lg font-bold ${
              selected.status === 'active'
                ? 'bg-emerald-50 text-emerald-700 border-emerald-300'
                : 'bg-gray-50 text-gray-700'
            }`}
          >
            <option value="active">Active</option>
            <option value="paused">Paused</option>
            <option value="draft">Draft</option>
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={exportWorkflowJson}
            className="p-1.5 rounded-lg border bg-white hover:bg-gray-50 text-gray-700 cursor-pointer"
            title="Export JSON"
          >
            <Download className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => importInputRef.current?.click()}
            className="p-1.5 rounded-lg border bg-white hover:bg-gray-50 text-gray-700 cursor-pointer"
            title="Import JSON"
          >
            <Upload className="w-3.5 h-3.5" />
          </button>
          <input ref={importInputRef} type="file" accept=".json" onChange={importWorkflowJson} className="hidden" />

          <button
            type="button"
            onClick={saveWorkflow}
            className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-bold flex items-center gap-1 cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" /> Save Flow
          </button>
          <button
            type="button"
            disabled={isRunning}
            onClick={() => runWorkflow(true)}
            className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold flex items-center gap-1 cursor-pointer disabled:opacity-50"
          >
            <FlaskConical className="w-3.5 h-3.5" /> Test (Dry)
          </button>
          <button
            type="button"
            disabled={isRunning}
            onClick={() => runWorkflow(false)}
            className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold flex items-center gap-1 cursor-pointer disabled:opacity-50"
          >
            <Play className="w-3.5 h-3.5" /> Execute
          </button>
          {selected.id && (
            <button
              type="button"
              onClick={() => {
                ApiService.delete(`/admin/smtp-suite/automations/${selected.id}`).then(() => {
                  toast.success('Workflow deleted');
                  createNewWorkflow();
                  load();
                });
              }}
              className="p-1.5 rounded-lg bg-red-50 hover:bg-red-100 text-red-600 border border-red-200 cursor-pointer"
              title="Delete Workflow"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Main Studio Grid (Virtual Flow Visual Mode vs Classic List Mode) */}
      {viewMode === 'classic' ? (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className="bg-white border border-gray-200 rounded-xl p-3 space-y-2 text-xs">
            <div className="flex items-center justify-between">
              <span className="font-bold">Workflows ({workflows.length})</span>
              <button
                type="button"
                onClick={createNewWorkflow}
                className="px-2.5 py-1 rounded bg-blue-600 text-white font-bold flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> New
              </button>
            </div>
            {workflows.map((w) => (
              <div
                key={w.id}
                onClick={() => selectWorkflow(w)}
                className={`p-2.5 rounded-lg border cursor-pointer ${
                  selected?.id === w.id ? 'bg-blue-50 border-blue-400' : 'bg-gray-50'
                }`}
              >
                <div className="font-bold text-gray-900">{w.name}</div>
                <div className="text-[11px] text-gray-500">
                  Trigger: {w.triggerType} • {w.status} • Runs: {w.runCount}
                </div>
              </div>
            ))}
          </div>

          <div className="lg:col-span-2 bg-white border border-gray-200 rounded-xl p-4 space-y-3 text-xs">
            <div className="flex flex-wrap gap-1.5 pt-1">
              {(['condition', 'send_email', 'http_request', 'transform', 'push_notification', 'delay', 'set_variable'] as NodeType[]).map((nt) => (
                <button
                  key={nt}
                  type="button"
                  onClick={() => addNodeAt(nt)}
                  className="px-2.5 py-1 rounded bg-slate-100 hover:bg-slate-200 font-bold cursor-pointer"
                >
                  + {NODE_META[nt].title}
                </button>
              ))}
            </div>

            <div className="space-y-2">
              {nodes.map((n, idx) => (
                <div key={n.id} className="p-2.5 rounded-lg bg-slate-50 border flex items-start justify-between gap-2">
                  <div className="flex-1 space-y-1">
                    <div className="font-bold">
                      Step {idx + 1}: {n.type.toUpperCase()} — {n.label}
                    </div>
                    <textarea
                      rows={2}
                      value={JSON.stringify(n.config || {})}
                      onChange={(e) => {
                        try {
                          const cfg = JSON.parse(e.target.value);
                          setNodes((prev) => prev.map((x) => (x.id === n.id ? { ...x, config: cfg } : x)));
                        } catch {}
                      }}
                      className="w-full p-1.5 border rounded font-mono text-[11px] bg-white"
                    />
                  </div>
                  {n.type !== 'trigger' && (
                    <button
                      type="button"
                      onClick={() => deleteNode(n.id)}
                      className="text-red-500 font-bold cursor-pointer"
                    >
                      Remove
                    </button>
                  )}
                </div>
              ))}
            </div>

            <div>
              <div className="font-bold text-gray-700 mb-1">Test Payload JSON</div>
              <input
                value={testPayload}
                onChange={(e) => setTestPayload(e.target.value)}
                className="w-full px-2.5 py-2 border rounded-lg font-mono text-[11px]"
              />
            </div>
          </div>
        </div>
      ) : (
        <div className={`grid grid-cols-1 xl:grid-cols-12 gap-3 ${isFullscreen ? 'flex-1 min-h-0' : ''}`}>
          {/* Left Node Palette (Drag & Drop + Custom Nodes) */}
          <div
            className={`xl:col-span-2 bg-white border border-gray-200 rounded-xl p-3 space-y-2.5 text-xs overflow-y-auto ${
              isFullscreen ? 'h-full' : 'max-h-[600px]'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="font-bold text-gray-800 uppercase tracking-wider text-[10px]">Drag or Click Nodes</span>
              <button
                type="button"
                onClick={() => setShowCustomModal(true)}
                className="px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 hover:bg-indigo-100 font-bold text-[10px] flex items-center gap-0.5 cursor-pointer"
              >
                <Sparkles className="w-3 h-3" /> Custom
              </button>
            </div>

            <div className="space-y-1.5">
              {(['condition', 'send_email', 'http_request', 'transform', 'push_notification', 'delay', 'set_variable'] as NodeType[]).map(
                (nt) => {
                  const meta = NODE_META[nt];
                  const Icon = meta.icon;
                  return (
                    <div
                      key={nt}
                      draggable
                      onDragStart={(e) =>
                        e.dataTransfer.setData('application/nsc-node', JSON.stringify({ type: nt }))
                      }
                      onClick={() => addNodeAt(nt)}
                      className="w-full p-2 rounded-lg border border-gray-200 hover:border-blue-400 hover:bg-blue-50/40 flex items-center gap-2 text-left transition cursor-grab active:cursor-grabbing group"
                    >
                      <span className={`w-6 h-6 rounded-md ${meta.bg} text-white flex items-center justify-center shrink-0`}>
                        <Icon className="w-3.5 h-3.5" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="font-bold text-gray-900 truncate text-[11px]">{meta.title}</div>
                        <div className="text-[9px] text-gray-500 truncate">{meta.desc}</div>
                      </div>
                      <GripVertical className="w-3 h-3 text-gray-300 group-hover:text-gray-500" />
                    </div>
                  );
                }
              )}
            </div>

            {customTemplates.length > 0 && (
              <div className="pt-2 border-t space-y-1.5">
                <div className="font-bold text-indigo-700 uppercase tracking-wider text-[10px]">My Custom Nodes</div>
                {customTemplates.map((ct) => (
                  <div
                    key={ct.id}
                    draggable
                    onDragStart={(e) =>
                      e.dataTransfer.setData(
                        'application/nsc-node',
                        JSON.stringify({
                          type: ct.type,
                          override: { label: ct.name, config: ct.config, customColor: ct.color },
                        })
                      )
                    }
                    onClick={() =>
                      addNodeAt(ct.type, undefined, { label: ct.name, config: ct.config, customColor: ct.color })
                    }
                    className="p-2 rounded-lg border border-indigo-200 bg-indigo-50/40 hover:bg-indigo-50 flex items-center justify-between gap-1.5 cursor-grab"
                  >
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className={`w-2.5 h-2.5 rounded-full ${ct.color} shrink-0`} />
                      <span className="font-bold text-[11px] truncate">{ct.name}</span>
                    </div>
                    <button
                      type="button"
                      onClick={(ev) => {
                        ev.stopPropagation();
                        deleteCustomTemplate(ct.id);
                      }}
                      className="text-gray-400 hover:text-red-500 cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            <div className="pt-2 border-t space-y-1.5">
              <div className="font-bold text-gray-800 uppercase tracking-wider text-[10px]">Test Trigger Payload</div>
              <textarea
                rows={4}
                value={testPayload}
                onChange={(e) => setTestPayload(e.target.value)}
                className="w-full p-2 border rounded-lg font-mono text-[10px] bg-slate-50"
              />
            </div>
          </div>

          {/* Center Interactive Virtual Flow Canvas */}
          <div
            className={`xl:col-span-7 relative bg-slate-50 border border-gray-200 rounded-xl overflow-hidden shadow-inner ${
              isFullscreen ? 'h-full min-h-[380px]' : 'h-[420px] sm:h-[520px] xl:h-[600px]'
            }`}
          >
            {/* Canvas Controls */}
            <div className="absolute top-3 left-3 z-20 flex items-center gap-1 bg-white/95 backdrop-blur border border-gray-200 rounded-lg p-1 shadow-sm text-xs">
              <button
                type="button"
                onClick={() => setZoom((z) => Math.min(2, +(z + 0.1).toFixed(2)))}
                className="p-1.5 hover:bg-gray-100 rounded cursor-pointer"
                title="Zoom In (+)"
              >
                <ZoomIn className="w-3.5 h-3.5" />
              </button>
              <span className="px-1.5 font-mono text-[11px] text-gray-600">{Math.round(zoom * 100)}%</span>
              <button
                type="button"
                onClick={() => setZoom((z) => Math.max(0.3, +(z - 0.1).toFixed(2)))}
                className="p-1.5 hover:bg-gray-100 rounded cursor-pointer"
                title="Zoom Out (-)"
              >
                <ZoomOut className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setZoom(1);
                  setPan({ x: 0, y: 0 });
                }}
                className="px-2 py-1 hover:bg-gray-100 rounded font-semibold cursor-pointer"
                title="Reset View (0)"
              >
                1:1
              </button>
              <button
                type="button"
                onClick={autoLayout}
                className="px-2 py-1 hover:bg-gray-100 rounded font-semibold flex items-center gap-1 cursor-pointer"
                title="Auto Arrange Nodes (Shift+T)"
              >
                <LayoutGrid className="w-3.5 h-3.5" /> Tidy
              </button>
              <button
                type="button"
                onClick={() => void toggleFullscreen()}
                className="p-1.5 hover:bg-gray-100 rounded cursor-pointer"
                title="Toggle Fullscreen (F)"
              >
                {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
              </button>
              <button
                type="button"
                onClick={() => setShowShortcuts((s) => !s)}
                className="px-2 py-1 hover:bg-gray-100 rounded font-bold text-blue-600 cursor-pointer"
                title="Keyboard & Mouse Shortcuts"
              >
                ?
              </button>
            </div>

            {showShortcuts && (
              <div className="absolute top-14 left-3 z-30 bg-slate-900 text-slate-100 rounded-xl p-3 shadow-xl text-[11px] w-72 space-y-1.5 border border-slate-700">
                <div className="flex items-center justify-between font-bold text-white border-b border-slate-700 pb-1">
                  <span>Keyboard &amp; Mouse Shortcuts</span>
                  <button type="button" onClick={() => setShowShortcuts(false)} className="cursor-pointer">
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-x-2 gap-y-1">
                  <span className="text-slate-400">Mouse Wheel</span><span>Zoom at cursor</span>
                  <span className="text-slate-400">Drag Canvas</span><span>Pan view</span>
                  <span className="text-slate-400">Double-Click Canvas</span><span>Quick add node</span>
                  <span className="text-slate-400">Right-Click</span><span>Context menu</span>
                  <span className="text-slate-400">Double-Click Wire</span><span>Disconnect wire</span>
                  <span className="text-slate-400">F</span><span>Fullscreen</span>
                  <span className="text-slate-400">Ctrl + S</span><span>Save workflow</span>
                  <span className="text-slate-400">Ctrl + Z / Y</span><span>Undo / Redo</span>
                  <span className="text-slate-400">Ctrl + D</span><span>Duplicate node</span>
                  <span className="text-slate-400">Del / Backspace</span><span>Delete selected</span>
                  <span className="text-slate-400">0 / + / -</span><span>Reset / Zoom</span>
                  <span className="text-slate-400">Shift + T</span><span>Auto Tidy</span>
                </div>
              </div>
            )}

            <div className="absolute top-3 right-3 z-20 bg-white/90 border border-gray-200 rounded-lg px-2.5 py-1 text-[10px] font-semibold text-gray-600">
              {nodes.length} Nodes • {edges.length} Connections
            </div>

            <div className="absolute bottom-3 left-3 z-20 bg-white/90 border border-gray-200 rounded-lg px-2.5 py-1 text-[10px] text-gray-500">
              Scroll: Zoom • Double-click canvas: Quick Add • Right-click: Menu • Double-click wire: Disconnect
            </div>

            <div
              ref={canvasRef}
              onWheel={handleCanvasWheel}
              onDragOver={(e) => e.preventDefault()}
              onDrop={handleCanvasDrop}
              onDoubleClick={(e) => {
                if (e.target === e.currentTarget || (e.target as HTMLElement).dataset.canvasBg === 'true') {
                  const pt = toCanvasCoords(e.clientX, e.clientY);
                  const rect = canvasRef.current?.getBoundingClientRect();
                  setContextMenu({
                    x: e.clientX - (rect?.left || 0),
                    y: e.clientY - (rect?.top || 0),
                    canvasX: pt.x,
                    canvasY: pt.y,
                  });
                }
              }}
              onContextMenu={(e) => {
                e.preventDefault();
                const pt = toCanvasCoords(e.clientX, e.clientY);
                const rect = canvasRef.current?.getBoundingClientRect();
                setContextMenu({
                  x: e.clientX - (rect?.left || 0),
                  y: e.clientY - (rect?.top || 0),
                  canvasX: pt.x,
                  canvasY: pt.y,
                });
              }}
              onMouseDown={(e) => {
                setContextMenu(null);
                if (e.button === 1 || e.target === e.currentTarget || (e.target as HTMLElement).dataset.canvasBg === 'true') {
                  setPanning({ startX: e.clientX, startY: e.clientY, origX: pan.x, origY: pan.y });
                  setSelectedEdgeId(null);
                }
              }}
              onMouseMove={handleCanvasMouseMove}
              onMouseUp={handleCanvasMouseUp}
              onTouchStart={(e) => {
                if (e.touches.length === 1 && (e.target === e.currentTarget || (e.target as HTMLElement).dataset.canvasBg === 'true')) {
                  const t = e.touches[0];
                  setPanning({ startX: t.clientX, startY: t.clientY, origX: pan.x, origY: pan.y });
                }
              }}
              onTouchMove={(e) => {
                if (e.touches.length !== 1) return;
                const t = e.touches[0];
                if (draggingNode) {
                  const dx = (t.clientX - draggingNode.startX) / zoom;
                  const dy = (t.clientY - draggingNode.startY) / zoom;
                  setNodes((prev) =>
                    prev.map((n) =>
                      n.id === draggingNode.id
                        ? { ...n, position: { x: Math.round(draggingNode.origX + dx), y: Math.round(draggingNode.origY + dy) } }
                        : n
                    )
                  );
                } else if (panning) {
                  setPan({ x: panning.origX + (t.clientX - panning.startX), y: panning.origY + (t.clientY - panning.startY) });
                }
              }}
              onTouchEnd={handleCanvasMouseUp}
              className="w-full h-full cursor-grab active:cursor-grabbing select-none"
              style={{
                backgroundImage: 'radial-gradient(#cbd5e1 1.2px, transparent 1.2px)',
                backgroundSize: `${20 * zoom}px ${20 * zoom}px`,
                backgroundPosition: `${pan.x}px ${pan.y}px`,
              }}
            >
              <div
                data-canvas-bg="true"
                className="relative w-full h-full origin-top-left"
                style={{ transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})` }}
              >
                {/* SVG Edges Layer */}
                <svg className="absolute inset-0 overflow-visible pointer-events-none" style={{ width: 4000, height: 4000 }}>
                  <defs>
                    <marker id="arrow-default" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto">
                      <path d="M0,0 L8,4 L0,8 Z" fill="#64748b" />
                    </marker>
                    <marker id="arrow-true" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto">
                      <path d="M0,0 L8,4 L0,8 Z" fill="#10b981" />
                    </marker>
                    <marker id="arrow-false" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto">
                      <path d="M0,0 L8,4 L0,8 Z" fill="#f43f5e" />
                    </marker>
                  </defs>

                  {edges.map((edge) => {
                    const src = nodes.find((n) => n.id === edge.source);
                    const tgt = nodes.find((n) => n.id === edge.target);
                    if (!src || !tgt) return null;
                    const p1 = getOutputPortPos(src, edge.sourceHandle || 'out');
                    const p2 = getInputPortPos(tgt);
                    const d = makeBezier(p1.x, p1.y, p2.x, p2.y);
                    const stroke =
                      edge.sourceHandle === 'true' ? '#10b981' : edge.sourceHandle === 'false' ? '#f43f5e' : '#64748b';
                    const marker =
                      edge.sourceHandle === 'true'
                        ? 'url(#arrow-true)'
                        : edge.sourceHandle === 'false'
                        ? 'url(#arrow-false)'
                        : 'url(#arrow-default)';
                    const midX = (p1.x + p2.x) / 2;
                    const midY = (p1.y + p2.y) / 2;
                    const isActiveFlow = Boolean(lastTrace[edge.source] && lastTrace[edge.target]) || isRunning;

                    return (
                      <g
                        key={edge.id}
                        className="pointer-events-auto cursor-pointer"
                        onClick={() => setSelectedEdgeId(edge.id)}
                        onDoubleClick={(ev) => {
                          ev.stopPropagation();
                          pushHistory();
                          setEdges((prev) => prev.filter((x) => x.id !== edge.id));
                          setSelectedEdgeId(null);
                        }}
                      >
                        <path d={d} stroke="transparent" strokeWidth={16} fill="none" />
                        <path
                          d={d}
                          stroke={selectedEdgeId === edge.id ? '#2563eb' : stroke}
                          strokeWidth={selectedEdgeId === edge.id ? 3.2 : 2.4}
                          fill="none"
                          markerEnd={marker}
                          className={isActiveFlow ? 'nsc-wire-animated' : ''}
                        />
                        {edge.sourceHandle && edge.sourceHandle !== 'out' && (
                          <text x={midX} y={midY - 8} textAnchor="middle" className="text-[10px] font-bold" fill={stroke}>
                            {edge.sourceHandle.toUpperCase()}
                          </text>
                        )}
                        {selectedEdgeId === edge.id && (
                          <g
                            onClick={(ev) => {
                              ev.stopPropagation();
                              setEdges((prev) => prev.filter((x) => x.id !== edge.id));
                              setSelectedEdgeId(null);
                            }}
                          >
                            <circle cx={midX} cy={midY} r={10} fill="#ef4444" />
                            <text x={midX} y={midY + 4} textAnchor="middle" fill="#fff" className="text-[12px] font-bold">
                              ×
                            </text>
                          </g>
                        )}
                      </g>
                    );
                  })}

                  {connecting && (() => {
                    const src = nodes.find((n) => n.id === connecting.sourceId);
                    if (!src) return null;
                    const p1 = getOutputPortPos(src, connecting.sourceHandle);
                    return (
                      <path
                        d={makeBezier(p1.x, p1.y, connecting.x, connecting.y)}
                        stroke="#2563eb"
                        strokeWidth={2.5}
                        fill="none"
                        className="nsc-wire-animated"
                      />
                    );
                  })()}
                </svg>

                {/* Nodes Layer */}
                {nodes.map((node) => {
                  const meta = NODE_META[node.type] || NODE_META.send_email;
                  const Icon = meta.icon;
                  const headerBg = node.customColor || meta.bg;
                  const isSel = selectedNodeId === node.id;
                  const trace = lastTrace[node.id];

                  return (
                    <div
                      key={node.id}
                      onContextMenu={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        setSelectedNodeId(node.id);
                        const rect = canvasRef.current?.getBoundingClientRect();
                        setContextMenu({
                          x: e.clientX - (rect?.left || 0),
                          y: e.clientY - (rect?.top || 0),
                          canvasX: node.position.x,
                          canvasY: node.position.y,
                          nodeId: node.id,
                        });
                      }}
                      onMouseDown={(e) => {
                        e.stopPropagation();
                        setContextMenu(null);
                        setSelectedNodeId(node.id);
                        setDraggingNode({
                          id: node.id,
                          startX: e.clientX,
                          startY: e.clientY,
                          origX: node.position.x,
                          origY: node.position.y,
                        });
                      }}
                      onTouchStart={(e) => {
                        if (e.touches.length !== 1) return;
                        e.stopPropagation();
                        const t = e.touches[0];
                        setSelectedNodeId(node.id);
                        setDraggingNode({
                          id: node.id,
                          startX: t.clientX,
                          startY: t.clientY,
                          origX: node.position.x,
                          origY: node.position.y,
                        });
                      }}
                      style={{
                        left: node.position.x,
                        top: node.position.y,
                        width: NODE_WIDTH,
                        minHeight: NODE_HEIGHT,
                      }}
                      className={`absolute rounded-xl bg-white shadow-md border-2 transition-all duration-150 cursor-move ${
                        isSel
                          ? 'border-blue-600 ring-4 ring-blue-500/15 z-10 scale-[1.01]'
                          : trace?.status === 'error'
                          ? 'border-rose-500'
                          : trace
                          ? 'border-emerald-400'
                          : `${meta.border} hover:shadow-lg`
                      }`}
                    >
                      {/* Input Port */}
                      {node.type !== 'trigger' && (
                        <div
                          onMouseUp={(e) => {
                            e.stopPropagation();
                            finishConnection(node.id);
                          }}
                          title="Drop connection here"
                          className="absolute -left-2.5 top-1/2 -translate-y-1/2 w-5 h-5 rounded-full bg-white border-2 border-slate-400 hover:border-blue-600 hover:scale-125 transition flex items-center justify-center cursor-crosshair"
                        >
                          <div className="w-2 h-2 rounded-full bg-slate-500" />
                        </div>
                      )}

                      {/* Node Header */}
                      <div className={`${headerBg} text-white px-3 py-1.5 rounded-t-[10px] flex items-center justify-between gap-1.5`}>
                        <div className="flex items-center gap-1.5 min-w-0">
                          <Icon className="w-3.5 h-3.5 shrink-0" />
                          <span className="text-[11px] font-bold truncate">{meta.title}</span>
                        </div>
                        {trace && (
                          <span className="px-1.5 py-0.5 rounded bg-white/20 text-[9px] font-bold flex items-center gap-0.5">
                            <CheckCircle2 className="w-2.5 h-2.5" />
                            {trace.ms}ms
                          </span>
                        )}
                      </div>

                      {/* Node Body */}
                      <div className="p-2.5 space-y-1">
                        <div className="text-xs font-bold text-gray-900 truncate">{node.label}</div>
                        <div className="text-[10px] text-gray-500 truncate">
                          {node.type === 'trigger' && `Event: ${selected.triggerType}`}
                          {node.type === 'condition' &&
                            `${node.config?.field || 'email'} ${node.config?.operator || 'not_empty'} ${node.config?.value || ''}`}
                          {node.type === 'send_email' && `To: ${node.config?.to || '{{email}}'}`}
                          {node.type === 'delay' && `Wait ${node.config?.seconds || 1}s`}
                          {node.type === 'set_variable' && `${node.config?.key || 'var'} = ${node.config?.value || ''}`}
                          {node.type === 'http_request' && `${node.config?.method || 'POST'} ${node.config?.url || ''}`}
                          {node.type === 'transform' &&
                            `${(node.config?.mappings || []).length} field mapping(s)`}
                          {node.type === 'push_notification' && `${node.config?.title || 'Push Alert'}`}
                        </div>
                        {trace?.branch && (
                          <span
                            className={`inline-block px-1.5 py-0.5 rounded text-[9px] font-bold ${
                              trace.pass ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700'
                            }`}
                          >
                            Branch: {trace.branch.toUpperCase()}
                          </span>
                        )}
                        {trace?.httpStatus && (
                          <span className="inline-block px-1.5 py-0.5 rounded text-[9px] font-bold bg-orange-100 text-orange-700">
                            HTTP {trace.httpStatus}
                          </span>
                        )}
                      </div>

                      {/* Output Ports */}
                      {node.type === 'condition' ? (
                        <>
                          <div
                            onMouseDown={(e) => {
                              e.stopPropagation();
                              const pt = toCanvasCoords(e.clientX, e.clientY);
                              setConnecting({ sourceId: node.id, sourceHandle: 'true', x: pt.x, y: pt.y });
                            }}
                            title="Drag TRUE branch"
                            style={{ top: '34%' }}
                            className="absolute -right-2.5 -translate-y-1/2 w-5 h-5 rounded-full bg-emerald-500 border-2 border-white shadow hover:scale-125 transition cursor-crosshair flex items-center justify-center text-[8px] font-bold text-white"
                          >
                            T
                          </div>
                          <div
                            onMouseDown={(e) => {
                              e.stopPropagation();
                              const pt = toCanvasCoords(e.clientX, e.clientY);
                              setConnecting({ sourceId: node.id, sourceHandle: 'false', x: pt.x, y: pt.y });
                            }}
                            title="Drag FALSE branch"
                            style={{ top: '72%' }}
                            className="absolute -right-2.5 -translate-y-1/2 w-5 h-5 rounded-full bg-rose-500 border-2 border-white shadow hover:scale-125 transition cursor-crosshair flex items-center justify-center text-[8px] font-bold text-white"
                          >
                            F
                          </div>
                        </>
                      ) : (
                        <div
                          onMouseDown={(e) => {
                            e.stopPropagation();
                            const pt = toCanvasCoords(e.clientX, e.clientY);
                            setConnecting({ sourceId: node.id, sourceHandle: 'out', x: pt.x, y: pt.y });
                          }}
                          title="Drag to connect next node"
                          className="absolute -right-2.5 top-1/2 -translate-y-1/2 w-5 h-5 rounded-full bg-blue-600 border-2 border-white shadow hover:scale-125 transition cursor-crosshair flex items-center justify-center"
                        >
                          <ChevronRight className="w-3 h-3 text-white" />
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Right-Click / Double-Click Context Menu */}
            {contextMenu && (
              <div
                style={{ left: Math.min(contextMenu.x, 420), top: Math.min(contextMenu.y, 380) }}
                className="absolute z-40 w-52 bg-white border border-gray-200 rounded-xl shadow-xl p-1.5 text-xs space-y-0.5"
              >
                {contextMenu.nodeId ? (
                  (() => {
                    const target = nodes.find((n) => n.id === contextMenu.nodeId);
                    if (!target) return null;
                    return (
                      <>
                        <div className="px-2 py-1 text-[10px] font-bold text-gray-400 uppercase truncate">
                          {target.label}
                        </div>
                        {target.type !== 'trigger' && (
                          <button
                            type="button"
                            onClick={() => {
                              pushHistory();
                              duplicateNode(target);
                              setContextMenu(null);
                            }}
                            className="w-full px-2.5 py-1.5 rounded-lg hover:bg-blue-50 text-left font-semibold flex items-center gap-2 cursor-pointer"
                          >
                            <CopyPlus className="w-3.5 h-3.5 text-blue-600" /> Duplicate (Ctrl+D)
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            pushHistory();
                            addNodeAt('send_email', undefined, undefined, {
                              sourceId: target.id,
                              handle: target.type === 'condition' ? 'true' : 'out',
                            });
                            setContextMenu(null);
                          }}
                          className="w-full px-2.5 py-1.5 rounded-lg hover:bg-blue-50 text-left font-semibold flex items-center gap-2 cursor-pointer"
                        >
                          <Mail className="w-3.5 h-3.5 text-blue-600" /> Connect Send Email
                        </button>
                        {target.type !== 'trigger' && (
                          <button
                            type="button"
                            onClick={() => {
                              pushHistory();
                              deleteNode(target.id);
                              setContextMenu(null);
                            }}
                            className="w-full px-2.5 py-1.5 rounded-lg hover:bg-red-50 text-red-600 text-left font-semibold flex items-center gap-2 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" /> Delete Node (Del)
                          </button>
                        )}
                      </>
                    );
                  })()
                ) : (
                  <>
                    <div className="px-2 py-1 text-[10px] font-bold text-gray-400 uppercase">Quick Add Node Here</div>
                    {(['condition', 'send_email', 'http_request', 'transform', 'push_notification', 'delay'] as NodeType[]).map(
                      (nt) => {
                        const meta = NODE_META[nt];
                        const Icon = meta.icon;
                        return (
                          <button
                            key={nt}
                            type="button"
                            onClick={() => {
                              pushHistory();
                              addNodeAt(nt, {
                                x: contextMenu.canvasX - NODE_WIDTH / 2,
                                y: contextMenu.canvasY - NODE_HEIGHT / 2,
                              });
                              setContextMenu(null);
                            }}
                            className="w-full px-2.5 py-1.5 rounded-lg hover:bg-slate-100 text-left font-semibold flex items-center gap-2 cursor-pointer"
                          >
                            <Icon className="w-3.5 h-3.5 text-slate-600" /> {meta.title}
                          </button>
                        );
                      }
                    )}
                    <div className="border-t my-1" />
                    <button
                      type="button"
                      onClick={() => {
                        autoLayout();
                        setContextMenu(null);
                      }}
                      className="w-full px-2.5 py-1.5 rounded-lg hover:bg-slate-100 text-left font-semibold flex items-center gap-2 cursor-pointer"
                    >
                      <LayoutGrid className="w-3.5 h-3.5 text-slate-600" /> Auto Tidy (Shift+T)
                    </button>
                  </>
                )}
              </div>
            )}
          </div>

          {/* Right Node Inspector Panel */}
          <div
            className={`xl:col-span-3 bg-white border border-gray-200 rounded-xl p-3.5 space-y-3 text-xs overflow-y-auto ${
              isFullscreen ? 'h-full' : 'max-h-[600px]'
            }`}
          >
            {selectedNode ? (
              <>
                <div className="flex items-center justify-between border-b pb-2">
                  <div className="font-bold text-sm text-gray-900">{NODE_META[selectedNode.type]?.title} Settings</div>
                  {selectedNode.type !== 'trigger' && (
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => duplicateNode(selectedNode)}
                        className="p-1.5 rounded bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer"
                        title="Duplicate Node"
                      >
                        <CopyPlus className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteNode(selectedNode.id)}
                        className="p-1.5 rounded bg-red-50 text-red-600 hover:bg-red-100 cursor-pointer"
                        title="Delete Node"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>

                <div>
                  <label className="block font-semibold text-gray-700 mb-1">Node Label</label>
                  <input
                    value={selectedNode.label}
                    onChange={(e) => updateSelectedNode({ label: e.target.value })}
                    className="w-full px-2.5 py-1.5 border rounded-lg"
                  />
                </div>

                {selectedNode.type === 'trigger' && (
                  <div className="space-y-2.5">
                    <div className="p-2.5 rounded-lg bg-indigo-50 border border-indigo-200 text-indigo-900 space-y-1">
                      <div className="font-bold">Inbound Webhook Endpoint</div>
                      <p className="text-[11px]">POST JSON to this URL from any external app (Razorpay, Zapier, Forms):</p>
                      <div className="flex items-center gap-1 bg-white border rounded p-1.5 font-mono text-[10px] break-all">
                        <span className="flex-1">{webhookUrl}</span>
                        {selected.id && (
                          <button
                            type="button"
                            onClick={() => {
                              navigator.clipboard.writeText(webhookUrl);
                              toast.success('Webhook URL copied');
                            }}
                            className="p-1 hover:bg-gray-100 rounded cursor-pointer"
                          >
                            <Copy className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                )}

                {selectedNode.type === 'condition' && (
                  <div className="space-y-2.5">
                    <div>
                      <label className="block font-semibold text-gray-700 mb-1">Payload Field</label>
                      <input
                        value={selectedNode.config?.field || ''}
                        onChange={(e) => updateNodeConfig('field', e.target.value)}
                        placeholder="email, amount, score..."
                        className="w-full px-2.5 py-1.5 border rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-gray-700 mb-1">Operator</label>
                      <select
                        value={selectedNode.config?.operator || 'not_empty'}
                        onChange={(e) => updateNodeConfig('operator', e.target.value)}
                        className="w-full px-2.5 py-1.5 border rounded-lg bg-white"
                      >
                        <option value="not_empty">Is Not Empty</option>
                        <option value="contains">Contains</option>
                        <option value="equals">Equals</option>
                        <option value="not_equals">Not Equals</option>
                        <option value="greater_than">Greater Than (&gt;)</option>
                        <option value="less_than">Less Than (&lt;)</option>
                        <option value="regex">Matches Regex</option>
                      </select>
                    </div>
                    {selectedNode.config?.operator !== 'not_empty' && (
                      <div>
                        <label className="block font-semibold text-gray-700 mb-1">Value</label>
                        <input
                          value={selectedNode.config?.value || ''}
                          onChange={(e) => updateNodeConfig('value', e.target.value)}
                          className="w-full px-2.5 py-1.5 border rounded-lg"
                        />
                      </div>
                    )}
                  </div>
                )}

                {selectedNode.type === 'send_email' && (
                  <div className="space-y-2.5">
                    <div>
                      <label className="block font-semibold text-gray-700 mb-1">Recipient (To)</label>
                      <input
                        value={selectedNode.config?.to || ''}
                        onChange={(e) => updateNodeConfig('to', e.target.value)}
                        className="w-full px-2.5 py-1.5 border rounded-lg"
                      />
                      <div className="flex flex-wrap gap-1 mt-1">
                        <button
                          type="button"
                          onClick={() => updateNodeConfig('to', '{{email}}')}
                          className="px-1.5 py-0.5 rounded bg-blue-50 text-blue-700 text-[10px] font-semibold cursor-pointer"
                        >
                          Student ({'{{email}}'})
                        </button>
                        <button
                          type="button"
                          onClick={() => updateNodeConfig('to', 'narmadanchalinnovative@gmail.com')}
                          className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 text-[10px] font-semibold cursor-pointer"
                        >
                          Admin Gmail
                        </button>
                      </div>
                    </div>
                    <div>
                      <label className="block font-semibold text-gray-700 mb-1">Email Subject</label>
                      <input
                        value={selectedNode.config?.subject || ''}
                        onChange={(e) => updateNodeConfig('subject', e.target.value)}
                        className="w-full px-2.5 py-1.5 border rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-gray-700 mb-1">Email HTML Body</label>
                      <textarea
                        rows={4}
                        value={selectedNode.config?.html || ''}
                        onChange={(e) => updateNodeConfig('html', e.target.value)}
                        className="w-full px-2.5 py-1.5 border rounded-lg font-mono text-[11px]"
                      />
                      <div className="flex flex-wrap gap-1 mt-1">
                        {VARIABLE_CHIPS.map((chip) => (
                          <button
                            key={chip}
                            type="button"
                            onClick={() => updateNodeConfig('html', `${selectedNode.config?.html || ''} ${chip}`)}
                            className="px-1.5 py-0.5 rounded bg-slate-100 hover:bg-slate-200 text-[10px] font-mono cursor-pointer"
                          >
                            {chip}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                {selectedNode.type === 'http_request' && (
                  <div className="space-y-2.5">
                    <div className="grid grid-cols-3 gap-1.5">
                      <select
                        value={selectedNode.config?.method || 'POST'}
                        onChange={(e) => updateNodeConfig('method', e.target.value)}
                        className="px-2 py-1.5 border rounded-lg bg-white font-bold"
                      >
                        {['GET', 'POST', 'PUT', 'PATCH', 'DELETE'].map((m) => (
                          <option key={m} value={m}>
                            {m}
                          </option>
                        ))}
                      </select>
                      <input
                        value={selectedNode.config?.url || ''}
                        onChange={(e) => updateNodeConfig('url', e.target.value)}
                        placeholder="https://api.example.com/..."
                        className="col-span-2 px-2.5 py-1.5 border rounded-lg"
                      />
                    </div>

                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="font-semibold text-gray-700">Headers</label>
                        <button
                          type="button"
                          onClick={() =>
                            updateNodeConfig('headers', [...(selectedNode.config?.headers || []), { key: '', value: '' }])
                          }
                          className="text-blue-600 font-bold text-[10px] cursor-pointer"
                        >
                          + Add Header
                        </button>
                      </div>
                      <div className="space-y-1">
                        {(Array.isArray(selectedNode.config?.headers) ? selectedNode.config.headers : []).map(
                          (h: any, idx: number) => (
                            <div key={idx} className="flex gap-1">
                              <input
                                value={h.key || ''}
                                placeholder="Key"
                                onChange={(e) => {
                                  const next = [...selectedNode.config.headers];
                                  next[idx] = { ...next[idx], key: e.target.value };
                                  updateNodeConfig('headers', next);
                                }}
                                className="w-1/2 px-2 py-1 border rounded text-[11px]"
                              />
                              <input
                                value={h.value || ''}
                                placeholder="Value"
                                onChange={(e) => {
                                  const next = [...selectedNode.config.headers];
                                  next[idx] = { ...next[idx], value: e.target.value };
                                  updateNodeConfig('headers', next);
                                }}
                                className="w-1/2 px-2 py-1 border rounded text-[11px]"
                              />
                            </div>
                          )
                        )}
                      </div>
                    </div>

                    {selectedNode.config?.method !== 'GET' && (
                      <div>
                        <label className="block font-semibold text-gray-700 mb-1">JSON Body</label>
                        <textarea
                          rows={3}
                          value={selectedNode.config?.body || ''}
                          onChange={(e) => updateNodeConfig('body', e.target.value)}
                          className="w-full p-2 border rounded-lg font-mono text-[10px]"
                        />
                      </div>
                    )}

                    <div>
                      <label className="block font-semibold text-gray-700 mb-1">Save Response As Variable</label>
                      <input
                        value={selectedNode.config?.saveAs || ''}
                        onChange={(e) => updateNodeConfig('saveAs', e.target.value)}
                        placeholder="apiResponse"
                        className="w-full px-2.5 py-1.5 border rounded-lg font-mono"
                      />
                    </div>
                  </div>
                )}

                {selectedNode.type === 'transform' && (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <label className="font-semibold text-gray-700">Field Mappings</label>
                      <button
                        type="button"
                        onClick={() =>
                          updateNodeConfig('mappings', [...(selectedNode.config?.mappings || []), { key: '', value: '' }])
                        }
                        className="text-blue-600 font-bold text-[10px] cursor-pointer"
                      >
                        + Add Field
                      </button>
                    </div>
                    {(Array.isArray(selectedNode.config?.mappings) ? selectedNode.config.mappings : []).map(
                      (m: any, idx: number) => (
                        <div key={idx} className="flex gap-1">
                          <input
                            value={m.key || ''}
                            placeholder="targetKey"
                            onChange={(e) => {
                              const next = [...selectedNode.config.mappings];
                              next[idx] = { ...next[idx], key: e.target.value };
                              updateNodeConfig('mappings', next);
                            }}
                            className="w-2/5 px-2 py-1 border rounded text-[11px] font-mono"
                          />
                          <input
                            value={m.value || ''}
                            placeholder="{{name}} - {{amount}}"
                            onChange={(e) => {
                              const next = [...selectedNode.config.mappings];
                              next[idx] = { ...next[idx], value: e.target.value };
                              updateNodeConfig('mappings', next);
                            }}
                            className="w-3/5 px-2 py-1 border rounded text-[11px]"
                          />
                        </div>
                      )
                    )}
                  </div>
                )}

                {selectedNode.type === 'push_notification' && (
                  <div className="space-y-2">
                    <div>
                      <label className="block font-semibold text-gray-700 mb-1">Target User ID (optional)</label>
                      <input
                        value={selectedNode.config?.userId || ''}
                        onChange={(e) => updateNodeConfig('userId', e.target.value)}
                        placeholder="{{userId}} or leave blank for all"
                        className="w-full px-2.5 py-1.5 border rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-gray-700 mb-1">Notification Title</label>
                      <input
                        value={selectedNode.config?.title || ''}
                        onChange={(e) => updateNodeConfig('title', e.target.value)}
                        className="w-full px-2.5 py-1.5 border rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-gray-700 mb-1">Message</label>
                      <textarea
                        rows={3}
                        value={selectedNode.config?.message || ''}
                        onChange={(e) => updateNodeConfig('message', e.target.value)}
                        className="w-full px-2.5 py-1.5 border rounded-lg"
                      />
                    </div>
                  </div>
                )}

                {selectedNode.type === 'delay' && (
                  <div>
                    <label className="block font-semibold text-gray-700 mb-1">Wait Duration (Seconds)</label>
                    <input
                      type="number"
                      min={1}
                      max={60}
                      value={selectedNode.config?.seconds ?? 1}
                      onChange={(e) => updateNodeConfig('seconds', Number(e.target.value))}
                      className="w-full px-2.5 py-1.5 border rounded-lg"
                    />
                  </div>
                )}

                {selectedNode.type === 'set_variable' && (
                  <div className="space-y-2">
                    <div>
                      <label className="block font-semibold text-gray-700 mb-1">Variable Key</label>
                      <input
                        value={selectedNode.config?.key || ''}
                        onChange={(e) => updateNodeConfig('key', e.target.value)}
                        className="w-full px-2.5 py-1.5 border rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-gray-700 mb-1">Value</label>
                      <input
                        value={selectedNode.config?.value || ''}
                        onChange={(e) => updateNodeConfig('value', e.target.value)}
                        className="w-full px-2.5 py-1.5 border rounded-lg"
                      />
                    </div>
                  </div>
                )}

                {selectedTrace && (
                  <div className="p-2.5 rounded-lg bg-slate-900 text-slate-100 font-mono text-[10px] space-y-1">
                    <div className="font-bold text-emerald-400">Last Execution Output ({selectedTrace.ms}ms)</div>
                    <pre className="whitespace-pre-wrap break-all">{JSON.stringify(selectedTrace, null, 2)}</pre>
                  </div>
                )}

                {/* Quick Connect Next Node */}
                <div className="pt-2 border-t space-y-1.5">
                  <div className="font-bold text-gray-700 text-[10px] uppercase">Quick Connect Next Step</div>
                  {selectedNode.type === 'condition' ? (
                    <div className="grid grid-cols-2 gap-1.5">
                      <button
                        type="button"
                        onClick={() => addNodeAt('send_email', undefined, undefined, { sourceId: selectedNode.id, handle: 'true' })}
                        className="px-2 py-1.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 font-semibold cursor-pointer"
                      >
                        + Email on TRUE
                      </button>
                      <button
                        type="button"
                        onClick={() => addNodeAt('send_email', undefined, undefined, { sourceId: selectedNode.id, handle: 'false' })}
                        className="px-2 py-1.5 rounded bg-rose-50 text-rose-700 border border-rose-200 font-semibold cursor-pointer"
                      >
                        + Email on FALSE
                      </button>
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 gap-1.5">
                      <button
                        type="button"
                        onClick={() => addNodeAt('condition', undefined, undefined, { sourceId: selectedNode.id, handle: 'out' })}
                        className="px-2 py-1.5 rounded bg-amber-50 text-amber-800 border border-amber-200 font-semibold cursor-pointer"
                      >
                        + IF Condition
                      </button>
                      <button
                        type="button"
                        onClick={() => addNodeAt('http_request', undefined, undefined, { sourceId: selectedNode.id, handle: 'out' })}
                        className="px-2 py-1.5 rounded bg-orange-50 text-orange-700 border border-orange-200 font-semibold cursor-pointer"
                      >
                        + External API
                      </button>
                    </div>
                  )}
                </div>
              </>
            ) : (
              <div className="text-center text-gray-400 py-12">
                Click any node on the canvas to configure its properties.
              </div>
            )}
          </div>
        </div>
      )}

      {/* Custom Node Builder Modal */}
      {showCustomModal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-gray-200 shadow-xl w-full max-w-md p-5 space-y-3 text-xs">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-base text-gray-900">Create Custom Reusable Node</h3>
              <button type="button" onClick={() => setShowCustomModal(false)} className="p-1 hover:bg-gray-100 rounded cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div>
              <label className="block font-semibold mb-1">Custom Node Name</label>
              <input
                value={newTpl.name}
                onChange={(e) => setNewTpl({ ...newTpl, name: e.target.value })}
                className="w-full px-3 py-2 border rounded-lg"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block font-semibold mb-1">Base Action Type</label>
                <select
                  value={newTpl.type}
                  onChange={(e) => setNewTpl({ ...newTpl, type: e.target.value as NodeType })}
                  className="w-full px-2.5 py-2 border rounded-lg bg-white"
                >
                  <option value="http_request">External API / Webhook</option>
                  <option value="send_email">Send Email</option>
                  <option value="push_notification">Push Notification</option>
                  <option value="transform">Transform / Map</option>
                  <option value="condition">IF / Condition</option>
                </select>
              </div>
              <div>
                <label className="block font-semibold mb-1">Node Badge Color</label>
                <select
                  value={newTpl.color}
                  onChange={(e) => setNewTpl({ ...newTpl, color: e.target.value })}
                  className="w-full px-2.5 py-2 border rounded-lg bg-white"
                >
                  {CUSTOM_COLORS.map((c) => (
                    <option key={c.cls} value={c.cls}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div>
              <label className="block font-semibold mb-1">Default Config (JSON)</label>
              <textarea
                rows={4}
                value={JSON.stringify(newTpl.config, null, 2)}
                onChange={(e) => {
                  try {
                    setNewTpl({ ...newTpl, config: JSON.parse(e.target.value) });
                  } catch {}
                }}
                className="w-full p-2 border rounded-lg font-mono text-[11px]"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowCustomModal(false)}
                className="px-3 py-1.5 rounded-lg border font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={saveCustomTemplate}
                className="px-4 py-1.5 rounded-lg bg-indigo-600 text-white font-bold cursor-pointer"
              >
                Save Custom Node
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Execution History Drawer */}
      {showExecutions && (
        <div className="bg-white border border-gray-200 rounded-xl p-4 text-xs space-y-2 shrink-0">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-sm">Recent Workflow Executions</h3>
            <button type="button" onClick={() => setShowExecutions(false)} className="p-1 hover:bg-gray-100 rounded cursor-pointer">
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2">
            {executions.slice(0, 12).map((ex) => (
              <div key={ex.id} className="p-2.5 rounded-lg border bg-slate-50 space-y-1">
                <div className="flex items-center justify-between font-bold">
                  <span className="truncate">{ex.workflowName}</span>
                  <span className={`flex items-center gap-1 ${ex.status === 'completed' ? 'text-emerald-600' : 'text-rose-600'}`}>
                    {ex.status === 'completed' ? <CheckCircle2 className="w-3.5 h-3.5" /> : <AlertCircle className="w-3.5 h-3.5" />}
                    {ex.status}
                  </span>
                </div>
                <div className="text-[11px] text-gray-500">
                  {ex.isDryRun ? 'Dry Run' : 'Live'} • {ex.durationMs ?? 0}ms • {new Date(ex.startedAt).toLocaleString()}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
