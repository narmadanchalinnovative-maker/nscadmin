import {
  CameraSourceConfig,
  GraphicsOverlayConfig,
  RESOLUTION_DIMENSIONS,
  SceneItem,
  TransitionType,
  VideoEncodingConfig,
} from './types';

export interface CompositorInputs {
  cameras: CameraSourceConfig[];
  cameraVideos: Map<string, HTMLVideoElement>;
  screenVideo: HTMLVideoElement | null;
  whiteboardCanvas: HTMLCanvasElement | null;
  slideImage: HTMLImageElement | null;
  logoImage: HTMLImageElement | null;
  scene: SceneItem;
  prevScene: SceneItem | null;
  transitionProgress: number; // 0 to 1
  transitionType: TransitionType;
  graphics: GraphicsOverlayConfig;
  encoding: VideoEncodingConfig;
  isLive: boolean;
}

export class StudioCompositorEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private tempCanvas: HTMLCanvasElement;
  private tempCtx: CanvasRenderingContext2D;
  private chromaCanvas: HTMLCanvasElement;
  private chromaCtx: CanvasRenderingContext2D;
  private timer: ReturnType<typeof setInterval> | null = null;
  private tickerX = 0;

  constructor() {
    this.canvas = document.createElement('canvas');
    this.canvas.width = 1280;
    this.canvas.height = 720;
    this.ctx = this.canvas.getContext('2d', { alpha: false })!;

    this.tempCanvas = document.createElement('canvas');
    this.tempCanvas.width = 1280;
    this.tempCanvas.height = 720;
    this.tempCtx = this.tempCanvas.getContext('2d', { alpha: false })!;

    this.chromaCanvas = document.createElement('canvas');
    this.chromaCanvas.width = 320;
    this.chromaCanvas.height = 180;
    this.chromaCtx = this.chromaCanvas.getContext('2d', { willReadFrequently: true })!;
  }

  public getCanvas(): HTMLCanvasElement {
    return this.canvas;
  }

  public captureVideoStream(fps: number): MediaStream {
    return this.canvas.captureStream(fps);
  }

  public start(getInputs: () => CompositorInputs) {
    this.stop();
    const tick = () => {
      const inputs = getInputs();
      const dims = RESOLUTION_DIMENSIONS[inputs.encoding.resolution] || { width: 1280, height: 720 };
      if (this.canvas.width !== dims.width || this.canvas.height !== dims.height) {
        this.canvas.width = dims.width;
        this.canvas.height = dims.height;
        this.tempCanvas.width = dims.width;
        this.tempCanvas.height = dims.height;
      }
      this.renderFrame(inputs);
    };

    const initialFps = getInputs().encoding.fps || 30;
    this.timer = setInterval(tick, Math.max(16, Math.round(1000 / initialFps)));
  }

  public stop() {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  private renderFrame(inputs: CompositorInputs) {
    const { ctx, canvas } = this;
    const w = canvas.width;
    const h = canvas.height;

    if (inputs.prevScene && inputs.transitionProgress < 1 && inputs.transitionType !== 'cut') {
      this.renderSceneTo(this.tempCtx, w, h, inputs.prevScene, inputs);
      this.renderSceneTo(ctx, w, h, inputs.scene, inputs);

      const t = inputs.transitionProgress;
      if (inputs.transitionType === 'fade') {
        ctx.save();
        ctx.globalAlpha = 1 - t;
        ctx.drawImage(this.tempCanvas, 0, 0, w, h);
        ctx.restore();
      } else if (inputs.transitionType === 'fade-black') {
        ctx.save();
        if (t < 0.5) {
          ctx.drawImage(this.tempCanvas, 0, 0, w, h);
          ctx.fillStyle = `rgba(0,0,0,${t * 2})`;
          ctx.fillRect(0, 0, w, h);
        } else {
          ctx.fillStyle = `rgba(0,0,0,${(1 - t) * 2})`;
          ctx.fillRect(0, 0, w, h);
        }
        ctx.restore();
      } else if (inputs.transitionType === 'zoom') {
        ctx.save();
        ctx.globalAlpha = 1 - t;
        const s = 1 + t * 0.25;
        ctx.translate(w / 2, h / 2);
        ctx.scale(s, s);
        ctx.drawImage(this.tempCanvas, -w / 2, -h / 2, w, h);
        ctx.restore();
      } else if (inputs.transitionType === 'wipe') {
        ctx.save();
        ctx.beginPath();
        ctx.rect(w * t, 0, w * (1 - t), h);
        ctx.clip();
        ctx.drawImage(this.tempCanvas, 0, 0, w, h);
        ctx.restore();
      } else if (inputs.transitionType === 'slide-left') {
        ctx.save();
        ctx.drawImage(this.tempCanvas, -w * t, 0, w, h);
        ctx.restore();
      } else if (inputs.transitionType === 'slide-up') {
        ctx.save();
        ctx.drawImage(this.tempCanvas, 0, -h * t, w, h);
        ctx.restore();
      }
    } else {
      this.renderSceneTo(ctx, w, h, inputs.scene, inputs);
    }

    this.renderGraphics(ctx, w, h, inputs);
  }

  private renderSceneTo(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    scene: SceneItem,
    inputs: CompositorInputs
  ) {
    ctx.fillStyle = scene.backgroundColor || '#020617';
    ctx.fillRect(0, 0, w, h);

    const activeCams = inputs.cameras.filter((c) => c.enabled && c.visible);
    const primaryCam =
      activeCams.find((c) => c.id === scene.primaryCameraId) || activeCams[0] || null;
    const secondaryCam =
      activeCams.find((c) => c.id === scene.secondaryCameraId && c.id !== primaryCam?.id) ||
      activeCams[1] ||
      null;

    const pad = Math.round(w * 0.02);

    if (scene.layout === 'full-camera') {
      if (primaryCam) {
        this.drawCamera(ctx, primaryCam, inputs.cameraVideos.get(primaryCam.id), 0, 0, w, h);
      } else {
        this.drawPlaceholder(ctx, 0, 0, w, h, 'No Camera Active');
      }
    } else if (scene.layout === 'side-by-side') {
      const halfW = Math.floor((w - pad * 3) / 2);
      const boxH = Math.floor(h - pad * 2);
      if (primaryCam) {
        this.drawCamera(ctx, primaryCam, inputs.cameraVideos.get(primaryCam.id), pad, pad, halfW, boxH);
      } else {
        this.drawPlaceholder(ctx, pad, pad, halfW, boxH, 'Camera 1');
      }
      if (secondaryCam) {
        this.drawCamera(ctx, secondaryCam, inputs.cameraVideos.get(secondaryCam.id), pad * 2 + halfW, pad, halfW, boxH);
      } else {
        this.drawPlaceholder(ctx, pad * 2 + halfW, pad, halfW, boxH, 'Camera 2');
      }
    } else if (scene.layout === 'grid') {
      const cams = activeCams.slice(0, 4);
      const cols = 2;
      const rows = cams.length <= 2 ? 1 : 2;
      const cellW = Math.floor((w - pad * (cols + 1)) / cols);
      const cellH = Math.floor((h - pad * (rows + 1)) / rows);
      for (let i = 0; i < Math.max(2, cams.length); i++) {
        const col = i % cols;
        const row = Math.floor(i / cols);
        const x = pad + col * (cellW + pad);
        const y = pad + row * (cellH + pad);
        const cam = cams[i];
        if (cam) {
          this.drawCamera(ctx, cam, inputs.cameraVideos.get(cam.id), x, y, cellW, cellH);
        } else {
          this.drawPlaceholder(ctx, x, y, cellW, cellH, `Camera ${i + 1}`);
        }
      }
    } else if (scene.layout === 'pip') {
      if (primaryCam) {
        this.drawCamera(ctx, primaryCam, inputs.cameraVideos.get(primaryCam.id), 0, 0, w, h);
      }
      if (secondaryCam) {
        this.drawPipCamera(ctx, w, h, scene, secondaryCam, inputs.cameraVideos.get(secondaryCam.id));
      }
    } else if (scene.layout === 'camera-screen') {
      if (inputs.screenVideo && inputs.screenVideo.readyState >= 2) {
        this.drawContain(ctx, inputs.screenVideo, 0, 0, w, h);
      } else {
        this.drawPlaceholder(ctx, 0, 0, w, h, 'Start Screen Share in Screen & Slides tab');
      }
      if (primaryCam) {
        this.drawPipCamera(ctx, w, h, scene, primaryCam, inputs.cameraVideos.get(primaryCam.id));
      }
    } else if (scene.layout === 'camera-whiteboard') {
      if (inputs.whiteboardCanvas) {
        ctx.drawImage(inputs.whiteboardCanvas, 0, 0, w, h);
      } else {
        this.drawPlaceholder(ctx, 0, 0, w, h, 'Whiteboard');
      }
      if (primaryCam) {
        this.drawPipCamera(ctx, w, h, scene, primaryCam, inputs.cameraVideos.get(primaryCam.id));
      }
    } else if (scene.layout === 'camera-slides') {
      if (inputs.slideImage) {
        this.drawContain(ctx, inputs.slideImage, 0, 0, w, h);
      } else {
        this.drawPlaceholder(ctx, 0, 0, w, h, 'Upload Slides in Screen & Slides tab');
      }
      if (primaryCam) {
        this.drawPipCamera(ctx, w, h, scene, primaryCam, inputs.cameraVideos.get(primaryCam.id));
      }
    }
  }

  private drawPipCamera(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    scene: SceneItem,
    cam: CameraSourceConfig,
    video: HTMLVideoElement | undefined
  ) {
    const pipW = Math.round(w * (scene.pipScale || 0.24));
    const pipH = Math.round(pipW * (9 / 16));
    const margin = Math.round(w * 0.02);

    let x = w - pipW - margin;
    let y = h - pipH - margin;
    if (scene.pipPosition === 'bottom-left') {
      x = margin;
      y = h - pipH - margin;
    } else if (scene.pipPosition === 'top-right') {
      x = w - pipW - margin;
      y = margin;
    } else if (scene.pipPosition === 'top-left') {
      x = margin;
      y = margin;
    }

    this.drawCamera(ctx, cam, video, x, y, pipW, pipH);
  }

  private drawCamera(
    ctx: CanvasRenderingContext2D,
    cam: CameraSourceConfig,
    video: HTMLVideoElement | undefined,
    x: number,
    y: number,
    w: number,
    h: number
  ) {
    if (!video || video.readyState < 2) {
      this.drawPlaceholder(ctx, x, y, w, h, cam.label || 'Connecting camera...');
      return;
    }

    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, cam.opacity / 100));

    if (cam.borderRadius > 0) {
      this.roundRectPath(ctx, x, y, w, h, cam.borderRadius);
      ctx.clip();
    } else {
      ctx.beginPath();
      ctx.rect(x, y, w, h);
      ctx.clip();
    }

    const blurPart = cam.blurPx && cam.blurPx > 0 ? ` blur(${cam.blurPx}px)` : '';
    ctx.filter = `brightness(${cam.brightness}%) contrast(${cam.contrast}%) saturate(${cam.saturation}%)${blurPart}`;

    ctx.translate(x + w / 2, y + h / 2);
    if (cam.rotation) {
      ctx.rotate((cam.rotation * Math.PI) / 180);
    }
    ctx.scale(cam.mirror ? -1 : 1, cam.flipVertical ? -1 : 1);

    const vw = video.videoWidth || 1280;
    const vh = video.videoHeight || 720;
    const zoom = Math.max(1, cam.zoom || 1);
    const cropFrac = Math.max(0, Math.min(0.4, (cam.cropPercent || 0) / 100));
    const sx = vw * cropFrac;
    const sy = vh * cropFrac;
    const sw = Math.max(1, vw * (1 - cropFrac * 2));
    const sh = Math.max(1, vh * (1 - cropFrac * 2));

    const scale = Math.max(w / sw, h / sh) * zoom;
    const drawW = sw * scale;
    const drawH = sh * scale;

    if (cam.chromaKeyEnabled) {
      const ckW = this.chromaCanvas.width;
      const ckH = this.chromaCanvas.height;
      this.chromaCtx.drawImage(video, sx, sy, sw, sh, 0, 0, ckW, ckH);
      const frame = this.chromaCtx.getImageData(0, 0, ckW, ckH);
      const data = frame.data;
      const thresh = cam.chromaThreshold ?? 40;
      for (let i = 0; i < data.length; i += 4) {
        const r = data[i];
        const g = data[i + 1];
        const b = data[i + 2];
        if (g > 85 && g - r > thresh && g - b > thresh) {
          data[i + 3] = 0;
        }
      }
      this.chromaCtx.putImageData(frame, 0, 0);
      ctx.drawImage(this.chromaCanvas, -drawW / 2, -drawH / 2, drawW, drawH);
    } else {
      ctx.drawImage(video, sx, sy, sw, sh, -drawW / 2, -drawH / 2, drawW, drawH);
    }
    ctx.restore();

    if (cam.borderWidth > 0) {
      ctx.save();
      ctx.strokeStyle = cam.borderColor || '#3b82f6';
      ctx.lineWidth = cam.borderWidth;
      this.roundRectPath(ctx, x, y, w, h, cam.borderRadius);
      ctx.stroke();
      ctx.restore();
    }
  }

  private drawContain(
    ctx: CanvasRenderingContext2D,
    source: HTMLVideoElement | HTMLImageElement,
    x: number,
    y: number,
    w: number,
    h: number
  ) {
    const sw = source instanceof HTMLVideoElement ? source.videoWidth : source.naturalWidth;
    const sh = source instanceof HTMLVideoElement ? source.videoHeight : source.naturalHeight;
    if (!sw || !sh) return;
    const scale = Math.min(w / sw, h / sh);
    const dw = sw * scale;
    const dh = sh * scale;
    ctx.drawImage(source, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
  }

  private drawPlaceholder(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, label: string) {
    ctx.save();
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 2;
    ctx.strokeRect(x + 1, y + 1, w - 2, h - 2);
    ctx.fillStyle = '#94a3b8';
    ctx.font = `600 ${Math.max(14, Math.round(w * 0.018))}px Inter, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, x + w / 2, y + h / 2);
    ctx.restore();
  }

  private renderGraphics(ctx: CanvasRenderingContext2D, w: number, h: number, inputs: CompositorInputs) {
    const g = inputs.graphics;

    if (g.showLiveBadge && inputs.isLive) {
      ctx.save();
      const bx = Math.round(w * 0.02);
      const by = Math.round(h * 0.03);
      ctx.fillStyle = '#dc2626';
      this.roundRectPath(ctx, bx, by, 78, 30, 8);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(bx + 18, by + 15, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.font = 'bold 14px Inter, sans-serif';
      ctx.textBaseline = 'middle';
      ctx.fillText('LIVE', bx + 30, by + 15);
      ctx.restore();
    }

    if (g.showClock) {
      ctx.save();
      const timeStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
      ctx.fillStyle = 'rgba(2, 6, 23, 0.78)';
      this.roundRectPath(ctx, w - 130, Math.round(h * 0.03), 110, 30, 8);
      ctx.fill();
      ctx.fillStyle = '#f8fafc';
      ctx.font = '600 13px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(timeStr, w - 75, Math.round(h * 0.03) + 15);
      ctx.restore();
    }

    if (g.showLogo && inputs.logoImage && inputs.logoImage.complete && inputs.logoImage.naturalWidth > 0) {
      ctx.save();
      const size = Math.round(h * 0.09);
      const lx = g.logoPosition === 'top-right' ? w - size - Math.round(w * 0.02) : Math.round(w * 0.02);
      const ly = g.showLiveBadge && inputs.isLive && g.logoPosition === 'top-left' ? Math.round(h * 0.09) : Math.round(h * 0.03);
      ctx.globalAlpha = 0.9;
      ctx.drawImage(inputs.logoImage, lx, ly, size, size);
      ctx.restore();
    }

    if (g.showCountdown && g.countdownSeconds > 0) {
      ctx.save();
      const mins = Math.floor(g.countdownSeconds / 60);
      const secs = g.countdownSeconds % 60;
      const label = `Starting in ${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
      const cw = 230;
      const ch = 44;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
      this.roundRectPath(ctx, (w - cw) / 2, Math.round(h * 0.04), cw, ch, 12);
      ctx.fill();
      ctx.fillStyle = '#fbbf24';
      ctx.font = 'bold 18px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, w / 2, Math.round(h * 0.04) + ch / 2);
      ctx.restore();
    }

    if (g.showLowerThird) {
      ctx.save();
      const lx = Math.round(w * 0.03);
      const ly = h - (g.showTicker ? 128 : 92);
      const lw = Math.min(460, Math.round(w * 0.42));
      const lh = 68;

      ctx.fillStyle = 'rgba(2, 6, 23, 0.88)';
      this.roundRectPath(ctx, lx, ly, lw, lh, 12);
      ctx.fill();

      ctx.fillStyle = g.accentColor || '#2563eb';
      this.roundRectPath(ctx, lx, ly, 8, lh, 4);
      ctx.fill();

      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 18px Inter, sans-serif';
      ctx.textBaseline = 'top';
      ctx.fillText(g.teacherName || 'Faculty', lx + 20, ly + 12);

      ctx.fillStyle = '#cbd5e1';
      ctx.font = '500 13px Inter, sans-serif';
      ctx.fillText(`${g.teacherDesignation || 'Educator'} • ${g.courseTitle || ''}`, lx + 20, ly + 38);
      ctx.restore();
    }

    if (g.showTicker && g.tickerText.trim()) {
      ctx.save();
      const th = 36;
      const ty = h - th;
      ctx.fillStyle = g.accentColor || '#1d4ed8';
      ctx.fillRect(0, ty, w, th);
      ctx.fillStyle = '#ffffff';
      ctx.font = '600 15px Inter, sans-serif';
      ctx.textBaseline = 'middle';
      const textWidth = ctx.measureText(g.tickerText).width;
      this.tickerX -= 2.2;
      if (this.tickerX < -textWidth - 60) {
        this.tickerX = w;
      }
      ctx.fillText(g.tickerText, this.tickerX, ty + th / 2);
      ctx.restore();
    }

    if (g.subtitleText && g.subtitleText.trim()) {
      ctx.save();
      const sub = g.subtitleText.trim().slice(-110);
      ctx.font = '600 18px Inter, sans-serif';
      const tw = Math.min(w - 80, ctx.measureText(sub).width + 36);
      const sx = (w - tw) / 2;
      const sy = h - (g.showTicker ? 88 : 54);
      ctx.fillStyle = 'rgba(0, 0, 0, 0.78)';
      this.roundRectPath(ctx, sx, sy, tw, 36, 8);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(sub, w / 2, sy + 18);
      ctx.restore();
    }

    if (g.showSafeAreaGuides) {
      ctx.save();
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.55)';
      ctx.setLineDash([6, 4]);
      ctx.lineWidth = 1.5;
      ctx.strokeRect(w * 0.05, h * 0.05, w * 0.9, h * 0.9);
      ctx.strokeStyle = 'rgba(250, 204, 21, 0.55)';
      ctx.strokeRect(w * 0.1, h * 0.1, w * 0.8, h * 0.8);
      ctx.restore();
    }
  }

  private roundRectPath(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
    const radius = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.arcTo(x + w, y, x + w, y + h, radius);
    ctx.arcTo(x + w, y + h, x, y + h, radius);
    ctx.arcTo(x, y + h, x, y, radius);
    ctx.arcTo(x, y, x + w, y, radius);
    ctx.closePath();
  }
}
