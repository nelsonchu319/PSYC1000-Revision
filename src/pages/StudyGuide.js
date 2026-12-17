import React, { useState, useMemo, useEffect } from 'react';
import { html } from '../html.js';
import { ConceptMap } from '../components/ConceptMap.js';
import {
  Eye,
  EyeOff,
  Search,
  CheckCircle2,
  Circle,
  Scale,
  FlaskConical,
  BookOpen,
  AlertOctagon,
  AlertTriangle,
  Lightbulb,
  FileText,
  GitBranch,
  GraduationCap,
  ExternalLink,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';

export function StudyGuide({
  manifest,
  studyGuides,
  selectedChapterId,
  onSelectChapter,
  appState,
  onToggleConcept,
  onUpdateUiState,
  onNavigate,
  navIntent,
}) {
  const subTab = (appState.uiState && appState.uiState.studySubTab) || 'concepts';
  const setSubTab = (nextTab) => {
    if (onUpdateUiState) onUpdateUiState({ studySubTab: nextTab });
  };
  const [activeRecall, setActiveRecall] = useState(false);
  const [revealedIds, setRevealedIds] = useState({});
  const [searchQuery, setSearchQuery] = useState('');
  const [sectionFilter, setSectionFilter] = useState('all');
  const [exclusiveOnly, setExclusiveOnly] = useState(false);
  const [readingExpanded, setReadingExpanded] = useState(true);

  useEffect(() => {
    if (!navIntent) return;
    if (navIntent.subTab && onUpdateUiState) {
      onUpdateUiState({ studySubTab: navIntent.subTab });
    }
    if (typeof navIntent.query === 'string') {
      setSearchQuery(navIntent.query);
      setSectionFilter('all');
      setExclusiveOnly(false);
    } else if (navIntent.subTab) {
      setSearchQuery('');
      setSectionFilter('all');
      setExclusiveOnly(false);
    }
  }, [navIntent, onUpdateUiState]);

  const chapterMeta =
    manifest.chapters.find((c) => c.id === selectedChapterId) ||
    manifest.chapters.find((c) => c.ready) ||
    manifest.chapters[0];
  const guide = studyGuides[chapterMeta.id];

  const toggleReveal = (id) => {
    setRevealedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleToggleActiveRecall = () => {
    setActiveRecall((prev) => {
      if (!prev) setRevealedIds({});
      return !prev;
    });
  };

  const sections = useMemo(() => {
    if (!guide) return [];
    return [...new Set(guide.coreConcepts.map((c) => c.section))];
  }, [guide]);

  const exclusiveConceptCount = useMemo(() => {
    if (!guide) return 0;
    return guide.coreConcepts.filter((c) => c.isLectureExclusive).length;
  }, [guide]);

  const filteredConcepts = useMemo(() => {
    if (!guide) return [];
    const q = searchQuery.trim().toLowerCase();
    return guide.coreConcepts.filter((c) => {
      if (exclusiveOnly && !c.isLectureExclusive) return false;
      if (sectionFilter !== 'all' && c.section !== sectionFilter) return false;
      if (!q) return true;
      return (
        c.termEn.toLowerCase().includes(q) ||
        c.termZh.toLowerCase().includes(q) ||
        c.definitionZh.toLowerCase().includes(q) ||
        c.example.toLowerCase().includes(q)
      );
    });
  }, [guide, searchQuery, sectionFilter, exclusiveOnly]);

  const syllabusChaptersSorted = useMemo(() => {
    return manifest.chapters
      .filter((c) => c.inSyllabus)
      .sort((a, b) => (a.topicNumber || 99) - (b.topicNumber || 99));
  }, [manifest]);

  const extraChaptersSorted = useMemo(() => {
    return manifest.chapters
      .filter((c) => !c.inSyllabus)
      .sort((a, b) => a.number - b.number);
  }, [manifest]);

  const completedCount = guide
    ? guide.coreConcepts.filter((c) => appState.completedConcepts[c.id]).length
    : 0;

  return html`
    <div className="space-y-6">
      <!-- Header & Controls -->
      <div className="bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <select
                value=${chapterMeta.id}
                onChange=${(e) => {
                  onSelectChapter(e.target.value);
                  setSectionFilter('all');
                  setExclusiveOnly(false);
                  setRevealedIds({});
                }}
                className="text-sm font-bold bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                <optgroup label="官方考試範圍：Topics 7–12（Post-Midterm · 佔 Final 60–65%）">
                  ${syllabusChaptersSorted
                    .filter((ch) => ch.finalWeightGroup === 'part2_post_midterm')
                    .map(
                      (ch) => html`
                        <option key=${ch.id} value=${ch.id}>
                          Topic ${String(ch.topicNumber).padStart(2, '0')} (${ch.lectureLabel}) · Ch.${String(ch.number).padStart(2, '0')} ${ch.titleEn} (${ch.titleZh})
                        </option>
                      `
                    )}
                </optgroup>
                <optgroup label="官方考試範圍：Topics 1–6（Midterm · 佔 Final 35–40%）">
                  ${syllabusChaptersSorted
                    .filter((ch) => ch.finalWeightGroup === 'part1_midterm')
                    .map(
                      (ch) => html`
                        <option key=${ch.id} value=${ch.id}>
                          Topic ${String(ch.topicNumber).padStart(2, '0')} (${ch.lectureLabel}) · Ch.${String(ch.number).padStart(2, '0')} ${ch.titleEn} (${ch.titleZh})
                        </option>
                      `
                    )}
                </optgroup>
                <optgroup label="課外補充章節（非官方 12 課主範圍）">
                  ${extraChaptersSorted.map(
                    (ch) => html`
                      <option key=${ch.id} value=${ch.id}>
                        [課外] Ch.${String(ch.number).padStart(2, '0')} ${ch.titleEn} (${ch.titleZh})
                      </option>
                    `
                  )}
                </optgroup>
              </select>
              ${chapterMeta.topicNumber
                ? html`<span className="text-xs font-mono px-2.5 py-1 rounded-full bg-indigo-100 text-indigo-800 dark:bg-indigo-950/70 dark:text-indigo-200 font-bold">
                    Topic ${String(chapterMeta.topicNumber).padStart(2, '0')} · ${chapterMeta.lectureLabel} (${chapterMeta.lecturePages} 頁)
                  </span>`
                : html`<span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                    ${chapterMeta.syllabusNote || '非考試範圍（課外補充）'}
                  </span>`}
              ${guide &&
              html`<span className="text-xs font-mono px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300 font-semibold">
                已掌握 ${completedCount}/${guide.coreConcepts.length}
              </span>`}
              ${guide &&
              guide.pdfPages &&
              html`<span className="text-xs font-mono px-2.5 py-1 rounded-full bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300 font-medium">
                OpenStax ${guide.pdfPages}
              </span>`}
            </div>
            ${guide &&
            html`<p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed pt-1">
              ${guide.overview}
            </p>`}
          </div>

          <!-- Active Recall Master Toggle -->
          ${guide &&
          html`
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick=${handleToggleActiveRecall}
                className=${`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold border transition shadow-sm ${
                  activeRecall
                    ? 'bg-amber-500 hover:bg-amber-600 text-white border-amber-500'
                    : 'bg-slate-900 dark:bg-indigo-600 hover:opacity-95 text-white border-transparent'
                }`}
              >
                ${activeRecall
                  ? html`<${Eye} className="w-4 h-4" />`
                  : html`<${EyeOff} className="w-4 h-4" />`}
                ${activeRecall ? '關閉 Active Recall（顯示全部）' : '一鍵遮蔽解釋（Active Recall）'}
              </button>
            </div>
          `}
        </div>

        ${guide &&
        html`
          <div className="flex items-start gap-2.5 p-3.5 rounded-xl bg-indigo-50/70 dark:bg-indigo-950/30 border border-indigo-200/70 dark:border-indigo-900/60 text-xs sm:text-sm text-indigo-950 dark:text-indigo-200 break-words">
            <${Lightbulb} className="w-4 h-4 shrink-0 mt-0.5 text-indigo-600 dark:text-indigo-400" />
            <span className="min-w-0 break-words"><strong>考點風向：</strong>${guide.examWeightHint}</span>
          </div>
        `}

        <!-- Sub-navigation Tabs -->
        ${guide &&
        html`
          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <div className="flex flex-wrap gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-950/80 border border-slate-200 dark:border-slate-800">
              ${[
                { id: 'concepts', label: `核心概念 (${guide.coreConcepts.length})`, icon: BookOpen },
                { id: 'pairs', label: `易混淆對照表 (${guide.confusablePairs.length})`, icon: Scale },
                { id: 'studies', label: `經典實驗與人物 (${guide.classicStudies.length})`, icon: FlaskConical },
                { id: 'map', label: '互動概念圖', icon: GitBranch },
                {
                  id: 'depth',
                  label: `理論實證與文獻 (${(guide.theoryEvidence ? guide.theoryEvidence.length : 0) + (guide.furtherReading ? guide.furtherReading.length : 0)})`,
                  icon: GraduationCap,
                },
              ].map(
                (t) => html`
                  <button
                    key=${t.id}
                    type="button"
                    onClick=${() => setSubTab(t.id)}
                    className=${`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs sm:text-sm font-semibold transition ${
                      subTab === t.id
                        ? 'bg-white dark:bg-slate-800 text-indigo-600 dark:text-indigo-300 shadow-sm'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                    }`}
                  >
                    <${t.icon} className="w-4 h-4 shrink-0" />
                    ${t.label}
                  </button>
                `
              )}
            </div>

            ${subTab === 'concepts' &&
            html`
              <div className="flex flex-wrap items-center gap-2">
                ${exclusiveConceptCount > 0 &&
                html`<button
                  type="button"
                  onClick=${() => setExclusiveOnly((v) => !v)}
                  className=${`px-3 py-1.5 rounded-xl text-xs font-bold border transition ${
                    exclusiveOnly
                      ? 'bg-amber-500 text-white border-amber-500 shadow-sm'
                      : 'bg-amber-50/80 dark:bg-amber-950/40 text-amber-900 dark:text-amber-200 border-amber-300 dark:border-amber-800 hover:bg-amber-100 dark:hover:bg-amber-950/70'
                  }`}
                >
                  ★ Notes 獨家／深化 (${exclusiveConceptCount})
                </button>`}
                <div className="relative">
                  <${Search} className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value=${searchQuery}
                    onChange=${(e) => setSearchQuery(e.target.value)}
                    placeholder="搜尋中英關鍵詞..."
                    className="pl-9 pr-3 py-1.5 text-xs sm:text-sm rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
                <select
                  value=${sectionFilter}
                  onChange=${(e) => setSectionFilter(e.target.value)}
                  className="text-xs sm:text-sm rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 px-3 py-1.5"
                >
                  <option value="all">全部小節</option>
                  ${sections.map((s) => html`<option key=${s} value=${s}>${s}</option>`)}
                </select>
              </div>
            `}
          </div>
        `}
      </div>

      <!-- Placeholder if Chapter Not Yet Populated -->
      ${!guide &&
      html`
        <div className="bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 rounded-2xl p-8 text-center space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-indigo-100 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center mx-auto">
            <${FileText} className="w-6 h-6" />
          </div>
          <div className="space-y-1 max-w-lg mx-auto">
            <h3 className="text-lg font-bold">
              Ch.${chapterMeta.number} ${chapterMeta.titleEn}（${chapterMeta.titleZh}）
            </h3>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              本章教科書原文已透過 PyMuPDF 成功抽取至
              <code className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-xs mx-1">
                ${chapterMeta.rawFile}
              </code>
              （PDF 頁碼 ${chapterMeta.pages}，共 ${chapterMeta.wordCount.toLocaleString()} 字）。確認 Final 範圍後即可批次生成本章精讀與題庫。
            </p>
          </div>
          <div className="max-w-md mx-auto text-left bg-slate-50 dark:bg-slate-950/60 rounded-xl p-4 border border-slate-200 dark:border-slate-800">
            <div className="text-xs font-bold text-slate-500 mb-2">已抽取小節目錄：</div>
            <ul className="space-y-1 text-xs text-slate-600 dark:text-slate-300">
              ${chapterMeta.sections.map((s) => html`<li key=${s}>• ${s}</li>`)}
            </ul>
          </div>
          <button
            type="button"
            onClick=${() => onSelectChapter('ch12')}
            className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-semibold transition"
          >
            切換回已就緒的 Ch. 12 Social Psychology
          </button>
        </div>
      `}

      <!-- TAB 1: Core Concepts -->
      ${guide &&
      subTab === 'concepts' &&
      html`
        <div className="grid grid-cols-1 gap-4">
          ${filteredConcepts.map((c) => {
            const isMasked = activeRecall && !revealedIds[c.id];
            const isDone = !!appState.completedConcepts[c.id];

            return html`
              <div
                key=${c.id}
                className=${`bg-white dark:bg-slate-900/90 border rounded-2xl p-5 shadow-sm space-y-3 ${
                  c.isLectureExclusive
                    ? 'border-amber-300/90 dark:border-amber-700/70 ring-1 ring-amber-400/20'
                    : 'border-slate-200 dark:border-slate-800'
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      ${c.isLectureExclusive &&
                      html`<span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-300 dark:bg-amber-950/70 dark:text-amber-200 dark:border-amber-700">
                        ★ Notes 獨家／深化
                      </span>`}
                      <span className="text-[11px] font-mono text-indigo-600 dark:text-indigo-400 font-semibold">
                        ${c.section}
                      </span>
                      ${c.isLectureExclusive && c.lectureRef
                        ? html`<span className="text-[11px] font-mono px-2 py-0.5 rounded-md bg-teal-100/80 dark:bg-teal-950/60 text-teal-800 dark:text-teal-300 font-semibold">
                            Notes ${c.lectureRef}
                          </span>`
                        : c.pageRef &&
                          html`<span className="text-[11px] font-mono px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400">
                            OpenStax ${c.pageRef}
                          </span>`}
                    </div>
                    <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-slate-100 mt-0.5">
                      ${c.termEn}
                      <span className="ml-2 text-sm font-semibold text-slate-500 dark:text-slate-400">
                        ${c.termZh}
                      </span>
                    </h3>
                  </div>

                  <div className="flex items-center gap-2">
                    ${activeRecall &&
                    html`<button
                      type="button"
                      onClick=${() => toggleReveal(c.id)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium bg-amber-100 text-amber-900 dark:bg-amber-950/70 dark:text-amber-200 hover:opacity-90"
                    >
                      ${isMasked ? html`<${Eye} className="w-3.5 h-3.5" /> 顯示解釋` : html`<${EyeOff} className="w-3.5 h-3.5" /> 遮蔽`}
                    </button>`}

                    <button
                      type="button"
                      onClick=${() => onToggleConcept(c.id)}
                      className=${`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-semibold border transition ${
                        isDone
                          ? 'bg-emerald-100 text-emerald-800 border-emerald-300 dark:bg-emerald-950/70 dark:text-emerald-300 dark:border-emerald-800'
                          : 'bg-white dark:bg-slate-950 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800'
                      }`}
                    >
                      ${isDone
                        ? html`<${CheckCircle2} className="w-3.5 h-3.5" /> 已掌握`
                        : html`<${Circle} className="w-3.5 h-3.5" /> 標記已讀`}
                    </button>
                  </div>
                </div>

                <!-- Maskable Content Area -->
                <div
                  onClick=${() => isMasked && toggleReveal(c.id)}
                  className=${`space-y-3 rounded-xl transition ${
                    isMasked ? 'cursor-pointer relative' : ''
                  }`}
                >
                  <div className=${isMasked ? 'recall-blur' : ''}>
                    <p className="text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                      ${c.definitionZh}
                    </p>
                    <p className="text-xs italic text-slate-500 dark:text-slate-400 mt-1.5">
                      ${c.definitionEn}
                    </p>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mt-3">
                      <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200/80 dark:border-slate-800 text-xs leading-relaxed">
                        <span className="font-bold text-slate-700 dark:text-slate-200">生活／實驗例子：</span>
                        <span className="text-slate-600 dark:text-slate-300">${c.example}</span>
                      </div>
                      <div className="p-3 rounded-xl bg-amber-50/70 dark:bg-amber-950/25 border border-amber-200/80 dark:border-amber-900/50 text-xs leading-relaxed">
                        <span className="font-bold text-amber-900 dark:text-amber-300">考場高頻提醒：</span>
                        <span className="text-amber-950/90 dark:text-amber-200/90">${c.examTip}</span>
                      </div>
                    </div>
                  </div>
                  ${isMasked &&
                  html`
                    <div className="absolute inset-0 flex items-center justify-center">
                      <span className="px-3.5 py-1.5 rounded-full bg-slate-900/85 dark:bg-amber-500 text-white text-xs font-semibold shadow">
                        先默背定義，再點擊顯示答案
                      </span>
                    </div>
                  `}
                </div>
              </div>
            `;
          })}
        </div>
      `}

      <!-- TAB 2: Confusable Pairs Table -->
      ${guide &&
      subTab === 'pairs' &&
      html`
        <div className="space-y-4">
          ${guide.confusablePairs.map((pair) => {
            const isMasked = activeRecall && !revealedIds[pair.id];
            return html`
              <div
                key=${pair.id}
                className="bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden shadow-sm"
              >
                <div className="px-5 py-3 bg-slate-50 dark:bg-slate-950/50 border-b border-slate-200/80 dark:border-slate-800 flex items-center justify-between">
                  <span className="text-xs font-bold text-indigo-600 dark:text-indigo-400">
                    ${pair.category}
                  </span>
                  ${activeRecall &&
                  html`<button
                    type="button"
                    onClick=${() => toggleReveal(pair.id)}
                    className="text-xs font-medium text-amber-700 dark:text-amber-300 hover:underline"
                  >
                    ${isMasked ? '點擊展開對照內容' : '遮蔽對照'}
                  </button>`}
                </div>

                <div className="p-5 space-y-3.5">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="p-4 rounded-xl bg-sky-50/50 dark:bg-sky-950/20 border border-sky-200/70 dark:border-sky-900/50">
                      <div className="font-bold text-sm text-sky-950 dark:text-sky-200">
                        ${pair.left.termEn}
                      </div>
                      <div className="text-xs font-semibold text-sky-700 dark:text-sky-400 mb-2">
                        ${pair.left.termZh}
                      </div>
                      <p
                        onClick=${() => isMasked && toggleReveal(pair.id)}
                        className=${`text-sm text-slate-700 dark:text-slate-300 leading-relaxed ${
                          isMasked ? 'recall-blur cursor-pointer' : ''
                        }`}
                      >
                        ${pair.left.keyPoint}
                      </p>
                    </div>

                    <div className="p-4 rounded-xl bg-violet-50/50 dark:bg-violet-950/20 border border-violet-200/70 dark:border-violet-900/50">
                      <div className="font-bold text-sm text-violet-950 dark:text-violet-200">
                        ${pair.right.termEn}
                      </div>
                      <div className="text-xs font-semibold text-violet-700 dark:text-violet-400 mb-2">
                        ${pair.right.termZh}
                      </div>
                      <p
                        onClick=${() => isMasked && toggleReveal(pair.id)}
                        className=${`text-sm text-slate-700 dark:text-slate-300 leading-relaxed ${
                          isMasked ? 'recall-blur cursor-pointer' : ''
                        }`}
                      >
                        ${pair.right.keyPoint}
                      </p>
                    </div>
                  </div>

                  <div
                    onClick=${() => isMasked && toggleReveal(pair.id)}
                    className=${`flex items-start gap-2.5 p-3 rounded-xl bg-rose-50/70 dark:bg-rose-950/25 border border-rose-200/80 dark:border-rose-900/50 text-xs text-rose-900 dark:text-rose-200 ${
                      isMasked ? 'recall-blur cursor-pointer' : ''
                    }`}
                  >
                    <${AlertOctagon} className="w-4 h-4 shrink-0 mt-0.5 text-rose-600 dark:text-rose-400" />
                    <span><strong>出題陷阱警訊：</strong>${pair.trapWarning}</span>
                  </div>
                </div>
              </div>
            `;
          })}
        </div>
      `}

      <!-- TAB 3: Classic Studies & Key Figures -->
      ${guide &&
      subTab === 'studies' &&
      html`
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          ${guide.classicStudies.map((st) => {
            const isMasked = activeRecall && !revealedIds[st.id];
            return html`
              <div
                key=${st.id}
                className="bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm flex flex-col justify-between gap-3"
              >
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono text-xs font-bold px-2.5 py-0.5 rounded-full bg-indigo-100 text-indigo-800 dark:bg-indigo-950/70 dark:text-indigo-300">
                      ${st.researcher} (${st.year})
                    </span>
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs font-mono text-slate-400">§${st.section}</span>
                      ${st.pageRef &&
                      html`<span className="text-[11px] font-mono px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400">
                        ${st.pageRef}
                      </span>`}
                    </div>
                  </div>
                  <div>
                    <h3 className="font-bold text-base text-slate-900 dark:text-slate-100">
                      ${st.nameEn}
                    </h3>
                    <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                      ${st.nameZh}
                    </p>
                  </div>

                  <div
                    onClick=${() => isMasked && toggleReveal(st.id)}
                    className=${`space-y-2 text-sm pt-1 ${isMasked ? 'recall-blur cursor-pointer' : ''}`}
                  >
                    <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
                      <strong className="text-slate-800 dark:text-slate-100">實驗設計：</strong>
                      ${st.paradigm}
                    </p>
                    <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
                      <strong className="text-emerald-700 dark:text-emerald-400">關鍵發現：</strong>
                      ${st.keyFindings}
                    </p>
                    <div className="p-2.5 rounded-xl bg-amber-50/70 dark:bg-amber-950/25 border border-amber-200/70 dark:border-amber-900/50 text-xs text-amber-950 dark:text-amber-200">
                      <strong>常考切入點：</strong>${st.examAngle}
                    </div>
                  </div>
                </div>

                ${activeRecall &&
                html`<button
                  type="button"
                  onClick=${() => toggleReveal(st.id)}
                  className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline self-start"
                >
                  ${isMasked ? '顯示實驗內容' : '重新遮蔽'}
                </button>`}
              </div>
            `;
          })}
        </div>
      `}

      <!-- TAB 4: Interactive Concept Map -->
      ${guide &&
      subTab === 'map' &&
      html`
        <${ConceptMap}
          guide=${guide}
          completedConcepts=${appState.completedConcepts}
          activeRecall=${activeRecall}
          onToggleConcept=${onToggleConcept}
        />
      `}

      <!-- TAB 5: Theory vs. Evidence & Further Reading -->
      ${guide &&
      subTab === 'depth' &&
      html`
        <div className="space-y-6">
          <!-- Section A: Theory vs. Evidence Evaluation Table -->
          <div className="bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/50 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center justify-center w-7 h-7 rounded-lg bg-indigo-100 dark:bg-indigo-950/70 text-indigo-600 dark:text-indigo-300">
                    <${GraduationCap} className="w-4 h-4" />
                  </span>
                  <h2 className="font-extrabold text-base sm:text-lg text-slate-900 dark:text-slate-100">
                    理論 vs. 實證評析（Theory vs. Evidence）
                  </h2>
                  ${guide.theoryEvidence &&
                  html`<span className="text-[11px] font-mono font-semibold px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-800 dark:bg-indigo-950/70 dark:text-indigo-300">
                    共 ${guide.theoryEvidence.length} 組核心爭辯
                  </span>`}
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  對比經典理論主張、支持證據與「現代學界限制／修正」——Final 考場極愛考「經典理論的盲點或最新推翻」！
                </p>
              </div>
              ${activeRecall &&
              html`<span className="text-xs font-semibold px-2.5 py-1 rounded-lg bg-amber-100 text-amber-900 dark:bg-amber-950/70 dark:text-amber-200 shrink-0">
                Active Recall：點擊遮蔽欄揭曉
              </span>`}
            </div>

            ${!guide.theoryEvidence || guide.theoryEvidence.length === 0
              ? html`<div className="p-8 text-center text-sm text-slate-500">本章暫無理論實證對照資料。</div>`
              : html`
                  <div>
                    <div className="lg:hidden px-4 py-1.5 bg-slate-50/90 dark:bg-slate-950/60 border-b border-slate-200/70 dark:border-slate-800 text-[11px] text-slate-500 dark:text-slate-400 flex items-center justify-between">
                      <span>提示：窄螢幕可左右滑動表格檢視完整評析</span>
                      <span className="font-mono">← →</span>
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full text-sm text-left border-collapse">
                        <thead className="bg-slate-100/90 dark:bg-slate-800/80 text-slate-700 dark:text-slate-200 text-xs uppercase tracking-wider">
                          <tr>
                            <th className="px-4 py-3 font-bold min-w-[230px]">理論與核心主張</th>
                            <th className="px-4 py-3 font-bold min-w-[240px]">
                              實證支持（Supporting Evidence）
                              ${activeRecall &&
                              html`<span className="ml-1.5 px-1.5 py-0.5 rounded bg-amber-200/80 dark:bg-amber-900/70 text-amber-900 dark:text-amber-200 text-[10px] normal-case">
                                自測遮蔽
                              </span>`}
                            </th>
                            <th className="px-4 py-3 font-bold min-w-[250px]">
                              限制、反證與現代修正（Limits & Challenges）
                              ${activeRecall &&
                              html`<span className="ml-1.5 px-1.5 py-0.5 rounded bg-amber-200/80 dark:bg-amber-900/70 text-amber-900 dark:text-amber-200 text-[10px] normal-case">
                                自測遮蔽
                              </span>`}
                            </th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200/80 dark:divide-slate-800">
                          ${guide.theoryEvidence.map((row) => {
                            const isMasked = activeRecall && !revealedIds[row.id];
                            return html`
                              <tr
                                key=${row.id}
                                className="bg-white dark:bg-slate-900/40 hover:bg-slate-50/70 dark:hover:bg-slate-800/30 transition align-top"
                              >
                                <td className="px-4 py-4 space-y-1.5">
                                  <div className="flex flex-wrap items-center gap-1.5">
                                    <span className="text-[11px] font-mono font-bold px-2 py-0.5 rounded bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300">
                                      ${row.section}
                                    </span>
                                    ${activeRecall &&
                                    html`<button
                                      type="button"
                                      onClick=${() => toggleReveal(row.id)}
                                      className="text-[11px] font-semibold text-amber-700 dark:text-amber-300 hover:underline"
                                    >
                                      ${isMasked ? '展開本列' : '重新遮蔽'}
                                    </button>`}
                                  </div>
                                  <div className="font-bold text-slate-900 dark:text-slate-100 leading-snug">
                                    ${row.theoryEn}
                                  </div>
                                  <div className="text-xs font-semibold text-indigo-600 dark:text-indigo-400">
                                    ${row.theoryZh}
                                  </div>
                                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed pt-0.5">
                                    ${row.claim}
                                  </p>
                                </td>

                                <td
                                  onClick=${() => activeRecall && toggleReveal(row.id)}
                                  className=${`px-4 py-4 leading-relaxed ${
                                    activeRecall ? 'cursor-pointer' : ''
                                  }`}
                                >
                                  <div
                                    className=${`p-3 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/25 border border-emerald-200/70 dark:border-emerald-900/50 text-xs sm:text-sm text-emerald-950 dark:text-emerald-200 ${
                                      isMasked ? 'recall-blur select-none' : ''
                                    }`}
                                  >
                                    <div className="flex items-center gap-1.5 text-[11px] font-bold text-emerald-700 dark:text-emerald-400 mb-1">
                                      <${CheckCircle2} className="w-3.5 h-3.5 shrink-0" />
                                      實證支持
                                    </div>
                                    ${row.supportingEvidence}
                                  </div>
                                </td>

                                <td
                                  onClick=${() => activeRecall && toggleReveal(row.id)}
                                  className=${`px-4 py-4 leading-relaxed ${
                                    activeRecall ? 'cursor-pointer' : ''
                                  }`}
                                >
                                  <div
                                    className=${`p-3 rounded-xl bg-rose-50/70 dark:bg-rose-950/25 border border-rose-200/70 dark:border-rose-900/50 text-xs sm:text-sm text-rose-950 dark:text-rose-200 ${
                                      isMasked ? 'recall-blur select-none' : ''
                                    }`}
                                  >
                                    <div className="flex items-center gap-1.5 text-[11px] font-bold text-rose-700 dark:text-rose-400 mb-1">
                                      <${AlertTriangle} className="w-3.5 h-3.5 shrink-0" />
                                      限制與修正
                                    </div>
                                    ${row.limitsChallenges}
                                  </div>
                                </td>
                              </tr>
                            `;
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>
                `}
          </div>

          <!-- Section B: Collapsible Further Reading Primary Literature -->
          <div className="bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm overflow-hidden">
            <button
              type="button"
              onClick=${() => setReadingExpanded((v) => !v)}
              className="w-full px-5 py-4 bg-slate-50/80 dark:bg-slate-950/50 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 text-left hover:bg-slate-100/70 dark:hover:bg-slate-900/60 transition"
            >
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center justify-center w-7 h-7 rounded-lg bg-violet-100 dark:bg-violet-950/70 text-violet-600 dark:text-violet-300">
                  <${BookOpen} className="w-4 h-4" />
                </span>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-extrabold text-base text-slate-900 dark:text-slate-100">
                      經典原典延伸導讀（Further Reading）
                    </h2>
                    ${guide.furtherReading &&
                    html`<span className="text-[11px] font-mono font-semibold px-2 py-0.5 rounded-full bg-violet-100 text-violet-800 dark:bg-violet-950/70 dark:text-violet-300">
                      ${guide.furtherReading.length} 篇核心原典
                    </span>`}
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    精選本章最重要的開創性期刊論文與經典專書，附中文精華導讀與 Google Scholar 一鍵檢索連結。
                  </p>
                </div>
              </div>
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600 dark:text-slate-300 shrink-0">
                ${readingExpanded ? '收合' : '展開'}
                ${readingExpanded
                  ? html`<${ChevronUp} className="w-4 h-4" />`
                  : html`<${ChevronDown} className="w-4 h-4" />`}
              </span>
            </button>

            ${readingExpanded &&
            html`
              <div className="p-5">
                ${!guide.furtherReading || guide.furtherReading.length === 0
                  ? html`<p className="text-sm text-slate-500 text-center py-4">本章暫無延伸文獻。</p>`
                  : html`
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        ${guide.furtherReading.map(
                          (paper) => html`
                            <div
                              key=${paper.id}
                              className="p-4 rounded-2xl bg-slate-50/70 dark:bg-slate-950/60 border border-slate-200/80 dark:border-slate-800 flex flex-col justify-between gap-3 hover:border-indigo-300 dark:hover:border-indigo-700 transition"
                            >
                              <div className="space-y-2">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <span className="text-[11px] font-mono font-bold px-2 py-0.5 rounded bg-violet-100 text-violet-800 dark:bg-violet-950/70 dark:text-violet-300">
                                    ${paper.section}
                                  </span>
                                  <span className="text-xs font-mono text-slate-500 dark:text-slate-400">
                                    ${paper.year}
                                  </span>
                                </div>
                                <h3 className="font-bold text-sm sm:text-base text-slate-900 dark:text-slate-100 leading-snug">
                                  ${paper.title}
                                </h3>
                                <p className="text-xs text-slate-600 dark:text-slate-400">
                                  <span className="font-semibold text-slate-700 dark:text-slate-300">
                                    ${paper.authors}
                                  </span>
                                  <span> · </span>
                                  <span className="italic">${paper.venue}</span>
                                </p>
                                <div className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800 text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                                  <span className="font-bold text-indigo-700 dark:text-indigo-300">精讀重點：</span>
                                  ${paper.takeawayZh}
                                </div>
                              </div>

                              <div className="pt-1 flex justify-end">
                                <a
                                  href=${paper.url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold shadow-sm transition"
                                >
                                  在 Google Scholar 查閱原典
                                  <${ExternalLink} className="w-3.5 h-3.5" />
                                </a>
                              </div>
                            </div>
                          `
                        )}
                      </div>
                    `}
              </div>
            `}
          </div>
        </div>
      `}
    </div>
  `;
}
