'use client';

import React, { useEffect, useRef, useState } from 'react';
import { useParams } from 'next/navigation';
import { io, Socket } from 'socket.io-client';
import { Radio, VolumeX, Layers, Circle, Wifi, WifiOff } from 'lucide-react';
import { toast } from 'sonner';
import { DEFAULT_SCENES, SceneItem } from '@/lib/studio/types';

export default function RemoteDirectorPage() {
  const params = useParams();
  const liveClassId = params.id as string;
  const socketRef = useRef<Socket | null>(null);

  const [connected, setConnected] = useState(false);
  const [scenes] = useState<SceneItem[]>(DEFAULT_SCENES);
  const [programSceneId, setProgramSceneId] = useState<string>(DEFAULT_SCENES[0].id);
  const [isStreaming, setIsStreaming] = useState(false);

  useEffect(() => {
    const socket = io('http://201.18.192.154:3001', { transports: ['websocket', 'polling'] });
    socketRef.current = socket;

    socket.on('connect', () => {
      setConnected(true);
      socket.emit('studio_join', { liveClassId, role: 'remote-operator' });
    });

    socket.on('disconnect', () => setConnected(false));

    socket.on('studio_state_update', (st: any) => {
      if (st?.programSceneId) setProgramSceneId(st.programSceneId);
      if (st?.isStreaming !== undefined) setIsStreaming(Boolean(st.isStreaming));
    });

    return () => {
      socket.disconnect();
    };
  }, [liveClassId]);

  const sendCommand = (command: any, label: string) => {
    socketRef.current?.emit('studio_command', { liveClassId, command });
    toast.success(`Sent: ${label}`);
  };

  return (
    <div className="max-w-lg mx-auto p-4 space-y-4">
      <div className="bg-slate-900 text-white rounded-2xl p-4 flex items-center justify-between">
        <div>
          <h1 className="text-base font-bold flex items-center gap-2">
            <Radio className="w-4 h-4 text-blue-400" />
            <span>Remote Director Console</span>
          </h1>
          <p className="text-xs text-slate-400">Live Class: {liveClassId.slice(0, 8)}...</p>
        </div>
        <div className="flex items-center gap-2">
          <span className={`px-2.5 py-1 rounded-full text-xs font-bold flex items-center gap-1 ${connected ? 'bg-emerald-500/20 text-emerald-300' : 'bg-rose-500/20 text-rose-300'}`}>
            {connected ? <Wifi className="w-3.5 h-3.5" /> : <WifiOff className="w-3.5 h-3.5" />}
            {connected ? 'Synced' : 'Offline'}
          </span>
          {isStreaming && (
            <span className="px-2.5 py-1 rounded-full bg-red-600 text-white text-xs font-bold animate-pulse">
              LIVE
            </span>
          )}
        </div>
      </div>

      <div className="bg-white border border-gray-200 rounded-2xl p-4 space-y-3">
        <h2 className="text-xs font-bold text-gray-600 uppercase flex items-center gap-1.5">
          <Layers className="w-4 h-4 text-blue-600" />
          <span>Remote Scene Switcher</span>
        </h2>
        <div className="grid grid-cols-2 gap-2.5">
          {scenes.map((sc) => (
            <button
              key={sc.id}
              type="button"
              onClick={() => {
                setProgramSceneId(sc.id);
                sendCommand({ action: 'switch_scene', sceneId: sc.id }, `Switch to ${sc.name}`);
              }}
              className={`p-3.5 rounded-xl border text-left transition-all cursor-pointer ${
                sc.id === programSceneId
                  ? 'bg-red-50 border-red-400 text-red-900 font-bold'
                  : 'bg-gray-50 border-gray-200 text-gray-800 hover:bg-gray-100'
              }`}
            >
              <div className="text-[10px] text-gray-500">{sc.layout}</div>
              <div className="text-xs">{sc.name}</div>
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <button
          type="button"
          onClick={() => sendCommand({ action: 'toggle_master_mute' }, 'Toggle Master Mute')}
          className="p-4 rounded-2xl bg-slate-900 text-white font-bold text-xs flex items-center justify-center gap-2 cursor-pointer"
        >
          <VolumeX className="w-4 h-4" />
          <span>Toggle Master Mute</span>
        </button>
        <button
          type="button"
          onClick={() => sendCommand({ action: 'toggle_record' }, 'Toggle Recording')}
          className="p-4 rounded-2xl bg-amber-500 text-slate-950 font-bold text-xs flex items-center justify-center gap-2 cursor-pointer"
        >
          <Circle className="w-4 h-4 fill-current" />
          <span>Toggle Recording</span>
        </button>
      </div>
    </div>
  );
}
