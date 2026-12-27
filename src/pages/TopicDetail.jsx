import {
  useEffect, useState, useRef, useCallback, memo
} from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft, Plus, MessageSquare, Menu, X, GraduationCap,
  PanelLeftClose, PanelLeftOpen, AlertCircle, Sparkles, ArrowUp, ArrowDown,
  BookOpen, Check, Copy, NotebookPen, RotateCcw, Square
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import { generateChatResponse } from '../lib/ai-router';

/* ---------- chat interface (built into this file) ---------- */

const glass =
  'bg-white/90 backdrop-blur-xl border border-white/70 shadow-[0_12px_32px_-16px_rgba(91,75,214,0.28)] text-slate-900';

const styles = `
@keyframes ck-rise { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: none; } }
@keyframes ck-pop { from { opacity: 0; transform: scale(.96) translateY(8px); } to { opacity: 1; transform: none; } }
@keyframes ck-fade { from { opacity: 0; } to { opacity: 1; } }
@keyframes ck-dot { 0%,80%,100% { transform: translateY(0); opacity: .35; } 40% { transform: translateY(-4px); opacity: 1; } }
@keyframes ck-blink { to { visibility: hidden; } }
@keyframes ck-skel { from { background-position: 200% 0; } to { background-position: -200% 0; } }

.ck-rise { animation: ck-rise .4s cubic-bezier(.2,.7,.2,1) both; }
.ck-pop { animation: ck-pop .22s cubic-bezier(.2,.7,.2,1) both; }
.ck-fade { animation: ck-fade .22s ease both; }
.ck-dot { animation: ck-dot 1.2s ease-in-out infinite; }
.ck-caret {
  display: inline-block; width: 7px; height: 1.05em; margin-left: 3px; vertical-align: -0.18em;
  background: #8B7CF6; border-radius: 2px; animation: ck-blink 1s steps(2, start) infinite;
}
.ck-skel {
  background: linear-gradient(90deg, rgba(124,108,240,.08) 25%, rgba(124,108,240,.18) 50%, rgba(124,108,240,.08) 75%);
  background-size: 200% 100%; animation: ck-skel 1.6s ease-in-out infinite;
}
.ck-scroll::-webkit-scrollbar { width: 6px; }
.ck-scroll::-webkit-scrollbar-thumb { background: rgba(124,108,240,.2); border-radius: 6px; }

.ck-md {
  font-size: 14.5px;
  line-height: 1.7;
  color: #334155;
  overflow-wrap: anywhere;
  word-break: break-word;
  max-width: 100%;
}
.ck-md * { max-width: 100%; box-sizing: border-box; }
.ck-md > :first-child { margin-top: 0; }
.ck-md > :last-child { margin-bottom: 0; }
.ck-md p { margin: .65em 0; }
.ck-md h1, .ck-md h2, .ck-md h3, .ck-md h4 { color: #0F172A; font-weight: 600; line-height: 1.3; margin: 1em 0 .45em; }
.ck-md h1 { font-size: 1.2em; } .ck-md h2 { font-size: 1.12em; } .ck-md h3, .ck-md h4 { font-size: 1em; }
.ck-md strong { color: #0F172A; font-weight: 600; }
.ck-md a { color: #6D5CE8; text-decoration: underline; text-underline-offset: 3px; word-break: break-all; }
.ck-md ul, .ck-md ol { margin: .65em 0; padding-left: 1.35em; }
.ck-md ul { list-style: disc; } .ck-md ol { list-style: decimal; }
.ck-md li { margin: .25em 0; } .ck-md li::marker { color: #8B7CF6; }
.ck-md blockquote { margin: .8em 0; padding: .1em 0 .1em 1em; border-left: 3px solid #8B7CF6; color: #64748B; }
.ck-md code { background: rgba(124,108,240,.1); color: #5B4BD6; padding: .15em .4em; border-radius: 6px; font-size: .88em; word-break: break-word; }
.ck-md pre {
  margin: .8em 0; padding: 12px 14px; background: #F8F7FF; border: 1px solid #E4DDFF;
  border-radius: 12px; overflow-x: auto; max-width: 100%; white-space: pre;
}
.ck-md pre code { background: none; padding: 0; color: #1E293B; white-space: pre; word-break: normal; }
.ck-md table { display: block; overflow-x: auto; border-collapse: collapse; margin: .8em 0; font-size: .92em; max-width: 100%; }
.ck-md th, .ck-md td { border: 1px solid #E4DDFF; padding: 7px 10px; text-align: left; }
.ck-md th { background: #F8F7FF; color: #0F172A; font-weight: 600; }
.ck-md hr { border: 0; border-top: 1px solid #E4DDFF; margin: 1em 0; }

@media (prefers-reduced-motion: reduce) {
  .ck-rise, .ck-pop, .ck-fade, .ck-dot, .ck-caret, .ck-skel { animation: none !important; }
}
`;

