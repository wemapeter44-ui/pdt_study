import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Plus,
  Search,
  FileText,
  BookOpen,
  Trash2,
  Save,
  X,
  Loader2,
  ArrowLeft,
  NotebookPen,
  AlertCircle,
  CheckCircle2,
  XCircle,
  Info,
  Clock,
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';

/* ---------- local styles ---------- */
const glass =
  'bg-white/90 backdrop-blur-xl border border-white/70 shadow-[0_12px_32px_-16px_rgba(91,75,214,0.28)] text-slate-900';

const inputStyle =
  'w-full bg-white border border-violet-100 rounded-2xl px-4 py-3 text-sm text-slate-900 placeholder:text-slate-400 outline-none transition-all focus:border-violet-500 focus:ring-4 focus:ring-violet-500/15 disabled:opacity-50';

const btnPrimary =
  'nt-shine relative overflow-hidden bg-gradient-to-r from-[#8B7CF6] to-[#5B4BD6] text-white font-semibold rounded-full shadow-[0_12px_24px_-12px_rgba(91,75,214,0.8)] transition-all hover:-translate-y-0.5 active:translate-y-0 disabled:opacity-60 disabled:cursor-not-allowed disabled:hover:translate-y-0 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-violet-500/30';

const optionClass = 'bg-white text-slate-900';

const TOAST_MS = 4000;

const ACCENTS = [
  { tile: 'border-violet-200 bg-violet-100 text-violet-600', edge: 'hover:border-violet-200', glow: 'bg-violet-300/30' },
  { tile: 'border-sky-200 bg-sky-100 text-sky-600', edge: 'hover:border-sky-200', glow: 'bg-sky-300/30' },
  { tile: 'border-amber-200 bg-amber-100 text-amber-600', edge: 'hover:border-amber-200', glow: 'bg-amber-300/25' },
  { tile: 'border-emerald-200 bg-emerald-100 text-emerald-600', edge: 'hover:border-emerald-200', glow: 'bg-emerald-300/25' },
  { tile: 'border-rose-200 bg-rose-100 text-rose-600', edge: 'hover:border-rose-200', glow: 'bg-rose-300/25' },
];

const GENERAL_ACCENT = {
  tile: 'border-slate-200 bg-slate-100 text-slate-600',
  edge: 'hover:border-slate-200',
  glow: 'bg-slate-300/20',
};

const styles = `
@keyframes nt-rise { from { opacity: 0; transform: translateY(14px); } to { opacity: 1; transform: none; } }
@keyframes nt-pop { from { opacity: 0; transform: scale(.97) translateY(10px); } to { opacity: 1; transform: none; } }
@keyframes nt-fade { from { opacity: 0; } to { opacity: 1; } }
@keyframes nt-skel { from { background-position: 200% 0; } to { background-position: -200% 0; } }
@keyframes nt-toast-in { from { opacity: 0; transform: translateX(24px) scale(.97); } to { opacity: 1; transform: none; } }
@keyframes nt-toast-bar { from { transform: scaleX(1); } to { transform: scaleX(0); } }
.nt-rise { animation: nt-rise .55s cubic-bezier(.2,.7,.2,1) both; }
.nt-pop { animation: nt-pop .3s cubic-bezier(.2,.7,.2,1) both; }
.nt-fade { animation: nt-fade .25s ease both; }
.nt-toast { animation: nt-toast-in .35s cubic-bezier(.2,.7,.2,1) both; }
.nt-toast-bar { transform-origin: left; animation: nt-toast-bar ${TOAST_MS}ms linear forwards; }
.nt-skel {
  background: linear-gradient(90deg, rgba(124,108,240,.08) 25%, rgba(124,108,240,.18) 50%, rgba(124,108,240,.08) 75%);
  background-size: 200% 100%;
  animation: nt-skel 1.6s ease-in-out infinite;
}
.nt-shine::before {
  content: ''; position: absolute; inset: 0; width: 40%;
  background: linear-gradient(100deg, transparent, rgba(255,255,255,.3), transparent);
  transform: translateX(-130%) skewX(-18deg); transition: transform .7s ease;
  pointer-events: none;
}
.nt-shine:hover::before { transform: translateX(330%) skewX(-18deg); }
.nt-scroll::-webkit-scrollbar { width: 8px; height: 8px; }
.nt-scroll::-webkit-scrollbar-thumb { background: rgba(124,108,240,.2); border-radius: 8px; }
.nt-chips { scrollbar-width: none; }
.nt-chips::-webkit-scrollbar { display: none; }
@media (prefers-reduced-motion: reduce) {
  .nt-rise, .nt-pop, .nt-fade, .nt-skel, .nt-toast, .nt-toast-bar { animation: none !important; }
  .nt-shine::before { transition: none; }
}
`;

