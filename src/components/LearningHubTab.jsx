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
  Dna,
  FlaskConical,
  Microscope,
  Activity,
} from 'lucide-react';
import {
  CURRICULUM_TRACKS,
  DOMAIN_CURRICULUM_TRACKS,
  ALL_CURRICULUM_TRACKS,
  ERROR_TAXONOMY_LABELS,
  getLearningState,
  subscribeLearningState,
  resetLearningState,
  setCurriculumTrack,
  setReadingDepth,
  setShowClinicalLens,
  toggleLessonCompleted,
  markLessonCompleted,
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
  CANONICAL_STRUCTURES_MAP,
  generateCanonicalFlashcards,
} from '../data/canonicalAnatomyRegistry';
import { getSyllabusForTrack } from '../content/courseSyllabi';
import { computeEcgRhythmSample } from '../engines/PhysiologyEngine';
import { SCENARIOS, BODY_REGIONS, SABCDE_STEPS } from '../data/anatomyDatabase';
import ScenarioAuthorModal from './ScenarioAuthorModal';
import DeepArticleDrawer from './DeepArticleDrawer';
import AnatomyCompareModal from './AnatomyCompareModal';

// =========================================================================
// DOMAIN METADATA
// =========================================================================
const DOMAIN_FILTERS = [
  { id: 'anatomy', label: '🧬 אנטומיה', shortHe: 'אנטומיה', color: '#38bdf8' },
  { id: 'physiology', label: '⚗️ פיזיולוגיה', shortHe: 'פיזיולוגיה', color: '#2dd4bf' },
  { id: 'pathology', label: '🔬 פתולוגיה', shortHe: 'פתולוגיה', color: '#f59e0b' },
  { id: 'first_aid', label: '🚑 עזרה ראשונה וחירום', shortHe: 'עזרה ראשונה', color: '#ef4444' },
  { id: 'all', label: '🌐 הכל', shortHe: 'הכל', color: '#818cf8' },
];

const DOMAIN_BADGE_MAP = Object.fromEntries(DOMAIN_FILTERS.map((d) => [d.id, d]));

// =========================================================================
// DOMAIN-SEPARATED FSRS FLASHCARD DECKS (STRICT ZERO BLEED!)
// =========================================================================

// 1. PURE ANATOMY DECK (32 cards across ALL 12 organ systems — ZERO first-aid/MDA/CAT/trauma!)
const PURE_ANATOMY_CARDS = [
  {
    id: 'pure_anat_01',
    domain: 'anatomy',
    category: 'אנטומיה טופוגרפית',
    organSystemId: 'cardiovascular',
    systemNameHe: 'מערכת הלב וכלי הדם',
    front: 'מהו ההבדל העיקרי בעובי הדופן בין החדר השמאלי לחדר הימני בלב, ומהם ארבעת מסתמי הלב?',
    back: 'דופן החדר השמאלי עבה פי 3 (~12–15 מ"מ) מזו של החדר הימני (~3–5 מ"מ) כדי לעמוד בלחץ המחזור הגופני. 4 המסתמים: טריקוספידלי (תלת-צניפי) וריאתי בצד ימין; מיטרלי (דו-צניפי) ואאורטלי בצד שמאל.',
    tags: ['anatomy', 'cardiovascular', 'heart'],
  },
  {
    id: 'pure_anat_02',
    domain: 'anatomy',
    category: 'אספקת דם כלילית',
    organSystemId: 'cardiovascular',
    systemNameHe: 'מערכת הלב וכלי הדם',
    front: 'מהיכן יוצאים העורקים הכליליים (Coronary Arteries) ומהם שלושת ענפיהם המרכזיים?',
    back: 'יוצאים מסינוסי ולסלבה ממש מעל עלעלי מסתם האאורטה. העורק הכלילי השמאלי (LCA) מתפצל ל-LAD (יורד קדמי — מזין מחיצה וקדמת חדר שמאל) ול-LCx (עוקף); העורק הכלילי הימני (RCA) מזין צד ימין ודופן תחתונה.',
    tags: ['anatomy', 'cardiovascular', 'coronary'],
  },
  {
    id: 'pure_anat_03',
    domain: 'anatomy',
    category: 'כלי דם גדולים',
    organSystemId: 'cardiovascular',
    systemNameHe: 'מערכת הלב וכלי הדם',
    front: 'מהם שלושת הענפים הראשיים היוצאים מקשת אבי העורקים (Aortic Arch) מימין לשמאל?',
    back: '1) הגזע הברכיוצפאלי (Brachiocephalic Trunk — מתפצל לקרוטיד ימני ותת-בריחי ימני), 2) עורק התרדמה המשותף השמאלי (Left Common Carotid), 3) העורק התת-בריחי השמאלי (Left Subclavian).',
    tags: ['anatomy', 'cardiovascular', 'aorta'],
  },
  {
    id: 'pure_anat_04',
    domain: 'anatomy',
    category: 'היסטולוגיה וסקולרית',
    organSystemId: 'cardiovascular',
    systemNameHe: 'מערכת הלב וכלי הדם',
    front: 'מהם ההבדלים ההיסטולוגיים המבניים בין עורק, וריד ונים?',
    back: 'עורק: Tunica Media עבה ועשירה באלסטין ושריר חלק. וריד: חלל רחב, דופן דקה יותר ושסתומים דו-צניפיים פנימיים. נים: שכבת תאי אנדותל אחת על ממברנת בסיס בלבד ללא שריר חלק.',
    tags: ['anatomy', 'cardiovascular', 'histology'],
  },
  {
    id: 'pure_anat_05',
    domain: 'anatomy',
    category: 'אנטומיה ריאתית',
    organSystemId: 'respiratory',
    systemNameHe: 'מערכת הנשימה',
    front: 'במה נבדלת הריאה הימנית מהריאה השמאלית מבחינת אונות, סדקים והסימפון הראשי?',
    back: 'ריאה ימנית: 3 אונות (עליונה, אמצעית, תחתונה) ו-2 סדקים (אלכסוני ואופקי), סימפון ראשי קצר, רחב ואנכי יותר. ריאה שמאלית: 2 אונות, סדק אלכסוני יחיד, שקע לבבי (Cardiac Notch) ולינגולה.',
    tags: ['anatomy', 'respiratory', 'lungs'],
  },
  {
    id: 'pure_anat_06',
    domain: 'anatomy',
    category: 'מבנה קנה הנשימה',
    organSystemId: 'respiratory',
    systemNameHe: 'מערכת הנשימה',
    front: 'מדוע טבעות הסחוס בקנה הנשימה הן בצורת האות C ולא טבעות סגורות, ומהו גובה הקרינה (Carina)?',
    back: 'בקנה 16–20 טבעות סחוס היאליני פתוחות מאחור (שם מצוי שריר Trachealis רך) כדי לאפשר לוושט הצמוד מאחור להתרחב בעת בליעת מזון. הקנה מתפצל לשני סימפונות בקרינה בגובה T4–T5.',
    tags: ['anatomy', 'respiratory', 'trachea'],
  },
  {
    id: 'pure_anat_07',
    domain: 'anatomy',
    category: 'אנטומיה של הסרעפת',
    organSystemId: 'respiratory',
    systemNameHe: 'מערכת הנשימה',
    front: 'מהם שלושת הפתחים האנטומיים בסרעפת ובאילו גבהי חוליות הם עוברים?',
    back: 'T8 — פתח הווריד הנבוב התחתון (Caval Opening בגיד המרכזי); T10 — פתח הוושט ועצב הוואגוס (Esophageal Hiatus); T12 — פתח אבי העורקים וצינור החזה (Aortic Hiatus מאחורי הסרעפת). עצבוב: Phrenic Nerve C3–C5.',
    tags: ['anatomy', 'respiratory', 'diaphragm'],
  },
  {
    id: 'pure_anat_08',
    domain: 'anatomy',
    category: 'נוירואנטומיה',
    organSystemId: 'nervous',
    systemNameHe: 'מערכת העצבים',
    front: 'מהם ארבעת חלקי קליפת המוח (אונות המוח הגדול) והתפקוד האנטומי-פונקציונלי העיקרי של כל אונה?',
    back: 'מצחית (Frontal): תנועה רצונית, תכנון ואזור ברוקה. קודקודית (Parietal): קליפה סומטוסנסורית והתמצאות מרחבית. רקתית (Temporal): שמיעה, הבנת שפה (ורניקה) וזיכרון. עורפית (Occipital): עיבוד ראייה.',
    tags: ['anatomy', 'nervous', 'brain'],
  },
  {
    id: 'pure_anat_09',
    domain: 'anatomy',
    category: 'קרומי המוח',
    organSystemId: 'nervous',
    systemNameHe: 'מערכת העצבים',
    front: 'מהן שלוש שכבות קרומי המוח (Meninges) מהחוץ פנימה ואיזה חלל מכיל את נוזל ה-CSF?',
    back: 'מהחוץ פנימה: Dura Mater (קרום קשה דו-שכבתי), Arachnoid Mater (קרום עכבישי) ו-Pia Mater (קרום עדין הצמוד לפני המוח). נוזל ה-CSF זורם בחלל התת-עכבישי (Subarachnoid Space) שבין הארכנואיד לפיה.',
    tags: ['anatomy', 'nervous', 'meninges'],
  },
  {
    id: 'pure_anat_10',
    domain: 'anatomy',
    category: 'חוט השדרה',
    organSystemId: 'nervous',
    systemNameHe: 'מערכת העצבים',
    front: 'מהו סידור החומר האפור והלבן בחוט השדרה לעומת המוח, ובאיזו חוליה מסתיים חוט השדרה במבוגר?',
    back: 'בחוט השדרה החומר האפור (גופי תאים בצורת פרפר: קרן אחורית תחושתית, קדמית מוטורית) מצוי במרכז והחומר הלבן (מסילות מיאלין) בהיקף — הפוך מהמוח! חוט השדרה מסתיים ב-Conus Medullaris בגובה L1–L2.',
    tags: ['anatomy', 'nervous', 'spinal_cord'],
  },
  {
    id: 'pure_anat_11',
    domain: 'anatomy',
    category: 'עצבים קרניאליים והיקפיים',
    organSystemId: 'nervous',
    systemNameHe: 'מערכת העצבים',
    front: 'מאילו שורשי חוליות נוצרת מקלעת הזרוע (Brachial Plexus) ומהם חמשת עצבי הקצה שלה?',
    back: 'מקלעת הזרוע נבנית משורשים C5–T1 (שורשים → גזעים → חטיבות → צרורות) ומסתיימת ב-5 עצבים: Axillary, Musculocutaneous, Radial, Median ו-Ulnar.',
    tags: ['anatomy', 'nervous', 'plexus'],
  },
  {
    id: 'pure_anat_12',
    domain: 'anatomy',
    category: 'אספקת דם למוח',
    organSystemId: 'nervous',
    systemNameHe: 'מערכת העצבים',
    front: 'מהו מעגל ויליס (Circle of Willis) ואילו שתי מערכות עורקיות מזינות אותו?',
    back: 'טבעת אנסטומוזות עורקיות בבסיס המוח המספקת זרימה מקבילה בין חצאי המוח. הוא מוזן ממחזור קדמי (שני עורקי הקרוטיד הפנימיים) וממחזור אחורי (שני עורקים ורטברליים המתאחדים לעורק הבזילרי).',
    tags: ['anatomy', 'nervous', 'circle_of_willis'],
  },
  {
    id: 'pure_anat_13',
    domain: 'anatomy',
    category: 'אנטומיית מערכת העיכול',
    organSystemId: 'digestive',
    systemNameHe: 'מערכת העיכול',
    front: 'מהן ארבע השכבות ההיסטולוגיות של דופן צינור העיכול מהחלל (Lumen) החוצה?',
    back: '1) רירית (Mucosa — אפיתל, למינה פרופריה ושרירית הרירית), 2) תת-רירית (Submucosa — כלי דם ומקלעת מייסנר), 3) שכבת שריר (Muscularis Externa — מעגלית ואורכית + מקלעת אוארבך), 4) סרוזה או אדוונטיציה.',
    tags: ['anatomy', 'digestive', 'histology'],
  },
  {
    id: 'pure_anat_14',
    domain: 'anatomy',
    category: 'אנטומיית הכבד',
    organSystemId: 'digestive',
    systemNameHe: 'מערכת העיכול',
    front: 'מהם שלושת המרכיבים של "שלשת השער" (Portal Triad) באונית הכבד ומהי אספקת הדם הכפולה של הכבד?',
    back: 'שלשת השער כוללת ענף של וריד השער (Portal Vein — ~75% מהדם, עשיר בנוטריינטים מהמעיים), ענף עורק הכבד (~25%, עשיר בחמצן) וצינורית מרה. הדם זורם דרך סינוסואידים לוריד מרכזי ומשם ל-IVC.',
    tags: ['anatomy', 'digestive', 'liver'],
  },
  {
    id: 'pure_anat_15',
    domain: 'anatomy',
    category: 'המעי הדק והספיגה',
    organSystemId: 'digestive',
    systemNameHe: 'מערכת העיכול',
    front: 'מהם שלושת חלקי המעי הדק לפי סדרם ומהם שלושת המבנים המגדילים את שטח הפנים שלו פי מאות?',
    back: 'תריסריון (Duodenum), ריקן (Jejunum) ועקום (Ileum). הגדלת שטח הפנים מושגת ע"י קפלים מעגליים (Plicae Circulares), סיסים (Villi) ומיקרו-סיסים ("גבול מברשת") על האנטרוציטים.',
    tags: ['anatomy', 'digestive', 'intestine'],
  },
  {
    id: 'pure_anat_16',
    domain: 'anatomy',
    category: 'המעי הגס',
    organSystemId: 'digestive',
    systemNameHe: 'מערכת העיכול',
    front: 'מהם שלושת המאפיינים האנטומיים המבדילים את המעי הגס מהמעי הדק?',
    back: '1) Taeniae Coli — שלושה פסי שריר אורכיים חיצוניים, 2) Haustra — כיסים/התכווצויות מחזוריות לאורך הדופן, 3) Appendices Epiploicae — שלוחות שומן קטנות על הסרוזה.',
    tags: ['anatomy', 'digestive', 'colon'],
  },
  {
    id: 'pure_anat_17',
    domain: 'anatomy',
    category: 'אנטומיית הכליה',
    organSystemId: 'urinary',
    systemNameHe: 'מערכת השתן',
    front: 'היכן ממוקמות הכליות (גבולות אנטומיים) ומהם מרכיבי הנפרון לפי סדר זרימת התסנין?',
    back: 'מיקום רטרופריטונאלי בגובה T12–L3 (הימנית נמוכה בכ-2 ס"מ בגלל הכבד). מרכיבי הנפרון: פקעית וקופסית באומן → אבובית מקורבת (PCT) → לולאת הנלה → אבובית מרוחקת (DCT) → צינור מאסף.',
    tags: ['anatomy', 'urinary', 'nephron'],
  },
  {
    id: 'pure_anat_18',
    domain: 'anatomy',
    category: 'דרכי השתן',
    organSystemId: 'urinary',
    systemNameHe: 'מערכת השתן',
    front: 'איזה אפיתל ייחודי מצפה את השופכנים ושלפוחית השתן ומהו שריר דופן השלפוחית?',
    back: 'אפיתל מעבר (Urothelium / Transitional Epithelium) המסוגל להימתח מבלי להיקרע ולאטום מפני שתן היפרטוני. שכבת השריר החלק העבה של דופן השלפוחית נקראת Detrusor Muscle.',
    tags: ['anatomy', 'urinary', 'bladder'],
  },
  {
    id: 'pure_anat_19',
    domain: 'anatomy',
    category: 'אנטומיה אנדוקרינית',
    organSystemId: 'endocrine',
    systemNameHe: 'המערכת האנדוקרינית',
    front: 'מהן שלוש השכבות של קליפת האדרנל (Adrenal Cortex) ומה מייצרת ליבת האדרנל (Medulla)?',
    back: 'קליפה (GFR — מהחוץ פנימה): Zona Glomerulosa (אלדוסטרון), Zona Fasciculata (קורטיזול), Zona Reticularis (אנדרוגנים). הליבה (Medulla) מכילה תאים כרומפיניים המפרישים אדרנלין ונוראדרנלין.',
    tags: ['anatomy', 'endocrine', 'adrenal'],
  },
  {
    id: 'pure_anat_20',
    domain: 'anatomy',
    category: 'היפופיזה ובלוטת התריס',
    organSystemId: 'endocrine',
    systemNameHe: 'המערכת האנדוקרינית',
    front: 'היכן יושבת בלוטת יותרת המוח (Pituitary) ומה ההבדל המבני בין האונה הקדמית לאחורית?',
    back: 'יושבת באוכף הטורקי (Sella Turcica) שבעצם הספנואיד, מתחת להצטלבות הראייה. האונה הקדמית (Adenohypophysis) היא רקמה בלוטית המקבלת הורמוני שחרור במערכת שער; האחורית (Neurohypophysis) היא שלוחה עצבית האוגרת ADH ואוקסיטוצין.',
    tags: ['anatomy', 'endocrine', 'pituitary'],
  },
  {
    id: 'pure_anat_21',
    domain: 'anatomy',
    category: 'אנטומיה של עמוד השדרה',
    organSystemId: 'skeletal',
    systemNameHe: 'מערכת השלד והמפרקים',
    front: 'כיצד מבדילים אנטומית בין חוליה צווארית (C), חוליה חזית (T) וחוליה מותנית (L)?',
    back: 'צווארית (7): גוף קטן ונקבים בזיזי הרוחב (Foramina Transversaria) לעורק הוורטברלי. חזית (12): משטחי מפרק לצלעות וזיז קוצי נטוי מטה. מותנית (5): גוף מסיבי בצורת כליה וזיז קוצי רחב ואופקי.',
    tags: ['anatomy', 'skeletal', 'spine'],
  },
  {
    id: 'pure_anat_22',
    domain: 'anatomy',
    category: 'אנטומיה השוואתית של האגן',
    organSystemId: 'skeletal',
    systemNameHe: 'מערכת השלד והמפרקים',
    front: 'אילו שלוש עצמות מתאחות ליצירת עצם האגן (Os Coxae) ומה ההבדל העיקרי בין אגן זכר לנקבה?',
    back: 'כסל (Ilium), שת (Ischium) וחיק (Pubis) הנפגשות במרחשת (Acetabulum). בנקבה האגן רחב ושטוח יותר, כנפי הכסל פתוחות והזווית התת-חיקית >90° (לעומת ~60°–70° בזכר).',
    tags: ['anatomy', 'skeletal', 'pelvis'],
  },
  {
    id: 'pure_anat_23',
    domain: 'anatomy',
    category: 'מבנה העצם והשלד',
    organSystemId: 'skeletal',
    systemNameHe: 'מערכת השלד והמפרקים',
    front: 'מהו מבנה עצם ארוכה (Long Bone) ומה ההבדל בין עצם קומפקטית לספוגית?',
    back: 'דיאפיזה (גוף העצם — עצם קומפקטית הבנויה מאוסטאונים ותעלות האברס), מטאפיזה (לוחית גדילה) ואפיפיזה (קצוות מכוסי סחוס מפרקי ובתוכם עצם ספוגית בעלת טרבקולות ומח עצם אדום).',
    tags: ['anatomy', 'skeletal', 'bone'],
  },
  {
    id: 'pure_anat_24',
    domain: 'anatomy',
    category: 'מערכת השרירים',
    organSystemId: 'muscular',
    systemNameHe: 'מערכת השרירים',
    front: 'מהן שלוש שכבות רקמת החיבור העוטפות שריר שלד, ומהם ארבעת שרירי השרוול המסובב (Rotator Cuff)?',
    back: 'מעטפות השריר: אפימיזיום (כל השריר), פרימיזיום (אלומות/פאסיקלים) ואנדומיזיום (כל סיב שריר). ארבעת שרירי ה-Rotator Cuff (SITS): Supraspinatus, Infraspinatus, Teres Minor ו-Subscapularis.',
    tags: ['anatomy', 'muscular', 'shoulder'],
  },
  {
    id: 'pure_anat_25',
    domain: 'anatomy',
    category: 'היסטולוגיה של השריר',
    organSystemId: 'muscular',
    systemNameHe: 'מערכת השרירים',
    front: 'מה מבדיל מבנית בין שריר שלד, שריר לב ושריר חלק?',
    back: 'שריר שלד: משורטט, סיבים ארוכים מרובי-גרעינים בהיקף, שליטה רצונית. שריר לב: משורטט, תאים מסועפים חד-גרעיניים מחוברים בדיסקים ביניים (Intercalated Discs + Gap Junctions). שריר חלק: כישורי, ללא שרטוט, לא-רצוני.',
    tags: ['anatomy', 'muscular', 'histology'],
  },
  {
    id: 'pure_anat_26',
    domain: 'anatomy',
    category: 'שרירי הגפה התחתונה',
    organSystemId: 'muscular',
    systemNameHe: 'מערכת השרירים',
    front: 'מהם ארבעת ראשי שריר הארבע-ראשי (Quadriceps) ואיזה עצב מעצבב אותם?',
    back: 'Rectus Femoris (דו-מפרקי: כופף ירך ומיישר ברך), Vastus Lateralis, Vastus Medialis ו-Vastus Intermedius. כולם מתאחדים לגיד הפיקה ומעוצבבים ע"י עצב הירך (Femoral Nerve — L2–L4).',
    tags: ['anatomy', 'muscular', 'quadriceps'],
  },
  {
    id: 'pure_anat_27',
    domain: 'anatomy',
    category: 'מערכת הלימפה',
    organSystemId: 'lymphatic',
    systemNameHe: 'מערכת הלימפה והחיסון',
    front: 'לאן מתנקז צינור החזה הלימפתי (Thoracic Duct) ואילו שני אזורים מבניים קיימים בטחול?',
    back: 'צינור החזה מנקז ~75% מהלימפה בגוף (כולל שומנים מהמעי) אל צומת הווריד הג׳וגולרי ותת-הבריחי השמאלי. הטחול בנוי ממוח אדום (Red Pulp — סינון כדוריות דם) ומוח לבן (White Pulp — לימפוציטים T ו-B).',
    tags: ['anatomy', 'lymphatic', 'spleen'],
  },
  {
    id: 'pure_anat_28',
    domain: 'anatomy',
    category: 'מערכת החיסון הראשונית',
    organSystemId: 'lymphatic',
    systemNameHe: 'מערכת הלימפה והחיסון',
    front: 'מה ההבדל בין איברים לימפואידיים ראשוניים לשניוניים בגוף האדם?',
    back: 'ראשוניים: מח העצם (ייצור כלל תאי הדם והבשלת תאי B) והתימוס במדיאסטינום הקדמי (הבשלה וברירת תאי T). שניוניים: קשרי לימפה, טחול, שקדים ורקמת MALT/Peyer (אתר המפגש עם אנטיגנים).',
    tags: ['anatomy', 'lymphatic', 'thymus'],
  },
  {
    id: 'pure_anat_29',
    domain: 'anatomy',
    category: 'היסטולוגיית העור',
    organSystemId: 'integumentary',
    systemNameHe: 'מערכת הכסות (העור)',
    front: 'מהן חמש תתי-השכבות של האפידרמיס בעור עבה (כפות ידיים ורגליים) מהעמוקה לחיצונית?',
    back: 'מהעומק החוצה: Stratum Basale (תאי גזע ומלנוציטים) → Spinosum (דסמוזומים) → Granulosum (גרגירי קרטוהיאלין) → Lucidum (קיים בעור עבה בלבד) → Stratum Corneum (שכבת קרטין אטומה).',
    tags: ['anatomy', 'integumentary', 'skin'],
  },
  {
    id: 'pure_anat_30',
    domain: 'anatomy',
    category: 'אנטומיית מערכת הרבייה',
    organSystemId: 'reproductive',
    systemNameHe: 'מערכת הרבייה והיריון',
    front: 'מהן שלוש שכבות דופן הרחם מהפנים החוצה ומהו תפקיד החצוצרה (Fallopian Tube)?',
    back: 'מהפנים החוצה: אנדומטריום (רירית מחזורית להשרשה), מיומטריום (שריר חלק עבה תלת-כיווני) ופרימטריום (מעטפת צפקית). בחלק האמפולרי של החצוצרה מתרחשת ההפריה והריסיות מובילות את הביצית לרחם.',
    tags: ['anatomy', 'reproductive', 'uterus'],
  },
  {
    id: 'pure_anat_31',
    domain: 'anatomy',
    category: 'איברי החוש — העין',
    organSystemId: 'special_senses',
    systemNameHe: 'איברי החוש המיוחדים',
    front: 'מה ההבדל בין תאי קנים (Rods) לתאי מדוכים (Cones) ברשתית, והיכן מצוי הריכוז המרבי של מדוכים?',
    back: 'קנים (~120 מיליון בהיקף הרשתית): רגישים מאוד לאור חלש וראיית לילה בגווני אפור. מדוכים (~6 מיליון): ראיית צבע וחדות גבוהה; מרוכזים בצפיפות שיא בגומחה המרכזית (Fovea Centralis) שבמקולה.',
    tags: ['anatomy', 'special_senses', 'eye'],
  },
  {
    id: 'pure_anat_32',
    domain: 'anatomy',
    category: 'איברי החוש — האוזן',
    organSystemId: 'special_senses',
    systemNameHe: 'איברי החוש המיוחדים',
    front: 'מהן שלוש עצמימי השמע באוזן התיכונה ומהם שני האיברים באוזן הפנימית האחראיים על שמיעה ושיווי משקל?',
    back: 'עצמימי השמע (מהתוף לחלון הסגלגל): פטיש (Malleus), סדן (Incus) וארכוף (Stapes). באוזן הפנימית: השבלול (Cochlea — איבר קורטי לשמיעה) והתעלות החצי-עגולות והפרוזדור (שיווי משקל ותאוצה).',
    tags: ['anatomy', 'special_senses', 'ear'],
  },
];

