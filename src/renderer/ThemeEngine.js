/**
 * ThemeEngine — Manages CSS variable transitions driven by detected tone.
 * Uses requestAnimationFrame for smooth interpolation, not abrupt jumps.
 *
 * Tone → color / speed / wave character mapping.
 * Palette: dark orange, blue, black only — no generic AI colors.
 */

const TONE_THEMES = {
  calm: {
    waveR: 30, waveG: 80, waveB: 140,          // deep blue #1e5080
    glowR: 20, glowG: 60, glowB: 110,
    pulseSpeed: 0.4,
    waveIntensity: 0.25,
    waveFreq: 1.2,
    label: 'calm',
  },
  curious: {
    waveR: 45, waveG: 120, waveB: 255,          // electric blue #2d78ff
    glowR: 30, glowG: 90, glowB: 200,
    pulseSpeed: 0.7,
    waveIntensity: 0.5,
    waveFreq: 1.8,
    label: 'curious',
  },
  excited: {
    waveR: 224, waveG: 92, waveB: 0,            // dark orange #e05c00
    glowR: 180, glowG: 70, glowB: 0,
    pulseSpeed: 1.2,
    waveIntensity: 0.85,
    waveFreq: 2.5,
    label: 'excited',
  },
  stressed: {
    waveR: 196, waveG: 59, waveB: 0,            // burnt orange-red #c43b00
    glowR: 160, glowG: 40, glowB: 0,
    pulseSpeed: 1.5,
    waveIntensity: 0.9,
    waveFreq: 3.2,
    label: 'stressed',
  },
  happy: {
    waveR: 240, waveG: 144, waveB: 10,          // warm amber #f0900a
    glowR: 200, glowG: 110, glowB: 5,
    pulseSpeed: 0.9,
    waveIntensity: 0.7,
    waveFreq: 2.0,
    label: 'happy',
  },
  neutral: {
    waveR: 140, waveG: 160, waveB: 176,         // cool grey #8ca0b0
    glowR: 100, glowG: 120, glowB: 140,
    pulseSpeed: 0.6,
    waveIntensity: 0.35,
    waveFreq: 1.5,
    label: 'neutral',
  },
};

const DEFAULT_TONE = 'neutral';
const LERP_SPEED = 0.04; // how fast values interpolate

export class ThemeEngine {
  constructor() {
    this._current = { ...TONE_THEMES[DEFAULT_TONE] };
    this._target = { ...TONE_THEMES[DEFAULT_TONE] };
    this._frame = null;
    this._mode = 'IDLE';
  }

  start() {
    this._animate();
  }

  stop() {
    if (this._frame) cancelAnimationFrame(this._frame);
  }

  /**
   * @param {string} tone - e.g. 'calm', 'excited'
   * @param {string} mode - 'CHAT' | 'CONTEXT' | 'TONE' | 'IDLE' | 'THINKING'
   */
  setTone(tone, mode = 'IDLE') {
    this._target = { ...(TONE_THEMES[tone] ?? TONE_THEMES.neutral) };
    this._mode = mode;
    document.documentElement.style.setProperty('--mode-label', `"${mode}"`);
  }

  /** @returns {{ r:number, g:number, b:number, intensity:number, freq:number, speed:number }} */
  getWaveParams() {
    const c = this._current;
    return {
      r: c.waveR, g: c.waveG, b: c.waveB,
      glowR: c.glowR, glowG: c.glowG, glowB: c.glowB,
      intensity: c.waveIntensity,
      freq: c.waveFreq,
      speed: c.pulseSpeed,
    };
  }

  get currentMode() { return this._mode; }

  // ─── Animation Loop ────────────────────────────────────────────────────────

  _animate() {
    const c = this._current;
    const t = this._target;
    const lerp = (a, b) => a + (b - a) * LERP_SPEED;

    c.waveR = lerp(c.waveR, t.waveR);
    c.waveG = lerp(c.waveG, t.waveG);
    c.waveB = lerp(c.waveB, t.waveB);
    c.glowR = lerp(c.glowR, t.glowR);
    c.glowG = lerp(c.glowG, t.glowG);
    c.glowB = lerp(c.glowB, t.glowB);
    c.pulseSpeed = lerp(c.pulseSpeed, t.pulseSpeed);
    c.waveIntensity = lerp(c.waveIntensity, t.waveIntensity);
    c.waveFreq = lerp(c.waveFreq, t.waveFreq);

    // Expose to CSS for any CSS-driven effects
    const root = document.documentElement;
    root.style.setProperty('--wave-r', Math.round(c.waveR));
    root.style.setProperty('--wave-g', Math.round(c.waveG));
    root.style.setProperty('--wave-b', Math.round(c.waveB));

    this._frame = requestAnimationFrame(() => this._animate());
  }
}
