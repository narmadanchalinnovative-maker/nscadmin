'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Camera,
  Mic,
  MicOff,
  MonitorUp,
  Layers,
  Sparkles,
  Circle,
  Square,
  Pause,
  Play,
  Sliders,
  Presentation,
  PenTool,
  Users,
  Cpu,
  Radio,
  Plus,
  Trash2,
  Copy,
  Download,
  Upload,
  Volume2,
  VolumeX,
  RefreshCw,
  ChevronLeft,
  ChevronRight,
  ArrowRightLeft,
  Lock,
  Unlock,
  Eye,
  EyeOff,
  Check,
  Bot,
  Hand,
  BarChart2,
  Wifi,
  WifiOff,
  Save,
  FolderOpen,
} from 'lucide-react';
import { toast } from 'sonner';
import { io, Socket } from 'socket.io-client';
import { ApiService } from '@/lib/api-service';
import { liveClassService } from '@/lib/services/liveClasses';
import { useAuth } from '@/lib/auth-context';
import { LiveClass } from '@/types';
import {
  AudioChannelConfig,
  CameraSourceConfig,
  DEFAULT_ENCODING,
  DEFAULT_GRAPHICS,
  DEFAULT_SCENES,
  GraphicsOverlayConfig,
  SceneItem,
  SceneLayoutType,
  TransitionType,
  VideoEncodingConfig,
  VideoResolutionPreset,
} from '@/lib/studio/types';
import { StudioAudioEngine } from '@/lib/studio/audio-engine';
import { StudioCompositorEngine } from '@/lib/studio/compositor-engine';
import WhiteboardPanel from './WhiteboardPanel';

type StudioTab =
  | 'production'
  | 'cameras'
  | 'audio'
  | 'scenes'
  | 'screen'
  | 'whiteboard'
  | 'graphics'
  | 'recording'
  | 'classroom'
  | 'ai_agent';

interface ProBrowserStudioProps {
  liveClassId: string;
  session: LiveClass;
  onLiveStateChange?: (isLive: boolean) => void;
  onViewerCountChange?: (count: number) => void;
}

