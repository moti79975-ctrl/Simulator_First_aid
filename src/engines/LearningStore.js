/**
 * src/engines/LearningStore.js
 * מנוע למידה, שימור ידע ואנליטיקה מתמשכת (localStorage + FSRS + OSCE + מסלולי הכשרה):
 * - 4 מסלולי הכשרה מדורגים (אזרח 22 ש' -> מע"ר 44-60 ש' -> חובש 227 ש' -> העשרת ALS/רפואה)
 * - אלגוריתם חזרה מרווחת FSRS (Free Spaced Repetition Scheduler) מלא
 * - תיעוד ביצועים, מפת חום שליטה לפי מערכת גוף ושלבי SABCDE, וזיהוי טעויות חוזרות
 * - שמירה/ייבוא/ייצוא תרחישים מותאמים אישית למדריכים + ייצוא כרטיסיות Anki TSV
 */

const STORAGE_KEY = 'first_aid_sim_learning_v3';

export const CURRICULUM_TRACKS = [
  {
    id: 'citizen',
    level: 1,
    nameHe: 'רמה 1 — אזרח / נאמן עזרה ראשונה (22 ש׳)',
    shortHe: 'אזרח (22 ש׳)',
    color: '#34d399',
    description:
      'זיהוי מצב חירום והזעקת מד"א 101, החייאת ידיים + דפיברילטור AED, חנק (AHA 2025), עצירת דימום ישירה, אפיפן ותנוחת התאוששות.',
    unlockedTools: ['gloves', 'gauze', 'personalBandage', 'directPressure', 'call101', 'epipen', 'aed'],
    passThreshold: 75,
  },
  {
    id: 'mear',
    level: 2,
    nameHe: 'רמה 2 — מגיש עזרה ראשונה מע"ר (44–60 ש׳)',
    shortHe: 'מע"ר (44–60 ש׳)',
    color: '#38bdf8',
    description:
      'פרוטוקול SABCDE מלא, חוסם עורקים CAT, חבישה אוטמת בחזה, דחיסת פצע, שמיכת מילוט, תשאול SAMPLE, כלל מצבי החירום השכיחים ואנטומיה שימושית.',
    unlockedTools: [
      'gloves',
      'gauze',
      'personalBandage',
      'cat',
      'chestSeal',
      'woundPacking',
      'thermalBlanket',
      'triangle',
      'directPressure',
      'elevation',
      'call101',
      'epipen',
      'aed',
      'naloxone',
      'glucose',
    ],
    passThreshold: 80,
  },
  {
    id: 'medic',
    level: 3,
    nameHe: 'רמה 3 — חובש רפואת חירום (227 ש׳)',
    shortHe: 'חובש (227 ש׳)',
    color: '#f59e0b',
    description:
      'העשרת חמצן, אמבו ומנתב אוויר, האזנה בסטטוסקופ ובדיקת אישונים, קבלת לידה, טראומה בהיריון וילדים, מיון אר"ן START/JumpSTART וחתכי CT/MRI.',
    unlockedTools: 'all',
    passThreshold: 85,
  },
  {
    id: 'als',
    level: 4,
    nameHe: 'רמה 4 — פראמדיק / סטודנט לרפואה (העשרת ALS)',
    shortHe: 'ALS / רפואה',
    color: '#a78bfa',
    description:
      'פיזיולוגיה מעמיקה (CO, SVR, ICP/CPP, EtCO₂, חמצת), פיענוח הפרעות קצב מלא, מדללי דם וחוסמי בטא, אטלס 110+ מבנים ומבחן OSCE מחמיר.',
    unlockedTools: 'all',
    passThreshold: 90,
  },
];

