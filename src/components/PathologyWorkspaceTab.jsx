import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Activity,
  Stethoscope,
  Microscope,
  Eye,
  Play,
  Pause,
  Volume2,
  HeartPulse,
  Wind,
  Sparkles,
  Layers,
  FlaskConical,
  ArrowLeft,
} from 'lucide-react';
import {
  PATHOLOGY_OVERLAYS,
  CANONICAL_STRUCTURES_MAP,
  ORGAN_SYSTEMS_MAP,
} from '../data/canonicalAnatomyRegistry';
import { computeEcgRhythmSample } from '../engines/PhysiologyEngine';
import { clinicalAudio } from '../engines/ClinicalAudioEngine';
import PhysiologyLabTab from './PhysiologyLabTab';

/**
 * src/components/PathologyWorkspaceTab.jsx
 * סביבת הפתולוגיה והאבחון הקליני (Pathology & Clinical Diagnostics Workspace v4):
 * מפרידה באופן נקי בין אנטומיה/פיזיולוגיה תקינה לבין פתולוגיה ואבחון קליני,
 * ומארגנת 3 תת-לשוניות:
 * 1. אטלס פתולוגיות ומנגנוני מחלה (8 מצבי PATHOLOGY_OVERLAYS מועשרים)
 * 2. פתופיזיולוגיית הלם ומיקרוסקופ (מארח את PhysiologyLabTab הקיים)
 * 3. אטלס אק״ג (9 קצבים חיים על רשת רפואית) + האזנה בסטטוסקופ (8 קולות מסונתזים)
 */

const SUB_TABS = [
  {
    id: 'explorer',
    label: 'אטלס פתולוגיות ומנגנוני מחלה',
    shortLabel: 'אטלס פתולוגיות (8)',
    icon: Microscope,
    accent: '#f59e0b',
  },
  {
    id: 'shock_lab',
    label: 'פתופיזיולוגיית הלם ומיקרוסקופ',
    shortLabel: 'מעבדת הלם ומיקרוסקופ',
    icon: FlaskConical,
    accent: '#ef4444',
  },
  {
    id: 'diagnostics',
    label: 'אטלס אק״ג (9 קצבים) והאזנה בסטטוסקופ (8 קולות)',
    shortLabel: 'אק״ג (9) וסטטוסקופ (8)',
    icon: Stethoscope,
    accent: '#38bdf8',
  },
];

