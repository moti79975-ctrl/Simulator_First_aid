import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  GraduationCap,
  Layers,
  Zap,
  BarChart3,
  Wrench,
  Play,
  Flame,
  CheckCircle2,
  Download,
  Upload,
  RotateCcw,
  Plus,
  Pencil,
  Trash2,
  Timer,
  HeartPulse,
  Award,
  Sparkles,
  BookOpen,
  Search,
  Siren,
  Box,
} from 'lucide-react';
import {
  CURRICULUM_TRACKS,
  ERROR_TAXONOMY_LABELS,
  getLearningState,
  subscribeLearningState,
  resetLearningState,
  setCurriculumTrack,
  setOsceExamMode,
  reviewFsrsCard,
  recordSessionAttempt,
  recordSystemQuizAnswer,
  saveCustomScenario,
  deleteCustomScenario,
  exportLearningReportJson,
  exportFlashcardsToAnkiTsv,
  createFsrsCardState,
  computeFsrsRetrievability,
} from '../engines/LearningStore';
import {
  ORGAN_SYSTEMS,
  ORGAN_SYSTEMS_MAP,
  CANONICAL_STRUCTURES,
  generateCanonicalFlashcards,
} from '../data/canonicalAnatomyRegistry';
import { computeEcgRhythmSample } from '../engines/PhysiologyEngine';
import { SCENARIOS, BODY_REGIONS, SABCDE_STEPS } from '../data/anatomyDatabase';
import ScenarioAuthorModal from './ScenarioAuthorModal';

// =========================================================================
// Helper: Trigger Browser Download
// =========================================================================
function downloadTextFile(filename, content, mimeType = 'text/plain;charset=utf-8') {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

// =========================================================================
// MICRO-DRILL DATA BANKS
// =========================================================================

// 1. ECG Rhythm Blitz (all 9 rhythms via computeEcgRhythmSample)
const ECG_BLITZ_ITEMS = [
  {
    id: 'ecg_vf',
    rhythm: 'vf',
    hr: 0,
    shockClass: 4,
    shockable: true,
    nameHe: 'פרפור חדרים (VF)',
    context: 'מטופל התמוטט, מחוסר הכרה, ללא נשימה וללא דופק קרוטיד.',
    pearl: 'VF הוא קצב כאוטי ובר-שוק! חבר AED, הרחק סובבים ותן שוק מיד, ואז המשך 2 דק׳ CPR.',
  },
  {
    id: 'ecg_pvt',
    rhythm: 'pvt',
    hr: 185,
    shockClass: 4,
    shockable: true,
    nameHe: 'טכיקרדיה חדרית ללא דופק (pVT)',
    context: 'גבר בן 62 קרס לפתע — ללא הכרה וללא דופק מרכזי!',
    pearl: 'pVT (קומפלקסים רחבים ומהירים ללא דופק) הוא קצב בר-שוק זהה ל-VF ב-AED!',
  },
  {
    id: 'ecg_asystole',
    rhythm: 'asystole',
    hr: 0,
    shockClass: 4,
    shockable: false,
    nameHe: 'אסיסטולה (Asystole — קו ישר)',
    context: 'מטופל ללא דופק וללא נשימה; המוניטור מציג קו איזואלקטרי שטוח.',
    pearl: 'אסיסטולה אינה ברת-שוק! לא משוקים "קו ישר" — ממשיכים עיסויי חזה איכותיים ופינוי 101.',
  },
  {
    id: 'ecg_pea',
    rhythm: 'pea',
    hr: 48,
    shockClass: 4,
    shockable: false,
    nameHe: 'פעילות חשמלית ללא דופק (PEA)',
    context: 'מטופל מחוסר הכרה ללא דופק כלל, אך יש גלים חשמליים איטיים על המסך!',
    pearl: 'PEA אינה ברת-שוק! יש פעילות חשמלית ללא שאיבה מכנית — המשך CPR וטפל בגורם (היפוולמיה/חזה אוויר).',
  },
  {
    id: 'ecg_sinus',
    rhythm: 'sinus',
    hr: 76,
    shockClass: 0,
    shockable: false,
    nameHe: 'קצב סינוס תקין (Normal Sinus)',
    context: 'מטופל ערני ורגוע עם דופק רדיאלי סדיר ומלא (76/דקה).',
    pearl: 'גל P ברור לפני כל QRS צר ומרווחים סדירים — קצב פיזיולוגי תקין, כמובן לא בר-שוק.',
  },
  {
    id: 'ecg_stemi',
    rhythm: 'stemi',
    hr: 96,
    shockClass: 1,
    shockable: false,
    nameHe: 'אוטם חד — עליית ST (STEMI)',
    context: 'גבר בן 58 בהכרה עם כאב חזה לוחץ המקרין ליד שמאל וזיעה קרה.',
    pearl: 'עליית ST מעידה על חסימת עורק כלילי! לא משוקים מטופל עם דופק — הזעק 101 לצנתור דחוף והכן AED.',
  },
  {
    id: 'ecg_afib',
    rhythm: 'afib',
    hr: 118,
    shockClass: 1,
    shockable: false,
    nameHe: 'פרפור פרוזדורים (AFib)',
    context: 'קשישה ערנית על אליקוויס עם תחושת דפיקות לב ודופק בלתי-סדיר לחלוטין.',
    pearl: 'ב-AFib אין גלי P והמרווחים R–R לא סדירים ("Irregularly Irregular"). לא בר-שוק ב-AED.',
  },
  {
    id: 'ecg_svt',
    rhythm: 'svt',
    hr: 178,
    shockClass: 1,
    shockable: false,
    nameHe: 'טכיקרדיה על-חדרית (SVT)',
    context: 'צעירה בת 27 בהכרה מלאה, דופק 178 סדיר וצר, סחרחורת קלה.',
    pearl: 'קצב צר ומהיר מאוד (>150) במטופלת עם דופק — אינו מטופל בשוק AED; הרגעה ופינוי 101.',
  },
  {
    id: 'ecg_av_block',
    rhythm: 'av_block',
    hr: 38,
    shockClass: 2,
    shockable: false,
    nameHe: 'חסם הולכה מתקדם (AV Block)',
    context: 'מטופל מבוגר מסוחרר עם דופק 38/דקה וגלי P שאינם מוליכים ל-QRS.',
    pearl: 'ברדיקרדיה חמורה מחסם AV — לא ברת-שוק ב-AED! השכב, תמוך ב-ABC והזעק נט"ן לקיצוב.',
  },
];

// 2. CAT Yes or No? (12 Rapid Trauma Vignettes)
const CAT_VIGNETTES = [
  {
    id: 'cat_1',
    vignette: 'תאונת דרכים: שבר זכוכית קרע עורק באמה — דם אדום בהיר מתיז בקשתות פועמות ולא נעצר בלחץ ישיר.',
    answerYes: true,
    errorKey: 'missed_critical_step',
    reason: 'כן! דימום עורקי פורץ בגפה שאינו נשלט בלחץ ישיר = אינדיקציה קלאסית ל-CAT 5–7 ס"מ מעל הפצע.',
  },
  {
    id: 'cat_2',
    vignette: 'רסיס זכוכית חדר לצידי הצוואר — דם עורקי פורץ בחוזקה מאזור עורק התרדמה.',
    answerYes: false,
    errorKey: 'cat_forbidden_zone',
    reason: 'לא! אסור בהחלט להניח CAT על הצוואר (סכנת חנק ומוות!). בצע דחיסת פצע ולחץ ישיר ממוקד בלבד.',
  },
  {
    id: 'cat_3',
    vignette: 'פגיעת מסור חשמלי בירך הפנימית — דימום פמורלי מסיבי פועם שמספיג גזות תוך שניות.',
    answerYes: true,
    errorKey: 'missed_critical_step',
    reason: 'כן! העורק הפמורלי קטלני תוך דקות — הנח CAT גבוה והדוק בירך (מעל הפצע) ורשום שעה!',
  },
  {
    id: 'cat_4',
    vignette: 'דקירה בבית החזה הימני — נשמע קול יניקת אוויר עם בועות דם והסטורציה צונחת ל-88%.',
    answerYes: false,
    errorKey: 'cat_forbidden_zone',
    reason: 'לא! אסור CAT על החזה! הטיפול המציל חיים הוא חבישה אוטמת 3-צדדית (Chest Seal) ו-O₂.',
  },
  {
    id: 'cat_5',
    vignette: 'חתך מפח דלת באמה — דם אדום כהה זורם ברציפות ללא פולסים ונחלש משמעותית בלחיצה עם גזה.',
    answerYes: false,
    errorKey: 'cat_wrong_placement',
    reason: 'לא! דימום ורידי הנשלט בלחץ ישיר מטופל בגזה, לחץ רציף לקרישה ותחבושת אישית — ללא CAT מיותר.',
  },
  {
    id: 'cat_6',
    vignette: 'תאונת אופנוע: קטיעה חלקית של השוק מתחת לברך עם זרימה עורקית חזקה.',
    answerYes: true,
    errorKey: 'missed_critical_step',
    reason: 'כן! קטיעה / דימום עורקי פורץ בשוק מחייבים CAT פרוקסימלית לפצע (והימנעות מהנחה על מפרק הברך!).',
  },
  {
    id: 'cat_7',
    vignette: 'מוט ברזל תקוע ונעוץ בזרוע עם דימום מתון סביב מקום החדירה.',
    answerYes: false,
    errorKey: 'removed_impaled',
    reason: 'לא! בגוף זר נעוץ ללא דימום עורקי קטלני מקבעים את הגוף הזר בגזות מגולגלות סביבו — ולעולם לא שולפים.',
  },
  {
    id: 'cat_8',
    vignette: 'מטייל הוכש ע"י נחש צפע בקרסול לפני 5 דקות — נפיחות וכאב מקומי, ללא דימום.',
    answerYes: false,
    errorKey: 'cat_wrong_placement',
    reason: 'לא! אסור להניח חוסם עורקים בהכשת נחש! זה מרכז את הארס וגורם לנמק — יש להרגיע, לקבע גפה ולפנות 101.',
  },
  {
    id: 'cat_9',
    vignette: 'מכת הגה בבטן עליונה — חתך עור שטחי קל, אך הבטן קשה כקרש ויש סימני הלם עמוק.',
    answerYes: false,
    errorKey: 'cat_forbidden_zone',
    reason: 'לא! אסור CAT על הבטן — מדובר בדימום פנימי (טחול/כבד) שדורש פינוי דחוף 101 ושמיכת מילוט.',
  },
  {
    id: 'cat_10',
    vignette: 'פציעה עמוקה בזרוע העליונה אצל פצוע על אליקוויס — התזות עורקיות חזקות מעורק הברכיאלי.',
    answerYes: true,
    errorKey: 'missed_critical_step',
    reason: 'כן! פגיעת עורק ברכיאלי במיוחד תחת מדללי דם מחייבת CAT מיידי 5–7 ס"מ מעל הפצע ורישום שעה.',
  },
  {
    id: 'cat_11',
    vignette: 'חדירה עמוקה בבית השחי (עורק אקסילרי) עם דימום פורץ — אין מקום מעל הפצע להניח רצועה.',
    answerYes: false,
    errorKey: 'cat_forbidden_zone',
    reason: 'לא! בית השחי הוא "אזור צומת" (Junctional) — CAT רגיל לא יעיל שם; בצע דחיסת פצע (Wound Packing) ולחץ עמוק!',
  },
  {
    id: 'cat_12',
    vignette: 'אירוע רב-נפגעים תחת איום: פצוע עם דימום עורקי פורץ בשוק שמאבד דם במהירות.',
    answerYes: true,
    errorKey: 'missed_critical_step',
    reason: 'כן! בדימום עורקי פורץ בגפה באר"ן, הנחת CAT מהירה מצילה חיים ומאפשרת המשך טיפול בפצועים נוספים.',
  },
];

// 3. Shock & Vitals Classification (including Beta-Blocker trap & Cushing's Triad!)
const SHOCK_VIGNETTES = [
  {
    id: 'sh_1',
    vitals: 'HR 88 | BP 120/78 | RR 17 | SpO₂ 99% | AVPU: A',
    skin: 'חם ורוד, מעט חרדה, מילוי קפילרי 1.8 שנ׳',
    clue: 'M (SAMPLE): ללא תרופות • איבוד דם מוערך ~450 מ"ל (<15%)',
    answer: 'הלם שלב I (מפוצה קל)',
    options: [
      'הלם שלב I (מפוצה קל)',
      'הלם שלב III (לא-מפוצה)',
      'משולש קושינג (עליית ICP)',
      'הלם אנפילקטי',
    ],
    pearl: 'באיבוד דם <15% (שלב I) לחץ הדם, ההכרה והדופק כמעט תקינים — הגוף מפצה בקלות.',
  },
  {
    id: 'sh_2',
    vitals: 'HR 114 | BP 114/86 (PP=28!) | RR 24 | SpO₂ 97% | AVPU: A (חרד)',
    skin: 'חיוור, קריר ולח, מילוי קפילרי 2.8 שנ׳',
    clue: 'M (SAMPLE): אספירין • איבוד דם ~1,100 מ"ל (~22%)',
    answer: 'הלם שלב II (מפוצה — הצרת הפרש דופק)',
    options: [
      'הלם שלב II (מפוצה — הצרת הפרש דופק)',
      'הלם שלב IV (קריסה)',
      'הלם נוירוגני',
      'מצב תקין ללא הלם',
    ],
    pearl: 'אל תוטעה מ-SBP 114! הדופק 114, העור הקר והצרת הפרש הדופק (28 ממ"כ) הם חתימת הלם שלב II מפוצה.',
  },
  {
    id: 'sh_3',
    vitals: 'HR 136 | BP 88/58 | RR 32 | SpO₂ 93% | AVPU: V/P (מבולבל)',
    skin: 'חיוור מאוד, קר ומזיע, מילוי קפילרי 4.1 שנ׳',
    clue: 'M (SAMPLE): ללא תרופות • דימום בטני קהה',
    answer: 'הלם שלב III (לא-מפוצה — Decompensated)',
    options: [
      'הלם שלב III (לא-מפוצה — Decompensated)',
      'הלם שלב I (מפוצה קל)',
      'משולש קושינג (עליית ICP)',
      'הלם נוירוגני',
    ],
    pearl: 'צניחת SBP מתחת ל-90–95 עם טכיקרדיה >120 ובלבול מעידה שהפיצוי קרס — הלם שלב III (30%–40% איבוד דם)!',
  },
  {
    id: 'sh_4',
    vitals: 'HR 76 (!) | BP 84/56 | RR 30 | SpO₂ 94% | AVPU: V (ישנוני)',
    skin: 'חיוור מאוד, קר ודביק, מילוי קפילרי 4.2 שנ׳',
    clue: '⚠️ M (SAMPLE): נוטל ביסופרולול (חוסם בטא) ליתר לחץ דם!',
    answer: 'מלכודת חוסם בטא — הלם שלב III ממוסך!',
    options: [
      'מלכודת חוסם בטא — הלם שלב III ממוסך!',
      'מצב יציב כי הדופק 76 תקין',
      'משולש קושינג (עליית ICP)',
      'הלם שלב I קל בלבד',
    ],
    pearl: 'מלכודת קלאסית ב-SAMPLE! חוסם הבטא מונע מהלב להאיץ ולכן הדופק 76 מטעה — ל"ד 84 ועור קר מאשרים הלם שלב III!',
  },
  {
    id: 'sh_5',
    vitals: 'HR 48 | BP 184/96 (PP=88!) | RR 9 (לא סדירה) | AVPU: P',
    skin: 'אישון ימין מורחב 6 מ"מ ואינו מגיב לאור (אניסוקוריה!)',
    clue: 'E (SAMPLE): נפילה מאופניים ללא קסדה עם מכה ברקה',
    answer: 'משולש קושינג — עליית ICP מסכנת חיים (TBI)',
    options: [
      'משולש קושינג — עליית ICP מסכנת חיים (TBI)',
      'הלם היפוולמי שלב IV',
      'הלם אנפילקטי',
      'הלם שלב II מפוצה',
    ],
    pearl: 'ל"ד סיסטולי גבוה + ברדיקרדיה + נשימה לא סדירה + אניסוקוריה = משולש קושינג וסכנת הרניאציה מוחית!',
  },
  {
    id: 'sh_6',
    vitals: 'HR 134 | BP 78/46 | RR 30 | SpO₂ 89% | AVPU: V',
    skin: 'פריחה אדומה (אורטיקריה), בצקת בשפתיים, צפצופים וסטרידור!',
    clue: 'A (SAMPLE): אלרגיה קשה לבוטנים — אכל עוגייה לפני 7 דק׳',
    answer: 'הלם אנפילקטי — אפיפן 0.3 מ"ג מיד!',
    options: [
      'הלם אנפילקטי — אפיפן 0.3 מ"ג מיד!',
      'הלם היפוולמי שלב III',
      'משולש קושינג (עליית ICP)',
      'הלם נוירוגני',
    ],
    pearl: 'מעורבות 2 מערכות (עור + נשימה/ל"ד) אחרי אלרגן = אנפילקסיס! אדרנלין (אפיפן) לשריר הירך החיצוני הוא קו ראשון.',
  },
  {
    id: 'sh_7',
    vitals: 'HR 50 | BP 82/50 | RR 18 | SpO₂ 97% | AVPU: A',
    skin: 'עור חם, יבש וורוד מתחת לגובה החזה; חוסר תחושה ברגליים!',
    clue: 'E (SAMPLE): קפיצת ראש למים רדודים — חשד לפגיעת עמ"ש צווארי',
    answer: 'הלם נוירוגני (אובדן טונוס סימפתטי)',
    options: [
      'הלם נוירוגני (אובדן טונוס סימפתטי)',
      'הלם היפוולמי שלב III',
      'הלם אנפילקטי',
      'הלם שלב I (מפוצה קל)',
    ],
    pearl: 'ההבדל הקריטי: בהלם נוירוגני הטונוס הסימפתטי נקטע ← ל"ד נמוך + ברדיקרדיה + עור חם ויבש!',
  },
  {
    id: 'sh_8',
    vitals: 'HR 158 | BP 62/38 | RR 38 | SpO₂ 87% | AVPU: U (מחוסר הכרה)',
    skin: 'אפרפר-כחלחל, קר מאוד ודביק, דופק רדיאלי לא נמוש!',
    clue: 'E (SAMPLE): איבוד דם מסיבי >42% מנפח הדם',
    answer: 'הלם שלב IV (קריסה המודינמית קטלנית)',
    options: [
      'הלם שלב IV (קריסה המודינמית קטלנית)',
      'הלם שלב II מפוצה',
      'משולש קושינג (עליית ICP)',
      'הלם נוירוגני',
    ],
    pearl: 'איבוד >40% מנפח הדם, היעדר דופק רדיאלי ואובדן הכרה = הלם שלב IV על סף דום לב!',
  },
];

// =========================================================================
// LIVE ECG CANVAS FOR MICRO-DRILL 1
// =========================================================================
function EcgBlitzCanvas({ rhythm, hr, shockClass }) {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const buf = new Array(260).fill(0);
    let phase = 0;
    let rafId = 0;
    let lastTs = 0;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const r = canvas.getBoundingClientRect();
      canvas.width = Math.max(260, Math.floor(r.width * dpr));
      canvas.height = Math.max(88, Math.floor(r.height * dpr));
    };
    resize();

    const color =
      rhythm === 'vf' || rhythm === 'pvt' || rhythm === 'asystole'
        ? '#ef4444'
        : rhythm === 'stemi' || rhythm === 'av_block'
        ? '#f59e0b'
        : '#10b981';

    const tick = (ts) => {
      rafId = requestAnimationFrame(tick);
      if (!lastTs) lastTs = ts;
      const dt = Math.min(0.05, (ts - lastTs) / 1000);
      lastTs = ts;

      const rateHz =
        rhythm === 'vf' || rhythm === 'pvt'
          ? 1.8
          : rhythm === 'asystole'
          ? 0.8
          : Math.max(0.55, (hr || 75) / 60);
      phase += rateHz * dt;

      buf.push(computeEcgRhythmSample(phase, rhythm, shockClass || 0));
      if (buf.length > 260) buf.shift();

      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      // ECG paper subtle grid
      ctx.strokeStyle = 'rgba(16, 185, 129, 0.12)';
      ctx.lineWidth = 1;
      for (let x = 0; x < w; x += 22) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, h);
        ctx.stroke();
      }
      for (let y = 0; y < h; y += 22) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }

      ctx.strokeStyle = color;
      ctx.lineWidth = 2.4;
      ctx.shadowColor = color;
      ctx.shadowBlur = 6;
      ctx.beginPath();
      for (let i = 0; i < buf.length; i++) {
        const x = (i / (buf.length - 1)) * w;
        const y = h * 0.62 - buf[i] * (h * 0.42);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
      ctx.shadowBlur = 0;
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [rhythm, hr, shockClass]);

  return (
    <canvas
      ref={canvasRef}
      style={{
        width: '100%',
        height: 98,
        display: 'block',
        background: '#030812',
        borderRadius: 10,
        border: '1px solid rgba(16, 185, 129, 0.32)',
      }}
      aria-label="רצועת אקג מונפשת לזיהוי"
    />
  );
}

