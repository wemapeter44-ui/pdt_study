import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import { generateQuiz } from '../lib/ai-router';
import {
  Plus, Search, Trash2, Pencil, X, Check,
  Play, ArrowLeft, ChevronRight, ChevronLeft, Trophy,
  BookOpen, RotateCcw, Sparkles, Loader2,
  Clock, Target, FileQuestion, Flame,
  CheckCircle2, XCircle, AlertTriangle, Info
} from 'lucide-react';

const emptyQuestion = () => ({
  question: '',
  options: ['', '', '', ''],
  correct_answer: '',
  explanation: ''
});

const TOAST_MS = 4500;

/* ---------- design tokens ---------- */
const glass =
  'bg-white/90 backdrop-blur-xl border border-white/70 shadow-[0_12px_32px_-16px_rgba(91,75,214,0.28)] text-slate-900';
const inputStyle =
  'w-full bg-white border border-violet-100 rounded-2xl px-4 py-3 text-sm text-slate-900 placeholder:text-slate-400 outline-none transition-all focus:border-violet-500 focus:ring-4 focus:ring-violet-500/15';
const btnPrimary =
  'relative overflow-hidden bg-gradient-to-r from-[#8B7CF6] to-[#5B4BD6] text-white font-semibold rounded-full shadow-[0_12px_24px_-12px_rgba(91,75,214,0.8)] transition-all hover:-translate-y-0.5 active:translate-y-0 disabled:opacity-50 disabled:hover:translate-y-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 focus-visible:ring-offset-2';
const btnGhost =
  'bg-white hover:bg-violet-50 border border-violet-100 hover:border-violet-200 text-slate-700 font-semibold rounded-full transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 focus-visible:ring-offset-2';
const optionClass = 'bg-white text-slate-900';

const RING = 339.292;

