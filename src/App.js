import React, { useState, useEffect, useCallback, useRef } from 'react';
import { html } from './html.js';
import {
  loadState,
  saveState,
  resetAllProgress,
  checkStorageAvailable,
  detectInAppBrowser,
  getStorageKey,
  readIdbBackup,
  hasStoredLocalState,
  hasAnyMeaningfulProgress,
  requestPersistentStorage,
  normalizeState,
} from './utils/storage.js';
import { gradeQuestion } from './utils/scoring.js';
import { Dashboard } from './pages/Dashboard.js';
import { StudyGuide } from './pages/StudyGuide.js';
import { ExamDrill } from './pages/ExamDrill.js';
import { TrapDetector } from './pages/TrapDetector.js';
import { CrossCompare } from './pages/CrossCompare.js';
import { MockExam } from './pages/MockExam.js';
import { MistakeNotebook } from './pages/MistakeNotebook.js';
import { SettingsModal } from './components/SettingsModal.js';
import { GlobalSearchModal } from './components/GlobalSearchModal.js';
import {
  Brain,
  LayoutDashboard,
  BookOpen,
  ClipboardCheck,
  Crosshair,
  GitCompareArrows,
  Timer,
  ShieldAlert,
  Sun,
  Moon,
  Settings,
  Search,
  AlertTriangle,
  X,
} from 'lucide-react';

const NAV_ITEMS = [
  { id: 'dashboard', label: 'Dashboard', sub: '總覽', icon: LayoutDashboard },
  { id: 'study', label: 'Study Guide', sub: '精讀', icon: BookOpen },
  { id: 'drill', label: 'Exam Drill', sub: '操練', icon: ClipboardCheck },
  { id: 'traps', label: 'Trap Detector', sub: '捉字虱', icon: Crosshair },
  { id: 'compare', label: 'Cross-Compare', sub: '跨章表', icon: GitCompareArrows },
  { id: 'mock', label: 'Mock Exam', sub: '模擬考', icon: Timer },
  { id: 'mistakes', label: 'Mistake Bank', sub: '錯題本', icon: ShieldAlert },
];

