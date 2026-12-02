export type VideoResolutionPreset = '360p' | '480p' | '720p' | '1080p';
export type TransitionType = 'cut' | 'fade' | 'fade-black' | 'slide-left' | 'slide-up' | 'zoom' | 'wipe';
export type SceneLayoutType =
  | 'full-camera'
  | 'pip'
  | 'side-by-side'
  | 'camera-screen'
  | 'camera-whiteboard'
  | 'camera-slides'
  | 'grid';

export interface CameraSourceConfig {
  id: string;
  deviceId: string;
  label: string;
  enabled: boolean;
  locked: boolean;
  visible: boolean;
  resolution: VideoResolutionPreset;
  fps: 15 | 24 | 30 | 60;
  mirror: boolean;
  flipVertical: boolean;
  rotation: 0 | 90 | 180 | 270;
  brightness: number; // 50-150 (%)
  contrast: number; // 50-150 (%)
  saturation: number; // 0-200 (%)
  zoom: number; // 1.0-3.0
  opacity: number; // 0-100 (%)
  borderRadius: number; // px
  borderColor: string;
  borderWidth: number;
  chromaKeyEnabled?: boolean;
  chromaThreshold?: number;
  cropPercent?: number; // 0-40% uniform edge crop
  blurPx?: number;
  health: 'active' | 'disconnected' | 'busy' | 'idle';
}

export interface AudioChannelConfig {
  id: string;
  deviceId: string;
  label: string;
  kind: 'mic' | 'screen' | 'music';
  enabled: boolean;
  muted: boolean;
  solo: boolean;
  volume: number; // 0-150 (%)
  gain: number; // 0.0-2.0
  pan: number; // -1.0 to 1.0
  delayMs: number; // 0-500ms sync offset
  highPassHz: number; // 0 (off) or 80-250 Hz
  lowPassHz: number; // 0 (off) or 4000-16000 Hz
  compressorEnabled: boolean;
  noiseSuppression: boolean;
  echoCancellation: boolean;
  autoGainControl: boolean;
  levelDb: number; // live meter -60 to 0
  peakDb: number;
  clipping: boolean;
}

export interface SceneItem {
  id: string;
  name: string;
  layout: SceneLayoutType;
  primaryCameraId?: string;
  secondaryCameraId?: string;
  includeScreen: boolean;
  includeWhiteboard: boolean;
  includeSlides: boolean;
  pipPosition: 'bottom-right' | 'bottom-left' | 'top-right' | 'top-left';
  pipScale: number; // 0.15 to 0.45
  backgroundColor: string;
  locked: boolean;
}

export interface GraphicsOverlayConfig {
  showLowerThird: boolean;
  teacherName: string;
  teacherDesignation: string;
  courseTitle: string;
  accentColor: string;
  showLogo: boolean;
  logoUrl: string;
  logoPosition: 'top-left' | 'top-right';
  showLiveBadge: boolean;
  showClock: boolean;
  showTicker: boolean;
  tickerText: string;
  showCountdown: boolean;
  countdownSeconds: number;
  showSafeAreaGuides?: boolean;
  subtitleText?: string;
}

export interface VideoEncodingConfig {
  resolution: VideoResolutionPreset;
  fps: 15 | 24 | 30 | 60;
  videoBitrateKbps: number;
  audioBitrateKbps: number;
  keyframeIntervalSec: number;
  qualityProfile: 'low-bandwidth' | 'balanced' | 'high-quality';
}

export interface StudioWorkspaceState {
  scenes: SceneItem[];
  activeProgramSceneId: string;
  activePreviewSceneId: string;
  studioMode: boolean; // Preview/Program dual view
  transitionType: TransitionType;
  transitionDurationMs: number;
  graphics: GraphicsOverlayConfig;
  encoding: VideoEncodingConfig;
}

export const RESOLUTION_DIMENSIONS: Record<VideoResolutionPreset, { width: number; height: number }> = {
  '360p': { width: 640, height: 360 },
  '480p': { width: 854, height: 480 },
  '720p': { width: 1280, height: 720 },
  '1080p': { width: 1920, height: 1080 },
};

export const DEFAULT_GRAPHICS: GraphicsOverlayConfig = {
  showLowerThird: false,
  teacherName: 'Faculty',
  teacherDesignation: 'Senior Educator',
  courseTitle: 'Live Interactive Session',
  accentColor: '#2563eb',
  showLogo: false,
  logoUrl: '',
  logoPosition: 'top-left',
  showLiveBadge: true,
  showClock: false,
  showTicker: false,
  tickerText: 'Welcome to Narmadanchal Smart Classes • Ask doubts in Live Chat!',
  showCountdown: false,
  countdownSeconds: 300,
};

export const DEFAULT_ENCODING: VideoEncodingConfig = {
  resolution: '720p',
  fps: 30,
  videoBitrateKbps: 1500,
  audioBitrateKbps: 96,
  keyframeIntervalSec: 2,
  qualityProfile: 'balanced',
};

export const DEFAULT_SCENES: SceneItem[] = [
  {
    id: 'scene-cam',
    name: 'Main Camera',
    layout: 'full-camera',
    includeScreen: false,
    includeWhiteboard: false,
    includeSlides: false,
    pipPosition: 'bottom-right',
    pipScale: 0.25,
    backgroundColor: '#020617',
    locked: false,
  },
  {
    id: 'scene-cam-screen',
    name: 'Screen + Camera PiP',
    layout: 'camera-screen',
    includeScreen: true,
    includeWhiteboard: false,
    includeSlides: false,
    pipPosition: 'bottom-right',
    pipScale: 0.24,
    backgroundColor: '#0f172a',
    locked: false,
  },
  {
    id: 'scene-cam-wb',
    name: 'Whiteboard + Camera',
    layout: 'camera-whiteboard',
    includeScreen: false,
    includeWhiteboard: true,
    includeSlides: false,
    pipPosition: 'bottom-right',
    pipScale: 0.22,
    backgroundColor: '#ffffff',
    locked: false,
  },
  {
    id: 'scene-cam-slides',
    name: 'Slides + Camera',
    layout: 'camera-slides',
    includeScreen: false,
    includeWhiteboard: false,
    includeSlides: true,
    pipPosition: 'bottom-right',
    pipScale: 0.22,
    backgroundColor: '#020617',
    locked: false,
  },
];