// 2. PURE PHYSIOLOGY DECK (24 cards across all 6 physiology domains — ZERO first-aid/MDA/CAT/trauma!)
const PURE_PHYSIOLOGY_CARDS = [
  {
    id: 'pure_phys_01',
    domain: 'physiology',
    category: 'פיזיולוגיה לבבית',
    organSystemId: 'cardiovascular',
    systemNameHe: 'מערכת הלב וכלי הדם',
    front: 'מהי נוסחת תפוקת הלב (Cardiac Output) ומהו חוק פרנק-סטרלינג (Frank-Starling)?',
    back: 'CO = HR × SV (במנוחה: 72 × 72 מ"ל ≈ 5.2 ליטר/דקה). לפי חוק פרנק-סטרלינג, עלייה בנפח המילוי הדיאסטולי (Preload) מותחת את סרקומרי שריר הלב לאורך חפיפה אופטימלי ומגבירה אוטומטית את עוצמת ההתכווצות ונפח הפעימה.',
    tags: ['physiology', 'cardiovascular', 'frank_starling'],
  },
  {
    id: 'pure_phys_02',
    domain: 'physiology',
    category: 'מחזור הלב (Wiggers)',
    organSystemId: 'cardiovascular',
    systemNameHe: 'מערכת הלב וכלי הדם',
    front: 'מה יוצר את קול הלב הראשון (S1) ואת קול הלב השני (S2) בעקומת וויגרס, ומהו מקטע הפליטה (EF) התקין?',
    back: 'S1 ("לוב"): סגירת המסתמים העלייתיים-חדריים (מיטרלי וטריקוספידלי) בתחילת הסיסטולה. S2 ("דוב"): סגירת המסתמים הסמי-לונריים (אאורטלי וריאתי) בתחילת הדיאסטולה. מקטע פליטה תקין: EF = SV / EDV ≈ 55%–70%.',
    tags: ['physiology', 'cardiovascular', 'wiggers'],
  },
  {
    id: 'pure_phys_03',
    domain: 'physiology',
    category: 'המודינמיקה תקינה',
    organSystemId: 'cardiovascular',
    systemNameHe: 'מערכת הלב וכלי הדם',
    front: 'כיצד מחשבים לחץ דם עורקי ממוצע (MAP) ומהו חוק פואזיי (Poiseuille) להתנגדות בכלי דם?',
    back: 'MAP ≈ DBP + 1/3(SBP − DBP) (במנוחה: ~93 mmHg; MAP = CO × SVR). לפי חוק פואזיי R ∝ ηL / r⁴ — הקטנת רדיוס עורקיק בחצי מעלה את ההתנגדות לזרימה פי 16!',
    tags: ['physiology', 'cardiovascular', 'poiseuille'],
  },
  {
    id: 'pure_phys_04',
    domain: 'physiology',
    category: 'בקרת לחץ דם',
    organSystemId: 'cardiovascular',
    systemNameHe: 'מערכת הלב וכלי הדם',
    front: 'כיצד פועל רפלקס הבארורצפטורים (Baroreceptor Reflex) לשמירת לחץ דם יציב בעת קימה פתאומית?',
    back: 'בעמידה הדם מצטבר בורידי הרגליים והמתיחה בסינוס הקרוטיד ובקשת האאורטה יורדת ← קצב הירי בגרעין ה-NTS בגזע המוח פוחת ← פעילות פאראסימפתטית יורדת וסימפתטית עולה ← האצת דופק וכיווץ עורקיקים המחזירים את ה-MAP לנורמה.',
    tags: ['physiology', 'cardiovascular', 'baroreceptor'],
  },
  {
    id: 'pure_phys_05',
    domain: 'physiology',
    category: 'מכניקת הנשימה',
    organSystemId: 'respiratory',
    systemNameHe: 'מערכת הנשימה',
    front: 'כיצד חוק בויל (Boyle) והלחץ האינטרה-פלאורלי השלילי מאפשרים שאיפה ונשיפה במנוחה?',
    back: 'התכווצות הסרעפת מגדילה את נפח החזה ומעמיקה את הלחץ הפלאורלי מ--5 ל--8 cmH₂O; לפי P×V = קבוע הלחץ הנאדיתי יורד מתחת לאטמוספירי ואוויר נכנס. נשיפה במנוחה היא פסיבית בזכות הרתע האלסטי של הריאה.',
    tags: ['physiology', 'respiratory', 'boyle'],
  },
  {
    id: 'pure_phys_06',
    domain: 'physiology',
    category: 'ספירומטריה ונפחי ריאה',
    organSystemId: 'respiratory',
    systemNameHe: 'מערכת הנשימה',
    front: 'מהם נפח החליפין (TV), הקיבולת החיונית (VC), הנפח השארי (RV) ו-TLC במבוגר ממוצע?',
    back: 'TV (שאיפה שקטה) ≈ 500 מ"ל; VC (נשיפה מרבית אחרי שאיפה מרבית = IRV+TV+ERV) ≈ 4.6 ליטר; RV (אוויר שנשאר תמיד בריאות) ≈ 1.2 ליטר; קיבולת ריאה כוללת TLC = VC + RV ≈ 5.8–6.0 ליטר.',
    tags: ['physiology', 'respiratory', 'spirometry'],
  },
  {
    id: 'pure_phys_07',
    domain: 'physiology',
    category: 'אפקט בוהר והמוגלובין',
    organSystemId: 'respiratory',
    systemNameHe: 'מערכת הנשימה',
    front: 'מהו אפקט בוהר (Bohr Effect) ומה מסיט את עקומת דיסוציאציית החמצן-המוגלובין ימינה?',
    back: 'עלייה ב-CO₂, ירידה ב-pH (עליית H⁺), עליית טמפרטורה ועליית 2,3-BPG מסיטים את העקומה ימינה (מעלים P50) — כלומר מפחיתים את הזיקה של המוגלובין לחמצן כדי לשחרר יותר O₂ לשרירים פעילים מטבולית!',
    tags: ['physiology', 'respiratory', 'bohr'],
  },
  {
    id: 'pure_phys_08',
    domain: 'physiology',
    category: 'חילוף גזים ויחס V/Q',
    organSystemId: 'respiratory',
    systemNameHe: 'מערכת הנשימה',
    front: 'כיצד נישא רוב ה-CO₂ בדם הוורידי ומהו חוק פיק (Fick) לדיפוזיית גזים בנאדית?',
    back: 'כ-70% מה-CO₂ נישא כיוני ביקרבונט (HCO₃⁻) בפלזמה (דרך אנזים Carbonic Anhydrase בכדורית האדומה), ~23% קשור להמוגלובין ו-~7% מומס. לפי חוק פיק קצב הדיפוזיה פרופורציוני לשטח הפנים ולהפרש הלחצים החלקיים והופכי לעובי הממברנה.',
    tags: ['physiology', 'respiratory', 'fick'],
  },
  {
    id: 'pure_phys_09',
    domain: 'physiology',
    category: 'סינון כלייתי (GFR)',
    organSystemId: 'urinary',
    systemNameHe: 'מערכת השתן',
    front: 'מהו קצב הסינון הגלומרולרי התקין (GFR) ואילו כוחות סטרלינג קובעים את לחץ הסינון נטו?',
    back: 'GFR תקין ≈ 125 מ"ל/דקה (~180 ליטר ביממה, מתוכם ~99% נספגים חזרה). NFP = P_GC (הידרוסטטי בנים, ~55) − P_BS (קופסית באומן, ~15) − π_GC (אונקוטי בפלזמה, ~30) ≈ +10 mmHg.',
    tags: ['physiology', 'urinary', 'gfr'],
  },
  {
    id: 'pure_phys_10',
    domain: 'physiology',
    category: 'ציר RAAS ומנגנון זרם נגדי',
    organSystemId: 'urinary',
    systemNameHe: 'מערכת השתן',
    front: 'תאר את מערכת רנין-אנגיוטנסין-אלדוסטרון (RAAS) ותפקיד לולאת הנלה בריכוז השתן.',
    back: 'תאים ג׳וקסטה-גלומרולריים משחררים רנין ← אנגיוטנסינוגן הופך ל-Ang I ← אנזים ACE בריאות ממיר ל-Ang II (כיווץ עורקיקים + שחרור אלדוסטרון לספיגת Na⁺ ומים). לולאת הנלה בונה מפל אוסמולרי במדולה (300→1200 mOsm/L) המאפשר ל-ADH לרכז שתן.',
    tags: ['physiology', 'urinary', 'raas'],
  },
  {
    id: 'pure_phys_11',
    domain: 'physiology',
    category: 'מאזן חומצה-בסיס',
    organSystemId: 'urinary',
    systemNameHe: 'מערכת השתן',
    front: 'כתוב את משוואת הנדרסון-הסלבאך (Henderson-Hasselbalch) למערכת הביקרבונט ומהו טווח ה-pH התקין בדם?',
    back: 'pH = 6.1 + log₁₀([HCO₃⁻] / (0.03 × PaCO₂)). טווח תקין בדם עורקי: pH 7.35–7.45, PaCO₂ 35–45 mmHg, HCO₃⁻ 22–26 mEq/L. הריאות מווסתות PaCO₂ תוך דקות והכליות מווסתות HCO₃⁻ תוך שעות-ימים.',
    tags: ['physiology', 'urinary', 'acid_base'],
  },
  {
    id: 'pure_phys_12',
    domain: 'physiology',
    category: 'אלקטרופיזיולוגיה עצבית',
    organSystemId: 'nervous',
    systemNameHe: 'מערכת העצבים',
    front: 'מה יוצר את פוטנציאל המנוחה (-70 mV) ומהם שלושת שלבי פוטנציאל הפעולה (Action Potential)?',
    back: 'פוטנציאל המנוחה נשמר ע"י דליפת K⁺ החוצה ומשאבת Na⁺/K⁺ ATPase (3 נתרן החוצה, 2 אשלגן פנימה). בסף (-55 mV): 1) דה-פולריזציה (כניסת Na⁺ מהירה עד +30 mV), 2) רה-פולריזציה (יציאת K⁺), 3) היפר-פולריזציה זמנית ותקופה רפרקטורית.',
    tags: ['physiology', 'nervous', 'action_potential'],
  },
  {
    id: 'pure_phys_13',
    domain: 'physiology',
    category: 'משוואת נרנסט והולכה קופצנית',
    organSystemId: 'nervous',
    systemNameHe: 'מערכת העצבים',
    front: 'מה קובעת משוואת נרנסט (Nernst) וכיצד מעטפת המיאלין מאיצה הולכה עצבית?',
    back: 'משוואת נרנסט מחשבת את פוטנציאל שיווי המשקל של יון יחיד (E_K ≈ -90 mV, E_Na ≈ +60 mV). מיאלין (תאי שוואן ב-PNS, אוליגודנדרוציטים ב-CNS) מעלה התנגדות ממברנה ומוריד קיבול, כך שהאות קופץ ממפרק רנוויה למשנהו (Saltatory Conduction) עד 120 מ׳/שנייה.',
    tags: ['physiology', 'nervous', 'nernst'],
  },
  {
    id: 'pure_phys_14',
    domain: 'physiology',
    category: 'הצומת העצב-שרירי (NMJ)',
    organSystemId: 'muscular',
    systemNameHe: 'מערכת השרירים',
    front: 'כיצד אות עצבי מוטורי הופך להתכווצות מכנית בסרקומר השריר (Excitation-Contraction Coupling)?',
    back: 'הגעת פוטנציאל פעולה ל-NMJ פותחת תעלות Ca²⁺ ← שחרור אצטילכולין לקולטנים ניקוטיניים ← פוטנציאל פעולה בצינוריות T ← שחרור Ca²⁺ מהרשת הסרקופלזמית ← קשירה לטרופונין C והזזת טרופומיוזין ← החלקת ראשי מיוזין על אקטין בצריכת ATP.',
    tags: ['physiology', 'muscular', 'nmj'],
  },
  {
    id: 'pure_phys_15',
    domain: 'physiology',
    category: 'מערכת העצבים האוטונומית',
    organSystemId: 'nervous',
    systemNameHe: 'מערכת העצבים',
    front: 'השווה בין הנוירוטרנסמיטרים והקולטנים של המערכת הסימפתטית לעומת הפאראסימפתטית באיברי המטרה.',
    back: 'סימפתטית (T1–L2): נוראדרנלין על קולטנים אדרנרגיים (α1 כיווץ כלי דם, β1 האצת לב, β2 הרחבת סימפונות). פאראסימפתטית (CN III,VII,IX,X + S2–S4): אצטילכולין על קולטנים מוסקריניים (האטת דופק, הגברת עיכול וכיווץ אישון).',
    tags: ['physiology', 'nervous', 'autonomic'],
  },
  {
    id: 'pure_phys_16',
    domain: 'physiology',
    category: 'הומאוסטזיס של גלוקוז',
    organSystemId: 'endocrine',
    systemNameHe: 'המערכת האנדוקרינית',
    front: 'כיצד פועלת לולאת המשוב השלילי בין אינסולין לגלוקגון לשמירת רמת גלוקוז תקינה (70–100 mg/dL)?',
    back: 'בעליית גלוקוז אחרי ארוחה, תאי β בלבלב מפרישים אינסולין המגייס נשאי GLUT4 לשריר ושומן ומעודד אגירת גליקוגן בכבד. בירידת גלוקוז בצום, תאי α מפרישים גלוקגון המפעיל פירוק גליקוגן (Glycogenolysis) וגלוקונאוגנזה בכבד.',
    tags: ['physiology', 'endocrine', 'glucose'],
  },
  {
    id: 'pure_phys_17',
    domain: 'physiology',
    category: 'צירים אנדוקריניים',
    organSystemId: 'endocrine',
    systemNameHe: 'המערכת האנדוקרינית',
    front: 'תאר את ציר ה-HPT (בלוטת התריס) ואת ויסות הסידן ע"י PTH וויטמין D.',
    back: 'היפותלמוס (TRH) → היפופיזה קדמית (TSH) → בלוטת התריס (T4/T3) המבצעים משוב שלילי על TRH ו-TSH. ירידת סידן בדם מעוררת שחרור PTH מיותרת התריס, שמעלה ספיגת סידן בעצם, בכליה ובמעי (דרך שפעול ויטמין D).',
    tags: ['physiology', 'endocrine', 'thyroid_pth'],
  },
  {
    id: 'pure_phys_18',
    domain: 'physiology',
    category: 'המטולוגיה והמוסטזיס תקין',
    organSystemId: 'cardiovascular',
    systemNameHe: 'מערכת הלב וכלי הדם',
    front: 'מהם שלושת שלבי ההמוסטזיס הפיזיולוגי התקין וכיצד מווסת ייצור כדוריות הדם האדומות?',
    back: '1) כיווץ מקומי של שריר חלק בכלי הדם, 2) יצירת פקק טסיות ראשוני (היצמדות דרך vWF והצטברות), 3) מפל הקרישה ההופך פיברינוגן לרשת פיברין יציבה (דרך תרומבין). ייצור כדוריות אדומות מווסת ע"י אריתרופואטין (EPO) מהכליה.',
    tags: ['physiology', 'hematology', 'hemostasis'],
  },
  {
    id: 'pure_phys_19',
    domain: 'physiology',
    category: 'פיזיולוגיית מערכת החיסון',
    organSystemId: 'lymphatic',
    systemNameHe: 'מערכת הלימפה והחיסון',
    front: 'מה ההבדל בין חסינות מולדת (Innate) לחסינות נרכשת (Adaptive) ומה תפקיד תאי T מול תאי B?',
    back: 'מולדת: מהירה ולא-ספציפית (עור, נויטרופילים, מקרופאגים, תאי NK ומשלים). נרכשת: ספציפית ובעלת זיכרון חיסוני — תאי B מתמיינים לתאי פלזמה המייצרים נוגדנים (IgG/IgM/IgA), ותאי T (CD4 עוזרים ו-CD8 ציטוטוקסיים) מזהים אנטיגנים על MHC.',
    tags: ['physiology', 'lymphatic', 'immunity'],
  },
  {
    id: 'pure_phys_20',
    domain: 'physiology',
    category: 'עיכול והורמונים',
    organSystemId: 'digestive',
    systemNameHe: 'מערכת העיכול',
    front: 'מהם התפקידים הפיזיולוגיים של שלושת הורמוני העיכול העיקריים: גסטרין, סקרטין ו-CCK?',
    back: 'גסטרין (מהקיבה): מעודד הפרשת HCl ותנועתיות קיבה. סקרטין (מהתריסריון בתגובה לחומצה): מעודד הפרשת ביקרבונט מהלבלב לסתירת ה-Chyme. כולציסטוקינין CCK (בתגובה לשומן וחלבון): מכווץ את כיס המרה ומעודד אנזימי לבלב.',
    tags: ['physiology', 'digestive', 'hormones'],
  },
  {
    id: 'pure_phys_21',
    domain: 'physiology',
    category: 'ויסות טמפרטורה (תרמורגולציה)',
    organSystemId: 'integumentary',
    systemNameHe: 'מערכת הכסות (העור)',
    front: 'כיצד שומר ההיפותלמוס על טמפרטורת ליבה קבועה (~37°C) בחום ובקור?',
    back: 'בעליית חום: הרחבת כלי דם עוריים (Vasodilation) להקרנת חום + הפעלת בלוטות זיעה לאידוי. בירידת חום: כיווץ כלי דם עוריים לשימור חום בליבה, רעד שרירי בלתי-רצוני (Shivering) ועליית מטבוליזם תאי.',
    tags: ['physiology', 'integumentary', 'thermoregulation'],
  },
  {
    id: 'pure_phys_22',
    domain: 'physiology',
    category: 'פיזיולוגיית שריר ואימון',
    organSystemId: 'muscular',
    systemNameHe: 'מערכת השרירים',
    front: 'השווה בין סיבי שריר איטיים (Type I) לסיבים מהירים (Type IIb/IIx) מבחינת מטבוליזם ועמידות.',
    back: 'Type I (אדומים, איטיים): עשירים במיטוכונדריה, מיוגלובין ונימים; מפיקים ATP בנשימה אירובית (~32–36 ATP לגלוקוז) ועמידים מאוד לעייפות (יציבה וריצות ארוכות). Type IIx (לבנים, מהירים): כוח מתפרץ גבוה, גליקוליזה אנאירובית ומתעייפים מהר.',
    tags: ['physiology', 'muscular', 'metabolism'],
  },
  {
    id: 'pure_phys_23',
    domain: 'physiology',
    category: 'כוחות סטרלינג בנימים',
    organSystemId: 'cardiovascular',
    systemNameHe: 'מערכת הלב וכלי הדם',
    front: 'כיצד כוחות סטרלינג בנים גופני מאזנים יציאת נוזל וכניסתו חזרה, ומה תפקיד מערכת הלימפה?',
    back: 'בקצה העורקיקי הלחץ ההידרוסטטי (~35 mmHg) גובר על הלחץ האונקוטי של אלבומין (~25 mmHg) ונוצר סינון החוצה; בקצה הוורידוני הלחץ יורד (~15 mmHg) ורוב הנוזל נספג חזרה. עודף של ~2–3 ליטר ביום מוחזר לזרם הדם דרך מערכת הלימפה.',
    tags: ['physiology', 'cardiovascular', 'starling'],
  },
  {
    id: 'pure_phys_24',
    domain: 'physiology',
    category: 'אנטומיה ופיזיולוגיה של מערכת העיכול',
    organSystemId: 'digestive',
    systemNameHe: 'מערכת העיכול',
    front: 'מדוע ספיגת ויטמין B12 תלויה בקיבה ובסוף המעי הדק (Terminal Ileum)?',
    back: 'התאים הפריאטליים בקיבה מפרישים את הפקטור הפנימי (Intrinsic Factor) הנקשר לוויטמין B12 ומגן עליו מעיכול. התצמיד B12-IF נספג באופן בלעדי דרך קולטנים ייעודיים באילאום הסופי.',
    tags: ['physiology', 'digestive', 'absorption'],
  },
];

