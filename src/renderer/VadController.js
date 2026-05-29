/**
 * VadController — Conservative energy-based VAD tuned for full sentences.
 * Waits for real silence (>1.2s) before ending a segment.
 * Discards clips under 0.8s — filters laughs, coughs, single words.
 */
export class VadController extends EventTarget {
  constructor() {
    super();

    // Tuned for natural speech — not single words or sounds
    this._SPEECH_THRESHOLD     = 0.022;  // higher = less sensitive to quiet sounds
    this._SILENCE_THRESHOLD    = 0.012;  // must drop below this to count as silence
    this._SPEECH_TRIGGER_FRAMES  = 10;   // ~166ms of sound before speech-start fires
    this._SILENCE_TRIGGER_FRAMES = 75;   // ~1.25s of silence before speech-end fires
    this._MIN_SPEECH_FRAMES      = 48;   // ~800ms minimum — discards sounds, laughs, single words

    this._isActive    = false;
    this._activeFrames  = 0;
    this._silenceFrames = 0;
    this._speechFrames  = 0;
    this._noiseFloor    = 0.001; // dynamically tracks room noise
    /** @type {Float32Array[]} */
    this._chunks = [];
    this.isReady = false;
  }

  /** @param {import('./AudioEngine').AudioEngine} audioEngine */
  init(audioEngine) {
    audioEngine.addEventListener('audio-chunk', (e) => {
      if (this._isActive) this._chunks.push(e.chunk.slice());
    });

    audioEngine.addEventListener('audio-features', (e) => {
      this._tick(e.features.rms);
    });

    this.isReady = true;
    console.log({}, 'Energy VAD initialized (sentence-mode)');
  }

  _tick(rms) {
    // Continuously adapt noise floor (slowly up, quickly down)
    if (rms < this._noiseFloor) {
      this._noiseFloor = rms;
    } else {
      this._noiseFloor = (this._noiseFloor * 0.995) + (rms * 0.005);
    }

    // Dynamic thresholds based on room noise
    const currentSpeechThreshold = Math.max(this._SPEECH_THRESHOLD, this._noiseFloor + 0.015);
    const currentSilenceThreshold = Math.max(this._SILENCE_THRESHOLD, this._noiseFloor + 0.005);

    const isSpeech = rms >= currentSpeechThreshold;

    if (isSpeech) {
      this._silenceFrames = 0;
      this._activeFrames++;
      if (!this._isActive && this._activeFrames >= this._SPEECH_TRIGGER_FRAMES) {
        this._startSpeech();
      }
      if (this._isActive) this._speechFrames++;
    } else if (rms < currentSilenceThreshold) {
      this._activeFrames = 0;
      if (this._isActive) {
        this._silenceFrames++;
        if (this._silenceFrames >= this._SILENCE_TRIGGER_FRAMES) {
          this._endSpeech();
        }
      }
    }
  }

  _startSpeech() {
    this._isActive      = true;
    this._speechFrames  = 0;
    this._silenceFrames = 0;
    this._chunks = [];
    this.dispatchEvent(new Event('speech-start'));
  }

  _endSpeech() {
    this._isActive = false;
    this._activeFrames  = 0;
    this._silenceFrames = 0;

    // Discard: too short (laughs, coughs, single words, background noise)
    if (this._speechFrames < this._MIN_SPEECH_FRAMES || this._chunks.length === 0) {
      this._chunks = [];
      console.log({ frames: this._speechFrames }, 'VAD: clip too short, discarded');
      return;
    }

    const totalLen = this._chunks.reduce((sum, c) => sum + c.length, 0);
    const merged = new Float32Array(totalLen);
    let offset = 0;
    for (const chunk of this._chunks) {
      merged.set(chunk, offset);
      offset += chunk.length;
    }
    this._chunks = [];

    this.dispatchEvent(Object.assign(new Event('speech-end'), { audio: merged }));
  }

  destroy() {
    this._isActive = false;
    this._chunks   = [];
    this.isReady   = false;
  }
}
