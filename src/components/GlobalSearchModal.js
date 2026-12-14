import React, { useState, useEffect, useMemo, useRef } from 'react';
import { html } from '../html.js';
import {
  Search,
  X,
  BookOpen,
  Scale,
  FlaskConical,
  GraduationCap,
  GitCompareArrows,
  ClipboardCheck,
  CornerDownLeft,
  Sparkles,
} from 'lucide-react';

const CATEGORY_META = {
  all: { label: '全部', icon: Search, badgeCls: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300' },
  concept: { label: '核心概念', icon: BookOpen, badgeCls: 'bg-indigo-100 text-indigo-800 dark:bg-indigo-950/80 dark:text-indigo-300' },
  pair: { label: '易混淆', icon: Scale, badgeCls: 'bg-amber-100 text-amber-800 dark:bg-amber-950/80 dark:text-amber-300' },
  study: { label: '經典實驗', icon: FlaskConical, badgeCls: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/80 dark:text-emerald-300' },
  depth: { label: '理論／文獻', icon: GraduationCap, badgeCls: 'bg-violet-100 text-violet-800 dark:bg-violet-950/80 dark:text-violet-300' },
  compare: { label: '跨章總表', icon: GitCompareArrows, badgeCls: 'bg-sky-100 text-sky-800 dark:bg-sky-950/80 dark:text-sky-300' },
  question: { label: '練習題庫', icon: ClipboardCheck, badgeCls: 'bg-rose-100 text-rose-800 dark:bg-rose-950/80 dark:text-rose-300' },
};

const QUICK_CHIPS = [
  'Dopamine',
  'Negative reinforcement',
  'Hippocampus',
  'Milgram',
  'DSM-5',
  'Erikson',
  'Cortisol',
  'Schizophrenia',
];

function snippet(text, maxLen = 110) {
  if (!text) return '';
  const clean = String(text).replace(/\s+/g, ' ').trim();
  return clean.length > maxLen ? clean.slice(0, maxLen - 1) + '…' : clean;
}

export function GlobalSearchModal({
  isOpen,
  onClose,
  manifest,
  studyGuides,
  questionsByChapter,
  crossCompareData,
  onNavigate,
}) {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('all');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef(null);

  useEffect(() => {
    if (isOpen) {
      setActiveIndex(0);
      setTimeout(() => {
        if (inputRef.current) inputRef.current.focus();
      }, 20);
    }
  }, [isOpen]);

  // Build unified in-memory search index across all loaded content
  const searchIndex = useMemo(() => {
    const items = [];
    if (!manifest) return items;

    const chMap = {};
    for (const ch of manifest.chapters || []) {
      chMap[ch.id] = ch;
    }

    // 1. Study Guides (concepts, pairs, studies, theoryEvidence, furtherReading)
    for (const [chId, guide] of Object.entries(studyGuides || {})) {
      const chInfo = chMap[chId];
      const chLabel = chInfo ? `Ch.${String(chInfo.number).padStart(2, '0')}` : chId.toUpperCase();

      for (const c of guide.coreConcepts || []) {
        items.push({
          uid: `concept-${c.id}`,
          category: 'concept',
          chapterLabel: chLabel,
          metaRight: c.pageRef || c.section || '',
          title: `${c.termEn}${c.termZh ? ` — ${c.termZh}` : ''}`,
          subtitle: snippet(c.definitionZh || c.definitionEn, 115),
          titleLower: `${c.termEn} ${c.termZh}`.toLowerCase(),
          haystack: `${c.termEn} ${c.termZh} ${c.definitionZh} ${c.definitionEn} ${c.example} ${c.examTip} ${c.section} ${chLabel}`.toLowerCase(),
          action: () => onNavigate('study', chId, { subTab: 'concepts', query: c.termEn }),
        });
      }

      for (const p of guide.confusablePairs || []) {
        const pairTitle = `${p.left.termEn} vs. ${p.right.termEn}`;
        items.push({
          uid: `pair-${p.id}`,
          category: 'pair',
          chapterLabel: chLabel,
          metaRight: p.category || '',
          title: pairTitle,
          subtitle: snippet(`${p.left.termZh} vs ${p.right.termZh}｜${p.trapWarning}`, 115),
          titleLower: `${pairTitle} ${p.left.termZh} ${p.right.termZh} ${p.category}`.toLowerCase(),
          haystack: `${pairTitle} ${p.left.termZh} ${p.right.termZh} ${p.left.keyPoint} ${p.right.keyPoint} ${p.trapWarning} ${p.category} ${chLabel}`.toLowerCase(),
          action: () => onNavigate('study', chId, { subTab: 'pairs' }),
        });
      }

      for (const s of guide.classicStudies || []) {
        const sTitle = `${s.researcher} (${s.year}) — ${s.nameEn}`;
        items.push({
          uid: `study-${s.id}`,
          category: 'study',
          chapterLabel: chLabel,
          metaRight: s.pageRef || `§${s.section}`,
          title: sTitle,
          subtitle: snippet(`${s.nameZh}｜${s.keyFindings}`, 115),
          titleLower: `${s.researcher} ${s.nameEn} ${s.nameZh}`.toLowerCase(),
          haystack: `${s.researcher} ${s.year} ${s.nameEn} ${s.nameZh} ${s.paradigm} ${s.keyFindings} ${s.examAngle} ${chLabel}`.toLowerCase(),
          action: () => onNavigate('study', chId, { subTab: 'studies' }),
        });
      }

      for (const te of guide.theoryEvidence || []) {
        items.push({
          uid: `te-${te.id}`,
          category: 'depth',
          chapterLabel: chLabel,
          metaRight: `理論實證 ${te.section}`,
          title: `${te.theoryEn}（${te.theoryZh}）`,
          subtitle: snippet(`限制／修正：${te.limitsChallenges}`, 115),
          titleLower: `${te.theoryEn} ${te.theoryZh}`.toLowerCase(),
          haystack: `${te.theoryEn} ${te.theoryZh} ${te.claim} ${te.supportingEvidence} ${te.limitsChallenges} ${chLabel}`.toLowerCase(),
          action: () => onNavigate('study', chId, { subTab: 'depth' }),
        });
      }

      for (const fr of guide.furtherReading || []) {
        items.push({
          uid: `fr-${fr.id}`,
          category: 'depth',
          chapterLabel: chLabel,
          metaRight: `經典原典 ${fr.year}`,
          title: `${fr.authors} (${fr.year}) — ${fr.title}`,
          subtitle: snippet(fr.takeawayZh, 115),
          titleLower: `${fr.authors} ${fr.title}`.toLowerCase(),
          haystack: `${fr.authors} ${fr.year} ${fr.title} ${fr.venue} ${fr.takeawayZh} ${chLabel}`.toLowerCase(),
          action: () => onNavigate('study', chId, { subTab: 'depth' }),
        });
      }
    }

    // 2. Cross-Chapter Comparison Tables
    for (const tbl of (crossCompareData && crossCompareData.tables) || []) {
      for (const row of tbl.rows || []) {
        const primaryTerm = (row.cells && row.cells[0]) || tbl.titleZh;
        const restCells = (row.cells || []).slice(1).join(' ｜ ');
        items.push({
          uid: `cc-${tbl.id}-${row.id}`,
          category: 'compare',
          chapterLabel: '跨章表',
          metaRight: tbl.badge || '',
          title: primaryTerm,
          subtitle: snippet(restCells, 115),
          titleLower: `${primaryTerm} ${tbl.titleZh}`.toLowerCase(),
          haystack: `${tbl.titleZh} ${(row.cells || []).join(' ')} ${(row.chapters || []).join(' ')}`.toLowerCase(),
          action: () => onNavigate('compare', null, { tableId: tbl.id, query: primaryTerm.split(/[（(]/)[0].trim() }),
        });
      }
    }

    // 3. All Questions (16 Chapters + Capstone Pack)
    for (const [chId, qList] of Object.entries(questionsByChapter || {})) {
      const isCap = chId === 'capstone';
      const chInfo = chMap[chId];
      const chLabel = isCap
        ? '跨章大魔王'
        : chInfo
        ? `Ch.${String(chInfo.number).padStart(2, '0')}`
        : chId.toUpperCase();

      for (const q of qList || []) {
        const optsText = (q.options || []).map((o) => `${o.text} ${o.explanationZh || ''}`).join(' ');
        items.push({
          uid: `q-${q.id}`,
          category: 'question',
          chapterLabel: chLabel,
          metaRight: `Part ${q.part} · ${q.id}`,
          title: snippet(q.stem, 105),
          subtitle: snippet(q.takeawayZh || q.sectionRef, 115),
          titleLower: `${q.id} ${q.sectionRef} ${q.stem}`.toLowerCase(),
          haystack: `${q.id} ${q.sectionRef} ${q.stem} ${q.takeawayZh || ''} ${optsText} ${chLabel}`.toLowerCase(),
          action: () => onNavigate('drill', chId, { questionId: q.id }),
        });
      }
    }

    return items;
  }, [manifest, studyGuides, questionsByChapter, crossCompareData, onNavigate]);

  // Filter & rank results
  const { filtered, counts } = useMemo(() => {
    const q = query.trim().toLowerCase();
    const tokens = q ? q.split(/\s+/).filter(Boolean) : [];

    const matchedAll = [];
    const catCounts = {
      all: 0,
      concept: 0,
      pair: 0,
      study: 0,
      depth: 0,
      compare: 0,
      question: 0,
    };

    if (tokens.length === 0) {
      return { filtered: [], counts: catCounts };
    }

    for (const item of searchIndex) {
      let ok = true;
      for (const tk of tokens) {
        if (!item.haystack.includes(tk)) {
          ok = false;
          break;
        }
      }
      if (!ok) continue;

      // Score: title match gets strong boost
      let score = 1;
      if (item.titleLower.includes(q)) score += 10;
      else if (tokens.every((tk) => item.titleLower.includes(tk))) score += 6;
      if (item.category === 'concept') score += 2;
      if (item.category === 'pair' || item.category === 'study') score += 1;

      catCounts.all += 1;
      catCounts[item.category] = (catCounts[item.category] || 0) + 1;
      matchedAll.push({ item, score });
    }

    matchedAll.sort((a, b) => b.score - a.score);

    const visible = matchedAll
      .filter((m) => category === 'all' || m.item.category === category)
      .slice(0, 40)
      .map((m) => m.item);

    return { filtered: visible, counts: catCounts };
  }, [searchIndex, query, category]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query, category]);

  const handleSelectItem = (item) => {
    if (!item) return;
    onClose();
    item.action();
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
      return;
    }
    if (filtered.length === 0) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((prev) => (prev + 1) % filtered.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((prev) => (prev - 1 + filtered.length) % filtered.length);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      handleSelectItem(filtered[activeIndex]);
    }
  };

  if (!isOpen) return null;

  return html`
    <div
      data-modal-open="true"
      className="fixed inset-0 z-50 flex items-start justify-center pt-[8vh] sm:pt-[11vh] px-4 bg-slate-950/70 backdrop-blur-sm"
      onClick=${(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        onKeyDown=${handleKeyDown}
        className="w-full max-w-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[78vh]"
      >
        <!-- Top Search Input -->
        <div className="px-4 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center gap-3">
          <${Search} className="w-5 h-5 text-indigo-500 shrink-0" />
          <input
            ref=${inputRef}
            type="text"
            value=${query}
            onChange=${(e) => setQuery(e.target.value)}
            placeholder="全站即時搜尋：概念、學者、腦區、藥物、陷阱、360 題題庫（例：Dopamine、Milgram、負增強）..."
            className="flex-1 bg-transparent text-sm sm:text-base text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none"
          />
          ${query &&
          html`<button
            type="button"
            onClick=${() => setQuery('')}
            aria-label="清除搜尋字詞"
            className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <${X} className="w-4 h-4" />
          </button>`}
          <button
            type="button"
            onClick=${onClose}
            className="px-2 py-1 rounded-lg text-[11px] font-mono bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200"
          >
            ESC
          </button>
        </div>

        <!-- Category Filter Pills (shown when searching) -->
        ${query.trim() &&
        html`
          <div className="px-4 py-2.5 bg-slate-50/80 dark:bg-slate-950/60 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center gap-1.5">
            ${Object.entries(CATEGORY_META).map(([key, meta]) => {
              const cnt = counts[key] || 0;
              const active = category === key;
              return html`
                <button
                  key=${key}
                  type="button"
                  onClick=${() => setCategory(key)}
                  className=${`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold transition ${
                    active
                      ? 'bg-indigo-600 text-white shadow-sm'
                      : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-800 hover:border-indigo-400'
                  }`}
                >
                  ${meta.label}
                  <span className=${`font-mono text-[10px] ${active ? 'text-indigo-100' : 'text-slate-400'}`}>
                    ${cnt}
                  </span>
                </button>
              `;
            })}
          </div>
        `}

        <!-- Results Body -->
        <div className="flex-1 overflow-y-auto p-3">
          ${!query.trim()
            ? html`
                <div className="p-4 space-y-4">
                  <div className="flex items-center gap-2 text-xs font-bold text-slate-500 dark:text-slate-400">
                    <${Sparkles} className="w-4 h-4 text-indigo-500" />
                    已建立全站索引：共 ${searchIndex.length} 筆條目（涵蓋 16 章精讀、跨章總表與 360 題題庫）
                  </div>
                  <div className="space-y-2">
                    <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                      高頻考點一鍵速搜：
                    </div>
                    <div className="flex flex-wrap gap-2">
                      ${QUICK_CHIPS.map(
                        (chip) => html`
                          <button
                            key=${chip}
                            type="button"
                            onClick=${() => setQuery(chip)}
                            className="px-3 py-1.5 rounded-xl text-xs font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-indigo-100 dark:hover:bg-indigo-950/70 hover:text-indigo-700 dark:hover:text-indigo-300 transition"
                          >
                            ${chip}
                          </button>
                        `
                      )}
                    </div>
                  </div>
                </div>
              `
            : filtered.length === 0
            ? html`
                <div className="py-12 text-center space-y-2">
                  <p className="text-sm font-bold text-slate-700 dark:text-slate-300">
                    找不到包含「${query}」的條目
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    試試英文專有名詞（如 Dopamine、Milgram、SSRI）或更簡短的中文關鍵字。
                  </p>
                </div>
              `
            : html`
                <div className="space-y-1">
                  ${filtered.map((item, idx) => {
                    const meta = CATEGORY_META[item.category] || CATEGORY_META.concept;
                    const Icon = meta.icon;
                    const isSel = idx === activeIndex;
                    return html`
                      <button
                        key=${item.uid}
                        type="button"
                        onMouseEnter=${() => setActiveIndex(idx)}
                        onClick=${() => handleSelectItem(item)}
                        className=${`w-full text-left px-3.5 py-2.5 rounded-xl border transition flex items-start gap-3 ${
                          isSel
                            ? 'bg-indigo-50/90 dark:bg-indigo-950/50 border-indigo-300 dark:border-indigo-700'
                            : 'bg-transparent border-transparent hover:bg-slate-50 dark:hover:bg-slate-800/50'
                        }`}
                      >
                        <div className=${`mt-0.5 w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${meta.badgeCls}`}>
                          <${Icon} className="w-3.5 h-3.5" />
                        </div>
                        <div className="min-w-0 flex-1 space-y-0.5">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className=${`text-[10px] font-bold px-1.5 py-0.5 rounded ${meta.badgeCls}`}>
                              ${meta.label}
                            </span>
                            <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                              ${item.chapterLabel}
                            </span>
                            ${item.metaRight &&
                            html`<span className="text-[10px] font-mono text-slate-400 truncate max-w-[190px]">
                              ${item.metaRight}
                            </span>`}
                          </div>
                          <div className="font-bold text-xs sm:text-sm text-slate-900 dark:text-slate-100 leading-snug break-words">
                            ${item.title}
                          </div>
                          <div className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed line-clamp-2">
                            ${item.subtitle}
                          </div>
                        </div>
                        ${isSel &&
                        html`<span className="shrink-0 self-center text-indigo-500 hidden sm:inline-flex items-center gap-1 text-[11px] font-mono">
                          <${CornerDownLeft} className="w-3.5 h-3.5" />
                        </span>`}
                      </button>
                    `;
                  })}
                </div>
              `}
        </div>

        <!-- Footer Shortcut Hints -->
        <div className="px-4 py-2.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
          <div className="flex items-center gap-3 font-mono">
            <span>↑ ↓ 選擇</span>
            <span>Enter 跳轉</span>
            <span>ESC 關閉</span>
          </div>
          ${query.trim() &&
          html`<span className="font-mono">
            顯示前 ${filtered.length} / ${category === 'all' ? counts.all : counts[category] || 0} 筆匹配
          </span>`}
        </div>
      </div>
    </div>
  `;
}