// 3. PATHOLOGY & DIAGNOSTICS DECK (16 cards: 8 pathology mechanisms + ECG + Stethoscope + Shock pathophysiology)
const PATHOLOGY_CARDS = [
  {
    id: 'path_01_tension_pneumo',
    domain: 'pathology',
    category: 'פתולוגיה ריאתית',
    organSystemId: 'respiratory',
    systemNameHe: 'מערכת הנשימה',
    front: 'מהו המנגנון הפתופיזיולוגי של חזה אוויר בלחץ (Tension Pneumothorax) ומדוע הוא יוצר הלם חסימתי?',
    back: 'שסתום חד-כיווני מכניס אוויר לחלל הפלאורה ללא יכולת יציאה ← הריאה קורסת והמדיאסטינום נדחק לצד הנגדי ← קיפול הוורידים הנבובים (SVC/IVC) וחסימת ההחזר הוורידי ללב (JVD + ירידת CO חדה).',
    tags: ['pathology', 'respiratory', 'obstructive_shock'],
  },
  {
    id: 'path_02_epidural_vs_subdural',
    domain: 'pathology',
    category: 'נוירופתולוגיה והדמיה',
    organSystemId: 'nervous',
    systemNameHe: 'מערכת העצבים',
    front: 'מה ההבדל בין דימום אפידורלי לסובדורלי במוח מבחינת מקור כלי הדם ומראה ב-CT?',
    back: 'אפידורלי: קרע עורקי (העורק המנינגאלי האמצעי מאחורי העצם הרקתית), צורה עדשתית דו-קמורה שאינה חוצה תפרי גולגולת, מתבטא לעיתים ב"חלון צלול". סובדורלי: קרע ורידי (Bridging Veins), צורה סהרונית החוצה תפרים.',
    tags: ['pathology', 'nervous', 'ct'],
  },
  {
    id: 'path_03_cushing_triad',
    domain: 'pathology',
    category: 'נוירופתולוגיה (ICP)',
    organSystemId: 'nervous',
    systemNameHe: 'מערכת העצבים',
    front: 'מהו המנגנון של משולש קושינג (Cushing\'s Triad) לפי דוקטרינת מונרו-קלי ומהם 3 סימניו?',
    back: 'עליית ICP מעבר לנפח הפיצוי בגולגולת מורידה זילוח מוחי (CPP = MAP − ICP). גזע המוח מפעיל כיווץ כלי דם אדיר להעלאת SBP (התרחבות PP), הבארורצפטורים מאטים דופק (ברדיקרדיה) ולחץ על המדולה משבש נשימה.',
    tags: ['pathology', 'nervous', 'icp'],
  },
  {
    id: 'path_04_stemi_lad',
    domain: 'pathology',
    category: 'פתולוגיה לבבית',
    organSystemId: 'cardiovascular',
    systemNameHe: 'מערכת הלב וכלי הדם',
    front: 'מה קורה ברקמת המיוקרד באוטם טרנסמורלי (STEMI) בחסימת LAD ואיך הוא נראה באק"ג?',
    back: 'קרע רובד טרשתי ויצירת קריש חוסמים לחלוטין את ה-LAD ← איסכמיה ונמק לכל עובי דופן חדר שמאל ← עליית מקטע ST בגל זרם פציעה, שחרור טרופונין וסיכון גבוה להפרעות קצב חדריות (VF/pVT).',
    tags: ['pathology', 'cardiovascular', 'stemi'],
  },
  {
    id: 'path_05_ecg_vf_pvt',
    domain: 'pathology',
    category: 'פיענוח אק"ג (ECG)',
    organSystemId: 'cardiovascular',
    systemNameHe: 'מערכת הלב וכלי הדם',
    front: 'מה מבדיל באק"ג בין פרפור חדרים (VF), טכיקרדיה חדרית (VT), אסיסטולה ו-PEA?',
    back: 'VF: פעילות חשמלית כאוטית ללא QRS מוגדר. VT: קומפלקסי QRS רחבים, מהירים וסדירים (>150/דק׳). אסיסטולה: קו איזואלקטרי שטוח ללא פעילות. PEA: גלים חשמליים מאורגנים אך ללא התכווצות מכנית או דופק.',
    tags: ['pathology', 'ecg', 'arrhythmia'],
  },
  {
    id: 'path_06_ecg_afib_avblock',
    domain: 'pathology',
    category: 'פיענוח אק"ג (ECG)',
    organSystemId: 'cardiovascular',
    systemNameHe: 'מערכת הלב וכלי הדם',
    front: 'כיצד מזהים פרפור פרוזדורים (AFib) לעומת חסם הולכה AV מתקדם באק"ג?',
    back: 'ב-AFib: היעדר גלי P מוגדרים, קו בסיס רוטט ומרווחי R–R בלתי-סדירים לחלוטין ("Irregularly Irregular"). בחסם AV מתקדם: גלי P סדירים שחלקם או כולם אינם מועברים לקומפלקס QRS, עם ברדיקרדיה חמורה.',
    tags: ['pathology', 'ecg', 'afib'],
  },
  {
    id: 'path_07_auscultation_wheeze_stridor',
    domain: 'pathology',
    category: 'האזנה בסטטוסקופ',
    organSystemId: 'respiratory',
    systemNameHe: 'מערכת הנשימה',
    front: 'מה ההבדל המכני והקליני בין צפצופים (Wheezing) לבין סטרידור (Stridor)?',
    back: 'צפצופים (Wheezing): קול מוזיקלי גבוה בעיקר בנשיפה עקב היצרות דרכי אוויר תחתונות (ברונכוספאזם באסתמה/אנפילקסיס). סטרידור (Stridor): קול צורם בעיקר בשאיפה עקב חסימת דרכי אוויר עליונות (גרון/מיתרי קול).',
    tags: ['pathology', 'auscultation', 'respiratory'],
  },
  {
    id: 'path_08_auscultation_crackles_muffled',
    domain: 'pathology',
    category: 'האזנה בסטטוסקופ',
    organSystemId: 'cardiovascular',
    systemNameHe: 'מערכת הלב וכלי הדם',
    front: 'על מה מעידים חרחורים רטובים (Crackles/Rales) בריאות לעומת קולות לב עמומים (Muffled Heart Sounds)?',
    back: 'חרחורים (Crackles): פתיחת נאדיות מלאות נוזל (בצקת ריאות מאי-ספיקת לב שמאלית או דלקת ריאות). קולות לב עמומים + JVD + תת-לחץ דם = משולש בק (Beck\'s Triad) האופייני לטמפונדה לבבית.',
    tags: ['pathology', 'auscultation', 'cardiovascular'],
  },
  {
    id: 'path_09_shock_types',
    domain: 'pathology',
    category: 'פתופיזיולוגיית הלם',
    organSystemId: 'cardiovascular',
    systemNameHe: 'מערכת הלב וכלי הדם',
    front: 'מהם 4 סוגי ההלם העיקריים וכיצד נבדלים בהם תפוקת הלב (CO) וההתנגדות ההיקפית (SVR)?',
    back: '1) היפוולמי (איבוד נפח): ↓CO, ↑SVR (עור קר). 2) קרדיוגני (כשל משאבה): ↓CO, ↑SVR. 3) חסימתי (חזה אוויר/טמפונדה/PE): ↓CO, ↑SVR. 4) דיסטריבוטיבי (אנפילקטי/ספטי/נוירוגני): ↓SVR חד מהרחבת כלי דם!',
    tags: ['pathology', 'shock', 'hemodynamics'],
  },
  {
    id: 'path_10_hypovolemic_classes',
    domain: 'pathology',
    category: 'פתופיזיולוגיית הלם',
    organSystemId: 'cardiovascular',
    systemNameHe: 'מערכת הלב וכלי הדם',
    front: 'מדוע לחץ הדם הסיסטולי נשאר תקין בשלבי הלם I–II אך הפרש הדופק (Pulse Pressure) מצטמצם?',
    back: 'שפעול סימפתטי מכווץ עורקיקים ומעלה את הלחץ הדיאסטולי (DBP) בעוד נפח הפעימה יורד — לכן הפרש הדופק (SBP−DBP) מצטמצם (<30 mmHg). רק מאיבוד >30% מנפח הדם (שלב III) הפיצוי קורס וה-SBP צונח <90.',
    tags: ['pathology', 'shock', 'classes'],
  },
  {
    id: 'path_11_neurogenic_shock',
    domain: 'pathology',
    category: 'פתופיזיולוגיית הלם',
    organSystemId: 'nervous',
    systemNameHe: 'מערכת העצבים',
    front: 'מהו המאפיין הייחודי של הלם נוירוגני המבדיל אותו מהלם היפוולמי?',
    back: 'קטיעת הטונוס הסימפתטי בפגיעת חוט שדרה גבוהה מותירה את עצב הוואגוס ללא מענה ← שילוב של תת-לחץ דם + ברדיקרדיה (במקום טכיקרדיה!) + עור חם, יבש וורוד מתחת לגובה הפגיעה.',
    tags: ['pathology', 'nervous', 'shock'],
  },
  {
    id: 'path_12_splenic_kehr',
    domain: 'pathology',
    category: 'פתולוגיה בטנית',
    organSystemId: 'lymphatic',
    systemNameHe: 'מערכת הלימפה והחיסון',
    front: 'מהו "סימן קר" (Kehr\'s Sign) ומדוע דימום בחלל הצפק מקרין כאב לכתף שמאל?',
    back: 'דם חופשי תחת הסרעפת השמאלית (למשל מקרע טחול) מגרה את עצב הסרעפת (C3–C5); המוח מפרש את האות כאילו הגיע מדרמטומי העור C3–C4 בכתף שמאל (כאב מוקרן).',
    tags: ['pathology', 'lymphatic', 'spleen'],
  },
  {
    id: 'path_13_aortocaval_compression',
    domain: 'pathology',
    category: 'פתופיזיולוגיה בהיריון',
    organSystemId: 'reproductive',
    systemNameHe: 'מערכת הרבייה והיריון',
    front: 'מהו מנגנון Supine Hypotensive Syndrome בהיריון מתקדם (>20 שבועות)?',
    back: 'בשכיבה שטוחה על הגב, הרחם הכבד דוחס את הווריד הנבוב התחתון (IVC) כנגד עמוד השדרה ← ירידה של עד 30% בהחזר הוורידי (Preload), צניחת תפוקת הלב וירידת זילוח לשליה ולמוח.',
    tags: ['pathology', 'reproductive', 'ivc'],
  },
  {
    id: 'path_14_lethal_triad_mechanism',
    domain: 'pathology',
    category: 'קואגולופתיה ומטבוליזם',
    organSystemId: 'cardiovascular',
    systemNameHe: 'מערכת הלב וכלי הדם',
    front: 'כיצד שלושת קודקודי "משולש המוות" (היפותרמיה, חמצת, קואגולופתיה) מזינים זה את זה במעגל קסמים?',
    back: 'זילוח לקוי עובר למטבוליזם אנאירובי ← הצטברות לקטט וחמצת ← החמצת וההיפותרמיה (<35°C) משביתות את האנזימים של מפל הקרישה ואת תפקוד הטסיות ← קואגולופתיה המחמירה את איבוד הדם.',
    tags: ['pathology', 'coagulation', 'acidosis'],
  },
  {
    id: 'path_15_anaphylaxis_mechanism',
    domain: 'pathology',
    category: 'אימונופתולוגיה',
    organSystemId: 'lymphatic',
    systemNameHe: 'מערכת הלימפה והחיסון',
    front: 'מהו המנגנון התאי של תגובה אנפילקטית מערכתית (רגישות יתר סוג I)?',
    back: 'קשירת אלרגן לנוגדני IgE על תאי פיטום (Mast Cells) ובאזופילים גורמת לשחרור מהיר של היסטמין, טריפטאז ולויקוטריאנים ← הרחבת כלי דם חריפה, דליפת פלזמה (בצקת גרון/אורטיקריה) וכיווץ סימפונות חמור.',
    tags: ['pathology', 'immunology', 'anaphylaxis'],
  },
  {
    id: 'path_16_crush_rhabdo',
    domain: 'pathology',
    category: 'פתולוגיה כלייתית ושרירית',
    organSystemId: 'urinary',
    systemNameHe: 'מערכת השתן',
    front: 'מה מתרחש בשחרור גפה לכודה בתסמונת מעיכה (Crush Syndrome) ומדוע הוא מסכן את הלב והכליות?',
    back: 'תאי שריר שעברו נמק איסכמי משחררים למחזור הדם כמויות אדירות של אשלגן (היפרקלמיה ← הפרעות קצב קטלניות), חומצת חלב ומיוגלובין (שוקע באבוביות הכליה וגורם לאי-ספיקת כליות חריפה).',
    tags: ['pathology', 'urinary', 'muscular'],
  },
];

// 4. FIRST AID & EMERGENCY DECK (Curated MDA / AHA 2025 / SABCDE / CAT / MCI cards)
const FIRST_AID_CORE_CARDS = [
  {
    id: 'fa_01_sabcde',
    domain: 'first_aid',
    category: 'פרוטוקול SABCDE מד"א',
    organSystemId: 'cardiovascular',
    systemNameHe: 'מערכת הלב וכלי הדם',
    front: 'מהם 6 שלבי פרוטוקול SABCDE במד"א ומהי הפעולה הראשונה בכל זירת דימום?',
    back: 'S — בטיחות זירה, כפפות (BSI) והזעקת 101; A — נתיב אוויר וציר עמ"ש; B — נשימה וחזה אוטם; C — עצירת דימום פורץ וזילוח; D — הכרה (AVPU/GCS), אישונים ו-SAMPLE; E — חשיפה, שמיכת מילוט וקיבוע.',
    tags: ['first_aid', 'sabcde', 'mda'],
  },
  {
    id: 'fa_02_cat_rules',
    domain: 'first_aid',
    category: 'עצירת דימומים (CAT)',
    organSystemId: 'cardiovascular',
    systemNameHe: 'מערכת הלב וכלי הדם',
    front: 'מהם 4 כללי הזהב להנחת חוסם עורקים CAT בגפה, והיכן אסור בהחלט להניח אותו?',
    back: '1) בגפיים בלבד בדימום עורקי פורץ/קטיעה, 2) 5–7 ס"מ מעל הפצע (לעולם לא על מפרק!), 3) סיבוב המקל עד עצירת הדם ונעילה, 4) רישום שעת הנחה מדויקת — ולא משחררים בשטח! אסור בהחלט בצוואר, בחזה, בבטן ובהכשת נחש.',
    tags: ['first_aid', 'cat', 'hemorrhage'],
  },
  {
    id: 'fa_03_junctional_packing',
    domain: 'first_aid',
    category: 'עצירת דימומים',
    organSystemId: 'cardiovascular',
    systemNameHe: 'מערכת הלב וכלי הדם',
    front: 'כיצד מטפלים בדימום עורקי פורץ באזור צומת (צוואר, בית שחי, מפשעה) שבו לא ניתן להניח CAT?',
    back: 'מבצעים דחיסת פצע עמוקה (Wound Packing) באמצעות גזה (עדיף המוסטטית) אל תוך חלל הפצע עד למקור הכלי המדמם + לחץ ישיר רציף וחזק למשך 3–5 דקות לפחות, מבלי להסיר גזה ספוגה, והזעקת 101 דחופה.',
    tags: ['first_aid', 'wound_packing'],
  },
  {
    id: 'fa_04_chest_seal',
    domain: 'first_aid',
    category: 'טראומת חזה',
    organSystemId: 'respiratory',
    systemNameHe: 'מערכת הנשימה',
    front: 'איך מזהים פצע חזה יונק ומהי החבישה המצילה חיים בשטח?',
    back: 'זיהוי: פצע חודר בדופן החזה עם קול יניקת אוויר, בועות דם וצניחת SpO₂. טיפול: הנחת חבישה אוטמת שסתומית או אטימה 3-צדדית (Chest Seal) בסוף נשיפה כדי למנוע כניסת אוויר ולאפשר ליציאת לחץ, העשרת חמצן ו-101.',
    tags: ['first_aid', 'chest_seal'],
  },
  {
    id: 'fa_05_impaled_object',
    domain: 'first_aid',
    category: 'טראומה מורכבת',
    organSystemId: 'skeletal',
    systemNameHe: 'מערכת השלד והמפרקים',
    front: 'מהו כלל הברזל בטיפול בגוף זר נעוץ (סכין/מוט ברזל) ומדוע?',
    back: 'לעולם אל תשלוף גוף זר נעוץ! הגוף הזר משמש כטמפון טבעי החוסם כלי דם עמוק שנקרע. יש לקבע את הגוף הזר משני צדיו בעזרת גזות מגולגלות/תחבושות כדי למנוע תזוזה, ולפנות בהול 101.',
    tags: ['first_aid', 'impaled'],
  },
  {
    id: 'fa_06_clot_protection',
    domain: 'first_aid',
    category: 'עצירת דימומים',
    organSystemId: 'cardiovascular',
    systemNameHe: 'מערכת הלב וכלי הדם',
    front: 'מדוע אסור להסיר גזה ספוגה בדם מפצע ומדוע אסור "להציץ" כל כמה שניות?',
    back: 'הסרת הגזה תולשת את פקק הטסיות ורשת הפיברין הראשונית ומחדשת את השטף! אם גזה נספגה, מניחים גזה נוספת ישירות מעליה וממשיכים לחץ ישיר רציף.',
    tags: ['first_aid', 'bleeding'],
  },
  {
    id: 'fa_07_cpr_quality',
    domain: 'first_aid',
    category: 'החייאה (AHA 2025)',
    organSystemId: 'cardiovascular',
    systemNameHe: 'מערכת הלב וכלי הדם',
    front: 'מהם מדדי האיכות של עיסויי חזה במבוגר לפי הנחיות AHA 2025?',
    back: 'קצב 100–120 עיסויים בדקה, עומק 5–6 ס"מ במרכז עצם החזה, שחרור מלא של בית החזה (Full Recoil) למילוי לבבי, מינימום הפסקות (<10 שנ׳) וחיבור AED ברגע שמגיע!',
    tags: ['first_aid', 'cpr', 'aha2025'],
  },
  {
    id: 'fa_08_aed_shockable',
    domain: 'first_aid',
    category: 'דפיברילטור AED',
    organSystemId: 'cardiovascular',
    systemNameHe: 'מערכת הלב וכלי הדם',
    front: 'אילו שני קצבים הם ברי-שוק ב-AED ואילו אינם ברי-שוק, ומה עושים מיד אחרי מתן שוק?',
    back: 'ברי-שוק: VF ו-pVT בלבד. לא ברי-שוק: אסיסטולה ו-PEA. מיד לאחר מתן השוק (ללא בדיקת דופק!) חוזרים מיידית ל-2 דקות של עיסויי חזה איכותיים עד לבדיקת הקצב הבאה של ה-AED.',
    tags: ['first_aid', 'aed'],
  },
  {
    id: 'fa_09_anaphylaxis_epipen',
    domain: 'first_aid',
    category: 'מצבי חירום A-B-C',
    organSystemId: 'lymphatic',
    systemNameHe: 'מערכת הלימפה והחיסון',
    front: 'מהו הטיפול המיידי באנפילקסיס, היכן מזריקים אפיפן וכמה זמן מחזיקים אותו לחוץ?',
    back: 'מזרק אפיפן (אדרנלין 0.3 מ"ג במבוגר / 0.15 בילד) בזווית 90° לשריר הירך הקדמי-חיצוני (Vastus Lateralis — ניתן דרך בגד), החזקה ל-3–10 שניות, הזעקת 101 והכנת מנה שנייה אם אין שיפור לאחר 5–15 דקות.',
    tags: ['first_aid', 'anaphylaxis', 'epipen'],
  },
  {
    id: 'fa_10_thermal_burns',
    domain: 'first_aid',
    category: 'כוויות תרמיות',
    organSystemId: 'integumentary',
    systemNameHe: 'מערכת הכסות (העור)',
    front: 'כיצד מטפלים בכוויה תרמית נרחבת ומה אסור בהחלט לשים עליה?',
    back: 'מקררים במים פושרים זורמים (לא קרח!) לזמן מוגבל תוך מניעת היפותרמיה, מסירים תכשיטים/שעונים לפני בצקת, מכסים בגזה סטרילית רפויה או ניילון נקי, עוטפים בשמיכת מילוט ומזעיקים 101. אסור משחות, שמן, קרח או פיצוץ שלפוחיות.',
    tags: ['first_aid', 'burns'],
  },
  {
    id: 'fa_11_jumpstart_peds',
    domain: 'first_aid',
    category: 'אר"ן — JumpSTART',
    organSystemId: 'respiratory',
    systemNameHe: 'מערכת הנשימה',
    front: 'מהו ההבדל הקריטי במיון אר"ן ילדים (JumpSTART) לעומת מבוגרים (START) אצל ילד שאינו נושם אך יש לו דופק?',
    back: 'בילד ללא נשימה עם דופק נמוש, לאחר פתיחת נתיב אוויר נותנים 5 הנשמות הצלה! אם שב לנשום ← מסווג אדום (דחוף); רק אם נותר ללא נשימה ← שחור. טווח נשימה תקין ב-JumpSTART הוא 15–45 לדקה.',
    tags: ['first_aid', 'mci', 'pediatrics'],
  },
  {
    id: 'fa_12_mist_101',
    domain: 'first_aid',
    category: 'דיווח למד"א 101',
    organSystemId: 'cardiovascular',
    systemNameHe: 'מערכת הלב וכלי הדם',
    front: 'מהם ראשי התיבות של דיווח MIST להעברת פצוע טראומה לצוות מד"א 101?',
    back: 'M — Mechanism (מנגנון פציעה), I — Injuries (פגיעות מזוהות), S — Signs (מדדים חיוניים והכרה AVPU), T — Treatments (טיפולים שניתנו, כולל שעת הנחת CAT!).',
    tags: ['first_aid', 'mist', 'mda'],
  },
];

