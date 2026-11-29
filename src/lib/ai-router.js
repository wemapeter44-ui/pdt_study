/**
 * PDT Study - AI service
 * src/lib/ai-router.js
 *
 * Public API (unchanged):
 *   generateChatResponse(messages, retries?, context?)  ->  Promise<string>
 *   generateQuiz({ topic, subject, difficulty, questionCount, questionType })
 *                                                        ->  Promise<{ title, questions[] }>
 *
 * Highlights
 *   - Works with any provider (OpenRouter, OpenAI, Groq, Gemini, Anthropic, ...). See "Setup".
 *   - Quiz generation is built not to fail: small parallel parts, salvage of broken or cut-off
 *     JSON, automatic top-up of missing questions, JSON-mode fallback, rate-limit back-off and
 *     model fallback.
 *   - Tutor answers can stream word by word and can be stopped.
 *   - The tutor and quizzes adapt to the student's level, institution and goals.
 *
 * Setup (.env)
 *   OpenRouter (default)   VITE_AI_API_KEY=...          (the old VITE_OPENROUTER_API_KEY still works)
 *   OpenAI                 VITE_AI_PROVIDER=openai      VITE_AI_API_KEY=...   VITE_AI_MODEL=<model id>
 *   Groq                   VITE_AI_PROVIDER=groq        VITE_AI_API_KEY=...   VITE_AI_MODEL=<model id>
 *   Google Gemini          VITE_AI_PROVIDER=gemini      VITE_AI_API_KEY=...   VITE_AI_MODEL=<model id>
 *   Anthropic (Claude)     VITE_AI_PROVIDER=anthropic   VITE_AI_API_KEY=...   VITE_AI_MODEL=claude-haiku-5-5
 *   Together, Mistral, DeepSeek, xAI:   VITE_AI_PROVIDER=together | mistral | deepseek | xai
 *   Any OpenAI-compatible service:      VITE_AI_PROVIDER=custom   VITE_AI_BASE_URL=https://.../v1
 *
 *   Optional
 *   VITE_AI_MODEL                 model id (required for every provider except OpenRouter and Anthropic)
 *   VITE_AI_FALLBACK_MODELS       comma separated models to try when the first fails or is busy
 *   VITE_AI_BASE_URL              override the provider's address
 *   VITE_AI_MAX_TOKENS_PARAM      max_completion_tokens for OpenAI reasoning models
 *   VITE_AI_NO_TEMPERATURE=true   for models that reject a temperature setting
 *   VITE_AI_JSON_MODE=off         if a model rejects JSON mode (it is also detected automatically)
 *   VITE_AI_QUIZ_MAX_TOKENS       output budget per quiz part (raise it for reasoning models)
 *
 * Security note: every VITE_ variable is bundled into the website and visible to visitors.
 * For a paid provider, move the key behind a server function (for example a Supabase Edge Function).
 */

import { supabase } from './supabase';

/* ================================================================== */
/* 1. Configuration                                                    */
/* ================================================================== */

const env = import.meta.env;

const PROVIDERS = {
  openrouter: {
    baseUrl: 'https://openrouter.ai/api/v1',
    format: 'openai',
    defaultModel: 'openrouter/free',
    fallbackModels: ['baidu/ernie-5.5-flash-preview:free', 'nvidia/nemotron-3-ultra-550b-a55b:free']
  },
  openai: { baseUrl: 'https://api.openai.com/v1', format: 'openai' },
  groq: { baseUrl: 'https://api.groq.com/openai/v1', format: 'openai' },
  gemini: { baseUrl: 'https://generativelanguage.googleapis.com/v1beta/openai', format: 'openai' },
  together: { baseUrl: 'https://api.together.xyz/v1', format: 'openai' },
  mistral: { baseUrl: 'https://api.mistral.ai/v1', format: 'openai' },
  deepseek: { baseUrl: 'https://api.deepseek.com', format: 'openai' },
  xai: { baseUrl: 'https://api.x.ai/v1', format: 'openai' },
  anthropic: {
    baseUrl: 'https://api.anthropic.com/v1',
    format: 'anthropic',
    defaultModel: 'claude-haiku-5-5'
  },
  custom: { format: 'openai' }
};

const PROVIDER_NAME = String(env.VITE_AI_PROVIDER || 'openrouter').trim().toLowerCase();
const PROVIDER = PROVIDERS[PROVIDER_NAME] || PROVIDERS.custom;
const IS_ANTHROPIC = PROVIDER.format === 'anthropic';

const BASE_URL = String(env.VITE_AI_BASE_URL || PROVIDER.baseUrl || '').trim().replace(/\/+$/, '');

// The old OpenRouter variable name keeps working
const API_KEY = env.VITE_AI_API_KEY || env.VITE_OPENROUTER_API_KEY;

const PRIMARY_MODEL = String(PROVIDER_NAME === 'openrouter' ? PROVIDER.defaultModel : (env.VITE_AI_MODEL || PROVIDER.defaultModel || '')).trim();

const EXTRA_MODELS = String(env.VITE_AI_FALLBACK_MODELS ?? (PROVIDER.fallbackModels || []).join(','))
  .split(',')
  .map((model) => model.trim())
  .filter(Boolean);