// Enriched structured pathology knowledge mapped to all 8 PATHOLOGY_OVERLAYS IDs
const PATHOLOGY_ENRICHMENT = {
  normal: {
    categoryHe: 'קו בסיס השוואתי (Baseline)',
    severityLabel: 'פיזיולוגיה תקינה',
    severityColor: '#10b981',
    normalVsPath: {
      normal: 'לחץ פלאורלי שלילי (−5 cmH₂O), זרימה עורקית למינרית, פרפוזיה מוחית CPP ≥ 70 mmHg ומדדים חיוניים מאוזנים.',
      pathological: 'ללא סטייה פתולוגית — משמש עוגן השוואתי לזיהוי שינויים במבנה, בלחץ ובאנטומיית ה-CT וה-3D.',
    },
    etiology:
      'תפקוד מתואם של 12 מערכות הגוף במנגנוני משוב שלילי (הומאוסטזיס) תוך שימור מאזן חמצן, נוזלים וטמפרטורה.',
    pathophysiologySteps: [
      'הסרעפת יוצרת לחץ שלילי דו-צדדי הממלא את הריאות באוויר ושומר על החזר ורידי תקין ללב הימני.',
      'חדר שמאל מזרים ~5.2 ליטר/דקה בלחץ ~120/78 mmHg לפרפוזיה מיטבית של המוח והאיברים.',
      'מחסום הדם-מוח, דוקטרינת מונרו-קלי ואיזון הקרישה הפיזיולוגי נשמרים ללא הפרעה.',
    ],
    diagnostics: {
      imaging: 'צילום חזה ו-CT תקינים: ריאות מאווררות סימטרית, מדיאסטינום מרכזי, חדרי מוח סימטריים ללא דם חופשי.',
      lab: 'pH 7.35–7.45, לקטט < 1.8 mmol/L, המוגלובין תקין, טרופונין שלילי.',
      physical: 'קולות נשימה וזיקולריים שווים דו-צדדית, קולות לב S1/S2 ברורים, מילוי קפילרי < 2 שניות, GCS 15.',
    },
    differentials: [
      { name: 'הלם מפוצה מוקדם (Class I)', clue: 'ל״ד יכול להיראות תקין בתחילה אך מופיעה עלייה קלה בדופק או חרדה.' },
      { name: 'מיסוך חוסמי בטא', clue: 'דופק תקין אינו שולל תת-פרפוזיה בנוטלי Beta-Blockers.' },
    ],
  },
  tension_pneumothorax: {
    categoryHe: 'חזה ונשימה — הלם חסימתי',
    severityLabel: 'חסימתי קריטי',
    severityColor: '#ef4444',
    normalVsPath: {
      normal: 'חלל הפלאורה סגור ובעל לחץ שלילי (−5 עד −8 cmH₂O) המצמיד את הריאה לדופן החזה.',
      pathological: 'שסתום חד-כיווני מכניס אוויר לפלאורה בכל שאיפה ומונע יציאתו → הלחץ הופך חיובי, הריאה קורסת והמדיאסטינום נדחק לצד הנגדי.',
    },
    etiology:
      'חבלת חזה חודרת או קהה עם שבר צלע הקורע את הפלאורה הוויסצרלית, קרע בולה ספונטני, או סיבוך של הנשמה בלחץ חיובי.',
    pathophysiologySteps: [
      'אוויר חודר לחלל הפלאורה דרך מנגנון שסתום חד-כיווני (One-Way Valve) ומצטבר בכל נשימה.',
      'הלחץ הפלאורלי החיובי ממוטט את הריאה בצד הפגוע וגורם להיפוקסמיה חריפה (Shunt).',
      'המדיאסטינום נדחק לצד הנגדי ומעקם את הוורידים הנבובים (SVC/IVC), מה שחונק את ההחזר הוורידי ללב.',
      'צניחת Preload פתאומית גורמת להלם חסימתי מהיר, ירידת תפוקת לב ודום לב מסוג PEA אם לא מנוקז.',
    ],
    diagnostics: {
      imaging: 'אבחנה קלינית — לא מעכבים ל-CT! באולטרסאונד (eFAST): העדר Lung Sliding וסימן Barcode; בצילום: היפר-לוצנטיות ללא כלי דם והסטת מדיאסטינום.',
      lab: 'גזים עורקיים: היפוקסמיה קשה (PaO₂ נמוך), חמצת משולבת (עליית PaCO₂ + לקטט).',
      physical: 'העדר קולות נשימה בצד הפגוע, ניקוש תופי (Hyperresonance), גודש ורידי צוואר (JVD), טכיקרדיה ול״ד נמוך; סטיית קנה מאוחרת.',
    },
    differentials: [
      { name: 'טמפונדה לבבית (Cardiac Tamponade)', clue: 'גם בה יש JVD והלם חסימתי, אך קולות הנשימה דו-צדדיים תקינים וקולות הלב עמומים.' },
      { name: 'המותורקס מסיבי (Massive Hemothorax)', clue: 'העדר קולות נשימה עם עמימות בניקוש (Dullness) ווריד צוואר שטוח עקב אובדן דם.' },
    ],
  },
  epidural_hematoma: {
    categoryHe: 'נוירולוגיה — עליית ICP',
    severityLabel: 'נוירוכירורגי דחוף',
    severityColor: '#dc2626',
    normalVsPath: {
      normal: 'לפי דוקטרינת מונרו-קלי, נפח הגולגולת מאוזן בין מוח (80%), דם (10%) ו-CSF (10%) עם ICP 5–15 mmHg.',
      pathological: 'דימום עורקי מהיר בין עצם הגולגולת לדורה (Dura Mater) מעלה ICP בחדות, פוגע ב-CPP ודוחף את האונה הרקתית להרניאציה.',
    },
    etiology:
      'חבלת ראש צדית באזור ה-Pterion (האזור הדק ביותר בעצם הרקתית) הקורעת את העורק המנינגאלי האמצעי (Middle Meningeal Artery).',
    pathophysiologySteps: [
      'שבר בעצם הרקתית קורע את העורק המנינגאלי האמצעי ומזרים דם עורקי בלחץ גבוה למרווח האפידורלי.',
      'הדורה מופרדת מהגולגולת אך נעצרת בתפרי הגולגולת (Sutures), ונוצרת המטומה בצורת עדשה דו-קמורה.',
      'לאחר "חלון צלול" זמני, מיצוי רזרבת ה-CSF גורם לזינוק אקספוננציאלי ב-ICP וצניחת CPP = MAP − ICP.',
      'לחץ על עצב III גורם להרחבת אישון חד-צדדית (אניסוקוריה), ולחץ על גזע המוח מפעיל את משולש קושינג.',
    ],
    diagnostics: {
      imaging: 'CT ראש ללא חומר ניגוד: צל היפרדנסי (לבן) חד בצורת עדשה (Biconvex / Lentiform) שאינו חוצה קווי תפר, עם אפקט מסה והסטת קו אמצע.',
      lab: 'בדיקות קרישה (INR/PT/PTT), ספירת טסיות וסוג דם; ניטור גלוקוז ואלקטרוליטים למניעת פגיעה שניונית.',
      physical: 'ירידה ב-GCS, אניסוקוריה (אישון מורחב שאינו מגיב בצד הדימום), חולשת צד נגדי, ומשולש קושינג (ל״ד עולה, ברדיקרדיה, נשימה לא סדירה).',
    },
    differentials: [
      { name: 'המטומה סובדורלית (Subdural)', clue: 'מקור ורידי (Bridging Veins), צורת סהרון (Crescent) ב-CT החוצה תפרי גולגולת; שכיחה בקשישים ונוטלי מדללי דם.' },
      { name: 'דימום תת-עכבישי (SAH)', clue: 'כאב ראש פתאומי "החמור בחיים", קשיון עורף ודם מפוזר בציסטרנות הבסיסיות ב-CT.' },
    ],
  },
  stemi_lad: {
    categoryHe: 'קרדיולוגיה — תסמונת כלילית חריפה',
    severityLabel: 'איסכמי אקוטי',
    severityColor: '#f97316',
    normalVsPath: {
      normal: 'העורקים הכליליים (LAD, LCx, RCA) מתמלאים בדיאסטולה ומספקים 65%–75% מיצוי חמצן למיוקרד.',
      pathological: 'קרע רובד טרשתי ויצירת קריש חוסם מלא ב-LAD עוצרים זרימת דם → איסכמיה טרנסמורלית, נמק תאי וסיכון גבוה ל-VF.',
    },
    etiology:
      'קרע או ארוזיה של פלאק טרשתי לא יציב בדופן העורק הכלילי, החושף קולגן ומפעיל צימוד טסיות וקריש פיברין חוסם.',
    pathophysiologySteps: [
      'חסימה מלאה של העורק הכלילי מפסיקה אספקת O₂ וגלוקוז למיטוכונדריה בתאי המיוקרד בתוך שניות.',
      'מעבר לנשימה אנאירובית מוריד ATP, משבש משאבות Na⁺/K⁺ וגורם לדליפת K⁺ ושינוי במתח הממברנה (עליית ST באק״ג).',
      'אזור האיסכמיה מאבד יכולת התכווצות (ירידת SV ו-EF) ויוצר מוקדי אקסטופיה חשמליים העלולים להתדרדר ל-VT/VF.',
      'ללא פתיחת העורק (צנתור PCI), מתפתח נמק בלתי הפיך ("Time is Muscle") תוך שעות.',
    ],
    diagnostics: {
      imaging: 'אק״ג 12 חיבורים: עליית ST ≥ 1–2 מ״מ בחיבורים סמוכים (V1–V4 ב-LAD) עם צניחה רציפרוקלית; אקו לב מדגים הפרעת תנועתיות אזורית.',
      lab: 'עליית טרופונין רגיש (hs-Troponin I/T) בדינמיקה עולה; CK-MB מוגבר.',
      physical: 'כאב חזה לוחץ/שורף >20 דק׳ המקרין לזרוע שמאל/לסת/גב, הזעה קרה (Diaphoresis), בחילה וחרדה; לעיתים קולות חרחור בבצקת ריאות.',
    },
    differentials: [
      { name: 'דיסקציה של אבי העורקים (Aortic Dissection)', clue: 'כאב "קורע" פתאומי המקרין בין השכמות עם פער בל״ד בין שתי הזרועות.' },
      { name: 'תסחיף ריאתי (Pulmonary Embolism)', clue: 'קוצר נשימה חד, טכיקרדיה, כאב פלאוריטי והיפוקסמיה ללא עליית ST טיפוסית.' },
    ],
  },
  splenic_rupture: {
    categoryHe: 'בטן ולימפה — דימום פנימי סמוי',
    severityLabel: 'היפוולמי חמור',
    severityColor: '#b91c1c',
    normalVsPath: {
      normal: 'הטחול עטוף בקופסית דקה עשירה בכלי דם ומסנן דם בכמות של ~300 מ״ל/דקה במערכת סגורה.',
      pathological: 'קרע ברקמת הטחול או הקופסית מזרים מאות מ״ל דם ישירות לחלל הצפק (Hemoperitoneum) ללא סימן חיצוני.',
    },
    etiology:
      'חבלת בטן קהה בבטן שמאלית עליונה (תאונת דרכים, נפילה, מכה בצלעות 9–11 משמאל) או קרע ספונטני בטחול מוגדל.',
    pathophysiologySteps: [
      'כוח קהה שובר צלעות תחתונות שמאליות או דוחס את רקמת הטחול הספוגית ויוצר קרע פרנכימלי/קופסיתי.',
      'דם נאגר בחלל הצפק ומגרה את הסרעפת השמאלית (כאב מוקרן לכתף שמאל דרך עצב הפרניק — סימן קר).',
      'איבוד נפח תוך-כלי מוריד Preload ו-SV; המערכת הסימפתטית מכווצת כלי דם היקפיים ומאיצה דופק.',
      'בהמשך דה-קומפנסציה: צניחת ל״ד, חמצת לקטית ו"משולש המוות" (היפותרמיה, חמצת וקואגולופתיה).',
    ],
    diagnostics: {
      imaging: 'אולטרסאונד FAST: נוזל חופשי כהה בכיס מוריסון, בחלל הספלנו-רנלי ובאגן; בחולה יציב — CT בטן עם חומר ניגוד (Blush עורקי).',
      lab: 'ירידת המוגלובין/המטוקריט (יכול להיות תקין בשעה הראשונה!), עליית לקטט ובייס-אקסס שלילי.',
      physical: 'רגישות וקשיחות (Guarding) בבטן שמאלית עליונה, סימן קר (כאב כתף שמאל), עור חיוור וקר, טכיקרדיה ולחץ דופק צר.',
    },
    differentials: [
      { name: 'קרע כבד (Hepatic Laceration)', clue: 'רגישות בבטן ימנית עליונה (RUQ) וחבלת צלעות תחתונות מימין.' },
      { name: 'קרע הריון חוץ-רחמי (Ectopic Pregnancy)', clue: 'אישה בגיל הפוריות עם כאב בטן תחתונה, דימום תוך-בטני והלם היפוולמי.' },
    ],
  },
  femur_fracture: {
    categoryHe: 'שלד וכלי דם — אובדן דם מדורי',
    severityLabel: 'וסקולרי-אורתופדי',
    severityColor: '#ef4444',
    normalVsPath: {
      normal: 'עצם הירך (Femur) מוגנת במדורי שריר גדולים וצמודה לעורק הפמורלי השטחי והעמוק.',
      pathological: 'שבר קנה הירך קורע כלי דם פנים-עצמיים ושריריים — מדור הירך מסוגל "להחביא" 1.0–1.5 ליטר דם פנימית.',
    },
    etiology:
      'חבלת אנרגיה גבוהה (תאונת אופנוע/רכב, נפילה מגובה) או שבר פתולוגי/אוסטאופורוטי בגיל המבוגר.',
    pathophysiologySteps: [
      'שבירת קנה עצם הירך מפעילה את שרירי הארבע-ראשי והמותן-כסל, המושכים את שברי העצם ויוצרים קיצור וסיבוב חיצוני.',
      'קצוות העצם החדים פוצעים את עורקי העצם המזינים ולעיתים את העורק הפמורלי, ויוצרים המטומה תוך-מדורית ענקית.',
      'איבוד 1–1.5 ליטר דם לתוך הירך (ועד 2.5 ליטר בשבר דו-צדדי) מדרדר במהירות להלם היפוולמי Class II–III.',
      'סיבוכים אפשריים: תסחיף שומן (Fat Embolism), תסמונת מדור או איסכמיה דיסטלית לכף הרגל.',
    ],
    diagnostics: {
      imaging: 'צילום רנטגן AP וצדדי של הירך והאגן; בחשד לפגיעה עורקית — CT אנגיוגרפיה (CTA) להערכת העורק הפמורלי.',
      lab: 'ספירת דם, לקטט, CPK (הערכת פירוק שריר / רבדומיוליזיס) ותפקודי קרישה.',
      physical: 'עיוות בולט, קיצור וסיבוב חיצוני של הגפה, נפיחות מתוחה בירך; חובה להעריך CMS — דופק דורסליס פדיס, חום צבע ותחושה!',
    },
    differentials: [
      { name: 'שבר אגן לא יציב (Pelvic Ring Fracture)', clue: 'אובדן דם רטרופריטונאלי עצום (>2 ליטר) עם רגישות ואי-יציבות באגן.' },
      { name: 'פריקת מפרק ירך אחורית', clue: 'קיצור עם סיבוב פנימי (Internal Rotation) ואדוקציה, ללא תנועה באמצע עצם הירך.' },
    ],
  },
  airway_obstruction: {
    categoryHe: 'דרכי אוויר עליונות — היפוקסיה חריפה',
    severityLabel: 'חסימת אוויר מיידית',
    severityColor: '#a855f7',
    normalVsPath: {
      normal: 'הגלוטיס ומיתרי הקול פתוחים לרווחה בשאיפה; זרימת האוויר למינרית ושקטה.',
      pathological: 'גוף זר או בצקת אלרגית מצרים את הקוטר; לפי חוק פואזיי (R ∝ 1/r⁴), צמצום רדיוס בחצי מעלה התנגדות פי 16!',
    },
    etiology:
      'שאיפת גוף זר (מזון/צעצוע) הנתקע בגלוטיס, או בצקת אנגיואדמה/אנפילקסיס מהפרשת היסטמין בתגובה אלרגית חריפה.',
    pathophysiologySteps: [
      'חסימה מכנית או בצקת תת-רירית בלרינקס מצרה בחדות את פתח מיתרי הקול.',
      'זרימת האוויר הופכת מערבולתית ומפיקה צליל שאיפתי גבוה וצורמני — סטרידור (Stridor).',
      'אוורור נאדיתי (V_A) צונח לאפס → PaO₂ צונח ו-PaCO₂ מזנק בתוך 2–4 דקות (חמצת נשימתית חריפה).',
      'היפוקסיה מוחית ולבבית מובילה לאיבוד הכרה ודום לב היפוקסי אם החסימה אינה מוסרת.',
    ],
    diagnostics: {
      imaging: 'אבחנה קלינית מיידית! במצב יציב חלקי: לרינגוסקופיה ישירה או צילום צוואר צדדי (סימן אגודל באפיגלוטיטיס).',
      lab: 'ניטור SpO₂ וגזים עורקיים (עליית PaCO₂ מאוחרת מעידה על תשישות נשימתית); באנפילקסיס — עליית טריפטאז.',
      physical: 'סטרידור שאיפתי, שימוש בשרירי עזר, רטרקציות בין-צלעיות, אי-יכולת לדבר/להשתעל, כחלון מרכזי וחרדה קיצונית.',
    },
    differentials: [
      { name: 'התקף אסתמה חמור (Status Asthmaticus)', clue: 'חסימה בדרכי אוויר תחתונות → צפצופים נשיפתיים (Wheezing) ולא סטרידור שאיפתי.' },
      { name: 'אפיגלוטיטיס חריפה / קרופ', clue: 'חום, ריור, קושי בבליעה וישיבת "חצובה" (Tripod Position) ללא היסטוריה של שאיפת מזון.' },
    ],
  },
  aortocaval_compression: {
    categoryHe: 'מיילדות והמודינמיקה — תסמונת IVC',
    severityLabel: 'המודינמי הפיך',
    severityColor: '#ec4899',
    normalVsPath: {
      normal: 'הווריד הנבוב התחתון (IVC) מחזיר ~70% מדם הגוף התחתון ללא התנגדות אל העלייה הימנית.',
      pathological: 'לאחר שבוע 20 להיריון, שכיבה על הגב מצמידה את הרחם הכבד ל-IVC ולעורק האאורטה וחותכת עד 30% מתפוקת הלב.',
    },
    etiology:
      'מנח שכיבה אפרקדן (Supine) בהיריון מתקדם (>20 שבועות, כאשר גובה הרחם מעל הטבור) הדוחס את כלי הדם הרטרופריטונאליים על עמוד השדרה.',
    pathophysiologySteps: [
      'הרחם ההריוני הכבד נשען ישירות על ה-IVC (הנמצא מימין לקו האמצע) בעל הדופן הדקה והלחץ הנמוך.',
      'ההחזר הוורידי (Preload) ללב הימני צונח בכ-25%–30% בתוך דקות ספורות.',
      'תפוקת הלב ולחץ הדם האימהי יורדים (Supine Hypotensive Syndrome) וגורמים סחרחורת, חיוורון ובחילה.',
      'במקביל, ירידת הפרפוזיה העורקית לשליה מפחיתה אספקת חמצן לעובר — תופעה הפיכה מיידית בהסטת הרחם שמאלה!',
    ],
    diagnostics: {
      imaging: 'אולטרסאונד דופלר/הדמיה מדגימים קריסת לומן ה-IVC במנח גב ופתיחתו המלאה בהטיה שמאלה 15°–30°.',
      lab: 'במצב ממושך: סימני תת-פרפוזיה שלייתית ושינויים בניטור דופק העובר (CTG).',
      physical: 'ירידת SBP > 15–20 mmHg או דופק מואץ תוך דקות משכיבה על הגב, סחרחורת והזעה — ושיפור דרמטי מיידי בהסטת רחם שמאלה (LUD).',
    },
    differentials: [
      { name: 'היפרדות שליה (Placental Abruption)', clue: 'כאב בטן חד, רחם נוקשה "כקרש" ודימום סמוי/גלוי שאינם משתפרים מהטיה בלבד.' },
      { name: 'תסחיף מי שפיר / ריאתי', clue: 'היפוקסיה פתאומית קשה וקריסה לבבית-נשימתית חריפה.' },
    ],
  },
};

