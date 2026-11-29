import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { supabase } from '../lib/supabase';

import {
  BookOpen,
  FileText,
  Layers,
  ArrowUpRight,
  ChartNoAxesColumnIncreasing,
  BookMarked,
  GraduationCap,
  ChevronRight,
  LayoutGrid,
  ClipboardList,
  Target,
  Sparkles,
  Plus,
  RefreshCw,
  Clock,
  Trophy,
} from 'lucide-react';

const initialStats = {
  sessions: 0,
  notes: 0,
  cards: 0,
  quizzes: 0,
  attempts: 0,
  averageScore: 0,
};

/* ---------- local styles (self-contained, no extra files needed) ---------- */
// Colours use exact hex values so they work even if the Tailwind cyan palette is customised.
const glass =
  'bg-white/[0.04] backdrop-blur-xl border border-white/10 shadow-[0_8px_32px_rgba(0,0,0,0.35)] text-white';

const focusRing =
  'focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#22D3EE]/30';

const RING = 339.292; // 2 * PI * 54

const styles = `
@import url('https://fonts.googleapis.com/css2?family=Outfit:wght@400;500;600;700;800&display=swap');
.db-root { font-family: 'Outfit', ui-sans-serif, system-ui, sans-serif; }
.db-grid {
  background-image:
    linear-gradient(rgba(255,255,255,0.035) 1px, transparent 1px),
    linear-gradient(90deg, rgba(255,255,255,0.035) 1px, transparent 1px);
  background-size: 44px 44px;
  -webkit-mask-image: radial-gradient(ellipse 70% 55% at 50% 0%, #000 30%, transparent 100%);
          mask-image: radial-gradient(ellipse 70% 55% at 50% 0%, #000 30%, transparent 100%);
}
@keyframes db-float { 0%,100% { transform: translate3d(0,0,0) scale(1); } 50% { transform: translate3d(30px,-24px,0) scale(1.08); } }
@keyframes db-rise { from { opacity: 0; transform: translateY(14px); } to { opacity: 1; transform: none; } }
@keyframes db-ring { from { stroke-dashoffset: ${RING}; } }
@keyframes db-bar { from { transform: scaleX(0); } to { transform: scaleX(1); } }
@keyframes db-skel { from { background-position: 200% 0; } to { background-position: -200% 0; } }
.db-orb { animation: db-float 14s ease-in-out infinite; }
.db-skel {
  background: linear-gradient(90deg, rgba(255,255,255,.05) 25%, rgba(255,255,255,.14) 50%, rgba(255,255,255,.05) 75%);
  background-size: 200% 100%;
  animation: db-skel 1.6s ease-in-out infinite;
}
.db-rise { animation: db-rise .55s cubic-bezier(.2,.7,.2,1) both; }
.db-ring { animation: db-ring 1.2s cubic-bezier(.2,.7,.2,1) both; }
.db-bar { transform-origin: left; animation: db-bar 1s cubic-bezier(.2,.7,.2,1) both; }
@media (prefers-reduced-motion: reduce) {
  .db-orb, .db-rise, .db-ring, .db-bar, .db-skel { animation: none !important; }
}
`;

/* ---------- helpers ---------- */

function greeting() {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

function todayLabel() {
  return new Date().toLocaleDateString('en-GB', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });
}

