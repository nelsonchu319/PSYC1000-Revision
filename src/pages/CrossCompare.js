import React, { useState, useMemo, useEffect } from 'react';
import { html } from '../html.js';
import {
  GitCompareArrows,
  Search,
  Eye,
  EyeOff,
  Brain,
  Pill,
  Layers,
  Milestone,
  FlaskConical,
  AlertTriangle,
  BookOpen,
  ClipboardCheck,
  Sparkles,
} from 'lucide-react';

const TABLE_ICONS = {
  lecture_exclusives: Sparkles,
  brain_endocrine: Brain,
  neurotransmitters_drugs: Pill,
  perspectives_disorders_therapy: Layers,
  developmental_stages: Milestone,
  classic_studies_revisions: FlaskConical,
  cross_chapter_confusables: AlertTriangle,
};

export function CrossCompare({ compareData, manifest, appState, onUpdateUiState, onNavigate, navIntent }) {
  const tables = (compareData && compareData.tables) || [];
  const activeTableId =
    (appState && appState.uiState && appState.uiState.compareTableId) ||
    (tables.length > 0 ? tables[0].id : 'brain_endocrine');
  const setActiveTableId = (nextId) => {
    if (onUpdateUiState) onUpdateUiState({ compareTableId: nextId });
  };
  const [searchQuery, setSearchQuery] = useState('');
  const [searchAllTables, setSearchAllTables] = useState(false);
  const [activeRecall, setActiveRecall] = useState(false);
  const [revealedIds, setRevealedIds] = useState({});

  useEffect(() => {
    if (!navIntent) return;
    if (navIntent.tableId && onUpdateUiState) {
      onUpdateUiState({ compareTableId: navIntent.tableId });
      setSearchAllTables(false);
    }
    if (typeof navIntent.query === 'string') {
      setSearchQuery(navIntent.query);
    }
  }, [navIntent, onUpdateUiState]);

  const chapterMap = useMemo(() => {
    const map = {};
    if (manifest && manifest.chapters) {
      for (const ch of manifest.chapters) map[ch.id] = ch;
    }
    return map;
  }, [manifest]);

  const currentTable = useMemo(() => {
    return tables.find((t) => t.id === activeTableId) || tables[0] || null;
  }, [tables, activeTableId]);

  const toggleReveal = (rowId) => {
    setRevealedIds((prev) => ({ ...prev, [rowId]: !prev[rowId] }));
  };

  const normalizedQuery = searchQuery.trim().toLowerCase();

  // Cross-table search results when searchAllTables is active and query is non-empty
  const globalSearchMatches = useMemo(() => {
    if (!searchAllTables || !normalizedQuery) return [];
    const results = [];
    for (const tbl of tables) {
      const matchedRows = tbl.rows.filter((row) =>
        row.cells.some((c) => c.toLowerCase().includes(normalizedQuery))
      );
      if (matchedRows.length > 0) {
        results.push({ table: tbl, rows: matchedRows });
      }
    }
    return results;
  }, [tables, searchAllTables, normalizedQuery]);

  const filteredCurrentRows = useMemo(() => {
    if (!currentTable) return [];
    if (!normalizedQuery) return currentTable.rows;
    return currentTable.rows.filter((row) =>
      row.cells.some((c) => c.toLowerCase().includes(normalizedQuery))
    );
  }, [currentTable, normalizedQuery]);

  if (!compareData || tables.length === 0) {
    return html`
      <div className="bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 rounded-2xl p-10 text-center text-sm text-slate-500">
        正在載入跨章節綜合總表...
      </div>
    `;
  }

  const totalRowsCount = tables.reduce((s, t) => s + t.rows.length, 0);

  const renderTableBlock = (tbl, rows) => {
    const Icon = TABLE_ICONS[tbl.id] || GitCompareArrows;
    const recallIdx = typeof tbl.recallColIndex === 'number' ? tbl.recallColIndex : tbl.columns.length - 1;

    return html`
      <div
        key=${tbl.id}
        className="bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm overflow-hidden"
      >
        <!-- Table Header Banner -->
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center justify-center w-7 h-7 rounded-lg bg-indigo-100 dark:bg-indigo-950/70 text-indigo-600 dark:text-indigo-300">
                <${Icon} className="w-4 h-4" />
              </span>
              <h2 className="font-extrabold text-base sm:text-lg text-slate-900 dark:text-slate-100">
                ${tbl.titleZh}
              </h2>
              <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-800 dark:bg-indigo-950/70 dark:text-indigo-300">
                ${tbl.badge}
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              ${tbl.summaryZh}
            </p>
          </div>
          <div className="text-xs font-mono text-slate-500 dark:text-slate-400 shrink-0">
            共 ${rows.length} 組重點對照
          </div>
        </div>

        <!-- Responsive Comparison Table -->
        ${rows.length === 0
          ? html`
              <div className="p-8 text-center text-sm text-slate-500">
                在此總表中找不到包含「${searchQuery}」的條目，建議勾選「搜尋全部 ${tables.length} 張總表」。
              </div>
            `
          : html`
              <div>
                <div className="lg:hidden px-4 py-1.5 bg-slate-50/90 dark:bg-slate-950/60 border-b border-slate-200/70 dark:border-slate-800 text-[11px] text-slate-500 dark:text-slate-400 flex items-center justify-between">
                  <span>提示：窄螢幕可左右滑動表格查看完整對照與跳轉按鈕</span>
                  <span className="font-mono">← →</span>
                </div>
                <div className="overflow-x-auto">
                <table className="w-full text-sm text-left border-collapse">
                  <thead className="bg-slate-100/90 dark:bg-slate-800/80 text-slate-700 dark:text-slate-200 text-xs uppercase tracking-wider">
                    <tr>
                      ${tbl.columns.map(
                        (col, idx) => html`
                          <th key=${idx} className="px-4 py-3 font-bold whitespace-nowrap">
                            ${col}
                            ${activeRecall &&
                            idx >= recallIdx &&
                            html`<span className="ml-1.5 px-1.5 py-0.5 rounded bg-amber-200/80 dark:bg-amber-900/70 text-amber-900 dark:text-amber-200 text-[10px] normal-case">
                              自測遮蔽
                            </span>`}
                          </th>
                        `
                      )}
                      <th className="px-4 py-3 font-bold whitespace-nowrap text-right">
                        跳轉溫習
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200/80 dark:divide-slate-800">
                    ${rows.map((row) => {
                      const isRevealed = !activeRecall || !!revealedIds[row.id];
                      const primaryCh = (row.chapters && row.chapters[0]) || 'ch01';
                      return html`
                        <tr
                          key=${row.id}
                          className="bg-white dark:bg-slate-900/40 hover:bg-slate-50/80 dark:hover:bg-slate-800/30 transition align-top"
                        >
                          ${row.cells.map((cell, cIdx) => {
                            const shouldMask = activeRecall && cIdx >= recallIdx && !isRevealed;
                            return html`
                              <td
                                key=${cIdx}
                                onClick=${() => activeRecall && cIdx >= recallIdx && toggleReveal(row.id)}
                                className=${`px-4 py-3.5 leading-relaxed ${
                                  cIdx === 0
                                    ? 'font-bold text-slate-900 dark:text-slate-100 min-w-[175px]'
                                    : cIdx === tbl.columns.length - 1
                                    ? 'text-slate-700 dark:text-slate-300 min-w-[220px]'
                                    : 'text-slate-700 dark:text-slate-300 min-w-[160px]'
                                } ${
                                  activeRecall && cIdx >= recallIdx ? 'cursor-pointer select-none' : ''
                                }`}
                              >
                                ${shouldMask
                                  ? html`
                                      <div className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-100 dark:bg-slate-800/90 border border-dashed border-slate-300 dark:border-slate-700 text-xs text-slate-500 dark:text-slate-400 hover:border-indigo-400">
                                        <${Eye} className="w-3.5 h-3.5 text-indigo-500" />
                                        點擊揭曉考點
                                      </div>
                                    `
                                  : html`<span
                                      className=${`whitespace-pre-line ${
                                        cIdx === tbl.columns.length - 1
                                          ? 'text-rose-700 dark:text-rose-300 font-medium'
                                          : ''
                                      }`}
                                    >
                                      ${cell}
                                    </span>`}
                              </td>
                            `;
                          })}

                          <!-- Quick Chapter Jump Buttons -->
                          <td className="px-4 py-3.5 text-right whitespace-nowrap">
                            <div className="flex flex-col items-end gap-1.5">
                              <div className="flex flex-wrap justify-end gap-1 max-w-[150px]">
                                ${(row.chapters || []).map((chId) => {
                                  const chInfo = chapterMap[chId];
                                  return html`
                                    <button
                                      key=${chId}
                                      type="button"
                                      title=${chInfo ? `精讀 Ch.${chInfo.number} ${chInfo.titleZh}` : chId}
                                      onClick=${() => onNavigate('study', chId)}
                                      className="px-1.5 py-0.5 rounded bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100 dark:hover:bg-indigo-900/70 text-[11px] font-mono font-semibold transition"
                                    >
                                      ${chInfo ? `Ch.${chInfo.number}` : chId}
                                    </button>
                                  `;
                                })}
                              </div>
                              <div className="flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick=${() => onNavigate('study', primaryCh)}
                                  title="前往對應章節精讀"
                                  className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-semibold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:text-indigo-600 dark:hover:text-indigo-300 transition"
                                >
                                  <${BookOpen} className="w-3 h-3" />
                                  精讀
                                </button>
                                <button
                                  type="button"
                                  onClick=${() => onNavigate('drill', primaryCh)}
                                  title="前往對應章節操練"
                                  className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-semibold bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 hover:opacity-90 transition"
                                >
                                  <${ClipboardCheck} className="w-3 h-3" />
                                  做題
                                </button>
                              </div>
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
    `;
  };

  return html`
    <div className="space-y-6">
      <!-- Hero Header -->
      <div className="bg-gradient-to-br from-sky-600 via-indigo-700 to-slate-900 rounded-2xl p-6 text-white shadow-lg">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 text-xs font-semibold backdrop-blur-sm">
              <${Sparkles} className="w-3.5 h-3.5 text-amber-300" />
              考前衝刺總表 · 橫跨 Ch. 1 – Ch. 16
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight flex items-center gap-2.5">
              <${GitCompareArrows} className="w-7 h-7 text-sky-200 shrink-0" />
              Cross-Chapter Compare 跨章節綜合比較
            </h1>
            <p className="text-indigo-100/90 text-sm max-w-2xl leading-relaxed">
              ${compareData.subtitleZh} 共整理 <strong>${tables.length} 大主題、${totalRowsCount} 組高混淆跨章對照</strong>，支援一鍵 Active Recall 遮蔽自測與直接跳轉原章精讀。
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick=${() => {
                setActiveRecall((v) => !v);
                setRevealedIds({});
              }}
              className=${`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition shadow-sm ${
                activeRecall
                  ? 'bg-amber-400 text-slate-950 hover:bg-amber-300'
                  : 'bg-white/15 hover:bg-white/25 text-white border border-white/25'
              }`}
            >
              ${activeRecall
                ? html`<${EyeOff} className="w-4 h-4" />`
                : html`<${Eye} className="w-4 h-4" />`}
              ${activeRecall ? '關閉 Active Recall 遮蔽' : '開啟 Active Recall 遮蔽自測'}
            </button>
          </div>
        </div>
      </div>

      <!-- Topic Selector Cards + Search Bar -->
      <div className="bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-5 shadow-sm space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
          ${tables.map((tbl) => {
            const Icon = TABLE_ICONS[tbl.id] || GitCompareArrows;
            const active = !searchAllTables && activeTableId === tbl.id;
            return html`
              <button
                key=${tbl.id}
                type="button"
                onClick=${() => {
                  setActiveTableId(tbl.id);
                  setSearchAllTables(false);
                }}
                className=${`text-left p-3.5 rounded-xl border transition flex items-start gap-3 ${
                  active
                    ? tbl.id === 'lecture_exclusives'
                      ? 'bg-gradient-to-r from-amber-500 to-orange-600 text-white border-amber-500 shadow-sm'
                      : 'bg-indigo-600 text-white border-indigo-600 shadow-sm'
                    : tbl.id === 'lecture_exclusives'
                    ? 'bg-amber-50/70 dark:bg-amber-950/30 text-amber-950 dark:text-amber-100 border-amber-300 dark:border-amber-800/80 hover:border-amber-500'
                    : 'bg-slate-50/80 dark:bg-slate-950/50 text-slate-800 dark:text-slate-200 border-slate-200 dark:border-slate-800 hover:border-indigo-400 dark:hover:border-indigo-600'
                }`}
              >
                <div
                  className=${`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                    active
                      ? 'bg-white/20 text-white'
                      : 'bg-indigo-100 dark:bg-indigo-950/70 text-indigo-600 dark:text-indigo-300'
                  }`}
                >
                  <${Icon} className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="font-bold text-xs sm:text-sm leading-snug">
                    ${tbl.titleZh}
                  </div>
                  <div
                    className=${`text-[11px] mt-0.5 ${
                      active ? 'text-indigo-100' : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    ${tbl.badge} · ${tbl.rows.length} 列
                  </div>
                </div>
              </button>
            `;
          })}
        </div>

        <!-- Search & Global Filter Row -->
        <div className="flex flex-col sm:flex-row sm:items-center gap-3 pt-1">
          <div className="relative flex-1">
            <${Search} className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value=${searchQuery}
              onChange=${(e) => setSearchQuery(e.target.value)}
              placeholder="跨章關鍵字速查（例：Dopamine、Hippocampus、Erikson、Milgram、SSRI、GABA...）"
              className="w-full pl-10 pr-4 py-2.5 rounded-xl text-sm bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>
          <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-600 dark:text-slate-300 cursor-pointer shrink-0 px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800/80">
            <input
              type="checkbox"
              checked=${searchAllTables}
              onChange=${(e) => setSearchAllTables(e.target.checked)}
              className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
            />
            同時搜尋全部 ${tables.length} 張總表
          </label>
        </div>
      </div>

      <!-- Active Recall Banner -->
      ${activeRecall &&
      html`
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/60 text-xs sm:text-sm text-amber-900 dark:text-amber-200">
          <span>
            <strong>Active Recall 自測中：</strong>已遮蔽右方核心機制與考場防雷欄，先在腦中回想再點擊任意儲存格揭曉！
          </span>
          <button
            type="button"
            onClick=${() => setRevealedIds({})}
            className="text-xs font-bold underline hover:opacity-80"
          >
            全部重新遮蔽
          </button>
        </div>
      `}

      <!-- Rendered Table(s) -->
      ${searchAllTables && normalizedQuery
        ? globalSearchMatches.length === 0
          ? html`
              <div className="bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 rounded-2xl p-10 text-center space-y-2">
                <p className="font-bold text-slate-700 dark:text-slate-300">
                  全部 ${tables.length} 張總表中皆無符合「${searchQuery}」的條目
                </p>
                <button
                  type="button"
                  onClick=${() => setSearchQuery('')}
                  className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline"
                >
                  清除搜尋
                </button>
              </div>
            `
          : html`<div className="space-y-6">
              ${globalSearchMatches.map(({ table, rows }) => renderTableBlock(table, rows))}
            </div>`
        : currentTable && renderTableBlock(currentTable, filteredCurrentRows)}
    </div>
  `;
}
