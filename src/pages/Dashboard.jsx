import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { supabase } from '../lib/supabase';
import {
  FileText, Layers, ClipboardList, ChevronRight, RefreshCw,
  BookMarked, Trophy, Bell, Sparkles, Flame
} from 'lucide-react';

const focusRing = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500';

function greeting() {
  const h = new Date().getHours();
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  return 'Good evening';
}

const pct = (a) => Math.round((a.score / Math.max(a.total_questions || 1, 1)) * 100);

const day = (d) =>
  d ? new Date(d).toLocaleDateString('en-KE', { day: 'numeric', month: 'short' }) : '';

const TONES = [
  'bg-gradient-to-br from-[#8B7CF6] to-[#6D5CE8]',
  'bg-gradient-to-br from-sky-400 to-sky-500',
  'bg-gradient-to-br from-emerald-400 to-emerald-500',
  'bg-gradient-to-br from-amber-400 to-amber-500'
];

export default function Dashboard() {
  const { profile, user } = useAuth();

  const [data, setData] = useState({
    sessions: 0, notes: 0, cards: 0, quizzes: [], attempts: [], subjects: [], recentNotes: []
  });
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let active = true;

    async function load() {
      if (!user?.id) {
        setLoading(false);
        return;
      }

      setLoading(true);
      setFailed(false);

      const mine = (table, columns, options) =>
        supabase.from(table).select(columns, options).eq('user_id', user.id);

      const count = { count: 'exact', head: true };

      try {
        const results = await Promise.all([
          mine('tutor_conversations', '*', count),
          mine('study_notes', '*', count),
          mine('flashcards', '*', count),
          mine('study_quizzes', 'id, title'),
          mine('study_quiz_attempts', 'quiz_id, score, total_questions, completed_at')
            .order('completed_at', { ascending: false }),
          mine('subjects', 'id, name, color').order('created_at', { ascending: true }),
          mine('study_notes', 'id, title, updated_at')
            .order('updated_at', { ascending: false })
            .limit(3)
        ]);

        if (!active) return;

        const [sessions, notes, cards, quizzes, attempts, subjects, recent] = results;

        setFailed(results.some((r) => r.error));

        setData({
          sessions: sessions.count ?? 0,
          notes: notes.count ?? 0,
          cards: cards.count ?? 0,
          quizzes: quizzes.data || [],
          attempts: attempts.data || [],
          subjects: subjects.data || [],
          recentNotes: recent.data || []
        });
      } catch (error) {
        console.error('Dashboard error:', error);
        if (active) setFailed(true);
      } finally {
        if (active) setLoading(false);
      }
    }

    load();

    return () => {
      active = false;
    };
  }, [user?.id, reloadKey]);

  const { sessions, notes, cards, quizzes, attempts, subjects, recentNotes } = data;

  const fullName = profile?.full_name || 'Student';
  const firstName = fullName.split(' ')[0];

  const average = attempts.length
    ? Math.min(Math.round(attempts.reduce((sum, a) => sum + pct(a), 0) / attempts.length), 100)
    : 0;

  const show = (value) => (loading ? '�' : value);

  const latest = subjects[subjects.length - 1];

  const tiles = [
    { to: '/notes', icon: FileText, label: 'Notes', value: show(notes), tone: 'bg-violet-100 text-violet-600' },
    { to: '/flashcards', icon: Layers, label: 'Cards', value: show(cards), tone: 'bg-sky-100 text-sky-600' },
    { to: '/quizzes', icon: ClipboardList, label: 'Quizzes', value: show(quizzes.length), tone: 'bg-emerald-100 text-emerald-600' },
    { to: '/quizzes', icon: Trophy, label: 'Avg', value: loading || !attempts.length ? '�' : `${average}%`, tone: 'bg-amber-100 text-amber-600' }
  ];

  return (
    <div className="mx-auto w-full max-w-5xl px-4 pb-28 pt-3 sm:px-5 sm:pt-4 lg:pb-8">

      {/* Greeting */}
      <header className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#8B7CF6] to-[#5B4BD6] text-sm font-semibold text-white shadow-md shadow-violet-500/25">
            {firstName.charAt(0).toUpperCase()}
          </span>
          <div className="min-w-0">
            <p className="text-[11px] text-slate-500">{greeting()}</p>
            <h1 className="truncate text-sm font-semibold text-slate-900 sm:text-base">
              {fullName}
            </h1>
          </div>
        </div>

        <Link
          to="/settings"
          aria-label="Notifications and settings"
          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-violet-100 bg-white text-slate-500 shadow-sm transition hover:bg-violet-50 hover:text-violet-600 ${focusRing}`}
        >
          <Bell size={16} />
        </Link>
      </header>

      {failed && (
        <div role="alert" className="mt-3 flex items-center justify-between gap-3 rounded-2xl bg-amber-100 px-3 py-2 text-xs text-amber-800">
          Some information could not be loaded.
          <button
            type="button"
            onClick={() => setReloadKey((k) => k + 1)}
            className={`flex items-center gap-1.5 font-semibold ${focusRing}`}
          >
            <RefreshCw size={13} /> Retry
          </button>
        </div>
      )}

      {/* Featured */}
      <section className="relative mt-4 overflow-hidden rounded-3xl bg-gradient-to-br from-[#8B7CF6] via-[#7C6CF0] to-[#5B4BD6] p-4 text-white shadow-[0_18px_36px_-18px_rgba(91,75,214,0.75)] sm:p-5">
        <div className="pointer-events-none absolute -right-10 -top-10 h-32 w-32 rounded-full bg-white/15 blur-2xl" />
        <div className="pointer-events-none absolute -bottom-12 -left-8 h-28 w-28 rounded-full bg-violet-300/20 blur-2xl" />

        <div className="relative flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[11px] text-violet-100">{latest ? 'Today�s Focus' : 'Get started'}</p>
            <h2 className="mt-0.5 truncate text-xl font-semibold sm:text-2xl">
              {latest ? latest.name : 'Add your first subject'}
            </h2>
            <p className="mt-1 text-xs text-violet-100">{show(sessions)} tutor sessions so far</p>
          </div>

          <div className="flex shrink-0 items-center gap-1.5 rounded-full bg-white/15 px-2.5 py-1 text-[11px] font-medium backdrop-blur-sm">
            <Flame size={13} />
            Keep going
          </div>
        </div>

        <div className="relative mt-3 h-1.5 w-full max-w-[200px] overflow-hidden rounded-full bg-white/25">
          <div className="h-full w-1/2 rounded-full bg-white" />
        </div>

        <div className="relative mt-4 flex items-center gap-2">
          <Link
            to={latest ? `/subjects/${latest.id}` : '/subjects'}
            className={`inline-flex h-9 items-center rounded-full bg-white px-4 text-xs font-semibold text-violet-700 shadow-sm transition active:scale-[0.98] ${focusRing}`}
          >
            {latest ? 'Learn more' : 'Add subject'}
          </Link>

          <Link
            to="/tutor"
            className={`inline-flex h-9 items-center gap-1.5 rounded-full border border-white/30 bg-white/10 px-3.5 text-xs font-semibold text-white backdrop-blur-sm transition hover:bg-white/20 ${focusRing}`}
          >
            <Sparkles size={13} />
            Ask tutor
          </Link>
        </div>
      </section>

      {/* Tiles */}
      <div className="mt-3 grid grid-cols-4 gap-2">
        {tiles.map(({ to, icon: Icon, label, value, tone }) => (
          <Link
            key={label}
            to={to}
            className={`rounded-2xl bg-white p-2.5 shadow-[0_8px_20px_-14px_rgba(91,75,214,0.35)] transition active:scale-[0.98] ${focusRing}`}
          >
            <span className={`inline-flex h-7 w-7 items-center justify-center rounded-full ${tone}`}>
              <Icon size={13} />
            </span>
            <span className="mt-1.5 block text-sm font-semibold text-slate-900 sm:text-base">{value}</span>
            <span className="block truncate text-[10px] text-slate-500">{label}</span>
          </Link>
        ))}
      </div>

      {/* Subjects */}
      <section className="mt-5">
        <div className="mb-2 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-slate-900">My subjects</h2>
          <Link to="/subjects" className={`rounded text-[11px] font-semibold text-violet-600 hover:text-violet-800 ${focusRing}`}>
            See all
          </Link>
        </div>

        <div className="space-y-2">
          {loading ? (
            <div className="rounded-2xl border border-white/70 bg-white px-4 py-5 text-center text-xs text-slate-500">
              Loading...
            </div>
          ) : !subjects.length ? (
            <div className="rounded-2xl border border-white/70 bg-white px-4 py-5 text-center text-xs text-slate-500">
              No subjects yet.
            </div>
          ) : (
            subjects.slice(0, 4).map((s, i) => (
              <Link
                key={s.id}
                to={`/subjects/${s.id}`}
                className={`flex items-center gap-3 rounded-2xl border border-white/70 bg-white p-2.5 shadow-[0_8px_20px_-16px_rgba(91,75,214,0.35)] transition active:scale-[0.99] ${focusRing}`}
              >
                <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-white ${TONES[i % TONES.length]}`}>
                  <BookMarked size={17} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold text-slate-900">{s.name}</span>
                  <span className="block truncate text-[11px] text-slate-500">Open subject</span>
                </span>
                <ChevronRight size={15} className="shrink-0 text-slate-400" />
              </Link>
            ))
          )}
        </div>
      </section>

      {/* Recent */}
      <section className="mt-5">
        <div className="mb-2 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-slate-900">Recent activity</h2>
          <Link to="/notes" className={`rounded text-[11px] font-semibold text-violet-600 hover:text-violet-800 ${focusRing}`}>
            See all
          </Link>
        </div>

        <div className="space-y-2">
          {loading ? (
            <div className="rounded-2xl border border-white/70 bg-white px-4 py-5 text-center text-xs text-slate-500">
              Loading...
            </div>
          ) : !recentNotes.length && !attempts.length ? (
            <div className="rounded-2xl border border-white/70 bg-white px-4 py-5 text-center text-xs text-slate-500">
              Write a note or take a quiz to see it here.
            </div>
          ) : (
            <>
              {recentNotes.map((n) => (
                <Link
                  key={n.id}
                  to="/notes"
                  className={`flex items-center gap-3 rounded-2xl border border-white/70 bg-white p-2.5 shadow-[0_8px_20px_-16px_rgba(91,75,214,0.35)] transition active:scale-[0.99] ${focusRing}`}
                >
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#8B7CF6] to-[#6D5CE8] text-white">
                    <FileText size={16} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold text-slate-900">{n.title || 'Untitled note'}</span>
                    <span className="block truncate text-[11px] text-slate-500">Note � {day(n.updated_at)}</span>
                  </span>
                  <ChevronRight size={15} className="shrink-0 text-slate-400" />
                </Link>
              ))}

              {attempts.slice(0, 3).map((a) => (
                <Link
                  key={`${a.quiz_id}-${a.completed_at}`}
                  to="/quizzes"
                  className={`flex items-center gap-3 rounded-2xl border border-white/70 bg-white p-2.5 shadow-[0_8px_20px_-16px_rgba(91,75,214,0.35)] transition active:scale-[0.99] ${focusRing}`}
                >
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-400 to-emerald-500 text-white">
                    <Trophy size={16} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold text-slate-900">
                      {quizzes.find((q) => q.id === a.quiz_id)?.title || 'Quiz'}
                    </span>
                    <span className="block truncate text-[11px] text-slate-500">
                      {a.score} of {a.total_questions} correct � {day(a.completed_at)}
                    </span>
                  </span>
                  <span className="shrink-0 text-sm font-semibold text-violet-700">{pct(a)}%</span>
                </Link>
              ))}
            </>
          )}
        </div>
      </section>
    </div>
  );
}
