# Aura 

Aura is a minimal, always-on, voice-activated AI assistant built with Electron, Transformers.js (Whisper-tiny), and LM Studio (Gemma 4 e4b).

It runs entirely locally on your machine, ensuring privacy and speed. Aura listens for your voice, dynamically filters out background noise, transcribes what you say, classifies your intent (Chat, Context, or Tone), and responds with a seamless, tone-adapted glassmorphic UI.

## Features

- **Always-on Voice Activation:** A zero-dependency, energy-based Voice Activity Detection (VAD) module intelligently tracks speech and ignores background noise with a dynamic noise floor.
- **Local Transcription:** Uses `@xenova/transformers` to run `whisper-tiny` locally in an ES Module WebWorker, completely offline.
- **Local LLM Integration:** Connects to any local LLM running in LM Studio via OpenAI-compatible endpoints.
- **Tone-Adaptive UI:** The assistant's glassmorphic UI dynamically changes its glowing accent colors based on the detected tone of your voice/intent (Curious, Excited, Stressed, Happy, Neutral, Calm).
- **Intelligent Classification (ModeRouter):**
  - `CHAT`: Direct questions or commands. Aura streams a response back to the UI.
  - `CONTEXT`: Narrating or thinking aloud. Aura gives a brief, single-sentence acknowledgment.
  - `TONE`: Grunts, short filler words, or laughs. Aura just updates the UI tone without responding.

## Tech Stack

- **Electron:** Desktop framework (Frameless, transparent window).
- **Transformers.js:** Local Whisper transcription.
- **OpenAI Node SDK:** For interfacing with the local LM Studio server.
- **Vanilla JS, HTML, CSS:** No heavy frontend frameworks, optimizing for minimum memory footprint and max performance.

## Installation

See the [User Guide](USERGUIDE.md) for detailed setup and usage instructions.