// =========================================================================
// 9 Live ECG Rhythms Data
// =========================================================================
const ECG_RHYTHMS = [
  {
    id: 'sinus',
    engineKey: 'sinus',
    bpm: 72,
    phaseRate: 1.2,
    nameHe: 'קצב סינוס תקין (NSR)',
    en: 'Normal Sinus Rhythm',
    urgency: 'תקין',
    urgencyColor: '#10b981',
    rateText: '60–100 פעימות/דקה, סדיר לחלוטין',
    pWave: 'חיובי ואחיד לפני כל QRS (יחס 1:1)',
    prInterval: '0.12–0.20 שניות (3–5 משבצות קטנות)',
    qrsWidth: 'צר (< 0.12 שניות)',
    stSegment: 'איזואלקטרי (על קו הבסיס)',
    mechanism:
      'קשר הסינוס (SA Node) בעלייה הימנית קוצב סדיר → הולכה דרך קשר AV → צרור היס וסיבי פורקינייה לחדרים.',
    significance:
      'משקף פעילות חשמלית ומכנית מתואמת ותקינה; משמש קו הבסיס להשוואת כל הפרעות הקצב.',
  },
  {
    id: 'sinus_tachy',
    engineKey: 'sinus',
    bpm: 134,
    phaseRate: 2.23,
    nameHe: 'סינוס טכיקרדיה (Sinus Tachycardia)',
    en: 'Sinus Tachycardia',
    urgency: 'תגובתי / דורש בירור',
    urgencyColor: '#f59e0b',
    rateText: '101–150 פעימות/דקה, סדיר',
    pWave: 'תקין לפני כל QRS (לעיתים קרוב לגל T הקודם)',
    prInterval: 'תקין (0.12–0.20 שניות)',
    qrsWidth: 'צר (< 0.12 שניות)',
    stSegment: 'איזואלקטרי (לעיתים צניחה קלה במאמץ)',
    mechanism:
      'האצת קצב הירי הפיזיולוגי של קשר SA עקב גירוי סימפתטי מוגבר או ירידה בטונוס הוואגאלי.',
    significance:
      'בדרך כלל תגובה מפצה לגורם בסיסי: מאמץ, חום, כאב, חרדה, התייבשות, היפוקסיה, אנמיה או הלם מוקדם — מטפלים בגורם!',
  },
  {
    id: 'sinus_brady',
    engineKey: 'sinus',
    bpm: 44,
    phaseRate: 0.73,
    nameHe: 'סינוס ברדיקרדיה (Sinus Bradycardia)',
    en: 'Sinus Bradycardia',
    urgency: 'מעקב / תסמיני',
    urgencyColor: '#38bdf8',
    rateText: '< 60 פעימות/דקה, סדיר',
    pWave: 'חיובי ותקין לפני כל QRS',
    prInterval: 'תקין (0.12–0.20 שניות)',
    qrsWidth: 'צר (< 0.12 שניות)',
    stSegment: 'איזואלקטרי',
    mechanism:
      'האטת קצב הירי של קשר SA עקב טונוס וגאלי גבוה (בספורטאים או בשינה), תרופות (חוסמי בטא), או עליית ICP.',
    significance:
      'שכיח ותקין בספורטאי סבולת במנוחה; פתולוגי כאשר מלווה בסחרחורת, תת-ל״ד, ירידה בהכרה או כחלק ממשולש קושינג.',
  },
  {
    id: 'afib',
    engineKey: 'afib',
    bpm: 112,
    phaseRate: 1.75,
    nameHe: 'פרפור עליות (AFib)',
    en: 'Atrial Fibrillation',
    urgency: 'דורש הערכה קלינית',
    urgencyColor: '#f59e0b',
    rateText: 'לא סדיר באופן כאוטי (Irregularly Irregular)',
    pWave: 'חסרים! במקומם גלי f רועדים על קו הבסיס',
    prInterval: 'לא ניתן למדידה',
    qrsWidth: 'צר בדרך כלל (< 0.12 שניות)',
    stSegment: 'משתנה לפי רקע איסכמי',
    mechanism:
      'מאות מוקדי עירור חשמליים כאוטיים בעליות (350–600/דקה) המועברים באופן אקראי דרך מסנן קשר AV אל החדרים.',
    significance:
      'אובדן "בעיטת העלייה" (~20% ממילוי הלב) ועמידת דם באוזנית העלייה השמאלית → סיכון גבוה להיווצרות קרישים ושבץ מוחי.',
  },
  {
    id: 'svt',
    engineKey: 'svt',
    bpm: 175,
    phaseRate: 1.38,
    nameHe: 'טכיקרדיה על-חדרית (SVT)',
    en: 'Supraventricular Tachycardia',
    urgency: 'דחוף',
    urgencyColor: '#fb923c',
    rateText: '150–220 פעימות/דקה, סדיר מאוד',
    pWave: 'מוסתר לרוב בתוך QRS או גל T הקודם',
    prInterval: 'לא מזוהה בבירור',
    qrsWidth: 'צר (< 0.12 שניות)',
    stSegment: 'לעיתים צניחה קלה משנית לקצב המהיר',
    mechanism:
      'מעגל כניסה חוזרת (Re-entry) מהיר סביב קשר AV (AVNRT) או נתיב עוקף (AVRT) המקצר את זמן הדיאסטולה.',
    significance:
      'זמן מילוי דיאסטולי קצר מדי מוריד SV וגורם לפלפיטציות, קוצר נשימה ולעיתים ירידת לחץ דם.',
  },
  {
    id: 'stemi',
    engineKey: 'stemi',
    bpm: 96,
    phaseRate: 1.6,
    nameHe: 'אוטם חד עם עליית ST (STEMI)',
    en: 'ST-Elevation Myocardial Infarction',
    urgency: 'חירום קרדיאלי',
    urgencyColor: '#ef4444',
    rateText: 'לרוב 80–110 פעימות/דקה (סינוס)',
    pWave: 'קיים ותקין לפני כל QRS',
    prInterval: 'תקין (0.12–0.20 שניות)',
    qrsWidth: 'צר (עשויים להופיע גלי Q פתולוגיים בהמשך)',
    stSegment: 'עליית ST קמורה מובהקת ("מצבה" / Tombstone)',
    mechanism:
      'איסכמיה טרנסמורלית חריפה יוצרת זרם פציעה (Injury Current) בין רקמת מיוקרד תקינה לרקמה חסומת-עורק.',
    significance:
      'מצביע על חסימה מלאה של עורק כלילי — דורש רה-פרפוזיה מיידית (PCI) וניטור רציף מחשש ל-VT/VF.',
  },
  {
    id: 'pvt',
    engineKey: 'pvt',
    bpm: 180,
    phaseRate: 1.25,
    nameHe: 'טכיקרדיה חדרית (VT)',
    en: 'Ventricular Tachycardia',
    urgency: 'קריטי / בר-שוק (ללא דופק)',
    urgencyColor: '#ef4444',
    rateText: '150–250 פעימות/דקה, סדיר ורחב',
    pWave: 'דיסוציאציה AV (ללא קשר ל-QRS)',
    prInterval: 'אין',
    qrsWidth: 'רחב מאוד (> 0.12–0.16 שניות, מונומורפי)',
    stSegment: 'משולב בקומפלקס הרחב (דיסקורדנטי)',
    mechanism:
      'מוקד אקטופי או מעגל Re-entry בתוך שריר החדר עצמו העוקף את מערכת ההולכה המהירה היס-פורקינייה.',
    significance:
      'התכווצות חדרית מהירה ולא מתואמת ממוטטת את תפוקת הלב; VT ללא דופק (pVT) היא הפרעת קצב קטלנית וברת-שוק!',
  },
  {
    id: 'vf',
    engineKey: 'vf',
    bpm: 0,
    phaseRate: 1.4,
    nameHe: 'פרפור חדרים (VF)',
    en: 'Ventricular Fibrillation',
    urgency: 'דום לב — בר-שוק מיידי!',
    urgencyColor: '#dc2626',
    rateText: 'כאוטי לחלוטין — ללא דופק מישושי',
    pWave: 'אין',
    prInterval: 'אין',
    qrsWidth: 'אין קומפלקסים מזוהים — גלים לא סדירים משתנים',
    stSegment: 'אין',
    mechanism:
      'פעילות חשמלית כאוטית מפורקת במיוקרד החדרי — סיבי הלב רועדים ללא כל התכווצות משאבתית יעילה.',
    significance:
      'הסיבה השכיחה ביותר לדום לב פתאומי במבוגרים; רק דפיברילציה מהירה מאפסת את הסיבים להשבת קצב מאורגן.',
  },
  {
    id: 'asystole',
    engineKey: 'asystole',
    bpm: 0,
    phaseRate: 1.0,
    nameHe: 'אסיסטולה (Asystole)',
    en: 'Asystole (Flatline)',
    urgency: 'דום לב — אינו בר-שוק',
    urgencyColor: '#94a3b8',
    rateText: '0 פעימות/דקה (העדר פעילות חשמלית)',
    pWave: 'אין',
    prInterval: 'אין',
    qrsWidth: 'אין — קו איזואלקטרי שטוח',
    stSegment: 'אין',
    mechanism:
      'דממה אלקטרופיזיולוגית מוחלטת של שריר הלב (לרוב שלב סופני לאחר VF ממושך, היפוקסיה קשה או היפוולמיה קיצונית).',
    significance:
      'אינה מגיבה לשוק חשמלי (אין פעילות כאוטית לאפס); מחייבת אימות חיבורים וטיפול בסיבות הפיכות (H׳s & T׳s).',
  },
];

