import { useEffect, useMemo, useState } from 'react';
import {
  CalendarDays, Plus, Check, Trash2, Clock,
  BookOpen, Target, ListTodo, ChevronDown, X
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const today = () => {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
};

const priorities = {
  High: {
    pill: 'text-rose-600 bg-rose-50 border-rose-200',
    stripe: 'bg-rose-500',
  },
  Medium: {
    pill: 'text-amber-600 bg-amber-50 border-amber-200',
    stripe: 'bg-amber-500',
  },
  Low: {
    pill: 'text-emerald-600 bg-emerald-50 border-emerald-200',
    stripe: 'bg-emerald-500',
  },
};

const glass =
  'bg-white/90 backdrop-blur-xl border border-white/70 shadow-[0_12px_32px_-16px_rgba(91,75,214,0.28)] text-slate-900';

const inputStyle =
  'w-full bg-white border border-violet-100 rounded-2xl px-4 py-3 text-sm text-slate-900 placeholder:text-slate-400 outline-none transition-all focus:border-violet-500 focus:ring-4 focus:ring-violet-500/15';

const btnPrimary =
  'pl-shine relative overflow-hidden bg-gradient-to-r from-[#8B7CF6] to-[#5B4BD6] text-white font-semibold rounded-full shadow-[0_12px_24px_-12px_rgba(91,75,214,0.8)] transition-all hover:-translate-y-0.5 active:translate-y-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 focus-visible:ring-offset-2';

const optionClass = 'bg-white text-slate-900';

const styles = `
@keyframes pl-rise { from { opacity: 0; transform: translateY(14px); } to { opacity: 1; transform: none; } }
@keyframes pl-pop { from { opacity: 0; transform: scale(.97) translateY(-8px); } to { opacity: 1; transform: none; } }
@keyframes pl-bar { from { transform: scaleX(0); } to { transform: scaleX(1); } }
@keyframes pl-skel { from { background-position: 200% 0; } to { background-position: -200% 0; } }
.pl-rise { animation: pl-rise .55s cubic-bezier(.2,.7,.2,1) both; }
.pl-pop { animation: pl-pop .3s cubic-bezier(.2,.7,.2,1) both; }
.pl-bar { transform-origin: left; animation: pl-bar 1s cubic-bezier(.2,.7,.2,1) both; }
.pl-skel {
  background: linear-gradient(90deg, rgba(124,108,240,.08) 25%, rgba(124,108,240,.18) 50%, rgba(124,108,240,.08) 75%);
  background-size: 200% 100%;
  animation: pl-skel 1.6s ease-in-out infinite;
}
.pl-shine::before {
  content: ''; position: absolute; inset: 0; width: 40%;
  background: linear-gradient(100deg, transparent, rgba(255,255,255,.3), transparent);
  transform: translateX(-130%) skewX(-18deg); transition: transform .7s ease;
  pointer-events: none;
}
.pl-shine:hover::before { transform: translateX(330%) skewX(-18deg); }
.pl-scroll::-webkit-scrollbar { height: 0; }
@media (prefers-reduced-motion: reduce) {
  .pl-rise, .pl-pop, .pl-bar, .pl-skel { animation: none !important; }
  .pl-shine::before { transition: none; }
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
  return <span aria-hidden className={`pl-skel block rounded-lg ${className}`} />;
}

export default function Planner() {
  const { user } = useAuth();
  const storageKey = `pdt-study-planner-${user?.id || 'guest'}`;

  const [tasks, setTasks] = useState([]);
  const [loaded, setLoaded] = useState(false);
  const [filter, setFilter] = useState('All');
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({
    title: '',
    subject: '',
    date: today(),
    priority: 'Medium',
  });

  useEffect(() => {
    try {
      const saved = localStorage.getItem(storageKey);
      setTasks(saved ? JSON.parse(saved) : []);
    } catch {
      setTasks([]);
    }
    setLoaded(true);
  }, [storageKey]);

  useEffect(() => {
    if (loaded) {
      localStorage.setItem(storageKey, JSON.stringify(tasks));
    }
  }, [tasks, loaded, storageKey]);

  const addTask = (e) => {
    e.preventDefault();
    if (!form.title.trim()) return;

    setTasks((current) => [
      {
        id: crypto.randomUUID(),
        title: form.title.trim(),
        subject: form.subject.trim() || 'General study',
        date: form.date,
        priority: form.priority,
        completed: false,
        createdAt: new Date().toISOString(),
      },
      ...current,
    ]);

    setForm({
      title: '',
      subject: '',
      date: today(),
      priority: 'Medium',
    });
    setShowForm(false);
  };

  const toggleTask = (id) => {
    setTasks((current) =>
      current.map((task) =>
        task.id === id ? { ...task, completed: !task.completed } : task
      )
    );
  };

  const deleteTask = (id) => {
    setTasks((current) => current.filter((task) => task.id !== id));
  };

  const completed = tasks.filter((task) => task.completed).length;
  const pending = tasks.length - completed;
  const progress = tasks.length ? Math.round((completed / tasks.length) * 100) : 0;

  const filteredTasks = useMemo(() => {
    const currentDay = today();

    return [...tasks]
      .filter((task) => {
        if (filter === 'Today') return task.date === currentDay;
        if (filter === 'Upcoming') return task.date > currentDay;
        if (filter === 'Completed') return task.completed;
        return true;
      })
      .sort((a, b) => a.date.localeCompare(b.date));
  }, [tasks, filter]);

  const formatDate = (value) => {
    if (value === today()) return 'Today';
    return new Date(`${value}T00:00:00`).toLocaleDateString('en-KE', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  };

  return (
    <div className="relative min-h-screen overflow-x-hidden text-slate-900">
      <style>{styles}</style>
      <Backdrop />

      <div className="relative z-10 mx-auto max-w-6xl space-y-6 px-4 py-4 pb-28 sm:px-6 sm:py-6 lg:px-8">

        {/* HEADER */}
        <div className="pl-rise flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="mb-2 inline-flex items-center gap-2 rounded-full border border-violet-200 bg-violet-50 px-3 py-1 text-[11px] font-medium text-violet-700">
              <CalendarDays size={13} />
              Study organisation
            </p>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              Study planner
            </h1>
            <p className="mt-1 max-w-md text-xs text-slate-500 sm:text-sm">
              Organise your study sessions and stay on track.
            </p>
          </div>

          <button
            onClick={() => setShowForm(!showForm)}
            className={`${btnPrimary} inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm`}
          >
            {showForm ? <X size={17} /> : <Plus size={17} />}
            {showForm ? 'Close' : 'Add task'}
          </button>
        </div>

        {/* STATS */}
        <div className="grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-4">
          <StatCard icon={ListTodo} label="Total tasks" value={tasks.length} loading={!loaded} accent="violet" delay={40} />
          <StatCard icon={Clock} label="Pending" value={pending} loading={!loaded} accent="amber" delay={100} />
          <StatCard icon={Check} label="Completed" value={completed} loading={!loaded} accent="emerald" delay={160} />
          <StatCard icon={Target} label="Progress" value={`${progress}%`} loading={!loaded} accent="violet" delay={220} />
        </div>

        {/* PROGRESS */}
        <section className="pl-rise" style={{ animationDelay: '240ms' }}>
          <div className={`${glass} rounded-3xl p-4 sm:p-5`}>
            <div className="mb-3 flex items-center justify-between">
              <div>
                <h2 className="text-sm font-semibold text-slate-900 sm:text-base">Your progress</h2>
                <p className="mt-0.5 text-[11px] text-slate-500 sm:text-xs">
                  {completed} of {tasks.length} tasks completed
                </p>
              </div>
              <span className="text-2xl font-bold tabular-nums text-violet-600 sm:text-3xl">
                {progress}%
              </span>
            </div>

            <div className="h-2.5 overflow-hidden rounded-full bg-violet-100">
              {loaded && (
                <div
                  className="pl-bar h-full rounded-full"
                  style={{
                    width: `${progress}%`,
                    minWidth: progress > 0 ? '8px' : '0px',
                    background: 'linear-gradient(90deg, #8B7CF6 0%, #6D5CE8 100%)',
                  }}
                />
              )}
            </div>
          </div>
        </section>

        {/* FORM */}
        {showForm && (
          <form onSubmit={addTask} className="pl-pop">
            <div className={`${glass} space-y-4 rounded-3xl p-4 sm:p-6`}>
              <div className="flex items-center justify-between">
                <h2 className="text-base font-semibold text-slate-900 sm:text-lg">Create a study task</h2>
                <button
                  type="button"
                  onClick={() => setShowForm(false)}
                  className="rounded-full px-3 py-1.5 text-xs text-slate-500 transition hover:bg-violet-50 hover:text-slate-700 sm:text-sm"
                >
                  Cancel
                </button>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Task title">
                  <input
                    required
                    value={form.title}
                    onChange={(e) => setForm({ ...form, title: e.target.value })}
                    placeholder="e.g. Revise computer networks"
                    className={inputStyle}
                  />
                </Field>

                <Field label="Subject">
                  <input
                    value={form.subject}
                    onChange={(e) => setForm({ ...form, subject: e.target.value })}
                    placeholder="e.g. Networking"
                    className={inputStyle}
                  />
                </Field>

                <Field label="Study date">
                  <input
                    type="date"
                    min={today()}
                    required
                    value={form.date}
                    onChange={(e) => setForm({ ...form, date: e.target.value })}
                    className={inputStyle}
                  />
                </Field>

                <Field label="Priority">
                  <div className="relative">
                    <select
                      value={form.priority}
                      onChange={(e) => setForm({ ...form, priority: e.target.value })}
                      className={`${inputStyle} appearance-none pr-10`}
                    >
                      <option className={optionClass}>High</option>
                      <option className={optionClass}>Medium</option>
                      <option className={optionClass}>Low</option>
                    </select>
                    <ChevronDown
                      size={16}
                      className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                    />
                  </div>
                </Field>
              </div>

              <button
                type="submit"
                className={`${btnPrimary} w-full px-5 py-2.5 text-sm sm:w-auto`}
              >
                Save task
              </button>
            </div>
          </form>
        )}

        {/* TASKS */}
        <section>
          <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-lg font-semibold text-slate-900 sm:text-xl">Your tasks</h2>
              <p className="mt-0.5 text-xs text-slate-500 sm:text-sm">
                Keep your learning organised.
              </p>
            </div>

            <div className="pl-scroll flex gap-1 overflow-x-auto rounded-full border border-violet-100 bg-white p-1 shadow-sm">
              {['All', 'Today', 'Upcoming', 'Completed'].map((item) => (
                <button
                  key={item}
                  onClick={() => setFilter(item)}
                  className={`whitespace-nowrap rounded-full px-3.5 py-1.5 text-[11px] font-semibold transition-all sm:text-xs ${
                    filter === item
                      ? 'bg-gradient-to-r from-[#8B7CF6] to-[#5B4BD6] text-white shadow-[0_8px_16px_-8px_rgba(91,75,214,0.7)]'
                      : 'text-slate-500 hover:bg-violet-50 hover:text-violet-700'
                  }`}
                >
                  {item}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2.5">
            {!loaded ? (
              <div className="space-y-2.5" aria-busy="true" aria-label="Loading your tasks">
                {[1, 2, 3].map((n) => (
                  <div key={n} className={`${glass} flex items-start gap-3 rounded-3xl p-4`}>
                    <Skeleton className="mt-1 h-5 w-5 !rounded-md" />
                    <div className="flex-1">
                      <Skeleton className="h-4 w-2/3" />
                      <div className="mt-3 flex gap-3">
                        <Skeleton className="h-3 w-20" />
                        <Skeleton className="h-3 w-24" />
                      </div>
                    </div>
                    <Skeleton className="h-6 w-14 !rounded-lg" />
                  </div>
                ))}
              </div>
            ) : filteredTasks.length === 0 ? (
              <div className={`${glass} pl-pop rounded-3xl px-5 py-12 text-center`}>
                <div className="relative mx-auto mb-4 h-14 w-14">
                  <div className="absolute inset-0 rounded-full bg-violet-200/60 blur-xl" />
                  <div className="relative flex h-14 w-14 items-center justify-center rounded-2xl border border-violet-100 bg-violet-50 text-violet-600">
                    <BookOpen size={24} />
                  </div>
                </div>
                <h3 className="text-base font-semibold text-slate-900 sm:text-lg">Nothing here yet</h3>
                <p className="mt-1.5 text-xs text-slate-500 sm:text-sm">
                  {filter === 'All'
                    ? 'Add your first study task to get started.'
                    : `No ${filter.toLowerCase()} tasks found.`}
                </p>
                {filter === 'All' && (
                  <button
                    onClick={() => setShowForm(true)}
                    className={`${btnPrimary} mt-5 inline-flex items-center gap-2 px-5 py-2.5 text-sm`}
                  >
                    <Plus size={16} />
                    Create your first task
                  </button>
                )}
              </div>
            ) : (
              filteredTasks.map((task, i) => {
                const level = priorities[task.priority] || priorities.Medium;

                return (
                  <article
                    key={task.id}
                    style={{ animationDelay: `${Math.min(i, 8) * 45}ms` }}
                    className={`pl-rise group relative transition-all duration-300 ${
                      task.completed ? 'opacity-60' : 'hover:-translate-y-0.5'
                    }`}
                  >
                    <div className={`${glass} relative flex items-start gap-3 overflow-hidden rounded-3xl p-3.5 pl-5 sm:p-4 sm:pl-5`}>
                      <span className={`absolute inset-y-3 left-0 w-1 rounded-r-full ${task.completed ? 'bg-slate-300' : level.stripe}`} />

                      <button
                        onClick={() => toggleTask(task.id)}
                        aria-label={task.completed ? 'Mark as pending' : 'Mark as completed'}
                        className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition-all sm:h-6 sm:w-6 sm:rounded-lg ${
                          task.completed
                            ? 'border-transparent bg-gradient-to-br from-[#8B7CF6] to-[#5B4BD6] text-white shadow-md shadow-violet-500/30'
                            : 'border-slate-300 hover:border-violet-500 hover:bg-violet-50'
                        }`}
                      >
                        {task.completed && <Check size={13} strokeWidth={3} />}
                      </button>

                      <div className="min-w-0 flex-1">
                        <h3 className={`break-words text-sm font-semibold sm:text-base ${
                          task.completed ? 'text-slate-400 line-through' : 'text-slate-900'
                        }`}>
                          {task.title}
                        </h3>
                        <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[11px] sm:text-xs">
                          <span className="rounded-full border border-violet-100 bg-violet-50 px-2.5 py-0.5 text-violet-700">
                            {task.subject}
                          </span>
                          <span className="flex items-center gap-1 text-slate-400">
                            <CalendarDays size={12} />
                            {formatDate(task.date)}
                          </span>
                        </div>
                      </div>

                      <div className="flex shrink-0 flex-col items-end gap-2">
                        <span className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold sm:px-2.5 sm:py-1 sm:text-[11px] ${level.pill}`}>
                          {task.priority}
                        </span>
                        <button
                          onClick={() => deleteTask(task.id)}
                          aria-label="Delete task"
                          className="rounded-lg p-1 text-slate-400 transition hover:bg-rose-50 hover:text-rose-500 sm:p-1.5"
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })
            )}
          </div>
        </section>

        <p className="text-center text-[11px] text-slate-400 sm:text-xs">
          Small, consistent study sessions build lasting progress.
        </p>
      </div>
    </div>
  );
}

const STAT_ACCENTS = {
  amber: { tile: 'border-amber-200 bg-amber-100 text-amber-600', glow: 'bg-amber-200/50' },
  emerald: { tile: 'border-emerald-200 bg-emerald-100 text-emerald-600', glow: 'bg-emerald-200/50' },
  violet: { tile: 'border-violet-200 bg-violet-100 text-violet-600', glow: 'bg-violet-200/50' },
};

function StatCard({ icon: Icon, label, value, loading, accent = 'violet', delay = 0 }) {
  const a = STAT_ACCENTS[accent];

  return (
    <div
      className="pl-rise"
      style={{ animationDelay: `${delay}ms` }}
    >
      <div className={`${glass} relative h-full overflow-hidden rounded-2xl p-3.5 sm:rounded-3xl sm:p-4`}>
        <div className={`absolute -right-8 -top-8 h-24 w-24 rounded-full blur-2xl ${a.glow}`} />

        <div className={`relative mb-2.5 flex h-9 w-9 items-center justify-center rounded-xl border ${a.tile}`}>
          <Icon size={17} />
        </div>
        <p className="relative text-[11px] text-slate-500 sm:text-xs">{label}</p>
        <div className="relative mt-0.5 text-xl font-bold tabular-nums text-slate-900 sm:text-2xl">
          {loading ? <Skeleton className="mt-1.5 h-6 w-10" /> : value}
        </div>
      </div>
    </div>
  );
}

function Field({ label, children }) {
  return (
    <label className="block space-y-1.5">
      <span className="text-xs font-medium text-slate-700 sm:text-sm">{label}</span>
      {children}
    </label>
  );
}
