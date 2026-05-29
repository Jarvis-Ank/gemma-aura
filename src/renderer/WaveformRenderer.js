/**
 * WaveformRenderer — Full-width horizontal sine wave canvas renderer.
 * Matches the reference image aesthetic: smooth wave, subtle glow, dark bg.
 *
 * The wave is always animating — amplitude driven by mic RMS energy,
 * color + speed driven by ThemeEngine.
 */
export class WaveformRenderer {
  /**
   * @param {HTMLCanvasElement} canvas
   * @param {AnalyserNode} analyser
   * @param {import('./ThemeEngine').ThemeEngine} theme
   */
  constructor(canvas, analyser, theme) {
    this._canvas = canvas;
    this._ctx = canvas.getContext('2d');
    this._analyser = analyser;
    this._theme = theme;
    this._frame = null;
    this._time = 0;
    this._rms = 0;
    this._targetRms = 0;
    this._dpr = window.devicePixelRatio || 1;
    this._resize();
    window.addEventListener('resize', () => this._resize());
  }

  start() { this._draw(); }

  stop() {
    if (this._frame) cancelAnimationFrame(this._frame);
  }

  /** Update live RMS from AudioEngine. */
  setRms(rms) { this._targetRms = rms; }

  // ─── Private ───────────────────────────────────────────────────────────────

  _resize() {
    const dpr = this._dpr;
    this._canvas.width = this._canvas.offsetWidth * dpr;
    this._canvas.height = this._canvas.offsetHeight * dpr;
    this._ctx.scale(dpr, dpr);
  }

  _draw() {
    const ctx = this._ctx;
    const W = this._canvas.offsetWidth;
    const H = this._canvas.offsetHeight;
    const params = this._theme.getWaveParams();

    // Smooth RMS
    this._rms += (this._targetRms - this._rms) * 0.12;
    this._time += 0.008 * params.speed;

    // Clear
    ctx.clearRect(0, 0, W, H);

    const centerY = H / 2;
    const amplitude = Math.max(18, (this._rms * 6 + params.intensity) * H * 0.28);

    // ── Draw wave layers (far, mid, near) ─────────────────────────────────
    this._drawWaveLayer(ctx, W, centerY, amplitude, params, 0, 0.18, 0.5);  // shadow
    this._drawWaveLayer(ctx, W, centerY, amplitude, params, 0.4, 0.45, 0.8); // mid
    this._drawWaveLayer(ctx, W, centerY, amplitude, params, 0.8, 1.0, 1.0);  // main

    this._frame = requestAnimationFrame(() => this._draw());
  }

  /**
   * Draw a single wave pass.
   * @param {CanvasRenderingContext2D} ctx
   * @param {number} W - canvas width
   * @param {number} centerY
   * @param {number} amplitude
   * @param {object} params - ThemeEngine wave params
   * @param {number} phaseOffset - time phase offset
   * @param {number} alpha - opacity
   * @param {number} blur - glow blur scale
   */
  _drawWaveLayer(ctx, W, centerY, amplitude, params, phaseOffset, alpha, scale) {
    const { r, g, b, glowR, glowG, glowB, freq } = params;
    const t = this._time + phaseOffset;

    // Glow effect
    ctx.save();
    ctx.shadowBlur = 28 * scale;
    ctx.shadowColor = `rgba(${glowR},${glowG},${glowB},${alpha * 0.8})`;
    ctx.strokeStyle = `rgba(${r},${g},${b},${alpha})`;
    ctx.lineWidth = scale === 1.0 ? 2 : 1;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    ctx.beginPath();

    const steps = Math.floor(W / 2);
    for (let i = 0; i <= steps; i++) {
      const x = (i / steps) * W;
      const xNorm = i / steps;

      // Primary wave
      const wave1 = Math.sin(xNorm * Math.PI * 2 * freq + t) * amplitude;
      // Second harmonic for organic feel
      const wave2 = Math.sin(xNorm * Math.PI * 3.7 * freq + t * 1.3 + 1.2) * amplitude * 0.3;
      // Micro jitter (simulates vocal texture)
      const jitter = Math.sin(xNorm * Math.PI * 11 + t * 2.1) * amplitude * 0.08 * this._rms * 20;

      const y = centerY + wave1 + wave2 + jitter;

      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }

    ctx.stroke();

    // Horizontal center line (very subtle)
    if (scale === 1.0) {
      ctx.shadowBlur = 0;
      ctx.strokeStyle = `rgba(${r},${g},${b},0.07)`;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, centerY);
      ctx.lineTo(W, centerY);
      ctx.stroke();
    }

    ctx.restore();
  }
}