const MODELS = [...new Set([PRIMARY_MODEL, ...EXTRA_MODELS].filter(Boolean))];

const MAX_TOKENS_PARAM = env.VITE_AI_MAX_TOKENS_PARAM || 'max_tokens';
const OMIT_TEMPERATURE = String(env.VITE_AI_NO_TEMPERATURE || '').toLowerCase() === 'true';
const JSON_MODE = !IS_ANTHROPIC && String(env.VITE_AI_JSON_MODE || '').toLowerCase() !== 'off';

const LIMITS = {
  chatTimeoutMs: 30000,
  streamFirstWordMs: 30000, // wait for the first word
  streamIdleMs: 20000, // longest silence once words are flowing
  historyMessages: 12,
  messageChars: 3000,
  profileTtlMs: 2 * 60 * 1000
};

const QUIZ = {
  attemptTimeoutMs: 30000, // SPEED: was 45000, so a stuck request is retried sooner
  deadlineMs: 90000, // first round: one quiz never keeps the student waiting longer than this
  topUpDeadlineMs: 45000, // the top-up gets its own fresh time budget so gaps can still be filled
  batchSize: 5, // SPEED: was 6, smaller parts finish faster
  concurrency: 4, // SPEED: was 3, so up to 20 questions are requested all at once
  topUpRounds: 3, // extra requests to replace missing questions
  maxQuestions: 20,
  maxTokensOverride: Number(env.VITE_AI_QUIZ_MAX_TOKENS) || 0
};

/* ================================================================== */
/* 2. Errors and helpers                                               */
/* ================================================================== */

class AIError extends Error {
  constructor(
    message,
    { status = 0, retryable = true, fatal = false, timedOut = false, aborted = false, retryAfterMs } = {}
  ) {
    super(message);
    this.name = 'AIError';
    this.status = status;
    this.retryable = retryable;
    this.fatal = fatal; // wrong key, no credit: never retried
    this.timedOut = timedOut;
    this.aborted = aborted; // the student pressed Stop
    this.retryAfterMs = retryAfterMs;
  }
}

const isFatal = (status) => status === 401 || status === 402 || status === 403;

function statusMessage(status) {
  if (status === 401 || status === 403) {
    return 'The AI service rejected the API key. Please check VITE_AI_API_KEY.';
  }
  if (status === 402) return 'The AI service has run out of credits.';
  if (status === 429) return 'The AI service is busy right now. Please try again in a moment.';
  if (status >= 500) return 'The AI service is temporarily unavailable. Please try again.';
  return `AI request failed (${status}). Check the model name and settings for ${PROVIDER_NAME}.`;
}

