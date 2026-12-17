const STORAGE_KEY = 'psych_rev_v1';

export const DEFAULT_UI_STATE = {
  activeTab: 'dashboard', // 'dashboard' | 'study' | 'drill' | 'traps' | 'compare' | 'mock' | 'mistakes'
  selectedChapterId: 'ch12',
  studySubTab: 'concepts', // 'concepts' | 'pairs' | 'studies' | 'map' | 'depth'
  compareTableId: 'lecture_exclusives',
};

export const DEFAULT_DRILL_STATE = {
  partFilter: 'ALL', // 'ALL' | 'I' | 'II'
  statusFilter: 'ALL', // 'ALL' | 'UNANSWERED' | 'WRONG'
  notesFilter: 'ALL', // 'ALL' | 'IN_NOTES' | 'EXCLUSIVE'
  viewMode: 'focus', // 'focus' | 'list'
  focusIndexByChapter: {}, // { [chapterId]: number }
  draftSelections: {}, // { [questionId]: string[] }
  draftNoneMarked: {}, // { [questionId]: true }
  retryingIds: {}, // { [questionId]: true } (explicitly clicked Retry)
};

export const DEFAULT_TRAP_STATE = {
  preset: 'part2_only',
  scopeChoice: 'official_final',
  statusFilter: 'ALL',
  notesFilter: 'ALL', // 'ALL' | 'IN_NOTES' | 'EXCLUSIVE'
  customPart: 'ALL',
  customTraps: ['absolute_wording', 'direction_reversal'],
  viewMode: 'focus',
  sprintLimit: 15,
  focusIndex: 0,
  showRadarHints: false,
  deckIds: [], // saved question IDs for current sprint deck
  submissions: {}, // { [questionId]: string[] } (selected option IDs in current sprint)
};

export const DEFAULT_MOCK_SETUP = {
  selectedChapters: null, // null means default to official 12 syllabus chapters (Topics 1-12)
  targetPart1: 60,
  targetPart2: 12,
  durationMinutes: 120,
  samplingMode: 'smart',
  notesFilter: 'ALL', // 'ALL' | 'IN_NOTES' | 'EXCLUSIVE'
  weightedBySyllabus: true, // 38% Topics 1-6 + 62% Topics 7-12
};

export const DEFAULT_MISTAKE_STATE = {
  chapterFilter: 'ALL',
  trapFilter: 'ALL',
  statusFilter: 'ACTIVE',
  notesFilter: 'ALL', // 'ALL' | 'IN_NOTES' | 'EXCLUSIVE'
};

export const DEFAULT_STATE = {
  theme: 'dark',
  scopeMode: 'official_final', // 'post_midterm' | 'official_final' | 'all_book'
  completedConcepts: {}, // { [conceptId]: true }
  questionStats: {}, // { [questionId]: { attempts, correctCount, consecutiveCorrect, everWrong, lastWrong, lastOptionAccuracy, lastAttemptAt, lastSelected } }
  bookmarks: {}, // { [questionId]: true }
  masteredMistakes: {}, // { [questionId]: true }
  mockHistory: [], // [{ id, date, chapters, part1Correct, part1Total, part2StrictCorrect, part2Total, weightedStrict, weightedPerOption, durationSec, trapHits, questionIds?, answersMap?, flaggedMap? }]
  uiState: { ...DEFAULT_UI_STATE },
  drillState: { ...DEFAULT_DRILL_STATE },
  trapState: { ...DEFAULT_TRAP_STATE },
  mockSetup: { ...DEFAULT_MOCK_SETUP },
  mockDraft: null, // { questionIds, chapters, currentIndex, answersMap, noneMarkedMap, flaggedMap, secondsLeft, initialSeconds, startedAt, savedAt }
  mistakeState: { ...DEFAULT_MISTAKE_STATE },
};

const VALID_TABS = new Set(['dashboard', 'study', 'drill', 'traps', 'compare', 'mock', 'mistakes']);
const VALID_STUDY_SUBTABS = new Set(['concepts', 'pairs', 'studies', 'map', 'depth']);
const VALID_PART_FILTERS = new Set(['ALL', 'I', 'II']);
const VALID_STATUS_FILTERS = new Set(['ALL', 'UNANSWERED', 'WRONG']);
const VALID_NOTES_FILTERS = new Set(['ALL', 'IN_NOTES', 'EXCLUSIVE']);
const VALID_VIEW_MODES = new Set(['focus', 'list']);
const VALID_TRAP_PRESETS = new Set([
  'part2_only',
  'absolute_reversal',
  'none_true_blind',
  'poison_negative',
  'custom',
]);
const VALID_SAMPLING_MODES = new Set(['smart', 'unseen_first', 'random']);
const VALID_MISTAKE_STATUS = new Set(['ACTIVE', 'BOOKMARKED', 'MASTERED', 'ALL']);

