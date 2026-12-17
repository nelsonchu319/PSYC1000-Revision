import React, { useState, useMemo, useEffect, useCallback } from 'react';
import { html } from '../html.js';
import { QuestionCard } from '../components/QuestionCard.js';
import { gradeQuestion } from '../utils/scoring.js';
import {
  Filter,
  CheckCircle2,
  Layers,
  Sparkles,
  X,
  Maximize2,
  List,
  ChevronLeft,
  ChevronRight,
  Keyboard,
} from 'lucide-react';

export function ExamDrill({
  manifest,
  questionsByChapter,
  selectedChapterId,
  onSelectChapter,
  appState,
  onUpdateDrillState,
  onRecordAnswer,
  onToggleBookmark,
  navIntent,
}) {
  const drillState = appState.drillState || {};
  const partFilter = drillState.partFilter || 'ALL';
  const statusFilter = drillState.statusFilter || 'ALL';
  const notesFilter = drillState.notesFilter || 'ALL';
  const viewMode = drillState.viewMode || 'focus';
  const focusIndexByChapter = drillState.focusIndexByChapter || {};
  const draftSelections = drillState.draftSelections || {};
  const draftNoneMarked = drillState.draftNoneMarked || {};
  const retryingIds = drillState.retryingIds || {};

  const [focusedQuestionId, setFocusedQuestionId] = useState(null);
  // Keep questions submitted during this filter view visible so user can read explanation
  const [justSubmittedIds, setJustSubmittedIds] = useState({});

  const readyChapters = manifest.chapters.filter((c) => c.ready);
  const capstonePack = manifest.capstonePack || null;
  const capstoneQuestions = (capstonePack && questionsByChapter[capstonePack.id]) || [];
  const isCapstone = capstonePack && selectedChapterId === capstonePack.id;
  const currentChapter = isCapstone
    ? null
    : readyChapters.find((c) => c.id === selectedChapterId) || readyChapters[0];
  const activeKey = isCapstone ? capstonePack.id : currentChapter ? currentChapter.id : '';
  const chapterQuestions = (activeKey && questionsByChapter[activeKey]) || [];

  const setFocusIndex = useCallback(
    (indexOrUpdater) => {
      if (!activeKey || !onUpdateDrillState) return;
      onUpdateDrillState((prev) => {
        const curMap = prev.focusIndexByChapter || {};
        const cur = curMap[activeKey] || 0;
        const nextVal =
          typeof indexOrUpdater === 'function' ? indexOrUpdater(cur) : indexOrUpdater;
        return {
          ...prev,
          focusIndexByChapter: {
            ...curMap,
            [activeKey]: Math.max(0, nextVal),
          },
        };
      });
    },
    [activeKey, onUpdateDrillState]
  );

  const setPartFilter = (val) => {
    setJustSubmittedIds({});
    onUpdateDrillState &&
      onUpdateDrillState((prev) => ({
        ...prev,
        partFilter: val,
        focusIndexByChapter: { ...(prev.focusIndexByChapter || {}), [activeKey]: 0 },
      }));
  };

  const setStatusFilter = (val) => {
    setJustSubmittedIds({});
    onUpdateDrillState &&
      onUpdateDrillState((prev) => ({
        ...prev,
        statusFilter: val,
        focusIndexByChapter: { ...(prev.focusIndexByChapter || {}), [activeKey]: 0 },
      }));
  };

  const setNotesFilter = (val) => {
    setJustSubmittedIds({});
    onUpdateDrillState &&
      onUpdateDrillState((prev) => ({
        ...prev,
        notesFilter: val,
        focusIndexByChapter: { ...(prev.focusIndexByChapter || {}), [activeKey]: 0 },
      }));
  };

  const setViewMode = (val) => {
    onUpdateDrillState && onUpdateDrillState({ viewMode: val });
  };

  useEffect(() => {
    if (navIntent && navIntent.questionId) {
      setFocusedQuestionId(navIntent.questionId);
      setJustSubmittedIds({});
      onUpdateDrillState &&
        onUpdateDrillState((prev) => ({
          ...prev,
          partFilter: 'ALL',
          statusFilter: 'ALL',
          notesFilter: 'ALL',
        }));
    } else {
      setFocusedQuestionId(null);
    }
  }, [navIntent, onUpdateDrillState]);

  const part1Count = chapterQuestions.filter((q) => q.part === 'I').length;
  const part2Count = chapterQuestions.filter((q) => q.part === 'II').length;
  const inNotesCount = chapterQuestions.filter((q) => q.lectureRef && q.lectureRef.inNotes).length;
  const exclusiveCount = chapterQuestions.filter(
    (q) => q.lectureRef && q.lectureRef.isExclusive
  ).length;

  const syllabusPostChapters = useMemo(
    () =>
      readyChapters
        .filter((c) => c.finalWeightGroup === 'part2_post_midterm')
        .sort((a, b) => (a.topicNumber || 99) - (b.topicNumber || 99)),
    [readyChapters]
  );
  const syllabusMidChapters = useMemo(
    () =>
      readyChapters
        .filter((c) => c.finalWeightGroup === 'part1_midterm')
        .sort((a, b) => (a.topicNumber || 99) - (b.topicNumber || 99)),
    [readyChapters]
  );
  const extraChapters = useMemo(
    () => readyChapters.filter((c) => !c.inSyllabus).sort((a, b) => a.number - b.number),
    [readyChapters]
  );

  const filtered = useMemo(() => {
    return chapterQuestions.filter((q) => {
      if (focusedQuestionId && q.id !== focusedQuestionId) return false;
      if (partFilter !== 'ALL' && q.part !== partFilter) return false;
      if (notesFilter === 'IN_NOTES' && !(q.lectureRef && q.lectureRef.inNotes)) return false;
      if (notesFilter === 'EXCLUSIVE' && !(q.lectureRef && q.lectureRef.isExclusive)) return false;
      const st = appState.questionStats[q.id];
      if (statusFilter === 'UNANSWERED' && st && st.attempts > 0 && !justSubmittedIds[q.id]) {
        return false;
      }
      if (statusFilter === 'WRONG' && !(st && st.lastWrong) && !justSubmittedIds[q.id]) {
        return false;
      }
      return true;
    });
  }, [
    chapterQuestions,
    focusedQuestionId,
    partFilter,
    notesFilter,
    statusFilter,
    appState.questionStats,
    justSubmittedIds,
  ]);

  const rawFocusIndex = focusedQuestionId ? 0 : focusIndexByChapter[activeKey] || 0;
  const safeFocusIndex = filtered.length > 0 ? Math.min(rawFocusIndex, filtered.length - 1) : 0;
  const activeQuestion = filtered[safeFocusIndex] || null;

  // Derive persisted submitted state from appState.questionStats unless user clicked Retry
  const getSubmissionInfo = useCallback(
    (q) => {
      const st = appState.questionStats[q.id];
      if (st && st.attempts > 0 && !retryingIds[q.id]) {
        const sel = Array.isArray(st.lastSelected) ? st.lastSelected : [];
        return {
          selected: sel,
          graded: gradeQuestion(q, sel),
          attempts: st.attempts,
          lastAttemptAt: st.lastAttemptAt,
        };
      }
      return null;
    },
    [appState.questionStats, retryingIds]
  );

  const handleSubmitQuestion = useCallback(
    (q, selectedIds, graded) => {
      const g = graded || gradeQuestion(q, selectedIds);
      setJustSubmittedIds((prev) => ({ ...prev, [q.id]: true }));
      onRecordAnswer(q, selectedIds, g);
    },
    [onRecordAnswer]
  );

  const handleRetryQuestion = useCallback(
    (qId) => {
      if (!onUpdateDrillState) return;
      onUpdateDrillState((prev) => ({
        ...prev,
        retryingIds: { ...(prev.retryingIds || {}), [qId]: true },
        draftSelections: { ...(prev.draftSelections || {}), [qId]: [] },
        draftNoneMarked: { ...(prev.draftNoneMarked || {}), [qId]: false },
      }));
    },
    [onUpdateDrillState]
  );

  const handleDraftSelectChange = useCallback(
    (qId, nextSel) => {
      if (!onUpdateDrillState) return;
      onUpdateDrillState((prev) => ({
        ...prev,
        draftSelections: { ...(prev.draftSelections || {}), [qId]: nextSel },
      }));
    },
    [onUpdateDrillState]
  );

  const handleDraftNoneToggle = useCallback(
    (qId, val) => {
      if (!onUpdateDrillState) return;
      onUpdateDrillState((prev) => ({
        ...prev,
        draftNoneMarked: { ...(prev.draftNoneMarked || {}), [qId]: !!val },
      }));
    },
    [onUpdateDrillState]
  );

  // Keyboard shortcuts in Focus Mode
  useEffect(() => {
    if (viewMode !== 'focus' || !activeQuestion) return;

    const onKeyDown = (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (document.querySelector('[data-modal-open="true"]')) return;
      const tag = (e.target && e.target.tagName) || '';
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      const q = activeQuestion;
      const sub = getSubmissionInfo(q);
      const isSubmitted = !!sub;
      const isPartII = q.part === 'II' || q.type === 'multi';
      const curSel = draftSelections[q.id] || [];
      const curNone = !!draftNoneMarked[q.id];
      const key = e.key.toLowerCase();

      if (key === 'arrowleft') {
        e.preventDefault();
        setFocusIndex((i) => Math.max(0, i - 1));
        return;
      }
      if (key === 'arrowright') {
        e.preventDefault();
        setFocusIndex((i) => Math.min(filtered.length - 1, i + 1));
        return;
      }
      if (key === 's') {
        e.preventDefault();
        onToggleBookmark(q.id);
        return;
      }
      if (key === 'r' && isSubmitted) {
        e.preventDefault();
        handleRetryQuestion(q.id);
        return;
      }
      if (key === 'enter') {
        e.preventDefault();
        if (!isSubmitted) {
          const canSub = isPartII ? curSel.length > 0 || curNone : curSel.length > 0;
          if (canSub) {
            handleSubmitQuestion(q, curSel, gradeQuestion(q, curSel));
          }
        } else if (safeFocusIndex < filtered.length - 1) {
          setFocusIndex((i) => Math.min(filtered.length - 1, i + 1));
        }
        return;
      }

      if (isSubmitted) return;

      if ((key === 'n' || key === '0') && isPartII) {
        e.preventDefault();
        const nextNone = !curNone;
        handleDraftNoneToggle(q.id, nextNone);
        if (nextNone) {
          handleDraftSelectChange(q.id, []);
        }
        return;
      }

      const keyToIdx = { a: 0, '1': 0, b: 1, '2': 1, c: 2, '3': 2, d: 3, '4': 3, e: 4, '5': 4 };
      if (key in keyToIdx) {
        const opt = (q.options || [])[keyToIdx[key]];
        if (!opt) return;
        e.preventDefault();
        if (!isPartII) {
          handleDraftSelectChange(q.id, [opt.id]);
        } else {
          handleDraftNoneToggle(q.id, false);
          const list = draftSelections[q.id] || [];
          const next = list.includes(opt.id)
            ? list.filter((x) => x !== opt.id)
            : [...list, opt.id];
          handleDraftSelectChange(q.id, next);
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    viewMode,
    activeQuestion,
    safeFocusIndex,
    filtered.length,
    getSubmissionInfo,
    draftSelections,
    draftNoneMarked,
    setFocusIndex,
    onToggleBookmark,
    handleRetryQuestion,
    handleSubmitQuestion,
    handleDraftSelectChange,
    handleDraftNoneToggle,
  ]);

  const answeredInChapter = chapterQuestions.filter(
    (q) => appState.questionStats[q.id] && appState.questionStats[q.id].attempts > 0
  ).length;

  const renderCard = (q, idxLabel) => {
    const sub = getSubmissionInfo(q);
    const sel = sub ? sub.selected : draftSelections[q.id] || [];
    const noneMarked = sub
      ? q.part === 'II' && sub.selected.length === 0
      : !!draftNoneMarked[q.id];

    return html`
      <${QuestionCard}
        key=${q.id}
        question=${q}
        indexLabel=${idxLabel}
        mode="drill"
        selected=${sel}
        noneSelectedMarked=${noneMarked}
        submitted=${!!sub}
        isBookmarked=${!!appState.bookmarks[q.id]}
        trapMeta=${manifest.trapTypes}
        onSelectChange=${(nextSel) => handleDraftSelectChange(q.id, nextSel)}
        onToggleNoneSelected=${(val) => handleDraftNoneToggle(q.id, val)}
        onSubmit=${(selectedIds, graded) => handleSubmitQuestion(q, selectedIds, graded)}
        onRetry=${() => handleRetryQuestion(q.id)}
        onToggleBookmark=${() => onToggleBookmark(q.id)}
      />
    `;
  };

  return html`
    <div className="space-y-6">
      <!-- Top Control Bar -->
      <div className="bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <select
                value=${activeKey}
                onChange=${(e) => {
                  setFocusedQuestionId(null);
                  setJustSubmittedIds({});
                  onSelectChapter(e.target.value);
                }}
                className="text-sm font-bold bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-slate-900 dark:text-slate-100"
              >
                ${capstonePack &&
                capstoneQuestions.length > 0 &&
                html`<optgroup label="跨章節綜合大魔王">
                  <option value=${capstonePack.id}>
                    ★ 跨章綜合大魔王 (${capstoneQuestions.length} 題 · Cross-Chapter Capstone)
                  </option>
                </optgroup>`}
                <optgroup label="Topics 7–12（Post-Midterm 重點 · 佔 Final 60–65%）">
                  ${syllabusPostChapters.map(
                    (ch) => html`
                      <option key=${ch.id} value=${ch.id}>
                        Topic ${String(ch.topicNumber).padStart(2, '0')} (${ch.lectureLabel}) · Ch.${String(ch.number).padStart(2, '0')} ${ch.titleEn} (${ch.titleZh})
                      </option>
                    `
                  )}
                </optgroup>
                <optgroup label="Topics 1–6（Midterm 範圍 · 佔 Final 35–40%）">
                  ${syllabusMidChapters.map(
                    (ch) => html`
                      <option key=${ch.id} value=${ch.id}>
                        Topic ${String(ch.topicNumber).padStart(2, '0')} (${ch.lectureLabel}) · Ch.${String(ch.number).padStart(2, '0')} ${ch.titleEn} (${ch.titleZh})
                      </option>
                    `
                  )}
                </optgroup>
                <optgroup label="課外補充章節（非官方 12 課主範圍）">
                  ${extraChapters.map(
                    (ch) => html`
                      <option key=${ch.id} value=${ch.id}>
                        [課外] Ch.${String(ch.number).padStart(2, '0')} ${ch.titleEn} (${ch.titleZh})
                      </option>
                    `
                  )}
                </optgroup>
              </select>
              <span className="inline-flex items-center gap-1.5 text-xs font-mono px-2.5 py-1 rounded-full bg-indigo-100 text-indigo-800 dark:bg-indigo-950/70 dark:text-indigo-300 font-semibold">
                <${CheckCircle2} className="w-3.5 h-3.5" />
                已練 ${answeredInChapter} / ${chapterQuestions.length} 題
              </span>
              ${capstonePack &&
              capstoneQuestions.length > 0 &&
              !isCapstone &&
              html`<button
                type="button"
                onClick=${() => {
                  setFocusedQuestionId(null);
                  setJustSubmittedIds({});
                  onSelectChapter(capstonePack.id);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-gradient-to-r from-violet-600 to-fuchsia-600 hover:opacity-95 text-white shadow-sm transition"
              >
                <${Sparkles} className="w-3.5 h-3.5" />
                挑戰跨章綜合大魔王 (${capstoneQuestions.length} 題)
              </button>`}
            </div>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
              ${isCapstone
                ? capstonePack.descriptionZh
                : html`嚴格區分 <strong>Part I（4 選 1 單選）</strong> 與 <strong>Part II（5 選多，含全不選陷阱）</strong>。所有作答紀錄、停在題號與解析狀態皆自動儲存，重開頁面即可接續。`}
            </p>
          </div>

          <!-- View Mode Toggle: Focus vs. List -->
          <div className="inline-flex self-start p-1 rounded-xl bg-slate-100 dark:bg-slate-950/80 border border-slate-200 dark:border-slate-800 shrink-0">
            <button
              type="button"
              onClick=${() => setViewMode('focus')}
              className=${`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                viewMode === 'focus'
                  ? 'bg-white dark:bg-slate-800 text-indigo-600 dark:text-indigo-300 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              <${Maximize2} className="w-3.5 h-3.5" />
              單題專注
            </button>
            <button
              type="button"
              onClick=${() => setViewMode('list')}
              className=${`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                viewMode === 'list'
                  ? 'bg-white dark:bg-slate-800 text-indigo-600 dark:text-indigo-300 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              <${List} className="w-3.5 h-3.5" />
              全部展開
            </button>
          </div>
        </div>

        ${focusedQuestionId &&
        html`
          <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-800 text-xs text-indigo-900 dark:text-indigo-200">
            <span>
              已從全站搜尋精準定位至題目 <strong className="font-mono">${focusedQuestionId}</strong>
            </span>
            <button
              type="button"
              onClick=${() => setFocusedQuestionId(null)}
              className="inline-flex items-center gap-1 font-bold text-indigo-700 dark:text-indigo-300 hover:underline"
            >
              <${X} className="w-3.5 h-3.5" />
              顯示本單元全部 ${chapterQuestions.length} 題
            </button>
          </div>
        `}

        <!-- Part & Status Filters -->
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="inline-flex p-1 rounded-xl bg-slate-100 dark:bg-slate-950/80 border border-slate-200 dark:border-slate-800">
            ${[
              { id: 'ALL', label: `全部題型 (${chapterQuestions.length})` },
              { id: 'I', label: `Part I 單選 (${part1Count})` },
              { id: 'II', label: `Part II 多選 (${part2Count})` },
            ].map(
              (btn) => html`
                <button
                  key=${btn.id}
                  type="button"
                  onClick=${() => setPartFilter(btn.id)}
                  className=${`px-3.5 py-1.5 rounded-lg text-xs sm:text-sm font-semibold transition ${
                    partFilter === btn.id
                      ? 'bg-white dark:bg-slate-800 text-indigo-600 dark:text-indigo-300 shadow-sm'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  ${btn.label}
                </button>
              `
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <${Filter} className="w-4 h-4 text-slate-400" />
            ${[
              { id: 'ALL', label: '全部狀態' },
              { id: 'UNANSWERED', label: '僅未作答' },
              { id: 'WRONG', label: '僅上次答錯' },
            ].map(
              (f) => html`
                <button
                  key=${f.id}
                  type="button"
                  onClick=${() => setStatusFilter(f.id)}
                  className=${`px-3 py-1.5 rounded-lg font-medium border transition ${
                    statusFilter === f.id
                      ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900 border-transparent'
                      : 'bg-white dark:bg-slate-950 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-800'
                  }`}
                >
                  ${f.label}
                </button>
              `
            )}
          </div>
        </div>

        <!-- Notes Coverage Filter Row (Extra #1) -->
        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100 dark:border-slate-800/80 text-xs">
          <span className="font-bold text-slate-500 dark:text-slate-400">Notes 篩選：</span>
          ${[
            { id: 'ALL', label: `全部題目 (${chapterQuestions.length})`, style: 'indigo' },
            { id: 'IN_NOTES', label: `僅 Notes 涵蓋題 (${inNotesCount})`, style: 'teal' },
            { id: 'EXCLUSIVE', label: `只刷教授獨家／深化題 (${exclusiveCount})`, style: 'amber' },
          ].map((nf) => {
            const active = notesFilter === nf.id;
            const activeCls =
              nf.style === 'amber'
                ? 'bg-amber-500 text-white border-amber-500 shadow-sm'
                : nf.style === 'teal'
                ? 'bg-teal-600 text-white border-teal-600 shadow-sm'
                : 'bg-indigo-600 text-white border-indigo-600 shadow-sm';
            return html`
              <button
                key=${nf.id}
                type="button"
                onClick=${() => setNotesFilter(nf.id)}
                className=${`px-3 py-1.5 rounded-lg font-semibold border transition ${
                  active
                    ? activeCls
                    : 'bg-white dark:bg-slate-950 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:border-indigo-400'
                }`}
              >
                ${nf.label}
              </button>
            `;
          })}
        </div>
      </div>

      <!-- Questions Body -->
      ${filtered.length === 0
        ? html`
            <div className="bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 rounded-2xl p-10 text-center space-y-2">
              <${Layers} className="w-8 h-8 text-slate-400 mx-auto" />
              <p className="font-semibold text-slate-700 dark:text-slate-300">
                目前篩選條件下沒有符合的題目
              </p>
              <button
                type="button"
                onClick=${() => {
                  setFocusedQuestionId(null);
                  setJustSubmittedIds({});
                  onUpdateDrillState &&
                    onUpdateDrillState((prev) => ({
                      ...prev,
                      partFilter: 'ALL',
                      statusFilter: 'ALL',
                      notesFilter: 'ALL',
                      focusIndexByChapter: { ...(prev.focusIndexByChapter || {}), [activeKey]: 0 },
                    }));
                }}
                className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline"
              >
                重設篩選條件
              </button>
            </div>
          `
        : viewMode === 'focus' && activeQuestion
        ? html`
            <div className="space-y-4">
              <!-- Quick Question Number Strip -->
              ${filtered.length > 1 &&
              html`
                <div className="bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 rounded-2xl p-3.5 shadow-sm">
                  <div className="flex flex-wrap items-center gap-1.5">
                    ${filtered.map((q, idx) => {
                      const active = idx === safeFocusIndex;
                      const sub = getSubmissionInfo(q);
                      const st = appState.questionStats[q.id];
                      let pillCls =
                        'bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:border-indigo-400';
                      if (active) {
                        pillCls = 'bg-indigo-600 border-indigo-600 text-white ring-2 ring-indigo-400/50';
                      } else if (sub) {
                        pillCls = sub.graded.isStrictCorrect
                          ? 'bg-emerald-100 dark:bg-emerald-950/60 border-emerald-300 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300'
                          : 'bg-rose-100 dark:bg-rose-950/60 border-rose-300 dark:border-rose-800 text-rose-800 dark:text-rose-300';
                      } else if (st && st.attempts > 0) {
                        pillCls = st.lastWrong
                          ? 'bg-rose-50 dark:bg-rose-950/30 border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-300'
                          : 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-900 text-emerald-700 dark:text-emerald-300';
                      }

                      return html`
                        <button
                          key=${q.id}
                          type="button"
                          onClick=${() => setFocusIndex(idx)}
                          title=${`Q${idx + 1} (${q.part === 'II' ? 'Part II 多選' : 'Part I 單選'})`}
                          className=${`min-w-[34px] h-8 px-2 rounded-lg border font-mono text-xs font-bold transition flex items-center justify-center gap-0.5 ${pillCls}`}
                        >
                          ${idx + 1}
                          ${q.part === 'II' &&
                          html`<span className="text-[9px] opacity-75">II</span>`}
                        </button>
                      `;
                    })}
                  </div>
                </div>
              `}

              ${renderCard(activeQuestion, `Q${safeFocusIndex + 1} / ${filtered.length}`)}

              <!-- Prev / Next Navigation -->
              <div className="flex items-center justify-between gap-3">
                <button
                  type="button"
                  disabled=${safeFocusIndex === 0}
                  onClick=${() => setFocusIndex((i) => Math.max(0, i - 1))}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 text-sm font-semibold disabled:opacity-40 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                >
                  <${ChevronLeft} className="w-4 h-4" />
                  上一題
                </button>

                <span className="font-mono text-xs text-slate-500 dark:text-slate-400">
                  第 <strong className="text-slate-900 dark:text-slate-100">${safeFocusIndex + 1}</strong> / ${filtered.length} 題
                </span>

                <button
                  type="button"
                  disabled=${safeFocusIndex >= filtered.length - 1}
                  onClick=${() => setFocusIndex((i) => Math.min(filtered.length - 1, i + 1))}
                  className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 text-white text-sm font-semibold transition"
                >
                  下一題
                  <${ChevronRight} className="w-4 h-4" />
                </button>
              </div>

              <!-- Keyboard Shortcuts Hint Bar -->
              <div className="px-4 py-2.5 rounded-xl bg-slate-100/80 dark:bg-slate-900/80 border border-slate-200/80 dark:border-slate-800 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                <span className="inline-flex items-center gap-1.5 font-bold text-slate-700 dark:text-slate-300">
                  <${Keyboard} className="w-3.5 h-3.5 text-indigo-500" />
                  鍵盤刷題快捷鍵：
                </span>
                <span><kbd className="px-1.5 py-0.5 rounded bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono">A–E</kbd> / <kbd className="px-1.5 py-0.5 rounded bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono">1–5</kbd> 選選項</span>
                <span><kbd className="px-1.5 py-0.5 rounded bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono">N</kbd> / <kbd className="px-1.5 py-0.5 rounded bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono">0</kbd> Part II 全不選</span>
                <span><kbd className="px-1.5 py-0.5 rounded bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono">Enter</kbd> 提交／下一題</span>
                <span><kbd className="px-1.5 py-0.5 rounded bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono">R</kbd> 重做</span>
                <span><kbd className="px-1.5 py-0.5 rounded bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono">S</kbd> 收藏</span>
                <span><kbd className="px-1.5 py-0.5 rounded bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono">←</kbd> <kbd className="px-1.5 py-0.5 rounded bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono">→</kbd> 換題</span>
              </div>
            </div>
          `
        : html`
            <div className="space-y-5">
              ${filtered.map((q, idx) => renderCard(q, `Q${idx + 1}`))}
            </div>
          `}
    </div>
  `;
}