/* ---------- small building blocks ---------- */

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
  return <span aria-hidden className={`nt-skel block rounded-lg ${className}`} />;
}

function NoteSkeleton() {
  return (
    <div className={`${glass} flex min-h-[210px] flex-col rounded-3xl p-5`}>
      <div className="mb-4 flex items-start justify-between">
        <Skeleton className="h-11 w-11 !rounded-xl" />
        <Skeleton className="h-3 w-20" />
      </div>
      <Skeleton className="h-5 w-3/4" />
      <Skeleton className="mt-4 h-3 w-full" />
      <Skeleton className="mt-2.5 h-3 w-full" />
      <Skeleton className="mt-2.5 h-3 w-2/3" />
      <div className="mt-auto flex items-center gap-2 border-t border-violet-100 pt-4">
        <Skeleton className="h-5 w-24 !rounded-full" />
        <Skeleton className="h-5 w-16 !rounded-full" />
      </div>
    </div>
  );
}

const toastTone = {
  success: { icon: CheckCircle2, color: 'text-emerald-600', bar: 'bg-emerald-500', ring: 'border-emerald-200' },
  error: { icon: XCircle, color: 'text-rose-600', bar: 'bg-rose-500', ring: 'border-rose-200' },
  info: { icon: Info, color: 'text-violet-600', bar: 'bg-violet-500', ring: 'border-violet-200' },
};

function ToastStack({ toasts, onDismiss }) {
  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed inset-x-4 top-4 z-[130] flex flex-col gap-3 sm:inset-x-auto sm:right-5 sm:top-5 sm:w-96"
    >
      {toasts.map((toast) => {
        const tone = toastTone[toast.type] || toastTone.info;
        const Icon = tone.icon;

        return (
          <div
            key={toast.id}
            role={toast.type === 'error' ? 'alert' : 'status'}
            className={`nt-toast pointer-events-auto relative overflow-hidden rounded-2xl border bg-white/95 shadow-[0_16px_40px_-16px_rgba(91,75,214,0.35)] backdrop-blur-xl ${tone.ring}`}
          >
            <div className="flex items-start gap-3 p-4 pr-3">
              <Icon size={20} className={`mt-0.5 shrink-0 ${tone.color}`} />
              <p className="min-w-0 flex-1 break-words text-sm leading-relaxed text-slate-700">
                {toast.message}
              </p>
              <button
                onClick={() => onDismiss(toast.id)}
                aria-label="Dismiss notification"
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-violet-50 hover:text-slate-700"
              >
                <X size={15} />
              </button>
            </div>
            <div className="h-0.5 bg-violet-100">
              <div className={`nt-toast-bar h-full ${tone.bar}`} />
            </div>
          </div>
        );
      })}
    </div>
  );
}

