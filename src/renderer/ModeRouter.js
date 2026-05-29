/**
 * ModeRouter — Classifies transcribed text into CHAT / CONTEXT / TONE
 * and triggers appropriate response via LM Studio.
 *
 * Emits events on itself:
 *   'mode-classified' → { mode, tone, transcript }
 *   'context-response' → brief acknowledgment string
 */
export class ModeRouter extends EventTarget {
  constructor() {
    super();
    /** @type {Array<{role:string,content:string}>} */
    this._history = [];
    this._processing = false;
    this._queue = [];
  }

  /**
   * Process a new transcript. Returns immediately; emits events asynchronously.
   * @param {string} transcript
   */
  async process(transcript) {
    this._queue.push(transcript);
    if (this._processing) return; // let the loop handle it
    
    this._processing = true;

    while (this._queue.length > 0) {
      const text = this._queue.shift();
      try {
        // Step 1: Fast classification
        const { mode, tone } = await window.aura.classifyMode(text);
        console.log({ mode, tone, transcript: text }, 'Mode classified');

        this.dispatchEvent(Object.assign(new Event('mode-classified'), { mode, tone, transcript: text }));

        // Step 2: Route by mode
        if (mode === 'TONE') continue;

        if (mode === 'CONTEXT') {
          await this._handleContext(text, tone);
          continue;
        }

        // CHAT mode — stream a full response
        await this._handleChat(text, tone);

      } catch (err) {
        console.error({ error: err.message }, 'ModeRouter.process failed');
      }
    }
    
    this._processing = false;
  }

  async _handleChat(transcript, tone) {
    this._history.push({ role: 'user', content: transcript });

    window.aura.streamChat(transcript, this._history, 'CHAT', tone);

    let fullResponse = '';

    const cleanupToken = window.aura.onStreamToken((token) => {
      fullResponse += token;
      this.dispatchEvent(Object.assign(new Event('response-token'), { token }));
    });

    await new Promise((resolve) => {
      const cleanupDone = window.aura.onStreamDone(() => {
        cleanupToken();
        cleanupDone();
        resolve();
      });

      window.aura.onStreamError((msg) => {
        console.error({ error: msg }, 'Stream error');
        cleanupToken();
        resolve();
      });
    });

    if (fullResponse) {
      this._history.push({ role: 'assistant', content: fullResponse });
      // Cap history at 20 messages
      if (this._history.length > 20) this._history = this._history.slice(-20);
    }

    this.dispatchEvent(Object.assign(new Event('response-done'), { fullResponse }));
  }

  async _handleContext(transcript, tone) {
    // Context gets a brief, non-streamed acknowledgment
    this._history.push({ role: 'user', content: `[context] ${transcript}` });

    window.aura.streamChat(transcript, [], 'CONTEXT', tone);

    let response = '';
    const cleanupToken = window.aura.onStreamToken((t) => { response += t; });

    await new Promise((resolve) => {
      window.aura.onStreamDone(() => { cleanupToken(); resolve(); });
      window.aura.onStreamError(() => { cleanupToken(); resolve(); });
    });

    const ack = response.trim();
    if (ack) {
      this.dispatchEvent(Object.assign(new Event('context-response'), { text: ack }));
    }
  }

  clearHistory() { this._history = []; }
}