const styles = `
@keyframes qz-rise { from { opacity: 0; transform: translateY(14px); } to { opacity: 1; transform: none; } }
@keyframes qz-pop { from { opacity: 0; transform: scale(.96) translateY(10px); } to { opacity: 1; transform: none; } }
@keyframes qz-fade { from { opacity: 0; } to { opacity: 1; } }
@keyframes qz-ring { from { stroke-dashoffset: ${RING}; } }
@keyframes qz-shimmer { from { transform: translateX(-100%); } to { transform: translateX(200%); } }
@keyframes qz-toast-in { from { opacity: 0; transform: translateX(24px) scale(.97); } to { opacity: 1; transform: none; } }
@keyframes qz-toast-bar { from { transform: scaleX(1); } to { transform: scaleX(0); } }
@keyframes qz-skeleton { 0%,100% { opacity: .5; } 50% { opacity: 1; } }
.qz-rise { animation: qz-rise .55s cubic-bezier(.2,.7,.2,1) both; }
.qz-pop { animation: qz-pop .3s cubic-bezier(.2,.7,.2,1) both; }
.qz-fade { animation: qz-fade .25s ease both; }
.qz-ring { animation: qz-ring 1.2s cubic-bezier(.2,.7,.2,1) both; }
.qz-toast { animation: qz-toast-in .35s cubic-bezier(.2,.7,.2,1) both; }
.qz-toast-bar { transform-origin: left; animation: qz-toast-bar ${TOAST_MS}ms linear forwards; }
.qz-skeleton { animation: qz-skeleton 1.6s ease-in-out infinite; }
.qz-shimmer::after {
  content: ''; position: absolute; inset: 0; width: 50%;
  background: linear-gradient(90deg, transparent, rgba(255,255,255,.45), transparent);
  animation: qz-shimmer 2.2s ease-in-out infinite;
}
.qz-btn-shine::before {
  content: ''; position: absolute; inset: 0; width: 40%;
  background: linear-gradient(100deg, transparent, rgba(255,255,255,.3), transparent);
  transform: translateX(-130%) skewX(-18deg); transition: transform .7s ease;
  pointer-events: none;
}
.qz-btn-shine:hover::before { transform: translateX(330%) skewX(-18deg); }
.qz-scroll::-webkit-scrollbar { width: 8px; }
.qz-scroll::-webkit-scrollbar-thumb { background: rgba(124,108,240,.2); border-radius: 8px; }
@media (prefers-reduced-motion: reduce) {
  .qz-rise, .qz-pop, .qz-fade, .qz-ring, .qz-toast, .qz-toast-bar, .qz-skeleton, .qz-shimmer::after { animation: none !important; }
  .qz-btn-shine::before { transition: none; }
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

function Shell({ children, overlays }) {
  return (
    <div className="relative min-h-screen text-slate-900 overflow-x-hidden">
      <style>{styles}</style>
      <Backdrop />
      <div className="relative z-10">{children}</div>
      {overlays}
    </div>
  );
}

/* ---------- toasts ---------- */
const toastTone = {
  success: { icon: CheckCircle2, color: 'text-emerald-600', bar: 'bg-emerald-500', ring: 'border-emerald-200' },
  error: { icon: XCircle, color: 'text-rose-600', bar: 'bg-rose-500', ring: 'border-rose-200' },
  info: { icon: Info, color: 'text-violet-600', bar: 'bg-violet-500', ring: 'border-violet-200' }
};

function ToastStack({ toasts, onDismiss }) {
  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed z-[100] bottom-4 inset-x-4 sm:inset-x-auto sm:bottom-auto sm:top-5 sm:right-5 sm:w-96 flex flex-col gap-3"
    >
      {toasts.map(t => {
        const tone = toastTone[t.type] || toastTone.info;
        const Icon = tone.icon;

        return (
          <div
            key={t.id}
            role={t.type === 'error' ? 'alert' : 'status'}
            className={`qz-toast pointer-events-auto relative overflow-hidden rounded-2xl border ${tone.ring} bg-white/95 backdrop-blur-xl shadow-[0_16px_40px_-16px_rgba(91,75,214,0.35)]`}
          >
            <div className="flex items-start gap-3 p-4 pr-3">
              <Icon size={20} className={`${tone.color} shrink-0 mt-0.5`} />
              <p className="text-sm text-slate-700 leading-relaxed flex-1 break-words">
                {t.message}
              </p>
              <button
                onClick={() => onDismiss(t.id)}
                aria-label="Dismiss notification"
                className="w-7 h-7 shrink-0 flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-700 hover:bg-violet-50 transition-colors"
              >
                <X size={15} />
              </button>
            </div>
            <div className="h-0.5 bg-violet-100">
              <div className={`qz-toast-bar h-full ${tone.bar}`} />
            </div>
          </div>
        );
      })}
    </div>
  );
}

/* ---------- confirm modal ---------- */
function ConfirmModal({ config, busy, onCancel, onConfirm }) {
  const cancelRef = useRef(null);

  useEffect(() => {
    if (!config) return;
    cancelRef.current?.focus();

    const onKey = e => {
      if (e.key === 'Escape' && !busy) onCancel();
    };

    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [config, busy, onCancel]);

  if (!config) return null;

  const danger = config.tone === 'danger';

  return (
    <div
      className="qz-fade fixed inset-0 z-[90] bg-slate-900/50 backdrop-blur-sm p-4 flex items-center justify-center"
      onMouseDown={e => {
        if (e.target === e.currentTarget && !busy) onCancel();
      }}
    >
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="qz-confirm-title"
        aria-describedby="qz-confirm-text"
        className="qz-pop w-full max-w-md rounded-3xl border border-white/70 bg-white p-6 sm:p-7 text-slate-900 shadow-[0_24px_80px_rgba(91,75,214,0.25)]"
      >
        <div className="flex items-start gap-4">
          <div className={`w-12 h-12 shrink-0 rounded-2xl flex items-center justify-center border ${
            danger
              ? 'bg-rose-100 border-rose-200 text-rose-600'
              : 'bg-violet-100 border-violet-200 text-violet-600'
          }`}>
            {danger ? <Trash2 size={22} /> : <AlertTriangle size={22} />}
          </div>
          <div className="min-w-0">
            <h2 id="qz-confirm-title" className="text-lg font-bold text-slate-900">
              {config.title}
            </h2>
            <p id="qz-confirm-text" className="text-sm text-slate-500 mt-2 leading-relaxed break-words">
              {config.message}
            </p>
          </div>
        </div>

        <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-3 mt-7">
          <button
            ref={cancelRef}
            type="button"
            disabled={busy}
            onClick={onCancel}
            className={`${btnGhost} px-5 py-3 text-sm disabled:opacity-50`}
          >
            {config.cancelLabel || 'Cancel'}
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={onConfirm}
            className={
              danger
                ? 'px-5 py-3 text-sm rounded-full font-semibold text-white bg-gradient-to-r from-rose-500 to-red-600 shadow-lg shadow-rose-500/20 hover:shadow-rose-500/40 hover:-translate-y-0.5 transition-all disabled:opacity-60 disabled:hover:translate-y-0 flex items-center justify-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 focus-visible:ring-offset-2'
                : `${btnPrimary} px-5 py-3 text-sm flex items-center justify-center gap-2`
            }
          >
            {busy && <Loader2 size={16} className="animate-spin" />}
            {config.confirmLabel || 'Confirm'}
          </button>
        </div>
      </div>
    </div>
  );
}

/* ---------- loading skeleton ---------- */
function LibrarySkeleton() {
  return (
    <div className="px-4 py-6 sm:px-8 sm:py-10">
      <div className="max-w-6xl mx-auto">
        <div className="qz-skeleton h-6 w-32 rounded-full bg-violet-100 mb-4" />
        <div className="qz-skeleton h-10 w-64 rounded-xl bg-violet-100 mb-3" />
        <div className="qz-skeleton h-4 w-64 rounded bg-violet-100 mb-10" />
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-10">
          {[0, 1, 2].map(i => (
            <div key={i} className="qz-skeleton h-28 rounded-3xl bg-white/80 border border-violet-100" />
          ))}
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {[0, 1, 2, 3].map(i => (
            <div key={i} className="qz-skeleton h-56 rounded-3xl bg-white/80 border border-violet-100" />
          ))}
        </div>
      </div>
    </div>
  );
}

export default function Quizzes() {
  const { user } = useAuth();

  const [quizzes, setQuizzes] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [topics, setTopics] = useState([]);
  const [attempts, setAttempts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('all');

  const [modal, setModal] = useState(false);
  const [editing, setEditing] = useState(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [subjectId, setSubjectId] = useState('');
  const [topicId, setTopicId] = useState('');
  const [questions, setQuestions] = useState([emptyQuestion()]);
  const [saving, setSaving] = useState(false);

  const [aiModal, setAiModal] = useState(false);
  const [aiSubjectId, setAiSubjectId] = useState('');
  const [aiTopicId, setAiTopicId] = useState('');
  const [difficulty, setDifficulty] = useState('Medium');
  const [questionCount, setQuestionCount] = useState('10');
  const [questionType, setQuestionType] = useState('Multiple choice');
  const [generating, setGenerating] = useState(false);
  const [genTarget, setGenTarget] = useState(0);
  const [genShown, setGenShown] = useState(0);
  const [genStage, setGenStage] = useState('');

  const [activeQuiz, setActiveQuiz] = useState(null);
  const [quizQuestions, setQuizQuestions] = useState([]);
  const [current, setCurrent] = useState(0);
  const [answers, setAnswers] = useState({});
  const [finished, setFinished] = useState(false);
  const [result, setResult] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const [toasts, setToasts] = useState([]);
  const [confirm, setConfirm] = useState(null);
  const [confirmBusy, setConfirmBusy] = useState(false);

  const dismissToast = useCallback(id => {
    setToasts(prev => prev.filter(t => t.id !== id));
  }, []);

  const notify = useCallback((type, message) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts(prev => [...prev.slice(-3), { id, type, message }]);
    setTimeout(() => dismissToast(id), TOAST_MS);
  }, [dismissToast]);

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

  useEffect(() => {
    if (!activeQuiz || finished || confirm) return;

    const onKey = e => {
      const tag = e.target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      if (e.key === 'ArrowRight') {
        setCurrent(c => Math.min(c + 1, quizQuestions.length - 1));
      } else if (e.key === 'ArrowLeft') {
        setCurrent(c => Math.max(c - 1, 0));
      } else if (/^[1-9]$/.test(e.key)) {
        const option = quizQuestions[current]?.options?.[Number(e.key) - 1];
        if (option !== undefined) {
          setAnswers(prev => ({ ...prev, [current]: option }));
        }
      }
    };

    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [activeQuiz, finished, confirm, quizQuestions, current]);

  useEffect(() => {
    if (!generating) return;

    const id = setInterval(() => {
      setGenShown(prev => {
        if (prev >= 100) return 100;
        if (prev < genTarget) return Math.min(100, prev + Math.max(1, (genTarget - prev) * 0.25));

        const ceiling = genTarget >= 92 ? 99 : Math.min(genTarget + 20, 90);
        return prev < ceiling ? prev + Math.max(0.05, (ceiling - prev) * 0.04) : prev;
      });
    }, 250);

    return () => clearInterval(id);
  }, [generating, genTarget]);

  async function loadData() {
    setLoading(true);

    const [q, s, t, a] = await Promise.all([
      supabase.from('study_quizzes').select('*')
        .eq('user_id', user.id).order('created_at', { ascending: false }),
      supabase.from('subjects').select('id,name')
        .eq('user_id', user.id).order('name'),
      supabase.from('topics').select('id,name,subject_id')
        .eq('user_id', user.id).order('name'),
      supabase.from('study_quiz_attempts').select('*')
        .eq('user_id', user.id).order('completed_at', { ascending: false })
    ]);

    if (q.error) console.error(q.error);
    if (s.error) console.error(s.error);
    if (t.error) console.error(t.error);
    if (a.error) console.error(a.error);

    if (q.error || s.error || t.error || a.error) {
      notify('error', 'Some of your data could not be loaded. Refresh to try again.');
    }

    setQuizzes(q.data || []);
    setSubjects(s.data || []);
    setTopics(t.data || []);
    setAttempts(a.data || []);
    setLoading(false);
  }

  function openNew() {
    setEditing(null);
    setTitle('');
    setDescription('');
    setSubjectId('');
    setTopicId('');
    setQuestions([emptyQuestion()]);
    setModal(true);
  }

  function openAI() {
    setAiSubjectId('');
    setAiTopicId('');
    setDifficulty('Medium');
    setQuestionCount('10');
    setQuestionType('Multiple choice');
    setGenTarget(0);
    setGenShown(0);
    setGenStage('');
    setAiModal(true);
  }

  async function handleGenerateQuiz(e) {
    e.preventDefault();

    const selectedTopic = topics.find(t => t.id === aiTopicId);
    const selectedSubject = subjects.find(s => s.id === aiSubjectId);

    if (!selectedTopic) return notify('error', 'Please select a topic.');

    setGenerating(true);
    setGenTarget(4);
    setGenShown(0);
    setGenStage('Starting...');
    let createdQuizId = null;

    try {
      const generated = await generateQuiz({
        topic: selectedTopic.name,
        subject: selectedSubject?.name || '',
        difficulty,
        questionCount: Number(questionCount),
        questionType,
        onProgress: ({ phase, collected, total }) => {
          setGenStage(
            phase === 'topup'
              ? 'Filling in missing questions...'
              : phase === 'finishing'
                ? 'Checking your questions...'
                : 'Writing your questions...'
          );
          setGenTarget(prev => Math.max(prev, 4 + Math.round((collected / Math.max(total, 1)) * 80)));
        }
      });

      if (!generated.questions?.length) {
        throw new Error('No questions were generated. Please try again.');
      }

      const questionRows = generated.questions.map((q, index) => {
        const options = Array.isArray(q.options)
          ? q.options.map(option => String(option).trim())
          : [];

        const correctAnswer = String(q.correctAnswer ?? '').trim();

        if (
          !q.question?.trim() ||
          options.length < 2 ||
          options.some(option => !option) ||
          !correctAnswer ||
          !options.includes(correctAnswer)
        ) {
          throw new Error(`Question ${index + 1} has invalid data.`);
        }

        return {
          question: q.question.trim(),
          options,
          correct_answer: correctAnswer,
          explanation: q.explanation || ''
        };
      });

      setGenStage('Saving your quiz...');
      setGenTarget(prev => Math.max(prev, 92));

      const { data: quiz, error: quizError } = await supabase
        .from('study_quizzes')
        .insert({
          user_id: user.id,
          title: generated.title,
          description: `AI-generated ${difficulty.toLowerCase()} quiz on ${selectedTopic.name}`,
          subject_id: aiSubjectId || null,
          topic_id: selectedTopic.id
        })
        .select()
        .single();

      if (quizError) throw quizError;
      createdQuizId = quiz.id;

      const rows = questionRows.map(q => ({
        ...q,
        quiz_id: quiz.id,
        user_id: user.id
      }));

      const { error: questionError } = await supabase
        .from('study_quiz_questions')
        .insert(rows);

      if (questionError) throw questionError;

      setGenStage('Done!');
      setGenTarget(100);
      await new Promise(resolve => setTimeout(resolve, 500));

      setAiModal(false);
      await loadData();
      const wanted = Number(questionCount);

      if (questionRows.length < wanted) {
        notify(
          'info',
          `Generated ${questionRows.length} of ${wanted} questions. You can edit the quiz to add more.`
        );
      } else {
        notify('success', 'Your AI quiz has been generated successfully!');
      }

    } catch (error) {
      console.error('Quiz generation error:', error);

      if (createdQuizId) {
        const { error: cleanupError } = await supabase
          .from('study_quizzes')
          .delete()
          .eq('id', createdQuizId)
          .eq('user_id', user.id);

        if (cleanupError) console.error(cleanupError);
      }

      notify('error', error.message || 'Could not generate your quiz.');
    } finally {
      setGenerating(false);
    }
  }

  async function openEdit(quiz) {
    const { data, error } = await supabase
      .from('study_quiz_questions')
      .select('*')
      .eq('quiz_id', quiz.id)
      .eq('user_id', user.id)
      .order('created_at');

    if (error) return notify('error', error.message);

    setEditing(quiz);
    setTitle(quiz.title);
    setDescription(quiz.description || '');
    setSubjectId(quiz.subject_id || '');
    setTopicId(quiz.topic_id || '');

    setQuestions(data?.length ? data.map(q => ({
      question: q.question,
      options: Array.isArray(q.options) ? q.options : ['', '', '', ''],
      correct_answer: q.correct_answer,
      explanation: q.explanation || ''
    })) : [emptyQuestion()]);

    setModal(true);
  }

  function updateQuestion(index, field, value) {
    setQuestions(prev => prev.map((q, i) =>
      i === index ? { ...q, [field]: value } : q
    ));
  }

  function updateOption(qIndex, optionIndex, value) {
    setQuestions(prev => prev.map((q, i) =>
      i === qIndex
        ? {
            ...q,
            options: q.options.map((o, j) =>
              j === optionIndex ? value : o
            )
          }
        : q
    ));
  }

  function addQuestion() {
    setQuestions(prev => [...prev, emptyQuestion()]);
  }

  function removeQuestion(index) {
    setQuestions(prev =>
      prev.length > 1 ? prev.filter((_, i) => i !== index) : prev
    );
  }

  async function saveQuiz(e) {
    e.preventDefault();

    if (!title.trim()) return notify('error', 'Enter a quiz title.');

    for (let i = 0; i < questions.length; i++) {
      const q = questions[i];
      const options = q.options.map(o => o.trim()).filter(Boolean);

      if (!q.question.trim()) return notify('error', `Enter question ${i + 1}.`);
      if (options.length < 2) {
        return notify('error', `Question ${i + 1} needs at least two options.`);
      }
      if (!q.correct_answer || !options.includes(q.correct_answer)) {
        return notify('error', `Choose a correct answer for question ${i + 1}.`);
      }
    }

    setSaving(true);

    try {
      let quizId = editing?.id;

      if (editing) {
        const { error } = await supabase
          .from('study_quizzes')
          .update({
            title: title.trim(),
            description: description.trim(),
            subject_id: subjectId || null,
            topic_id: topicId || null,
            updated_at: new Date().toISOString()
          })
          .eq('id', quizId)
          .eq('user_id', user.id);

        if (error) throw error;

        const { error: deleteError } = await supabase
          .from('study_quiz_questions')
          .delete()
          .eq('quiz_id', quizId)
          .eq('user_id', user.id);

        if (deleteError) throw deleteError;
      } else {
        const { data, error } = await supabase
          .from('study_quizzes')
          .insert({
            user_id: user.id,
            title: title.trim(),
            description: description.trim(),
            subject_id: subjectId || null,
            topic_id: topicId || null
          })
          .select()
          .single();

        if (error) throw error;
        quizId = data.id;
      }

      const rows = questions.map(q => ({
        quiz_id: quizId,
        user_id: user.id,
        question: q.question.trim(),
        options: q.options.map(o => o.trim()).filter(Boolean),
        correct_answer: q.correct_answer,
        explanation: q.explanation.trim()
      }));

      const { error: insertError } = await supabase
        .from('study_quiz_questions')
        .insert(rows);

      if (insertError) throw insertError;

      const wasEditing = Boolean(editing);
      setModal(false);
      await loadData();
      notify('success', wasEditing ? 'Quiz updated.' : 'Quiz created.');

    } catch (error) {
      notify('error', error.message || 'Could not save quiz.');
    } finally {
      setSaving(false);
    }
  }

  function requestDeleteQuiz(quiz) {
    setConfirm({
      tone: 'danger',
      title: 'Delete this quiz?',
      message: `"${quiz.title}" and all of its questions will be permanently deleted. This can't be undone.`,
      confirmLabel: 'Delete quiz',
      onConfirm: () => deleteQuiz(quiz)
    });
  }

  async function deleteQuiz(quiz) {
    const { error } = await supabase
      .from('study_quizzes')
      .delete()
      .eq('id', quiz.id)
      .eq('user_id', user.id);

    if (error) return notify('error', error.message);

    await loadData();
    notify('success', 'Quiz deleted.');
  }

  async function startQuiz(quiz) {
    const { data, error } = await supabase
      .from('study_quiz_questions')
      .select('*')
      .eq('quiz_id', quiz.id)
      .eq('user_id', user.id)
      .order('created_at');

    if (error) return notify('error', error.message);
    if (!data?.length) return notify('info', 'This quiz has no questions yet. Edit it to add some.');

    setActiveQuiz(quiz);
    setQuizQuestions(data);
    setCurrent(0);
    setAnswers({});
    setFinished(false);
    setResult(null);
  }

  function leaveQuiz() {
    const hasProgress = !finished && Object.values(answers).some(Boolean);

    if (!hasProgress) {
      setActiveQuiz(null);
      return;
    }

    setConfirm({
      tone: 'danger',
      title: 'Leave this quiz?',
      message: 'Your answers so far have not been submitted and will be lost.',
      confirmLabel: 'Leave quiz',
      cancelLabel: 'Keep practising',
      onConfirm: () => setActiveQuiz(null)
    });
  }

  function requestFinish() {
    const unanswered = quizQuestions.length -
      Object.values(answers).filter(Boolean).length;

    if (unanswered === 0) {
      finishQuiz();
      return;
    }

    setConfirm({
      tone: 'primary',
      title: 'Submit with unanswered questions?',
      message: `You have ${unanswered} unanswered ${unanswered === 1 ? 'question' : 'questions'}. They will be marked as incorrect.`,
      confirmLabel: 'Submit quiz',
      cancelLabel: 'Keep answering',
      onConfirm: finishQuiz
    });
  }

  async function finishQuiz() {
    if (submitting) return;

    let score = 0;

    quizQuestions.forEach((q, i) => {
      if (answers[i] === q.correct_answer) score++;
    });

    const attempt = {
      quiz_id: activeQuiz.id,
      user_id: user.id,
      score,
      total_questions: quizQuestions.length,
      answers: quizQuestions.map((q, i) => ({
        question_id: q.id,
        selected: answers[i] || null,
        correct: q.correct_answer
      }))
    };

    setSubmitting(true);

    const { data, error } = await supabase
      .from('study_quiz_attempts')
      .insert(attempt)
      .select()
      .single();

    if (error) {
      setSubmitting(false);
      return notify('error', error.message);
    }

    setResult(data);
    setFinished(true);
    setSubmitting(false);
    notify('success', 'Your result has been saved.');
    await loadData();
  }

  const filtered = useMemo(() => {
    const attemptedIds = new Set(attempts.map(a => a.quiz_id));

    return quizzes.filter(q => {
      const matchesSearch = q.title.toLowerCase().includes(search.toLowerCase());
      const matchesFilter =
        filter === 'all' ||
        (filter === 'attempted' && attemptedIds.has(q.id)) ||
        (filter === 'new' && !attemptedIds.has(q.id));

      return matchesSearch && matchesFilter;
    });
  }, [quizzes, attempts, search, filter]);

  const availableTopics = topics.filter(t =>
    !subjectId || t.subject_id === subjectId
  );

  const aiAvailableTopics = topics.filter(t =>
    !aiSubjectId || t.subject_id === aiSubjectId
  );

  const selectedQuestion = quizQuestions[current];

  const answeredCount = Object.values(answers).filter(Boolean).length;

  const progress = quizQuestions.length
    ? Math.round((answeredCount / quizQuestions.length) * 100)
    : 0;

  const averageScore = attempts.length
    ? Math.round(
        attempts.reduce(
          (sum, a) => sum + (a.score / Math.max(a.total_questions, 1)) * 100,
          0
        ) / attempts.length
      )
    : 0;

  const percentage = result
    ? Math.round((result.score / result.total_questions) * 100)
    : 0;

  const resultStyle = percentage >= 80
    ? {
        color: 'text-emerald-600',
        stroke: '#10B981',
        glow: 'shadow-emerald-500/20',
        background: 'bg-emerald-100',
        border: 'border-emerald-200',
        message: 'Excellent work!'
      }
    : percentage >= 50
      ? {
          color: 'text-amber-600',
          stroke: '#F59E0B',
          glow: 'shadow-amber-500/20',
          background: 'bg-amber-100',
          border: 'border-amber-200',
          message: 'Good effort!'
        }
      : {
          color: 'text-rose-600',
          stroke: '#F43F5E',
          glow: 'shadow-rose-500/20',
          background: 'bg-rose-100',
          border: 'border-rose-200',
          message: 'Keep practising!'
        };

  const overlays = (
    <>
      <ToastStack toasts={toasts} onDismiss={dismissToast} />
      <ConfirmModal
        config={confirm}
        busy={confirmBusy}
        onCancel={closeConfirm}
        onConfirm={runConfirm}
      />
    </>
  );

  if (loading && quizzes.length === 0) {
    return (
      <Shell overlays={overlays}>
        <LibrarySkeleton />
      </Shell>
    );
  }

  if (activeQuiz) {
    const correctCount = result ? result.score : 0;
    const wrongCount = quizQuestions.filter(
      (q, i) => answers[i] && answers[i] !== q.correct_answer
    ).length;
    const skippedCount = quizQuestions.length - correctCount - wrongCount;

    return (
      <Shell overlays={overlays}>
        <div className="px-4 py-4 pb-28 sm:px-6 sm:py-6 lg:px-8">
          <div className="max-w-3xl mx-auto">
            <button
              onClick={finished ? () => setActiveQuiz(null) : leaveQuiz}
              className="group inline-flex items-center gap-2 text-xs font-medium text-slate-500 hover:text-slate-800 mb-5 transition-colors sm:text-sm"
            >
              <span className="w-8 h-8 rounded-xl bg-white border border-violet-100 flex items-center justify-center group-hover:bg-violet-50 group-hover:-translate-x-0.5 transition-all">
                <ArrowLeft size={15} />
              </span>
              Back to quizzes
            </button>

            <div className="flex justify-between items-start gap-4 mb-5 qz-rise">
              <div className="min-w-0">
                <p className="inline-flex items-center gap-2 text-[11px] font-medium text-violet-700 bg-violet-50 border border-violet-200 rounded-full px-3 py-1 mb-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-violet-500 animate-pulse" />
                  Practice session
                </p>
                <h1 className="text-xl sm:text-3xl font-bold tracking-tight text-slate-900">
                  {activeQuiz.title}
                </h1>
              </div>
              {!finished && (
                <span className="bg-white/90 border border-violet-100 shrink-0 text-xs sm:text-sm font-semibold tabular-nums px-3 py-1.5 rounded-full text-slate-700 shadow-sm">
                  {current + 1}<span className="text-slate-400"> / {quizQuestions.length}</span>
                </span>
              )}
            </div>

            {finished ? (
              <div className={`${glass} rounded-3xl p-5 sm:p-8 qz-pop`}>
                <div className="relative w-40 h-40 mx-auto">
                  <div className={`absolute inset-4 rounded-full blur-2xl opacity-50 ${resultStyle.background}`} />
                  <svg viewBox="0 0 120 120" className="relative w-full h-full -rotate-90">
                    <circle cx="60" cy="60" r="54" fill="none" stroke="rgba(124,108,240,0.12)" strokeWidth="8" />
                    <circle
                      className="qz-ring"
                      cx="60" cy="60" r="54" fill="none"
                      stroke={resultStyle.stroke}
                      strokeWidth="8"
                      strokeLinecap="round"
                      strokeDasharray={RING}
                      strokeDashoffset={RING * (1 - percentage / 100)}
                    />
                  </svg>
                  <div className="absolute inset-0 flex flex-col items-center justify-center">
                    <p className={`text-4xl font-bold tabular-nums ${resultStyle.color}`}>
                      {percentage}<span className="text-xl">%</span>
                    </p>
                  </div>
                </div>

                <div className="text-center mt-5">
                  <h2 className="text-xl font-bold text-slate-900 sm:text-2xl">Quiz completed</h2>
                  <p className={`font-semibold mt-1 text-sm sm:text-base ${resultStyle.color}`}>
                    {resultStyle.message}
                  </p>
                  <p className="text-xs sm:text-sm text-slate-500 mt-1.5">
                    You got {result.score} of {result.total_questions} correct. Your result has been saved.
                  </p>
                </div>

                <div className="grid grid-cols-3 gap-2.5 mt-6">
                  {[
                    { label: 'Correct', value: correctCount, tone: 'text-emerald-700 bg-emerald-50 border-emerald-200' },
                    { label: 'Wrong', value: wrongCount, tone: 'text-rose-700 bg-rose-50 border-rose-200' },
                    { label: 'Skipped', value: skippedCount, tone: 'text-slate-600 bg-violet-50 border-violet-100' }
                  ].map(item => (
                    <div key={item.label} className={`rounded-2xl border p-2.5 text-center sm:p-3 ${item.tone}`}>
                      <p className="text-xl font-bold tabular-nums sm:text-2xl">{item.value}</p>
                      <p className="text-[11px] mt-0.5 opacity-80">{item.label}</p>
                    </div>
                  ))}
                </div>

                <div className="mt-7">
                  <h3 className="font-semibold text-xs mb-3 text-slate-700 sm:text-sm">
                    Answer review
                  </h3>

                  <div className="space-y-2.5">
                    {quizQuestions.map((q, i) => {
                      const correct = answers[i] === q.correct_answer;

                      return (
                        <div
                          key={q.id}
                          className={`border rounded-2xl p-3.5 qz-rise sm:p-4 ${
                            correct
                              ? 'border-emerald-200 bg-emerald-50/50'
                              : 'border-rose-200 bg-rose-50/50'
                          }`}
                          style={{ animationDelay: `${Math.min(i, 8) * 50}ms` }}
                        >
                          <div className="flex gap-3">
                            <div className={`w-7 h-7 shrink-0 rounded-lg flex items-center justify-center ${
                              correct
                                ? 'bg-emerald-100 text-emerald-600'
                                : 'bg-rose-100 text-rose-600'
                            }`}>
                              {correct ? <Check size={15} /> : <X size={15} />}
                            </div>

                            <div className="min-w-0">
                              <p className="font-medium text-xs text-slate-900 leading-relaxed sm:text-sm">
                                {i + 1}. {q.question}
                              </p>
                              <p className="text-[11px] text-slate-500 mt-1.5 sm:text-xs">
                                Your answer: <span className="text-slate-900 font-medium">{answers[i] || 'Not answered'}</span>
                              </p>

                              {!correct && (
                                <p className="text-[11px] text-emerald-600 mt-1 font-medium sm:text-xs">
                                  Correct answer: {q.correct_answer}
                                </p>
                              )}

                              {q.explanation && (
                                <p className="text-xs text-slate-500 mt-2.5 leading-relaxed border-l-2 border-violet-200 pl-3 sm:text-sm">
                                  {q.explanation}
                                </p>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <button
                  onClick={() => startQuiz(activeQuiz)}
                  className={`${btnPrimary} qz-btn-shine w-full mt-7 py-3 flex items-center justify-center gap-2 text-sm`}
                >
                  <RotateCcw size={16} /> Try again
                </button>
              </div>
            ) : (
              <div className={`${glass} rounded-3xl p-4 sm:p-7 qz-pop`}>
                <div className="flex justify-between items-center text-[11px] text-slate-500 mb-2 sm:text-xs">
                  <span className="font-medium">Your progress</span>
                  <span className="font-semibold text-violet-600 tabular-nums">
                    {answeredCount} of {quizQuestions.length} answered � {progress}%
                  </span>
                </div>

                <div className="w-full h-2 bg-violet-100 rounded-full mb-4 overflow-hidden">
                  <div
                    className="qz-shimmer relative h-full rounded-full overflow-hidden transition-all duration-500 ease-out"
                    style={{
                      width: `${progress}%`,
                      minWidth: progress > 0 ? '8px' : '0px',
                      background: 'linear-gradient(90deg, #8B7CF6 0%, #6D5CE8 100%)'
                    }}
                  />
                </div>

                <div className="flex flex-wrap gap-1.5 mb-6">
                  {quizQuestions.map((_, i) => (
                    <button
                      key={i}
                      onClick={() => setCurrent(i)}
                      aria-label={`Go to question ${i + 1}`}
                      className={`h-2 rounded-full transition-all ${
                        i === current
                          ? 'w-7 bg-violet-500'
                          : answers[i]
                            ? 'w-3.5 bg-violet-300 hover:bg-violet-400'
                            : 'w-3.5 bg-violet-100 hover:bg-violet-200'
                      }`}
                    />
                  ))}
                </div>

                <div className="flex items-center justify-between mb-3 min-h-[24px]">
                  <p className="text-xs font-semibold text-violet-600 sm:text-sm">
                    Question {current + 1}
                  </p>
                  {answers[current] && (
                    <span className="qz-fade text-[11px] text-emerald-700 flex items-center gap-1 bg-emerald-50 border border-emerald-200 rounded-full px-2.5 py-0.5">
                      <Check size={11} /> Answer selected
                    </span>
                  )}
                </div>

                <div key={current} className="qz-rise">
                  <h2 className="text-lg sm:text-2xl font-semibold leading-relaxed mb-5 text-slate-900">
                    {selectedQuestion.question}
                  </h2>

                  <div className="space-y-2.5">
                    {selectedQuestion.options.map((option, i) => {
                      const selected = answers[current] === option;

                      return (
                        <button
                          key={i}
                          onClick={() => setAnswers(prev => ({
                            ...prev,
                            [current]: option
                          }))}
                          className={`group w-full flex items-center gap-3 text-left border rounded-2xl p-3.5 transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 sm:p-4 ${
                            selected
                              ? 'border-violet-400 bg-violet-50 shadow-[0_8px_20px_-12px_rgba(91,75,214,0.5)] -translate-y-0.5'
                              : 'border-violet-100 bg-white hover:bg-violet-50/40 hover:border-violet-300 hover:-translate-y-0.5'
                          }`}
                        >
                          <span className={`w-8 h-8 shrink-0 rounded-xl flex items-center justify-center text-xs font-bold transition-all sm:w-9 sm:h-9 sm:text-sm ${
                            selected
                              ? 'bg-gradient-to-br from-[#8B7CF6] to-[#5B4BD6] text-white scale-105'
                              : 'bg-violet-50 text-violet-600 group-hover:bg-violet-100'
                          }`}>
                            {String.fromCharCode(65 + i)}
                          </span>

                          <span className="text-xs text-slate-800 sm:text-base">
                            {option}
                          </span>

                          {selected && (
                            <Check size={17} className="ml-auto text-violet-600 shrink-0 qz-pop" />
                          )}
                        </button>
                      );
                    })}
                  </div>

                  <p className="hidden sm:block text-[11px] text-slate-400 mt-4">
                    Shortcuts: press 1�4 to choose an answer, and ? ? to move between questions.
                  </p>
                </div>

                <div className="flex justify-between items-center gap-3 mt-7 pt-5 border-t border-violet-100">
                  <button
                    disabled={current === 0}
                    onClick={() => setCurrent(v => v - 1)}
                    className={`${btnGhost} px-4 py-2.5 text-xs flex items-center gap-1.5 disabled:opacity-30 sm:text-sm`}
                  >
                    <ChevronLeft size={16} /> Previous
                  </button>

                  {current < quizQuestions.length - 1 ? (
                    <button
                      onClick={() => setCurrent(v => v + 1)}
                      className={`${btnPrimary} qz-btn-shine px-5 py-2.5 text-xs flex items-center gap-1.5 sm:text-sm`}
                    >
                      Next question <ChevronRight size={16} />
                    </button>
                  ) : (
                    <button
                      onClick={requestFinish}
                      disabled={answeredCount === 0 || submitting}
                      className="qz-btn-shine relative overflow-hidden px-5 py-2.5 rounded-full bg-gradient-to-r from-emerald-500 to-teal-500 text-white font-semibold text-xs shadow-lg shadow-emerald-500/20 hover:-translate-y-0.5 transition-all disabled:opacity-40 disabled:hover:translate-y-0 flex items-center gap-2 sm:text-sm"
                    >
                      {submitting && <Loader2 size={15} className="animate-spin" />}
                      Submit quiz
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </Shell>
    );
  }

  const stats = [
    { label: 'Total quizzes', value: quizzes.length, icon: BookOpen, color: 'text-violet-600', bg: 'bg-violet-100', ring: 'bg-violet-200/60' },
    { label: 'Quiz attempts', value: attempts.length, icon: Target, color: 'text-sky-600', bg: 'bg-sky-100', ring: 'bg-sky-200/60' },
    { label: 'Average score', value: `${averageScore}%`, icon: Trophy, color: 'text-amber-600', bg: 'bg-amber-100', ring: 'bg-amber-200/60' }
  ];

  const filters = [
    { id: 'all', label: 'All' },
    { id: 'new', label: 'Not attempted' },
    { id: 'attempted', label: 'Attempted' }
  ];

  return (
    <Shell overlays={overlays}>
      <div className="px-4 py-4 pb-28 sm:px-6 sm:py-6 lg:px-8">
        <div className="max-w-6xl mx-auto">

          {/* header */}
          <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-4 mb-7 qz-rise">
            <div>
              <p className="inline-flex items-center gap-2 text-[11px] font-medium text-violet-700 bg-violet-50 border border-violet-200 rounded-full px-3 py-1 mb-2">
                <Flame size={13} /> Learning hub
              </p>
              <h1 className="text-2xl sm:text-4xl font-bold tracking-tight text-slate-900">
                My quizzes
              </h1>
              <p className="text-xs text-slate-500 mt-1.5 max-w-md sm:text-sm">
                Practise what you've learned and monitor your progress.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2.5 sm:flex">
              <button
                onClick={openAI}
                className={`${btnPrimary} qz-btn-shine px-4 py-2.5 flex items-center justify-center gap-2 text-xs sm:text-sm`}
              >
                <Sparkles size={16} /> Generate with AI
              </button>

              <button
                onClick={openNew}
                className={`${btnGhost} px-4 py-2.5 flex items-center justify-center gap-2 text-xs sm:text-sm`}
              >
                <Plus size={16} /> Create quiz
              </button>
            </div>
          </div>

          {/* stats */}
          <div className="grid grid-cols-3 gap-2.5 sm:gap-4 mb-7">
            {stats.map((item, idx) => {
              const Icon = item.icon;

              return (
                <div
                  key={item.label}
                  className="qz-rise relative"
                  style={{ animationDelay: `${80 + idx * 70}ms` }}
                >
                  <div className={`${glass} rounded-2xl p-3.5 relative overflow-hidden sm:rounded-3xl sm:p-4`}>
                    <div className={`absolute -top-10 -right-10 w-28 h-28 rounded-full ${item.ring} blur-2xl`} />
                    <div className="relative flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-[11px] text-slate-500 sm:text-xs">{item.label}</p>
                        <p className="text-lg sm:text-2xl font-bold mt-0.5 tabular-nums text-slate-900">
                          {item.value}
                        </p>
                      </div>
                      <div className={`w-9 h-9 sm:w-11 sm:h-11 shrink-0 rounded-xl ${item.bg} flex items-center justify-center`}>
                        <Icon size={18} className={item.color} />
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* library toolbar */}
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 mb-5">
            <div>
              <h2 className="font-semibold text-base text-slate-900 sm:text-xl">Your quiz library</h2>
              <p className="text-xs text-slate-500 mt-0.5 sm:text-sm">
                {filtered.length} {filtered.length === 1 ? 'quiz' : 'quizzes'} available
              </p>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 w-full lg:w-auto">
              <div
                role="tablist"
                aria-label="Filter quizzes"
                className="flex gap-1 p-1 rounded-full bg-white border border-violet-100 self-start shadow-sm"
              >
                {filters.map(f => (
                  <button
                    key={f.id}
                    role="tab"
                    aria-selected={filter === f.id}
                    onClick={() => setFilter(f.id)}
                    className={`px-3 py-1 rounded-full text-[11px] font-medium transition-all sm:text-xs ${
                      filter === f.id
                        ? 'bg-gradient-to-r from-[#8B7CF6] to-[#5B4BD6] text-white shadow-[0_8px_16px_-8px_rgba(91,75,214,0.7)]'
                        : 'text-slate-500 hover:text-violet-700 hover:bg-violet-50'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>

              <div className="relative w-full sm:w-64">
                <Search
                  size={16}
                  className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400"
                />
                <input
                  value={search}
                  onChange={e => setSearch(e.target.value)}
                  placeholder="Search your quizzes..."
                  className={`${inputStyle} h-10 pl-10 rounded-full text-xs sm:text-sm`}
                />
              </div>
            </div>
          </div>

          {filtered.length === 0 ? (
            <div className={`${glass} rounded-3xl text-center py-14 px-5 qz-pop`}>
              <div className="relative w-14 h-14 mx-auto mb-4">
                <div className="absolute inset-0 bg-violet-200/60 blur-xl rounded-full" />
                <div className="relative w-14 h-14 rounded-2xl bg-violet-50 border border-violet-100 flex items-center justify-center">
                  <FileQuestion size={25} className="text-violet-600" />
                </div>
              </div>
              <h3 className="font-semibold text-base text-slate-900 sm:text-lg">
                {search || filter !== 'all' ? 'No matching quizzes' : 'Your quiz library is empty'}
              </h3>
              <p className="text-xs text-slate-500 mt-1.5 max-w-sm mx-auto sm:text-sm">
                {search || filter !== 'all'
                  ? 'Try another search term or filter.'
                  : 'Create a quiz manually or generate one from your study topics.'}
              </p>
              {!search && filter === 'all' && (
                <button
                  onClick={openAI}
                  className={`${btnPrimary} qz-btn-shine mt-6 inline-flex items-center gap-2 text-xs px-5 py-2.5 sm:text-sm`}
                >
                  <Sparkles size={15} /> Generate your first quiz
                </button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filtered.map((quiz, idx) => {
                const subject = subjects.find(s => s.id === quiz.subject_id);
                const topic = topics.find(t => t.id === quiz.topic_id);
                const quizAttempts = attempts.filter(a => a.quiz_id === quiz.id);
                const count = quizAttempts.length;
                const best = count
                  ? Math.max(...quizAttempts.map(a =>
                      Math.round((a.score / Math.max(a.total_questions, 1)) * 100)
                    ))
                  : null;

                return (
                  <div
                    key={quiz.id}
                    className="qz-rise group relative transition-all duration-300 hover:-translate-y-0.5"
                    style={{ animationDelay: `${Math.min(idx, 8) * 60}ms` }}
                  >
                    <div className={`${glass} relative rounded-3xl p-4 sm:p-5 h-full flex flex-col`}>
                      <div className="flex justify-between gap-3">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 mb-2.5">
                            <span className="w-9 h-9 rounded-xl bg-violet-100 flex items-center justify-center shrink-0">
                              <BookOpen size={17} className="text-violet-600" />
                            </span>
                            {best !== null && (
                              <span className="text-[11px] font-medium text-amber-700 bg-amber-50 border border-amber-200 rounded-full px-2.5 py-0.5 flex items-center gap-1">
                                <Trophy size={11} /> Best {best}%
                              </span>
                            )}
                          </div>
                          <h3 className="font-semibold text-base leading-snug break-words text-slate-900 sm:text-lg">
                            {quiz.title}
                          </h3>
                          <p className="text-xs text-slate-500 mt-1.5 line-clamp-2 sm:text-sm">
                            {quiz.description || 'Practice quiz'}
                          </p>
                        </div>

                        <div className="flex gap-1 shrink-0 self-start">
                          <button
                            onClick={() => openEdit(quiz)}
                            title="Edit quiz"
                            aria-label={`Edit ${quiz.title}`}
                            className="w-8 h-8 flex items-center justify-center rounded-xl text-slate-400 hover:text-violet-600 hover:bg-violet-50 transition-colors"
                          >
                            <Pencil size={15} />
                          </button>
                          <button
                            onClick={() => requestDeleteQuiz(quiz)}
                            title="Delete quiz"
                            aria-label={`Delete ${quiz.title}`}
                            className="w-8 h-8 flex items-center justify-center rounded-xl text-slate-400 hover:text-rose-500 hover:bg-rose-50 transition-colors"
                          >
                            <Trash2 size={15} />
                          </button>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 mt-4 pt-3.5 border-t border-violet-100 text-[11px] text-slate-500 sm:text-xs">
                        {subject && (
                          <span className="bg-violet-50 border border-violet-100 rounded-full px-2.5 py-0.5 text-violet-700">
                            {subject.name}
                          </span>
                        )}
                        {topic && (
                          <span className="bg-sky-50 text-sky-700 border border-sky-200 rounded-full px-2.5 py-0.5">
                            {topic.name}
                          </span>
                        )}
                        <span className="flex items-center gap-1 ml-auto text-slate-400">
                          <Clock size={12} /> {count} {count === 1 ? 'attempt' : 'attempts'}
                        </span>
                      </div>

                      <button
                        onClick={() => startQuiz(quiz)}
                        className="qz-btn-shine relative overflow-hidden w-full mt-4 bg-violet-50 hover:bg-gradient-to-r hover:from-[#8B7CF6] hover:to-[#5B4BD6] text-violet-700 hover:text-white rounded-full py-2.5 font-semibold text-xs flex items-center justify-center gap-2 transition-all duration-300 sm:text-sm"
                      >
                        <Play size={14} /> Start practising
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* AI GENERATOR MODAL */}
          {aiModal && (
            <div className="qz-fade qz-scroll fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm p-3 sm:p-6 overflow-y-auto flex items-start sm:items-center justify-center">
              <form
                onSubmit={handleGenerateQuiz}
                className="qz-pop w-full max-w-lg rounded-3xl border border-white/70 bg-white p-5 sm:p-7 my-auto text-slate-900 shadow-[0_24px_80px_rgba(91,75,214,0.25)]"
              >
                <div className="flex justify-between items-start gap-4">
                  <div className="flex items-center gap-3">
                    <div className="relative">
                      <div className="absolute inset-0 bg-violet-300/50 blur-lg rounded-2xl" />
                      <div className="relative w-11 h-11 rounded-2xl bg-gradient-to-br from-[#8B7CF6] to-[#5B4BD6] flex items-center justify-center text-white">
                        <Sparkles size={20} />
                      </div>
                    </div>
                    <div>
                      <h2 className="text-lg font-bold text-slate-900 sm:text-xl">AI quiz generator</h2>
                      <p className="text-[11px] text-slate-500 mt-0.5 sm:text-xs">
                        Create questions from your study topics
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={generating}
                    onClick={() => setAiModal(false)}
                    aria-label="Close"
                    className="text-slate-400 hover:text-slate-700 hover:bg-violet-50 rounded-lg p-1.5 disabled:opacity-30 transition-colors"
                  >
                    <X size={19} />
                  </button>
                </div>

                <fieldset
                  disabled={generating}
                  className="mt-6 space-y-3.5 border-0 p-0 m-0 min-w-0 transition-opacity disabled:opacity-60"
                >
                  <div>
                    <label className="block text-[11px] font-medium text-slate-700 mb-1.5">Subject</label>
                    <select
                      value={aiSubjectId}
                      onChange={e => {
                        setAiSubjectId(e.target.value);
                        setAiTopicId('');
                      }}
                      className={inputStyle}
                    >
                      <option className={optionClass} value="">All subjects</option>
                      {subjects.map(s => (
                        <option className={optionClass} key={s.id} value={s.id}>
                          {s.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-medium text-slate-700 mb-1.5">Topic</label>
                    <select
                      required
                      value={aiTopicId}
                      onChange={e => setAiTopicId(e.target.value)}
                      className={inputStyle}
                    >
                      <option className={optionClass} value="">Choose a topic</option>
                      {aiAvailableTopics.map(t => (
                        <option className={optionClass} key={t.id} value={t.id}>
                          {t.name}
                        </option>
                      ))}
                    </select>
                    {topics.length === 0 && (
                      <p className="text-[11px] text-amber-600 mt-1.5">
                        Add a subject and topic before generating a quiz.
                      </p>
                    )}
                  </div>

                  <div>
                    <label className="block text-[11px] font-medium text-slate-700 mb-1.5">Difficulty</label>
                    <div className="grid grid-cols-3 gap-1.5 p-1 rounded-2xl bg-violet-50 border border-violet-100">
                      {['Easy', 'Medium', 'Hard'].map(level => (
                        <button
                          type="button"
                          key={level}
                          onClick={() => setDifficulty(level)}
                          className={`py-1.5 rounded-xl text-xs font-medium transition-all sm:text-sm ${
                            difficulty === level
                              ? 'bg-gradient-to-r from-[#8B7CF6] to-[#5B4BD6] text-white shadow-sm'
                              : 'text-slate-600 hover:text-violet-700 hover:bg-white/60'
                          }`}
                        >
                          {level}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-[11px] font-medium text-slate-700 mb-1.5">Questions</label>
                      <select
                        value={questionCount}
                        onChange={e => setQuestionCount(e.target.value)}
                        className={inputStyle}
                      >
                        <option className={optionClass} value="5">5 questions</option>
                        <option className={optionClass} value="10">10 questions</option>
                        <option className={optionClass} value="15">15 questions</option>
                        <option className={optionClass} value="20">20 questions</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-slate-700 mb-1.5">Question type</label>
                      <select
                        value={questionType}
                        onChange={e => setQuestionType(e.target.value)}
                        className={inputStyle}
                      >
                        <option className={optionClass}>Multiple choice</option>
                        <option className={optionClass}>True/False</option>
                      </select>
                    </div>
                  </div>
                </fieldset>

                {generating && (
                  <div className="qz-fade mt-5" role="status" aria-live="polite">
                    <div className="flex justify-between items-center text-[11px] mb-1.5">
                      <span className="font-medium text-slate-700">{genStage || 'Starting...'}</span>
                      <span className="font-semibold text-violet-600 tabular-nums">
                        {Math.round(genShown)}%
                      </span>
                    </div>

                    <div
                      role="progressbar"
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-valuenow={Math.round(genShown)}
                      className="w-full h-2 bg-violet-100 rounded-full overflow-hidden"
                    >
                      <div
                        className="qz-shimmer relative h-full rounded-full overflow-hidden transition-[width] duration-300 ease-out"
                        style={{
                          width: `${genShown}%`,
                          minWidth: genShown > 0 ? '8px' : '0px',
                          background: 'linear-gradient(90deg, #8B7CF6 0%, #6D5CE8 100%)'
                        }}
                      />
                    </div>

                    <p className="text-[11px] text-slate-400 mt-2.5">
                      This usually takes under a minute. Please keep this window open.
                    </p>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={generating || !aiTopicId}
                  className={`${btnPrimary} qz-btn-shine w-full mt-6 py-3 flex items-center justify-center gap-2 text-sm`}
                >
                  {generating ? (
                    <>
                      <Loader2 size={16} className="animate-spin" />
                      Generating your quiz...
                    </>
                  ) : (
                    <>
                      <Sparkles size={16} /> Generate quiz
                    </>
                  )}
                </button>
                <p className="text-[11px] text-slate-400 text-center mt-2.5">
                  Generated questions are saved to your quiz library.
                </p>
              </form>
            </div>
          )}

          {/* MANUAL QUIZ EDITOR */}
          {modal && (
            <div className="qz-fade qz-scroll fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm p-3 sm:p-6 overflow-y-auto">
              <form
                onSubmit={saveQuiz}
                className="qz-pop max-w-3xl mx-auto my-4 rounded-3xl border border-white/70 bg-white p-5 sm:p-7 text-slate-900 shadow-[0_24px_80px_rgba(91,75,214,0.25)]"
              >
                <div className="flex justify-between items-center mb-5">
                  <div>
                    <p className="text-[11px] text-violet-600 font-medium mb-0.5">
                      Quiz editor
                    </p>
                    <h2 className="text-xl font-bold text-slate-900 sm:text-2xl">
                      {editing ? 'Edit quiz' : 'Create a quiz'}
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => setModal(false)}
                    aria-label="Close"
                    className="text-slate-400 hover:text-slate-700 hover:bg-violet-50 rounded-lg p-2 transition-colors"
                  >
                    <X size={19} />
                  </button>
                </div>

                <div className="space-y-2.5">
                  <input
                    value={title}
                    onChange={e => setTitle(e.target.value)}
                    required
                    placeholder="Quiz title"
                    className={inputStyle}
                  />

                  <textarea
                    value={description}
                    onChange={e => setDescription(e.target.value)}
                    placeholder="Description (optional)"
                    rows={2}
                    className={inputStyle}
                  />

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <select
                      value={subjectId}
                      onChange={e => {
                        setSubjectId(e.target.value);
                        setTopicId('');
                      }}
                      className={inputStyle}
                    >
                      <option className={optionClass} value="">No subject</option>
                      {subjects.map(s => (
                        <option className={optionClass} key={s.id} value={s.id}>
                          {s.name}
                        </option>
                      ))}
                    </select>

                    <select
                      value={topicId}
                      onChange={e => setTopicId(e.target.value)}
                      className={inputStyle}
                    >
                      <option className={optionClass} value="">No topic</option>
                      {availableTopics.map(t => (
                        <option className={optionClass} key={t.id} value={t.id}>
                          {t.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="mt-6 space-y-3.5">
                  {questions.map((q, qi) => (
                    <div
                      key={qi}
                      className="border border-violet-100 bg-violet-50/30 rounded-3xl p-4 sm:p-5"
                    >
                      <div className="flex justify-between items-center mb-3">
                        <h3 className="font-semibold text-xs text-slate-900 flex items-center gap-2 sm:text-sm">
                          <span className="w-6 h-6 rounded-lg bg-violet-100 text-violet-700 text-[11px] flex items-center justify-center tabular-nums">
                            {qi + 1}
                          </span>
                          Question {qi + 1}
                        </h3>
                        <button
                          type="button"
                          onClick={() => removeQuestion(qi)}
                          disabled={questions.length === 1}
                          aria-label={`Remove question ${qi + 1}`}
                          className="w-7 h-7 flex items-center justify-center rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-50 disabled:opacity-30 disabled:hover:bg-transparent transition-colors"
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>

                      <textarea
                        value={q.question}
                        onChange={e => updateQuestion(qi, 'question', e.target.value)}
                        required
                        placeholder="Write your question..."
                        rows={2}
                        className={inputStyle}
                      />

                      <p className="text-[11px] text-slate-600 mt-3 mb-1.5">
                        Answer options. Select the correct one.
                      </p>

                      <div className="space-y-2">
                        {q.options.map((option, oi) => {
                          const isCorrect = q.correct_answer === option && option !== '';

                          return (
                            <div key={oi} className="flex gap-2.5 items-center">
                              <input
                                type="radio"
                                name={`correct-${qi}`}
                                checked={isCorrect}
                                onChange={() => updateQuestion(qi, 'correct_answer', option)}
                                disabled={!option.trim()}
                                className="accent-violet-600 w-4 h-4 shrink-0"
                              />
                              <input
                                value={option}
                                onChange={e => {
                                  const old = option;
                                  updateOption(qi, oi, e.target.value);
                                  if (q.correct_answer === old) {
                                    updateQuestion(qi, 'correct_answer', e.target.value);
                                  }
                                }}
                                placeholder={`Option ${oi + 1}`}
                                className={`${inputStyle} py-2 ${isCorrect ? '!border-emerald-400 !bg-emerald-50/60' : ''}`}
                              />
                            </div>
                          );
                        })}
                      </div>

                      <textarea
                        value={q.explanation}
                        onChange={e => updateQuestion(qi, 'explanation', e.target.value)}
                        placeholder="Explanation (optional)"
                        rows={2}
                        className={`${inputStyle} mt-3`}
                      />
                    </div>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={addQuestion}
                  className="w-full border border-dashed border-violet-200 hover:border-violet-400 hover:bg-violet-50 text-violet-600 rounded-2xl py-3 mt-3.5 flex justify-center items-center gap-2 text-xs font-medium transition-all sm:text-sm"
                >
                  <Plus size={16} /> Add question
                </button>

                <button
                  disabled={saving}
                  className={`${btnPrimary} qz-btn-shine w-full py-3 mt-3.5 flex items-center justify-center gap-2 text-sm`}
                >
                  {saving && <Loader2 size={15} className="animate-spin" />}
                  {saving ? 'Saving...' : editing ? 'Save changes' : 'Create quiz'}
                </button>
              </form>
            </div>
          )}
        </div>
      </div>
    </Shell>
  );
}
