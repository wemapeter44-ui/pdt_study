import { useEffect, useMemo, useState } from 'react';
import {
  Plus, Search, Layers, BookOpen, Trash2, Pencil,
  X, Loader2, ArrowLeft, ChevronLeft, ChevronRight,
  RotateCcw, Shuffle, GraduationCap
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import { useConfirm } from '../context/ConfirmContext';

const focusRing = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500';

export default function Flashcards() {
  const { user } = useAuth();
  const { confirm } = useConfirm();

  const [cards, setCards] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [topics, setTopics] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [search, setSearch] = useState('');
  const [filterSubject, setFilterSubject] = useState('all');

  const [showEditor, setShowEditor] = useState(false);
  const [editingCard, setEditingCard] = useState(null);
  const [question, setQuestion] = useState('');
  const [answer, setAnswer] = useState('');
  const [subjectId, setSubjectId] = useState('');
  const [topicId, setTopicId] = useState('');
  const [saving, setSaving] = useState(false);

  const [studyMode, setStudyMode] = useState(false);
  const [studyIndex, setStudyIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);

  useEffect(() => {
    if (user) loadData();
  }, [user]);

  async function loadData() {
    setLoading(true);
    setError('');

    const [cardResult, subjectResult, topicResult] = await Promise.all([
      supabase.from('study_flashcards')
        .select('*')
        .eq('user_id', user.id)
        .order('updated_at', { ascending: false }),
      supabase.from('subjects')
        .select('id, name')
        .eq('user_id', user.id)
        .order('name'),
      supabase.from('topics')
        .select('id, name, subject_id')
        .eq('user_id', user.id)
        .order('name')
    ]);

    if (cardResult.error) setError(cardResult.error.message);
    else setCards(cardResult.data || []);

    if (subjectResult.error) setError(subjectResult.error.message);
    else setSubjects(subjectResult.data || []);

    if (topicResult.error) setError(topicResult.error.message);
    else setTopics(topicResult.data || []);

    setLoading(false);
  }

  const filteredCards = useMemo(() => {
    return cards.filter((card) => {
      const term = search.toLowerCase();

      const matchesSearch =
        (card.question || '').toLowerCase().includes(term) ||
        (card.answer || '').toLowerCase().includes(term);

      const matchesSubject =
        filterSubject === 'all' ||
        (filterSubject === ''
          ? !card.subject_id
          : card.subject_id === filterSubject);

      return matchesSearch && matchesSubject;
    });
  }, [cards, search, filterSubject]);

  const availableTopics = topics.filter(
    (topic) => topic.subject_id === subjectId
  );

  function openNewCard() {
    setEditingCard(null);
    setQuestion('');
    setAnswer('');
    setSubjectId('');
    setTopicId('');
    setError('');
    setShowEditor(true);
  }

  function openEditCard(card) {
    setEditingCard(card);
    setQuestion(card.question);
    setAnswer(card.answer);
    setSubjectId(card.subject_id || '');
    setTopicId(card.topic_id || '');
    setError('');
    setShowEditor(true);
  }

  async function saveCard() {
    if (!question.trim() || !answer.trim()) {
      setError('Both the question and answer are required.');
      return;
    }

    setSaving(true);
    setError('');

    const payload = {
      user_id: user.id,
      question: question.trim(),
      answer: answer.trim(),
      subject_id: subjectId || null,
      topic_id: topicId || null,
      updated_at: new Date().toISOString()
    };

    const result = editingCard
      ? await supabase.from('study_flashcards')
          .update(payload)
          .eq('id', editingCard.id)
          .eq('user_id', user.id)
          .select()
          .single()
      : await supabase.from('study_flashcards')
          .insert(payload)
          .select()
          .single();

    if (result.error) {
      setError(result.error.message);
      setSaving(false);
      return;
    }

    setCards((previous) => {
      const remaining = previous.filter(
        (card) => card.id !== result.data.id
      );
      return [result.data, ...remaining];
    });

    setSaving(false);
    setShowEditor(false);
  }

  async function deleteCard(card) {
    const confirmed = await confirm({
      title: 'Delete flashcard?',
      message: 'Are you sure you want to delete this flashcard?',
      confirmText: 'Delete flashcard',
      cancelText: 'Keep flashcard',
      danger: true
    });
    if (!confirmed) return;

    const { error: deleteError } = await supabase
      .from('study_flashcards')
      .delete()
      .eq('id', card.id)
      .eq('user_id', user.id);

    if (deleteError) {
      setError(deleteError.message);
      return;
    }

    setCards((previous) =>
      previous.filter((item) => item.id !== card.id)
    );
  }

  function getSubjectName(id) {
    return subjects.find((item) => item.id === id)?.name || 'General';
  }

  function getTopicName(id) {
    return topics.find((item) => item.id === id)?.name || '';
  }

  function startStudy() {
    if (!filteredCards.length) return;
    setStudyIndex(0);
    setFlipped(false);
    setStudyMode(true);
  }

  function closeStudy() {
    setStudyMode(false);
    setFlipped(false);
  }

  function moveCard(direction) {
    setStudyIndex((index) =>
      (index + direction + filteredCards.length) % filteredCards.length
    );
    setFlipped(false);
  }

  function shuffleCards() {
    setCards((previous) => [...previous].sort(() => Math.random() - 0.5));
    setStudyIndex(0);
    setFlipped(false);
  }

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center text-slate-500">
        <Loader2 className="mr-2 animate-spin" size={20} />
        Loading flashcards...
      </div>
    );
  }

  const currentCard = filteredCards[studyIndex];

  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-4 pb-28 sm:px-6 lg:px-8">

      <div className="mb-5 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <div className="mb-1 flex items-center gap-2 text-violet-600">
            <Layers size={16} />
            <span className="text-[11px] font-semibold uppercase tracking-wider">
              Practice and revision
            </span>
          </div>
          <h1 className="text-xl font-bold text-slate-900 sm:text-2xl">
            Flashcards
          </h1>
          <p className="mt-0.5 text-xs text-slate-500 sm:text-sm">
            Test your memory and strengthen what you've learned.
          </p>
        </div>

        <div className="flex gap-2">
          <button
            onClick={startStudy}
            disabled={!filteredCards.length}
            className={`flex flex-1 items-center justify-center gap-2 rounded-full border border-violet-100 bg-white px-4 py-2.5 text-sm font-semibold text-violet-700 transition hover:bg-violet-50 disabled:opacity-40 sm:flex-none ${focusRing}`}
          >
            <GraduationCap size={17} />
            Study cards
          </button>

          <button
            onClick={openNewCard}
            className={`flex flex-1 items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#8B7CF6] to-[#5B4BD6] px-4 py-2.5 text-sm font-semibold text-white shadow-[0_12px_24px_-12px_rgba(91,75,214,0.8)] transition hover:-translate-y-0.5 sm:flex-none ${focusRing}`}
          >
            <Plus size={17} />
            Create card
          </button>
        </div>
      </div>

      {error && !showEditor && (
        <div className="mb-4 rounded-2xl bg-rose-100 p-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      <div className="mb-5 grid gap-2.5 sm:grid-cols-[1fr_200px]">
        <div className="flex items-center gap-3 rounded-2xl border border-violet-100 bg-white px-4 shadow-sm">
          <Search size={17} className="text-slate-400" />
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search questions and answers..."
            className="h-11 w-full bg-transparent text-sm text-slate-900 outline-none placeholder:text-slate-400"
          />
        </div>

        <select
          value={filterSubject}
          onChange={(event) => setFilterSubject(event.target.value)}
          className="h-11 rounded-2xl border border-violet-100 bg-white px-3 text-sm text-slate-700 outline-none focus:border-violet-500"
        >
          <option value="all">All subjects</option>
          <option value="">General cards</option>
          {subjects.map((subject) => (
            <option key={subject.id} value={subject.id}>
              {subject.name}
            </option>
          ))}
        </select>
      </div>

      <div className="mb-3 flex items-center justify-between">
        <p className="text-xs text-slate-500 sm:text-sm">
          {filteredCards.length} {filteredCards.length === 1 ? 'card' : 'cards'}
        </p>
      </div>

      {filteredCards.length === 0 ? (
        <div className="flex min-h-[260px] flex-col items-center justify-center rounded-3xl border border-dashed border-violet-200 bg-white/70 px-5 text-center">
          <div className="mb-3 rounded-2xl bg-violet-100 p-3 text-violet-600">
            <Layers size={26} />
          </div>
          <h2 className="text-base font-semibold text-slate-900 sm:text-lg">
            Your flashcards are empty
          </h2>
          <p className="mt-1.5 max-w-sm text-xs text-slate-500 sm:text-sm">
            Create question-and-answer cards to start practising.
          </p>
          <button
            onClick={openNewCard}
            className={`mt-4 flex items-center gap-2 text-sm font-semibold text-violet-600 hover:text-violet-800 ${focusRing}`}
          >
            <Plus size={16} />
            Create your first card
          </button>
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {filteredCards.map((card) => (
            <div
              key={card.id}
              className="flex min-h-[210px] flex-col rounded-3xl border border-white/70 bg-white p-4 shadow-[0_12px_32px_-16px_rgba(91,75,214,0.28)]"
            >
              <div className="mb-3 flex items-center justify-between">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-violet-600">
                  Question
                </span>
                <div className="flex gap-1">
                  <button
                    onClick={() => openEditCard(card)}
                    className={`rounded-lg p-2 text-slate-400 hover:bg-violet-50 hover:text-violet-600 ${focusRing}`}
                    aria-label="Edit card"
                  >
                    <Pencil size={15} />
                  </button>
                  <button
                    onClick={() => deleteCard(card)}
                    className={`rounded-lg p-2 text-slate-400 hover:bg-rose-50 hover:text-rose-500 ${focusRing}`}
                    aria-label="Delete card"
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              </div>

              <p className="flex-1 whitespace-pre-wrap text-sm font-medium leading-6 text-slate-900 sm:text-base">
                {card.question}
              </p>

              <div className="mt-3 border-t border-violet-100 pt-3">
                <p className="mb-2 line-clamp-2 text-xs leading-5 text-slate-500 sm:text-sm">
                  {card.answer}
                </p>
                <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
                  <BookOpen size={12} />
                  {getSubjectName(card.subject_id)}
                  {card.topic_id && ` · ${getTopicName(card.topic_id)}`}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {showEditor && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-0 backdrop-blur-sm sm:p-5">
          <div className="flex h-full w-full max-w-2xl flex-col overflow-hidden bg-white sm:h-auto sm:max-h-[90vh] sm:rounded-3xl sm:border sm:border-violet-100 sm:shadow-[0_24px_60px_-16px_rgba(91,75,214,0.35)]">
            <div className="flex h-14 shrink-0 items-center justify-between border-b border-violet-100 px-4 sm:px-6">
              <div className="flex items-center gap-3">
                <button
                  onClick={() => setShowEditor(false)}
                  className={`rounded-lg p-2 text-slate-500 hover:bg-violet-50 ${focusRing}`}
                  aria-label="Close editor"
                >
                  <ArrowLeft size={19} />
                </button>
                <h2 className="font-semibold text-slate-900">
                  {editingCard ? 'Edit flashcard' : 'Create flashcard'}
                </h2>
              </div>
              <button
                onClick={() => setShowEditor(false)}
                className={`rounded-lg p-2 text-slate-500 hover:bg-violet-50 ${focusRing}`}
                aria-label="Close"
              >
                <X size={18} />
              </button>
            </div>

            <div className="flex-1 space-y-4 overflow-y-auto p-4 sm:p-6">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-700 sm:text-sm">
                  Question
                </label>
                <textarea
                  value={question}
                  onChange={(event) => setQuestion(event.target.value)}
                  placeholder="Enter your question..."
                  rows={4}
                  className="w-full resize-y rounded-2xl border border-violet-100 bg-white p-3.5 text-sm leading-6 text-slate-900 outline-none placeholder:text-slate-400 focus:border-violet-500 focus:ring-4 focus:ring-violet-500/15"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-700 sm:text-sm">
                  Answer
                </label>
                <textarea
                  value={answer}
                  onChange={(event) => setAnswer(event.target.value)}
                  placeholder="Enter the answer..."
                  rows={5}
                  className="w-full resize-y rounded-2xl border border-violet-100 bg-white p-3.5 text-sm leading-6 text-slate-900 outline-none placeholder:text-slate-400 focus:border-violet-500 focus:ring-4 focus:ring-violet-500/15"
                />
              </div>

              <div className="grid gap-2.5 sm:grid-cols-2">
                <select
                  value={subjectId}
                  onChange={(event) => {
                    setSubjectId(event.target.value);
                    setTopicId('');
                  }}
                  className="h-11 rounded-2xl border border-violet-100 bg-white px-3 text-sm text-slate-700 outline-none focus:border-violet-500"
                >
                  <option value="">General — no subject</option>
                  {subjects.map((subject) => (
                    <option key={subject.id} value={subject.id}>
                      {subject.name}
                    </option>
                  ))}
                </select>

                <select
                  value={topicId}
                  onChange={(event) => setTopicId(event.target.value)}
                  disabled={!subjectId || availableTopics.length === 0}
                  className="h-11 rounded-2xl border border-violet-100 bg-white px-3 text-sm text-slate-700 outline-none disabled:opacity-50 focus:border-violet-500"
                >
                  <option value="">No specific topic</option>
                  {availableTopics.map((topic) => (
                    <option key={topic.id} value={topic.id}>
                      {topic.name}
                    </option>
                  ))}
                </select>
              </div>

              {error && (
                <p className="rounded-2xl bg-rose-100 p-3 text-sm text-rose-700">
                  {error}
                </p>
              )}
            </div>

            <div className="flex justify-end border-t border-violet-100 bg-violet-50/50 p-4 sm:px-6">
              <button
                onClick={saveCard}
                disabled={saving}
                className={`flex items-center gap-2 rounded-full bg-gradient-to-r from-[#8B7CF6] to-[#5B4BD6] px-5 py-2.5 text-sm font-semibold text-white shadow-[0_12px_24px_-12px_rgba(91,75,214,0.8)] transition hover:-translate-y-0.5 disabled:opacity-60 ${focusRing}`}
              >
                {saving && <Loader2 size={16} className="animate-spin" />}
                {saving ? 'Saving...' : 'Save flashcard'}
              </button>
            </div>
          </div>
        </div>
      )}

      {studyMode && currentCard && (
        <div className="fixed inset-0 z-[60] flex flex-col bg-gradient-to-b from-[#E9E4FF] via-[#F1EEFF] to-[#F6F5FF]">
          <header className="flex h-14 shrink-0 items-center justify-between border-b border-violet-100 bg-white/80 px-4 backdrop-blur-xl sm:px-8">
            <div className="flex items-center gap-3">
              <button
                onClick={closeStudy}
                className={`rounded-lg p-2 text-slate-500 hover:bg-violet-50 ${focusRing}`}
                aria-label="Exit study mode"
              >
                <ArrowLeft size={19} />
              </button>
              <div>
                <p className="text-sm font-semibold text-slate-900">Study mode</p>
                <p className="text-[11px] text-slate-500">
                  {getSubjectName(currentCard.subject_id)}
                </p>
              </div>
            </div>
            <span className="text-xs tabular-nums text-slate-500 sm:text-sm">
              {studyIndex + 1} / {filteredCards.length}
            </span>
          </header>

          <main className="flex flex-1 flex-col items-center justify-center overflow-y-auto p-4 sm:p-5">
            <div className="mb-3 flex w-full max-w-2xl items-center justify-between text-[10px] font-semibold uppercase tracking-wider text-slate-400 sm:text-xs">
              <span>{flipped ? 'Answer' : 'Question'}</span>
              <span>Tap card to flip</span>
            </div>

            <button
              onClick={() => setFlipped((value) => !value)}
              className={`flex min-h-[260px] w-full max-w-2xl flex-col items-center justify-center rounded-[2rem] border border-white/70 bg-white p-6 text-center shadow-[0_18px_40px_-18px_rgba(91,75,214,0.4)] transition hover:border-violet-300 sm:min-h-[340px] sm:p-10 ${focusRing}`}
            >
              <span className="mb-6 text-[11px] font-semibold uppercase tracking-widest text-violet-600">
                {flipped ? 'Answer' : 'Question'}
              </span>
              <span className="whitespace-pre-wrap text-lg font-semibold leading-relaxed text-slate-900 sm:text-xl">
                {flipped ? currentCard.answer : currentCard.question}
              </span>
              <span className="mt-8 flex items-center gap-2 text-xs text-slate-400 sm:text-sm">
                <RotateCcw size={14} />
                Tap to {flipped ? 'see question' : 'reveal answer'}
              </span>
            </button>

            <div className="mt-6 flex w-full max-w-2xl items-center justify-between gap-3">
              <button
                onClick={() => moveCard(-1)}
                disabled={filteredCards.length < 2}
                className={`flex items-center gap-1.5 rounded-full border border-violet-100 bg-white px-4 py-2.5 text-xs text-slate-700 hover:bg-violet-50 disabled:opacity-40 sm:text-sm ${focusRing}`}
              >
                <ChevronLeft size={17} />
                Previous
              </button>

              <button
                onClick={shuffleCards}
                className={`rounded-full border border-violet-100 bg-white p-2.5 text-violet-600 hover:bg-violet-50 ${focusRing}`}
                aria-label="Shuffle cards"
                title="Shuffle cards"
              >
                <Shuffle size={17} />
              </button>

              <button
                onClick={() => moveCard(1)}
                disabled={filteredCards.length < 2}
                className={`flex items-center gap-1.5 rounded-full bg-gradient-to-r from-[#8B7CF6] to-[#5B4BD6] px-4 py-2.5 text-xs font-semibold text-white shadow-[0_12px_24px_-12px_rgba(91,75,214,0.8)] hover:-translate-y-0.5 disabled:opacity-40 sm:text-sm ${focusRing}`}
              >
                Next
                <ChevronRight size={17} />
              </button>
            </div>
          </main>
        </div>
      )}
    </div>
  );
}
