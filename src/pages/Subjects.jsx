import { useState, useEffect, useCallback } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useConfirm } from '../context/ConfirmContext';
import {
  Plus,
  Book,
  ChevronRight,
  X,
  Trash2,
  Loader2,
  AlertCircle,
  CheckCircle2,
  Sparkles
} from 'lucide-react';
import { Link } from 'react-router-dom';

const COLORS = [
  '#64748B',
  '#0891B2',
  '#059669',
  '#D97706',
  '#DC2626',
  '#7C3AED'
];

const EMPTY_SUBJECT = {
  name: '',
  color: '#64748B'
};

/* ---------- local styles ---------- */
const glass =
  'bg-white/90 backdrop-blur-xl border border-white/70 shadow-[0_12px_32px_-16px_rgba(91,75,214,0.28)] text-slate-900';

const btnPrimary =
  'sj-shine relative overflow-hidden bg-gradient-to-r from-[#8B7CF6] to-[#5B4BD6] text-white font-semibold rounded-full shadow-[0_12px_24px_-12px_rgba(91,75,214,0.8)] transition-all hover:-translate-y-0.5 active:translate-y-0 disabled:opacity-60 disabled:cursor-not-allowed disabled:hover:translate-y-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 focus-visible:ring-offset-2';

const styles = `
@keyframes sj-rise { from { opacity: 0; transform: translateY(14px); } to { opacity: 1; transform: none; } }
@keyframes sj-pop { from { opacity: 0; transform: scale(.96) translateY(10px); } to { opacity: 1; transform: none; } }
@keyframes sj-fade { from { opacity: 0; } to { opacity: 1; } }
@keyframes sj-skel { from { background-position: 200% 0; } to { background-position: -200% 0; } }
.sj-rise { animation: sj-rise .55s cubic-bezier(.2,.7,.2,1) both; }
.sj-pop { animation: sj-pop .3s cubic-bezier(.2,.7,.2,1) both; }
.sj-fade { animation: sj-fade .25s ease both; }
.sj-skel {
  background: linear-gradient(90deg, rgba(124,108,240,.08) 25%, rgba(124,108,240,.18) 50%, rgba(124,108,240,.08) 75%);
  background-size: 200% 100%;
  animation: sj-skel 1.6s ease-in-out infinite;
}
.sj-shine::before {
  content: ''; position: absolute; inset: 0; width: 40%;
  background: linear-gradient(100deg, transparent, rgba(255,255,255,.3), transparent);
  transform: translateX(-130%) skewX(-18deg); transition: transform .7s ease;
  pointer-events: none;
}
.sj-shine:hover::before { transform: translateX(330%) skewX(-18deg); }
@media (prefers-reduced-motion: reduce) {
  .sj-rise, .sj-pop, .sj-fade, .sj-skel { animation: none !important; }
  .sj-shine::before { transition: none; }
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
  return <span aria-hidden className={`sj-skel block rounded-lg ${className}`} />;
}

export default function Subjects() {
  const { user } = useAuth();
  const { toast } = useToast();
  const { confirm } = useConfirm();

  const [subjects, setSubjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isAdding, setIsAdding] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(null);
  const [newSubject, setNewSubject] = useState(EMPTY_SUBJECT);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const fetchSubjects = useCallback(async () => {
    if (!user?.id) {
      setSubjects([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    setError('');

    try {
      const { data, error } = await supabase
        .from('subjects')
        .select('*')
        .eq('user_id', user.id)
        .order('created_at', { ascending: true });

      if (error) throw error;

      setSubjects(data || []);
    } catch (err) {
      setError(err.message || 'Unable to load your subjects.');
    } finally {
      setLoading(false);
    }
  }, [user?.id]);

  useEffect(() => {
    fetchSubjects();
  }, [fetchSubjects]);

  async function addSubject(e) {
    e.preventDefault();

    if (!newSubject.name.trim() || !user?.id || saving) return;

    setSaving(true);
    setError('');
    setSuccess('');

    try {
      const { data, error } = await supabase
        .from('subjects')
        .insert({
          user_id: user.id,
          name: newSubject.name.trim(),
          color: newSubject.color
        })
        .select()
        .single();

      if (error) throw error;

      setSubjects(current => [...current, data]);
      setNewSubject(EMPTY_SUBJECT);
      setIsAdding(false);
      setSuccess('Subject created successfully.');
    } catch (err) {
      setError(err.message || 'Unable to create subject.');
    } finally {
      setSaving(false);
    }
  }

  async function deleteSubject(id) {
    const subject = subjects.find(item => item.id === id);

    if (!subject || deleting) return;

    const confirmed = await confirm({
      title: 'Delete subject?',
      message: `Delete "${subject.name}"? This action cannot be undone.`,
      confirmText: 'Delete subject',
      cancelText: 'Keep subject',
      danger: true
    });

    if (!confirmed) return;

    setDeleting(id);
    setError('');
    setSuccess('');

    try {
      const { error } = await supabase
        .from('subjects')
        .delete()
        .eq('id', id)
        .eq('user_id', user.id);

      if (error) throw error;

      setSubjects(current => current.filter(item => item.id !== id));
      setSuccess('Subject deleted successfully.');
    } catch (err) {
      setError(err.message || 'Unable to delete subject.');
    } finally {
      setDeleting(null);
    }
  }

  return (
    <div className="relative min-h-screen overflow-x-hidden text-slate-900">
      <style>{styles}</style>
      <Backdrop />

      <div className="relative z-10 mx-auto max-w-4xl space-y-6 px-4 py-4 pb-28 sm:px-6 sm:py-6">

        {/* Page heading */}
        <div className="sj-rise flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="mb-2 inline-flex items-center gap-2 rounded-full border border-violet-200 bg-violet-50 px-3 py-1 text-[11px] font-medium text-violet-700">
              <Sparkles size={13} />
              Learning workspace
            </p>

            <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              My subjects
            </h1>

            <p className="mt-1 max-w-md text-xs text-slate-500 sm:text-sm">
              Organise your subjects and access their learning materials.
            </p>
          </div>

          <button
            type="button"
            onClick={() => {
              setError('');
              setIsAdding(true);
            }}
            className={`${btnPrimary} inline-flex w-full items-center justify-center gap-2 px-5 py-2.5 text-xs sm:w-auto sm:text-sm`}
          >
            <Plus size={16} />
            Add subject
          </button>
        </div>

        {/* Notifications */}
        {error && (
          <div role="alert" className="sj-pop flex items-start gap-2.5 rounded-2xl bg-rose-100 p-3 text-xs text-rose-700 sm:text-sm">
            <AlertCircle size={17} className="mt-0.5 shrink-0 text-rose-500" />
            {error}
          </div>
        )}

        {success && (
          <div role="status" className="sj-pop flex items-start gap-2.5 rounded-2xl bg-emerald-100 p-3 text-xs text-emerald-700 sm:text-sm">
            <CheckCircle2 size={17} className="mt-0.5 shrink-0 text-emerald-600" />
            {success}
          </div>
        )}

        {/* Add subject dialog */}
        {isAdding && (
          <div
            className="sj-fade fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm"
            onClick={() => !saving && setIsAdding(false)}
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="add-subject-title"
              className="sj-pop w-full max-w-md rounded-3xl border border-white/70 bg-white p-5 text-slate-900 shadow-[0_24px_80px_rgba(91,75,214,0.25)] sm:p-7"
              onClick={e => e.stopPropagation()}
            >
              <div className="mb-5 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="relative">
                    <div className="absolute inset-0 rounded-xl bg-violet-300/50 blur-md" />
                    <div className="relative flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-[#8B7CF6] to-[#5B4BD6] text-white">
                      <Book size={19} />
                    </div>
                  </div>
                  <div>
                    <h2 id="add-subject-title" className="text-base font-bold text-slate-900 sm:text-lg">
                      Add a subject
                    </h2>
                    <p className="mt-0.5 text-[11px] text-slate-500 sm:text-xs">
                      Enter the subject details below.
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setIsAdding(false)}
                  disabled={saving}
                  aria-label="Close dialog"
                  className="rounded-lg p-2 text-slate-400 transition hover:bg-violet-50 hover:text-slate-700 disabled:opacity-40"
                >
                  <X size={18} />
                </button>
              </div>

              <form onSubmit={addSubject} className="space-y-5">

                <div>
                  <label htmlFor="subjectName" className="mb-1.5 block text-xs font-medium text-slate-700 sm:text-sm">
                    Subject name
                  </label>

                  <input
                    id="subjectName"
                    type="text"
                    autoFocus
                    required
                    maxLength={80}
                    placeholder="e.g. Mathematics"
                    className="w-full rounded-2xl border border-violet-100 bg-white px-4 py-3 text-sm text-slate-900 outline-none transition-all placeholder:text-slate-400 focus:border-violet-500 focus:ring-4 focus:ring-violet-500/15"
                    value={newSubject.name}
                    onChange={e => setNewSubject(current => ({
                      ...current,
                      name: e.target.value
                    }))}
                  />
                </div>

                <div>
                  <label className="mb-2.5 block text-xs font-medium text-slate-700 sm:text-sm">
                    Subject colour
                  </label>

                  <div className="flex flex-wrap gap-3">
                    {COLORS.map(color => {
                      const selected = newSubject.color === color;

                      return (
                        <button
                          key={color}
                          type="button"
                          aria-label={`Select colour ${color}`}
                          aria-pressed={selected}
                          onClick={() => setNewSubject(current => ({
                            ...current,
                            color
                          }))}
                          className={`flex h-9 w-9 items-center justify-center rounded-full text-white transition-all duration-200 ${
                            selected
                              ? 'scale-110 ring-2 ring-violet-300 ring-offset-2'
                              : 'hover:scale-110'
                          }`}
                          style={{
                            backgroundColor: color,
                            boxShadow: selected ? `0 0 20px ${color}` : 'none',
                          }}
                        >
                          {selected && <CheckCircle2 size={16} />}
                        </button>
                      );
                    })}
                  </div>

                  {/* live preview */}
                  <div className="mt-4 flex items-center gap-3 rounded-2xl border border-violet-100 bg-violet-50/50 p-3">
                    <div
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
                      style={{
                        backgroundColor: `${newSubject.color}25`,
                        color: newSubject.color,
                        boxShadow: `inset 0 0 0 1px ${newSubject.color}50`,
                      }}
                    >
                      <Book size={18} />
                    </div>
                    <p className="truncate text-xs font-semibold text-slate-900 sm:text-sm">
                      {newSubject.name.trim() || 'Subject preview'}
                    </p>
                  </div>
                </div>

                <div className="flex gap-2.5 border-t border-violet-100 pt-4">
                  <button
                    type="button"
                    onClick={() => setIsAdding(false)}
                    disabled={saving}
                    className="flex-1 rounded-full border border-violet-100 bg-white px-4 py-2.5 text-xs font-medium text-slate-700 transition hover:bg-violet-50 sm:text-sm"
                  >
                    Cancel
                  </button>

                  <button
                    type="submit"
                    disabled={saving || !newSubject.name.trim()}
                    className={`${btnPrimary} flex flex-1 items-center justify-center gap-2 px-4 py-2.5 text-xs sm:text-sm`}
                  >
                    {saving ? (
                      <>
                        <Loader2 size={15} className="animate-spin" />
                        Creating...
                      </>
                    ) : (
                      'Create subject'
                    )}
                  </button>
                </div>

              </form>
            </div>
          </div>
        )}

        {/* Subject count */}
        {!loading && subjects.length > 0 && (
          <div className="flex items-center justify-between">
            <p className="text-base font-semibold text-slate-900 sm:text-lg">
              Your subjects
            </p>
            <span className="rounded-full border border-violet-100 bg-white px-3 py-1 text-[11px] text-slate-500 shadow-sm sm:text-xs">
              {subjects.length} {subjects.length === 1 ? 'subject' : 'subjects'}
            </span>
          </div>
        )}

        {/* Loading */}
        {loading ? (
          <div
            className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4"
            aria-busy="true"
            aria-label="Loading subjects"
          >
            {[1, 2, 3, 4].map(n => (
              <div key={n} className={`${glass} flex items-center gap-4 rounded-3xl p-4`}>
                <Skeleton className="h-12 w-12 shrink-0 !rounded-xl" />
                <div className="flex-1">
                  <Skeleton className="h-4 w-2/3" />
                  <Skeleton className="mt-2.5 h-3 w-1/2" />
                </div>
              </div>
            ))}
          </div>
        ) : subjects.length === 0 ? (

          /* Empty state */
          <div className={`${glass} sj-pop rounded-3xl px-5 py-12 text-center`}>
            <div className="relative mx-auto mb-4 h-14 w-14">
              <div className="absolute inset-0 rounded-full bg-violet-200/60 blur-xl" />
              <div className="relative flex h-14 w-14 items-center justify-center rounded-2xl border border-violet-100 bg-violet-50 text-violet-600">
                <Book size={25} />
              </div>
            </div>

            <h3 className="text-base font-semibold text-slate-900 sm:text-lg">
              No subjects added
            </h3>

            <p className="mx-auto mt-1.5 max-w-sm text-xs text-slate-500 sm:text-sm">
              Start by adding a subject. You can organise your learning materials and topics under each subject.
            </p>

            <button
              type="button"
              onClick={() => setIsAdding(true)}
              className={`${btnPrimary} mt-5 inline-flex items-center gap-2 px-5 py-2.5 text-xs sm:text-sm`}
            >
              <Plus size={15} />
              Add your first subject
            </button>
          </div>

        ) : (

          /* Subjects list */
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4">
            {subjects.map((subject, i) => {
              const color = subject.color || '#64748B';

              return (
                <div
                  key={subject.id}
                  style={{ animationDelay: `${Math.min(i, 8) * 55}ms` }}
                  className="sj-rise group relative transition-all duration-300 hover:-translate-y-0.5"
                >
                  <div className={`${glass} relative rounded-3xl`}>
                    <Link
                      to={`/subjects/${subject.id}`}
                      className="block rounded-3xl p-4 pr-12 outline-none focus-visible:ring-2 focus-visible:ring-violet-500"
                    >
                      <div className="flex items-center gap-3.5">
                        <div
                          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl"
                          style={{
                            backgroundColor: `${color}25`,
                            color,
                            boxShadow: `inset 0 0 0 1px ${color}50`,
                          }}
                        >
                          <Book size={20} />
                        </div>

                        <div className="min-w-0 flex-1">
                          <h3 className="truncate text-sm font-semibold text-slate-900 sm:text-base">
                            {subject.name}
                          </h3>

                          <p className="mt-0.5 text-[11px] text-slate-500 sm:text-xs">
                            View learning materials
                          </p>
                        </div>

                        <ChevronRight
                          size={17}
                          className="shrink-0 text-slate-400 transition group-hover:translate-x-1 group-hover:text-violet-600"
                        />
                      </div>
                    </Link>

                    <button
                      type="button"
                      onClick={() => deleteSubject(subject.id)}
                      disabled={deleting === subject.id || !!deleting}
                      aria-label={`Delete ${subject.name}`}
                      title="Delete subject"
                      className="absolute right-3 top-3.5 rounded-lg p-2 text-slate-400 transition hover:bg-rose-50 hover:text-rose-500 disabled:opacity-50 sm:opacity-0 sm:group-hover:opacity-100 sm:focus:opacity-100"
                    >
                      {deleting === subject.id ? (
                        <Loader2 size={15} className="animate-spin" />
                      ) : (
                        <Trash2 size={15} />
                      )}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

      </div>
    </div>
  );
}