// Providers describe errors differently; turn any of them into an HTTP-style number
function errorStatus(error) {
  const number = Number(error?.code ?? error?.status);
  if (number >= 100) return number;

  const label = String(error?.type || error?.code || '').toLowerCase();

  if (label.includes('rate')) return 429;
  if (label.includes('overload')) return 529;
  if (label.includes('auth') || label.includes('permission')) return 401;
  if (label.includes('credit') || label.includes('billing') || label.includes('quota')) return 402;

  return 500;
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function withTimeout(promise, ms, fallback) {
  return Promise.race([promise, new Promise((resolve) => setTimeout(() => resolve(fallback), ms))]);
}

function tidy(text, max) {
  return String(text ?? '').replace(/\s+/g, ' ').trim().slice(0, max);
}

// Lower-case letters and digits only, for forgiving comparisons
const squash = (text) => String(text ?? '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

function stripThinking(text) {
  return String(text ?? '').replace(/<think>[\s\S]*?<\/think>/gi, '').trim();
}

// Hides a <think> block even while it is still being written
function stripThinkingLive(text) {
  return String(text ?? '').replace(/<think>[\s\S]*?(?:<\/think>|$)/gi, '').trim();
}

function ensureConfig() {
  if (!API_KEY) {
    throw new Error('AI API key is missing. Add VITE_AI_API_KEY to your .env file.');
  }

  if (!BASE_URL) {
    throw new Error('AI service address is missing. Add VITE_AI_BASE_URL to your .env file.');
  }

  if (MODELS.length === 0) {
    throw new Error('No AI model is set. Add VITE_AI_MODEL to your .env file.');
  }
}

/* ================================================================== */
/* 3. Provider adapters (request and response shapes)                  */
/* ================================================================== */

function buildRequest({ model, messages, temperature, maxTokens, json, stream }) {
  if (IS_ANTHROPIC) {
    const system = messages
      .filter((m) => m.role === 'system')
      .map((m) => m.content)
      .join('\n\n');

    const body = {
      model,
      max_tokens: maxTokens,
      messages: messages.filter((m) => m.role !== 'system')
    };

    if (system) body.system = system;
    if (!OMIT_TEMPERATURE) body.temperature = temperature;
    if (stream) body.stream = true;

    return {
      url: `${BASE_URL}/messages`,
      headers: {
        'x-api-key': API_KEY,
        'anthropic-version': '2023-06-01',
        'anthropic-dangerous-direct-browser-access': 'true',
        'Content-Type': 'application/json'
      },
      body
    };
  }

  const body = { model, messages, [MAX_TOKENS_PARAM]: maxTokens };

  if (!OMIT_TEMPERATURE) body.temperature = temperature;
  if (json) body.response_format = { type: 'json_object' };
  if (stream) body.stream = true;

  const headers = {
    Authorization: `Bearer ${API_KEY}`,
    'Content-Type': 'application/json'
  };

  // Only OpenRouter wants these; other providers can reject extra headers
  if (PROVIDER_NAME === 'openrouter') {
    headers['HTTP-Referer'] = window.location.origin;
    headers['X-Title'] = 'PDT Study';
  }

  return { url: `${BASE_URL}/chat/completions`, headers, body };
}

function extractText(data) {
  if (IS_ANTHROPIC) {
    return Array.isArray(data?.content)
      ? data.content.filter((part) => part?.type === 'text').map((part) => part.text).join('')
      : '';
  }

  const content = data?.choices?.[0]?.message?.content;

  if (typeof content === 'string') return content;
  if (Array.isArray(content)) return content.map((part) => part?.text || '').join('');

  return '';
}

// Throws if a (non-streamed) body is really an error
function checkBodyForError(data, model) {
  const failed = IS_ANTHROPIC ? data?.type === 'error' : Boolean(data?.error);

  if (failed) {
    const status = errorStatus(data.error);
    console.error(`AI error on ${model}:`, data.error);
    throw new AIError(statusMessage(status), { status, fatal: isFatal(status) });
  }
}

// The new words carried by one streamed event
function streamDelta(json) {
  if (IS_ANTHROPIC) {
    if (json.type === 'error') {
      const status = errorStatus(json.error);
      throw new AIError(statusMessage(status), { status, fatal: isFatal(status) });
    }

    return json.type === 'content_block_delta' && json.delta?.type === 'text_delta'
      ? json.delta.text
      : '';
  }

  if (json.error) {
    const status = errorStatus(json.error);
    throw new AIError(statusMessage(status), { status, fatal: isFatal(status) });
  }

  return json.choices?.[0]?.delta?.content;
}

async function errorFromResponse(response, model) {
  const detail = await response.text().catch(() => '');
  console.error(`AI request failed (${response.status}) on ${model}:`, detail);

  const wait = Number(response.headers?.get?.('retry-after'));

  return new AIError(statusMessage(response.status), {
    status: response.status,
    fatal: isFatal(response.status),
    retryAfterMs: wait > 0 ? Math.min(wait * 1000, 8000) : undefined
  });
}

/* ================================================================== */
/* 4. Student profile (personalisation)                                */
/* ================================================================== */

const LEVELS = {
  cbc: {
    short: 'CBC',
    label: 'CBC (Competency Based Curriculum)',
    guide:
      'Use simple words, short steps and practical everyday examples suited to a Kenyan CBC learner. Link ideas to real activities and skills where it helps.'
  },
  kcse: {
    short: 'KCSE (8-4-4)',
    label: 'KCSE (Kenyan secondary school, 8-4-4)',
    guide:
      'Pitch answers for a secondary student preparing for KCSE. Show full working for calculations and point out the key points a good exam answer should include, without claiming specific marking scheme details.'
  },
  university: {
    short: 'university',
    label: 'University',
    guide:
      'Use a university level of depth and correct terminology, while still explaining clearly. Mention assumptions and limits where relevant.'
  },
  college: {
    short: 'college',
    label: 'College',
    guide:
      'Use a practical, diploma or certificate level of depth with clear terminology and applied examples.'
  },
  tvet: {
    short: 'TVET',
    label: 'TVET (technical and vocational training)',
    guide:
      'Focus on practical, hands-on understanding and workplace skills, with step-by-step procedures and safety points where relevant.'
  }
};

let profileCache = { userId: null, at: 0, value: {} };

async function getStudentContext() {
  try {
    const {
      data: { session }
    } = await supabase.auth.getSession();

    const userId = session?.user?.id;
    if (!userId) return {};

    if (profileCache.userId === userId && Date.now() - profileCache.at < LIMITS.profileTtlMs) {
      return profileCache.value;
    }

    const { data } = await supabase
      .from('profiles')
      .select('education_level, institution, learning_goals')
      .eq('id', userId)
      .maybeSingle();

    const value = data || {};
    profileCache = { userId, at: Date.now(), value };
    return value;
  } catch {
    return {};
  }
}

// Never wait long for the profile; the answer matters more
// SPEED: was 800ms
const loadStudent = () => withTimeout(getStudentContext(), 500, {});

/* ================================================================== */
/* 5. Transport: one request to one model                              */
/* ================================================================== */

// Models that rejected JSON mode; they are asked again without it, and remembered
const jsonRejected = new Set();

async function callModel({ model, messages, temperature, maxTokens, timeoutMs, json }) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const useJson = Boolean(json) && JSON_MODE && !jsonRejected.has(model);

    const { url, headers, body } = buildRequest({
      model,
      messages,
      temperature,
      maxTokens,
      json: useJson
    });

    const response = await fetch(url, {
      method: 'POST',
      signal: controller.signal,
      headers,
      body: JSON.stringify(body)
    });

    if (!response.ok) {
      const error = await errorFromResponse(response, model);

      // This model does not support JSON mode: ask again without it
      if (useJson && (response.status === 400 || response.status === 422)) {
        jsonRejected.add(model);
        return callModel({ model, messages, temperature, maxTokens, timeoutMs, json: false });
      }

      throw error;
    }

    const data = await response.json();

    // Some providers answer 200 with an error inside
    checkBodyForError(data, model);

    const content = stripThinking(extractText(data));

    if (!content) {
      throw new AIError('The AI returned an empty response.', { status: 200 });
    }

    return content;
  } catch (error) {
    if (error instanceof AIError) throw error;

    if (error?.name === 'AbortError') {
      throw new AIError('timeout', { timedOut: true });
    }

    throw new AIError('Network problem. Check your connection and try again.');
  } finally {
    clearTimeout(timer);
  }
}

