import React, { useMemo, useCallback, useEffect } from 'react';
import { html } from '../html.js';
import { QuestionCard } from '../components/QuestionCard.js';
import { gradeQuestion, getTrapBadgeStyle } from '../utils/scoring.js';
import {
  Crosshair,
  Flame,
  AlertTriangle,
  Ban,
  FlaskConical,
  SlidersHorizontal,
  Shuffle,
  ChevronLeft,
  ChevronRight,
  List,
  Maximize2,
  Radar,
  CheckCircle2,
  RotateCcw,
} from 'lucide-react';

const ABSOLUTE_REGEX =
  /\b(always|never|exclusively|entirely|solely|completely|inevitably|every|uniformly|100%|zero|none|only|all|strictly|purely|must|cannot|NOT)\b/gi;

function detectTriggerKeywords(question) {
  const hits = new Set();
  const texts = [question.stem, ...(question.options || []).map((o) => o.text)];
  for (const t of texts) {
    if (!t) continue;
    const matches = t.match(ABSOLUTE_REGEX);
    if (matches) {
      for (const m of matches) {
        hits.add(m === 'NOT' ? 'NOT' : m.toLowerCase());
      }
    }
  }
  return Array.from(hits);
}

function questionHasTrap(q, trapKey) {
  if (Array.isArray(q.trapTypes) && q.trapTypes.includes(trapKey)) return true;
  if (Array.isArray(q.options) && q.options.some((o) => o.trapType === trapKey)) return true;
  return false;
}

