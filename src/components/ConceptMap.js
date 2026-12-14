import React, { useState, useMemo, useEffect } from 'react';
import { html } from '../html.js';
import {
  CheckCircle2,
  Circle,
  Eye,
  EyeOff,
  GitBranch,
  AlertOctagon,
  Sparkles,
  BookOpen,
  FlaskConical,
} from 'lucide-react';

const BRANCH_COLORS = [
  { stroke: '#6366f1', fill: 'rgba(99, 102, 241, 0.14)', text: '#818cf8', dot: '#6366f1' }, // indigo
  { stroke: '#0ea5e9', fill: 'rgba(14, 165, 233, 0.14)', text: '#38bdf8', dot: '#0ea5e9' }, // sky
  { stroke: '#8b5cf6', fill: 'rgba(139, 92, 246, 0.14)', text: '#a78bfa', dot: '#8b5cf6' }, // violet
  { stroke: '#14b8a6', fill: 'rgba(20, 184, 166, 0.14)', text: '#2dd4bf', dot: '#14b8a6' }, // teal
  { stroke: '#f59e0b', fill: 'rgba(245, 158, 11, 0.14)', text: '#fbbf24', dot: '#f59e0b' }, // amber
  { stroke: '#ec4899', fill: 'rgba(236, 72, 153, 0.14)', text: '#f472b6', dot: '#ec4899' }, // pink
  { stroke: '#10b981', fill: 'rgba(16, 185, 129, 0.14)', text: '#34d399', dot: '#10b981' }, // emerald
];

function shortText(str, maxLen) {
  if (!str) return '';
  return str.length > maxLen ? str.slice(0, maxLen - 1) + '…' : str;
}

function extractSecNums(str) {
  if (!str) return [];
  const matches = str.match(/\d+\.\d+/g);
  return matches || [];
}

