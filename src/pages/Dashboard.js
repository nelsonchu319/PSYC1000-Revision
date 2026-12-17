import React from 'react';
import { html } from '../html.js';
import {
  AlertTriangle,
  Target,
  BookOpen,
  CheckCircle2,
  ArrowRight,
  Flame,
  Layers,
  Clock,
  Crosshair,
  GitCompareArrows,
  Database,
  Sparkles,
} from 'lucide-react';

export function Dashboard({
  manifest,
  studyGuides,
  questionsByChapter,
  appState,
  onUpdateState,
  onNavigate,
  onOpenSettings,
}) {
  const rawScopeChapters = manifest.chapters.filter((ch) => {
    if (appState.scopeMode === 'post_midterm') {
      return ch.finalWeightGroup === 'part2_post_midterm';
    }
    if (appState.scopeMode === 'all_book') {
      return true;
    }
    // 'official_final' (default)
    return ch.inSyllabus === true;
  });

  // Sort official syllabus chapters by Topic 01..12, then non-syllabus chapters by book number
  const scopeChapters = [...rawScopeChapters].sort((a, b) => {
    const aHas = typeof a.topicNumber === 'number';
    const bHas = typeof b.topicNumber === 'number';
    if (aHas && bHas) return a.topicNumber - b.topicNumber;
    if (aHas) return -1;
    if (bHas) return 1;
    return a.number - b.number;
  });

  // Compute per-chapter metrics
  const chapterMetrics = scopeChapters.map((ch) => {
    const sg = studyGuides[ch.id];
    const qs = questionsByChapter[ch.id] || [];

    const totalConcepts = sg ? sg.coreConcepts.length : 0;
    const doneConcepts = sg
      ? sg.coreConcepts.filter((c) => appState.completedConcepts[c.id]).length
      : 0;
    const conceptPct = totalConcepts > 0 ? Math.round((doneConcepts / totalConcepts) * 100) : 0;

    let attempted = 0;
    let strictCorrect = 0;
    let totalAttempts = 0;
    let totalCorrectAttempts = 0;

    for (const q of qs) {
      const st = appState.questionStats[q.id];
      if (st && st.attempts > 0) {
        attempted += 1;
        totalAttempts += st.attempts;
        totalCorrectAttempts += st.correctCount;
        if (!st.lastWrong) strictCorrect += 1;
      }
    }

    const drillCompletionPct = qs.length > 0 ? Math.round((attempted / qs.length) * 100) : 0;
    const accuracyPct =
      totalAttempts > 0 ? Math.round((totalCorrectAttempts / totalAttempts) * 100) : null;

    // Combined completion score
    const overallCompletion = ch.ready
      ? Math.round((conceptPct + drillCompletionPct) / 2)
      : 0;

    // Weakness priority score (lower = weaker)
    const weaknessScore =
      accuracyPct !== null ? accuracyPct * 0.7 + overallCompletion * 0.3 : overallCompletion * 0.5;

    const totalNotesQuestions = qs.filter((q) => q.lectureRef && q.lectureRef.inNotes).length;
    const totalExclusiveQuestions = qs.filter((q) => q.lectureRef && q.lectureRef.isExclusive).length;

    return {
      ...ch,
      totalConcepts,
      doneConcepts,
      conceptPct,
      totalQuestions: qs.length,
      totalNotesQuestions,
      totalExclusiveQuestions,
      attempted,
      drillCompletionPct,
      accuracyPct,
      overallCompletion,
      weaknessScore,
    };
  });

  // Top 3 weakest chapters in current scope
  const weakestThree = [...chapterMetrics]
    .sort((a, b) => {
      // Prioritize ready chapters with low accuracy, then unstarted chapters in scope
      if (a.accuracyPct !== null && b.accuracyPct !== null) {
        return a.weaknessScore - b.weaknessScore;
      }
      if (a.accuracyPct !== null && a.accuracyPct < 75) return -1;
      if (b.accuracyPct !== null && b.accuracyPct < 75) return 1;
      return a.overallCompletion - b.overallCompletion || a.number - b.number;
    })
    .slice(0, 3);

  // Global stats
  const allQuestions = Object.values(questionsByChapter).flat();
  const inNotesAllCount = allQuestions.filter((q) => q.lectureRef && q.lectureRef.inNotes).length;
  const exclusiveAllCount = allQuestions.filter((q) => q.lectureRef && q.lectureRef.isExclusive).length;
  const syllabusCount = manifest.chapters.filter((c) => c.inSyllabus).length;
  const attemptedQs = allQuestions.filter(
    (q) => appState.questionStats[q.id] && appState.questionStats[q.id].attempts > 0
  );
  const sumAttempts = attemptedQs.reduce((s, q) => s + appState.questionStats[q.id].attempts, 0);
  const sumCorrect = attemptedQs.reduce((s, q) => s + appState.questionStats[q.id].correctCount, 0);
  const overallAccuracy = sumAttempts > 0 ? Math.round((sumCorrect / sumAttempts) * 100) : null;

  const activeMistakeCount = allQuestions.filter((q) => {
    const st = appState.questionStats[q.id];
    return ((st && st.everWrong) || appState.bookmarks[q.id]) && !appState.masteredMistakes[q.id];
  }).length;

  const readyCount = scopeChapters.filter((c) => c.ready).length;
  const mockDraft = appState.mockDraft;
  const draftAnsweredCount = mockDraft
    ? (mockDraft.questionIds || []).filter((qid) => {
        const sel = (mockDraft.answersMap && mockDraft.answersMap[qid]) || [];
        return sel.length > 0 || !!(mockDraft.noneMarkedMap && mockDraft.noneMarkedMap[qid]);
      }).length
    : 0;
  const draftClock = mockDraft
    ? `${String(Math.floor(Math.max(0, mockDraft.secondsLeft || 0) / 60)).padStart(2, '0')}:${String(
        Math.max(0, mockDraft.secondsLeft || 0) % 60
      ).padStart(2, '0')}`
    : '';

  return html`
    <div className="space-y-6">
      ${mockDraft &&
      mockDraft.questionIds &&
      mockDraft.questionIds.length > 0 &&
      html`
        <div className="bg-gradient-to-r from-amber-50 via-orange-50/80 to-indigo-50 dark:from-amber-950/40 dark:via-orange-950/30 dark:to-indigo-950/40 border border-amber-300 dark:border-amber-800/70 rounded-2xl p-4 sm:p-5 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start sm:items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-500 text-white flex items-center justify-center shrink-0 shadow-sm">
              <${Clock} className="w-5 h-5" />
            </div>
            <div>
              <div className="font-extrabold text-sm text-amber-950 dark:text-amber-200">
                你有 1 場未完成的計時模擬考草稿
              </div>
              <div className="text-xs text-amber-800/90 dark:text-amber-300/90 mt-0.5">
                已作答 <strong className="font-mono">${draftAnsweredCount}/${mockDraft.questionIds.length}</strong> 題 · 剩餘時間 <strong className="font-mono">${draftClock}</strong> · 所有已選選項與標記皆已自動保存
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick=${() => onNavigate('mock')}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-500 text-white text-xs sm:text-sm font-bold shadow-sm transition shrink-0"
          >
            繼續模擬考
            <${ArrowRight} className="w-4 h-4" />
          </button>
        </div>
      `}

      <!-- Top Hero / Countdown + Scope Selector -->
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 bg-gradient-to-br from-indigo-600 via-indigo-700 to-slate-900 rounded-2xl p-6 text-white shadow-lg relative overflow-hidden">
          <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
            <div className="space-y-2">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/15 text-xs font-semibold backdrop-blur-sm">
                <${Flame} className="w-3.5 h-3.5 text-amber-300" />
                CUHK PSYC1000A · 12 課 Notes 精準對齊版
              </div>
              <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
                General Psychology Final 溫習儀表板
              </h1>
              <p className="text-indigo-100/90 text-sm max-w-xl leading-relaxed">
                依 <strong>2026 年 12 月 21 日 Final 官方規格</strong>打造（<strong>72 題＝60 單選＋12 多選 · 120 分鐘</strong>；<strong>Topics 1–6 佔 35–40%</strong>、<strong>Topics 7–12 佔 60–65%</strong>）。全站共 <strong className="text-white">${allQuestions.length} 題</strong>（其中 <strong className="text-amber-200">${inNotesAllCount} 題標註精確 Notes 頁碼</strong>，含 <strong className="text-amber-200">${exclusiveAllCount} 題 ★ 教授獨家／深化題</strong>），並完整保留課外補充章節與所有舊紀錄！
              </p>
            </div>

            <div className="shrink-0 bg-white/10 backdrop-blur-md border border-white/20 rounded-2xl p-4 min-w-[185px] text-center">
              <div className="text-xs text-indigo-100 flex items-center justify-center gap-1.5 mb-1">
                <${Target} className="w-3.5 h-3.5 text-amber-300" />
                全站刷題總進度
              </div>
              <div className="text-4xl font-extrabold font-mono tracking-tight">
                ${allQuestions.length > 0
                  ? `${Math.round((attemptedQs.length / allQuestions.length) * 100)}%`
                  : '0%'}
              </div>
              <div className="text-xs text-indigo-100/90 font-mono mt-1.5">
                已練 ${attemptedQs.length} / ${allQuestions.length} 題
              </div>
            </div>
          </div>
        </div>

        <!-- Scope & Quick Launch Card -->
        <div className="bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 flex flex-col justify-between gap-4 shadow-sm">
          <div>
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2">
              <${Layers} className="w-4 h-4 text-indigo-500" />
              Final 考試範圍模式
            </div>
            <div className="grid grid-cols-1 gap-1.5">
              <button
                type="button"
                onClick=${() => onUpdateState({ scopeMode: 'post_midterm' })}
                className=${`px-3 py-2 rounded-xl text-xs font-semibold border transition text-left flex items-center justify-between gap-2 ${
                  appState.scopeMode === 'post_midterm'
                    ? 'bg-indigo-600 text-white border-indigo-600 shadow-sm'
                    : 'bg-slate-50 dark:bg-slate-950/60 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:border-indigo-400'
                }`}
              >
                <span>Post-Midterm 重點 (Topics 7–12)</span>
                <span className="text-[11px] font-mono opacity-85">60–65% · 6 課</span>
              </button>
              <button
                type="button"
                onClick=${() => onUpdateState({ scopeMode: 'official_final' })}
                className=${`px-3 py-2 rounded-xl text-xs font-semibold border transition text-left flex items-center justify-between gap-2 ${
                  appState.scopeMode === 'official_final'
                    ? 'bg-indigo-600 text-white border-indigo-600 shadow-sm'
                    : 'bg-slate-50 dark:bg-slate-950/60 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:border-indigo-400'
                }`}
              >
                <span>Final 官方全範圍 (Topics 1–12)</span>
                <span className="text-[11px] font-mono opacity-85">100% · 12 課</span>
              </button>
              <button
                type="button"
                onClick=${() => onUpdateState({ scopeMode: 'all_book' })}
                className=${`px-3 py-2 rounded-xl text-xs font-semibold border transition text-left flex items-center justify-between gap-2 ${
                  appState.scopeMode === 'all_book'
                    ? 'bg-indigo-600 text-white border-indigo-600 shadow-sm'
                    : 'bg-slate-50 dark:bg-slate-950/60 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:border-indigo-400'
                }`}
              >
                <span>全書 16 章（含 Ch.4/10/13/16）</span>
                <span className="text-[11px] font-mono opacity-85">含課外補充</span>
              </button>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-2">
              * Ch.4 / 10 / 13 非 PSYC1000A 範圍，已保留作課外補充並預設從 Final 範圍排除。
            </p>
          </div>

          <div className="space-y-2">
            <button
              type="button"
              onClick=${() => onNavigate('compare', null, { tableId: 'lecture_exclusives' })}
              className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-600 hover:opacity-95 text-white text-xs font-bold shadow-sm transition"
            >
              <${Sparkles} className="w-3.5 h-3.5" />
              ★ 12 課教授獨家考點急救總表（考前必背）
            </button>
            ${manifest.capstonePack &&
            (questionsByChapter[manifest.capstonePack.id] || []).length > 0 &&
            html`<button
              type="button"
              onClick=${() => onNavigate('drill', manifest.capstonePack.id)}
              className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 hover:opacity-95 text-white text-xs font-bold shadow-sm transition"
            >
              <${Sparkles} className="w-3.5 h-3.5" />
              挑戰跨章節綜合大魔王（${(questionsByChapter[manifest.capstonePack.id] || []).length} 題）
            </button>`}
            <div className="flex gap-2">
              <button
                type="button"
                onClick=${() => onNavigate('traps')}
                className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold transition"
              >
                <${Crosshair} className="w-3.5 h-3.5" />
                捉字虱特訓
              </button>
              <button
                type="button"
                onClick=${() => onNavigate('compare')}
                className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold transition"
              >
                <${GitCompareArrows} className="w-3.5 h-3.5" />
                跨章總表
              </button>
            </div>
            ${onOpenSettings &&
            html`<button
              type="button"
              onClick=${onOpenSettings}
              className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-semibold transition"
            >
              <${Database} className="w-3.5 h-3.5 text-indigo-500" />
              備份與同步進度（Export / Import JSON）
            </button>`}
          </div>
        </div>
      </div>

      <!-- KPI Summary Row -->
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-sm">
          <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
            <${BookOpen} className="w-4 h-4 text-sky-500" />
            已上線章節內容
          </div>
          <div className="mt-2 flex items-baseline gap-1.5">
            <span className="text-2xl font-extrabold font-mono">${readyCount}</span>
            <span className="text-xs text-slate-500">/ ${scopeChapters.length} 章（官方 ${syllabusCount} 課對齊）</span>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-sm">
          <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
            <${Target} className="w-4 h-4 text-emerald-500" />
            整體練習正確率
          </div>
          <div className="mt-2 flex items-baseline gap-1.5">
            <span className="text-2xl font-extrabold font-mono">
              ${overallAccuracy !== null ? `${overallAccuracy}%` : '--'}
            </span>
            <span className="text-xs text-slate-500">
              (${attemptedQs.length}/${allQuestions.length} 題已練)
            </span>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-sm">
          <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
            <${AlertTriangle} className="w-4 h-4 text-rose-500" />
            待清錯題／收藏
          </div>
          <div className="mt-2 flex items-baseline gap-1.5">
            <span className="text-2xl font-extrabold font-mono">${activeMistakeCount}</span>
            <span className="text-xs text-slate-500">題待複習</span>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-sm">
          <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
            <${Clock} className="w-4 h-4 text-violet-500" />
            模擬考場紀錄
          </div>
          <div className="mt-2 flex items-baseline gap-1.5">
            <span className="text-2xl font-extrabold font-mono">${appState.mockHistory.length}</span>
            <span className="text-xs text-slate-500">
              ${appState.mockHistory.length > 0
                ? `最近 ${appState.mockHistory[0].weightedStrict}%`
                : '尚未完成模擬考'}
            </span>
          </div>
        </div>
      </div>

      <!-- Weakest 3 Chapters Alert -->
      <div className="bg-amber-50/70 dark:bg-amber-950/20 border border-amber-200/90 dark:border-amber-900/60 rounded-2xl p-5">
        <div className="flex items-center justify-between gap-2 mb-3.5">
          <div className="flex items-center gap-2">
            <${AlertTriangle} className="w-5 h-5 text-amber-600 dark:text-amber-400" />
            <h2 className="font-bold text-base text-amber-950 dark:text-amber-200">
              最弱的 3 個章節提醒（優先溫習建議）
            </h2>
          </div>
          <span className="text-xs text-amber-800/80 dark:text-amber-300/80">
            依正確率與完成度動態排序
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
          ${weakestThree.map(
            (ch, idx) => html`
              <div
                key=${ch.id}
                className="bg-white dark:bg-slate-900/90 border border-amber-200/70 dark:border-amber-900/50 rounded-xl p-4 flex flex-col justify-between gap-3"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold px-2 py-0.5 rounded bg-amber-100 text-amber-800 dark:bg-amber-900/60 dark:text-amber-200">
                      優先 #${idx + 1} · ${ch.topicNumber ? `Topic ${String(ch.topicNumber).padStart(2, '0')} (Ch.${ch.number})` : `Ch.${ch.number}`}
                    </span>
                    <span className="text-xs font-mono text-slate-500">
                      ${ch.accuracyPct !== null ? `正確率 ${ch.accuracyPct}%` : '未作答'}
                    </span>
                  </div>
                  <h3 className="font-bold text-sm mt-2 text-slate-900 dark:text-slate-100">
                    ${ch.titleEn}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">${ch.titleZh}</p>
                </div>
                <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800">
                  <span className="text-xs text-slate-500">
                    完成度 ${ch.overallCompletion}%
                  </span>
                  ${ch.ready
                    ? html`<button
                        type="button"
                        onClick=${() => onNavigate('drill', ch.id)}
                        className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline inline-flex items-center gap-1"
                      >
                        立即強化 <${ArrowRight} className="w-3.5 h-3.5" />
                      </button>`
                    : html`<span className="text-[11px] text-slate-400">原文已抽出 · 待生成題庫</span>`}
                </div>
              </div>
            `
          )}
        </div>
      </div>

      <!-- Chapter Progress Table -->
      <div className="bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-bold text-base">各課／章節溫習進度與正確率</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              依官方 Topic 01–12 順序排列，點擊可直接進入精讀或分章刷題（支援篩選「僅 Notes 涵蓋題」與「只刷教授獨家／深化題」）
            </p>
          </div>
        </div>
        <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
          ${chapterMetrics.map((ch) => {
            return html`
              <div
                key=${ch.id}
                className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/70 dark:hover:bg-slate-800/30 transition"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    ${ch.topicNumber
                      ? html`<span className="font-mono text-xs font-bold px-2 py-0.5 rounded bg-indigo-100 dark:bg-indigo-950/80 text-indigo-800 dark:text-indigo-200">
                          Topic ${String(ch.topicNumber).padStart(2, '0')} · ${ch.lectureLabel}
                        </span>`
                      : html`<span className="font-mono text-xs font-bold px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400">
                          課外補充
                        </span>`}
                    <span className="font-mono text-xs font-semibold px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                      Ch.${String(ch.number).padStart(2, '0')}
                    </span>
                    <span className="font-semibold text-sm text-slate-900 dark:text-slate-100 truncate">
                      ${ch.titleEn}
                    </span>
                    <span className="text-xs text-slate-500 dark:text-slate-400">
                      ${ch.titleZh}
                    </span>
                    ${ch.finalWeightGroup === 'part2_post_midterm' &&
                    html`<span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 dark:bg-rose-950/70 dark:text-rose-300">
                      Post-Midterm 60–65%
                    </span>`}
                    ${ch.finalWeightGroup === 'part1_midterm' &&
                    html`<span className="text-[11px] px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400">
                      Midterm 35–40%
                    </span>`}
                    ${ch.finalWeightGroup === 'non_syllabus' &&
                    html`<span className="text-[11px] px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800/90 text-slate-500 dark:text-slate-400 border border-slate-200 dark:border-slate-700">
                      非考試範圍（課外保留）
                    </span>`}
                    ${ch.finalWeightGroup === 'supplementary_crossover' &&
                    html`<span className="text-[11px] px-2 py-0.5 rounded-full bg-amber-100/80 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300">
                      L11 必讀附帶
                    </span>`}
                    ${ch.totalNotesQuestions > 0 &&
                    html`<span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-teal-100 text-teal-800 dark:bg-teal-950/70 dark:text-teal-300">
                      <${CheckCircle2} className="w-3 h-3" />
                      Notes ${ch.totalNotesQuestions} 題${ch.totalExclusiveQuestions > 0 ? `（含 ${ch.totalExclusiveQuestions} 獨家）` : ''}
                    </span>`}
                  </div>

                  <!-- Progress Bar -->
                  <div className="mt-2 flex items-center gap-3 max-w-md">
                    <div className="flex-1 h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div
                        className=${`h-full rounded-full transition-all ${
                          ch.ready ? 'bg-indigo-500' : 'bg-slate-300 dark:bg-slate-700'
                        }`}
                        style=${{ width: `${ch.overallCompletion}%` }}
                      ></div>
                    </div>
                    <span className="text-xs font-mono text-slate-500 dark:text-slate-400 w-10 text-right">
                      ${ch.overallCompletion}%
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  <div className="text-right min-w-[78px]">
                    <div className="text-[11px] text-slate-400">正確率</div>
                    <div
                      className=${`font-mono text-sm font-bold ${
                        ch.accuracyPct === null
                          ? 'text-slate-400'
                          : ch.accuracyPct >= 80
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : ch.accuracyPct >= 60
                          ? 'text-amber-600 dark:text-amber-400'
                          : 'text-rose-600 dark:text-rose-400'
                      }`}
                    >
                      ${ch.accuracyPct !== null ? `${ch.accuracyPct}%` : '--'}
                    </div>
                  </div>

                  ${ch.ready
                    ? html`
                        <div className="flex gap-1.5">
                          <button
                            type="button"
                            onClick=${() => onNavigate('study', ch.id)}
                            className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100 dark:hover:bg-indigo-900/60 transition"
                          >
                            精讀
                          </button>
                          <button
                            type="button"
                            onClick=${() => onNavigate('drill', ch.id)}
                            className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 hover:opacity-90 transition"
                          >
                            做題 (${ch.totalQuestions})
                          </button>
                        </div>
                      `
                    : html`
                        <button
                          type="button"
                          onClick=${() => onNavigate('study', ch.id)}
                          className="px-3 py-1.5 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                        >
                          查看章節大綱
                        </button>
                      `}
                </div>
              </div>
            `;
          })}
        </div>
      </div>
    </div>
  `;
}
