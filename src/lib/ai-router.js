// src/lib/ai-router.js
import { supabase } from './supabase';

const API_URL = 'https://openrouter.ai/api/v1/chat/completions';
const MODEL = 'liquid/lfm-3-1.7b:free'; // Supports JSON mode reliably
const API_KEY = import.meta.env.VITE_OPENROUTER_API_KEY;

function ensureKey() {
  if (!API_KEY) throw new Error('OpenRouter API key is missing.');
}

async function callModel({ messages, temperature, maxTokens, json, retries = 3 }) {
  ensureKey();
  
  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      const body = { model: MODEL, messages, temperature, max_tokens: maxTokens };
      if (json) body.response_format = { type: 'json_object' };

      const response = await fetch(API_URL, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${API_KEY}`,
          'Content-Type': 'application/json',
          'HTTP-Referer': window.location.origin,
          'X-Title': 'PDT Study'
        },
        body: JSON.stringify(body)
      });

      if (!response.ok) throw new Error(`AI request failed (${response.status})`);
      
      const data = await response.json();
      if (data?.error) throw new Error(data.error.message || 'AI error');
      
      const content = data?.choices?.[0]?.message?.content;
      
      // Empty response = retry
      if (!content || !content.trim()) {
        console.warn(`Empty response on attempt ${attempt}/${retries}. Retrying...`);
        if (attempt < retries) {
          await new Promise(r => setTimeout(r, 1000 * attempt)); // Backoff
          continue;
        }
        throw new Error('The AI returned an empty response after multiple attempts. Please try again.');
      }
      
      return content;
    } catch (err) {
      if (attempt === retries) throw err;
      console.warn(`Attempt ${attempt} failed: ${err.message}. Retrying...`);
      await new Promise(r => setTimeout(r, 1000 * attempt));
    }
  }
}

export async function generateChatResponse(messages) {
  return callModel({
    messages,
    temperature: 0.3,
    maxTokens: 1000
  });
}

export async function generateQuiz({ topic, subject = '', difficulty = 'Medium', questionCount = 5, questionType = 'Multiple choice' }) {
  const isTrueFalse = /true/i.test(questionType);
  
  const prompt = `Write ${questionCount} ${difficulty} ${isTrueFalse ? 'True/False' : 'multiple-choice'} questions for a student.
Subject: ${subject}
Topic: ${topic}
You must return ONLY valid JSON. Do not include any Markdown, code blocks, or explanations.
Format:
{"title":"Quiz Title","questions":[{"question":"...","options":["Option 1","Option 2","Option 3","Option 4"],"correctAnswer":"Option 1","explanation":"..."}]}`;

  const content = await callModel({
    messages: [{ role: 'user', content: prompt }],
    temperature: 0.3,
    maxTokens: 2000,
    json: true,
    retries: 3
  });

  const cleaned = content.replace(/```json/gi, '').replace(/```/g, '').trim();
  const firstBrace = cleaned.indexOf('{');
  const lastBrace = cleaned.lastIndexOf('}');
  if (firstBrace === -1 || lastBrace === -1) throw new Error('Invalid quiz JSON.');
  
  const raw = JSON.parse(cleaned.slice(firstBrace, lastBrace + 1));
  const questions = raw.questions.map(q => {
    const correct = q.correctAnswer || q.correct_answer || q.answer;
    if (!correct || !q.options.includes(correct)) return null;
    return { question: q.question, options: q.options, correctAnswer: correct, explanation: q.explanation || '' };
  }).filter(Boolean);

  if (questions.length === 0) throw new Error('The AI returned invalid questions. Please try again.');
  return { title: raw.title || 'Quiz', questions };
}