function sanitizeBoolMap(obj) {
  const out = {};
  if (obj && typeof obj === 'object' && !Array.isArray(obj)) {
    for (const [k, v] of Object.entries(obj)) {
      if (v) out[String(k)] = true;
    }
  }
  return out;
}

function sanitizeStringArrayMap(obj) {
  const out = {};
  if (obj && typeof obj === 'object' && !Array.isArray(obj)) {
    for (const [k, v] of Object.entries(obj)) {
      if (Array.isArray(v)) {
        out[String(k)] = v.map(String);
      }
    }
  }
  return out;
}

function sanitizeIndexMap(obj) {
  const out = {};
  if (obj && typeof obj === 'object' && !Array.isArray(obj)) {
    for (const [k, v] of Object.entries(obj)) {
      const num = Number(v);
      if (Number.isFinite(num) && num >= 0) {
        out[String(k)] = Math.floor(num);
      }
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

function sanitizeUiState(raw) {
  const obj = raw && typeof raw === 'object' ? raw : {};
  return {
    activeTab: VALID_TABS.has(obj.activeTab) ? obj.activeTab : DEFAULT_UI_STATE.activeTab,
    selectedChapterId:
      typeof obj.selectedChapterId === 'string' && obj.selectedChapterId.trim()
        ? obj.selectedChapterId
        : DEFAULT_UI_STATE.selectedChapterId,
    studySubTab: VALID_STUDY_SUBTABS.has(obj.studySubTab)
      ? obj.studySubTab
      : DEFAULT_UI_STATE.studySubTab,
    compareTableId:
      typeof obj.compareTableId === 'string' && obj.compareTableId.trim()
        ? obj.compareTableId
        : DEFAULT_UI_STATE.compareTableId,
  };
}

function sanitizeDrillState(raw) {
  const obj = raw && typeof raw === 'object' ? raw : {};
  return {
    partFilter: VALID_PART_FILTERS.has(obj.partFilter)
      ? obj.partFilter
      : DEFAULT_DRILL_STATE.partFilter,
    statusFilter: VALID_STATUS_FILTERS.has(obj.statusFilter)
      ? obj.statusFilter
      : DEFAULT_DRILL_STATE.statusFilter,
    notesFilter: VALID_NOTES_FILTERS.has(obj.notesFilter)
      ? obj.notesFilter
      : DEFAULT_DRILL_STATE.notesFilter,
    viewMode: VALID_VIEW_MODES.has(obj.viewMode) ? obj.viewMode : DEFAULT_DRILL_STATE.viewMode,
    focusIndexByChapter: sanitizeIndexMap(obj.focusIndexByChapter),
    draftSelections: sanitizeStringArrayMap(obj.draftSelections),
    draftNoneMarked: sanitizeBoolMap(obj.draftNoneMarked),
    retryingIds: sanitizeBoolMap(obj.retryingIds),
  };
}

function sanitizeTrapState(raw) {
  const obj = raw && typeof raw === 'object' ? raw : {};
  const limitNum = Number(obj.sprintLimit);
  const focusNum = Number(obj.focusIndex);
  return {
    preset: VALID_TRAP_PRESETS.has(obj.preset) ? obj.preset : DEFAULT_TRAP_STATE.preset,
    scopeChoice:
      typeof obj.scopeChoice === 'string' && obj.scopeChoice.trim()
        ? obj.scopeChoice
        : DEFAULT_TRAP_STATE.scopeChoice,
    statusFilter: VALID_STATUS_FILTERS.has(obj.statusFilter)
      ? obj.statusFilter
      : DEFAULT_TRAP_STATE.statusFilter,
    notesFilter: VALID_NOTES_FILTERS.has(obj.notesFilter)
      ? obj.notesFilter
      : DEFAULT_TRAP_STATE.notesFilter,
    customPart: VALID_PART_FILTERS.has(obj.customPart)
      ? obj.customPart
      : DEFAULT_TRAP_STATE.customPart,
    customTraps: Array.isArray(obj.customTraps)
      ? obj.customTraps.map(String)
      : [...DEFAULT_TRAP_STATE.customTraps],
    viewMode: VALID_VIEW_MODES.has(obj.viewMode) ? obj.viewMode : DEFAULT_TRAP_STATE.viewMode,
    sprintLimit:
      Number.isFinite(limitNum) && limitNum > 0 ? limitNum : DEFAULT_TRAP_STATE.sprintLimit,
    focusIndex: Number.isFinite(focusNum) && focusNum >= 0 ? Math.floor(focusNum) : 0,
    showRadarHints: !!obj.showRadarHints,
    deckIds: Array.isArray(obj.deckIds) ? obj.deckIds.map(String) : [],
    submissions: sanitizeStringArrayMap(obj.submissions),
  };
}

function sanitizeMockSetup(raw) {
  const obj = raw && typeof raw === 'object' ? raw : {};
  const p1 = Number(obj.targetPart1);
  const p2 = Number(obj.targetPart2);
  const mins = Number(obj.durationMinutes);
  return {
    selectedChapters: Array.isArray(obj.selectedChapters)
      ? obj.selectedChapters.map(String)
      : null,
    targetPart1: Number.isFinite(p1) && p1 > 0 ? p1 : DEFAULT_MOCK_SETUP.targetPart1,
    targetPart2: Number.isFinite(p2) && p2 > 0 ? p2 : DEFAULT_MOCK_SETUP.targetPart2,
    durationMinutes:
      Number.isFinite(mins) && mins > 0 ? mins : DEFAULT_MOCK_SETUP.durationMinutes,
    samplingMode: VALID_SAMPLING_MODES.has(obj.samplingMode)
      ? obj.samplingMode
      : DEFAULT_MOCK_SETUP.samplingMode,
    notesFilter: VALID_NOTES_FILTERS.has(obj.notesFilter)
      ? obj.notesFilter
      : DEFAULT_MOCK_SETUP.notesFilter,
    weightedBySyllabus:
      typeof obj.weightedBySyllabus === 'boolean'
        ? obj.weightedBySyllabus
        : DEFAULT_MOCK_SETUP.weightedBySyllabus,
  };
}

function sanitizeMockDraft(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  if (!Array.isArray(raw.questionIds) || raw.questionIds.length === 0) return null;
  const questionIds = raw.questionIds.map(String).filter(Boolean);
  if (questionIds.length === 0) return null;
  const initialSeconds = Math.max(60, Number(raw.initialSeconds) || 1500);
  const secondsLeft = Math.max(
    1,
    Math.min(initialSeconds, Number(raw.secondsLeft) || initialSeconds)
  );
  const currentIndex = Math.max(
    0,
    Math.min(questionIds.length - 1, Math.floor(Number(raw.currentIndex) || 0))
  );
  return {
    questionIds,
    chapters: Array.isArray(raw.chapters) ? raw.chapters.map(String) : [],
    currentIndex,
    answersMap: sanitizeStringArrayMap(raw.answersMap),
    noneMarkedMap: sanitizeBoolMap(raw.noneMarkedMap),
    flaggedMap: sanitizeBoolMap(raw.flaggedMap),
    secondsLeft,
    initialSeconds,
    startedAt: typeof raw.startedAt === 'string' ? raw.startedAt : new Date().toISOString(),
    savedAt: typeof raw.savedAt === 'string' ? raw.savedAt : new Date().toISOString(),
  };
}

function sanitizeMistakeState(raw) {
  const obj = raw && typeof raw === 'object' ? raw : {};
  return {
    chapterFilter:
      typeof obj.chapterFilter === 'string' && obj.chapterFilter.trim()
        ? obj.chapterFilter
        : DEFAULT_MISTAKE_STATE.chapterFilter,
    trapFilter:
      typeof obj.trapFilter === 'string' && obj.trapFilter.trim()
        ? obj.trapFilter
        : DEFAULT_MISTAKE_STATE.trapFilter,
    statusFilter: VALID_MISTAKE_STATUS.has(obj.statusFilter)
      ? obj.statusFilter
      : DEFAULT_MISTAKE_STATE.statusFilter,
    notesFilter: VALID_NOTES_FILTERS.has(obj.notesFilter)
      ? obj.notesFilter
      : DEFAULT_MISTAKE_STATE.notesFilter,
  };
}

function sanitizeMockHistory(arr) {
  if (!Array.isArray(arr)) return [];
  const out = [];
  for (const item of arr.slice(0, 50)) {
    if (!item || typeof item !== 'object') continue;
    const entry = {
      id: typeof item.id === 'string' ? item.id : 'mock-' + Date.now() + '-' + out.length,
      date: typeof item.date === 'string' ? item.date : new Date().toISOString(),
      chapters: Array.isArray(item.chapters) ? item.chapters.map(String) : [],
      part1Correct: Math.max(0, Number(item.part1Correct) || 0),
      part1Total: Math.max(0, Number(item.part1Total) || 0),
      part2StrictCorrect: Math.max(0, Number(item.part2StrictCorrect) || 0),
      part2Total: Math.max(0, Number(item.part2Total) || 0),
      weightedStrict: Math.max(0, Number(item.weightedStrict) || 0),
      weightedPerOption: Math.max(0, Number(item.weightedPerOption) || 0),
      durationSec: Math.max(0, Number(item.durationSec) || 0),
      trapHits:
        item.trapHits && typeof item.trapHits === 'object' && !Array.isArray(item.trapHits)
          ? item.trapHits
          : {},
    };
    if (Array.isArray(item.questionIds) && item.questionIds.length > 0) {
      entry.questionIds = item.questionIds.map(String);
      entry.answersMap = sanitizeStringArrayMap(item.answersMap);
      entry.flaggedMap = sanitizeBoolMap(item.flaggedMap);
    }
    out.push(entry);
  }
  return out;
}

function sanitizeScopeMode(rawScope) {
  if (rawScope === 'post_midterm') return 'post_midterm';
  if (rawScope === 'official_final' || rawScope === 'cumulative') return 'official_final';
  if (rawScope === 'all_book') return 'all_book';
  return 'official_final';
}

export function normalizeState(raw) {
  const parsed = raw && typeof raw === 'object' ? raw : {};
  return {
    theme: parsed.theme === 'light' ? 'light' : 'dark',
    scopeMode: sanitizeScopeMode(parsed.scopeMode),
    completedConcepts: sanitizeBoolMap(parsed.completedConcepts),
    questionStats: sanitizeQuestionStats(parsed.questionStats),
    bookmarks: sanitizeBoolMap(parsed.bookmarks),
    masteredMistakes: sanitizeBoolMap(parsed.masteredMistakes),
    mockHistory: sanitizeMockHistory(parsed.mockHistory),
    uiState: sanitizeUiState(parsed.uiState),
    drillState: sanitizeDrillState(parsed.drillState),
    trapState: sanitizeTrapState(parsed.trapState),
    mockSetup: sanitizeMockSetup(parsed.mockSetup),
    mockDraft: sanitizeMockDraft(parsed.mockDraft),
    mistakeState: sanitizeMistakeState(parsed.mistakeState),
  };
}

export function checkStorageAvailable() {
  try {
    const probeKey = '__psych_rev_storage_probe__';
    localStorage.setItem(probeKey, '1');
    const val = localStorage.getItem(probeKey);
    localStorage.removeItem(probeKey);
    return val === '1';
  } catch (e) {
    return false;
  }
}

export function detectInAppBrowser() {
  try {
    const ua = navigator.userAgent || '';
    const patterns = [
      { re: /WhatsApp/i, name: 'WhatsApp' },
      { re: /Instagram/i, name: 'Instagram' },
      { re: /FBAN|FBAV|FB_IAB|Messenger/i, name: 'Facebook / Messenger' },
      { re: /MicroMessenger/i, name: 'WeChat' },
      { re: /\bLine\//i, name: 'LINE' },
      { re: /Discord/i, name: 'Discord' },
      { re: /Threads/i, name: 'Threads' },
      { re: /Twitter|X-Client/i, name: 'X / Twitter' },
    ];
    for (const p of patterns) {
      if (p.re.test(ua)) return p.name;
    }
    return null;
  } catch (e) {
    return null;
  }
}

export function getStorageKey() {
  return STORAGE_KEY;
}

const IDB_NAME = 'psych_rev_idb_v1';
const IDB_STORE = 'kv';

function openBackupDb() {
  return new Promise((resolve, reject) => {
    try {
      if (typeof indexedDB === 'undefined') {
        resolve(null);
        return;
      }
      const req = indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    } catch (e) {
      resolve(null);
    }
  });
}

export async function writeIdbBackup(state) {
  try {
    const db = await openBackupDb();
    if (!db) return false;
    return await new Promise((resolve) => {
      try {
        const tx = db.transaction(IDB_STORE, 'readwrite');
        tx.objectStore(IDB_STORE).put(state, STORAGE_KEY);
        tx.oncomplete = () => {
          db.close();
          resolve(true);
        };
        tx.onerror = () => {
          db.close();
          resolve(false);
        };
      } catch (e) {
        db.close();
        resolve(false);
      }
    });
  } catch (e) {
    return false;
  }
}

export async function readIdbBackup() {
  try {
    const db = await openBackupDb();
    if (!db) return null;
    return await new Promise((resolve) => {
      try {
        const tx = db.transaction(IDB_STORE, 'readonly');
        const req = tx.objectStore(IDB_STORE).get(STORAGE_KEY);
        req.onsuccess = () => {
          const val = req.result || null;
          db.close();
          resolve(val ? normalizeState(val) : null);
        };
        req.onerror = () => {
          db.close();
          resolve(null);
        };
      } catch (e) {
        db.close();
        resolve(null);
      }
    });
  } catch (e) {
    return null;
  }
}

export function hasStoredLocalState() {
  try {
    return localStorage.getItem(STORAGE_KEY) !== null;
  } catch (e) {
    return false;
  }
}

export function hasAnyMeaningfulProgress(state) {
  if (!state) return false;
  const s = summarizeState(state);
  return (
    s.answeredQuestions > 0 ||
    s.completedConcepts > 0 ||
    s.bookmarks > 0 ||
    s.mockExams > 0 ||
    s.hasMockDraft
  );
}

export function requestPersistentStorage() {
  try {
    if (navigator.storage && typeof navigator.storage.persist === 'function') {
      navigator.storage.persist().catch(() => {});
    }
  } catch (e) {}
}

export function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return normalizeState(DEFAULT_STATE);
    return normalizeState(JSON.parse(raw));
  } catch (e) {
    console.warn('Failed to parse localStorage state:', e);
    return normalizeState(DEFAULT_STATE);
  }
}

export function saveState(state) {
  let localOk = false;
  let errMsg = null;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    localOk = true;
  } catch (e) {
    errMsg = e && e.message ? e.message : String(e);
    console.warn('Failed to save localStorage state:', e);
  }
  // Always mirror asynchronously to IndexedDB for iOS Safari / PWA durability
  writeIdbBackup(state);
  return localOk ? { ok: true } : { ok: false, error: errMsg };
}

export function resetAllProgress(keepThemeAndDate = true, currentState = DEFAULT_STATE) {
  const next = normalizeState({
    ...DEFAULT_STATE,
    theme: keepThemeAndDate ? currentState.theme : 'dark',
    scopeMode: keepThemeAndDate ? currentState.scopeMode : DEFAULT_STATE.scopeMode,
  });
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
  const hasMockDraft = !!st.mockDraft;
  return {
    answeredQuestions,
    everWrongCount,
    activeMistakes,
    masteredMistakes,
    completedConcepts,
    bookmarks,
    mockExams,
    hasMockDraft,
  };
}

export function buildExportPayload(state) {
  const clean = normalizeState(state);
  return {
    app: 'PsychRevision',
    schemaVersion: 2,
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
    'uiState',
    'drillState',
    'trapState',
    'mockDraft',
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

  // Merge & deduplicate mockHistory by id, newest first (keep up to 50)
  const mockById = new Map();
  for (const item of [...cur.mockHistory, ...inc.mockHistory]) {
    if (item && item.id) {
      const prev = mockById.get(item.id);
      // Prefer the richer entry if one includes questionIds
      if (!prev || (!prev.questionIds && item.questionIds)) {
        mockById.set(item.id, item);
      }
    }
  }
  const mergedMocks = Array.from(mockById.values())
    .sort((x, y) => (Date.parse(y.date || 0) || 0) - (Date.parse(x.date || 0) || 0))
    .slice(0, 50);

  // Pick the newer mockDraft if both exist
  let mergedMockDraft = cur.mockDraft || inc.mockDraft || null;
  if (cur.mockDraft && inc.mockDraft) {
    const curT = Date.parse(cur.mockDraft.savedAt || 0) || 0;
    const incT = Date.parse(inc.mockDraft.savedAt || 0) || 0;
    mergedMockDraft = incT >= curT ? inc.mockDraft : cur.mockDraft;
  }

  return normalizeState({
    theme: cur.theme, // keep local device visual preference
    scopeMode: inc.scopeMode || cur.scopeMode,
    completedConcepts: mergedConcepts,
    questionStats: mergedStats,
    bookmarks: mergedBookmarks,
    masteredMistakes: mergedMastered,
    mockHistory: mergedMocks,
    uiState: cur.uiState,
    drillState: {
      ...cur.drillState,
      focusIndexByChapter: {
        ...inc.drillState.focusIndexByChapter,
        ...cur.drillState.focusIndexByChapter,
      },
      draftSelections: {
        ...inc.drillState.draftSelections,
        ...cur.drillState.draftSelections,
      },
      draftNoneMarked: {
        ...inc.drillState.draftNoneMarked,
        ...cur.drillState.draftNoneMarked,
      },
    },
    trapState: cur.trapState,
    mockSetup: cur.mockSetup,
    mockDraft: mergedMockDraft,
    mistakeState: cur.mistakeState,
  });
}
