import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import {
  Sparkles,
  BookOpen,
  School,
  GraduationCap,
  Building2,
  Wrench,
  Target,
  Loader2,
  ArrowRight,
  AlertCircle,
  Check,
} from 'lucide-react';

const styles = `
@keyframes ob-float { 0%,100% { transform: translate3d(0,0,0) scale(1); } 50% { transform: translate3d(30px,-24px,0) scale(1.08); } }
@keyframes ob-rise { from { opacity: 0; transform: translateY(16px); } to { opacity: 1; transform: none; } }
@keyframes ob-pop { from { opacity: 0; transform: translateY(-6px) scale(.98); } to { opacity: 1; transform: none; } }
.ob-orb { animation: ob-float 14s ease-in-out infinite; }
.ob-rise { animation: ob-rise .65s cubic-bezier(.2,.7,.2,1) both; }
.ob-pop { animation: ob-pop .25s ease both; }
@media (prefers-reduced-motion: reduce) {
  .ob-orb, .ob-rise, .ob-pop { animation: none !important; }
}
`;

const inputClass =
  'peer w-full rounded-2xl border border-violet-100 bg-white py-3 text-sm text-slate-900 outline-none transition-all placeholder:text-slate-400 focus:border-violet-500 focus:ring-4 focus:ring-violet-500/15';

const LEVELS = [
  { value: 'cbc', label: 'CBC', icon: BookOpen },
  { value: 'kcse', label: 'KCSE', icon: School },
  { value: 'university', label: 'University', icon: GraduationCap },
  { value: 'college', label: 'College', icon: Building2 },
  { value: 'tvet', label: 'TVET', icon: Wrench },
];

