/**
 * app.js — Main orchestrator for Aura renderer.
 *
 * State machine:
 *   BOOT → IDLE → LISTENING → TRANSCRIBING → CLASSIFYING → RESPONDING → IDLE
 *
 * Wires together: AudioEngine, VadController, TranscriptionWorker,
 *                 ModeRouter, ThemeEngine, WaveformRenderer, ChatPanel
 */
import { AudioEngine } from './AudioEngine.js';
import { VadController } from './VadController.js';
import { TranscriptionWorker } from './TranscriptionWorker.js';
import { ModeRouter } from './ModeRouter.js';
import { ThemeEngine } from './ThemeEngine.js';
import { WaveformRenderer } from './WaveformRenderer.js';
import { ChatPanel } from './ChatPanel.js';

// ─── DOM refs ──────────────────────────────────────────────────────────────────

const statusLabel = document.getElementById('status-label');
const canvas = document.getElementById('wave-canvas');
const chatPanelEl = document.getElementById('chat-panel');
const transcriptEl = document.getElementById('user-transcript');
const responseEl = document.getElementById('ai-response');
const contextStripEl = document.getElementById('context-strip');
const lmStatusDot = document.getElementById('lm-status-dot');
const btnMinimize = document.getElementById('btn-minimize');
const btnClose = document.getElementById('btn-close');

// ─── State ─────────────────────────────────────────────────────────────────────

const STATES = { BOOT: 'BOOT', IDLE: 'IDLE', LISTENING: 'LISTENING', TRANSCRIBING: 'TRANSCRIBING', CLASSIFYING: 'CLASSIFYING', RESPONDING: 'RESPONDING' };
let state = STATES.BOOT;
let dismissTimer = null;

// ─── Module instances ─────────────────────────────────────────────────────────

const audioEngine = new AudioEngine();
const vad = new VadController();
const transcriber = new TranscriptionWorker();
const router = new ModeRouter();
const theme = new ThemeEngine();
const chat = new ChatPanel(chatPanelEl, transcriptEl, responseEl, contextStripEl);
let waveRenderer = null;

// ─── State machine ─────────────────────────────────────────────────────────────

function setState(newState) {
  state = newState;
  const labels = {
    BOOT: 'Initializing_',
    IDLE: 'Listening_',
    LISTENING: 'Listening_',
    TRANSCRIBING: 'Processing_',
    CLASSIFYING: 'Thinking_',
    RESPONDING: 'Speaking_',
  };
  statusLabel.textContent = labels[newState] ?? 'Listening_';
  theme.setTone(theme._currentTone ?? 'neutral', newState === 'RESPONDING' ? 'CHAT' : newState === 'TRANSCRIBING' ? 'CONTEXT' : 'IDLE');
}

// ─── Bootstrap ────────────────────────────────────────────────────────────────

async function boot() {
  setState(STATES.BOOT);

  // ── LM Studio health check ───────────────────────────────────────────────
  try {
    const ok = await window.aura.checkLMHealth();
    lmStatusDot.classList.toggle('online', ok);
    lmStatusDot.classList.toggle('offline', !ok);
    lmStatusDot.title = ok ? 'LM Studio: connected' : 'LM Studio: offline — start server first';
    console.log({ ok }, 'LM Studio status');
  } catch (e) {
    console.error({ error: e.message }, 'LM Studio check failed');
    lmStatusDot.classList.add('offline');
  }

  // ── ModeRouter events (FIRST — before anything that can fail) ───────────
  router.addEventListener('mode-classified', (e) => {
    const { mode: m, tone, transcript } = e;
    console.log({ mode: m, tone, transcript }, 'Mode classified');
    theme._currentTone = tone;
    theme.setTone(tone, m);
    if (m !== 'TONE') chat.showUtterance(transcript, m);
  });

  router.addEventListener('response-token', (e) => {
    if (state !== STATES.RESPONDING) {
      console.log({}, 'First token — RESPONDING');
      setState(STATES.RESPONDING);
    }
    chat.appendToken(e.token);
  });

  router.addEventListener('response-done', () => {
    console.log({}, 'Response complete');
    chat.finalize();
    dismissTimer = setTimeout(() => {
      chat.hide();
      setState(STATES.IDLE);
      theme.setTone('neutral', 'IDLE');
    }, 10000);
    setState(STATES.IDLE);
  });

  router.addEventListener('context-response', (e) => {
    chat.showContextResponse(e.text);
    setState(STATES.IDLE);
  });

  // ── Microphone + AudioEngine ─────────────────────────────────────────────
  try {
    await audioEngine.start();

    waveRenderer = new WaveformRenderer(canvas, audioEngine.getAnalyser(), theme);
    theme.start();
    waveRenderer.start();

    audioEngine.addEventListener('audio-features', (e) => {
      waveRenderer.setRms(e.features.rms);
    });

    // ── VAD ──────────────────────────────────────────────────────────────
    vad.init(audioEngine);

    vad.addEventListener('speech-start', () => {
      setState(STATES.LISTENING);
      clearTimeout(dismissTimer);
    });

    vad.addEventListener('speech-end', (e) => {
      setState(STATES.TRANSCRIBING);
      transcriber.transcribe(e.audio);
    });

  } catch (audioErr) {
    console.error({ error: audioErr.message }, 'Audio init failed — text-only mode');
    theme.start(); // still animate even without audio
  }

  // ── Whisper (non-fatal — text input works even if this fails) ────────────
  statusLabel.textContent = 'Loading model_';
  transcriber.onTranscript = onTranscript;
  transcriber.onError = (err) => console.error({ error: err }, 'Transcription error');

  transcriber.init()
    .then(() => {
      console.log({}, 'Whisper ready — voice input active');
      setState(STATES.IDLE);
    })
    .catch((err) => {
      console.warn({ error: err.message }, 'Whisper unavailable — text-only mode active');
      setState(STATES.IDLE);
    });

  setState(STATES.IDLE); // ready immediately via text input
}


// ─── Transcript handler ────────────────────────────────────────────────────────

async function onTranscript(text) {
  if (!text || text.length < 2) { setState(STATES.IDLE); return; }
  console.log({ text }, 'Transcript received');
  chat.addToContextStrip(text);
  setState(STATES.CLASSIFYING);
  await router.process(text);
}

// ─── Window controls ──────────────────────────────────────────────────────────

btnMinimize?.addEventListener('click', () => window.aura.minimize());
btnClose?.addEventListener('click', () => window.aura.close());

// Drag is handled by CSS -webkit-app-region: drag on #titlebar

// ─── Manual text input (bypasses VAD + Whisper for testing) ──────────────────

const textInput = document.getElementById('text-input');
const sendBtn   = document.getElementById('send-btn');
const inputBar  = document.getElementById('input-bar');

function submitManualInput() {
  const text = textInput.value.trim();
  if (!text) return;
  textInput.value = '';
  console.log({ text }, 'Manual input submitted');
  onTranscript(text);
}

sendBtn?.addEventListener('click', submitManualInput);
textInput?.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && !e.shiftKey) {
    e.preventDefault();
    submitManualInput();
  }
  e.stopPropagation();
});


// ─── Start ────────────────────────────────────────────────────────────────────

boot().catch((err) => {
  console.error({ error: err.message }, 'Boot failed');
  statusLabel.textContent = 'Error — check console';
});