let cachedDomainDecks = null;

/**
 * בונה את 4 חפיסות הכרטיסיות המופרדות לחלוטין לפי תחום ידע (אפס זליגה לאנטומיה ופיזיולוגיה!).
 */
export function buildDomainFlashcards() {
  if (cachedDomainDecks) return cachedDomainDecks;

  // Include canonical protocol & first-aid relevance cards strictly inside the first_aid domain!
  const canonicalCards = generateCanonicalFlashcards();
  const extraFirstAidCards = canonicalCards
    .filter((c) => c.id.startsWith('proto_') || c.category === 'רלוונטיות לעזרה ראשונה')
    .map((c) => ({
      ...c,
      domain: 'first_aid',
    }));

  const first_aid = [...FIRST_AID_CORE_CARDS, ...extraFirstAidCards];
  const anatomy = [...PURE_ANATOMY_CARDS];
  const physiology = [...PURE_PHYSIOLOGY_CARDS];
  const pathology = [...PATHOLOGY_CARDS];

  cachedDomainDecks = {
    anatomy,
    physiology,
    pathology,
    first_aid,
    all: [...anatomy, ...physiology, ...pathology, ...first_aid],
  };
  return cachedDomainDecks;
}

/**
 * מחזיר כרטיסיות FSRS נקיות עבור תחום מסוים ('anatomy' | 'physiology' | 'pathology' | 'first_aid' | 'all').
 */
export function getDomainFlashcards(domain = 'all') {
  const decks = buildDomainFlashcards();
  return decks[domain] || decks.all;
}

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
// DOMAIN-SPECIFIC 60-SECOND MICRO-DRILL DATA BANKS
// =========================================================================

// 1. PURE ANATOMY MICRO-DRILL (Organ Borders, Blood Supply, Innervation & 12 Systems — ZERO First Aid!)
const PURE_ANATOMY_DRILL_ITEMS = [
  {
    id: 'pa_1',
    systemId: 'cardiovascular',
    question: 'מהו עובי הדופן הממוצע של החדר השמאלי בלב בהשוואה לחדר הימני?',
    answer: '12–15 מ"מ (פי 3 מהחדר הימני)',
    options: ['12–15 מ"מ (פי 3 מהחדר הימני)', '3–5 מ"מ (זהה לחדר הימני)', '2–3 מ"מ (דק מהחדר הימני)', '25–30 מ"מ (פי 8 מהחדר הימני)'],
    explain: 'החדר השמאלי דוחף דם לכל המחזור הגופני בלחץ ~120 mmHg ולכן דופנו עבה פי 3 מזו של החדר הימני.',
  },
  {
    id: 'pa_2',
    systemId: 'respiratory',
    question: 'כמה אונות וכמה סדקים יש בריאה הימנית לעומת הריאה השמאלית?',
    answer: 'בימנית 3 אונות ו-2 סדקים; בשמאלית 2 אונות וסדק 1',
    options: ['בימנית 3 אונות ו-2 סדקים; בשמאלית 2 אונות וסדק 1', 'בימנית 2 אונות וסדק 1; בשמאלית 3 אונות ו-2 סדקים', 'בשתיהן 3 אונות ו-2 סדקים סימטריים', 'בימנית 4 אונות; בשמאלית 2 אונות'],
    explain: 'הלב הנוטה שמאלה מפנה מקום בשקע הלבבי של הריאה השמאלית, ולכן יש בה 2 אונות בלבד.',
  },
  {
    id: 'pa_3',
    systemId: 'respiratory',
    question: 'באיזה גובה חוליות עובר הוושט דרך הסרעפת (Esophageal Hiatus)?',
    answer: 'גובה חוליה T10',
    options: ['גובה חוליה T10', 'גובה חוליה T8', 'גובה חוליה T12', 'גובה חוליה L2'],
    explain: 'כלל 8-10-12 בסרעפת: T8 וריד נבוב תחתון, T10 ושט, T12 אבי העורקים.',
  },
  {
    id: 'pa_4',
    systemId: 'nervous',
    question: 'אילו שורשי חוליות מרכיבים את עצב הסרעפת (Phrenic Nerve)?',
    answer: 'C3, C4, C5',
    options: ['C3, C4, C5', 'C5–T1', 'T1–T6', 'L2–L4'],
    explain: 'עצב הסרעפת נובע מ-C3–C5 ויורד לאורך בית החזה להפעלת שריר הסרעפת.',
  },
  {
    id: 'pa_5',
    systemId: 'cardiovascular',
    question: 'איזה כלי דם מזין את המחיצה הבין-חדרית והדופן הקדמית של החדר השמאלי?',
    answer: 'העורק הכלילי השמאלי היורד (LAD)',
    options: ['העורק הכלילי השמאלי היורד (LAD)', 'העורק הכלילי הימני (RCA)', 'הווריד הנבוב העליון (SVC)', 'עורק התרדמה החיצוני'],
    explain: 'ה-LAD יוצא מהעורק הכלילי השמאלי (LCA) ויורד בחריץ הבין-חדרי הקדמי.',
  },
  {
    id: 'pa_6',
    systemId: 'digestive',
    question: 'מהו מקור ~75% מאספקת הדם אל הכבד?',
    answer: 'וריד השער (Hepatic Portal Vein)',
    options: ['וריד השער (Hepatic Portal Vein)', 'עורק הכבד הראשי (Hepatic Artery)', 'וריד הנבוב התחתון (IVC)', 'עורק הטחול (Splenic Artery)'],
    explain: 'וריד השער מביא לכבד דם ורידי עשיר בנוטריינטים מהמעיים, מהקיבה ומהטחול לעיבוד מטבולי.',
  },
  {
    id: 'pa_7',
    systemId: 'urinary',
    question: 'באיזה מדור אנטומי ובאיזה גובה חוליות שוכנות הכליות?',
    answer: 'רטרופריטונאלית בגובה T12–L3',
    options: ['רטרופריטונאלית בגובה T12–L3', 'תוך-צפקית בגובה T6–T9', 'באגן הקדמי בגובה S1–S3', 'במדיאסטינום האחורי בגובה T4–T8'],
    explain: 'הכליות שוכנות מאחורי קרום הצפק (רטרופריטונאום); הימנית מעט נמוכה יותר בגלל אונת הכבד הימנית.',
  },
  {
    id: 'pa_8',
    systemId: 'nervous',
    question: 'היכן ממוקם החומר האפור בחוט השדרה לעומת החומר הלבן?',
    answer: 'חומר אפור במרכז (צורת פרפר) ולבן בהיקף',
    options: ['חומר אפור במרכז (צורת פרפר) ולבן בהיקף', 'חומר אפור בהיקף ולבן במרכז כמו במוח', 'חומר אפור רק בקרן הקדמית ללא לבן', 'חומר לבן בלבד ללא גופי תאים'],
    explain: 'בחוט השדרה גופי הנוירונים יוצרים H/פרפר מרכזי ומסביבם עוברות המסילות העולות והיורדות.',
  },
  {
    id: 'pa_9',
    systemId: 'skeletal',
    question: 'מהו סימן הזיהוי הבלעדי של חוליות הצוואר (C1–C7)?',
    answer: 'נקבים בזיזי הרוחב (Foramina Transversaria)',
    options: ['נקבים בזיזי הרוחב (Foramina Transversaria)', 'משטחי מפרק ל-12 זוגות צלעות', 'גוף מסיבי בצורת כליה ללא נקבים', 'איחוי מוחלט לסקרום'],
    explain: 'דרך נקבי זיזי הרוחב בחוליות הצוואר עולה העורק הוורטברלי אל מעגל ויליס במוח.',
  },
  {
    id: 'pa_10',
    systemId: 'muscular',
    question: 'איזה עצב מעצבב את ארבעת ראשי שריר הארבע-ראשי (Quadriceps Femoris)?',
    answer: 'עצב הירך (Femoral Nerve — L2–L4)',
    options: ['עצב הירך (Femoral Nerve — L2–L4)', 'העצב הסכיאטי (Sciatic Nerve)', 'העצב המדיאני (Median Nerve)', 'עצב הסרעפת (Phrenic Nerve)'],
    explain: 'עצב הירך מעצבב את המדור הקדמי של הירך (יישור הברך) ותחושת העור הקדמי.',
  },
  {
    id: 'pa_11',
    systemId: 'endocrine',
    question: 'איזו שכבה בקליפת האדרנל מפרישה את ההורמון אלדוסטרון?',
    answer: 'Zona Glomerulosa (השכבה החיצונית)',
    options: ['Zona Glomerulosa (השכבה החיצונית)', 'Zona Fasciculata (השכבה האמצעית)', 'Zona Reticularis (השכבה הפנימית)', 'ליבת האדרנל (Adrenal Medulla)'],
    explain: 'לפי סדר GFR מהחוץ פנימה: Glomerulosa (אלדוסטרון), Fasciculata (קורטיזול), Reticularis (אנדרוגנים).',
  },
  {
    id: 'pa_12',
    systemId: 'lymphatic',
    question: 'מהו תפקיד המוח האדום (Red Pulp) לעומת המוח הלבן (White Pulp) בטחול?',
    answer: 'מוח אדום מסנן כדוריות דם אדומות; מוח לבן מבצע בקרה חיסונית (T/B)',
    options: [
      'מוח אדום מסנן כדוריות דם אדומות; מוח לבן מבצע בקרה חיסונית (T/B)',
      'מוח אדום מייצר אינסולין; מוח לבן מייצר מרה',
      'מוח אדום מייצר טסיות; מוח לבן מסנן שתן',
      'שניהם מפרישים הורמוני תריס בלבד',
    ],
    explain: 'הטחול משלב סינון דם מיקרוסקופי במוח האדום עם פעילות לימפוציטים בזקיקי המוח הלבן.',
  },
  {
    id: 'pa_13',
    systemId: 'integumentary',
    question: 'איזו שכבה באפידרמיס מכילה תאי גזע מתחלקים ומלנוציטים?',
    answer: 'Stratum Basale (השכבה הבזאלית)',
    options: ['Stratum Basale (השכבה הבזאלית)', 'Stratum Corneum (השכבה הקרנית)', 'Stratum Lucidum', 'ההיפודרמיס התת-עורי'],
    explain: 'התאים החדשים נוצרים ב-Stratum Basale ונודדים מעלה במשך ~28 יום עד לשכבה הקרנית.',
  },
  {
    id: 'pa_14',
    systemId: 'special_senses',
    question: 'באיזה חלק של האוזן הפנימית מתרחשת המרת גלי הקול לאות עצבי?',
    answer: 'איבר קורטי בתוך השבלול (Cochlea)',
    options: ['איבר קורטי בתוך השבלול (Cochlea)', 'התעלות החצי-עגולות', 'עור התוף (Tympanic Membrane)', 'עצם הארכוף (Stapes)'],
    explain: 'תאי השיער באיבר קורטי שבשבלול רגישים לתדרי קול שונים לאורך הממברנה הבזילרית.',
  },
  {
    id: 'pa_15',
    systemId: 'digestive',
    question: 'באיזה חלק של מערכת העיכול נספגים כ-90% מהנוטריינטים בגוף?',
    answer: 'המעי הדק (באמצעות סיסים ומיקרו-סיסים)',
    options: ['המעי הדק (באמצעות סיסים ומיקרו-סיסים)', 'הקיבה (דרך תאים פריאטליים)', 'המעי הגס העולה', 'הוושט התחתון'],
    explain: 'מבנה הקפלים, הסיסים והמיקרו-סיסים מגדיל את שטח הספיגה של המעי הדק לעשרות מטרים רבועים.',
  },
  {
    id: 'pa_16',
    systemId: 'reproductive',
    question: 'באיזה מבנה אנטומי מתרחשת לרוב הפריית הביצית בנקבה?',
    answer: 'האמפולה של החצוצרה (Ampulla of Fallopian Tube)',
    options: ['האמפולה של החצוצרה (Ampulla of Fallopian Tube)', 'צוואר הרחם (Cervix)', 'קליפת השחלה', 'המיומטריום של הרחם'],
    explain: 'לאחר הביוץ הביצית נאספת ע"י הפימבריות ומופרית באזור האמפולה של החצוצרה.',
  },
];

// 2. PURE PHYSIOLOGY MICRO-DRILL (Equations, Curves & Homeostasis — ZERO First Aid!)
const PURE_PHYSIOLOGY_DRILL_ITEMS = [
  {
    id: 'pp_1',
    systemId: 'cardiovascular',
    question: 'אם דופק הלב הוא 75 פעימות/דק׳ ונפח הפעימה (SV) הוא 70 מ"ל — מהי תפוקת הלב (CO)?',
    answer: '5.25 ליטר לדקה',
    options: ['5.25 ליטר לדקה', '3.50 ליטר לדקה', '7.50 ליטר לדקה', '1.45 ליטר לדקה'],
    explain: 'CO = HR × SV = 75 × 0.070 L = 5.25 L/min — ערך המנוחה הקלאסי של מבוגר בריא.',
  },
  {
    id: 'pp_2',
    systemId: 'cardiovascular',
    question: 'במהלך איזה שלב במחזור הלב מתרחש עיקר זילוח העורקים הכליליים לשריר החדר השמאלי?',
    answer: 'בדיאסטולה (הרפיית החדר)',
    options: ['בדיאסטולה (הרפיית החדר)', 'בסיסטולה המוקדמת (התכווצות איזווולומטרית)', 'במהלך שיא הפליטה הסיסטולית', 'רק בזמן התכווצות העליות'],
    explain: 'בסיסטולה דופן החדר השמאלי המתכווצת דוחסת את כלי הדם הכליליים; בדיאסטולה הדופן מרפה והדם זורם פנימה.',
  },
  {
    id: 'pp_3',
    systemId: 'cardiovascular',
    question: 'לפי חוק פואזיי (R ∝ 1/r⁴), מה יקרה להתנגדות כלי דם אם רדיוסו יצטמצם בחצי?',
    answer: 'ההתנגדות תעלה פי 16',
    options: ['ההתנגדות תעלה פי 16', 'ההתנגדות תעלה פי 2', 'ההתנגדות תעלה פי 4', 'ההתנגדות תרד פי 8'],
    explain: 'מכיוון שהרדיוס בחזקה רביעית במכנה, (1/2)⁴ = 1/16 ולכן ההתנגדות גדלה פי 16!',
  },
  {
    id: 'pp_4',
    systemId: 'respiratory',
    question: 'לאיזה כיוון מסיט "אפקט בוהר" (עליית CO₂ וטמפרטורה, ירידת pH) את עקומת ההמוגלובין ומה משמעותו?',
    answer: 'ימינה — מקל על שחרור חמצן לשרירים ורקמות פעילות',
    options: [
      'ימינה — מקל על שחרור חמצן לשרירים ורקמות פעילות',
      'שמאלה — קושר את החמצן חזק יותר ומונע שחרורו',
      'אין שינוי במיקום העקומה',
      'מבטל לחלוטין את צורת ה-S של העקומה',
    ],
    explain: 'הסטה ימינה מעלה את ה-P50 ומאפשרת להמוגלובין לפרוק יותר חמצן דווקא ברקמות הפעילות מטבולית.',
  },
  {
    id: 'pp_5',
    systemId: 'respiratory',
    question: 'מה שווה הקיבולת החיונית (Vital Capacity — VC) בספירומטריה?',
    answer: 'IRV + TV + ERV (נפח שאיפה מרבית + חליפין + נשיפה מרבית)',
    options: [
      'IRV + TV + ERV (נפח שאיפה מרבית + חליפין + נשיפה מרבית)',
      'TV + RV בלבד',
      'ERV + RV (זוהי FRC)',
      'TV × קצב הנשימה לדקה',
    ],
    explain: 'VC היא סך האוויר שניתן לשאוף ולנשוף מרבית; הוספת הנפח השארי (RV) נותנת את TLC.',
  },
  {
    id: 'pp_6',
    systemId: 'respiratory',
    question: 'איזה חומר מפחית את מתח הפנים בנאדיות הריאה ומונע את קריסתן בסוף נשיפה?',
    answer: 'סורפקטנט (מופרש מתאי Pneumocyte II)',
    options: ['סורפקטנט (מופרש מתאי Pneumocyte II)', 'המוגלובין A', 'אלבומין פלזמתי', 'פפסינוגן'],
    explain: 'לפי חוק לפלס (P = 2T/r), הסורפקטנט מוריד את מתח הפנים T ושומר על נאדיות קטנות פתוחות.',
  },
  {
    id: 'pp_7',
    systemId: 'urinary',
    question: 'מהו קצב הסינון הגלומרולרי (GFR) התקין ואיזה אחוז ממנו נספג חזרה באבוביות הכליה?',
    answer: '~125 מ"ל/דקה, מתוכם ~99% נספגים חזרה',
    options: [
      '~125 מ"ל/דקה, מתוכם ~99% נספגים חזרה',
      '~12 מ"ל/דקה, מתוכם ~50% נספגים חזרה',
      '~500 מ"ל/דקה, מתוכם ~10% נספגים חזרה',
      '~1,200 מ"ל/דקה ללא ספיגה חוזרת',
    ],
    explain: 'הכליות מסננות ~180 ליטר ביממה ומפיקות ~1.5–1.8 ליטר שתן בלבד בזכות ספיגה חוזרת סלקטיבית.',
  },
  {
    id: 'pp_8',
    systemId: 'urinary',
    question: 'במשוואת הנדרסון-הסלבאך, עלייה חדה ב-PaCO₂ (ללא שינוי מיידי בביקרבונט) תגרום ל:',
    answer: 'ירידת pH (נטייה לחמצת נשימתית)',
    options: [
      'ירידת pH (נטייה לחמצת נשימתית)',
      'עליית pH (בססת נשימתית)',
      'עליית pH ל-7.60',
      'חוסר השפעה על ה-pH',
    ],
    explain: 'PaCO₂ נמצא במכנה של יחס [HCO₃⁻]/(0.03×PaCO₂), ולכן עליית CO₂ מורידה את ה-pH.',
  },
  {
    id: 'pp_9',
    systemId: 'nervous',
    question: 'איזו תעלת יונים אחראית לעלייה התלולה (דה-פולריזציה) בפוטנציאל הפעולה העצבי?',
    answer: 'פתיחה מהירה של תעלות Na⁺ תלויות מתח (כניסת נתרן לתא)',
    options: [
      'פתיחה מהירה של תעלות Na⁺ תלויות מתח (כניסת נתרן לתא)',
      'יציאת יוני K⁺ החוצה מהתא',
      'כניסת יוני Cl⁻ לתא',
      'עצירת משאבת הסידן במיטוכונדריה',
    ],
    explain: 'בהגעה לסף -55 mV נפתחות תעלות Na⁺ והמתח קופץ לעבר פוטנציאל נרנסט של נתרן (+30 mV).',
  },
  {
    id: 'pp_10',
    systemId: 'nervous',
    question: 'כיצד מקודדת מערכת העצבים עוצמה חזקה יותר של גירוי חושי (למשל מגע חזק יותר)?',
    answer: 'באמצעות העלאת תדירות פוטנציאלי הפעולה (Frequency Coding)',
    options: [
      'באמצעות העלאת תדירות פוטנציאלי הפעולה (Frequency Coding)',
      'באמצעות הגדלת הגובה (אמפליטודה) של כל פוטנציאל ל-+150 mV',
      'באמצעות האטת מהירות ההולכה במיאלין',
      'באמצעות היפוך כיוון הזרימה לדנדריט',
    ],
    explain: 'פוטנציאל פעולה פועל לפי עיקרון "הכל או כלום" באמפליטודה קבועה; העוצמה מקודדת בקצב הפולסים לשנייה.',
  },
  {
    id: 'pp_11',
    systemId: 'endocrine',
    question: 'איזה נשא גלוקוז מגויס לממברנת תאי השריר והשומן בתגובה להורמון אינסולין?',
    answer: 'GLUT4',
    options: ['GLUT4', 'GLUT1 (במוח)', 'SGLT2 (בכליה)', 'Na⁺/K⁺ ATPase'],
    explain: 'אינסולין גורם לבועיות המכילות GLUT4 להתאחות עם קרום תא השריר והשומן ולהכניס גלוקוז מהדם.',
  },
  {
    id: 'pp_12',
    systemId: 'muscular',
    question: 'לאיזה חלבון בסרקומר נקשר יון הסידן (Ca²⁺) כדי לאפשר את החלקת המיוזין על האקטין?',
    answer: 'טרופונין C (Troponin C)',
    options: ['טרופונין C (Troponin C)', 'קרטין', 'אלבומין', 'המוגלובין'],
    explain: 'קשירת Ca²⁺ לטרופונין מזיזה את הטרופומיוזין וחושפת את אתרי הקשירה של האקטין לראשי המיוזין.',
  },
  {
    id: 'pp_13',
    systemId: 'cardiovascular',
    question: 'מה תפקידו של האנזים תרומבין (Thrombin) בשלב הסופי של מפל הקרישה התקין?',
    answer: 'הפיכת פיברינוגן מסיס לרשת פיברין בלתי-מסיסה',
    options: [
      'הפיכת פיברינוגן מסיס לרשת פיברין בלתי-מסיסה',
      'פירוק כדוריות דם אדומות בטחול',
      'קשירת חמצן בריאות',
      'המרת אנגיוטנסין I לאנגיוטנסין II',
    ],
    explain: 'תרומבין (פקטור IIa) חותך פיברינוגן למונומרים של פיברין המתפלמרים לרשת יציבה.',
  },
  {
    id: 'pp_14',
    systemId: 'digestive',
    question: 'איזה הורמון עיכול מופרש מהתריסריון ומאותת ללבלב להפריש נוזל עשיר בביקרבונט?',
    answer: 'סקרטין (Secretin)',
    options: ['סקרטין (Secretin)', 'גסטרין (Gastrin)', 'אינסולין (Insulin)', 'אריתרופואטין (EPO)'],
    explain: 'ה-Chyme החומצי מהקיבה מעורר תאי S בתריסריון להפריש סקרטין המנטרל את החומציות.',
  },
];

