import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  HeartPulse,
  Wind,
  Droplets,
  Zap,
  FlaskConical,
  Microscope,
  BookOpen,
  Play,
  Pause,
  RotateCcw,
  CheckCircle2,
  XCircle,
  Thermometer,
  Sparkles,
  Award,
  Sliders,
} from 'lucide-react';
import {
  recordSessionAttempt,
  recordSystemQuizAnswer,
} from '../engines/LearningStore';

/**
 * src/components/PurePhysiologyTab.jsx
 * סטודיו הפיזיולוגיה הטהורה של גוף האדם (Pure Human Physiology Studio v4):
 * 6 מעבדות מדעיות אינטראקטיביות בזמן אמת (100% פיזיולוגיה תקינה — ללא עירוב תכני חירום/עזרה ראשונה):
 * 1. לב ומחזור הדם (Wiggers Diagram + Frank-Starling Curve)
 * 2. נשימה וחילוף גזים (Spirometry + O₂-Hb Dissociation & Bohr Effect)
 * 3. כליה ומאזן חומצה-בסיס (Autoregulation, Starling Forces & Henderson-Hasselbalch)
 * 4. נוירופיזיולוגיה (Hodgkin-Huxley Action Potential, gNa/gK & Saltatory Conduction)
 * 5. אנדוקרינולוגיה, מטבוליזם ותרמורגולציה (Glucose-Insulin-Glucagon + Hypothalamus)
 * 6. המטולוגיה, חיסון והמוסטזיס פיזיולוגי תקין (Microvascular Flow, NO & Plasmin Balance)
 */

const DEPTH_LABELS = [
  { id: 'basic', label: 'בסיסי' },
  { id: 'student', label: 'סטודנט' },
  { id: 'academic', label: 'אקדמי' },
];

const PHYSIOLOGY_LABS = [
  {
    id: 'cardio',
    organSystemId: 'cardiovascular',
    deepArticleId: 'heart',
    deepArticleLabel: 'הלב ומחזור הדם',
    titleHe: 'לב ומחזור הדם',
    subtitleHe: 'עקומת ויגרס (Wiggers), חוק פרנק-סטרלינג ומכניקת הפעימה',
    accent: '#f87171',
    icon: HeartPulse,
    equations: [
      { label: 'תפוקת לב (CO)', expr: 'CO = HR × SV', norm: '4.5–6.0 L/min במנוחה' },
      { label: 'מקטע פליטה (EF)', expr: 'EF = (SV / EDV) × 100%', norm: '55%–70% תקין' },
      { label: 'נפח פעימה (SV)', expr: 'SV = EDV − ESV', norm: '60–100 mL לפעימה' },
      { label: 'תנגודת היקפית (SVR)', expr: 'SVR = ((MAP − CVP) / CO) × 80', norm: '800–1400 dyn·s/cm⁵' },
    ],
    textbook: {
      basic:
        'הלב הוא משאבה כפולה המתכווצת ומרפה בקצב מתמשך. ככל שיותר דם חוזר למלא את חדר הלב לפני ההתכווצות (עומס קדם — Preload), סיבי שריר הלב נמתחים יותר ומזרימים יותר דם החוצה — עיקרון הנקרא חוק פרנק-סטרלינג. בנוסף, חוזק ההתכווצות (Contractility) וההתנגדות בעורקים (Afterload) קובעים יחד כמה דם יוזרם לגוף בכל דקה.',
      student:
        'מחזור הלב בן ~0.8 שניות מורכב מהתכווצות איזווולומטרית (סגירת מסתמי AV — קול S1), שלב פליטה סיסטולי כאשר לחץ חדר שמאל עובר את הלחץ באאורטה, הרפיה איזווולומטרית (סגירת מסתם האאורטה — קול S2 ויצירת השקע הדיקרוטי), ומילוי דיאסטולי פסיבי + "בעיטת עלייה" (Atrial Kick). לפי חוק פרנק-סטרלינג, עלייה ב-EDV מביאה לחפיפה מיטבית של אקטין ומיוזין ומעלה את ה-SV עד נקודת רוויה פיזיולוגית.',
      academic:
        'צימוד לחץ-נפח (Pressure-Volume Loop) ועקומת Wiggers משקפים אינטראקציה בין אלסטיות סוף-סיסטולית (Ees — אינוטרופיזם תלוי-Ca²⁺), אלסטיות עורקית אפקטיבית (Ea ≈ Pes/SV), ואפקט Windkessel של האאורטה האלסטית. שיפור התכווצותיות (גירוי β1 → cAMP → PKA → זרחון Phospholamban ותעלות L-type Ca²⁺) מסיט את עקומת פרנק-סטרלינג כלפי מעלה ושמאלה, כך שעבור אותו EDV מתקבל ESV נמוך יותר ו-EF גבוה יותר.',
    },
    poeQuestions: [
      {
        id: 'cardio_q1',
        prompt:
          'נסה להעלות את ה-EDV (עומס קדם) מ-120 ל-155 mL תוך השארת שאר הפרמטרים קבועים. מה קורה לנפח הפעימה (SV) ומדוע?',
        options: [
          { id: 'a', text: 'SV עולה בזכות מתיחה אופטימלית של הסרקומרים (חוק פרנק-סטרלינג).' },
          { id: 'b', text: 'SV יורד כי הלב מתקשה להוציא נפח גדול יותר.' },
          { id: 'c', text: 'SV נשאר קבוע ורק קצב הלב (HR) עולה אוטומטית.' },
        ],
        correctId: 'a',
        explanation:
          'לפי חוק פרנק-סטרלינג, מתיחה מתונה של סיבי שריר הלב (עלייה ב-EDV) משפרת את חפיפת אקטין-מיוזין ואת הרגישות לסידן, ולכן נפח הפעימה (SV) עולה.',
      },
      {
        id: 'cardio_q2',
        prompt:
          'כעת העלה את ההתכווצותיות (Contractility) ל-1.5x. כיצד משתנה עקומת פרנק-סטרלינג ומקטע הפליטה (EF)?',
        options: [
          { id: 'a', text: 'העקומה יורדת מטה ו-EF קטן.' },
          { id: 'b', text: 'העקומה מוסטת כלפי מעלה (יותר SV לכל EDV), ESV יורד ו-EF עולה.' },
          { id: 'c', text: 'העקומה לא זזה; רק לחץ האאורטה משתנה.' },
        ],
        correctId: 'b',
        explanation:
          'עלייה בהתכווצותיות (אינוטרופיזם חיובי) מגדילה את שחרור הסידן התוך-תאי ומסיטה את כל עקומת פרנק-סטרלינג כלפי מעלה — הלב מתרוקן טוב יותר (ESV יורד, EF עולה).',
      },
    ],
  },
  {
    id: 'respiratory',
    organSystemId: 'respiratory',
    deepArticleId: 'alveoli_micro',
    deepArticleLabel: 'נאדיות הריאה וחילוף הגזים',
    titleHe: 'נשימה וחילוף גזים',
    subtitleHe: 'ספירומטריה, אוורור נאדיתי, עקומת המוגלובין ואפקט בוהר',
    accent: '#38bdf8',
    icon: Wind,
    equations: [
      { label: 'אוורור דקתי (V_E)', expr: 'V_E = TV × RR', norm: '6–8 L/min במנוחה' },
      { label: 'אוורור נאדיתי (V_A)', expr: 'V_A = (TV − V_D) × RR', norm: '~4.5–5.5 L/min (V_D≈150mL)' },
      { label: 'משוואת היל (O₂-Hb)', expr: 'SO₂ = PO₂ⁿ / (PO₂ⁿ + P50ⁿ)', norm: 'n ≈ 2.7, P50 ≈ 26.8 mmHg' },
      { label: 'שחרור O₂ לרקמות', expr: 'ΔSO₂ = SaO₂(100) − SvO₂(40)', norm: '~22%–25% במנוחה' },
    ],
    textbook: {
      basic:
        'בכל שאיפה נכנס אוויר לריאות, אך רק חלקו מגיע לשקיקי האוויר (הנאדיות) שבהם החמצן עובר לדם; כ-150 מ"ל נשארים בקנה ובסמפונות ("נפח מת"). בדם, כמעט כל החמצן נישא על חלבון ההמוגלובין, שמשחרר חמצן בקלות רבה יותר דווקא לשרירים חמים ופעילים.',
      student:
        'נשימה עמוקה ואיטית יעילה משמעותית מנשימה שטחית ומהירה בעלת אותו V_E, משום שהנפח המת האנטומי (~150 mL) מנוכה מכל נשימה! עקומת קשירת החמצן להמוגלובין בצורת S (קשירה קואופרטיבית) מבטיחה טעינה גבוהה בריאות (הפלטו סביב PO₂=100) ופריקה תלולה ברקמות (PO₂=40). באפקט בוהר, ירידת pH, עליית CO₂, חום או 2,3-BPG מעלים את P50 ומסיטים את העקומה ימינה.',
      academic:
        'היציבות היחסית של מצב T (Tense, דאוקסי-Hb) לעומת מצב R (Relaxed, אוקסי-Hb) מבוקרת אלוסטרית ע"י פרוטונים (קשירה ל-His146 בשרשרת β), קרבאמינו-CO₂ ו-2,3-BPG בכיס המרכזי של הטטרמר. הסטת עקומת היל ימינה (עלייה ב-P50) משנה רק במעט את SaO₂ ב-PO₂=100 (בזכות הפלטו העליון) אך מגדילה משמעותית את ΔSO₂ ב-PvO₂=40 — התאמה מופתית לדרישת שריר פעיל.',
    },
    poeQuestions: [
      {
        id: 'resp_q1',
        prompt:
          'נסה שני מצבים בעלי V_E זהה (6.0 L/min): א׳ TV=300 mL ו-RR=20, לעומת ב׳ TV=600 mL ו-RR=10. איזה מצב נותן אוורור נאדיתי (V_A) גבוה יותר?',
        options: [
          { id: 'a', text: 'נשימה עמוקה ואיטית (TV=600, RR=10) — כי הנפח המת (150 mL) מבוזבז פחות פעמים בדקה.' },
          { id: 'b', text: 'נשימה מהירה ושטחית (TV=300, RR=20) — כי יש יותר נשימות בדקה.' },
          { id: 'c', text: 'שני המצבים נותנים V_A זהה לחלוטין.' },
        ],
        correctId: 'a',
        explanation:
          'ב-TV=600, RR=10 נקבל V_A = (600−150)×10 = 4.5 L/min, ואילו ב-TV=300, RR=20 נקבל רק (300−150)×20 = 3.0 L/min!',
      },
      {
        id: 'resp_q2',
        prompt:
          'בשריר פעיל החום עולה ל-39°C וה-pH יורד ל-7.28. כוון את המחוונים וצפה בעקומת ההמוגלובין — מה קורה ל-P50 ולפריקת החמצן?',
        options: [
          { id: 'a', text: 'העקומה נעה שמאלה, P50 יורד וההמוגלובין נצמד חזק יותר לחמצן.' },
          { id: 'b', text: 'העקומה נעה ימינה (אפקט בוהר), P50 עולה ואחוז החמצן הנפרק לרקמות גדל!' },
          { id: 'c', text: 'אין השפעה על עקומת ההמוגלובין.' },
        ],
        correctId: 'b',
        explanation:
          'באפקט בוהר, סביבה חמה וחומצית יותר מפחיתה את זיקת ההמוגלובין לחמצן (P50 עולה, העקומה זזה ימינה) ומגדילה את שחרור החמצן בדיוק לרקמה הפעילה.',
      },
    ],
  },
  {
    id: 'renal',
    organSystemId: 'urinary',
    deepArticleId: 'nephron_micro',
    deepArticleLabel: 'הנפרון והכליה',
    titleHe: 'כליה ומאזן חומצה-בסיס',
    subtitleHe: 'סינון גלומרולרי (GFR), אוטו-רגולציה, ADH והנדרסון-הסלבאך',
    accent: '#2dd4bf',
    icon: Droplets,
    equations: [
      { label: 'לחץ סינון נטו (NFP)', expr: 'NFP = P_GC − P_BS − π_GC', norm: '~10 mmHg (55−15−30)' },
      { label: 'קצב סינון (GFR)', expr: 'GFR = Kf × NFP', norm: '90–125 mL/min (~180 L/יום)' },
      { label: 'הנדרסון-הסלבאך', expr: 'pH = 6.1 + log([HCO₃⁻] / (0.03×PaCO₂))', norm: 'pH 7.35–7.45 (יחס 20:1)' },
      { label: 'ריכוז שתן (ADH)', expr: 'אוסמולריות: 50–1200 mOsm/L', norm: 'מותאם למאזן המים' },
    ],
    textbook: {
      basic:
        'הכליות מסננות כ-180 ליטר נוזל ביממה דרך כשני מיליון נפרונים זעירים, ומחזירות לדם כמעט את כולו — כך שנפלטים רק כ-1.5 ליטר שתן ביום. הורמון ה-ADH קובע כמה מים ייספגו חזרה לפי רמת הרוויה של הגוף, ובמקביל הכליה שומרת על רמת ביקרבונט מדויקת לאיזון חומציות הדם.',
      student:
        'הכליה שומרת על GFR יציב (~125 mL/min) לאורך טווח רחב של לחץ דם (MAP 80–160 mmHg) באמצעות אוטו-רגולציה מיוגנית ומשוב טובולו-גלומרולרי (Macula Densa). כיווץ העורקיק הנכנס (Afferent) מפחית את P_GC ו-GFR, בעוד כיווץ מתון של העורקיק היוצא (Efferent) מעלה זמנית את P_GC. במשוואת הנדרסון-הסלבאך, יחס של 20:1 בין [HCO₃⁻] ל-0.03×PaCO₂ שומר את הדם על pH = 7.40.',
      academic:
        'קצב הסינון נקבע ע"י משוואת סטרלינג בגלומרולוס (GFR = Kf·[(P_GC − P_BS) − (π_GC − π_BS)] כאשר π_BS≈0). הורמון ADH (וזופרסין) נקשר לקולטני V2 בצינור המאסף ומניע החדרת תעלות Aquaporin-2 לממברנה האפיקלית לאורך מפל האוסמולריות המדולרי (Countercurrent Multiplier). אלדוסטרון מגביר ביטוי תעלות ENaC ומשאבות Na⁺/K⁺-ATPase ומעודד הפרשת H⁺ ו-K⁺.',
    },
    poeQuestions: [
      {
        id: 'renal_q1',
        prompt:
          'הזז את לחץ הדם הממוצע (MAP) בין 85 ל-145 mmHg (כאשר הטונוס העורקיקי ב-1.0). מה מאפיין את קצב הסינון (GFR)?',
        options: [
          { id: 'a', text: 'GFR מוכפל כמעט פי שניים ביחס ישר ל-MAP.' },
          { id: 'b', text: 'GFR נשאר כמעט קבוע (פלטו אוטו-רגולציה) בטווח 80–160 mmHg.' },
          { id: 'c', text: 'GFR צונח לאפס מעל 120 mmHg.' },
        ],
        correctId: 'b',
        explanation:
          'מנגנון האוטו-רגולציה הכלייתי (מיוגני + Macula Densa) מווסת את העורקיק הנכנס ושומר על GFR יציב לאורך טווח MAP של 80–160 mmHg.',
      },
      {
        id: 'renal_q2',
        prompt:
          'העלה את רמת ה-ADH מ-20% ל-90%. כיצד משתנים נפח השתן והאוסמולריות שלו?',
        options: [
          { id: 'a', text: 'נפח השתן קטן והאוסמולריות עולה (שתן מרוכז) בזכות פתיחת תעלות Aquaporin-2.' },
          { id: 'b', text: 'נפח השתן גדל והשתן נעשה מהול מאוד.' },
          { id: 'c', text: 'ADH משפיע רק על pH הדם ולא על המים.' },
        ],
        correctId: 'a',
        explanation:
          'ADH מעודד ספיגה חוזרת של מים חופשיים בצינור המאסף דרך תעלות Aquaporin-2, ולכן נפח השתן יורד והאוסמולריות שלו עולה עד ~1200 mOsm/L.',
      },
    ],
  },
  {
    id: 'neuro',
    organSystemId: 'nervous',
    deepArticleId: 'brain',
    deepArticleLabel: 'המוח ומערכת העצבים',
    titleHe: 'נוירופיזיולוגיה ופוטנציאל פעולה',
    subtitleHe: 'חוק "הכול או לא כלום", תעלות Na⁺/K⁺, נרנסט והולכה קופצנית',
    accent: '#facc15',
    icon: Zap,
    equations: [
      { label: 'משוואת נרנסט (K⁺)', expr: 'E_K ≈ 61.5 × log₁₀([K⁺]out / [K⁺]in)', norm: 'פוטנציאל מנוחה ≈ −70 mV' },
      { label: 'סף הפעלה (Threshold)', expr: 'V_m ≥ −55 mV → דפולריזציה', norm: 'שיא +35 mV, היפרפולריזציה −85 mV' },
      { label: 'מהירות הולכה (מיאלין)', expr: 'סיב ללא מיאלין: ~1.5 m/s | עם מיאלין: עד 120 m/s', norm: 'הולכה קופצנית (Nodes of Ranvier)' },
    ],
    textbook: {
      basic:
        'תאי העצב מתקשרים באמצעות אותות חשמליים זעירים הנקראים פוטנציאלי פעולה. במנוחה פנים התא שלילי יותר מהחוץ (−70 מיליוולט). אם הגירוי חזק מספיק וחוצה את קו הסף (−55 mV), התא יורה פולס חשמלי מלא ("הכול או לא כלום") שטס לאורך האקסון — ובעזרת מעטפת המיאלין הוא "קופץ" במהירות של עד 120 מטר בשנייה!',
      student:
        'חציית סף −55 mV פותחת במשוב חיובי מהיר תעלות נתרן תלויות-מתח (עלייה חדה במוליכות gNa) והמתח מזנק לכיוון +35 mV. בתוך פחות ממילישנייה שערי האינאקטיבציה של Na⁺ נסגרים ונפתחות תעלות אשלגן (עלייה ב-gK), המחזירות את המתח מטה ואף גורמות להיפרפולריזציה זמנית (−85 mV — תקופה רפרקטורית). שינוי [K⁺] חוץ-תאי מזיז ישירות את פוטנציאל המנוחה לפי נרנסט.',
      academic:
        'במודל הודג׳קין-האקסלי, זרם הממברנה נקבע ע"י C_m·dV/dt = I_stim − g_Na·m³h·(V−E_Na) − g_K·n⁴·(V−E_K) − g_L·(V−E_L). בידוד האקסון ע"י מיאלין (אוליגודנדרוציטים ב-CNS ותאי שוואן ב-PNS) מגדיל את התנגדות הממברנה (R_m) ומקטין את הקיבול (C_m), מה שמגדיל את קבוע האורך λ ומאפשר דפולריזציה מחודשת רק במרווחי רנוויה עתירי תעלות Na⁺.',
    },
    poeQuestions: [
      {
        id: 'neuro_q1',
        prompt:
          'קבע עוצמת גירוי ל-10 mV (מתחת לסף) ואז העלה ל-25 mV ו-40 mV. מה ניתן להסיק על גובה שיא פוטנציאל הפעולה?',
        options: [
          { id: 'a', text: 'גירוי של 40 mV יוצר שיא כפול בגובהו (+70 mV) מגירוי של 25 mV.' },
          { id: 'b', text: 'ברגע שחוצים את הסף (−55 mV), גובה השיא (+35 mV) זהה לחלוטין ("הכול או לא כלום").' },
          { id: 'c', text: 'גם גירוי של 10 mV מפעיל פוטנציאל פעולה מלא.' },
        ],
        correctId: 'b',
        explanation:
          'זהו חוק "הכול או לא כלום" (All-or-None): מתחת לסף מתקבל רק שינוי מקומי דועך, ומעל הסף משרעת הפוטנציאל קבועה (~+35 mV). עוצמת גירוי מקודדת בתדירות הפולסים!',
      },
      {
        id: 'neuro_q2',
        prompt:
          'העלה את ריכוז האשלגן החוץ-תאי [K⁺] מ-4.0 ל-6.5 mEq/L. כיצד משתנה פוטנציאל המנוחה של הנוירון?',
        options: [
          { id: 'a', text: 'נעשה פחות שלילי (מתקרב לסף ההפעלה) עקב הקטנת מפל הריכוזים של K⁺.' },
          { id: 'b', text: 'נעשה שלילי בהרבה (−100 mV).' },
          { id: 'c', text: 'ריכוז האשלגן החוץ-תאי אינו משפיע על המנוחה.' },
        ],
        correctId: 'a',
        explanation:
          'לפי משוואת נרנסט, עליית [K⁺] חוץ-תאי מקטינה את המפל הכימי ליציאת אשלגן ולכן פוטנציאל המנוחה הופך לפחות שלילי (דפולריזציה חלקית).',
      },
    ],
  },
  {
    id: 'endocrine',
    organSystemId: 'endocrine',
    deepArticleId: 'pancreatic_islets',
    deepArticleLabel: 'איי לנגרהנס והבקרה האנדוקרינית',
    titleHe: 'אנדוקרינולוגיה, מטבוליזם ותרמורגולציה',
    subtitleHe: 'ציר גלוקוז–אינסולין–גלוקגון ל-6 שעות ובקרת חום בהיפותלמוס',
    accent: '#c084fc',
    icon: FlaskConical,
    equations: [
      { label: 'גלוקוז בצום / לאחר ארוחה', expr: 'צום: 70–99 mg/dL | שעתיים: <140 mg/dL', norm: 'משוב שלילי β/α בלבלב' },
      { label: 'קליטת גלוקוז תאית', expr: 'אינסולין / מאמץ → העברת GLUT4 לממברנה', norm: 'שריר ורקמת שומן' },
      { label: 'טמפרטורת ליבה (Set-Point)', expr: 'היפותלמוס קדמי ≈ 36.8°C ± 0.4°C', norm: 'אידוי זיעה מול רעידת שרירים' },
    ],
    textbook: {
      basic:
        'לאחר ארוחה עשירה בפחמימות, הסוכר בדם עולה ותאי בטא בלבלב משחררים אינסולין — "המפתח" שמכניס גלוקוז לשרירים ולכבד לאגירה כגליקוגן. בין הארוחות או בפעילות גופנית, תאי אלפא משחררים גלוקגון שמשחרר סוכר מאוגר כדי שהמוח תמיד יקבל אנרגיה. במקביל, ההיפותלמוס שומר על חום הגוף כמעט קבוע דרך הזעה או צמרמורת.',
      student:
        'גלוקוז הנכנס לתאי β דרך נשא GLUT2 עובר זרחון ע"י גלוקוקינאז, מעלה ATP, סוגר תעלות K_ATP, משרה כניסת Ca²⁺ ושחרור שלפוחיות אינסולין. אינסולין מדכא הפרשת גלוקגון, מעודד גליקוגנזה ומנייד נשאי GLUT4 בשריר. בזמן מאמץ גופני, התכווצות השריר עצמה (דרך AMPK) מניידת GLUT4 גם ללא תלות מלאה באינסולין! בהיפותלמוס (Preoptic Area), טרמורצפטורים מרכזיים והיקפיים מתאימים זרימת דם עורית, הזעה וצמרמורת.',
      academic:
        'הומאוסטזיס גליקמי מתבסס על מאזן שער הכבד בין הפרשת אינסולין דו-פאזית (Phase 1 זמין + Phase 2 סינתטי), קליטה בלתי-תלוית אינסולין במוח (GLUT1/GLUT3), ורגישות קולטן הטירוזין-קינאז (IRS-1 → PI3K → Akt). ירידה ברגישות לאינסולין גורמת להפרשת-יתר מפצה של תאי β (היפראינסולינמיה) ועלייה בשיא הפוסט-פרנדיאלי. תרמורגולציה פועלת כבקר פרופורציונלי סביב נקודת ייחוס היפותלמית ע"י עצבוב סימפתטי כולינרגי (זיעה) ואדרנרגי (כיווץ כלי דם עוריים).',
    },
    poeQuestions: [
      {
        id: 'endo_q1',
        prompt:
          'קבע ארוחה של 80 גרם פחמימות והורד את רגישות האינסולין מ-1.0x ל-0.45x. כיצד מגיבים עקומת הגלוקוז ועקומת האינסולין?',
        options: [
          { id: 'a', text: 'שיא הגלוקוז נמוך יותר והלבלב כמעט אינו מפריש אינסולין.' },
          { id: 'b', text: 'שיא הגלוקוז גבוה וממושך יותר, והלבלב מפריש שיא אינסולין גבוה בהרבה כפיצוי.' },
          { id: 'c', text: 'רמת הגלוקגון מזנקת לשיא מיד עם הארוחה.' },
        ],
        correctId: 'b',
        explanation:
          'כאשר הרגישות לאינסולין יורדת, פינוי הגלוקוז מהדם מאט ולכן רמת הגלוקוז עולה גבוה יותר, מה שמגרה את תאי β להפריש יותר אינסולין כדי להחזיר את האיזון.',
      },
      {
        id: 'endo_q2',
        prompt:
          'העלה את טמפרטורת הסביבה ל-38°C ופעילות גופנית ל-70%. אילו מנגנונים מפעיל ההיפותלמוס לשמירה על טמפרטורת הליבה?',
        options: [
          { id: 'a', text: 'כיווץ כלי דם בעור וצמרמורת שרירים.' },
          { id: 'b', text: 'הרחבת כלי דם עוריים (Vasodilation) והגברת הפרשת זיעה לפינוי חום באידוי.' },
          { id: 'c', text: 'עצירת זרימת הדם לעור כדי למנוע כניסת חום.' },
        ],
        correctId: 'b',
        explanation:
          'כדי לפנות עומס חום פנימי וסביבתי, ההיפותלמוס מרחיב את כלי הדם העוריים ומגביר הזעה (אידוי מים מהעור מסלק ~580 קלוריות לכל גרם זיעה).',
      },
    ],
  },
  {
    id: 'hematology',
    organSystemId: 'lymphatic',
    deepArticleId: 'bone_marrow',
    deepArticleLabel: 'מח העצם, הדם והחיסון',
    titleHe: 'המטולוגיה, חיסון והמוסטזיס תקין',
    subtitleHe: 'הובלת חמצן, צמיגות דם, ניטור חיסוני ואיזון מיקרו-תיקון אנדותל',
    accent: '#4ade80',
    icon: Microscope,
    equations: [
      { label: 'קיבולת חמצן (CaO₂)', expr: 'CaO₂ ≈ 1.34 × Hb × SaO₂', norm: '~19–20 mL O₂ / 100 mL דם' },
      { label: 'יחס המטוקריט-המוגלובין', expr: 'Hb ≈ Hct / 3', norm: 'Hct 38%–50% | Hb 12.5–17 g/dL' },
      { label: 'איזון אנדותל והמוסטזיס', expr: 'NO + Prostacyclin ↔ טסיות + פיברין ↔ פלסמין', norm: 'זרימה חלקה ותיקון מקומי מבוקר' },
    ],
    textbook: {
      basic:
        'הדם הוא רקמה נוזלית חיה המורכבת מפלזמה, כדוריות אדומות הנושאות חמצן, תאי דם לבנים הסורקים את הגוף להגנה חיסונית, וטסיות דם. דופן כלי הדם (האנדותל) מפרישה חומרים המונעים הידבקות מיותרת, אך בעת צורך מיקרוסקופי מקומי הטסיות והפיברין יוצרים תיקון זמני המומס בהמשך ע"י אנזים פלסמין.',
      student:
        'כדוריות הדם האדומות (מיוצרות במח העצם בהשראת הורמון EPO מהכליה) קובעות את קיבולת החמצן, אך עליית המטוקריט מעל ~48% מעלה בחדות את צמיגות הדם ומאטה זרימה מיקרו-וסקולרית! תאי הדם הלבנים מתגלגלים על האנדותל (Rolling & Chemotaxis) לניטור מתמיד. המוסטזיס ביולוגי תקין מאוזן בדיוק בין 4 שלבים: כיווץ מקומי, פקק טסיות ראשוני, רשת פיברין שניונית ופיברינוליזה פיזיולוגית ע"י פלסמין וחלבונים נוגדי-קרישה טבעיים (Protein C/S ואנטיתרומבין).',
      academic:
        'המטופויזיס מווסת ע"י מסלול HIF-1α בתאי האינטרסטיציום הכלייתיים המשרים שעתוק EPO. ריאולוגיית הדם הלא-ניוטונית מציגה עלייה אקספוננציאלית בצמיגות (η) עם Hct גבוה, ולכן קיים "המטוקריט אופטימלי" להספקת חמצן מיקרו-וסקולרית (~42%–45%). שלמות האנדותל משמרת סביבה אנטי-תרומבוטית באמצעות eNOS (ייצור NO), תרומבומודולין (מפעיל Protein C) והפאראן-סולפט (משפעל Antithrombin III) לעומת מערכת t-PA/Plasmin.',
    },
    poeQuestions: [
      {
        id: 'hema_q1',
        prompt:
          'העלה את ההמטוקריט (Hct) מ-43% ל-55%. מה קורה לקיבולת החמצן לעומת צמיגות הדם ומהירות הזרימה בנימים?',
        options: [
          { id: 'a', text: 'קיבולת החמצן ליחידת נפח עולה, אך הצמיגות קופצת בחדות ומהירות הזרימה במיקרו-כלי הדם יורדת.' },
          { id: 'b', text: 'צמיגות הדם יורדת והדם זורם מהר בהרבה.' },
          { id: 'c', text: 'להמטוקריט אין כל קשר לצמיגות הדם.' },
        ],
        correctId: 'a',
        explanation:
          'ריבוי כדוריות אדומות (Hct גבוה מאוד) מעלה אקספוננציאלית את הצמיגות ההידרודינמית (חוק פואזיי), מה שמכביד על הלב ומאט את הזרימה המיקרו-וסקולרית.',
      },
      {
        id: 'hema_q2',
        prompt:
          'מה תפקיד חלבוני הבקרה הטבעיים (Protein C/S, Antithrombin ופלסמין) בהמוסטזיס הפיזיולוגי התקין?',
        options: [
          { id: 'a', text: 'הם מפעילים קרישה נרחבת בכל הגוף.' },
          { id: 'b', text: 'הם תוחמים את תיקון האנדותל לנקודה המקומית בלבד וממיסים בהדרגה את הפיברין עם השלמת ההחלמה.' },
          { id: 'c', text: 'הם אחראים על הובלת חמצן במקום המוגלובין.' },
        ],
        correctId: 'b',
        explanation:
          'האנדותל הבריא, Protein C/S, Antithrombin ומערכת הפיברינוליזה (פלסמין) מבטיחים שההמוסטזיס יישאר מקומי ומבוקר ולא יחסום כלי דם תקינים.',
      },
    ],
  },
];

