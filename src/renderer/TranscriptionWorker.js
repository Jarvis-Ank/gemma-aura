/**
 * TranscriptionWorker — Loads whisper-worker.js as an ES module worker.
 * Uses { type: 'module' } so the worker can use ESM imports (transformers.js).
 */
export class TranscriptionWorker {
  constructor() {
    /** @type {Worker|null} */
    this._worker  = null;
    this.onTranscript = null;
    this.onError      = null;
    this._ready   = false;
    this._queue   = [];
  }

  async init() {
    return new Promise((resolve, reject) => {
      // Load the separate worker file as a module worker.
      // new URL() resolves relative to the current module (index.html's directory).
      const workerUrl = new URL('./whisper-worker.js', location.href);

      this._worker = new Worker(workerUrl, { type: 'module' });

      this._worker.onmessage = (e) => {
        const { type, payload } = e.data;

        if (type === 'ready') {
          this._ready = true;
          console.log({}, 'Whisper worker ready');
          resolve();
          this._flushQueue();

        } else if (type === 'transcript') {
          this.onTranscript?.(payload.text);

        } else if (type === 'status') {
          console.log({ status: payload }, 'Whisper worker status');

        } else if (type === 'error') {
          console.error({ error: payload }, 'Whisper worker error');
          this.onError?.(payload);
          if (!this._ready) reject(new Error(payload));
        }
      };

      this._worker.onerror = (err) => {
        const msg = err.message ?? 'Unknown worker error';
        console.error({ error: msg }, 'Whisper worker fatal error');
        reject(new Error(msg));
      };
    });
  }

  /** @param {Float32Array} audio - 16kHz mono PCM */
  transcribe(audio) {
    if (!this._ready) { this._queue.push(audio); return; }
    // Transfer buffer ownership for zero-copy
    this._worker.postMessage({ type: 'transcribe', audio }, [audio.buffer]);
  }

  terminate() {
    this._worker?.terminate();
    this._worker = null;
    this._ready  = false;
  }

  _flushQueue() {
    while (this._queue.length > 0) {
      const audio = this._queue.shift();
      this._worker.postMessage({ type: 'transcribe', audio }, [audio.buffer]);
    }
  }
}