// =========================================================================
// 8 Synthesized Stethoscope Auscultation Patterns
// =========================================================================
const STETHOSCOPE_SOUNDS = [
  {
    id: 'heart_normal',
    audioPattern: 'heart_normal',
    group: 'קולות לב',
    icon: HeartPulse,
    accent: '#10b981',
    nameHe: 'קולות לב תקינים (S1 / S2)',
    en: 'Normal Heart Sounds ("Lub-Dub")',
    landmark: 'מרווח בין-צלעי 5 שמאל קו אמצע-עצם בריח (אפקס / מיטרלי) ומרווח 2 ימין/שמאל',
    character: 'קצבי, חד וברור (~72/דקה): S1 נמוך וארוך יותר ("לאב"), S2 גבוה וקצר ("דאב").',
    mechanism: 'S1 נוצר מסגירת מסתמי AV (מיטרלי וטריקוספידלי) בתחילת הסיסטולה; S2 מסגירת מסתמי אאורטה וריאה.',
    clue: 'בסיס תקין להשוואה; נשללת טמפונדה משמעותית או הפרעת קצב סוערת.',
  },
  {
    id: 'heart_tachy',
    audioPattern: 'heart_tachy',
    group: 'קולות לב',
    icon: HeartPulse,
    accent: '#f59e0b',
    nameHe: 'טכיקרדיה לבבית מואצת',
    en: 'Tachycardic Heart Sounds (>120 bpm)',
    landmark: 'גבול שמאלי של הסטרנום ומרווח בין-צלעי 5 (אפקס)',
    character: 'קצב מהיר מאוד עם קיצור בולט של המרווח הדיאסטולי בין S2 ל-S1 הבא.',
    mechanism: 'גירוי סימפתטי (קטכולאמינים) או מוקד על-חדרי מואץ המקצר את משך המילוי הדיאסטולי.',
    clue: 'סימן מוקדם ורגיש לעקה פיזיולוגית: חום, כאב, היפוקסיה, אנמיה או הלם היפוולמי מפוצה.',
  },
  {
    id: 'heart_muffled',
    audioPattern: 'heart_muffled',
    group: 'קולות לב',
    icon: HeartPulse,
    accent: '#ef4444',
    nameHe: 'קולות לב עמומים ומרוחקים',
    en: 'Muffled / Distant Heart Sounds',
    landmark: 'כל 4 נקודות ההאזנה הפרה-קורדיאליות (אפקס ובסיס הלב)',
    character: 'חלשים, עמומים ונשמעים "ממרחק", לעיתים מלווים בטכיקרדיה.',
    mechanism: 'הצטברות נוזל או דם בשק הפריקרד (תפליט פריקרדיאלי / טמפונדה) בולעת ומעמעמת את גלי הקול.',
    clue: 'מרכיב מרכזי במשולש בק (Beck׳s Triad): קולות לב עמומים + גודש ורידי צוואר + ירידת ל״ד!',
  },
  {
    id: 'normal_lung',
    audioPattern: 'normal_lung',
    group: 'קולות נשימה',
    icon: Wind,
    accent: '#2dd4bf',
    nameHe: 'נשימה וזיקולרית תקינה',
    en: 'Normal Vesicular Breath Sounds',
    landmark: 'שדות הריאה ההיקפיים דו-צדדית (קדמית ואחורית — פסגות ובסיסים)',
    character: 'רחש רך, נמוך ומתמשך בשאיפה, ונשיפה קצרה ושקטה יותר ללא רעשים מוספים.',
    mechanism: 'זרימת אוויר חופשית דרך סמפונות ונאדיות פתוחות לרווחה בשני צדי החזה.',
    clue: 'מאשר אוורור סימטרי תקין ושולל חסימה מלאה או קריסת ריאה אזורית.',
  },
  {
    id: 'wheezing',
    audioPattern: 'wheezing',
    group: 'קולות נשימה',
    icon: Wind,
    accent: '#38bdf8',
    nameHe: 'צפצופים נשיפתיים (Wheezing)',
    en: 'Expiratory Musical Wheezing',
    landmark: 'היקף שדות הריאה דו-צדדית (בולט במיוחד בנשיפה מוארכת)',
    character: 'צליל מוזיקלי, רציף וגבוה-טון המופיע בעיקר בשלב הנשיפה.',
    mechanism: 'כיווץ שריר חלק בברונכיולות (ברונכוספזם) ובצקת רירית היוצרים רטט אווירודינמי במעבר אוויר מוצר.',
    clue: 'מאפיין אסתמה, החמרת COPD או תגובה אנפילקטית עם מעורבות דרכי אוויר תחתונות.',
  },
  {
    id: 'crackles',
    audioPattern: 'crackles',
    group: 'קולות נשימה',
    icon: Wind,
    accent: '#60a5fa',
    nameHe: 'חרחורים עדינים (Crackles / Rales)',
    en: 'Fine Inspiratory Crackles',
    landmark: 'בסיסי הריאות מאחור (Posterior Basal Fields) — דו-צדדי או ממוקד',
    character: 'פיצפוצים קצרים, עדינים ולא-רציפים בסוף השאיפה (כמו הפרדת סקוץ׳ או חיכוך שיער).',
    mechanism: 'פתיחה פתאומית של נאדיות וברונכיולות קטנות שנדבקו עקב נוזל בצקתי או תפליט דלקתי.',
    clue: 'דו-צדדי בבסיסים → חשד לבצקת ריאות / אי-ספיקת לב שמאל; ממוקד באונה אחת → דלקת ריאות.',
  },
  {
    id: 'stridor',
    audioPattern: 'stridor',
    group: 'קולות נשימה',
    icon: Wind,
    accent: '#a855f7',
    nameHe: 'סטרידור שאיפתי (Stridor)',
    en: 'Inspiratory High-Pitched Stridor',
    landmark: 'מעל הצוואר הקדמי (קנה הנשימה והגרון) — לעיתים נשמע גם ללא סטטוסקופ!',
    character: 'צליל צורמני, חד וגבוה במיוחד בזמן השאיפה.',
    mechanism: 'זרימת אוויר מערבולתית במהירות גבוהה דרך היצרות חמורה בלרינקס או בקנה העליון.',
    clue: 'דגל אדום לאיום מיידי על נתיב האוויר: בצקת אלרגית (אנפילקסיס), גוף זר חלקי או קרופ חמור!',
  },
  {
    id: 'absent_breath',
    audioPattern: 'absent_lung',
    group: 'קולות נשימה',
    icon: Wind,
    accent: '#ef4444',
    nameHe: 'העדר כניסת אוויר (Silent Hemithorax)',
    en: 'Absent / Severely Diminished Breath Sounds',
    landmark: 'השוואת צד ימין מול שמאל באזור הקדמי-עליון (מרווח 2) ובאקסילה',
    character: 'שקט כמעט מוחלט בצד אחד לעומת נשימה תקינה בצד השני (או שקט דו-צדדי ב-"Silent Chest").',
    mechanism: 'אוויר או דם בחלל הפלאורה מנתקים את הריאה מדופן החזה ומונעים התפשטות ומעבר קול.',
    clue: 'חד-צדדי + היפוקסיה/הלם → חשד חזק לחזה אוויר בלחץ (Tension Pneumothorax) או המותורקס מסיבי!',
  },
];