function timeAgo(date) {
  if (!date) return '';

  const seconds = Math.max(0, Math.round((Date.now() - new Date(date).getTime()) / 1000));

  if (seconds < 60) return 'Just now';
  if (seconds < 3600) return `${Math.floor(seconds / 60)} min ago`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)} h ago`;
  if (seconds < 604800) return `${Math.floor(seconds / 86400)} d ago`;

  return new Date(date).toLocaleDateString('en-KE', { day: 'numeric', month: 'short' });
}

function scoreTone(percent) {
  if (percent >= 80) return 'border-emerald-400/25 bg-emerald-400/10 text-emerald-300';
  if (percent >= 50) return 'border-amber-400/25 bg-amber-400/10 text-amber-300';
  return 'border-rose-400/25 bg-rose-400/10 text-rose-300';
}

/* ---------- small building blocks ---------- */

function Backdrop() {
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 overflow-hidden">
      <div className="db-grid absolute inset-0" />
      <div className="db-orb absolute -top-40 -left-32 h-[34rem] w-[34rem] rounded-full bg-[#22D3EE]/20 blur-[120px]" />
      <div className="db-orb absolute top-1/3 -right-40 h-[30rem] w-[30rem] rounded-full bg-violet-600/20 blur-[120px]" style={{ animationDelay: '-5s' }} />
      <div className="db-orb absolute -bottom-48 left-1/3 h-[28rem] w-[28rem] rounded-full bg-blue-600/15 blur-[120px]" style={{ animationDelay: '-9s' }} />
    </div>
  );
}

function Skeleton({ className = '' }) {
  return <span aria-hidden className={`db-skel block rounded-lg ${className}`} />;
}

// Counts up to a number when it first loads
function CountUp({ value, suffix = '' }) {
  const [shown, setShown] = useState(0);

  useEffect(() => {
    const target = Number(value) || 0;
    if (target === 0) {
      setShown(0);
      return;
    }

    let frame;
    const start = performance.now();
    const duration = 900;

    const tick = now => {
      const t = Math.min((now - start) / duration, 1);
      const eased = 1 - Math.pow(1 - t, 3);
      setShown(Math.round(target * eased));
      if (t < 1) frame = requestAnimationFrame(tick);
    };

    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [value]);

  return <>{shown}{suffix}</>;
}

const ACCENTS = {
  cyan: {
    glow: 'bg-[#22D3EE]/30',
    tile: 'border-[#22D3EE]/20 bg-[#22D3EE]/10 text-[#67E8F9]',
    edge: 'hover:from-[#22D3EE]/50',
  },
  violet: {
    glow: 'bg-violet-400/30',
    tile: 'border-violet-400/20 bg-violet-400/10 text-violet-300',
    edge: 'hover:from-violet-400/50',
  },
  amber: {
    glow: 'bg-amber-400/25',
    tile: 'border-amber-400/20 bg-amber-400/10 text-amber-300',
    edge: 'hover:from-amber-400/50',
  },
  emerald: {
    glow: 'bg-emerald-400/25',
    tile: 'border-emerald-400/20 bg-emerald-400/10 text-emerald-300',
    edge: 'hover:from-emerald-400/50',
  },
};

function StatCard({ label, value, icon: Icon, loading, accent, delay = 0 }) {
  return (
    <div
      className="db-rise rounded-2xl bg-gradient-to-br from-white/15 to-white/0 p-px"
      style={{ animationDelay: `${delay}ms` }}
    >
      <div className={`${glass} relative h-full overflow-hidden rounded-2xl p-3.5 sm:p-5`}>
        <div className={`absolute -right-8 -top-8 h-28 w-28 rounded-full blur-2xl ${accent.glow}`} />

        <div className="relative flex items-center justify-between gap-2">
          <span className="text-xs text-slate-300 sm:text-sm">{label}</span>
          <span className={`flex h-9 w-9 items-center justify-center rounded-xl border ${accent.tile}`}>
            <Icon size={17} strokeWidth={1.8} />
          </span>
        </div>

        <div className="relative mt-4 text-3xl font-bold tabular-nums text-white sm:text-4xl">
          {loading ? (
            <Skeleton className="h-9 w-14" />
          ) : (
            <CountUp value={value} />
          )}
        </div>
      </div>
    </div>
  );
}

function QuickAction({ to, icon: Icon, label, hint, accent, delay = 0 }) {
  return (
    <Link
      to={to}
      style={{ animationDelay: `${delay}ms` }}
      className={`db-rise group rounded-2xl bg-gradient-to-br from-white/15 via-white/5 to-white/0 p-px transition-all duration-300 hover:-translate-y-1 active:translate-y-0 ${accent.edge} ${focusRing}`}
    >
      <div className={`${glass} flex h-full flex-col gap-3 rounded-2xl p-4 transition-colors group-hover:bg-white/[0.07]`}>
        <span className={`flex h-11 w-11 items-center justify-center rounded-xl border ${accent.tile}`}>
          <Icon size={20} />
        </span>
        <div>
          <p className="text-sm font-semibold text-white">{label}</p>
          <p className="mt-0.5 text-xs text-slate-400">{hint}</p>
        </div>
      </div>
    </Link>
  );
}

function ResourceLink({ to, icon: Icon, title, subtitle, accent, delay = 0 }) {
  return (
    <Link
      to={to}
      style={{ animationDelay: `${delay}ms` }}
      className={`db-rise group rounded-2xl bg-gradient-to-br from-white/15 via-white/5 to-white/0 p-px transition-all duration-300 hover:-translate-y-1 ${accent.edge} ${focusRing}`}
    >
      <div className={`${glass} flex h-full items-center gap-4 rounded-2xl p-4 transition-colors group-hover:bg-white/[0.07]`}>
        <div className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border ${accent.tile}`}>
          <Icon size={21} />
        </div>

        <div className="min-w-0 flex-1">
          <h3 className="text-sm font-semibold text-white sm:text-base">{title}</h3>
          <div className="mt-1 text-xs text-slate-300 sm:text-sm">{subtitle}</div>
        </div>

        <ChevronRight
          size={18}
          className="text-slate-400 transition-transform group-hover:translate-x-1 group-hover:text-white"
        />
      </div>
    </Link>
  );
}

