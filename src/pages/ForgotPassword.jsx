import { useState } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import {
  ArrowLeft,
  ArrowRight,
  Mail,
  LockKeyhole,
  CheckCircle2,
  AlertCircle,
  Loader2,
} from 'lucide-react';

const focusRing =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 focus-visible:ring-offset-2';

const inputClass =
  'peer h-11 w-full rounded-2xl border border-violet-100 bg-white pl-11 pr-4 text-base text-slate-900 placeholder:text-slate-400 outline-none transition hover:border-violet-300 focus:border-violet-500 focus:ring-4 focus:ring-violet-500/15 sm:text-sm';

const iconClass =
  'pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 transition-colors peer-focus:text-violet-600';

const buttonClass = `flex h-11 w-full items-center justify-center gap-2.5 rounded-full text-sm font-semibold transition active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-50 ${focusRing}`;

const styles = `
@keyframes lg-float { 0%,100% { transform: translate3d(0,0,0) scale(1); } 50% { transform: translate3d(30px,-24px,0) scale(1.08); } }
@keyframes lg-rise { from { opacity: 0; transform: translateY(16px); } to { opacity: 1; transform: none; } }
@keyframes lg-pop { from { opacity: 0; transform: translateY(-6px) scale(.98); } to { opacity: 1; transform: none; } }
@keyframes hero-rise { from { opacity: 0; transform: translateY(16px) scale(0.98); } to { opacity: 1; transform: translateY(0) scale(1); } }
@keyframes hero-shine { 0% { background-position: 0% 50%; } 100% { background-position: 200% 50%; } }
@keyframes pill-in { from { opacity: 0; transform: translateY(8px) scale(0.96); } to { opacity: 1; transform: translateY(0) scale(1); } }

.lg-orb { animation: lg-float 14s ease-in-out infinite; }
.lg-rise { animation: lg-rise .65s cubic-bezier(.2,.7,.2,1) both; }
.lg-pop { animation: lg-pop .25s ease both; }
.hero-rise { animation: hero-rise 0.6s cubic-bezier(0.22, 1, 0.36, 1) both; }
.hero-shine {
  background: linear-gradient(90deg, #ffffff 0%, #EDE9FF 25%, #ffffff 50%, #E4DDFF 75%, #ffffff 100%);
  background-size: 200% auto;
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
  animation: hero-shine 5s linear infinite;
}
.pill-in { animation: pill-in 0.5s cubic-bezier(0.22, 1, 0.36, 1) both; }

@media (prefers-reduced-motion: reduce) {
  .lg-orb, .lg-rise, .lg-pop, .hero-rise, .hero-shine, .pill-in { animation: none !important; }
}
`;

function Logo() {
  return (
    <div className="flex items-center gap-2.5">
      <img src="/pdt-study-icon.png" alt="" className="h-9 w-9 rounded-xl object-cover shadow-md sm:h-10 sm:w-10 sm:rounded-2xl" />
      <span className="text-base tracking-tight sm:text-lg">
        <span className="font-extrabold">PDT</span> <span className="font-medium">Study</span>
      </span>
    </div>
  );
}

