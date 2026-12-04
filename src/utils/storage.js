const STORAGE_KEY = 'psych_rev_v1';

export const DEFAULT_STATE = {
  theme: 'dark',
  scopeMode: 'post_midterm', // 'post_midterm' | 'cumulative'
  completedConcepts: {}, // { [conceptId]: true }
  questionStats: {}, // { [questionId]: { attempts, correctCount, consecutiveCorrect, everWrong, lastWrong, lastOptionAccuracy, lastAttemptAt, lastSelected } }
  bookmarks: {}, // { [questionId]: true }
  masteredMistakes: {}, // { [questionId]: true }
  mockHistory: [], // [{ id, date, chapters, part1Correct, part1Total, part2StrictCorrect, part2Total, weightedStrict, weightedPerOption, durationSec, trapHits }]
};

function sanitizeBoolMap(obj) {
  const out = {};
  if (obj && typeof obj === 'object' && !Array.isArray(obj)) {
    for (const [k, v] of Object.entries(obj)) {
      if (v) out[String(k)] = true;
    }
  }
  return out;
}

function sanitizeQuestionStats(obj) {
  const out = {};
  if (obj && typeof obj === 'object' && !Array.isArray(obj)) {
    for (const [qid, st] of Object.entries(obj)) {
      if (!st || typeof st !== 'object') continue;
      out[String(qid)] = {
        attempts: Math.max(0, Number(st.attempts) || 0),
        correctCount: Math.max(0, Number(st.correctCount) || 0),
        consecutiveCorrect: Math.max(0, Number(st.consecutiveCorrect) || 0),
        everWrong: !!st.everWrong,
        lastWrong: !!st.lastWrong,
        lastOptionAccuracy:
          typeof st.lastOptionAccuracy === 'number' ? st.lastOptionAccuracy : 0,
        lastSelected: Array.isArray(st.lastSelected) ? st.lastSelected.map(String) : [],
        lastAttemptAt: typeof st.lastAttemptAt === 'string' ? st.lastAttemptAt : null,
      };
    }
  }
  return out;
}

export function normalizeState(raw) {
  const parsed = raw && typeof raw === 'object' ? raw : {};
  return {
    theme: parsed.theme === 'light' ? 'light' : 'dark',
    scopeMode: parsed.scopeMode === 'cumulative' ? 'cumulative' : 'post_midterm',
    completedConcepts: sanitizeBoolMap(parsed.completedConcepts),
    questionStats: sanitizeQuestionStats(parsed.questionStats),
    bookmarks: sanitizeBoolMap(parsed.bookmarks),
    masteredMistakes: sanitizeBoolMap(parsed.masteredMistakes),
    mockHistory: Array.isArray(parsed.mockHistory) ? parsed.mockHistory.slice(0, 20) : [],
  };
}

export function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_STATE };
    return normalizeState(JSON.parse(raw));
  } catch (e) {
    console.warn('Failed to parse localStorage state:', e);
    return { ...DEFAULT_STATE };
  }
}

export function saveState(state) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (e) {
    console.warn('Failed to save localStorage state:', e);
  }
}

export function resetAllProgress(keepThemeAndDate = true, currentState = DEFAULT_STATE) {
  const next = {
    ...DEFAULT_STATE,
    theme: keepThemeAndDate ? currentState.theme : 'dark',
    scopeMode: keepThemeAndDate ? currentState.scopeMode : DEFAULT_STATE.scopeMode,
  };
  saveState(next);
  return next;
}

export function summarizeState(state) {
  const st = normalizeState(state);
  const statEntries = Object.entries(st.questionStats);
  const answeredQuestions = statEntries.filter(([, v]) => v.attempts > 0).length;
  const everWrongCount = statEntries.filter(([, v]) => v.everWrong).length;
  const masteredMistakes = Object.keys(st.masteredMistakes).length;
  const activeMistakes = statEntries.filter(
    ([qid, v]) => v.everWrong && !st.masteredMistakes[qid]
  ).length;
  const completedConcepts = Object.keys(st.completedConcepts).length;
  const bookmarks = Object.keys(st.bookmarks).length;
  const mockExams = st.mockHistory.length;
  return {
    answeredQuestions,
    everWrongCount,
    activeMistakes,
    masteredMistakes,
    completedConcepts,
    bookmarks,
    mockExams,
  };
}

export function buildExportPayload(state) {
  const clean = normalizeState(state);
  return {
    app: 'PsychRevision',
    schemaVersion: 1,
    exportedAt: new Date().toISOString(),
    summary: summarizeState(clean),
    data: clean,
  };
}