// 3. ECG RHYTHM BLITZ (Pathology domain — all 9 rhythms via computeEcgRhythmSample)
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

// 4. SHOCK & VITALS PATHOPHYSIOLOGY (Pathology domain)
const SHOCK_VIGNETTES = [
  {
    id: 'sh_1',
    vitals: 'HR 88 | BP 120/78 | RR 17 | SpO₂ 99% | AVPU: A',
    skin: 'חם ורוד, מעט חרדה, מילוי קפילרי 1.8 שנ׳',
    clue: 'רקע: ללא תרופות • איבוד דם מוערך ~450 מ"ל (<15%)',
    answer: 'הלם שלב I (מפוצה קל)',
    options: ['הלם שלב I (מפוצה קל)', 'הלם שלב III (לא-מפוצה)', 'משולש קושינג (עליית ICP)', 'הלם אנפילקטי'],
    pearl: 'באיבוד דם <15% (שלב I) לחץ הדם, ההכרה והדופק כמעט תקינים — הגוף מפצה בקלות.',
  },
  {
    id: 'sh_2',
    vitals: 'HR 114 | BP 114/86 (PP=28!) | RR 24 | SpO₂ 97% | AVPU: A (חרד)',
    skin: 'חיוור, קריר ולח, מילוי קפילרי 2.8 שנ׳',
    clue: 'רקע: אספירין • איבוד דם ~1,100 מ"ל (~22%)',
    answer: 'הלם שלב II (מפוצה — הצרת הפרש דופק)',
    options: ['הלם שלב II (מפוצה — הצרת הפרש דופק)', 'הלם שלב IV (קריסה)', 'הלם נוירוגני', 'מצב תקין ללא הלם'],
    pearl: 'הדופק 114, העור הקר והצרת הפרש הדופק (28 ממ"כ) הם חתימת הלם שלב II מפוצה.',
  },
  {
    id: 'sh_3',
    vitals: 'HR 136 | BP 88/58 | RR 32 | SpO₂ 93% | AVPU: V/P (מבולבל)',
    skin: 'חיוור מאוד, קר ומזיע, מילוי קפילרי 4.1 שנ׳',
    clue: 'רקע: דימום פנימי פעיל (30%–40% איבוד נפח)',
    answer: 'הלם שלב III (לא-מפוצה — Decompensated)',
    options: ['הלם שלב III (לא-מפוצה — Decompensated)', 'הלם שלב I (מפוצה קל)', 'משולש קושינג (עליית ICP)', 'הלם נוירוגני'],
    pearl: 'צניחת SBP מתחת ל-90 עם טכיקרדיה >120 ובלבול מעידה שהפיצוי קרס — הלם שלב III!',
  },
  {
    id: 'sh_4',
    vitals: 'HR 76 (!) | BP 84/56 | RR 30 | SpO₂ 94% | AVPU: V (ישנוני)',
    skin: 'חיוור מאוד, קר ודביק, מילוי קפילרי 4.2 שנ׳',
    clue: '⚠️ תרופות: נוטל ביסופרולול (חוסם בטא) ליתר לחץ דם!',
    answer: 'מלכודת חוסם בטא — הלם שלב III ממוסך!',
    options: ['מלכודת חוסם בטא — הלם שלב III ממוסך!', 'מצב יציב כי הדופק 76 תקין', 'משולש קושינג (עליית ICP)', 'הלם שלב I קל בלבד'],
    pearl: 'חוסם הבטא מונע מהלב להאיץ ולכן הדופק 76 מטעה — ל"ד 84 ועור קר מאשרים הלם שלב III!',
  },
  {
    id: 'sh_5',
    vitals: 'HR 48 | BP 184/96 (PP=88!) | RR 9 (לא סדירה) | AVPU: P',
    skin: 'אישון ימין מורחב 6 מ"מ ואינו מגיב לאור (אניסוקוריה!)',
    clue: 'רקע: חבלת ראש ברקה הימנית',
    answer: 'משולש קושינג — עליית ICP מסכנת חיים (TBI)',
    options: ['משולש קושינג — עליית ICP מסכנת חיים (TBI)', 'הלם היפוולמי שלב IV', 'הלם אנפילקטי', 'הלם שלב II מפוצה'],
    pearl: 'ל"ד סיסטולי גבוה + ברדיקרדיה + נשימה לא סדירה + אניסוקוריה = משולש קושינג וסכנת הרניאציה מוחית!',
  },
  {
    id: 'sh_6',
    vitals: 'HR 134 | BP 78/46 | RR 30 | SpO₂ 89% | AVPU: V',
    skin: 'אורטיקריה נרחבת, בצקת בשפתיים, צפצופים וסטרידור!',
    clue: 'רקע: אלרגיה קשה לבוטנים לפני 7 דק׳',
    answer: 'הלם אנפילקטי (דיסטריבוטיבי)',
    options: ['הלם אנפילקטי (דיסטריבוטיבי)', 'הלם היפוולמי שלב III', 'משולש קושינג (עליית ICP)', 'הלם נוירוגני'],
    pearl: 'מעורבות 2 מערכות (עור + נשימה/ל"ד) אחרי אלרגן = אנפילקסיס (הרחבת כלי דם ובצקת מתיווך היסטמין).',
  },
  {
    id: 'sh_7',
    vitals: 'HR 50 | BP 82/50 | RR 18 | SpO₂ 97% | AVPU: A',
    skin: 'עור חם, יבש וורוד מתחת לגובה החזה; חוסר תחושה ברגליים!',
    clue: 'רקע: חשד לפגיעת עמוד שדרה צווארי',
    answer: 'הלם נוירוגני (אובדן טונוס סימפתטי)',
    options: ['הלם נוירוגני (אובדן טונוס סימפתטי)', 'הלם היפוולמי שלב III', 'הלם אנפילקטי', 'הלם שלב I (מפוצה קל)'],
    pearl: 'בהלם נוירוגני הטונוס הסימפתטי נקטע ← ל"ד נמוך + ברדיקרדיה + עור חם ויבש!',
  },
  {
    id: 'sh_8',
    vitals: 'HR 158 | BP 62/38 | RR 38 | SpO₂ 87% | AVPU: U (מחוסר הכרה)',
    skin: 'אפרפר-כחלחל, קר מאוד ודביק, דופק רדיאלי לא נמוש!',
    clue: 'רקע: איבוד דם מסיבי >42% מנפח הדם',
    answer: 'הלם שלב IV (קריסה המודינמית קטלנית)',
    options: ['הלם שלב IV (קריסה המודינמית קטלנית)', 'הלם שלב II מפוצה', 'משולש קושינג (עליית ICP)', 'הלם נוירוגני'],
    pearl: 'איבוד >40% מנפח הדם, היעדר דופק רדיאלי ואובדן הכרה = הלם שלב IV על סף דום לב!',
  },
];

// 5. CAT YES OR NO? (First Aid domain — 12 Rapid Trauma Vignettes)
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

// 6. FIRST AID PROTOCOLS & MCI START TRIAGE BLITZ (First Aid domain)
const FIRST_AID_PROTOCOL_DRILL = [
  {
    id: 'fap_1',
    question: 'מבוגר נחנק ממזון במסעדה, בהכרה, אוחז צוואר ואינו מסוגל להשתעל. מהו פרוטוקול AHA 2025?',
    answer: '5 טפיחות גב בין השכמות לסירוגין עם 5 לחיצות בטן (היימליך)',
    options: [
      '5 טפיחות גב בין השכמות לסירוגין עם 5 לחיצות בטן (היימליך)',
      'לחיצות בטן בלבד ללא טפיחות גב',
      'מתן כוס מים ושכיבה על הגב',
      'חיבור AED מיידי לפני פתיחת נתיב אוויר',
    ],
    explain: 'בהנחיות AHA 2025 חוזרים לחילוף 5 טפיחות גב + 5 לחיצות בטן לסירוגין עד יציאת הגוף הזר או אובדן הכרה.',
  },
  {
    id: 'fap_2',
    question: 'תינוק בן 7 חודשים נחנק מחתיכת פרי, בהכרה ואינו מפיק קול. מה מבצעים?',
    answer: '5 טפיחות גב לסירוגין עם 5 לחיצות חזה (לעולם לא לחיצות בטן!)',
    options: [
      '5 טפיחות גב לסירוגין עם 5 לחיצות חזה (לעולם לא לחיצות בטן!)',
      '5 לחיצות בטן חזקות (היימליך)',
      'ניעור התינוק ברגליו כלפי מטה',
      'הכנסת אצבע עיוורת לעומק הלוע',
    ],
    explain: 'בתינוק <שנה אסור לבצע לחיצות בטן מחשש לקרע כבד; מבצעים 5 טפיחות גב + 5 לחיצות חזה.',
  },
  {
    id: 'fap_3',
    question: 'במיון אר"ן (START): מבוגר אינו הולך, נושם 36/דקה, דופק רדיאלי נמוש וממלא פקודות. מהו הצבע?',
    answer: 'אדום (דחוף — R > 30 לדקה!)',
    options: ['אדום (דחוף — R > 30 לדקה!)', 'צהוב (מושהה)', 'ירוק (קל)', 'שחור (נפטר)'],
    explain: 'במדד R (Respiration): קצב נשימה >30 לדקה מסווג מיד את הפצוע כאדום!',
  },
  {
    id: 'fap_4',
    question: 'במיון אר"ן (START): פצוע שוכב עם שבר ברגל, נשימה 20/דקה, מילוי קפילרי 1.5 שנ׳ וממלא פקודות. מהו הצבע?',
    answer: 'צהוב (מושהה — RPM תקין אך לא מתהלך)',
    options: ['צהוב (מושהה — RPM תקין אך לא מתהלך)', 'ירוק (קל)', 'אדום (דחוף)', 'שחור'],
    explain: 'אינו מתהלך (לכן לא ירוק), וכל שלושת מדדי RPM תקינים ← מסווג צהוב (Delayed).',
  },
  {
    id: 'fap_5',
    question: 'מטופל צעיר מחוסר הכרה עם נשימה 5/דקה ואישוני סיכה (<2 מ"מ). מה הטיפול המציל חיים?',
    answer: 'הזעקת 101, תמיכת נשימה ומתן נלוקסון (Naloxone) תוך-אפי!',
    options: [
      'הזעקת 101, תמיכת נשימה ומתן נלוקסון (Naloxone) תוך-אפי!',
      'מתן אפיפן 0.3 מ"ג לירך',
      'מתן סוכר מתחת ללשון בלבד',
      'הנחת שמיכת מילוט והמתנה להתעוררות',
    ],
    explain: 'טריאדת אופיואידים (דיכוי הכרה + נשימה איטית + אישוני סיכה) מטופלת בהנשמה/החייאה ונלוקסון.',
  },
  {
    id: 'fap_6',
    question: 'באירוע אנפילקסיס חריף, מהו מיקום ההזרקה הנכון של מזרק האפיפן?',
    answer: 'שריר הירך הקדמי-חיצוני (Vastus Lateralis) בזווית 90°',
    options: [
      'שריר הירך הקדמי-חיצוני (Vastus Lateralis) בזווית 90°',
      'תוך-ורידית באמה',
      'שריר העכוז האחורי בלבד',
      'תת-עורית בבטן',
    ],
    explain: 'הירך הקדמית-חיצונית מבטיחה ספיגה שרירית מהירה ובטוחה (אפשר גם דרך בגד!).',
  },
  {
    id: 'fap_7',
    question: 'מה עושים בשלב E של SABCDE לפצוע טראומה עם דימום משמעותי כדי לשבור את "משולש המוות"?',
    answer: 'מכסים בשמיכת מילוט למניעת היפותרמיה (שומר על אנזימי הקרישה!)',
    options: [
      'מכסים בשמיכת מילוט למניעת היפותרמיה (שומר על אנזימי הקרישה!)',
      'משאירים חשוף לגמרי לקירור הגוף',
      'משקים אותו מים קרים להחזרת נפח',
      'מסירים גזות ישנות כדי לאוורר את הפצע',
    ],
    explain: 'היפותרמיה פוגעת דרמטית באנזימי הקרישה; חימום פסיבי בשמיכת מילוט קריטי גם בקיץ!',
  },
  {
    id: 'fap_8',
    question: 'אישה בשבוע 32 להיריון סובלת מסחרחורת ונפילת לחץ דם בשכיבה על הגב. מה עושים מיד?',
    answer: 'הסטת רחם ידנית שמאלה (LUD) או הטיית אגן 15°–30° שמאלה',
    options: [
      'הסטת רחם ידנית שמאלה (LUD) או הטיית אגן 15°–30° שמאלה',
      'השכבה שטוחה על הגב עם משקל על הבטן',
      'הטיית אגן 30° ימינה',
      'הנחת CAT על שתי הירכיים',
    ],
    explain: 'הסטה שמאלה משחררת את הלחץ של הרחם מעל ה-IVC ומשיבה מיד ~30% מההחזר הוורידי.',
  },
];

// =========================================================================
// LIVE ECG CANVAS FOR PATHOLOGY MICRO-DRILL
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

const ALL_MICRO_DRILLS = [
  {
    id: 'anatomy_pure',
    domain: 'anatomy',
    title: '🧬 אנטומיה טהורה (גבולות, אספקת דם ומערכות)',
    desc: 'שליפה מהירה של טופוגרפיה, עצבוב, אספקת דם והיסטולוגיה בכל 12 מערכות הגוף — ללא שאלות טראומה.',
    color: '#38bdf8',
  },
  {
    id: 'physiology_pure',
    domain: 'physiology',
    title: '⚗️ פיזיולוגיה בזק (משוואות, עקומות והומאוסטזיס)',
    desc: 'Wiggers, Frank-Starling, פואזיי, אפקט בוהר, ספירומטריה, GFR/RAAS, הנדרסון-הסלבאך ו-Action Potential.',
    color: '#2dd4bf',
  },
  {
    id: 'ecg',
    domain: 'pathology',
    title: '⚡ אק"ג בזק (9 קצבים חיים)',
    desc: 'רצועת ECG מונפשת: זהה בר-שוק מול לא בר-שוק ואת שם הקצב (VF, pVT, Asystole, PEA, STEMI, AFib, SVT, AV Block).',
    color: '#10b981',
  },
  {
    id: 'shock',
    domain: 'pathology',
    title: '🩺 פתופיזיולוגיית הלם ומדדים',
    desc: 'סווג הלם I–IV, מלכודת חוסמי בטא, משולש קושינג, אנפילקסיס והלם נוירוגני לפי מדדים.',
    color: '#f59e0b',
  },
  {
    id: 'cat',
    domain: 'first_aid',
    title: '🔒 CAT כן או לא? (12 מקרי שטח)',
    desc: 'החלטות בזק על אינדיקציות והתוויות נגד ל-CAT (גפיים מול צוואר/חזה/בטן/נחש/גוף זר/ורידי).',
    color: '#ef4444',
  },
  {
    id: 'first_aid_protocols',
    domain: 'first_aid',
    title: '🚑 SABCDE, חנק AHA 2025 ומיון אר"ן START',
    desc: 'פרוטוקולי חירום בשטח: חנק מבוגר/תינוק, נלוקסון, אפיפן, מיון RPM באר"ן, LUD בהיריון ושמיכת מילוט.',
    color: '#f97316',
  },
];