function ChatStyles() { return <style>{styles}</style>; }

function ChatBackdrop() {
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 overflow-hidden">
      <div className="absolute -top-40 -left-32 h-[30rem] w-[30rem] rounded-full bg-[#C4B5FD]/40 blur-[100px]" />
      <div className="absolute top-1/3 -right-40 h-[26rem] w-[26rem] rounded-full bg-[#8B7CF6]/25 blur-[100px]" />
      <div className="absolute -bottom-44 left-1/3 h-[24rem] w-[24rem] rounded-full bg-[#A5B4FC]/25 blur-[100px]" />
    </div>
  );
}

/* ---------- helpers ---------- */

async function copyText(text) {
  try { await navigator.clipboard.writeText(text); return true; } catch {
    try {
      const area = document.createElement('textarea');
      area.value = text;
      area.setAttribute('readonly', '');
      area.style.position = 'fixed';
      area.style.opacity = '0';
      document.body.appendChild(area);
      area.select();
      const ok = document.execCommand('copy');
      document.body.removeChild(area);
      return ok;
    } catch { return false; }
  }
}

function Skeleton({ className = '' }) {
  return <span aria-hidden className={`ck-skel block rounded-lg ${className}`} />;
}

const Markdown = memo(function Markdown({ text }) {
  return (
    <div className="ck-md">
      <ReactMarkdown remarkPlugins={[remarkGfm]}>{text}</ReactMarkdown>
    </div>
  );
});

/* ---------- messages ---------- */

function TutorAvatar() {
  return (
    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#8B7CF6] to-[#5B4BD6] text-white shadow-md shadow-violet-500/25">
      <BookOpen size={15} />
    </div>
  );
}

function ActionButton({ icon: Icon, label, onClick, disabled, active }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      title={label}
      aria-label={label}
      className={`inline-flex items-center gap-1 rounded-full border border-violet-100 bg-white px-2 py-1 text-[11px] transition hover:bg-violet-50 hover:text-violet-700 disabled:opacity-40 ${
        active ? 'text-emerald-600' : 'text-slate-500'
      }`}
    >
      <Icon size={13} />
      <span className="hidden sm:inline">{label}</span>
    </button>
  );
}

