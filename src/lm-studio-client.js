const OpenAI = require('openai');

const LM_STUDIO_BASE_URL = 'http://localhost:1234/v1';
const MODEL_ID = 'gemma-4-e4b'; // adjust to exact model name in LM Studio

const CLASSIFY_SYSTEM_PROMPT = `You are a speech mode classifier. Given a spoken utterance, classify it and detect tone.
Return ONLY valid JSON in this exact format: {"mode":"CHAT","tone":"curious"}

Mode rules:
- CHAT: direct questions (?), commands, requests for information or action
- CONTEXT: declarative statements, narration, thinking aloud, describing what you're doing
- TONE: very short phrases, sounds, incomplete thoughts, filler words (uh, hmm, yeah, ok)

Tone values (pick one): calm | curious | excited | stressed | happy | neutral

No explanation. JSON only.`;

const CHAT_SYSTEM_PROMPT = `You are Aura, a concise AI assistant running locally on the user's machine.
You listen continuously and respond to direct questions and commands.
Keep responses short and direct (1-3 sentences max unless detail is needed).
You're fast, precise, and never verbose.`;

const CONTEXT_SYSTEM_PROMPT = `You are Aura. The user is narrating their actions or thinking aloud.
Acknowledge very briefly (1 sentence max) or add a relevant insight if useful.
If nothing useful to add, respond with just: "noted."`;

function getSystemPrompt(mode, tone) {
  if (mode === 'CONTEXT') {
    return `${CONTEXT_SYSTEM_PROMPT}\nThe user's current tone is: ${tone}. Adapt your response tone slightly to match.`;
  }
  return `${CHAT_SYSTEM_PROMPT}\nThe user's current tone is: ${tone}. Adapt your response tone to match.`;
}

class LMStudioClient {
  constructor() {
    this.client = new OpenAI({
      baseURL: LM_STUDIO_BASE_URL,
      apiKey: 'lm-studio', // LM Studio accepts any non-empty key
    });
  }

  /**
   * Check if LM Studio local server is reachable.
   * @returns {Promise<boolean>}
   */
  async healthCheck() {
    try {
      const models = await this.client.models.list();
      return models.data.length > 0;
    } catch {
      return false;
    }
  }

  /**
   * Classify utterance mode and tone. Fast, non-streamed.
   * @param {string} transcript
   * @returns {Promise<{mode: 'CHAT'|'CONTEXT'|'TONE', tone: string}>}
   */
  async classifyMode(transcript) {
    const response = await this.client.chat.completions.create({
      model: MODEL_ID,
      messages: [
        { role: 'system', content: CLASSIFY_SYSTEM_PROMPT },
        { role: 'user', content: transcript },
      ],
      temperature: 0.1,
      max_tokens: 40,
      stream: false,
    });

    const raw = response.choices[0]?.message?.content?.trim() ?? '{}';

    try {
      const parsed = JSON.parse(raw);
      return {
        mode: ['CHAT', 'CONTEXT', 'TONE'].includes(parsed.mode) ? parsed.mode : 'CHAT',
        tone: parsed.tone ?? 'neutral',
      };
    } catch {
      return { mode: 'CHAT', tone: 'neutral' };
    }
  }

  /**
   * Stream a chat or context response token by token.
   * @param {string} transcript - The user's utterance
   * @param {'CHAT'|'CONTEXT'} mode
   * @param {Array<{role:string, content:string}>} history
   * @param {(token: string) => void} onToken
   * @returns {Promise<void>}
   */
  async streamChat(transcript, history, mode, tone, onToken) {
    const systemPrompt = getSystemPrompt(mode, tone);

    const messages = [
      { role: 'system', content: systemPrompt },
      ...history.slice(-10), // keep last 10 turns for context
      { role: 'user', content: transcript },
    ];

    const stream = await this.client.chat.completions.create({
      model: MODEL_ID,
      messages,
      temperature: 0.7,
      max_tokens: 300,
      stream: true,
    });

    for await (const chunk of stream) {
      const token = chunk.choices[0]?.delta?.content;
      if (token) onToken(token);
    }
  }
}

module.exports = { LMStudioClient };