function ConfirmModal({ config, busy, onCancel, onConfirm }) {
  const cancelRef = useRef(null);

  useEffect(() => {
    if (!config) return;
    cancelRef.current?.focus();

    function onKey(event) {
      if (event.key === 'Escape' && !busy) {
        event.stopPropagation();
        onCancel();
      }
    }

    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [config, busy, onCancel]);

  if (!config) return null;

  const danger = config.tone === 'danger';

  return (
    <div
      className="nt-fade fixed inset-0 z-[120] flex items-end justify-center bg-slate-900/50 backdrop-blur-sm sm:items-center sm:p-4"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !busy) onCancel();
      }}
    >
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="nt-confirm-title"
        aria-describedby="nt-confirm-text"
        className="nt-pop w-full max-w-md rounded-t-3xl border border-white/70 bg-white p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] text-slate-900 shadow-[0_24px_80px_rgba(91,75,214,0.25)] sm:rounded-3xl sm:p-7"
      >
        <div className="flex items-start gap-4">
          <div
            className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border ${
              danger
                ? 'border-rose-200 bg-rose-100 text-rose-600'
                : 'border-violet-200 bg-violet-100 text-violet-600'
            }`}
          >
            {danger ? <Trash2 size={22} /> : <AlertCircle size={22} />}
          </div>
          <div className="min-w-0">
            <h2 id="nt-confirm-title" className="text-lg font-bold text-slate-900">
              {config.title}
            </h2>
            <p id="nt-confirm-text" className="mt-2 break-words text-sm leading-relaxed text-slate-500">
              {config.message}
            </p>
          </div>
        </div>

        <div className="mt-7 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          <button
            ref={cancelRef}
            type="button"
            disabled={busy}
            onClick={onCancel}
            className="rounded-full border border-violet-100 bg-white px-5 py-3 text-sm font-semibold text-slate-700 transition-all hover:bg-violet-50 disabled:opacity-50"
          >
            {config.cancelLabel || 'Cancel'}
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={onConfirm}
            className={`flex items-center justify-center gap-2 rounded-full px-5 py-3 text-sm font-semibold text-white shadow-lg transition-all hover:-translate-y-0.5 disabled:opacity-60 disabled:hover:translate-y-0 ${
              danger
                ? 'bg-gradient-to-r from-rose-500 to-red-600 shadow-rose-500/20 hover:shadow-rose-500/40'
                : 'bg-gradient-to-r from-[#8B7CF6] to-[#5B4BD6] shadow-violet-500/20 hover:shadow-violet-500/40'
            }`}
          >
            {busy && <Loader2 size={16} className="animate-spin" />}
            {config.confirmLabel || 'Confirm'}
          </button>
        </div>
      </div>
    </div>
  );
}

const emptyDraft = { title: '', content: '', subjectId: '', topicId: '' };

export default function Notes() {
  const { user } = useAuth();

  const [notes, setNotes] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [topics, setTopics] = useState([]);

  const [selectedNote, setSelectedNote] = useState(null);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [subjectId, setSubjectId] = useState('');
  const [topicId, setTopicId] = useState('');
  const [baseline, setBaseline] = useState(emptyDraft);

  const [search, setSearch] = useState('');
  const [filterSubject, setFilterSubject] = useState('all');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState('');
  const [showEditor, setShowEditor] = useState(false);

  const [toasts, setToasts] = useState([]);
  const [confirm, setConfirm] = useState(null);
  const [confirmBusy, setConfirmBusy] = useState(false);

  const dismissToast = useCallback((id) => {
    setToasts((previous) => previous.filter((toast) => toast.id !== id));
  }, []);

  const notify = useCallback(
    (type, message) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((previous) => [...previous.slice(-3), { id, type, message }]);
      setTimeout(() => dismissToast(id), TOAST_MS);
    },
    [dismissToast]
  );

  const closeConfirm = useCallback(() => setConfirm(null), []);

  async function runConfirm() {
    if (!confirm) return;

    setConfirmBusy(true);

    try {
      await confirm.onConfirm();
    } finally {
      setConfirmBusy(false);
      setConfirm(null);
    }
  }

  useEffect(() => {
    if (user) loadData();
  }, [user]);

  async function loadData() {
    setLoading(true);
    setError('');

    const [notesResult, subjectsResult, topicsResult] = await Promise.all([
      supabase
        .from('study_notes')
        .select('*')
        .eq('user_id', user.id)
        .order('updated_at', { ascending: false }),

      supabase
        .from('subjects')
        .select('id, name')
        .eq('user_id', user.id)
        .order('name'),

      supabase
        .from('topics')
        .select('id, name, subject_id')
        .eq('user_id', user.id)
        .order('name'),
    ]);

    if (notesResult.error) setError(notesResult.error.message);
    else setNotes(notesResult.data || []);

    if (subjectsResult.error) setError(subjectsResult.error.message);
    else setSubjects(subjectsResult.data || []);

    if (topicsResult.error) setError(topicsResult.error.message);
    else setTopics(topicsResult.data || []);

    setLoading(false);
  }

  const filteredNotes = useMemo(() => {
    const query = search.toLowerCase();

    return notes.filter((note) => {
      const matchesSearch =
        (note.title || '').toLowerCase().includes(query) ||
        (note.content || '').toLowerCase().includes(query);

      const matchesSubject =
        filterSubject === 'all' ||
        (filterSubject === 'general'
          ? !note.subject_id
          : note.subject_id === filterSubject);

      return matchesSearch && matchesSubject;
    });
  }, [notes, search, filterSubject]);

  const counts = useMemo(() => {
    const result = { all: notes.length, general: 0 };

    notes.forEach((note) => {
      if (!note.subject_id) result.general += 1;
      else result[note.subject_id] = (result[note.subject_id] || 0) + 1;
    });

    return result;
  }, [notes]);

  const availableTopics = topics.filter(
    (topic) => topic.subject_id === subjectId
  );

  const dirty =
    showEditor &&
    (title !== baseline.title ||
      content !== baseline.content ||
      subjectId !== baseline.subjectId ||
      topicId !== baseline.topicId);

  function createNote() {
    setSelectedNote(null);
    setTitle('');
    setContent('');
    setSubjectId('');
    setTopicId('');
    setBaseline(emptyDraft);
    setError('');
    setShowEditor(true);
  }

  function openNote(note) {
    const draft = {
      title: note.title || '',
      content: note.content || '',
      subjectId: note.subject_id || '',
      topicId: note.topic_id || '',
    };

    setSelectedNote(note);
    setTitle(draft.title);
    setContent(draft.content);
    setSubjectId(draft.subjectId);
    setTopicId(draft.topicId);
    setBaseline(draft);
    setError('');
    setShowEditor(true);
  }

  function closeEditor() {
    setShowEditor(false);
    setSelectedNote(null);
    setError('');
  }

  function requestClose() {
    if (saving || deleting) return;

    if (!dirty) {
      closeEditor();
      return;
    }

    setConfirm({
      tone: 'danger',
      title: 'Discard your changes?',
      message: 'This note has changes that have not been saved. If you leave now they will be lost.',
      confirmLabel: 'Discard changes',
      cancelLabel: 'Keep editing',
      onConfirm: () => closeEditor(),
    });
  }

  async function saveNote(keepOpen = false) {
    if (saving || deleting) return;

    if (!title.trim() && !content.trim()) {
      notify('error', 'Write something before saving your note.');
      return;
    }

    setSaving(true);

    const payload = {
      user_id: user.id,
      title: title.trim() || 'Untitled note',
      content,
      subject_id: subjectId || null,
      topic_id: topicId || null,
      updated_at: new Date().toISOString(),
    };

    let result;

    if (selectedNote) {
      result = await supabase
        .from('study_notes')
        .update(payload)
        .eq('id', selectedNote.id)
        .eq('user_id', user.id)
        .select()
        .single();
    } else {
      result = await supabase
        .from('study_notes')
        .insert(payload)
        .select()
        .single();
    }

    if (result.error) {
      notify('error', result.error.message);
      setSaving(false);
      return;
    }

    const savedNote = result.data;

    setNotes((previous) => {
      const updated = previous.filter((note) => note.id !== savedNote.id);
      return [savedNote, ...updated];
    });

    setSelectedNote(savedNote);
    setTitle(savedNote.title);
    setBaseline({
      title: savedNote.title,
      content,
      subjectId,
      topicId,
    });
    setSaving(false);
    notify('success', 'Note saved.');

    if (!keepOpen) setShowEditor(false);
  }

  function requestDelete() {
    if (!selectedNote) return;

    setConfirm({
      tone: 'danger',
      title: 'Delete this note?',
      message: `"${selectedNote.title || 'Untitled note'}" will be permanently deleted. This can't be undone.`,
      confirmLabel: 'Delete note',
      onConfirm: deleteNote,
    });
  }

  async function deleteNote() {
    if (!selectedNote) return;

    setDeleting(true);

    const { error: deleteError } = await supabase
      .from('study_notes')
      .delete()
      .eq('id', selectedNote.id)
      .eq('user_id', user.id);

    if (deleteError) {
      notify('error', deleteError.message);
      setDeleting(false);
      return;
    }

    setNotes((previous) =>
      previous.filter((note) => note.id !== selectedNote.id)
    );

    setDeleting(false);
    closeEditor();
    notify('success', 'Note deleted.');
  }

  const keyHandler = useRef(null);

  keyHandler.current = (event) => {
    if (confirm) return;

    if (event.key === 'Escape') {
      event.preventDefault();
      requestClose();
      return;
    }

    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 's') {
      event.preventDefault();
      saveNote(true);
    }
  };

  useEffect(() => {
    if (!showEditor) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (event) => keyHandler.current?.(event);
    document.addEventListener('keydown', onKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [showEditor]);

  function getSubjectName(id) {
    return subjects.find((subject) => subject.id === id)?.name || 'General';
  }

  function getTopicName(id) {
    return topics.find((topic) => topic.id === id)?.name || '';
  }

  function accentFor(id) {
    if (!id) return GENERAL_ACCENT;
    const index = subjects.findIndex((subject) => subject.id === id);
    return index < 0 ? GENERAL_ACCENT : ACCENTS[index % ACCENTS.length];
  }

  function formatDate(date) {
    if (!date) return '';

    return new Date(date).toLocaleDateString('en-KE', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  }

  function wordsIn(text) {
    return String(text || '').trim().split(/\s+/).filter(Boolean).length;
  }

  const wordCount = wordsIn(content);
  const filtering = search || filterSubject !== 'all';

  const chips = [
    { id: 'all', label: 'All notes', count: counts.all },
    { id: 'general', label: 'General', count: counts.general },
    ...subjects.map((subject) => ({
      id: subject.id,
      label: subject.name,
      count: counts[subject.id] || 0,
    })),
  ];

  const statusLabel = saving
    ? 'Saving...'
    : dirty
      ? 'Unsaved changes'
      : selectedNote
        ? 'All changes saved'
        : 'New note';

  const statusDot = saving
    ? 'bg-violet-500 animate-pulse'
    : dirty
      ? 'bg-amber-400'
      : selectedNote
        ? 'bg-emerald-500'
        : 'bg-slate-400';

  return (
    <div className="relative min-h-screen overflow-x-hidden text-slate-900">
      <style>{styles}</style>
      <Backdrop />

      <ToastStack toasts={toasts} onDismiss={dismissToast} />
      <ConfirmModal
        config={confirm}
        busy={confirmBusy}
        onCancel={closeConfirm}
        onConfirm={runConfirm}
      />

      <div className="relative z-10 mx-auto w-full max-w-7xl px-4 py-4 pb-28 sm:px-6 sm:py-6 lg:px-8">

        {/* HEADER */}
        <div className="nt-rise mb-5 flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
          <div>
            <p className="mb-2 inline-flex items-center gap-2 rounded-full border border-violet-200 bg-violet-50 px-3 py-1 text-[11px] font-medium text-violet-700">
              <NotebookPen size={13} />
              Learning resources
            </p>

            <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              My notes
            </h1>

            <p className="mt-1 max-w-md text-xs text-slate-500 sm:text-sm">
              Create, organise and keep your study notes in one place.
            </p>
          </div>

          <button
            onClick={createNote}
            className={`${btnPrimary} flex items-center justify-center gap-2 px-5 py-2.5 text-sm`}
          >
            <Plus size={17} />
            Create note
          </button>
        </div>

        {error && !showEditor && (
          <div className="nt-pop mb-4 flex items-start gap-2.5 rounded-2xl bg-rose-100 p-3 text-sm text-rose-700">
            <AlertCircle size={17} className="mt-0.5 shrink-0 text-rose-500" />
            {error}
          </div>
        )}

        {/* TOOLBAR */}
        <div className="mb-4">
          <div className="relative">
            <Search
              size={17}
              className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-slate-400"
            />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search your notes..."
              className={`${inputStyle} h-11 rounded-full pl-11 pr-11`}
            />
            {search && (
              <button
                onClick={() => setSearch('')}
                aria-label="Clear search"
                className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-1 text-slate-400 transition hover:bg-violet-50 hover:text-slate-700"
              >
                <X size={16} />
              </button>
            )}
          </div>

          <div
            role="tablist"
            aria-label="Filter notes by subject"
            className="nt-chips -mx-4 mt-3 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0"
          >
            {chips.map((chip) => {
              const active = filterSubject === chip.id;

              return (
                <button
                  key={chip.id}
                  role="tab"
                  aria-selected={active}
                  onClick={() => setFilterSubject(chip.id)}
                  className={`flex shrink-0 items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-medium transition-all sm:text-sm ${
                    active
                      ? 'border-transparent bg-gradient-to-r from-[#8B7CF6] to-[#5B4BD6] text-white shadow-[0_10px_20px_-10px_rgba(91,75,214,0.7)]'
                      : 'border-violet-100 bg-white text-slate-600 hover:border-violet-200 hover:bg-violet-50 hover:text-violet-700'
                  }`}
                >
                  {chip.label}
                  <span
                    className={`rounded-full px-1.5 text-[10px] tabular-nums ${
                      active ? 'bg-white/20 text-white' : 'bg-violet-50 text-slate-500'
                    }`}
                  >
                    {chip.count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="mb-3 flex items-center justify-between">
          {loading ? (
            <Skeleton className="h-4 w-16" />
          ) : (
            <p className="text-xs text-slate-500 sm:text-sm">
              {filteredNotes.length} {filteredNotes.length === 1 ? 'note' : 'notes'}
            </p>
          )}
        </div>

        {/* NOTES */}
        {loading ? (
          <div
            className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3"
            aria-busy="true"
            aria-label="Loading your notes"
          >
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <NoteSkeleton key={n} />
            ))}
          </div>
        ) : filteredNotes.length === 0 ? (
          <div className={`${glass} nt-pop flex min-h-[280px] flex-col items-center justify-center rounded-3xl px-5 text-center`}>
            <div className="relative mb-4 h-14 w-14">
              <div className="absolute inset-0 rounded-full bg-violet-200/60 blur-xl" />
              <div className="relative flex h-14 w-14 items-center justify-center rounded-2xl border border-violet-100 bg-violet-50 text-violet-600">
                <FileText size={26} />
              </div>
            </div>

            <h2 className="text-lg font-semibold text-slate-900 sm:text-xl">
              {filtering ? 'No matching notes' : 'Your notebook is empty'}
            </h2>

            <p className="mt-1.5 max-w-sm text-xs text-slate-500 sm:text-sm">
              {filtering
                ? 'Try changing your search or subject filter.'
                : 'Create your first note and start organising your learning.'}
            </p>

            {!filtering && (
              <button
                onClick={createNote}
                className={`${btnPrimary} mt-5 inline-flex items-center gap-2 px-5 py-2.5 text-sm`}
              >
                <Plus size={16} />
                Create your first note
              </button>
            )}
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {filteredNotes.map((note, i) => {
              const accent = accentFor(note.subject_id);
              const words = wordsIn(note.content);

              return (
                <button
                  key={note.id}
                  onClick={() => openNote(note)}
                  style={{ animationDelay: `${Math.min(i, 8) * 55}ms` }}
                  className={`nt-rise group relative min-h-[200px] rounded-3xl border border-white/70 bg-white p-5 text-left shadow-[0_12px_32px_-16px_rgba(91,75,214,0.28)] transition-all duration-300 hover:-translate-y-1 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-violet-500/30 ${accent.edge}`}
                >
                  <div className={`pointer-events-none absolute -inset-1 -z-10 rounded-3xl opacity-0 blur-2xl transition-opacity duration-300 group-hover:opacity-100 ${accent.glow}`} />

                  <div className="flex h-full flex-col">
                    <div className="mb-3 flex items-start justify-between">
                      <div className={`flex h-10 w-10 items-center justify-center rounded-xl border ${accent.tile}`}>
                        <FileText size={18} />
                      </div>

                      <span className="text-[11px] text-slate-400">
                        {formatDate(note.updated_at || note.created_at)}
                      </span>
                    </div>

                    <h3 className="mb-1.5 line-clamp-1 text-base font-semibold text-slate-900 sm:text-lg">
                      {note.title || 'Untitled note'}
                    </h3>

                    <p className="line-clamp-3 flex-1 whitespace-pre-wrap text-xs leading-5 text-slate-500 sm:text-sm sm:leading-6">
                      {note.content || 'No content yet.'}
                    </p>

                    <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-violet-100 pt-3">
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-violet-100 bg-violet-50 px-2.5 py-1 text-[11px] text-violet-700">
                        <BookOpen size={11} />
                        {getSubjectName(note.subject_id)}
                      </span>

                      {note.topic_id && (
                        <span className="rounded-full border border-sky-200 bg-sky-50 px-2.5 py-1 text-[11px] text-sky-700">
                          {getTopicName(note.topic_id)}
                        </span>
                      )}

                      {words > 0 && (
                        <span className="ml-auto inline-flex items-center gap-1 text-[11px] text-slate-400">
                          <Clock size={11} />
                          {Math.max(1, Math.ceil(words / 200))} min read
                        </span>
                      )}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* EDITOR */}
      {showEditor && (
        <div className="nt-fade fixed inset-0 z-[70] flex items-center justify-center bg-slate-900/50 p-0 backdrop-blur-sm sm:p-5">
          <div
            role="dialog"
            aria-modal="true"
            aria-label={selectedNote ? 'Edit note' : 'New note'}
            className="nt-pop flex h-[100dvh] w-full max-w-4xl flex-col overflow-hidden bg-white shadow-[0_24px_80px_rgba(91,75,214,0.25)] sm:h-[90vh] sm:rounded-3xl sm:border sm:border-violet-100"
          >

            {/* Header */}
            <div className="flex shrink-0 items-center justify-between gap-2 border-b border-violet-100 px-3 pb-3 pt-[max(0.75rem,env(safe-area-inset-top))] sm:px-6 sm:py-3">
              <div className="flex min-w-0 items-center gap-3">
                <button
                  onClick={requestClose}
                  className="rounded-xl border border-violet-100 bg-white p-2 text-slate-500 transition hover:bg-violet-50 hover:text-slate-700"
                  aria-label="Back to notes"
                >
                  <ArrowLeft size={18} />
                </button>

                <div className="min-w-0">
                  <h2 className="truncate text-sm font-semibold text-slate-900 sm:text-base">
                    {selectedNote ? 'Edit note' : 'New note'}
                  </h2>
                  <p className="flex items-center gap-1.5 text-[11px] text-slate-500" aria-live="polite">
                    <span className={`h-1.5 w-1.5 rounded-full ${statusDot}`} />
                    {statusLabel}
                  </p>
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-1.5">
                {selectedNote && (
                  <button
                    onClick={requestDelete}
                    disabled={deleting || saving}
                    className="rounded-xl p-2 text-rose-500 transition hover:bg-rose-50 disabled:opacity-50"
                    aria-label="Delete note"
                    title="Delete note"
                  >
                    {deleting ? (
                      <Loader2 size={18} className="animate-spin" />
                    ) : (
                      <Trash2 size={18} />
                    )}
                  </button>
                )}

                <button
                  onClick={() => saveNote(false)}
                  disabled={saving || deleting}
                  className={`${btnPrimary} flex items-center gap-2 px-4 py-2 text-xs sm:text-sm`}
                  title="Save note (Ctrl+S saves and keeps writing)"
                >
                  {saving ? (
                    <Loader2 size={15} className="animate-spin" />
                  ) : (
                    <Save size={15} />
                  )}
                  Save
                </button>

                <button
                  onClick={requestClose}
                  className="hidden rounded-xl p-2 text-slate-400 transition hover:bg-violet-50 hover:text-slate-700 sm:block"
                  aria-label="Close"
                >
                  <X size={18} />
                </button>
              </div>
            </div>

            <div className="grid shrink-0 gap-2.5 border-b border-violet-100 p-3 sm:grid-cols-2 sm:px-6">
              <select
                value={subjectId}
                onChange={(event) => {
                  setSubjectId(event.target.value);
                  setTopicId('');
                }}
                className={inputStyle}
              >
                <option className={optionClass} value="">General note — no subject</option>
                {subjects.map((subject) => (
                  <option className={optionClass} key={subject.id} value={subject.id}>
                    {subject.name}
                  </option>
                ))}
              </select>

              <select
                value={topicId}
                onChange={(event) => setTopicId(event.target.value)}
                disabled={!subjectId || availableTopics.length === 0}
                className={inputStyle}
              >
                <option className={optionClass} value="">No specific topic</option>
                {availableTopics.map((topic) => (
                  <option className={optionClass} key={topic.id} value={topic.id}>
                    {topic.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="nt-scroll min-h-0 flex-1 overflow-y-auto px-4 py-4 sm:px-8 sm:py-6">
              <input
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                placeholder="Note title..."
                className="mb-4 w-full bg-transparent text-xl font-bold text-slate-900 outline-none placeholder:text-slate-300 sm:text-3xl"
              />

              <textarea
                value={content}
                onChange={(event) => setContent(event.target.value)}
                placeholder="Start writing your study notes..."
                className="min-h-[50vh] w-full resize-none bg-transparent text-sm leading-7 text-slate-700 outline-none placeholder:text-slate-300 sm:text-base sm:leading-8"
              />
            </div>

            <div className="shrink-0 border-t border-violet-100 bg-violet-50/50 px-4 pb-[max(0.875rem,env(safe-area-inset-bottom))] pt-3 shadow-[0_-12px_32px_-20px_rgba(91,75,214,0.3)] sm:px-6 sm:py-3.5">
              <div className="flex items-center justify-between gap-3">
                <div className="flex min-w-0 flex-col gap-1 sm:flex-row sm:items-center sm:gap-3">
                  <span className="w-fit rounded-full border border-violet-100 bg-white px-3 py-1 text-[11px] text-slate-600">
                    {wordCount} {wordCount === 1 ? 'word' : 'words'}
                  </span>
                  <span className="hidden text-[11px] text-slate-400 lg:inline">
                    Tip: press Ctrl+S to save and keep writing
                  </span>
                </div>

                <button
                  onClick={() => saveNote(false)}
                  disabled={saving || deleting}
                  className={`${btnPrimary} flex shrink-0 items-center justify-center gap-2 px-6 py-2.5 text-sm`}
                >
                  {saving ? (
                    <Loader2 size={16} className="animate-spin" />
                  ) : (
                    <Save size={16} />
                  )}
                  {saving ? 'Saving...' : 'Save note'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