export function ConceptMap({
  guide,
  completedConcepts,
  activeRecall,
  onToggleConcept,
}) {
  const [selectedConceptId, setSelectedConceptId] = useState(
    guide && guide.coreConcepts && guide.coreConcepts[0] ? guide.coreConcepts[0].id : null
  );
  const [selectedSectionKey, setSelectedSectionKey] = useState(null);
  const [showCrossLinks, setShowCrossLinks] = useState(true);
  const [inspectorRevealed, setInspectorRevealed] = useState(false);

  useEffect(() => {
    setSelectedConceptId(
      guide && guide.coreConcepts && guide.coreConcepts[0] ? guide.coreConcepts[0].id : null
    );
    setSelectedSectionKey(null);
    setInspectorRevealed(false);
  }, [guide && guide.chapterId]);

  useEffect(() => {
    setInspectorRevealed(false);
  }, [selectedConceptId, activeRecall]);

  // Build hierarchical layout & cross-links purely from guide JSON
  const layout = useMemo(() => {
    if (!guide || !guide.coreConcepts) return null;

    // 1. Group concepts by section preserving original order
    const sectionOrder = [];
    const bySection = {};
    for (const c of guide.coreConcepts) {
      const key = c.section || 'Overview';
      if (!bySection[key]) {
        bySection[key] = [];
        sectionOrder.push(key);
      }
      bySection[key].push(c);
    }

    // 2. Vertical layout geometry
    const nodeH = 44;
    const nodeGap = 10;
    const groupGap = 18;
    const padY = 26;

    let curY = padY;
    const sectionNodes = [];
    const conceptNodes = [];
    const conceptById = {};

    sectionOrder.forEach((secKey, sIdx) => {
      const items = bySection[secKey];
      const color = BRANCH_COLORS[sIdx % BRANCH_COLORS.length];
      const startY = curY;

      items.forEach((c) => {
        const cy = curY + nodeH / 2;
        const cNode = {
          concept: c,
          sectionKey: secKey,
          color,
          x: 525,
          y: curY,
          w: 360,
          h: nodeH,
          cy,
        };
        conceptNodes.push(cNode);
        conceptById[c.id] = cNode;
        curY += nodeH + nodeGap;
      });

      const endY = curY - nodeGap;
      const midY = (startY + endY) / 2;
      const secH = 42;
      sectionNodes.push({
        key: secKey,
        shortLabel: shortText(secKey, 27),
        count: items.length,
        color,
        x: 245,
        y: midY - secH / 2,
        w: 220,
        h: secH,
        cy: midY,
      });

      curY += groupGap;
    });

    const totalH = Math.max(360, curY - groupGap + padY);
    const hubH = 74;
    const hub = {
      x: 20,
      y: totalH / 2 - hubH / 2,
      w: 175,
      h: hubH,
      cy: totalH / 2,
    };

    // 3. Derive gold cross-links from confusablePairs matching concepts
    const crossLinks = [];
    const seenPairs = new Set();
    const pairs = guide.confusablePairs || [];

    for (const pair of pairs) {
      const pSecs = extractSecNums(pair.category || '');
      const leftWords = ((pair.left && pair.left.termEn) || '')
        .toLowerCase()
        .split(/[^a-z]+/)
        .filter((w) => w.length >= 5);
      const rightWords = ((pair.right && pair.right.termEn) || '')
        .toLowerCase()
        .split(/[^a-z]+/)
        .filter((w) => w.length >= 5);

      const scoreConcept = (c, words) => {
        const hay = `${c.termEn} ${c.definitionEn || ''}`.toLowerCase();
        let sc = 0;
        for (const w of words) {
          if (hay.includes(w)) sc += 2;
        }
        const cSecs = extractSecNums(c.section || '');
        if (pSecs.some((s) => cSecs.includes(s))) sc += 1;
        return sc;
      };

      let bestL = null;
      let bestLScore = 0;
      let bestR = null;
      let bestRScore = 0;

      for (const cn of conceptNodes) {
        const sl = scoreConcept(cn.concept, leftWords);
        if (sl > bestLScore) {
          bestLScore = sl;
          bestL = cn;
        }
      }
      for (const cn of conceptNodes) {
        if (bestL && cn.concept.id === bestL.concept.id) continue;
        const sr = scoreConcept(cn.concept, rightWords);
        if (sr > bestRScore) {
          bestRScore = sr;
          bestR = cn;
        }
      }

      if (bestL && bestR && bestLScore >= 2 && bestRScore >= 2) {
        const key = [bestL.concept.id, bestR.concept.id].sort().join('::');
        if (!seenPairs.has(key)) {
          seenPairs.add(key);
          crossLinks.push({
            id: pair.id,
            from: bestL,
            to: bestR,
            pair,
          });
        }
      }
    }

    return {
      totalH,
      hub,
      sectionNodes,
      conceptNodes,
      conceptById,
      crossLinks: crossLinks.slice(0, 7),
    };
  }, [guide]);

  const activeNode =
    layout && ((selectedConceptId && layout.conceptById[selectedConceptId]) || layout.conceptNodes[0]);
  const activeConcept = activeNode ? activeNode.concept : null;
  const activeSecs = activeConcept ? extractSecNums(activeConcept.section) : [];

  // Find confusable pairs & studies related to active concept
  const relatedPairs = useMemo(() => {
    if (!activeConcept || !guide) return [];
    const termWords = activeConcept.termEn
      .toLowerCase()
      .split(/[^a-z]+/)
      .filter((w) => w.length >= 5);
    return (guide.confusablePairs || [])
      .filter((p) => {
        const pSecs = extractSecNums(p.category || '');
        const pText = `${p.left?.termEn || ''} ${p.right?.termEn || ''} ${p.trapWarning || ''}`.toLowerCase();
        const secHit = activeSecs.some((s) => pSecs.includes(s));
        const wordHit = termWords.some((w) => pText.includes(w));
        return wordHit || secHit;
      })
      .slice(0, 2);
  }, [activeConcept, guide]);

  const relatedStudies = useMemo(() => {
    if (!activeConcept || !guide) return [];
    return (guide.classicStudies || [])
      .filter((st) => {
        const stSecs = extractSecNums(st.section || '');
        return activeSecs.some((s) => stSecs.includes(s));
      })
      .slice(0, 2);
  }, [activeConcept, guide]);

  if (!guide || !layout) return null;

  const masteredCount = guide.coreConcepts.filter((c) => completedConcepts[c.id]).length;
  const isMasked = activeRecall && !inspectorRevealed;

  return html`
    <div className="space-y-5">
      <!-- Map Controls Header -->
      <div className="bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-5 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-0.5">
            <h3 className="font-bold text-sm sm:text-base flex items-center gap-2 text-slate-900 dark:text-slate-100">
              <${GitBranch} className="w-4 h-4 text-indigo-500" />
              互動式章節概念心智圖（Interactive Concept Map）
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              點擊任一小節或右側概念節點，即可高亮關聯脈絡並在下方檢視中英精讀、易混淆警訊與相關經典研究。
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <button
              type="button"
              onClick=${() => setShowCrossLinks((v) => !v)}
              className=${`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl font-semibold border transition ${
                showCrossLinks
                  ? 'bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 border-amber-300 dark:border-amber-700/70'
                  : 'bg-slate-50 dark:bg-slate-950 text-slate-500 border-slate-200 dark:border-slate-800'
              }`}
            >
              <span className="w-3 h-0.5 border-t-2 border-dashed border-amber-500 inline-block"></span>
              ${showCrossLinks
                ? `易混淆連線 (${layout.crossLinks.length})`
                : '顯示易混淆連線'}
            </button>
            <span className="text-[11px] text-slate-400 hidden sm:inline">
              綠點＝已掌握 (${masteredCount}/${guide.coreConcepts.length})
            </span>
          </div>
        </div>

        <!-- Scrollable Responsive SVG Canvas -->
        <div className="overflow-x-auto rounded-xl border border-slate-200/90 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/70 p-2">
          <div className="text-[11px] text-slate-400 text-right pr-2 pb-1 md:hidden">
            ← 可左右滑動檢視完整心智圖 →
          </div>
          <svg
            viewBox=${`0 0 970 ${layout.totalH}`}
            className="w-full min-w-[740px] h-auto select-none"
            role="img"
            aria-label=${`Ch. ${guide.number} Concept Map`}
          >
            <!-- Edges: Hub -> Sections -->
            ${layout.sectionNodes.map((sn) => {
              const isHighlighted =
                selectedSectionKey === sn.key ||
                (activeNode && activeNode.sectionKey === sn.key);
              const x1 = layout.hub.x + layout.hub.w;
              const y1 = layout.hub.cy;
              const x2 = sn.x;
              const y2 = sn.cy;
              const cx1 = x1 + 32;
              const cx2 = x2 - 32;
              return html`
                <path
                  key=${'h-' + sn.key}
                  d=${`M ${x1} ${y1} C ${cx1} ${y1}, ${cx2} ${y2}, ${x2} ${y2}`}
                  fill="none"
                  stroke=${sn.color.stroke}
                  strokeWidth=${isHighlighted ? 2.8 : 1.5}
                  strokeOpacity=${isHighlighted ? 0.95 : 0.35}
                />
              `;
            })}

            <!-- Edges: Sections -> Concepts -->
            ${layout.conceptNodes.map((cn) => {
              const sn = layout.sectionNodes.find((s) => s.key === cn.sectionKey);
              if (!sn) return null;
              const isHighlighted =
                selectedSectionKey === cn.sectionKey ||
                (activeConcept && activeConcept.id === cn.concept.id);
              const x1 = sn.x + sn.w;
              const y1 = sn.cy;
              const x2 = cn.x;
              const y2 = cn.cy;
              const cx1 = x1 + 28;
              const cx2 = x2 - 28;
              return html`
                <path
                  key=${'s-' + cn.concept.id}
                  d=${`M ${x1} ${y1} C ${cx1} ${y1}, ${cx2} ${y2}, ${x2} ${y2}`}
                  fill="none"
                  stroke=${cn.color.stroke}
                  strokeWidth=${isHighlighted ? 2.6 : 1.25}
                  strokeOpacity=${isHighlighted ? 0.95 : 0.3}
                />
              `;
            })}

            <!-- Gold Dashed Cross-Links (Confusable Pairs) -->
            ${showCrossLinks &&
            layout.crossLinks.map((lnk, i) => {
              const isTouched =
                activeConcept &&
                (activeConcept.id === lnk.from.concept.id ||
                  activeConcept.id === lnk.to.concept.id);
              const x = lnk.from.x + lnk.from.w;
              const y1 = lnk.from.cy;
              const y2 = lnk.to.cy;
              const bulge = 22 + (i % 4) * 14;
              return html`
                <path
                  key=${'xl-' + lnk.id}
                  d=${`M ${x} ${y1} C ${x + bulge} ${y1}, ${x + bulge} ${y2}, ${x} ${y2}`}
                  fill="none"
                  stroke="#f59e0b"
                  strokeWidth=${isTouched ? 2.6 : 1.5}
                  strokeDasharray="5 4"
                  strokeOpacity=${isTouched ? 1 : 0.48}
                />
              `;
            })}

            <!-- Center Chapter Hub Node -->
            <g
              onClick=${() => setSelectedSectionKey(null)}
              className="cursor-pointer"
            >
              <rect
                x=${layout.hub.x}
                y=${layout.hub.y}
                width=${layout.hub.w}
                height=${layout.hub.h}
                rx="14"
                fill="#4f46e5"
                stroke="#818cf8"
                strokeWidth="1.8"
              />
              <text
                x=${layout.hub.x + layout.hub.w / 2}
                y=${layout.hub.y + 24}
                textAnchor="middle"
                fill="#e0e7ff"
                fontSize="11"
                fontWeight="700"
                fontFamily="JetBrains Mono, monospace"
              >
                ${`CH. ${String(guide.number).padStart(2, '0')} · ${guide.pdfPages || ''}`}
              </text>
              <text
                x=${layout.hub.x + layout.hub.w / 2}
                y=${layout.hub.y + 44}
                textAnchor="middle"
                fill="#ffffff"
                fontSize="12.5"
                fontWeight="800"
              >
                ${shortText(guide.titleEn, 20)}
              </text>
              <text
                x=${layout.hub.x + layout.hub.w / 2}
                y=${layout.hub.y + 62}
                textAnchor="middle"
                fill="#c7d2fe"
                fontSize="11"
                fontWeight="600"
              >
                ${guide.titleZh}
              </text>
            </g>

            <!-- Section Branch Nodes -->
            ${layout.sectionNodes.map((sn) => {
              const isSelected =
                selectedSectionKey === sn.key ||
                (activeNode && activeNode.sectionKey === sn.key);
              return html`
                <g
                  key=${sn.key}
                  onClick=${() => {
                    setSelectedSectionKey((prev) => (prev === sn.key ? null : sn.key));
                    const firstInSec = layout.conceptNodes.find(
                      (c) => c.sectionKey === sn.key
                    );
                    if (firstInSec) setSelectedConceptId(firstInSec.concept.id);
                  }}
                  className="cursor-pointer"
                >
                  <rect
                    x=${sn.x}
                    y=${sn.y}
                    width=${sn.w}
                    height=${sn.h}
                    rx="11"
                    fill=${isSelected ? sn.color.fill : 'rgba(148, 163, 184, 0.12)'}
                    stroke=${sn.color.stroke}
                    strokeWidth=${isSelected ? 2.2 : 1.1}
                    strokeOpacity=${isSelected ? 1 : 0.55}
                  />
                  <circle cx=${sn.x + 14} cy=${sn.cy} r="4.5" fill=${sn.color.dot} />
                  <text
                    x=${sn.x + 26}
                    y=${sn.cy + 4}
                    fontSize="11.5"
                    fontWeight="700"
                    className="fill-slate-800 dark:fill-slate-100"
                  >
                    ${sn.shortLabel}
                  </text>
                </g>
              `;
            })}

            <!-- Clickable Concept Nodes -->
            ${layout.conceptNodes.map((cn) => {
              const isSelected = activeConcept && activeConcept.id === cn.concept.id;
              const isDone = !!completedConcepts[cn.concept.id];
              const isLinkedToSelected =
                showCrossLinks &&
                activeConcept &&
                layout.crossLinks.some(
                  (l) =>
                    (l.from.concept.id === activeConcept.id &&
                      l.to.concept.id === cn.concept.id) ||
                    (l.to.concept.id === activeConcept.id &&
                      l.from.concept.id === cn.concept.id)
                );

              return html`
                <g
                  key=${cn.concept.id}
                  onClick=${() => {
                    setSelectedConceptId(cn.concept.id);
                    setSelectedSectionKey(null);
                  }}
                  className="cursor-pointer"
                >
                  <rect
                    x=${cn.x}
                    y=${cn.y}
                    width=${cn.w}
                    height=${cn.h}
                    rx="10"
                    fill=${isSelected
                      ? cn.color.fill
                      : isLinkedToSelected
                      ? 'rgba(245, 158, 11, 0.15)'
                      : 'rgba(148, 163, 184, 0.08)'}
                    stroke=${isSelected
                      ? cn.color.stroke
                      : isLinkedToSelected
                      ? '#f59e0b'
                      : 'rgba(148, 163, 184, 0.4)'}
                    strokeWidth=${isSelected ? 2.4 : isLinkedToSelected ? 1.8 : 1}
                  />
                  <circle
                    cx=${cn.x + 14}
                    cy=${cn.cy}
                    r="4.5"
                    fill=${isDone ? '#10b981' : cn.color.dot}
                    fillOpacity=${isDone ? 1 : 0.45}
                  />
                  <text
                    x=${cn.x + 26}
                    y=${cn.y + 18}
                    fontSize="11.5"
                    fontWeight=${isSelected ? '800' : '600'}
                    className="fill-slate-900 dark:fill-slate-100"
                  >
                    ${shortText(cn.concept.termEn, 41)}
                  </text>
                  <text
                    x=${cn.x + 26}
                    y=${cn.y + 34}
                    fontSize="10.5"
                    className="fill-slate-500 dark:fill-slate-400"
                  >
                    ${shortText(cn.concept.termZh, 28)}
                    ${cn.concept.pageRef ? ` · ${cn.concept.pageRef}` : ''}
                  </text>
                </g>
              `;
            })}
          </svg>
        </div>
      </div>

      <!-- Interactive Concept Inspector Card -->
      ${activeConcept &&
      html`
        <div className="bg-white dark:bg-slate-900/95 border-2 border-indigo-200 dark:border-indigo-800/70 rounded-2xl p-5 sm:p-6 shadow-sm space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="font-mono font-bold text-indigo-600 dark:text-indigo-400">
                  ${activeConcept.section}
                </span>
                ${activeConcept.pageRef &&
                html`<span className="font-mono px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                  OpenStax ${activeConcept.pageRef}
                </span>`}
              </div>
              <h4 className="text-lg font-extrabold text-slate-900 dark:text-slate-100 mt-1">
                ${activeConcept.termEn}
                <span className="ml-2 text-sm font-semibold text-slate-500 dark:text-slate-400">
                  ${activeConcept.termZh}
                </span>
              </h4>
            </div>

            <div className="flex items-center gap-2">
              ${activeRecall &&
              html`<button
                type="button"
                onClick=${() => setInspectorRevealed((v) => !v)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-amber-100 text-amber-900 dark:bg-amber-950/70 dark:text-amber-200"
              >
                ${isMasked
                  ? html`<${Eye} className="w-3.5 h-3.5" /> 顯示解釋`
                  : html`<${EyeOff} className="w-3.5 h-3.5" /> 遮蔽`}
              </button>`}

              <button
                type="button"
                onClick=${() => onToggleConcept(activeConcept.id)}
                className=${`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition ${
                  completedConcepts[activeConcept.id]
                    ? 'bg-emerald-100 text-emerald-800 border-emerald-300 dark:bg-emerald-950/70 dark:text-emerald-300 dark:border-emerald-800'
                    : 'bg-white dark:bg-slate-950 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                ${completedConcepts[activeConcept.id]
                  ? html`<${CheckCircle2} className="w-3.5 h-3.5" /> 已掌握`
                  : html`<${Circle} className="w-3.5 h-3.5" /> 標記已讀`}
              </button>
            </div>
          </div>

          <!-- Definition & Exam Tip (Active Recall aware) -->
          <div
            onClick=${() => isMasked && setInspectorRevealed(true)}
            className=${`relative space-y-3 ${isMasked ? 'cursor-pointer' : ''}`}
          >
            <div className=${isMasked ? 'recall-blur space-y-3' : 'space-y-3'}>
              <p className="text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                ${activeConcept.definitionZh}
              </p>
              <p className="text-xs italic text-slate-500 dark:text-slate-400">
                ${activeConcept.definitionEn}
              </p>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200/80 dark:border-slate-800 text-xs leading-relaxed">
                  <span className="font-bold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1">
                    <${BookOpen} className="w-3.5 h-3.5 text-indigo-500" />
                    實例：
                  </span>
                  <span className="text-slate-600 dark:text-slate-300">${activeConcept.example}</span>
                </div>
                <div className="p-3 rounded-xl bg-amber-50/70 dark:bg-amber-950/25 border border-amber-200/80 dark:border-amber-900/50 text-xs leading-relaxed">
                  <span className="font-bold text-amber-900 dark:text-amber-300 inline-flex items-center gap-1">
                    <${Sparkles} className="w-3.5 h-3.5" />
                    考場提醒：
                  </span>
                  <span className="text-amber-950/90 dark:text-amber-200/90">${activeConcept.examTip}</span>
                </div>
              </div>
            </div>
            ${isMasked &&
            html`
              <div className="absolute inset-0 flex items-center justify-center">
                <span className="px-3.5 py-1.5 rounded-full bg-slate-900/85 dark:bg-amber-500 text-white text-xs font-semibold shadow">
                  先回想此節點重點，再點擊顯示答案
                </span>
              </div>
            `}
          </div>

          <!-- Linked Confusable Warnings & Classic Studies -->
          ${(relatedPairs.length > 0 || relatedStudies.length > 0) &&
          html`
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-3 border-t border-slate-100 dark:border-slate-800">
              ${relatedPairs.length > 0 &&
              html`
                <div className="space-y-2">
                  <div className="text-xs font-bold text-rose-700 dark:text-rose-400 flex items-center gap-1.5">
                    <${AlertOctagon} className="w-3.5 h-3.5" />
                    相關易混淆陷阱
                  </div>
                  ${relatedPairs.map(
                    (p) => html`
                      <div
                        key=${p.id}
                        className="p-2.5 rounded-xl bg-rose-50/60 dark:bg-rose-950/25 border border-rose-200/70 dark:border-rose-900/50 text-xs space-y-1"
                      >
                        <div className="font-bold text-rose-900 dark:text-rose-200">
                          ${p.left?.termEn} vs. ${p.right?.termEn}
                        </div>
                        <div className="text-rose-800/90 dark:text-rose-300/90 leading-relaxed">
                          ${p.trapWarning}
                        </div>
                      </div>
                    `
                  )}
                </div>
              `}

              ${relatedStudies.length > 0 &&
              html`
                <div className="space-y-2">
                  <div className="text-xs font-bold text-indigo-700 dark:text-indigo-400 flex items-center gap-1.5">
                    <${FlaskConical} className="w-3.5 h-3.5" />
                    同節經典研究
                  </div>
                  ${relatedStudies.map(
                    (st) => html`
                      <div
                        key=${st.id}
                        className="p-2.5 rounded-xl bg-indigo-50/60 dark:bg-indigo-950/25 border border-indigo-200/70 dark:border-indigo-900/50 text-xs space-y-1"
                      >
                        <div className="font-bold text-indigo-900 dark:text-indigo-200">
                          ${st.researcher} (${st.year}) · ${st.nameZh}
                        </div>
                        <div className="text-slate-600 dark:text-slate-300 leading-relaxed">
                          ${st.keyFindings}
                        </div>
                      </div>
                    `
                  )}
                </div>
              `}
            </div>
          `}
        </div>
      `}
    </div>
  `;
}