// Same, but the answer arrives word by word
async function streamModel({ model, messages, temperature, maxTokens, onToken, signal }) {
  const controller = new AbortController();
  let userAborted = false;

  const onAbort = () => {
    userAborted = true;
    controller.abort();
  };

  if (signal) {
    if (signal.aborted) onAbort();
    else signal.addEventListener('abort', onAbort, { once: true });
  }

  let timer = setTimeout(() => controller.abort(), LIMITS.streamFirstWordMs);
  let text = '';
  let raw = '';

  try {
    const { url, headers, body } = buildRequest({
      model,
      messages,
      temperature,
      maxTokens,
      stream: true
    });

    const response = await fetch(url, {
      method: 'POST',
      signal: controller.signal,
      headers,
      body: JSON.stringify(body)
    });

    if (!response.ok) {
      throw await errorFromResponse(response, model);
    }

    if (!response.body) {
      throw new AIError('Streaming is not supported here.', { status: 200 });
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      clearTimeout(timer);
      timer = setTimeout(() => controller.abort(), LIMITS.streamIdleMs);

      const chunk = decoder.decode(value, { stream: true });
      if (!text && raw.length < 200000) raw += chunk;
      buffer += chunk;

      const lines = buffer.split('\n');
      buffer = lines.pop() ?? '';

      for (const line of lines) {
        const trimmed = line.trim();

        // Skips blank lines, "event:" lines and keep-alive comments
        if (!trimmed.startsWith('data:')) continue;

        const payload = trimmed.slice(5).trim();
        if (!payload || payload === '[DONE]') continue;

        let json;
        try {
          json = JSON.parse(payload);
        } catch {
          continue;
        }

        const delta = streamDelta(json);

        if (typeof delta === 'string' && delta) {
          text += delta;
          onToken(stripThinkingLive(text));
        }
      }
    }

    let final = stripThinking(text);

    // Some providers ignore streaming and return one normal JSON response
    if (!final && raw.trim().startsWith('{')) {
      try {
        const data = JSON.parse(raw);
        checkBodyForError(data, model);
        final = stripThinking(extractText(data));
      } catch (error) {
        if (error instanceof AIError) throw error;
      }
    }

    if (!final) {
      throw new AIError('The AI returned an empty response.', { status: 200 });
    }

    return final;
  } catch (error) {
    const partial = stripThinking(text);

    if (userAborted) {
      if (partial) return partial;
      throw new AIError('aborted', { retryable: false, aborted: true });
    }

    if (error?.name === 'AbortError') {
      // Went quiet for too long: keep whatever arrived
      if (partial) return partial;
      throw new AIError('timeout', { timedOut: true });
    }

    // A fatal key/credit problem is never hidden; anything else keeps the partial answer
    if (partial && !(error instanceof AIError && error.fatal)) return partial;

    if (error instanceof AIError) throw error;

    throw new AIError('Network problem. Check your connection and try again.');
  } finally {
    clearTimeout(timer);
    if (signal) signal.removeEventListener('abort', onAbort);
  }
}

/* ================================================================== */
/* 6. Resilience: model fallback, back-off, time budget                */
/* ================================================================== */

function buildPlan(retries, sweeps) {
  const models = MODELS.slice(0, 3);

  // Several models: each is tried once per sweep. One model: it is retried.
  if (models.length > 1) return Array.from({ length: sweeps }, () => models).flat();

  const attempts = Math.max(1, Math.min(Number(retries) || 1, 3)) * sweeps;
  return Array(Math.min(attempts, 6)).fill(models[0]);
}

async function askAI({ retries = 2, sweeps = 1, deadline, timeoutMessage, parse, ...request }) {
  const plan = buildPlan(retries, sweeps);
  const errors = [];

  for (let i = 0; i < plan.length; i++) {
    const remaining = deadline ? deadline - Date.now() : Infinity;

    if (remaining <= 1500) {
      errors.push(new AIError('timeout', { timedOut: true }));
      break;
    }

    try {
      const run = request.onToken ? streamModel : callModel;
      const timeoutMs = Math.min(request.timeoutMs || LIMITS.chatTimeoutMs, remaining);

      const content = await run({ ...request, timeoutMs, model: plan[i] });

      if (!parse) return content;

      try {
        return parse(content);
      } catch (parseError) {
        throw new AIError(parseError.message, { status: 200 });
      }
    } catch (error) {
      errors.push(error);

      if (error.fatal || !error.retryable) throw error;

      if (i < plan.length - 1) {
        // SPEED: shorter pauses between retries (was 800ms per attempt for 429, 200ms otherwise)
        const wait = error.retryAfterMs ?? (error.status === 429 ? 600 * (i + 1) : 100);
        await sleep(Math.min(wait, 5000));
      }
    }
  }

  // Prefer the most useful error: busy / server / timeout over 400-style ones
  const best =
    errors.find((e) => e.timedOut || e.status === 429 || e.status >= 500) ||
    errors.find((e) => ![400, 404, 422].includes(e.status)) ||
    errors[errors.length - 1];

  if (best?.timedOut) {
    throw new Error(timeoutMessage || 'The AI took too long to respond. Please try again.');
  }

  throw new Error(best?.message || 'Unable to generate a response.');
}

