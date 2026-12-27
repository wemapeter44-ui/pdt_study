import { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { supabase } from '../lib/supabase';
import {
  User, GraduationCap, Building2, Target, Save, Loader2,
  CheckCircle2, AlertCircle, Mail, ChevronDown, ShieldCheck,
  Info, FileText, X, Sun, Moon
} from 'lucide-react';

const MOOD_KEY = 'pdt-mood';

function readMood() {
  try {
    const saved = localStorage.getItem(MOOD_KEY);
    if (saved === 'dark' || saved === 'light') return saved;
  } catch {}
  return 'light';
}

const inputClass =
  'w-full rounded-2xl border border-violet-100 bg-white px-4 py-3 text-sm text-slate-900 placeholder:text-slate-400 outline-none transition-all focus:border-violet-500 focus:ring-4 focus:ring-violet-500/15 dark:border-white/10 dark:bg-slate-900 dark:text-slate-100 dark:placeholder:text-slate-500';

const labelClass =
  'mb-1.5 block text-xs font-medium text-slate-700 sm:text-sm dark:text-slate-300';

const optionClass = 'bg-white text-slate-900 dark:bg-slate-900 dark:text-slate-100';

const styles = `
@keyframes st-rise { from { opacity: 0; transform: translateY(14px); } to { opacity: 1; transform: none; } }
@keyframes st-pop { from { opacity: 0; transform: translateY(-6px) scale(.98); } to { opacity: 1; transform: none; } }
@keyframes st-skel { from { background-position: 200% 0; } to { background-position: -200% 0; } }
.st-rise { animation: st-rise .55s cubic-bezier(.2,.7,.2,1) both; }
.st-pop { animation: st-pop .25s ease both; }
.st-skel {
  background: linear-gradient(90deg, rgba(124,108,240,.08) 25%, rgba(124,108,240,.18) 50%, rgba(124,108,240,.08) 75%);
  background-size: 200% 100%;
  animation: st-skel 1.6s ease-in-out infinite;
}
@media (prefers-reduced-motion: reduce) {
  .st-rise, .st-pop, .st-skel { animation: none !important; }
}
`;

function Skeleton({ className = '' }) {
  return <span aria-hidden className={`st-skel block rounded-lg dark:bg-white/10 ${className}`} />;
}

function initialsOf(name) {
  return (name || '?')
    .split(/[\s@.]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join('');
}

function Section({ icon: Icon, title, subtitle, delay = 0, children }) {
  return (
    <section className="st-rise" style={{ animationDelay: `${delay}ms` }}>
      <div className="overflow-hidden rounded-3xl border border-white/70 bg-white/90 shadow-[0_12px_32px_-16px_rgba(91,75,214,0.28)] backdrop-blur-xl dark:border-white/10 dark:bg-slate-900/90">
        <div className="flex items-center gap-3.5 border-b border-violet-100 px-5 py-4 dark:border-white/10 sm:px-6">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-violet-200 bg-violet-100 text-violet-600 dark:border-violet-400/25 dark:bg-violet-400/10 dark:text-violet-300">
            <Icon size={19} />
          </span>
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">{title}</h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 sm:text-sm">{subtitle}</p>
          </div>
        </div>
        {children}
      </div>
    </section>
  );
}

function LegalModal({ isOpen, onClose, title, children }) {
  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="st-pop w-full max-w-lg overflow-hidden rounded-3xl border border-white/70 bg-white text-slate-900 shadow-[0_24px_80px_rgba(91,75,214,0.25)] dark:border-white/10 dark:bg-slate-900 dark:text-slate-100"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="max-h-[80vh] overflow-y-auto p-6 sm:p-8">
          <div className="mb-6 flex items-center justify-between">
            <h2 className="text-xl font-bold text-slate-900 dark:text-white">{title}</h2>
            <button
              onClick={onClose}
              aria-label="Close"
              className="rounded-lg p-2 text-slate-400 transition hover:bg-violet-50 hover:text-slate-700 dark:hover:bg-white/10 dark:hover:text-white"
            >
              <X size={20} />
            </button>
          </div>

          <div className="space-y-4 text-sm leading-6 text-slate-600 dark:text-slate-300">
            {children}
          </div>
        </div>
      </div>
    </div>
  );
}

export default function Settings() {
  const { user, profile, loading, refreshProfile } = useAuth();

  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState({ type: '', message: '' });
  const [modal, setModal] = useState(null);
  const [mood, setMood] = useState(readMood);

  const [form, setForm] = useState({
    full_name: '',
    institution: '',
    learning_goals: '',
    education_level: ''
  });

  useEffect(() => {
    const root = document.documentElement;
    if (mood === 'dark') root.classList.add('dark');
    else root.classList.remove('dark');

    try {
      localStorage.setItem(MOOD_KEY, mood);
    } catch {
      /* ignore */
    }
  }, [mood]);

  useEffect(() => {
    if (!profile) return;

    setForm({
      full_name: profile.full_name || '',
      institution: profile.institution || '',
      learning_goals: profile.learning_goals || '',
      education_level: profile.education_level || ''
    });
  }, [profile]);

  function updateField(field, value) {
    setForm((current) => ({ ...current, [field]: value }));
  }

  async function save(e) {
    e.preventDefault();

    if (!user?.id) {
      return setStatus({
        type: 'error',
        message: 'Unable to identify your account. Please sign in again.'
      });
    }

    setBusy(true);
    setStatus({ type: '', message: '' });

    try {
      const { error } = await supabase
        .from('profiles')
        .update({
          full_name: form.full_name.trim(),
          institution: form.institution.trim(),
          learning_goals: form.learning_goals.trim(),
          education_level: form.education_level
        })
        .eq('id', user.id);

      if (error) throw error;

      setStatus({ type: 'success', message: 'Your profile has been updated.' });
      if (refreshProfile) await refreshProfile();
    } catch (error) {
      setStatus({
        type: 'error',
        message: error.message || 'Something went wrong while saving.'
      });
    } finally {
      setBusy(false);
    }
  }

  const shownName = form.full_name || user?.email?.split('@')[0] || 'Student';

  return (
    <div className="relative min-h-screen overflow-x-hidden bg-gradient-to-b from-[#E9E4FF] via-[#F1EEFF] to-[#F6F5FF] font-sans text-slate-900 antialiased dark:from-[#0B1020] dark:via-[#0F172A] dark:to-[#0B1020] dark:text-slate-100">
      <style>{styles}</style>

      <div className="mx-auto max-w-3xl space-y-6 px-4 py-4 pb-28 sm:px-6 sm:py-6">

        {/* Header */}
        <div className="st-rise flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="mb-2 inline-flex items-center gap-2 rounded-full border border-violet-200 bg-violet-50 px-3 py-1 text-[11px] font-medium text-violet-700 dark:border-violet-400/30 dark:bg-violet-500/10 dark:text-violet-300">
              <ShieldCheck size={13} />
              Account
            </p>

            <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-3xl">
              Settings
            </h1>

            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 sm:text-sm">
              Manage your personal details and learning preferences.
            </p>
          </div>

          <button
            type="button"
            onClick={() => setMood(mood === 'dark' ? 'light' : 'dark')}
            aria-label={mood === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            className="inline-flex items-center gap-2 self-start rounded-full border border-violet-100 bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition hover:bg-violet-50 dark:border-white/10 dark:bg-white/[0.06] dark:text-slate-100 dark:hover:bg-white/10 sm:self-auto"
          >
            {mood === 'dark' ? <Sun size={15} /> : <Moon size={15} />}
            {mood === 'dark' ? 'Light mode' : 'Dark mode'}
          </button>
        </div>

        {loading ? (
          <div className="space-y-6" aria-busy="true">
            <div className="flex items-center gap-4 rounded-3xl border border-white/70 bg-white/90 p-5 dark:border-white/10 dark:bg-slate-900/90 sm:p-6">
              <Skeleton className="h-16 w-16 shrink-0 !rounded-2xl" />
              <div className="flex-1">
                <Skeleton className="h-5 w-40" />
                <Skeleton className="mt-3 h-3 w-56 max-w-full" />
              </div>
            </div>

            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="overflow-hidden rounded-3xl border border-white/70 bg-white/90 dark:border-white/10 dark:bg-slate-900/90"
              >
                <div className="flex items-center gap-3.5 border-b border-violet-100 px-5 py-4 dark:border-white/10 sm:px-6">
                  <Skeleton className="h-10 w-10 !rounded-xl" />
                  <div className="flex-1">
                    <Skeleton className="h-4 w-36" />
                    <Skeleton className="mt-2 h-3 w-48 max-w-full" />
                  </div>
                </div>
                <div className="space-y-4 p-5 sm:p-6">
                  <div>
                    <Skeleton className="h-3 w-20" />
                    <Skeleton className="mt-2.5 h-11 w-full !rounded-2xl" />
                  </div>
                  {n === 2 && (
                    <div>
                      <Skeleton className="h-3 w-24" />
                      <Skeleton className="mt-2.5 h-11 w-full !rounded-2xl" />
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <form onSubmit={save} className="space-y-6">

            {/* Profile card */}
            <div className="st-rise" style={{ animationDelay: '60ms' }}>
              <div className="relative flex items-center gap-4 overflow-hidden rounded-3xl border border-white/70 bg-white/90 p-5 shadow-[0_12px_32px_-16px_rgba(91,75,214,0.28)] dark:border-white/10 dark:bg-slate-900/90 sm:gap-5 sm:p-6">
                <div className="relative shrink-0">
                  <div className="absolute inset-0 rounded-2xl bg-violet-400/40 blur-lg" />
                  <div className="relative flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-[#8B7CF6] to-[#5B4BD6] text-xl font-bold text-white shadow-lg shadow-violet-500/30">
                    {initialsOf(shownName)}
                  </div>
                </div>

                <div className="relative min-w-0">
                  <p className="truncate text-lg font-bold text-slate-900 dark:text-white sm:text-xl">
                    {shownName}
                  </p>
                  <p className="mt-1 flex items-center gap-1.5 truncate text-xs text-slate-500 dark:text-slate-400 sm:text-sm">
                    <Mail size={14} className="shrink-0" />
                    <span className="truncate">{user?.email || 'Not available'}</span>
                  </p>
                </div>
              </div>
            </div>

            <Section
              icon={User}
              title="Personal information"
              subtitle="Your basic account details."
              delay={120}
            >
              <div className="space-y-4 p-5 sm:p-6">
                <div>
                  <label htmlFor="full_name" className={labelClass}>
                    Full name
                  </label>
                  <div className="relative">
                    <input
                      id="full_name"
                      type="text"
                      className={`${inputClass} pl-11`}
                      placeholder="Enter your full name"
                      value={form.full_name}
                      onChange={(e) => updateField('full_name', e.target.value)}
                    />
                    <User
                      size={17}
                      className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                    />
                  </div>
                </div>

                <div className="rounded-2xl border border-violet-100 bg-violet-50/50 p-4 dark:border-white/10 dark:bg-white/[0.03]">
                  <p className="mb-1 text-[11px] text-slate-500 dark:text-slate-400">
                    Account email
                  </p>
                  <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                    {user?.email || 'Not available'}
                  </p>
                  <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                    Your email is managed through your sign-in account.
                  </p>
                </div>
              </div>
            </Section>

            <Section
              icon={GraduationCap}
              title="Education"
              subtitle="Tell PDT Study about your academic level."
              delay={180}
            >
              <div className="space-y-4 p-5 sm:p-6">
                <div>
                  <label htmlFor="education_level" className={labelClass}>
                    Education level
                  </label>
                  <div className="relative">
                    <select
                      id="education_level"
                      className={`${inputClass} appearance-none pr-10`}
                      value={form.education_level}
                      onChange={(e) => updateField('education_level', e.target.value)}
                    >
                      <option className={optionClass} value="">Select education level</option>
                      <option className={optionClass} value="cbc">CBC</option>
                      <option className={optionClass} value="kcse">KCSE</option>
                      <option className={optionClass} value="university">University</option>
                      <option className={optionClass} value="college">College</option>
                      <option className={optionClass} value="tvet">TVET</option>
                    </select>
                    <ChevronDown
                      size={16}
                      className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="institution" className={labelClass}>
                    Institution
                  </label>
                  <div className="relative">
                    <input
                      id="institution"
                      type="text"
                      className={`${inputClass} pl-11`}
                      placeholder="School, college or university"
                      value={form.institution}
                      onChange={(e) => updateField('institution', e.target.value)}
                    />
                    <Building2
                      size={17}
                      className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                    />
                  </div>
                </div>
              </div>
            </Section>

            <Section
              icon={Target}
              title="Learning preferences"
              subtitle="Define what you want to achieve."
              delay={240}
            >
              <div className="p-5 sm:p-6">
                <label htmlFor="learning_goals" className={labelClass}>
                  Learning goals
                </label>
                <textarea
                  id="learning_goals"
                  className={`${inputClass} min-h-[120px] resize-y leading-6`}
                  placeholder="What subjects or skills are you focusing on?"
                  value={form.learning_goals}
                  onChange={(e) => updateField('learning_goals', e.target.value)}
                />
                <p className="mt-2 text-[11px] text-slate-500 dark:text-slate-400">
                  These details can help organise your learning experience.
                </p>
              </div>
            </Section>

            {status.message && (
              <div
                role="status"
                className={`st-pop flex items-center gap-3 rounded-2xl border p-4 text-sm ${
                  status.type === 'success'
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-400/25 dark:bg-emerald-500/10 dark:text-emerald-200'
                    : 'border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-400/25 dark:bg-rose-500/10 dark:text-rose-200'
                }`}
              >
                {status.type === 'success' ? (
                  <CheckCircle2 size={18} className="shrink-0" />
                ) : (
                  <AlertCircle size={18} className="shrink-0" />
                )}
                {status.message}
              </div>
            )}

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={busy}
                className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#8B7CF6] to-[#5B4BD6] px-7 py-3 text-sm font-semibold text-white shadow-[0_12px_24px_-12px_rgba(91,75,214,0.8)] transition-all hover:-translate-y-0.5 active:translate-y-0 disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
              >
                {busy ? (
                  <>
                    <Loader2 size={16} className="animate-spin" />
                    Saving...
                  </>
                ) : (
                  <>
                    <Save size={16} />
                    Save changes
                  </>
                )}
              </button>
            </div>

            {/* About & Legal */}
            <div className="st-rise mt-6 border-t border-violet-100 pt-6 dark:border-white/10" style={{ animationDelay: '300ms' }}>
              <h3 className="mb-3 px-1 text-xs font-semibold text-slate-500 dark:text-slate-400 sm:text-sm">
                About & Legal
              </h3>

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => setModal('about')}
                  className="flex items-center gap-3 rounded-2xl border border-violet-100 bg-white p-3.5 text-left transition hover:bg-violet-50 dark:border-white/10 dark:bg-white/[0.03] dark:hover:bg-white/[0.06] sm:p-4"
                >
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-violet-100 text-violet-600 dark:bg-violet-500/15 dark:text-violet-300">
                    <Info size={18} />
                  </div>
                  <div>
                    <p className="text-xs font-medium text-slate-900 dark:text-white sm:text-sm">
                      About PDT Study
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                      Learn about our mission
                    </p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setModal('privacy')}
                  className="flex items-center gap-3 rounded-2xl border border-violet-100 bg-white p-3.5 text-left transition hover:bg-violet-50 dark:border-white/10 dark:bg-white/[0.03] dark:hover:bg-white/[0.06] sm:p-4"
                >
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sky-100 text-sky-600 dark:bg-sky-500/15 dark:text-sky-300">
                    <FileText size={18} />
                  </div>
                  <div>
                    <p className="text-xs font-medium text-slate-900 dark:text-white sm:text-sm">
                      Privacy Policy
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                      How we handle your data
                    </p>
                  </div>
                </button>
              </div>
            </div>
          </form>
        )}
      </div>

      <LegalModal
        isOpen={modal === 'about'}
        onClose={() => setModal(null)}
        title="About PDT Study"
      >
        <p>
          PDT Study is an AI-powered educational platform built by{' '}
          <strong>Peter Dekko Tech Tricks (PDT Softwares)</strong>.
        </p>
        <p>
          Our mission is to make quality learning assistance more accessible to every
          student in Kenya. We support learners across CBC, KCSE, TVET, College, and
          University levels.
        </p>
        <p>
          Built with modern AI to help you study smarter, understand better, and achieve
          more.
        </p>
      </LegalModal>

      <LegalModal
        isOpen={modal === 'privacy'}
        onClose={() => setModal(null)}
        title="Privacy Policy"
      >
        <p>Your privacy matters to us. This policy explains how we handle your data:</p>

        <ul className="list-disc space-y-2 pl-5">
          <li>
            <strong>Data Storage:</strong> Your study notes, quizzes, and chat history are
            securely stored in your private account.
          </li>
          <li>
            <strong>AI Processing:</strong> Text you submit is sent to our AI providers
            strictly to generate responses. We do not sell your data.
          </li>
          <li>
            <strong>Security:</strong> We use Supabase Row Level Security to ensure only
            you can access your personal learning records.
          </li>
        </ul>

        <p className="text-xs text-slate-400 dark:text-slate-500">
          Last updated: {new Date().toLocaleDateString()}
        </p>
      </LegalModal>
    </div>
  );
}