export default function ProBrowserStudio({
  liveClassId,
  session,
  onLiveStateChange,
}: ProBrowserStudioProps) {
  const { adminUser } = useAuth();
  const [activeTab, setActiveTab] = useState<StudioTab>('production');
  const [workspacePreset, setWorkspacePreset] = useState<string>('Director');

  // Core Engines
  const audioEngineRef = useRef<StudioAudioEngine | null>(null);
  const compositorRef = useRef<StudioCompositorEngine | null>(null);
  const previewCompositorRef = useRef<StudioCompositorEngine | null>(null);
  const programVideoRef = useRef<HTMLVideoElement | null>(null);
  const previewVideoRef = useRef<HTMLVideoElement | null>(null);
  const pcRef = useRef<RTCPeerConnection | null>(null);
  const socketRef = useRef<Socket | null>(null);

  // Media Streams & Elements
  const cameraStreamsRef = useRef<Map<string, MediaStream>>(new Map());
  const cameraVideosRef = useRef<Map<string, HTMLVideoElement>>(new Map());
  const micStreamsRef = useRef<Map<string, MediaStream>>(new Map());
  const screenStreamRef = useRef<MediaStream | null>(null);
  const screenVideoRef = useRef<HTMLVideoElement | null>(null);
  const whiteboardCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const slideImgRef = useRef<HTMLImageElement | null>(null);
  const logoImgRef = useRef<HTMLImageElement | null>(null);

  // State: Devices
  const [cameras, setCameras] = useState<CameraSourceConfig[]>([]);
  const [audioChannels, setAudioChannels] = useState<AudioChannelConfig[]>([]);
  const [audioOutputs, setAudioOutputs] = useState<{ deviceId: string; label: string }[]>([]);
  const [selectedAudioOutputId, setSelectedAudioOutputId] = useState<string>('default');
  const [monitorEnabled, setMonitorEnabled] = useState(false);
  const monitorAudioRef = useRef<HTMLAudioElement | null>(null);
  const [externalCamUrl, setExternalCamUrl] = useState('');
  const [externalCamLabel, setExternalCamLabel] = useState('Wi-Fi / IP Camera');
  const [masterVolume, setMasterVolume] = useState(100);
  const [masterMuted, setMasterMuted] = useState(false);
  const [duckMusic, setDuckMusic] = useState(true);
  const [musicUrl, setMusicUrl] = useState<string | null>(null);
  const [musicPlaying, setMusicPlaying] = useState(false);
  const musicAudioRef = useRef<HTMLAudioElement | null>(null);
  const [midiConnected, setMidiConnected] = useState(false);
  const [gamepadConnected, setGamepadConnected] = useState(false);
  const [hidConnected, setHidConnected] = useState(false);
  const [masterMeter, setMasterMeter] = useState({ levelDb: -60, clipping: false });

  // State: Scenes, Transitions, Graphics, Encoding
  const [scenes, setScenes] = useState<SceneItem[]>(DEFAULT_SCENES);
  const [programSceneId, setProgramSceneId] = useState<string>(DEFAULT_SCENES[0].id);
  const [previewSceneId, setPreviewSceneId] = useState<string>(DEFAULT_SCENES[0].id);
  const [studioMode, setStudioMode] = useState(false);
  const [transitionType, setTransitionType] = useState<TransitionType>('fade');
  const [transitionDurationMs, setTransitionDurationMs] = useState(350);
  const prevSceneRef = useRef<SceneItem | null>(null);
  const transitionStartRef = useRef<number>(0);

  const [graphics, setGraphics] = useState<GraphicsOverlayConfig>({
    ...DEFAULT_GRAPHICS,
    teacherName: session.instructor || adminUser?.name || 'Faculty',
    courseTitle: session.title || 'Live Class',
  });
  const [encoding, setEncoding] = useState<VideoEncodingConfig>(DEFAULT_ENCODING);

  // State: Screen Share & Slides
  const [isScreenSharing, setIsScreenSharing] = useState(false);
  const [slides, setSlides] = useState<string[]>([]);
  const [currentSlideIdx, setCurrentSlideIdx] = useState(0);

  // State: Streaming & Diagnostics
  const [isStreaming, setIsStreaming] = useState(false);
  const [streamSeconds, setStreamSeconds] = useState(0);
  const [stats, setStats] = useState({
    bitrateKbps: 0,
    fps: 0,
    resolution: '1280x720',
    packetsSent: 0,
    totalMB: '0.00',
    health: 'Idle',
  });

  // State: Recording
  const recorderRef = useRef<MediaRecorder | null>(null);
  const recordedChunksRef = useRef<Blob[]>([]);
  const [isRecording, setIsRecording] = useState(false);
  const [isRecordingPaused, setIsRecordingPaused] = useState(false);
  const [recordedBlob, setRecordedBlob] = useState<Blob | null>(null);
  const [uploadingRecording, setUploadingRecording] = useState(false);

  // State: Studio Profiles (PostgreSQL)
  const [profiles, setProfiles] = useState<any[]>([]);
  const [profileName, setProfileName] = useState('');

  // State: Classroom Polls & Hand Raise (Socket.IO)
  const [pollQuestion, setPollQuestion] = useState('');
  const [pollOptions, setPollOptions] = useState('Option A, Option B, Option C, Option D');
  const [activePoll, setActivePoll] = useState<any>(null);
  const [raisedHands, setRaisedHands] = useState<{ userId: string; userName: string }[]>([]);

  // State: AI (Web Speech API + Auto Camera/Ducking) & Local Agent
  const [liveCaptionsEnabled, setLiveCaptionsEnabled] = useState(false);
  const [showSubtitlesOnVideo, setShowSubtitlesOnVideo] = useState(true);
  const [autoRecordOnLive, setAutoRecordOnLive] = useState(false);
  const [transcriptLines, setTranscriptLines] = useState<string[]>([]);
  const speechRecRef = useRef<any>(null);
  const [autoCameraSwitch, setAutoCameraSwitch] = useState(false);
  const [agentConnected, setAgentConnected] = useState(false);
  const [agentTelemetry, setAgentTelemetry] = useState<any>(null);
  const [agentEncoders, setAgentEncoders] = useState<string[]>([]);
  const [agentDevices, setAgentDevices] = useState<{ video?: string[]; audio?: string[] }>({});
  const [agentRecording, setAgentRecording] = useState(false);
  const [relayTargets, setRelayTargets] = useState('');
  const [relayActive, setRelayActive] = useState(false);
  const agentWsRef = useRef<WebSocket | null>(null);

  // Refs for compositor loop
  const stateRef = useRef({
    cameras,
    scenes,
    programSceneId,
    previewSceneId,
    transitionType,
    transitionDurationMs,
    graphics,
    encoding,
    isStreaming,
  });
  stateRef.current = {
    cameras,
    scenes,
    programSceneId,
    previewSceneId,
    transitionType,
    transitionDurationMs,
    graphics,
    encoding,
    isStreaming,
  };

  // Load logo image when URL changes
  useEffect(() => {
    if (!graphics.logoUrl) {
      logoImgRef.current = null;
      return;
    }
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.src = graphics.logoUrl;
    logoImgRef.current = img;
  }, [graphics.logoUrl]);

  // Load current slide image
  useEffect(() => {
    const src = slides[currentSlideIdx];
    if (!src) {
      slideImgRef.current = null;
      return;
    }
    const img = new Image();
    img.src = src;
    slideImgRef.current = img;
  }, [slides, currentSlideIdx]);

  // Countdown timer tick
  useEffect(() => {
    if (!graphics.showCountdown || graphics.countdownSeconds <= 0) return;
    const t = setInterval(() => {
      setGraphics((g) => ({ ...g, countdownSeconds: Math.max(0, g.countdownSeconds - 1) }));
    }, 1000);
    return () => clearInterval(t);
  }, [graphics.showCountdown]);

  // Stream session timer
  useEffect(() => {
    if (!isStreaming) {
      setStreamSeconds(0);
      return;
    }
    const t = setInterval(() => setStreamSeconds((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, [isStreaming]);

  // Initialize Engines & Device Discovery
  useEffect(() => {
    const audioEngine = new StudioAudioEngine();
    audioEngineRef.current = audioEngine;

    const compositor = new StudioCompositorEngine();
    compositorRef.current = compositor;

    compositor.start(() => {
      const s = stateRef.current;
      const activeScene = s.scenes.find((sc) => sc.id === s.programSceneId) || s.scenes[0];
      let progress = 1;
      if (prevSceneRef.current && transitionStartRef.current > 0) {
        const elapsed = performance.now() - transitionStartRef.current;
        progress = Math.min(1, elapsed / Math.max(100, s.transitionDurationMs));
        if (progress >= 1) {
          prevSceneRef.current = null;
        }
      }
      return {
        cameras: s.cameras,
        cameraVideos: cameraVideosRef.current,
        screenVideo: screenVideoRef.current,
        whiteboardCanvas: whiteboardCanvasRef.current,
        slideImage: slideImgRef.current,
        logoImage: logoImgRef.current,
        scene: activeScene,
        prevScene: prevSceneRef.current,
        transitionProgress: progress,
        transitionType: s.transitionType,
        graphics: s.graphics,
        encoding: s.encoding,
        isLive: s.isStreaming,
      };
    });

    if (programVideoRef.current) {
      programVideoRef.current.srcObject = compositor.captureVideoStream(30);
    }

    discoverDevices(true);
    loadProfiles();

    const onDeviceChange = () => discoverDevices(false);
    navigator.mediaDevices?.addEventListener('devicechange', onDeviceChange);

    return () => {
      navigator.mediaDevices?.removeEventListener('devicechange', onDeviceChange);
      compositor.stop();
      previewCompositorRef.current?.stop();
      audioEngine.destroy();
      cameraStreamsRef.current.forEach((st) => st.getTracks().forEach((t) => t.stop()));
      micStreamsRef.current.forEach((st) => st.getTracks().forEach((t) => t.stop()));
      screenStreamRef.current?.getTracks().forEach((t) => t.stop());
      pcRef.current?.close();
    };
  }, []);

  // Studio Mode Preview Compositor (runs only when studioMode is enabled)
  useEffect(() => {
    if (!studioMode) {
      previewCompositorRef.current?.stop();
      previewCompositorRef.current = null;
      if (previewVideoRef.current) previewVideoRef.current.srcObject = null;
      return;
    }

    const previewCompositor = new StudioCompositorEngine();
    previewCompositorRef.current = previewCompositor;
    previewCompositor.start(() => {
      const s = stateRef.current;
      const previewScene = s.scenes.find((sc) => sc.id === s.previewSceneId) || s.scenes[0];
      return {
        cameras: s.cameras,
        cameraVideos: cameraVideosRef.current,
        screenVideo: screenVideoRef.current,
        whiteboardCanvas: whiteboardCanvasRef.current,
        slideImage: slideImgRef.current,
        logoImage: logoImgRef.current,
        scene: previewScene,
        prevScene: null,
        transitionProgress: 1,
        transitionType: 'cut',
        graphics: s.graphics,
        encoding: s.encoding,
        isLive: false,
      };
    });

    if (previewVideoRef.current) {
      previewVideoRef.current.srcObject = previewCompositor.captureVideoStream(30);
    }

    return () => {
      previewCompositor.stop();
      previewCompositorRef.current = null;
    };
  }, [studioMode]);

  // USB Foot Pedal / Gamepad Listener (Button 0 = Next Scene, Button 1 = Mute, Button 2 = Record)
  useEffect(() => {
    if (!gamepadConnected) return;
    let lastButtons: boolean[] = [];
    const timer = setInterval(() => {
      const pads = navigator.getGamepads ? navigator.getGamepads() : [];
      const pad = pads[0];
      if (!pad) return;
      pad.buttons.forEach((btn, idx) => {
        if (btn.pressed && !lastButtons[idx]) {
          if (idx === 0) {
            const s = stateRef.current;
            const curIdx = s.scenes.findIndex((sc) => sc.id === s.programSceneId);
            const next = s.scenes[(curIdx + 1) % Math.max(1, s.scenes.length)];
            if (next) switchProgramScene(next.id);
          } else if (idx === 1) {
            setMasterMuted((m) => !m);
          } else if (idx === 2) {
            if (recorderRef.current) stopRecording();
            else startRecording();
          }
        }
        lastButtons[idx] = btn.pressed;
      });
    }, 100);
    return () => clearInterval(timer);
  }, [gamepadConnected]);

  // Meter polling (VU meters & clipping)
  useEffect(() => {
    const timer = setInterval(() => {
      const ae = audioEngineRef.current;
      if (!ae) return;
      setMasterMeter(ae.getMasterMeter());
      setAudioChannels((prev) =>
        prev.map((ch) => {
          const m = ae.getChannelMeter(ch.id);
          return {
            ...ch,
            levelDb: m.levelDb,
            peakDb: Math.max(ch.peakDb - 0.8, m.levelDb),
            clipping: m.clipping,
          };
        })
      );
    }, 100);
    return () => clearInterval(timer);
  }, []);

  // Socket.IO Remote Director & Classroom Events
  useEffect(() => {
    const socket = io('http://201.18.192.154:3001', { transports: ['websocket', 'polling'] });
    socketRef.current = socket;

    socket.on('connect', () => {
      socket.emit('studio_join', { liveClassId, role: 'director' });
      socket.emit('join_live_class', { liveClassId, role: 'faculty', userName: graphics.teacherName });
    });

    socket.on('studio_command_received', (cmd: any) => {
      if (!cmd) return;
      if (cmd.action === 'switch_scene' && cmd.sceneId) {
        switchProgramScene(cmd.sceneId);
      } else if (cmd.action === 'toggle_master_mute') {
        setMasterMuted((m) => !m);
      } else if (cmd.action === 'toggle_record') {
        if (recorderRef.current) stopRecording();
        else startRecording();
      }
    });

    socket.on('live_poll_vote_received', (vote: any) => {
      if (!vote) return;
      setActivePoll((prev: any) => {
        if (!prev || prev.id !== vote.pollId) return prev;
        const idx = Number(vote.optionIndex);
        if (!Array.isArray(prev.options) || idx < 0 || idx >= prev.options.length) return prev;
        const updatedOptions = prev.options.map((o: any, i: number) =>
          i === idx ? { ...o, votes: (o.votes || 0) + 1 } : o
        );
        return { ...prev, options: updatedOptions };
      });
    });

    socket.on('hand_raise_update', (payload: any) => {
      if (!payload?.userId) return;
      setRaisedHands((prev) => {
        if (payload.raised) {
          if (prev.some((h) => h.userId === payload.userId)) return prev;
          return [...prev, { userId: payload.userId, userName: payload.userName || 'Student' }];
        }
        return prev.filter((h) => h.userId !== payload.userId);
      });
    });

    return () => {
      socket.disconnect();
    };
  }, [liveClassId]);

  // Sync master audio
  useEffect(() => {
    audioEngineRef.current?.setMaster(masterVolume, masterMuted);
  }, [masterVolume, masterMuted]);

  // Sync channel audio (with optional automatic music ducking when teacher speaks)
  useEffect(() => {
    audioEngineRef.current?.syncAllChannels(audioChannels, duckMusic);
  }, [audioChannels, duckMusic]);

  // Discover Cameras & Microphones
  const discoverDevices = async (autoEnableFirst: boolean) => {
    try {
      // Prompt permission once if labels are empty
      if (autoEnableFirst) {
        try {
          const temp = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
          temp.getTracks().forEach((t) => t.stop());
        } catch {
          // OBS or no mic might block one of them; continue enumerating
        }
      }

      const devices = await navigator.mediaDevices.enumerateDevices();
      const videoDevs = devices.filter((d) => d.kind === 'videoinput');
      const audioDevs = devices.filter((d) => d.kind === 'audioinput');
      const outputDevs = devices
        .filter((d) => d.kind === 'audiooutput')
        .map((d, idx) => ({ deviceId: d.deviceId, label: d.label || `Speaker / Headphones ${idx + 1}` }));
      setAudioOutputs(outputDevs);

      setCameras((prev) => {
        const hardwareCams: CameraSourceConfig[] = videoDevs.map((d, idx) => {
          const existing = prev.find((p) => p.deviceId === d.deviceId);
          if (existing) return existing;
          return {
            id: `cam-${idx + 1}-${d.deviceId.slice(0, 6)}`,
            deviceId: d.deviceId,
            label: d.label || `Camera ${idx + 1}`,
            enabled: false,
            locked: false,
            visible: true,
            resolution: '720p',
            fps: 30,
            mirror: true,
            flipVertical: false,
            rotation: 0,
            brightness: 100,
            contrast: 100,
            saturation: 100,
            zoom: 1,
            opacity: 100,
            borderRadius: 12,
            borderColor: '#3b82f6',
            borderWidth: 0,
            health: 'idle',
          };
        });
        const externalCams = prev.filter((p) => p.id.startsWith('ext-cam-'));
        const next = [...hardwareCams, ...externalCams];
        if (autoEnableFirst && next.length > 0 && !next.some((c) => c.enabled)) {
          setTimeout(() => toggleCameraEnable(next[0], true), 50);
        }
        return next;
      });

      setAudioChannels((prev) => {
        const nextMics: AudioChannelConfig[] = audioDevs.map((d, idx) => {
          const existing = prev.find((p) => p.deviceId === d.deviceId);
          if (existing) return existing;
          return {
            id: `mic-${idx + 1}-${d.deviceId.slice(0, 6)}`,
            deviceId: d.deviceId,
            label: d.label || `Microphone ${idx + 1}`,
            kind: 'mic',
            enabled: false,
            muted: false,
            solo: false,
            volume: 100,
            gain: 1.0,
            pan: 0,
            delayMs: 0,
            highPassHz: 80,
            lowPassHz: 0,
            compressorEnabled: true,
            noiseSuppression: true,
            echoCancellation: true,
            autoGainControl: true,
            levelDb: -60,
            peakDb: -60,
            clipping: false,
          };
        });
        const nonMics = prev.filter((p) => p.kind !== 'mic');
        if (autoEnableFirst && nextMics.length > 0 && !nextMics.some((m) => m.enabled)) {
          setTimeout(() => toggleAudioEnable(nextMics[0], true), 80);
        }
        return [...nextMics, ...nonMics];
      });
    } catch (err) {
      console.warn('Device discovery warning:', err);
    }
  };

  const toggleCameraEnable = async (cam: CameraSourceConfig, forceEnable?: boolean) => {
    const targetState = forceEnable !== undefined ? forceEnable : !cam.enabled;
    if (!targetState) {
      const existing = cameraStreamsRef.current.get(cam.id);
      existing?.getTracks().forEach((t) => t.stop());
      cameraStreamsRef.current.delete(cam.id);
      cameraVideosRef.current.delete(cam.id);
      setCameras((prev) => prev.map((c) => (c.id === cam.id ? { ...c, enabled: false, health: 'idle' } : c)));
      return;
    }

    try {
      const dims = cam.resolution === '1080p' ? { w: 1920, h: 1080 } : cam.resolution === '480p' ? { w: 854, h: 480 } : { w: 1280, h: 720 };
      const exactId = cam.deviceId && cam.deviceId !== 'default' ? { exact: cam.deviceId } : undefined;
      let st: MediaStream;
      try {
        st = await navigator.mediaDevices.getUserMedia({
          video: {
            deviceId: exactId,
            width: { ideal: dims.w },
            height: { ideal: dims.h },
            frameRate: { ideal: cam.fps },
          },
          audio: false,
        });
      } catch {
        // Fallback for external USB / HDMI capture cards / virtual cameras with strict constraints
        st = await navigator.mediaDevices.getUserMedia({
          video: exactId ? { deviceId: exactId } : true,
          audio: false,
        });
      }
      const vid = document.createElement('video');
      vid.srcObject = st;
      vid.muted = true;
      vid.playsInline = true;
      await vid.play();

      cameraStreamsRef.current.set(cam.id, st);
      cameraVideosRef.current.set(cam.id, vid);
      setCameras((prev) => prev.map((c) => (c.id === cam.id ? { ...c, enabled: true, health: 'active' } : c)));
    } catch (err: any) {
      setCameras((prev) => prev.map((c) => (c.id === cam.id ? { ...c, enabled: false, health: 'busy' } : c)));
      toast.error(`Cannot open "${cam.label}": ${err?.name || 'Device busy'}`);
    }
  };

  const toggleAudioEnable = async (ch: AudioChannelConfig, forceEnable?: boolean) => {
    const targetState = forceEnable !== undefined ? forceEnable : !ch.enabled;
    if (!targetState) {
      micStreamsRef.current.get(ch.id)?.getTracks().forEach((t) => t.stop());
      micStreamsRef.current.delete(ch.id);
      audioEngineRef.current?.detachChannel(ch.id);
      setAudioChannels((prev) => prev.map((c) => (c.id === ch.id ? { ...c, enabled: false } : c)));
      return;
    }

    try {
      const exactId = ch.deviceId && ch.deviceId !== 'default' ? { exact: ch.deviceId } : undefined;
      let st: MediaStream;
      try {
        st = await navigator.mediaDevices.getUserMedia({
          audio: {
            deviceId: exactId,
            noiseSuppression: ch.noiseSuppression,
            echoCancellation: ch.echoCancellation,
            autoGainControl: ch.autoGainControl,
          },
          video: false,
        });
      } catch {
        // Fallback for Bluetooth headsets (HFP/HSP) & external USB audio interfaces
        st = await navigator.mediaDevices.getUserMedia({
          audio: exactId ? { deviceId: exactId } : true,
          video: false,
        });
      }
      micStreamsRef.current.set(ch.id, st);
      audioEngineRef.current?.attachStream(ch.id, st, { ...ch, enabled: true });
      setAudioChannels((prev) => prev.map((c) => (c.id === ch.id ? { ...c, enabled: true } : c)));
    } catch (err: any) {
      toast.error(`Cannot open "${ch.label}": ${err?.name || 'Error'}`);
    }
  };

  const getDeviceBadge = (label: string, id = '') => {
    const l = label.toLowerCase();
    if (id.startsWith('ext-cam-') || l.includes('ip ') || l.includes('rtsp') || l.includes('wi-fi')) return 'IP / Wi-Fi';
    if (l.includes('bluetooth') || l.includes('airpods') || l.includes('buds') || l.includes('hands-free')) return 'Bluetooth';
    if (l.includes('hdmi') || l.includes('capture') || l.includes('cam link') || l.includes('elgato')) return 'HDMI / Capture';
    if (l.includes('obs') || l.includes('virtual') || l.includes('droidcam') || l.includes('iriun')) return 'Virtual / Phone';
    if (l.includes('usb') || l.includes('scarlett') || l.includes('focusrite') || l.includes('logitech') || l.includes('blue')) return 'USB / External';
    if (l.includes('built-in') || l.includes('integrated') || l.includes('internal') || l.includes('facetime')) return 'Built-in';
    return 'External / System';
  };

  const addExternalUrlCamera = async () => {
    const url = externalCamUrl.trim();
    if (!url) {
      toast.error('Enter an IP / HTTP camera stream URL (e.g. http://192.168.x.x:8080/video)');
      return;
    }
    const camId = `ext-cam-${Date.now()}`;
    const label = externalCamLabel.trim() || 'IP / Phone Camera';
    try {
      const vid = document.createElement('video');
      vid.crossOrigin = 'anonymous';
      vid.src = url;
      vid.muted = true;
      vid.playsInline = true;
      vid.autoplay = true;
      await vid.play().catch(() => {
        // If MJPEG stream isn't playable directly in <video>, bridge via <img> -> canvas -> captureStream
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.src = url;
        const c = document.createElement('canvas');
        c.width = 1280;
        c.height = 720;
        const ctx = c.getContext('2d');
        const drawTimer = window.setInterval(() => {
          if (!cameraVideosRef.current.has(camId)) {
            clearInterval(drawTimer);
            return;
          }
          if (ctx && img.complete && img.naturalWidth > 0) {
            ctx.drawImage(img, 0, 0, c.width, c.height);
          }
        }, 33);
        const stream = c.captureStream(30);
        cameraStreamsRef.current.set(camId, stream);
        vid.src = '';
        vid.srcObject = stream;
        return vid.play();
      });

      cameraVideosRef.current.set(camId, vid);
      setCameras((prev) => [
        ...prev,
        {
          id: camId,
          deviceId: url,
          label,
          enabled: true,
          locked: false,
          visible: true,
          resolution: '720p',
          fps: 30,
          mirror: false,
          flipVertical: false,
          rotation: 0,
          brightness: 100,
          contrast: 100,
          saturation: 100,
          zoom: 1,
          opacity: 100,
          borderRadius: 12,
          borderColor: '#3b82f6',
          borderWidth: 0,
          health: 'active',
        },
      ]);
      setExternalCamUrl('');
      toast.success(`Added external camera "${label}"`);
    } catch {
      toast.error('Could not open external camera URL. Check CORS or use OBS/Local Agent.');
    }
  };

  const toggleAudioMonitor = async () => {
    if (monitorEnabled) {
      if (monitorAudioRef.current) {
        monitorAudioRef.current.pause();
        monitorAudioRef.current.srcObject = null;
      }
      setMonitorEnabled(false);
      return;
    }
    const stream = audioEngineRef.current?.getOutputStream();
    if (!stream) {
      toast.error('Audio engine not ready yet.');
      return;
    }
    if (!monitorAudioRef.current) {
      monitorAudioRef.current = new Audio();
    }
    const audioEl = monitorAudioRef.current as any;
    audioEl.srcObject = stream;
    if (selectedAudioOutputId && typeof audioEl.setSinkId === 'function') {
      try {
        await audioEl.setSinkId(selectedAudioOutputId);
      } catch {
        // fallback to default output
      }
    }
    await audioEl.play().catch(() => {});
    setMonitorEnabled(true);
    toast.success('Headphone Audio Monitor ON');
  };

  const handleOutputDeviceChange = async (deviceId: string) => {
    setSelectedAudioOutputId(deviceId);
    const audioEl = monitorAudioRef.current as any;
    if (audioEl && typeof audioEl.setSinkId === 'function') {
      try {
        await audioEl.setSinkId(deviceId);
        toast.success('Switched monitor output device');
      } catch {
        toast.error('Browser blocked switching audio output device.');
      }
    }
  };

  // Scene Switching with Transition
  const switchProgramScene = useCallback(
    (nextId: string) => {
      setScenes((currScenes) => {
        const current = currScenes.find((s) => s.id === stateRef.current.programSceneId) || null;
        if (current && current.id !== nextId) {
          prevSceneRef.current = current;
          transitionStartRef.current = performance.now();
        }
        return currScenes;
      });
      setProgramSceneId(nextId);
      setPreviewSceneId(nextId);
      socketRef.current?.emit('studio_state', {
        liveClassId,
        state: { programSceneId: nextId, isStreaming: stateRef.current.isStreaming },
      });
    },
    [liveClassId]
  );

  // Screen Sharing (with optional system/tab audio)
  const toggleScreenShare = async () => {
    if (isScreenSharing) {
      screenStreamRef.current?.getTracks().forEach((t) => t.stop());
      screenStreamRef.current = null;
      screenVideoRef.current = null;
      audioEngineRef.current?.detachChannel('screen-audio');
      setAudioChannels((prev) => prev.filter((c) => c.id !== 'screen-audio'));
      setIsScreenSharing(false);
      return;
    }

    try {
      const st = await navigator.mediaDevices.getDisplayMedia({ video: { frameRate: 30 }, audio: true });
      const vid = document.createElement('video');
      vid.srcObject = st;
      vid.muted = true;
      vid.playsInline = true;
      await vid.play();

      screenStreamRef.current = st;
      screenVideoRef.current = vid;
      setIsScreenSharing(true);

      if (st.getAudioTracks().length > 0) {
        const screenCh: AudioChannelConfig = {
          id: 'screen-audio',
          deviceId: 'screen',
          label: 'Screen / Tab Audio',
          kind: 'screen',
          enabled: true,
          muted: false,
          solo: false,
          volume: 85,
          gain: 1,
          pan: 0,
          delayMs: 0,
          highPassHz: 0,
          lowPassHz: 0,
          compressorEnabled: false,
          noiseSuppression: false,
          echoCancellation: false,
          autoGainControl: false,
          levelDb: -60,
          peakDb: -60,
          clipping: false,
        };
        audioEngineRef.current?.attachStream('screen-audio', st, screenCh);
        setAudioChannels((prev) => [...prev.filter((c) => c.id !== 'screen-audio'), screenCh]);
      }

      st.getVideoTracks()[0].onended = () => {
        setIsScreenSharing(false);
        screenVideoRef.current = null;
        audioEngineRef.current?.detachChannel('screen-audio');
        setAudioChannels((prev) => prev.filter((c) => c.id !== 'screen-audio'));
      };
    } catch (err: any) {
      if (err?.name !== 'AbortError') {
        toast.error('Screen sharing cancelled or blocked.');
      }
    }
  };

  // Start / Stop Live WebRTC WHIP Stream from Compositor
  const handleStartStream = async () => {
    if (!adminUser || isStreaming) return;
    const compositor = compositorRef.current;
    const audioEngine = audioEngineRef.current;
    if (!compositor || !audioEngine) return;

    try {
      setIsStreaming(true);
      const videoStream = compositor.captureVideoStream(encoding.fps);
      const audioTrack = audioEngine.getOutputTrack();
      const outgoing = new MediaStream();
      videoStream.getVideoTracks().forEach((t) => outgoing.addTrack(t));
      if (audioTrack) outgoing.addTrack(audioTrack);

      const pc = new RTCPeerConnection({ iceServers: [{ urls: 'stun:stun.l.google.com:19302' }] });
      pcRef.current = pc;

      outgoing.getTracks().forEach((track) => {
        const sender = pc.addTrack(track, outgoing);
        if (track.kind === 'video') {
          const p = sender.getParameters();
          if (!p.encodings) p.encodings = [{}];
          p.encodings[0].maxBitrate = encoding.videoBitrateKbps * 1000;
          sender.setParameters(p).catch(() => {});

          try {
            const transceiver = pc.getTransceivers().find((tr) => tr.sender === sender);
            if (transceiver && 'setCodecPreferences' in transceiver) {
              const codecs = RTCRtpSender.getCapabilities('video')?.codecs || [];
              const h264 = codecs.filter((c) => c.mimeType.toLowerCase() === 'video/h264');
              if (h264.length > 0) transceiver.setCodecPreferences([...h264, ...codecs]);
            }
          } catch {}
        }
      });

      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);

      await new Promise<void>((resolve) => {
        if (pc.iceGatheringState === 'complete') return resolve();
        const chk = () => {
          if (pc.iceGatheringState === 'complete') {
            pc.removeEventListener('icegatheringstatechange', chk);
            resolve();
          }
        };
        pc.addEventListener('icegatheringstatechange', chk);
        setTimeout(() => {
          pc.removeEventListener('icegatheringstatechange', chk);
          resolve();
        }, 1800);
      });

      const resp = await fetch(`/external-whip/live_${liveClassId}/whip`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/sdp' },
        body: pc.localDescription?.sdp,
      });

      if (!resp.ok) {
        const msg = await resp.text();
        throw new Error(`Media Server WHIP (${resp.status}): ${msg}`);
      }

      const answerSdp = await resp.text();
      await pc.setRemoteDescription(new RTCSessionDescription({ type: 'answer', sdp: answerSdp }));

      await liveClassService.start(liveClassId, adminUser.uid, 'in-house-stream');
      onLiveStateChange?.(true);
      if (autoRecordOnLive && !isRecording) {
        startRecording();
      }
      toast.success('Pro Studio is LIVE!');
    } catch (e: any) {
      console.warn('Pro Studio start warning:', e?.message || e);
      setIsStreaming(false);
      onLiveStateChange?.(false);
      pcRef.current?.close();
      pcRef.current = null;
      toast.error(e?.message || 'Failed to start stream.');
    }
  };

  const handleStopStream = async () => {
    if (!adminUser) return;
    try {
      await liveClassService.stop(liveClassId, adminUser.uid);
    } catch {}
    pcRef.current?.close();
    pcRef.current = null;
    if (isRecording) {
      stopRecording();
    }
    setIsStreaming(false);
    onLiveStateChange?.(false);
    toast.success('Live stream stopped.');
  };

  // WebRTC Stats Telemetry
  useEffect(() => {
    if (!isStreaming) {
      setStats((s) => ({ ...s, health: 'Idle', bitrateKbps: 0 }));
      return;
    }
    let lastBytes = 0;
    let lastTime = 0;
    const t = setInterval(async () => {
      const pc = pcRef.current;
      if (!pc) return;
      try {
        const reportList = await pc.getStats();
        reportList.forEach((r) => {
          if (r.type === 'outbound-rtp' && r.kind === 'video') {
            const bytes = r.bytesSent || 0;
            const now = r.timestamp;
            if (lastTime > 0 && now > lastTime) {
              const kbps = Math.round(((bytes - lastBytes) * 8) / (now - lastTime));
              setStats({
                bitrateKbps: kbps,
                fps: Math.round(r.framesPerSecond || 0),
                resolution: `${r.frameWidth || 0}x${r.frameHeight || 0}`,
                packetsSent: r.packetsSent || 0,
                totalMB: (bytes / (1024 * 1024)).toFixed(2),
                health: kbps < 150 ? 'Low Bandwidth' : kbps < 500 ? 'Good' : 'Excellent',
              });
            }
            lastBytes = bytes;
            lastTime = now;
          }
        });
      } catch {}
    }, 1500);
    return () => clearInterval(t);
  }, [isStreaming]);

  // Local + Cloud Recording (MediaRecorder)
  const startRecording = () => {
    const compositor = compositorRef.current;
    const audioEngine = audioEngineRef.current;
    if (!compositor || !audioEngine) return;

    const stream = new MediaStream();
    compositor.captureVideoStream(encoding.fps).getVideoTracks().forEach((t) => stream.addTrack(t));
    const audioTrack = audioEngine.getOutputTrack();
    if (audioTrack) stream.addTrack(audioTrack);

    recordedChunksRef.current = [];
    setRecordedBlob(null);
    const mime = MediaRecorder.isTypeSupported('video/webm;codecs=vp9,opus')
      ? 'video/webm;codecs=vp9,opus'
      : 'video/webm';
    const rec = new MediaRecorder(stream, {
      mimeType: mime,
      videoBitsPerSecond: encoding.videoBitrateKbps * 1000,
    });
    rec.ondataavailable = (e) => {
      if (e.data.size > 0) recordedChunksRef.current.push(e.data);
    };
    rec.onstop = () => {
      const blob = new Blob(recordedChunksRef.current, { type: mime });
      setRecordedBlob(blob);
      setIsRecording(false);
      setIsRecordingPaused(false);
      toast.success(`Recording saved (${(blob.size / (1024 * 1024)).toFixed(2)} MB)`);
    };
    rec.start(1000);
    recorderRef.current = rec;
    setIsRecording(true);
    setIsRecordingPaused(false);
  };

  const stopRecording = () => {
    recorderRef.current?.stop();
    recorderRef.current = null;
  };

  const uploadRecordingToCloud = async () => {
    if (!recordedBlob) return;
    setUploadingRecording(true);
    try {
      const fd = new FormData();
      fd.append('recording', recordedBlob, `recording-${liveClassId}.webm`);
      const resp = await fetch(`/external-api/admin/live-classes/${liveClassId}/recording`, {
        method: 'POST',
        headers: ApiService.token ? { Authorization: `Bearer ${ApiService.token}` } : {},
        body: fd,
      });
      const json = await resp.json();
      if (json.success) {
        toast.success('Recording uploaded to VPS & attached to class!');
      } else {
        toast.error(json.message || 'Upload failed.');
      }
    } catch {
      toast.error('Failed to upload recording.');
    } finally {
      setUploadingRecording(false);
    }
  };

  // Studio Profiles API
  const loadProfiles = async () => {
    try {
      const res = await ApiService.get(`/admin/studio/profiles?liveClassId=${liveClassId}`);
      if (res.success && Array.isArray(res.data)) {
        setProfiles(res.data);
      }
    } catch {}
  };

  const saveProfile = async () => {
    if (!profileName.trim()) {
      toast.error('Enter a profile name.');
      return;
    }
    const res = await ApiService.post('/admin/studio/profiles', {
      name: profileName.trim(),
      liveClassId,
      config: { scenes, graphics, encoding, transitionType, transitionDurationMs },
    });
    if (res.success) {
      toast.success('Studio profile saved to PostgreSQL!');
      setProfileName('');
      loadProfiles();
    } else {
      toast.error(res.message || 'Failed to save profile.');
    }
  };

  const applyProfile = (prof: any) => {
    const cfg = prof.config || {};
    if (Array.isArray(cfg.scenes)) setScenes(cfg.scenes);
    if (cfg.graphics) setGraphics(cfg.graphics);
    if (cfg.encoding) setEncoding(cfg.encoding);
    if (cfg.transitionType) setTransitionType(cfg.transitionType);
    if (cfg.transitionDurationMs) setTransitionDurationMs(cfg.transitionDurationMs);
    toast.success(`Loaded profile "${prof.name}"`);
  };

  // Classroom Polls
  const launchPoll = () => {
    if (!pollQuestion.trim()) return;
    const opts = pollOptions.split(',').map((s) => s.trim()).filter(Boolean);
    if (opts.length < 2) {
      toast.error('Provide at least 2 comma-separated options.');
      return;
    }
    const poll = {
      id: `poll-${Date.now()}`,
      question: pollQuestion.trim(),
      options: opts.map((label) => ({ label, votes: 0 })),
    };
    setActivePoll(poll);
    socketRef.current?.emit('live_poll_create', { liveClassId, poll });
    setPollQuestion('');
    toast.success('Live poll sent to students!');
  };

  // AI Live Subtitles (Web Speech API)
  const toggleLiveCaptions = () => {
    if (liveCaptionsEnabled) {
      speechRecRef.current?.stop();
      speechRecRef.current = null;
      setLiveCaptionsEnabled(false);
      return;
    }
    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SR) {
      toast.error('Web Speech API is not supported in this browser (use Chrome/Edge).');
      return;
    }
    const rec = new SR();
    rec.continuous = true;
    rec.interimResults = true;
    rec.lang = 'en-IN';
    rec.onresult = (event: any) => {
      const last = event.results[event.results.length - 1];
      const text = last?.[0]?.transcript?.trim();
      if (text) {
        if (showSubtitlesOnVideo) {
          setGraphics((g) => ({ ...g, subtitleText: text }));
        }
        if (last.isFinal) {
          setTranscriptLines((prev) => [...prev, `[${new Date().toLocaleTimeString()}] ${text}`]);
        }
      }
    };
    rec.start();
    speechRecRef.current = rec;
    setLiveCaptionsEnabled(true);
    toast.success('AI Live Transcription started');
  };

  // Local Production Agent WebSocket
  const connectLocalAgent = () => {
    if (agentWsRef.current) {
      agentWsRef.current.close();
      agentWsRef.current = null;
    }
    try {
      const ws = new WebSocket('ws://127.0.0.1:4799');
      agentWsRef.current = ws;
      ws.onopen = () => {
        setAgentConnected(true);
        toast.success('Connected to Local Production Agent!');
      };
      ws.onmessage = (e) => {
        try {
          const msg = JSON.parse(e.data);
          if (msg.telemetry) setAgentTelemetry(msg.telemetry);
          if (msg.encoders) setAgentEncoders(msg.encoders);
          if (msg.devices) setAgentDevices(msg.devices);
          if (msg.type === 'relay_status') setRelayActive(Boolean(msg.active));
          if (msg.type === 'record_status') {
            setAgentRecording(Boolean(msg.active));
            if (!msg.active && msg.file) toast.success(`Local MP4 saved: ${msg.file}`);
          }
        } catch {}
      };
      ws.onclose = () => setAgentConnected(false);
      ws.onerror = () => {
        setAgentConnected(false);
        toast.error('Local Agent not running on 127.0.0.1:4799. Start studio-agent first.');
      };
    } catch {
      toast.error('Could not connect to Local Agent.');
    }
  };

  // Keyboard Shortcuts (1-9 scenes, Space = Transition, M = Mute, R = Record)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key >= '1' && e.key <= '9') {
        const idx = Number(e.key) - 1;
        if (scenes[idx]) switchProgramScene(scenes[idx].id);
      } else if (e.code === 'Space' && studioMode) {
        e.preventDefault();
        switchProgramScene(previewSceneId);
      } else if (e.key.toLowerCase() === 'm') {
        setMasterMuted((m) => !m);
      } else if (e.key.toLowerCase() === 'r') {
        if (isRecording) stopRecording();
        else startRecording();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [scenes, studioMode, previewSceneId, isRecording, switchProgramScene]);

  const activeScene = useMemo(
    () => scenes.find((s) => s.id === programSceneId) || scenes[0],
    [scenes, programSceneId]
  );

  const navTabs: { id: StudioTab; label: string; icon: any }[] = [
    { id: 'production', label: 'Production', icon: Radio },
    { id: 'cameras', label: 'Cameras', icon: Camera },
    { id: 'audio', label: 'Audio Mixer', icon: Sliders },
    { id: 'scenes', label: 'Scenes', icon: Layers },
    { id: 'screen', label: 'Screen & Slides', icon: Presentation },
    { id: 'whiteboard', label: 'Whiteboard', icon: PenTool },
    { id: 'graphics', label: 'Graphics', icon: Sparkles },
    { id: 'recording', label: 'Record & Quality', icon: Circle },
    { id: 'classroom', label: 'Classroom & Remote', icon: Users },
    { id: 'ai_agent', label: 'AI & Local Agent', icon: Bot },
  ];

  const formatTimer = (sec: number) => {
    const h = Math.floor(sec / 3600);
    const m = Math.floor((sec % 3600) / 60);
    const s = sec % 60;
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  return (
    <div className="flex-1 flex flex-col gap-3 min-h-0">
      {/* Top Studio Transport Bar */}
      <div className="bg-slate-900 text-white rounded-xl p-3 flex flex-wrap items-center justify-between gap-3 shadow-sm">
        <div className="flex items-center gap-3">
          <select
            value={workspacePreset}
            onChange={(e) => {
              const ws = e.target.value;
              setWorkspacePreset(ws);
              const tabMap: Record<string, StudioTab> = {
                Director: 'production',
                'Audio Engineer': 'audio',
                'Camera Operator': 'cameras',
                'Graphics Operator': 'graphics',
                'Streaming Engineer': 'recording',
                Recording: 'recording',
                Teacher: 'whiteboard',
                'Technical Monitor': 'ai_agent',
              };
              if (tabMap[ws]) setActiveTab(tabMap[ws]);
            }}
            className="px-2.5 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-xs font-semibold text-slate-200 outline-none"
            title="Switch Production Workspace"
          >
            <option value="Director">Workspace: Director</option>
            <option value="Audio Engineer">Workspace: Audio Engineer</option>
            <option value="Camera Operator">Workspace: Camera Operator</option>
            <option value="Graphics Operator">Workspace: Graphics Operator</option>
            <option value="Streaming Engineer">Workspace: Streaming Engineer</option>
            <option value="Recording">Workspace: Recording</option>
            <option value="Teacher">Workspace: Teacher</option>
            <option value="Technical Monitor">Workspace: Technical Monitor</option>
          </select>
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-slate-800 text-xs font-mono">
            <span className={`w-2 h-2 rounded-full ${isStreaming ? 'bg-red-500 animate-pulse' : 'bg-slate-500'}`} />
            <span>{isStreaming ? `LIVE ${formatTimer(streamSeconds)}` : 'OFFLINE'}</span>
          </div>
          <div className="text-xs font-mono text-slate-300 hidden sm:flex items-center gap-3">
            <span>{stats.resolution}</span>
            <span>{stats.fps || encoding.fps} FPS</span>
            <span className="text-emerald-400">{stats.bitrateKbps} kbps</span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setMasterMuted((m) => !m)}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer ${
              masterMuted ? 'bg-rose-600 text-white' : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
            }`}
            title="Shortcut: M"
          >
            {masterMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            <span>{masterMuted ? 'Muted' : 'Master'}</span>
          </button>

          <button
            type="button"
            onClick={isRecording ? stopRecording : startRecording}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer ${
              isRecording ? 'bg-amber-500 text-slate-950 animate-pulse' : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
            }`}
            title="Shortcut: R"
          >
            <Circle className="w-3.5 h-3.5 fill-current" />
            <span>{isRecording ? 'Stop Rec' : 'Record'}</span>
          </button>

          {!isStreaming ? (
            <button
              type="button"
              onClick={handleStartStream}
              className="px-4 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer shadow-sm"
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              <span>Go Live</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={handleStopStream}
              className="px-4 py-1.5 rounded-lg bg-red-600 hover:bg-red-500 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer shadow-sm"
            >
              <Square className="w-3.5 h-3.5 fill-current" />
              <span>End Stream</span>
            </button>
          )}
        </div>
      </div>

      {/* Main Studio Body: Left Navigation + Active Workspace */}
      <div className="flex-1 flex flex-col md:flex-row gap-3 min-h-0">
        {/* Left Studio Module Navigation */}
        <div className="md:w-44 bg-white border border-gray-200 rounded-xl p-2 flex md:flex-col gap-1 overflow-x-auto shrink-0">
          {navTabs.map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTab(t.id)}
                className={`flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                  activeTab === t.id
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'text-gray-700 hover:bg-gray-100'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>

        {/* Workspace Content */}
        <div className="flex-1 overflow-y-auto space-y-3 min-w-0">
          {/* Program Output Monitor (or Dual Preview + Program in Studio Mode) */}
          <div className={activeTab === 'production' ? 'block' : 'hidden'}>
            <div className={studioMode ? 'grid grid-cols-1 lg:grid-cols-2 gap-3' : 'block'}>
              {studioMode && (
                <div className="bg-black rounded-xl overflow-hidden relative aspect-video border-2 border-emerald-500 shadow-inner">
                  <video ref={previewVideoRef} autoPlay playsInline muted className="w-full h-full object-contain" />
                  <div className="absolute top-3 left-3 flex items-center gap-2">
                    <span className="px-2.5 py-1 rounded-md bg-emerald-600/90 text-white text-[11px] font-bold">
                      PREVIEW: {scenes.find((s) => s.id === previewSceneId)?.name || 'Preview'}
                    </span>
                  </div>
                </div>
              )}
              <div className={`bg-black rounded-xl overflow-hidden relative aspect-video shadow-inner ${studioMode ? 'border-2 border-red-500' : 'border border-slate-800'}`}>
                <video ref={programVideoRef} autoPlay playsInline muted className="w-full h-full object-contain" />
                <div className="absolute top-3 left-3 flex items-center gap-2">
                  <span className="px-2.5 py-1 rounded-md bg-red-600/85 text-white text-[11px] font-bold">
                    PROGRAM: {activeScene?.name}
                  </span>
                </div>
              </div>
            </div>

            {/* Scene Switcher & Transition Strip */}
            <div className="mt-3 bg-white border border-gray-200 rounded-xl p-3 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold text-gray-700 uppercase">Quick Scene Switcher (Keys 1–9)</span>
                <div className="flex items-center gap-2">
                  <select
                    value={transitionType}
                    onChange={(e) => setTransitionType(e.target.value as TransitionType)}
                    className="px-2.5 py-1 text-xs border border-gray-200 rounded-lg bg-white"
                  >
                    <option value="cut">Cut</option>
                    <option value="fade">Fade</option>
                    <option value="fade-black">Fade to Black</option>
                    <option value="slide-left">Slide Left</option>
                    <option value="slide-up">Slide Up</option>
                    <option value="zoom">Zoom</option>
                    <option value="wipe">Wipe</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => setStudioMode((v) => !v)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-semibold cursor-pointer ${
                      studioMode ? 'bg-indigo-600 text-white' : 'bg-gray-100 text-gray-700'
                    }`}
                  >
                    Studio Mode
                  </button>
                </div>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {scenes.map((sc, idx) => (
                  <button
                    key={sc.id}
                    type="button"
                    onClick={() => (studioMode ? setPreviewSceneId(sc.id) : switchProgramScene(sc.id))}
                    className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                      sc.id === programSceneId
                        ? 'bg-red-50 border-red-400 text-red-900 font-bold'
                        : sc.id === previewSceneId && studioMode
                        ? 'bg-emerald-50 border-emerald-400 text-emerald-900 font-semibold'
                        : 'bg-gray-50 border-gray-200 text-gray-700 hover:bg-gray-100'
                    }`}
                  >
                    <div className="text-[10px] text-gray-500">#{idx + 1} {sc.layout}</div>
                    <div className="text-xs truncate">{sc.name}</div>
                  </button>
                ))}
              </div>
              {studioMode && (
                <button
                  type="button"
                  onClick={() => switchProgramScene(previewSceneId)}
                  className="w-full py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
                >
                  <ArrowRightLeft className="w-4 h-4" />
                  <span>Transition Preview &rarr; Program (Space)</span>
                </button>
              )}
            </div>
          </div>

          {/* CAMERAS TAB */}
          {activeTab === 'cameras' && (
            <div className="bg-white border border-gray-200 rounded-xl p-4 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-bold text-gray-900">Multi-Camera Manager ({cameras.length} detected)</h3>
                  <p className="text-xs text-gray-500">Enable multiple USB/HDMI/Virtual cameras simultaneously</p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => cameras.forEach((c) => !c.enabled && toggleCameraEnable(c, true))}
                    className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold cursor-pointer"
                  >
                    Enable All Cameras
                  </button>
                  <button
                    type="button"
                    onClick={() => discoverDevices(false)}
                    className="px-3 py-1.5 rounded-lg bg-gray-100 hover:bg-gray-200 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>Rescan</span>
                  </button>
                </div>
              </div>
              {/* Add External IP / Wi-Fi Phone / Network Camera */}
              <div className="p-3 rounded-xl bg-blue-50/60 border border-blue-200 flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  value={externalCamLabel}
                  onChange={(e) => setExternalCamLabel(e.target.value)}
                  placeholder="Camera Name (e.g. Phone Wi-Fi Cam)"
                  className="px-2.5 py-1.5 text-xs border border-blue-200 rounded-lg bg-white w-44"
                />
                <input
                  type="text"
                  value={externalCamUrl}
                  onChange={(e) => setExternalCamUrl(e.target.value)}
                  placeholder="http://192.168.1.x:8080/video (IP / MJPEG / MP4)"
                  className="flex-1 min-w-[200px] px-2.5 py-1.5 text-xs border border-blue-200 rounded-lg bg-white"
                />
                <button
                  type="button"
                  onClick={addExternalUrlCamera}
                  className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold cursor-pointer"
                >
                  + Add IP / Phone Cam
                </button>
              </div>
              {cameras.map((cam) => (
                <div key={cam.id} className="p-3.5 rounded-xl border border-gray-200 space-y-3 bg-gray-50/50">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className={`w-2.5 h-2.5 rounded-full ${cam.health === 'active' ? 'bg-emerald-500' : cam.health === 'busy' ? 'bg-rose-500' : 'bg-gray-400'}`} />
                      <input
                        type="text"
                        value={cam.label}
                        onChange={(e) => setCameras((p) => p.map((c) => (c.id === cam.id ? { ...c, label: e.target.value } : c)))}
                        className="text-sm font-bold text-gray-900 bg-transparent border-b border-transparent focus:border-blue-500 outline-none"
                      />
                      <span className="px-2 py-0.5 rounded bg-slate-200 text-slate-700 text-[10px] font-bold">
                        {getDeviceBadge(cam.label, cam.id)}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setCameras((p) => p.map((c) => (c.id === cam.id ? { ...c, visible: !c.visible } : c)))}
                        className="p-1.5 rounded-lg bg-white border border-gray-200 text-gray-600 cursor-pointer"
                        title="Toggle Visibility"
                      >
                        {cam.visible ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleCameraEnable(cam)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                          cam.enabled ? 'bg-emerald-600 text-white' : 'bg-blue-600 text-white'
                        }`}
                      >
                        {cam.enabled ? 'Active (Stop)' : 'Enable Camera'}
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                    <label className="flex items-center gap-1.5">
                      <input type="checkbox" checked={cam.mirror} onChange={(e) => setCameras((p) => p.map((c) => (c.id === cam.id ? { ...c, mirror: e.target.checked } : c)))} />
                      <span>Mirror H</span>
                    </label>
                    <label className="flex items-center gap-1.5">
                      <input type="checkbox" checked={cam.flipVertical} onChange={(e) => setCameras((p) => p.map((c) => (c.id === cam.id ? { ...c, flipVertical: e.target.checked } : c)))} />
                      <span>Flip V</span>
                    </label>
                    <label className="flex items-center gap-1.5">
                      <input type="checkbox" checked={Boolean(cam.chromaKeyEnabled)} onChange={(e) => setCameras((p) => p.map((c) => (c.id === cam.id ? { ...c, chromaKeyEnabled: e.target.checked } : c)))} />
                      <span>Green Screen</span>
                    </label>
                    <select
                      value={cam.rotation}
                      onChange={(e) => setCameras((p) => p.map((c) => (c.id === cam.id ? { ...c, rotation: Number(e.target.value) as any } : c)))}
                      className="px-2 py-1 border border-gray-200 rounded-lg bg-white"
                    >
                      <option value={0}>Rotate 0°</option>
                      <option value={90}>Rotate 90°</option>
                      <option value={180}>Rotate 180°</option>
                      <option value={270}>Rotate 270°</option>
                    </select>
                    <select
                      value={cam.resolution}
                      onChange={(e) => setCameras((p) => p.map((c) => (c.id === cam.id ? { ...c, resolution: e.target.value as VideoResolutionPreset } : c)))}
                      className="px-2 py-1 border border-gray-200 rounded-lg bg-white"
                    >
                      <option value="480p">480p</option>
                      <option value="720p">720p</option>
                      <option value="1080p">1080p</option>
                    </select>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-[11px]">
                    <div>
                      <span>Brightness ({cam.brightness}%)</span>
                      <input type="range" min={50} max={150} value={cam.brightness} onChange={(e) => setCameras((p) => p.map((c) => (c.id === cam.id ? { ...c, brightness: Number(e.target.value) } : c)))} className="w-full" />
                    </div>
                    <div>
                      <span>Contrast ({cam.contrast}%)</span>
                      <input type="range" min={50} max={150} value={cam.contrast} onChange={(e) => setCameras((p) => p.map((c) => (c.id === cam.id ? { ...c, contrast: Number(e.target.value) } : c)))} className="w-full" />
                    </div>
                    <div>
                      <span>Saturation ({cam.saturation}%)</span>
                      <input type="range" min={0} max={200} value={cam.saturation} onChange={(e) => setCameras((p) => p.map((c) => (c.id === cam.id ? { ...c, saturation: Number(e.target.value) } : c)))} className="w-full" />
                    </div>
                    <div>
                      <span>Digital Zoom ({cam.zoom.toFixed(1)}x)</span>
                      <input type="range" min={1} max={3} step={0.1} value={cam.zoom} onChange={(e) => setCameras((p) => p.map((c) => (c.id === cam.id ? { ...c, zoom: Number(e.target.value) } : c)))} className="w-full" />
                    </div>
                    <div>
                      <span>Blur ({cam.blurPx || 0}px)</span>
                      <input type="range" min={0} max={12} step={1} value={cam.blurPx || 0} onChange={(e) => setCameras((p) => p.map((c) => (c.id === cam.id ? { ...c, blurPx: Number(e.target.value) } : c)))} className="w-full" />
                    </div>
                    <div>
                      <span>Crop ({cam.cropPercent || 0}%)</span>
                      <input type="range" min={0} max={35} step={1} value={cam.cropPercent || 0} onChange={(e) => setCameras((p) => p.map((c) => (c.id === cam.id ? { ...c, cropPercent: Number(e.target.value) } : c)))} className="w-full" />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* AUDIO MIXER TAB */}
          {activeTab === 'audio' && (
            <div className="bg-white border border-gray-200 rounded-xl p-4 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-gray-100">
                <div>
                  <h3 className="text-sm font-bold text-gray-900">Real-Time WebAudio Mixer</h3>
                  <p className="text-xs text-gray-500">
                    Master Level: {Math.round(masterMeter.levelDb)} dB {masterMeter.clipping && <span className="text-red-600 font-bold">CLIPPING!</span>}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => audioChannels.filter((c) => c.kind === 'mic' && !c.enabled).forEach((c) => toggleAudioEnable(c, true))}
                    className="px-2.5 py-1 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold cursor-pointer"
                  >
                    Enable All Mics
                  </button>
                  <button
                    type="button"
                    onClick={() => discoverDevices(false)}
                    className="px-2.5 py-1 rounded-lg bg-gray-100 hover:bg-gray-200 text-gray-700 text-xs font-bold cursor-pointer"
                  >
                    Rescan Audio
                  </button>
                  <button
                    type="button"
                    onClick={toggleAudioMonitor}
                    className={`px-2.5 py-1 rounded-lg text-xs font-bold cursor-pointer ${
                      monitorEnabled ? 'bg-emerald-600 text-white' : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                    }`}
                  >
                    {monitorEnabled ? 'Headphone Monitor: ON' : 'Monitor Audio'}
                  </button>
                  {audioOutputs.length > 0 && (
                    <select
                      value={selectedAudioOutputId}
                      onChange={(e) => handleOutputDeviceChange(e.target.value)}
                      className="px-2 py-1 text-xs border border-gray-200 rounded-lg bg-white max-w-[180px]"
                      title="Select Headphones / Bluetooth / Studio Speaker Output"
                    >
                      {audioOutputs.map((out) => (
                        <option key={out.deviceId} value={out.deviceId}>
                          Out: {out.label}
                        </option>
                      ))}
                    </select>
                  )}
                  <label className="flex items-center gap-1.5 text-xs font-semibold">
                    <input type="checkbox" checked={duckMusic} onChange={(e) => setDuckMusic(e.target.checked)} />
                    <span>Auto-Duck Music</span>
                  </label>
                  <label className="px-2.5 py-1 rounded-lg bg-indigo-50 text-indigo-700 text-xs font-bold cursor-pointer">
                    + Background Music
                    <input
                      type="file"
                      accept="audio/*"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        const url = URL.createObjectURL(file);
                        setMusicUrl(url);
                        if (!musicAudioRef.current) {
                          musicAudioRef.current = new Audio(url);
                          musicAudioRef.current.loop = true;
                        } else {
                          musicAudioRef.current.src = url;
                        }
                        const musicCh: AudioChannelConfig = {
                          id: 'bg-music',
                          deviceId: 'music',
                          label: `Music: ${file.name.slice(0, 20)}`,
                          kind: 'music',
                          enabled: true,
                          muted: false,
                          solo: false,
                          volume: 40,
                          gain: 1,
                          pan: 0,
                          delayMs: 0,
                          highPassHz: 0,
                          lowPassHz: 0,
                          compressorEnabled: false,
                          noiseSuppression: false,
                          echoCancellation: false,
                          autoGainControl: false,
                          levelDb: -60,
                          peakDb: -60,
                          clipping: false,
                        };
                        audioEngineRef.current?.attachMediaElement('bg-music', musicAudioRef.current, musicCh);
                        setAudioChannels((prev) => [...prev.filter((c) => c.id !== 'bg-music'), musicCh]);
                        musicAudioRef.current.play().then(() => setMusicPlaying(true)).catch(() => {});
                      }}
                    />
                  </label>
                  {musicUrl && (
                    <button
                      type="button"
                      onClick={() => {
                        if (!musicAudioRef.current) return;
                        if (musicPlaying) {
                          musicAudioRef.current.pause();
                          setMusicPlaying(false);
                        } else {
                          musicAudioRef.current.play().then(() => setMusicPlaying(true)).catch(() => {});
                        }
                      }}
                      className="px-2.5 py-1 rounded-lg bg-slate-900 text-white text-xs font-bold cursor-pointer"
                    >
                      {musicPlaying ? 'Pause Music' : 'Play Music'}
                    </button>
                  )}
                  <span className="text-xs font-semibold">Master ({masterVolume}%)</span>
                  <input type="range" min={0} max={150} value={masterVolume} onChange={(e) => setMasterVolume(Number(e.target.value))} className="w-28" />
                </div>
              </div>

              {audioChannels.map((ch) => {
                const meterPct = Math.max(0, Math.min(100, ((ch.levelDb + 60) / 60) * 100));
                return (
                  <div key={ch.id} className="p-3.5 rounded-xl border border-gray-200 space-y-2.5 bg-gray-50/50">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-gray-900">{ch.label}</span>
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-gray-200 text-gray-700 uppercase">{ch.kind}</span>
                        {ch.clipping && <span className="text-[10px] px-1.5 py-0.5 rounded bg-red-600 text-white font-bold">CLIP</span>}
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setAudioChannels((p) => p.map((c) => (c.id === ch.id ? { ...c, muted: !c.muted } : c)))}
                          className={`px-2.5 py-1 rounded-lg text-xs font-bold cursor-pointer ${ch.muted ? 'bg-red-600 text-white' : 'bg-white border border-gray-200 text-gray-700'}`}
                        >
                          {ch.muted ? 'Muted' : 'Mute'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setAudioChannels((p) => p.map((c) => (c.id === ch.id ? { ...c, solo: !c.solo } : c)))}
                          className={`px-2.5 py-1 rounded-lg text-xs font-bold cursor-pointer ${ch.solo ? 'bg-amber-500 text-slate-950' : 'bg-white border border-gray-200 text-gray-700'}`}
                        >
                          Solo
                        </button>
                        {ch.kind === 'mic' && (
                          <button
                            type="button"
                            onClick={() => toggleAudioEnable(ch)}
                            className={`px-2.5 py-1 rounded-lg text-xs font-bold cursor-pointer ${ch.enabled ? 'bg-emerald-600 text-white' : 'bg-blue-600 text-white'}`}
                          >
                            {ch.enabled ? 'On' : 'Enable'}
                          </button>
                        )}
                      </div>
                    </div>

                    {/* VU Meter */}
                    <div className="w-full h-2 bg-gray-200 rounded-full overflow-hidden">
                      <div
                        style={{ width: `${meterPct}%` }}
                        className={`h-full transition-all duration-75 ${meterPct > 88 ? 'bg-red-500' : meterPct > 65 ? 'bg-amber-400' : 'bg-emerald-500'}`}
                      />
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-[11px]">
                      <div>
                        <span>Volume ({ch.volume}%)</span>
                        <input type="range" min={0} max={150} value={ch.volume} onChange={(e) => setAudioChannels((p) => p.map((c) => (c.id === ch.id ? { ...c, volume: Number(e.target.value) } : c)))} className="w-full" />
                      </div>
                      <div>
                        <span>Pan ({ch.pan.toFixed(1)})</span>
                        <input type="range" min={-1} max={1} step={0.1} value={ch.pan} onChange={(e) => setAudioChannels((p) => p.map((c) => (c.id === ch.id ? { ...c, pan: Number(e.target.value) } : c)))} className="w-full" />
                      </div>
                      <div>
                        <span>High-Pass ({ch.highPassHz} Hz)</span>
                        <input type="range" min={0} max={250} step={10} value={ch.highPassHz} onChange={(e) => setAudioChannels((p) => p.map((c) => (c.id === ch.id ? { ...c, highPassHz: Number(e.target.value) } : c)))} className="w-full" />
                      </div>
                      <div>
                        <span>Sync Delay ({ch.delayMs} ms)</span>
                        <input type="range" min={0} max={400} step={10} value={ch.delayMs} onChange={(e) => setAudioChannels((p) => p.map((c) => (c.id === ch.id ? { ...c, delayMs: Number(e.target.value) } : c)))} className="w-full" />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* SCENES & LAYOUTS TAB */}
          {activeTab === 'scenes' && (
            <div className="bg-white border border-gray-200 rounded-xl p-4 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-gray-900">Scene Manager &amp; Layouts</h3>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const blob = new Blob([JSON.stringify({ scenes, graphics, encoding }, null, 2)], { type: 'application/json' });
                      const a = document.createElement('a');
                      a.href = URL.createObjectURL(blob);
                      a.download = `studio-scenes-${liveClassId}.json`;
                      a.click();
                    }}
                    className="px-2.5 py-1.5 rounded-lg bg-gray-100 hover:bg-gray-200 text-xs font-semibold text-gray-700 cursor-pointer"
                  >
                    Export JSON
                  </button>
                  <label className="px-2.5 py-1.5 rounded-lg bg-gray-100 hover:bg-gray-200 text-xs font-semibold text-gray-700 cursor-pointer">
                    Import JSON
                    <input
                      type="file"
                      accept="application/json"
                      className="hidden"
                      onChange={async (e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        try {
                          const parsed = JSON.parse(await file.text());
                          if (Array.isArray(parsed.scenes)) setScenes(parsed.scenes);
                          if (parsed.graphics) setGraphics(parsed.graphics);
                          if (parsed.encoding) setEncoding(parsed.encoding);
                          toast.success('Imported studio scenes!');
                        } catch {
                          toast.error('Invalid JSON file');
                        }
                      }}
                    />
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                    const newScene: SceneItem = {
                      id: `scene-${Date.now()}`,
                      name: `Scene ${scenes.length + 1}`,
                      layout: 'full-camera',
                      includeScreen: false,
                      includeWhiteboard: false,
                      includeSlides: false,
                      pipPosition: 'bottom-right',
                      pipScale: 0.24,
                      backgroundColor: '#020617',
                      locked: false,
                    };
                    setScenes((p) => [...p, newScene]);
                  }}
                  className="px-3 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-bold flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Scene</span>
                </button>
                </div>
              </div>

              {scenes.map((sc) => (
                <div key={sc.id} className="p-3 rounded-xl border border-gray-200 space-y-2.5 bg-gray-50/50">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <input
                      type="text"
                      value={sc.name}
                      onChange={(e) => setScenes((p) => p.map((s) => (s.id === sc.id ? { ...s, name: e.target.value } : s)))}
                      className="text-sm font-bold bg-transparent border-b border-transparent focus:border-blue-500 outline-none"
                    />
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => switchProgramScene(sc.id)}
                        className={`px-2.5 py-1 rounded-lg text-xs font-bold cursor-pointer ${sc.id === programSceneId ? 'bg-red-600 text-white' : 'bg-white border border-gray-200 text-gray-700'}`}
                      >
                        {sc.id === programSceneId ? 'On Air' : 'Go Live'}
                      </button>
                      {scenes.length > 1 && (
                        <button
                          type="button"
                          onClick={() => setScenes((p) => p.filter((s) => s.id !== sc.id))}
                          className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs">
                    <select
                      value={sc.layout}
                      onChange={(e) => setScenes((p) => p.map((s) => (s.id === sc.id ? { ...s, layout: e.target.value as SceneLayoutType } : s)))}
                      className="px-2.5 py-1.5 border border-gray-200 rounded-lg bg-white"
                    >
                      <option value="full-camera">Full Camera</option>
                      <option value="pip">Picture-in-Picture (2 Cams)</option>
                      <option value="side-by-side">Side-by-Side (2 Cams)</option>
                      <option value="grid">Multi-Camera Grid</option>
                      <option value="camera-screen">Screen + Camera PiP</option>
                      <option value="camera-whiteboard">Whiteboard + Camera PiP</option>
                      <option value="camera-slides">Slides + Camera PiP</option>
                    </select>
                    <select
                      value={sc.pipPosition}
                      onChange={(e) => setScenes((p) => p.map((s) => (s.id === sc.id ? { ...s, pipPosition: e.target.value as any } : s)))}
                      className="px-2.5 py-1.5 border border-gray-200 rounded-lg bg-white"
                    >
                      <option value="bottom-right">PiP: Bottom Right</option>
                      <option value="bottom-left">PiP: Bottom Left</option>
                      <option value="top-right">PiP: Top Right</option>
                      <option value="top-left">PiP: Top Left</option>
                    </select>
                    <div className="flex items-center gap-2">
                      <span>PiP Size</span>
                      <input type="range" min={0.15} max={0.45} step={0.01} value={sc.pipScale} onChange={(e) => setScenes((p) => p.map((s) => (s.id === sc.id ? { ...s, pipScale: Number(e.target.value) } : s)))} className="w-full" />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* SCREEN & SLIDES TAB */}
          {activeTab === 'screen' && (
            <div className="bg-white border border-gray-200 rounded-xl p-4 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-bold text-gray-900">Screen Sharing & Presentation Slides</h3>
                  <p className="text-xs text-gray-500">Switch to &ldquo;Screen + Camera PiP&rdquo; or &ldquo;Slides + Camera&rdquo; scene to show live</p>
                </div>
                <button
                  type="button"
                  onClick={toggleScreenShare}
                  className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 cursor-pointer ${
                    isScreenSharing ? 'bg-red-600 text-white' : 'bg-blue-600 text-white'
                  }`}
                >
                  <MonitorUp className="w-4 h-4" />
                  <span>{isScreenSharing ? 'Stop Screen Share' : 'Share Screen / Window / Tab'}</span>
                </button>
              </div>

              <div className="pt-3 border-t border-gray-100 space-y-3">
                <label className="block text-xs font-bold text-gray-700">Upload Slide Images (PNG / JPG — Multi-select)</label>
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  onChange={(e) => {
                    const files = Array.from(e.target.files || []);
                    const urls = files.map((f) => URL.createObjectURL(f));
                    setSlides((p) => [...p, ...urls]);
                  }}
                  className="text-xs"
                />
                {slides.length > 0 && (
                  <div className="flex items-center gap-3">
                    <button type="button" onClick={() => setCurrentSlideIdx((i) => Math.max(0, i - 1))} className="px-3 py-1.5 rounded-lg bg-gray-100 text-xs font-bold cursor-pointer">
                      <ChevronLeft className="w-4 h-4 inline" /> Prev
                    </button>
                    <span className="text-xs font-semibold">Slide {currentSlideIdx + 1} / {slides.length}</span>
                    <button type="button" onClick={() => setCurrentSlideIdx((i) => Math.min(slides.length - 1, i + 1))} className="px-3 py-1.5 rounded-lg bg-gray-100 text-xs font-bold cursor-pointer">
                      Next <ChevronRight className="w-4 h-4 inline" />
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* WHITEBOARD TAB */}
          <div className={activeTab === 'whiteboard' ? 'block' : 'hidden'}>
            <WhiteboardPanel
              onCanvasReady={(c) => {
                whiteboardCanvasRef.current = c;
              }}
            />
          </div>

          {/* GRAPHICS & BRANDING TAB */}
          {activeTab === 'graphics' && (
            <div className="bg-white border border-gray-200 rounded-xl p-4 space-y-4">
              <h3 className="text-sm font-bold text-gray-900">Broadcast Graphics & Overlays</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <label className="flex items-center gap-2 font-semibold">
                  <input type="checkbox" checked={graphics.showLowerThird} onChange={(e) => setGraphics({ ...graphics, showLowerThird: e.target.checked })} />
                  <span>Show Lower Third Banner</span>
                </label>
                <label className="flex items-center gap-2 font-semibold">
                  <input type="checkbox" checked={graphics.showTicker} onChange={(e) => setGraphics({ ...graphics, showTicker: e.target.checked })} />
                  <span>Show Scrolling News Ticker</span>
                </label>
                <label className="flex items-center gap-2 font-semibold">
                  <input type="checkbox" checked={graphics.showLiveBadge} onChange={(e) => setGraphics({ ...graphics, showLiveBadge: e.target.checked })} />
                  <span>Show LIVE Badge</span>
                </label>
                <label className="flex items-center gap-2 font-semibold">
                  <input type="checkbox" checked={graphics.showClock} onChange={(e) => setGraphics({ ...graphics, showClock: e.target.checked })} />
                  <span>Show Live Clock</span>
                </label>
                <label className="flex items-center gap-2 font-semibold">
                  <input type="checkbox" checked={graphics.showLogo} onChange={(e) => setGraphics({ ...graphics, showLogo: e.target.checked })} />
                  <span>Show Watermark Logo</span>
                </label>
                <label className="flex items-center gap-2 font-semibold">
                  <input type="checkbox" checked={graphics.showCountdown} onChange={(e) => setGraphics({ ...graphics, showCountdown: e.target.checked })} />
                  <span>Show Countdown Timer</span>
                </label>
                <label className="flex items-center gap-2 font-semibold">
                  <input type="checkbox" checked={Boolean(graphics.showSafeAreaGuides)} onChange={(e) => setGraphics({ ...graphics, showSafeAreaGuides: e.target.checked })} />
                  <span>Show Broadcast Safe-Area Guides</span>
                </label>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <input type="text" placeholder="Teacher Name" value={graphics.teacherName} onChange={(e) => setGraphics({ ...graphics, teacherName: e.target.value })} className="px-3 py-2 border border-gray-200 rounded-lg" />
                <input type="text" placeholder="Designation" value={graphics.teacherDesignation} onChange={(e) => setGraphics({ ...graphics, teacherDesignation: e.target.value })} className="px-3 py-2 border border-gray-200 rounded-lg" />
                <input type="text" placeholder="Course Title" value={graphics.courseTitle} onChange={(e) => setGraphics({ ...graphics, courseTitle: e.target.value })} className="px-3 py-2 border border-gray-200 rounded-lg" />
                <input type="text" placeholder="Logo Image URL" value={graphics.logoUrl} onChange={(e) => setGraphics({ ...graphics, logoUrl: e.target.value })} className="px-3 py-2 border border-gray-200 rounded-lg" />
                <input type="text" placeholder="Scrolling Ticker Text" value={graphics.tickerText} onChange={(e) => setGraphics({ ...graphics, tickerText: e.target.value })} className="sm:col-span-2 px-3 py-2 border border-gray-200 rounded-lg" />
              </div>
            </div>
          )}

          {/* RECORDING, QUALITY & PROFILES TAB */}
          {activeTab === 'recording' && (
            <div className="bg-white border border-gray-200 rounded-xl p-4 space-y-4">
              <h3 className="text-sm font-bold text-gray-900">Video Quality, Recording & Studio Profiles</h3>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                <div>
                  <label className="block font-semibold mb-1">Resolution</label>
                  <select value={encoding.resolution} onChange={(e) => setEncoding({ ...encoding, resolution: e.target.value as VideoResolutionPreset })} className="w-full px-2.5 py-2 border border-gray-200 rounded-lg">
                    <option value="360p">360p</option>
                    <option value="480p">480p</option>
                    <option value="720p">720p (HD)</option>
                    <option value="1080p">1080p (Full HD)</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold mb-1">FPS</label>
                  <select value={encoding.fps} onChange={(e) => setEncoding({ ...encoding, fps: Number(e.target.value) as any })} className="w-full px-2.5 py-2 border border-gray-200 rounded-lg">
                    <option value={15}>15 FPS</option>
                    <option value={24}>24 FPS</option>
                    <option value={30}>30 FPS</option>
                    <option value={60}>60 FPS</option>
                  </select>
                </div>
                <div className="col-span-2">
                  <label className="block font-semibold mb-1">Video Bitrate ({encoding.videoBitrateKbps} kbps)</label>
                  <input type="range" min={400} max={4500} step={100} value={encoding.videoBitrateKbps} onChange={(e) => setEncoding({ ...encoding, videoBitrateKbps: Number(e.target.value) })} className="w-full mt-2" />
                </div>
              </div>

              {recordedBlob && (
                <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold text-emerald-900">
                    Recording Ready ({(recordedBlob.size / (1024 * 1024)).toFixed(2)} MB)
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        const a = document.createElement('a');
                        a.href = URL.createObjectURL(recordedBlob);
                        a.download = `class-recording-${Date.now()}.webm`;
                        a.click();
                      }}
                      className="px-3 py-1.5 rounded-lg bg-white border border-emerald-300 text-emerald-800 text-xs font-bold flex items-center gap-1 cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Download WebM</span>
                    </button>
                    <button
                      type="button"
                      disabled={uploadingRecording}
                      onClick={uploadRecordingToCloud}
                      className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-bold flex items-center gap-1 cursor-pointer disabled:opacity-60"
                    >
                      <Upload className="w-3.5 h-3.5" />
                      <span>{uploadingRecording ? 'Uploading...' : 'Save to VPS Cloud'}</span>
                    </button>
                  </div>
                </div>
              )}

              {/* PostgreSQL Studio Profiles */}
              <div className="pt-3 border-t border-gray-100 space-y-2.5">
                <h4 className="text-xs font-bold text-gray-800 uppercase">Saved Studio Profiles (PostgreSQL)</h4>
                <div className="flex gap-2">
                  <input
                    type="text"
                    placeholder="Profile name (e.g. Physics SmartBoard)"
                    value={profileName}
                    onChange={(e) => setProfileName(e.target.value)}
                    className="flex-1 px-3 py-2 text-xs border border-gray-200 rounded-lg"
                  />
                  <button type="button" onClick={saveProfile} className="px-3 py-2 rounded-lg bg-blue-600 text-white text-xs font-bold flex items-center gap-1 cursor-pointer">
                    <Save className="w-3.5 h-3.5" />
                    <span>Save Profile</span>
                  </button>
                </div>
                <div className="flex flex-wrap gap-2">
                  {profiles.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => applyProfile(p)}
                      className="px-3 py-1.5 rounded-lg bg-gray-100 hover:bg-blue-50 text-xs font-semibold text-gray-800 flex items-center gap-1.5 cursor-pointer"
                    >
                      <FolderOpen className="w-3.5 h-3.5 text-blue-600" />
                      <span>{p.name}</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* CLASSROOM POLLS & REMOTE DIRECTOR TAB */}
          {activeTab === 'classroom' && (
            <div className="bg-white border border-gray-200 rounded-xl p-4 space-y-4">
              <div className="space-y-2.5">
                <h3 className="text-sm font-bold text-gray-900 flex items-center gap-2">
                  <BarChart2 className="w-4 h-4 text-blue-600" />
                  <span>Live Classroom Polls</span>
                </h3>
                <input type="text" placeholder="Poll question..." value={pollQuestion} onChange={(e) => setPollQuestion(e.target.value)} className="w-full px-3 py-2 text-xs border border-gray-200 rounded-lg" />
                <input type="text" placeholder="Options (comma-separated)" value={pollOptions} onChange={(e) => setPollOptions(e.target.value)} className="w-full px-3 py-2 text-xs border border-gray-200 rounded-lg" />
                <button type="button" onClick={launchPoll} className="px-4 py-2 rounded-lg bg-blue-600 text-white text-xs font-bold cursor-pointer">
                  Launch Live Poll
                </button>
                {activePoll && (
                  <div className="p-3 rounded-lg bg-blue-50 border border-blue-200 text-xs space-y-1.5">
                    <p className="font-bold text-blue-900">Active Poll: {activePoll.question}</p>
                    <div className="flex flex-wrap gap-2">
                      {activePoll.options?.map((o: any, i: number) => (
                        <span key={i} className="px-2 py-0.5 rounded bg-white border border-blue-200 text-blue-800 font-semibold">
                          {o.label}: {o.votes || 0} votes
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                <div className="pt-2 flex flex-wrap items-center justify-between gap-2 border-t border-gray-100">
                  <span className="text-xs text-gray-600">Open Remote Director on mobile or second laptop:</span>
                  <button
                    type="button"
                    onClick={() => {
                      const url = `${window.location.origin}/admin/live-classes/${liveClassId}/remote`;
                      navigator.clipboard.writeText(url);
                      toast.success('Copied Remote Director URL!');
                    }}
                    className="px-3 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    <span>Copy Remote Director Link</span>
                  </button>
                </div>
              </div>

              <div className="pt-3 border-t border-gray-100 space-y-2">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-bold text-gray-800 flex items-center gap-1.5">
                    <Hand className="w-4 h-4 text-amber-500" />
                    <span>Hand-Raise Queue ({raisedHands.length})</span>
                  </h4>
                  <button
                    type="button"
                    onClick={() => {
                      socketRef.current?.emit('classroom_mute_all', { liveClassId });
                      toast.success('Mute-all command sent to classroom');
                    }}
                    className="px-2.5 py-1 rounded-lg bg-rose-50 text-rose-700 text-xs font-bold cursor-pointer"
                  >
                    Mute All Students
                  </button>
                </div>
                {raisedHands.length === 0 ? (
                  <p className="text-xs text-gray-500">No raised hands right now.</p>
                ) : (
                  raisedHands.map((h) => (
                    <div key={h.userId} className="flex items-center justify-between p-2 rounded-lg bg-amber-50 text-xs">
                      <span className="font-semibold">{h.userName}</span>
                      <button type="button" onClick={() => setRaisedHands((p) => p.filter((x) => x.userId !== h.userId))} className="text-gray-500 hover:text-gray-900">
                        Dismiss
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {/* AI & LOCAL AGENT TAB */}
          {activeTab === 'ai_agent' && (
            <div className="bg-white border border-gray-200 rounded-xl p-4 space-y-4">
              {/* AI Live Transcription */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-sm font-bold text-gray-900">AI Live Transcription & Class Notes</h3>
                    <p className="text-xs text-gray-500">Real-time speech-to-text transcript using Web Speech API</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={toggleLiveCaptions}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                        liveCaptionsEnabled ? 'bg-red-600 text-white' : 'bg-blue-600 text-white'
                      }`}
                    >
                      {liveCaptionsEnabled ? 'Stop Transcription' : 'Start AI Transcription'}
                    </button>
                    {transcriptLines.length > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          const blob = new Blob([transcriptLines.join('\n')], { type: 'text/plain' });
                          const a = document.createElement('a');
                          a.href = URL.createObjectURL(blob);
                          a.download = `class-notes-${liveClassId}.txt`;
                          a.click();
                        }}
                        className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-bold flex items-center gap-1 cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>Download Notes</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        if (!(navigator as any).requestMIDIAccess) {
                          toast.error('Web MIDI API not supported in this browser.');
                          return;
                        }
                        (navigator as any).requestMIDIAccess().then((midi: any) => {
                          setMidiConnected(true);
                          toast.success(`MIDI Connected (${midi.inputs.size} inputs)`);
                          midi.inputs.forEach((input: any) => {
                            input.onmidimessage = (msg: any) => {
                              const [status, data1, data2] = msg.data || [];
                              if ((status & 0xf0) === 0x90 && data2 > 0) {
                                const idx = data1 % Math.max(1, scenes.length);
                                if (scenes[idx]) switchProgramScene(scenes[idx].id);
                              } else if ((status & 0xf0) === 0xb0) {
                                setMasterVolume(Math.round((data2 / 127) * 150));
                              }
                            };
                          });
                        }).catch(() => toast.error('MIDI permission denied.'));
                      }}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                        midiConnected ? 'bg-indigo-600 text-white' : 'bg-gray-100 text-gray-800 hover:bg-gray-200'
                      }`}
                    >
                      {midiConnected ? 'MIDI Connected' : 'Connect MIDI Controller'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (!(navigator as any).hid) {
                          toast.error('WebHID not supported in this browser (use Chrome/Edge).');
                          return;
                        }
                        (navigator as any).hid
                          .requestDevice({ filters: [] })
                          .then((devs: any[]) => {
                            if (devs && devs.length > 0) {
                              setHidConnected(true);
                              toast.success(`Paired HID Device: ${devs[0].productName || 'Stream Deck / Macro Pad'}`);
                            }
                          })
                          .catch(() => toast.error('HID pairing cancelled.'));
                      }}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                        hidConnected ? 'bg-indigo-600 text-white' : 'bg-gray-100 text-gray-800 hover:bg-gray-200'
                      }`}
                    >
                      {hidConnected ? 'HID Macro Pad Paired' : 'Pair Stream Deck / WebHID'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const pads = navigator.getGamepads ? Array.from(navigator.getGamepads()).filter(Boolean) : [];
                        setGamepadConnected(true);
                        toast.success(
                          pads.length > 0
                            ? `Foot Pedal / Gamepad Active (${pads[0]?.id?.slice(0, 24)})`
                            : 'Foot Pedal / Gamepad listener ready — press any pedal/button!'
                        );
                      }}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                        gamepadConnected ? 'bg-indigo-600 text-white' : 'bg-gray-100 text-gray-800 hover:bg-gray-200'
                      }`}
                    >
                      {gamepadConnected ? 'Foot Pedal / Gamepad ON' : 'Connect Foot Pedal / Gamepad'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setGraphics((g) => ({ ...g, showLowerThird: true, showLiveBadge: true }));
                        if (scenes[0]) switchProgramScene(scenes[0].id);
                        if (!isStreaming) handleStartStream();
                        toast.success('Executed "Start Class Macro"');
                      }}
                      className="px-3 py-1.5 rounded-lg bg-amber-500 text-slate-950 text-xs font-bold cursor-pointer"
                    >
                      Run Start-Class Macro
                    </button>
                  </div>
                </div>
                <div className="flex flex-wrap gap-4 text-xs">
                  <label className="flex items-center gap-1.5 font-semibold">
                    <input
                      type="checkbox"
                      checked={showSubtitlesOnVideo}
                      onChange={(e) => {
                        setShowSubtitlesOnVideo(e.target.checked);
                        if (!e.target.checked) setGraphics((g) => ({ ...g, subtitleText: '' }));
                      }}
                    />
                    <span>Show Live Subtitles on Video</span>
                  </label>
                  <label className="flex items-center gap-1.5 font-semibold">
                    <input
                      type="checkbox"
                      checked={autoRecordOnLive}
                      onChange={(e) => setAutoRecordOnLive(e.target.checked)}
                    />
                    <span>Auto-Record when Going Live</span>
                  </label>
                </div>
                {transcriptLines.length > 0 && (
                  <div className="p-3 rounded-xl bg-slate-50 border border-gray-200 max-h-36 overflow-y-auto text-xs space-y-1 font-mono">
                    {transcriptLines.map((line, i) => (
                      <div key={i}>{line}</div>
                    ))}
                  </div>
                )}
              </div>

              {/* Local Production Agent */}
              <div className="pt-3 border-t border-gray-100 space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-sm font-bold text-gray-900 flex items-center gap-2">
                      <Cpu className="w-4 h-4 text-indigo-600" />
                      <span>Local Production Agent (ws://127.0.0.1:4799)</span>
                    </h3>
                    <p className="text-xs text-gray-500">Hardware encoders, system CPU/RAM & multi-destination RTMP relay</p>
                  </div>
                  <button
                    type="button"
                    onClick={connectLocalAgent}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer ${
                      agentConnected ? 'bg-emerald-600 text-white' : 'bg-slate-900 text-white'
                    }`}
                  >
                    {agentConnected ? <Wifi className="w-3.5 h-3.5" /> : <WifiOff className="w-3.5 h-3.5" />}
                    <span>{agentConnected ? 'Agent Connected' : 'Connect Local Agent'}</span>
                  </button>
                </div>

                {agentConnected && agentTelemetry && (
                  <div className="p-3 rounded-xl bg-slate-900 text-slate-100 text-xs space-y-2">
                    <div className="flex flex-wrap gap-4 font-mono">
                      <span>OS: {agentTelemetry.platform} ({agentTelemetry.arch})</span>
                      <span>CPU: {agentTelemetry.cpuLoadPercent}% ({agentTelemetry.cpuCores} cores)</span>
                      {agentTelemetry.cpuTempC !== null && agentTelemetry.cpuTempC !== undefined && (
                        <span>Temp: {agentTelemetry.cpuTempC}°C</span>
                      )}
                      <span>RAM: {agentTelemetry.ramUsedMB}/{agentTelemetry.ramTotalMB} MB ({agentTelemetry.ramPercent}%)</span>
                    </div>
                    <div className="text-slate-300">
                      FFmpeg Encoders: <code className="text-emerald-400">{agentEncoders.join(', ')}</code>
                    </div>
                    {(agentDevices.video?.length || agentDevices.audio?.length) ? (
                      <div className="text-slate-300">
                        Native Devices: <code>{agentDevices.video?.length || 0} video</code>, <code>{agentDevices.audio?.length || 0} audio</code>
                      </div>
                    ) : null}
                    <div className="flex items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => {
                          if (agentRecording) {
                            agentWsRef.current?.send(JSON.stringify({ type: 'stop_local_record' }));
                          } else {
                            agentWsRef.current?.send(
                              JSON.stringify({
                                type: 'start_local_record',
                                sourceUrl: `rtsp://201.18.192.154:8554/live_${liveClassId}`,
                              })
                            );
                          }
                        }}
                        className={`px-3 py-1.5 rounded font-bold text-xs cursor-pointer ${
                          agentRecording ? 'bg-red-600 text-white' : 'bg-emerald-600 text-white'
                        }`}
                      >
                        {agentRecording ? 'Stop Local MP4 Rec' : 'Record Local MP4 (FFmpeg)'}
                      </button>
                    </div>
                    <div className="flex gap-2 pt-1">
                      <input
                        type="text"
                        placeholder="Multi-RTMP targets (comma-separated rtmp://...)"
                        value={relayTargets}
                        onChange={(e) => setRelayTargets(e.target.value)}
                        className="flex-1 px-2.5 py-1.5 rounded bg-slate-800 border border-slate-700 text-white text-xs"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          if (relayActive) {
                            agentWsRef.current?.send(JSON.stringify({ type: 'stop_relay' }));
                          } else {
                            const targets = relayTargets.split(',').map((s) => s.trim()).filter(Boolean);
                            agentWsRef.current?.send(
                              JSON.stringify({
                                type: 'start_relay',
                                sourceUrl: `rtsp://201.18.192.154:8554/live_${liveClassId}`,
                                targets,
                              })
                            );
                          }
                        }}
                        className="px-3 py-1.5 rounded bg-blue-600 text-white font-bold cursor-pointer"
                      >
                        {relayActive ? 'Stop Relay' : 'Start Multi-RTMP'}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