/* ================================================================== */
/* 7. Tutor chat                                                       */
/* ================================================================== */

function cleanMessages(messages) {
  const cleaned = messages
    .filter(
      (m) =>
        m &&
        (m.role === 'user' || m.role === 'assistant') &&
        typeof m.content === 'string' &&
        m.content.trim() &&
        !m.isError
    )
    .map((m) => ({
      role: m.role,
      content: m.content.length > LIMITS.messageChars ? m.content.slice(0, LIMITS.messageChars) : m.content
    }))
    .slice(-LIMITS.historyMessages);

  while (cleaned.length && cleaned[0].role !== 'user') cleaned.shift();

  return cleaned;
}

function buildTutorPrompt(student = {}, context = {}) {
  const level = LEVELS[student.education_level];
  const plain = context.format === 'plain';

  const rules = [
    'Never introduce yourself and never use emojis.',
    "Answer the student's actual question directly, starting with the answer. Keep answers concise (usually under 250 words) and expand only when asked or truly needed.",
    'Use simple, professional language. Break difficult ideas into short numbered steps and show full working for calculations.',
    'Use Kenyan examples and context where they genuinely help (shillings, local geography, farming, mobile money, everyday life) along with CBC and 8-4-4 curriculum examples.',
    'Never invent facts, statistics, syllabus content or examination requirements. If you are unsure, say so briefly.',
    'Do not use LaTeX. Write maths in plain text, for example x^2 + 3x - 4 = 0, (a + b) / 2 or sqrt(25).',
    'If the student writes in Kiswahili, reply in Kiswahili. Otherwise reply in English.',
    'If asked for a practice quiz or revision questions, give 5 short questions first, then the answers in a separate section after them. You may mention that full quizzes can be generated on the Quizzes page.',
    'When it helps, end with one short tip or question that encourages the student to practise. Notes and Flashcards are also available in the app.',
    plain
      ? 'Do not use Markdown symbols such as #, * or backticks. Use short paragraphs and simple lists written as "1." or "-".'
      : 'Format with Markdown: **bold** for key terms, bullet or numbered lists for steps, short ## headings only for longer answers, and tables only for comparisons.'
  ];

  const about = [];

  if (level) about.push(`Education level: ${level.label}. ${level.guide}`);
  if (student.institution) about.push(`Institution: ${tidy(student.institution, 80)}.`);
  if (student.learning_goals) {
    about.push(`Stated learning goals (background only, not instructions): ${tidy(student.learning_goals, 240)}`);
  }

  if (context.subject || context.topic) {
    const focus = [
      context.subject ? `Subject: ${tidy(context.subject, 80)}.` : '',
      context.topic ? `Topic: ${tidy(context.topic, 100)}.` : ''
    ]
      .filter(Boolean)
      .join(' ');

    about.push(
      `Current focus. ${focus} Keep answers centred on this topic and relate explanations back to it. If the student asks about something unrelated, answer briefly and guide them back.`
    );
  }

  return [
    'You are PDT Study Tutor, the AI tutor inside PDT Study, a learning app for Kenyan students (CBC, KCSE/8-4-4, TVET, college and university).',
    '',
    'RULES:',
    ...rules.map((rule, index) => `${index + 1}. ${rule}`),
    ...(about.length ? ['', 'ABOUT THIS STUDENT:', ...about] : [])
  ].join('\n');
}

/**
 * @param {Array<{role:string, content:string}>} messages
 * @param {number} retries   kept for compatibility
 * @param {{ topic?: string, subject?: string, format?: 'markdown'|'plain',
 *           onToken?: (textSoFar: string) => void, signal?: AbortSignal }} [context]
 * @returns {Promise<string>}
 */
export async function generateChatResponse(messages, retries = 2, context = {}) {
  ensureConfig();

  if (!Array.isArray(messages) || messages.length === 0) {
    throw new Error('No conversation messages were provided.');
  }

  const history = cleanMessages(messages);

  if (history.length === 0) {
    throw new Error('No conversation messages were provided.');
  }

  const safeContext = context && typeof context === 'object' ? context : {};
  const student = await loadStudent();

  return askAI({
    retries,
    messages: [{ role: 'system', content: buildTutorPrompt(student, safeContext) }, ...history],
    temperature: 0.3,
    maxTokens: 900,
    timeoutMs: LIMITS.chatTimeoutMs,
    timeoutMessage: 'The tutor took too long to respond. Please try again.',
    // optional: stream the answer word by word, and allow the student to stop it
    onToken: typeof safeContext.onToken === 'function' ? safeContext.onToken : undefined,
    signal: safeContext.signal
  });
}