function SectionHeader({ icon: Icon, title, subtitle, action }) {
  return (
    <div className="mb-4 flex items-end justify-between gap-3">
      <div>
        <div className="flex items-center gap-2">
          {Icon && <Icon size={19} className="text-[#67E8F9]" />}
          <h2 className="text-lg font-semibold text-white">{title}</h2>
        </div>
        {subtitle && <p className="mt-1 text-sm text-slate-400">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}

function ViewAll({ to, children }) {
  return (
    <Link
      to={to}
      className={`group flex shrink-0 items-center gap-1 rounded-full border border-white/10 bg-white/[0.05] px-3 py-1.5 text-xs font-medium text-[#67E8F9] transition-colors hover:bg-white/10 hover:text-white ${focusRing}`}
    >
      {children}
      <ChevronRight size={14} className="transition-transform group-hover:translate-x-0.5" />
    </Link>
  );
}

export default function Dashboard() {
  const { profile, user } = useAuth();

  const [stats, setStats] = useState(initialStats);
  const [subjects, setSubjects] = useState([]);
  const [recentNotes, setRecentNotes] = useState([]);
  const [recentAttempts, setRecentAttempts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statsError, setStatsError] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let active = true;

    async function fetchDashboardData() {
      if (!user?.id) {
        setLoading(false);
        return;
      }

      setLoading(true);
      setStatsError(false);

      try {
        const [
          sessionsRes,
          notesRes,
          cardsRes,
          subjectsRes,
          quizzesRes,
          attemptsRes,
          recentNotesRes,
          quizTitlesRes,
        ] = await Promise.all([
          supabase
            .from('tutor_conversations')
            .select('*', { count: 'exact', head: true })
            .eq('user_id', user.id),

          supabase
            .from('study_notes')
            .select('*', { count: 'exact', head: true })
            .eq('user_id', user.id),

          supabase
            .from('flashcards')
            .select('*', { count: 'exact', head: true })
            .eq('user_id', user.id),

          supabase
            .from('subjects')
            .select('id, name, color')
            .eq('user_id', user.id)
            .order('created_at', { ascending: true }),

          supabase
            .from('study_quizzes')
            .select('*', { count: 'exact', head: true })
            .eq('user_id', user.id),

          supabase
            .from('study_quiz_attempts')
            .select('quiz_id, score, total_questions, completed_at')
            .eq('user_id', user.id)
            .order('completed_at', { ascending: false }),

          supabase
            .from('study_notes')
            .select('id, title, content, updated_at')
            .eq('user_id', user.id)
            .order('updated_at', { ascending: false })
            .limit(3),

          supabase
            .from('study_quizzes')
            .select('id, title')
            .eq('user_id', user.id),
        ]);

        if (!active) return;

        const errors = [
          sessionsRes.error,
          notesRes.error,
          cardsRes.error,
          subjectsRes.error,
          quizzesRes.error,
          attemptsRes.error,
          recentNotesRes.error,
          quizTitlesRes.error,
        ];

        setStatsError(errors.some(Boolean));

        const attempts = attemptsRes.data || [];

        const averageScore = attempts.length
          ? Math.round(
              attempts.reduce(
                (sum, attempt) =>
                  sum +
                  (attempt.score /
                    Math.max(attempt.total_questions || 1, 1)) *
                    100,
                0
              ) / attempts.length
            )
          : 0;

        setStats({
          sessions: sessionsRes.count ?? 0,
          notes: notesRes.count ?? 0,
          cards: cardsRes.count ?? 0,
          quizzes: quizzesRes.count ?? 0,
          attempts: attempts.length,
          averageScore,
        });

        setSubjects(subjectsRes.data || []);
        setRecentNotes(recentNotesRes.data || []);

        const titles = new Map((quizTitlesRes.data || []).map(quiz => [quiz.id, quiz.title]));

        setRecentAttempts(
          attempts.slice(0, 3).map(attempt => ({
            ...attempt,
            title: titles.get(attempt.quiz_id) || 'Quiz',
            percent: Math.round(
              (attempt.score / Math.max(attempt.total_questions || 1, 1)) * 100
            ),
          }))
        );
      } catch (error) {
        console.error('Dashboard statistics error:', error);

        if (active) setStatsError(true);
      } finally {
        if (active) setLoading(false);
      }
    }

    fetchDashboardData();

    return () => {
      active = false;
    };
  }, [user?.id, reloadKey]);

  const fullName = profile?.full_name || 'Student';
  const firstName = fullName.split(' ')[0];
  const score = Math.min(stats.averageScore, 100);

  return (
    <div className="db-root relative min-h-screen overflow-x-hidden bg-[#060B16] text-white">
      <style>{styles}</style>
      <Backdrop />

      <main className="relative z-10 mx-auto w-full max-w-5xl space-y-9 px-4 py-6 pb-12 sm:px-6 sm:py-10">

        {/* HERO */}
        <section className="db-rise relative overflow-hidden rounded-3xl border border-white/10 bg-gradient-to-br from-white/[0.08] to-white/[0.02] p-6 backdrop-blur-xl sm:p-9">
          <div className="pointer-events-none absolute -right-16 -top-16 h-64 w-64 rounded-full bg-gradient-to-br from-[#22D3EE]/30 to-violet-500/30 blur-3xl" />

          <div className="relative flex flex-col gap-7 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="inline-flex items-center gap-2 rounded-full border border-[#22D3EE]/20 bg-[#22D3EE]/10 px-3 py-1 text-xs font-medium text-[#67E8F9]">
                <Sparkles size={13} />
                {todayLabel()}
              </p>

              <h1 className="mt-4 bg-gradient-to-b from-white via-white to-slate-400 bg-clip-text text-3xl font-bold tracking-tight text-transparent sm:text-5xl">
                {greeting()}, {firstName}
              </h1>

              <p className="mt-3 max-w-md text-slate-300">
                Pick up where you left off, or start something new.
              </p>
            </div>

            <div className="flex flex-col gap-2.5 sm:items-end">
              <Link
                to="/tutor"
                className={`inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#22D3EE] via-sky-500 to-violet-500 px-6 py-3.5 text-sm font-semibold text-white shadow-lg shadow-[#22D3EE]/20 transition-all hover:-translate-y-0.5 hover:shadow-[#22D3EE]/40 ${focusRing}`}
              >
                <Sparkles size={16} />
                Ask the tutor
              </Link>

              <div className="flex items-center justify-center gap-2 text-xs text-slate-400 sm:justify-end">
                <GraduationCap size={15} className="text-[#67E8F9]" />
                My Learning
              </div>
            </div>
          </div>
        </section>

        {/* QUICK ACTIONS */}
        <section>
          <SectionHeader title="Quick start" subtitle="Jump straight into studying." />

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <QuickAction to="/tutor" icon={BookOpen} label="Ask the tutor" hint="Get help on any topic" accent={ACCENTS.cyan} delay={40} />
            <QuickAction to="/quizzes" icon={ClipboardList} label="Take a quiz" hint="Generate or practise" accent={ACCENTS.amber} delay={90} />
            <QuickAction to="/notes" icon={Plus} label="Write a note" hint="Capture what you learn" accent={ACCENTS.violet} delay={140} />
            <QuickAction to="/planner" icon={Target} label="Plan your study" hint="Organise your tasks" accent={ACCENTS.emerald} delay={190} />
          </div>
        </section>

        {/* LEARNING ACTIVITY */}
        <section>
          <SectionHeader
            title="Learning activity"
            subtitle="Your recorded activity on PDT Study."
          />

          <div className="grid grid-cols-3 gap-2.5 sm:gap-4">
            <StatCard
              label="Sessions"
              value={stats.sessions}
              icon={BookOpen}
              loading={loading}
              accent={ACCENTS.cyan}
              delay={60}
            />

            <StatCard
              label="Notes"
              value={stats.notes}
              icon={FileText}
              loading={loading}
              accent={ACCENTS.violet}
              delay={120}
            />

            <StatCard
              label="Flashcards"
              value={stats.cards}
              icon={Layers}
              loading={loading}
              accent={ACCENTS.amber}
              delay={180}
            />
          </div>

          {statsError && (
            <div
              role="alert"
              className="mt-3 flex flex-col gap-2.5 rounded-xl border border-amber-400/20 bg-amber-400/10 px-3.5 py-3 text-xs text-amber-200 sm:flex-row sm:items-center sm:justify-between"
            >
              <span>Some statistics could not be loaded.</span>
              <button
                type="button"
                onClick={() => setReloadKey(key => key + 1)}
                disabled={loading}
                className={`inline-flex w-fit items-center gap-1.5 rounded-lg border border-amber-400/30 bg-amber-400/10 px-3 py-1.5 font-semibold transition hover:bg-amber-400/20 disabled:opacity-50 ${focusRing}`}
              >
                <RefreshCw size={13} className={loading ? 'animate-spin' : ''} />
                Try again
              </button>
            </div>
          )}
        </section>

        {/* ACADEMIC PROGRESS */}
        <section className="db-rise rounded-3xl bg-gradient-to-br from-white/15 via-white/5 to-white/0 p-px" style={{ animationDelay: '200ms' }}>
          <div className={`${glass} rounded-3xl p-5 sm:p-7`}>
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3.5">
                <div className="relative">
                  <div className="absolute inset-0 rounded-xl bg-[#22D3EE]/40 blur-md" />
                  <div className="relative flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-[#22D3EE] to-violet-500">
                    <ChartNoAxesColumnIncreasing size={20} className="text-white" />
                  </div>
                </div>

                <div>
                  <h2 className="text-base font-semibold text-white">
                    Academic progress
                  </h2>
                  <p className="mt-1 text-xs text-slate-300 sm:text-sm">
                    Based on your completed quiz attempts.
                  </p>
                </div>
              </div>

              <Link
                to="/quizzes"
                className={`group flex shrink-0 items-center gap-1 rounded-full border border-white/10 bg-white/[0.05] px-3 py-1.5 text-xs font-medium text-[#67E8F9] transition-colors hover:bg-white/10 hover:text-white ${focusRing}`}
              >
                Quizzes
                <ArrowUpRight size={14} className="transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
              </Link>
            </div>

            {loading && (
              <div className="mt-7 grid items-center gap-6 border-t border-white/10 pt-6 sm:grid-cols-[auto_1fr]" aria-busy="true">
                <Skeleton className="mx-auto h-36 w-36 !rounded-full" />
                <div>
                  <div className="grid grid-cols-2 gap-3">
                    {[1, 2].map(n => (
                      <div key={n} className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
                        <Skeleton className="h-3 w-24" />
                        <Skeleton className="mt-4 h-8 w-14" />
                      </div>
                    ))}
                  </div>
                  <div className="mt-5">
                    <div className="mb-2 flex justify-between">
                      <Skeleton className="h-3 w-36" />
                      <Skeleton className="h-3 w-8" />
                    </div>
                    <Skeleton className="h-2.5 w-full !rounded-full" />
                  </div>
                </div>
              </div>
            )}

            <div className={`mt-7 grid items-center gap-6 border-t border-white/10 pt-6 sm:grid-cols-[auto_1fr] ${loading ? 'hidden' : ''}`}>

              {/* score ring */}
              <div className="relative mx-auto h-36 w-36">
                <svg viewBox="0 0 120 120" className="h-full w-full -rotate-90">
                  <defs>
                    <linearGradient id="dash-ring" x1="0" y1="0" x2="1" y2="1">
                      <stop offset="0%" stopColor="#22D3EE" />
                      <stop offset="100%" stopColor="#A855F7" />
                    </linearGradient>
                  </defs>
                  <circle cx="60" cy="60" r="54" fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="8" />
                  {!loading && stats.attempts > 0 && (
                    <circle
                      className="db-ring"
                      cx="60" cy="60" r="54" fill="none"
                      stroke="url(#dash-ring)"
                      strokeWidth="8"
                      strokeLinecap="round"
                      strokeDasharray={RING}
                      strokeDashoffset={RING * (1 - score / 100)}
                    />
                  )}
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                  <p className="text-4xl font-bold tabular-nums text-white">
                    {loading
                      ? '—'
                      : stats.attempts
                        ? <><CountUp value={stats.averageScore} /><span className="text-xl text-slate-300">%</span></>
                        : '—'}
                  </p>
                  <p className="mt-0.5 text-xs text-slate-400">Average score</p>
                </div>
              </div>

              <div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
                    <p className="text-xs text-slate-300">Saved quizzes</p>
                    <p className="mt-2 text-3xl font-bold tabular-nums text-white">
                      {loading ? '—' : stats.quizzes}
                    </p>
                  </div>

                  <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
                    <p className="text-xs text-slate-300">Completed attempts</p>
                    <p className="mt-2 text-3xl font-bold tabular-nums text-white">
                      {loading ? '—' : stats.attempts}
                    </p>
                  </div>
                </div>

                {!loading && stats.attempts > 0 && (
                  <div className="mt-5">
                    <div className="mb-2 flex justify-between text-xs">
                      <span className="text-slate-300">Average quiz performance</span>
                      <span className="font-semibold text-white">{stats.averageScore}%</span>
                    </div>

                    <div className="h-2.5 overflow-hidden rounded-full bg-white/[0.07]">
                      <div
                        className="db-bar h-full rounded-full shadow-[0_0_14px_rgba(34,211,238,0.5)]"
                        style={{
                          width: `${score}%`,
                          background: 'linear-gradient(90deg, #22D3EE 0%, #3B82F6 55%, #A855F7 100%)',
                        }}
                      />
                    </div>
                  </div>
                )}

                {!loading && stats.attempts === 0 && (
                  <p className="mt-5 rounded-xl border border-white/10 bg-white/[0.03] px-4 py-3 text-sm text-slate-300">
                    Complete your first quiz to start tracking your assessment performance.
                  </p>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* RECENT ACTIVITY */}
        <section>
          <SectionHeader
            icon={Clock}
            title="Recent activity"
            subtitle="Your latest notes and quiz results."
          />

          <div className="grid gap-4 md:grid-cols-2">

            {/* Recent notes */}
            <div className={`${glass} rounded-3xl p-4 sm:p-5`}>
              <div className="mb-3 flex items-center justify-between">
                <h3 className="text-sm font-semibold text-white">Latest notes</h3>
                <ViewAll to="/notes">All notes</ViewAll>
              </div>

              {loading ? (
                <div className="space-y-3" aria-busy="true">
                  {[1, 2, 3].map(n => (
                    <div key={n} className="flex items-center gap-3">
                      <Skeleton className="h-10 w-10 shrink-0 !rounded-xl" />
                      <div className="flex-1">
                        <Skeleton className="h-4 w-2/3" />
                        <Skeleton className="mt-2 h-3 w-1/3" />
                      </div>
                    </div>
                  ))}
                </div>
              ) : recentNotes.length > 0 ? (
                <ul className="space-y-1.5">
                  {recentNotes.map(note => (
                    <li key={note.id}>
                      <Link
                        to="/notes"
                        className={`group flex items-center gap-3 rounded-xl p-2 transition-colors hover:bg-white/[0.06] ${focusRing}`}
                      >
                        <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border ${ACCENTS.violet.tile}`}>
                          <FileText size={17} />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-medium text-white">
                            {note.title || 'Untitled note'}
                          </span>
                          <span className="block truncate text-xs text-slate-400">
                            {timeAgo(note.updated_at)}
                            {note.content ? ` · ${note.content.replace(/\s+/g, ' ').slice(0, 40)}` : ''}
                          </span>
                        </span>
                        <ChevronRight size={16} className="text-slate-500 transition-transform group-hover:translate-x-0.5 group-hover:text-white" />
                      </Link>
                    </li>
                  ))}
                </ul>
              ) : (
                <div className="rounded-2xl border border-dashed border-white/15 px-4 py-8 text-center">
                  <p className="text-sm text-slate-300">No notes yet.</p>
                  <Link
                    to="/notes"
                    className={`mt-3 inline-flex items-center gap-1.5 text-sm font-semibold text-[#67E8F9] hover:text-white ${focusRing}`}
                  >
                    <Plus size={15} /> Write your first note
                  </Link>
                </div>
              )}
            </div>

            {/* Recent quiz attempts */}
            <div className={`${glass} rounded-3xl p-4 sm:p-5`}>
              <div className="mb-3 flex items-center justify-between">
                <h3 className="text-sm font-semibold text-white">Latest quiz results</h3>
                <ViewAll to="/quizzes">All quizzes</ViewAll>
              </div>

              {loading ? (
                <div className="space-y-3" aria-busy="true">
                  {[1, 2, 3].map(n => (
                    <div key={n} className="flex items-center gap-3">
                      <Skeleton className="h-10 w-10 shrink-0 !rounded-xl" />
                      <div className="flex-1">
                        <Skeleton className="h-4 w-2/3" />
                        <Skeleton className="mt-2 h-3 w-1/3" />
                      </div>
                    </div>
                  ))}
                </div>
              ) : recentAttempts.length > 0 ? (
                <ul className="space-y-1.5">
                  {recentAttempts.map((attempt, i) => (
                    <li key={`${attempt.quiz_id}-${attempt.completed_at}-${i}`}>
                      <Link
                        to="/quizzes"
                        className={`group flex items-center gap-3 rounded-xl p-2 transition-colors hover:bg-white/[0.06] ${focusRing}`}
                      >
                        <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border ${ACCENTS.amber.tile}`}>
                          <Trophy size={17} />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-medium text-white">
                            {attempt.title}
                          </span>
                          <span className="block truncate text-xs text-slate-400">
                            {attempt.score} of {attempt.total_questions} correct · {timeAgo(attempt.completed_at)}
                          </span>
                        </span>
                        <span className={`shrink-0 rounded-full border px-2.5 py-1 text-xs font-semibold tabular-nums ${scoreTone(attempt.percent)}`}>
                          {attempt.percent}%
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              ) : (
                <div className="rounded-2xl border border-dashed border-white/15 px-4 py-8 text-center">
                  <p className="text-sm text-slate-300">No quiz attempts yet.</p>
                  <Link
                    to="/quizzes"
                    className={`mt-3 inline-flex items-center gap-1.5 text-sm font-semibold text-[#67E8F9] hover:text-white ${focusRing}`}
                  >
                    <Sparkles size={15} /> Take your first quiz
                  </Link>
                </div>
              )}
            </div>
          </div>
        </section>

        {/* MY SUBJECTS */}
        <section>
          <SectionHeader
            icon={LayoutGrid}
            title="My subjects"
            subtitle="Your learning areas."
            action={<ViewAll to="/subjects">View all</ViewAll>}
          />

          {loading ? (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {[1, 2, 3, 4].map((item) => (
                <div
                  key={item}
                  className={`${glass} flex items-center gap-4 rounded-2xl p-4`}
                >
                  <Skeleton className="h-12 w-12 shrink-0 !rounded-xl" />
                  <div className="flex-1">
                    <Skeleton className="h-4 w-2/3" />
                    <Skeleton className="mt-2.5 h-3 w-1/3" />
                  </div>
                </div>
              ))}
            </div>
          ) : subjects.length > 0 ? (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {subjects.slice(0, 4).map((subject, i) => {
                const color = subject.color || '#22D3EE';

                return (
                  <Link
                    key={subject.id}
                    to={`/subjects/${subject.id}`}
                    style={{ animationDelay: `${i * 70}ms` }}
                    className={`db-rise group relative overflow-hidden rounded-2xl border border-white/10 transition-all duration-300 hover:-translate-y-1 hover:border-white/25 ${focusRing}`}
                  >
                    <div
                      className="absolute -left-10 top-1/2 h-32 w-32 -translate-y-1/2 rounded-full opacity-30 blur-3xl transition-opacity group-hover:opacity-60"
                      style={{ backgroundColor: color }}
                    />

                    <div className={`${glass} relative flex items-center gap-4 border-0 p-4 transition-colors group-hover:bg-white/[0.07]`}>
                      <div
                        className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl"
                        style={{
                          backgroundColor: `${color}25`,
                          boxShadow: `inset 0 0 0 1px ${color}40`,
                        }}
                      >
                        <BookMarked size={21} style={{ color }} />
                      </div>

                      <div className="min-w-0 flex-1">
                        <h3 className="truncate text-sm font-semibold text-white sm:text-base">
                          {subject.name}
                        </h3>
                        <p className="mt-1 text-xs text-slate-300">
                          Open subject
                        </p>
                      </div>

                      <ChevronRight
                        size={18}
                        className="text-slate-400 transition-transform group-hover:translate-x-1 group-hover:text-white"
                      />
                    </div>
                  </Link>
                );
              })}
            </div>
          ) : (
            <div className="rounded-3xl border border-dashed border-white/20 bg-white/[0.03] px-5 py-12 text-center">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-[#22D3EE]/20 bg-[#22D3EE]/10">
                <BookMarked size={25} strokeWidth={1.5} className="text-[#67E8F9]" />
              </div>

              <h3 className="mt-4 text-base font-semibold text-white">
                No subjects available
              </h3>

              <p className="mx-auto mt-2 max-w-xs text-sm leading-6 text-slate-300">
                Add subjects to your learning workspace to see them here.
              </p>

              <Link
                to="/subjects"
                className={`mt-5 inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#22D3EE] via-sky-500 to-violet-500 px-5 py-2.5 text-sm font-semibold text-white shadow-lg shadow-[#22D3EE]/20 transition-all hover:-translate-y-0.5 hover:shadow-[#22D3EE]/40 ${focusRing}`}
              >
                Manage subjects
                <ChevronRight size={15} />
              </Link>
            </div>
          )}
        </section>

        {/* STUDY TOOLS */}
        <section>
          <SectionHeader
            title="Study resources"
            subtitle="Your personal learning resources."
          />

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <ResourceLink
              to="/notes"
              icon={FileText}
              title="Study Notes"
              subtitle={loading ? <Skeleton className="mt-2 h-3 w-24" /> : `${stats.notes} saved notes`}
              accent={ACCENTS.cyan}
              delay={0}
            />

            <ResourceLink
              to="/flashcards"
              icon={Layers}
              title="Flashcards"
              subtitle={loading ? <Skeleton className="mt-2 h-3 w-28" /> : `${stats.cards} saved flashcards`}
              accent={ACCENTS.violet}
              delay={70}
            />

            <ResourceLink
              to="/quizzes"
              icon={ClipboardList}
              title="Quizzes"
              subtitle={loading ? <Skeleton className="mt-2 h-3 w-24" /> : `${stats.quizzes} saved quizzes`}
              accent={ACCENTS.amber}
              delay={140}
            />

            <ResourceLink
              to="/planner"
              icon={Target}
              title="Study Planner"
              subtitle="Organise your learning tasks."
              accent={ACCENTS.emerald}
              delay={210}
            />
          </div>
        </section>

        {/* FOOTER */}
        <footer className="border-t border-white/10 pt-5">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span className="font-semibold text-slate-300">PDT Study</span>
            <span>Learn. Practice. Excel.</span>
          </div>
        </footer>

      </main>
    </div>
  );
}