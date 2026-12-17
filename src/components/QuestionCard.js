import React, { useState, useEffect } from 'react';
import { html } from '../html.js';
import {
  Bookmark,
  Flag,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Sparkles,
  RotateCcw,
  ShieldAlert,
  Ban,
  BookOpen,
} from 'lucide-react';
import { gradeQuestion, getTrapBadgeStyle } from '../utils/scoring.js';

export function QuestionCard({
  question,
  indexLabel,
  mode = 'drill', // 'drill' | 'mock' | 'review'
  selected = [],
  noneSelectedMarked = false,
  submitted = false,
  isBookmarked = false,
  isFlagged = false,
  trapMeta = {},
  mistakeStreak = null, // optional number (0, 1, 2) for Mistake Notebook
  onSelectChange,
  onToggleNoneSelected,
  onSubmit,
  onRetry,
  onToggleBookmark,
  onToggleFlag,
}) {
  const isPartII = question.part === 'II' || question.type === 'multi';
  const [localSelected, setLocalSelected] = useState(selected);
  const [localNoneMarked, setLocalNoneMarked] = useState(noneSelectedMarked);
  const [localSubmitted, setLocalSubmitted] = useState(submitted);

  useEffect(() => {
    setLocalSelected(selected);
  }, [question.id, JSON.stringify(selected)]);

  useEffect(() => {
    setLocalNoneMarked(noneSelectedMarked);
  }, [question.id, noneSelectedMarked]);

  useEffect(() => {
    setLocalSubmitted(submitted);
  }, [question.id, submitted]);

  const activeSelected = mode === 'mock' || mode === 'review' ? selected : localSelected;
  const activeNoneMarked = mode === 'mock' ? noneSelectedMarked : localNoneMarked;
  const isGraded = mode === 'review' || localSubmitted;
  const result = isGraded ? gradeQuestion(question, activeSelected) : null;

  const handleOptionClick = (optId) => {
    if (isGraded) return;
    let next;
    if (!isPartII) {
      next = [optId];
    } else {
      if (activeSelected.includes(optId)) {
        next = activeSelected.filter((x) => x !== optId);
      } else {
        next = [...activeSelected, optId];
      }
    }
    if (mode === 'mock') {
      onSelectChange && onSelectChange(next);
      if (isPartII && next.length > 0 && activeNoneMarked) {
        onToggleNoneSelected && onToggleNoneSelected(false);
      }
    } else {
      setLocalSelected(next);
      if (isPartII && next.length > 0) {
        setLocalNoneMarked(false);
        onToggleNoneSelected && onToggleNoneSelected(false);
      }
      onSelectChange && onSelectChange(next);
    }
  };

  const handleToggleNone = () => {
    if (isGraded || !isPartII) return;
    const nextNone = !activeNoneMarked;
    if (mode === 'mock') {
      if (nextNone) onSelectChange && onSelectChange([]);
      onToggleNoneSelected && onToggleNoneSelected(nextNone);
    } else {
      if (nextNone) {
        setLocalSelected([]);
        onSelectChange && onSelectChange([]);
      }
      setLocalNoneMarked(nextNone);
      onToggleNoneSelected && onToggleNoneSelected(nextNone);
    }
  };

  const handleSubmitClick = () => {
    if (!isPartII && activeSelected.length === 0) return;
    if (isPartII && activeSelected.length === 0 && !activeNoneMarked) return;
    setLocalSubmitted(true);
    const graded = gradeQuestion(question, activeSelected);
    onSubmit && onSubmit(activeSelected, graded);
  };

  const handleRetryClick = () => {
    setLocalSelected([]);
    setLocalNoneMarked(false);
    setLocalSubmitted(false);
    onRetry && onRetry();
  };

  const canSubmit = isPartII
    ? activeSelected.length > 0 || activeNoneMarked
    : activeSelected.length > 0;

  const correctSet = new Set(question.correctAnswers || []);
  const selectedSet = new Set(activeSelected);
  const isNoneCorrect = isPartII && correctSet.size === 0;
  const lecRef = question.lectureRef || null;
  const bookRef = question.bookRef || null;
  const lecPagesText =
    lecRef && lecRef.inNotes
      ? lecRef.pages && /^L\d{2}/.test(lecRef.pages)
        ? lecRef.pages
        : `${lecRef.lecture || ''}${lecRef.pages ? ` · ${lecRef.pages}` : ''}`.trim()
      : '';
  const bookDisplayText = bookRef && bookRef.inBook
    ? `${bookRef.section || ''}${bookRef.pages ? ` · ${bookRef.pages}` : ''}`.trim()
    : question.sectionRef || '';

  return html`
    <div className="bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm overflow-hidden transition-all">
      <!-- Top Metadata Header -->
      <div className="px-5 py-3.5 border-b border-slate-100 dark:border-slate-800/80 flex flex-wrap items-center justify-between gap-2 bg-slate-50/70 dark:bg-slate-950/40">
        <div className="flex flex-wrap items-center gap-2">
          ${indexLabel &&
          html`<span className="font-mono text-xs font-semibold px-2.5 py-1 rounded-md bg-slate-200/80 dark:bg-slate-800 text-slate-700 dark:text-slate-200">
            ${indexLabel}
          </span>`}
          <span
            className=${`text-xs font-semibold px-2.5 py-1 rounded-md ${
              isPartII
                ? 'bg-violet-100 text-violet-800 dark:bg-violet-950/70 dark:text-violet-300 border border-violet-200 dark:border-violet-800/60'
                : 'bg-sky-100 text-sky-800 dark:bg-sky-950/70 dark:text-sky-300 border border-sky-200 dark:border-sky-800/60'
            }`}
          >
            ${isPartII ? 'Part II · 多選 (5 選 0–5)' : 'Part I · 單選 (4 選 1)'}
          </span>
          ${isGraded &&
          question.sectionRef &&
          html`<span className="text-xs text-slate-500 dark:text-slate-400">
            ${question.sectionRef}
          </span>`}
          ${lecRef &&
          (lecRef.inNotes
            ? lecRef.isExclusive
              ? html`<span className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-300 dark:bg-amber-950/70 dark:text-amber-200 dark:border-amber-700/80">
                  ★ Notes ${lecRef.lecture} 獨家／深化${lecRef.pages ? ` · ${lecRef.pages}` : ''}
                </span>`
              : html`<span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-teal-100 text-teal-800 border border-teal-200 dark:bg-teal-950/70 dark:text-teal-300 dark:border-teal-800/70">
                  Notes ${lecPagesText}${bookRef && bookRef.inBook ? ' · 課本同步' : ''}
                </span>`
            : html`<span className="inline-flex items-center gap-1 text-[11px] font-medium px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-500 border border-slate-200 dark:bg-slate-800/90 dark:text-slate-400 dark:border-slate-700">
                ${lecRef.label || '課本補充（Notes 未收錄）'}
              </span>`)}
          ${mistakeStreak !== null &&
          html`<span className="text-xs font-medium px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300">
            重做連續答對：${mistakeStreak}/2
          </span>`}
        </div>

        <div className="flex items-center gap-1.5">
          ${mode === 'mock' &&
          html`<button
            type="button"
            onClick=${onToggleFlag}
            className=${`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border transition ${
              isFlagged
                ? 'bg-amber-100 text-amber-800 border-amber-300 dark:bg-amber-950/70 dark:text-amber-300 dark:border-amber-700'
                : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <${Flag} className="w-3.5 h-3.5" />
            ${isFlagged ? '已標記' : '標記'}
          </button>`}

          ${onToggleBookmark &&
          html`<button
            type="button"
            onClick=${onToggleBookmark}
            title="收藏至錯題本與陷阱庫"
            className=${`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border transition ${
              isBookmarked
                ? 'bg-indigo-100 text-indigo-800 border-indigo-300 dark:bg-indigo-950/70 dark:text-indigo-300 dark:border-indigo-700'
                : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <${Bookmark} className=${`w-3.5 h-3.5 ${isBookmarked ? 'fill-current' : ''}`} />
            ${isBookmarked ? '已收藏' : '收藏'}
          </button>`}
        </div>
      </div>

      <!-- Question Body -->
      <div className="p-5 sm:p-6 space-y-5">
        <p className="text-[15.5px] sm:text-base leading-relaxed font-medium text-slate-900 dark:text-slate-100">
          ${question.stem}
        </p>

        <!-- Optional Experimental Data Table (e.g. Milgram / JND) -->
        ${question.table &&
        html`
          <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-700/80">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-100 dark:bg-slate-800/80 text-slate-700 dark:text-slate-200">
                <tr>
                  ${question.table.headers.map(
                    (h, idx) =>
                      html`<th key=${idx} className="px-4 py-2.5 font-semibold">${h}</th>`
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                ${question.table.rows.map(
                  (row, rIdx) => html`
                    <tr key=${rIdx} className="bg-white dark:bg-slate-900/60">
                      ${row.map(
                        (cell, cIdx) =>
                          html`<td
                            key=${cIdx}
                            className=${`px-4 py-2.5 ${
                              cIdx === row.length - 1
                                ? 'font-mono font-semibold text-indigo-600 dark:text-indigo-400'
                                : 'text-slate-700 dark:text-slate-300'
                            }`}
                          >
                            ${cell}
                          </td>`
                      )}
                    </tr>
                  `
                )}
              </tbody>
            </table>
          </div>
        `}

        <!-- Part II Hint Banner -->
        ${isPartII &&
        !isGraded &&
        html`
          <div className="flex items-start gap-2.5 px-3.5 py-2.5 rounded-xl bg-violet-50 dark:bg-violet-950/30 border border-violet-200/80 dark:border-violet-800/50 text-xs text-violet-900 dark:text-violet-200">
            <${ShieldAlert} className="w-4 h-4 shrink-0 mt-0.5 text-violet-600 dark:text-violet-400" />
            <div>
              <strong>Part II 多選規則提醒：</strong>每題可能有多個正確選項，亦可能<strong>全不正確（None are true）</strong>。請把 A–E 視為 5 題獨立是非題逐項判斷；若判定 5 項皆錯，請勾選下方「確認全不選」。
            </div>
          </div>
        `}

        <!-- Options List -->
        <div className="space-y-2.5">
          ${question.options.map((opt) => {
            const isChosen = selectedSet.has(opt.id);
            const isTrue = correctSet.has(opt.id);

            let cardStyle =
              'border-slate-200 dark:border-slate-800 hover:border-indigo-400 dark:hover:border-indigo-500 bg-white dark:bg-slate-900/50';
            if (!isGraded && isChosen) {
              cardStyle =
                'border-indigo-500 bg-indigo-50/70 dark:bg-indigo-950/40 ring-1 ring-indigo-500/40';
            } else if (isGraded) {
              if (isTrue && isChosen) {
                cardStyle =
                  'border-emerald-400 dark:border-emerald-600 bg-emerald-50/70 dark:bg-emerald-950/30';
              } else if (isTrue && !isChosen) {
                cardStyle =
                  'border-amber-400 dark:border-amber-600 bg-amber-50/70 dark:bg-amber-950/30';
              } else if (!isTrue && isChosen) {
                cardStyle =
                  'border-rose-400 dark:border-rose-600 bg-rose-50/70 dark:bg-rose-950/30';
              } else {
                cardStyle =
                  'border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/30 opacity-85';
              }
            }

            return html`
              <button
                key=${opt.id}
                type="button"
                disabled=${isGraded}
                onClick=${() => handleOptionClick(opt.id)}
                className=${`w-full text-left px-4 py-3.5 rounded-xl border transition flex items-start gap-3.5 ${cardStyle} ${
                  isGraded ? 'cursor-default' : 'cursor-pointer'
                }`}
              >
                <span
                  className=${`shrink-0 mt-0.5 w-6 h-6 ${
                    isPartII ? 'rounded-md' : 'rounded-full'
                  } border text-xs font-bold flex items-center justify-center transition ${
                    isChosen
                      ? isGraded
                        ? isTrue
                          ? 'bg-emerald-600 border-emerald-600 text-white'
                          : 'bg-rose-600 border-rose-600 text-white'
                        : 'bg-indigo-600 border-indigo-600 text-white'
                      : isGraded && isTrue
                      ? 'bg-amber-500 border-amber-500 text-white'
                      : 'border-slate-300 dark:border-slate-600 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  ${opt.id}
                </span>
                <span className="flex-1 text-sm sm:text-[15px] leading-relaxed text-slate-800 dark:text-slate-200">
                  ${opt.text}
                </span>
                ${isGraded &&
                html`<span className="shrink-0 mt-0.5">
                  ${isTrue
                    ? html`<${CheckCircle2} className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />`
                    : isChosen
                    ? html`<${XCircle} className="w-5 h-5 text-rose-600 dark:text-rose-400" />`
                    : null}
                </span>`}
              </button>
            `;
          })}

          <!-- Explicit "None are true" toggle for Part II -->
          ${isPartII &&
          !isGraded &&
          html`
            <button
              type="button"
              onClick=${handleToggleNone}
              className=${`w-full text-left px-4 py-3 rounded-xl border-2 border-dashed transition flex items-center gap-3 ${
                activeNoneMarked
                  ? 'border-violet-500 bg-violet-50 dark:bg-violet-950/50 text-violet-900 dark:text-violet-200'
                  : 'border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:border-violet-400 dark:hover:border-violet-600'
              }`}
            >
              <${Ban} className="w-4 h-4 shrink-0" />
              <span className="text-sm font-medium">
                確認「全不選 / None are true」（以上 A–E 五項皆不正確）
              </span>
            </button>
          `}
        </div>

        <!-- Drill Action Bar -->
        ${mode === 'drill' &&
        html`
          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            ${!isGraded
              ? html`
                  <button
                    type="button"
                    disabled=${!canSubmit}
                    onClick=${handleSubmitClick}
                    className=${`px-5 py-2.5 rounded-xl text-sm font-semibold transition ${
                      canSubmit
                        ? 'bg-indigo-600 hover:bg-indigo-500 text-white shadow-sm'
                        : 'bg-slate-200 dark:bg-slate-800 text-slate-400 dark:text-slate-600 cursor-not-allowed'
                    }`}
                  >
                    提交答案並展開逐項解析
                  </button>
                `
              : html`
                  <button
                    type="button"
                    onClick=${handleRetryClick}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                  >
                    <${RotateCcw} className="w-4 h-4" />
                    重新作答此題
                  </button>
                `}
          </div>
        `}

        <!-- Graded Summary & Mandatory Option-by-Option Breakdown -->
        ${isGraded &&
        result &&
        html`
          <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-4">
            <!-- Score Result Banner -->
            <div
              className=${`rounded-xl p-4 border ${
                result.isStrictCorrect
                  ? 'bg-emerald-50/80 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800/60'
                  : 'bg-rose-50/80 dark:bg-rose-950/30 border-rose-200 dark:border-rose-800/60'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  ${result.isStrictCorrect
                    ? html`<${CheckCircle2} className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />`
                    : html`<${AlertTriangle} className="w-5 h-5 text-rose-600 dark:text-rose-400" />`}
                  <div>
                    <p
                      className=${`font-bold text-sm ${
                        result.isStrictCorrect
                          ? 'text-emerald-900 dark:text-emerald-200'
                          : 'text-rose-900 dark:text-rose-200'
                      }`}
                    >
                      ${result.isStrictCorrect
                        ? '完全答對！'
                        : isNoneCorrect
                        ? '答錯了！本題為「全不選（None are true）」陷阱題'
                        : '答錯了！已自動收錄至錯題本'}
                    </p>
                    <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                      你的作答：
                      <strong className="font-mono text-slate-800 dark:text-slate-200">
                        ${activeSelected.length > 0 ? activeSelected.join(', ') : '全不選 (None)'}
                      </strong>
                      <span className="mx-2">·</span>
                      標準答案：
                      <strong className="font-mono text-emerald-700 dark:text-emerald-300">
                        ${question.correctAnswers.length > 0
                          ? question.correctAnswers.join(', ')
                          : '全不選 (None are true)'}
                      </strong>
                    </p>
                  </div>
                </div>

                <!-- Part II Dual Scoring Display (Strict + Per-Option) -->
                ${isPartII &&
                html`
                  <div className="flex items-center gap-2.5">
                    <div className="px-3 py-1.5 rounded-lg bg-white/90 dark:bg-slate-900/90 border border-slate-200 dark:border-slate-700 text-center">
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">全對才得分</div>
                      <div
                        className=${`font-mono font-bold text-sm ${
                          result.isStrictCorrect
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-rose-600 dark:text-rose-400'
                        }`}
                      >
                        ${result.strictScore} / 1 (${result.strictScore * 100}%)
                      </div>
                    </div>
                    <div className="px-3 py-1.5 rounded-lg bg-white/90 dark:bg-slate-900/90 border border-slate-200 dark:border-slate-700 text-center">
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">逐項得分參考</div>
                      <div className="font-mono font-bold text-sm text-indigo-600 dark:text-indigo-400">
                        ${result.perOptionCorrect} / ${result.perOptionTotal} (${Math.round(
                          result.perOptionRatio * 100
                        )}%)
                      </div>
                    </div>
                  </div>
                `}
              </div>
            </div>

            <!-- Option-by-Option Breakdown -->
            <div className="space-y-2.5">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                逐個選項解析（Option-by-Option Breakdown）
              </h4>
              <div className="space-y-2">
                ${question.options.map((opt) => {
                  const isTrue = correctSet.has(opt.id);
                  const isChosen = selectedSet.has(opt.id);
                  const trapInfo = opt.trapType && trapMeta[opt.trapType];

                  return html`
                    <div
                      key=${opt.id}
                      className=${`p-3.5 rounded-xl border text-sm ${
                        isTrue
                          ? 'bg-emerald-50/40 dark:bg-emerald-950/20 border-emerald-200/80 dark:border-emerald-900/60'
                          : isChosen
                          ? 'bg-rose-50/50 dark:bg-rose-950/25 border-rose-200 dark:border-rose-900/70'
                          : 'bg-slate-50/70 dark:bg-slate-950/40 border-slate-200/80 dark:border-slate-800'
                      }`}
                    >
                      <div className="flex flex-wrap items-center gap-2 mb-1.5">
                        <span
                          className=${`font-mono text-xs font-bold px-2 py-0.5 rounded ${
                            isTrue
                              ? 'bg-emerald-600 text-white'
                              : 'bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                          }`}
                        >
                          ${opt.id}
                        </span>
                        <span
                          className=${`text-xs font-semibold ${
                            isTrue
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : 'text-rose-700 dark:text-rose-400'
                          }`}
                        >
                          ${isTrue ? '正確選項' : '錯誤選項'}
                        </span>
                        ${isChosen &&
                        html`<span className="text-[11px] px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-800 dark:bg-indigo-950 dark:text-indigo-300 font-medium">
                          你選了此項
                        </span>`}
                        ${isTrue &&
                        !isChosen &&
                        html`<span className="text-[11px] px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300 font-medium">
                          漏選此項
                        </span>`}
                        ${trapInfo &&
                        html`<span
                          className=${`text-[11px] px-2 py-0.5 rounded-full border font-medium ${getTrapBadgeStyle(
                            trapInfo.color
                          )}`}
                        >
                          陷阱：${trapInfo.labelZh}
                        </span>`}
                      </div>
                      <p className="text-slate-700 dark:text-slate-300 leading-relaxed">
                        ${opt.explanationZh}
                      </p>
                    </div>
                  `;
                })}
              </div>
            </div>

            <!-- Takeaway Callout -->
            ${question.takeawayZh &&
            html`
              <div className="flex items-start gap-2.5 p-3.5 rounded-xl bg-indigo-50/70 dark:bg-indigo-950/30 border border-indigo-200/80 dark:border-indigo-800/50 text-sm text-indigo-950 dark:text-indigo-200">
                <${Sparkles} className="w-4 h-4 shrink-0 mt-0.5 text-indigo-600 dark:text-indigo-400" />
                <div>
                  <span className="font-bold">考點速記：</span>
                  ${question.takeawayZh}
                </div>
              </div>
            `}

            <!-- Dual Source Reference Box (Post-Answer Lecture Notes + OpenStax Textbook) -->
            ${(lecRef || bookRef) &&
            html`
              <div className="p-3.5 rounded-xl bg-slate-50/90 dark:bg-slate-950/60 border border-slate-200/90 dark:border-slate-800 text-xs sm:text-[13px] space-y-2">
                <div className="flex items-center gap-1.5 font-bold text-slate-700 dark:text-slate-200">
                  <${BookOpen} className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" />
                  教材出處定位（講義 × OpenStax 課本對照）
                </div>
                <div className="space-y-1.5 pl-0.5">
                  <div className="flex flex-wrap items-baseline gap-2">
                    <span
                      className=${`inline-flex items-center px-2 py-0.5 rounded font-semibold text-[11px] shrink-0 ${
                        lecRef && lecRef.inNotes
                          ? lecRef.isExclusive
                            ? 'bg-amber-100 text-amber-900 dark:bg-amber-950/80 dark:text-amber-200'
                            : 'bg-teal-100 text-teal-800 dark:bg-teal-950/80 dark:text-teal-300'
                          : 'bg-slate-200/80 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
                      }`}
                    >
                      ${lecRef && lecRef.inNotes
                        ? lecRef.isExclusive
                          ? '上堂講義（獨家／深化）'
                          : '上堂講義（優先）'
                        : '上堂講義'}
                    </span>
                    <span className="text-slate-700 dark:text-slate-300 font-medium">
                      ${lecRef && lecRef.inNotes
                        ? lecRef.isExclusive
                          ? `★ Notes ${lecRef.lecture} 獨家／深化${lecRef.pages ? ` · ${lecRef.pages}` : ''}`
                          : `Notes ${lecPagesText}`
                        : (lecRef && lecRef.label) || '12 份課堂 Notes 未收錄'}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-baseline gap-2">
                    <span className="inline-flex items-center px-2 py-0.5 rounded font-semibold text-[11px] shrink-0 bg-sky-100 text-sky-800 dark:bg-sky-950/80 dark:text-sky-300">
                      ${lecRef && lecRef.inNotes && bookRef && bookRef.inBook
                        ? '對照課本（延伸）'
                        : bookRef && bookRef.inBook
                        ? '課本出處（OpenStax 2e）'
                        : '課本狀態'}
                    </span>
                    <span className="text-slate-700 dark:text-slate-300">
                      ${bookRef && bookRef.inBook
                        ? html`<span className="font-medium">OpenStax Psychology 2e · </span><span className="font-mono text-sky-700 dark:text-sky-300 font-semibold">${bookDisplayText}</span>`
                        : (bookRef && bookRef.note) || 'OpenStax 課本未收錄或未展開此考點（以課堂講義為準）'}
                    </span>
                  </div>
                </div>
              </div>
            `}
          </div>
        `}
      </div>
    </div>
  `;
}