// =========================================================================
// Pure Physiological Math Helpers
// =========================================================================
function computeCardioMetrics(edv, map, contractility, hr) {
  const preloadRatio = Math.max(0.2, (edv - 38) / (120 - 38));
  const starlingFactor =
    (1.52 * Math.pow(preloadRatio, 1.15)) /
    (0.52 + Math.pow(preloadRatio, 1.15));
  const afterloadFactor = Math.max(
    0.58,
    Math.min(1.22, 1 - (map - 93) * 0.0042)
  );
  const rawSv =
    72 * starlingFactor * Math.pow(contractility, 0.72) * afterloadFactor;
  const sv = Math.max(20, Math.min(Math.round(edv - 20), Math.round(rawSv)));
  const esv = Math.max(18, Math.round(edv - sv));
  const ef = Math.round((sv / Math.max(1, edv)) * 100);
  const co = Number(((sv * hr) / 1000).toFixed(2));
  const svr = Math.round(((Math.max(25, map - 5)) / Math.max(1.2, co)) * 80);
  const sbp = Math.round(map + sv * 0.38);
  const dbp = Math.max(35, Math.round(map - sv * 0.19));
  return { sv, esv, ef, co, svr, sbp, dbp };
}

function computeHillSat(po2, p50) {
  const n = 2.7;
  const pN = Math.pow(Math.max(0.1, po2), n);
  const p50N = Math.pow(Math.max(5, p50), n);
  return (100 * pN) / (pN + p50N);
}

function computeRespMetrics(tv, rr, ph, paco2, tempC, bpg) {
  const deadSpace = 150;
  const ve = Number(((tv * rr) / 1000).toFixed(2));
  const va = Number(((Math.max(0, tv - deadSpace) * rr) / 1000).toFixed(2));
  const logShift =
    -0.48 * (ph - 7.4) +
    0.024 * (tempC - 37.0) +
    0.0013 * (paco2 - 40) +
    0.14 * (bpg - 1.0);
  const p50 = Number((26.8 * Math.pow(10, logShift)).toFixed(1));
  const saO2 = Number(computeHillSat(100, p50).toFixed(1));
  const svO2 = Number(computeHillSat(40, p50).toFixed(1));
  const o2Unload = Number(Math.max(0, saO2 - svO2).toFixed(1));
  const shiftLabel =
    p50 > 28.2
      ? 'הסטה ימינה (פריקת O₂ מוגברת — אפקט בוהר)'
      : p50 < 25.4
        ? 'הסטה שמאלה (זיקה מוגברת של Hb ל-O₂)'
        : 'עקומה תקינה במנוחה (P50 ≈ 26.8 mmHg)';
  return { ve, va, p50, saO2, svO2, o2Unload, shiftLabel };
}