export function App() {
  const initialHadLocalRef = useRef(hasStoredLocalState());
  const [appState, setAppState] = useState(() => loadState());
  const latestStateRef = useRef(appState);
  latestStateRef.current = appState;

  const [storageBlocked, setStorageBlocked] = useState(() => !checkStorageAvailable());
  const [inAppName] = useState(() => detectInAppBrowser());
  const [bannerDismissed, setBannerDismissed] = useState(false);

  const [settingsOpen, setSettingsOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [navIntent, setNavIntent] = useState(null);

  const [manifest, setManifest] = useState(null);
  const [studyGuides, setStudyGuides] = useState({});
  const [questionsByChapter, setQuestionsByChapter] = useState({});
  const [crossCompareData, setCrossCompareData] = useState(null);
  const [loadError, setLoadError] = useState(null);

  const activeTab = (appState.uiState && appState.uiState.activeTab) || 'dashboard';
  const selectedChapterId = (appState.uiState && appState.uiState.selectedChapterId) || 'ch12';

  // Synchronous state updater: persists immediately to localStorage + IDB mirror
  // so closing or swiping away the PWA on iOS Safari never drops recent actions.
  const commitState = useCallback((updater) => {
    setAppState((prev) => {
      const next = typeof updater === 'function' ? updater(prev) : updater;
      latestStateRef.current = next;
      const res = saveState(next);
      if (!res.ok) {
        setStorageBlocked(true);
      }
      return next;
    });
  }, []);

  // Request persistent storage & restore from IndexedDB backup if localStorage was evicted
  useEffect(() => {
    requestPersistentStorage();
    let cancelled = false;

    async function tryRecoverFromIdb() {
      const current = latestStateRef.current;
      if (initialHadLocalRef.current && hasAnyMeaningfulProgress(current)) {
        return;
      }
      const backup = await readIdbBackup();
      if (!cancelled && backup && hasAnyMeaningfulProgress(backup)) {
        latestStateRef.current = backup;
        saveState(backup);
        setAppState(backup);
      }
    }
    tryRecoverFromIdb();

    return () => {
      cancelled = true;
    };
  }, []);

  // Flush synchronously on iOS/mobile backgrounding, pagehide, and tab close
  useEffect(() => {
    const flushNow = () => {
      if (latestStateRef.current) {
        saveState(latestStateRef.current);
      }
    };
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') {
        flushNow();
      }
    };
    window.addEventListener('pagehide', flushNow);
    window.addEventListener('beforeunload', flushNow);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('pagehide', flushNow);
      window.removeEventListener('beforeunload', flushNow);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  // Sync changes from another tab of the same browser
  useEffect(() => {
    const key = getStorageKey();
    const onStorage = (e) => {
      if (e.key === key && e.newValue) {
        try {
          const next = normalizeState(JSON.parse(e.newValue));
          latestStateRef.current = next;
          setAppState(next);
        } catch (err) {}
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  // Global Ctrl+K / Cmd+K shortcut for Command Search
  useEffect(() => {
    const onKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((v) => !v);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Sync theme class
  useEffect(() => {
    if (appState.theme === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [appState.theme]);

  // Load manifest + all ready chapters' JSON files
  useEffect(() => {
    let cancelled = false;
    async function loadData() {
      try {
        const [res, ccRes] = await Promise.all([
          fetch('./data/manifest.json'),
          fetch('./data/cross_chapter_compare.json'),
        ]);
        if (!res.ok) throw new Error(`HTTP ${res.status} loading manifest.json`);
        const man = await res.json();
        const ccData = ccRes.ok ? await ccRes.json() : null;

        const readyChs = man.chapters.filter((c) => c.ready);
        const sgMap = {};
        const qMap = {};

        await Promise.all([
          ...readyChs.map(async (ch) => {
            if (ch.studyGuidePath) {
              const sgRes = await fetch(`./${ch.studyGuidePath}`);
              if (sgRes.ok) sgMap[ch.id] = await sgRes.json();
            }
            if (ch.questionsPath) {
              const qRes = await fetch(`./${ch.questionsPath}`);
              if (qRes.ok) {
                const qData = await qRes.json();
                qMap[ch.id] = qData.questions || [];
              }
            }
          }),
          man.capstonePack && man.capstonePack.questionsPath
            ? fetch(`./${man.capstonePack.questionsPath}`)
                .then((r) => (r.ok ? r.json() : null))
                .then((capData) => {
                  if (capData && Array.isArray(capData.questions)) {
                    qMap[man.capstonePack.id || 'capstone'] = capData.questions;
                  }
                })
            : Promise.resolve(),
        ]);

        if (!cancelled) {
          setManifest(man);
          setStudyGuides(sgMap);
          setQuestionsByChapter(qMap);
          setCrossCompareData(ccData);
        }
      } catch (err) {
        if (!cancelled) setLoadError(err.message || String(err));
      }
    }
    loadData();
    return () => {
      cancelled = true;
    };
  }, []);

  const updateState = useCallback(
    (patch) => {
      commitState((prev) => ({ ...prev, ...patch }));
    },
    [commitState]
  );

  const updateUiState = useCallback(
    (patch) => {
      commitState((prev) => ({
        ...prev,
        uiState: { ...prev.uiState, ...patch },
      }));
    },
    [commitState]
  );

  const updateDrillState = useCallback(
    (updater) => {
      commitState((prev) => {
        const nextDrill =
          typeof updater === 'function' ? updater(prev.drillState) : { ...prev.drillState, ...updater };
        return { ...prev, drillState: nextDrill };
      });
    },
    [commitState]
  );

  const updateTrapState = useCallback(
    (updater) => {
      commitState((prev) => {
        const nextTrap =
          typeof updater === 'function' ? updater(prev.trapState) : { ...prev.trapState, ...updater };
        return { ...prev, trapState: nextTrap };
      });
    },
    [commitState]
  );

  const updateMockSetup = useCallback(
    (updater) => {
      commitState((prev) => {
        const nextSetup =
          typeof updater === 'function' ? updater(prev.mockSetup) : { ...prev.mockSetup, ...updater };
        return { ...prev, mockSetup: nextSetup };
      });
    },
    [commitState]
  );

  const updateMockDraft = useCallback(
    (updater) => {
      commitState((prev) => {
        const nextDraft = typeof updater === 'function' ? updater(prev.mockDraft) : updater;
        return { ...prev, mockDraft: nextDraft };
      });
    },
    [commitState]
  );

  const updateMistakeState = useCallback(
    (patch) => {
      commitState((prev) => ({
        ...prev,
        mistakeState: { ...prev.mistakeState, ...patch },
      }));
    },
    [commitState]
  );

  const setSelectedChapterId = useCallback(
    (chapterId) => {
      updateUiState({ selectedChapterId: chapterId });
    },
    [updateUiState]
  );

  const toggleTheme = () => {
    updateState({ theme: appState.theme === 'dark' ? 'light' : 'dark' });
  };

  const handleToggleConcept = useCallback(
    (conceptId) => {
      commitState((prev) => ({
        ...prev,
        completedConcepts: {
          ...prev.completedConcepts,
          [conceptId]: !prev.completedConcepts[conceptId],
        },
      }));
    },
    [commitState]
  );

  const handleToggleBookmark = useCallback(
    (questionId) => {
      commitState((prev) => ({
        ...prev,
        bookmarks: {
          ...prev.bookmarks,
          [questionId]: !prev.bookmarks[questionId],
        },
      }));
    },
    [commitState]
  );

  const handleToggleMastered = useCallback(
    (questionId) => {
      commitState((prev) => ({
        ...prev,
        masteredMistakes: {
          ...prev.masteredMistakes,
          [questionId]: !prev.masteredMistakes[questionId],
        },
      }));
    },
    [commitState]
  );

  const handleRecordAnswer = useCallback(
    (question, selectedIds, graded) => {
      commitState((prev) => {
        const existing = prev.questionStats[question.id] || {
          attempts: 0,
          correctCount: 0,
          consecutiveCorrect: 0,
          everWrong: false,
        };
        const isRight = graded.isStrictCorrect;
        const nextConsecutive = isRight ? (existing.consecutiveCorrect || 0) + 1 : 0;

        const nextMastered = { ...prev.masteredMistakes };
        if (!isRight && nextMastered[question.id]) {
          delete nextMastered[question.id];
        }

        // Clear any pending drill draft / retry flag for this question once submitted
        const nextRetrying = { ...(prev.drillState.retryingIds || {}) };
        delete nextRetrying[question.id];
        const nextDraftSel = { ...(prev.drillState.draftSelections || {}) };
        delete nextDraftSel[question.id];
        const nextDraftNone = { ...(prev.drillState.draftNoneMarked || {}) };
        delete nextDraftNone[question.id];

        return {
          ...prev,
          questionStats: {
            ...prev.questionStats,
            [question.id]: {
              attempts: existing.attempts + 1,
              correctCount: existing.correctCount + (isRight ? 1 : 0),
              consecutiveCorrect: nextConsecutive,
              everWrong: existing.everWrong || !isRight,
              lastWrong: !isRight,
              lastOptionAccuracy: graded.perOptionRatio,
              lastSelected: selectedIds,
              lastAttemptAt: new Date().toISOString(),
            },
          },
          masteredMistakes: nextMastered,
          drillState: {
            ...prev.drillState,
            retryingIds: nextRetrying,
            draftSelections: nextDraftSel,
            draftNoneMarked: nextDraftNone,
          },
        };
      });
    },
    [commitState]
  );

  const handleCompleteMock = useCallback(
    (examQuestions, answersMap, graded, elapsedSec, chapters, flaggedMap = {}) => {
      commitState((prev) => {
        const nextStats = { ...prev.questionStats };
        const nextMastered = { ...prev.masteredMistakes };

        for (const q of examQuestions) {
          const sel = answersMap[q.id] || [];
          const res = gradeQuestion(q, sel);
          const existing = nextStats[q.id] || {
            attempts: 0,
            correctCount: 0,
            consecutiveCorrect: 0,
            everWrong: false,
          };
          const isRight = res.isStrictCorrect;
          nextStats[q.id] = {
            attempts: existing.attempts + 1,
            correctCount: existing.correctCount + (isRight ? 1 : 0),
            consecutiveCorrect: isRight ? (existing.consecutiveCorrect || 0) + 1 : 0,
            everWrong: existing.everWrong || !isRight,
            lastWrong: !isRight,
            lastOptionAccuracy: res.perOptionRatio,
            lastSelected: sel,
            lastAttemptAt: new Date().toISOString(),
          };
          if (!isRight && nextMastered[q.id]) {
            delete nextMastered[q.id];
          }
        }

        const historyEntry = {
          id: 'mock-' + Date.now(),
          date: new Date().toISOString(),
          chapters,
          part1Correct: graded.part1Correct,
          part1Total: graded.part1Total,
          part2StrictCorrect: graded.part2StrictCorrect,
          part2Total: graded.part2Total,
          weightedStrict: graded.weightedStrict,
          weightedPerOption: graded.weightedPerOption,
          durationSec: elapsedSec,
          trapHits: graded.trapHits,
          questionIds: examQuestions.map((q) => q.id),
          answersMap: { ...answersMap },
          flaggedMap: { ...flaggedMap },
        };

        return {
          ...prev,
          questionStats: nextStats,
          masteredMistakes: nextMastered,
          mockHistory: [historyEntry, ...prev.mockHistory].slice(0, 50),
          mockDraft: null,
        };
      });
    },
    [commitState]
  );

  const handleNavigate = useCallback(
    (tabId, chapterId, opts = null) => {
      const uiPatch = { activeTab: tabId };
      if (chapterId) uiPatch.selectedChapterId = chapterId;
      updateUiState(uiPatch);
      setNavIntent(opts ? { ...opts, nonce: Date.now() } : null);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [updateUiState]
  );

  const handleReplaceState = useCallback(
    (nextState) => {
      const clean = normalizeState(nextState);
      commitState(clean);
    },
    [commitState]
  );

  const handleReset = useCallback(() => {
    if (window.confirm('確定要清除所有溫習紀錄、答題統計與模擬考歷史嗎？')) {
      const cleared = resetAllProgress(true, latestStateRef.current);
      latestStateRef.current = cleared;
      setAppState(cleared);
      return true;
    }
    return false;
  }, []);

  if (loadError) {
    return html`
      <div className="min-h-screen flex items-center justify-center p-6">
        <div className="max-w-md bg-white dark:bg-slate-900 border border-rose-300 dark:border-rose-800 rounded-2xl p-6 space-y-2 text-center">
          <h1 className="font-bold text-rose-600 dark:text-rose-400">載入本地題庫失敗</h1>
          <p className="text-sm text-slate-600 dark:text-slate-300">${loadError}</p>
          <p className="text-xs text-slate-400">請確認已透過 local server（而非直接 file://）開啟本站。</p>
        </div>
      </div>
    `;
  }

  if (!manifest) {
    return html`
      <div className="min-h-screen flex items-center justify-center">
        <div className="w-9 h-9 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin"></div>
      </div>
    `;
  }

  // Active mistakes badge count
  const allQs = Object.values(questionsByChapter).flat();
  const activeMistakeBadge = allQs.filter((q) => {
    const st = appState.questionStats[q.id];
    return ((st && st.everWrong) || appState.bookmarks[q.id]) && !appState.masteredMistakes[q.id];
  }).length;

  const hasMockDraft = !!(appState.mockDraft && appState.mockDraft.questionIds && appState.mockDraft.questionIds.length > 0);

  return html`
    <div className="min-h-screen flex flex-col">
      <!-- Sticky Top Navbar -->
      <header className="sticky top-0 z-30 bg-white/90 dark:bg-night/90 backdrop-blur-md border-b border-slate-200 dark:border-slate-800/90">
        <div className="max-w-7xl mx-auto px-3 sm:px-5 h-16 flex items-center justify-between gap-2">
          <!-- Brand -->
          <button
            type="button"
            onClick=${() => handleNavigate('dashboard')}
            className="flex items-center gap-2 text-left shrink-0"
          >
            <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 text-white flex items-center justify-center shadow-sm">
              <${Brain} className="w-4 h-4" />
            </div>
            <div className="hidden lg:block">
              <div className="font-extrabold text-sm leading-tight tracking-tight">
                PsychRevision
              </div>
              <div className="hidden 2xl:block text-[11px] text-slate-500 dark:text-slate-400 leading-tight">
                General Psychology Final
              </div>
            </div>
          </button>

          <!-- Primary Navigation -->
          <nav className="flex items-center gap-1 overflow-x-auto py-1">
            ${NAV_ITEMS.map((item) => {
              const active = activeTab === item.id;
              return html`
                <button
                  key=${item.id}
                  type="button"
                  onClick=${() => handleNavigate(item.id)}
                  className=${`relative inline-flex items-center gap-1 px-2 xl:px-2.5 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 transition ${
                    active
                      ? 'bg-indigo-600 text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/80'
                  }`}
                >
                  <${item.icon} className="w-3.5 h-3.5 shrink-0" />
                  <span className="hidden lg:inline">${item.label}</span>
                  <span className="lg:hidden">${item.sub}</span>
                  ${item.id === 'mock' &&
                  hasMockDraft &&
                  html`<span
                    title="有未完成的模擬考草稿"
                    className="w-2 h-2 rounded-full bg-amber-400 ring-2 ring-amber-400/30 shrink-0"
                  ></span>`}
                  ${item.id === 'mistakes' &&
                  activeMistakeBadge > 0 &&
                  html`<span
                    className=${`ml-0.5 px-1.5 py-0.5 rounded-full text-[10px] font-mono font-bold leading-none ${
                      active
                        ? 'bg-white/25 text-white'
                        : 'bg-rose-500 text-white'
                    }`}
                  >
                    ${activeMistakeBadge}
                  </span>`}
                </button>
              `;
            })}
          </nav>

          <!-- Right Actions: Global Search, Theme Toggle & Settings/Backup -->
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick=${() => setSearchOpen(true)}
              title="全站即時搜尋（快捷鍵 Ctrl+K）"
              className="inline-flex items-center gap-1.5 px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:text-indigo-600 dark:hover:text-indigo-300 hover:bg-indigo-50 dark:hover:bg-indigo-950/40 text-xs font-semibold transition"
            >
              <${Search} className="w-4 h-4" />
              <kbd className="hidden md:inline-block px-1.5 py-0.5 text-[10px] font-mono rounded bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400">
                Ctrl K
              </kbd>
            </button>
            <button
              type="button"
              onClick=${toggleTheme}
              title=${appState.theme === 'dark' ? '切換淺色護眼模式' : '切換深色夜間模式'}
              className="p-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
            >
              ${appState.theme === 'dark'
                ? html`<${Sun} className="w-4 h-4 text-amber-400" />`
                : html`<${Moon} className="w-4 h-4 text-indigo-600" />`}
            </button>
            <button
              type="button"
              onClick=${() => setSettingsOpen(true)}
              title="設定與資料備份（Export / Import JSON）"
              className="inline-flex items-center gap-1.5 px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:text-indigo-600 dark:hover:text-indigo-300 hover:bg-indigo-50 dark:hover:bg-indigo-950/40 text-xs font-semibold transition"
            >
              <${Settings} className="w-4 h-4" />
              <span className="hidden 2xl:inline">設定／備份</span>
            </button>
          </div>
        </div>
      </header>

      <!-- Storage Health / In-App Browser Warning Banner -->
      ${!bannerDismissed &&
      (storageBlocked || inAppName) &&
      html`
        <div className="bg-amber-50 dark:bg-amber-950/60 border-b border-amber-200 dark:border-amber-800/80 px-4 py-2.5">
          <div className="max-w-6xl mx-auto flex items-start sm:items-center justify-between gap-3 text-xs text-amber-900 dark:text-amber-200">
            <div className="flex items-start sm:items-center gap-2">
              <${AlertTriangle} className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5 sm:mt-0" />
              <span>
                ${storageBlocked
                  ? '目前瀏覽器封鎖了本機儲存空間（可能是私密瀏覽／無痕模式或封鎖了網站資料），關閉網頁後進度將無法自動保存，建議改用正常視窗開啟或先在「設定／備份」匯出 JSON。'
                  : `偵測到你正在使用 ${inAppName} 內建瀏覽器開啟，關閉後進度可能會被 App 清除；建議改用 Safari / Chrome 開啟以穩定保存所有進度。`}
              </span>
            </div>
            <button
              type="button"
              onClick=${() => setBannerDismissed(true)}
              aria-label="關閉提示"
              className="p-1 rounded-lg hover:bg-amber-200/60 dark:hover:bg-amber-900/60 shrink-0"
            >
              <${X} className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      `}

      <!-- Main Workspace -->
      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-8">
        ${activeTab === 'dashboard' &&
        html`<${Dashboard}
          manifest=${manifest}
          studyGuides=${studyGuides}
          questionsByChapter=${questionsByChapter}
          appState=${appState}
          onUpdateState=${updateState}
          onNavigate=${handleNavigate}
          onOpenSettings=${() => setSettingsOpen(true)}
        />`}

        ${activeTab === 'study' &&
        html`<${StudyGuide}
          manifest=${manifest}
          studyGuides=${studyGuides}
          selectedChapterId=${selectedChapterId}
          onSelectChapter=${setSelectedChapterId}
          appState=${appState}
          onToggleConcept=${handleToggleConcept}
          onUpdateUiState=${updateUiState}
          onNavigate=${handleNavigate}
          navIntent=${navIntent}
        />`}

        ${activeTab === 'drill' &&
        html`<${ExamDrill}
          manifest=${manifest}
          questionsByChapter=${questionsByChapter}
          selectedChapterId=${selectedChapterId}
          onSelectChapter=${setSelectedChapterId}
          appState=${appState}
          onUpdateDrillState=${updateDrillState}
          onRecordAnswer=${handleRecordAnswer}
          onToggleBookmark=${handleToggleBookmark}
          navIntent=${navIntent}
        />`}

        ${activeTab === 'traps' &&
        html`<${TrapDetector}
          manifest=${manifest}
          questionsByChapter=${questionsByChapter}
          appState=${appState}
          onUpdateTrapState=${updateTrapState}
          onRecordAnswer=${handleRecordAnswer}
          onToggleBookmark=${handleToggleBookmark}
        />`}

        ${activeTab === 'compare' &&
        html`<${CrossCompare}
          compareData=${crossCompareData}
          manifest=${manifest}
          appState=${appState}
          onUpdateUiState=${updateUiState}
          onNavigate=${handleNavigate}
          navIntent=${navIntent}
        />`}

        ${activeTab === 'mock' &&
        html`<${MockExam}
          manifest=${manifest}
          questionsByChapter=${questionsByChapter}
          appState=${appState}
          onUpdateMockSetup=${updateMockSetup}
          onUpdateMockDraft=${updateMockDraft}
          onCompleteMock=${handleCompleteMock}
          onToggleBookmark=${handleToggleBookmark}
          onNavigate=${handleNavigate}
        />`}

        ${activeTab === 'mistakes' &&
        html`<${MistakeNotebook}
          manifest=${manifest}
          questionsByChapter=${questionsByChapter}
          appState=${appState}
          onUpdateMistakeState=${updateMistakeState}
          onRecordAnswer=${handleRecordAnswer}
          onToggleBookmark=${handleToggleBookmark}
          onToggleMastered=${handleToggleMastered}
        />`}
      </main>

      <${GlobalSearchModal}
        isOpen=${searchOpen}
        onClose=${() => setSearchOpen(false)}
        manifest=${manifest}
        studyGuides=${studyGuides}
        questionsByChapter=${questionsByChapter}
        crossCompareData=${crossCompareData}
        onNavigate=${handleNavigate}
      />

      <${SettingsModal}
        isOpen=${settingsOpen}
        onClose=${() => setSettingsOpen(false)}
        appState=${appState}
        onUpdateState=${updateState}
        onReplaceState=${handleReplaceState}
        onResetProgress=${handleReset}
      />

      <!-- Footer -->
      <footer className="border-t border-slate-200/80 dark:border-slate-800/80 py-4 text-center text-xs text-slate-400 dark:text-slate-500">
        PsychRevision · CUHK PSYC1000A (2026–27 Term 1) · 12 課 Notes 精準對齊版 ＋ OpenStax Psychology 2e · 進度自動雙重備份於 localStorage＋IndexedDB
      </footer>
    </div>
  `;
}
