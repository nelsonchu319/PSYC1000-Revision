import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { html } from '../html.js';
import { QuestionCard } from '../components/QuestionCard.js';
import { gradeMockExam, getTrapBadgeStyle } from '../utils/scoring.js';
import {
  Timer,
  Play,
  Flag,
  CheckCircle2,
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
  Award,
  BarChart3,
  Sparkles,
  Keyboard,
  Target,
  Save,
  Trash2,
  Eye,
} from 'lucide-react';

function shuffle(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function sampleQuestions(pool, count, mode, stats, masteredMap) {
  if (count <= 0 || pool.length === 0) return [];
  if (mode === 'random') {
    return shuffle(pool).slice(0, count);
  }
  const weak = [];
  const unseen = [];
  const rest = [];
  for (const q of pool) {
    const st = stats && stats[q.id];
    const isWeak = !!(st && (st.lastWrong || (st.everWrong && !(masteredMap && masteredMap[q.id]))));
    const isUnseen = !st || !st.attempts;
    if (isWeak) weak.push(q);
    else if (isUnseen) unseen.push(q);
    else rest.push(q);
  }
  if (mode === 'unseen_first') {
    return [...shuffle(unseen), ...shuffle(weak), ...shuffle(rest)].slice(0, count);
  }
  // 'smart': prioritize active weak/wrong questions, then unseen fresh questions, then remaining
  return [...shuffle(weak), ...shuffle(unseen), ...shuffle(rest)].slice(0, count);
}

function formatClock(totalSeconds) {
  const s = Math.max(0, totalSeconds);
  const mins = Math.floor(s / 60);
  const secs = s % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function MockExam({
  manifest,
  questionsByChapter,
  appState,
  onUpdateMockSetup,
  onUpdateMockDraft,
  onCompleteMock,
  onToggleBookmark,
}) {
  const readyChapters = useMemo(() => manifest.chapters.filter((c) => c.ready), [manifest]);
  const capstonePack = manifest.capstonePack || null;
  const hasCapstone = !!(
    capstonePack &&
    questionsByChapter[capstonePack.id] &&
    questionsByChapter[capstonePack.id].length > 0
  );

  const questionById = useMemo(() => {
    const map = {};
    for (const qs of Object.values(questionsByChapter)) {
      for (const q of qs) map[q.id] = q;
    }
    return map;
  }, [questionsByChapter]);

  // Persisted Setup preferences
  const mockSetup = appState.mockSetup || {};
  const selectedChapters = Array.isArray(mockSetup.selectedChapters)
    ? mockSetup.selectedChapters
    : readyChapters.map((c) => c.id);
  const targetPart1 = mockSetup.targetPart1 || 24;
  const targetPart2 = mockSetup.targetPart2 || 6;
  const durationMinutes = mockSetup.durationMinutes || 25;
  const samplingMode = mockSetup.samplingMode || 'smart';

  const setSelectedChapters = (valOrUpdater) => {
    if (!onUpdateMockSetup) return;
    onUpdateMockSetup((prev) => {
      const cur = Array.isArray(prev.selectedChapters)
        ? prev.selectedChapters
        : readyChapters.map((c) => c.id);
      const next = typeof valOrUpdater === 'function' ? valOrUpdater(cur) : valOrUpdater;
      return { ...prev, selectedChapters: next };
    });
  };
  const setTargetPart1 = (val) => onUpdateMockSetup && onUpdateMockSetup({ targetPart1: val });
  const setTargetPart2 = (val) => onUpdateMockSetup && onUpdateMockSetup({ targetPart2: val });
  const setDurationMinutes = (val) =>
    onUpdateMockSetup && onUpdateMockSetup({ durationMinutes: val });
  const setSamplingMode = (val) => onUpdateMockSetup && onUpdateMockSetup({ samplingMode: val });

  // Live exam state
  const [phase, setPhase] = useState('setup'); // 'setup' | 'running' | 'report'
  const [examQuestions, setExamQuestions] = useState([]);
  const [examChapters, setExamChapters] = useState([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answersMap, setAnswersMap] = useState({});
  const [noneMarkedMap, setNoneMarkedMap] = useState({});
  const [flaggedMap, setFlaggedMap] = useState({});
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [initialSeconds, setInitialSeconds] = useState(0);
  const [startedAt, setStartedAt] = useState(null);
  const [resumedBanner, setResumedBanner] = useState(false);
  const [report, setReport] = useState(null);
  const [reviewFilter, setReviewFilter] = useState('ALL'); // 'ALL' | 'WRONG' | 'FLAGGED'
  const [showSubmitConfirm, setShowSubmitConfirm] = useState(false);
  const [showAllHistory, setShowAllHistory] = useState(false);

  const hydratedDraftRef = useRef(false);

  // Latest live exam ref so timer/visibility/unmount flushes always save exact state
  const liveRef = useRef({
    phase: 'setup',
    examQuestions: [],
    examChapters: [],
    currentIndex: 0,
    answersMap: {},
    noneMarkedMap: {},
    flaggedMap: {},
    secondsLeft: 0,
    initialSeconds: 0,
    startedAt: null,
  });
  liveRef.current = {
    phase,
    examQuestions,
    examChapters,
    currentIndex,
    answersMap,
    noneMarkedMap,
    flaggedMap,
    secondsLeft,
    initialSeconds,
    startedAt,
  };

  const persistDraftNow = useCallback(
    (overrides = {}) => {
      if (!onUpdateMockDraft) return;
      const cur = { ...liveRef.current, ...overrides };
      if (!cur.examQuestions || cur.examQuestions.length === 0) return;
      onUpdateMockDraft({
        questionIds: cur.examQuestions.map((q) => q.id),
        chapters: cur.examChapters || [],
        currentIndex: Math.max(0, Math.min(cur.examQuestions.length - 1, cur.currentIndex || 0)),
        answersMap: cur.answersMap || {},
        noneMarkedMap: cur.noneMarkedMap || {},
        flaggedMap: cur.flaggedMap || {},
        secondsLeft: Math.max(1, cur.secondsLeft || 1),
        initialSeconds: Math.max(60, cur.initialSeconds || 1500),
        startedAt: cur.startedAt || new Date().toISOString(),
        savedAt: new Date().toISOString(),
      });
    },
    [onUpdateMockDraft]
  );

  // Auto-restore unfinished draft when MockExam mounts (after questions are loaded)
  useEffect(() => {
    if (hydratedDraftRef.current) return;
    if (phase !== 'setup') return;
    const draft = appState.mockDraft;
    if (!draft || !Array.isArray(draft.questionIds) || draft.questionIds.length === 0) {
      hydratedDraftRef.current = true;
      return;
    }
    const resolved = draft.questionIds.map((id) => questionById[id]).filter(Boolean);
    if (resolved.length === 0) return;

    hydratedDraftRef.current = true;
    const safeIdx = Math.max(0, Math.min(resolved.length - 1, draft.currentIndex || 0));
    setExamQuestions(resolved);
    setExamChapters(draft.chapters || []);
    setCurrentIndex(safeIdx);
    setAnswersMap(draft.answersMap || {});
    setNoneMarkedMap(draft.noneMarkedMap || {});
    setFlaggedMap(draft.flaggedMap || {});
    setSecondsLeft(Math.max(1, draft.secondsLeft || draft.initialSeconds || 1500));
    setInitialSeconds(Math.max(60, draft.initialSeconds || 1500));
    setStartedAt(draft.startedAt || new Date().toISOString());
    setReport(null);
    setShowSubmitConfirm(false);
    setResumedBanner(true);
    setPhase('running');
  }, [appState.mockDraft, questionById, phase]);

  // Flush exact timer & draft state when hiding tab, closing PWA, or navigating to another tab
  useEffect(() => {
    const flushIfRunning = () => {
      if (liveRef.current.phase === 'running' && liveRef.current.examQuestions.length > 0) {
        persistDraftNow();
      }
    };
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') flushIfRunning();
    };
    window.addEventListener('pagehide', flushIfRunning);
    window.addEventListener('beforeunload', flushIfRunning);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('pagehide', flushIfRunning);
      window.removeEventListener('beforeunload', flushIfRunning);
      document.removeEventListener('visibilitychange', onVisibility);
      flushIfRunning();
    };
  }, [persistDraftNow]);

  const availablePool = useMemo(() => {
    const qs = selectedChapters.flatMap((cid) => questionsByChapter[cid] || []);
    let unseen = 0;
    let weak = 0;
    for (const q of qs) {
      const st = appState.questionStats && appState.questionStats[q.id];
      if (!st || !st.attempts) unseen += 1;
      else if (st.lastWrong || (st.everWrong && !(appState.masteredMistakes && appState.masteredMistakes[q.id]))) {
        weak += 1;
      }
    }
    return {
      part1: qs.filter((q) => q.part === 'I'),
      part2: qs.filter((q) => q.part === 'II'),
      unseen,
      weak,
    };
  }, [selectedChapters, questionsByChapter, appState.questionStats, appState.masteredMistakes]);

  const actualPart1Count = Math.min(targetPart1, availablePool.part1.length);
  const actualPart2Count = Math.min(targetPart2, availablePool.part2.length);

  const finishExam = useCallback(() => {
    const cur = liveRef.current;
    liveRef.current.phase = 'report';
    const graded = gradeMockExam(cur.examQuestions, cur.answersMap);
    const elapsedSec = Math.max(1, cur.initialSeconds - cur.secondsLeft);
    setReport({ ...graded, elapsedSec, fromHistoryDate: null });
    setReviewFilter('ALL');
    setPhase('report');
    setShowSubmitConfirm(false);
    setResumedBanner(false);
    onCompleteMock(
      cur.examQuestions,
      cur.answersMap,
      graded,
      elapsedSec,
      cur.examChapters.length > 0 ? cur.examChapters : selectedChapters,
      cur.flaggedMap
    );
  }, [onCompleteMock, selectedChapters]);

  // Countdown Timer (also persists secondsLeft every 5s so even abrupt crashes lose at most 5s)
  useEffect(() => {
    if (phase !== 'running') return;
    if (secondsLeft <= 0) {
      finishExam();
      return;
    }
    const timer = setInterval(() => {
      setSecondsLeft((prev) => {
        const next = prev - 1;
        if (next > 0 && next % 5 === 0) {
          persistDraftNow({ secondsLeft: next });
        }
        return next;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [phase, secondsLeft, finishExam, persistDraftNow]);

  const updateCurrentIndex = useCallback(
    (idxOrUpdater) => {
      setCurrentIndex((prev) => {
        const next = typeof idxOrUpdater === 'function' ? idxOrUpdater(prev) : idxOrUpdater;
        const clamped = Math.max(0, Math.min(Math.max(0, liveRef.current.examQuestions.length - 1), next));
        persistDraftNow({ currentIndex: clamped });
        return clamped;
      });
    },
    [persistDraftNow]
  );

  const updateAnswerForQuestion = useCallback(
    (qId, nextSel) => {
      setAnswersMap((prev) => {
        const nextMap = { ...prev, [qId]: nextSel };
        persistDraftNow({ answersMap: nextMap });
        return nextMap;
      });
    },
    [persistDraftNow]
  );

  const updateNoneMarkedForQuestion = useCallback(
    (qId, val) => {
      setNoneMarkedMap((prev) => {
        const nextNone = { ...prev, [qId]: val };
        if (val) {
          setAnswersMap((aPrev) => {
            const nextAns = { ...aPrev, [qId]: [] };
            persistDraftNow({ noneMarkedMap: nextNone, answersMap: nextAns });
            return nextAns;
          });
        } else {
          persistDraftNow({ noneMarkedMap: nextNone });
        }
        return nextNone;
      });
    },
    [persistDraftNow]
  );

  const toggleFlagForQuestion = useCallback(
    (qId) => {
      setFlaggedMap((prev) => {
        const nextFlags = { ...prev, [qId]: !prev[qId] };
        persistDraftNow({ flaggedMap: nextFlags });
        return nextFlags;
      });
    },
    [persistDraftNow]
  );

  // Keyboard shortcuts during live running exam
  useEffect(() => {
    if (phase !== 'running' || showSubmitConfirm) return;
    const onKeyDown = (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (document.querySelector('[data-modal-open="true"]')) return;
      const tag = (e.target && e.target.tagName) || '';
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      const q = examQuestions[currentIndex];
      if (!q) return;

      const key = e.key.toLowerCase();
      if (key === 'arrowleft') {
        e.preventDefault();
        updateCurrentIndex((i) => Math.max(0, i - 1));
        return;
      }
      if (key === 'arrowright' || key === 'enter') {
        e.preventDefault();
        if (currentIndex < examQuestions.length - 1) {
          updateCurrentIndex((i) => i + 1);
        } else if (key === 'enter') {
          setShowSubmitConfirm(true);
        }
        return;
      }
      if (key === 'f') {
        e.preventDefault();
        toggleFlagForQuestion(q.id);
        return;
      }
      if ((key === 'n' || key === '0') && q.part === 'II') {
        e.preventDefault();
        const nextVal = !liveRef.current.noneMarkedMap[q.id];
        updateNoneMarkedForQuestion(q.id, nextVal);
        return;
      }

      const keyToIdx = { a: 0, '1': 0, b: 1, '2': 1, c: 2, '3': 2, d: 3, '4': 3, e: 4, '5': 4 };
      if (key in keyToIdx) {
        const opt = (q.options || [])[keyToIdx[key]];
        if (!opt) return;
        e.preventDefault();
        if (q.part === 'I') {
          updateAnswerForQuestion(q.id, [opt.id]);
        } else {
          setNoneMarkedMap((prev) => ({ ...prev, [q.id]: false }));
          const cur = liveRef.current.answersMap[q.id] || [];
          const exists = cur.includes(opt.id);
          const nextSel = exists ? cur.filter((x) => x !== opt.id) : [...cur, opt.id];
          const nextAnswers = { ...liveRef.current.answersMap, [q.id]: nextSel };
          const nextNone = { ...liveRef.current.noneMarkedMap, [q.id]: false };
          setAnswersMap(nextAnswers);
          persistDraftNow({ answersMap: nextAnswers, noneMarkedMap: nextNone });
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    phase,
    showSubmitConfirm,
    examQuestions,
    currentIndex,
    updateCurrentIndex,
    toggleFlagForQuestion,
    updateNoneMarkedForQuestion,
    updateAnswerForQuestion,
    persistDraftNow,
  ]);

  const startExam = () => {
    const p1 = sampleQuestions(
      availablePool.part1,
      actualPart1Count,
      samplingMode,
      appState.questionStats,
      appState.masteredMistakes
    );
    const p2 = sampleQuestions(
      availablePool.part2,
      actualPart2Count,
      samplingMode,
      appState.questionStats,
      appState.masteredMistakes
    );
    const combined = [...p1, ...p2];
    if (combined.length === 0) return;

    const secs = durationMinutes * 60;
    const nowIso = new Date().toISOString();
    const chCopy = [...selectedChapters];

    setExamQuestions(combined);
    setExamChapters(chCopy);
    setCurrentIndex(0);
    setAnswersMap({});
    setNoneMarkedMap({});
    setFlaggedMap({});
    setSecondsLeft(secs);
    setInitialSeconds(secs);
    setStartedAt(nowIso);
    setReport(null);
    setResumedBanner(false);
    setShowSubmitConfirm(false);
    setPhase('running');

    if (onUpdateMockDraft) {
      onUpdateMockDraft({
        questionIds: combined.map((q) => q.id),
        chapters: chCopy,
        currentIndex: 0,
        answersMap: {},
        noneMarkedMap: {},
        flaggedMap: {},
        secondsLeft: secs,
        initialSeconds: secs,
        startedAt: nowIso,
        savedAt: nowIso,
      });
    }
  };

  const abandonDraft = () => {
    if (!window.confirm('確定要放棄這場未完成的模擬考草稿並回到設定頁嗎？')) return;
    liveRef.current.phase = 'setup';
    if (onUpdateMockDraft) onUpdateMockDraft(null);
    setExamQuestions([]);
    setAnswersMap({});
    setNoneMarkedMap({});
    setFlaggedMap({});
    setResumedBanner(false);
    setPhase('setup');
  };

  const openHistoryReport = (historyItem) => {
    if (!historyItem || !Array.isArray(historyItem.questionIds)) return;
    const resolved = historyItem.questionIds.map((id) => questionById[id]).filter(Boolean);
    if (resolved.length === 0) return;
    const ans = historyItem.answersMap || {};
    const flags = historyItem.flaggedMap || {};
    const graded = gradeMockExam(resolved, ans);
    setExamQuestions(resolved);
    setExamChapters(historyItem.chapters || []);
    setAnswersMap(ans);
    setFlaggedMap(flags);
    setReviewFilter('ALL');
    setReport({
      ...graded,
      elapsedSec: historyItem.durationSec || 0,
      fromHistoryDate: historyItem.date,
    });
    setPhase('report');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const isQuestionAnswered = (q) => {
    const sel = answersMap[q.id] || [];
    if (q.part === 'I') return sel.length > 0;
    return sel.length > 0 || !!noneMarkedMap[q.id];
  };

  const toggleChapter = (cid) => {
    setSelectedChapters((prev) =>
      prev.includes(cid) ? prev.filter((x) => x !== cid) : [...prev, cid]
    );
  };

  // ==================== PHASE 1: SETUP ====================
  if (phase === 'setup') {
    const visibleHistory = showAllHistory
      ? appState.mockHistory
      : appState.mockHistory.slice(0, 8);

    return html`
      <div className="space-y-6">
        <div className="bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-sm space-y-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h1 className="text-xl font-extrabold text-slate-900 dark:text-slate-100">
                Timed Mock Exam（模擬 Final 考場）
              </h1>
              <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                依據真實試卷比例自動抽題：<strong>Part I 佔 60%（最多 24 題）</strong>＋
                <strong>Part II 佔 40%（4–6 題）</strong>，附倒數計時、自動草稿存檔與考後逐題覆盤報告。
              </p>
            </div>
            <div className="px-3.5 py-2 rounded-xl bg-indigo-50 dark:bg-indigo-950/50 border border-indigo-200 dark:border-indigo-800/60 text-xs text-indigo-900 dark:text-indigo-200">
              目前題庫可用：Part I <strong>${availablePool.part1.length}</strong> 題 · Part II <strong>${availablePool.part2.length}</strong> 題
            </div>
          </div>

          <!-- Chapter Selection -->
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                1. 選擇考試章節範圍
              </label>
              <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-semibold">
                <button
                  type="button"
                  onClick=${() => setSelectedChapters(readyChapters.filter((c) => !c.inMidterm).map((c) => c.id))}
                  className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-indigo-100 dark:hover:bg-indigo-950/60 text-slate-700 dark:text-slate-300 transition"
                >
                  Post-Midterm (10章)
                </button>
                <button
                  type="button"
                  onClick=${() => setSelectedChapters(readyChapters.map((c) => c.id))}
                  className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-indigo-100 dark:hover:bg-indigo-950/60 text-slate-700 dark:text-slate-300 transition"
                >
                  全 16 章
                </button>
                ${hasCapstone &&
                html`
                  <button
                    type="button"
                    onClick=${() =>
                      setSelectedChapters([...readyChapters.map((c) => c.id), capstonePack.id])
                    }
                    className="px-2.5 py-1 rounded-lg bg-violet-100 dark:bg-violet-950/60 text-violet-800 dark:text-violet-300 hover:opacity-90 transition"
                  >
                    全 16 章＋跨章大魔王
                  </button>
                  <button
                    type="button"
                    onClick=${() => {
                      setSelectedChapters([capstonePack.id]);
                      setTargetPart1(16);
                      setTargetPart2(6);
                    }}
                    className="px-2.5 py-1 rounded-lg bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white hover:opacity-95 transition"
                  >
                    純跨章大魔王實戰
                  </button>
                `}
                <button
                  type="button"
                  onClick=${() => setSelectedChapters([])}
                  className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-rose-100 dark:hover:bg-rose-950/50 text-slate-500 dark:text-slate-400 transition"
                >
                  清空
                </button>
              </div>
            </div>

            ${hasCapstone &&
            html`
              <button
                type="button"
                onClick=${() => toggleChapter(capstonePack.id)}
                className=${`w-full p-3.5 rounded-xl border text-left transition flex flex-wrap items-center justify-between gap-3 ${
                  selectedChapters.includes(capstonePack.id)
                    ? 'bg-gradient-to-r from-violet-50 via-fuchsia-50/70 to-indigo-50 dark:from-violet-950/50 dark:via-fuchsia-950/30 dark:to-indigo-950/40 border-violet-500 ring-1 ring-violet-500/40'
                    : 'bg-slate-50/70 dark:bg-slate-950/50 border-slate-200 dark:border-slate-800 hover:border-violet-400'
                }`}
              >
                <div className="space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-violet-600 text-white text-[11px] font-bold">
                      <${Sparkles} className="w-3 h-3" />
                      跨章節綜合大魔王
                    </span>
                    <span className="font-bold text-sm text-slate-900 dark:text-slate-100">
                      ${capstonePack.titleEn}（${capstonePack.titleZh}）
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    ${capstonePack.descriptionZh}
                  </p>
                </div>
                <span className="font-mono text-xs font-bold px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 border border-violet-200 dark:border-violet-800 text-violet-700 dark:text-violet-300 shrink-0">
                  ${capstonePack.questionCounts.part1}P1 + ${capstonePack.questionCounts.part2}P2
                </span>
              </button>
            `}

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              ${manifest.chapters.map((ch) => {
                const checked = selectedChapters.includes(ch.id);
                return html`
                  <button
                    key=${ch.id}
                    type="button"
                    disabled=${!ch.ready}
                    onClick=${() => ch.ready && toggleChapter(ch.id)}
                    className=${`p-3 rounded-xl border text-left transition ${
                      !ch.ready
                        ? 'opacity-45 cursor-not-allowed bg-slate-50 dark:bg-slate-950/30 border-slate-200 dark:border-slate-800'
                        : checked
                        ? 'bg-indigo-50/80 dark:bg-indigo-950/40 border-indigo-500 ring-1 ring-indigo-500/40'
                        : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-indigo-400'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs font-bold">Ch.${String(ch.number).padStart(2, '0')}</span>
                      <span className="text-[11px] text-slate-500">
                        ${ch.ready ? `${ch.questionCounts.part1}P1 + ${ch.questionCounts.part2}P2` : '待生成題庫'}
                      </span>
                    </div>
                    <div className="text-sm font-semibold mt-1 truncate">${ch.titleEn}</div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">${ch.titleZh}</div>
                  </button>
                `;
              })}
            </div>
          </div>

          <!-- Smart Sampling Strategy Selector -->
          <div className="space-y-2.5 pt-1">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                <${Target} className="w-3.5 h-3.5 text-indigo-500" />
                2. 抽題策略（Smart Sampling）
              </label>
              <span className="text-xs font-mono text-slate-500 dark:text-slate-400">
                已選範圍內：弱項錯題 <strong className="text-rose-600 dark:text-rose-400">${availablePool.weak}</strong> 題 · 未做新題 <strong className="text-indigo-600 dark:text-indigo-400">${availablePool.unseen}</strong> 題
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              ${[
                {
                  id: 'smart',
                  title: '弱項錯題＋未做新題優先（推薦）',
                  desc: '先抽待清錯題與答錯題，再補沒做過的新題，效率最高',
                },
                {
                  id: 'unseen_first',
                  title: '純未做新題優先',
                  desc: '優先抽出從未練習過的全新題目，避免重複做到熟題',
                },
                {
                  id: 'random',
                  title: '完全隨機抽題',
                  desc: '在所選章節題庫內均勻隨機抽選，模擬真實盲抽',
                },
              ].map(
                (m) => html`
                  <button
                    key=${m.id}
                    type="button"
                    onClick=${() => setSamplingMode(m.id)}
                    className=${`p-3 rounded-xl border text-left transition ${
                      samplingMode === m.id
                        ? 'bg-indigo-600 text-white border-indigo-600 shadow-sm'
                        : 'bg-slate-50/70 dark:bg-slate-950/60 text-slate-800 dark:text-slate-200 border-slate-200 dark:border-slate-800 hover:border-indigo-400'
                    }`}
                  >
                    <div className="text-xs font-bold">${m.title}</div>
                    <div className=${`text-[11px] mt-0.5 leading-snug ${samplingMode === m.id ? 'text-indigo-100' : 'text-slate-500 dark:text-slate-400'}`}>
                      ${m.desc}
                    </div>
                  </button>
                `
              )}
            </div>
          </div>

          <!-- Configuration -->
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 space-y-2">
              <label className="text-xs font-bold text-slate-600 dark:text-slate-300">
                Part I 單選題數（佔 60%）
              </label>
              <select
                value=${targetPart1}
                onChange=${(e) => setTargetPart1(Number(e.target.value))}
                className="w-full rounded-lg bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 px-3 py-2 text-sm font-mono"
              >
                <option value=${24}>24 題（正式 Final 規格）</option>
                <option value=${16}>16 題（中量模擬）</option>
                <option value=${8}>8 題（單章速測）</option>
              </select>
              <p className="text-[11px] text-slate-500">
                實際將抽出 <strong>${actualPart1Count}</strong> 題（依已選章節題庫上限）
              </p>
            </div>

            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 space-y-2">
              <label className="text-xs font-bold text-slate-600 dark:text-slate-300">
                Part II 多選題數（佔 40%）
              </label>
              <select
                value=${targetPart2}
                onChange=${(e) => setTargetPart2(Number(e.target.value))}
                className="w-full rounded-lg bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 px-3 py-2 text-sm font-mono"
              >
                <option value=${6}>6 題（Midterm 實測規格）</option>
                <option value=${5}>5 題</option>
                <option value=${4}>4 題（單章速測）</option>
              </select>
              <p className="text-[11px] text-slate-500">
                實際將抽出 <strong>${actualPart2Count}</strong> 題（含「全不選」戒心題）
              </p>
            </div>

            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 space-y-2">
              <label className="text-xs font-bold text-slate-600 dark:text-slate-300">
                考場倒數計時（分鐘）
              </label>
              <select
                value=${durationMinutes}
                onChange=${(e) => setDurationMinutes(Number(e.target.value))}
                className="w-full rounded-lg bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 px-3 py-2 text-sm font-mono"
              >
                <option value=${15}>15 分鐘（12 題快速模擬）</option>
                <option value=${25}>25 分鐘（標準單章模擬）</option>
                <option value=${60}>60 分鐘（正式 Midterm 時間）</option>
                <option value=${90}>90 分鐘（正式 Final 時間）</option>
              </select>
              <p className="text-[11px] text-slate-500">中途關閉網頁會自動保存草稿與剩餘時間</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 pt-2 border-t border-slate-200 dark:border-slate-800">
            <div className="text-xs text-slate-500 dark:text-slate-400">
              本次模擬卷總題數：
              <strong className="text-slate-900 dark:text-slate-100 font-mono text-sm mx-1">
                ${actualPart1Count + actualPart2Count} 題
              </strong>
              （Part I ${actualPart1Count} 題 [60%] ＋ Part II ${actualPart2Count} 題 [40%]）
            </div>
            <button
              type="button"
              disabled=${actualPart1Count + actualPart2Count === 0}
              onClick=${startExam}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 text-white font-bold text-sm shadow-sm transition"
            >
              <${Play} className="w-4 h-4 fill-current" />
              開始計時模擬考
            </button>
          </div>
        </div>

        <!-- Past Mock History -->
        ${appState.mockHistory.length > 0 &&
        html`
          <div className="bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-bold text-sm flex items-center gap-2">
                <${BarChart3} className="w-4 h-4 text-indigo-500" />
                歷史模擬考紀錄（共 ${appState.mockHistory.length} 次）
              </h2>
              ${appState.mockHistory.length > 8 &&
              html`<button
                type="button"
                onClick=${() => setShowAllHistory((v) => !v)}
                className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline"
              >
                ${showAllHistory ? '收合' : `顯示全部 ${appState.mockHistory.length} 筆`}
              </button>`}
            </div>
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              ${visibleHistory.map((h) => {
                const canReview = Array.isArray(h.questionIds) && h.questionIds.length > 0;
                return html`
                  <div key=${h.id} className="py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div>
                      <span className="font-mono text-slate-500">${new Date(h.date).toLocaleString()}</span>
                      <span className="mx-2 text-slate-300 dark:text-slate-700">|</span>
                      <span className="font-semibold">${h.chapters.map((c) => c.toUpperCase()).join(', ')}</span>
                    </div>
                    <div className="flex flex-wrap items-center gap-2.5 font-mono">
                      <span>Part I: <strong>${h.part1Correct}/${h.part1Total}</strong></span>
                      <span>Part II 全對: <strong>${h.part2StrictCorrect}/${h.part2Total}</strong></span>
                      <span className="px-2 py-0.5 rounded bg-indigo-100 dark:bg-indigo-950/70 text-indigo-800 dark:text-indigo-300 font-bold">
                        加權 ${h.weightedStrict}% (逐項 ${h.weightedPerOption}%)
                      </span>
                      ${canReview &&
                      html`<button
                        type="button"
                        onClick=${() => openHistoryReport(h)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-indigo-100 dark:hover:bg-indigo-950/70 text-indigo-700 dark:text-indigo-300 font-sans font-semibold transition"
                      >
                        <${Eye} className="w-3.5 h-3.5" />
                        覆盤報告
                      </button>`}
                    </div>
                  </div>
                `;
              })}
            </div>
          </div>
        `}
      </div>
    `;
  }

  // ==================== PHASE 2: RUNNING ====================
  if (phase === 'running') {
    const currentQ = examQuestions[currentIndex];
    const answeredCount = examQuestions.filter(isQuestionAnswered).length;
    const flaggedCount = Object.values(flaggedMap).filter(Boolean).length;
    const isLowTime = secondsLeft <= 120;

    return html`
      <div className="space-y-5">
        <!-- Auto-saved / Resumed Draft Strip -->
        <div className="px-4 py-2.5 rounded-xl bg-emerald-50/80 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/70 flex flex-wrap items-center justify-between gap-2 text-xs text-emerald-900 dark:text-emerald-200">
          <span className="inline-flex items-center gap-1.5 font-medium">
            <${Save} className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
            ${resumedBanner
              ? '已自動恢復上次未完成的模擬考草稿（已選答案、標記與剩餘時間均已保留）。'
              : '模擬考草稿即時自動存檔中：即使關閉網頁或切換分頁，重開後仍可接續作答。'}
          </span>
          <button
            type="button"
            onClick=${abandonDraft}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-rose-700 dark:text-rose-300 hover:bg-rose-100 dark:hover:bg-rose-950/60 font-semibold transition"
          >
            <${Trash2} className="w-3.5 h-3.5" />
            放棄草稿
          </button>
        </div>

        <!-- Sticky Exam Bar -->
        <div className="sticky top-16 z-20 bg-white/95 dark:bg-slate-900/95 backdrop-blur border border-slate-200 dark:border-slate-800 rounded-2xl px-5 py-3.5 shadow-md flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-4">
            <div
              className=${`inline-flex items-center gap-2 font-mono text-lg font-extrabold px-3.5 py-1.5 rounded-xl border ${
                isLowTime
                  ? 'bg-rose-100 text-rose-700 border-rose-300 dark:bg-rose-950/70 dark:text-rose-300 dark:border-rose-800 animate-pulse'
                  : 'bg-slate-100 text-slate-900 border-slate-200 dark:bg-slate-800 dark:text-slate-100 dark:border-slate-700'
              }`}
            >
              <${Timer} className="w-5 h-5" />
              ${formatClock(secondsLeft)}
            </div>
            <div className="text-xs sm:text-sm text-slate-600 dark:text-slate-300">
              已作答 <strong className="font-mono">${answeredCount}/${examQuestions.length}</strong>
              <span className="mx-2 text-slate-300 dark:text-slate-700">·</span>
              已標記 <strong className="font-mono text-amber-600 dark:text-amber-400">${flaggedCount}</strong>
            </div>
          </div>

          <button
            type="button"
            onClick=${() => setShowSubmitConfirm(true)}
            className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs sm:text-sm font-bold shadow-sm transition"
          >
            立即交卷並生成診斷報告
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-4 gap-5">
          <!-- Left: Question Navigator -->
          <div className="lg:col-span-1 order-2 lg:order-1">
            <div className="bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 space-y-3 sticky top-36">
              <div className="text-xs font-bold uppercase tracking-wider text-slate-500">
                答題導覽面板
              </div>
              <div className="grid grid-cols-5 sm:grid-cols-6 lg:grid-cols-4 gap-2">
                ${examQuestions.map((q, idx) => {
                  const answered = isQuestionAnswered(q);
                  const flagged = !!flaggedMap[q.id];
                  const active = idx === currentIndex;
                  return html`
                    <button
                      key=${q.id}
                      type="button"
                      onClick=${() => updateCurrentIndex(idx)}
                      className=${`relative h-10 rounded-xl font-mono text-xs font-bold border transition ${
                        active
                          ? 'ring-2 ring-indigo-500 border-indigo-500 bg-indigo-600 text-white'
                          : answered
                          ? 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-300 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300'
                          : 'bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      ${idx + 1}
                      <span className="block text-[9px] font-sans opacity-75">
                        ${q.part === 'II' ? 'P2' : 'P1'}
                      </span>
                      ${flagged &&
                      html`<span className="absolute -top-1 -right-1 w-3 h-3 rounded-full bg-amber-500 border-2 border-white dark:border-slate-900"></span>`}
                    </button>
                  `;
                })}
              </div>

              <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-1 text-[11px] text-slate-500">
                <div className="flex items-center gap-2">
                  <span className="w-3 h-3 rounded bg-emerald-200 dark:bg-emerald-900 inline-block"></span>
                  已作答（含確認全不選）
                </div>
                <div className="flex items-center gap-2">
                  <span className="w-3 h-3 rounded-full bg-amber-500 inline-block"></span>
                  已標記（Flag 待回頭檢查）
                </div>
              </div>
            </div>
          </div>

          <!-- Right: Active Question -->
          <div className="lg:col-span-3 order-1 lg:order-2 space-y-4">
            <${QuestionCard}
              question=${currentQ}
              indexLabel=${`第 ${currentIndex + 1} / ${examQuestions.length} 題`}
              mode="mock"
              selected=${answersMap[currentQ.id] || []}
              noneSelectedMarked=${!!noneMarkedMap[currentQ.id]}
              isFlagged=${!!flaggedMap[currentQ.id]}
              isBookmarked=${!!appState.bookmarks[currentQ.id]}
              trapMeta=${manifest.trapTypes}
              onSelectChange=${(nextSel) => updateAnswerForQuestion(currentQ.id, nextSel)}
              onToggleNoneSelected=${(val) => updateNoneMarkedForQuestion(currentQ.id, val)}
              onToggleFlag=${() => toggleFlagForQuestion(currentQ.id)}
              onToggleBookmark=${() => onToggleBookmark(currentQ.id)}
            />

            <div className="flex items-center justify-between">
              <button
                type="button"
                disabled=${currentIndex === 0}
                onClick=${() => updateCurrentIndex((i) => Math.max(0, i - 1))}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 text-sm font-semibold disabled:opacity-40 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
              >
                <${ChevronLeft} className="w-4 h-4" />
                上一題
              </button>

              ${currentIndex < examQuestions.length - 1
                ? html`
                    <button
                      type="button"
                      onClick=${() => updateCurrentIndex((i) => i + 1)}
                      className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-semibold transition"
                    >
                      下一題
                      <${ChevronRight} className="w-4 h-4" />
                    </button>
                  `
                : html`
                    <button
                      type="button"
                      onClick=${() => setShowSubmitConfirm(true)}
                      className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-bold transition"
                    >
                      完成並交卷
                    </button>
                  `}
            </div>

            <!-- Keyboard Shortcuts Hint Bar -->
            <div className="px-4 py-2.5 rounded-xl bg-slate-100/80 dark:bg-slate-900/80 border border-slate-200/80 dark:border-slate-800 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11px] text-slate-500 dark:text-slate-400">
              <span className="inline-flex items-center gap-1.5 font-bold text-slate-700 dark:text-slate-300">
                <${Keyboard} className="w-3.5 h-3.5 text-indigo-500" />
                鍵盤快捷鍵：
              </span>
              <span><kbd className="px-1.5 py-0.5 rounded bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono">A–E</kbd> / <kbd className="px-1.5 py-0.5 rounded bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono">1–5</kbd> 選選項</span>
              <span><kbd className="px-1.5 py-0.5 rounded bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono">N</kbd> / <kbd className="px-1.5 py-0.5 rounded bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono">0</kbd> Part II 確認全不選</span>
              <span><kbd className="px-1.5 py-0.5 rounded bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono">F</kbd> 標記檢查</span>
              <span><kbd className="px-1.5 py-0.5 rounded bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono">←</kbd> <kbd className="px-1.5 py-0.5 rounded bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono">→</kbd> / <kbd className="px-1.5 py-0.5 rounded bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono">Enter</kbd> 換題</span>
            </div>
          </div>
        </div>

        <!-- Submit Confirm Modal -->
        ${showSubmitConfirm &&
        html`
          <div data-modal-open="true" className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-md w-full p-6 space-y-4 shadow-2xl">
              <h3 className="text-lg font-bold">確定要現在交卷嗎？</h3>
              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                你目前已完成 <strong>${answeredCount} / ${examQuestions.length}</strong> 題
                ${flaggedCount > 0 ? `，其中有 ${flaggedCount} 題已標記（Flag）` : ''}。
                交卷後將立即計算加權成績（Part I 60% ＋ Part II 40%），並將所有答錯題目自動收入錯題本。
              </p>
              <div className="flex justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick=${() => setShowSubmitConfirm(false)}
                  className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-sm font-medium"
                >
                  繼續檢查
                </button>
                <button
                  type="button"
                  onClick=${finishExam}
                  className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-bold"
                >
                  確認交卷
                </button>
              </div>
            </div>
          </div>
        `}
      </div>
    `;
  }

  // ==================== PHASE 3: DIAGNOSTIC REPORT ====================
  const sortedTraps = Object.entries(report.trapHits).sort((a, b) => b[1] - a[1]);
  const filteredReview = report.detailed.filter((item) => {
    if (reviewFilter === 'WRONG') return !item.result.isStrictCorrect;
    if (reviewFilter === 'FLAGGED') return !!flaggedMap[item.question.id];
    return true;
  });

  return html`
    <div className="space-y-6">
      <!-- Report Hero -->
      <div className="bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-sm space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-indigo-100 dark:bg-indigo-950/70 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
              <${Award} className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-xl font-extrabold">
                ${report.fromHistoryDate ? '歷史模擬考覆盤報告' : '模擬考錯題診斷報告'}
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                ${report.fromHistoryDate
                  ? `考場紀錄時間：${new Date(report.fromHistoryDate).toLocaleString()} · `
                  : ''}
                耗時 ${formatClock(report.elapsedSec)} · 所有答錯題目已自動加入「錯題本與陷阱庫」
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick=${() => setPhase('setup')}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-semibold transition"
          >
            <${RotateCcw} className="w-4 h-4" />
            返回模擬考設定與歷史紀錄
          </button>
        </div>

        <!-- Score Cards -->
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
          <div className="p-4 rounded-xl bg-indigo-50/80 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-800/60">
            <div className="text-xs text-indigo-700 dark:text-indigo-300 font-semibold">
              加權總分（全對制）
            </div>
            <div className="text-3xl font-extrabold font-mono text-indigo-900 dark:text-indigo-100 mt-1">
              ${report.weightedStrict}%
            </div>
            <div className="text-[11px] text-indigo-700/80 dark:text-indigo-300/80 mt-0.5">
              Part I 60% ＋ Part II 40%
            </div>
          </div>

          <div className="p-4 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/60">
            <div className="text-xs text-emerald-700 dark:text-emerald-300 font-semibold">
              加權總分（逐項計分參考）
            </div>
            <div className="text-3xl font-extrabold font-mono text-emerald-900 dark:text-emerald-100 mt-1">
              ${report.weightedPerOption}%
            </div>
            <div className="text-[11px] text-emerald-700/80 dark:text-emerald-300/80 mt-0.5">
              反映 Part II 真實掌握度
            </div>
          </div>

          <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800">
            <div className="text-xs text-slate-500 font-semibold">Part I 單選成績</div>
            <div className="text-2xl font-extrabold font-mono mt-1">
              ${report.part1Correct} / ${report.part1Total}
            </div>
            <div className="text-xs text-slate-500">${report.part1Pct}% 正確率</div>
          </div>

          <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800">
            <div className="text-xs text-slate-500 font-semibold">Part II 多選成績</div>
            <div className="text-2xl font-extrabold font-mono mt-1">
              ${report.part2StrictCorrect} / ${report.part2Total}
            </div>
            <div className="text-xs text-slate-500">
              全對 ${report.part2StrictPct}% · 逐項 ${report.part2PerOptPct}%
            </div>
          </div>
        </div>

        <!-- Trap Vulnerability Diagnosis -->
        <div className="p-4 rounded-xl bg-rose-50/60 dark:bg-rose-950/20 border border-rose-200/80 dark:border-rose-900/50 space-y-2.5">
          <div className="flex items-center gap-2 text-sm font-bold text-rose-900 dark:text-rose-200">
            <${AlertTriangle} className="w-4 h-4 text-rose-600 dark:text-rose-400" />
            失分陷阱診斷（Trap Vulnerability Analysis）
          </div>
          ${sortedTraps.length === 0
            ? html`<p className="text-sm text-emerald-700 dark:text-emerald-300 flex items-center gap-1.5">
                <${CheckCircle2} className="w-4 h-4" />
                完美通關！本次模擬考沒有踩中任何出題陷阱。
              </p>`
            : html`
                <div className="flex flex-wrap gap-2">
                  ${sortedTraps.map(([trapKey, count]) => {
                    const meta = manifest.trapTypes[trapKey];
                    return html`
                      <span
                        key=${trapKey}
                        className=${`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-semibold ${getTrapBadgeStyle(
                          meta ? meta.color : 'rose'
                        )}`}
                      >
                        ${meta ? meta.labelZh : trapKey}
                        <span className="font-mono px-1.5 py-0.5 rounded bg-black/10 dark:bg-white/10">
                          ×${count}
                        </span>
                      </span>
                    `;
                  })}
                </div>
              `}
        </div>
      </div>

      <!-- Review Filter Bar -->
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-bold text-base">逐題詳細覆盤（含逐項解析）</h2>
        <div className="inline-flex p-1 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          ${[
            { id: 'ALL', label: `全部 (${report.detailed.length})` },
            {
              id: 'WRONG',
              label: `僅看錯題 (${report.detailed.filter((d) => !d.result.isStrictCorrect).length})`,
            },
            {
              id: 'FLAGGED',
              label: `已標記 Flag (${Object.values(flaggedMap).filter(Boolean).length})`,
            },
          ].map(
            (btn) => html`
              <button
                key=${btn.id}
                type="button"
                onClick=${() => setReviewFilter(btn.id)}
                className=${`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition ${
                  reviewFilter === btn.id
                    ? 'bg-white dark:bg-slate-800 text-indigo-600 dark:text-indigo-300 shadow-sm'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                ${btn.label}
              </button>
            `
          )}
        </div>
      </div>

      <!-- Detailed Question Reviews -->
      <div className="space-y-5">
        ${filteredReview.map((item) => {
          const origIdx = examQuestions.findIndex((q) => q.id === item.question.id);
          return html`
            <${QuestionCard}
              key=${item.question.id}
              question=${item.question}
              indexLabel=${`Q${origIdx + 1}${flaggedMap[item.question.id] ? ' · 🚩 Flagged' : ''}`}
              mode="review"
              selected=${item.selected}
              submitted=${true}
              isBookmarked=${!!appState.bookmarks[item.question.id]}
              trapMeta=${manifest.trapTypes}
              onToggleBookmark=${() => onToggleBookmark(item.question.id)}
            />
          `;
        })}
      </div>
    </div>
  `;
}