export function parseAndValidateImport(rawText) {
  if (!rawText || !rawText.trim()) {
    return { ok: false, error: '請先選擇 JSON 檔案或貼上備份內容。' };
  }
  let parsed;
  try {
    parsed = JSON.parse(rawText);
  } catch (err) {
    return { ok: false, error: `JSON 格式錯誤：${err.message}` };
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return { ok: false, error: '無效的備份格式：最外層必須是 JSON 物件。' };
  }

  // Support both versioned envelope ({ app: 'PsychRevision', data: {...} }) and raw state object
  const isEnvelope = parsed.data && typeof parsed.data === 'object' && !Array.isArray(parsed.data);
  if (parsed.app && parsed.app !== 'PsychRevision') {
    return {
      ok: false,
      error: `此檔案來自其他應用程式（${parsed.app}），並非 PsychRevision 備份檔。`,
    };
  }

  const candidate = isEnvelope ? parsed.data : parsed;
  const knownKeys = [
    'completedConcepts',
    'questionStats',
    'bookmarks',
    'masteredMistakes',
    'mockHistory',
    'examDate',
    'scopeMode',
    'theme',
  ];
  const hasAnyKnownKey = knownKeys.some((k) => k in candidate);
  if (!hasAnyKnownKey) {
    return {
      ok: false,
      error: '找不到可辨識的 PsychRevision 進度欄位（如 questionStats、bookmarks、completedConcepts）。',
    };
  }

  const normalized = normalizeState(candidate);
  return {
    ok: true,
    state: normalized,
    summary: summarizeState(normalized),
    exportedAt: typeof parsed.exportedAt === 'string' ? parsed.exportedAt : null,
    schemaVersion: parsed.schemaVersion || 1,
  };
}

export function mergeProgressStates(currentState, incomingState) {
  const cur = normalizeState(currentState);
  const inc = normalizeState(incomingState);

  const mergedConcepts = { ...cur.completedConcepts, ...inc.completedConcepts };
  const mergedBookmarks = { ...cur.bookmarks, ...inc.bookmarks };

  // Merge questionStats per questionId
  const allQids = new Set([
    ...Object.keys(cur.questionStats),
    ...Object.keys(inc.questionStats),
  ]);
  const mergedStats = {};
  for (const qid of allQids) {
    const a = cur.questionStats[qid];
    const b = inc.questionStats[qid];
    if (a && !b) {
      mergedStats[qid] = a;
    } else if (!a && b) {
      mergedStats[qid] = b;
    } else {
      const aTime = a.lastAttemptAt ? Date.parse(a.lastAttemptAt) : 0;
      const bTime = b.lastAttemptAt ? Date.parse(b.lastAttemptAt) : 0;
      const newer = bTime >= aTime ? b : a;
      mergedStats[qid] = {
        attempts: Math.max(a.attempts, b.attempts),
        correctCount: Math.max(a.correctCount, b.correctCount),
        consecutiveCorrect: newer.consecutiveCorrect,
        everWrong: a.everWrong || b.everWrong,
        lastWrong: newer.lastWrong,
        lastOptionAccuracy: newer.lastOptionAccuracy,
        lastSelected: newer.lastSelected,
        lastAttemptAt: newer.lastAttemptAt || a.lastAttemptAt || b.lastAttemptAt,
      };
    }
  }

  // Merge masteredMistakes (if the newest attempt was wrong, keep unmastered)
  const mergedMastered = { ...cur.masteredMistakes, ...inc.masteredMistakes };
  for (const qid of Object.keys(mergedMastered)) {
    if (mergedStats[qid] && mergedStats[qid].lastWrong) {
      delete mergedMastered[qid];
    }
  }

  // Merge & deduplicate mockHistory by id, newest first
  const mockById = new Map();
  for (const item of [...cur.mockHistory, ...inc.mockHistory]) {
    if (item && item.id) mockById.set(item.id, item);
  }
  const mergedMocks = Array.from(mockById.values())
    .sort((x, y) => (Date.parse(y.date || 0) || 0) - (Date.parse(x.date || 0) || 0))
    .slice(0, 20);

  return {
    theme: cur.theme, // keep local device visual preference
    scopeMode: inc.scopeMode || cur.scopeMode,
    completedConcepts: mergedConcepts,
    questionStats: mergedStats,
    bookmarks: mergedBookmarks,
    masteredMistakes: mergedMastered,
    mockHistory: mergedMocks,
  };
}