// =========================================================================
// MAIN LEARNING HUB TAB COMPONENT (5 RICH SUB-TABS)
// =========================================================================
export default function LearningHubTab({
  initialSubTab = 'tracks',
  onLaunchTrauma,
  onLaunchEmergency,
  onLaunchMci,
  onLaunchAtlasQuiz,
}) {
  const [learningState, setLearningState] = useState(() => getLearningState());
  const [subTab, setSubTab] = useState(initialSubTab);

  useEffect(() => {
    return subscribeLearningState((next) => setLearningState({ ...next }));
  }, []);

  useEffect(() => {
    if (initialSubTab) setSubTab(initialSubTab);
  }, [initialSubTab]);

  // =========================================================================
  // SUB-TAB 2: FSRS FLASHCARDS STATE
  // =========================================================================
  const allFlashcards = useMemo(() => generateCanonicalFlashcards(), []);
  const [fsrsSystemFilter, setFsrsSystemFilter] = useState('all');
  const [fsrsCatFilter, setFsrsCatFilter] = useState('all');
  const [fsrsSearch, setFsrsSearch] = useState('');
  const [fsrsDueOnly, setFsrsDueOnly] = useState(true);
  const [fsrsFlipped, setFsrsFlipped] = useState(false);
  const [fsrsCardCursor, setFsrsCardCursor] = useState(0);

  const nowMs = Date.now();

  const filteredFlashcards = useMemo(() => {
    const q = fsrsSearch.trim().toLowerCase();
    return allFlashcards.filter((c) => {
      if (fsrsSystemFilter !== 'all' && c.organSystemId !== fsrsSystemFilter) return false;
      if (fsrsCatFilter === 'protocol' && !c.id.startsWith('proto_')) return false;
      if (fsrsCatFilter === 'anatomy' && c.category !== 'אנטומיה ופיזיולוגיה') return false;
      if (fsrsCatFilter === 'firstaid' && c.category !== 'רלוונטיות לעזרה ראשונה') return false;
      if (q && !c.front.toLowerCase().includes(q) && !c.back.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [allFlashcards, fsrsSystemFilter, fsrsCatFilter, fsrsSearch]);

  const fsrsMetrics = useMemo(() => {
    let dueCount = 0;
    let learnedCount = 0;
    let retentionSum = 0;
    let reviewedCount = 0;

    for (const card of filteredFlashcards) {
      const st = learningState.fsrsCards[card.id];
      if (!st || st.dueMs <= nowMs) dueCount += 1;
      if (st && st.reps > 0) {
        learnedCount += 1;
        reviewedCount += 1;
        retentionSum += computeFsrsRetrievability(st, nowMs);
      }
    }
    const avgRetentionPct =
      reviewedCount > 0 ? Math.round((retentionSum / reviewedCount) * 100) : 100;
    return { dueCount, learnedCount, avgRetentionPct };
  }, [filteredFlashcards, learningState.fsrsCards, nowMs]);

  const dueCardsInFilter = useMemo(
    () =>
      filteredFlashcards.filter((c) => {
        const st = learningState.fsrsCards[c.id];
        return !st || st.dueMs <= nowMs;
      }),
    [filteredFlashcards, learningState.fsrsCards, nowMs]
  );

  const fsrsQueue = fsrsDueOnly && dueCardsInFilter.length > 0 ? dueCardsInFilter : filteredFlashcards;

  const currentFsrsCard = fsrsQueue[fsrsCardCursor % Math.max(1, fsrsQueue.length)] || null;
  const currentFsrsCardState = currentFsrsCard
    ? learningState.fsrsCards[currentFsrsCard.id] || createFsrsCardState(currentFsrsCard.id)
    : null;

  const handleRateFsrs = (rating) => {
    if (!currentFsrsCard) return;
    const isUsingDueQueue = fsrsDueOnly && dueCardsInFilter.length > 0;
    reviewFsrsCard(currentFsrsCard.id, rating);
    setFsrsFlipped(false);
    if (!isUsingDueQueue) {
      setFsrsCardCursor((c) => (c + 1) % Math.max(1, fsrsQueue.length));
    } else if (dueCardsInFilter.length <= 1) {
      setFsrsCardCursor(0);
    }
  };

  // Keyboard shortcuts for FSRS Studio (Space to flip, 1-4 to rate)
  useEffect(() => {
    if (subTab !== 'fsrs') return;
    const onKeyDown = (e) => {
      const tag = document.activeElement?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.code === 'Space' && currentFsrsCard) {
        e.preventDefault();
        setFsrsFlipped((f) => !f);
      } else if (fsrsFlipped && ['1', '2', '3', '4'].includes(e.key)) {
        e.preventDefault();
        handleRateFsrs(Number(e.key));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  // =========================================================================
  // SUB-TAB 3: 60-SECOND MICRO-DRILLS STATE
  // =========================================================================
  const [activeDrill, setActiveDrill] = useState('ecg'); // 'ecg' | 'cat' | 'shock' | 'anatomy'
  const [drillRunning, setDrillRunning] = useState(false);
  const [drillFinished, setDrillFinished] = useState(false);
  const [drillTimeLeft, setDrillTimeLeft] = useState(60);
  const [drillIdx, setDrillIdx] = useState(0);
  const [drillCorrect, setDrillCorrect] = useState(0);
  const [drillAttempts, setDrillAttempts] = useState(0);
  const [drillStreak, setDrillStreak] = useState(0);
  const [drillFeedback, setDrillFeedback] = useState(null); // { ok, text }
  const [drillErrors, setDrillErrors] = useState([]);
  const drillLoggedRef = useRef(false);

  // ECG 2-step state (Step A: Shockable? Step B: Identify rhythm)
  const [ecgShockPick, setEcgShockPick] = useState(null);

  // Anatomy 3-round rapid recall state (round 1: Name -> round 2: System/Location -> round 3: Clinical Pearl)
  const [anatRound, setAnatRound] = useState(1); // 1 | 2 | 3
  const [anatSeed, setAnatSeed] = useState(0);

  const anatomyPool = useMemo(
    () =>
      CANONICAL_STRUCTURES.filter(
        (s) => s.summarySimple && (s.clinicalPearl || s.traumaRelevance) && s.regionHe
      ),
    []
  );

  const currentAnatomyTarget = anatomyPool[(drillIdx + anatSeed) % Math.max(1, anatomyPool.length)];

  const anatomyRoundOptions = useMemo(() => {
    if (!currentAnatomyTarget) return [];
    const pool = anatomyPool.filter((s) => s.id !== currentAnatomyTarget.id);
    const step = Math.max(1, Math.floor(pool.length / 7));
    const distractors = [
      pool[(drillIdx * 3 + 1) % pool.length],
      pool[(drillIdx * 3 + step + 2) % pool.length],
      pool[(drillIdx * 3 + step * 2 + 3) % pool.length],
    ].filter(Boolean);

    const buildLabel = (s) => {
      if (anatRound === 1) return s.nameHe;
      if (anatRound === 2) {
        const sys = ORGAN_SYSTEMS_MAP[s.organSystemId]?.nameHe || s.organSystemId;
        return `${sys} • ${s.regionHe}`;
      }
      return s.clinicalPearl || s.traumaRelevance;
    };

    const items = [currentAnatomyTarget, ...distractors].map((s) => ({
      id: s.id,
      label: buildLabel(s),
      isCorrect: s.id === currentAnatomyTarget.id,
    }));

    // Deduplicate labels (important in round 2 if two share system+region)
    const unique = [];
    const seen = new Set();
    for (const it of items) {
      if (!seen.has(it.label)) {
        seen.add(it.label);
        unique.push(it);
      }
    }
    const rot = (drillIdx + anatRound) % Math.max(1, unique.length);
    return [...unique.slice(rot), ...unique.slice(0, rot)];
  }, [anatomyPool, currentAnatomyTarget, drillIdx, anatRound]);

  // Countdown Timer for Micro-Drills
  useEffect(() => {
    if (!drillRunning) return;
    const id = setInterval(() => {
      setDrillTimeLeft((prev) => {
        if (prev <= 1) {
          setDrillRunning(false);
          setDrillFinished(true);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [drillRunning]);

  // Record finished drill attempt ONCE to LearningStore
  useEffect(() => {
    if (!drillFinished || drillLoggedRef.current) return;
    drillLoggedRef.current = true;
    const accuracy = drillAttempts > 0 ? Math.round((drillCorrect / drillAttempts) * 100) : 0;
    const drillMeta = {
      ecg: { id: 'drill_ecg_blitz', title: 'תרגיל בזק 60 שנ׳: אק"ג וקצבים', sys: 'cardiovascular' },
      cat: { id: 'drill_cat_decision', title: 'תרגיל בזק 60 שנ׳: CAT כן או לא?', sys: 'cardiovascular' },
      shock: { id: 'drill_shock_vitals', title: 'תרגיל בזק 60 שנ׳: זיהוי דרגת הלם', sys: 'cardiovascular' },
      anatomy: { id: 'drill_anatomy_3round', title: 'תרגיל בזק 60 שנ׳: שליפת אנטומיה (3 סבבים)', sys: 'nervous' },
    }[activeDrill];

    recordSessionAttempt({
      type: 'micro_drill',
      scenarioId: drillMeta.id,
      title: drillMeta.title,
      score: accuracy,
      durationSec: 60 - drillTimeLeft,
      errors: Array.from(new Set(drillErrors)),
      systemId: drillMeta.sys,
    });
  }, [drillFinished, activeDrill, drillAttempts, drillCorrect, drillErrors, drillTimeLeft]);

  const startMicroDrill = (drillKey = activeDrill) => {
    setActiveDrill(drillKey);
    setDrillRunning(true);
    setDrillFinished(false);
    setDrillTimeLeft(60);
    setDrillIdx(0);
    setDrillCorrect(0);
    setDrillAttempts(0);
    setDrillStreak(0);
    setDrillFeedback(null);
    setDrillErrors([]);
    setEcgShockPick(null);
    setAnatRound(1);
    setAnatSeed((s) => (s + 5) % Math.max(1, anatomyPool.length));
    drillLoggedRef.current = false;
  };

  const stopDrillEarly = () => {
    setDrillRunning(false);
    setDrillFinished(true);
  };

  // Current ECG item & 4 rhythm choices
  const currentEcg = ECG_BLITZ_ITEMS[drillIdx % ECG_BLITZ_ITEMS.length];
  const ecgRhythmOptions = useMemo(() => {
    const others = ECG_BLITZ_ITEMS.filter((it) => it.id !== currentEcg.id);
    const picked = [
      currentEcg,
      others[drillIdx % others.length],
      others[(drillIdx + 3) % others.length],
      others[(drillIdx + 5) % others.length],
    ];
    const shift = (drillIdx + 1) % picked.length;
    return [...picked.slice(shift), ...picked.slice(0, shift)];
  }, [currentEcg, drillIdx]);

  const handleEcgAnswer = (pickedRhythmId) => {
    if (!drillRunning || ecgShockPick === null) return;
    const shockOk = ecgShockPick === currentEcg.shockable;
    const nameOk = pickedRhythmId === currentEcg.id;
    const fullOk = shockOk && nameOk;

    setDrillAttempts((a) => a + 1);
    if (fullOk) {
      setDrillCorrect((c) => c + 1);
      setDrillStreak((s) => s + 1);
      setDrillFeedback({ ok: true, text: `✅ מדויק! ${currentEcg.nameHe} — ${currentEcg.pearl}` });
    } else {
      setDrillStreak(0);
      if (ecgShockPick && !currentEcg.shockable) {
        setDrillErrors((prev) => [...prev, 'shock_non_shockable']);
      }
      setDrillFeedback({
        ok: false,
        text: `❌ התשובה הנכונה: ${currentEcg.shockable ? 'בר-שוק ⚡' : 'לא בר-שוק 🛑'} • ${currentEcg.nameHe}. ${currentEcg.pearl}`,
      });
    }
    setEcgShockPick(null);
    setDrillIdx((i) => i + 1);
  };

  const currentCat = CAT_VIGNETTES[drillIdx % CAT_VIGNETTES.length];
  const handleCatAnswer = (ansYes) => {
    if (!drillRunning) return;
    const ok = ansYes === currentCat.answerYes;
    setDrillAttempts((a) => a + 1);
    if (ok) {
      setDrillCorrect((c) => c + 1);
      setDrillStreak((s) => s + 1);
      setDrillFeedback({ ok: true, text: `✅ נכון! ${currentCat.reason}` });
    } else {
      setDrillStreak(0);
      if (currentCat.errorKey) setDrillErrors((prev) => [...prev, currentCat.errorKey]);
      setDrillFeedback({ ok: false, text: `❌ שגוי! ${currentCat.reason}` });
    }
    setDrillIdx((i) => i + 1);
  };

  const currentShock = SHOCK_VIGNETTES[drillIdx % SHOCK_VIGNETTES.length];
  const handleShockAnswer = (opt) => {
    if (!drillRunning) return;
    const ok = opt === currentShock.answer;
    setDrillAttempts((a) => a + 1);
    if (ok) {
      setDrillCorrect((c) => c + 1);
      setDrillStreak((s) => s + 1);
      setDrillFeedback({ ok: true, text: `✅ זיהוי מצוין! ${currentShock.pearl}` });
    } else {
      setDrillStreak(0);
      setDrillFeedback({
        ok: false,
        text: `❌ התשובה הנכונה: ${currentShock.answer}. ${currentShock.pearl}`,
      });
    }
    setDrillIdx((i) => i + 1);
  };

  const handleAnatomyAnswer = (isCorrect) => {
    if (!drillRunning || !currentAnatomyTarget) return;
    setDrillAttempts((a) => a + 1);
    recordSystemQuizAnswer(currentAnatomyTarget.organSystemId, isCorrect);
    if (isCorrect) {
      setDrillCorrect((c) => c + 1);
      setDrillStreak((s) => s + 1);
      setDrillFeedback({
        ok: true,
        text:
          anatRound === 1
            ? `✅ נכון! ${currentAnatomyTarget.nameHe} — כעת סבב 2: מיקום ומערכת גוף!`
            : anatRound === 2
            ? `✅ מדויק! כעת סבב 3: פנינה קלינית לעזרה ראשונה!`
            : `🏆 הושלמו 3/3 סבבים עבור ${currentAnatomyTarget.nameHe}! עוברים לאיבר הבא.`,
      });
    } else {
      setDrillStreak(0);
      setDrillFeedback({
        ok: false,
        text: `❌ עבור ${currentAnatomyTarget.nameHe}: ${
          anatRound === 1
            ? currentAnatomyTarget.nameHe
            : anatRound === 2
            ? `${ORGAN_SYSTEMS_MAP[currentAnatomyTarget.organSystemId]?.nameHe || ''} • ${currentAnatomyTarget.regionHe}`
            : currentAnatomyTarget.clinicalPearl || currentAnatomyTarget.traumaRelevance
        }`,
      });
    }

    if (anatRound < 3) {
      setAnatRound((r) => r + 1);
    } else {
      setAnatRound(1);
      setDrillIdx((i) => i + 1);
    }
  };

  // =========================================================================
  // SUB-TAB 4 & 5: ANALYTICS + INSTRUCTOR STUDIO STATE
  // =========================================================================
  const [confirmReset, setConfirmReset] = useState(false);
  const [authorModalOpen, setAuthorModalOpen] = useState(false);
  const [editingScenario, setEditingScenario] = useState(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const [studioNotice, setStudioNotice] = useState('');
  const studioImportRef = useRef(null);

  // Compute Overall Readiness % for Sub-Tab 1
  const activeTrack =
    CURRICULUM_TRACKS.find((t) => t.id === learningState.trackId) || CURRICULUM_TRACKS[1];

  const readinessStats = useMemo(() => {
    const allBuiltIn = Object.values(SCENARIOS);
    const passedBuiltIn = allBuiltIn.filter(
      (sc) => learningState.completedScenarios[sc.id]?.passed
    ).length;

    const sabcdeEntries = Object.values(learningState.sabcdeMastery || {});
    const sabcdeTotal = sabcdeEntries.reduce((acc, s) => acc + (s.total || 0), 0);
    const sabcdePassed = sabcdeEntries.reduce((acc, s) => acc + (s.passed || 0), 0);
    const sabcdePct = sabcdeTotal > 0 ? (sabcdePassed / sabcdeTotal) * 100 : 0;

    const scenarioPct = (passedBuiltIn / Math.max(1, allBuiltIn.length)) * 100;
    const fsrsReviewed = Object.values(learningState.fsrsCards || {}).filter((c) => c.reps > 0).length;
    const fsrsPct = Math.min(100, (fsrsReviewed / 30) * 100);

    const readinessPct = Math.round(scenarioPct * 0.5 + sabcdePct * 0.3 + fsrsPct * 0.2);

    // Pick next recommended unpassed scenario matching or up to current track level
    const trackScenarios = allBuiltIn.filter((sc) => (sc.curriculumLevel || 2) <= activeTrack.level);
    const nextTrauma =
      trackScenarios.find((sc) => !learningState.completedScenarios[sc.id]?.passed) ||
      allBuiltIn.find((sc) => !learningState.completedScenarios[sc.id]?.passed) ||
      SCENARIOS.arterial_forearm;

    return {
      readinessPct,
      passedBuiltIn,
      totalBuiltIn: allBuiltIn.length,
      fsrsReviewed,
      nextTrauma,
    };
  }, [learningState, activeTrack.level]);

  const sortedErrors = useMemo(() => {
    return Object.entries(learningState.errorCounts || {})
      .filter(([, count]) => count > 0)
      .sort((a, b) => b[1] - a[1]);
  }, [learningState.errorCounts]);

  const handleRemediationForError = (errKey) => {
    if (errKey === 'cat_forbidden_zone' || errKey === 'cat_wrong_placement') {
      setSubTab('drills');
      startMicroDrill('cat');
    } else if (errKey === 'shock_non_shockable') {
      setSubTab('drills');
      startMicroDrill('ecg');
    } else if (errKey === 'wrong_triage') {
      onLaunchMci?.();
    } else if (errKey === 'removed_impaled') {
      onLaunchTrauma?.('impaled_chest_object');
    } else {
      onLaunchTrauma?.('arterial_forearm');
    }
  };

  const handleQuickStudioImport = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result || ''));
        if (!parsed.id) parsed.id = `custom_${Date.now().toString(36)}`;
        saveCustomScenario(parsed);
        setStudioNotice(`התרחיש "${parsed.title || parsed.id}" יובא ונשמר בספריית המדריך!`);
      } catch (err) {
        setStudioNotice(`שגיאה בייבוא JSON: ${err.message}`);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <section
      className="learning-hub-shell"
      aria-label="מרכז למידה, מסלולי הכשרה, כרטיסיות FSRS וסטודיו מדריכים"
      style={{
        maxWidth: 1520,
        margin: '0 auto',
        padding: '14px 16px 28px',
        display: 'flex',
        flexDirection: 'column',
        gap: 14,
      }}
    >
      <style>{`
        .lh-subtabs {
          display: flex;
          gap: 7px;
          flex-wrap: wrap;
          background: rgba(11, 18, 34, 0.92);
          border: 1px solid rgba(148, 163, 184, 0.22);
          border-radius: 12px;
          padding: 6px;
        }
        .lh-subtab {
          border: 1px solid transparent;
          background: transparent;
          color: #cbd5e1;
          padding: 8px 14px;
          border-radius: 9px;
          font-size: 0.82rem;
          font-weight: 800;
          cursor: pointer;
          font-family: inherit;
          display: inline-flex;
          align-items: center;
          gap: 7px;
          transition: all 0.18s;
        }
        .lh-subtab:hover { background: rgba(30, 41, 59, 0.72); color: #fff; }
        .lh-subtab.active {
          background: linear-gradient(135deg, #0284c7, #0369a1);
          color: #fff;
          box-shadow: 0 4px 14px rgba(2, 132, 199, 0.35);
        }
        .lh-card {
          background: var(--bg-panel, #10192d);
          border: 1px solid var(--border, rgba(148, 163, 184, 0.18));
          border-radius: 13px;
          padding: 15px;
          box-shadow: var(--shadow, 0 10px 28px rgba(0,0,0,0.38));
        }
        .lh-grid-4 { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 11px; }
        .lh-grid-3 { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 11px; }
        .lh-grid-2 { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
        @media (max-width: 1100px) {
          .lh-grid-4 { grid-template-columns: repeat(2, minmax(0, 1fr)); }
          .lh-grid-3 { grid-template-columns: repeat(2, minmax(0, 1fr)); }
        }
        @media (max-width: 720px) {
          .lh-grid-4, .lh-grid-3, .lh-grid-2 { grid-template-columns: 1fr; }
        }
        .fsrs-flip-card {
          min-height: 245px;
          border-radius: 14px;
          border: 1px solid rgba(56, 189, 248, 0.35);
          background: linear-gradient(160deg, #13203b 0%, #0b1325 100%);
          padding: 22px;
          display: flex;
          flex-direction: column;
          justify-content: space-between;
          gap: 14px;
          cursor: pointer;
          transition: transform 0.2s, border-color 0.2s;
        }
        .fsrs-flip-card:hover { border-color: #38bdf8; transform: translateY(-2px); }
        .fsrs-flip-card.flipped {
          border-color: rgba(16, 185, 129, 0.55);
          background: linear-gradient(160deg, #0d252b 0%, #0a1524 100%);
        }
      `}</style>

      {/* SUB-TAB NAVIGATION BAR */}
      <div className="lh-subtabs" role="tablist" aria-label="לשוניות מרכז הלמידה">
        {[
          { id: 'tracks', label: '1. מסלולי הכשרה (1–4)', icon: GraduationCap },
          { id: 'fsrs', label: `2. כרטיסיות חכמות FSRS (${allFlashcards.length})`, icon: Layers },
          { id: 'drills', label: '3. תרגילי בזק 60 שניות (4)', icon: Zap },
          { id: 'analytics', label: '4. אנליטיקה ומפת חום', icon: BarChart3 },
          {
            id: 'studio',
            label: `5. סטודיו מדריכים (${learningState.customScenarios.length})`,
            icon: Wrench,
          },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = subTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              className={`lh-subtab ${active ? 'active' : ''}`}
              onClick={() => setSubTab(tab.id)}
            >
              <Icon size={15} aria-hidden="true" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* ===================================================================
          SUB-TAB 1: CURRICULUM TRACKS (1-4) & OSCE EXAM MODE
          =================================================================== */}
      {subTab === 'tracks' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {/* Hero KPI Strip + Global OSCE Exam Mode Toggle */}
          <div className="lh-grid-4">
            <div className="lh-card" style={{ borderRight: '4px solid #38bdf8' }}>
              <div style={{ fontSize: '0.75rem', color: '#94a3b8', fontWeight: 700 }}>
                מוכנות כוללת למבחן (Readiness)
              </div>
              <div style={{ fontSize: '1.85rem', fontWeight: 900, color: '#38bdf8', margin: '4px 0' }}>
                {readinessStats.readinessPct}%
              </div>
              <div className="loss-bar-bg">
                <div
                  style={{
                    height: '100%',
                    width: `${readinessStats.readinessPct}%`,
                    background: 'linear-gradient(90deg, #0284c7, #10b981)',
                  }}
                />
              </div>
            </div>

            <div className="lh-card" style={{ borderRight: '4px solid #10b981' }}>
              <div style={{ fontSize: '0.75rem', color: '#94a3b8', fontWeight: 700 }}>
                תרחישים שהושלמו בהצלחה
              </div>
              <div style={{ fontSize: '1.85rem', fontWeight: 900, color: '#6ee7b7', margin: '4px 0' }}>
                {readinessStats.passedBuiltIn} / {readinessStats.totalBuiltIn}
              </div>
              <div style={{ fontSize: '0.73rem', color: '#94a3b8' }}>
                סה&quot;כ ניסיונות מתועדים: {learningState.history.length}
              </div>
            </div>

            <div className="lh-card" style={{ borderRight: '4px solid #f59e0b' }}>
              <div style={{ fontSize: '0.75rem', color: '#94a3b8', fontWeight: 700 }}>
                רצף למידה יומי (Streak)
              </div>
              <div
                style={{
                  fontSize: '1.85rem',
                  fontWeight: 900,
                  color: '#fbbf24',
                  margin: '4px 0',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 6,
                }}
              >
                <Flame size={24} aria-hidden="true" />
                <span>{learningState.streakDays || 1} ימים</span>
              </div>
              <div style={{ fontSize: '0.73rem', color: '#94a3b8' }}>
                כרטיסיות FSRS שנלמדו: {readinessStats.fsrsReviewed}
              </div>
            </div>

            {/* Global OSCE Exam Mode Toggle */}
            <div
              className="lh-card"
              style={{
                borderRight: `4px solid ${learningState.osceExamMode ? '#ef4444' : '#64748b'}`,
                background: learningState.osceExamMode
                  ? 'linear-gradient(145deg, rgba(127, 29, 29, 0.35), rgba(16, 25, 45, 0.96))'
                  : undefined,
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                gap: 8,
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                <strong style={{ fontSize: '0.84rem', color: learningState.osceExamMode ? '#fecaca' : '#f8fafc' }}>
                  🎓 מצב מבחן OSCE מחמיר
                </strong>
                <button
                  type="button"
                  aria-pressed={Boolean(learningState.osceExamMode)}
                  className="primary-btn"
                  onClick={() => setOsceExamMode(!learningState.osceExamMode)}
                  style={{
                    padding: '5px 12px',
                    fontSize: '0.75rem',
                    background: learningState.osceExamMode
                      ? 'linear-gradient(135deg, #dc2626, #991b1b)'
                      : 'linear-gradient(135deg, #334155, #1e293b)',
                  }}
                >
                  {learningState.osceExamMode ? 'פעיל ●' : 'כבוי ○'}
                </button>
              </div>
              <div style={{ fontSize: '0.72rem', color: '#cbd5e1', lineHeight: 1.4 }}>
                מסתיר רמזים מהבהבים וספוילרים (כמו אזהרת הסרת גזה), ומדרג דיווח MIST ל-101 באופן עיוור!
              </div>
            </div>
          </div>

          {/* 4 Curriculum Track Selector Cards */}
          <div className="lh-card">
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginBottom: 11,
                flexWrap: 'wrap',
                gap: 8,
              }}
            >
              <strong style={{ fontSize: '0.96rem', color: '#f8fafc' }}>
                🎯 בחר מסלול הכשרה מדורג (ממד&quot;א בסיסי ועד ALS)
              </strong>
              <span className="panel-badge">
                מסלול פעיל: {activeTrack.shortHe} • סף מעבר {activeTrack.passThreshold}%
              </span>
            </div>

            <div className="lh-grid-4">
              {CURRICULUM_TRACKS.map((track) => {
                const isSelected = learningState.trackId === track.id;
                return (
                  <button
                    key={track.id}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => setCurriculumTrack(track.id)}
                    style={{
                      textAlign: 'right',
                      padding: 13,
                      borderRadius: 11,
                      cursor: 'pointer',
                      fontFamily: 'inherit',
                      background: isSelected
                        ? 'rgba(15, 23, 42, 0.96)'
                        : 'rgba(15, 23, 42, 0.55)',
                      border: isSelected
                        ? `2px solid ${track.color}`
                        : '1px solid rgba(148, 163, 184, 0.2)',
                      boxShadow: isSelected ? `0 0 18px ${track.color}33` : 'none',
                      color: '#f1f5f9',
                      display: 'flex',
                      flexDirection: 'column',
                      justifyContent: 'space-between',
                      gap: 8,
                      transition: 'all 0.18s',
                    }}
                  >
                    <div>
                      <div
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          marginBottom: 6,
                        }}
                      >
                        <span
                          style={{
                            fontSize: '0.7rem',
                            fontWeight: 800,
                            padding: '2px 8px',
                            borderRadius: 99,
                            background: `${track.color}25`,
                            color: track.color,
                            border: `1px solid ${track.color}66`,
                          }}
                        >
                          רמה {track.level}
                        </span>
                        {isSelected && (
                          <span style={{ fontSize: '0.72rem', fontWeight: 800, color: '#6ee7b7' }}>
                            ✓ פעיל
                          </span>
                        )}
                      </div>
                      <div style={{ fontWeight: 800, fontSize: '0.88rem', marginBottom: 5 }}>
                        {track.nameHe}
                      </div>
                      <p style={{ fontSize: '0.74rem', color: '#cbd5e1', lineHeight: 1.45 }}>
                        {track.description}
                      </p>
                    </div>
                    <div
                      style={{
                        borderTop: '1px solid rgba(148,163,184,0.16)',
                        paddingTop: 6,
                        fontSize: '0.71rem',
                        color: '#94a3b8',
                        display: 'flex',
                        justifyContent: 'space-between',
                      }}
                    >
                      <span>סף מעבר OSCE: {track.passThreshold}%</span>
                      <span>
                        ציוד: {track.unlockedTools === 'all' ? 'מלא' : `${track.unlockedTools.length} פריטים`}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Direct Launch Recommended Next Scenarios */}
          <div className="lh-card">
            <strong style={{ fontSize: '0.94rem', color: '#7dd3fc', display: 'block', marginBottom: 10 }}>
              🚀 שיגור ישיר לתרגול המומלץ הבא ({activeTrack.shortHe})
            </strong>
            <div className="lh-grid-4">
              <div
                style={{
                  background: 'rgba(15, 23, 42, 0.8)',
                  border: '1px solid rgba(239, 68, 68, 0.4)',
                  borderRadius: 11,
                  padding: 12,
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  gap: 9,
                }}
              >
                <div>
                  <div style={{ fontSize: '0.72rem', color: '#fca5a5', fontWeight: 800 }}>
                    🩸 טראומה ודימומים (מומלץ הבא)
                  </div>
                  <div style={{ fontWeight: 800, fontSize: '0.88rem', marginTop: 4 }}>
                    {readinessStats.nextTrauma.title}
                  </div>
                  <div style={{ fontSize: '0.74rem', color: '#94a3b8', marginTop: 4 }}>
                    {readinessStats.nextTrauma.bleedSummary}
                  </div>
                </div>
                <button
                  type="button"
                  className="primary-btn"
                  style={{ background: 'linear-gradient(135deg,#dc2626,#991b1b)', justifyContent: 'center' }}
                  onClick={() => onLaunchTrauma?.(readinessStats.nextTrauma.id)}
                >
                  <Play size={14} aria-hidden="true" /> הפעל תרחיש טראומה
                </button>
              </div>

              <div
                style={{
                  background: 'rgba(15, 23, 42, 0.8)',
                  border: '1px solid rgba(225, 29, 72, 0.4)',
                  borderRadius: 11,
                  padding: 12,
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  gap: 9,
                }}
              >
                <div>
                  <div style={{ fontSize: '0.72rem', color: '#fda4af', fontWeight: 800 }}>
                    ⚡ החייאה A-B-C, AED וחירום
                  </div>
                  <div style={{ fontWeight: 800, fontSize: '0.88rem', marginTop: 4 }}>
                    דום לב VF + חנק AHA 2025 + אנפילקסיס
                  </div>
                  <div style={{ fontSize: '0.74rem', color: '#94a3b8', marginTop: 4 }}>
                    תרגל עיסויי חזה, שוק AED מבוקר, אפיפן לירך, נלוקסון ופרוטוקול חנק.
                  </div>
                </div>
                <button
                  type="button"
                  className="primary-btn"
                  style={{ background: 'linear-gradient(135deg,#e11d48,#be123c)', justifyContent: 'center' }}
                  onClick={() => onLaunchEmergency?.('cpr_vf')}
                >
                  <HeartPulse size={14} aria-hidden="true" /> כניסה לטאב חירום A-B-C
                </button>
              </div>

              <div
                style={{
                  background: 'rgba(15, 23, 42, 0.8)',
                  border: '1px solid rgba(245, 158, 11, 0.4)',
                  borderRadius: 11,
                  padding: 12,
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  gap: 9,
                }}
              >
                <div>
                  <div style={{ fontSize: '0.72rem', color: '#fcd34d', fontWeight: 800 }}>
                    🚨 אר&quot;ן — מיון START / JumpSTART
                  </div>
                  <div style={{ fontWeight: 800, fontSize: '0.88rem', marginTop: 4 }}>
                    סימולטור אירוע רב-נפגעים (8 פצועים)
                  </div>
                  <div style={{ fontSize: '0.74rem', color: '#94a3b8', marginTop: 4 }}>
                    סווג מהר לירוק/צהוב/אדום/שחור לפי RPM ומנע Over/Under-Triage!
                  </div>
                </div>
                <button
                  type="button"
                  className="primary-btn"
                  style={{ background: 'linear-gradient(135deg,#d97706,#b45309)', justifyContent: 'center' }}
                  onClick={() => onLaunchMci?.()}
                >
                  <Siren size={14} aria-hidden="true" /> הפעל מיון אר&quot;ן
                </button>
              </div>

              <div
                style={{
                  background: 'rgba(15, 23, 42, 0.8)',
                  border: '1px solid rgba(6, 182, 212, 0.4)',
                  borderRadius: 11,
                  padding: 12,
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  gap: 9,
                }}
              >
                <div>
                  <div style={{ fontSize: '0.72rem', color: '#67e8f9', fontWeight: 800 }}>
                    🧭 אטלס 3D (112 איברים) + CT/MRI
                  </div>
                  <div style={{ fontWeight: 800, fontSize: '0.88rem', marginTop: 4 }}>
                    מבחן Pin &amp; Identify תלת-ממדי
                  </div>
                  <div style={{ fontSize: '0.74rem', color: '#94a3b8', marginTop: 4 }}>
                    אתר וזהה איברים ישירות על מודל ה-3D וחתכי CT/MRI לכל 12 מערכות הגוף!
                  </div>
                </div>
                <button
                  type="button"
                  className="primary-btn"
                  style={{ background: 'linear-gradient(135deg,#0891b2,#0e7490)', justifyContent: 'center' }}
                  onClick={() => onLaunchAtlasQuiz?.()}
                >
                  <Box size={14} aria-hidden="true" /> הפעל חידון אטלס 3D
                </button>
              </div>
            </div>

            {/* All 12 Trauma Scenarios Progress Matrix */}
            <div style={{ marginTop: 14 }}>
              <div style={{ fontSize: '0.78rem', fontWeight: 700, color: '#94a3b8', marginBottom: 8 }}>
                מפת 12 תרחישי הטראומה (לחץ להפעלה מיידית):
              </div>
              <div className="lh-grid-3">
                {Object.values(SCENARIOS).map((sc) => {
                  const rec = learningState.completedScenarios[sc.id];
                  return (
                    <button
                      key={sc.id}
                      type="button"
                      onClick={() => onLaunchTrauma?.(sc.id)}
                      style={{
                        textAlign: 'right',
                        background: rec?.passed
                          ? 'rgba(6, 78, 59, 0.24)'
                          : 'rgba(15, 23, 42, 0.72)',
                        border: rec?.passed
                          ? '1px solid rgba(16, 185, 129, 0.45)'
                          : '1px solid rgba(148, 163, 184, 0.2)',
                        borderRadius: 9,
                        padding: '8px 10px',
                        color: '#e2e8f0',
                        cursor: 'pointer',
                        fontFamily: 'inherit',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: 8,
                      }}
                    >
                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontSize: '0.77rem', fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {sc.title}
                        </div>
                        <div style={{ fontSize: '0.68rem', color: '#94a3b8' }}>
                          רמה {sc.curriculumLevel || 2} • {BODY_REGIONS[sc.bodyRegionId]?.shortHe}
                        </div>
                      </div>
                      <span
                        style={{
                          fontSize: '0.7rem',
                          fontWeight: 800,
                          padding: '2px 7px',
                          borderRadius: 99,
                          flexShrink: 0,
                          background: rec?.passed
                            ? 'rgba(16, 185, 129, 0.25)'
                            : rec
                            ? 'rgba(245, 158, 11, 0.22)'
                            : 'rgba(148, 163, 184, 0.16)',
                          color: rec?.passed ? '#6ee7b7' : rec ? '#fcd34d' : '#94a3b8',
                        }}
                      >
                        {rec ? `${rec.bestScore}% ${rec.passed ? '✓' : ''}` : 'חדש'}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================
          SUB-TAB 2: FSRS SPACED REPETITION FLASHCARD STUDIO (220+ CARDS)
          =================================================================== */}
      {subTab === 'fsrs' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 13 }}>
          {/* Stats & Export Controls */}
          <div className="lh-card" style={{ display: 'flex', flexDirection: 'column', gap: 11 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
              <div>
                <strong style={{ fontSize: '1rem', color: '#f8fafc' }}>
                  🧠 סטודיו כרטיסיות חכמות — אלגוריתם FSRS (חזרה מרווחת)
                </strong>
                <div style={{ fontSize: '0.76rem', color: '#94a3b8' }}>
                  {allFlashcards.length} כרטיסיות המכסות את כל 112 המבנים האנטומיים + פרוטוקולי AHA 2025 ומד&quot;א
                </div>
              </div>
              <div style={{ display: 'flex', gap: 7, flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="icon-btn"
                  onClick={() =>
                    downloadTextFile(
                      'first-aid-fsrs-anki.tsv',
                      exportFlashcardsToAnkiTsv(filteredFlashcards),
                      'text/tab-separated-values;charset=utf-8'
                    )
                  }
                >
                  <Download size={14} aria-hidden="true" /> ייצוא ל-Anki (TSV)
                </button>
                <button
                  type="button"
                  className="icon-btn"
                  onClick={() =>
                    downloadTextFile(
                      'first-aid-learning-backup.json',
                      exportLearningReportJson(),
                      'application/json;charset=utf-8'
                    )
                  }
                >
                  <Download size={14} aria-hidden="true" /> ייצוא גיבוי JSON
                </button>
              </div>
            </div>

            {/* FSRS KPIs */}
            <div className="lh-grid-4">
              <div className="d-metric">
                <div className="d-metric-label">לשינון היום (Due Today)</div>
                <div className="d-metric-val" style={{ color: '#38bdf8' }}>{fsrsMetrics.dueCount}</div>
              </div>
              <div className="d-metric">
                <div className="d-metric-label">כרטיסיות שנלמדו (Learned)</div>
                <div className="d-metric-val" style={{ color: '#6ee7b7' }}>
                  {fsrsMetrics.learnedCount} / {filteredFlashcards.length}
                </div>
              </div>
              <div className="d-metric">
                <div className="d-metric-label">שימור זיכרון ממוצע (Retention)</div>
                <div className="d-metric-val" style={{ color: '#fbbf24' }}>{fsrsMetrics.avgRetentionPct}%</div>
              </div>
              <div className="d-metric">
                <div className="d-metric-label">בסנן הנוכחי</div>
                <div className="d-metric-val" style={{ color: '#c4b5fd' }}>{filteredFlashcards.length} כרטיסיות</div>
              </div>
            </div>

            {/* Filters Row */}
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
              <select
                aria-label="סינון לפי מערכת גוף"
                className="scenario-select"
                value={fsrsSystemFilter}
                onChange={(e) => {
                  setFsrsSystemFilter(e.target.value);
                  setFsrsCardCursor(0);
                  setFsrsFlipped(false);
                }}
              >
                <option value="all">כל 12 מערכות הגוף</option>
                {ORGAN_SYSTEMS.map((sys) => (
                  <option key={sys.id} value={sys.id}>
                    {sys.icon} {sys.nameHe}
                  </option>
                ))}
              </select>

              <select
                aria-label="סינון לפי קטגוריה"
                className="scenario-select"
                value={fsrsCatFilter}
                onChange={(e) => {
                  setFsrsCatFilter(e.target.value);
                  setFsrsCardCursor(0);
                  setFsrsFlipped(false);
                }}
              >
                <option value="all">כל הקטגוריות</option>
                <option value="protocol">פרוטוקולי AHA 2025 ומד&quot;א</option>
                <option value="anatomy">אנטומיה ופיזיולוגיה</option>
                <option value="firstaid">רלוונטיות לעזרה ראשונה</option>
              </select>

              <div style={{ position: 'relative', flex: 1, minWidth: 180 }}>
                <Search
                  size={14}
                  aria-hidden="true"
                  style={{ position: 'absolute', right: 9, top: '50%', transform: 'translateY(-50%)', color: '#64748b' }}
                />
                <input
                  type="text"
                  aria-label="חיפוש בכרטיסיות"
                  placeholder="חפש איבר, פרוטוקול או מונח..."
                  value={fsrsSearch}
                  onChange={(e) => {
                    setFsrsSearch(e.target.value);
                    setFsrsCardCursor(0);
                    setFsrsFlipped(false);
                  }}
                  style={{
                    width: '100%',
                    background: 'rgba(15, 23, 42, 0.9)',
                    border: '1px solid var(--border)',
                    color: '#f1f5f9',
                    borderRadius: 9,
                    padding: '6px 30px 6px 10px',
                    fontSize: '0.79rem',
                    fontFamily: 'inherit',
                  }}
                />
              </div>

              <button
                type="button"
                aria-pressed={fsrsDueOnly}
                className={`mini-chip ${fsrsDueOnly ? 'on' : ''}`}
                onClick={() => {
                  setFsrsDueOnly((v) => !v);
                  setFsrsCardCursor(0);
                  setFsrsFlipped(false);
                }}
              >
                {fsrsDueOnly ? 'תור מתוזמן (Due)' : 'כל הכרטיסיות'}
              </button>
            </div>
          </div>

          {/* Interactive Flip Card */}
          {currentFsrsCard ? (
            <div className="lh-card" style={{ maxWidth: 820, width: '100%', margin: '0 auto' }}>
              <div
                role="button"
                tabIndex={0}
                className={`fsrs-flip-card ${fsrsFlipped ? 'flipped' : ''}`}
                onClick={() => setFsrsFlipped((f) => !f)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setFsrsFlipped((f) => !f);
                  }
                }}
                aria-label="לחץ להפיכת הכרטיסייה"
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    <span className="panel-badge">{currentFsrsCard.category}</span>
                    <span
                      style={{
                        fontSize: '0.7rem',
                        fontWeight: 700,
                        padding: '2px 8px',
                        borderRadius: 99,
                        background: `${ORGAN_SYSTEMS_MAP[currentFsrsCard.organSystemId]?.color || '#38bdf8'}22`,
                        color: ORGAN_SYSTEMS_MAP[currentFsrsCard.organSystemId]?.color || '#7dd3fc',
                      }}
                    >
                      {ORGAN_SYSTEMS_MAP[currentFsrsCard.organSystemId]?.icon}{' '}
                      {currentFsrsCard.systemNameHe}
                    </span>
                  </div>
                  <span style={{ fontSize: '0.72rem', color: '#94a3b8' }}>
                    כרטיסייה {(fsrsCardCursor % fsrsQueue.length) + 1} / {fsrsQueue.length} •{' '}
                    {currentFsrsCardState?.reps > 0
                      ? `יציבות ${currentFsrsCardState.stability} ימים | חזרות ${currentFsrsCardState.reps}`
                      : 'כרטיסייה חדשה'}
                  </span>
                </div>

                {!fsrsFlipped ? (
                  <div style={{ textAlign: 'center', padding: '18px 8px' }}>
                    <div style={{ fontSize: '0.73rem', color: '#7dd3fc', fontWeight: 700, marginBottom: 8 }}>
                      שאלת שליפה אקטיבית (נסה לענות בקול לפני ההפיכה):
                    </div>
                    <div style={{ fontSize: '1.16rem', fontWeight: 800, color: '#f8fafc', lineHeight: 1.5 }}>
                      {currentFsrsCard.front}
                    </div>
                  </div>
                ) : (
                  <div style={{ padding: '10px 4px', display: 'flex', flexDirection: 'column', gap: 10 }}>
                    <div style={{ fontSize: '0.75rem', color: '#6ee7b7', fontWeight: 800 }}>
                      ✅ תשובה קלינית מלאה:
                    </div>
                    <div
                      style={{
                        fontSize: '0.95rem',
                        color: '#f1f5f9',
                        lineHeight: 1.65,
                        whiteSpace: 'pre-line',
                      }}
                    >
                      {currentFsrsCard.back}
                    </div>
                  </div>
                )}

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.72rem', color: '#94a3b8' }}>
                  <span>{fsrsFlipped ? 'דרג את רמת הזכירה שלך למטה (מקשים 1–4)' : 'לחץ על הכרטיס או הקש Space לחשיפת התשובה'}</span>
                  <span style={{ color: '#38bdf8', fontWeight: 700 }}>
                    {fsrsFlipped ? '🔄 חזור לשאלה' : '🔄 הצג תשובה'}
                  </span>
                </div>
              </div>

              {/* 4 FSRS Rating Buttons */}
              <div style={{ marginTop: 12 }}>
                {fsrsFlipped ? (
                  <div className="lh-grid-4">
                    {[
                      { rating: 1, label: '1 שכחתי', sub: 'חזרה מיידית (~10 דק׳)', bg: 'rgba(239, 68, 68, 0.22)', border: '#ef4444', color: '#fecaca' },
                      { rating: 2, label: '2 קשה', sub: 'מרווח קצר יותר', bg: 'rgba(245, 158, 11, 0.22)', border: '#f59e0b', color: '#fde68a' },
                      { rating: 3, label: '3 טוב', sub: 'תזמון FSRS אופטימלי', bg: 'rgba(16, 185, 129, 0.22)', border: '#10b981', color: '#a7f3d0' },
                      { rating: 4, label: '4 קל', sub: 'מרווח ארוך (שליטה מלאה)', bg: 'rgba(56, 189, 248, 0.22)', border: '#38bdf8', color: '#bae6fd' },
                    ].map((btn) => (
                      <button
                        key={btn.rating}
                        type="button"
                        onClick={() => handleRateFsrs(btn.rating)}
                        style={{
                          padding: '10px 8px',
                          borderRadius: 10,
                          background: btn.bg,
                          border: `1px solid ${btn.border}`,
                          color: btn.color,
                          cursor: 'pointer',
                          fontFamily: 'inherit',
                          fontWeight: 800,
                          fontSize: '0.86rem',
                          display: 'flex',
                          flexDirection: 'column',
                          alignItems: 'center',
                          gap: 2,
                        }}
                      >
                        <span>{btn.label}</span>
                        <span style={{ fontSize: '0.68rem', fontWeight: 600, opacity: 0.9 }}>{btn.sub}</span>
                      </button>
                    ))}
                  </div>
                ) : (
                  <div style={{ display: 'flex', justifyContent: 'center', gap: 10 }}>
                    <button
                      type="button"
                      className="primary-btn"
                      onClick={() => setFsrsFlipped(true)}
                      style={{ padding: '9px 26px' }}
                    >
                      <BookOpen size={15} aria-hidden="true" /> הצג תשובה (Space)
                    </button>
                    <button
                      type="button"
                      className="icon-btn"
                      onClick={() => setFsrsCardCursor((c) => (c + 1) % Math.max(1, fsrsQueue.length))}
                    >
                      דלג לכרטיס הבא
                    </button>
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="lh-card" style={{ textAlign: 'center', padding: 30, color: '#94a3b8' }}>
              לא נמצאו כרטיסיות התואמות לסינון הנוכחי. נסה לנקות את החיפוש.
            </div>
          )}
        </div>
      )}

      {/* ===================================================================
          SUB-TAB 3: 4 TIMED 60-SECOND MICRO-DRILLS
          =================================================================== */}
      {subTab === 'drills' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 13 }}>
          {/* Drill Selector Cards */}
          <div className="lh-grid-4">
            {[
              {
                id: 'ecg',
                title: '⚡ אק"ג בזק (9 קצבים)',
                desc: 'רצועת ECG חיה: זהה בר-שוק מול לא בר-שוק ואת שם הקצב (VF, pVT, Asystole, PEA, STEMI, AFib, SVT, AV Block).',
                color: '#10b981',
              },
              {
                id: 'cat',
                title: '🔒 CAT כן או לא? (12 מקרים)',
                desc: 'החלטות בזק על אינדיקציות והתוויות נגד ל-CAT (גפיים מול צוואר/חזה/בטן/נחש/גוף זר/ורידי).',
                color: '#f59e0b',
              },
              {
                id: 'shock',
                title: '🩺 דרגת הלם ומדדים',
                desc: 'סווג הלם I–IV, מלכודת חוסמי בטא, משולש קושינג, אנפילקסיס והלם נוירוגני לפי מדדים ו-SAMPLE.',
                color: '#ef4444',
              },
              {
                id: 'anatomy',
                title: '🧠 שליפת אנטומיה (3 סבבים)',
                desc: 'סבב 1 שם האיבר → סבב 2 מיקום ומערכת → סבב 3 פנינה קלינית למע"ר מתוך 112 האיברים!',
                color: '#38bdf8',
              },
            ].map((d) => {
              const selected = activeDrill === d.id;
              return (
                <button
                  key={d.id}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => {
                    setActiveDrill(d.id);
                    setDrillRunning(false);
                    setDrillFinished(false);
                    setDrillFeedback(null);
                    setEcgShockPick(null);
                  }}
                  style={{
                    textAlign: 'right',
                    padding: 13,
                    borderRadius: 11,
                    cursor: 'pointer',
                    fontFamily: 'inherit',
                    background: selected ? 'rgba(15, 23, 42, 0.96)' : 'rgba(15, 23, 42, 0.58)',
                    border: selected ? `2px solid ${d.color}` : '1px solid var(--border)',
                    color: '#f8fafc',
                  }}
                >
                  <div style={{ fontWeight: 800, fontSize: '0.88rem', color: d.color, marginBottom: 4 }}>
                    {d.title}
                  </div>
                  <div style={{ fontSize: '0.73rem', color: '#cbd5e1', lineHeight: 1.45 }}>{d.desc}</div>
                </button>
              );
            })}
          </div>

          {/* Active Drill Arena */}
          <div className="lh-card" style={{ maxWidth: 880, width: '100%', margin: '0 auto' }}>
            {/* Top HUD */}
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: 10,
                flexWrap: 'wrap',
                borderBottom: '1px solid var(--border)',
                paddingBottom: 10,
                marginBottom: 14,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <span
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 5,
                    fontWeight: 900,
                    fontSize: '1.08rem',
                    color: drillTimeLeft <= 10 && drillRunning ? '#fca5a5' : '#38bdf8',
                    padding: '4px 10px',
                    borderRadius: 9,
                    background: 'rgba(15, 23, 42, 0.9)',
                    border: '1px solid rgba(56, 189, 248, 0.35)',
                  }}
                >
                  <Timer size={16} aria-hidden="true" />
                  <span>{drillTimeLeft} שנ&apos;</span>
                </span>
                <span className="panel-badge">
                  נכונות: {drillCorrect}/{drillAttempts} (
                  {drillAttempts > 0 ? Math.round((drillCorrect / drillAttempts) * 100) : 0}%)
                </span>
                <span className="panel-badge" style={{ color: '#fcd34d' }}>
                  🔥 רצף: {drillStreak}
                </span>
              </div>

              <div style={{ display: 'flex', gap: 7 }}>
                {!drillRunning ? (
                  <button
                    type="button"
                    className="primary-btn"
                    onClick={() => startMicroDrill(activeDrill)}
                  >
                    <Play size={14} aria-hidden="true" />
                    <span>{drillFinished ? 'הפעל סבב חדש (60 שנ׳)' : 'התחל תרגיל בזק (60 שנ׳)'}</span>
                  </button>
                ) : (
                  <button type="button" className="icon-btn danger-btn" onClick={stopDrillEarly}>
                    סיים ושמור תוצאה
                  </button>
                )}
              </div>
            </div>

            {!drillRunning && !drillFinished ? (
              <div style={{ textAlign: 'center', padding: '24px 12px', color: '#cbd5e1' }}>
                <Zap size={32} color="#38bdf8" aria-hidden="true" style={{ marginBottom: 8 }} />
                <div style={{ fontSize: '1rem', fontWeight: 800, marginBottom: 6 }}>
                  מוכן לאימון רפלקסים קליניים של 60 שניות?
                </div>
                <p style={{ fontSize: '0.8rem', color: '#94a3b8', maxWidth: 520, margin: '0 auto 14px' }}>
                  בסיום הסבב הציון שלך נשמר אוטומטית להיסטוריית הלמידה ולמפת השליטה שלך.
                </p>
                <button
                  type="button"
                  className="primary-btn"
                  onClick={() => startMicroDrill(activeDrill)}
                >
                  <Play size={15} aria-hidden="true" /> התחל עכשיו!
                </button>
              </div>
            ) : drillFinished ? (
              <div style={{ textAlign: 'center', padding: '18px 10px' }}>
                <Award size={36} color="#fbbf24" aria-hidden="true" style={{ marginBottom: 8 }} />
                <div style={{ fontSize: '1.18rem', fontWeight: 900, color: '#f8fafc', marginBottom: 6 }}>
                  סיום תרגיל הבזק! דיוק:{' '}
                  {drillAttempts > 0 ? Math.round((drillCorrect / drillAttempts) * 100) : 0}%
                </div>
                <div style={{ fontSize: '0.84rem', color: '#cbd5e1', marginBottom: 14 }}>
                  ענית נכון על <strong>{drillCorrect}</strong> מתוך <strong>{drillAttempts}</strong> שאלות.
                  התוצאה נרשמה ב-LearningStore!
                </div>
                <button
                  type="button"
                  className="primary-btn"
                  onClick={() => startMicroDrill(activeDrill)}
                >
                  <RotateCcw size={14} aria-hidden="true" /> שחק שוב
                </button>
              </div>
            ) : (
              /* LIVE DRILL QUESTION RENDERER */
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                {/* DRILL 1: ECG BLITZ */}
                {activeDrill === 'ecg' && (
                  <>
                    <EcgBlitzCanvas
                      rhythm={currentEcg.rhythm}
                      hr={currentEcg.hr}
                      shockClass={currentEcg.shockClass}
                    />
                    <div
                      style={{
                        background: 'rgba(15, 23, 42, 0.85)',
                        border: '1px solid var(--border)',
                        borderRadius: 9,
                        padding: '9px 12px',
                        fontSize: '0.83rem',
                        color: '#e2e8f0',
                      }}
                    >
                      <strong>🩺 הקשר קליני:</strong> {currentEcg.context}
                    </div>

                    <div>
                      <div style={{ fontSize: '0.78rem', fontWeight: 800, color: '#7dd3fc', marginBottom: 6 }}>
                        שלב 1 — האם הקצב בר-שוק ב-AED?
                      </div>
                      <div className="lh-grid-2">
                        <button
                          type="button"
                          aria-pressed={ecgShockPick === true}
                          onClick={() => setEcgShockPick(true)}
                          style={{
                            padding: 10,
                            borderRadius: 9,
                            cursor: 'pointer',
                            fontFamily: 'inherit',
                            fontWeight: 800,
                            background:
                              ecgShockPick === true
                                ? 'rgba(239, 68, 68, 0.34)'
                                : 'rgba(239, 68, 68, 0.12)',
                            border:
                              ecgShockPick === true
                                ? '2px solid #ef4444'
                                : '1px solid rgba(239, 68, 68, 0.4)',
                            color: '#fecaca',
                          }}
                        >
                          ⚡ כן — קצב בר-שוק (Shockable)
                        </button>
                        <button
                          type="button"
                          aria-pressed={ecgShockPick === false}
                          onClick={() => setEcgShockPick(false)}
                          style={{
                            padding: 10,
                            borderRadius: 9,
                            cursor: 'pointer',
                            fontFamily: 'inherit',
                            fontWeight: 800,
                            background:
                              ecgShockPick === false
                                ? 'rgba(56, 189, 248, 0.32)'
                                : 'rgba(56, 189, 248, 0.1)',
                            border:
                              ecgShockPick === false
                                ? '2px solid #38bdf8'
                                : '1px solid rgba(56, 189, 248, 0.38)',
                            color: '#bae6fd',
                          }}
                        >
                          🛑 לא — לא בר-שוק (Non-Shockable)
                        </button>
                      </div>
                    </div>

                    <div>
                      <div style={{ fontSize: '0.78rem', fontWeight: 800, color: '#7dd3fc', marginBottom: 6 }}>
                        שלב 2 — זהה את הקצב המדויק (לאחר בחירת בר-שוק למעלה):
                      </div>
                      <div className="lh-grid-2">
                        {ecgRhythmOptions.map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            disabled={ecgShockPick === null}
                            onClick={() => handleEcgAnswer(opt.id)}
                            className="icon-btn"
                            style={{
                              justifyContent: 'center',
                              padding: '10px 12px',
                              opacity: ecgShockPick === null ? 0.5 : 1,
                              cursor: ecgShockPick === null ? 'not-allowed' : 'pointer',
                            }}
                          >
                            {opt.nameHe}
                          </button>
                        ))}
                      </div>
                    </div>
                  </>
                )}

                {/* DRILL 2: CAT YES OR NO */}
                {activeDrill === 'cat' && (
                  <>
                    <div
                      style={{
                        background: 'rgba(15, 23, 42, 0.9)',
                        border: '1px solid rgba(245, 158, 11, 0.4)',
                        borderRadius: 11,
                        padding: 16,
                        fontSize: '0.96rem',
                        fontWeight: 700,
                        color: '#f8fafc',
                        lineHeight: 1.55,
                      }}
                    >
                      <div style={{ fontSize: '0.72rem', color: '#fcd34d', marginBottom: 5 }}>
                        מקרה {(drillIdx % CAT_VIGNETTES.length) + 1} מתוך {CAT_VIGNETTES.length}:
                      </div>
                      {currentCat.vignette}
                    </div>
                    <div className="lh-grid-2">
                      <button
                        type="button"
                        onClick={() => handleCatAnswer(true)}
                        style={{
                          padding: 14,
                          borderRadius: 10,
                          cursor: 'pointer',
                          fontFamily: 'inherit',
                          fontSize: '0.95rem',
                          fontWeight: 900,
                          background: 'rgba(16, 185, 129, 0.22)',
                          border: '1px solid #10b981',
                          color: '#a7f3d0',
                        }}
                      >
                        ✅ כן — להניח חוסם עורקים CAT!
                      </button>
                      <button
                        type="button"
                        onClick={() => handleCatAnswer(false)}
                        style={{
                          padding: 14,
                          borderRadius: 10,
                          cursor: 'pointer',
                          fontFamily: 'inherit',
                          fontSize: '0.95rem',
                          fontWeight: 900,
                          background: 'rgba(239, 68, 68, 0.22)',
                          border: '1px solid #ef4444',
                          color: '#fecaca',
                        }}
                      >
                        ⛔ לא — אין להניח CAT!
                      </button>
                    </div>
                  </>
                )}

                {/* DRILL 3: SHOCK & VITALS */}
                {activeDrill === 'shock' && (
                  <>
                    <div
                      style={{
                        background: '#050b16',
                        border: '1px solid rgba(56, 189, 248, 0.35)',
                        borderRadius: 11,
                        padding: 14,
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 7,
                      }}
                    >
                      <div style={{ fontFamily: 'monospace', fontSize: '0.96rem', fontWeight: 800, color: '#34d399', direction: 'ltr', textAlign: 'center' }}>
                        {currentShock.vitals}
                      </div>
                      <div style={{ fontSize: '0.83rem', color: '#e2e8f0' }}>
                        <strong>🖐️ סימני עור ונוירולוגיה:</strong> {currentShock.skin}
                      </div>
                      <div style={{ fontSize: '0.82rem', color: '#fde68a' }}>
                        <strong>💬 רמז SAMPLE:</strong> {currentShock.clue}
                      </div>
                    </div>
                    <div className="lh-grid-2">
                      {currentShock.options.map((opt) => (
                        <button
                          key={opt}
                          type="button"
                          onClick={() => handleShockAnswer(opt)}
                          className="icon-btn"
                          style={{ padding: '11px 12px', justifyContent: 'center', fontSize: '0.82rem' }}
                        >
                          {opt}
                        </button>
                      ))}
                    </div>
                  </>
                )}

                {/* DRILL 4: RAPID ANATOMY RECALL (3 ROUNDS) */}
                {activeDrill === 'anatomy' && currentAnatomyTarget && (
                  <>
                    <div style={{ display: 'flex', gap: 6, justifyContent: 'center' }}>
                      {[
                        [1, 'סבב 1: זיהוי השם'],
                        [2, 'סבב 2: מיקום ומערכת'],
                        [3, 'סבב 3: פנינה קלינית'],
                      ].map(([rNum, rLabel]) => (
                        <span
                          key={rNum}
                          className="panel-badge"
                          style={{
                            background:
                              anatRound === rNum
                                ? 'rgba(56, 189, 248, 0.28)'
                                : anatRound > rNum
                                ? 'rgba(16, 185, 129, 0.22)'
                                : 'rgba(15, 23, 42, 0.7)',
                            color: anatRound === rNum ? '#fff' : anatRound > rNum ? '#6ee7b7' : '#64748b',
                          }}
                        >
                          {rLabel}
                        </span>
                      ))}
                    </div>

                    <div
                      style={{
                        background: 'rgba(15, 23, 42, 0.9)',
                        border: '1px solid rgba(56, 189, 248, 0.35)',
                        borderRadius: 11,
                        padding: 15,
                        fontSize: '0.92rem',
                        color: '#f8fafc',
                      }}
                    >
                      {anatRound === 1 ? (
                        <>
                          <div style={{ fontSize: '0.73rem', color: '#7dd3fc', marginBottom: 4 }}>
                            איזה מבנה אנטומי מתאים לתיאור הבא?
                          </div>
                          <strong>{currentAnatomyTarget.summarySimple}</strong>
                        </>
                      ) : anatRound === 2 ? (
                        <>
                          <div style={{ fontSize: '0.73rem', color: '#7dd3fc', marginBottom: 4 }}>
                            לאיזו מערכת גוף ואזור שייך המבנה:
                          </div>
                          <strong>
                            {currentAnatomyTarget.nameHe} ({currentAnatomyTarget.nameEn})
                          </strong>
                        </>
                      ) : (
                        <>
                          <div style={{ fontSize: '0.73rem', color: '#7dd3fc', marginBottom: 4 }}>
                            מהי הפנינה הקלינית / דגש הטיפול למע&quot;ר עבור:
                          </div>
                          <strong>
                            {currentAnatomyTarget.nameHe} ({currentAnatomyTarget.regionHe})
                          </strong>
                        </>
                      )}
                    </div>

                    <div className="lh-grid-2">
                      {anatomyRoundOptions.map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => handleAnatomyAnswer(opt.isCorrect)}
                          className="icon-btn"
                          style={{
                            padding: '10px 12px',
                            textAlign: 'right',
                            justifyContent: 'flex-start',
                            lineHeight: 1.4,
                          }}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </>
                )}

                {/* Instant Drill Feedback Banner */}
                {drillFeedback && (
                  <div
                    role="status"
                    style={{
                      padding: '9px 12px',
                      borderRadius: 9,
                      fontSize: '0.8rem',
                      fontWeight: 700,
                      background: drillFeedback.ok
                        ? 'rgba(16, 185, 129, 0.16)'
                        : 'rgba(239, 68, 68, 0.16)',
                      border: drillFeedback.ok
                        ? '1px solid rgba(16, 185, 129, 0.5)'
                        : '1px solid rgba(239, 68, 68, 0.5)',
                      color: drillFeedback.ok ? '#a7f3d0' : '#fecaca',
                    }}
                  >
                    {drillFeedback.text}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ===================================================================
          SUB-TAB 4: ANALYTICS, SABCDE MASTERY, 12-SYSTEM HEATMAP & ERRORS
          =================================================================== */}
      {subTab === 'analytics' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className="lh-grid-2">
            {/* SABCDE 6-Letter Mastery Progress Bars */}
            <div className="lh-card">
              <strong style={{ fontSize: '0.94rem', color: '#7dd3fc', display: 'block', marginBottom: 10 }}>
                📋 שליטה בפרוטוקול SABCDE (6 שלבים)
              </strong>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
                {SABCDE_STEPS.map((st) => {
                  const m = learningState.sabcdeMastery?.[st.key] || { passed: 0, total: 0 };
                  const pct = m.total > 0 ? Math.round((m.passed / m.total) * 100) : 0;
                  const barColor = m.total === 0 ? '#475569' : pct >= 80 ? '#10b981' : pct >= 55 ? '#f59e0b' : '#ef4444';
                  return (
                    <div key={st.key}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.78rem', marginBottom: 4 }}>
                        <span>
                          <strong style={{ color: '#38bdf8' }}>{st.key}</strong> — {st.title} ({st.en})
                        </span>
                        <span style={{ fontWeight: 800, color: barColor }}>
                          {m.total > 0 ? `${pct}% (${m.passed}/${m.total})` : 'טרם נמדד'}
                        </span>
                      </div>
                      <div className="loss-bar-bg">
                        <div style={{ height: '100%', width: `${pct}%`, background: barColor, transition: 'width 0.3s' }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Recurring Clinical Mistakes with Remediation Links */}
            <div className="lh-card" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 10 }}>
              <div>
                <strong style={{ fontSize: '0.94rem', color: '#fca5a5', display: 'block', marginBottom: 10 }}>
                  ⚠️ טעויות קליניות חוזרות והמלצות תיקון
                </strong>
                {sortedErrors.length === 0 ? (
                  <div
                    style={{
                      padding: 18,
                      borderRadius: 10,
                      background: 'rgba(16, 185, 129, 0.1)',
                      border: '1px solid rgba(16, 185, 129, 0.35)',
                      color: '#a7f3d0',
                      fontSize: '0.82rem',
                      textAlign: 'center',
                    }}
                  >
                    <CheckCircle2 size={22} aria-hidden="true" style={{ marginBottom: 4 }} />
                    <div>מצוין! לא נרשמו טעויות בטיחות חוזרות עד כה.</div>
                  </div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
                    {sortedErrors.slice(0, 6).map(([errKey, count]) => (
                      <div
                        key={errKey}
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          gap: 8,
                          background: 'rgba(127, 29, 29, 0.22)',
                          border: '1px solid rgba(239, 68, 68, 0.38)',
                          borderRadius: 9,
                          padding: '7px 10px',
                        }}
                      >
                        <div style={{ fontSize: '0.78rem', color: '#fee2e2' }}>
                          <strong>{ERROR_TAXONOMY_LABELS[errKey] || errKey}</strong>
                          <span style={{ marginRight: 7, fontSize: '0.71rem', color: '#fca5a5' }}>
                            ({count} פעמים)
                          </span>
                        </div>
                        <button
                          type="button"
                          className="mini-chip"
                          onClick={() => handleRemediationForError(errKey)}
                        >
                          תרגל תיקון →
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Export JSON + Reset Progress */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap', borderTop: '1px solid var(--border)', paddingTop: 10 }}>
                <button
                  type="button"
                  className="icon-btn"
                  onClick={() =>
                    downloadTextFile(
                      'first-aid-analytics-report.json',
                      exportLearningReportJson(),
                      'application/json;charset=utf-8'
                    )
                  }
                >
                  <Download size={14} aria-hidden="true" /> ייצוא דוח JSON
                </button>

                {!confirmReset ? (
                  <button
                    type="button"
                    className="icon-btn danger-btn"
                    onClick={() => setConfirmReset(true)}
                  >
                    <RotateCcw size={14} aria-hidden="true" /> אפס נתוני התקדמות
                  </button>
                ) : (
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <span style={{ fontSize: '0.73rem', color: '#fca5a5', fontWeight: 700 }}>
                      בטוח? יימחקו כל הנתונים!
                    </span>
                    <button
                      type="button"
                      className="icon-btn danger-btn"
                      onClick={() => {
                        resetLearningState();
                        setConfirmReset(false);
                      }}
                    >
                      כן, אפס הכל
                    </button>
                    <button type="button" className="icon-btn" onClick={() => setConfirmReset(false)}>
                      ביטול
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* 12-Organ-System Mastery Heatmap */}
          <div className="lh-card">
            <strong style={{ fontSize: '0.94rem', color: '#7dd3fc', display: 'block', marginBottom: 10 }}>
              🗺️ מפת חום שליטה — 12 מערכות הגוף (לחץ לתרגול FSRS ממוקד)
            </strong>
            <div className="lh-grid-4">
              {ORGAN_SYSTEMS.map((sys) => {
                const stat = learningState.systemMastery?.[sys.id] || { correct: 0, attempts: 0 };
                const pct = stat.attempts > 0 ? Math.round((stat.correct / stat.attempts) * 100) : null;
                const heatBg =
                  pct === null
                    ? 'rgba(15, 23, 42, 0.72)'
                    : pct >= 80
                    ? 'rgba(16, 185, 129, 0.2)'
                    : pct >= 55
                    ? 'rgba(245, 158, 11, 0.2)'
                    : 'rgba(239, 68, 68, 0.22)';
                const heatBorder =
                  pct === null
                    ? 'rgba(148, 163, 184, 0.2)'
                    : pct >= 80
                    ? 'rgba(16, 185, 129, 0.55)'
                    : pct >= 55
                    ? 'rgba(245, 158, 11, 0.55)'
                    : 'rgba(239, 68, 68, 0.55)';

                return (
                  <button
                    key={sys.id}
                    type="button"
                    onClick={() => {
                      setFsrsSystemFilter(sys.id);
                      setFsrsCardCursor(0);
                      setFsrsFlipped(false);
                      setSubTab('fsrs');
                    }}
                    style={{
                      textAlign: 'right',
                      padding: 10,
                      borderRadius: 10,
                      background: heatBg,
                      border: `1px solid ${heatBorder}`,
                      color: '#f1f5f9',
                      cursor: 'pointer',
                      fontFamily: 'inherit',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: 8,
                    }}
                  >
                    <div>
                      <div style={{ fontSize: '0.8rem', fontWeight: 800 }}>
                        {sys.icon} {sys.nameHe}
                      </div>
                      <div style={{ fontSize: '0.69rem', color: '#94a3b8', marginTop: 2 }}>
                        {stat.attempts > 0
                          ? `${stat.correct}/${stat.attempts} תשובות נכונות`
                          : 'טרם תורגל — לחץ לכרטיסיות'}
                      </div>
                    </div>
                    <strong
                      style={{
                        fontSize: '0.95rem',
                        color:
                          pct === null
                            ? '#64748b'
                            : pct >= 80
                            ? '#6ee7b7'
                            : pct >= 55
                            ? '#fcd34d'
                            : '#fca5a5',
                      }}
                    >
                      {pct === null ? '—' : `${pct}%`}
                    </strong>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Recent Attempts History Table */}
          <div className="lh-card">
            <strong style={{ fontSize: '0.94rem', color: '#7dd3fc', display: 'block', marginBottom: 10 }}>
              🕒 היסטוריית תרגולים ומבדקי OSCE אחרונים
            </strong>
            {learningState.history.length === 0 ? (
              <div style={{ fontSize: '0.81rem', color: '#94a3b8', padding: '12px 0' }}>
                טרם נרשמו תרגולים. השלם תרחיש טראומה, חירום A-B-C, אר&quot;ן או תרגיל בזק כדי לראות כאן היסטוריה מלאה!
              </div>
            ) : (
              <div style={{ overflowX: 'auto' }}>
                <table
                  style={{
                    width: '100%',
                    borderCollapse: 'collapse',
                    fontSize: '0.78rem',
                    textAlign: 'right',
                  }}
                >
                  <thead>
                    <tr style={{ borderBottom: '1px solid var(--border)', color: '#94a3b8' }}>
                      <th style={{ padding: '7px 8px' }}>תאריך ושעה</th>
                      <th style={{ padding: '7px 8px' }}>סוג</th>
                      <th style={{ padding: '7px 8px' }}>תרחיש / תרגיל</th>
                      <th style={{ padding: '7px 8px' }}>ציון</th>
                      <th style={{ padding: '7px 8px' }}>סטטוס</th>
                      <th style={{ padding: '7px 8px' }}>משך</th>
                    </tr>
                  </thead>
                  <tbody>
                    {learningState.history.slice(0, 20).map((item) => {
                      const typeMap = {
                        trauma: 'טראומה',
                        emergency: 'חירום A-B-C',
                        mci: 'אר"ן',
                        pin_quiz: 'אטלס 3D',
                        micro_drill: 'בזק 60 שנ׳',
                      };
                      return (
                        <tr
                          key={item.id}
                          style={{ borderBottom: '1px dashed rgba(148,163,184,0.14)' }}
                        >
                          <td style={{ padding: '7px 8px', color: '#94a3b8', whiteSpace: 'nowrap' }}>
                            {new Date(item.timestamp).toLocaleString('he-IL', {
                              day: '2-digit',
                              month: '2-digit',
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </td>
                          <td style={{ padding: '7px 8px' }}>
                            <span className="panel-badge">{typeMap[item.type] || item.type}</span>
                          </td>
                          <td style={{ padding: '7px 8px', fontWeight: 700, color: '#f1f5f9' }}>
                            {item.title}
                          </td>
                          <td style={{ padding: '7px 8px', fontWeight: 800 }}>{item.score}%</td>
                          <td style={{ padding: '7px 8px' }}>
                            {item.criticalFail ? (
                              <span style={{ color: '#fca5a5', fontWeight: 800 }}>⛔ כשל קריטי</span>
                            ) : item.passed ? (
                              <span style={{ color: '#6ee7b7', fontWeight: 800 }}>✅ עבר</span>
                            ) : (
                              <span style={{ color: '#fcd34d', fontWeight: 800 }}>⚠️ לשיפור</span>
                            )}
                          </td>
                          <td style={{ padding: '7px 8px', color: '#94a3b8' }}>
                            {item.durationSec} שנ&apos;
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ===================================================================
          SUB-TAB 5: INSTRUCTOR SCENARIO STUDIO
          =================================================================== */}
      {subTab === 'studio' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className="lh-card">
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: 10,
                flexWrap: 'wrap',
              }}
            >
              <div>
                <strong style={{ fontSize: '1rem', color: '#f8fafc' }}>
                  🛠️ סטודיו מדריכים — עריכה והפעלת תרחישי טראומה מותאמים (JSON)
                </strong>
                <div style={{ fontSize: '0.77rem', color: '#94a3b8', marginTop: 2 }}>
                  בנה מקרי קצה לקורס מע&quot;ר / חובשים (מדללי דם, חוסמי בטא, היריון, צוואר, חזה, כוויות), ייצא כקובץ JSON ושגר ישירות לסימולטור!
                </div>
              </div>

              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <input
                  ref={studioImportRef}
                  type="file"
                  accept=".json,application/json"
                  style={{ display: 'none' }}
                  onChange={handleQuickStudioImport}
                />
                <button
                  type="button"
                  className="icon-btn"
                  onClick={() => studioImportRef.current?.click()}
                >
                  <Upload size={14} aria-hidden="true" /> ייבוא קובץ JSON
                </button>
                <button
                  type="button"
                  className="primary-btn"
                  onClick={() => {
                    setEditingScenario(null);
                    setAuthorModalOpen(true);
                  }}
                >
                  <Plus size={15} aria-hidden="true" /> צור תרחיש חדש
                </button>
              </div>
            </div>

            {studioNotice && (
              <div
                style={{
                  marginTop: 10,
                  padding: '7px 11px',
                  borderRadius: 8,
                  background: 'rgba(56, 189, 248, 0.14)',
                  border: '1px solid rgba(56, 189, 248, 0.4)',
                  color: '#bae6fd',
                  fontSize: '0.77rem',
                  fontWeight: 700,
                }}
              >
                {studioNotice}
              </div>
            )}
          </div>

          {learningState.customScenarios.length === 0 ? (
            <div className="lh-card" style={{ textAlign: 'center', padding: 34 }}>
              <Sparkles size={32} color="#38bdf8" aria-hidden="true" style={{ marginBottom: 8 }} />
              <div style={{ fontSize: '0.98rem', fontWeight: 800, marginBottom: 5 }}>
                עדיין לא נוצרו תרחישי מדריך מותאמים
              </div>
              <p style={{ fontSize: '0.8rem', color: '#94a3b8', maxWidth: 480, margin: '0 auto 14px' }}>
                לחץ על &quot;צור תרחיש חדש&quot; כדי לבנות תרחיש עם קצבי דימום, מדללי דם, חוסמי בטא ותשובות SAMPLE משלך.
              </p>
              <button
                type="button"
                className="primary-btn"
                onClick={() => {
                  setEditingScenario(null);
                  setAuthorModalOpen(true);
                }}
              >
                <Plus size={15} aria-hidden="true" /> פתח את עורך התרחישים
              </button>
            </div>
          ) : (
            <div className="lh-grid-2">
              {learningState.customScenarios.map((sc) => {
                const reg = BODY_REGIONS[sc.bodyRegionId];
                const tags = [
                  sc.hasArterial && `עורקי ${sc.baseArterialRate} mL/s`,
                  sc.hasVenous && `ורידי ${sc.baseVenousRate} mL/s`,
                  sc.isInternalBleed && `פנימי ${sc.internalBleedRate || 0} mL/s`,
                  sc.needsTourniquet && 'דורש CAT',
                  sc.forbidsTourniquet && 'אוסר CAT',
                  sc.needsChestSeal && 'Chest Seal',
                  sc.needsWoundPacking && 'Wound Packing',
                  sc.hasImpaledObject && 'גוף זר נעוץ',
                  sc.isBurn && 'כוויה',
                  sc.hasTbi && 'TBI / ICP',
                  sc.patientModifiers?.anticoagulantFactor < 0.9 && 'מדללי דם',
                  sc.patientModifiers?.betaBlockerMaxHr && `חוסם בטא ≤${sc.patientModifiers.betaBlockerMaxHr}`,
                  sc.patientModifiers?.pregnant && 'היריון >20 שב׳',
                ].filter(Boolean);

                return (
                  <div
                    key={sc.id}
                    className="lh-card"
                    style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 10 }}
                  >
                    <div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
                        <strong style={{ fontSize: '0.94rem', color: '#f8fafc' }}>{sc.title}</strong>
                        <span className="panel-badge">רמה {sc.curriculumLevel || 2}</span>
                      </div>
                      <div style={{ fontSize: '0.75rem', color: '#94a3b8', marginTop: 4 }}>
                        אזור: <strong>{reg?.nameHe || sc.bodyRegionId}</strong> • מזהה: <code>{sc.id}</code>
                      </div>
                      <p style={{ fontSize: '0.78rem', color: '#cbd5e1', marginTop: 6 }}>{sc.mechanism}</p>

                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5, marginTop: 8 }}>
                        {tags.map((t) => (
                          <span
                            key={t}
                            style={{
                              fontSize: '0.68rem',
                              fontWeight: 700,
                              padding: '2px 7px',
                              borderRadius: 99,
                              background: 'rgba(56, 189, 248, 0.14)',
                              border: '1px solid rgba(56, 189, 248, 0.3)',
                              color: '#bae6fd',
                            }}
                          >
                            {t}
                          </span>
                        ))}
                      </div>
                    </div>

                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: 7,
                        flexWrap: 'wrap',
                        borderTop: '1px solid var(--border)',
                        paddingTop: 10,
                      }}
                    >
                      <button
                        type="button"
                        className="primary-btn"
                        style={{ background: 'linear-gradient(135deg,#059669,#047857)' }}
                        onClick={() => onLaunchTrauma?.(sc.id)}
                      >
                        <Play size={14} aria-hidden="true" /> הפעל בסימולטור
                      </button>

                      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                        <button
                          type="button"
                          className="icon-btn"
                          onClick={() => {
                            setEditingScenario(sc);
                            setAuthorModalOpen(true);
                          }}
                        >
                          <Pencil size={13} aria-hidden="true" /> ערוך
                        </button>
                        <button
                          type="button"
                          className="icon-btn"
                          onClick={() =>
                            downloadTextFile(
                              `${sc.id}.json`,
                              JSON.stringify(sc, null, 2),
                              'application/json;charset=utf-8'
                            )
                          }
                        >
                          <Download size={13} aria-hidden="true" /> JSON
                        </button>
                        {confirmDeleteId === sc.id ? (
                          <button
                            type="button"
                            className="icon-btn danger-btn"
                            onClick={() => {
                              deleteCustomScenario(sc.id);
                              setConfirmDeleteId(null);
                              setStudioNotice(`התרחיש "${sc.title}" נמחק.`);
                            }}
                          >
                            אשר מחיקה
                          </button>
                        ) : (
                          <button
                            type="button"
                            className="icon-btn danger-btn"
                            onClick={() => setConfirmDeleteId(sc.id)}
                          >
                            <Trash2 size={13} aria-hidden="true" /> מחק
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* INSTRUCTOR SCENARIO AUTHOR MODAL */}
      <ScenarioAuthorModal
        isOpen={authorModalOpen}
        initialScenario={editingScenario}
        onClose={() => setAuthorModalOpen(false)}
        onSaved={(saved) =>
          setStudioNotice(`התרחיש "${saved.title}" נשמר בהצלחה ומוכן להפעלה בסימולטור!`)
        }
      />
    </section>
  );
}