export default function PathologyWorkspaceTab({
  readingDepth = 'student',
  onChangeReadingDepth,
  physiologyRef = null,
  livePhysiology = null,
  gender = 'male',
  onOpen3DPathology,
  onLaunchEmergencyPractice,
  initialSubTab = null,
  initialSubTabSeq = 0,
}) {
  const [subTab, setSubTab] = useState(initialSubTab || 'explorer');

  useEffect(() => {
    if (initialSubTab && ['explorer', 'shock_lab', 'diagnostics'].includes(initialSubTab)) {
      setSubTab(initialSubTab);
    }
  }, [initialSubTab, initialSubTabSeq]);
  const [selectedPathologyId, setSelectedPathologyId] = useState(
    PATHOLOGY_OVERLAYS[1]?.id || PATHOLOGY_OVERLAYS[0]?.id || 'tension_pneumothorax'
  );
  const [selectedEcgId, setSelectedEcgId] = useState('sinus');
  const [ecgPlaying, setEcgPlaying] = useState(true);
  const [ecgPaperMode, setEcgPaperMode] = useState('dark'); // 'dark' | 'pink'
  const [activeSoundId, setActiveSoundId] = useState(null);
  const [selectedSoundId, setSelectedSoundId] = useState('heart_normal');

  const ecgCanvasRef = useRef(null);
  const soundTimerRef = useRef(null);

  const resolvedLivePhysiology =
    livePhysiology || physiologyRef?.current || physiologyRef || null;

  const activeOverlay = useMemo(
    () =>
      PATHOLOGY_OVERLAYS.find((p) => p.id === selectedPathologyId) ||
      PATHOLOGY_OVERLAYS[0],
    [selectedPathologyId]
  );

  const activeEnrichment =
    PATHOLOGY_ENRICHMENT[activeOverlay?.id] || PATHOLOGY_ENRICHMENT.normal;

  const activeEcg = useMemo(
    () => ECG_RHYTHMS.find((r) => r.id === selectedEcgId) || ECG_RHYTHMS[0],
    [selectedEcgId]
  );

  const activeSound = useMemo(
    () =>
      STETHOSCOPE_SOUNDS.find((s) => s.id === selectedSoundId) ||
      STETHOSCOPE_SOUNDS[0],
    [selectedSoundId]
  );

  // Cleanup active stethoscope highlight timer on unmount
  useEffect(() => {
    return () => {
      if (soundTimerRef.current) clearTimeout(soundTimerRef.current);
    };
  }, []);

  const handlePlayStethoscope = (sound) => {
    setSelectedSoundId(sound.id);
    setActiveSoundId(sound.id);
    clinicalAudio.playStethoscopeSound(sound.audioPattern);
    if (soundTimerRef.current) clearTimeout(soundTimerRef.current);
    soundTimerRef.current = setTimeout(() => {
      setActiveSoundId(null);
      soundTimerRef.current = null;
    }, 2450);
  };

  // =========================================================================
  // Live Animated ECG Canvas (Ring-buffer sweep on medical grid)
  // =========================================================================
  useEffect(() => {
    if (subTab !== 'diagnostics') return;
    const canvas = ecgCanvasRef.current;
    if (!canvas) return;

    const W = 720;
    const H = 200;
    const dpr = typeof window !== 'undefined' ? Math.min(2, window.devicePixelRatio || 1) : 1;
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Pre-populate smooth scrolling trace buffer (240 points = 4.0 seconds at 60Hz)
    const numSamples = 240;
    const samples = new Float32Array(numSamples);
    let phase = 0;
    const dtSample = 1 / 60;
    for (let i = 0; i < numSamples; i++) {
      phase += dtSample * activeEcg.phaseRate;
      samples[i] = computeEcgRhythmSample(phase, activeEcg.engineKey, 0);
    }

    let head = 0;
    let rafId = 0;
    let lastTs = performance.now();
    let accum = 0;

    const render = (now) => {
      const dt = Math.min(0.05, (now - lastTs) / 1000);
      lastTs = now;

      if (ecgPlaying) {
        accum += dt;
        while (accum >= dtSample) {
          accum -= dtSample;
          phase += dtSample * activeEcg.phaseRate;
          samples[head] = computeEcgRhythmSample(phase, activeEcg.engineKey, 0);
          head = (head + 1) % numSamples;
        }
      }

      const isPink = ecgPaperMode === 'pink';
      ctx.fillStyle = isPink ? '#26131c' : '#070e1b';
      ctx.fillRect(0, 0, W, H);

      // Fine 1mm grid (12px) and major 5mm grid (60px)
      const minor = 12;
      const major = 60;
      ctx.lineWidth = 1;
      ctx.strokeStyle = isPink
        ? 'rgba(244, 114, 182, 0.14)'
        : 'rgba(56, 189, 248, 0.08)';
      for (let x = 0; x <= W; x += minor) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, H);
        ctx.stroke();
      }
      for (let y = 0; y <= H; y += minor) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(W, y);
        ctx.stroke();
      }

      ctx.strokeStyle = isPink
        ? 'rgba(244, 114, 182, 0.34)'
        : 'rgba(56, 189, 248, 0.2)';
      for (let x = 0; x <= W; x += major) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, H);
        ctx.stroke();
      }
      for (let y = 0; y <= H; y += major) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(W, y);
        ctx.stroke();
      }

      // Isoelectric baseline
      const baseY = H * 0.58;
      const scaleY = H * 0.36;

      // Calibration pulse (1 mV) on left
      ctx.strokeStyle = isPink ? '#fda4af' : '#4ade80';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(10, baseY);
      ctx.lineTo(18, baseY);
      ctx.lineTo(18, baseY - 36);
      ctx.lineTo(30, baseY - 36);
      ctx.lineTo(30, baseY);
      ctx.lineTo(36, baseY);
      ctx.stroke();

      // Sweep ECG trace with tiny erase gap ahead of head (authentic hospital monitor feel)
      const startX = 44;
      const traceW = W - startX - 10;
      const gapWidth = 9;

      ctx.strokeStyle = isPink ? '#fb7185' : '#22c55e';
      ctx.lineWidth = 2.4;
      ctx.shadowColor = isPink ? 'rgba(251,113,133,0.45)' : 'rgba(34,197,94,0.55)';
      ctx.shadowBlur = 6;

      let drawing = false;
      ctx.beginPath();
      for (let i = 0; i < numSamples; i++) {
        const distAhead = (i - head + numSamples) % numSamples;
        if (distAhead < gapWidth) {
          if (drawing) {
            ctx.stroke();
            ctx.beginPath();
            drawing = false;
          }
          continue;
        }
        const x = startX + (i / (numSamples - 1)) * traceW;
        const y = baseY - samples[i] * scaleY;
        if (!drawing) {
          ctx.moveTo(x, y);
          drawing = true;
        } else {
          ctx.lineTo(x, y);
        }
      }
      if (drawing) ctx.stroke();
      ctx.shadowBlur = 0;

      // Bright beam dot at head
      const headIdx = (head - 1 + numSamples) % numSamples;
      const hx = startX + (headIdx / (numSamples - 1)) * traceW;
      const hy = baseY - samples[headIdx] * scaleY;
      ctx.fillStyle = isPink ? '#ffe4e6' : '#bbf7d0';
      ctx.beginPath();
      ctx.arc(hx, hy, 3.6, 0, Math.PI * 2);
      ctx.fill();

      // Top overlay telemetry
      ctx.fillStyle = isPink ? '#fbcfe8' : '#86efac';
      ctx.font = 'bold 11px monospace';
      ctx.textAlign = 'left';
      ctx.fillText(`LEAD II  •  25 mm/s  •  10 mm/mV`, 14, 18);

      ctx.textAlign = 'right';
      ctx.fillStyle = activeEcg.urgencyColor;
      ctx.font = 'bold 13px monospace';
      ctx.fillText(
        activeEcg.bpm > 0 ? `HR ${activeEcg.bpm} bpm` : `HR ---`,
        W - 14,
        19
      );

      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, [subTab, activeEcg, ecgPlaying, ecgPaperMode]);

  return (
    <div
      className="v4-pathology-root"
      dir="rtl"
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: '16px',
        color: '#e2e8f0',
      }}
    >
      {/* Top Banner */}
      <header
        className="v4-pathology-header"
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '12px',
          flexWrap: 'wrap',
          padding: '16px 20px',
          borderRadius: '16px',
          background: 'linear-gradient(135deg, #1a1728 0%, #111b2e 55%, #0b1220 100%)',
          border: '1px solid rgba(245, 158, 11, 0.28)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <div
            style={{
              width: '42px',
              height: '42px',
              borderRadius: '12px',
              background: 'rgba(245, 158, 11, 0.14)',
              border: '1px solid rgba(245, 158, 11, 0.4)',
              color: '#f59e0b',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
            }}
          >
            <AlertTriangle size={22} />
          </div>
          <div>
            <h2 style={{ margin: 0, fontSize: '1.2rem', fontWeight: 800, color: '#f8fafc' }}>
              סביבת פתולוגיה ואבחון קליני
            </h2>
            <p style={{ margin: '2px 0 0', fontSize: '0.84rem', color: '#94a3b8' }}>
              גשר מדעי בין הפיזיולוגיה התקינה לבין מנגנוני מחלה, הלם, אק״ג והאזנה קלינית
            </p>
          </div>
        </div>

        {/* Optional Reading Depth indicator / toggle if parent supplies handler */}
        {onChangeReadingDepth && (
          <div
            role="group"
            aria-label="רמת עומק קריאה"
            style={{
              display: 'inline-flex',
              background: '#09101f',
              border: '1px solid rgba(148, 163, 184, 0.2)',
              borderRadius: '10px',
              padding: '3px',
              gap: '3px',
            }}
          >
            {[
              { id: 'basic', label: 'בסיסי' },
              { id: 'student', label: 'סטודנט' },
              { id: 'academic', label: 'אקדמי' },
            ].map((d) => (
              <button
                key={d.id}
                type="button"
                onClick={() => onChangeReadingDepth(d.id)}
                style={{
                  border: 'none',
                  borderRadius: '7px',
                  padding: '6px 11px',
                  cursor: 'pointer',
                  fontFamily: 'inherit',
                  fontSize: '0.79rem',
                  fontWeight: readingDepth === d.id ? 700 : 500,
                  background:
                    readingDepth === d.id
                      ? 'rgba(245, 158, 11, 0.2)'
                      : 'transparent',
                  color: readingDepth === d.id ? '#fbbf24' : '#94a3b8',
                }}
              >
                {d.label}
              </button>
            ))}
          </div>
        )}
      </header>

      {/* 3 Sub-Tabs Navigation */}
      <nav
        className="v4-pathology-subtabs"
        role="tablist"
        aria-label="מודולי פתולוגיה ואבחון"
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))',
          gap: '10px',
        }}
      >
        {SUB_TABS.map((tab) => {
          const Icon = tab.icon;
          const active = subTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              className={`v4-path-subtab-btn ${active ? 'is-active' : ''}`}
              onClick={() => setSubTab(tab.id)}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '10px',
                padding: '12px 15px',
                borderRadius: '13px',
                textAlign: 'right',
                cursor: 'pointer',
                fontFamily: 'inherit',
                border: active
                  ? `1px solid ${tab.accent}`
                  : '1px solid rgba(148, 163, 184, 0.16)',
                background: active
                  ? 'linear-gradient(135deg, rgba(30, 41, 59, 0.96), rgba(17, 27, 46, 0.96))'
                  : 'rgba(17, 27, 46, 0.65)',
                color: active ? '#f8fafc' : '#cbd5e1',
                boxShadow: active ? `0 0 18px ${tab.accent}24` : 'none',
              }}
            >
              <Icon size={19} style={{ color: tab.accent, flexShrink: 0 }} />
              <span style={{ fontSize: '0.88rem', fontWeight: active ? 800 : 600 }}>
                {tab.label}
              </span>
            </button>
          );
        })}
      </nav>

      {/* ===================================================================== */}
      {/* SUB-TAB 1: PATHOLOGY EXPLORER (8 PATHOLOGY_OVERLAYS ENRICHED)         */}
      {/* ===================================================================== */}
      {subTab === 'explorer' && (
        <div
          className="v4-path-explorer-grid"
          style={{
            display: 'grid',
            gridTemplateColumns: 'minmax(240px, 300px) minmax(0, 1fr)',
            gap: '16px',
            alignItems: 'start',
          }}
        >
          {/* Left/Right Selector List */}
          <aside
            style={{
              background: '#0b1220',
              border: '1px solid rgba(148, 163, 184, 0.18)',
              borderRadius: '16px',
              padding: '12px',
              display: 'flex',
              flexDirection: 'column',
              gap: '8px',
            }}
          >
            <div
              style={{
                fontSize: '0.8rem',
                fontWeight: 700,
                color: '#94a3b8',
                padding: '2px 6px 6px',
                display: 'flex',
                justifyContent: 'space-between',
              }}
            >
              <span>8 שכבות פתולוגיה ({PATHOLOGY_OVERLAYS.length})</span>
              <Layers size={14} />
            </div>

            {PATHOLOGY_OVERLAYS.map((ov) => {
              const selected = ov.id === activeOverlay?.id;
              const info = PATHOLOGY_ENRICHMENT[ov.id];
              return (
                <button
                  key={ov.id}
                  type="button"
                  onClick={() => setSelectedPathologyId(ov.id)}
                  style={{
                    textAlign: 'right',
                    padding: '10px 12px',
                    borderRadius: '12px',
                    cursor: 'pointer',
                    fontFamily: 'inherit',
                    border: selected
                      ? `1px solid ${ov.color}`
                      : '1px solid rgba(148, 163, 184, 0.14)',
                    background: selected
                      ? `linear-gradient(135deg, ${ov.color}22, rgba(17, 27, 46, 0.92))`
                      : 'rgba(17, 27, 46, 0.72)',
                    color: selected ? '#f8fafc' : '#cbd5e1',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '4px',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '6px' }}>
                    <span
                      style={{
                        width: '9px',
                        height: '9px',
                        borderRadius: '999px',
                        background: ov.color,
                        flexShrink: 0,
                      }}
                    />
                    <span style={{ fontSize: '0.72rem', color: '#94a3b8', flex: 1 }}>
                      {info?.categoryHe || 'פתולוגיה'}
                    </span>
                  </div>
                  <div style={{ fontSize: '0.88rem', fontWeight: selected ? 800 : 600, lineHeight: 1.35 }}>
                    {ov.nameHe}
                  </div>
                </button>
              );
            })}
          </aside>

          {/* Main Enriched Pathology Detail Card */}
          {activeOverlay && (
            <article
              style={{
                background: '#0b1220',
                border: `1px solid ${activeOverlay.color}44`,
                borderRadius: '16px',
                padding: '20px 22px',
                display: 'flex',
                flexDirection: 'column',
                gap: '16px',
              }}
            >
              {/* Title & Optional Cross-Workspace Bridges */}
              <div
                style={{
                  display: 'flex',
                  alignItems: 'flex-start',
                  justifyContent: 'space-between',
                  gap: '12px',
                  flexWrap: 'wrap',
                  borderBottom: '1px solid rgba(148, 163, 184, 0.15)',
                  paddingBottom: '14px',
                }}
              >
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', marginBottom: '6px' }}>
                    <span
                      style={{
                        padding: '3px 10px',
                        borderRadius: '999px',
                        fontSize: '0.76rem',
                        fontWeight: 700,
                        background: `${activeOverlay.color}22`,
                        border: `1px solid ${activeOverlay.color}66`,
                        color: activeOverlay.color,
                      }}
                    >
                      {activeEnrichment.severityLabel}
                    </span>
                    <span style={{ fontSize: '0.78rem', color: '#94a3b8' }}>
                      {activeEnrichment.categoryHe}
                    </span>
                  </div>
                  <h3 style={{ margin: 0, fontSize: '1.3rem', fontWeight: 800, color: '#f8fafc' }}>
                    {activeOverlay.nameHe}
                  </h3>
                  <p style={{ margin: '6px 0 0', fontSize: '0.95rem', lineHeight: 1.65, color: '#cbd5e1' }}>
                    {activeOverlay.summaryHe}
                  </p>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                  {onOpen3DPathology && (
                    <button
                      type="button"
                      onClick={() => onOpen3DPathology(activeOverlay.id)}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '6px',
                        padding: '8px 14px',
                        borderRadius: '10px',
                        border: '1px solid rgba(56, 189, 248, 0.48)',
                        background: 'rgba(56, 189, 248, 0.14)',
                        color: '#7dd3fc',
                        cursor: 'pointer',
                        fontFamily: 'inherit',
                        fontSize: '0.84rem',
                        fontWeight: 700,
                      }}
                    >
                      <Eye size={15} />
                      <span>צפה ב-3D</span>
                    </button>
                  )}
                  {onLaunchEmergencyPractice && activeOverlay.id !== 'normal' && (
                    <button
                      type="button"
                      onClick={() =>
                        onLaunchEmergencyPractice(
                          activeOverlay.relatedEmergencyId ||
                            activeOverlay.relatedCaseId ||
                            activeOverlay.id,
                          activeOverlay
                        )
                      }
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '6px',
                        padding: '8px 14px',
                        borderRadius: '10px',
                        border: '1px solid rgba(245, 158, 11, 0.5)',
                        background: 'rgba(245, 158, 11, 0.15)',
                        color: '#fbbf24',
                        cursor: 'pointer',
                        fontFamily: 'inherit',
                        fontSize: '0.84rem',
                        fontWeight: 700,
                      }}
                    >
                      <span>תרגל התמודדות קלינית</span>
                      <ArrowLeft size={15} />
                    </button>
                  )}
                </div>
              </div>

              {/* Normal vs Pathological Side-by-Side Comparison */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '12px' }}>
                <div
                  style={{
                    padding: '13px 15px',
                    borderRadius: '12px',
                    background: 'rgba(16, 185, 129, 0.08)',
                    border: '1px solid rgba(16, 185, 129, 0.3)',
                  }}
                >
                  <div style={{ fontSize: '0.82rem', fontWeight: 800, color: '#34d399', marginBottom: '5px' }}>
                    ✓ מצב פיזיולוגי תקין (Normal)
                  </div>
                  <div style={{ fontSize: '0.9rem', lineHeight: 1.65, color: '#e2e8f0' }}>
                    {activeEnrichment.normalVsPath.normal}
                  </div>
                </div>
                <div
                  style={{
                    padding: '13px 15px',
                    borderRadius: '12px',
                    background: `${activeOverlay.color}14`,
                    border: `1px solid ${activeOverlay.color}44`,
                  }}
                >
                  <div style={{ fontSize: '0.82rem', fontWeight: 800, color: activeOverlay.color, marginBottom: '5px' }}>
                    ⚠ סטייה פתולוגית (Pathology)
                  </div>
                  <div style={{ fontSize: '0.9rem', lineHeight: 1.65, color: '#e2e8f0' }}>
                    {activeEnrichment.normalVsPath.pathological}
                  </div>
                </div>
              </div>

              {/* Etiology & Affected Structures */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '12px' }}>
                <div style={{ background: '#111b2e', borderRadius: '12px', padding: '14px 16px', border: '1px solid rgba(148,163,184,0.16)' }}>
                  <div style={{ fontSize: '0.84rem', fontWeight: 800, color: '#38bdf8', marginBottom: '6px' }}>
                    אטיולוגיה וגורמי סיכון (Etiology)
                  </div>
                  <p style={{ margin: 0, fontSize: '0.91rem', lineHeight: 1.7, color: '#e2e8f0' }}>
                    {activeEnrichment.etiology}
                  </p>
                </div>

                <div style={{ background: '#111b2e', borderRadius: '12px', padding: '14px 16px', border: '1px solid rgba(148,163,184,0.16)' }}>
                  <div style={{ fontSize: '0.84rem', fontWeight: 800, color: '#2dd4bf', marginBottom: '8px' }}>
                    איברים ומבנים מעורבים
                  </div>
                  {activeOverlay.targetStructureIds?.length ? (
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                      {activeOverlay.targetStructureIds.map((sid) => {
                        const s = CANONICAL_STRUCTURES_MAP[sid];
                        const sys = s ? ORGAN_SYSTEMS_MAP[s.organSystemId] : null;
                        return (
                          <span
                            key={sid}
                            style={{
                              padding: '4px 10px',
                              borderRadius: '999px',
                              background: 'rgba(30, 41, 59, 0.9)',
                              border: '1px solid rgba(148, 163, 184, 0.22)',
                              fontSize: '0.8rem',
                              color: '#e2e8f0',
                            }}
                          >
                            {sys?.icon || '🔬'} {s?.nameHe || sid}
                          </span>
                        );
                      })}
                    </div>
                  ) : (
                    <span style={{ fontSize: '0.86rem', color: '#94a3b8' }}>
                      כלל 12 מערכות הגוף במצב תקין
                    </span>
                  )}
                </div>
              </div>

              {/* Step-by-Step Pathophysiology */}
              <div style={{ background: '#111b2e', borderRadius: '12px', padding: '15px 18px', border: '1px solid rgba(148,163,184,0.16)' }}>
                <div style={{ fontSize: '0.88rem', fontWeight: 800, color: '#fbbf24', marginBottom: '10px', display: 'flex', alignItems: 'center', gap: '7px' }}>
                  <Sparkles size={16} />
                  <span>שרשרת פתופיזיולוגית שלב-אחר-שלב</span>
                </div>
                <ol style={{ margin: 0, paddingRight: '20px', display: 'flex', flexDirection: 'column', gap: '7px', fontSize: '0.92rem', lineHeight: 1.68, color: '#e2e8f0' }}>
                  {activeEnrichment.pathophysiologySteps.map((step, i) => (
                    <li key={i}>{step}</li>
                  ))}
                </ol>
              </div>

              {/* Diagnostic Findings (Imaging / Lab / Physical) */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '10px' }}>
                {[
                  { title: 'הדמיה (Imaging / CT / US)', text: activeEnrichment.diagnostics.imaging, color: '#38bdf8' },
                  { title: 'מעבדה וביומרקרים (Lab)', text: activeEnrichment.diagnostics.lab, color: '#c084fc' },
                  { title: 'בדיקה גופנית וסימנים', text: activeEnrichment.diagnostics.physical, color: '#2dd4bf' },
                ].map((box) => (
                  <div
                    key={box.title}
                    style={{
                      background: '#111b2e',
                      borderRadius: '12px',
                      padding: '13px 15px',
                      border: '1px solid rgba(148, 163, 184, 0.16)',
                    }}
                  >
                    <div style={{ fontSize: '0.8rem', fontWeight: 800, color: box.color, marginBottom: '5px' }}>
                      {box.title}
                    </div>
                    <div style={{ fontSize: '0.87rem', lineHeight: 1.65, color: '#cbd5e1' }}>
                      {box.text}
                    </div>
                  </div>
                ))}
              </div>

              {/* Differential Diagnosis */}
              <div style={{ background: '#111b2e', borderRadius: '12px', padding: '14px 16px', border: '1px solid rgba(148,163,184,0.16)' }}>
                <div style={{ fontSize: '0.85rem', fontWeight: 800, color: '#f472b6', marginBottom: '8px' }}>
                  אבחנה מבדלת (Differential Diagnosis)
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))', gap: '8px' }}>
                  {activeEnrichment.differentials.map((dd) => (
                    <div
                      key={dd.name}
                      style={{
                        padding: '10px 12px',
                        borderRadius: '10px',
                        background: 'rgba(15, 23, 42, 0.72)',
                        border: '1px solid rgba(148, 163, 184, 0.14)',
                      }}
                    >
                      <div style={{ fontSize: '0.85rem', fontWeight: 700, color: '#f8fafc', marginBottom: '3px' }}>
                        {dd.name}
                      </div>
                      <div style={{ fontSize: '0.82rem', color: '#cbd5e1', lineHeight: 1.55 }}>
                        {dd.clue}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </article>
          )}
        </div>
      )}

      {/* ===================================================================== */}
      {/* SUB-TAB 2: SHOCK & PATHOPHYSIOLOGY MICROSCOPE LAB (EXISTING COMPONENT)*/}
      {/* ===================================================================== */}
      {subTab === 'shock_lab' && (
        <section
          className="v4-path-shock-host"
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: '12px',
          }}
        >
          <div
            style={{
              padding: '12px 16px',
              borderRadius: '12px',
              background: 'rgba(239, 68, 68, 0.1)',
              border: '1px solid rgba(239, 68, 68, 0.3)',
              fontSize: '0.88rem',
              lineHeight: 1.65,
              color: '#fecaca',
            }}
          >
            <strong>מעבדת פתופיזיולוגיית הלם, קרישה ומשולש המוות:</strong> כאן נבחנים
            מצבים פתולוגיים כגון איבוד נפח דם, היפותרמיה, השפעת מדללי דם וחוסמי בטא,
            עליית ICP וקריעת קריש פיברין — בהפרדה ברורה ממעבדת הפיזיולוגיה התקינה.
          </div>
          <PhysiologyLabTab
            livePhysiology={resolvedLivePhysiology}
            gender={gender}
          />
        </section>
      )}

      {/* ===================================================================== */}
      {/* SUB-TAB 3: 9 LIVE ECG RHYTHMS + 8 SYNTHESIZED STETHOSCOPE SOUNDS      */}
      {/* ===================================================================== */}
      {subTab === 'diagnostics' && (
        <div
          className="v4-diagnostics-studio"
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: '18px',
          }}
        >
          {/* PART A: 9 LIVE ANIMATED ECG RHYTHMS */}
          <section
            style={{
              background: '#0b1220',
              border: '1px solid rgba(56, 189, 248, 0.24)',
              borderRadius: '16px',
              padding: '18px 20px',
              display: 'flex',
              flexDirection: 'column',
              gap: '14px',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px', flexWrap: 'wrap' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '9px' }}>
                <Activity size={20} style={{ color: '#22c55e' }} />
                <div>
                  <h3 style={{ margin: 0, fontSize: '1.1rem', fontWeight: 800, color: '#f8fafc' }}>
                    אטלס אק״ג אינטראקטיבי — 9 קצבים חיים (Lead II)
                  </h3>
                  <p style={{ margin: '2px 0 0', fontSize: '0.81rem', color: '#94a3b8' }}>
                    מחולל בזמן אמת מ-PhysiologyEngine — השווה גל P, מקטע PR, רוחב QRS ומקטע ST
                  </p>
                </div>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <button
                  type="button"
                  onClick={() => setEcgPaperMode((m) => (m === 'dark' ? 'pink' : 'dark'))}
                  style={{
                    padding: '6px 11px',
                    borderRadius: '9px',
                    border: '1px solid rgba(148, 163, 184, 0.25)',
                    background: '#111b2e',
                    color: '#e2e8f0',
                    cursor: 'pointer',
                    fontFamily: 'inherit',
                    fontSize: '0.8rem',
                    fontWeight: 600,
                  }}
                >
                  {ecgPaperMode === 'dark' ? 'רשת ורודה (נייר אק״ג)' : 'מוניטור כהה'}
                </button>
                <button
                  type="button"
                  onClick={() => setEcgPlaying((p) => !p)}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '5px',
                    padding: '6px 11px',
                    borderRadius: '9px',
                    border: '1px solid rgba(148, 163, 184, 0.25)',
                    background: '#111b2e',
                    color: '#e2e8f0',
                    cursor: 'pointer',
                    fontFamily: 'inherit',
                    fontSize: '0.8rem',
                    fontWeight: 600,
                  }}
                >
                  {ecgPlaying ? <Pause size={14} /> : <Play size={14} />}
                  <span>{ecgPlaying ? 'הקפא תרשים' : 'המשך סריקה'}</span>
                </button>
              </div>
            </div>

            {/* 9 Rhythm Selector Pills */}
            <div
              role="tablist"
              aria-label="בחירת קצב אק״ג"
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
                gap: '7px',
              }}
            >
              {ECG_RHYTHMS.map((r) => {
                const active = r.id === activeEcg.id;
                return (
                  <button
                    key={r.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setSelectedEcgId(r.id)}
                    style={{
                      textAlign: 'right',
                      padding: '8px 11px',
                      borderRadius: '10px',
                      cursor: 'pointer',
                      fontFamily: 'inherit',
                      border: active
                        ? `1px solid ${r.urgencyColor}`
                        : '1px solid rgba(148, 163, 184, 0.16)',
                      background: active
                        ? `${r.urgencyColor}1f`
                        : 'rgba(17, 27, 46, 0.78)',
                      color: active ? '#f8fafc' : '#cbd5e1',
                    }}
                  >
                    <div style={{ fontSize: '0.82rem', fontWeight: active ? 800 : 600 }}>
                      {r.nameHe}
                    </div>
                    <div style={{ fontSize: '0.71rem', color: r.urgencyColor, marginTop: '2px' }}>
                      {r.urgency}
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Live ECG Monitor Canvas */}
            <div style={{ borderRadius: '12px', overflow: 'hidden', border: '1px solid rgba(148,163,184,0.22)' }}>
              <canvas
                ref={ecgCanvasRef}
                style={{ width: '100%', height: 'auto', display: 'block' }}
              />
            </div>

            {/* ECG Structured Analysis Cards */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: '8px' }}>
              {[
                { label: 'קצב וסדירות', val: activeEcg.rateText, c: '#38bdf8' },
                { label: 'גל P (עליות)', val: activeEcg.pWave, c: '#2dd4bf' },
                { label: 'מקטע PR', val: activeEcg.prInterval, c: '#c084fc' },
                { label: 'רוחב QRS (חדרים)', val: activeEcg.qrsWidth, c: '#facc15' },
                { label: 'מקטע ST', val: activeEcg.stSegment, c: '#fb923c' },
              ].map((cell) => (
                <div
                  key={cell.label}
                  style={{
                    background: '#111b2e',
                    borderRadius: '11px',
                    padding: '10px 12px',
                    border: '1px solid rgba(148, 163, 184, 0.14)',
                  }}
                >
                  <div style={{ fontSize: '0.75rem', fontWeight: 700, color: cell.c, marginBottom: '3px' }}>
                    {cell.label}
                  </div>
                  <div style={{ fontSize: '0.84rem', color: '#e2e8f0', lineHeight: 1.5 }}>
                    {cell.val}
                  </div>
                </div>
              ))}
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '10px' }}>
              <div style={{ background: '#111b2e', borderRadius: '12px', padding: '12px 15px', border: '1px solid rgba(148,163,184,0.16)' }}>
                <div style={{ fontSize: '0.82rem', fontWeight: 800, color: '#38bdf8', marginBottom: '4px' }}>
                  מנגנון אלקטרופיזיולוגי
                </div>
                <div style={{ fontSize: '0.89rem', lineHeight: 1.65, color: '#e2e8f0' }}>
                  {activeEcg.mechanism}
                </div>
              </div>
              <div style={{ background: '#111b2e', borderRadius: '12px', padding: '12px 15px', border: `1px solid ${activeEcg.urgencyColor}44` }}>
                <div style={{ fontSize: '0.82rem', fontWeight: 800, color: activeEcg.urgencyColor, marginBottom: '4px' }}>
                  משמעות קלינית ואבחנתית
                </div>
                <div style={{ fontSize: '0.89rem', lineHeight: 1.65, color: '#e2e8f0' }}>
                  {activeEcg.significance}
                </div>
              </div>
            </div>
          </section>

          {/* PART B: 8 SYNTHESIZED STETHOSCOPE AUSCULTATION SOUNDS */}
          <section
            style={{
              background: '#0b1220',
              border: '1px solid rgba(45, 212, 191, 0.24)',
              borderRadius: '16px',
              padding: '18px 20px',
              display: 'flex',
              flexDirection: 'column',
              gap: '14px',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px', flexWrap: 'wrap' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '9px' }}>
                <Stethoscope size={20} style={{ color: '#2dd4bf' }} />
                <div>
                  <h3 style={{ margin: 0, fontSize: '1.1rem', fontWeight: 800, color: '#f8fafc' }}>
                    מעבדת האזנה בסטטוסקופ — 8 קולות לב וריאה מסונתזים
                  </h3>
                  <p style={{ margin: '2px 0 0', fontSize: '0.81rem', color: '#94a3b8' }}>
                    לחץ להאזנה חיה באמצעות Web Audio API והשוואת מיקום אנטומי, אופי אקוסטי ורמז אבחנתי
                  </p>
                </div>
              </div>
              {clinicalAudio.isMuted() && (
                <span style={{ fontSize: '0.8rem', color: '#fbbf24', fontWeight: 700 }}>
                  🔇 השמע הראשי מושתק — בטל השתקה לשמיעת הסטטוסקופ
                </span>
              )}
            </div>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
                gap: '10px',
              }}
            >
              {STETHOSCOPE_SOUNDS.map((sound) => {
                const Icon = sound.icon;
                const isSelected = sound.id === activeSound.id;
                const isPlayingNow = activeSoundId === sound.id;
                return (
                  <button
                    key={sound.id}
                    type="button"
                    onClick={() => handlePlayStethoscope(sound)}
                    style={{
                      textAlign: 'right',
                      padding: '13px 14px',
                      borderRadius: '13px',
                      cursor: 'pointer',
                      fontFamily: 'inherit',
                      border: isPlayingNow
                        ? `1.5px solid ${sound.accent}`
                        : isSelected
                          ? '1px solid rgba(56, 189, 248, 0.5)'
                          : '1px solid rgba(148, 163, 184, 0.16)',
                      background: isPlayingNow
                        ? `${sound.accent}22`
                        : isSelected
                          ? 'rgba(30, 41, 59, 0.85)'
                          : 'rgba(17, 27, 46, 0.72)',
                      color: '#f8fafc',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '6px',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
                      <span
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '5px',
                          fontSize: '0.73rem',
                          fontWeight: 700,
                          color: sound.accent,
                        }}
                      >
                        <Icon size={14} />
                        {sound.group}
                      </span>
                      <span
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '4px',
                          padding: '3px 8px',
                          borderRadius: '999px',
                          fontSize: '0.72rem',
                          fontWeight: 700,
                          background: isPlayingNow ? sound.accent : 'rgba(15, 23, 42, 0.85)',
                          color: isPlayingNow ? '#0b1220' : '#cbd5e1',
                        }}
                      >
                        <Volume2 size={12} />
                        {isPlayingNow ? 'מנגן...' : 'השמע'}
                      </span>
                    </div>
                    <div style={{ fontSize: '0.9rem', fontWeight: 800 }}>
                      {sound.nameHe}
                    </div>
                    <div style={{ fontSize: '0.76rem', color: '#94a3b8' }}>
                      {sound.en}
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Active Auscultation Deep Breakdown */}
            <div
              style={{
                background: '#111b2e',
                border: `1px solid ${activeSound.accent}44`,
                borderRadius: '14px',
                padding: '15px 18px',
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
                gap: '12px',
              }}
            >
              <div>
                <div style={{ fontSize: '0.77rem', fontWeight: 800, color: '#38bdf8', marginBottom: '4px' }}>
                  📍 נקודת הנחת הסטטוסקופ (Anatomical Landmark)
                </div>
                <div style={{ fontSize: '0.88rem', lineHeight: 1.6, color: '#e2e8f0' }}>
                  {activeSound.landmark}
                </div>
              </div>
              <div>
                <div style={{ fontSize: '0.77rem', fontWeight: 800, color: '#2dd4bf', marginBottom: '4px' }}>
                  🔊 אופי אקוסטי
                </div>
                <div style={{ fontSize: '0.88rem', lineHeight: 1.6, color: '#e2e8f0' }}>
                  {activeSound.character}
                </div>
              </div>
              <div>
                <div style={{ fontSize: '0.77rem', fontWeight: 800, color: '#c084fc', marginBottom: '4px' }}>
                  ⚙️ מנגנון אקוסטי-פיזיולוגי
                </div>
                <div style={{ fontSize: '0.88rem', lineHeight: 1.6, color: '#e2e8f0' }}>
                  {activeSound.mechanism}
                </div>
              </div>
              <div>
                <div style={{ fontSize: '0.77rem', fontWeight: 800, color: activeSound.accent, marginBottom: '4px' }}>
                  🎯 רמז אבחנתי מרכזי
                </div>
                <div style={{ fontSize: '0.88rem', lineHeight: 1.6, color: '#f8fafc', fontWeight: 600 }}>
                  {activeSound.clue}
                </div>
              </div>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
