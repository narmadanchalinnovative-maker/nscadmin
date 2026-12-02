'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  Pen,
  Highlighter,
  Eraser,
  Square,
  Minus,
  ArrowRight,
  Type,
  Undo2,
  Redo2,
  Trash2,
  Download,
} from 'lucide-react';

type ToolType = 'pen' | 'highlighter' | 'eraser' | 'line' | 'arrow' | 'rect' | 'text';

interface WhiteboardPanelProps {
  onCanvasReady: (canvas: HTMLCanvasElement | null) => void;
}

const COLORS = ['#0f172a', '#2563eb', '#dc2626', '#16a34a', '#d97706', '#9333ea', '#ffffff'];

export default function WhiteboardPanel({ onCanvasReady }: WhiteboardPanelProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [tool, setTool] = useState<ToolType>('pen');
  const [color, setColor] = useState('#2563eb');
  const [brushSize, setBrushSize] = useState(4);
  const [bgColor, setBgColor] = useState('#ffffff');
  const [pressureEnabled, setPressureEnabled] = useState(true);
  const [palmRejection, setPalmRejection] = useState(true);
  const [activeInputType, setActiveInputType] = useState<'mouse' | 'pen' | 'touch'>('mouse');

  const isDrawingRef = useRef(false);
  const activePointerIdRef = useRef<number | null>(null);
  const penSeenRef = useRef(false);
  const startPosRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const lastPosRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const snapshotRef = useRef<ImageData | null>(null);
  const historyRef = useRef<ImageData[]>([]);
  const redoRef = useRef<ImageData[]>([]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.fillStyle = bgColor;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    historyRef.current = [ctx.getImageData(0, 0, canvas.width, canvas.height)];
    onCanvasReady(canvas);

    return () => {
      onCanvasReady(null);
    };
  }, []);

  const pushHistory = () => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    historyRef.current.push(ctx.getImageData(0, 0, canvas.width, canvas.height));
    if (historyRef.current.length > 30) historyRef.current.shift();
    redoRef.current = [];
  };

  const handleUndo = () => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx || historyRef.current.length <= 1) return;
    const current = historyRef.current.pop()!;
    redoRef.current.push(current);
    const prev = historyRef.current[historyRef.current.length - 1];
    ctx.putImageData(prev, 0, 0);
  };

  const handleRedo = () => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx || redoRef.current.length === 0) return;
    const next = redoRef.current.pop()!;
    historyRef.current.push(next);
    ctx.putImageData(next, 0, 0);
  };

  const handleClear = () => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    ctx.fillStyle = bgColor;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    pushHistory();
  };

  const handleExport = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const a = document.createElement('a');
    a.href = canvas.toDataURL('image/png');
    a.download = `whiteboard-${Date.now()}.png`;
    a.click();
  };

  const getCoords = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((clientX - rect.left) / rect.width) * canvas.width,
      y: ((clientY - rect.top) / rect.height) * canvas.height,
    };
  };

  const getStrokeWidth = (baseTool: ToolType, pressure: number, pointerType: string) => {
    const base = baseTool === 'highlighter' ? brushSize * 3 : baseTool === 'eraser' ? brushSize * 4 : brushSize;
    if (!pressureEnabled || baseTool === 'highlighter') return base;
    if (pointerType === 'pen' || (pressure > 0 && pressure !== 0.5)) {
      const clamped = Math.max(0.15, Math.min(1, pressure || 0.5));
      return Math.max(1.5, base * (0.35 + clamped * 1.45));
    }
    return base;
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!e.isPrimary) return;
    if (e.pointerType === 'pen') penSeenRef.current = true;
    if (palmRejection && e.pointerType === 'touch' && penSeenRef.current) return;

    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;

    const pType = (e.pointerType === 'pen' || e.pointerType === 'touch' ? e.pointerType : 'mouse') as 'mouse' | 'pen' | 'touch';
    setActiveInputType(pType);

    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore if synthetic event
    }
    activePointerIdRef.current = e.pointerId;

    const pos = getCoords(e.clientX, e.clientY);

    if (tool === 'text') {
      const txt = window.prompt('Enter text to place on whiteboard:');
      if (txt) {
        ctx.save();
        ctx.fillStyle = color;
        ctx.font = `bold ${Math.max(20, brushSize * 5)}px Inter, sans-serif`;
        ctx.fillText(txt, pos.x, pos.y);
        ctx.restore();
        pushHistory();
      }
      activePointerIdRef.current = null;
      return;
    }

    isDrawingRef.current = true;
    startPosRef.current = pos;
    lastPosRef.current = pos;
    snapshotRef.current = ctx.getImageData(0, 0, canvas.width, canvas.height);

    // Stylus hardware eraser (button 5 or buttons bitmask 32)
    const effectiveTool: ToolType = e.pointerType === 'pen' && (e.buttons === 32 || e.button === 5) ? 'eraser' : tool;
    if (effectiveTool === 'pen' || effectiveTool === 'highlighter' || effectiveTool === 'eraser') {
      ctx.save();
      ctx.fillStyle = effectiveTool === 'eraser' ? bgColor : color;
      ctx.globalAlpha = effectiveTool === 'highlighter' ? 0.35 : 1;
      const w = getStrokeWidth(effectiveTool, e.pressure, e.pointerType);
      ctx.beginPath();
      ctx.arc(pos.x, pos.y, w / 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current || activePointerIdRef.current !== e.pointerId) return;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;

    const effectiveTool: ToolType = e.pointerType === 'pen' && (e.buttons === 32 || e.button === 5) ? 'eraser' : tool;

    if (effectiveTool === 'pen' || effectiveTool === 'highlighter' || effectiveTool === 'eraser') {
      const coalesced = typeof (e.nativeEvent as any).getCoalescedEvents === 'function'
        ? (e.nativeEvent as any).getCoalescedEvents() as PointerEvent[]
        : [e.nativeEvent];
      const events = coalesced.length > 0 ? coalesced : [e.nativeEvent];

      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.strokeStyle = effectiveTool === 'eraser' ? bgColor : color;
      ctx.globalAlpha = effectiveTool === 'highlighter' ? 0.35 : 1;

      for (const ev of events) {
        const pos = getCoords(ev.clientX, ev.clientY);
        const prev = lastPosRef.current;
        const midX = (prev.x + pos.x) / 2;
        const midY = (prev.y + pos.y) / 2;
        ctx.lineWidth = getStrokeWidth(effectiveTool, ev.pressure ?? e.pressure, e.pointerType);
        ctx.beginPath();
        ctx.moveTo(prev.x, prev.y);
        ctx.quadraticCurveTo(prev.x, prev.y, midX, midY);
        ctx.lineTo(pos.x, pos.y);
        ctx.stroke();
        lastPosRef.current = pos;
      }
      ctx.restore();
      return;
    }

    const pos = getCoords(e.clientX, e.clientY);

    if (snapshotRef.current) {
      ctx.putImageData(snapshotRef.current, 0, 0);
    }

    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = brushSize;
    ctx.lineCap = 'round';
    const sx = startPosRef.current.x;
    const sy = startPosRef.current.y;

    if (tool === 'line') {
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(pos.x, pos.y);
      ctx.stroke();
    } else if (tool === 'rect') {
      ctx.strokeRect(sx, sy, pos.x - sx, pos.y - sy);
    } else if (tool === 'arrow') {
      const headLen = 14 + brushSize;
      const angle = Math.atan2(pos.y - sy, pos.x - sx);
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(pos.x, pos.y);
      ctx.lineTo(pos.x - headLen * Math.cos(angle - Math.PI / 6), pos.y - headLen * Math.sin(angle - Math.PI / 6));
      ctx.moveTo(pos.x, pos.y);
      ctx.lineTo(pos.x - headLen * Math.cos(angle + Math.PI / 6), pos.y - headLen * Math.sin(angle + Math.PI / 6));
      ctx.stroke();
    }
    ctx.restore();
  };

  const handlePointerUp = (e?: React.PointerEvent<HTMLCanvasElement>) => {
    if (e && activePointerIdRef.current !== null && e.pointerId !== activePointerIdRef.current) return;
    if (e) {
      try {
        if (e.currentTarget.hasPointerCapture(e.pointerId)) {
          e.currentTarget.releasePointerCapture(e.pointerId);
        }
      } catch {
        // ignore
      }
    }
    activePointerIdRef.current = null;
    if (!isDrawingRef.current) return;
    isDrawingRef.current = false;
    pushHistory();
  };

  const tools: { id: ToolType; label: string; icon: any }[] = [
    { id: 'pen', label: 'Pen', icon: Pen },
    { id: 'highlighter', label: 'Highlighter', icon: Highlighter },
    { id: 'eraser', label: 'Eraser', icon: Eraser },
    { id: 'line', label: 'Line', icon: Minus },
    { id: 'arrow', label: 'Arrow', icon: ArrowRight },
    { id: 'rect', label: 'Rectangle', icon: Square },
    { id: 'text', label: 'Text', icon: Type },
  ];

  return (
    <div className="bg-white rounded-xl border border-gray-200 p-4 space-y-3">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-gray-100">
        <div className="flex flex-wrap items-center gap-1">
          {tools.map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTool(t.id)}
                title={t.label}
                className={`p-2 rounded-lg text-xs font-semibold flex items-center gap-1 cursor-pointer transition-colors ${
                  tool === t.id ? 'bg-blue-600 text-white' : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                }`}
              >
                <Icon className="w-4 h-4" />
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-1.5">
          {COLORS.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setColor(c)}
              style={{ backgroundColor: c }}
              className={`w-5 h-5 rounded-full border cursor-pointer ${
                color === c ? 'ring-2 ring-blue-500 ring-offset-1' : 'border-gray-300'
              }`}
              title={`Color ${c}`}
            />
          ))}
        </div>

        <div className="flex items-center gap-2">
          <span className="text-xs text-gray-500 font-medium">Size</span>
          <input
            type="range"
            min={2}
            max={16}
            value={brushSize}
            onChange={(e) => setBrushSize(Number(e.target.value))}
            className="w-20"
          />
          <button
            type="button"
            onClick={() => {
              const nextBg = bgColor === '#ffffff' ? '#0f172a' : '#ffffff';
              setBgColor(nextBg);
              const canvas = canvasRef.current;
              const ctx = canvas?.getContext('2d');
              if (canvas && ctx) {
                ctx.fillStyle = nextBg;
                ctx.fillRect(0, 0, canvas.width, canvas.height);
                pushHistory();
              }
            }}
            className="px-2.5 py-1 rounded-lg bg-gray-100 hover:bg-gray-200 text-xs font-semibold text-gray-700 cursor-pointer"
          >
            {bgColor === '#ffffff' ? 'Dark Board' : 'Light Board'}
          </button>
        </div>

        <div className="flex items-center gap-1">
          <button type="button" onClick={handleUndo} className="p-2 rounded-lg bg-gray-100 hover:bg-gray-200 text-gray-700 cursor-pointer" title="Undo">
            <Undo2 className="w-4 h-4" />
          </button>
          <button type="button" onClick={handleRedo} className="p-2 rounded-lg bg-gray-100 hover:bg-gray-200 text-gray-700 cursor-pointer" title="Redo">
            <Redo2 className="w-4 h-4" />
          </button>
          <button type="button" onClick={handleClear} className="p-2 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600 cursor-pointer" title="Clear Canvas">
            <Trash2 className="w-4 h-4" />
          </button>
          <button type="button" onClick={handleExport} className="p-2 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 cursor-pointer" title="Export PNG">
            <Download className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Pen Tablet / Touchpad (USB Wired & Bluetooth) Controls */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] bg-slate-50 border border-slate-200 rounded-lg px-3 py-1.5">
        <div className="flex items-center gap-2">
          <span className="font-bold text-slate-700">Input Device:</span>
          <span className="px-2 py-0.5 rounded bg-blue-100 text-blue-800 font-semibold uppercase">
            {activeInputType === 'pen' ? 'Pen Tablet / Stylus' : activeInputType === 'touch' ? 'Touch / Pad' : 'Mouse / Trackpad'}
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <label className="flex items-center gap-1.5 font-semibold text-slate-700 cursor-pointer">
            <input type="checkbox" checked={pressureEnabled} onChange={(e) => setPressureEnabled(e.target.checked)} />
            <span>Pressure Sensitivity</span>
          </label>
          <label className="flex items-center gap-1.5 font-semibold text-slate-700 cursor-pointer">
            <input type="checkbox" checked={palmRejection} onChange={(e) => setPalmRejection(e.target.checked)} />
            <span>Palm Rejection (Pen Priority)</span>
          </label>
        </div>
      </div>

      {/* Drawing Canvas (1280x720 internal resolution, responsive display) */}
      <div className="border border-gray-200 rounded-xl overflow-hidden bg-white select-none">
        <canvas
          ref={canvasRef}
          width={1280}
          height={720}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          onContextMenu={(e) => e.preventDefault()}
          style={{ touchAction: 'none' }}
          className="w-full aspect-video cursor-crosshair touch-none select-none"
        />
      </div>
    </div>
  );
}
