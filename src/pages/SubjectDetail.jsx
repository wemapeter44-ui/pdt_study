import {
  useEffect, useState, useRef, useCallback
} from 'react';
import { createPortal } from 'react-dom';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft, BookOpen, Plus, Trash2, Loader2, AlertCircle,
  X, ChevronRight, CheckCircle2, Info
} from 'lucide-react';

import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';

/* ---------- confirm dialog ---------- */

const confirmStyles = `
@keyframes cd-fade { from { opacity: 0; } to { opacity: 1; } }
@keyframes cd-pop { from { opacity: 0; transform: translateY(12px) scale(.97); } to { opacity: 1; transform: none; } }
@keyframes cd-sheet { from { transform: translateY(100%); } to { transform: none; } }
.cd-fade { animation: cd-fade .2s ease both; }
.cd-pop { animation: cd-pop .22s cubic-bezier(.2,.8,.2,1) both; }
@media (max-width: 639px) { .cd-pop { animation-name: cd-sheet; animation-duration: .3s; } }
@media (prefers-reduced-motion: reduce) { .cd-fade, .cd-pop { animation: none !important; } }
`;

function ConfirmDialog({ dialog, onClose }) {
  const {
    title = 'Are you sure?',
    message,
    confirmText = 'Confirm',
    cancelText = 'Cancel',
    tone = 'default',
    hideCancel = false
  } = dialog;

  const danger = tone === 'danger';
  const success = tone === 'success';
  const cancelRef = useRef(null);
  const confirmRef = useRef(null);

  useEffect(() => {
    const previous = document.activeElement;
    const previousOverflow = document.body.style.overflow;

    document.body.style.overflow = 'hidden';
    (danger && !hideCancel ? cancelRef : confirmRef).current?.focus();

    function onKeyDown(event) {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose(false);
        return;
      }

      if (event.key === 'Tab') {
        const order = [cancelRef.current, confirmRef.current].filter(Boolean);
        if (!order.length) return;

        event.preventDefault();

        const index = order.indexOf(document.activeElement);
        const next = event.shiftKey
          ? (index <= 0 ? order.length - 1 : index - 1)
          : (index === order.length - 1 ? 0 : index + 1);

        order[next].focus();
      }
    }

    document.addEventListener('keydown', onKeyDown);

    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = previousOverflow;
      previous?.focus?.();
    };
  }, [danger, hideCancel, onClose]);

  const Icon = danger ? AlertCircle : success ? CheckCircle2 : Info;

  const iconStyle = danger
    ? 'border-rose-200 bg-rose-100 text-rose-600'
    : success
      ? 'border-emerald-200 bg-emerald-100 text-emerald-600'
      : 'border-violet-200 bg-violet-100 text-violet-600';

  const confirmStyle = danger
    ? 'bg-gradient-to-r from-rose-500 to-orange-500 text-white shadow-rose-500/25 hover:shadow-rose-500/40'
    : success
      ? 'bg-gradient-to-r from-emerald-500 to-teal-500 text-white shadow-emerald-500/25 hover:shadow-emerald-500/40'
      : 'bg-gradient-to-r from-[#8B7CF6] to-[#5B4BD6] text-white shadow-violet-500/25 hover:shadow-violet-500/40';

  return (
    <div
      className="cd-fade fixed inset-0 z-[100] flex items-end justify-center bg-slate-900/50 backdrop-blur-sm sm:items-center sm:p-4"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose(false);
      }}
    >
      <style>{confirmStyles}</style>

      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="cd-title"
        aria-describedby={message ? 'cd-message' : undefined}
        className="cd-pop w-full max-w-md rounded-t-3xl border border-white/70 bg-white p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] text-slate-900 shadow-[0_24px_80px_rgba(91,75,214,0.25)] sm:rounded-3xl sm:p-7"
      >
        <div className="mx-auto mb-5 h-1 w-10 rounded-full bg-slate-200 sm:hidden" />

        <div className="flex items-start gap-4">
          <div className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border ${iconStyle}`}>
            <Icon size={22} />
          </div>

          <div className="min-w-0 flex-1 pt-0.5">
            <h2 id="cd-title" className="text-lg font-bold text-slate-900">
              {title}
            </h2>

            {message && (
              <p id="cd-message" className="mt-1.5 text-sm leading-6 text-slate-500">
                {message}
              </p>
            )}
          </div>
        </div>

        <div className={`mt-7 grid gap-3 ${hideCancel ? 'grid-cols-1' : 'grid-cols-2'}`}>
          {!hideCancel && (
            <button
              ref={cancelRef}
              type="button"
              onClick={() => onClose(false)}
              className="rounded-full border border-violet-100 bg-white px-4 py-3 text-sm font-semibold text-slate-700 outline-none transition hover:bg-violet-50 focus-visible:ring-2 focus-visible:ring-violet-500"
            >
              {cancelText}
            </button>
          )}

          <button
            ref={confirmRef}
            type="button"
            onClick={() => onClose(true)}
            className={`rounded-full px-4 py-3 text-sm font-semibold shadow-lg outline-none transition-all hover:-translate-y-0.5 focus-visible:ring-2 focus-visible:ring-violet-500 active:translate-y-0 ${confirmStyle}`}
          >
            {confirmText}
          </button>
        </div>
      </div>
    </div>
  );
}

function useConfirm() {
  const [dialog, setDialog] = useState(null);
  const resolver = useRef(null);

  const close = useCallback((result) => {
    const resolve = resolver.current;
    resolver.current = null;
    setDialog(null);
    resolve?.(result);
  }, []);

  const confirm = useCallback((options) => {
    return new Promise((resolve) => {
      resolver.current?.(false);
      resolver.current = resolve;
      setDialog(typeof options === 'string' ? { message: options } : options || {});
    });
  }, []);

  const element = dialog
    ? createPortal(<ConfirmDialog dialog={dialog} onClose={close} />, document.body)
    : null;

  return [confirm, element];
}

/* ---------- styles ---------- */
const glass =
  'bg-white/90 backdrop-blur-xl border border-white/70 shadow-[0_12px_32px_-16px_rgba(91,75,214,0.28)] text-slate-900';

const btnPrimary =
  'sd-shine relative overflow-hidden bg-gradient-to-r from-[#8B7CF6] to-[#5B4BD6] text-white font-semibold rounded-full shadow-[0_12px_24px_-12px_rgba(91,75,214,0.8)] transition-all hover:-translate-y-0.5 active:translate-y-0 disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:translate-y-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 focus-visible:ring-offset-2';

const styles = `
@keyframes sd-rise { from { opacity: 0; transform: translateY(14px); } to { opacity: 1; transform: none; } }
@keyframes sd-pop { from { opacity: 0; transform: scale(.96) translateY(10px); } to { opacity: 1; transform: none; } }
@keyframes sd-fade { from { opacity: 0; } to { opacity: 1; } }
@keyframes sd-skel { from { background-position: 200% 0; } to { background-position: -200% 0; } }
.sd-rise { animation: sd-rise .55s cubic-bezier(.2,.7,.2,1) both; }
.sd-pop { animation: sd-pop .3s cubic-bezier(.2,.7,.2,1) both; }
.sd-fade { animation: sd-fade .25s ease both; }
.sd-skel {
  background: linear-gradient(90deg, rgba(124,108,240,.08) 25%, rgba(124,108,240,.18) 50%, rgba(124,108,240,.08) 75%);
  background-size: 200% 100%;
  animation: sd-skel 1.6s ease-in-out infinite;
}
.sd-shine::before {
  content: ''; position: absolute; inset: 0; width: 40%;
  background: linear-gradient(100deg, transparent, rgba(255,255,255,.3), transparent);
  transform: translateX(-130%) skewX(-18deg); transition: transform .7s ease;
  pointer-events: none;
}
.sd-shine:hover::before { transform: translateX(330%) skewX(-18deg); }
@media (prefers-reduced-motion: reduce) {
  .sd-rise, .sd-pop, .sd-fade, .sd-skel { animation: none !important; }
  .sd-shine::before { transition: none; }
}
`;

function Backdrop() {
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 overflow-hidden">
      <div className="absolute -top-40 -left-32 h-[34rem] w-[34rem] rounded-full bg-[#C4B5FD]/40 blur-[120px]" />
      <div className="absolute top-1/3 -right-40 h-[30rem] w-[30rem] rounded-full bg-[#8B7CF6]/25 blur-[120px]" />
      <div className="absolute -bottom-48 left-1/3 h-[28rem] w-[28rem] rounded-full bg-[#A5B4FC]/25 blur-[120px]" />
    </div>
  );
}

function Skeleton({ className = '' }) {
  return <span aria-hidden className={`sd-skel block rounded-lg ${className}`} />;
}

function Shell({ children }) {
  return (
    <div className="relative min-h-screen overflow-x-hidden text-slate-900">
      <style>{styles}</style>
      <Backdrop />
      <main className="relative z-10 mx-auto w-full max-w-5xl space-y-6 px-4 py-4 pb-28 sm:px-6 sm:py-6">
        {children}
      </main>
    </div>
  );
}

function BackLink() {
  return (
    <Link
      to="/subjects"
      className="group inline-flex items-center gap-2 text-xs font-medium text-slate-500 transition-colors hover:text-slate-800 sm:text-sm"
    >
      <span className="flex h-8 w-8 items-center justify-center rounded-xl border border-violet-100 bg-white transition-all group-hover:-translate-x-0.5 group-hover:bg-violet-50">
        <ArrowLeft size={15} />
      </span>
      Back to subjects
    </Link>
  );
}

export default function SubjectDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const [confirm, confirmDialog] = useConfirm();

  const [subject, setSubject] = useState(null);
  const [topics, setTopics] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [topicName, setTopicName] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;

    async function loadWorkspace() {
      if (!user || !id) return;

      setLoading(true);
      setError('');

      const [subjectResult, topicsResult] = await Promise.all([
        supabase.from('subjects').select('*')
          .eq('id', id).eq('user_id', user.id).single(),

        supabase.from('topics').select('*')
          .eq('subject_id', id).eq('user_id', user.id)
          .order('created_at', { ascending: true })
      ]);

      if (!active) return;

      if (subjectResult.error) {
        setError('Subject not found or unavailable.');
      } else {
        setSubject(subjectResult.data);
      }

      if (topicsResult.error) {
        setError('Unable to load topics.');
      } else {
        setTopics(topicsResult.data || []);
      }

      setLoading(false);
    }

    loadWorkspace();
    return () => { active = false; };
  }, [id, user]);

  async function handleAddTopic(e) {
    e.preventDefault();
    const name = topicName.trim();

    if (!name || !subject || !user) return;

    setSaving(true);
    setError('');

    const { data, error: insertError } = await supabase
      .from('topics')
      .insert({
        subject_id: subject.id,
        user_id: user.id,
        name
      })
      .select()
      .single();

    if (insertError) {
      setError(insertError.message);
    } else {
      setTopics(current => [...current, data]);
      setTopicName('');
      setShowForm(false);
    }

    setSaving(false);
  }

  async function handleDeleteTopic(topicId) {
    const confirmed = await confirm({
      title: 'Delete this topic?',
      message: 'The topic will be removed from this subject. This cannot be undone.',
      confirmText: 'Delete topic',
      tone: 'danger'
    });

    if (!confirmed) return;

    setDeleting(topicId);
    setError('');

    const { error: deleteError } = await supabase
      .from('topics')
      .delete()
      .eq('id', topicId)
      .eq('user_id', user.id);

    if (deleteError) {
      setError(deleteError.message);
    } else {
      setTopics(current => current.filter(topic => topic.id !== topicId));
    }

    setDeleting(null);
  }

  if (loading) {
    return (
      <Shell>
        <div aria-busy="true" aria-label="Loading subject" className="space-y-6">
          <Skeleton className="h-8 w-40" />

          <div className={`${glass} flex items-center gap-4 rounded-3xl p-5 sm:p-6`}>
            <Skeleton className="h-14 w-14 shrink-0 !rounded-2xl" />
            <div className="flex-1">
              <Skeleton className="h-3 w-28" />
              <Skeleton className="mt-3 h-7 w-56 max-w-full" />
            </div>
          </div>

          <div>
            <div className="mb-4 flex items-center justify-between">
              <div>
                <Skeleton className="h-5 w-20" />
                <Skeleton className="mt-2 h-3 w-16" />
              </div>
              <Skeleton className="h-10 w-32 !rounded-full" />
            </div>

            <div className="space-y-2.5">
              {[1, 2, 3, 4].map((n) => (
                <div key={n} className={`${glass} flex items-center gap-3 rounded-3xl p-4`}>
                  <Skeleton className="h-10 w-10 shrink-0 !rounded-xl" />
                  <div className="flex-1">
                    <Skeleton className="h-4 w-1/2" />
                    <Skeleton className="mt-2.5 h-3 w-32" />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </Shell>
    );
  }

  if (!subject) {
    return (
      <Shell>
        <BackLink />

        <div className={`${glass} sd-pop rounded-3xl px-5 py-14 text-center`}>
          <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-2xl border border-rose-200 bg-rose-100 text-rose-600">
            <AlertCircle size={26} />
          </div>
          <p className="text-sm text-slate-500">
            {error || 'Subject unavailable.'}
          </p>
        </div>
      </Shell>
    );
  }

  const color = subject.color || '#8B7CF6';

  return (
    <Shell>
      {confirmDialog}
      <div className="sd-rise">
        <BackLink />
      </div>

      {/* SUBJECT HEADER */}
      <section className="sd-rise" style={{ animationDelay: '60ms' }}>
        <div className="relative overflow-hidden rounded-[1.75rem] bg-gradient-to-br from-[#8B7CF6] via-[#7C6CF0] to-[#5B4BD6] p-5 text-white shadow-[0_18px_36px_-18px_rgba(91,75,214,0.75)] sm:p-7">
          <div
            className="pointer-events-none absolute -right-16 -top-16 h-64 w-64 rounded-full opacity-40 blur-3xl"
            style={{ backgroundColor: color }}
          />

          <div className="relative flex items-center gap-4 sm:gap-5">
            <div className="relative shrink-0">
              <div className="absolute inset-0 rounded-2xl bg-white/25 blur-lg" />
              <div className="relative flex h-14 w-14 items-center justify-center rounded-2xl bg-white/15 text-white ring-1 ring-white/30 sm:h-16 sm:w-16">
                <BookOpen size={26} />
              </div>
            </div>

            <div className="min-w-0">
              <p className="text-[11px] font-medium text-violet-100 sm:text-xs">
                Subject workspace
              </p>
              <h1 className="mt-1 break-words text-2xl font-bold tracking-tight text-white sm:text-4xl">
                {subject.name}
              </h1>
            </div>
          </div>
        </div>
      </section>

      {/* TOPICS */}
      <section>
        <div className="mb-4 flex items-end justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-slate-900 sm:text-xl">Topics</h2>
            <p className="mt-0.5 text-xs text-slate-500 sm:text-sm">
              {topics.length} {topics.length === 1 ? 'topic' : 'topics'}
            </p>
          </div>

          <button
            onClick={() => setShowForm(true)}
            className={`${btnPrimary} inline-flex items-center gap-2 px-4 py-2.5 text-xs sm:text-sm`}
          >
            <Plus size={16} /> Add topic
          </button>
        </div>

        {error && (
          <div className="sd-pop mb-4 flex items-start gap-2.5 rounded-2xl bg-rose-100 p-3.5 text-sm text-rose-700">
            <AlertCircle size={16} className="mt-0.5 shrink-0 text-rose-500" />
            {error}
          </div>
        )}

        {topics.length === 0 ? (
          <div className={`${glass} sd-pop rounded-3xl px-5 py-12 text-center`}>
            <div className="relative mx-auto mb-4 h-14 w-14">
              <div className="absolute inset-0 rounded-full bg-violet-200/60 blur-xl" />
              <div className="relative flex h-14 w-14 items-center justify-center rounded-2xl border border-violet-100 bg-violet-50 text-violet-600">
                <BookOpen size={25} />
              </div>
            </div>
            <h3 className="text-base font-semibold text-slate-900 sm:text-lg">No topics yet</h3>
            <p className="mt-1.5 text-xs text-slate-500 sm:text-sm">
              Add your first topic to organise this subject.
            </p>
            <button
              onClick={() => setShowForm(true)}
              className={`${btnPrimary} mt-5 inline-flex items-center gap-2 px-5 py-2.5 text-xs sm:text-sm`}
            >
              <Plus size={15} />
              Add your first topic
            </button>
          </div>
        ) : (
          <div className="space-y-2.5">
            {topics.map((topic, index) => (
              <div
                key={topic.id}
                style={{ animationDelay: `${Math.min(index, 8) * 50}ms` }}
                className="sd-rise group transition-all duration-300 hover:-translate-y-0.5"
              >
                <div className={`${glass} flex items-center gap-3 rounded-3xl p-3 pr-2 sm:p-3.5 sm:pr-3`}>
                  <Link
                    to={`/topics/${topic.id}`}
                    className="flex min-w-0 flex-1 items-center gap-3.5"
                  >
                    <div
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-xs font-bold tabular-nums sm:h-11 sm:w-11 sm:text-sm"
                      style={{
                        backgroundColor: `${color}20`,
                        color,
                        boxShadow: `inset 0 0 0 1px ${color}40`,
                      }}
                    >
                      {String(index + 1).padStart(2, '0')}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="break-words text-sm font-semibold text-slate-900 sm:text-base">{topic.name}</p>
                      <p className="mt-0.5 text-[11px] text-slate-500 sm:text-xs">Open learning workspace</p>
                    </div>
                    <ChevronRight
                      size={17}
                      className="shrink-0 text-slate-400 transition-transform group-hover:translate-x-1 group-hover:text-violet-600"
                    />
                  </Link>

                  <button
                    onClick={() => handleDeleteTopic(topic.id)}
                    disabled={deleting === topic.id}
                    aria-label={`Delete ${topic.name}`}
                    className="rounded-xl p-2 text-slate-400 transition hover:bg-rose-50 hover:text-rose-500 disabled:opacity-50 sm:p-2.5"
                  >
                    {deleting === topic.id
                      ? <Loader2 size={16} className="animate-spin" />
                      : <Trash2 size={16} />}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* ADD TOPIC MODAL */}
      {showForm && (
        <div className="sd-fade fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 px-4 backdrop-blur-sm">
          <div className="sd-pop w-full max-w-md rounded-3xl border border-white/70 bg-white p-5 text-slate-900 shadow-[0_24px_80px_rgba(91,75,214,0.25)] sm:p-7">
            <div className="mb-5 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="relative">
                  <div className="absolute inset-0 rounded-xl bg-violet-300/50 blur-md" />
                  <div className="relative flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-[#8B7CF6] to-[#5B4BD6] text-white">
                    <Plus size={18} />
                  </div>
                </div>
                <h2 className="text-base font-bold text-slate-900 sm:text-lg">Add a topic</h2>
              </div>

              <button
                onClick={() => {
                  setShowForm(false);
                  setTopicName('');
                }}
                aria-label="Close"
                className="rounded-lg p-2 text-slate-400 transition hover:bg-violet-50 hover:text-slate-700"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleAddTopic}>
              <label htmlFor="topicName" className="mb-1.5 block text-xs font-medium text-slate-700 sm:text-sm">
                Topic name
              </label>
              <input
                id="topicName"
                value={topicName}
                onChange={e => setTopicName(e.target.value)}
                placeholder="e.g. Introduction to Algebra"
                maxLength={100}
                required
                autoFocus
                className="w-full rounded-2xl border border-violet-100 bg-white px-4 py-3 text-sm text-slate-900 outline-none transition-all placeholder:text-slate-400 focus:border-violet-500 focus:ring-4 focus:ring-violet-500/15"
              />

              <div className="mt-5 flex justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    setShowForm(false);
                    setTopicName('');
                  }}
                  className="rounded-full border border-violet-100 bg-white px-4 py-2.5 text-xs font-medium text-slate-700 transition hover:bg-violet-50 sm:text-sm"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving || !topicName.trim()}
                  className={`${btnPrimary} flex items-center gap-2 px-4 py-2.5 text-xs sm:text-sm`}
                >
                  {saving && <Loader2 size={15} className="animate-spin" />}
                  {saving ? 'Saving...' : 'Save topic'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </Shell>
  );
}
