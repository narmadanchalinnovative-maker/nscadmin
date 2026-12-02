import { AudioChannelConfig } from './types';

interface ChannelNodes {
  source: AudioNode;
  hpf: BiquadFilterNode;
  lpf: BiquadFilterNode;
  compressor: DynamicsCompressorNode;
  delay: DelayNode;
  panner: StereoPannerNode;
  gain: GainNode;
  analyser: AnalyserNode;
  dataArray: Uint8Array<ArrayBuffer>;
}

/**
 * Real-time WebAudio API multi-channel mixer.
 * Mixes multiple microphones, screen audio, and background music with EQ,
 * compressor, delay sync, pan, solo/mute, and live VU/clipping metering.
 */
export class StudioAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private masterLimiter: DynamicsCompressorNode | null = null;
  private masterAnalyser: AnalyserNode | null = null;
  private masterData: Uint8Array<ArrayBuffer> | null = null;
  private destination: MediaStreamAudioDestinationNode | null = null;
  private channels = new Map<string, ChannelNodes>();

  private masterVolume = 100;
  private masterMuted = false;

  public init(): MediaStreamTrack | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      this.ctx = new AudioCtx({ sampleRate: 48000 });
      this.masterGain = this.ctx.createGain();
      this.masterLimiter = this.ctx.createDynamicsCompressor();
      this.masterLimiter.threshold.value = -1.5;
      this.masterLimiter.knee.value = 0;
      this.masterLimiter.ratio.value = 20;
      this.masterLimiter.attack.value = 0.002;
      this.masterLimiter.release.value = 0.05;

      this.masterAnalyser = this.ctx.createAnalyser();
      this.masterAnalyser.fftSize = 256;
      this.masterData = new Uint8Array(new ArrayBuffer(this.masterAnalyser.frequencyBinCount));

      this.destination = this.ctx.createMediaStreamDestination();

      this.masterGain.connect(this.masterLimiter);
      this.masterLimiter.connect(this.masterAnalyser);
      this.masterAnalyser.connect(this.destination);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.destination?.stream.getAudioTracks()[0] || null;
  }

  public getOutputStream(): MediaStream | null {
    this.init();
    return this.destination?.stream || null;
  }

  public getOutputTrack(): MediaStreamTrack | null {
    return this.init();
  }

  public attachMediaElement(channelId: string, mediaEl: HTMLMediaElement, config: AudioChannelConfig) {
    this.init();
    if (!this.ctx || !this.masterGain) return;
    this.detachChannel(channelId);
    const source = this.ctx.createMediaElementSource(mediaEl);
    this.wireSourceNode(channelId, source, config);
  }

  public attachStream(channelId: string, stream: MediaStream, config: AudioChannelConfig) {
    this.init();
    if (!this.ctx || !this.masterGain) return;
    if (stream.getAudioTracks().length === 0) return;

    this.detachChannel(channelId);
    const source = this.ctx.createMediaStreamSource(stream);
    this.wireSourceNode(channelId, source, config);
  }

  private wireSourceNode(channelId: string, source: AudioNode, config: AudioChannelConfig) {
    if (!this.ctx || !this.masterGain) return;
    const hpf = this.ctx.createBiquadFilter();
    hpf.type = 'highpass';
    hpf.frequency.value = config.highPassHz > 0 ? config.highPassHz : 20;

    const lpf = this.ctx.createBiquadFilter();
    lpf.type = 'lowpass';
    lpf.frequency.value = config.lowPassHz > 0 ? config.lowPassHz : 20000;

    const compressor = this.ctx.createDynamicsCompressor();
    compressor.threshold.value = config.compressorEnabled ? -18 : 0;
    compressor.ratio.value = config.compressorEnabled ? 4 : 1;

    const delay = this.ctx.createDelay(1.0);
    delay.delayTime.value = Math.max(0, Math.min(0.5, config.delayMs / 1000));

    const panner = this.ctx.createStereoPanner();
    panner.pan.value = Math.max(-1, Math.min(1, config.pan));

    const gain = this.ctx.createGain();
    const analyser = this.ctx.createAnalyser();
    analyser.fftSize = 256;
    const dataArray = new Uint8Array(new ArrayBuffer(analyser.frequencyBinCount));

    source.connect(hpf);
    hpf.connect(lpf);
    lpf.connect(compressor);
    compressor.connect(delay);
    delay.connect(panner);
    panner.connect(gain);
    gain.connect(analyser);
    analyser.connect(this.masterGain);

    this.channels.set(channelId, {
      source,
      hpf,
      lpf,
      compressor,
      delay,
      panner,
      gain,
      analyser,
      dataArray,
    });

    this.updateChannelGain(channelId, config, false);
  }

  public detachChannel(channelId: string) {
    const existing = this.channels.get(channelId);
    if (existing) {
      try {
        existing.source.disconnect();
        existing.gain.disconnect();
        existing.analyser.disconnect();
      } catch {
        // ignore
      }
      this.channels.delete(channelId);
    }
  }

  public syncAllChannels(configs: AudioChannelConfig[], duckMusic = false) {
    const anySolo = configs.some((c) => c.solo && c.enabled);
    const micSpeaking =
      duckMusic &&
      configs.some((c) => c.kind === 'mic' && c.enabled && !c.muted && c.levelDb > -32);
    for (const cfg of configs) {
      const effectiveCfg =
        micSpeaking && cfg.kind === 'music' ? { ...cfg, volume: Math.round(cfg.volume * 0.25) } : cfg;
      this.updateChannelGain(cfg.id, effectiveCfg, anySolo);
    }
  }

  public updateChannelGain(channelId: string, config: AudioChannelConfig, anySolo: boolean) {
    const nodes = this.channels.get(channelId);
    if (!nodes || !this.ctx) return;

    const shouldSilence = !config.enabled || config.muted || (anySolo && !config.solo);
    const effectiveGain = shouldSilence ? 0 : (config.volume / 100) * config.gain;

    nodes.gain.gain.setTargetAtTime(effectiveGain, this.ctx.currentTime, 0.02);
    nodes.hpf.frequency.setTargetAtTime(config.highPassHz > 0 ? config.highPassHz : 20, this.ctx.currentTime, 0.02);
    nodes.lpf.frequency.setTargetAtTime(config.lowPassHz > 0 ? config.lowPassHz : 20000, this.ctx.currentTime, 0.02);
    nodes.compressor.threshold.setTargetAtTime(config.compressorEnabled ? -18 : 0, this.ctx.currentTime, 0.02);
    nodes.compressor.ratio.setTargetAtTime(config.compressorEnabled ? 4 : 1, this.ctx.currentTime, 0.02);
    nodes.delay.delayTime.setTargetAtTime(Math.max(0, Math.min(0.5, config.delayMs / 1000)), this.ctx.currentTime, 0.02);
    nodes.panner.pan.setTargetAtTime(Math.max(-1, Math.min(1, config.pan)), this.ctx.currentTime, 0.02);
  }

  public setMaster(volumePercent: number, muted: boolean) {
    this.masterVolume = volumePercent;
    this.masterMuted = muted;
    if (this.masterGain && this.ctx) {
      const val = muted ? 0 : Math.max(0, Math.min(1.5, volumePercent / 100));
      this.masterGain.gain.setTargetAtTime(val, this.ctx.currentTime, 0.02);
    }
  }

  public getChannelMeter(channelId: string): { levelDb: number; clipping: boolean } {
    const nodes = this.channels.get(channelId);
    if (!nodes) return { levelDb: -60, clipping: false };
    nodes.analyser.getByteTimeDomainData(nodes.dataArray);
    return StudioAudioEngine.computeMeter(nodes.dataArray);
  }

  public getMasterMeter(): { levelDb: number; clipping: boolean } {
    if (!this.masterAnalyser || !this.masterData) return { levelDb: -60, clipping: false };
    this.masterAnalyser.getByteTimeDomainData(this.masterData);
    return StudioAudioEngine.computeMeter(this.masterData);
  }

  private static computeMeter(data: Uint8Array): { levelDb: number; clipping: boolean } {
    let sumSq = 0;
    let peak = 0;
    for (let i = 0; i < data.length; i++) {
      const sample = (data[i] - 128) / 128;
      sumSq += sample * sample;
      const abs = Math.abs(sample);
      if (abs > peak) peak = abs;
    }
    const rms = Math.sqrt(sumSq / data.length);
    const db = rms > 0.0001 ? Math.max(-60, Math.min(0, 20 * Math.log10(rms))) : -60;
    return { levelDb: db, clipping: peak >= 0.98 };
  }

  public destroy() {
    for (const id of Array.from(this.channels.keys())) {
      this.detachChannel(id);
    }
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}
