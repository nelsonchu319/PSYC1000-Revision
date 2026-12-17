import React, { useState, useRef } from 'react';
import { html } from '../html.js';
import {
  summarizeState,
  buildExportPayload,
  parseAndValidateImport,
  mergeProgressStates,
} from '../utils/storage.js';
import {
  X,
  Download,
  Upload,
  Copy,
  Check,
  AlertTriangle,
  CheckCircle2,
  Database,
  Trash2,
  GitMerge,
  RefreshCw,
  FileJson,
} from 'lucide-react';

export function SettingsModal({
  isOpen,
  onClose,
  appState,
  onUpdateState,
  onReplaceState,
  onResetProgress,
}) {
  const [copied, setCopied] = useState(false);
  const [importText, setImportText] = useState('');
  const [importMode, setImportMode] = useState('merge'); // 'merge' | 'replace'
  const [parseResult, setParseResult] = useState(null);
  const [statusBanner, setStatusBanner] = useState(null); // { type: 'success' | 'error', text }
  const fileInputRef = useRef(null);

  if (!isOpen) return null;

  const currentSummary = summarizeState(appState);

  const handleExportDownload = () => {
    const payload = buildExportPayload(appState);
    const jsonStr = JSON.stringify(payload, null, 2);
    const blob = new Blob([jsonStr], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const dateTag = new Date().toISOString().slice(0, 10);
    const a = document.createElement('a');
    a.href = url;
    a.download = `psychrevision-backup-${dateTag}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    setStatusBanner({
      type: 'success',
      text: `已下載備份檔 psychrevision-backup-${dateTag}.json（包含 ${currentSummary.answeredQuestions} 題作答紀錄、${currentSummary.bookmarks} 題收藏與 ${currentSummary.mockExams} 場模擬考）。`,
    });
  };

  const handleCopyJson = async () => {
    try {
      const payload = buildExportPayload(appState);
      const jsonStr = JSON.stringify(payload, null, 2);
      await navigator.clipboard.writeText(jsonStr);
      setCopied(true);
      setStatusBanner({
        type: 'success',
        text: '已複製完整備份 JSON 至剪貼簿，可直接貼到其他裝置匯入同步！',
      });
      setTimeout(() => setCopied(false), 2200);
    } catch (err) {
      setStatusBanner({
        type: 'error',
        text: '無法存取剪貼簿，請改用「下載 JSON 備份檔」。',
      });
    }
  };

  const evaluateRawText = (text) => {
    setImportText(text);
    setStatusBanner(null);
    if (!text.trim()) {
      setParseResult(null);
      return;
    }
    setParseResult(parseAndValidateImport(text));
  };

  const handleFileSelected = (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      evaluateRawText(String(ev.target.result || ''));
    };
    reader.onerror = () => {
      setParseResult({ ok: false, error: '讀取檔案失敗，請確認檔案未損毀。' });
    };
    reader.readAsText(file, 'utf-8');
    e.target.value = '';
  };

  const handleConfirmImport = () => {
    const res = parseAndValidateImport(importText);
    setParseResult(res);
    if (!res.ok) return;

    const nextState =
      importMode === 'merge' ? mergeProgressStates(appState, res.state) : res.state;
    onReplaceState(nextState);
    const nextSummary = summarizeState(nextState);
    setStatusBanner({
      type: 'success',
      text:
        importMode === 'merge'
          ? `合併同步成功！目前共累計 ${nextSummary.answeredQuestions} 題已作答、${nextSummary.completedConcepts} 個已讀概念、${nextSummary.bookmarks} 題收藏、${nextSummary.mockExams} 場模擬考。`
          : `完整覆蓋還原成功！已套用備份檔進度（${nextSummary.answeredQuestions} 題已作答、${nextSummary.bookmarks} 題收藏、${nextSummary.mockExams} 場模擬考）。`,
    });
    setImportText('');
    setParseResult(null);
  };

  return html`
    <div
      data-modal-open="true"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm overflow-y-auto"
      onClick=${(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
        <!-- Modal Header -->
        <div className="sticky top-0 z-10 px-6 py-4 border-b border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 backdrop-blur-sm flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-indigo-100 dark:bg-indigo-950/70 text-indigo-600 dark:text-indigo-300 flex items-center justify-center">
              <${Database} className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-extrabold text-base text-slate-900 dark:text-slate-100">
                設定與資料備份（Export / Import JSON）
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                將 localStorage 溫習進度、錯題本、收藏與模擬考歷史匯出備份或跨裝置同步
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick=${onClose}
            aria-label="關閉設定視窗"
            className="p-2 rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
          >
            <${X} className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 pb-8 space-y-6">
          <!-- Feedback Toast Banner -->
          ${statusBanner &&
          html`
            <div
              className=${`flex items-start gap-2.5 p-3.5 rounded-xl border text-xs sm:text-sm ${
                statusBanner.type === 'success'
                  ? 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200'
                  : 'bg-rose-50 dark:bg-rose-950/30 border-rose-200 dark:border-rose-800 text-rose-900 dark:text-rose-200'
              }`}
            >
              ${statusBanner.type === 'success'
                ? html`<${CheckCircle2} className="w-4 h-4 shrink-0 mt-0.5 text-emerald-600 dark:text-emerald-400" />`
                : html`<${AlertTriangle} className="w-4 h-4 shrink-0 mt-0.5 text-rose-600 dark:text-rose-400" />`}
              <span>${statusBanner.text}</span>
            </div>
          `}

          <!-- Section 1: Current LocalStorage Snapshot -->
          <div className="space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              目前本機紀錄摘要（localStorage）
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
              ${[
                { label: '已作答題目', value: currentSummary.answeredQuestions },
                { label: '已讀核心概念', value: currentSummary.completedConcepts },
                { label: '待清錯題', value: currentSummary.activeMistakes },
                { label: '手動收藏', value: currentSummary.bookmarks },
                { label: '模擬考紀錄', value: currentSummary.mockExams },
              ].map(
                (item) => html`
                  <div
                    key=${item.label}
                    className="bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 rounded-xl p-3 text-center"
                  >
                    <div className="font-mono text-xl font-extrabold text-indigo-600 dark:text-indigo-400">
                      ${item.value}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      ${item.label}
                    </div>
                  </div>
                `
              )}
            </div>

            <!-- Quick Preferences -->
            <div className="pt-1">
              <label className="flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 text-xs">
                <span className="font-semibold text-slate-700 dark:text-slate-300">預設範圍模式</span>
                <select
                  value=${appState.scopeMode}
                  onChange=${(e) => onUpdateState({ scopeMode: e.target.value })}
                  className="bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg px-2 py-1 text-xs text-slate-900 dark:text-slate-100"
                >
                  <option value="official_final">Final 官方全範圍 (Topics 1–12)</option>
                  <option value="post_midterm">Post-Midterm 重點 (Topics 7–12 · 60–65%)</option>
                  <option value="all_book">全書 16 章（含 Ch.4/10/13/16 課外）</option>
                </select>
              </label>
            </div>
          </div>

          <!-- Section 2: Export Backup -->
          <div className="p-4 rounded-2xl bg-indigo-50/60 dark:bg-indigo-950/25 border border-indigo-200/80 dark:border-indigo-900/60 space-y-3">
            <div className="flex items-center gap-2">
              <${Download} className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
              <h3 className="font-bold text-sm text-indigo-950 dark:text-indigo-200">
                1. 匯出備份（Export JSON）
              </h3>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              匯出完整的版本化 JSON 檔案，保留你的所有答題統計、錯題本掌握狀態、收藏、已讀概念與模擬考紀錄。建議考前定期備份或傳至筆電／平板同步。
            </p>
            <div className="flex flex-wrap gap-2.5">
              <button
                type="button"
                onClick=${handleExportDownload}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs sm:text-sm font-bold shadow-sm transition"
              >
                <${Download} className="w-4 h-4" />
                下載備份 JSON 檔
              </button>
              <button
                type="button"
                onClick=${handleCopyJson}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-indigo-200 dark:border-indigo-800 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-50 dark:hover:bg-slate-800 text-xs sm:text-sm font-semibold transition"
              >
                ${copied
                  ? html`<${Check} className="w-4 h-4 text-emerald-500" />`
                  : html`<${Copy} className="w-4 h-4" />`}
                ${copied ? '已複製 JSON' : '複製 JSON 到剪貼簿'}
              </button>
            </div>
          </div>

          <!-- Section 3: Import & Sync -->
          <div className="p-4 rounded-2xl bg-slate-50/80 dark:bg-slate-950/50 border border-slate-200 dark:border-slate-800 space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <${Upload} className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                <h3 className="font-bold text-sm text-slate-900 dark:text-slate-100">
                  2. 匯入備份或跨裝置同步（Import JSON）
                </h3>
              </div>

              <input
                ref=${fileInputRef}
                type="file"
                accept=".json,application/json"
                onChange=${handleFileSelected}
                className="hidden"
              />
              <button
                type="button"
                onClick=${() => fileInputRef.current && fileInputRef.current.click()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-indigo-400 transition"
              >
                <${FileJson} className="w-3.5 h-3.5 text-indigo-500" />
                選擇 .json 檔案
              </button>
            </div>

            <textarea
              rows="4"
              value=${importText}
              onChange=${(e) => evaluateRawText(e.target.value)}
              placeholder='點擊上方「選擇 .json 檔案」，或直接在此貼上先前複製的 PsychRevision 備份 JSON 內容...'
              className="w-full rounded-xl p-3 font-mono text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            ></textarea>

            <!-- Live Validation Preview -->
            ${parseResult &&
            !parseResult.ok &&
            html`
              <div className="flex items-start gap-2 p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs text-rose-800 dark:text-rose-200">
                <${AlertTriangle} className="w-4 h-4 shrink-0 mt-0.5 text-rose-500" />
                <span>${parseResult.error}</span>
              </div>
            `}

            ${parseResult &&
            parseResult.ok &&
            html`
              <div className="p-3.5 rounded-xl bg-emerald-50/80 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/70 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="inline-flex items-center gap-1.5 font-bold text-emerald-800 dark:text-emerald-300">
                    <${CheckCircle2} className="w-4 h-4" />
                    驗證通過！備份檔內容預覽：
                  </span>
                  ${parseResult.exportedAt &&
                  html`<span className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                    匯出於 ${new Date(parseResult.exportedAt).toLocaleString()}
                  </span>`}
                </div>

                <div className="flex flex-wrap gap-2 text-xs font-mono">
                  <span className="px-2 py-1 rounded-lg bg-white dark:bg-slate-900 border border-emerald-200 dark:border-emerald-900">
                    已作答 ${parseResult.summary.answeredQuestions} 題
                  </span>
                  <span className="px-2 py-1 rounded-lg bg-white dark:bg-slate-900 border border-emerald-200 dark:border-emerald-900">
                    已讀概念 ${parseResult.summary.completedConcepts} 個
                  </span>
                  <span className="px-2 py-1 rounded-lg bg-white dark:bg-slate-900 border border-emerald-200 dark:border-emerald-900">
                    收藏 ${parseResult.summary.bookmarks} 題
                  </span>
                  <span className="px-2 py-1 rounded-lg bg-white dark:bg-slate-900 border border-emerald-200 dark:border-emerald-900">
                    已掌握錯題 ${parseResult.summary.masteredMistakes} 題
                  </span>
                  <span className="px-2 py-1 rounded-lg bg-white dark:bg-slate-900 border border-emerald-200 dark:border-emerald-900">
                    模擬考 ${parseResult.summary.mockExams} 場
                  </span>
                </div>

                <!-- Merge vs Replace Selector -->
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick=${() => setImportMode('merge')}
                    className=${`p-2.5 rounded-xl border text-left text-xs transition flex items-start gap-2 ${
                      importMode === 'merge'
                        ? 'bg-emerald-600 text-white border-emerald-600'
                        : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    <${GitMerge} className="w-4 h-4 shrink-0 mt-0.5" />
                    <div>
                      <div className="font-bold">合併匯入（Merge · 推薦）</div>
                      <div className="text-[11px] opacity-85">
                        保留兩邊已讀概念、收藏與較新答題紀錄，適合跨裝置同步
                      </div>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick=${() => setImportMode('replace')}
                    className=${`p-2.5 rounded-xl border text-left text-xs transition flex items-start gap-2 ${
                      importMode === 'replace'
                        ? 'bg-amber-600 text-white border-amber-600'
                        : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    <${RefreshCw} className="w-4 h-4 shrink-0 mt-0.5" />
                    <div>
                      <div className="font-bold">完整覆蓋（Replace）</div>
                      <div className="text-[11px] opacity-85">
                        以備份檔完全取代本機現有紀錄
                      </div>
                    </div>
                  </button>
                </div>

                <button
                  type="button"
                  onClick=${handleConfirmImport}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-bold shadow-sm transition"
                >
                  <${Upload} className="w-4 h-4" />
                  ${importMode === 'merge' ? '確認合併匯入進度' : '確認覆蓋還原進度'}
                </button>
              </div>
            `}
          </div>

          <!-- Section 4: Danger Zone -->
          <div className="pt-2 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs text-slate-500 dark:text-slate-400">
              需要重新開始一輪乾淨的考前衝刺嗎？建議先下載上方備份檔再清除。
            </div>
            <button
              type="button"
              onClick=${() => {
                if (onResetProgress()) {
                  setStatusBanner({ type: 'success', text: '已清除所有本機答題紀錄與模擬考歷史。' });
                }
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-rose-200 dark:border-rose-900/70 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-xs font-semibold transition"
            >
              <${Trash2} className="w-3.5 h-3.5" />
              重設本機所有進度
            </button>
          </div>
        </div>
      </div>
    </div>
  `;
}
