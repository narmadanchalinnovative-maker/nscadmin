'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  Radio,
  Copy,
  Check,
  Eye,
  EyeOff,
  Wifi,
  WifiOff,
  Loader2,
  Link2,
  MonitorPlay,
} from 'lucide-react';
import { toast } from 'sonner';
import { ApiService } from '@/lib/api-service';

interface ObsConfig {
  id: string;
  title: string;
  isLive: boolean;
  status: string;
  streamUrl: string;
  rtmpUrl: string;
  streamKey: string;
  fullRtmpUrl: string;
  hlsUrl: string;
  whipUrl?: string;
  whepUrl: string;
  directWhepUrl?: string;
}

interface ObsStudioPanelProps {
  liveClassId: string;
  onLiveStateChange?: (isLive: boolean) => void;
}

export default function ObsStudioPanel({ liveClassId, onLiveStateChange }: ObsStudioPanelProps) {
  const [config, setConfig] = useState<ObsConfig | null>(null);
  const [loading, setLoading] = useState(true);
  const [obsConnected, setObsConnected] = useState(false);
  const [isLive, setIsLive] = useState(false);
  const [showKey, setShowKey] = useState(false);
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [customStreamUrl, setCustomStreamUrl] = useState('');
  const [previewMode, setPreviewMode] = useState<'hls' | 'webrtc'>('webrtc');
  const [mirrorPreview, setMirrorPreview] = useState(true);

  const previewVideoRef = useRef<HTMLVideoElement | null>(null);
  const whepPcRef = useRef<RTCPeerConnection | null>(null);

  useEffect(() => {
    let mounted = true;
    async function loadConfig() {
      setLoading(true);
      try {
        const res = await ApiService.get(`/admin/live-classes/${liveClassId}/obs-config`);
        if (mounted && res.success && res.data) {
          setConfig(res.data);
          setIsLive(Boolean(res.data.isLive));
          onLiveStateChange?.(Boolean(res.data.isLive));
          if (res.data.streamUrl && res.data.streamUrl !== res.data.hlsUrl) {
            setCustomStreamUrl(res.data.streamUrl);
          }
        }
      } catch {
        toast.error('Failed to load OBS Studio configuration.');
      } finally {
        if (mounted) setLoading(false);
      }
    }
    loadConfig();
    return () => {
      mounted = false;
    };
  }, [liveClassId]);

  // Poll OBS signal status safely without overlapping requests
  useEffect(() => {
    let active = true;
    let inFlight = false;
    let timer: ReturnType<typeof setTimeout> | null = null;

    const checkStatus = async () => {
      if (!active || inFlight) return;
      inFlight = true;
      try {
        const qs = new URLSearchParams({ autoSync: '1' });
        if (customStreamUrl.trim()) qs.set('customStreamUrl', customStreamUrl.trim());
        const res = await ApiService.get(`/admin/live-classes/${liveClassId}/obs-status?${qs.toString()}`);
        if (active && res.success && res.data) {
          const connected = Boolean(res.data.obsConnected);
          const nowLive = Boolean(res.data.isLive);
          setObsConnected((prev) => {
            if (!prev && connected) {
              toast.success('OBS Streaming detected — Class is now LIVE for students!');
            } else if (prev && !connected) {
              toast.info('OBS Streaming stopped — Class marked completed.');
            }
            return connected;
          });
          setIsLive(nowLive);
          onLiveStateChange?.(nowLive);
          timer = setTimeout(checkStatus, connected ? 6000 : 1500);
          return;
        }
      } catch {
        // ignore transient polling errors
      } finally {
        inFlight = false;
      }
      if (active) {
        timer = setTimeout(checkStatus, 4000);
      }
    };

    checkStatus();
    return () => {
      active = false;
      if (timer) clearTimeout(timer);
    };
  }, [liveClassId]);

  // Connect directly to MediaMTX on HTTP (zero Next.js proxy latency); use proxy only on HTTPS
  const isHttps = typeof window !== 'undefined' && window.location.protocol === 'https:';
  const effectiveWhepUrl = isHttps
    ? config?.whepUrl
    : config?.directWhepUrl || `http://201.18.192.154:8889/live_${liveClassId}/whep`;
  const effectiveHlsIframeUrl = isHttps
    ? `/external-hls/live_${liveClassId}`
    : `http://201.18.192.154:8888/live_${liveClassId}/`;

  // Connect WebRTC WHEP preview when OBS signal is detected and previewMode === 'webrtc'
  useEffect(() => {
    if (!obsConnected || previewMode !== 'webrtc' || !effectiveWhepUrl) {
      if (whepPcRef.current) {
        whepPcRef.current.close();
        whepPcRef.current = null;
      }
      if (previewVideoRef.current) {
        previewVideoRef.current.srcObject = null;
      }
      return;
    }

    let cancelled = false;
    let fallbackTimer: ReturnType<typeof setTimeout> | null = null;
    async function startWhepPreview() {
      try {
        const pc = new RTCPeerConnection({
          iceServers: [{ urls: 'stun:stun.l.google.com:19302' }],
        });
        whepPcRef.current = pc;

        fallbackTimer = setTimeout(() => {
          if (!cancelled && pc.connectionState !== 'connected') {
            setPreviewMode('hls');
          }
        }, 2500);

        pc.onconnectionstatechange = () => {
          if (pc.connectionState === 'connected' && fallbackTimer) {
            clearTimeout(fallbackTimer);
            fallbackTimer = null;
          } else if (
            (pc.connectionState === 'failed' || pc.connectionState === 'disconnected' || pc.connectionState === 'closed') &&
            !cancelled
          ) {
            setPreviewMode('hls');
          }
        };

        pc.addTransceiver('video', { direction: 'recvonly' });
        pc.addTransceiver('audio', { direction: 'recvonly' });

        pc.ontrack = (event) => {
          if (previewVideoRef.current && event.streams[0]) {
            previewVideoRef.current.srcObject = event.streams[0];
          }
        };

        const offer = await pc.createOffer();
        await pc.setLocalDescription(offer);

        await new Promise<void>((resolve) => {
          if (pc.iceGatheringState === 'complete') return resolve();
          const onState = () => {
            if (pc.iceGatheringState === 'complete') {
              pc.removeEventListener('icegatheringstatechange', onState);
              resolve();
            }
          };
          pc.addEventListener('icegatheringstatechange', onState);
          setTimeout(() => {
            pc.removeEventListener('icegatheringstatechange', onState);
            resolve();
          }, 1500);
        });

        const resp = await fetch(effectiveWhepUrl!, {
          method: 'POST',
          headers: { 'Content-Type': 'application/sdp' },
          body: pc.localDescription?.sdp,
        });

        if (!resp.ok || cancelled) {
          pc.close();
          if (!cancelled) setPreviewMode('hls');
          return;
        }
        const answerSdp = await resp.text();
        if (cancelled || pc.signalingState === 'closed') return;
        await pc.setRemoteDescription({ type: 'answer', sdp: answerSdp });
      } catch {
        if (!cancelled) setPreviewMode('hls');
      }
    }

    startWhepPreview();
    return () => {
      cancelled = true;
      if (fallbackTimer) clearTimeout(fallbackTimer);
      if (whepPcRef.current) {
        whepPcRef.current.close();
        whepPcRef.current = null;
      }
    };
  }, [obsConnected, previewMode, effectiveWhepUrl]);

  const copyText = (value: string, field: string) => {
    navigator.clipboard.writeText(value);
    setCopiedField(field);
    toast.success(`Copied ${field}`);
    setTimeout(() => setCopiedField(null), 2000);
  };

  if (loading || !config) {
    return (
      <div className="flex-1 bg-white rounded-xl border border-gray-200 flex items-center justify-center p-12">
        <Loader2 className="w-8 h-8 text-blue-600 animate-spin" />
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col gap-4 overflow-y-auto pr-1">
      {/* Preview + Signal Card */}
      <div className="bg-slate-950 rounded-xl overflow-hidden relative aspect-video max-h-[340px] flex items-center justify-center border border-slate-800">
        {obsConnected ? (
          previewMode === 'hls' ? (
            <iframe
              src={effectiveHlsIframeUrl}
              className={`w-full h-full border-0 bg-black ${mirrorPreview ? '-scale-x-100' : ''}`}
              allow="autoplay; fullscreen"
              title="OBS Live Preview"
            />
          ) : (
            <video
              ref={previewVideoRef}
              autoPlay
              playsInline
              muted
              className={`w-full h-full object-contain bg-black ${mirrorPreview ? '-scale-x-100' : ''}`}
            />
          )
        ) : (
          <div className="text-center px-6 py-8">
            <div className="mx-auto mb-3 w-14 h-14 rounded-2xl bg-slate-900 border border-slate-800 flex items-center justify-center text-slate-400">
              <MonitorPlay className="w-7 h-7" />
            </div>
            <p className="text-sm font-semibold text-white">Waiting for OBS Studio Stream...</p>
            <p className="text-xs text-slate-400 mt-1 max-w-md mx-auto">
              Copy the Server URL &amp; Stream Key below into OBS Studio and click &ldquo;Start Streaming&rdquo;. Live preview will appear here automatically.
            </p>
          </div>
        )}

        {/* Top-left Signal Badge */}
        <div className="absolute top-3 left-3 flex items-center gap-2 z-10">
          {obsConnected ? (
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 text-xs font-semibold backdrop-blur">
              <Wifi className="w-3.5 h-3.5" />
              OBS Signal Connected
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/20 border border-amber-500/40 text-amber-300 text-xs font-semibold backdrop-blur">
              <WifiOff className="w-3.5 h-3.5" />
              Waiting for OBS
            </span>
          )}
        </div>

        {/* Top-right Preview Mode & Mirror Switcher */}
        {obsConnected && (
          <div className="absolute top-3 right-3 z-10 flex items-center gap-1 bg-black/70 backdrop-blur p-1 rounded-lg border border-white/10">
            <button
              type="button"
              onClick={() => setMirrorPreview((v) => !v)}
              title="Mirror local preview (outgoing stream to students stays un-mirrored)"
              className={`px-2 py-0.5 rounded text-[11px] font-semibold cursor-pointer ${
                mirrorPreview ? 'bg-indigo-600 text-white' : 'text-slate-300 hover:text-white'
              }`}
            >
              Mirror
            </button>
            <button
              type="button"
              onClick={() => setPreviewMode('hls')}
              className={`px-2 py-0.5 rounded text-[11px] font-semibold cursor-pointer ${
                previewMode === 'hls' ? 'bg-blue-600 text-white' : 'text-slate-300 hover:text-white'
              }`}
            >
              HLS
            </button>
            <button
              type="button"
              onClick={() => setPreviewMode('webrtc')}
              className={`px-2 py-0.5 rounded text-[11px] font-semibold cursor-pointer ${
                previewMode === 'webrtc' ? 'bg-blue-600 text-white' : 'text-slate-300 hover:text-white'
              }`}
            >
              WebRTC
            </button>
          </div>
        )}
      </div>

      {/* OBS Credentials & Controls */}
      <div className="bg-white rounded-xl border border-gray-200 p-5 space-y-4 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-lg bg-indigo-50 text-indigo-600">
              <Radio className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-gray-900">OBS Studio RTMP Configuration</h3>
              <p className="text-xs text-gray-500">Use these details in OBS &rarr; Settings &rarr; Stream &rarr; Service: Custom</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {obsConnected && isLive ? (
              <span className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-bold">
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                Auto-Live (OBS Streaming)
              </span>
            ) : (
              <span className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-amber-50 border border-amber-200 text-amber-700 text-xs font-bold">
                <span className="w-2 h-2 rounded-full bg-amber-500" />
                Auto-Start Ready (Click Start Streaming in OBS)
              </span>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {/* RTMP Server URL */}
          <div className="p-3 rounded-xl bg-gray-50 border border-gray-200">
            <label className="block text-[11px] font-bold text-gray-500 uppercase tracking-wider mb-1">
              OBS Server URL
            </label>
            <div className="flex items-center justify-between gap-2">
              <code className="text-xs font-mono text-gray-900 truncate">{config.rtmpUrl}</code>
              <button
                type="button"
                onClick={() => copyText(config.rtmpUrl, 'Server URL')}
                className="p-1.5 rounded-lg hover:bg-gray-200 text-gray-600 shrink-0 cursor-pointer"
                title="Copy Server URL"
              >
                {copiedField === 'Server URL' ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {/* Stream Key */}
          <div className="p-3 rounded-xl bg-gray-50 border border-gray-200">
            <label className="block text-[11px] font-bold text-gray-500 uppercase tracking-wider mb-1">
              OBS Stream Key
            </label>
            <div className="flex items-center justify-between gap-2">
              <code className="text-xs font-mono text-gray-900 truncate">
                {showKey ? config.streamKey : '••••••••••••••••••••••••'}
              </code>
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => setShowKey(!showKey)}
                  className="p-1.5 rounded-lg hover:bg-gray-200 text-gray-600 cursor-pointer"
                  title={showKey ? 'Hide Stream Key' : 'Show Stream Key'}
                >
                  {showKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
                <button
                  type="button"
                  onClick={() => copyText(config.streamKey, 'Stream Key')}
                  className="p-1.5 rounded-lg hover:bg-gray-200 text-gray-600 cursor-pointer"
                  title="Copy Stream Key"
                >
                  {copiedField === 'Stream Key' ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
                </button>
              </div>
            </div>
          </div>

          {/* OBS WHIP URL (<0.5s Ultra-Low Latency) */}
          <div className="p-3 rounded-xl bg-indigo-50/70 border border-indigo-200 md:col-span-2">
            <label className="block text-[11px] font-bold text-indigo-700 uppercase tracking-wider mb-1">
              OBS WHIP Server URL (Recommended &mdash; &lt;0.5s Ultra-Low Latency, No B-Frames)
            </label>
            <div className="flex items-center justify-between gap-2">
              <code className="text-xs font-mono text-indigo-950 truncate">
                {config.whipUrl || `http://201.18.192.154:8889/live_${liveClassId}/whip`}
              </code>
              <button
                type="button"
                onClick={() =>
                  copyText(
                    config.whipUrl || `http://201.18.192.154:8889/live_${liveClassId}/whip`,
                    'WHIP URL'
                  )
                }
                className="p-1.5 rounded-lg hover:bg-indigo-100 text-indigo-700 shrink-0 cursor-pointer"
                title="Copy WHIP URL"
              >
                {copiedField === 'WHIP URL' ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {/* Student HLS URL */}
          <div className="p-3 rounded-xl bg-gray-50 border border-gray-200">
            <label className="block text-[11px] font-bold text-gray-500 uppercase tracking-wider mb-1">
              Student HLS Playback URL (Auto-assigned)
            </label>
            <div className="flex items-center justify-between gap-2">
              <code className="text-xs font-mono text-gray-700 truncate">{config.hlsUrl}</code>
              <button
                type="button"
                onClick={() => copyText(config.hlsUrl, 'HLS URL')}
                className="p-1.5 rounded-lg hover:bg-gray-200 text-gray-600 shrink-0 cursor-pointer"
                title="Copy HLS URL"
              >
                {copiedField === 'HLS URL' ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {/* Optional Custom Link Override */}
          <div className="p-3 rounded-xl bg-gray-50 border border-gray-200">
            <label className="block text-[11px] font-bold text-gray-500 uppercase tracking-wider mb-1 flex items-center gap-1">
              <Link2 className="w-3 h-3" />
              Custom Stream Link (Optional Override)
            </label>
            <input
              type="url"
              value={customStreamUrl}
              onChange={(e) => setCustomStreamUrl(e.target.value)}
              placeholder="Leave blank to use VPS OBS HLS stream"
              className="w-full px-2.5 py-1 text-xs bg-white border border-gray-200 rounded-lg focus:outline-none focus:border-blue-500"
            />
          </div>
        </div>

        {/* Quick Setup Guide */}
        <div className="p-3.5 rounded-xl bg-blue-50/60 border border-blue-100 text-xs text-blue-900 space-y-1">
          <p className="font-bold">Recommended OBS Settings (Zero-Latency &lt;0.5s):</p>
          <p>1. <strong>Best (WHIP — OBS 30+)</strong>: <strong>Settings &rarr; Stream &rarr; Service: WHIP</strong> &rarr; paste the <strong>OBS WHIP Server URL</strong> above (leave Bearer Token blank).</p>
          <p>2. <strong>Or RTMP</strong>: Service <strong>Custom</strong> &rarr; paste <strong>OBS Server URL</strong> + <strong>Stream Key</strong>, and set <strong>Output &rarr; Keyframe: 1s</strong>, <strong>Profile: baseline</strong> (<strong>Max B-frames: 0</strong>), <strong>Tune: zerolatency</strong>.</p>
          <p>3. <strong>Video</strong>: <code>1280x720</code> @ <code>30 FPS</code>, Bitrate <code>1500–2200 Kbps</code>. Click <strong>Start Streaming</strong> to go live automatically.</p>
        </div>
      </div>
    </div>
  );
}