function shuffleArray(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

const PRESETS = [
  {
    id: 'part2_only',
    title: '只練魔鬼多選題',
    subtitle: '全部 Part II（5 選 0–5）專屬入口',
    icon: Flame,
    accent: 'violet',
  },
  {
    id: 'absolute_reversal',
    title: '絕對字眼 & 概念反轉',
    subtitle: '專捉 always / solely / 方向顛倒',
    icon: AlertTriangle,
    accent: 'amber',
  },
  {
    id: 'none_true_blind',
    title: '全不選地雷盲測',
    subtitle: '全不選題＋一般多選混合實戰',
    icon: Ban,
    accent: 'rose',
  },
  {
    id: 'poison_negative',
    title: '半對半錯 & NOT 否定',
    subtitle: '混毒選項與否定題幹精準檢核',
    icon: FlaskConical,
    accent: 'cyan',
  },
  {
    id: 'custom',
    title: '自訂陷阱組合',
    subtitle: '自由勾選陷阱類型與題型',
    icon: SlidersHorizontal,
    accent: 'indigo',
  },
];

function computeMatchedPool(
  scopedQuestions,
  preset,
  statusFilter,
  customPart,
  customTraps,
  questionStats,
  shouldShuffleBlind = false
) {
  let base = [];
  if (preset === 'part2_only') {
    base = scopedQuestions.filter((q) => q.part === 'II');
  } else if (preset === 'absolute_reversal') {
    base = scopedQuestions.filter(
      (q) =>
        questionHasTrap(q, 'absolute_wording') ||
        questionHasTrap(q, 'direction_reversal') ||
        detectTriggerKeywords(q).length >= 2
    );
  } else if (preset === 'none_true_blind') {
    const zeroQs = scopedQuestions.filter(
      (q) =>
        questionHasTrap(q, 'none_true_trap') ||
        (q.part === 'II' && (q.correctAnswers || []).length === 0)
    );
    const decoyPart2 = scopedQuestions.filter(
      (q) => q.part === 'II' && (q.correctAnswers || []).length > 0
    );
    const decoyTarget = Math.min(decoyPart2.length, Math.max(zeroQs.length, 6));
    const pickedDecoys = (shouldShuffleBlind ? shuffleArray(decoyPart2) : decoyPart2).slice(
      0,
      decoyTarget
    );
    base = shouldShuffleBlind ? shuffleArray([...zeroQs, ...pickedDecoys]) : [...zeroQs, ...pickedDecoys];
  } else if (preset === 'poison_negative') {
    base = scopedQuestions.filter(
      (q) => questionHasTrap(q, 'one_word_poison') || questionHasTrap(q, 'double_negative')
    );
  } else {
    base = scopedQuestions.filter((q) => {
      if (customPart !== 'ALL' && q.part !== customPart) return false;
      if (customTraps.length > 0) {
        return customTraps.some((t) => questionHasTrap(q, t));
      }
      return true;
    });
  }

  return base.filter((q) => {
    const st = questionStats[q.id];
    if (statusFilter === 'UNANSWERED' && st && st.attempts > 0) return false;
    if (statusFilter === 'WRONG' && !(st && (st.lastWrong || st.everWrong))) return false;
    return true;
  });
}

export function TrapDetector({
  manifest,
  questionsByChapter,
  appState,
  onUpdateTrapState,
  onRecordAnswer,
  onToggleBookmark,
}) {
  const trapState = appState.trapState || {};
  const preset = trapState.preset || 'part2_only';
  const scopeChoice = trapState.scopeChoice || 'official_final';
  const statusFilter = trapState.statusFilter || 'ALL';
  const notesFilter = trapState.notesFilter || 'ALL';
  const customPart = trapState.customPart || 'ALL';
  const customTraps = Array.isArray(trapState.customTraps)
    ? trapState.customTraps
    : ['absolute_wording', 'direction_reversal'];
  const viewMode = trapState.viewMode || 'focus';
  const sprintLimit = trapState.sprintLimit || 15;
  const focusIndex = trapState.focusIndex || 0;
  const showRadarHints = !!trapState.showRadarHints;
  const savedDeckIds = Array.isArray(trapState.deckIds) ? trapState.deckIds : [];
  const savedSubmissions = trapState.submissions || {};

  const readyChapters = useMemo(
    () => (manifest && manifest.chapters ? manifest.chapters.filter((c) => c.ready) : []),
    [manifest]
  );

  const chapterMetaMap = useMemo(() => {
    const m = {};
    for (const c of readyChapters) m[c.id] = c;
    if (manifest && manifest.capstonePack) {
      m[manifest.capstonePack.id] = {
        id: manifest.capstonePack.id,
        number: '跨章',
        titleEn: manifest.capstonePack.titleEn,
        titleZh: manifest.capstonePack.titleZh,
      };
    }
    return m;
  }, [readyChapters, manifest]);

  const questionById = useMemo(() => {
    const map = {};
    for (const qs of Object.values(questionsByChapter)) {
      for (const q of qs) map[q.id] = q;
    }
    return map;
  }, [questionsByChapter]);

  const getScopedQuestions = useCallback(
    (scope, nFilter = notesFilter) => {
      const capId = manifest && manifest.capstonePack ? manifest.capstonePack.id : null;
      let chIds;
      if (scope === 'official_final') {
        chIds = readyChapters.filter((c) => c.inSyllabus).map((c) => c.id);
      } else if (scope === 'all') {
        chIds = readyChapters.map((c) => c.id);
        if (capId && questionsByChapter[capId]) chIds.push(capId);
      } else if (scope === 'post_midterm') {
        chIds = readyChapters
          .filter((c) => c.finalWeightGroup === 'part2_post_midterm')
          .map((c) => c.id);
      } else {
        chIds = [scope];
      }
      const raw = chIds.flatMap((id) => questionsByChapter[id] || []);
      if (nFilter === 'IN_NOTES') return raw.filter((q) => q.lectureRef && q.lectureRef.inNotes);
      if (nFilter === 'EXCLUSIVE') return raw.filter((q) => q.lectureRef && q.lectureRef.isExclusive);
      return raw;
    },
    [readyChapters, manifest, questionsByChapter, notesFilter]
  );

  const scopedQuestions = useMemo(
    () => getScopedQuestions(scopeChoice, notesFilter),
    [getScopedQuestions, scopeChoice, notesFilter]
  );

  // Pool KPI counts for current scope
  const poolMetrics = useMemo(() => {
    const part2All = scopedQuestions.filter((q) => q.part === 'II');
    const noneTrueAll = scopedQuestions.filter(
      (q) =>
        questionHasTrap(q, 'none_true_trap') ||
        (q.part === 'II' && (q.correctAnswers || []).length === 0)
    );
    const absRevAll = scopedQuestions.filter(
      (q) =>
        questionHasTrap(q, 'absolute_wording') ||
        questionHasTrap(q, 'direction_reversal') ||
        detectTriggerKeywords(q).length >= 2
    );
    const poisonNegAll = scopedQuestions.filter(
      (q) => questionHasTrap(q, 'one_word_poison') || questionHasTrap(q, 'double_negative')
    );
    return {
      total: scopedQuestions.length,
      part2Count: part2All.length,
      noneTrueCount: noneTrueAll.length,
      absRevCount: absRevAll.length,
      poisonNegCount: poisonNegAll.length,
    };
  }, [scopedQuestions]);

  // Matched pool for display count & default deck fallback
  const matchedPool = useMemo(
    () =>
      computeMatchedPool(
        scopedQuestions,
        preset,
        statusFilter,
        customPart,
        customTraps,
        appState.questionStats
      ),
    [scopedQuestions, preset, statusFilter, customPart, customTraps, appState.questionStats]
  );

  // Rebuild and persist deck whenever user explicitly changes filters/preset/shuffle
  const rebuildAndSaveDeck = useCallback(
    (overrides = {}, shouldShuffle = false) => {
      if (!onUpdateTrapState) return;
      const nextPreset = overrides.preset !== undefined ? overrides.preset : preset;
      const nextScope = overrides.scopeChoice !== undefined ? overrides.scopeChoice : scopeChoice;
      const nextStatus = overrides.statusFilter !== undefined ? overrides.statusFilter : statusFilter;
      const nextNotes = overrides.notesFilter !== undefined ? overrides.notesFilter : notesFilter;
      const nextCustomPart = overrides.customPart !== undefined ? overrides.customPart : customPart;
      const nextCustomTraps =
        overrides.customTraps !== undefined ? overrides.customTraps : customTraps;
      const nextLimit = overrides.sprintLimit !== undefined ? overrides.sprintLimit : sprintLimit;

      const scoped = getScopedQuestions(nextScope, nextNotes);
      const pool = computeMatchedPool(
        scoped,
        nextPreset,
        nextStatus,
        nextCustomPart,
        nextCustomTraps,
        appState.questionStats,
        nextPreset === 'none_true_blind'
      );
      const ordered = shouldShuffle ? shuffleArray(pool) : pool;
      const sliced = nextLimit >= 999 ? ordered : ordered.slice(0, nextLimit);

      onUpdateTrapState({
        ...overrides,
        deckIds: sliced.map((q) => q.id),
        focusIndex: 0,
      });
    },
    [
      onUpdateTrapState,
      preset,
      scopeChoice,
      statusFilter,
      notesFilter,
      customPart,
      customTraps,
      sprintLimit,
      getScopedQuestions,
      appState.questionStats,
    ]
  );

  // Freeze initial deckIds on first open so answering a question NEVER reshuffles or drops items mid-sprint
  useEffect(() => {
    if (!onUpdateTrapState) return;
    if (savedDeckIds.length === 0 && matchedPool.length > 0) {
      const initialPool =
        preset === 'none_true_blind'
          ? computeMatchedPool(
              scopedQuestions,
              preset,
              statusFilter,
              customPart,
              customTraps,
              appState.questionStats,
              true
            )
          : matchedPool;
      const sliced = sprintLimit >= 999 ? initialPool : initialPool.slice(0, sprintLimit);
      if (sliced.length > 0) {
        onUpdateTrapState({ deckIds: sliced.map((q) => q.id) });
      }
    }
  }, [
    onUpdateTrapState,
    savedDeckIds.length,
    matchedPool,
    preset,
    scopedQuestions,
    statusFilter,
    customPart,
    customTraps,
    appState.questionStats,
    sprintLimit,
  ]);

  // Active sprint deck: always use frozen deckIds so answering never shifts question numbers or jumps
  const sprintDeck = useMemo(() => {
    if (savedDeckIds.length > 0) {
      const resolved = savedDeckIds.map((id) => questionById[id]).filter(Boolean);
      if (resolved.length > 0) return resolved;
    }
    return sprintLimit >= 999 ? matchedPool : matchedPool.slice(0, sprintLimit);
  }, [savedDeckIds, questionById, matchedPool, sprintLimit]);

  const safeFocusIndex = sprintDeck.length > 0 ? Math.min(focusIndex, sprintDeck.length - 1) : 0;

  const setFocusIndex = (idxOrUpdater) => {
    if (!onUpdateTrapState) return;
    onUpdateTrapState((prev) => {
      const cur = prev.focusIndex || 0;
      const next = typeof idxOrUpdater === 'function' ? idxOrUpdater(cur) : idxOrUpdater;
      return {
        ...prev,
        focusIndex: Math.max(0, Math.min(Math.max(0, sprintDeck.length - 1), next)),
      };
    });
  };

  const toggleCustomTrap = (trapKey) => {
    const nextTraps = customTraps.includes(trapKey)
      ? customTraps.filter((k) => k !== trapKey)
      : [...customTraps, trapKey];
    rebuildAndSaveDeck({ customTraps: nextTraps }, false);
  };

  // Rehydrate graded session submissions from persisted selected arrays
  const sessionSubmissions = useMemo(() => {
    const map = {};
    for (const [qid, sel] of Object.entries(savedSubmissions)) {
      const q = questionById[qid];
      if (!q) continue;
      const arr = Array.isArray(sel) ? sel : [];
      map[qid] = { selected: arr, graded: gradeQuestion(q, arr) };
    }
    return map;
  }, [savedSubmissions, questionById]);

  // Live session stats (persisted across reload!)
  const sessionStats = useMemo(() => {
    const entries = Object.values(sessionSubmissions);
    const total = entries.length;
    if (total === 0) return { total: 0, strictCorrect: 0, avgOptionPct: null };
    const strictCorrect = entries.filter((e) => e.graded && e.graded.isStrictCorrect).length;
    const avgOptionPct = Math.round(
      (entries.reduce((s, e) => s + (e.graded ? e.graded.perOptionRatio : 0), 0) / total) * 100
    );
    return { total, strictCorrect, avgOptionPct };
  }, [sessionSubmissions]);

  const handleRecordAndStore = (q, selectedIds, graded) => {
    onUpdateTrapState &&
      onUpdateTrapState((prev) => ({
        ...prev,
        // Ensure deckIds is frozen once user starts answering this sprint
        deckIds:
          prev.deckIds && prev.deckIds.length > 0
            ? prev.deckIds
            : sprintDeck.map((item) => item.id),
        submissions: {
          ...(prev.submissions || {}),
          [q.id]: selectedIds,
        },
      }));
    onRecordAnswer(q, selectedIds, graded);
  };

  const handleRetryOne = (qId) => {
    onUpdateTrapState &&
      onUpdateTrapState((prev) => {
        const copy = { ...(prev.submissions || {}) };
        delete copy[qId];
        return { ...prev, submissions: copy };
      });
  };

  const renderQuestionWithRadar = (q, idx) => {
    const sub = sessionSubmissions[q.id];
    const chInfo = chapterMetaMap[q.chapterId];
    const keywords = detectTriggerKeywords(q);
    const showAutopsy = !!sub || showRadarHints;

    return html`
      <div key=${q.id} className="space-y-2">
        <!-- Chapter & Trap Radar Header Strip -->
        <div className="flex flex-wrap items-center justify-between gap-2 px-1">
          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            <span className="font-mono font-bold px-2 py-0.5 rounded-md bg-slate-200/90 dark:bg-slate-800 text-slate-700 dark:text-slate-200">
              ${chInfo
                ? `${chInfo.topicNumber ? `Topic ${String(chInfo.topicNumber).padStart(2, '0')} · ` : ''}Ch.${String(chInfo.number).padStart(2, '0')} ${chInfo.titleZh}`
                : q.chapterId}
            </span>
            ${showAutopsy &&
            (q.trapTypes || []).map((tKey) => {
              const info = manifest.trapTypes && manifest.trapTypes[tKey];
              if (!info) return null;
              return html`
                <span
                  key=${tKey}
                  className=${`text-[11px] px-2 py-0.5 rounded-full border font-semibold ${getTrapBadgeStyle(
                    info.color
                  )}`}
                >
                  ${info.labelZh}
                </span>
              `;
            })}
          </div>

          ${showAutopsy &&
          keywords.length > 0 &&
          html`
            <div className="flex flex-wrap items-center gap-1 text-[11px]">
              <span className="inline-flex items-center gap-1 font-semibold text-amber-700 dark:text-amber-300">
                <${Radar} className="w-3.5 h-3.5" />
                高危字眼：
              </span>
              ${keywords.slice(0, 6).map(
                (kw) => html`
                  <span
                    key=${kw}
                    className="font-mono px-1.5 py-0.5 rounded bg-amber-100 text-amber-900 dark:bg-amber-950/70 dark:text-amber-200 border border-amber-200 dark:border-amber-800/70"
                  >
                    ${kw}
                  </span>
                `
              )}
            </div>
          `}
        </div>

        <${QuestionCard}
          key=${q.id}
          question=${q}
          indexLabel=${`#${idx + 1} / ${sprintDeck.length}`}
          mode="drill"
          selected=${sub ? sub.selected : []}
          noneSelectedMarked=${!!sub && q.part === 'II' && sub.selected.length === 0}
          submitted=${!!sub}
          isBookmarked=${!!appState.bookmarks[q.id]}
          trapMeta=${manifest.trapTypes}
          onSubmit=${(selectedIds, graded) => handleRecordAndStore(q, selectedIds, graded)}
          onRetry=${() => handleRetryOne(q.id)}
          onToggleBookmark=${() => onToggleBookmark(q.id)}
        />
      </div>
    `;
  };

  return html`
    <div className="space-y-6">
      <!-- Hero Banner -->
      <div className="bg-gradient-to-br from-rose-600 via-violet-700 to-slate-900 rounded-2xl p-6 text-white shadow-lg">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 text-xs font-semibold backdrop-blur-sm">
              <${Crosshair} className="w-3.5 h-3.5 text-amber-300" />
              考前魔鬼特訓 · 專攻 Part II 多選與高危字眼陷阱
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight flex items-center gap-2.5">
              <${Radar} className="w-7 h-7 text-rose-200 shrink-0" />
              Trap Detector 捉字虱特訓模式
            </h1>
            <p className="text-rose-100/90 text-sm max-w-2xl leading-relaxed">
              一鍵抽出全站 <strong>${poolMetrics.part2Count} 題 Part II 魔鬼多選題</strong>、<strong>${poolMetrics.noneTrueCount} 題全不選地雷</strong>，以及 <strong>${poolMetrics.absRevCount} 題含絕對字眼（always / solely / never）與概念反轉</strong> 的高殺傷力考題，訓練考場一秒識破陷阱的直覺！
            </p>
          </div>

          <!-- Live Session Scoreboard -->
          <div className="shrink-0 bg-white/10 backdrop-blur-md border border-white/20 rounded-2xl p-4 min-w-[230px] space-y-2">
            <div className="flex items-center justify-between text-xs text-rose-100">
              <span className="font-semibold">本次特訓即時戰績</span>
              ${sessionStats.total > 0 &&
              html`<button
                type="button"
                onClick=${() => onUpdateTrapState && onUpdateTrapState({ submissions: {} })}
                className="inline-flex items-center gap-1 text-[11px] underline hover:text-white"
              >
                <${RotateCcw} className="w-3 h-3" />
                歸零
              </button>`}
            </div>
            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="bg-slate-950/35 rounded-xl py-2 px-1">
                <div className="text-[10px] text-rose-200">已作答</div>
                <div className="font-mono font-extrabold text-lg">${sessionStats.total}</div>
              </div>
              <div className="bg-slate-950/35 rounded-xl py-2 px-1">
                <div className="text-[10px] text-rose-200">全對率</div>
                <div className="font-mono font-extrabold text-lg text-emerald-300">
                  ${sessionStats.total > 0
                    ? `${Math.round((sessionStats.strictCorrect / sessionStats.total) * 100)}%`
                    : '--'}
                </div>
              </div>
              <div className="bg-slate-950/35 rounded-xl py-2 px-1">
                <div className="text-[10px] text-rose-200">逐項率</div>
                <div className="font-mono font-extrabold text-lg text-amber-300">
                  ${sessionStats.avgOptionPct !== null ? `${sessionStats.avgOptionPct}%` : '--'}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- Preset Selector Cards -->
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        ${PRESETS.map((p) => {
          const active = preset === p.id;
          const countBadge =
            p.id === 'part2_only'
              ? `${poolMetrics.part2Count} 題`
              : p.id === 'absolute_reversal'
              ? `${poolMetrics.absRevCount} 題`
              : p.id === 'none_true_blind'
              ? `${poolMetrics.noneTrueCount} 雷＋混題`
              : p.id === 'poison_negative'
              ? `${poolMetrics.poisonNegCount} 題`
              : '自由篩選';

          return html`
            <button
              key=${p.id}
              type="button"
              onClick=${() => rebuildAndSaveDeck({ preset: p.id }, false)}
              className=${`text-left p-4 rounded-2xl border transition flex flex-col justify-between gap-2.5 ${
                active
                  ? 'bg-indigo-600 text-white border-indigo-600 shadow-md ring-2 ring-indigo-400/40'
                  : 'bg-white dark:bg-slate-900/90 text-slate-800 dark:text-slate-100 border-slate-200 dark:border-slate-800 hover:border-indigo-400 dark:hover:border-indigo-500'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span
                  className=${`w-8 h-8 rounded-xl flex items-center justify-center ${
                    active
                      ? 'bg-white/20 text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-indigo-600 dark:text-indigo-400'
                  }`}
                >
                  <${p.icon} className="w-4 h-4" />
                </span>
                <span
                  className=${`font-mono text-[11px] font-bold px-2 py-0.5 rounded-full ${
                    active
                      ? 'bg-white/20 text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  ${countBadge}
                </span>
              </div>
              <div>
                <div className="font-bold text-sm leading-snug">${p.title}</div>
                <div
                  className=${`text-[11px] mt-0.5 leading-snug ${
                    active ? 'text-indigo-100' : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  ${p.subtitle}
                </div>
              </div>
            </button>
          `;
        })}
      </div>

      <!-- Controls & Custom Filter Bar -->
      <div className="bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-5 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <!-- Scope & Status & Deck Size -->
          <div className="flex flex-wrap items-center gap-2">
            <select
              value=${scopeChoice}
              onChange=${(e) => rebuildAndSaveDeck({ scopeChoice: e.target.value }, false)}
              aria-label="選擇特訓章節範圍"
              className="text-xs font-bold bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-slate-900 dark:text-slate-100"
            >
              <option value="official_final">Final 官方 12 課 (Topics 1–12)</option>
              <option value="post_midterm">Post-Midterm 重點 (Topics 7–12 · 60–65%)</option>
              <option value="all">全書 Ch. 1–16 ＋ 跨章大魔王</option>
              ${manifest &&
              manifest.capstonePack &&
              html`<option value=${manifest.capstonePack.id}>★ 僅 跨章綜合大魔王 (24 題)</option>`}
              <optgroup label="官方 12 課 (Topics 1–12)">
                ${readyChapters
                  .filter((c) => c.inSyllabus)
                  .sort((a, b) => (a.topicNumber || 99) - (b.topicNumber || 99))
                  .map(
                    (ch) => html`
                      <option key=${ch.id} value=${ch.id}>
                        Topic ${String(ch.topicNumber).padStart(2, '0')} (${ch.lectureLabel}) · Ch.${String(ch.number).padStart(2, '0')} ${ch.titleZh}
                      </option>
                    `
                  )}
              </optgroup>
              <optgroup label="課外補充章節">
                ${readyChapters
                  .filter((c) => !c.inSyllabus)
                  .map(
                    (ch) => html`
                      <option key=${ch.id} value=${ch.id}>
                        [課外] Ch.${String(ch.number).padStart(2, '0')} ${ch.titleZh}
                      </option>
                    `
                  )}
              </optgroup>
            </select>

            <select
              value=${notesFilter}
              onChange=${(e) => rebuildAndSaveDeck({ notesFilter: e.target.value }, false)}
              aria-label="篩選 Notes 題源"
              className="text-xs font-bold bg-amber-50 dark:bg-amber-950/50 border border-amber-300 dark:border-amber-800 rounded-xl px-3 py-2 text-amber-900 dark:text-amber-200"
            >
              <option value="ALL">Notes 篩選：全部題目</option>
              <option value="IN_NOTES">僅 Notes 涵蓋題</option>
              <option value="EXCLUSIVE">只刷教授獨家／深化題</option>
            </select>

            <select
              value=${statusFilter}
              onChange=${(e) => rebuildAndSaveDeck({ statusFilter: e.target.value }, false)}
              aria-label="篩選作答狀態"
              className="text-xs font-semibold bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-slate-800 dark:text-slate-200"
            >
              <option value="ALL">全部狀態</option>
              <option value="UNANSWERED">僅未作答</option>
              <option value="WRONG">僅曾答錯</option>
            </select>

            <select
              value=${String(sprintLimit)}
              onChange=${(e) => rebuildAndSaveDeck({ sprintLimit: Number(e.target.value) }, false)}
              aria-label="設定抽題題數"
              className="text-xs font-semibold bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-slate-800 dark:text-slate-200"
            >
              <option value="10">每回 10 題衝刺</option>
              <option value="15">每回 15 題衝刺</option>
              <option value="25">每回 25 題衝刺</option>
              <option value="999">顯示全部符合題目</option>
            </select>
          </div>

          <!-- Shuffle, Radar Toggle & View Mode -->
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick=${() => rebuildAndSaveDeck({}, true)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100 dark:hover:bg-indigo-900/60 transition"
            >
              <${Shuffle} className="w-3.5 h-3.5" />
              隨機洗牌重抽
            </button>

            <button
              type="button"
              onClick=${() =>
                onUpdateTrapState && onUpdateTrapState({ showRadarHints: !showRadarHints })
              }
              title="預設只在提交答案後顯示高危字眼；開啟後可在作答前預覽字眼雷達"
              className=${`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border transition ${
                showRadarHints
                  ? 'bg-amber-100 text-amber-900 border-amber-300 dark:bg-amber-950/70 dark:text-amber-200 dark:border-amber-700'
                  : 'bg-white dark:bg-slate-950 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-800'
              }`}
            >
              <${Radar} className="w-3.5 h-3.5" />
              ${showRadarHints ? '字眼雷達：作答前開啟' : '字眼雷達：交卷後顯示'}
            </button>

            <div className="inline-flex p-0.5 rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
              <button
                type="button"
                onClick=${() => onUpdateTrapState && onUpdateTrapState({ viewMode: 'focus' })}
                className=${`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition ${
                  viewMode === 'focus'
                    ? 'bg-white dark:bg-slate-800 text-indigo-600 dark:text-indigo-300 shadow-sm'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                <${Maximize2} className="w-3.5 h-3.5" />
                逐題模式
              </button>
              <button
                type="button"
                onClick=${() => onUpdateTrapState && onUpdateTrapState({ viewMode: 'list' })}
                className=${`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition ${
                  viewMode === 'list'
                    ? 'bg-white dark:bg-slate-800 text-indigo-600 dark:text-indigo-300 shadow-sm'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                <${List} className="w-3.5 h-3.5" />
                清單模式
              </button>
            </div>
          </div>
        </div>

        <!-- Custom Trap Checkboxes when preset === 'custom' -->
        ${preset === 'custom' &&
        html`
          <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-3">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="font-bold text-slate-600 dark:text-slate-300">題型：</span>
              ${[
                { id: 'ALL', label: 'Part I + II 全部' },
                { id: 'II', label: '僅 Part II 多選' },
                { id: 'I', label: '僅 Part I 單選' },
              ].map(
                (opt) => html`
                  <button
                    key=${opt.id}
                    type="button"
                    onClick=${() => rebuildAndSaveDeck({ customPart: opt.id }, false)}
                    className=${`px-3 py-1 rounded-lg font-semibold border transition ${
                      customPart === opt.id
                        ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900 border-transparent'
                        : 'bg-white dark:bg-slate-950 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-800'
                    }`}
                  >
                    ${opt.label}
                  </button>
                `
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="font-bold text-slate-600 dark:text-slate-300">陷阱類型（可複選）：</span>
              ${Object.entries(manifest.trapTypes || {}).map(([tKey, info]) => {
                const picked = customTraps.includes(tKey);
                return html`
                  <button
                    key=${tKey}
                    type="button"
                    onClick=${() => toggleCustomTrap(tKey)}
                    className=${`px-2.5 py-1 rounded-full border font-semibold transition ${
                      picked
                        ? getTrapBadgeStyle(info.color) + ' ring-1 ring-current'
                        : 'bg-slate-50 dark:bg-slate-950 text-slate-500 dark:text-slate-400 border-slate-200 dark:border-slate-800 opacity-70 hover:opacity-100'
                    }`}
                  >
                    ${picked ? '✓ ' : '+ '}${info.labelZh}
                  </button>
                `;
              })}
            </div>
          </div>
        `}

        <!-- Pool Match Summary Line -->
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400 pt-1">
          <span>
            目前符合條件共 <strong className="font-mono text-slate-800 dark:text-slate-200">${matchedPool.length}</strong> 題
            ${sprintDeck.length < matchedPool.length
              ? `（已抽出 ${sprintDeck.length} 題進行衝刺，進度自動保存）`
              : '（進度自動保存）'}
          </span>
          ${preset === 'none_true_blind' &&
          html`<span className="text-rose-600 dark:text-rose-400 font-semibold">
            ⚠️ 盲測模式已混入正常多選題，切勿預設每題皆為「全不選」，請逐句獨立判定 True/False！
          </span>`}
        </div>
      </div>

      <!-- Questions Area -->
      ${sprintDeck.length === 0
        ? html`
            <div className="bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 rounded-2xl p-10 text-center space-y-2">
              <${CheckCircle2} className="w-8 h-8 text-emerald-500 mx-auto" />
              <p className="font-bold text-slate-700 dark:text-slate-300">
                目前篩選條件下沒有符合的題目
              </p>
              <button
                type="button"
                onClick=${() => rebuildAndSaveDeck({ statusFilter: 'ALL', scopeChoice: 'all' }, false)}
                className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline"
              >
                切換回全範圍全部狀態
              </button>
            </div>
          `
        : viewMode === 'focus'
        ? html`
            <div className="space-y-4">
              <!-- Focus Stepper Navigation Bar -->
              <div className="flex flex-wrap items-center justify-between gap-3 bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 rounded-2xl px-4 py-3 shadow-sm">
                <button
                  type="button"
                  disabled=${safeFocusIndex === 0}
                  onClick=${() => setFocusIndex((i) => Math.max(0, i - 1))}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-semibold border border-slate-200 dark:border-slate-700 disabled:opacity-40 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                >
                  <${ChevronLeft} className="w-4 h-4" />
                  上一題
                </button>

                <!-- Quick Progress Dots / Jump Pills -->
                <div className="flex flex-wrap items-center justify-center gap-1.5 max-w-xl">
                  ${sprintDeck.slice(0, 25).map((q, idx) => {
                    const sub = sessionSubmissions[q.id];
                    const isCur = idx === safeFocusIndex;
                    let pillColor =
                      'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300';
                    if (sub) {
                      pillColor = sub.graded.isStrictCorrect
                        ? 'bg-emerald-500 text-white'
                        : 'bg-rose-500 text-white';
                    }
                    return html`
                      <button
                        key=${q.id}
                        type="button"
                        onClick=${() => setFocusIndex(idx)}
                        className=${`w-7 h-7 rounded-lg text-[11px] font-mono font-bold transition ${pillColor} ${
                          isCur ? 'ring-2 ring-indigo-500 ring-offset-1 dark:ring-offset-slate-900 scale-105' : ''
                        }`}
                      >
                        ${idx + 1}
                      </button>
                    `;
                  })}
                  ${sprintDeck.length > 25 &&
                  html`<span className="text-[11px] text-slate-400 font-mono px-1">
                    +${sprintDeck.length - 25}
                  </span>`}
                </div>

                <button
                  type="button"
                  disabled=${safeFocusIndex >= sprintDeck.length - 1}
                  onClick=${() => setFocusIndex((i) => Math.min(sprintDeck.length - 1, i + 1))}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white disabled:opacity-40 transition"
                >
                  下一題
                  <${ChevronRight} className="w-4 h-4" />
                </button>
              </div>

              ${sprintDeck[safeFocusIndex] && renderQuestionWithRadar(sprintDeck[safeFocusIndex], safeFocusIndex)}
            </div>
          `
        : html`
            <div className="space-y-6">
              ${sprintDeck.map((q, idx) => renderQuestionWithRadar(q, idx))}
            </div>
          `}
    </div>
  `;
}