export const DOMAIN_CURRICULUM_TRACKS = {
  anatomy: [
    {
      id: 'anatomy_fundamentals',
      domain: 'anatomy',
      level: 1,
      nameHe: 'אנטומיה יסודית — 12 מערכות הגוף',
      shortHe: 'אנטומיה יסודית',
      color: '#38bdf8',
      description:
        'היכרות מסודרת עם 12 מערכות הגוף, אטלס תלת-ממדי של 110+ איברים, מבנה רקמות ומיקרו-אנטומיה, מסעות 3D מודרכים והשוואות צד-לצד.',
      passThreshold: 75,
    },
    {
      id: 'anatomy_academic',
      domain: 'anatomy',
      level: 2,
      nameHe: 'אנטומיה אקדמית — טופוגרפיה, עצבוב והיסטולוגיה',
      shortHe: 'אנטומיה אקדמית',
      color: '#818cf8',
      description:
        'מאמרי עומק אקדמיים ב-8 פרקים: גבולות אנטומיים, אספקת דם ולימפה, עצבוב, היסטולוגיה תאית, שונות גיל/מין וחתכי CT/MRI אקסיאליים.',
      passThreshold: 85,
    },
  ],
  physiology: [
    {
      id: 'physiology_core',
      domain: 'physiology',
      level: 1,
      nameHe: 'פיזיולוגיה של גוף האדם — 6 מעבדות תפקודיות',
      shortHe: 'פיזיולוגיה יסודית',
      color: '#2dd4bf',
      description:
        'מנגנוני הפעולה התקינים של הלב (Wiggers & Frank-Starling), נשימה וחילוף גזים, כליה ונפרון, פוטנציאל פעולה עצבי, משוב אנדוקריני והמטולוגיה.',
      passThreshold: 75,
    },
    {
      id: 'physiology_advanced',
      domain: 'physiology',
      level: 2,
      nameHe: 'פיזיולוגיה מתקדמת — משוואות, עקומות ובקרת הומאוסטזיס',
      shortHe: 'פיזיולוגיה מתקדמת',
      color: '#10b981',
      description:
        'ניתוח כמותי של משוואת הנדרסון-הסלבאך, אפקט בוהר, ויסות GFR ו-RAAS, מוליכות תעלות יונים והצמדת עירור-התכווצות.',
      passThreshold: 85,
    },
  ],
  pathology: [
    {
      id: 'pathology_clinical',
      domain: 'pathology',
      level: 1,
      nameHe: 'פתולוגיה ואבחון קליני — מנגנוני מחלה, אק״ג והאזנה',
      shortHe: 'פתולוגיה ואבחון',
      color: '#f59e0b',
      description:
        'הבנת הפער בין פיזיולוגיה תקינה למנגנוני מחלה והלם, פיענוח 9 קצבי אק״ג, האזנה ל-8 קולות לב וריאה וממצאי הדמיה.',
      passThreshold: 80,
    },
  ],
  first_aid: CURRICULUM_TRACKS.map((t) => ({ ...t, domain: 'first_aid' })),
};

export const ALL_CURRICULUM_TRACKS = [
  ...DOMAIN_CURRICULUM_TRACKS.anatomy,
  ...DOMAIN_CURRICULUM_TRACKS.physiology,
  ...DOMAIN_CURRICULUM_TRACKS.pathology,
  ...DOMAIN_CURRICULUM_TRACKS.first_aid,
];

export const ERROR_TAXONOMY_LABELS = {
  bsi_no_gloves: 'מגע בדם ללא כפפות (BSI)',
  cat_forbidden_zone: 'ניסיון הנחת CAT באזור אסור (צוואר/חזה/בטן)',
  cat_wrong_placement: 'הנחת CAT במיקום שגוי (דיסטלי/על פצע/על מפרק)',
  gauze_removed: 'הסרת גזה ספוגה והרס קריש',
  premature_release: 'שחרור לחץ ישיר מוקדם מדי',
  no_101_call: 'אי-הזעקת מד"א 101',
  shock_non_shockable: 'ניסיון שוק בקצב שאינו בר-שוק',
  removed_impaled: 'שליפת גוף זר נעוץ',
  wrong_triage: 'סיווג מיון שגוי באר"ן (Over/Under-Triage)',
  missed_critical_step: 'דילוג על פעולה מצילת חיים',
};

