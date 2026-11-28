// src/lib/ai-router.js
// Full OpenRouter integration with parallel quiz generation and fallback.

import { supabase } from './supabase';

const API_URL = 'https://openrouter.ai/api/v1/chat/completions';
const MODEL = 'nvidia/nemotron-3.5-super-vl:free';
const FALLBACK_MODEL = 'openrouter/free';
const API_KEY = import.meta.env.VITE_OPENROUTER_API_KEY;

const CHAT_TIMEOUT_MS = 30000;
const QUIZ_TIMEOUT_MS = 45000;

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

function ensureKey() {
  if (!API_KEY) throw new Error('OpenRouter API key is missing.');
}

function statusMessage(status) {
  if (status === 401 || status === 403) return 'API key rejected.';
  if (status === 429) return 'Too many requests. Please wait.';
  if (status >= 500) return 'The AI service is busy. Please try again.';
  return `AI request failed (${status}).`;
}

async function callModel({ messages, temperature, maxTokens, timeoutMs, json, model = MODEL }) {
  ensureKey();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const body = { model, messages, temperature, max_tokens: maxTokens };
    if (json) body.response_format = { type: 'json_object' };

    const response = await fetch(API_URL, {
      method: 'POST',
      signal: controller.signal,
      headers: {
        Authorization: `Bearer ${API_KEY}`,
        'Content-Type': 'application/json',
        'HTTP-Referer': window.location.origin,
        'X-Title': 'PDT Study'
      },
      body: JSON.stringify(body)
    });

    if (!response.ok) throw new Error(statusMessage(response.status));

    const data = await response.json();
    if (data?.error) throw new Error(data.error.message || 'AI error');

    const content = data?.choices?.[0]?.message?.content;
    if (!content) throw new Error('The AI returned an empty response.');
    return content;
  } catch (error) {
    if (error.name === 'AbortError') throw new Error('The AI took too long.');
    throw error;
  } finally {
    clearTimeout(timer);
  }
}

async function askWithFallback({ json, ...request }) {
  try {
    return await callModel({ ...request, json });
  } catch (primaryErr) {
    console.warn('Primary model failed, trying fallback:', primaryErr.message);
    try {
      return await callModel({ ...request, json, model: FALLBACK_MODEL });
    } catch (fallbackErr) {
      throw new Error(fallbackErr.message || primaryErr.message);
    }
  }
}

/* ------------------------------------------------------------------ */
/* Tutor Chat                                                          */
/* ------------------------------------------------------------------ */

