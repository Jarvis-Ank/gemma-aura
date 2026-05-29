/**
 * AudioEngine — Captures microphone audio, computes acoustic features,
 * and provides raw PCM data for VAD and transcription.
 *
 * Emits custom events on the document:
 *   'audio-features'  → { rms, pitch, zcr, active }
 *   'audio-chunk'     → Float32Array PCM chunk (for VAD)
 */
export class AudioEngine extends EventTarget {
  constructor() {
    super();
    /** @type {AudioContext|null} */
    this.ctx = null;
    /** @type {AnalyserNode|null} */
    this.analyser = null;
    /** @type {MediaStreamAudioSourceNode|null} */
    this.source = null;
    /** @type {MediaStream|null} */
    this.stream = null;
    /** @type {ScriptProcessorNode|null} */
    this.processor = null;
    this._running = false;
    this._animFrame = null;
  }

  /** @returns {Promise<void>} */
  async start() {
    this.stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        channelCount: 1,
        sampleRate: 16000,
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
      },
    });

    this.ctx = new AudioContext({ sampleRate: 16000 });
    this.source = this.ctx.createMediaStreamSource(this.stream);

    // Analyser for waveform + feature extraction
    this.analyser = this.ctx.createAnalyser();
    this.analyser.fftSize = 2048;
    this.analyser.smoothingTimeConstant = 0.8;
    this.source.connect(this.analyser);

    // ScriptProcessor to get raw PCM (for VAD pipeline)
    this.processor = this.ctx.createScriptProcessor(4096, 1, 1);
    this.source.connect(this.processor);
    this.processor.connect(this.ctx.destination);
    this.processor.onaudioprocess = (e) => {
      const chunk = e.inputBuffer.getChannelData(0).slice();
      this.dispatchEvent(Object.assign(new Event('audio-chunk'), { chunk }));
    };

    this._running = true;
    this._featureLoop();
  }

  stop() {
    this._running = false;
    if (this._animFrame) cancelAnimationFrame(this._animFrame);
    this.processor?.disconnect();
    this.source?.disconnect();
    this.stream?.getTracks().forEach(t => t.stop());
    this.ctx?.close();
  }

  /** Returns the AnalyserNode for direct waveform rendering. */
  getAnalyser() { return this.analyser; }

  // ─── Feature Loop ─────────────────────────────────────────────────────────

  _featureLoop() {
    if (!this._running) return;
    const features = this._extractFeatures();
    this.dispatchEvent(Object.assign(new Event('audio-features'), { features }));
    this._animFrame = requestAnimationFrame(() => this._featureLoop());
  }

  _extractFeatures() {
    if (!this.analyser) return { rms: 0, pitch: 0, zcr: 0, active: false };

    const buf = new Float32Array(this.analyser.fftSize);
    this.analyser.getFloatTimeDomainData(buf);

    const rms = this._rms(buf);
    const zcr = this._zeroCrossingRate(buf);
    const pitch = this._estimatePitch(buf, this.ctx.sampleRate);
    const active = rms > 0.012;

    return { rms, pitch, zcr, active };
  }

  _rms(buf) {
    let sum = 0;
    for (let i = 0; i < buf.length; i++) sum += buf[i] * buf[i];
    return Math.sqrt(sum / buf.length);
  }

  _zeroCrossingRate(buf) {
    let crossings = 0;
    for (let i = 1; i < buf.length; i++) {
      if ((buf[i] >= 0) !== (buf[i - 1] >= 0)) crossings++;
    }
    return crossings / buf.length;
  }

  /** Rough pitch via autocorrelation (Yin-lite). */
  _estimatePitch(buf, sampleRate) {
    const minLag = Math.floor(sampleRate / 800);
    const maxLag = Math.floor(sampleRate / 50);
    let bestLag = -1;
    let bestCorr = -1;

    for (let lag = minLag; lag < maxLag; lag++) {
      let corr = 0;
      for (let i = 0; i < buf.length - lag; i++) corr += buf[i] * buf[i + lag];
      if (corr > bestCorr) { bestCorr = corr; bestLag = lag; }
    }

    return bestLag > 0 ? sampleRate / bestLag : 0;
  }
}