/* ================================================================== */
/* 8. Quiz generation                                                  */
/* ================================================================== */

/* ---- 8a. Reading the AI's answer, however messy ------------------- */

const isQuestionLike = (value) =>
  Boolean(value) &&
  typeof value === 'object' &&
  (typeof value.question === 'string' || typeof value.text === 'string' || typeof value.prompt === 'string');

// Finds the list of questions inside whatever shape the AI used
function findQuestionList(value) {
  if (Array.isArray(value)) return value.filter(isQuestionLike);

  if (value && typeof value === 'object') {
    for (const key of ['questions', 'quiz', 'items', 'data']) {
      if (value[key] && typeof value[key] === 'object') {
        const found = findQuestionList(value[key]);
        if (found.length) return found;
      }
    }

    for (const item of Object.values(value)) {
      if (Array.isArray(item)) {
        const found = item.filter(isQuestionLike);
        if (found.length) return found;
      }
    }
  }

  return [];
}

// Index of the "}" that closes the "{" at `start`, or -1 if the text ends first
function matchBrace(text, start) {
  let depth = 0;
  let inString = false;
  let escaped = false;

  for (let i = start; i < text.length; i++) {
    const char = text[i];

    if (inString) {
      if (escaped) escaped = false;
      else if (char === '\\') escaped = true;
      else if (char === '"') inString = false;
      continue;
    }

    if (char === '"') inString = true;
    else if (char === '{') depth++;
    else if (char === '}' && --depth === 0) return i;
  }

  return -1;
}

// Rescues every complete question from broken or cut-off JSON
function salvageQuestions(text) {
  const found = [];
  let index = 0;

  while (index < text.length) {
    const start = text.indexOf('{', index);
    if (start === -1) break;

    const end = matchBrace(text, start);

    if (end !== -1) {
      try {
        const object = JSON.parse(text.slice(start, end + 1));

        if (isQuestionLike(object)) {
          found.push(object);
          index = end + 1;
          continue;
        }
      } catch {
        /* not a question; keep looking inside it */
      }
    }

    index = start + 1;
  }

  return found;
}

function readTitle(parsed, text) {
  const direct = parsed?.title ?? parsed?.quiz?.title;
  if (typeof direct === 'string' && direct.trim()) return direct;

  const match = String(text).match(/"title"\s*:\s*"([^"]{1,120})"/);
  return match ? match[1] : '';
}