export default function ForgotPassword() {
  const [email, setEmail] = useState('');
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();

    setErr('');
    setMsg('');
    setBusy(true);

    try {
      const { error } = await supabase.auth.resetPasswordForEmail(
        email.trim(),
        {
          redirectTo: window.location.origin + '/login',
        }
      );

      if (error) {
        setErr(error.message);
        return;
      }

      setMsg('If an account exists with this email, a password reset link will be sent.');
    } catch (error) {
      setErr('Unable to send the reset link. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="relative h-[100dvh] overflow-hidden bg-gradient-to-b from-[#E9E4FF] via-[#F1EEFF] to-[#F6F5FF] font-sans text-slate-900 antialiased lg:flex lg:items-center lg:justify-center">
      <style>{styles}</style>

      {/* Mobile hero backdrop */}
      <div className="pointer-events-none absolute inset-x-0 top-0 h-[34vh] overflow-hidden lg:hidden">
        <div className="absolute inset-0 bg-gradient-to-br from-[#8B7CF6] via-[#7C6CF0] to-[#5B4BD6]" />
        <div className="lg-orb absolute -right-16 top-6 h-56 w-56 rounded-full bg-white/15 blur-3xl" />
        <div className="lg-orb absolute -left-16 top-24 h-56 w-56 rounded-full bg-violet-300/25 blur-3xl" style={{ animationDelay: '-5s' }} />
        <div className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-[#F1EEFF] to-transparent" />
      </div>

      {/* Desktop ambient background */}
      <div aria-hidden className="pointer-events-none absolute inset-0 hidden lg:block">
        <div className="absolute inset-0 bg-gradient-to-br from-[#8B7CF6]/20 via-transparent to-[#C4B5FD]/20" />
        <div className="lg-orb absolute -left-32 -top-40 h-[34rem] w-[34rem] rounded-full bg-[#C4B5FD]/30 blur-[120px]" />
        <div className="lg-orb absolute -right-40 top-1/3 h-[30rem] w-[30rem] rounded-full bg-[#8B7CF6]/25 blur-[120px]" style={{ animationDelay: '-5s' }} />
        <div className="lg-orb absolute -bottom-48 left-1/3 h-[28rem] w-[28rem] rounded-full bg-[#A5B4FC]/25 blur-[120px]" style={{ animationDelay: '-9s' }} />
      </div>

      <div className="relative z-10 flex h-full w-full flex-col items-center justify-center px-4 py-3 sm:px-6">
        {/* Mobile top stylish hero */}
        <div className="hero-rise relative z-10 mb-3 w-full max-w-[380px] shrink-0 text-white lg:hidden">
          <div className="mb-2.5 flex items-center justify-between">
            <Logo />
          </div>

          <h1 className="text-xl font-semibold leading-[1.15] tracking-tight sm:text-2xl">
            <span className="hero-shine">Forgot password?</span>
          </h1>

          <ul className="mt-2 flex flex-wrap gap-1.5">
            <li
              style={{ animationDelay: '0.3s' }}
              className="pill-in rounded-full border border-white/25 bg-white/15 px-2 py-0.5 text-[10px] font-medium backdrop-blur-sm sm:text-[11px]"
            >
              Reset securely in seconds
            </li>
          </ul>
        </div>

        {/* Card */}
        <section className="relative z-10 w-full max-w-[380px] shrink-0 rounded-[1.5rem] border border-white/60 bg-white/90 px-4 py-4 shadow-[0_20px_50px_-28px_rgba(91,75,214,0.55)] backdrop-blur-xl sm:px-6 sm:py-5 lg:max-w-md lg:bg-white/80">
          <Link
            to="/login"
            className={`group mb-3 inline-flex items-center gap-2 text-[11px] font-medium text-slate-500 transition-colors hover:text-violet-700 sm:text-xs ${focusRing} rounded-lg`}
          >
            <span className="flex h-7 w-7 items-center justify-center rounded-lg border border-violet-100 bg-white transition-all group-hover:-translate-x-0.5 group-hover:bg-violet-50">
              <ArrowLeft size={14} />
            </span>
            Back to sign in
          </Link>

          <div className="mb-3 hidden lg:block">
            <div className="mb-3 inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-[#8B7CF6] to-[#5B4BD6] text-white shadow-lg shadow-violet-500/30">
              <LockKeyhole size={20} strokeWidth={1.8} />
            </div>
            <h2 className="text-2xl font-bold tracking-tight text-slate-900">Forgot password?</h2>
            <p className="mt-1.5 text-sm leading-6 text-slate-500">
              Enter your registered email address and we'll send you instructions to reset your password.
            </p>
          </div>

          <div className="mb-3 lg:hidden">
            <p className="text-[11px] leading-5 text-slate-500 sm:text-xs">
              Enter your registered email address and we'll send you instructions to reset your password.
            </p>
          </div>

          <form onSubmit={submit} className="space-y-2.5 sm:space-y-3">
            {/* EMAIL */}
            <div>
              <label
                htmlFor="email"
                className="mb-1 block text-[11px] font-medium text-slate-700 sm:text-xs"
              >
                Email address
              </label>

              <div className="relative">
                <input
                  id="email"
                  type="email"
                  required
                  autoComplete="email"
                  placeholder="you@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className={`${inputClass} pr-3`}
                />
                <Mail size={15} aria-hidden="true" className={iconClass} />
              </div>
            </div>

            {/* ERROR */}
            {err && (
              <div
                role="alert"
                className="lg-pop flex items-start gap-2 rounded-xl bg-rose-100 px-3 py-2 text-[11px] text-rose-800 sm:text-xs"
              >
                <AlertCircle size={15} className="mt-0.5 shrink-0 text-rose-500" />
                {err}
              </div>
            )}

            {/* SUCCESS */}
            {msg && (
              <div
                role="status"
                className="lg-pop flex items-start gap-2 rounded-xl bg-emerald-100 px-3 py-2 text-[11px] text-emerald-800 sm:text-xs"
              >
                <CheckCircle2 size={15} className="mt-0.5 shrink-0 text-emerald-600" />
                <p className="leading-4">{msg}</p>
              </div>
            )}

            {/* SUBMIT */}
            <button
              type="submit"
              disabled={busy}
              className={`${buttonClass} bg-gradient-to-r from-[#8B7CF6] to-[#5B4BD6] text-white shadow-[0_12px_24px_-12px_rgba(91,75,214,0.8)] hover:from-[#7C6CF0] hover:to-[#4F40C4]`}
            >
              {busy ? (
                <>
                  <Loader2 size={15} className="animate-spin" />
                  Sending reset link...
                </>
              ) : (
                <>
                  Send reset link
                  <ArrowRight size={15} />
                </>
              )}
            </button>
          </form>
        </section>

        {/* FOOTER */}
        <p className="mt-3 text-center text-[11px] text-slate-400">
          PDT Study · Learn. Practice. Excel.
        </p>
      </div>
    </main>
  );
}
