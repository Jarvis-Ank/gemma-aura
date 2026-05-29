# Aura User Guide

This guide will walk you through setting up and running Aura on your local machine.

## Prerequisites

1. **Node.js** (v18 or higher recommended).
2. **LM Studio** installed on your machine.
3. A local LLM downloaded in LM Studio (Recommended: `gemma-4-e4b` or any fast instruct model).

## Step 1: Configure LM Studio

1. Open LM Studio.
2. Go to the **Local Server** tab (the `<->` icon on the left).
3. Select your downloaded model from the top dropdown.
4. Start the server on port `1234` (the default).
5. Ensure the Local Server is running before starting Aura.

## Step 2: Install Aura Dependencies

Open your terminal, navigate to the Aura project directory, and run:

```bash
npm install
```

*Note: The first time you run the app, it will download the Whisper-tiny model files to your machine via `@xenova/transformers`. This requires an internet connection on first boot.*

## Step 3: Run Aura

```bash
npm start
```

## How to use Aura

When the app launches, you will see a minimalistic waveform at the bottom of the window, and a status label that says `Listening_`.

### Voice Interaction
1. **Speak naturally:** The app constantly monitors your microphone. The dynamic Voice Activity Detector (VAD) will ignore background hums (like fans) and only trigger when you speak.
2. **Classification:** Once you stop speaking, the waveform will process the audio. Aura will classify your intent:
   - **Direct Questions / Commands:** Aura will slide up a sleek chat panel and stream a fast response back to you.
   - **Context / Thinking Aloud:** If you are just narrating what you are doing, Aura will give a very short acknowledgment in the context strip at the top, without interrupting you.
   - **Sounds / Tone:** If you laugh or sigh, Aura will adapt its glowing UI colors to match your tone without verbally responding.

### Manual Text Input
If you don't want to use your microphone (or the Whisper model is still loading in the background), you can click the input bar at the bottom to type messages directly to Aura.

## Troubleshooting

- **"LM Studio: offline" dot in the top left:** The app cannot reach LM Studio. Make sure LM Studio is open and the Local Server is running on port `1234`.
- **Whisper model fails to load:** Ensure you have internet access on the very first run so `@xenova/transformers` can cache the ONNX weights.
- **Audio not picking up:** Make sure your system's default microphone is set correctly in Windows/macOS settings.