function computeGfrForMap(map, affTone, effTone) {
  let basePgc;
  if (map < 80) {
    basePgc = 55 - (80 - map) * 0.65;
  } else if (map <= 160) {
    basePgc = 55 + (map - 95) * 0.04;
  } else {
    basePgc = 57.6 + (map - 160) * 0.45;
  }
  const affDelta = -14 * (affTone - 1.0);
  const effDelta =
    11 * (effTone - 1.0) - 5 * Math.pow(Math.max(0, effTone - 1.35), 2);
  const pGc = Math.max(20, Math.min(82, basePgc + affDelta + effDelta));
  const pBs = 15;
  const piGc = 30;
  const nfp = Math.max(0, Number((pGc - pBs - piGc).toFixed(1)));
  const gfr = Math.max(0, Math.round(nfp * 12.5));
  return { pGc: Number(pGc.toFixed(1)), pBs, piGc, nfp, gfr };
}

function computeRenalMetrics(map, affTone, effTone, adh, aldo, hco3, paco2) {
  const filt = computeGfrForMap(map, affTone, effTone);
  const urineOsm = Math.round(60 + (adh / 100) * 1120);
  const waterReabsPct = Math.min(
    0.996,
    0.982 + (adh / 100) * 0.011 + (aldo / 100) * 0.0035
  );
  const urineMlHr = Math.max(
    6,
    Math.round(filt.gfr * 60 * (1 - waterReabsPct))
  );
  const ratio = hco3 / Math.max(0.2, 0.03 * paco2);
  const bloodPh = Number((6.1 + Math.log10(ratio)).toFixed(2));

  let bufferStatus = 'איזון חומצה-בסיס פיזיולוגי תקין (7.35–7.45)';
  let bufferColor = '#2dd4bf';
  if (bloodPh < 7.35) {
    bufferColor = '#f59e0b';
    bufferStatus =
      paco2 > 45
        ? 'חמצת נשימתית פיזיולוגית (עליית PaCO₂)'
        : 'חמצת מטבולית פיזיולוגית (ירידת HCO₃⁻)';
  } else if (bloodPh > 7.45) {
    bufferColor = '#38bdf8';
    bufferStatus =
      paco2 < 35
        ? 'בססת נשימתית פיזיולוגית (ירידת PaCO₂)'
        : 'בססת מטבולית פיזיולוגית (עליית HCO₃⁻)';
  }
  return {
    ...filt,
    urineOsm,
    urineMlHr,
    bloodPh,
    bufferRatio: Number(ratio.toFixed(1)),
    bufferStatus,
    bufferColor,
  };
}

function computeNeuroMetrics(stimMv, kOut, myelinated) {
  const vRest = Math.round(-70 + 52 * Math.log10(kOut / 4.0));
  const threshold = -55;
  const peakPotential = vRest + stimMv;
  const fires = peakPotential >= threshold;
  const conductionMs = myelinated ? 115 : 1.5;
  const eK = Math.round(61.5 * Math.log10(kOut / 140));
  return {
    vRest,
    threshold,
    peakPotential: fires ? 35 : peakPotential,
    fires,
    conductionMs,
    eK,
  };
}

function evaluateEndocrineAtMinute(min, carbs, activityPct, sens) {
  const tHr = min / 60;
  // Smooth post-prandial absorption curve peaking around 45–60 min
  const absorb =
    carbs > 0 ? carbs * (tHr / 0.85) * Math.exp(1 - tHr / 0.85) : 0;
  const clearance = (0.55 + sens * 0.65) * (1 + (activityPct / 100) * 0.55);
  const glucoseBase = 88 - (activityPct / 100) * 10 * Math.min(1, tHr / 1.5);
  const glucoseRise = (absorb * 0.95) / Math.max(0.45, clearance);
  const glucose = Math.max(
    64,
    Math.min(260, glucoseBase + glucoseRise - Math.max(0, tHr - 2.4) * 3.5)
  );
  // Beta-cell Insulin response (compensates higher when sensitivity is lower)
  const insulinDemand = Math.max(0, glucose - 78) / Math.max(0.32, sens);
  const insulin = Math.max(
    4,
    Math.min(145, 7 + insulinDemand * 0.92 * (1 - (activityPct / 100) * 0.25))
  );
  // Alpha-cell Glucagon inverse response
  const glucagon = Math.max(
    28,
    Math.min(
      140,
      74 -
        Math.max(0, glucose - 90) * 0.52 +
        (activityPct / 100) * 28 +
        (carbs < 20 ? 16 : 0)
    )
  );
  return { glucose, insulin, glucagon };
}

function computeThermoMetrics(ambientC, activityPct) {
  const heatLoad = (ambientC - 22) * 0.75 + (activityPct / 100) * 14;
  const coreTemp = Number(
    Math.max(36.3, Math.min(37.7, 36.8 + heatLoad * 0.022)).toFixed(2)
  );
  const vasodilationPct = Math.round(
    Math.max(5, Math.min(100, 35 + heatLoad * 3.2))
  );
  const sweatMlHr = Math.round(
    Math.max(0, Math.min(1200, Math.max(0, heatLoad - 2) * 44))
  );
  const shiveringPct = Math.round(
    Math.max(0, Math.min(100, Math.max(0, -heatLoad - 4) * 6.5))
  );
  const modeHe =
    sweatMlHr > 180
      ? 'פינוי חום פעיל: הרחבת כלי דם עוריים והזעה'
      : shiveringPct > 15
        ? 'שימור וייצור חום: כיווץ עורקיקי עור ורעידת שרירים'
        : 'אזור נוחות תרמו-ניטרלי (הומאוסטזיס)';
  return { coreTemp, vasodilationPct, sweatMlHr, shiveringPct, modeHe };
}

function computeHemaMetrics(hct, epoDrive, plateletAct, antiCoag) {
  const hb = Number((hct / 3).toFixed(1));
  const cao2 = Number((1.34 * hb * 0.98 + 0.3).toFixed(1));
  const relViscosity = Number(
    (1.6 + Math.pow((hct - 22) / 22, 2.2) * 2.4).toFixed(2)
  );
  const rbcOutputPct = Math.round(epoDrive * 100);
  const flowEfficiency = Math.round(
    Math.min(100, (cao2 / relViscosity) * 16.5)
  );
  const hemostasisRatio = Number((plateletAct / Math.max(0.4, antiCoag)).toFixed(2));
  const balanceLabel =
    hemostasisRatio > 1.35
      ? 'נטייה מוגברת לפעילות טסיות ופיברין'
      : hemostasisRatio < 0.72
        ? 'דומיננטיות אנדותליאלית (NO / Protein C / פלסמין)'
        : 'איזון המוסטטי-אנדותליאלי פיזיולוגי מיטבי';
  return {
    hb,
    cao2,
    relViscosity,
    rbcOutputPct,
    flowEfficiency,
    hemostasisRatio,
    balanceLabel,
  };
}

// =========================================================================
// Helper: Hi-DPI Canvas setup
// =========================================================================
function prepCanvas(canvas, logicalW, logicalH) {
  const dpr = typeof window !== 'undefined' ? Math.min(2, window.devicePixelRatio || 1) : 1;
  const targetW = Math.round(logicalW * dpr);
  const targetH = Math.round(logicalH * dpr);
  if (canvas.width !== targetW || canvas.height !== targetH) {
    canvas.width = targetW;
    canvas.height = targetH;
  }
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return ctx;
}

// =========================================================================
// Reusable Slider & Metric Subcomponents
// =========================================================================
function LabSlider({ label, value, min, max, step = 1, unit = '', onChange, accent = '#38bdf8' }) {
  return (
    <label
      className="v4-phys-slider"
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: '5px',
        padding: '9px 11px',
        borderRadius: '11px',
        background: 'rgba(15, 23, 42, 0.72)',
        border: '1px solid rgba(148, 163, 184, 0.14)',
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '8px',
          fontSize: '0.82rem',
        }}
      >
        <span style={{ color: '#cbd5e1', fontWeight: 600 }}>{label}</span>
        <span
          style={{
            color: accent,
            fontWeight: 800,
            fontVariantNumeric: 'tabular-nums',
            direction: 'ltr',
          }}
        >
          {value} {unit}
        </span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        style={{
          width: '100%',
          accentColor: accent,
          cursor: 'pointer',
        }}
      />
    </label>
  );
}

function MetricTile({ label, value, unit = '', accent = '#38bdf8', sub = '' }) {
  return (
    <div
      className="v4-phys-metric"
      style={{
        padding: '10px 12px',
        borderRadius: '12px',
        background: '#111b2e',
        border: '1px solid rgba(148, 163, 184, 0.16)',
        display: 'flex',
        flexDirection: 'column',
        gap: '3px',
      }}
    >
      <span style={{ fontSize: '0.75rem', color: '#94a3b8', fontWeight: 600 }}>
        {label}
      </span>
      <div
        style={{
          display: 'flex',
          alignItems: 'baseline',
          gap: '5px',
          direction: 'ltr',
          justifyContent: 'flex-end',
        }}
      >
        <span
          style={{
            fontSize: '1.22rem',
            fontWeight: 800,
            color: accent,
            fontVariantNumeric: 'tabular-nums',
          }}
        >
          {value}
        </span>
        {unit && (
          <span style={{ fontSize: '0.75rem', color: '#94a3b8' }}>{unit}</span>
        )}
      </div>
      {sub && (
        <span style={{ fontSize: '0.72rem', color: '#cbd5e1' }}>{sub}</span>
      )}
    </div>
  );
}