function cleanMessages(messages) {
  return messages
    .filter((m) => m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string' && m.content.trim())
    .map((m) => ({ role: m.role, content: m.content.slice(0, 3000) }))
    .slice(-12);
}

function buildTutorPrompt(student = {}) {
  return [
    'You are PDT Study Tutor. Answer directly. No introductions, no emojis. Be concise.',
    'Use Markdown. No LaTeX.',
    student.education_level ? `Student level: ${student.education_level}.` : '',
    student.institution ? `Institution: ${student.institution}` : ''
  ].filter(Boolean).join('\n');
}

export async function generateChatResponse(messages, retries = 2, context = {}) {
  ensureKey();
  const history = cleanMessages(messages);
  if (history.length === 0) throw new Error('No conversation messages were provided.');

  return askWithFallback({
    messages: [{ role: 'system', content: buildTutorPrompt(context.student || {}) }, ...history],
    temperature: 0.3,
    maxTokens: 1000,
    timeoutMs: CHAT_TIMEOUT_MS
  });
}

/* ------------------------------------------------------------------ */
/* Quiz Generation (Parallel)                                          */
/* ------------------------------------------------------------------ */

function extractQuizJSON(content) {
  const cleaned = String(content).replace(/```json/gi, '').replace(/```/g, '').trim();
  const firstBrace = cleaned.indexOf('{');
  const lastBrace = cleaned.lastIndexOf('}');
  if (firstBrace === -1 || lastBrace === -1) throw new Error('Invalid quiz JSON format.');
  return JSON.parse(cleaned.slice(firstBrace, lastBrace + 1));
}

function normalizeQuestion(q, isTrueFalse) {
  if (!q || !q.question || !Array.isArray(q.options)) return null;
  const correct = q.correctAnswer || q.correct_answer || q.answer;
  if (!correct) return null;
  // Ensure correct answer is in options
  const hasCorrect = q.options.includes(correct);
  if (!hasCorrect) return null;
  return { question: q.question, options: q.options, correctAnswer: correct, explanation: q.explanation || '' };
}

function splitCount(count) {
  const parts = Math.max(1, Math.ceil(count / 7));
  const base = Math.floor(count / parts);
  const extra = count % parts;
  return Array.from({ length: parts }, (_, i) => base + (i < extra ? 1 : 0));
}

function buildQuizPrompt({ n, partIndex, parts, topic, subject, difficulty, isTrueFalse }) {
  const angles = ['key definitions and core ideas', 'processes, causes, relationships and comparisons', 'applications, examples and worked problems'];
  return `Write ${n} ${difficulty} ${isTrueFalse ? 'True/False' : 'multiple-choice'} questions for a Kenyan student.
Subject: ${subject || 'General'}
Topic: ${topic}
${parts > 1 ? `Focus: ${angles[partIndex % angles.length]} (set ${partIndex + 1} of ${parts}; do not overlap).` : ''}
Rules:
- Use accurate content fitting the Kenyan curriculum. Do not invent facts.
- ${isTrueFalse ? 'Each question is a statement. options must be ["True","False"].' : 'Each question has exactly 4 plausible options and only one is correct.'}
- correctAnswer must be the exact text of the correct option.
- explanation: one or two short sentences, max 30 words.
- Plain text only. No LaTeX, no Markdown.
Return ONLY this JSON object:
{"title":"Short quiz title","questions":[{"question":"...","options":["..."],"correctAnswer":"...","explanation":"..."}]}`;
}

export async function generateQuiz({ topic, subject = '', difficulty = 'Medium', questionCount = 10, questionType = 'Multiple choice' }) {
  ensureKey();
  if (!topic?.trim()) throw new Error('Please provide a topic.');

  const count = Math.max(1, Math.min(Number(questionCount) || 10, 20));
  const isTrueFalse = /true/i.test(String(questionType));
  const sizes = splitCount(count);
  const parts = sizes.length;

  const settled = await Promise.allSettled(
    sizes.map((size, partIndex) => {
      const n = parts > 1 ? size + 1 : size;
      return askWithFallback({
        messages: [
          { role: 'system', content: 'You are a quiz writer. Reply with a single valid JSON object.' },
          { role: 'user', content: buildQuizPrompt({ n, partIndex, parts, topic: topic.trim(), subject, difficulty, isTrueFalse }) }
        ],
        temperature: 0.3,
        maxTokens: Math.min(4000, n * 220 + 300),
        timeoutMs: QUIZ_TIMEOUT_MS,
        json: true
      });
    })
  );

  const succeeded = settled.filter(r => r.status === 'fulfilled').map(r => r.value);
  if (succeeded.length === 0) throw new Error(settled[0]?.reason?.message || 'Quiz generation failed.');

  const seen = new Set();
  const questions = [];
  for (const raw of succeeded) {
    try {
      const quiz = extractQuizJSON(raw);
      if (!quiz.questions) continue;
      for (const q of quiz.questions) {
        const normalized = normalizeQuestion(q, isTrueFalse);
        if (!normalized) continue;
        const key = normalized.question.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
        if (seen.has(key)) continue;
        seen.add(key);
        questions.push(normalized);
      }
    } catch (e) {
      console.warn('Failed to parse quiz part:', e.message);
    }
  }

  if (questions.length === 0) throw new Error('The AI returned invalid questions. Please try again.');

  const title = extractQuizJSON(succeeded[0]).title || `${topic.trim()} Quiz`;

  return { title, questions: questions.slice(0, count) };
}