// =========================================================================
// MAIN DOMAIN-SEPARATED LEARNING HUB COMPONENT (v4.0)
// =========================================================================
export default function LearningHubTab({
  initialSubTab = 'tracks',
  initialDomain = 'anatomy',
  activeDomainFilter = null,
  onLaunchTrauma,
  onLaunchEmergency,
  onLaunchMci,
  onLaunchAtlasQuiz,
  onOpenAtlas3D,
  onOpenPhysiologyLab,
  onOpenPathology,
  onOpenAnatomyLab,
}) {
  const [learningState, setLearningState] = useState(() => getLearningState());
  const [domainFilter, setDomainFilter] = useState(activeDomainFilter || initialDomain || 'anatomy');
  const [subTab, setSubTab] = useState(initialSubTab);
  const [hubArticleDrawer, setHubArticleDrawer] = useState({ isOpen: false, mode: 'structure', targetId: null });
  const [hubCompareModal, setHubCompareModal] = useState({ isOpen: false, studyId: null });
  const syllabusRef = useRef(null);

  useEffect(() => {
    return subscribeLearningState((next) => setLearningState({ ...next }));
  }, []);

  useEffect(() => {
    if (initialSubTab) setSubTab(initialSubTab);
  }, [initialSubTab]);

  useEffect(() => {
    if (activeDomainFilter && DOMAIN_BADGE_MAP[activeDomainFilter]) {
      setDomainFilter(activeDomainFilter);
    }
  }, [activeDomainFilter]);

  const showFirstAidFeatures = domainFilter === 'first_aid' || domainFilter === 'all';

  // Ensure user isn't stranded on Trauma Instructor Studio when switching to pure Anatomy/Physiology/Pathology
  useEffect(() => {
    if (!showFirstAidFeatures && subTab === 'studio') {
      setSubTab('tracks');
    }
  }, [showFirstAidFeatures, subTab]);

  // =========================================================================
  // SUB-TAB 2: DOMAIN-SEPARATED FSRS FLASHCARDS STATE
  // =========================================================================
  const domainFlashcards = useMemo(() => getDomainFlashcards(domainFilter), [domainFilter]);
  const allDomainDecks = useMemo(() => buildDomainFlashcards(), []);
  const [fsrsSystemFilter, setFsrsSystemFilter] = useState('all');
  const [fsrsSearch, setFsrsSearch] = useState('');
  const [fsrsDueOnly, setFsrsDueOnly] = useState(true);
  const [fsrsFlipped, setFsrsFlipped] = useState(false);
  const [fsrsCardCursor, setFsrsCardCursor] = useState(0);

  const nowMs = Date.now();

  const filteredFlashcards = useMemo(() => {
    const q = fsrsSearch.trim().toLowerCase();
    return domainFlashcards.filter((c) => {
      if (fsrsSystemFilter !== 'all' && c.organSystemId !== fsrsSystemFilter) return false;
      if (q && !c.front.toLowerCase().includes(q) && !c.back.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [domainFlashcards, fsrsSystemFilter, fsrsSearch]);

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
  // SUB-TAB 3: DOMAIN-AWARE 60-SECOND MICRO-DRILLS
  // =========================================================================
  const visibleDrills = useMemo(() => {
    if (domainFilter === 'all') return ALL_MICRO_DRILLS;
    return ALL_MICRO_DRILLS.filter((d) => d.domain === domainFilter);
  }, [domainFilter]);

  const [activeDrill, setActiveDrill] = useState(() => visibleDrills[0]?.id || 'anatomy_pure');
  const [drillRunning, setDrillRunning] = useState(false);
  const [drillFinished, setDrillFinished] = useState(false);
  const [drillTimeLeft, setDrillTimeLeft] = useState(60);
  const [drillIdx, setDrillIdx] = useState(0);
  const [drillCorrect, setDrillCorrect] = useState(0);
  const [drillAttempts, setDrillAttempts] = useState(0);
  const [drillStreak, setDrillStreak] = useState(0);
  const [drillFeedback, setDrillFeedback] = useState(null);
  const [drillErrors, setDrillErrors] = useState([]);
  const [ecgShockPick, setEcgShockPick] = useState(null);
  const drillLoggedRef = useRef(false);

  // Keep activeDrill synced with the current Domain Filter
  useEffect(() => {
    if (!visibleDrills.some((d) => d.id === activeDrill)) {
      setActiveDrill(visibleDrills[0]?.id || 'anatomy_pure');
      setDrillRunning(false);
      setDrillFinished(false);
      setDrillFeedback(null);
      setEcgShockPick(null);
    }
  }, [visibleDrills, activeDrill]);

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
      anatomy_pure: { id: 'drill_anatomy_pure', title: 'תרגיל בזק 60 שנ׳: אנטומיה טהורה', sys: 'cardiovascular', domain: 'anatomy' },
      physiology_pure: { id: 'drill_physiology_pure', title: 'תרגיל בזק 60 שנ׳: פיזיולוגיה והומאוסטזיס', sys: 'respiratory', domain: 'physiology' },
      ecg: { id: 'drill_ecg_blitz', title: 'תרגיל בזק 60 שנ׳: אק"ג וקצבים', sys: 'cardiovascular', domain: 'pathology' },
      shock: { id: 'drill_shock_vitals', title: 'תרגיל בזק 60 שנ׳: פתופיזיולוגיית הלם', sys: 'cardiovascular', domain: 'pathology' },
      cat: { id: 'drill_cat_decision', title: 'תרגיל בזק 60 שנ׳: CAT כן או לא?', sys: 'cardiovascular', domain: 'first_aid' },
      first_aid_protocols: { id: 'drill_first_aid_protocols', title: 'תרגיל בזק 60 שנ׳: SABCDE, חנק ואר"ן', sys: 'respiratory', domain: 'first_aid' },
    }[activeDrill] || { id: 'drill_general', title: 'תרגיל בזק', sys: 'cardiovascular', domain: 'all' };

    recordSessionAttempt({
      type: 'micro_drill',
      domain: drillMeta.domain,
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
    drillLoggedRef.current = false;
  };

  const stopDrillEarly = () => {
    setDrillRunning(false);
    setDrillFinished(true);
  };

  // Current drill items & handlers
  const currentPureAnatomy = PURE_ANATOMY_DRILL_ITEMS[drillIdx % PURE_ANATOMY_DRILL_ITEMS.length];
  const currentPurePhysiology = PURE_PHYSIOLOGY_DRILL_ITEMS[drillIdx % PURE_PHYSIOLOGY_DRILL_ITEMS.length];
  const currentProtocolItem = FIRST_AID_PROTOCOL_DRILL[drillIdx % FIRST_AID_PROTOCOL_DRILL.length];

  const rotatedOptions = (item) => {
    if (!item?.options?.length) return [];
    const shift = (drillIdx + 1) % item.options.length;
    return [...item.options.slice(shift), ...item.options.slice(0, shift)];
  };

  const handleMcqAnswer = (pickedOpt, item, trackSystem = true) => {
    if (!drillRunning || !item) return;
    const ok = pickedOpt === item.answer;
    setDrillAttempts((a) => a + 1);
    if (trackSystem && item.systemId) {
      recordSystemQuizAnswer(item.systemId, ok);
    }
    if (ok) {
      setDrillCorrect((c) => c + 1);
      setDrillStreak((s) => s + 1);
      setDrillFeedback({ ok: true, text: `✅ מדויק! ${item.explain}` });
    } else {
      setDrillStreak(0);
      setDrillFeedback({ ok: false, text: `❌ התשובה הנכונה: ${item.answer}. ${item.explain}` });
    }
    setDrillIdx((i) => i + 1);
  };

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

  // =========================================================================
  // SUB-TAB 4 & 5: ANALYTICS + INSTRUCTOR STUDIO STATE
  // =========================================================================
  const [confirmReset, setConfirmReset] = useState(false);
  const [authorModalOpen, setAuthorModalOpen] = useState(false);
  const [editingScenario, setEditingScenario] = useState(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const [studioNotice, setStudioNotice] = useState('');
  const studioImportRef = useRef(null);

  // Domain-Filtered Curriculum Tracks
  const visibleTracks = useMemo(() => {
    if (domainFilter === 'all') return ALL_CURRICULUM_TRACKS;
    return DOMAIN_CURRICULUM_TRACKS[domainFilter] || CURRICULUM_TRACKS;
  }, [domainFilter]);

  const activeTrack =
    ALL_CURRICULUM_TRACKS.find((t) => t.id === learningState.trackId) ||
    visibleTracks[0] ||
    ALL_CURRICULUM_TRACKS[0];

  const activeSyllabus = useMemo(
    () => getSyllabusForTrack(activeTrack.id),
    [activeTrack.id]
  );

  const isLessonDone = (lesson) => {
    if (!lesson) return false;
    if (learningState.completedLessons?.[lesson.id]) return true;
    if (lesson.autoCompleteArticleId && learningState.readArticles?.[lesson.autoCompleteArticleId]) {
      return true;
    }
    return false;
  };

  const syllabusLessons = activeSyllabus?.lessons || [];
  const completedLessonsCount = syllabusLessons.filter((l) => isLessonDone(l)).length;
  const syllabusPct = syllabusLessons.length
    ? Math.round((completedLessonsCount / syllabusLessons.length) * 100)
    : 0;
  const nextLesson = syllabusLessons.find((l) => !isLessonDone(l)) || syllabusLessons[0] || null;

  const handleSelectTrack = (track) => {
    if (!track) return;
    setCurriculumTrack(track.id);
    if (track.domain && domainFilter === 'all') {
      setDomainFilter(track.domain);
    }
    const syl = getSyllabusForTrack(track.id);
    if (syl?.recommendedDepth) {
      setReadingDepth(syl.recommendedDepth);
    }
    if (typeof window !== 'undefined' && syllabusRef.current) {
      window.setTimeout(() => {
        syllabusRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 60);
    }
  };

  const handleRunLessonAction = (action, lesson = null) => {
    if (!action) return;
    if (lesson && activeSyllabus?.recommendedDepth) {
      setReadingDepth(activeSyllabus.recommendedDepth);
    }

    switch (action.type) {
      case 'system_article':
        setHubArticleDrawer({ isOpen: true, mode: 'system', targetId: action.targetId });
        if (lesson) markLessonCompleted(lesson.id, activeTrack.id);
        break;
      case 'structure_article':
        setHubArticleDrawer({ isOpen: true, mode: 'structure', targetId: action.targetId });
        if (lesson) markLessonCompleted(lesson.id, activeTrack.id);
        break;
      case 'compare':
        setHubCompareModal({ isOpen: true, studyId: action.targetId || null });
        if (lesson) markLessonCompleted(lesson.id, activeTrack.id);
        break;
      case 'journey3d':
        if (lesson) markLessonCompleted(lesson.id, activeTrack.id);
        if (onOpenAtlas3D) onOpenAtlas3D({ journeyId: action.targetId });
        else onLaunchAtlasQuiz?.();
        break;
      case 'atlas3d':
        if (lesson) markLessonCompleted(lesson.id, activeTrack.id);
        if (onOpenAtlas3D) onOpenAtlas3D({ structureId: action.targetId });
        else onLaunchAtlasQuiz?.();
        break;
      case 'atlas_quiz':
        if (lesson) markLessonCompleted(lesson.id, activeTrack.id);
        onLaunchAtlasQuiz?.();
        break;
      case 'anatomy2d':
        if (lesson) markLessonCompleted(lesson.id, activeTrack.id);
        onOpenAnatomyLab?.();
        break;
      case 'physiology_lab':
        if (lesson) markLessonCompleted(lesson.id, activeTrack.id);
        onOpenPhysiologyLab?.(action.targetId);
        break;
      case 'pathology_tab':
        if (lesson) markLessonCompleted(lesson.id, activeTrack.id);
        onOpenPathology?.(action.targetId);
        break;
      case 'fsrs':
        if (action.targetId && DOMAIN_BADGE_MAP[action.targetId]) {
          setDomainFilter(action.targetId);
        }
        setSubTab('fsrs');
        break;
      case 'drill':
        setSubTab('drills');
        startMicroDrill(action.targetId);
        break;
      case 'trauma_case':
        if (lesson) markLessonCompleted(lesson.id, activeTrack.id);
        onLaunchTrauma?.(action.targetId);
        break;
      case 'emergency_case':
        if (lesson) markLessonCompleted(lesson.id, activeTrack.id);
        onLaunchEmergency?.(action.targetId);
        break;
      case 'mci':
        if (lesson) markLessonCompleted(lesson.id, activeTrack.id);
        onLaunchMci?.();
        break;
      default:
        break;
    }
  };

  // Deep Articles Read Analytics
  const readArticlesEntries = useMemo(() => {
    const map = learningState.readArticles || {};
    return Object.entries(map)
      .map(([id, meta]) => ({
        id,
        ...meta,
        struct: CANONICAL_STRUCTURES_MAP[id] || ORGAN_SYSTEMS_MAP[id] || null,
      }))
      .sort((a, b) => (b.lastReadAt || 0) - (a.lastReadAt || 0));
  }, [learningState.readArticles]);

  const readArticlesCount = readArticlesEntries.length;
  const articleQuizzesPassed = readArticlesEntries.filter((a) => a.quizPassed).length;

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
    const fsrsReviewedInDomain = domainFlashcards.filter(
      (c) => learningState.fsrsCards[c.id]?.reps > 0
    ).length;
    const fsrsPct = Math.min(100, (fsrsReviewedInDomain / Math.max(1, Math.min(24, domainFlashcards.length))) * 100);

    const systemsPracticed = Object.values(learningState.systemMastery || {}).filter((s) => s.attempts > 0).length;
    const readinessPct = showFirstAidFeatures
      ? Math.round(scenarioPct * 0.5 + sabcdePct * 0.3 + fsrsPct * 0.2)
      : Math.round(
          Math.min(100, (readArticlesCount / 20) * 100) * 0.4 +
            fsrsPct * 0.4 +
            (systemsPracticed / ORGAN_SYSTEMS.length) * 100 * 0.2
        );

    const trackLevel = activeTrack?.level || 2;
    const trackScenarios = allBuiltIn.filter((sc) => (sc.curriculumLevel || 2) <= trackLevel);
    const nextTrauma =
      trackScenarios.find((sc) => !learningState.completedScenarios[sc.id]?.passed) ||
      allBuiltIn.find((sc) => !learningState.completedScenarios[sc.id]?.passed) ||
      SCENARIOS.arterial_forearm;

    return {
      readinessPct,
      passedBuiltIn,
      totalBuiltIn: allBuiltIn.length,
      fsrsReviewedInDomain,
      systemsPracticed,
      nextTrauma,
    };
  }, [learningState, activeTrack?.level, domainFlashcards, showFirstAidFeatures, readArticlesCount]);

  const sortedErrors = useMemo(() => {
    return Object.entries(learningState.errorCounts || {})
      .filter(([, count]) => count > 0)
      .sort((a, b) => b[1] - a[1]);
  }, [learningState.errorCounts]);

  const handleRemediationForError = (errKey) => {
    if (errKey === 'cat_forbidden_zone' || errKey === 'cat_wrong_placement') {
      setDomainFilter('first_aid');
      setSubTab('drills');
      startMicroDrill('cat');
    } else if (errKey === 'shock_non_shockable') {
      setDomainFilter('pathology');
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

  const handleDomainSwitch = (nextDomain) => {
    setDomainFilter(nextDomain);
    setFsrsCardCursor(0);
    setFsrsFlipped(false);
  };

  const activeDomainMeta = DOMAIN_BADGE_MAP[domainFilter] || DOMAIN_BADGE_MAP.all;

  const subTabsList = [
    { id: 'tracks', label: `1. מסלולי למידה (${visibleTracks.length})`, icon: GraduationCap },
    { id: 'fsrs', label: `2. כרטיסיות חכמות FSRS (${domainFlashcards.length})`, icon: Layers },
    { id: 'drills', label: `3. תרגילי בזק 60 שנ׳ (${visibleDrills.length})`, icon: Zap },
    { id: 'analytics', label: '4. אנליטיקה ומפת חום', icon: BarChart3 },
    ...(showFirstAidFeatures
      ? [
          {
            id: 'studio',
            label: `5. סטודיו מדריכים (${learningState.customScenarios.length})`,
            icon: Wrench,
          },
        ]
      : []),
  ];

  return (
    <section
      className="learning-hub-shell"
      aria-label="מרכז למידה מופרד לפי תחומים, מסלולי הכשרה, כרטיסיות FSRS ואנליטיקה"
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
        .lh-domain-bar {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 10px;
          flex-wrap: wrap;
          background: linear-gradient(135deg, rgba(13, 23, 42, 0.96), rgba(15, 23, 42, 0.92));
          border: 1px solid rgba(56, 189, 248, 0.28);
          border-radius: 13px;
          padding: 9px 12px;
        }
        .lh-domain-pills {
          display: flex;
          gap: 6px;
          flex-wrap: wrap;
        }
        .lh-domain-pill {
          border: 1px solid rgba(148, 163, 184, 0.24);
          background: rgba(15, 23, 42, 0.7);
          color: #cbd5e1;
          padding: 7px 13px;
          border-radius: 99px;
          font-size: 0.8rem;
          font-weight: 800;
          cursor: pointer;
          font-family: inherit;
          display: inline-flex;
          align-items: center;
          gap: 6px;
          transition: all 0.16s;
        }
        .lh-domain-pill:hover { color: #fff; border-color: rgba(148, 163, 184, 0.5); }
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

      {/* TOP DOMAIN FILTER BAR (TRUE DOMAIN SEPARATION!) */}
      <div className="lh-domain-bar" role="group" aria-label="סינון מרכז הלמידה לפי תחום ידע">
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <strong style={{ fontSize: '0.88rem', color: '#f8fafc' }}>🎯 תחום למידה:</strong>
          <div className="lh-domain-pills">
            {DOMAIN_FILTERS.map((dom) => {
              const active = domainFilter === dom.id;
              const deckCount = (allDomainDecks[dom.id] || []).length;
              return (
                <button
                  key={dom.id}
                  type="button"
                  aria-pressed={active}
                  className="lh-domain-pill"
                  onClick={() => handleDomainSwitch(dom.id)}
                  style={{
                    borderColor: active ? dom.color : undefined,
                    background: active ? `${dom.color}28` : undefined,
                    color: active ? '#fff' : undefined,
                    boxShadow: active ? `0 0 14px ${dom.color}33` : undefined,
                  }}
                >
                  <span>{dom.label}</span>
                  <span
                    style={{
                      fontSize: '0.68rem',
                      padding: '1px 6px',
                      borderRadius: 99,
                      background: active ? `${dom.color}44` : 'rgba(148, 163, 184, 0.16)',
                      color: active ? '#fff' : '#94a3b8',
                    }}
                  >
                    {deckCount}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
        <span style={{ fontSize: '0.73rem', color: activeDomainMeta.color, fontWeight: 700 }}>
          {domainFilter === 'anatomy' && 'אנטומיה אנושית טהורה בלבד (ללא תכני טראומה/מד"א)'}
          {domainFilter === 'physiology' && 'פיזיולוגיה והומאוסטזיס תקינים בלבד (ללא תכני טראומה/מד"א)'}
          {domainFilter === 'pathology' && 'פתולוגיה, מנגנוני מחלה, אק"ג והאזנה'}
          {domainFilter === 'first_aid' && 'מסלולי מד"א, פרוטוקולי חירום, OSCE וסטודיו מדריכים'}
          {domainFilter === 'all' && 'כל התחומים מאוחדים (אנטומיה • פיזיולוגיה • פתולוגיה • עזרה ראשונה)'}
        </span>
      </div>

      {/* SUB-TAB NAVIGATION BAR */}
      <div className="lh-subtabs" role="tablist" aria-label="לשוניות מרכז הלמידה">
        {subTabsList.map((tab) => {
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
          SUB-TAB 1: DOMAIN-SEPARATED CURRICULUM TRACKS
          =================================================================== */}
      {subTab === 'tracks' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {/* Hero KPI Strip — Adapts cleanly to the Active Domain! */}
          <div className="lh-grid-4">
            <div className="lh-card" style={{ borderRight: `4px solid ${activeDomainMeta.color}` }}>
              <div style={{ fontSize: '0.75rem', color: '#94a3b8', fontWeight: 700 }}>
                {showFirstAidFeatures ? 'מוכנות כוללת למבחן (Readiness)' : `התקדמות בתחום ${activeDomainMeta.shortHe}`}
              </div>
              <div style={{ fontSize: '1.85rem', fontWeight: 900, color: activeDomainMeta.color, margin: '4px 0' }}>
                {readinessStats.readinessPct}%
              </div>
              <div className="loss-bar-bg">
                <div
                  style={{
                    height: '100%',
                    width: `${readinessStats.readinessPct}%`,
                    background: `linear-gradient(90deg, ${activeDomainMeta.color}, #10b981)`,
                  }}
                />
              </div>
            </div>

            {showFirstAidFeatures ? (
              <div className="lh-card" style={{ borderRight: '4px solid #10b981' }}>
                <div style={{ fontSize: '0.75rem', color: '#94a3b8', fontWeight: 700 }}>
                  תרחישי עזרה ראשונה שהושלמו
                </div>
                <div style={{ fontSize: '1.85rem', fontWeight: 900, color: '#6ee7b7', margin: '4px 0' }}>
                  {readinessStats.passedBuiltIn} / {readinessStats.totalBuiltIn}
                </div>
                <div style={{ fontSize: '0.73rem', color: '#94a3b8' }}>
                  סה&quot;כ ניסיונות מתועדים: {learningState.history.length}
                </div>
              </div>
            ) : (
              <div className="lh-card" style={{ borderRight: '4px solid #10b981' }}>
                <div style={{ fontSize: '0.75rem', color: '#94a3b8', fontWeight: 700 }}>
                  מאמרי עומק שנקראו (Deep Textbook)
                </div>
                <div style={{ fontSize: '1.85rem', fontWeight: 900, color: '#6ee7b7', margin: '4px 0' }}>
                  {readArticlesCount} / {CANONICAL_STRUCTURES.length}
                </div>
                <div style={{ fontSize: '0.73rem', color: '#94a3b8' }}>
                  בחני עומק שעברת בהצלחה: {articleQuizzesPassed}
                </div>
              </div>
            )}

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
                כרטיסיות FSRS בתחום שנלמדו: {readinessStats.fsrsReviewedInDomain}/{domainFlashcards.length}
              </div>
            </div>

            {/* 4th KPI Card: OSCE Exam Mode ONLY in first_aid/all; Organ System Coverage in Anatomy/Physiology/Pathology! */}
            {showFirstAidFeatures ? (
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
                  מסתיר רמזים מהבהבים וספוילרים ומדרג דיווח MIST ל-101 באופן עיוור!
                </div>
              </div>
            ) : (
              <div className="lh-card" style={{ borderRight: '4px solid #a78bfa' }}>
                <div style={{ fontSize: '0.75rem', color: '#94a3b8', fontWeight: 700 }}>
                  כיסוי 12 מערכות הגוף
                </div>
                <div style={{ fontSize: '1.85rem', fontWeight: 900, color: '#c4b5fd', margin: '4px 0' }}>
                  {readinessStats.systemsPracticed} / {ORGAN_SYSTEMS.length}
                </div>
                <div style={{ fontSize: '0.73rem', color: '#94a3b8' }}>
                  מערכות שכבר תרגלת בחידונים ובכרטיסיות
                </div>
              </div>
            )}
          </div>

          {/* Domain-Filtered Curriculum Tracks */}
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
                🎯 מסלולי לימוד — {activeDomainMeta.label}
              </strong>
              <span className="panel-badge">
                מסלול פעיל: {activeTrack.shortHe} • סף הצלחה {activeTrack.passThreshold}%
              </span>
            </div>

            <div className={visibleTracks.length <= 2 ? 'lh-grid-2' : visibleTracks.length === 3 ? 'lh-grid-3' : 'lh-grid-4'}>
              {visibleTracks.map((track) => {
                const isSelected = activeTrack.id === track.id;
                const domInfo = DOMAIN_BADGE_MAP[track.domain] || activeDomainMeta;
                const trackSyl = getSyllabusForTrack(track.id);
                const trackLessonsTotal = trackSyl?.lessons?.length || 0;
                const trackLessonsDone = (trackSyl?.lessons || []).filter((l) => isLessonDone(l)).length;
                return (
                  <button
                    key={track.id}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => handleSelectTrack(track)}
                    style={{
                      textAlign: 'right',
                      padding: 13,
                      borderRadius: 11,
                      cursor: 'pointer',
                      fontFamily: 'inherit',
                      background: isSelected ? 'rgba(15, 23, 42, 0.96)' : 'rgba(15, 23, 42, 0.55)',
                      border: isSelected ? `2px solid ${track.color}` : '1px solid rgba(148, 163, 184, 0.2)',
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
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6, gap: 6 }}>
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
                          {domainFilter === 'all' ? `${domInfo.shortHe} • ` : ''}רמה {track.level}
                        </span>
                        {isSelected ? (
                          <span style={{ fontSize: '0.72rem', fontWeight: 800, color: '#6ee7b7' }}>
                            ✓ פעיל ({trackLessonsDone}/{trackLessonsTotal} שיעורים)
                          </span>
                        ) : (
                          <span style={{ fontSize: '0.7rem', color: '#94a3b8' }}>
                            {trackLessonsTotal} שיעורים מודרכים
                          </span>
                        )}
                      </div>
                      <div style={{ fontWeight: 800, fontSize: '0.88rem', marginBottom: 5 }}>
                        {track.nameHe}
                      </div>
                      <p style={{ fontSize: '0.74rem', color: '#cbd5e1', lineHeight: 1.45, margin: 0 }}>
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
                        alignItems: 'center',
                        gap: 6,
                      }}
                    >
                      <span>סף מעבר: {track.passThreshold}%</span>
                      <span style={{ color: isSelected ? track.color : '#cbd5e1', fontWeight: 700 }}>
                        {isSelected ? '👇 גלול לסילבוס למטה' : 'לחץ לפתיחת המסלול ←'}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* ===============================================================
              GUIDED COURSE SYLLABUS WORKSPACE (Step-by-Step Interactive Lessons!)
              =============================================================== */}
          <div
            ref={syllabusRef}
            className="lh-card"
            style={{
              border: `1.5px solid ${activeTrack.color}66`,
              background: 'linear-gradient(160deg, rgba(15, 23, 42, 0.96), rgba(11, 18, 34, 0.98))',
              boxShadow: `0 8px 32px ${activeTrack.color}1a`,
            }}
          >
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'flex-start',
                gap: 14,
                flexWrap: 'wrap',
                marginBottom: 14,
                paddingBottom: 14,
                borderBottom: '1px solid rgba(148, 163, 184, 0.16)',
              }}
            >
              <div style={{ flex: '1 1 340px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginBottom: 6 }}>
                  <span
                    style={{
                      fontSize: '0.72rem',
                      fontWeight: 800,
                      padding: '3px 10px',
                      borderRadius: 99,
                      background: `${activeTrack.color}25`,
                      color: activeTrack.color,
                      border: `1px solid ${activeTrack.color}66`,
                    }}
                  >
                    📚 תוכנית לימודים מודרכת
                  </span>
                  <span style={{ fontSize: '0.76rem', color: '#94a3b8', fontWeight: 700 }}>
                    {completedLessonsCount} מתוך {syllabusLessons.length} שיעורים הושלמו ({syllabusPct}%)
                  </span>
                </div>
                <h3 style={{ margin: '0 0 6px', fontSize: '1.12rem', fontWeight: 900, color: '#f8fafc' }}>
                  {activeSyllabus.headlineHe}
                </h3>
                <p style={{ margin: 0, fontSize: '0.82rem', color: '#cbd5e1', lineHeight: 1.55 }}>
                  {activeSyllabus.introHe}
                </p>
              </div>

              {nextLesson && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6, alignItems: 'stretch', minWidth: 220 }}>
                  <button
                    type="button"
                    className="primary-btn"
                    onClick={() => handleRunLessonAction(nextLesson.primaryAction, nextLesson)}
                    style={{
                      padding: '10px 16px',
                      fontSize: '0.86rem',
                      fontWeight: 800,
                      justifyContent: 'center',
                      background: `linear-gradient(135deg, ${activeTrack.color}, #2563eb)`,
                      boxShadow: `0 6px 20px ${activeTrack.color}40`,
                    }}
                  >
                    <Play size={15} aria-hidden="true" />
                    <span>
                      {completedLessonsCount === 0
                        ? `התחל שיעור 1 עכשיו`
                        : completedLessonsCount >= syllabusLessons.length
                          ? `חזור על שיעור 1`
                          : `המשך לשיעור ${nextLesson.step}`}
                    </span>
                  </button>
                  <div className="loss-bar-bg" style={{ height: 7 }}>
                    <div
                      style={{
                        height: '100%',
                        width: `${syllabusPct}%`,
                        background: `linear-gradient(90deg, ${activeTrack.color}, #10b981)`,
                        transition: 'width 0.3s ease',
                      }}
                    />
                  </div>
                </div>
              )}
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {syllabusLessons.map((lesson) => {
                const done = isLessonDone(lesson);
                const isNextUp = nextLesson && nextLesson.id === lesson.id && !done;
                return (
                  <div
                    key={lesson.id}
                    style={{
                      padding: '12px 14px',
                      borderRadius: 12,
                      background: done
                        ? 'rgba(16, 185, 129, 0.08)'
                        : isNextUp
                          ? 'rgba(56, 189, 248, 0.1)'
                          : 'rgba(15, 23, 42, 0.65)',
                      border: done
                        ? '1px solid rgba(16, 185, 129, 0.42)'
                        : isNextUp
                          ? `1.5px solid ${activeTrack.color}`
                          : '1px solid rgba(148, 163, 184, 0.18)',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: 12,
                      flexWrap: 'wrap',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'flex-start', gap: 11, flex: '1 1 320px' }}>
                      <button
                        type="button"
                        onClick={() => toggleLessonCompleted(lesson.id, activeTrack.id)}
                        title={done ? 'סומן כהושלם — לחץ לביטול' : 'לחץ לסימון השיעור כהושלם'}
                        aria-pressed={done}
                        style={{
                          width: 32,
                          height: 32,
                          borderRadius: '50%',
                          flexShrink: 0,
                          border: done ? '2px solid #10b981' : `2px solid ${isNextUp ? activeTrack.color : '#475569'}`,
                          background: done ? 'rgba(16, 185, 129, 0.25)' : 'rgba(15, 23, 42, 0.9)',
                          color: done ? '#6ee7b7' : '#f8fafc',
                          fontWeight: 900,
                          fontSize: '0.82rem',
                          cursor: 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          marginTop: 2,
                        }}
                      >
                        {done ? '✓' : lesson.step}
                      </button>

                      <div style={{ flex: 1 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                          <strong style={{ fontSize: '0.9rem', color: done ? '#a7f3d0' : '#f8fafc' }}>
                            {lesson.titleHe}
                          </strong>
                          <span style={{ fontSize: '0.71rem', color: '#94a3b8' }}>
                            ⏱ ~{lesson.durationMin} דק׳
                          </span>
                          {isNextUp && (
                            <span
                              style={{
                                fontSize: '0.68rem',
                                fontWeight: 800,
                                padding: '1px 7px',
                                borderRadius: 99,
                                background: `${activeTrack.color}28`,
                                color: activeTrack.color,
                                border: `1px solid ${activeTrack.color}66`,
                              }}
                            >
                              הבא בתור
                            </span>
                          )}
                          {done && (
                            <span style={{ fontSize: '0.68rem', fontWeight: 800, color: '#6ee7b7' }}>
                              ✓ הושלם
                            </span>
                          )}
                        </div>
                        <p style={{ margin: '4px 0 0', fontSize: '0.77rem', color: '#cbd5e1', lineHeight: 1.5 }}>
                          {lesson.objectiveHe}
                        </p>
                      </div>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: 7, flexWrap: 'wrap' }}>
                      <button
                        type="button"
                        className="primary-btn"
                        onClick={() => handleRunLessonAction(lesson.primaryAction, lesson)}
                        style={{
                          padding: '7px 12px',
                          fontSize: '0.78rem',
                          background: done
                            ? 'linear-gradient(135deg, #059669, #047857)'
                            : `linear-gradient(135deg, ${activeTrack.color}, #1d4ed8)`,
                        }}
                      >
                        {lesson.primaryAction.labelHe}
                      </button>

                      {lesson.secondaryAction && (
                        <button
                          type="button"
                          className="icon-btn"
                          onClick={() => handleRunLessonAction(lesson.secondaryAction, lesson)}
                          style={{
                            padding: '7px 11px',
                            fontSize: '0.76rem',
                            borderColor: 'rgba(148, 163, 184, 0.32)',
                          }}
                        >
                          {lesson.secondaryAction.labelHe}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Domain-Specific Recommended Next Actions */}
          <div className="lh-card">
            <strong style={{ fontSize: '0.94rem', color: '#7dd3fc', display: 'block', marginBottom: 10 }}>
              🚀 הצעד הבא המומלץ בתחום {activeDomainMeta.shortHe}
            </strong>

            {domainFilter === 'anatomy' && (
              <div className="lh-grid-3">
                <div style={{ background: 'rgba(15, 23, 42, 0.8)', border: '1px solid rgba(56, 189, 248, 0.4)', borderRadius: 11, padding: 12, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 9 }}>
                  <div>
                    <div style={{ fontSize: '0.72rem', color: '#7dd3fc', fontWeight: 800 }}>🧭 אטלס 3D (112 מבנים) + CT/MRI</div>
                    <div style={{ fontWeight: 800, fontSize: '0.88rem', marginTop: 4 }}>חידון זיהוי מרחבי Pin &amp; Identify</div>
                    <div style={{ fontSize: '0.74rem', color: '#94a3b8', marginTop: 4 }}>אתר איברים, עצמות, שרירים, כלי דם ועצבים ישירות על המודל התלת-ממדי.</div>
                  </div>
                  <button type="button" className="primary-btn" style={{ justifyContent: 'center' }} onClick={() => onLaunchAtlasQuiz?.()}>
                    <Box size={14} aria-hidden="true" /> פתח חידון אטלס 3D
                  </button>
                </div>

                <div style={{ background: 'rgba(15, 23, 42, 0.8)', border: '1px solid rgba(129, 140, 248, 0.4)', borderRadius: 11, padding: 12, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 9 }}>
                  <div>
                    <div style={{ fontSize: '0.72rem', color: '#a5b4fc', fontWeight: 800 }}>🧬 כרטיסיות אנטומיה טהורה ({allDomainDecks.anatomy.length})</div>
                    <div style={{ fontWeight: 800, fontSize: '0.88rem', marginTop: 4 }}>טופוגרפיה, גבולות, אספקת דם והיסטולוגיה</div>
                    <div style={{ fontSize: '0.74rem', color: '#94a3b8', marginTop: 4 }}>שינון מרווח FSRS המכסה את כל 12 מערכות הגוף באפס רעש חיצוני.</div>
                  </div>
                  <button type="button" className="primary-btn" style={{ background: 'linear-gradient(135deg,#4f46e5,#3730a3)', justifyContent: 'center' }} onClick={() => setSubTab('fsrs')}>
                    <Dna size={14} aria-hidden="true" /> תרגל כרטיסיות אנטומיה
                  </button>
                </div>

                <div style={{ background: 'rgba(15, 23, 42, 0.8)', border: '1px solid rgba(14, 165, 233, 0.4)', borderRadius: 11, padding: 12, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 9 }}>
                  <div>
                    <div style={{ fontSize: '0.72rem', color: '#67e8f9', fontWeight: 800 }}>⚡ תרגיל בזק 60 שניות</div>
                    <div style={{ fontWeight: 800, fontSize: '0.88rem', marginTop: 4 }}>שליפת גבולות, עצבוב ואספקת דם</div>
                    <div style={{ fontSize: '0.74rem', color: '#94a3b8', marginTop: 4 }}>16 שאלות אנטומיה טהורה ממוקדות להעמקת שליטה אקדמית.</div>
                  </div>
                  <button
                    type="button"
                    className="primary-btn"
                    style={{ background: 'linear-gradient(135deg,#0891b2,#0e7490)', justifyContent: 'center' }}
                    onClick={() => {
                      setSubTab('drills');
                      startMicroDrill('anatomy_pure');
                    }}
                  >
                    <Zap size={14} aria-hidden="true" /> התחל תרגיל בזק אנטומיה
                  </button>
                </div>
              </div>
            )}

            {domainFilter === 'physiology' && (
              <div className="lh-grid-3">
                <div style={{ background: 'rgba(15, 23, 42, 0.8)', border: '1px solid rgba(45, 212, 191, 0.4)', borderRadius: 11, padding: 12, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 9 }}>
                  <div>
                    <div style={{ fontSize: '0.72rem', color: '#5eead4', fontWeight: 800 }}>⚗️ כרטיסיות פיזיולוגיה טהורה ({allDomainDecks.physiology.length})</div>
                    <div style={{ fontWeight: 800, fontSize: '0.88rem', marginTop: 4 }}>Wiggers, Bohr, GFR/RAAS, Nernst ואינסולין</div>
                    <div style={{ fontSize: '0.74rem', color: '#94a3b8', marginTop: 4 }}>חזרה מרווחת FSRS על משוואות, עקומות ולולאות משוב הומאוסטטיות.</div>
                  </div>
                  <button type="button" className="primary-btn" style={{ background: 'linear-gradient(135deg,#0d9488,#0f766e)', justifyContent: 'center' }} onClick={() => setSubTab('fsrs')}>
                    <FlaskConical size={14} aria-hidden="true" /> תרגל כרטיסיות פיזיולוגיה
                  </button>
                </div>

                <div style={{ background: 'rgba(15, 23, 42, 0.8)', border: '1px solid rgba(16, 185, 129, 0.4)', borderRadius: 11, padding: 12, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 9 }}>
                  <div>
                    <div style={{ fontSize: '0.72rem', color: '#6ee7b7', fontWeight: 800 }}>⚡ תרגיל בזק 60 שניות</div>
                    <div style={{ fontWeight: 800, fontSize: '0.88rem', marginTop: 4 }}>חישובי תפוקת לב, פואזיי ו-pH</div>
                    <div style={{ fontSize: '0.74rem', color: '#94a3b8', marginTop: 4 }}>בדוק את השליטה שלך בעקרונות הפיזיולוגיים של 6 המעבדות.</div>
                  </div>
                  <button
                    type="button"
                    className="primary-btn"
                    style={{ background: 'linear-gradient(135deg,#059669,#047857)', justifyContent: 'center' }}
                    onClick={() => {
                      setSubTab('drills');
                      startMicroDrill('physiology_pure');
                    }}
                  >
                    <Activity size={14} aria-hidden="true" /> התחל תרגיל בזק פיזיולוגיה
                  </button>
                </div>

                <div style={{ background: 'rgba(15, 23, 42, 0.8)', border: '1px solid rgba(56, 189, 248, 0.4)', borderRadius: 11, padding: 12, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 9 }}>
                  <div>
                    <div style={{ fontSize: '0.72rem', color: '#7dd3fc', fontWeight: 800 }}>🔬 מעבדות פיזיולוגיה אינטראקטיביות</div>
                    <div style={{ fontWeight: 800, fontSize: '0.88rem', marginTop: 4 }}>התנסות בגרפים ועקומות בזמן אמת</div>
                    <div style={{ fontSize: '0.74rem', color: '#94a3b8', marginTop: 4 }}>עקוב אחר גרף Wiggers, ספירומטריה, נפרון ופוטנציאל פעולה חי.</div>
                  </div>
                  <button
                    type="button"
                    className="primary-btn"
                    style={{ justifyContent: 'center' }}
                    onClick={() => (onOpenPhysiologyLab ? onOpenPhysiologyLab() : setSubTab('analytics'))}
                  >
                    <Microscope size={14} aria-hidden="true" /> {onOpenPhysiologyLab ? 'פתח מעבדת פיזיולוגיה' : 'צפה במפת שליטה'}
                  </button>
                </div>
              </div>
            )}

            {domainFilter === 'pathology' && (
              <div className="lh-grid-3">
                <div style={{ background: 'rgba(15, 23, 42, 0.8)', border: '1px solid rgba(16, 185, 129, 0.4)', borderRadius: 11, padding: 12, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 9 }}>
                  <div>
                    <div style={{ fontSize: '0.72rem', color: '#6ee7b7', fontWeight: 800 }}>⚡ רצועות ECG מונפשות (9 קצבים)</div>
                    <div style={{ fontWeight: 800, fontSize: '0.88rem', marginTop: 4 }}>פיענוח הפרעות קצב ב-60 שניות</div>
                    <div style={{ fontSize: '0.74rem', color: '#94a3b8', marginTop: 4 }}>VF, pVT, Asystole, PEA, STEMI, AFib, SVT ו-AV Block.</div>
                  </div>
                  <button
                    type="button"
                    className="primary-btn"
                    style={{ background: 'linear-gradient(135deg,#059669,#047857)', justifyContent: 'center' }}
                    onClick={() => {
                      setSubTab('drills');
                      startMicroDrill('ecg');
                    }}
                  >
                    <Zap size={14} aria-hidden="true" /> הפעל תרגיל אק&quot;ג
                  </button>
                </div>

                <div style={{ background: 'rgba(15, 23, 42, 0.8)', border: '1px solid rgba(245, 158, 11, 0.4)', borderRadius: 11, padding: 12, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 9 }}>
                  <div>
                    <div style={{ fontSize: '0.72rem', color: '#fcd34d', fontWeight: 800 }}>🔬 כרטיסיות פתולוגיה ואבחון ({allDomainDecks.pathology.length})</div>
                    <div style={{ fontWeight: 800, fontSize: '0.88rem', marginTop: 4 }}>8 מנגנוני מחלה, סטטוסקופ והלם</div>
                    <div style={{ fontSize: '0.74rem', color: '#94a3b8', marginTop: 4 }}>חזה אוויר בלחץ, אפידורלי מול סובדורלי, צפצופים/חרחורים/סטרידור וסוגי הלם.</div>
                  </div>
                  <button type="button" className="primary-btn" style={{ background: 'linear-gradient(135deg,#d97706,#b45309)', justifyContent: 'center' }} onClick={() => setSubTab('fsrs')}>
                    <Layers size={14} aria-hidden="true" /> תרגל כרטיסיות פתולוגיה
                  </button>
                </div>

                <div style={{ background: 'rgba(15, 23, 42, 0.8)', border: '1px solid rgba(239, 68, 68, 0.4)', borderRadius: 11, padding: 12, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 9 }}>
                  <div>
                    <div style={{ fontSize: '0.72rem', color: '#fca5a5', fontWeight: 800 }}>🩺 פתופיזיולוגיית הלם ומדדים</div>
                    <div style={{ fontWeight: 800, fontSize: '0.88rem', marginTop: 4 }}>זיהוי הלם I–IV, קושינג וחוסמי בטא</div>
                    <div style={{ fontSize: '0.74rem', color: '#94a3b8', marginTop: 4 }}>נתח סט מדדים חיוניים וזהה את סוג ההלם או העלייה ב-ICP.</div>
                  </div>
                  <button
                    type="button"
                    className="primary-btn"
                    style={{ background: 'linear-gradient(135deg,#dc2626,#991b1b)', justifyContent: 'center' }}
                    onClick={() => {
                      if (onOpenPathology) onOpenPathology();
                      else {
                        setSubTab('drills');
                        startMicroDrill('shock');
                      }
                    }}
                  >
                    <Microscope size={14} aria-hidden="true" /> {onOpenPathology ? 'עבור למעבדת פתולוגיה' : 'הפעל תרגיל הלם'}
                  </button>
                </div>
              </div>
            )}

            {showFirstAidFeatures && (
              <>
                <div className="lh-grid-4">
                  <div style={{ background: 'rgba(15, 23, 42, 0.8)', border: '1px solid rgba(239, 68, 68, 0.4)', borderRadius: 11, padding: 12, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 9 }}>
                    <div>
                      <div style={{ fontSize: '0.72rem', color: '#fca5a5', fontWeight: 800 }}>🩸 טראומה ודימומים (מומלץ הבא)</div>
                      <div style={{ fontWeight: 800, fontSize: '0.88rem', marginTop: 4 }}>{readinessStats.nextTrauma.title}</div>
                      <div style={{ fontSize: '0.74rem', color: '#94a3b8', marginTop: 4 }}>{readinessStats.nextTrauma.bleedSummary}</div>
                    </div>
                    <button type="button" className="primary-btn" style={{ background: 'linear-gradient(135deg,#dc2626,#991b1b)', justifyContent: 'center' }} onClick={() => onLaunchTrauma?.(readinessStats.nextTrauma.id)}>
                      <Play size={14} aria-hidden="true" /> הפעל תרחיש טראומה
                    </button>
                  </div>

                  <div style={{ background: 'rgba(15, 23, 42, 0.8)', border: '1px solid rgba(225, 29, 72, 0.4)', borderRadius: 11, padding: 12, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 9 }}>
                    <div>
                      <div style={{ fontSize: '0.72rem', color: '#fda4af', fontWeight: 800 }}>⚡ החייאה A-B-C, AED וחירום</div>
                      <div style={{ fontWeight: 800, fontSize: '0.88rem', marginTop: 4 }}>דום לב VF + חנק AHA 2025 + אנפילקסיס</div>
                      <div style={{ fontSize: '0.74rem', color: '#94a3b8', marginTop: 4 }}>תרגל עיסויי חזה, שוק AED מבוקר, אפיפן לירך, נלוקסון ופרוטוקול חנק.</div>
                    </div>
                    <button type="button" className="primary-btn" style={{ background: 'linear-gradient(135deg,#e11d48,#be123c)', justifyContent: 'center' }} onClick={() => onLaunchEmergency?.('cpr_vf')}>
                      <HeartPulse size={14} aria-hidden="true" /> כניסה לטאב חירום A-B-C
                    </button>
                  </div>

                  <div style={{ background: 'rgba(15, 23, 42, 0.8)', border: '1px solid rgba(245, 158, 11, 0.4)', borderRadius: 11, padding: 12, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 9 }}>
                    <div>
                      <div style={{ fontSize: '0.72rem', color: '#fcd34d', fontWeight: 800 }}>🚨 אר&quot;ן — מיון START / JumpSTART</div>
                      <div style={{ fontWeight: 800, fontSize: '0.88rem', marginTop: 4 }}>סימולטור אירוע רב-נפגעים (8 פצועים)</div>
                      <div style={{ fontSize: '0.74rem', color: '#94a3b8', marginTop: 4 }}>סווג מהר לירוק/צהוב/אדום/שחור לפי RPM ומנע Over/Under-Triage!</div>
                    </div>
                    <button type="button" className="primary-btn" style={{ background: 'linear-gradient(135deg,#d97706,#b45309)', justifyContent: 'center' }} onClick={() => onLaunchMci?.()}>
                      <Siren size={14} aria-hidden="true" /> הפעל מיון אר&quot;ן
                    </button>
                  </div>

                  <div style={{ background: 'rgba(15, 23, 42, 0.8)', border: '1px solid rgba(6, 182, 212, 0.4)', borderRadius: 11, padding: 12, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 9 }}>
                    <div>
                      <div style={{ fontSize: '0.72rem', color: '#67e8f9', fontWeight: 800 }}>🛠️ סטודיו מדריכים</div>
                      <div style={{ fontWeight: 800, fontSize: '0.88rem', marginTop: 4 }}>בניית תרחישי טראומה מותאמים</div>
                      <div style={{ fontSize: '0.74rem', color: '#94a3b8', marginTop: 4 }}>צור מקרי קצה עם מדללי דם, חוסמי בטא והיריון, ושגר לסימולטור!</div>
                    </div>
                    <button type="button" className="primary-btn" style={{ background: 'linear-gradient(135deg,#0891b2,#0e7490)', justifyContent: 'center' }} onClick={() => setSubTab('studio')}>
                      <Wrench size={14} aria-hidden="true" /> פתח סטודיו מדריכים
                    </button>
                  </div>
                </div>

                {/* All 12 Trauma Scenarios Progress Matrix — ONLY in First Aid / All */}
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
                            background: rec?.passed ? 'rgba(6, 78, 59, 0.24)' : 'rgba(15, 23, 42, 0.72)',
                            border: rec?.passed ? '1px solid rgba(16, 185, 129, 0.45)' : '1px solid rgba(148, 163, 184, 0.2)',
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
              </>
            )}
          </div>
        </div>
      )}

      {/* ===================================================================
          SUB-TAB 2: DOMAIN-CLEAN FSRS SPACED REPETITION STUDIO
          =================================================================== */}
      {subTab === 'fsrs' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 13 }}>
          <div className="lh-card" style={{ display: 'flex', flexDirection: 'column', gap: 11 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
              <div>
                <strong style={{ fontSize: '1rem', color: '#f8fafc' }}>
                  🧠 סטודיו כרטיסיות חכמות FSRS — {activeDomainMeta.label}
                </strong>
                <div style={{ fontSize: '0.76rem', color: '#94a3b8' }}>
                  {domainFlashcards.length} כרטיסיות מסוננות ונקיות לתחום {activeDomainMeta.shortHe} (אלגוריתם חזרה מרווחת FSRS)
                </div>
              </div>
              <div style={{ display: 'flex', gap: 7, flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="icon-btn"
                  onClick={() =>
                    downloadTextFile(
                      `fsrs-${domainFilter}-anki.tsv`,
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
                      'learning-progress-backup.json',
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

              <div style={{ position: 'relative', flex: 1, minWidth: 180 }}>
                <Search
                  size={14}
                  aria-hidden="true"
                  style={{ position: 'absolute', right: 9, top: '50%', transform: 'translateY(-50%)', color: '#64748b' }}
                />
                <input
                  type="text"
                  aria-label="חיפוש בכרטיסיות"
                  placeholder="חפש איבר, משוואה או מונח..."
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
                    {DOMAIN_BADGE_MAP[currentFsrsCard.domain] && (
                      <span
                        style={{
                          fontSize: '0.7rem',
                          fontWeight: 800,
                          padding: '2px 8px',
                          borderRadius: 99,
                          background: `${DOMAIN_BADGE_MAP[currentFsrsCard.domain].color}24`,
                          color: DOMAIN_BADGE_MAP[currentFsrsCard.domain].color,
                          border: `1px solid ${DOMAIN_BADGE_MAP[currentFsrsCard.domain].color}55`,
                        }}
                      >
                        {DOMAIN_BADGE_MAP[currentFsrsCard.domain].label}
                      </span>
                    )}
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
                      {currentFsrsCard.domain === 'anatomy' || currentFsrsCard.domain === 'physiology'
                        ? '✅ תשובה מדעית מלאה:'
                        : '✅ תשובה קלינית מלאה:'}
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
              לא נמצאו כרטיסיות התואמות לסינון הנוכחי. נסה לנקות את החיפוש או להחליף מערכת גוף.
            </div>
          )}
        </div>
      )}

      {/* ===================================================================
          SUB-TAB 3: DOMAIN-SPECIFIC 60-SECOND MICRO-DRILLS
          =================================================================== */}
      {subTab === 'drills' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 13 }}>
          <div className={visibleDrills.length === 1 ? '' : visibleDrills.length === 2 ? 'lh-grid-2' : 'lh-grid-3'}>
            {visibleDrills.map((d) => {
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
                    width: '100%',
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
                  מוכן לאימון שליפה מהירה של 60 שניות?
                </div>
                <p style={{ fontSize: '0.8rem', color: '#94a3b8', maxWidth: 520, margin: '0 auto 14px' }}>
                  בסיום הסבב הציון שלך נשמר אוטומטית להיסטוריית הלמידה ולמפת השליטה לפי מערכות הגוף.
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
                  התוצאה נשמרה בהיסטוריית הלמידה!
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
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                {/* PURE ANATOMY MICRO-DRILL */}
                {activeDrill === 'anatomy_pure' && currentPureAnatomy && (
                  <>
                    <div style={{ background: 'rgba(15, 23, 42, 0.9)', border: '1px solid rgba(56, 189, 248, 0.4)', borderRadius: 11, padding: 15, color: '#f8fafc' }}>
                      <div style={{ fontSize: '0.73rem', color: '#7dd3fc', fontWeight: 700, marginBottom: 5 }}>
                        🧬 {ORGAN_SYSTEMS_MAP[currentPureAnatomy.systemId]?.icon} {ORGAN_SYSTEMS_MAP[currentPureAnatomy.systemId]?.nameHe}
                      </div>
                      <div style={{ fontSize: '0.96rem', fontWeight: 800, lineHeight: 1.5 }}>
                        {currentPureAnatomy.question}
                      </div>
                    </div>
                    <div className="lh-grid-2">
                      {rotatedOptions(currentPureAnatomy).map((opt) => (
                        <button
                          key={opt}
                          type="button"
                          onClick={() => handleMcqAnswer(opt, currentPureAnatomy, true)}
                          className="icon-btn"
                          style={{ padding: '11px 12px', textAlign: 'right', justifyContent: 'flex-start', lineHeight: 1.4, fontSize: '0.82rem' }}
                        >
                          {opt}
                        </button>
                      ))}
                    </div>
                  </>
                )}

                {/* PURE PHYSIOLOGY MICRO-DRILL */}
                {activeDrill === 'physiology_pure' && currentPurePhysiology && (
                  <>
                    <div style={{ background: 'rgba(15, 23, 42, 0.9)', border: '1px solid rgba(45, 212, 191, 0.45)', borderRadius: 11, padding: 15, color: '#f8fafc' }}>
                      <div style={{ fontSize: '0.73rem', color: '#5eead4', fontWeight: 700, marginBottom: 5 }}>
                        ⚗️ {ORGAN_SYSTEMS_MAP[currentPurePhysiology.systemId]?.icon} {ORGAN_SYSTEMS_MAP[currentPurePhysiology.systemId]?.nameHe}
                      </div>
                      <div style={{ fontSize: '0.96rem', fontWeight: 800, lineHeight: 1.5 }}>
                        {currentPurePhysiology.question}
                      </div>
                    </div>
                    <div className="lh-grid-2">
                      {rotatedOptions(currentPurePhysiology).map((opt) => (
                        <button
                          key={opt}
                          type="button"
                          onClick={() => handleMcqAnswer(opt, currentPurePhysiology, true)}
                          className="icon-btn"
                          style={{ padding: '11px 12px', textAlign: 'right', justifyContent: 'flex-start', lineHeight: 1.4, fontSize: '0.82rem' }}
                        >
                          {opt}
                        </button>
                      ))}
                    </div>
                  </>
                )}

                {/* FIRST AID PROTOCOLS & START TRIAGE MICRO-DRILL */}
                {activeDrill === 'first_aid_protocols' && currentProtocolItem && (
                  <>
                    <div style={{ background: 'rgba(15, 23, 42, 0.9)', border: '1px solid rgba(249, 115, 22, 0.45)', borderRadius: 11, padding: 15, color: '#f8fafc' }}>
                      <div style={{ fontSize: '0.73rem', color: '#fdba74', fontWeight: 700, marginBottom: 5 }}>
                        🚑 תרגול פרוטוקול שטח {(drillIdx % FIRST_AID_PROTOCOL_DRILL.length) + 1}/{FIRST_AID_PROTOCOL_DRILL.length}
                      </div>
                      <div style={{ fontSize: '0.96rem', fontWeight: 800, lineHeight: 1.5 }}>
                        {currentProtocolItem.question}
                      </div>
                    </div>
                    <div className="lh-grid-2">
                      {rotatedOptions(currentProtocolItem).map((opt) => (
                        <button
                          key={opt}
                          type="button"
                          onClick={() => handleMcqAnswer(opt, currentProtocolItem, false)}
                          className="icon-btn"
                          style={{ padding: '11px 12px', textAlign: 'right', justifyContent: 'flex-start', lineHeight: 1.4, fontSize: '0.82rem' }}
                        >
                          {opt}
                        </button>
                      ))}
                    </div>
                  </>
                )}

                {/* ECG BLITZ */}
                {activeDrill === 'ecg' && (
                  <>
                    <EcgBlitzCanvas rhythm={currentEcg.rhythm} hr={currentEcg.hr} shockClass={currentEcg.shockClass} />
                    <div style={{ background: 'rgba(15, 23, 42, 0.85)', border: '1px solid var(--border)', borderRadius: 9, padding: '9px 12px', fontSize: '0.83rem', color: '#e2e8f0' }}>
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
                            background: ecgShockPick === true ? 'rgba(239, 68, 68, 0.34)' : 'rgba(239, 68, 68, 0.12)',
                            border: ecgShockPick === true ? '2px solid #ef4444' : '1px solid rgba(239, 68, 68, 0.4)',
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
                            background: ecgShockPick === false ? 'rgba(56, 189, 248, 0.32)' : 'rgba(56, 189, 248, 0.1)',
                            border: ecgShockPick === false ? '2px solid #38bdf8' : '1px solid rgba(56, 189, 248, 0.38)',
                            color: '#bae6fd',
                          }}
                        >
                          🛑 לא — לא בר-שוק (Non-Shockable)
                        </button>
                      </div>
                    </div>
                    <div>
                      <div style={{ fontSize: '0.78rem', fontWeight: 800, color: '#7dd3fc', marginBottom: 6 }}>
                        שלב 2 — זהה את הקצב המדויק:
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

                {/* CAT YES OR NO */}
                {activeDrill === 'cat' && (
                  <>
                    <div style={{ background: 'rgba(15, 23, 42, 0.9)', border: '1px solid rgba(245, 158, 11, 0.4)', borderRadius: 11, padding: 16, fontSize: '0.96rem', fontWeight: 700, color: '#f8fafc', lineHeight: 1.55 }}>
                      <div style={{ fontSize: '0.72rem', color: '#fcd34d', marginBottom: 5 }}>
                        מקרה {(drillIdx % CAT_VIGNETTES.length) + 1} מתוך {CAT_VIGNETTES.length}:
                      </div>
                      {currentCat.vignette}
                    </div>
                    <div className="lh-grid-2">
                      <button type="button" onClick={() => handleCatAnswer(true)} style={{ padding: 14, borderRadius: 10, cursor: 'pointer', fontFamily: 'inherit', fontSize: '0.95rem', fontWeight: 900, background: 'rgba(16, 185, 129, 0.22)', border: '1px solid #10b981', color: '#a7f3d0' }}>
                        ✅ כן — להניח חוסם עורקים CAT!
                      </button>
                      <button type="button" onClick={() => handleCatAnswer(false)} style={{ padding: 14, borderRadius: 10, cursor: 'pointer', fontFamily: 'inherit', fontSize: '0.95rem', fontWeight: 900, background: 'rgba(239, 68, 68, 0.22)', border: '1px solid #ef4444', color: '#fecaca' }}>
                        ⛔ לא — אין להניח CAT!
                      </button>
                    </div>
                  </>
                )}

                {/* SHOCK & VITALS */}
                {activeDrill === 'shock' && (
                  <>
                    <div style={{ background: '#050b16', border: '1px solid rgba(56, 189, 248, 0.35)', borderRadius: 11, padding: 14, display: 'flex', flexDirection: 'column', gap: 7 }}>
                      <div style={{ fontFamily: 'monospace', fontSize: '0.96rem', fontWeight: 800, color: '#34d399', direction: 'ltr', textAlign: 'center' }}>
                        {currentShock.vitals}
                      </div>
                      <div style={{ fontSize: '0.83rem', color: '#e2e8f0' }}>
                        <strong>🖐️ סימני עור ונוירולוגיה:</strong> {currentShock.skin}
                      </div>
                      <div style={{ fontSize: '0.82rem', color: '#fde68a' }}>
                        <strong>💬 הקשר קליני:</strong> {currentShock.clue}
                      </div>
                    </div>
                    <div className="lh-grid-2">
                      {currentShock.options.map((opt) => (
                        <button key={opt} type="button" onClick={() => handleShockAnswer(opt)} className="icon-btn" style={{ padding: '11px 12px', justifyContent: 'center', fontSize: '0.82rem' }}>
                          {opt}
                        </button>
                      ))}
                    </div>
                  </>
                )}

                {drillFeedback && (
                  <div
                    role="status"
                    style={{
                      padding: '9px 12px',
                      borderRadius: 9,
                      fontSize: '0.8rem',
                      fontWeight: 700,
                      background: drillFeedback.ok ? 'rgba(16, 185, 129, 0.16)' : 'rgba(239, 68, 68, 0.16)',
                      border: drillFeedback.ok ? '1px solid rgba(16, 185, 129, 0.5)' : '1px solid rgba(239, 68, 68, 0.5)',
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
          SUB-TAB 4: DOMAIN-AWARE ANALYTICS, DEEP ARTICLES READ & 12-SYSTEM HEATMAP
          =================================================================== */}
      {subTab === 'analytics' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {/* Deep Textbook Reading Progress Card (Shown in Anatomy, Physiology, Pathology & All!) */}
          <div className="lh-card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginBottom: 10 }}>
              <strong style={{ fontSize: '0.94rem', color: '#7dd3fc' }}>
                📖 התקדמות בקריאת מאמרי עומק (Deep Textbook Analytics)
              </strong>
              <span className="panel-badge">
                נקראו {readArticlesCount} / {CANONICAL_STRUCTURES.length} מאמרים • {articleQuizzesPassed} בחנים עברו בהצלחה
              </span>
            </div>
            <div className="loss-bar-bg" style={{ marginBottom: 10 }}>
              <div
                style={{
                  height: '100%',
                  width: `${Math.min(100, Math.round((readArticlesCount / Math.max(1, CANONICAL_STRUCTURES.length)) * 100))}%`,
                  background: 'linear-gradient(90deg, #0ea5e9, #10b981)',
                }}
              />
            </div>
            {readArticlesEntries.length === 0 ? (
              <div style={{ fontSize: '0.8rem', color: '#94a3b8' }}>
                טרם נרשמו מאמרי עומק שנקראו. פתח כל מבנה באטלס ה-3D או במעבדת ה-2D ולחץ על &quot;📖 פתח מאמר עומק מלא&quot;!
              </div>
            ) : (
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                {readArticlesEntries.slice(0, 12).map((entry) => (
                  <span
                    key={entry.id}
                    style={{
                      fontSize: '0.72rem',
                      fontWeight: 700,
                      padding: '4px 9px',
                      borderRadius: 99,
                      background: entry.quizPassed ? 'rgba(16, 185, 129, 0.2)' : 'rgba(56, 189, 248, 0.16)',
                      border: entry.quizPassed ? '1px solid rgba(16, 185, 129, 0.5)' : '1px solid rgba(56, 189, 248, 0.35)',
                      color: entry.quizPassed ? '#a7f3d0' : '#bae6fd',
                    }}
                  >
                    {entry.struct?.nameHe?.split(' (')[0] || entry.id}
                    {entry.bestQuizScore !== null && entry.bestQuizScore !== undefined ? ` • ${entry.bestQuizScore}%` : ''}
                    {entry.quizPassed ? ' ✓' : ''}
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* SABCDE & Trauma Error Taxonomy — ONLY in First Aid / All views! */}
          {showFirstAidFeatures && (
            <div className="lh-grid-2">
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
                          <button type="button" className="mini-chip" onClick={() => handleRemediationForError(errKey)}>
                            תרגל תיקון →
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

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
                        color: pct === null ? '#64748b' : pct >= 80 ? '#6ee7b7' : pct >= 55 ? '#fcd34d' : '#fca5a5',
                      }}
                    >
                      {pct === null ? '—' : `${pct}%`}
                    </strong>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Recent Attempts History & Data Management */}
          <div className="lh-card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginBottom: 10 }}>
              <strong style={{ fontSize: '0.94rem', color: '#7dd3fc' }}>
                🕒 היסטוריית תרגולים ומבדקים אחרונים
              </strong>
              <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="icon-btn"
                  onClick={() =>
                    downloadTextFile(
                      'learning-analytics-report.json',
                      exportLearningReportJson(),
                      'application/json;charset=utf-8'
                    )
                  }
                >
                  <Download size={14} aria-hidden="true" /> ייצוא דוח JSON
                </button>
                {!confirmReset ? (
                  <button type="button" className="icon-btn danger-btn" onClick={() => setConfirmReset(true)}>
                    <RotateCcw size={14} aria-hidden="true" /> אפס נתוני התקדמות
                  </button>
                ) : (
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <span style={{ fontSize: '0.73rem', color: '#fca5a5', fontWeight: 700 }}>בטוח?</span>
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

            {learningState.history.length === 0 ? (
              <div style={{ fontSize: '0.81rem', color: '#94a3b8', padding: '12px 0' }}>
                טרם נרשמו תרגולים. השלם תרגיל בזק, חידון אטלס 3D או סימולציה כדי לראות כאן היסטוריה מלאה!
              </div>
            ) : (
              <div style={{ overflowX: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.78rem', textAlign: 'right' }}>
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
                        <tr key={item.id} style={{ borderBottom: '1px dashed rgba(148,163,184,0.14)' }}>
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
                          <td style={{ padding: '7px 8px', fontWeight: 700, color: '#f1f5f9' }}>{item.title}</td>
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
                          <td style={{ padding: '7px 8px', color: '#94a3b8' }}>{item.durationSec} שנ&apos;</td>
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
          SUB-TAB 5: INSTRUCTOR SCENARIO STUDIO (FIRST AID / ALL DOMAINS ONLY)
          =================================================================== */}
      {subTab === 'studio' && showFirstAidFeatures && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className="lh-card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              <div>
                <strong style={{ fontSize: '1rem', color: '#f8fafc' }}>
                  🛠️ סטודיו מדריכים — עריכה והפעלת תרחישי טראומה מותאמים (JSON)
                </strong>
                <div style={{ fontSize: '0.77rem', color: '#94a3b8', marginTop: 2 }}>
                  בנה מקרי קצה לקורס מע&quot;ר / חובשים (מדללי דם, חוסמי בטא, היריון, צוואר, חזה, כוויות), ייצא כקובץ JSON ושגר ישירות לסימולטור!
                </div>
              </div>

              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <input ref={studioImportRef} type="file" accept=".json,application/json" style={{ display: 'none' }} onChange={handleQuickStudioImport} />
                <button type="button" className="icon-btn" onClick={() => studioImportRef.current?.click()}>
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
              <div style={{ marginTop: 10, padding: '7px 11px', borderRadius: 8, background: 'rgba(56, 189, 248, 0.14)', border: '1px solid rgba(56, 189, 248, 0.4)', color: '#bae6fd', fontSize: '0.77rem', fontWeight: 700 }}>
                {studioNotice}
              </div>
            )}
          </div>

          {learningState.customScenarios.length === 0 ? (
            <div className="lh-card" style={{ textAlign: 'center', padding: 34 }}>
              <Sparkles size={32} color="#38bdf8" aria-hidden="true" style={{ marginBottom: 8 }} />
              <div style={{ fontSize: '0.98rem', fontWeight: 800, marginBottom: 5 }}>עדיין לא נוצרו תרחישי מדריך מותאמים</div>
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
                  <div key={sc.id} className="lh-card" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 10 }}>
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
                          <span key={t} style={{ fontSize: '0.68rem', fontWeight: 700, padding: '2px 7px', borderRadius: 99, background: 'rgba(56, 189, 248, 0.14)', border: '1px solid rgba(56, 189, 248, 0.3)', color: '#bae6fd' }}>
                            {t}
                          </span>
                        ))}
                      </div>
                    </div>

                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 7, flexWrap: 'wrap', borderTop: '1px solid var(--border)', paddingTop: 10 }}>
                      <button type="button" className="primary-btn" style={{ background: 'linear-gradient(135deg,#059669,#047857)' }} onClick={() => onLaunchTrauma?.(sc.id)}>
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
                          onClick={() => downloadTextFile(`${sc.id}.json`, JSON.stringify(sc, null, 2), 'application/json;charset=utf-8')}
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
                          <button type="button" className="icon-btn danger-btn" onClick={() => setConfirmDeleteId(sc.id)}>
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

      {/* INSTRUCTOR SCENARIO AUTHOR MODAL (First Aid / All only) */}
      {showFirstAidFeatures && (
        <ScenarioAuthorModal
          isOpen={authorModalOpen}
          initialScenario={editingScenario}
          onClose={() => setAuthorModalOpen(false)}
          onSaved={(saved) =>
            setStudioNotice(`התרחיש "${saved.title}" נשמר בהצלחה ומוכן להפעלה בסימולטור!`)
          }
        />
      )}

      {/* EMBEDDED DEEP TEXTBOOK ARTICLE DRAWER FOR GUIDED COURSE LESSONS */}
      <DeepArticleDrawer
        isOpen={hubArticleDrawer.isOpen}
        mode={hubArticleDrawer.mode}
        targetId={hubArticleDrawer.targetId}
        readingDepth={learningState.readingDepth || 'student'}
        onChangeReadingDepth={setReadingDepth}
        showClinicalLens={Boolean(learningState.showClinicalLens)}
        onToggleClinicalLens={setShowClinicalLens}
        onSelectStructure={(nextStructureId) =>
          setHubArticleDrawer({ isOpen: true, mode: 'structure', targetId: nextStructureId })
        }
        onClose={() => setHubArticleDrawer((prev) => ({ ...prev, isOpen: false }))}
      />

      {/* EMBEDDED SIDE-BY-SIDE COMPARE STUDIO FOR GUIDED COURSE LESSONS */}
      <AnatomyCompareModal
        isOpen={hubCompareModal.isOpen}
        initialStudyId={hubCompareModal.studyId}
        onClose={() => setHubCompareModal({ isOpen: false, studyId: null })}
      />
    </section>
  );
}
