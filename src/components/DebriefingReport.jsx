import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  X,
  Award,
  RotateCcw,
  BookOpen,
  RefreshCw,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Printer,
  ShieldAlert,
  Sparkles,
  Target,
  ArrowLeft,
} from 'lucide-react';
import { BODY_REGIONS, SCENARIOS } from '../data/anatomyDatabase';
import { getAvpuDisplay } from '../engines/PhysiologyEngine';
import {
  evaluateTraumaOsce,
  recordSessionAttempt,
  getLearningState,
  ERROR_TAXONOMY_LABELS,
} from '../engines/LearningStore';

function formatClock(sec) {
  const safe = Math.max(0, Number(sec) || 0);
  const m = Math.floor(safe / 60);
  const s = Math.floor(safe % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function mapScenarioToOrganSystem(scenario) {
  if (scenario?.hasTbi) return 'nervous';
  if (scenario?.needsChestSeal || scenario?.bodyRegionId === 'chest') return 'respiratory';
  if (scenario?.isBurn) return 'integumentary';
  if (scenario?.isFracture) return 'skeletal';
  if (scenario?.isInternalBleed) return 'digestive';
  return 'cardiovascular';
}

function buildScenarioPearls({
  scenario,
  activeRegion,
  physiology,
  interventions,
  metrics,
  mdaState,
  traumaSampleAsked,
  evalResult,
}) {
  const strengths = [];
  const deltas = [];
  const sampleCount = Object.values(traumaSampleAsked || {}).filter(Boolean).length;
  const mods = scenario?.patientModifiers || physiology?.patientModifiers || {};

  // 1. Reaction / Clinical Summary specific to THIS scenario
  let clinicalSummary = `תרחיש "${scenario?.shortTitle || scenario?.title}" (${activeRegion?.nameHe}): `;
  if (scenario?.needsChestSeal) {
    clinicalSummary +=
      'פצע חזה חודר/יונק משבש את הוואקום הפלאורלי ומסכן בחזה אוויר בלחץ — אטימה מיידית בחבישה אוטמת 3-צדדית (Chest Seal) והעשרת חמצן הן קריטיות.';
  } else if (scenario?.hasImpaledObject) {
    clinicalSummary +=
      'גוף זר נעוץ פועל לעיתים כ"פקק" טמפונדה על כלי דם עמוק — שליפתו בשטח עלולה לגרום לדימום קטלני; הפעולה הנכונה היא קיבוע יציב משני הצדדים בלבד.';
  } else if (scenario?.isBurn) {
    clinicalSummary +=
      'בכוויה תרמית נרחבת (18% TBSA) אובדן פלזמה והיפותרמיה מהירים מאוד — קירור במים פושרים, כיסוי סטרילי רפוי ושמיכת מילוט שוברים את הסכנה.';
  } else if (scenario?.hasTbi) {
    clinicalSummary +=
      'בחבלת ראש עם עליית ICP מופיע משולש קושינג (ל"ד גבוה + ברדיקרדיה + נשימה לא סדירה) ואניסוקוריה — שמירת חמצון, ראש ב-30° ופינוי דחוף לניורוכירורגיה מצילי חיים.';
  } else if (scenario?.isInternalBleed) {
    clinicalSummary +=
      'דימום פנימי (טחול/אגן/ירך סגורה) אינו נעצר בחבישה חיצונית — זיהוי מוקדם של הלם ומדללי דם, שמיכת מילוט ופינוי בהול 101 לחדר ניתוח הם המפתח.';
  } else if (scenario?.needsWoundPacking) {
    clinicalSummary +=
      'באזורי צומת (צוואר / בית שחי / מפשעה) אסור להניח CAT — עצירת הדימום מושגת ע"י דחיסת פצע המוסטטית (Wound Packing) ולחץ ישיר עמוק ורציף.';
  } else if (scenario?.needsTourniquet) {
    clinicalSummary +=
      'דימום עורקי פורץ בגפה מחייב לחץ ישיר מיידי ומעבר מהיר ל-CAT פרוקסימלי (5–7 ס"מ מעל הפצע, לא על מפרק) + הידוק מלא + רישום שעה.';
  } else {
    clinicalSummary +=
      'בדימום ורידי עמוק בגפה, לחץ ישיר רציף (ללא הצצה/שחרור מוקדם), גזה ותחבושת אישית בונים קריש פיברין יציב ומונעים שימוש מיותר ב-CAT.';
  }

  // Add pharmacological modifier insight if active
  if (mods.betaBlockerMaxHr) {
    clinicalSummary +=
      ' שים לב: הפצוע נוטל חוסמי בטא הממסכים טכיקרדיה — לכן אסור להסתמך על הדופק בלבד בהערכת הלם!';
  } else if (mods.anticoagulantFactor && mods.anticoagulantFactor < 0.85) {
    clinicalSummary +=
      ' שים לב: הפצוע נוטל מדללי דם (אספירין/אליקוויס) המאטים דרמטית את יצירת הקריש ומחייבים פעולה החלטית ומהירה.';
  }

  // 2. Dynamic Strengths (+)
  if (evalResult.breakdown.bsiScore === 14) {
    strengths.push('בטיחות המטפל (BSI): הולבשו כפפות לפני כל מגע בדם — עמידה מלאה בפרוטוקול S.');
  }
  if (interventions?.abAssessed) {
    strengths.push('בוצעה הערכה אקטיבית של נתיב אוויר ונשימה (A/B) בהתאם לסדר SABCDE.');
  }
  if (mdaState?.called && (mdaState.callTimeSec ?? 999) <= 45) {
    strengths.push(
      `הזעקה מהירה של מד"א 101 בתוך ${Math.round(mdaState.callTimeSec || 0)} שנ' — מקצרת דרמטית זמן הגעה לניתוח/נט"ן.`
    );
  }
  if (metrics?.firstPressureTimeSec !== null && metrics.firstPressureTimeSec <= 18 && !scenario?.isBurn && !scenario?.hasImpaledObject) {
    strengths.push(
      `זמן תגובה מצוין ללחץ ישיר (${Math.round(metrics.firstPressureTimeSec)} שנ') — צמצם איבוד דם מוקדם.`
    );
  }
  if (evalResult.breakdown.controlScore >= 24) {
    strengths.push('בחירה וביצוע מדויקים של ההתערבות הדפיניטיבית המתאימה לאופי הפציעה ולאזור האנטומי.');
  }
  if (interventions?.thermalBlanketOn) {
    strengths.push('כיסוי בשמיכת מילוט (שלב E) — מונע היפותרמיה ושומר על פעילות אנזימי הקרישה (שבירת משולש המוות).');
  }
  if (sampleCount >= 3) {
    strengths.push(`בוצע תשאול SAMPLE מקיף (${sampleCount}/6) לחשיפת תרופות רקע, אלרגיות ומנגנון.`);
  }
  if (strengths.length === 0) {
    strengths.push('השלמת את סבב הסימולציה וקיבלת מדידה מלאה של שלבי SABCDE לשיפור ממוקד.');
  }

  // 3. Dynamic Advocacy & Inquiry Deltas (Δ)
  if (evalResult.criticalFails.length > 0) {
    evalResult.criticalFails.forEach((cf) => deltas.push(`⛔ כשל קריטי: ${cf}`));
  }
  if (evalResult.errors.includes('bsi_no_gloves')) {
    deltas.push('כפפות (BSI): נגעת בפצוע לפני לבישת כפפות — חשיפה לפתוגנים מועברים בדם.');
  }
  if (!interventions?.abAssessed) {
    deltas.push('שלב A/B: לא בוצעה בדיקת נתיב אוויר ונשימה אקטיבית — תמיד בצע הערכה מתועדת לפני קיבוע סופי.');
  }
  if (evalResult.errors.includes('no_101_call')) {
    deltas.push('לא הוזעק מד"א 101! הזנקה מוקדמת עם דיווח MIST היא הכרחית בכל פציעת טראומה משמעותית.');
  }
  if (evalResult.errors.includes('gauze_removed') || evalResult.errors.includes('premature_release')) {
    deltas.push(
      `קריש הדם נהרס (${(physiology?.clotDisruptions || 0) + (metrics?.gauzeRemovedErrors || 0)} אירועים) — לעולם לא מסירים גזה ספוגה ולא מציצים לפני ייצוב רשת הפיברין!`
    );
  }
  if (evalResult.errors.includes('cat_wrong_placement')) {
    deltas.push('דיוק CAT: תרגל הנחה פרוקסימלית 5–7 ס"מ מעל הפצע (לכיוון הלב), לעולם לא על מפרק ולא דיסטלית לפצע.');
  }
  if (scenario?.needsTourniquet && interventions?.catPlaced && !interventions?.catTimeStamped) {
    deltas.push('חובה לרשום את שעת הנחת ה-CAT על התווית הלבנה עבור צוות חדר הטראומה!');
  }
  if (scenario?.needsChestSeal && !interventions?.chestSealOn) {
    deltas.push('פצע חזה יונק מחייב חבישה אוטמת 3-צדדית (Chest Seal) — גזה רגילה מאפשרת כניסת אוויר ואינה מונעת חזה אוויר בלחץ.');
  }
  if (scenario?.needsWoundPacking && !interventions?.woundPackingOn) {
    deltas.push('בדימום צווארי/צומת (אסור CAT), בצע דחיסת פצע המוסטטית (Wound Packing) עם לחץ ישיר רציף.');
  }
  if (!interventions?.thermalBlanketOn) {
    deltas.push('שלב E (היפותרמיה): חסרה שמיכת מילוט! ירידת חום גוף מתחת ל-36°C פוגעת ישירות בקרישת הדם ומחמירה דימום.');
  }
  if (sampleCount < 2) {
    deltas.push(
      mods.betaBlockerMaxHr || (mods.anticoagulantFactor && mods.anticoagulantFactor < 0.85)
        ? 'תשאול SAMPLE חסר — פספסת רמז תרופתי קריטי (מדללי דם / חוסמי בטא) שמשפיע ישירות על המדדים!'
        : 'בצע תשאול SAMPLE (לפחות 3 שאלות) לזיהוי אלרגיות, מדללי דם ומנגנון סמוי.'
    );
  }
  if (
    metrics?.firstPressureTimeSec !== null &&
    metrics.firstPressureTimeSec > 18 &&
    !scenario?.isBurn &&
    !scenario?.hasImpaledObject
  ) {
    deltas.push(
      `עיכוב בהפעלת לחץ ישיר (${Math.round(metrics.firstPressureTimeSec)} שנ' — היעד ≤ 18 שנ') תרם לאיבוד דם מיותר.`
    );
  }

  // 4. Targeted Remediation Recommendation
  let remediation = {
    label: 'חזור על התרחיש לשיפור מהירות ודיוק',
    reason: 'תרגול חוזר במצב לימוד מחזק את רצף ה-SABCDE ושימור המדדים.',
    actionType: 'retry_learn',
    targetSubTab: null,
  };

  if (evalResult.errors.includes('cat_forbidden_zone') || evalResult.errors.includes('cat_wrong_placement')) {
    remediation = {
      label: 'תרגל בזק 60 שנ׳: "CAT כן או לא?" במרכז הלמידה',
      reason: 'זוהו טעויות בהחלטה או במיקום חוסם עורקים — תרגיל הבזק יחדד אינדיקציות והתוויות נגד.',
      actionType: 'learning_hub',
      targetSubTab: 'drills',
    };
  } else if (evalResult.passed && !evalResult.criticalFail) {
    const allIds = Object.keys(SCENARIOS);
    const curIdx = allIds.indexOf(scenario?.id);
    const nextId = allIds[(curIdx + 1) % allIds.length];
    remediation = {
      label: `עבור לאתגר הבא: ${SCENARIOS[nextId]?.shortTitle || 'תרחיש מתקדם'}`,
      reason: 'עברת את מבדק ה-OSCE בהצלחה! המשך לתרחיש הבא לבניית שליטה מלאה בכל 12 מקרי הטראומה.',
      actionType: 'next_scenario',
      nextScenarioId: nextId,
    };
  } else if (sampleCount < 2 || !interventions?.thermalBlanketOn) {
    remediation = {
      label: 'תרגל כרטיסיות FSRS בנושא הלם, משולש המוות ו-SAMPLE',
      reason: 'חזרה מרווחת תטמיע את חשיבות שמיכת המילוט (שלב E) וזיהוי תרופות רקע.',
      actionType: 'learning_hub',
      targetSubTab: 'fsrs',
    };
  }

  return { clinicalSummary, strengths, deltas, remediation };
}

/**
 * src/components/DebriefingReport.jsx
 * דוח תחקיר PEARLS + הערכת OSCE מובנית (מבוסס evaluateTraumaOsce):
 * - אכיפת כשל בטיחות קריטי (CAT אסור / שליפת גוף זר / קריסה המודינמית)
 * - הערכה מותאמת אזור (ללא ענישה על משולש בד ברגל/צוואר/חזה/בטן) + שמיכת מילוט, Chest Seal, Wound Packing, SAMPLE
 * - גרף SVG משודרג עם ציר Y מתוייג + סמני ציר זמן של התערבויות (interventionMarkers)
 * - משוב PEARLS דינמי מותאם אישית + בורר לכל 12 תרחישי הטראומה + הדפסה/שמירת דוח OSCE
 * - תיעוד אוטומטי חד-פעמי ל-LearningStore.recordSessionAttempt
 */
export default function DebriefingReport({
  isOpen,
  isCriticalFailure = false,
  mode = 'learn',
  osceExamMode = false,
  scenario = {},
  activeRegion: activeRegionProp = null,
  physiology = {},
  interventions = {},
  bystanders = {},
  mdaState = {},
  metrics = {},
  eventLog = [],
  traumaSampleAsked = {},
  mistReportScore = null,
  onClose,
  onRetry,
  onSwitchScenario,
  onSwitchToLearn,
  onOpenLearningHub,
}) {
  const activeRegion =
    activeRegionProp || BODY_REGIONS[scenario?.bodyRegionId] || BODY_REGIONS.forearm;

  const [selectedNextScenario, setSelectedNextScenario] = useState(scenario?.id || 'arterial_forearm');
  const loggedAttemptRef = useRef(false);

  // Sync switcher dropdown to a sensible next scenario when opened
  useEffect(() => {
    if (isOpen) {
      const ids = Object.keys(SCENARIOS);
      const idx = ids.indexOf(scenario?.id);
      setSelectedNextScenario(ids[(idx + 1) % ids.length] || 'arterial_forearm');
    } else {
      loggedAttemptRef.current = false;
    }
  }, [isOpen, scenario?.id]);

  // Escape-to-close modal accessibility
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose?.();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  const evalResult = useMemo(
    () =>
      evaluateTraumaOsce({
        physiology,
        interventions,
        metrics,
        scenario,
        activeRegion,
        mdaState,
        bystanders,
        traumaSampleAsked,
        mistReportScore,
      }),
    [
      physiology,
      interventions,
      metrics,
      scenario,
      activeRegion,
      mdaState,
      bystanders,
      traumaSampleAsked,
      mistReportScore,
    ]
  );

  // Record attempt ONCE into LearningStore when Debrief opens
  useEffect(() => {
    if (!isOpen || loggedAttemptRef.current || !scenario?.id) return;
    loggedAttemptRef.current = true;
    recordSessionAttempt({
      type: 'trauma',
      scenarioId: scenario.id,
      title: scenario.shortTitle || scenario.title,
      score: evalResult.score,
      criticalFail: evalResult.criticalFail || Boolean(isCriticalFailure),
      errors: evalResult.errors,
      durationSec: physiology?.elapsedSec || 0,
      sabcdeChecks: evalResult.sabcdeChecks,
      systemId: mapScenarioToOrganSystem(scenario),
    });
  }, [isOpen, scenario, evalResult, isCriticalFailure, physiology?.elapsedSec]);

  const customScenarios = useMemo(() => {
    if (!isOpen) return [];
    return getLearningState().customScenarios || [];
  }, [isOpen]);

  const scenarioGroups = useMemo(() => {
    const groups = new Map();
    Object.values(SCENARIOS).forEach((sc) => {
      const g = sc.group || 'תרחישים נוספים';
      if (!groups.has(g)) groups.set(g, []);
      groups.get(g).push(sc);
    });
    if (customScenarios.length > 0) {
      groups.set('תרחישי מדריך מותאמים', customScenarios);
    }
    return Array.from(groups.entries());
  }, [customScenarios]);

  if (!isOpen) return null;

  const hasCriticalFail = evalResult.criticalFail || Boolean(isCriticalFailure);
  const score = evalResult.score;
  const bd = evalResult.breakdown;
  const lossMl = Math.round(physiology.bloodLostMl ?? 0);
  const lossPct = Number(physiology.bloodLossPct ?? 0).toFixed(1);
  const stopped = Boolean(physiology.bleedingStopped);
  const sampleCount = Object.values(traumaSampleAsked || {}).filter(Boolean).length;
  const canUseTriangle = activeRegion?.canUseTriangle === true;
  const isLimb = activeRegion?.isLimb !== false;

  const pearls = buildScenarioPearls({
    scenario,
    activeRegion,
    physiology,
    interventions,
    metrics,
    mdaState,
    traumaSampleAsked,
    evalResult,
  });

  // Detailed SABCDE & OSCE Breakdown Cards aligned 100% with evaluateTraumaOsce
  const checks = [
    {
      status: bd.bsiScore === 14 ? 'pass' : bd.bsiScore > 0 ? 'partial' : 'fail',
      pts: `${bd.bsiScore}/14`,
      title: 'S — בטיחות המטפל (כפפות BSI)',
      detail:
        bd.bsiScore === 14
          ? 'הולבשו כפפות חד-פעמיות לפני כל מגע בדם — עמידה מלאה בכללי BSI.'
          : interventions.glovesOn
          ? 'הכפפות הולבשו רק לאחר מגע ראשוני בדם! תמיד לובשים כפפות לפני מגע בפצוע.'
          : 'בוצע טיפול ללא כפפות חד-פעמיות — חשיפה למחלות מועברות בדם.',
    },
    {
      status: bd.sceneScore >= 13 ? 'pass' : bd.sceneScore >= 7 ? 'partial' : 'fail',
      pts: `${bd.sceneScore}/16`,
      title: 'S / A / B — מד"א 101 (MIST), עוברי אורח ובדיקת A/B אקטיבית',
      detail: [
        mdaState.called
          ? `מד"א 101 הוזעק (${Math.round(mdaState.callTimeSec || 0)} שנ')`
          : 'מד"א 101 לא הוזעק!',
        typeof mistReportScore === 'number' ? `דיוק דיווח MIST: ${mistReportScore}%` : null,
        interventions.abAssessed ? 'בדיקת A/B בוצעה ✓' : 'חסרה בדיקת A/B אקטיבית!',
      ]
        .filter(Boolean)
        .join(' • '),
    },
    {
      status: bd.pressureScore >= 18 ? 'pass' : bd.pressureScore >= 10 ? 'partial' : 'fail',
      pts: `${bd.pressureScore}/20`,
      title: scenario.isBurn
        ? 'C1 — טיפול ראשוני בכוויה (קירור מים פושרים)'
        : scenario.hasImpaledObject
        ? 'C1 — בטיחות וייצוב ראשוני של גוף זר נעוץ'
        : 'C1 — מהירות לחץ ישיר ושמירה על קריש הדם',
      detail: scenario.isBurn
        ? interventions.burnCooled
          ? 'בוצע קירור במים פושרים לעצירת תהליך הצריבה.'
          : 'לא בוצע קירור כוויה במים פושרים!'
        : scenario.hasImpaledObject
        ? interventions.impaledStabilized
          ? 'הגוף הזר קובע במקומו ללא תזוזה וללא שליפה.'
          : 'לא בוצע קיבוע מתאים של הגוף הזר הנעוץ.'
        : `זמן עד לחץ ישיר ראשון: ${
            metrics.firstPressureTimeSec !== null
              ? `${Math.round(metrics.firstPressureTimeSec)} שנ'`
              : 'לא הופעל'
          } • הרס קריש: ${physiology.clotDisruptions || 0} • הסרות גזה שגויות: ${
            metrics.gauzeRemovedErrors || 0
          }`,
    },
    {
      status:
        hasCriticalFail && (metrics.catForbiddenAttempts > 0 || metrics.impaledRemoved)
          ? 'fail'
          : bd.controlScore >= 24
          ? 'pass'
          : bd.controlScore >= 12
          ? 'partial'
          : 'fail',
      pts: `${bd.controlScore}/28`,
      title: `C2 — שליטה דפיניטיבית בפציעה (${activeRegion.shortHe})`,
      detail:
        metrics.catForbiddenAttempts > 0
          ? `⛔ כשל בטיחות קריטי (0 נק׳): בוצעו ${metrics.catForbiddenAttempts} ניסיונות להניח CAT באזור אסור (${activeRegion.shortHe})!`
          : metrics.impaledRemoved
          ? '⛔ כשל בטיחות קריטי (0 נק׳): בוצעה שליפת גוף זר נעוץ!'
          : scenario.needsChestSeal
          ? interventions.chestSealOn
            ? 'הונחה חבישה אוטמת 3-צדדית (Chest Seal) המונעת חזה אוויר בלחץ ✓'
            : 'חסרה חבישה אוטמת 3-צדדית (Chest Seal) לפצע חזה יונק!'
          : scenario.hasImpaledObject
          ? interventions.impaledStabilized && interventions.gauzeLayers > 0
            ? 'הגוף הזר קובע משני הצדדים עם ריפוד גזות סטריליות ✓'
            : 'נדרש שילוב קיבוע הגוף הזר + ריפוד בגזה סטרילית סביבו.'
          : scenario.isBurn
          ? interventions.burnCooled && interventions.gauzeLayers > 0
            ? 'בוצע קירור כוויה וכיסוי סטרילי רפוי ✓'
            : 'נדרש קירור במים פושרים + כיסוי סטרילי רפוי.'
          : scenario.isInternalBleed
          ? 'בדימום פנימי אין עצירה חיצונית — נדרשים הזעקת 101 מהירה, שמיכת מילוט וקיבוע/פינוי בהול.'
          : scenario.needsWoundPacking
          ? interventions.woundPackingOn
            ? 'בוצעה דחיסת פצע המוסטטית (Wound Packing) באזור הצומת ללא CAT ✓'
            : 'נדרשת דחיסת פצע המוסטטית (Wound Packing) באזור צומת שבו אסור CAT.'
          : scenario.needsTourniquet
          ? interventions.catPlaced && interventions.catWindlassTurns >= 3 && interventions.catTimeStamped
            ? `CAT הונח פרוקסימלית, הודק ל-3/3 ונרשמה שעה (${interventions.catTimeStamped}) ✓`
            : 'נדרש CAT 5–7 ס"מ מעל הפצע, הידוק מלא 3/3 ורישום שעת הנחה.'
          : interventions.personalBandageOn && !interventions.catPlaced
          ? 'דימום ורידי נעצר בגזה, לחץ ותחבושת אישית ללא שימוש מיותר ב-CAT ✓'
          : 'בדימום ורידי שאינו פורץ — חבישת לחץ ותחבושת אישית עדיפות על CAT.',
    },
    {
      status: bd.deScore >= 10 ? 'pass' : bd.deScore >= 5 ? 'partial' : 'fail',
      pts: `${bd.deScore}/12`,
      title: 'D / E — תשאול SAMPLE, שמיכת מילוט וקיבוע מותאם אזור',
      detail: [
        `SAMPLE: ${sampleCount}/6 שאלות`,
        interventions.thermalBlanketOn ? 'שמיכת מילוט (שלב E) ✓' : 'חסרה שמיכת מילוט (מניעת היפותרמיה)!',
        canUseTriangle
          ? interventions.triangleOn
            ? 'משולש בד לגפה עליונה ✓'
            : 'חסר מתלה משולש בד לגפה עליונה'
          : isLimb
          ? interventions.splintOn || interventions.elevated || interventions.personalBandageOn
            ? `קיבוע/תמיכה מתאימים ל${activeRegion.shortHe} (ללא צורך במתלה כתף) ✓`
            : `חסר קיבוע/סד או חבישה ל${activeRegion.shortHe}`
          : (interventions.oxygenLpm || 0) > 0 || interventions.thermalBlanketOn || mdaState.called
          ? 'תמיכת חמצן/חום/פינוי לאזור מרכזי (ללא ענישה על משולש בד) ✓'
          : 'מומלץ חמצן/שמיכת מילוט באזור מרכזי',
      ].join(' • '),
    },
    {
      status: bd.outcomeScore >= 7 ? 'pass' : bd.outcomeScore >= 4 ? 'partial' : 'fail',
      pts: `${bd.outcomeScore}/10`,
      title: 'תוצאה המודינמית סופית',
      detail: `איבוד דם: ${lossMl} מ"ל (${lossPct}%) • SpO₂: ${Math.round(
        physiology.spo2 ?? 99
      )}% • חום: ${(physiology.tempC ?? 36.8).toFixed(1)}°C • הכרה: ${getAvpuDisplay(
        physiology.avpu || 'A'
      )}`,
    },
  ];

  // Upgraded SVG Vitals Trend Chart with Y-axis tick labels/units + Intervention Timeline Markers
  const hist = physiology.history || [];
  const maxT = Math.max(10, hist[hist.length - 1]?.t || 10);
  const chartW = 680;
  const chartH = 178;
  const padL = 44;
  const padR = 54;
  const padT = 26;
  const padB = 26;
  const plotW = chartW - padL - padR;
  const plotH = chartH - padT - padB;

  const xOf = (t) => padL + (Math.min(maxT, Math.max(0, t)) / maxT) * plotW;
  const yOfVital = (val) => padT + plotH - (Math.min(180, Math.max(0, val)) / 180) * plotH;
  const yOfLoss = (val) => padT + plotH - (Math.min(2500, Math.max(0, val)) / 2500) * plotH;

  const buildPath = (getter, yFn) =>
    hist
      .map((pt, i) => `${i === 0 ? 'M' : 'L'}${xOf(pt.t).toFixed(1)},${yFn(getter(pt)).toFixed(1)}`)
      .join(' ');

  const hrPath = buildPath((p) => p.hr, yOfVital);
  const sbpPath = buildPath((p) => p.sbp, yOfVital);
  const lossPath = buildPath((p) => p.bloodLostMl, yOfLoss);

  // Merge physiology.interventionMarkers with key synthesized milestones if array is empty
  const timelineMarkers = (() => {
    const raw = Array.isArray(physiology.interventionMarkers)
      ? physiology.interventionMarkers.filter((m) => m && typeof m.t === 'number')
      : [];
    if (raw.length > 0) return raw.slice(0, 8);
    const fallback = [];
    if (metrics.firstPressureTimeSec !== null) {
      fallback.push({ t: metrics.firstPressureTimeSec, label: 'לחץ ישיר' });
    }
    if (mdaState.called && mdaState.callTimeSec !== null) {
      fallback.push({ t: mdaState.callTimeSec, label: '101' });
    }
    if (physiology.bleedingStoppedAtSec !== null) {
      fallback.push({ t: physiology.bleedingStoppedAtSec, label: 'עצירת דימום' });
    }
    return fallback;
  })();

  const ringClass = hasCriticalFail ? 'low' : score >= 80 ? '' : score >= 55 ? 'mid' : 'low';
  const verdict = hasCriticalFail
    ? '⛔ נכשל — כשל בטיחות קריטי (CRITICAL SAFETY FAIL)'
    : evalResult.passed
    ? '🏆 עבר בהצלחה — ביצוע OSCE מצטיין!'
    : score >= 65
    ? '⚠️ קרוב לסף המעבר (80) — עיין במשוב PEARLS לשיפור'
    : '❌ טרם הושגה שליטה — נדרש תרגול נוסף בפרוטוקול SABCDE';

  const handleRemediationClick = () => {
    if (pearls.remediation.actionType === 'learning_hub' && onOpenLearningHub) {
      onClose?.();
      onOpenLearningHub(pearls.remediation.targetSubTab || 'drills');
    } else if (pearls.remediation.actionType === 'next_scenario' && pearls.remediation.nextScenarioId) {
      onSwitchScenario?.(pearls.remediation.nextScenarioId);
    } else {
      onSwitchToLearn?.();
    }
  };

  return (
    <div className="modal-backdrop open debrief-print-backdrop" onClick={onClose}>
      <style>{`
        @media print {
          body * { visibility: hidden !important; }
          .debrief-modal, .debrief-modal * { visibility: visible !important; }
          .debrief-modal {
            position: absolute !important;
            inset: 0 !important;
            max-height: none !important;
            overflow: visible !important;
            background: #ffffff !important;
            color: #0f172a !important;
            border: none !important;
            box-shadow: none !important;
            width: 100% !important;
            max-width: 100% !important;
          }
          .debrief-no-print { display: none !important; }
        }
      `}</style>
      <div
        className="modal-box debrief-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="debrief-modal-title"
        style={{ maxWidth: 880 }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-head">
          <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
            <Award size={20} className="text-sky" aria-hidden="true" />
            <strong id="debrief-modal-title" style={{ fontSize: '1.03rem' }}>
              דוח תחקיר PEARLS ומבדק OSCE — {scenario.shortTitle || scenario.title}
            </strong>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }} className="debrief-no-print">
            <button
              type="button"
              className="icon-btn"
              onClick={() => window.print()}
              title="הדפס או שמור כ-PDF"
            >
              <Printer size={14} aria-hidden="true" /> הדפס / PDF
            </button>
            <button type="button" className="icon-btn" onClick={onClose} aria-label="סגור דוח תחקיר">
              <X size={15} aria-hidden="true" /> סגור
            </button>
          </div>
        </div>

        <div className="modal-content">
          {/* CRITICAL SAFETY FAIL BANNER */}
          {hasCriticalFail && (
            <div
              role="alert"
              style={{
                background: 'linear-gradient(135deg, rgba(153, 27, 27, 0.45), rgba(127, 29, 29, 0.65))',
                border: '2px solid #ef4444',
                borderRadius: 11,
                padding: '12px 14px',
                color: '#fee2e2',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                  fontWeight: 900,
                  fontSize: '0.94rem',
                  marginBottom: 5,
                }}
              >
                <ShieldAlert size={20} color="#fca5a5" aria-hidden="true" />
                <span>⛔ כשל בטיחות קריטי (CRITICAL SAFETY FAIL — פסילה אוטומטית ב-OSCE)</span>
              </div>
              <ul style={{ paddingRight: 18, fontSize: '0.8rem', display: 'flex', flexDirection: 'column', gap: 3 }}>
                {(evalResult.criticalFails.length > 0
                  ? evalResult.criticalFails
                  : ['הפצוע קרס עקב הלם בלתי-הפיך או חריגת בטיחות קריטית.']
                ).map((msg, i) => (
                  <li key={i}>{msg}</li>
                ))}
              </ul>
            </div>
          )}

          {/* Score Hero */}
          <div className="debrief-hero">
            <div className={`score-ring ${ringClass}`}>
              <div className="score-num">{score}</div>
              <div className="score-sub">{hasCriticalFail ? 'FAIL' : 'מתוך 100'}</div>
            </div>
            <div style={{ flex: 1, minWidth: 220 }}>
              <div style={{ fontSize: '1.05rem', fontWeight: 800, marginBottom: 4 }}>{verdict}</div>
              <div style={{ fontSize: '0.82rem', color: '#cbd5e1' }}>
                <strong>{scenario.title}</strong> • אזור: {activeRegion.shortHe} • מצב:{' '}
                {osceExamMode ? 'מבחן OSCE מחמיר' : mode === 'learn' ? 'לימוד מונחה' : 'תרגול עצמאי'}
              </div>
              <div style={{ fontSize: '0.78rem', color: '#94a3b8', marginTop: 4 }}>
                {stopped
                  ? `הדימום הפעיל נעצר לאחר ${formatClock(
                      physiology.bleedingStoppedAtSec || physiology.elapsedSec
                    )} • מצב המודינמי: ${physiology.compensationState}`
                  : physiology.internalBleedActive
                  ? `דימום פנימי פעיל (${physiology.compensationState}) — נדרש פינוי בהול לניתוח`
                  : 'הדימום לא נעצר במלואו לפני סיום התרחיש.'}
              </div>
              {evalResult.errors.length > 0 && (
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5, marginTop: 7 }}>
                  {evalResult.errors.map((errKey) => (
                    <span
                      key={errKey}
                      style={{
                        fontSize: '0.68rem',
                        fontWeight: 700,
                        padding: '2px 7px',
                        borderRadius: 99,
                        background: 'rgba(239, 68, 68, 0.2)',
                        border: '1px solid rgba(239, 68, 68, 0.45)',
                        color: '#fecaca',
                      }}
                    >
                      ⚠️ {ERROR_TAXONOMY_LABELS[errKey] || errKey}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* 4 Summary KPI Metrics */}
          <div className="debrief-metrics">
            <div className="d-metric">
              <div className="d-metric-label">איבוד דם סופי</div>
              <div className="d-metric-val" style={{ color: lossMl > 1200 ? '#fca5a5' : '#6ee7b7' }}>
                {lossMl} מ&quot;ל ({lossPct}%)
              </div>
            </div>
            <div className="d-metric">
              <div className="d-metric-label">דופק / לחץ דם</div>
              <div className="d-metric-val">
                {Math.round(physiology.hr ?? 76)} / {Math.round(physiology.sbp ?? 120)}/
                {Math.round(physiology.dbp ?? 78)}
              </div>
            </div>
            <div className="d-metric">
              <div className="d-metric-label">SpO₂ / חום גוף</div>
              <div className="d-metric-val" style={{ color: '#60a5fa' }}>
                {Math.round(physiology.spo2 ?? 99)}% • {(physiology.tempC ?? 36.8).toFixed(1)}°C
              </div>
            </div>
            <div className="d-metric">
              <div className="d-metric-label">הכרה (AVPU / GCS)</div>
              <div className="d-metric-val">
                {physiology.avpu || 'A'} (GCS {physiology.gcs ?? 15})
              </div>
            </div>
          </div>

          {/* Upgraded Physiological Trend SVG Graph with Y-axis Ticks & Intervention Timeline Markers */}
          {hist.length > 1 && (
            <div className="debrief-chart-box">
              <div className="debrief-chart-head">
                <strong>📈 מגמת מדדים פיזיולוגיים וציר התערבויות</strong>
                <div className="chart-legend">
                  <span style={{ color: '#34d399' }}>━ דופק HR (BPM)</span>
                  <span style={{ color: '#f472b6' }}>━ ל&quot;ד סיסטולי SBP (mmHg)</span>
                  <span style={{ color: '#ef4444' }}>━ איבוד דם (mL)</span>
                  <span style={{ color: '#38bdf8' }}>┊ התערבויות</span>
                </div>
              </div>
              <svg
                viewBox={`0 0 ${chartW} ${chartH}`}
                width="100%"
                style={{ background: '#070d1b', borderRadius: 8 }}
                role="img"
                aria-label="גרף מגמת דופק, לחץ דם סיסטולי ואיבוד דם לאורך האירוע"
              >
                {/* Horizontal gridlines + Dual Y-axis ticks */}
                {[0, 60, 120, 180].map((v) => {
                  const y = yOfVital(v);
                  const lossTick = Math.round((v / 180) * 2500);
                  return (
                    <g key={v}>
                      <line
                        x1={padL}
                        y1={y}
                        x2={chartW - padR}
                        y2={y}
                        stroke="rgba(148,163,184,0.14)"
                        strokeDasharray="3 3"
                      />
                      <text x={padL - 6} y={y + 3} textAnchor="end" fill="#94a3b8" fontSize="9.5">
                        {v}
                      </text>
                      <text x={chartW - padR + 6} y={y + 3} textAnchor="start" fill="#fca5a5" fontSize="9">
                        {lossTick}
                      </text>
                    </g>
                  );
                })}

                {/* Y-axis unit headers */}
                <text x={6} y={14} fill="#94a3b8" fontSize="9" fontWeight="700">
                  HR / SBP
                </text>
                <text x={chartW - 6} y={14} textAnchor="end" fill="#fca5a5" fontSize="9" fontWeight="700">
                  דם (mL)
                </text>

                {/* Axes */}
                <line x1={padL} y1={padT + plotH} x2={chartW - padR} y2={padT + plotH} stroke="rgba(148,163,184,0.35)" />
                <line x1={padL} y1={padT} x2={padL} y2={padT + plotH} stroke="rgba(148,163,184,0.35)" />
                <line
                  x1={chartW - padR}
                  y1={padT}
                  x2={chartW - padR}
                  y2={padT + plotH}
                  stroke="rgba(239,68,68,0.32)"
                />

                {/* Vertical Intervention Timeline Markers */}
                {timelineMarkers.map((mk, idx) => {
                  const mx = xOf(mk.t);
                  const labelY = idx % 2 === 0 ? padT + 9 : padT + 22;
                  return (
                    <g key={`${mk.t}_${idx}`}>
                      <line
                        x1={mx}
                        y1={padT}
                        x2={mx}
                        y2={padT + plotH}
                        stroke="#38bdf8"
                        strokeWidth="1.2"
                        strokeDasharray="3 2"
                        opacity="0.75"
                      />
                      <circle cx={mx} cy={padT + plotH} r="2.8" fill="#38bdf8" />
                      <text
                        x={mx}
                        y={labelY}
                        textAnchor="middle"
                        fill="#bae6fd"
                        fontSize="8.8"
                        fontWeight="700"
                      >
                        {mk.label}
                      </text>
                    </g>
                  );
                })}

                {/* Data Lines */}
                <path d={lossPath} fill="none" stroke="#ef4444" strokeWidth="2.2" opacity="0.9" />
                <path d={sbpPath} fill="none" stroke="#f472b6" strokeWidth="2.2" />
                <path d={hrPath} fill="none" stroke="#34d399" strokeWidth="2.4" />

                {/* X-axis timestamps */}
                <text x={padL} y={chartH - 7} fill="#94a3b8" fontSize="9.5">
                  00:00
                </text>
                <text x={padL + plotW / 2} y={chartH - 7} textAnchor="middle" fill="#64748b" fontSize="9.5">
                  {formatClock(maxT / 2)}
                </text>
                <text x={chartW - padR} y={chartH - 7} textAnchor="end" fill="#94a3b8" fontSize="9.5">
                  {formatClock(maxT)}
                </text>
              </svg>
            </div>
          )}

          {/* SABCDE & OSCE Breakdown */}
          <div>
            <div style={{ fontSize: '0.86rem', fontWeight: 800, marginBottom: 8, color: '#7dd3fc' }}>
              🔍 פירוט הערכת OSCE לפי שלבי SABCDE (סה&quot;כ {score}/100)
            </div>
            <div className="check-list">
              {checks.map((c, i) => (
                <div key={i} className={`check-row ${c.status}`}>
                  <div className="check-icon">
                    {c.status === 'pass' ? (
                      <CheckCircle2 size={18} color="#10b981" aria-hidden="true" />
                    ) : c.status === 'partial' ? (
                      <AlertTriangle size={18} color="#f59e0b" aria-hidden="true" />
                    ) : (
                      <XCircle size={18} color="#ef4444" aria-hidden="true" />
                    )}
                  </div>
                  <div style={{ flex: 1 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                      <strong>{c.title}</strong>
                      <span
                        style={{
                          fontSize: '0.72rem',
                          fontWeight: 800,
                          color:
                            c.status === 'pass'
                              ? '#6ee7b7'
                              : c.status === 'partial'
                              ? '#fcd34d'
                              : '#fca5a5',
                        }}
                      >
                        {c.pts}
                      </span>
                    </div>
                    <div className="check-detail">{c.detail}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Dynamic PEARLS Structured Debriefing (Replaces Static Golden Rules!) */}
          <div className="golden-rules" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 7, color: '#7dd3fc', fontWeight: 800 }}>
              <Sparkles size={16} aria-hidden="true" />
              <span>תחקיר קליני מובנה — מודל PEARLS (מותאם לתרחיש ולביצועים שלך)</span>
            </div>

            <div
              style={{
                background: 'rgba(15, 23, 42, 0.72)',
                border: '1px solid rgba(56, 189, 248, 0.25)',
                borderRadius: 8,
                padding: '8px 11px',
                fontSize: '0.78rem',
                color: '#e2e8f0',
              }}
            >
              <strong style={{ color: '#bae6fd' }}>📋 תמצית קלינית לתרחיש: </strong>
              {pearls.clinicalSummary}
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
              <div
                style={{
                  background: 'rgba(6, 78, 59, 0.24)',
                  border: '1px solid rgba(16, 185, 129, 0.35)',
                  borderRadius: 8,
                  padding: '8px 11px',
                }}
              >
                <strong style={{ color: '#6ee7b7', fontSize: '0.78rem' }}>✅ מה עבד מצוין (Plus / +):</strong>
                <ul style={{ paddingRight: 16, marginTop: 4, fontSize: '0.75rem', color: '#d1fae5' }}>
                  {pearls.strengths.map((s, idx) => (
                    <li key={idx}>{s}</li>
                  ))}
                </ul>
              </div>

              <div
                style={{
                  background: 'rgba(120, 53, 15, 0.24)',
                  border: '1px solid rgba(245, 158, 11, 0.38)',
                  borderRadius: 8,
                  padding: '8px 11px',
                }}
              >
                <strong style={{ color: '#fde68a', fontSize: '0.78rem' }}>
                  🎯 נקודות לשיפור והעמקה (Delta / Δ):
                </strong>
                {pearls.deltas.length > 0 ? (
                  <ul style={{ paddingRight: 16, marginTop: 4, fontSize: '0.75rem', color: '#fef3c7' }}>
                    {pearls.deltas.map((d, idx) => (
                      <li key={idx}>{d}</li>
                    ))}
                  </ul>
                ) : (
                  <div style={{ marginTop: 5, fontSize: '0.75rem', color: '#a7f3d0' }}>
                    אפס פערים קליניים מהותיים — שליטה מלאה בכל שלבי הפרוטוקול!
                  </div>
                )}
              </div>
            </div>

            {/* Targeted Remediation CTA */}
            <div
              className="debrief-no-print"
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 10,
                flexWrap: 'wrap',
                background: 'rgba(2, 132, 199, 0.14)',
                border: '1px solid rgba(56, 189, 248, 0.42)',
                borderRadius: 8,
                padding: '8px 11px',
              }}
            >
              <div style={{ fontSize: '0.76rem', color: '#e0f2fe', display: 'flex', alignItems: 'center', gap: 7 }}>
                <Target size={16} color="#38bdf8" aria-hidden="true" />
                <div>
                  <strong>המלצה ממוקדת להמשך:</strong> {pearls.remediation.reason}
                </div>
              </div>
              <button type="button" className="primary-btn" onClick={handleRemediationClick}>
                <span>{pearls.remediation.label}</span>
                <ArrowLeft size={14} aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* Action Timeline */}
          <div>
            <div style={{ fontSize: '0.8rem', fontWeight: 700, color: '#94a3b8', marginBottom: 5 }}>
              ⏱️ ציר זמן פעולות (12 האירועים האחרונים)
            </div>
            <div className="event-log" style={{ maxHeight: 130 }}>
              {eventLog.slice(0, 12).map((item, idx) => (
                <div key={idx} className={`log-item ${item.severity}`}>
                  <span className="log-time">[{item.time}]</span>
                  <span>{item.message}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Full 12-Scenario Switcher + Footer Actions */}
          <div
            className="modal-actions debrief-no-print"
            style={{ justifyContent: 'space-between', alignItems: 'center', borderTop: '1px solid var(--border)', paddingTop: 12 }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
              <label htmlFor="debrief-scenario-switcher" style={{ fontSize: '0.75rem', color: '#94a3b8', fontWeight: 700 }}>
                החלף תרחיש (12 מקרים):
              </label>
              <select
                id="debrief-scenario-switcher"
                className="scenario-select"
                value={selectedNextScenario}
                onChange={(e) => setSelectedNextScenario(e.target.value)}
                style={{ maxWidth: 280 }}
              >
                {scenarioGroups.map(([groupLabel, list]) => (
                  <optgroup key={groupLabel} label={groupLabel}>
                    {list.map((sc) => (
                      <option key={sc.id} value={sc.id}>
                        {sc.title}
                      </option>
                    ))}
                  </optgroup>
                ))}
              </select>
              <button
                type="button"
                className="icon-btn"
                onClick={() => onSwitchScenario?.(selectedNextScenario)}
              >
                <RefreshCw size={14} aria-hidden="true" /> עבור לתרחיש
              </button>
            </div>

            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <button type="button" className="icon-btn" onClick={onSwitchToLearn}>
                <BookOpen size={14} aria-hidden="true" /> מצב לימוד
              </button>
              <button type="button" className="primary-btn" onClick={onRetry}>
                <RotateCcw size={14} aria-hidden="true" /> תרגל שוב
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