// =========================================================================
// FSRS-4.5 Lightweight Deterministic Scheduler
// Rating: 1 = Again (שכחתי), 2 = Hard (קשה), 3 = Good (טוב), 4 = Easy (קל)
// =========================================================================
const FSRS_W = [0.4, 0.6, 2.4, 5.8, 4.93, 0.94, 0.86, 0.01, 1.49, 0.14, 0.94];

export function createFsrsCardState(cardId, nowMs = Date.now()) {
  return {
    cardId,
    stability: 0,
    difficulty: 5.0,
    reps: 0,
    lapses: 0,
    lastReviewMs: 0,
    dueMs: nowMs,
    lastRating: null,
  };
}

export function computeFsrsRetrievability(card, nowMs = Date.now()) {
  if (!card || !card.stability || !card.lastReviewMs) return 0;
  const elapsedDays = Math.max(0, (nowMs - card.lastReviewMs) / 86400000);
  return Math.pow(1 + elapsedDays / (9 * card.stability), -1);
}

export function scheduleFsrsCard(prevCard, rating, nowMs = Date.now()) {
  const card = prevCard ? { ...prevCard } : createFsrsCardState('unknown', nowMs);
  const r = Math.max(1, Math.min(4, Math.round(rating)));
  const isNew = card.reps === 0;

  let nextD;
  let nextS;

  if (isNew) {
    nextS = FSRS_W[r - 1];
    nextD = Math.max(1, Math.min(10, FSRS_W[4] - (r - 3) * FSRS_W[5]));
  } else {
    const retrievability = computeFsrsRetrievability(card, nowMs);
    nextD = Math.max(1, Math.min(10, card.difficulty - FSRS_W[6] * (r - 3)));
    // Mean reversion toward default difficulty 5
    nextD = 0.9 * nextD + 0.1 * FSRS_W[4];

    if (r === 1) {
      // Lapse: reset stability proportionally
      nextS = Math.max(0.2, card.stability * 0.28);
      card.lapses = (card.lapses || 0) + 1;
    } else {
      const hardPenalty = r === 2 ? 0.72 : 1.0;
      const easyBonus = r === 4 ? 1.35 : 1.0;
      const growth =
        1 +
        Math.exp(FSRS_W[8]) *
          (11 - nextD) *
          Math.pow(Math.max(0.2, card.stability), -FSRS_W[9]) *
          (Math.exp((1 - retrievability) * FSRS_W[10]) - 1) *
          hardPenalty *
          easyBonus;
      nextS = Math.min(365, Math.max(0.4, card.stability * growth));
    }
  }

  // Target retention R = 0.90 -> intervalDays ~= stability
  const intervalDays =
    r === 1 ? 0.007 : Math.max(0.25, Math.round(nextS * 10) / 10); // ~10 min for Again

  return {
    ...card,
    stability: Number(nextS.toFixed(2)),
    difficulty: Number(nextD.toFixed(2)),
    reps: (card.reps || 0) + 1,
    lastRating: r,
    lastReviewMs: nowMs,
    dueMs: nowMs + Math.round(intervalDays * 86400000),
    intervalDays,
  };
}