export default function PurePhysiologyTab({
  readingDepth = 'student',
  onChangeReadingDepth,
  onOpenDeepArticle,
  initialLabId = null,
  initialLabSeq = 0,
}) {
  const [activeLabId, setActiveLabId] = useState(initialLabId || 'cardio');
  const [localDepth, setLocalDepth] = useState(readingDepth);
  const [isPlaying, setIsPlaying] = useState(true);

  useEffect(() => {
    setLocalDepth(readingDepth);
  }, [readingDepth]);

  useEffect(() => {
    if (initialLabId && LAB_CATALOG.some((l) => l.id === initialLabId)) {
      setActiveLabId(initialLabId);
    }
  }, [initialLabId, initialLabSeq]);

  const effectiveDepth = onChangeReadingDepth ? readingDepth : localDepth;
  const handleDepthChange = (nextDepth) => {
    setLocalDepth(nextDepth);
    onChangeReadingDepth?.(nextDepth);
  };

  // Lab 1: Cardio state
  const [edv, setEdv] = useState(120);
  const [cardioMap, setCardioMap] = useState(93);
  const [contractility, setContractility] = useState(1.0);
  const [hr, setHr] = useState(72);

  // Lab 2: Respiratory state
  const [tv, setTv] = useState(500);
  const [rr, setRr] = useState(14);
  const [respPh, setRespPh] = useState(7.4);
  const [respPaco2, setRespPaco2] = useState(40);
  const [respTemp, setRespTemp] = useState(37.0);
  const [bpg, setBpg] = useState(1.0);

  // Lab 3: Renal & Acid-Base state
  const [renalMap, setRenalMap] = useState(95);
  const [affTone, setAffTone] = useState(1.0);
  const [effTone, setEffTone] = useState(1.0);
  const [adh, setAdh] = useState(50);
  const [aldo, setAldo] = useState(40);
  const [hco3, setHco3] = useState(24);
  const [renalPaco2, setRenalPaco2] = useState(40);

  // Lab 4: Neurophysiology state
  const [stimMv, setStimMv] = useState(22);
  const [kOut, setKOut] = useState(4.0);
  const [myelinated, setMyelinated] = useState(true);
  const [neuroTrigger, setNeuroTrigger] = useState(1);

  // Lab 5: Endocrine & Thermoregulation state
  const [carbGrams, setCarbGrams] = useState(60);
  const [activityPct, setActivityPct] = useState(25);
  const [insulinSens, setInsulinSens] = useState(1.0);
  const [ambientC, setAmbientC] = useState(23);

  // Lab 6: Hematology & Normal Hemostasis state
  const [hct, setHct] = useState(43);
  const [epoDrive, setEpoDrive] = useState(1.0);
  const [plateletAct, setPlateletAct] = useState(1.0);
  const [antiCoag, setAntiCoag] = useState(1.0);
  const [hemostasisStage, setHemostasisStage] = useState(0); // 0=steady flow, 1=vasoconstriction, 2=primary plug, 3=fibrin mesh, 4=plasmin fibrinolysis

  // POE Quiz answers per question id: { [qId]: { selectedId, isCorrect } }
  const [poeAnswers, setPoeAnswers] = useState({});
  const [recordedLabs, setRecordedLabs] = useState({});

  // Canvas refs
  const wiggersRef = useRef(null);
  const starlingRef = useRef(null);
  const spiroRef = useRef(null);
  const bohrRef = useRef(null);
  const renalRef = useRef(null);
  const acidBaseRef = useRef(null);
  const neuroRef = useRef(null);
  const endoRef = useRef(null);
  const hemaRef = useRef(null);

  const activeLab = useMemo(
    () => PHYSIOLOGY_LABS.find((l) => l.id === activeLabId) || PHYSIOLOGY_LABS[0],
    [activeLabId]
  );

  // Derived physiological models
  const cardio = useMemo(
    () => computeCardioMetrics(edv, cardioMap, contractility, hr),
    [edv, cardioMap, contractility, hr]
  );
  const resp = useMemo(
    () => computeRespMetrics(tv, rr, respPh, respPaco2, respTemp, bpg),
    [tv, rr, respPh, respPaco2, respTemp, bpg]
  );
  const renal = useMemo(
    () => computeRenalMetrics(renalMap, affTone, effTone, adh, aldo, hco3, renalPaco2),
    [renalMap, affTone, effTone, adh, aldo, hco3, renalPaco2]
  );
  const neuro = useMemo(
    () => computeNeuroMetrics(stimMv, kOut, myelinated),
    [stimMv, kOut, myelinated]
  );
  const thermo = useMemo(
    () => computeThermoMetrics(ambientC, activityPct),
    [ambientC, activityPct]
  );
  const endoPeak = useMemo(() => {
    let maxG = 0;
    let maxI = 0;
    let minGlucagon = 999;
    for (let m = 0; m <= 360; m += 10) {
      const pt = evaluateEndocrineAtMinute(m, carbGrams, activityPct, insulinSens);
      if (pt.glucose > maxG) maxG = pt.glucose;
      if (pt.insulin > maxI) maxI = pt.insulin;
      if (pt.glucagon < minGlucagon) minGlucagon = pt.glucagon;
    }
    const at2h = evaluateEndocrineAtMinute(120, carbGrams, activityPct, insulinSens);
    return {
      peakGlucose: Math.round(maxG),
      glucose2h: Math.round(at2h.glucose),
      peakInsulin: Math.round(maxI),
      minGlucagon: Math.round(minGlucagon),
    };
  }, [carbGrams, activityPct, insulinSens]);
  const hema = useMemo(
    () => computeHemaMetrics(hct, epoDrive, plateletAct, antiCoag),
    [hct, epoDrive, plateletAct, antiCoag]
  );

  // Reset active lab parameters
  const resetActiveLab = () => {
    if (activeLabId === 'cardio') {
      setEdv(120);
      setCardioMap(93);
      setContractility(1.0);
      setHr(72);
    } else if (activeLabId === 'respiratory') {
      setTv(500);
      setRr(14);
      setRespPh(7.4);
      setRespPaco2(40);
      setRespTemp(37.0);
      setBpg(1.0);
    } else if (activeLabId === 'renal') {
      setRenalMap(95);
      setAffTone(1.0);
      setEffTone(1.0);
      setAdh(50);
      setAldo(40);
      setHco3(24);
      setRenalPaco2(40);
    } else if (activeLabId === 'neuro') {
      setStimMv(22);
      setKOut(4.0);
      setMyelinated(true);
      setNeuroTrigger((n) => n + 1);
    } else if (activeLabId === 'endocrine') {
      setCarbGrams(60);
      setActivityPct(25);
      setInsulinSens(1.0);
      setAmbientC(23);
    } else if (activeLabId === 'hematology') {
      setHct(43);
      setEpoDrive(1.0);
      setPlateletAct(1.0);
      setAntiCoag(1.0);
      setHemostasisStage(0);
    }
  };

  // Handle POE answer + record in LearningStore
  const handlePoeSelect = (lab, question, optionId) => {
    if (poeAnswers[question.id]) return;
    const isCorrect = optionId === question.correctId;
    const nextAnswers = {
      ...poeAnswers,
      [question.id]: { selectedId: optionId, isCorrect },
    };
    setPoeAnswers(nextAnswers);
    recordSystemQuizAnswer(lab.organSystemId, isCorrect);

    const allAnswered = lab.poeQuestions.every((q) => Boolean(nextAnswers[q.id]));
    if (allAnswered && !recordedLabs[lab.id]) {
      const correctCount = lab.poeQuestions.filter(
        (q) => nextAnswers[q.id]?.isCorrect
      ).length;
      const score = Math.round((correctCount / lab.poeQuestions.length) * 100);
      recordSessionAttempt({
        type: 'physiology_lab',
        systemId: lab.organSystemId,
        scenarioId: `pure_phys_${lab.id}`,
        title: `מעבדת פיזיולוגיה: ${lab.titleHe}`,
        score,
        maxScore: 100,
        passThreshold: 75,
      });
      setRecordedLabs((prev) => ({ ...prev, [lab.id]: true }));
    }
  };

  // =========================================================================
  // CANVAS 1: Wiggers Diagram & Frank-Starling Curve
  // =========================================================================
  useEffect(() => {
    if (activeLabId !== 'cardio') return;
    let rafId = 0;
    let phase = 0;
    let lastTs = performance.now();

    const drawFrame = (now) => {
      const dt = Math.min(0.05, (now - lastTs) / 1000);
      lastTs = now;
      if (isPlaying) {
        phase = (phase + dt * (hr / 60)) % 1;
      }

      // 1A: Wiggers Diagram
      const wCanvas = wiggersRef.current;
      if (wCanvas) {
        const W = 540;
        const H = 265;
        const ctx = prepCanvas(wCanvas, W, H);
        ctx.fillStyle = '#09101f';
        ctx.fillRect(0, 0, W, H);

        const padL = 42;
        const padR = 44;
        const padT = 22;
        const plotW = W - padL - padR;
        const pressH = 148;
        const ecgTop = padT + pressH + 18;
        const ecgH = 44;

        // Grid
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.12)';
        ctx.lineWidth = 1;
        for (let p = 0; p <= 160; p += 40) {
          const y = padT + pressH - (p / 165) * pressH;
          ctx.beginPath();
          ctx.moveTo(padL, y);
          ctx.lineTo(padL + plotW, y);
          ctx.stroke();
          ctx.fillStyle = '#94a3b8';
          ctx.font = '10px monospace';
          ctx.textAlign = 'right';
          ctx.fillText(String(p), padL - 5, y + 3);
        }

        // Right axis volume labels (40..180 mL)
        ctx.textAlign = 'left';
        [40, 100, 160].forEach((v) => {
          const y = padT + pressH - ((v - 20) / 170) * pressH;
          ctx.fillStyle = '#2dd4bf';
          ctx.fillText(`${v}mL`, padL + plotW + 5, y + 3);
        });

        // Valve event vertical guides
        const events = [
          { p: 0.15, label: 'AV נסגר (S1)', color: '#fbbf24' },
          { p: 0.22, label: 'אאורטלי נפתח', color: '#fb923c' },
          { p: 0.43, label: 'אאורטלי נסגר (S2)', color: '#f87171' },
          { p: 0.52, label: 'AV נפתח', color: '#38bdf8' },
        ];
        events.forEach((ev) => {
          const x = padL + ev.p * plotW;
          ctx.save();
          ctx.setLineDash([3, 3]);
          ctx.strokeStyle = 'rgba(148, 163, 184, 0.28)';
          ctx.beginPath();
          ctx.moveTo(x, padT);
          ctx.lineTo(x, ecgTop + ecgH);
          ctx.stroke();
          ctx.restore();
          ctx.fillStyle = ev.color;
          ctx.font = 'bold 9px sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(ev.label, x, 13);
        });

        const sbp = Math.min(162, cardio.sbp);
        const dbp = Math.max(40, cardio.dbp);

        const sampleLV = (u) => {
          if (u < 0.15) return 7 + 5 * Math.sin((u / 0.15) * Math.PI);
          if (u < 0.22) return 10 + ((u - 0.15) / 0.07) * (dbp - 10);
          if (u < 0.43) {
            const t = (u - 0.22) / 0.21;
            return dbp + (sbp + 4 - dbp) * Math.sin(t * Math.PI);
          }
          if (u < 0.52) {
            const t = (u - 0.43) / 0.09;
            return dbp * (1 - t) + 5 * t;
          }
          return 5 + ((u - 0.52) / 0.48) * 5;
        };

        const sampleAorta = (u) => {
          if (u >= 0.22 && u < 0.43) {
            const t = (u - 0.22) / 0.21;
            return dbp + (sbp - dbp) * Math.sin(t * Math.PI);
          }
          if (u >= 0.43 && u < 0.49) {
            const t = (u - 0.43) / 0.06;
            return dbp + 10 * Math.sin(t * Math.PI); // dicrotic notch
          }
          const tAfter = u >= 0.49 ? (u - 0.49) / 0.73 : (u + 0.51) / 0.73;
          return dbp + 14 * (1 - Math.min(1, tAfter));
        };

        const sampleLA = (u) => {
          let v = 7;
          if (u > 0.05 && u < 0.15) v += 5 * Math.sin(((u - 0.05) / 0.1) * Math.PI); // a-wave
          if (u > 0.15 && u < 0.23) v += 3 * Math.sin(((u - 0.15) / 0.08) * Math.PI); // c-wave
          if (u > 0.36 && u < 0.54) v += 6 * Math.sin(((u - 0.36) / 0.18) * Math.PI); // v-wave
          return v;
        };

        const sampleVol = (u) => {
          if (u < 0.15) return edv - 10 + 10 * (u / 0.15); // atrial kick
          if (u < 0.22) return edv; // isovolumetric contraction
          if (u < 0.43) {
            const t = (u - 0.22) / 0.21;
            return edv - cardio.sv * Math.pow(Math.sin(t * Math.PI * 0.5), 1.3);
          }
          if (u < 0.52) return cardio.esv; // isovolumetric relaxation
          const t = (u - 0.52) / 0.48;
          return cardio.esv + (edv - 10 - cardio.esv) * (1 - Math.exp(-3.4 * t));
        };

        const sampleEcg = (u) => {
          if (u > 0.02 && u < 0.1) return 0.18 * Math.sin(((u - 0.02) / 0.08) * Math.PI);
          if (u > 0.13 && u < 0.15) return -0.15;
          if (u >= 0.15 && u < 0.18) return 1.0 * Math.sin(((u - 0.15) / 0.03) * Math.PI);
          if (u >= 0.18 && u < 0.2) return -0.25 * Math.sin(((u - 0.18) / 0.02) * Math.PI);
          if (u > 0.31 && u < 0.44) return 0.28 * Math.sin(((u - 0.31) / 0.13) * Math.PI);
          return 0;
        };

        const plotCurve = (fn, color, width, yMap) => {
          ctx.strokeStyle = color;
          ctx.lineWidth = width;
          ctx.beginPath();
          for (let i = 0; i <= 140; i++) {
            const u = i / 140;
            const x = padL + u * plotW;
            const y = yMap(fn(u));
            if (i === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          }
          ctx.stroke();
        };

        const mapPressY = (p) => padT + pressH - (p / 165) * pressH;
        const mapVolY = (v) => padT + pressH - ((v - 20) / 170) * pressH;
        const mapEcgY = (v) => ecgTop + ecgH * 0.7 - v * (ecgH * 0.62);

        plotCurve(sampleVol, '#2dd4bf', 2.2, mapVolY);
        plotCurve(sampleLA, '#38bdf8', 1.7, mapPressY);
        plotCurve(sampleLV, '#fb923c', 2.2, mapPressY);
        plotCurve(sampleAorta, '#f87171', 2.4, mapPressY);
        plotCurve(sampleEcg, '#4ade80', 1.8, mapEcgY);

        // Animated sweep cursor
        const cursorX = padL + phase * plotW;
        ctx.strokeStyle = 'rgba(250, 204, 21, 0.85)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(cursorX, padT);
        ctx.lineTo(cursorX, ecgTop + ecgH);
        ctx.stroke();

        // Moving dots
        [
          { y: mapPressY(sampleAorta(phase)), color: '#f87171' },
          { y: mapPressY(sampleLV(phase)), color: '#fb923c' },
          { y: mapVolY(sampleVol(phase)), color: '#2dd4bf' },
          { y: mapEcgY(sampleEcg(phase)), color: '#4ade80' },
        ].forEach((dot) => {
          ctx.fillStyle = dot.color;
          ctx.beginPath();
          ctx.arc(cursorX, dot.y, 4, 0, Math.PI * 2);
          ctx.fill();
        });

        // Legend bar at bottom
        ctx.font = '10px sans-serif';
        ctx.textAlign = 'left';
        const legend = [
          { t: 'אאורטה (mmHg)', c: '#f87171', x: 10 },
          { t: 'חדר שמאל', c: '#fb923c', x: 112 },
          { t: 'עלייה שמאל', c: '#38bdf8', x: 190 },
          { t: 'נפח LV (mL)', c: '#2dd4bf', x: 274 },
          { t: 'ECG Lead II', c: '#4ade80', x: 368 },
        ];
        legend.forEach((item) => {
          ctx.fillStyle = item.c;
          ctx.fillRect(item.x, H - 14, 10, 4);
          ctx.fillStyle = '#cbd5e1';
          ctx.fillText(item.t, item.x + 14, H - 9);
        });
      }

      // 1B: Frank-Starling Curve
      const sCanvas = starlingRef.current;
      if (sCanvas) {
        const W = 400;
        const H = 265;
        const ctx = prepCanvas(sCanvas, W, H);
        ctx.fillStyle = '#09101f';
        ctx.fillRect(0, 0, W, H);

        const padL = 44;
        const padR = 20;
        const padT = 24;
        const padB = 38;
        const pW = W - padL - padR;
        const pH = H - padT - padB;

        const mapX = (v) => padL + ((v - 60) / 120) * pW;
        const mapY = (sv) => padT + pH - ((sv - 15) / 135) * pH;

        // Grid
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
        ctx.lineWidth = 1;
        [30, 60, 90, 120, 140].forEach((sv) => {
          const y = mapY(sv);
          ctx.beginPath();
          ctx.moveTo(padL, y);
          ctx.lineTo(padL + pW, y);
          ctx.stroke();
          ctx.fillStyle = '#94a3b8';
          ctx.font = '10px monospace';
          ctx.textAlign = 'right';
          ctx.fillText(String(sv), padL - 6, y + 3);
        });
        [70, 100, 130, 160].forEach((v) => {
          const x = mapX(v);
          ctx.beginPath();
          ctx.moveTo(x, padT);
          ctx.lineTo(x, padT + pH);
          ctx.stroke();
          ctx.fillStyle = '#94a3b8';
          ctx.font = '10px monospace';
          ctx.textAlign = 'center';
          ctx.fillText(`${v}`, x, padT + pH + 14);
        });

        // Axis labels
        ctx.fillStyle = '#cbd5e1';
        ctx.font = 'bold 11px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('EDV — עומס קדם (mL)', padL + pW / 2, H - 7);
        ctx.save();
        ctx.translate(13, padT + pH / 2);
        ctx.rotate(-Math.PI / 2);
        ctx.fillText('SV (mL)', 0, 0);
        ctx.restore();

        // Baseline curve (contractility 1.0, MAP 93)
        ctx.save();
        ctx.setLineDash([5, 4]);
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.55)';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        for (let v = 65; v <= 175; v += 3) {
          const m = computeCardioMetrics(v, 93, 1.0, hr);
          const x = mapX(v);
          const y = mapY(m.sv);
          if (v === 65) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
        ctx.restore();

        // Active curve
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 2.8;
        ctx.beginPath();
        for (let v = 65; v <= 175; v += 3) {
          const m = computeCardioMetrics(v, cardioMap, contractility, hr);
          const x = mapX(v);
          const y = mapY(m.sv);
          if (v === 65) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();

        // Live operating point
        const ptX = mapX(edv);
        const ptY = mapY(cardio.sv);
        ctx.save();
        ctx.setLineDash([3, 3]);
        ctx.strokeStyle = 'rgba(45, 212, 191, 0.55)';
        ctx.beginPath();
        ctx.moveTo(ptX, padT + pH);
        ctx.lineTo(ptX, ptY);
        ctx.lineTo(padL, ptY);
        ctx.stroke();
        ctx.restore();

        const pulseR = 6 + Math.sin(phase * Math.PI * 2) * 2;
        ctx.fillStyle = 'rgba(45, 212, 191, 0.25)';
        ctx.beginPath();
        ctx.arc(ptX, ptY, pulseR + 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#2dd4bf';
        ctx.beginPath();
        ctx.arc(ptX, ptY, 5.5, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#f8fafc';
        ctx.font = 'bold 11px monospace';
        ctx.textAlign = ptX > W * 0.65 ? 'right' : 'left';
        ctx.fillText(
          `(${edv}mL, ${cardio.sv}mL)`,
          ptX + (ptX > W * 0.65 ? -10 : 10),
          Math.max(padT + 14, ptY - 10)
        );
      }

      rafId = requestAnimationFrame(drawFrame);
    };

    rafId = requestAnimationFrame(drawFrame);
    return () => cancelAnimationFrame(rafId);
  }, [activeLabId, isPlaying, edv, cardioMap, contractility, hr, cardio]);

  // =========================================================================
  // CANVAS 2: Spirometry & O2-Hemoglobin Dissociation Curve (Bohr Effect)
  // =========================================================================
  useEffect(() => {
    if (activeLabId !== 'respiratory') return;
    let rafId = 0;
    let elapsed = 0;
    let lastTs = performance.now();

    const drawFrame = (now) => {
      const dt = Math.min(0.05, (now - lastTs) / 1000);
      lastTs = now;
      if (isPlaying) elapsed += dt;

      // 2A: Spirometry
      const spCanvas = spiroRef.current;
      if (spCanvas) {
        const W = 470;
        const H = 250;
        const ctx = prepCanvas(spCanvas, W, H);
        ctx.fillStyle = '#09101f';
        ctx.fillRect(0, 0, W, H);

        const padL = 44;
        const padR = 96;
        const padT = 18;
        const padB = 28;
        const pW = W - padL - padR;
        const pH = H - padT - padB;
        const mapY = (ml) => padT + pH - (ml / 6000) * pH;

        const rv = 1200;
        const frc = 2300;
        const tlc = 5800;

        // Volume bands
        ctx.fillStyle = 'rgba(100, 116, 139, 0.16)';
        ctx.fillRect(padL, mapY(rv), pW, mapY(0) - mapY(rv));
        ctx.fillStyle = 'rgba(56, 189, 248, 0.08)';
        ctx.fillRect(padL, mapY(frc), pW, mapY(rv) - mapY(frc));
        ctx.fillStyle = 'rgba(45, 212, 191, 0.14)';
        ctx.fillRect(padL, mapY(frc + tv), pW, mapY(frc) - mapY(frc + tv));

        // Y-axis grid
        [0, 1200, 2300, 4000, 5800].forEach((v) => {
          const y = mapY(v);
          ctx.strokeStyle = 'rgba(148, 163, 184, 0.16)';
          ctx.beginPath();
          ctx.moveTo(padL, y);
          ctx.lineTo(padL + pW, y);
          ctx.stroke();
          ctx.fillStyle = '#94a3b8';
          ctx.font = '10px monospace';
          ctx.textAlign = 'right';
          ctx.fillText(`${(v / 1000).toFixed(1)}L`, padL - 5, y + 3);
        });

        // Right-side compartment labels
        const labels = [
          { text: `IRV (${Math.max(0, tlc - frc - tv)}mL)`, y: (mapY(tlc) + mapY(frc + tv)) / 2, c: '#7dd3fc' },
          { text: `TV (${tv}mL)`, y: (mapY(frc + tv) + mapY(frc)) / 2, c: '#2dd4bf' },
          { text: `ERV (1100mL)`, y: (mapY(frc) + mapY(rv)) / 2, c: '#93c5fd' },
          { text: `RV (1200mL)`, y: (mapY(rv) + mapY(0)) / 2, c: '#94a3b8' },
        ];
        ctx.font = 'bold 10px sans-serif';
        ctx.textAlign = 'left';
        labels.forEach((lb) => {
          ctx.fillStyle = lb.c;
          ctx.fillText(lb.text, padL + pW + 7, lb.y + 3);
        });

        // Scrolling tidal wave + VC reference maneuver silhouette
        const freqHz = rr / 60;
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        for (let i = 0; i <= 180; i++) {
          const frac = i / 180;
          const x = padL + frac * pW;
          const tSample = elapsed - (1 - frac) * 14;
          const breath = 0.5 - 0.5 * Math.cos(tSample * Math.PI * 2 * freqHz);
          const vol = frc + breath * tv;
          const y = mapY(vol);
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();

        ctx.fillStyle = '#cbd5e1';
        ctx.font = 'bold 10.5px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(
          `VC = ${tlc - rv} mL  •  TLC = ${tlc} mL  •  נשימות/דקה: ${rr}`,
          padL + pW / 2,
          H - 8
        );
      }

      // 2B: O2-Hb Dissociation Curve & Bohr Effect
      const bCanvas = bohrRef.current;
      if (bCanvas) {
        const W = 470;
        const H = 250;
        const ctx = prepCanvas(bCanvas, W, H);
        ctx.fillStyle = '#09101f';
        ctx.fillRect(0, 0, W, H);

        const padL = 42;
        const padR = 20;
        const padT = 22;
        const padB = 34;
        const pW = W - padL - padR;
        const pH = H - padT - padB;
        const mapX = (po2) => padL + (po2 / 110) * pW;
        const mapY = (so2) => padT + pH - (so2 / 100) * pH;

        // Grid
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
        [0, 25, 50, 75, 100].forEach((s) => {
          const y = mapY(s);
          ctx.beginPath();
          ctx.moveTo(padL, y);
          ctx.lineTo(padL + pW, y);
          ctx.stroke();
          ctx.fillStyle = '#94a3b8';
          ctx.font = '10px monospace';
          ctx.textAlign = 'right';
          ctx.fillText(`${s}%`, padL - 5, y + 3);
        });
        [0, 20, 40, 60, 80, 100].forEach((p) => {
          const x = mapX(p);
          ctx.beginPath();
          ctx.moveTo(x, padT);
          ctx.lineTo(x, padT + pH);
          ctx.stroke();
          ctx.fillStyle = '#94a3b8';
          ctx.font = '10px monospace';
          ctx.textAlign = 'center';
          ctx.fillText(String(p), x, padT + pH + 14);
        });

        // Tissue unloading window (40..100 mmHg)
        ctx.fillStyle = 'rgba(45, 212, 191, 0.08)';
        ctx.fillRect(mapX(40), padT, mapX(100) - mapX(40), pH);

        // Baseline curve (P50 = 26.8)
        ctx.save();
        ctx.setLineDash([5, 4]);
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.6)';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        for (let p = 0; p <= 110; p += 1.5) {
          const x = mapX(p);
          const y = mapY(computeHillSat(p, 26.8));
          if (p === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
        ctx.restore();

        // Live shifted curve
        const shiftColor =
          resp.p50 > 28.2 ? '#f59e0b' : resp.p50 < 25.4 ? '#38bdf8' : '#2dd4bf';
        ctx.strokeStyle = shiftColor;
        ctx.lineWidth = 3;
        ctx.beginPath();
        for (let p = 0; p <= 110; p += 1.5) {
          const x = mapX(p);
          const y = mapY(computeHillSat(p, resp.p50));
          if (p === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();

        // P50 marker
        const p50X = mapX(Math.min(105, resp.p50));
        const p50Y = mapY(50);
        ctx.save();
        ctx.setLineDash([3, 3]);
        ctx.strokeStyle = 'rgba(250, 204, 21, 0.65)';
        ctx.beginPath();
        ctx.moveTo(padL, p50Y);
        ctx.lineTo(p50X, p50Y);
        ctx.lineTo(p50X, padT + pH);
        ctx.stroke();
        ctx.restore();

        // Arterial (100) and Venous (40) points
        [
          { po2: 100, so2: resp.saO2, label: `PaO₂=100 (${resp.saO2}%)`, c: '#f87171' },
          { po2: 40, so2: resp.svO2, label: `PvO₂=40 (${resp.svO2}%)`, c: '#38bdf8' },
          { po2: resp.p50, so2: 50, label: `P50=${resp.p50}`, c: '#facc15' },
        ].forEach((pt) => {
          const x = mapX(Math.min(108, pt.po2));
          const y = mapY(pt.so2);
          ctx.fillStyle = pt.c;
          ctx.beginPath();
          ctx.arc(x, y, 4.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.font = 'bold 9.5px monospace';
          ctx.textAlign = pt.po2 > 75 ? 'right' : 'left';
          ctx.fillText(pt.label, x + (pt.po2 > 75 ? -7 : 7), y - 6);
        });

        ctx.fillStyle = '#cbd5e1';
        ctx.font = 'bold 10.5px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('PO₂ — לחץ חלקי של חמצן (mmHg)', padL + pW / 2, H - 6);
      }

      rafId = requestAnimationFrame(drawFrame);
    };

    rafId = requestAnimationFrame(drawFrame);
    return () => cancelAnimationFrame(rafId);
  }, [activeLabId, isPlaying, tv, rr, resp]);

  // =========================================================================
  // CANVAS 3: Renal Autoregulation & Henderson-Hasselbalch Gauge
  // =========================================================================
  useEffect(() => {
    if (activeLabId !== 'renal') return;

    // 3A: Autoregulation Curve & Starling Filtration Bars
    const rCanvas = renalRef.current;
    if (rCanvas) {
      const W = 470;
      const H = 250;
      const ctx = prepCanvas(rCanvas, W, H);
      ctx.fillStyle = '#09101f';
      ctx.fillRect(0, 0, W, H);

      const padL = 44;
      const padR = 16;
      const padT = 22;
      const plotH = 135;
      const pW = W - padL - padR;

      const mapX = (m) => padL + ((m - 55) / 125) * pW;
      const mapY = (g) => padT + plotH - (Math.min(200, g) / 200) * plotH;

      // Autoregulation plateau zone (80..160 mmHg)
      ctx.fillStyle = 'rgba(45, 212, 191, 0.1)';
      ctx.fillRect(mapX(80), padT, mapX(160) - mapX(80), plotH);
      ctx.fillStyle = '#2dd4bf';
      ctx.font = 'bold 9.5px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('טווח אוטו-רגולציה (80–160 mmHg)', (mapX(80) + mapX(160)) / 2, padT + 12);

      // Grid
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
      [0, 60, 125, 180].forEach((g) => {
        const y = mapY(g);
        ctx.beginPath();
        ctx.moveTo(padL, y);
        ctx.lineTo(padL + pW, y);
        ctx.stroke();
        ctx.fillStyle = '#94a3b8';
        ctx.font = '10px monospace';
        ctx.textAlign = 'right';
        ctx.fillText(String(g), padL - 5, y + 3);
      });
      [60, 80, 100, 120, 140, 160].forEach((m) => {
        const x = mapX(m);
        ctx.fillStyle = '#94a3b8';
        ctx.font = '10px monospace';
        ctx.textAlign = 'center';
        ctx.fillText(String(m), x, padT + plotH + 13);
      });

      // GFR curve
      ctx.strokeStyle = '#2dd4bf';
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      for (let m = 58; m <= 175; m += 2) {
        const pt = computeGfrForMap(m, affTone, effTone);
        const x = mapX(m);
        const y = mapY(pt.gfr);
        if (m === 58) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();

      // Current point
      const cx = mapX(renalMap);
      const cy = mapY(renal.gfr);
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.arc(cx, cy, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#f8fafc';
      ctx.font = 'bold 10px monospace';
      ctx.textAlign = cx > W * 0.7 ? 'right' : 'left';
      ctx.fillText(`GFR ${renal.gfr}`, cx + (cx > W * 0.7 ? -9 : 9), Math.max(padT + 24, cy - 6));

      // Bottom Starling forces horizontal comparison bars
      const barTop = padT + plotH + 28;
      const barW = pW - 90;
      const drawBar = (y, label, val, maxVal, color) => {
        ctx.fillStyle = '#cbd5e1';
        ctx.font = '10px sans-serif';
        ctx.textAlign = 'right';
        ctx.fillText(label, padL + 84, y + 9);
        ctx.fillStyle = 'rgba(30, 41, 59, 0.9)';
        ctx.fillRect(padL + 90, y, barW, 11);
        ctx.fillStyle = color;
        ctx.fillRect(padL + 90, y, Math.max(2, (val / maxVal) * barW), 11);
        ctx.fillStyle = '#f8fafc';
        ctx.font = 'bold 9.5px monospace';
        ctx.textAlign = 'left';
        ctx.fillText(`${val} mmHg`, padL + 96 + Math.min(barW - 50, (val / maxVal) * barW), y + 9);
      };
      drawBar(barTop, 'P_GC (מסנן)', renal.pGc, 85, '#38bdf8');
      drawBar(barTop + 18, 'P_BS + π_GC', 45, 85, '#f87171');
      drawBar(barTop + 36, 'NFP (נטו)', renal.nfp, 35, '#2dd4bf');
    }

    // 3B: Acid-Base pH Gauge
    const aCanvas = acidBaseRef.current;
    if (aCanvas) {
      const W = 470;
      const H = 250;
      const ctx = prepCanvas(aCanvas, W, H);
      ctx.fillStyle = '#09101f';
      ctx.fillRect(0, 0, W, H);

      const cx = W / 2;
      const cy = 152;
      const R = 104;

      // Colored pH arc segments (7.00 .. 7.80)
      const segments = [
        { from: 7.0, to: 7.35, color: '#f59e0b' },
        { from: 7.35, to: 7.45, color: '#2dd4bf' },
        { from: 7.45, to: 7.8, color: '#38bdf8' },
      ];
      const phToAngle = (phVal) => {
        const clamped = Math.max(7.0, Math.min(7.8, phVal));
        return Math.PI + ((clamped - 7.0) / 0.8) * Math.PI;
      };

      segments.forEach((seg) => {
        ctx.beginPath();
        ctx.arc(cx, cy, R, phToAngle(seg.from), phToAngle(seg.to));
        ctx.strokeStyle = seg.color;
        ctx.lineWidth = 18;
        ctx.stroke();
      });

      // Tick marks
      [7.0, 7.2, 7.35, 7.45, 7.6, 7.8].forEach((tPh) => {
        const a = phToAngle(tPh);
        const lx = cx + Math.cos(a) * (R + 22);
        const ly = cy + Math.sin(a) * (R + 22);
        ctx.fillStyle = tPh === 7.35 || tPh === 7.45 ? '#2dd4bf' : '#94a3b8';
        ctx.font = 'bold 10px monospace';
        ctx.textAlign = 'center';
        ctx.fillText(tPh.toFixed(2), lx, ly + 3);
      });

      // Needle
      const nAngle = phToAngle(renal.bloodPh);
      ctx.strokeStyle = '#f8fafc';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(nAngle) * (R - 14), cy + Math.sin(nAngle) * (R - 14));
      ctx.stroke();
      ctx.fillStyle = renal.bufferColor;
      ctx.beginPath();
      ctx.arc(cx, cy, 7, 0, Math.PI * 2);
      ctx.fill();

      // Digital pH readout
      ctx.fillStyle = renal.bufferColor;
      ctx.font = 'bold 26px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`pH ${renal.bloodPh.toFixed(2)}`, cx, cy + 38);

      ctx.fillStyle = '#e2e8f0';
      ctx.font = 'bold 12px sans-serif';
      ctx.fillText(renal.bufferStatus, cx, cy + 60);

      ctx.fillStyle = '#94a3b8';
      ctx.font = '11px monospace';
      ctx.fillText(
        `[HCO₃⁻] / (0.03 × PaCO₂) = ${renal.bufferRatio} : 1   (נורמה: 20 : 1)`,
        cx,
        cy + 82
      );
    }
  }, [activeLabId, renalMap, affTone, effTone, renal]);

  // =========================================================================
  // CANVAS 4: Action Potential Oscilloscope & Saltatory Conduction
  // =========================================================================
  useEffect(() => {
    if (activeLabId !== 'neuro') return;
    let rafId = 0;
    let sweep = 0;
    let lastTs = performance.now();

    const sampleVm = (tMs) => {
      const vR = neuro.vRest;
      if (tMs < 0.7) return vR;
      if (!neuro.fires) {
        // Sub-threshold graded potential (exponential rise & decay)
        const dt = tMs - 0.7;
        return vR + stimMv * (dt / 0.45) * Math.exp(1 - dt / 0.45);
      }
      if (tMs < 1.05) {
        const f = (tMs - 0.7) / 0.35;
        return vR + (neuro.threshold - vR) * f;
      }
      if (tMs < 1.65) {
        const f = (tMs - 1.05) / 0.6;
        return neuro.threshold + (35 - neuro.threshold) * Math.sin(f * Math.PI * 0.5);
      }
      if (tMs < 2.65) {
        const f = (tMs - 1.65) / 1.0;
        return 35 - (35 - -85) * Math.pow(f, 1.15);
      }
      if (tMs < 4.8) {
        const f = (tMs - 2.65) / 2.15;
        return -85 + (vR - -85) * (1 - Math.exp(-3.1 * f));
      }
      return vR;
    };

    const sampleGNa = (tMs) => {
      if (!neuro.fires || tMs < 1.0 || tMs > 2.2) return 0.02;
      const u = (tMs - 1.0) / 1.2;
      return 0.02 + 0.96 * Math.sin(Math.pow(u, 0.7) * Math.PI);
    };

    const sampleGK = (tMs) => {
      if (!neuro.fires || tMs < 1.35 || tMs > 4.2) return 0.06;
      const u = (tMs - 1.35) / 2.85;
      return 0.06 + 0.78 * Math.sin(Math.pow(u, 0.85) * Math.PI);
    };

    const drawFrame = (now) => {
      const dt = Math.min(0.05, (now - lastTs) / 1000);
      lastTs = now;
      if (isPlaying) {
        sweep = (sweep + dt * 0.42) % 1;
      }

      const canvas = neuroRef.current;
      if (canvas) {
        const W = 820;
        const H = 280;
        const ctx = prepCanvas(canvas, W, H);
        ctx.fillStyle = '#09101f';
        ctx.fillRect(0, 0, W, H);

        const padL = 52;
        const padR = 54;
        const padT = 22;
        const plotW = W - padL - padR;
        const plotH = 175;
        const mapX = (ms) => padL + (ms / 6.0) * plotW;
        const mapY = (mv) => padT + plotH - ((mv + 95) / 145) * plotH;
        const mapG = (g) => padT + plotH - g * (plotH * 0.65);

        // Voltage grid
        [-90, -70, -55, 0, 35].forEach((mv) => {
          const y = mapY(mv);
          ctx.save();
          if (mv === -55) {
            ctx.setLineDash([5, 4]);
            ctx.strokeStyle = 'rgba(248, 113, 113, 0.65)';
          } else {
            ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
          }
          ctx.beginPath();
          ctx.moveTo(padL, y);
          ctx.lineTo(padL + plotW, y);
          ctx.stroke();
          ctx.restore();
          ctx.fillStyle = mv === -55 ? '#f87171' : '#94a3b8';
          ctx.font = '10px monospace';
          ctx.textAlign = 'right';
          ctx.fillText(`${mv}mV`, padL - 6, y + 3);
        });

        // Labels for Threshold and Phases
        ctx.fillStyle = '#f87171';
        ctx.font = 'bold 10px sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText('סף (-55 mV)', padL + 6, mapY(-55) - 5);

        const currentMs = sweep * 6.0;

        // Conductance gNa & gK
        const drawConductance = (fn, color) => {
          ctx.strokeStyle = color;
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          for (let ms = 0; ms <= currentMs; ms += 0.04) {
            const x = mapX(ms);
            const y = mapG(fn(ms));
            if (ms === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          }
          ctx.stroke();
        };
        drawConductance(sampleGNa, 'rgba(56, 189, 248, 0.85)');
        drawConductance(sampleGK, 'rgba(192, 132, 252, 0.85)');

        // Main Vm trace
        ctx.strokeStyle = neuro.fires ? '#facc15' : '#fb923c';
        ctx.lineWidth = 3;
        ctx.beginPath();
        for (let ms = 0; ms <= currentMs; ms += 0.03) {
          const x = mapX(ms);
          const y = mapY(sampleVm(ms));
          if (ms === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();

        // Glowing leading dot
        const headX = mapX(currentMs);
        const headY = mapY(sampleVm(currentMs));
        ctx.fillStyle = neuro.fires ? '#facc15' : '#fb923c';
        ctx.beginPath();
        ctx.arc(headX, headY, 5, 0, Math.PI * 2);
        ctx.fill();

        // Phase annotations
        ctx.font = 'bold 10.5px sans-serif';
        ctx.textAlign = 'center';
        if (neuro.fires) {
          ctx.fillStyle = '#38bdf8';
          ctx.fillText('דפולריזציה (כניסת Na⁺)', mapX(1.5), padT + 14);
          ctx.fillStyle = '#c084fc';
          ctx.fillText('רפולריזציה (יציאת K⁺)', mapX(2.7), padT + 14);
          ctx.fillStyle = '#94a3b8';
          ctx.fillText('היפרפולריזציה (-85 mV)', mapX(3.8), mapY(-85) + 14);
        } else {
          ctx.fillStyle = '#fb923c';
          ctx.fillText(
            'גירוי תת-ספי — לא נחצה קו ה-55mV− (חוק "הכול או לא כלום"!)',
            padL + plotW / 2,
            padT + 24
          );
        }

        // Bottom Axon Conduction Strip
        const axonY = H - 36;
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(padL, axonY - 7, plotW, 14);

        if (myelinated) {
          // Draw myelin sheaths with Nodes of Ranvier gaps
          const segmentsCount = 7;
          const segW = plotW / segmentsCount;
          for (let i = 0; i < segmentsCount; i++) {
            ctx.fillStyle = 'rgba(56, 189, 248, 0.35)';
            ctx.strokeStyle = 'rgba(56, 189, 248, 0.7)';
            ctx.lineWidth = 1.2;
            ctx.fillRect(padL + i * segW + 6, axonY - 12, segW - 12, 24);
            ctx.strokeRect(padL + i * segW + 6, axonY - 12, segW - 12, 24);
          }
          // Saltatory pulse jumping node-to-node
          if (neuro.fires) {
            const nodeIdx = Math.floor(sweep * segmentsCount) % segmentsCount;
            const nx = padL + nodeIdx * segW;
            ctx.fillStyle = '#facc15';
            ctx.beginPath();
            ctx.arc(nx, axonY, 8, 0, Math.PI * 2);
            ctx.fill();
          }
        } else {
          // Slow continuous conduction
          if (neuro.fires) {
            const slowX = padL + ((sweep * 0.32) % 1) * plotW;
            ctx.fillStyle = '#fb923c';
            ctx.beginPath();
            ctx.arc(slowX, axonY, 7, 0, Math.PI * 2);
            ctx.fill();
          }
        }

        ctx.fillStyle = '#cbd5e1';
        ctx.font = 'bold 10.5px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(
          myelinated
            ? 'הולכה קופצנית (Saltatory) דרך מפרקי רנוויה — 115 m/s'
            : 'הולכה רציפה באקסון חסר מיאלין — 1.5 m/s',
          padL + plotW / 2,
          H - 6
        );
      }

      rafId = requestAnimationFrame(drawFrame);
    };

    rafId = requestAnimationFrame(drawFrame);
    return () => cancelAnimationFrame(rafId);
  }, [activeLabId, isPlaying, stimMv, kOut, myelinated, neuro, neuroTrigger]);

  // =========================================================================
  // CANVAS 5: 6-Hour Glucose - Insulin - Glucagon Feedback
  // =========================================================================
  useEffect(() => {
    if (activeLabId !== 'endocrine') return;
    let rafId = 0;
    let tCursor = 0;
    let lastTs = performance.now();

    const drawFrame = (now) => {
      const dt = Math.min(0.05, (now - lastTs) / 1000);
      lastTs = now;
      if (isPlaying) {
        tCursor = (tCursor + dt * 42) % 360;
      }

      const canvas = endoRef.current;
      if (canvas) {
        const W = 540;
        const H = 260;
        const ctx = prepCanvas(canvas, W, H);
        ctx.fillStyle = '#09101f';
        ctx.fillRect(0, 0, W, H);

        const padL = 44;
        const padR = 20;
        const padT = 22;
        const padB = 38;
        const pW = W - padL - padR;
        const pH = H - padT - padB;

        const mapX = (min) => padL + (min / 360) * pW;
        const mapG = (mg) => padT + pH - ((mg - 40) / 220) * pH;
        const mapHorm = (val) => padT + pH - (val / 150) * pH;

        // Normal glucose band (70..140 mg/dL)
        ctx.fillStyle = 'rgba(45, 212, 191, 0.09)';
        ctx.fillRect(padL, mapG(140), pW, mapG(70) - mapG(140));

        // Grid
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
        [70, 100, 140, 200, 240].forEach((g) => {
          const y = mapG(g);
          ctx.beginPath();
          ctx.moveTo(padL, y);
          ctx.lineTo(padL + pW, y);
          ctx.stroke();
          ctx.fillStyle = '#94a3b8';
          ctx.font = '10px monospace';
          ctx.textAlign = 'right';
          ctx.fillText(String(g), padL - 5, y + 3);
        });
        [0, 60, 120, 180, 240, 300, 360].forEach((min) => {
          const x = mapX(min);
          ctx.fillStyle = '#94a3b8';
          ctx.font = '10px monospace';
          ctx.textAlign = 'center';
          ctx.fillText(`${min / 60}h`, x, padT + pH + 14);
        });

        // Curves
        const plotSeries = (key, mapper, color, width) => {
          ctx.strokeStyle = color;
          ctx.lineWidth = width;
          ctx.beginPath();
          for (let m = 0; m <= 360; m += 4) {
            const pt = evaluateEndocrineAtMinute(m, carbGrams, activityPct, insulinSens);
            const x = mapX(m);
            const y = mapper(pt[key]);
            if (m === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          }
          ctx.stroke();
        };

        plotSeries('glucagon', mapHorm, '#fb7185', 2.0);
        plotSeries('insulin', mapHorm, '#38bdf8', 2.4);
        plotSeries('glucose', mapG, '#f59e0b', 2.8);

        // Moving time cursor
        const curX = mapX(tCursor);
        const curPt = evaluateEndocrineAtMinute(tCursor, carbGrams, activityPct, insulinSens);
        ctx.strokeStyle = 'rgba(226, 232, 240, 0.45)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(curX, padT);
        ctx.lineTo(curX, padT + pH);
        ctx.stroke();

        [
          { y: mapG(curPt.glucose), c: '#f59e0b' },
          { y: mapHorm(curPt.insulin), c: '#38bdf8' },
          { y: mapHorm(curPt.glucagon), c: '#fb7185' },
        ].forEach((d) => {
          ctx.fillStyle = d.c;
          ctx.beginPath();
          ctx.arc(curX, d.y, 4.5, 0, Math.PI * 2);
          ctx.fill();
        });

        // Live header readout
        ctx.fillStyle = '#e2e8f0';
        ctx.font = 'bold 10.5px monospace';
        ctx.textAlign = 'left';
        ctx.fillText(
          `t=${(tCursor / 60).toFixed(1)}h | Glucose ${Math.round(curPt.glucose)} mg/dL | Insulin ${Math.round(curPt.insulin)} | Glucagon ${Math.round(curPt.glucagon)}`,
          padL,
          13
        );

        // Legend
        const leg = [
          { t: 'גלוקוז (mg/dL)', c: '#f59e0b', x: 50 },
          { t: 'אינסולין (תאי β)', c: '#38bdf8', x: 185 },
          { t: 'גלוקגון (תאי α)', c: '#fb7185', x: 325 },
        ];
        ctx.font = '10px sans-serif';
        leg.forEach((l) => {
          ctx.fillStyle = l.c;
          ctx.fillRect(l.x, H - 14, 10, 4);
          ctx.fillStyle = '#cbd5e1';
          ctx.fillText(l.t, l.x + 14, H - 9);
        });
      }

      rafId = requestAnimationFrame(drawFrame);
    };

    rafId = requestAnimationFrame(drawFrame);
    return () => cancelAnimationFrame(rafId);
  }, [activeLabId, isPlaying, carbGrams, activityPct, insulinSens]);

  // =========================================================================
  // CANVAS 6: Microvascular Flow, NO, Immune Rolling & Normal Endothelial Repair
  // =========================================================================
  useEffect(() => {
    if (activeLabId !== 'hematology') return;
    let rafId = 0;
    let t = 0;
    let lastTs = performance.now();

    // Deterministic particles
    const rbcs = Array.from({ length: 48 }, (_, i) => ({
      x: (i / 48) * 600,
      lane: ((i * 37) % 100) / 100,
      speedMul: 0.78 + ((i * 19) % 45) / 100,
      rot: (i * 1.3) % Math.PI,
    }));
    const wbcs = Array.from({ length: 5 }, (_, i) => ({
      x: (i / 5) * 600,
      top: i % 2 === 0,
    }));

    const drawFrame = (now) => {
      const dt = Math.min(0.05, (now - lastTs) / 1000);
      lastTs = now;
      const flowSpeed = Math.max(25, 115 / Math.max(1.2, hema.relViscosity));
      if (isPlaying) t += dt;

      const canvas = hemaRef.current;
      if (canvas) {
        const W = 600;
        const H = 250;
        const ctx = prepCanvas(canvas, W, H);
        ctx.fillStyle = '#09101f';
        ctx.fillRect(0, 0, W, H);

        // Vessel constriction during Stage 1 (local physiological vasoconstriction)
        const pinch = hemostasisStage === 1 ? 16 : hemostasisStage === 2 ? 8 : 0;
        const topWall = 44 + pinch;
        const botWall = H - 44 - pinch;
        const lumenH = botWall - topWall;

        // Lumen gradient
        const grad = ctx.createLinearGradient(0, topWall, 0, botWall);
        grad.addColorStop(0, 'rgba(127, 29, 29, 0.55)');
        grad.addColorStop(0.5, 'rgba(185, 28, 28, 0.32)');
        grad.addColorStop(1, 'rgba(127, 29, 29, 0.55)');
        ctx.fillStyle = grad;
        ctx.fillRect(0, topWall, W, lumenH);

        // Endothelial cell lining (top and bottom)
        const cellW = 46;
        for (let x = 0; x < W; x += cellW) {
          ctx.fillStyle = 'rgba(244, 114, 182, 0.25)';
          ctx.strokeStyle = 'rgba(244, 114, 182, 0.6)';
          ctx.lineWidth = 1.2;
          ctx.fillRect(x + 1, topWall - 14, cellW - 2, 14);
          ctx.strokeRect(x + 1, topWall - 14, cellW - 2, 14);
          ctx.fillRect(x + 1, botWall, cellW - 2, 14);
          ctx.strokeRect(x + 1, botWall, cellW - 2, 14);

          // Endothelial NO (Nitric Oxide) subtle glow molecules
          const noAlpha = Math.min(0.9, 0.28 * antiCoag);
          ctx.fillStyle = `rgba(56, 189, 248, ${noAlpha})`;
          const drift = ((t * 22 + x) % 14);
          ctx.beginPath();
          ctx.arc(x + cellW / 2, topWall + 4 + drift * 0.4, 2.2, 0, Math.PI * 2);
          ctx.arc(x + cellW / 2, botWall - 4 - drift * 0.4, 2.2, 0, Math.PI * 2);
          ctx.fill();
        }

        // Visible RBC count scales with hematocrit (30..55% -> 20..48 cells)
        const activeRbcCount = Math.round(((hct - 20) / 35) * 44);
        for (let i = 0; i < Math.min(rbcs.length, activeRbcCount); i++) {
          const r = rbcs[i];
          const px = (r.x + t * flowSpeed * r.speedMul) % (W + 30) - 15;
          const py = topWall + 14 + r.lane * Math.max(20, lumenH - 28);
          ctx.save();
          ctx.translate(px, py);
          ctx.rotate(r.rot + t * 0.6);
          ctx.fillStyle = '#ef4444';
          ctx.beginPath();
          ctx.ellipse(0, 0, 10, 5.5, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = 'rgba(254, 202, 202, 0.38)';
          ctx.beginPath();
          ctx.ellipse(0, 0, 4.5, 2.2, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }

        // Rolling immune WBCs along endothelium
        wbcs.forEach((w) => {
          const px = (w.x + t * flowSpeed * 0.28) % (W + 30) - 15;
          const py = w.top ? topWall + 10 : botWall - 10;
          ctx.fillStyle = 'rgba(226, 232, 240, 0.85)';
          ctx.strokeStyle = '#4ade80';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.arc(px, py, 8.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          // Multi-lobed nucleus
          ctx.fillStyle = '#6366f1';
          ctx.beginPath();
          ctx.arc(px - 2.5, py - 1, 2.6, 0, Math.PI * 2);
          ctx.arc(px + 2.5, py + 1.5, 2.4, 0, Math.PI * 2);
          ctx.fill();
        });

        // Microscopic endothelial repair cycle visualization (stages 2, 3, 4)
        const siteX = W * 0.5;
        if (hemostasisStage >= 2) {
          const platCount = Math.round(8 * plateletAct);
          for (let i = 0; i < platCount; i++) {
            const ox = (i - platCount / 2) * 8.5;
            const oy = Math.sin(i * 1.9) * 6;
            const fade = hemostasisStage === 4 ? 0.38 : 0.95;
            ctx.fillStyle = `rgba(250, 204, 21, ${fade})`;
            ctx.beginPath();
            ctx.arc(siteX + ox, botWall - 6 - Math.abs(oy), 4.2, 0, Math.PI * 2);
            ctx.fill();
          }
        }
        if (hemostasisStage >= 3) {
          // Secondary fibrin cross-linked mesh (dissolving in stage 4 by plasmin)
          const meshAlpha = hemostasisStage === 4 ? 0.32 : 0.9;
          ctx.strokeStyle = `rgba(254, 243, 199, ${meshAlpha})`;
          ctx.lineWidth = 1.6;
          for (let i = -3; i <= 3; i++) {
            ctx.beginPath();
            ctx.moveTo(siteX + i * 11, botWall);
            ctx.lineTo(siteX + i * 7 + 12, botWall - 22);
            ctx.stroke();
            ctx.beginPath();
            ctx.moveTo(siteX + i * 11, botWall - 18);
            ctx.lineTo(siteX + i * 8 - 10, botWall);
            ctx.stroke();
          }
        }
        if (hemostasisStage === 4) {
          // Plasmin enzymatic remodeling sparkles
          ctx.fillStyle = '#2dd4bf';
          for (let i = 0; i < 6; i++) {
            const px = siteX - 30 + i * 12;
            const py = botWall - 14 - Math.abs(Math.sin(t * 4 + i)) * 14;
            ctx.beginPath();
            ctx.arc(px, py, 3.2, 0, Math.PI * 2);
            ctx.fill();
          }
        }

        // Caption strip
        const stageCaptions = [
          'מצב יציב: אנדותל מפריש NO + פרוסטציקלין לשמירה על זרימה למינרית חלקה',
          'שלב 1 — כיווץ מיקרו-וסקולרי מקומי להאטת זרימה נקודתית',
          'שלב 2 — היצמדות והפעלת טסיות דם ליצירת פקק ראשוני (Primary Hemostasis)',
          'שלב 3 — התפלמרות פיברין מבוקרת לייצוב תיקון האנדותל (Secondary Hemostasis)',
          'שלב 4 — פיברינוליזה פיזיולוגית ע״י פלסמין להשבת זרימה פתוחה ומלאה',
        ];
        ctx.fillStyle = '#e2e8f0';
        ctx.font = 'bold 11px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(stageCaptions[hemostasisStage] || stageCaptions[0], W / 2, 18);
        ctx.fillStyle = '#94a3b8';
        ctx.font = '10px sans-serif';
        ctx.fillText(
          'אדום: כדוריות אדומות (O₂) • לבן-ירוק: תאי דם לבנים (ניטור חיסוני) • תכלת: NO אנדותליאלי • צהוב: טסיות',
          W / 2,
          H - 10
        );
      }

      rafId = requestAnimationFrame(drawFrame);
    };

    rafId = requestAnimationFrame(drawFrame);
    return () => cancelAnimationFrame(rafId);
  }, [activeLabId, isPlaying, hct, plateletAct, antiCoag, hema.relViscosity, hemostasisStage]);

  return (
    <div
      className="v4-pure-phys-root"
      dir="rtl"
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: '16px',
        color: '#e2e8f0',
      }}
    >
      {/* Top Hero Header & Depth Switcher */}
      <header
        className="v4-pure-phys-header"
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '14px',
          flexWrap: 'wrap',
          padding: '16px 20px',
          borderRadius: '16px',
          background: 'linear-gradient(135deg, #111b2e 0%, #0b1220 100%)',
          border: '1px solid rgba(45, 212, 191, 0.25)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <div
            style={{
              width: '42px',
              height: '42px',
              borderRadius: '12px',
              background: 'rgba(45, 212, 191, 0.14)',
              border: '1px solid rgba(45, 212, 191, 0.35)',
              color: '#2dd4bf',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
            }}
          >
            <Activity size={22} />
          </div>
          <div>
            <h2 style={{ margin: 0, fontSize: '1.2rem', fontWeight: 800, color: '#f8fafc' }}>
              סטודיו הפיזיולוגיה של גוף האדם
            </h2>
            <p style={{ margin: '2px 0 0', fontSize: '0.84rem', color: '#94a3b8' }}>
              6 מעבדות מדעיות חיות לחקר תפקוד מערכות הגוף התקין, משוואות ובקרת הומאוסטזיס
            </p>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
          {/* Reading Depth Switcher */}
          <div
            className="v4-depth-switcher"
            role="group"
            aria-label="רמת עומק הסבר"
            style={{
              display: 'inline-flex',
              background: '#09101f',
              border: '1px solid rgba(148, 163, 184, 0.2)',
              borderRadius: '10px',
              padding: '3px',
              gap: '3px',
            }}
          >
            {DEPTH_LABELS.map((d) => {
              const active = effectiveDepth === d.id;
              return (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => handleDepthChange(d.id)}
                  style={{
                    border: 'none',
                    borderRadius: '7px',
                    padding: '6px 12px',
                    cursor: 'pointer',
                    fontFamily: 'inherit',
                    fontSize: '0.8rem',
                    fontWeight: active ? 700 : 500,
                    background: active ? 'rgba(56, 189, 248, 0.2)' : 'transparent',
                    color: active ? '#7dd3fc' : '#94a3b8',
                  }}
                >
                  {d.label}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => setIsPlaying((p) => !p)}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              padding: '7px 12px',
              borderRadius: '10px',
              border: '1px solid rgba(148, 163, 184, 0.22)',
              background: '#111b2e',
              color: '#e2e8f0',
              cursor: 'pointer',
              fontFamily: 'inherit',
              fontSize: '0.82rem',
              fontWeight: 600,
            }}
          >
            {isPlaying ? <Pause size={15} /> : <Play size={15} />}
            <span>{isPlaying ? 'השהה גרף' : 'המשך אנימציה'}</span>
          </button>

          <button
            type="button"
            onClick={resetActiveLab}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              padding: '7px 12px',
              borderRadius: '10px',
              border: '1px solid rgba(148, 163, 184, 0.22)',
              background: '#111b2e',
              color: '#e2e8f0',
              cursor: 'pointer',
              fontFamily: 'inherit',
              fontSize: '0.82rem',
              fontWeight: 600,
            }}
          >
            <RotateCcw size={15} />
            <span>אפס לנורמה</span>
          </button>
        </div>
      </header>

      {/* 6 Lab Switcher Tabs */}
      <nav
        className="v4-phys-tabs"
        role="tablist"
        aria-label="בחר מעבדת פיזיולוגיה"
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(165px, 1fr))',
          gap: '8px',
        }}
      >
        {PHYSIOLOGY_LABS.map((lab) => {
          const Icon = lab.icon;
          const active = lab.id === activeLabId;
          const solved = lab.poeQuestions.filter((q) => poeAnswers[q.id]?.isCorrect).length;
          return (
            <button
              key={lab.id}
              type="button"
              role="tab"
              aria-selected={active}
              className={`v4-phys-tab-btn ${active ? 'is-active' : ''}`}
              onClick={() => setActiveLabId(lab.id)}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '9px',
                padding: '11px 13px',
                borderRadius: '13px',
                textAlign: 'right',
                cursor: 'pointer',
                fontFamily: 'inherit',
                border: active
                  ? `1px solid ${lab.accent}`
                  : '1px solid rgba(148, 163, 184, 0.16)',
                background: active
                  ? 'linear-gradient(135deg, rgba(30, 41, 59, 0.95), rgba(17, 27, 46, 0.95))'
                  : 'rgba(17, 27, 46, 0.65)',
                color: active ? '#f8fafc' : '#cbd5e1',
                boxShadow: active ? `0 0 18px ${lab.accent}24` : 'none',
              }}
            >
              <Icon size={19} style={{ color: lab.accent, flexShrink: 0 }} />
              <div style={{ minWidth: 0, flex: 1 }}>
                <div
                  style={{
                    fontSize: '0.85rem',
                    fontWeight: active ? 800 : 600,
                    whiteSpace: 'nowrap',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                  }}
                >
                  {lab.titleHe}
                </div>
                <div style={{ fontSize: '0.7rem', color: '#94a3b8' }}>
                  בדיקת הבנה: {solved}/{lab.poeQuestions.length}
                </div>
              </div>
            </button>
          );
        })}
      </nav>

      {/* Active Lab Header Strip + Optional Deep Article Link */}
      <section
        className="v4-phys-lab-card"
        style={{
          background: '#0b1220',
          border: '1px solid rgba(148, 163, 184, 0.18)',
          borderRadius: '16px',
          padding: '18px 20px',
          display: 'flex',
          flexDirection: 'column',
          gap: '18px',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '12px',
            flexWrap: 'wrap',
            borderBottom: '1px solid rgba(148, 163, 184, 0.14)',
            paddingBottom: '12px',
          }}
        >
          <div>
            <h3
              style={{
                margin: 0,
                fontSize: '1.18rem',
                fontWeight: 800,
                color: activeLab.accent,
              }}
            >
              {activeLab.titleHe}
            </h3>
            <p style={{ margin: '3px 0 0', fontSize: '0.86rem', color: '#94a3b8' }}>
              {activeLab.subtitleHe}
            </p>
          </div>

          {onOpenDeepArticle && (
            <button
              type="button"
              className="v4-open-article-btn"
              onClick={() => onOpenDeepArticle(activeLab.deepArticleId)}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '7px',
                padding: '8px 14px',
                borderRadius: '10px',
                border: '1px solid rgba(56, 189, 248, 0.4)',
                background: 'rgba(56, 189, 248, 0.12)',
                color: '#7dd3fc',
                cursor: 'pointer',
                fontFamily: 'inherit',
                fontSize: '0.84rem',
                fontWeight: 700,
              }}
            >
              <BookOpen size={15} />
              <span>📖 פתח מאמר עומק: {activeLab.deepArticleLabel}</span>
            </button>
          )}
        </div>

        {/* ================= LAB 1: CARDIOVASCULAR ================= */}
        {activeLabId === 'cardio' && (
          <>
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))',
                gap: '10px',
              }}
            >
              <MetricTile label="נפח פעימה (SV)" value={cardio.sv} unit="mL" accent="#2dd4bf" />
              <MetricTile label="נפח סוף-סיסטולי (ESV)" value={cardio.esv} unit="mL" accent="#fb923c" />
              <MetricTile label="מקטע פליטה (EF)" value={`${cardio.ef}%`} accent="#38bdf8" />
              <MetricTile label="תפוקת לב (CO)" value={cardio.co} unit="L/min" accent="#f87171" />
              <MetricTile label="תנגודת היקפית (SVR)" value={cardio.svr} unit="dyn·s/cm⁵" accent="#facc15" />
            </div>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))',
                gap: '10px',
              }}
            >
              <LabSlider label="עומס קדם (Preload / EDV)" value={edv} min={70} max={170} unit="mL" accent="#2dd4bf" onChange={setEdv} />
              <LabSlider label="עומס אחר (Afterload / MAP)" value={cardioMap} min={60} max={150} unit="mmHg" accent="#f87171" onChange={setCardioMap} />
              <LabSlider label="התכווצותיות (Contractility)" value={contractility} min={0.5} max={1.8} step={0.05} unit="×" accent="#38bdf8" onChange={setContractility} />
              <LabSlider label="קצב לב (Heart Rate)" value={hr} min={45} max={160} unit="bpm" accent="#facc15" onChange={setHr} />
            </div>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))',
                gap: '14px',
              }}
            >
              <div style={{ background: '#09101f', border: '1px solid rgba(148,163,184,0.16)', borderRadius: '14px', padding: '12px' }}>
                <div style={{ fontSize: '0.84rem', fontWeight: 700, color: '#cbd5e1', marginBottom: '8px' }}>
                  דיאגרמת ויגרס (Wiggers Diagram) מסונכרנת בזמן אמת
                </div>
                <canvas ref={wiggersRef} style={{ width: '100%', height: 'auto', display: 'block', borderRadius: '8px' }} />
              </div>
              <div style={{ background: '#09101f', border: '1px solid rgba(148,163,184,0.16)', borderRadius: '14px', padding: '12px' }}>
                <div style={{ fontSize: '0.84rem', fontWeight: 700, color: '#cbd5e1', marginBottom: '8px' }}>
                  עקומת פרנק-סטרלינג (EDV מול SV + הסטת התכווצותיות)
                </div>
                <canvas ref={starlingRef} style={{ width: '100%', height: 'auto', display: 'block', borderRadius: '8px' }} />
              </div>
            </div>
          </>
        )}

        {/* ================= LAB 2: RESPIRATORY ================= */}
        {activeLabId === 'respiratory' && (
          <>
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(135px, 1fr))',
                gap: '10px',
              }}
            >
              <MetricTile label="אוורור דקתי (V_E)" value={resp.ve} unit="L/min" accent="#38bdf8" />
              <MetricTile label="אוורור נאדיתי (V_A)" value={resp.va} unit="L/min" accent="#2dd4bf" sub="נפח מת = 150 mL" />
              <MetricTile label="נקודת חצי רוויה (P50)" value={resp.p50} unit="mmHg" accent="#facc15" />
              <MetricTile label="SaO₂ (PO₂=100)" value={`${resp.saO2}%`} accent="#f87171" />
              <MetricTile label="פריקת O₂ לרקמות (ΔSO₂)" value={`${resp.o2Unload}%`} accent="#4ade80" sub={`PvO₂=40 → ${resp.svO2}%`} />
            </div>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(195px, 1fr))',
                gap: '10px',
              }}
            >
              <LabSlider label="נפח נשימה (Tidal Volume)" value={tv} min={300} max={900} step={10} unit="mL" accent="#2dd4bf" onChange={setTv} />
              <LabSlider label="קצב נשימה (RR)" value={rr} min={8} max={30} unit="/min" accent="#38bdf8" onChange={setRr} />
              <LabSlider label="חומציות דם (pH)" value={respPh} min={7.2} max={7.55} step={0.01} accent="#f59e0b" onChange={setRespPh} />
              <LabSlider label="PaCO₂" value={respPaco2} min={25} max={60} unit="mmHg" accent="#fb7185" onChange={setRespPaco2} />
              <LabSlider label="טמפרטורת רקמה" value={respTemp} min={35.5} max={40.0} step={0.1} unit="°C" accent="#fb923c" onChange={setRespTemp} />
              <LabSlider label="2,3-BPG תוך-כדוריתי" value={bpg} min={0.6} max={1.6} step={0.05} unit="×" accent="#c084fc" onChange={setBpg} />
            </div>

            <div style={{ fontSize: '0.84rem', color: '#fbbf24', fontWeight: 700, padding: '6px 12px', borderRadius: '10px', background: 'rgba(245,158,11,0.1)', border: '1px solid rgba(245,158,11,0.28)' }}>
              מצב עקומת ההמוגלובין: {resp.shiftLabel}
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '14px' }}>
              <div style={{ background: '#09101f', border: '1px solid rgba(148,163,184,0.16)', borderRadius: '14px', padding: '12px' }}>
                <div style={{ fontSize: '0.84rem', fontWeight: 700, color: '#cbd5e1', marginBottom: '8px' }}>
                  ספירומטריה חיה ונפחי ריאה (TV / IRV / ERV / RV / VC / TLC)
                </div>
                <canvas ref={spiroRef} style={{ width: '100%', height: 'auto', display: 'block', borderRadius: '8px' }} />
              </div>
              <div style={{ background: '#09101f', border: '1px solid rgba(148,163,184,0.16)', borderRadius: '14px', padding: '12px' }}>
                <div style={{ fontSize: '0.84rem', fontWeight: 700, color: '#cbd5e1', marginBottom: '8px' }}>
                  עקומת התפרקות O₂-המוגלובין ואפקט בוהר (קו מקווקו = בסיס)
                </div>
                <canvas ref={bohrRef} style={{ width: '100%', height: 'auto', display: 'block', borderRadius: '8px' }} />
              </div>
            </div>
          </>
        )}

        {/* ================= LAB 3: RENAL & ACID-BASE ================= */}
        {activeLabId === 'renal' && (
          <>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: '10px' }}>
              <MetricTile label="לחץ גלומרולרי (P_GC)" value={renal.pGc} unit="mmHg" accent="#38bdf8" />
              <MetricTile label="לחץ סינון נטו (NFP)" value={renal.nfp} unit="mmHg" accent="#2dd4bf" />
              <MetricTile label="קצב סינון (GFR)" value={renal.gfr} unit="mL/min" accent="#4ade80" />
              <MetricTile label="תפוקת שתן" value={renal.urineMlHr} unit="mL/hr" accent="#facc15" />
              <MetricTile label="אוסמולריות שתן" value={renal.urineOsm} unit="mOsm/L" accent="#c084fc" />
              <MetricTile label="pH דם (הנדרסון-הסלבאך)" value={renal.bloodPh.toFixed(2)} accent={renal.bufferColor} />
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(185px, 1fr))', gap: '10px' }}>
              <LabSlider label="לחץ עורקי כלייתי (MAP)" value={renalMap} min={60} max={170} unit="mmHg" accent="#2dd4bf" onChange={setRenalMap} />
              <LabSlider label="טונוס עורקיק נכנס (Afferent)" value={affTone} min={0.5} max={1.8} step={0.05} unit="×" accent="#f87171" onChange={setAffTone} />
              <LabSlider label="טונוס עורקיק יוצא (Efferent)" value={effTone} min={0.5} max={1.8} step={0.05} unit="×" accent="#38bdf8" onChange={setEffTone} />
              <LabSlider label="הורמון ADH (וזופרסין)" value={adh} min={0} max={100} unit="%" accent="#c084fc" onChange={setAdh} />
              <LabSlider label="אלדוסטרון (Aldosterone)" value={aldo} min={0} max={100} unit="%" accent="#facc15" onChange={setAldo} />
              <LabSlider label="ביקרבונט [HCO₃⁻]" value={hco3} min={14} max={36} step={0.5} unit="mEq/L" accent="#4ade80" onChange={setHco3} />
              <LabSlider label="PaCO₂ (בקרה נשימתית)" value={renalPaco2} min={22} max={65} unit="mmHg" accent="#fb923c" onChange={setRenalPaco2} />
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '14px' }}>
              <div style={{ background: '#09101f', border: '1px solid rgba(148,163,184,0.16)', borderRadius: '14px', padding: '12px' }}>
                <div style={{ fontSize: '0.84rem', fontWeight: 700, color: '#cbd5e1', marginBottom: '8px' }}>
                  עקומת אוטו-רגולציה של GFR וכוחות סטרלינג בגלומרולוס
                </div>
                <canvas ref={renalRef} style={{ width: '100%', height: 'auto', display: 'block', borderRadius: '8px' }} />
              </div>
              <div style={{ background: '#09101f', border: '1px solid rgba(148,163,184,0.16)', borderRadius: '14px', padding: '12px' }}>
                <div style={{ fontSize: '0.84rem', fontWeight: 700, color: '#cbd5e1', marginBottom: '8px' }}>
                  מד חומצה-בסיס חי (משוואת הנדרסון-הסלבאך)
                </div>
                <canvas ref={acidBaseRef} style={{ width: '100%', height: 'auto', display: 'block', borderRadius: '8px' }} />
              </div>
            </div>
          </>
        )}

        {/* ================= LAB 4: NEUROPHYSIOLOGY ================= */}
        {activeLabId === 'neuro' && (
          <>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: '10px' }}>
              <MetricTile label="פוטנציאל מנוחה (V_rest)" value={neuro.vRest} unit="mV" accent="#38bdf8" sub={`E_K ≈ ${neuro.eK} mV`} />
              <MetricTile label="סף הפעלה (Threshold)" value={neuro.threshold} unit="mV" accent="#f87171" />
              <MetricTile
                label="תוצאת גירוי"
                value={neuro.fires ? '+35 mV' : `${neuro.peakPotential} mV`}
                accent={neuro.fires ? '#facc15' : '#fb923c'}
                sub={neuro.fires ? 'פוטנציאל פעולה מלא!' : 'תת-ספי (ללא ירי)'}
              />
              <MetricTile
                label="מהירות הולכה באקסון"
                value={neuro.conductionMs}
                unit="m/s"
                accent="#2dd4bf"
                sub={myelinated ? 'הולכה קופצנית (מיאלין)' : 'הולכה רציפה (ללא מיאלין)'}
              />
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '10px', alignItems: 'stretch' }}>
              <LabSlider label="עוצמת גירוי חשמלי" value={stimMv} min={0} max={40} unit="mV" accent="#facc15" onChange={setStimMv} />
              <LabSlider label="אשלגן חוץ-תאי [K⁺]out" value={kOut} min={2.5} max={7.5} step={0.1} unit="mEq/L" accent="#c084fc" onChange={setKOut} />
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '8px',
                  padding: '9px 12px',
                  borderRadius: '11px',
                  background: 'rgba(15, 23, 42, 0.72)',
                  border: '1px solid rgba(148, 163, 184, 0.14)',
                }}
              >
                <span style={{ fontSize: '0.82rem', fontWeight: 600, color: '#cbd5e1' }}>מעטפת מיאלין</span>
                <button
                  type="button"
                  onClick={() => setMyelinated((m) => !m)}
                  style={{
                    padding: '6px 12px',
                    borderRadius: '8px',
                    border: myelinated ? '1px solid #2dd4bf' : '1px solid #fb923c',
                    background: myelinated ? 'rgba(45, 212, 191, 0.18)' : 'rgba(251, 146, 60, 0.18)',
                    color: myelinated ? '#2dd4bf' : '#fb923c',
                    cursor: 'pointer',
                    fontFamily: 'inherit',
                    fontSize: '0.8rem',
                    fontWeight: 700,
                  }}
                >
                  {myelinated ? 'עם מיאלין (115 m/s)' : 'ללא מיאלין (1.5 m/s)'}
                </button>
              </div>
              <button
                type="button"
                onClick={() => setNeuroTrigger((n) => n + 1)}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '7px',
                  padding: '10px 14px',
                  borderRadius: '11px',
                  border: '1px solid rgba(250, 204, 21, 0.5)',
                  background: 'rgba(250, 204, 21, 0.16)',
                  color: '#fde047',
                  cursor: 'pointer',
                  fontFamily: 'inherit',
                  fontSize: '0.86rem',
                  fontWeight: 800,
                }}
              >
                <Zap size={16} />
                <span>שגר פולס חדש באוסילוסקופ</span>
              </button>
            </div>

            <div style={{ background: '#09101f', border: '1px solid rgba(148,163,184,0.16)', borderRadius: '14px', padding: '12px' }}>
              <div style={{ fontSize: '0.84rem', fontWeight: 700, color: '#cbd5e1', marginBottom: '8px' }}>
                אוסילוסקופ פוטנציאל פעולה (Vm צהוב • מוליכות gNa תכלת • מוליכות gK סגול) + הולכה אקסונלית
              </div>
              <canvas ref={neuroRef} style={{ width: '100%', height: 'auto', display: 'block', borderRadius: '8px' }} />
            </div>
          </>
        )}

        {/* ================= LAB 5: ENDOCRINE & THERMOREGULATION ================= */}
        {activeLabId === 'endocrine' && (
          <>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: '10px' }}>
              <MetricTile label="שיא גלוקוז פוסט-פרנדיאלי" value={endoPeak.peakGlucose} unit="mg/dL" accent="#f59e0b" />
              <MetricTile label="גלוקוז לאחר שעתיים" value={endoPeak.glucose2h} unit="mg/dL" accent="#2dd4bf" />
              <MetricTile label="שיא אינסולין (תאי β)" value={endoPeak.peakInsulin} unit="µU/mL" accent="#38bdf8" />
              <MetricTile label="טמפרטורת ליבה" value={thermo.coreTemp} unit="°C" accent="#c084fc" />
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(195px, 1fr))', gap: '10px' }}>
              <LabSlider label="עומס פחמימות בארוחה" value={carbGrams} min={0} max={120} step={5} unit="g" accent="#f59e0b" onChange={setCarbGrams} />
              <LabSlider label="פעילות גופנית (GLUT4)" value={activityPct} min={0} max={100} step={5} unit="%" accent="#2dd4bf" onChange={setActivityPct} />
              <LabSlider label="רגישות לאינסולין" value={insulinSens} min={0.3} max={1.5} step={0.05} unit="×" accent="#38bdf8" onChange={setInsulinSens} />
              <LabSlider label="טמפרטורת סביבה" value={ambientC} min={5} max={42} unit="°C" accent="#c084fc" onChange={setAmbientC} />
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(310px, 1fr))', gap: '14px' }}>
              <div style={{ background: '#09101f', border: '1px solid rgba(148,163,184,0.16)', borderRadius: '14px', padding: '12px' }}>
                <div style={{ fontSize: '0.84rem', fontWeight: 700, color: '#cbd5e1', marginBottom: '8px' }}>
                  עקומת משוב גלוקוז–אינסולין–גלוקגון (6 שעות)
                </div>
                <canvas ref={endoRef} style={{ width: '100%', height: 'auto', display: 'block', borderRadius: '8px' }} />
              </div>

              {/* Hypothalamic Thermoregulation Panel */}
              <div
                style={{
                  background: '#09101f',
                  border: '1px solid rgba(192, 132, 252, 0.28)',
                  borderRadius: '14px',
                  padding: '16px',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  gap: '12px',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#c084fc', fontWeight: 800, fontSize: '0.95rem' }}>
                  <Thermometer size={18} />
                  <span>מרכז התרמורגולציה בהיפותלמוס (Set-Point ≈ 36.8°C)</span>
                </div>
                <div style={{ padding: '10px 12px', borderRadius: '10px', background: 'rgba(192, 132, 252, 0.1)', color: '#f8fafc', fontSize: '0.88rem', fontWeight: 700 }}>
                  {thermo.modeHe}
                </div>

                {[
                  { label: 'זרימת דם עורית (הרחבת כלי דם)', val: thermo.vasodilationPct, unit: '%', pct: thermo.vasodilationPct, color: '#fb7185' },
                  { label: 'קצב הזעה ואידוי חום', val: thermo.sweatMlHr, unit: 'mL/hr', pct: Math.min(100, (thermo.sweatMlHr / 1200) * 100), color: '#38bdf8' },
                  { label: 'תרמוגנזה ע״י צמרמורת שרירים', val: thermo.shiveringPct, unit: '%', pct: thermo.shiveringPct, color: '#facc15' },
                ].map((bar) => (
                  <div key={bar.label} style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.8rem', color: '#cbd5e1' }}>
                      <span>{bar.label}</span>
                      <strong style={{ color: bar.color, direction: 'ltr' }}>{bar.val} {bar.unit}</strong>
                    </div>
                    <div style={{ height: '9px', borderRadius: '999px', background: '#1e293b', overflow: 'hidden' }}>
                      <div style={{ width: `${Math.max(3, bar.pct)}%`, height: '100%', background: bar.color, borderRadius: '999px', transition: 'width 0.2s ease' }} />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </>
        )}

        {/* ================= LAB 6: HEMATOLOGY & NORMAL HEMOSTASIS ================= */}
        {activeLabId === 'hematology' && (
          <>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(135px, 1fr))', gap: '10px' }}>
              <MetricTile label="המוגלובין משוער (Hb)" value={hema.hb} unit="g/dL" accent="#f87171" />
              <MetricTile label="קיבולת חמצן (CaO₂)" value={hema.cao2} unit="mL/dL" accent="#38bdf8" />
              <MetricTile label="צמיגות יחסית" value={hema.relViscosity} unit="cP" accent="#f59e0b" />
              <MetricTile label="ייצור מח עצם (EPO)" value={`${hema.rbcOutputPct}%`} accent="#4ade80" />
              <MetricTile label="יעילות הובלה מיקרו-וסקולרית" value={`${hema.flowEfficiency}%`} accent="#2dd4bf" />
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(195px, 1fr))', gap: '10px' }}>
              <LabSlider label="המטוקריט (Hematocrit)" value={hct} min={30} max={55} unit="%" accent="#f87171" onChange={setHct} />
              <LabSlider label="גירוי אריתרופואטין (EPO)" value={epoDrive} min={0.5} max={2.0} step={0.05} unit="×" accent="#4ade80" onChange={setEpoDrive} />
              <LabSlider label="פעילות טסיות (Platelets)" value={plateletAct} min={0.5} max={1.5} step={0.05} unit="×" accent="#facc15" onChange={setPlateletAct} />
              <LabSlider label="איזון Protein C/S ואנטיתרומבין" value={antiCoag} min={0.5} max={1.6} step={0.05} unit="×" accent="#38bdf8" onChange={setAntiCoag} />
            </div>

            {/* 4-Stage Physiological Endothelial Repair Selector */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
              <span style={{ fontSize: '0.82rem', color: '#94a3b8', fontWeight: 700 }}>
                שלב מיקרו-המוסטזיס פיזיולוגי:
              </span>
              {[
                '0. זרימה תקינה (NO)',
                '1. כיווץ מקומי',
                '2. פקק טסיות ראשוני',
                '3. רשת פיברין מבוקרת',
                '4. פיברינוליזה (פלסמין)',
              ].map((lbl, idx) => (
                <button
                  key={lbl}
                  type="button"
                  onClick={() => setHemostasisStage(idx)}
                  style={{
                    padding: '6px 11px',
                    borderRadius: '999px',
                    cursor: 'pointer',
                    fontFamily: 'inherit',
                    fontSize: '0.79rem',
                    fontWeight: hemostasisStage === idx ? 700 : 500,
                    border:
                      hemostasisStage === idx
                        ? '1px solid #4ade80'
                        : '1px solid rgba(148, 163, 184, 0.2)',
                    background:
                      hemostasisStage === idx
                        ? 'rgba(74, 222, 128, 0.18)'
                        : 'rgba(17, 27, 46, 0.85)',
                    color: hemostasisStage === idx ? '#86efac' : '#cbd5e1',
                  }}
                >
                  {lbl}
                </button>
              ))}
            </div>

            <div style={{ fontSize: '0.84rem', color: '#86efac', fontWeight: 700, padding: '6px 12px', borderRadius: '10px', background: 'rgba(74,222,128,0.1)', border: '1px solid rgba(74,222,128,0.28)' }}>
              מצב שיווי המשקל ההמוסטטי: {hema.balanceLabel}
            </div>

            <div style={{ background: '#09101f', border: '1px solid rgba(148,163,184,0.16)', borderRadius: '14px', padding: '12px' }}>
              <div style={{ fontSize: '0.84rem', fontWeight: 700, color: '#cbd5e1', marginBottom: '8px' }}>
                הדמיה חיה של זרימת דם מיקרו-וסקולרית, ניטור תאי דם לבנים, NO ופיברינוליזה
              </div>
              <canvas ref={hemaRef} style={{ width: '100%', height: 'auto', display: 'block', borderRadius: '8px' }} />
            </div>
          </>
        )}

        {/* ================= TEXTBOOK EXPLANATION + EQUATIONS ================= */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
            gap: '14px',
          }}
        >
          {/* 3-Level Deep Textbook Card */}
          <article
            className="v4-phys-textbook"
            style={{
              background: '#111b2e',
              border: '1px solid rgba(56, 189, 248, 0.2)',
              borderRadius: '14px',
              padding: '16px 18px',
            }}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                marginBottom: '8px',
                gap: '8px',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '7px', color: '#38bdf8', fontWeight: 800, fontSize: '0.92rem' }}>
                <Sparkles size={16} />
                <span>הסבר מדעי ברמת {DEPTH_LABELS.find((d) => d.id === effectiveDepth)?.label}</span>
              </div>
            </div>
            <p style={{ margin: 0, fontSize: '0.96rem', lineHeight: 1.78, color: '#e2e8f0' }}>
              {activeLab.textbook[effectiveDepth] || activeLab.textbook.student}
            </p>
          </article>

          {/* Reference Equations & Norms */}
          <div
            className="v4-phys-equations"
            style={{
              background: '#111b2e',
              border: '1px solid rgba(45, 212, 191, 0.2)',
              borderRadius: '14px',
              padding: '16px 18px',
              display: 'flex',
              flexDirection: 'column',
              gap: '9px',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '7px', color: '#2dd4bf', fontWeight: 800, fontSize: '0.92rem' }}>
              <Sliders size={16} />
              <span>משוואות יסוד וערכי נורמה פיזיולוגיים</span>
            </div>
            {activeLab.equations.map((eq) => (
              <div
                key={eq.label}
                style={{
                  padding: '8px 11px',
                  borderRadius: '10px',
                  background: 'rgba(15, 23, 42, 0.72)',
                  border: '1px solid rgba(148, 163, 184, 0.14)',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: '8px', flexWrap: 'wrap', fontSize: '0.82rem' }}>
                  <strong style={{ color: '#f8fafc' }}>{eq.label}</strong>
                  <code style={{ color: '#7dd3fc', direction: 'ltr', fontWeight: 700 }}>{eq.expr}</code>
                </div>
                <div style={{ fontSize: '0.76rem', color: '#94a3b8', marginTop: '3px' }}>
                  טווח תקין: {eq.norm}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* ================= 2-QUESTION PREDICT-OBSERVE-EXPLAIN CHECK ================= */}
        <section
          className="v4-phys-poe"
          style={{
            background: 'linear-gradient(135deg, rgba(17, 27, 46, 0.92), rgba(15, 23, 42, 0.92))',
            border: '1px solid rgba(250, 204, 21, 0.25)',
            borderRadius: '14px',
            padding: '16px 18px',
            display: 'flex',
            flexDirection: 'column',
            gap: '14px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px', flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#fbbf24', fontWeight: 800, fontSize: '0.96rem' }}>
              <Award size={18} />
              <span>בדיקת הבנה: נבא → צפה במעבדה → הסבר (Predict-Observe-Explain)</span>
            </div>
            {recordedLabs[activeLab.id] && (
              <span style={{ fontSize: '0.78rem', color: '#4ade80', fontWeight: 700 }}>
                ✓ התקדמות נשמרה בפרופיל הלמידה
              </span>
            )}
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '12px' }}>
            {activeLab.poeQuestions.map((q, qIdx) => {
              const ans = poeAnswers[q.id];
              return (
                <div
                  key={q.id}
                  style={{
                    background: '#0b1220',
                    border: '1px solid rgba(148, 163, 184, 0.18)',
                    borderRadius: '12px',
                    padding: '13px 15px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '9px',
                  }}
                >
                  <div style={{ fontSize: '0.9rem', fontWeight: 700, color: '#f8fafc', lineHeight: 1.55 }}>
                    {qIdx + 1}. {q.prompt}
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                    {q.options.map((opt) => {
                      const picked = ans?.selectedId === opt.id;
                      const isRight = opt.id === q.correctId;
                      let border = '1px solid rgba(148, 163, 184, 0.2)';
                      let bg = 'rgba(17, 27, 46, 0.78)';
                      if (ans) {
                        if (isRight) {
                          border = '1px solid #4ade80';
                          bg = 'rgba(74, 222, 128, 0.14)';
                        } else if (picked) {
                          border = '1px solid #f87171';
                          bg = 'rgba(248, 113, 113, 0.14)';
                        }
                      }
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          disabled={Boolean(ans)}
                          onClick={() => handlePoeSelect(activeLab, q, opt.id)}
                          style={{
                            textAlign: 'right',
                            padding: '8px 11px',
                            borderRadius: '9px',
                            border,
                            background: bg,
                            color: '#e2e8f0',
                            cursor: ans ? 'default' : 'pointer',
                            fontFamily: 'inherit',
                            fontSize: '0.84rem',
                            lineHeight: 1.5,
                            display: 'flex',
                            alignItems: 'center',
                            gap: '8px',
                          }}
                        >
                          {ans && isRight && <CheckCircle2 size={15} style={{ color: '#4ade80', flexShrink: 0 }} />}
                          {ans && picked && !isRight && <XCircle size={15} style={{ color: '#f87171', flexShrink: 0 }} />}
                          <span>{opt.text}</span>
                        </button>
                      );
                    })}
                  </div>
                  {ans && (
                    <div
                      style={{
                        marginTop: '4px',
                        padding: '9px 11px',
                        borderRadius: '9px',
                        background: ans.isCorrect ? 'rgba(74, 222, 128, 0.1)' : 'rgba(245, 158, 11, 0.1)',
                        border: ans.isCorrect ? '1px solid rgba(74, 222, 128, 0.3)' : '1px solid rgba(245, 158, 11, 0.3)',
                        fontSize: '0.83rem',
                        lineHeight: 1.6,
                        color: '#e2e8f0',
                      }}
                    >
                      <strong>{ans.isCorrect ? 'מדויק! ' : 'הסבר פיזיולוגי: '}</strong>
                      {q.explanation}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      </section>
    </div>
  );
}
