import React, { useState, useMemo } from 'react';
import { html } from '../html.js';
import { QuestionCard } from '../components/QuestionCard.js';
import { getTrapBadgeStyle } from '../utils/scoring.js';
import {
  BookmarkCheck,
  CheckCircle2,
  ShieldAlert,
  Sparkles,
  Filter,
} from 'lucide-react';

export function MistakeNotebook({
  manifest,
  questionsByChapter,
  appState,
  onUpdateMistakeState,
  onRecordAnswer,
  onToggleBookmark,
  onToggleMastered,
}) {
  const mState = appState.mistakeState || {};
  const chapterFilter = mState.chapterFilter || 'ALL';
  const trapFilter = mState.trapFilter || 'ALL';
  const statusFilter = mState.statusFilter || 'ACTIVE';
  const notesFilter = mState.notesFilter || 'ALL';
  const setChapterFilter = (val) => {
    setRedoSessions({});
    onUpdateMistakeState && onUpdateMistakeState({ chapterFilter: val });
  };
  const setTrapFilter = (val) => {
    setRedoSessions({});
    onUpdateMistakeState && onUpdateMistakeState({ trapFilter: val });
  };
  const setStatusFilter = (val) => {
    setRedoSessions({});
    onUpdateMistakeState && onUpdateMistakeState({ statusFilter: val });
  };
  const setNotesFilter = (val) => {
    setRedoSessions({});
    onUpdateMistakeState && onUpdateMistakeState({ notesFilter: val });
  };
  const [redoSessions, setRedoSessions] = useState({});

  const allQuestions = useMemo(() => Object.values(questionsByChapter).flat(), [questionsByChapter]);

  // Build notebook entries: any question ever answered wrong OR bookmarked
  const notebookItems = useMemo(() => {
    return allQuestions
      .map((q) => {
        const st = appState.questionStats[q.id] || null;
        const everWrong = !!(st && st.everWrong);
        const bookmarked = !!appState.bookmarks[q.id];
        const mastered = !!appState.masteredMistakes[q.id];
        const consecutiveCorrect = st ? st.consecutiveCorrect || 0 : 0;
        return { q, st, everWrong, bookmarked, mastered, consecutiveCorrect };
      })
      .filter((item) => item.everWrong || item.bookmarked);
  }, [allQuestions, appState.questionStats, appState.bookmarks, appState.masteredMistakes]);

  const filteredItems = useMemo(() => {
    return notebookItems.filter((item) => {
      if (chapterFilter !== 'ALL' && item.q.chapterId !== chapterFilter) return false;
      if (trapFilter !== 'ALL' && !(item.q.trapTypes || []).includes(trapFilter)) return false;
      if (notesFilter === 'IN_NOTES' && !(item.q.lectureRef && item.q.lectureRef.inNotes)) {
        return false;
      }
      if (notesFilter === 'EXCLUSIVE' && !(item.q.lectureRef && item.q.lectureRef.isExclusive)) {
        return false;
      }
      // Keep items just redone in this session visible so user can always read feedback/explanation
      if (redoSessions[item.q.id]) return true;
      if (statusFilter === 'ACTIVE' && item.mastered) return false;
      if (statusFilter === 'BOOKMARKED' && !item.bookmarked) return false;
      if (statusFilter === 'MASTERED' && !item.mastered) return false;
      return true;
    });
  }, [notebookItems, chapterFilter, trapFilter, notesFilter, statusFilter, redoSessions]);

  const activeCount = notebookItems.filter((i) => !i.mastered).length;
  const masteredCount = notebookItems.filter((i) => i.mastered).length;
  const bookmarkedCount = notebookItems.filter((i) => i.bookmarked).length;
  const inNotesNotebookCount = notebookItems.filter(
    (i) => i.q.lectureRef && i.q.lectureRef.inNotes
  ).length;
  const exclusiveNotebookCount = notebookItems.filter(
    (i) => i.q.lectureRef && i.q.lectureRef.isExclusive
  ).length;

  return html`
    <div className="space-y-6">
      <!-- Header & Filters -->
      <div className="bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-xl font-extrabold flex items-center gap-2">
              <${ShieldAlert} className="w-5 h-5 text-rose-500" />
              錯題本與陷阱庫（Mistake Notebook）
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
              自動收錄所有答錯及手動收藏的題目。每題重做<strong>連續答對 2 次</strong>後即可標記為「已掌握（Mastered）」！
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs font-mono shrink-0">
            <span className="whitespace-nowrap px-3 py-1.5 rounded-xl bg-rose-100 text-rose-800 dark:bg-rose-950/70 dark:text-rose-300 font-bold">
              待複習 ${activeCount}
            </span>
            <span className="whitespace-nowrap px-3 py-1.5 rounded-xl bg-indigo-100 text-indigo-800 dark:bg-indigo-950/70 dark:text-indigo-300 font-bold">
              已收藏 ${bookmarkedCount}
            </span>
            <span className="whitespace-nowrap px-3 py-1.5 rounded-xl bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300 font-bold">
              已掌握 ${masteredCount}
            </span>
          </div>
        </div>

        <!-- Filter Controls -->
        <div className="flex flex-wrap items-center gap-3 pt-1">
          <div className="inline-flex p-1 rounded-xl bg-slate-100 dark:bg-slate-950/80 border border-slate-200 dark:border-slate-800">
            ${[
              { id: 'ACTIVE', label: `待消滅 (${activeCount})` },
              { id: 'BOOKMARKED', label: `收藏題 (${bookmarkedCount})` },
              { id: 'MASTERED', label: `已掌握 (${masteredCount})` },
              { id: 'ALL', label: `全部 (${notebookItems.length})` },
            ].map(
              (tab) => html`
                <button
                  key=${tab.id}
                  type="button"
                  onClick=${() => setStatusFilter(tab.id)}
                  className=${`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                    statusFilter === tab.id
                      ? 'bg-white dark:bg-slate-800 text-indigo-600 dark:text-indigo-300 shadow-sm'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  ${tab.label}
                </button>
              `
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 ml-auto">
            <${Filter} className="w-4 h-4 text-slate-400" />
            <select
              value=${chapterFilter}
              onChange=${(e) => setChapterFilter(e.target.value)}
              className="text-xs rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 px-3 py-2"
            >
              <option value="ALL">所有章節</option>
              ${manifest.capstonePack &&
              html`<option value=${manifest.capstonePack.id}>★ 跨章綜合大魔王 (Capstone)</option>`}
              ${manifest.chapters
                .filter((c) => c.ready)
                .map(
                  (c) =>
                    html`<option key=${c.id} value=${c.id}>
                      ${c.topicNumber ? `Topic ${String(c.topicNumber).padStart(2, '0')} · ` : '[課外] '}Ch.${c.number} ${c.titleEn}
                    </option>`
                )}
            </select>

            <select
              value=${trapFilter}
              onChange=${(e) => setTrapFilter(e.target.value)}
              className="text-xs rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 px-3 py-2"
            >
              <option value="ALL">全部陷阱類型</option>
              ${Object.entries(manifest.trapTypes).map(
                ([k, meta]) => html`<option key=${k} value=${k}>${meta.labelZh}</option>`
              )}
            </select>
          </div>
        </div>

        <!-- Notes Source Filter Row -->
        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100 dark:border-slate-800/80 text-xs">
          <span className="font-bold text-slate-500 dark:text-slate-400">Notes 篩選：</span>
          ${[
            { id: 'ALL', label: `全部錯題 (${notebookItems.length})`, style: 'indigo' },
            { id: 'IN_NOTES', label: `僅 Notes 涵蓋題 (${inNotesNotebookCount})`, style: 'teal' },
            { id: 'EXCLUSIVE', label: `只刷教授獨家／深化題 (${exclusiveNotebookCount})`, style: 'amber' },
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

      <!-- Empty State -->
      ${filteredItems.length === 0
        ? html`
            <div className="bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 rounded-2xl p-12 text-center space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mx-auto">
                <${BookmarkCheck} className="w-6 h-6" />
              </div>
              <h3 className="font-bold text-base">
                ${notebookItems.length === 0
                  ? '目前錯題本是空的！'
                  : '這個篩選分類下沒有題目'}
              </h3>
              <p className="text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto">
                ${notebookItems.length === 0
                  ? '前往「Exam-Style Drill」或「Timed Mock Exam」開始操練，任何答錯或按下「收藏」的題目都會自動出現在這裡。'
                  : '可以切換上方頁籤或清除章節／陷阱篩選條件查看其他題目。'}
              </p>
            </div>
          `
        : html`
            <div className="space-y-5">
              ${filteredItems.map(({ q, mastered, consecutiveCorrect }) => {
                const sub = redoSessions[q.id];
                const canMaster = consecutiveCorrect >= 2;
                return html`
                  <div key=${q.id} className="space-y-2">
                    <!-- Mastery & Trap Strip -->
                    <div className="flex flex-wrap items-center justify-between gap-2 px-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        ${(q.trapTypes || []).map((tk) => {
                          const meta = manifest.trapTypes[tk];
                          return html`
                            <span
                              key=${tk}
                              className=${`text-[11px] font-semibold px-2.5 py-0.5 rounded-full border ${getTrapBadgeStyle(
                                meta ? meta.color : 'indigo'
                              )}`}
                            >
                              ${meta ? meta.labelZh : tk}
                            </span>
                          `;
                        })}
                      </div>

                      <div className="flex items-center gap-2">
                        ${canMaster &&
                        !mastered &&
                        html`<span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                          <${Sparkles} className="w-3.5 h-3.5" />
                          已連對 2 次，可標記已掌握！
                        </span>`}
                        <button
                          type="button"
                          onClick=${() => onToggleMastered(q.id)}
                          disabled=${!mastered && !canMaster}
                          title=${!mastered && !canMaster
                            ? '請先重做此題並連續答對 2 次以解鎖「已掌握」'
                            : '切換掌握狀態'}
                          className=${`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-semibold border transition ${
                            mastered
                              ? 'bg-emerald-600 text-white border-emerald-600 hover:bg-emerald-500'
                              : canMaster
                              ? 'bg-emerald-50 text-emerald-800 border-emerald-400 dark:bg-emerald-950/60 dark:text-emerald-300 hover:bg-emerald-100'
                              : 'bg-slate-100 dark:bg-slate-900 text-slate-400 dark:text-slate-600 border-slate-200 dark:border-slate-800 cursor-not-allowed'
                          }`}
                        >
                          <${CheckCircle2} className="w-3.5 h-3.5" />
                          ${mastered
                            ? '已掌握（點擊移回待複習）'
                            : canMaster
                            ? '標記為「已掌握」'
                            : `答對 ${consecutiveCorrect}/2 次解鎖已掌握`}
                        </button>
                      </div>
                    </div>

                    <${QuestionCard}
                      key=${q.id}
                      question=${q}
                      indexLabel=${`${q.chapterId.toUpperCase()} · ${q.id}`}
                      mode="drill"
                      selected=${sub ? sub.selected : []}
                      noneSelectedMarked=${!!sub && q.part === 'II' && sub.selected.length === 0}
                      submitted=${!!sub}
                      isBookmarked=${!!appState.bookmarks[q.id]}
                      mistakeStreak=${Math.min(2, consecutiveCorrect)}
                      trapMeta=${manifest.trapTypes}
                      onSubmit=${(selectedIds, graded) => {
                        setRedoSessions((prev) => ({
                          ...prev,
                          [q.id]: { selected: selectedIds, graded },
                        }));
                        onRecordAnswer(q, selectedIds, graded);
                      }}
                      onRetry=${() => {
                        setRedoSessions((prev) => {
                          const copy = { ...prev };
                          delete copy[q.id];
                          return copy;
                        });
                      }}
                      onToggleBookmark=${() => onToggleBookmark(q.id)}
                    />
                  </div>
                `;
              })}
            </div>
          `}
    </div>
  `;
}