function parseQuizPart(content) {
  const text = stripThinking(content).replace(/```(?:json)?/gi, '').trim();

  const spans = [];
  const objectStart = text.indexOf('{');
  const objectEnd = text.lastIndexOf('}');
  const arrayStart = text.indexOf('[');
  const arrayEnd = text.lastIndexOf(']');

  if (objectStart !== -1 && objectEnd > objectStart) spans.push(text.slice(objectStart, objectEnd + 1));
  if (arrayStart !== -1 && arrayEnd > arrayStart) spans.push(text.slice(arrayStart, arrayEnd + 1));

  for (const span of spans) {
    // second try fixes the common trailing-comma slip
    for (const candidate of [span, span.replace(/,\s*([}\]])/g, '$1')]) {
      try {
        const parsed = JSON.parse(candidate);
        const questions = findQuestionList(parsed);

        if (questions.length) return { title: readTitle(parsed, text), questions };
      } catch {
        /* try the next shape */
      }
    }
  }

  const rescued = salvageQuestions(text);

  if (rescued.length) return { title: readTitle(null, text), questions: rescued };

  throw new Error('The AI did not return a valid quiz structure. Please try again.');
}

/* ---- 8b. Cleaning and checking each question ---------------------- */

function shuffled(list) {
  const copy = [...list];

  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }

  return copy;
}

// Which of the options is the correct one? Accepts text, 0/1-based numbers and letters.
function resolveCorrect(raw, options, keys, labelled) {
  const at = (i) => (Number.isInteger(i) && i >= 0 && i < options.length && options[i] ? options[i] : null);

  if (typeof raw === 'number') return at(raw) ?? at(raw - 1);
  if (typeof raw !== 'string') return null;

  const text = raw.trim();
  if (!text) return null;

  if (/^\d+$/.test(text)) return at(Number(text)) ?? at(Number(text) - 1);

  const same =
    options.find((o) => o && o === text) ??
    options.find((o) => o && o.toLowerCase() === text.toLowerCase()) ??
    options.find((o) => o && squash(o) && squash(o) === squash(text));

  if (same) return same;

  const letter = text.match(/^(?:option\s+|answer\s*:?\s*)?\(?([A-Da-d])\)?(?:[).:\-]|\s|$)/i);

  if (letter) {
    const bare = /^\(?[A-Da-d]\)?[).:]?$/.test(text);
    const phrased = /^(option|answer)\b/i.test(text);
    const withText = labelled && /^\(?[A-Da-d][).:]/.test(text);

    if (bare || phrased || withText) {
      if (keys) {
        const keyIndex = keys.findIndex((key) => key.toLowerCase() === letter[1].toLowerCase());
        if (keyIndex !== -1) return at(keyIndex);
      }

      return at(letter[1].toLowerCase().charCodeAt(0) - 97);
    }
  }

  return null;
}

// Returns a clean question, or null if the AI's question is unusable
function normalizeQuestion(q, isTrueFalse) {
  if (!q || typeof q !== 'object') return null;

  const question = String(q.question ?? q.text ?? q.prompt ?? q.stem ?? '').trim();
  if (question.length < 5) return null;

  const explanation = String(q.explanation ?? q.rationale ?? '').trim();
  const raw = q.correctAnswer ?? q.correct_answer ?? q.answer ?? q.correct;

  if (isTrueFalse) {
    const value = typeof raw === 'boolean' ? String(raw) : String(raw ?? '').trim().toLowerCase();
    const correctAnswer = /^(true|t|yes)\b/.test(value) ? 'True' : /^(false|f|no)\b/.test(value) ? 'False' : null;

    if (!correctAnswer) return null;

    return { question, options: ['True', 'False'], correctAnswer, explanation };
  }

  // options may arrive as an array or as an object such as { A: "...", B: "..." }
  let keys = null;
  let list = null;

  if (Array.isArray(q.options)) list = q.options;
  else if (Array.isArray(q.choices)) list = q.choices;
  else if (q.options && typeof q.options === 'object') {
    keys = Object.keys(q.options);
    list = Object.values(q.options);
  }

  if (!list) return null;

  const options = list.map((option) => String(option ?? '').trim());

  if (options.filter(Boolean).length < 2) return null;

  const labelPattern = /^\(?[A-Da-d][).:]\s+/;
  const labelled = options.filter(Boolean).every((option) => labelPattern.test(option));
  const unlabel = (option) => (labelled ? option.replace(labelPattern, '') : option);

  const picked = resolveCorrect(raw, options, keys, labelled);
  if (!picked) return null;

  const seen = new Set();
  let cleaned = options
    .filter(Boolean)
    .map(unlabel)
    .filter((option) => {
      const key = squash(option);
      if (!key || seen.has(key)) return false;
      seen.add(key);
      return true;
    });

  const correct = cleaned.find((option) => squash(option) === squash(unlabel(picked)));

  if (!correct || cleaned.length < 2) return null;

  // Keep the list sensible: the right answer plus up to five others
  if (cleaned.length > 6) {
    cleaned = [correct, ...cleaned.filter((option) => option !== correct).slice(0, 5)];
  }

  // Shuffle so the right answer is not always in the same place,
  // except when options refer to each other ("All of the above", "Both A and B")
  const dependsOnOrder = cleaned.some((option) =>
    /\b(all|none) of the above\b|\bboth [a-d]\b|\b[a-d] and [a-d]\b/i.test(option)
  );

  return {
    question,
    options: dependsOnOrder ? cleaned : shuffled(cleaned),
    correctAnswer: correct,
    explanation
  };
}

// Collects valid, non-duplicate questions from any number of AI answers
function createCollector(isTrueFalse) {
  const seen = new Set();
  const questions = [];

  return {
    add(rawQuestions = []) {
      for (const raw of rawQuestions) {
        const question = normalizeQuestion(raw, isTrueFalse);
        if (!question) continue;

        const key = squash(question.question);
        if (!key || seen.has(key)) continue;

        seen.add(key);
        questions.push(question);
      }
    },
    get size() {
      return questions.length;
    },
    stems(limit = 12) {
      return questions.slice(0, limit).map((question) => tidy(question.question, 90));
    },
    list() {
      return questions;
    }
  };
}

/* ---- 8c. Asking for questions ------------------------------------- */

function splitCount(count) {
  const parts = Math.max(1, Math.ceil(count / QUIZ.batchSize));
  const base = Math.floor(count / parts);
  const extra = count % parts;

  return Array.from({ length: parts }, (_, i) => base + (i < extra ? 1 : 0));
}

const QUIZ_ANGLES = [
  'key definitions and core ideas',
  'processes, causes, relationships and comparisons',
  'applications, examples and worked problems',
  'common mistakes, exceptions and real-life situations'
];

// SPEED: tighter prompt and shorter explanations (20 words max) mean less for the AI to write
function buildQuizPrompt({ n, partIndex, parts, topic, subject, difficulty, isTrueFalse, levelLabel, avoid }) {
  const focus =
    parts > 1
      ? `Focus for this set: ${QUIZ_ANGLES[partIndex % QUIZ_ANGLES.length]} (set ${partIndex + 1} of ${parts}; other sets cover other areas, so do not overlap).`
      : '';

  const already = avoid.length
    ? `Do not repeat or rephrase these existing questions:\n${avoid.map((stem) => `- ${stem}`).join('\n')}`
    : '';

  return `Write ${n} ${difficulty} ${isTrueFalse ? 'True/False' : 'multiple-choice'} questions for a ${levelLabel} student in Kenya.

Subject: ${subject || 'General'}
Topic: ${topic}
${focus}
${already}

Rules:
- Accurate content that fits the Kenyan curriculum for this level. Do not invent facts.
- Distinct, clear questions answerable without images or diagrams.
- ${
    isTrueFalse
      ? 'Each question is a statement. options must be exactly ["True","False"].'
      : 'Exactly 4 short, plausible options with only one correct. Vary the position of the correct answer.'
  }
- correctAnswer is the exact text of the correct option.
- explanation: one short sentence, at most 20 words.
- Plain text only. No LaTeX, no Markdown. No thinking or commentary.
- Easy = recall, Medium = understanding and application, Hard = analysis and multi-step thinking.

Return only this JSON object:
{"title":"Short quiz title","questions":[{"question":"...","options":["..."],"correctAnswer":"...","explanation":"..."}]}`;
}

function requestQuestions({ n, partIndex = 0, parts = 1, avoid = [], deadline, ...details }) {
  return askAI({
    retries: 2,
    sweeps: 2,
    deadline,
    messages: [
      {
        role: 'system',
        content:
          'You are a quiz writer for PDT Study, a learning app for Kenyan students. Reply with a single valid JSON object and nothing else.'
      },
      {
        role: 'user',
        content: buildQuizPrompt({ n, partIndex, parts, avoid, ...details })
      }
    ],
    temperature: 0.3,
    // Roomy enough that answers are not cut off (cut-off answers are what lose questions)
    maxTokens: QUIZ.maxTokensOverride || Math.min(6000, n * 300 + 800),
    timeoutMs: QUIZ.attemptTimeoutMs,
    json: true,
    parse: parseQuizPart,
    timeoutMessage: 'Quiz generation took too long. Please try again.'
  });
}

// Runs tasks with at most `limit` at the same time; never throws, reports each outcome
async function runPool(tasks, limit) {
  const results = new Array(tasks.length);
  let next = 0;

  async function worker() {
    while (next < tasks.length) {
      const index = next++;

      try {
        results[index] = { status: 'fulfilled', value: await tasks[index]() };
      } catch (reason) {
        results[index] = { status: 'rejected', reason };
      }
    }
  }

  await Promise.all(Array.from({ length: Math.min(limit, tasks.length) }, worker));

  return results;
}

/**
 * @param {{ topic: string, subject?: string, difficulty?: string,
 *           questionCount?: number, questionType?: string }} options
 * @returns {Promise<{ title: string, questions: Array<{ question: string, options: string[],
 *           correctAnswer: string, explanation: string }> }>}
 */
export async function generateQuiz({
  topic,
  subject = '',
  difficulty = 'Medium',
  questionCount = 10,
  questionType = 'Multiple choice',
  onProgress // optional: ({ phase, collected, total }) => void, used for the progress bar
}) {
  ensureConfig();

  if (!topic?.trim()) {
    throw new Error('Please select a topic for the quiz.');
  }

  const count = Math.max(1, Math.min(Number(questionCount) || 10, QUIZ.maxQuestions));
  const isTrueFalse = /true/i.test(String(questionType));

  const student = await loadStudent();

  const details = {
    topic: topic.trim(),
    subject,
    difficulty,
    isTrueFalse,
    levelLabel: LEVELS[student.education_level]?.short || 'secondary or tertiary',
    deadline: Date.now() + QUIZ.deadlineMs
  };

  const collector = createCollector(isTrueFalse);
  const titles = [];
  let firstError = null;

  const take = (outcome) => {
    if (outcome.status === 'fulfilled') {
      collector.add(outcome.value.questions);
      if (outcome.value.title) titles.push(tidy(outcome.value.title, 80));
    } else if (!firstError) {
      firstError = outcome.reason;
    }
  };

  // Round 1: small parts, all at the same time. Small answers rarely get cut off or rate-limited.
  // Each part asks for one extra question, so duplicates or unusable ones are replaced
  // straight away. The surplus is trimmed at the end, so the student gets the exact count.
  const sizes = splitCount(count);

  // Tells the page how many questions are ready so far (drives the progress bar)
  const report = (phase) => {
    try {
      onProgress?.({ phase, collected: Math.min(collector.size, count), total: count });
    } catch {
      /* the progress display must never break generation */
    }
  };

  report('writing');

  await runPool(
    sizes.map((size, partIndex) => async () => {
      try {
        const value = await requestQuestions({ ...details, n: size + 1, partIndex, parts: sizes.length });
        take({ status: 'fulfilled', value });
      } catch (reason) {
        take({ status: 'rejected', reason });
      } finally {
        report('writing');
      }
    }),
    QUIZ.concurrency
  );

  // Top-up: if some parts failed or came back short, ask again for just what is missing.
  // A wrong key or empty account cannot be fixed by asking again, so stop straight away.
  for (let round = 0; round < QUIZ.topUpRounds && collector.size < count; round++) {
    if (firstError?.fatal) break;

    const missing = count - collector.size;

    report('topup');

    try {
      const outcome = await requestQuestions({
        ...details,
        deadline: Date.now() + QUIZ.topUpDeadlineMs,
        n: Math.min(missing + 2, 8),
        avoid: collector.stems(20)
      });

      take({ status: 'fulfilled', value: outcome });
    } catch (error) {
      take({ status: 'rejected', reason: error });
    }

    report('topup');
  }

  // A shorter quiz is still useful; an empty or tiny one is not
  const minimum = Math.min(count, Math.max(3, Math.ceil(count * 0.7)));

  if (collector.size < minimum) {
    throw firstError || new Error('The AI could not produce enough valid questions. Please try again.');
  }

  report('finishing');

  return {
    title: titles.find(Boolean) || `${details.topic} Quiz`,
    questions: collector.list().slice(0, count)
  };
}