// =========================================================================
// Persistent Learning State
// =========================================================================
function createDefaultLearningState() {
  return {
    version: 4,
    trackId: 'mear',
    activeDomain: 'anatomy', // 'anatomy' | 'physiology' | 'pathology' | 'first_aid' | 'learning'
    readingDepth: 'student', // 'basic' | 'student' | 'academic'
    showClinicalLens: false, // opt-in ONLY; pure anatomy/physiology by default!
    osceExamMode: false,
    preferences: {
      gender: 'male',
      soundMuted: false,
      highContrast: false,
    },
    readArticles: {}, // { [structureId]: { lastReadAt, depth, quizPassed, bestQuizScore } }
    completedLessons: {}, // { [lessonId]: { trackId, completedAt } }
    history: [], // { id, type, domain, scenarioId, title, score, maxScore, criticalFail, passed, errors, timestamp, durationSec }
    sabcdeMastery: {
      S: { passed: 0, total: 0 },
      A: { passed: 0, total: 0 },
      B: { passed: 0, total: 0 },
      C: { passed: 0, total: 0 },
      D: { passed: 0, total: 0 },
      E: { passed: 0, total: 0 },
    },
    systemMastery: {}, // { [organSystemId]: { correct: number, attempts: number } }
    errorCounts: {}, // { [errorKey]: number }
    fsrsCards: {}, // { [cardId]: FsrsCardState }
    completedScenarios: {}, // { [scenarioId]: { bestScore, attempts, passed, lastAt } }
    customScenarios: [], // Instructor-authored JSON scenarios
    streakDays: 1,
    lastActiveDate: new Date().toISOString().slice(0, 10),
  };
}

function safeReadStorage() {
  if (typeof window === 'undefined' || !window.localStorage) {
    return createDefaultLearningState();
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createDefaultLearningState();
    const parsed = JSON.parse(raw);
    return {
      ...createDefaultLearningState(),
      ...parsed,
      sabcdeMastery: {
        ...createDefaultLearningState().sabcdeMastery,
        ...(parsed.sabcdeMastery || {}),
      },
      preferences: {
        ...createDefaultLearningState().preferences,
        ...(parsed.preferences || {}),
      },
      readArticles: {
        ...(parsed.readArticles || {}),
      },
      completedLessons: {
        ...(parsed.completedLessons || {}),
      },
    };
  } catch {
    return createDefaultLearningState();
  }
}

function safeWriteStorage(state) {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore quota errors cleanly
  }
}

let memoryState = safeReadStorage();
const listeners = new Set();

function notify() {
  safeWriteStorage(memoryState);
  listeners.forEach((fn) => {
    try {
      fn(memoryState);
    } catch {
      // Ignore subscriber errors
    }
  });
}

export function getLearningState() {
  return memoryState;
}

