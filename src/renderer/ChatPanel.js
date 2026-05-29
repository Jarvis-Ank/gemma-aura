/**
 * ChatPanel — Manages the glassmorphic chat card at the bottom.
 * Slides in for CHAT mode, slides out otherwise.
 * Renders streamed tokens character-by-character.
 */
export class ChatPanel {
  /**
   * @param {HTMLElement} panelEl - the .chat-panel container
   * @param {HTMLElement} transcriptEl - user transcript element
   * @param {HTMLElement} responseEl - AI response element
   * @param {HTMLElement} contextStripEl - top context strip
   */
  constructor(panelEl, transcriptEl, responseEl, contextStripEl) {
    this._panel = panelEl;
    this._contextStrip = contextStripEl;
    this._visible = false;
    
    // Create a scrolling container inside the panel
    this._historyContainer = document.createElement('div');
    this._historyContainer.className = 'chat-history';
    this._panel.innerHTML = ''; // clear initial static elements
    this._panel.appendChild(this._historyContainer);

    this._currentResponseEl = null;
    this._cursorInterval = null;
  }

  /**
   * Show panel and display user's utterance.
   * @param {string} text
   * @param {'CHAT'|'CONTEXT'} mode
   */
  showUtterance(text, mode) {
    if (mode === 'CHAT') {
      const exchangeEl = document.createElement('div');
      exchangeEl.className = 'exchange';
      
      const transcriptEl = document.createElement('div');
      transcriptEl.className = 'user-transcript';
      transcriptEl.textContent = text;
      
      this._currentResponseEl = document.createElement('div');
      this._currentResponseEl.className = 'ai-response';
      
      exchangeEl.appendChild(transcriptEl);
      exchangeEl.appendChild(this._currentResponseEl);
      this._historyContainer.appendChild(exchangeEl);
      
      // Auto-scroll
      this._scrollToBottom();
      
      this._show();
      this._startCursor();
    } else {
      // Context: show briefly then fade
      this._showContext(text);
    }
  }

  /**
   * Append a streamed token to the response.
   * @param {string} token
   */
  appendToken(token) {
    if (!this._currentResponseEl) return;
    this._stopCursor();
    
    // Append text node directly to preserve spans/formatting later if needed
    this._currentResponseEl.appendChild(document.createTextNode(token));
    this._scrollToBottom();
  }

  /** Signal response is complete. */
  finalize() {
    this._stopCursor();
  }

  /**
   * Show a brief context acknowledgment and auto-dismiss.
   * @param {string} text
   */
  showContextResponse(text) {
    this._showContext(text);
  }

  hide() {
    this._visible = false;
    this._panel.classList.remove('visible');
    this._stopCursor();
  }

  addToContextStrip(text) {
    const span = document.createElement('span');
    span.textContent = text + '  ·  ';
    this._contextStrip.appendChild(span);

    // Keep strip scrolled to latest
    requestAnimationFrame(() => {
      this._contextStrip.scrollLeft = this._contextStrip.scrollWidth;
    });

    // Fade oldest items if strip gets too long
    const items = this._contextStrip.querySelectorAll('span');
    if (items.length > 15) items[0].remove();
  }

  // ─── Private ───────────────────────────────────────────────────────────────

  _show() {
    this._visible = true;
    this._panel.classList.add('visible');
  }

  _showContext(text) {
    // Context mode: update the strip but don't open the full chat panel
    this.addToContextStrip(text);
  }

  _scrollToBottom() {
    requestAnimationFrame(() => {
      this._historyContainer.scrollTop = this._historyContainer.scrollHeight;
    });
  }

  _startCursor() {
    this._stopCursor();
    if (!this._currentResponseEl) return;
    
    let on = true;
    const cursor = document.createElement('span');
    cursor.className = 'cursor';
    cursor.textContent = '█';
    this._currentResponseEl.appendChild(cursor);

    this._cursorInterval = setInterval(() => {
      cursor.style.opacity = (on = !on) ? '1' : '0';
    }, 500);
  }

  _stopCursor() {
    if (this._cursorInterval) {
      clearInterval(this._cursorInterval);
      this._cursorInterval = null;
    }
    if (this._currentResponseEl) {
      const cursor = this._currentResponseEl.querySelector('.cursor');
      if (cursor) cursor.remove();
    }
  }
}