export default function Onboarding() {
  const nav = useNavigate();
  const { profile, loading, user } = useAuth();
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const [form, setForm] = useState({
    education_level: '',
    institution: '',
    learning_goals: '',
  });

  useEffect(() => {
    if (!loading && profile?.education_level) {
      nav('/', { replace: true });
    }
  }, [profile, loading, nav]);

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setErrorMsg('');

    const { data: { user: currentUser } } = await supabase.auth.getUser();
    if (!currentUser) {
      setErrorMsg("Authentication error. Please log in again.");
      setBusy(false);
      return;
    }

    const { error } = await supabase
      .from('profiles')
      .upsert({
        id: currentUser.id,
        full_name: currentUser.user_metadata?.full_name || 'Student',
        education_level: form.education_level,
        institution: form.institution,
        learning_goals: form.learning_goals,
        updated_at: new Date().toISOString(),
      });

    setBusy(false);

    if (error) {
      console.error("Supabase Update Error:", error);
      setErrorMsg(error.message);
    } else {
      window.location.href = '/';
    }
  }

  return (
    <div className="relative flex min-h-[100dvh] flex-col items-center justify-center overflow-hidden bg-gradient-to-b from-[#E9E4FF] via-[#F1EEFF] to-[#F6F5FF] p-4 py-8 font-sans text-slate-900 antialiased">
      <style>{styles}</style>

      <div aria-hidden className="pointer-events-none absolute inset-0">
        <div className="ob-orb absolute -left-32 -top-40 h-[34rem] w-[34rem] rounded-full bg-[#C4B5FD]/40 blur-[120px]" />
        <div className="ob-orb absolute -right-40 top-1/3 h-[30rem] w-[30rem] rounded-full bg-[#8B7CF6]/25 blur-[120px]" style={{ animationDelay: '-5s' }} />
        <div className="ob-orb absolute -bottom-48 left-1/3 h-[28rem] w-[28rem] rounded-full bg-[#A5B4FC]/30 blur-[120px]" style={{ animationDelay: '-9s' }} />
      </div>

      <div className="ob-rise relative z-10 w-full max-w-lg rounded-[2rem] border border-white/70 bg-white/90 p-6 shadow-[0_24px_60px_-24px_rgba(91,75,214,0.35)] backdrop-blur-xl sm:p-8">
        <div className="space-y-6">

          <div>
            <div className="relative mb-4 h-12 w-12">
              <div className="absolute inset-0 rounded-2xl bg-violet-300/50 blur-xl" />
              <div className="relative flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-[#8B7CF6] to-[#5B4BD6] text-white shadow-lg shadow-violet-500/30">
                <Sparkles size={22} />
              </div>
            </div>

            <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              Welcome to PDT Study
            </h1>
            <p className="mt-1.5 text-sm leading-6 text-slate-500">
              Tell us a bit about yourself to personalize your experience.
            </p>
          </div>

          <form onSubmit={submit} className="space-y-5">

            <fieldset>
              <legend className="mb-2.5 block text-sm font-medium text-slate-700">
                Education level
              </legend>

              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                {LEVELS.map(({ value, label, icon: Icon }, i) => {
                  const selected = form.education_level === value;

                  return (
                    <label
                      key={value}
                      className={`relative flex cursor-pointer flex-col items-center gap-2 rounded-2xl border px-3 py-3.5 text-center transition-all duration-200 focus-within:ring-2 focus-within:ring-violet-500 ${
                        selected
                          ? 'border-violet-400 bg-violet-50 shadow-[0_0_20px_rgba(139,124,246,0.2)] -translate-y-0.5'
                          : 'border-violet-100 bg-white hover:-translate-y-0.5 hover:border-violet-300 hover:bg-violet-50/40'
                      } ${i === LEVELS.length - 1 ? 'col-span-2 sm:col-span-1' : ''}`}
                    >
                      <input
                        type="radio"
                        name="education_level"
                        value={value}
                        required
                        checked={selected}
                        onChange={(e) => setForm({ ...form, education_level: e.target.value })}
                        className="sr-only"
                      />

                      {selected && (
                        <span className="ob-pop absolute right-2 top-2 flex h-5 w-5 items-center justify-center rounded-full bg-violet-500 text-white">
                          <Check size={12} strokeWidth={3} />
                        </span>
                      )}

                      <span
                        className={`flex h-10 w-10 items-center justify-center rounded-xl border transition-colors ${
                          selected
                            ? 'border-violet-200 bg-violet-100 text-violet-600'
                            : 'border-violet-100 bg-violet-50 text-violet-500'
                        }`}
                      >
                        <Icon size={19} />
                      </span>

                      <span className={`text-sm font-semibold ${selected ? 'text-violet-800' : 'text-slate-700'}`}>
                        {label}
                      </span>
                    </label>
                  );
                })}
              </div>
            </fieldset>

            <div>
              <label htmlFor="institution" className="mb-1.5 block text-sm font-medium text-slate-700">
                Institution <span className="font-normal text-slate-400">(Optional)</span>
              </label>

              <div className="relative">
                <input
                  id="institution"
                  className={`${inputClass} pl-11 pr-4`}
                  placeholder="e.g. University of Nairobi"
                  value={form.institution}
                  onChange={(e) => setForm({ ...form, institution: e.target.value })}
                />
                <Building2
                  size={17}
                  className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 transition-colors peer-focus:text-violet-600"
                />
              </div>
            </div>

            <div>
              <label htmlFor="goals" className="mb-1.5 block text-sm font-medium text-slate-700">
                Learning goals
              </label>

              <div className="relative">
                <textarea
                  id="goals"
                  className={`${inputClass} min-h-[100px] resize-none py-3 pl-11 pr-4 leading-6`}
                  placeholder="What are you trying to achieve?"
                  value={form.learning_goals}
                  onChange={(e) => setForm({ ...form, learning_goals: e.target.value })}
                />
                <Target
                  size={17}
                  className="pointer-events-none absolute left-4 top-3.5 text-slate-400 transition-colors peer-focus:text-violet-600"
                />
              </div>
            </div>

            {errorMsg && (
              <div
                role="alert"
                className="ob-pop flex items-start gap-2.5 rounded-2xl bg-rose-100 p-3 text-sm text-rose-700"
              >
                <AlertCircle size={17} className="mt-0.5 shrink-0 text-rose-500" />
                {errorMsg}
              </div>
            )}

            <button
              type="submit"
              disabled={busy}
              className="flex w-full items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#8B7CF6] to-[#5B4BD6] py-3.5 text-sm font-semibold text-white shadow-[0_12px_24px_-12px_rgba(91,75,214,0.8)] transition-all hover:-translate-y-0.5 active:translate-y-0 disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:translate-y-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 focus-visible:ring-offset-2"
            >
              {busy ? (
                <>
                  <Loader2 size={16} className="animate-spin" />
                  Saving�
                </>
              ) : (
                <>
                  Complete Setup
                  <ArrowRight size={16} />
                </>
              )}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