export function subscribeLearningState(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function resetLearningState() {
  memoryState = createDefaultLearningState();
  notify();
  return memoryState;
}

export function setCurriculumTrack(trackId) {
  const exists = ALL_CURRICULUM_TRACKS.some((t) => t.id === trackId);
  if (!exists) return memoryState;
  memoryState = { ...memoryState, trackId };
  notify();
  return memoryState;
}

const VALID_DOMAINS = ['anatomy', 'physiology', 'pathology', 'first_aid', 'learning'];
const VALID_READING_DEPTHS = ['basic', 'student', 'academic'];

export function setActiveDomain(domain) {
  if (!VALID_DOMAINS.includes(domain)) return memoryState;
  memoryState = { ...memoryState, activeDomain: domain };
  notify();
  return memoryState;
}

export function setReadingDepth(depth) {
  if (!VALID_READING_DEPTHS.includes(depth)) return memoryState;
  memoryState = { ...memoryState, readingDepth: depth };
  notify();
  return memoryState;
}

export function setShowClinicalLens(enabled) {
  memoryState = { ...memoryState, showClinicalLens: Boolean(enabled) };
  notify();
  return memoryState;
}

export function recordArticleRead(structureId, { depth, quizPassed = false, quizScore = null } = {}) {
  if (!structureId) return memoryState;
  const prev = memoryState.readArticles[structureId] || {};
  const nextBest =
    typeof quizScore === 'number'
      ? Math.max(prev.bestQuizScore ?? 0, Math.round(quizScore))
      : prev.bestQuizScore ?? null;
  memoryState = {
    ...memoryState,
    readArticles: {
      ...memoryState.readArticles,
      [structureId]: {
        lastReadAt: Date.now(),
        depth: depth || memoryState.readingDepth,
        quizPassed: Boolean(prev.quizPassed || quizPassed),
        bestQuizScore: nextBest,
      },
    },
  };
  notify();
  return memoryState;
}

export function markLessonCompleted(lessonId, trackId = null) {
  if (!lessonId) return memoryState;
  memoryState = {
    ...memoryState,
    completedLessons: {
      ...memoryState.completedLessons,
      [lessonId]: {
        trackId: trackId || memoryState.trackId,
        completedAt: Date.now(),
      },
    },
  };
  notify();
  return memoryState;
}

export function toggleLessonCompleted(lessonId, trackId = null) {
  if (!lessonId) return memoryState;
  const next = { ...(memoryState.completedLessons || {}) };
  if (next[lessonId]) {
    delete next[lessonId];
  } else {
    next[lessonId] = {
      trackId: trackId || memoryState.trackId,
      completedAt: Date.now(),
    };
  }
  memoryState = {
    ...memoryState,
    completedLessons: next,
  };
  notify();
  return memoryState;
}

export function setOsceExamMode(enabled) {
  memoryState = { ...memoryState, osceExamMode: Boolean(enabled) };
  notify();
  return memoryState;
}

export function updatePreferences(partial) {
  memoryState = {
    ...memoryState,
    preferences: { ...memoryState.preferences, ...partial },
  };
  notify();
  return memoryState;
}

export function recordSessionAttempt(entry) {
  const today = new Date().toISOString().slice(0, 10);
  const track = ALL_CURRICULUM_TRACKS.find((t) => t.id === memoryState.trackId) || CURRICULUM_TRACKS[1];
  const score = Math.max(0, Math.min(100, Math.round(entry.score || 0)));
  const criticalFail = Boolean(entry.criticalFail);
  const passed = !criticalFail && score >= (entry.passThreshold || track.passThreshold);

  const record = {
    id: `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    type: entry.type || 'trauma', // 'trauma' | 'emergency' | 'mci' | 'pin_quiz' | 'micro_drill'
    scenarioId: entry.scenarioId || 'unknown',
    title: entry.title || entry.scenarioId || 'תרגול',
    score,
    maxScore: entry.maxScore || 100,
    criticalFail,
    passed,
    errors: Array.isArray(entry.errors) ? entry.errors : [],
    durationSec: Math.round(entry.durationSec || 0),
    timestamp: Date.now(),
  };

  // Update SABCDE mastery if provided
  const nextSabcde = { ...memoryState.sabcdeMastery };
  if (entry.sabcdeChecks && typeof entry.sabcdeChecks === 'object') {
    for (const key of ['S', 'A', 'B', 'C', 'D', 'E']) {
      if (key in entry.sabcdeChecks) {
        const prev = nextSabcde[key] || { passed: 0, total: 0 };
        nextSabcde[key] = {
          passed: prev.passed + (entry.sabcdeChecks[key] ? 1 : 0),
          total: prev.total + 1,
        };
      }
    }
  }

  // Update Organ System mastery if provided
  const nextSystems = { ...memoryState.systemMastery };
  if (entry.systemId) {
    const prev = nextSystems[entry.systemId] || { correct: 0, attempts: 0 };
    nextSystems[entry.systemId] = {
      correct: prev.correct + (passed ? 1 : 0),
      attempts: prev.attempts + 1,
    };
  }

  // Update error counts
  const nextErrors = { ...memoryState.errorCounts };
  for (const errKey of record.errors) {
    nextErrors[errKey] = (nextErrors[errKey] || 0) + 1;
  }

  // Update completed scenarios
  const prevSc = memoryState.completedScenarios[record.scenarioId] || {
    bestScore: 0,
    attempts: 0,
    passed: false,
  };
  const nextCompleted = {
    ...memoryState.completedScenarios,
    [record.scenarioId]: {
      bestScore: Math.max(prevSc.bestScore, score),
      attempts: prevSc.attempts + 1,
      passed: prevSc.passed || passed,
      lastAt: record.timestamp,
    },
  };

  // Update streak
  let streakDays = memoryState.streakDays || 1;
  if (memoryState.lastActiveDate !== today) {
    const prevDate = new Date(memoryState.lastActiveDate);
    const curDate = new Date(today);
    const diffDays = Math.round((curDate - prevDate) / 86400000);
    streakDays = diffDays === 1 ? streakDays + 1 : 1;
  }

  memoryState = {
    ...memoryState,
    history: [record, ...memoryState.history].slice(0, 120),
    sabcdeMastery: nextSabcde,
    systemMastery: nextSystems,
    errorCounts: nextErrors,
    completedScenarios: nextCompleted,
    streakDays,
    lastActiveDate: today,
  };
  notify();
  return record;
}

export function recordSystemQuizAnswer(systemId, isCorrect) {
  if (!systemId) return;
  const prev = memoryState.systemMastery[systemId] || { correct: 0, attempts: 0 };
  memoryState = {
    ...memoryState,
    systemMastery: {
      ...memoryState.systemMastery,
      [systemId]: {
        correct: prev.correct + (isCorrect ? 1 : 0),
        attempts: prev.attempts + 1,
      },
    },
  };
  notify();
}

export function reviewFsrsCard(cardId, rating, nowMs = Date.now()) {
  const prev = memoryState.fsrsCards[cardId] || createFsrsCardState(cardId, nowMs);
  const nextCard = scheduleFsrsCard(prev, rating, nowMs);
  memoryState = {
    ...memoryState,
    fsrsCards: {
      ...memoryState.fsrsCards,
      [cardId]: nextCard,
    },
  };
  notify();
  return nextCard;
}

export function saveCustomScenario(scenarioObj) {
  if (!scenarioObj || !scenarioObj.id) {
    throw new Error('תרחיש חייב לכלול מזהה (id) ייחודי.');
  }
  const filtered = memoryState.customScenarios.filter((s) => s.id !== scenarioObj.id);
  memoryState = {
    ...memoryState,
    customScenarios: [{ ...scenarioObj, isCustom: true, updatedAt: Date.now() }, ...filtered],
  };
  notify();
  return memoryState.customScenarios;
}

export function deleteCustomScenario(scenarioId) {
  memoryState = {
    ...memoryState,
    customScenarios: memoryState.customScenarios.filter((s) => s.id !== scenarioId),
  };
  notify();
}

export function exportLearningReportJson() {
  return JSON.stringify(memoryState, null, 2);
}

export function exportFlashcardsToAnkiTsv(cards = []) {
  const lines = cards.map((c) => {
    const front = String(c.front || '').replace(/\t|\n/g, ' ');
    const back = String(c.back || '').replace(/\t|\n/g, ' ');
    const tags = Array.isArray(c.tags) ? c.tags.join(' ') : c.category || 'first_aid';
    return `${front}\t${back}\t${tags}`;
  });
  return lines.join('\n');
}

/**
 * מחשבון ניקוד OSCE קליני אחיד לטראומה (משותף ל-DebriefingReport ולבדיקות Vitest)
 */
export function evaluateTraumaOsce({
  physiology,
  interventions,
  metrics,
  scenario,
  activeRegion,
  mdaState,
  bystanders,
  traumaSampleAsked = {},
  mistReportScore = null,
}) {
  const isLimb = activeRegion?.isLimb !== false;
  const canUseCat = activeRegion?.canUseCat !== false && !scenario?.forbidsTourniquet;
  const canUseTriangle = activeRegion?.canUseTriangle === true;
  const needsChestSeal = Boolean(scenario?.needsChestSeal);
  const needsWoundPacking = Boolean(scenario?.needsWoundPacking);
  const isImpaled = Boolean(scenario?.hasImpaledObject);
  const isBurn = Boolean(scenario?.isBurn);

  const criticalFails = [];
  const errors = [];

  if (metrics?.catForbiddenAttempts > 0) {
    criticalFails.push('ניסיון הנחת חוסם עורקים CAT באזור אסור (צוואר/חזה/בטן) — סכנת חנק ומוות מיידי!');
    errors.push('cat_forbidden_zone');
  }
  if (metrics?.impaledRemoved) {
    criticalFails.push('שליפת גוף זר נעוץ — גורמת לקריעת כלי דם והלם קטלני!');
    errors.push('removed_impaled');
  }
  if (physiology?.collapsed) {
    criticalFails.push('הפצוע קרס עקב איבוד דם קטלני (>50% מנפח הדם).');
  }
  if (!mdaState?.called) {
    errors.push('no_101_call');
  }
  if (metrics?.touchedBloodWithoutGloves || !interventions?.glovesOn) {
    errors.push('bsi_no_gloves');
  }
  if (metrics?.gauzeRemovedErrors > 0) {
    errors.push('gauze_removed');
  }
  if (physiology?.clotDisruptions > 0) {
    errors.push('premature_release');
  }
  if (metrics?.catWrongAttempts > 0) {
    errors.push('cat_wrong_placement');
  }

  let score = 0;

  // 1. S — BSI & Scene Safety (14 pts)
  const bsiPass = Boolean(interventions?.glovesOn && !metrics?.touchedBloodWithoutGloves);
  const bsiScore = bsiPass ? 14 : interventions?.glovesOn ? 7 : 0;
  score += bsiScore;

  // 2. S/A/B — MDA 101 + Bystanders + Active A/B Check (16 pts)
  const mdaFast = Boolean(mdaState?.called && (mdaState.callTimeSec ?? 999) <= 45);
  const abChecked = Boolean(interventions?.abAssessed);
  let sceneScore = 0;
  if (mdaState?.called) sceneScore += mdaFast ? 8 : 5;
  if (bystanders?.crowdController || bystanders?.aedRunner || bystanders?.caller101) sceneScore += 4;
  if (abChecked) sceneScore += 4;
  if (typeof mistReportScore === 'number' && mistReportScore >= 70) {
    sceneScore = Math.min(16, sceneScore + 2);
  }
  score += sceneScore;

  // 3. C1 — Rapid Direct Pressure & Clot Protection (20 pts)
  const fastPressure = metrics?.firstPressureTimeSec !== null && metrics.firstPressureTimeSec <= 18;
  const anyPressure = metrics?.firstPressureTimeSec !== null || interventions?.directPressureToggle;
  const clotClean = (physiology?.clotDisruptions || 0) === 0 && (metrics?.gauzeRemovedErrors || 0) === 0;
  let pressureScore = 0;
  if (isBurn || isImpaled) {
    pressureScore = (isImpaled ? interventions?.impaledStabilized : interventions?.burnCooled) ? 20 : 6;
  } else if (anyPressure && clotClean) {
    pressureScore = fastPressure ? 20 : 16;
  } else if (anyPressure) {
    pressureScore = 10;
  }
  score += pressureScore;

  // 4. C2 — Definitive Hemorrhage / Wound Control (28 pts)
  let controlScore = 0;
  if (metrics?.catForbiddenAttempts > 0 || metrics?.impaledRemoved) {
    controlScore = 0; // Critical safety fail wipes hemorrhage score
  } else if (needsChestSeal) {
    controlScore = interventions?.chestSealOn ? 28 : interventions?.gauzeLayers > 0 ? 12 : 0;
  } else if (isImpaled) {
    controlScore = interventions?.impaledStabilized && interventions?.gauzeLayers > 0 ? 28 : 8;
  } else if (isBurn) {
    controlScore = interventions?.burnCooled && interventions?.gauzeLayers > 0 ? 28 : 10;
  } else if (scenario?.isInternalBleed) {
    const fastEvac = mdaState?.called && (mdaState.callTimeSec ?? 999) <= 35;
    controlScore = (interventions?.thermalBlanketOn ? 10 : 0) + (fastEvac ? 18 : mdaState?.called ? 10 : 0);
  } else if (needsWoundPacking) {
    controlScore = interventions?.woundPackingOn ? 28 : interventions?.gauzeLayers >= 2 ? 16 : 6;
  } else if (scenario?.needsTourniquet && canUseCat) {
    const catFull = interventions?.catPlaced && interventions?.catWindlassTurns >= 3;
    if (catFull && interventions?.catTimeStamped) controlScore = 28;
    else if (catFull) controlScore = 22;
    else if (interventions?.catPlaced) controlScore = 14;
    else if (interventions?.gauzeLayers > 0 && interventions?.personalBandageOn) controlScore = 12;
  } else {
    // Venous / Non-CAT limb
    const properBandage = interventions?.gauzeLayers > 0 && interventions?.personalBandageOn;
    if (properBandage && !interventions?.catPlaced) controlScore = 28;
    else if (properBandage && interventions?.catPlaced) controlScore = 18;
    else if (interventions?.gauzeLayers > 0) controlScore = 14;
  }
  // Deduct for wrong CAT placement attempts
  controlScore = Math.max(0, controlScore - Math.min(8, (metrics?.catWrongAttempts || 0) * 4));
  score += controlScore;

  // 5. D/E — SAMPLE, Thermal Blanket (Hypothermia Prevention), & Region-Appropriate Immobilization (12 pts)
  const sampleCount = Object.values(traumaSampleAsked || {}).filter(Boolean).length;
  let deScore = 0;
  if (sampleCount >= 3) deScore += 4;
  else if (sampleCount >= 1) deScore += 2;
  if (interventions?.thermalBlanketOn) deScore += 4;
  if (canUseTriangle) {
    if (interventions?.triangleOn) deScore += 4;
  } else if (isLimb) {
    // Lower limb: splint or immobilization/blanket
    if (interventions?.splintOn || interventions?.elevated || interventions?.personalBandageOn) deScore += 4;
  } else {
    // Central injury: oxygen or shock positioning / urgent evacuation
    if ((interventions?.oxygenLpm || 0) > 0 || interventions?.thermalBlanketOn || mdaState?.called) deScore += 4;
  }
  score += deScore;

  // 6. Hemodynamic Outcome (10 pts)
  let outcomeScore = 0;
  if (!physiology?.collapsed) {
    if ((physiology?.bloodLossPct || 0) < 15) outcomeScore = 10;
    else if ((physiology?.bloodLossPct || 0) < 25) outcomeScore = 7;
    else if ((physiology?.bloodLossPct || 0) < 35) outcomeScore = 4;
    else outcomeScore = 2;
  }
  score += outcomeScore;

  const finalScore = Math.max(0, Math.min(100, Math.round(score)));
  const hasCriticalFail = criticalFails.length > 0;

  return {
    score: finalScore,
    criticalFail: hasCriticalFail,
    criticalFails,
    errors,
    passed: !hasCriticalFail && finalScore >= 80,
    breakdown: { bsiScore, sceneScore, pressureScore, controlScore, deScore, outcomeScore },
    sabcdeChecks: {
      S: bsiPass && Boolean(mdaState?.called),
      A: abChecked,
      B: abChecked && (!needsChestSeal || Boolean(interventions?.chestSealOn)),
      C: controlScore >= 20 && !hasCriticalFail,
      D: sampleCount >= 2 && !physiology?.collapsed,
      E: Boolean(interventions?.thermalBlanketOn) || (canUseTriangle && Boolean(interventions?.triangleOn)),
    },
  };
}
