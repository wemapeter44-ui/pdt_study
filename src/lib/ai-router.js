// src/lib/ai-router.js
// Fast, direct Gemini integration for PDT Study.

import { supabase } from './supabase';

const GEMINI_API_URL = 'https://generativelanguage.googleapis.com/v1beta/models';
const FAST_MODEL = 'gemini-3.8-flash'; // Google's fast, stable model
const FALLBACK_MODEL = 'gemini-3.1-flash-lite'; // Faster fallback
const API_KEY = import.meta.env.VITE_GEMINI_API_KEY;

const CHAT_TIMEOUT_MS = 20000;
const QUIZ_TIMEOUT_MS = 40000;

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

function ensureKey() {
  if (!API_KEY) throw new Error('Gemini API key is missing. Check your .env file.');
}

function statusMessage(status) {
  if (status === 401 || status === 403) return 'API key rejected.';
  if (status === 429) return 'Too many requests. Please wait a moment.';
  if (status >= 500) return 'Gemini is currently busy. Please try again.';
  return `AI request failed (${status}).`;
}

async function callModel({ messages, temperature, maxTokens, timeoutMs, json, model = FAST_MODEL }) {
  ensureKey();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const systemMsg = messages.find(m => m.role === 'system')?.content || '';
    const chatHistory = messages.filter(m => m.role !== 'system');

    const body = {
      systemInstruction: { parts: [{ text: systemMsg }] },
      contents: chatHistory.map(m => ({
        role: m.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: m.content }]
      })),
      generationConfig: {
        temperature,
        maxOutputTokens: maxTokens,
        ...(json ? { responseMimeType: 'application/json' } : {})
      }
    };

    const response = await fetch(`${GEMINI_API_URL}/${model}:generateContent?key=${API_KEY}`, {
      method: 'POST',
      signal: controller.signal,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    });

    if (!response.ok) throw new Error(statusMessage(response.status));

    const data = await response.json();
    if (data?.error) throw new Error(data.error.message || 'AI error');

    const content = data?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!content) throw new Error('The AI returned an empty response.');
    return content;
  } catch (error) {
    if (error.name === 'AbortError') throw new Error('The AI took too long to respond.');
    throw error;
  } finally {
    clearTimeout(timer);
  }
}

async function askWithFallback({ json, ...request }) {
  try {
    return await callModel({ ...request, json });
  } catch (primaryErr) {
    console.warn('Primary Gemini model failed, trying fallback:', primaryErr.message);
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

export async function generateChatResponse(messages, context = {}) {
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
/* Quiz Generation                                                     */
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
  const hasCorrect = q.options.includes(correct);
  if (!hasCorrect) return null;
  return { question: q.question, options: q.options, correctAnswer: correct, explanation: q.explanation || '' };
}

export async function generateQuiz({ topic, subject = '', difficulty = 'Medium', questionCount = 5, questionType = 'Multiple choice' }) {
  ensureKey();
  const isTrueFalse = /true/i.test(questionType);
  
  const prompt = `Write ${questionCount} ${difficulty} ${isTrueFalse ? 'True/False' : 'multiple-choice'} questions for a student.
Subject: ${subject}
Topic: ${topic}
You must return ONLY valid JSON. Do not include any Markdown, code blocks, or explanations.
Format:
{"title":"Quiz Title","questions":[{"question":"...","options":["Option 1","Option 2","Option 3","Option 4"],"correctAnswer":"Option 1","explanation":"..."}]}`;

  const content = await askWithFallback({
    messages: [{ role: 'user', content: prompt }],
    temperature: 0.3,
    maxTokens: 2000,
    timeoutMs: QUIZ_TIMEOUT_MS,
    json: true
  });

  const raw = extractQuizJSON(content);
  const questions = raw.questions.map(q => normalizeQuestion(q, isTrueFalse)).filter(Boolean);
  if (questions.length === 0) throw new Error('The AI returned invalid questions. Please try again.');
  return { title: raw.title || 'Quiz', questions };
}
