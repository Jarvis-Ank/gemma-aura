/**
 * whisper-worker.js — ES Module Worker for Whisper-tiny transcription.
 * Loaded as { type: 'module' } so ESM imports work correctly.
 * The relative path resolves from src/renderer/ → ../../node_modules/
 */

import { pipeline, env } from '../../node_modules/@xenova/transformers/dist/transformers.min.js';

env.allowLocalModels  = false;
env.useBrowserCache   = true;

// Limit to 1 ONNX thread to avoid OOM on smaller systems
if (env.backends?.onnx?.wasm) {
  env.backends.onnx.wasm.numThreads = 1;
}

let transcriber = null;

async function loadModel() {
  try {
    self.postMessage({ type: 'status', payload: 'loading' });
    transcriber = await pipeline(
      'automatic-speech-recognition',
      'Xenova/whisper-tiny',
      { quantized: true }
    );
    self.postMessage({ type: 'ready' });
  } catch (err) {
    self.postMessage({ type: 'error', payload: err.message });
  }
}

self.onmessage = async (e) => {
  const { type, audio } = e.data;
  if (type !== 'transcribe') return;
  if (!transcriber) {
    self.postMessage({ type: 'error', payload: 'Model not loaded yet' });
    return;
  }

  try {
    const result = await transcriber(audio, {
      language: 'english',
      task:     'transcribe',
      return_timestamps: false,
    });

    const text = (result.text ?? '').trim();

    // 1. Basic empty/short check
    if (text.length < 2) return;

    // 2. Exact match hallucinations
    const isHallucination = /^(thank\s+you\.?|thanks\.?|you\.?|bye\.?|\.)[\s.,!]*$/i.test(text);
    if (isHallucination) return;

    // 3. Repeating phrase hallucination (e.g., "to be able to be able to be able")
    // If more than 60% of the string is just the same few words repeating, drop it.
    const words = text.toLowerCase().split(/\s+/);
    if (words.length > 5) {
      const uniqueWords = new Set(words);
      if (uniqueWords.size < words.length * 0.3) {
        console.log('Filtered repeating hallucination:', text);
        return;
      }
    }

    self.postMessage({ type: 'transcript', payload: { text } });
  } catch (err) {
    self.postMessage({ type: 'error', payload: err.message });
  }
};

loadModel();
