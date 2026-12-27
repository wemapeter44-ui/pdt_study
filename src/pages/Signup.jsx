import { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { supabase } from '../lib/supabase';

import BrandFooter from '../components/BrandFooter';

import { Mail, Lock, Eye, EyeOff, User, Loader2 } from 'lucide-react';

const focusRing =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 focus-visible:ring-offset-2';

// text-base on mobile stops iPhones zooming in when a field is tapped
const inputClass =
  'peer h-11 w-full rounded-2xl border border-violet-100 bg-white pl-11 text-base text-slate-900 placeholder:text-slate-400 outline-none transition hover:border-violet-300 focus:border-violet-500 focus:ring-4 focus:ring-violet-500/15 sm:text-sm';

const iconClass =
  'pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 peer-focus:text-violet-600';

const buttonClass = `flex h-11 w-full items-center justify-center gap-2.5 rounded-full text-sm font-semibold transition active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-50 ${focusRing}`;

const labelClass = 'mb-1 block text-[11px] font-medium text-slate-700 sm:text-xs';

const FEATURES = ['AI study tutor', 'Practice quizzes', 'Notes and flashcards'];

const pageStyles = `
@keyframes auth-enter-right { from { opacity: 0; transform: translateX(32px); } }
@keyframes auth-enter-left { from { opacity: 0; transform: translateX(-32px); } }
@keyframes auth-exit-left { to { opacity: 0; transform: translateX(-32px); } }
@keyframes auth-exit-right { to { opacity: 0; transform: translateX(32px); } }
.auth-enter-right { animation: auth-enter-right 0.35s ease both; }
.auth-enter-left { animation: auth-enter-left 0.35s ease both; }
.auth-exit-left { animation: auth-exit-left 0.28s ease forwards; }
.auth-exit-right { animation: auth-exit-right 0.28s ease forwards; }

@keyframes hero-rise { from { opacity: 0; transform: translateY(16px) scale(0.98); } to { opacity: 1; transform: translateY(0) scale(1); } }
@keyframes hero-shine { 0% { background-position: 0% 50%; } 100% { background-position: 200% 50%; } }
@keyframes float-orb-a { 0%, 100% { transform: translate(0, 0) scale(1); } 50% { transform: translate(18px, -22px) scale(1.08); } }
@keyframes float-orb-b { 0%, 100% { transform: translate(0, 0) scale(1); } 50% { transform: translate(-16px, 18px) scale(1.06); } }
@keyframes pill-in { from { opacity: 0; transform: translateY(8px) scale(0.96); } to { opacity: 1; transform: translateY(0) scale(1); } }

.hero-rise { animation: hero-rise 0.6s cubic-bezier(0.22, 1, 0.36, 1) both; }
.hero-shine {
  background: linear-gradient(90deg, #ffffff 0%, #EDE9FF 25%, #ffffff 50%, #E4DDFF 75%, #ffffff 100%);
  background-size: 200% auto;
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
  animation: hero-shine 5s linear infinite;
}
.float-orb-a { animation: float-orb-a 9s ease-in-out infinite; }
.float-orb-b { animation: float-orb-b 11s ease-in-out infinite; }
.pill-in { animation: pill-in 0.5s cubic-bezier(0.22, 1, 0.36, 1) both; }

@media (prefers-reduced-motion: reduce) {
  .auth-enter-right, .auth-enter-left, .auth-exit-left, .auth-exit-right,
  .hero-rise, .hero-shine, .float-orb-a, .float-orb-b, .pill-in { animation: none !important; }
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

// Visual-only hint; does not affect whether signup is allowed
function passwordStrength(password) {
  if (!password) return { score: 0, label: 'Min. 6', bar: '' };

  let score = 0;
  if (password.length >= 6) score++;
  if (password.length >= 10) score++;
  if (/[A-Z]/.test(password) && /[a-z]/.test(password)) score++;
  if (/\d/.test(password) && /[^A-Za-z0-9]/.test(password)) score++;

  const levels = [
    { label: 'Too short', bar: 'bg-rose-400' },
    { label: 'Weak', bar: 'bg-rose-400' },
    { label: 'Fair', bar: 'bg-amber-400' },
    { label: 'Good', bar: 'bg-[#8B7CF6]' },
    { label: 'Strong', bar: 'bg-emerald-400' },
  ];

  return { score, ...levels[score] };
}

export default function Signup() {
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [capsOn, setCapsOn] = useState(false);
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const [googleBusy, setGoogleBusy] = useState(false);
  const [leaving, setLeaving] = useState(null); // 'forward' | 'back' | null

  const nav = useNavigate();
  const loc = useLocation();

  // Direction we arrived from, passed through router state by the link
  const arrived = loc.state?.dir;
  const enterClass =
    arrived === 'forward' ? 'auth-enter-right' : arrived === 'back' ? 'auth-enter-left' : '';
  const exitClass =
    leaving === 'forward' ? 'auth-exit-left' : leaving === 'back' ? 'auth-exit-right' : '';

  function switchTo(path, dir) {
    return (e) => {
      // Let "open in new tab" clicks behave normally
      if (e.metaKey || e.ctrlKey || e.shiftKey) return;
      e.preventDefault();
      if (leaving) return;
      setLeaving(dir);
      setTimeout(() => nav(path, { state: { dir } }), 280);
    };
  }

  async function submit(e) {
    e.preventDefault();
    setErr('');
    setMsg('');
    setBusy(true);

    try {
      const { data, error } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: { data: { full_name: fullName.trim() } },
      });

      if (error) throw error;

      if (data.session) {
        nav('/', { replace: true });
      } else {
        setMsg('Your account has been created. Check your email to confirm your account.');
      }
    } catch (error) {
      setErr(error.message || 'Unable to create your account.');
    } finally {
      setBusy(false);
    }
  }

  async function loginWithGoogle() {
    setErr('');
    setGoogleBusy(true);

    try {
      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: { redirectTo: window.location.origin },
      });

      if (error) throw error;
    } catch (error) {
      setErr(error.message || 'Google sign-up could not be started.');
      setGoogleBusy(false);
    }
  }

  const checkCaps = (e) => setCapsOn(e.getModifierState?.('CapsLock') ?? false);
  const strength = passwordStrength(password);

  return (
    <main className="relative h-[100dvh] overflow-hidden bg-gradient-to-b from-[#E9E4FF] via-[#F1EEFF] to-[#F6F5FF] font-sans text-slate-900 antialiased lg:grid lg:grid-cols-2">
      <style>{pageStyles}</style>

      {/* Mobile hero backdrop */}
      <div className="pointer-events-none absolute inset-x-0 top-0 h-[30vh] overflow-hidden lg:hidden">
        <div className="absolute inset-0 bg-gradient-to-br from-[#8B7CF6] via-[#7C6CF0] to-[#5B4BD6]" />
        <div className="float-orb-a absolute -right-16 top-6 h-56 w-56 rounded-full bg-white/15 blur-3xl" />
        <div className="float-orb-b absolute -left-16 top-24 h-56 w-56 rounded-full bg-violet-300/25 blur-3xl" />
        <div className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-[#F1EEFF] to-transparent" />
      </div>

      {/* Desktop side panel */}
      <section className="hidden p-4 lg:block lg:sticky lg:top-0 lg:h-[100dvh]">
        <div className="relative flex h-full flex-col justify-between overflow-hidden rounded-[2rem] bg-gradient-to-br from-[#8B7CF6] via-[#7C6CF0] to-[#5B4BD6] p-12 text-white shadow-[0_24px_60px_-24px_rgba(91,75,214,0.6)]">
          <div className="pointer-events-none absolute -right-20 -top-20 h-72 w-72 rounded-full bg-white/15 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-24 -left-16 h-72 w-72 rounded-full bg-violet-300/25 blur-3xl" />

          <div className="relative">
            <Logo />
          </div>
          <div className="relative">
            <h1 className="text-5xl font-semibold leading-tight">
              Start learning
              <br />
              in minutes.
            </h1>
            <ul className="mt-8 flex flex-wrap gap-2">
              {FEATURES.map((f) => (
                <li key={f} className="rounded-full bg-white/20 px-4 py-2 text-sm backdrop-blur-sm">{f}</li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* FORM (animates on switch) */}
      <div
        className={`relative flex h-full flex-col items-center justify-center px-4 py-2.5 sm:px-6 lg:h-[100dvh] lg:py-8 ${enterClass} ${exitClass}`}
      >
        {/* Mobile top stylish hero */}
        <div className="hero-rise relative z-10 mb-2 w-full max-w-[380px] shrink-0 text-white lg:hidden">
          <div className="mb-2 flex items-center justify-between">
            <Logo />
          </div>

          <h1 className="text-xl font-semibold leading-[1.15] tracking-tight sm:text-2xl">
            <span className="hero-shine">Start learning</span>
            <br />
            <span className="text-white/90">in minutes.</span>
          </h1>

          <ul className="mt-2 flex flex-wrap gap-1.5">
            {FEATURES.map((f, i) => (
              <li
                key={f}
                style={{ animationDelay: `${0.3 + i * 0.08}s` }}
                className="pill-in rounded-full border border-white/25 bg-white/15 px-2 py-0.5 text-[10px] font-medium backdrop-blur-sm sm:text-[11px]"
              >
                {f}
              </li>
            ))}
          </ul>
        </div>

        <div className="relative z-10 flex w-full max-w-[380px] shrink-0 flex-col overflow-hidden rounded-[1.5rem] border border-white/60 bg-white/90 px-4 py-3.5 shadow-[0_20px_50px_-28px_rgba(91,75,214,0.55)] backdrop-blur-xl sm:px-6 sm:py-5 lg:max-w-[360px] lg:rounded-none lg:border-transparent lg:bg-transparent lg:p-0 lg:shadow-none lg:backdrop-blur-none">
          <h2 className="text-lg font-semibold sm:text-xl lg:text-3xl">Create your account</h2>
          <p className="mt-0.5 text-[11px] text-slate-500 sm:text-xs lg:text-sm">Get started with PDT Study.</p>

          <button
            type="button"
            onClick={loginWithGoogle}
            disabled={googleBusy || busy}
            className={`${buttonClass} mt-3 border border-violet-100 bg-white text-slate-800 hover:bg-violet-50/60`}
          >
            {googleBusy ? (
              <Loader2 size={15} className="animate-spin" />
            ) : (
              <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden="true">
                <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
                <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
              </svg>
            )}
            Continue with Google
          </button>

          <div className="my-2.5 flex items-center gap-3">
            <div className="h-px flex-1 bg-violet-200/70" />
            <span className="text-[10px] text-slate-400">or use your email</span>
            <div className="h-px flex-1 bg-violet-200/70" />
          </div>

          <form onSubmit={submit} className="space-y-2 sm:space-y-3">
            <div>
              <label htmlFor="fullName" className={labelClass}>Full name</label>
              <div className="relative">
                <input
                  id="fullName"
                  type="text"
                  autoComplete="name"
                  required
                  maxLength={100}
                  placeholder="Enter your full name"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className={`${inputClass} pr-3`}
                />
                <User size={15} aria-hidden="true" className={iconClass} />
              </div>
            </div>

            <div>
              <label htmlFor="email" className={labelClass}>Email address</label>
              <div className="relative">
                <input
                  id="email"
                  type="email"
                  autoComplete="email"
                  required
                  placeholder="you@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className={`${inputClass} pr-3`}
                />
                <Mail size={15} aria-hidden="true" className={iconClass} />
              </div>
            </div>

            <div>
              <label htmlFor="password" className={labelClass}>Password</label>
              <div className="relative">
                <input
                  id="password"
                  type={showPass ? 'text' : 'password'}
                  autoComplete="new-password"
                  required
                  minLength={6}
                  placeholder="Create a password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  onKeyUp={checkCaps}
                  onBlur={() => setCapsOn(false)}
                  className={`${inputClass} pr-11`}
                />
                <Lock size={15} aria-hidden="true" className={iconClass} />
                <button
                  type="button"
                  onClick={() => setShowPass(!showPass)}
                  aria-label={showPass ? 'Hide password' : 'Show password'}
                  className={`absolute right-1 top-1/2 -translate-y-1/2 rounded-lg p-2 text-slate-400 hover:text-slate-700 ${focusRing}`}
                >
                  {showPass ? <EyeOff size={15} /> : <Eye size={15} />}
                </button>
              </div>

              {/* strength meter */}
              <div className="mt-1.5 flex items-center gap-3">
                <div className="flex flex-1 gap-1.5" aria-hidden="true">
                  {[1, 2, 3, 4].map((n) => (
                    <span
                      key={n}
                      className={`h-1 flex-1 rounded-full transition-colors duration-300 ${
                        strength.score >= n ? strength.bar : 'bg-violet-100'
                      }`}
                    />
                  ))}
                </div>
                <span className="w-14 text-right text-[10px] text-slate-400">{strength.label}</span>
              </div>
              {capsOn && <p className="mt-1 text-[10px] text-amber-700">Caps Lock is on.</p>}
            </div>

            {err && (
              <div role="alert" className="rounded-xl bg-rose-100 px-3 py-2 text-[11px] text-rose-800">
                {err}
              </div>
            )}

            {msg && (
              <div role="status" className="rounded-xl bg-emerald-100 px-3 py-2 text-[11px] text-emerald-800">
                {msg}
              </div>
            )}

            <button
              type="submit"
              disabled={busy || googleBusy}
              className={`${buttonClass} bg-gradient-to-r from-[#8B7CF6] to-[#5B4BD6] text-white shadow-[0_12px_24px_-12px_rgba(91,75,214,0.8)] hover:from-[#7C6CF0] hover:to-[#4F40C4]`}
            >
              {busy && <Loader2 size={15} className="animate-spin" />}
              {busy ? 'Creating account...' : 'Create account'}
            </button>
          </form>

          <p className="mt-2.5 text-center text-[12px] text-slate-500">
            Already have an account?{' '}
            <Link
              to="/login"
              state={{ dir: 'back' }}
              onClick={switchTo('/login', 'back')}
              className={`rounded font-semibold text-violet-600 hover:text-violet-800 ${focusRing}`}
            >
              Sign in
            </Link>
          </p>

          <div className="mt-1.5 text-center">
            <BrandFooter />
          </div>
        </div>
      </div>
    </main>
  );
}