function Message({ msg, isLast, busy, streaming, onRedo, onSaveNote }) {
  const isUser = msg.role === 'user';
  const [copied, setCopied] = useState(false);
  const [saved, setSaved] = useState(false);
  const timer = useRef(null);

  useEffect(() => () => clearTimeout(timer.current), []);

  async function handleCopy() {
    const ok = await copyText(msg.content);
    if (!ok) return;
    setCopied(true);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setCopied(false), 1600);
  }

  async function handleSave() {
    const ok = await onSaveNote?.(msg);
    if (ok) setSaved(true);
  }

  if (isUser) {
    return (
      <div className="ck-rise flex justify-end">
        <div className="max-w-[85%] whitespace-pre-wrap break-words rounded-2xl rounded-tr-md bg-gradient-to-br from-[#8B7CF6] to-[#5B4BD6] px-3.5 py-2.5 text-left text-[14px] leading-6 text-white shadow-md shadow-violet-500/20 sm:max-w-[78%]">
          {msg.content}
        </div>
      </div>
    );
  }

  if (msg.isError) {
    return (
      <div className="ck-rise flex gap-2.5 sm:gap-3">
        <TutorAvatar />
        <div className="min-w-0 flex-1 rounded-2xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-[13px] text-rose-700">
          <div className="flex items-start gap-2">
            <AlertCircle size={15} className="mt-0.5 shrink-0 text-rose-500" />
            <span>{msg.content}</span>
          </div>
          {isLast && onRedo && (
            <button
              type="button"
              onClick={onRedo}
              disabled={busy}
              className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-white px-2.5 py-1 text-[11px] font-medium text-rose-700 transition hover:bg-rose-100 disabled:opacity-50"
            >
              <RotateCcw size={12} /> Try again
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="ck-rise group flex gap-2.5 sm:gap-3">
      <TutorAvatar />
      <div className="min-w-0 flex-1 overflow-hidden">
        <div className={`${glass} rounded-2xl rounded-tl-md px-3.5 py-3 sm:px-4`}>
          <Markdown text={msg.content} />
          {streaming && <span className="ck-caret" aria-hidden />}
        </div>

        {!streaming && (
          <div
            className={`mt-1.5 flex flex-wrap items-center gap-1 transition-opacity focus-within:opacity-100 ${
              isLast ? 'opacity-100' : 'opacity-100 sm:opacity-0 sm:group-hover:opacity-100'
            }`}
          >
            <ActionButton icon={copied ? Check : Copy} label={copied ? 'Copied' : 'Copy'} onClick={handleCopy} active={copied} />
            {onSaveNote && (
              <ActionButton icon={saved ? Check : NotebookPen} label={saved ? 'Saved' : 'Save to notes'} onClick={handleSave} disabled={saved} active={saved} />
            )}
            {isLast && onRedo && (
              <ActionButton icon={RotateCcw} label="Regenerate" onClick={onRedo} disabled={busy} />
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function TypingIndicator({ label = 'Thinking...' }) {
  return (
    <div className="ck-fade flex items-center gap-2.5 sm:gap-3">
      <TutorAvatar />
      <div className={`${glass} flex items-center gap-2.5 rounded-2xl rounded-tl-md px-3.5 py-2.5 text-[13px] text-slate-600`}>
        <span className="flex items-center gap-1" aria-hidden>
          {[0, 1, 2].map((n) => (
            <span key={n} className="ck-dot h-1.5 w-1.5 rounded-full bg-violet-500" style={{ animationDelay: `${n * 0.15}s` }} />
          ))}
        </span>
        {label}
      </div>
    </div>
  );
}

function ChatSkeleton() {
  return (
    <div className="space-y-5" aria-busy="true" aria-label="Loading conversation">
      <div className="flex justify-end"><Skeleton className="h-10 w-2/3 max-w-xs !rounded-2xl" /></div>
      {[1, 2].map((n) => (
        <div key={n} className="flex gap-2.5 sm:gap-3">
          <Skeleton className="h-8 w-8 shrink-0 !rounded-xl" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-3 w-11/12" />
            <Skeleton className="h-3 w-full" />
            <Skeleton className="h-3 w-3/4" />
          </div>
        </div>
      ))}
    </div>
  );
}

/* ---------- scroll ---------- */

function ChatScroll({ children, resetKey, count, tick }) {
  const ref = useRef(null);
  const stick = useRef(true);
  const [showJump, setShowJump] = useState(false);

  const onScroll = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    const distance = el.scrollHeight - el.scrollTop - el.clientHeight;
    stick.current = distance < 100;
    setShowJump(distance > 280);
  }, []);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    stick.current = true;
    el.scrollTop = el.scrollHeight;
  }, [resetKey]);

  useEffect(() => {
    const el = ref.current;
    if (el && stick.current) el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
  }, [count]);

  useEffect(() => {
    const el = ref.current;
    if (el && stick.current) el.scrollTop = el.scrollHeight;
  }, [tick]);

  return (
    <div className="relative min-h-0 flex-1 overflow-hidden">
      <section ref={ref} onScroll={onScroll} className="ck-scroll h-full overflow-y-auto overflow-x-hidden">
        {children}
      </section>

      {showJump && (
        <button
          type="button"
          onClick={() => {
            stick.current = true;
            ref.current?.scrollTo({ top: ref.current.scrollHeight, behavior: 'smooth' });
          }}
          aria-label="Scroll to latest message"
          className="ck-pop absolute bottom-3 left-1/2 flex h-8 w-8 -translate-x-1/2 items-center justify-center rounded-full border border-violet-100 bg-white text-slate-600 shadow-[0_10px_24px_-10px_rgba(91,75,214,0.5)] transition hover:bg-violet-50 hover:text-violet-700"
        >
          <ArrowDown size={15} />
        </button>
      )}
    </div>
  );
}

/* ---------- empty ---------- */

const TINTS = [
  { tile: 'border-violet-200 bg-violet-100 text-violet-600' },
  { tile: 'border-sky-200 bg-sky-100 text-sky-600' },
  { tile: 'border-amber-200 bg-amber-100 text-amber-600' },
  { tile: 'border-emerald-200 bg-emerald-100 text-emerald-600' }
];

function EmptyState({ heading, subtitle, suggestions = [], onPick, disabled }) {
  return (
    <div className="mx-auto flex min-h-full w-full flex-col justify-center py-4">
      <div className="ck-rise mb-5">
        <div className="relative mb-3.5 h-11 w-11">
          <div className="absolute inset-0 rounded-xl bg-violet-300/50 blur-lg" />
          <div className="relative flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-[#8B7CF6] to-[#5B4BD6] shadow-md shadow-violet-500/30">
            <BookOpen size={20} className="text-white" />
          </div>
        </div>
        <h2 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">{heading}</h2>
        {subtitle && <p className="mt-1.5 max-w-lg text-xs leading-6 text-slate-500 sm:text-sm">{subtitle}</p>}
      </div>

      {suggestions.length > 0 && (
        <>
          <p className="mb-2 flex items-center gap-1.5 text-[11px] font-medium text-slate-600">
            <Sparkles size={13} className="text-violet-500" />
            Try one of these
          </p>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {suggestions.map(({ icon: Icon, title, text }, i) => {
              const tint = TINTS[i % TINTS.length];
              return (
                <button
                  key={title}
                  type="button"
                  onClick={() => onPick(text)}
                  disabled={disabled}
                  style={{ animationDelay: `${80 + i * 50}ms` }}
                  className="ck-rise group rounded-2xl border border-white/70 bg-white p-3 text-left shadow-[0_10px_28px_-16px_rgba(91,75,214,0.28)] transition-all duration-300 hover:-translate-y-0.5 hover:border-violet-200 disabled:opacity-40 disabled:hover:translate-y-0"
                >
                  <div className="mb-1.5 flex items-center gap-2">
                    <span className={`flex h-7 w-7 items-center justify-center rounded-lg border ${tint.tile}`}>
                      {Icon && <Icon size={14} />}
                    </span>
                    <span className="text-xs font-semibold text-slate-900">{title}</span>
                  </div>
                  <p className="text-[11px] leading-5 text-slate-500">{text}</p>
                </button>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}

/* ---------- composer ---------- */

function Composer({ value, onChange, onSend, onStop, sending, disabled, placeholder, hint }) {
  const ref = useRef(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 140)}px`;
  }, [value]);

  const canSend = value.trim().length > 0 && !sending && !disabled;

  function handleKeyDown(event) {
    if (event.key !== 'Enter' || event.shiftKey || event.nativeEvent.isComposing) return;
    const touch = window.matchMedia?.('(pointer: coarse)').matches;
    if (touch) return;
    event.preventDefault();
    if (canSend) onSend();
  }

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        if (canSend) onSend();
      }}
      className="mx-auto w-full max-w-3xl"
    >
      <div className="group relative">
        <div className="relative flex items-end gap-1.5 rounded-2xl border border-violet-100 bg-white p-1.5 shadow-[0_14px_34px_-18px_rgba(91,75,214,0.45)] transition-colors group-focus-within:border-violet-400">
          <textarea
            ref={ref}
            rows={1}
            value={value}
            onChange={(event) => onChange(event.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={placeholder}
            aria-label={placeholder}
            disabled={disabled}
            className="max-h-36 min-h-[40px] min-w-0 flex-1 resize-none bg-transparent px-3 py-2.5 text-[14px] leading-5 text-slate-900 outline-none placeholder:text-slate-400 disabled:opacity-50"
          />

          {sending ? (
            <button
              type="button"
              onClick={onStop}
              aria-label="Stop generating"
              title="Stop generating"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-violet-200 bg-violet-50 text-violet-700 transition hover:bg-violet-100 active:scale-95"
            >
              <Square size={14} fill="currentColor" />
            </button>
          ) : (
            <button
              type="submit"
              disabled={!canSend}
              aria-label="Send message"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#8B7CF6] to-[#5B4BD6] text-white shadow-[0_10px_20px_-10px_rgba(91,75,214,0.8)] transition-all hover:scale-[1.03] active:scale-95 disabled:cursor-not-allowed disabled:opacity-30 disabled:shadow-none disabled:hover:scale-100"
            >
              <ArrowUp size={18} />
            </button>
          )}
        </div>
      </div>
      {hint && <p className="mt-1.5 text-center text-[10px] text-slate-400">{hint}</p>}
    </form>
  );
}

export default function TopicDetail() {
  const { id } = useParams();
  const { user } = useAuth();

  const [topic, setTopic] = useState(null);
  const [subject, setSubject] = useState(null);
  const [messages, setMessages] = useState([]);
  const [conversations, setConversations] = useState([]);
  const [activeConversation, setActiveConversation] = useState(null);
  const [question, setQuestion] = useState('');
  const [loading, setLoading] = useState(true);
  const [opening, setOpening] = useState(false);
  const [sending, setSending] = useState(false);
  const [streamText, setStreamText] = useState('');
  const [error, setError] = useState('');
  const [historyOpen, setHistoryOpen] = useState(false);
  const [desktopSidebar, setDesktopSidebar] = useState(true);

  const abortRef = useRef(null);
  const tokenRef = useRef('');
  const frameRef = useRef(0);

  useEffect(() => {
    if (user) loadTopic();
  }, [id, user]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
      if (frameRef.current) cancelAnimationFrame(frameRef.current);
    };
  }, []);

  async function loadTopic() {
    setLoading(true);
    setError('');

    const { data, error: topicError } = await supabase
      .from('topics')
      .select('*')
      .eq('id', id)
      .eq('user_id', user.id)
      .single();

    if (topicError || !data) {
      setError('Topic could not be loaded.');
      setLoading(false);
      return;
    }

    setTopic(data);

    const { data: subjectData } = await supabase
      .from('subjects')
      .select('id, name, color')
      .eq('id', data.subject_id)
      .eq('user_id', user.id)
      .single();

    setSubject(subjectData);

    const { data: savedConversations, error: conversationError } =
      await supabase
        .from('tutor_conversations')
        .select('id, title, created_at')
        .eq('user_id', user.id)
        .ilike('title', `${data.name} —%`)
        .order('created_at', { ascending: false });

    if (conversationError) {
      setError(conversationError.message);
    } else {
      setConversations(savedConversations || []);
    }

    setLoading(false);
  }

  async function openConversation(conversation) {
    if (sending) return;

    setError('');
    setActiveConversation(conversation.id);
    setMessages([]);
    setHistoryOpen(false);
    setOpening(true);

    const { data, error: messageError } = await supabase
      .from('tutor_messages')
      .select('id, role, content, created_at')
      .eq('conversation_id', conversation.id)
      .order('created_at', { ascending: true });

    setOpening(false);

    if (messageError) {
      setError(messageError.message);
      return;
    }

    setMessages(data || []);
  }

  function startNewConversation() {
    if (sending) return;

    setActiveConversation(null);
    setMessages([]);
    setQuestion('');
    setError('');
    setHistoryOpen(false);
  }

  const pushToken = useCallback((text) => {
    tokenRef.current = text;
    if (!frameRef.current) {
      frameRef.current = requestAnimationFrame(() => {
        frameRef.current = 0;
        setStreamText(tokenRef.current);
      });
    }
  }, []);

  async function send(text, baseMessages = messages, options = {}) {
    const userText = String(text ?? '').trim();
    if (!userText || sending || !topic) return;

    const controller = new AbortController();
    abortRef.current = controller;

    const updatedMessages = [
      ...baseMessages,
      { role: 'user', content: userText }
    ];

    setQuestion('');
    setError('');
    setMessages(updatedMessages);
    setStreamText('');
    setSending(true);

    try {
      let conversationId = activeConversation;

      if (!conversationId) {
        const { data: newConversation, error: createError } =
          await supabase
            .from('tutor_conversations')
            .insert({
              user_id: user.id,
              title: `${topic.name} — ${userText.slice(0, 60)}`
            })
            .select('id, title, created_at')
            .single();

        if (createError) throw createError;

        conversationId = newConversation.id;
        setActiveConversation(conversationId);
        setConversations(prev => [newConversation, ...prev]);
      }

      if (!options.skipUserInsert) {
        const { error: saveUserError } = await supabase
          .from('tutor_messages')
          .insert({
            conversation_id: conversationId,
            role: 'user',
            content: userText
          });

        if (saveUserError) throw saveUserError;
      }

      const response = await generateChatResponse(updatedMessages, 2, {
        topic: topic.name,
        subject: subject?.name,
        onToken: pushToken,
        signal: controller.signal
      });

      const { data: savedAssistantMessage, error: saveAssistantError } =
        await supabase
          .from('tutor_messages')
          .insert({
            conversation_id: conversationId,
            role: 'assistant',
            content: response
          })
          .select('id, role, content, created_at')
          .single();

      if (saveAssistantError) throw saveAssistantError;

      setMessages([...updatedMessages, savedAssistantMessage]);
    } catch (err) {
      if (err?.aborted) {
        setMessages(updatedMessages);
      } else {
        setError(err.message || 'Unable to send your question.');
        setMessages(baseMessages);
        if (!options.skipUserInsert) setQuestion(userText);
      }
    } finally {
      if (frameRef.current) {
        cancelAnimationFrame(frameRef.current);
        frameRef.current = 0;
      }

      abortRef.current = null;
      setStreamText('');
      setSending(false);
    }
  }

  function stop() {
    abortRef.current?.abort();
  }

  async function redo() {
    if (sending) return;

    const lastUserIndex = messages.map((m) => m.role).lastIndexOf('user');
    if (lastUserIndex === -1) return;

    const lastUser = messages[lastUserIndex];
    const last = messages[messages.length - 1];
    const base = messages.slice(0, lastUserIndex);

    if (last?.role === 'assistant' && last.id && activeConversation) {
      await supabase
        .from('tutor_messages')
        .delete()
        .eq('id', last.id)
        .eq('conversation_id', activeConversation);
    }

    send(lastUser.content, base, { skipUserInsert: true });
  }

  async function saveAsNote(msg) {
    const firstLine = msg.content.split('\n').find((line) => line.trim()) || '';
    const title =
      firstLine
        .replace(/^[#>*\-\s\d.]+/, '')
        .replace(/[*_`]/g, '')
        .trim()
        .slice(0, 80) || `${topic.name} note`;

    const { error: noteError } = await supabase.from('study_notes').insert({
      user_id: user.id,
      title,
      content: msg.content,
      subject_id: topic.subject_id || null,
      topic_id: topic.id,
      updated_at: new Date().toISOString()
    });

    if (noteError) {
      setError(noteError.message || 'Unable to save this note.');
      return false;
    }

    return true;
  }

  const historyPanel = (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between border-b border-violet-100 p-4">
        <div className="flex items-center gap-2.5">
          <div className="relative">
            <div className="absolute inset-0 rounded-xl bg-violet-300/50 blur-md" />
            <div className="relative flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#8B7CF6] to-[#5B4BD6]">
              <GraduationCap size={18} className="text-white" />
            </div>
          </div>
          <div>
            <p className="text-sm font-bold text-slate-900">PDT Study</p>
            <p className="text-[11px] text-slate-500">Study workspace</p>
          </div>
        </div>
        <button
          onClick={() => setHistoryOpen(false)}
          className="rounded-lg p-2 text-slate-500 transition hover:bg-violet-50 hover:text-slate-700 lg:hidden"
          aria-label="Close discussions"
        >
          <X size={18} />
        </button>
      </div>

      <div className="p-3">
        <button
          onClick={startNewConversation}
          disabled={sending}
          className="flex w-full items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#8B7CF6] to-[#5B4BD6] py-2.5 text-sm font-semibold text-white shadow-[0_12px_24px_-12px_rgba(91,75,214,0.8)] transition-all hover:-translate-y-0.5 active:translate-y-0 disabled:opacity-50"
        >
          <Plus size={16} />
          New discussion
        </button>
      </div>

      <div className="px-4 pb-1.5">
        <p className="text-[11px] font-semibold text-slate-400">Your discussions</p>
      </div>

      <div className="ck-scroll flex-1 space-y-1.5 overflow-y-auto px-3 pb-4">
        {conversations.length === 0 ? (
          <div className="px-2 py-8 text-center">
            <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-2xl border border-violet-100 bg-violet-50">
              <MessageSquare size={19} className="text-violet-500" />
            </div>
            <p className="mt-3 text-xs text-slate-500">
              Your saved discussions will appear here.
            </p>
          </div>
        ) : (
          conversations.map(conversation => {
            const active = activeConversation === conversation.id;

            return (
              <button
                key={conversation.id}
                onClick={() => openConversation(conversation)}
                className={`relative flex w-full items-start gap-3 rounded-xl border p-3 text-left transition-all ${
                  active
                    ? 'border-violet-200 bg-violet-50 text-violet-800'
                    : 'border-transparent text-slate-600 hover:border-violet-100 hover:bg-violet-50/60 hover:text-slate-900'
                }`}
              >
                {active && (
                  <span className="absolute inset-y-2.5 -left-3 w-1 rounded-full bg-[#8B7CF6]" />
                )}
                <MessageSquare
                  size={16}
                  className={`mt-0.5 shrink-0 ${active ? 'text-violet-600' : 'text-slate-400'}`}
                />
                <span className="line-clamp-2 text-xs leading-5">
                  {conversation.title.replace(`${topic?.name} —`, '').trim()}
                </span>
              </button>
            );
          })
        )}
      </div>

      <div className="border-t border-violet-100 p-4">
        <Link
          to="/subjects"
          className="group flex items-center gap-2 text-xs text-slate-500 transition-colors hover:text-slate-800"
        >
          <ArrowLeft size={15} className="transition-transform group-hover:-translate-x-0.5" />
          Back to subjects
        </Link>
      </div>
    </div>
  );

  if (loading) {
    return (
      <div className="fixed inset-0 z-40 flex overflow-hidden bg-gradient-to-b from-[#E9E4FF] via-[#F1EEFF] to-[#F6F5FF] text-slate-900">
        <ChatStyles />
        <ChatBackdrop />

        <aside className="relative z-10 hidden w-[270px] shrink-0 border-r border-violet-100 bg-white/80 p-5 backdrop-blur-xl lg:block">
          <div className="flex items-center gap-3">
            <span className="ck-skel block h-10 w-10 rounded-xl" />
            <div className="flex-1 space-y-2">
              <span className="ck-skel block h-3.5 w-20 rounded-lg" />
              <span className="ck-skel block h-3 w-28 rounded-lg" />
            </div>
          </div>
          <span className="ck-skel mt-6 block h-11 w-full rounded-full" />
          <div className="mt-7 space-y-2.5">
            {[1, 2, 3].map(n => <span key={n} className="ck-skel block h-12 w-full rounded-xl" />)}
          </div>
        </aside>

        <main className="relative z-10 flex h-full min-h-0 min-w-0 flex-1 flex-col overflow-hidden" aria-busy="true" aria-label="Loading study workspace">
          <div className="flex h-14 shrink-0 items-center justify-between border-b border-violet-100 bg-white/70 px-4 backdrop-blur-xl sm:px-5">
            <div className="space-y-2">
              <span className="ck-skel block h-3 w-20 rounded-lg" />
              <span className="ck-skel block h-4 w-44 rounded-lg" />
            </div>
            <span className="ck-skel block h-9 w-9 rounded-xl" />
          </div>

          <div className="mx-auto w-full max-w-3xl flex-1 px-4 py-8 sm:px-5">
            <ChatSkeleton />
          </div>

          <div className="shrink-0 px-4 pb-5 sm:px-5">
            <span className="ck-skel mx-auto block h-14 w-full max-w-3xl rounded-2xl" />
          </div>
        </main>
      </div>
    );
  }

  if (!topic) {
    return (
      <div className="relative flex min-h-screen items-center justify-center bg-gradient-to-b from-[#E9E4FF] via-[#F1EEFF] to-[#F6F5FF] p-6 text-slate-900">
        <ChatStyles />
        <ChatBackdrop />
        <div className={`${glass} ck-pop relative z-10 flex max-w-md items-start gap-3 rounded-2xl p-5 text-rose-700`}>
          <AlertCircle size={20} className="mt-0.5 shrink-0 text-rose-500" />
          <p className="text-sm">{error || 'Topic not found.'}</p>
        </div>
      </div>
    );
  }

  const topicSuggestions = [
    { icon: Sparkles, title: 'Start with the basics', text: `Explain the basics of ${topic.name}` },
    { icon: Sparkles, title: 'See an example', text: `Give me an example of ${topic.name}` },
    { icon: Sparkles, title: 'Check my understanding', text: `Ask me 5 short practice questions on ${topic.name}` },
    { icon: Sparkles, title: 'Summarise it', text: `Summarise the key points of ${topic.name} for revision` }
  ];

  return (
    <div className="fixed inset-0 z-40 flex h-[100dvh] w-full overflow-hidden bg-gradient-to-b from-[#E9E4FF] via-[#F1EEFF] to-[#F6F5FF] text-slate-900">
      <ChatStyles />
      <ChatBackdrop />

      {desktopSidebar && (
        <aside className="relative z-10 hidden w-[270px] shrink-0 border-r border-violet-100 bg-white/80 backdrop-blur-xl lg:block">
          {historyPanel}
        </aside>
      )}

      {historyOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button
            aria-label="Close discussion history"
            onClick={() => setHistoryOpen(false)}
            className="ck-fade absolute inset-0 bg-slate-900/40 backdrop-blur-sm"
          />
          <aside className="relative h-full w-[min(85vw,300px)] border-r border-violet-100 bg-white shadow-[20px_0_60px_rgba(91,75,214,0.2)]">
            {historyPanel}
          </aside>
        </div>
      )}

      <main className="relative z-10 flex h-full min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
        <header className="flex h-14 shrink-0 items-center justify-between gap-2 border-b border-violet-100 bg-white/70 px-2.5 backdrop-blur-xl sm:px-4">
          <div className="flex min-w-0 items-center gap-1.5 sm:gap-2">
            <button
              onClick={() => setHistoryOpen(true)}
              className="rounded-xl p-2 text-slate-500 transition hover:bg-violet-50 hover:text-slate-800 lg:hidden"
              aria-label="Open discussions"
            >
              <Menu size={19} />
            </button>

            <button
              onClick={() => setDesktopSidebar(!desktopSidebar)}
              className="hidden rounded-xl p-2 text-slate-500 transition hover:bg-violet-50 hover:text-slate-800 lg:block"
              aria-label="Toggle sidebar"
            >
              {desktopSidebar
                ? <PanelLeftClose size={18} />
                : <PanelLeftOpen size={18} />}
            </button>

            <div className="min-w-0">
              <p className="truncate text-[10px] text-slate-500 sm:text-[11px]">
                {subject?.name || 'Subject'}
              </p>
              <h1 className="truncate text-sm font-semibold text-slate-900 sm:text-base">
                {topic.name}
              </h1>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <span className="hidden items-center gap-1.5 rounded-full border border-violet-200 bg-violet-50 px-2.5 py-1 text-[11px] font-medium text-violet-700 sm:flex">
              <span className="h-1.5 w-1.5 rounded-full bg-violet-500" />
              Topic Tutor
            </span>
            <Link
              to={`/subjects/${topic.subject_id}`}
              className="rounded-xl border border-violet-100 bg-white p-2 text-slate-500 transition hover:-translate-x-0.5 hover:bg-violet-50 hover:text-slate-800"
              aria-label="Back to subject"
            >
              <ArrowLeft size={16} />
            </Link>
          </div>
        </header>

        <ChatScroll resetKey={activeConversation} count={messages.length} tick={streamText.length}>
          <div className="mx-auto w-full max-w-3xl px-2.5 py-3 sm:px-5 sm:py-5">
            {opening ? (
              <ChatSkeleton />
            ) : messages.length === 0 && !sending ? (
              <EmptyState
                heading={`Let's understand ${topic.name}`}
                subtitle="Ask a question, request an explanation or explore a concept. Your discussions are saved so you can continue later, and any answer can be saved to your notes."
                suggestions={topicSuggestions}
                onPick={(text) => setQuestion(text)}
              />
            ) : (
              <div className="space-y-4 sm:space-y-5">
                {messages.map((message, index) => (
                  <Message
                    key={message.id || index}
                    msg={message}
                    isLast={index === messages.length - 1 && !sending}
                    busy={sending}
                    onRedo={redo}
                    onSaveNote={saveAsNote}
                  />
                ))}

                {sending && (
                  streamText
                    ? <Message streaming msg={{ role: 'assistant', content: streamText }} />
                    : <TypingIndicator label="Preparing your explanation..." />
                )}
              </div>
            )}
          </div>
        </ChatScroll>

        <footer className="relative z-10 shrink-0 bg-gradient-to-t from-[#F1EEFF] via-[#F1EEFF]/95 to-[#F1EEFF]/70 px-2.5 pb-[max(14px,env(safe-area-inset-bottom))] pt-2.5 sm:px-5 sm:pb-5">
          {error && (
            <div className="ck-pop mx-auto mb-2.5 flex max-w-3xl items-start gap-2 rounded-2xl bg-rose-100 px-3 py-2 text-xs text-rose-700">
              <AlertCircle size={14} className="mt-0.5 shrink-0 text-rose-500" />
              <span className="flex-1">{error}</span>
              <button
                type="button"
                onClick={() => setError('')}
                aria-label="Dismiss error"
                className="rounded p-0.5 text-rose-600 hover:bg-rose-200/60"
              >
                <X size={13} />
              </button>
            </div>
          )}

          <Composer
            value={question}
            onChange={setQuestion}
            onSend={() => send(question)}
            onStop={stop}
            sending={sending}
            disabled={opening}
            placeholder={`Ask about ${topic.name}...`}
            hint="PDT Study · Learn with purpose"
          />
        </footer>
      </main>
    </div>
  );
}
