import React, { useEffect, useMemo, useState } from 'react';
import {
  Layers,
  BookOpen,
  BookMarked,
  Activity,
  AlertTriangle,
  Stethoscope,
  User,
  Scan,
  Search,
  Box,
  Scale,
  Link2,
  Microscope,
} from 'lucide-react';
import {
  ANATOMY_LAYERS,
  ANATOMY_MAP,
  BODY_REGIONS,
  FULL_BODY_ORGANS,
  SCENARIOS,
} from '../data/anatomyDatabase';
import {
  ORGAN_SYSTEMS,
  ORGAN_SYSTEMS_MAP,
  CANONICAL_STRUCTURES_MAP,
} from '../data/canonicalAnatomyRegistry';
import {
  getLearningState,
  subscribeLearningState,
  setReadingDepth as storeSetReadingDepth,
  setShowClinicalLens as storeSetShowClinicalLens,
} from '../engines/LearningStore';
import { getImmediateArticleSummary } from '../content/deepContentResolver';
import FullBodyAnatomyView from './FullBodyAnatomyView';
import DeepArticleDrawer from './DeepArticleDrawer';
import AnatomyCompareModal from './AnatomyCompareModal';

const ALL_ORGANS_LIST = Object.values(FULL_BODY_ORGANS);

const READING_DEPTH_OPTIONS = [
  { id: 'basic', label: 'בסיסי' },
  { id: 'student', label: 'סטודנט' },
  { id: 'academic', label: 'אקדמי' },
];

const PURE_GENDER_DIMORPHISM = {
  male: {
    title: 'דו-צורתיות אנטומית — מודל זכר',
    points: [
      'חגורת כתפיים ועצמות בריח רחבות יותר, עם מסת שרירי חזה (Pectoralis) ודלתואיד מפותחת יותר.',
      'אגן צר וגבוה יותר עם זווית תת-חיקית (Subpubic Angle) חדה (~60°–70°).',
      'כלוב צלעות רחב יותר וקיבולת ריאות כוללת (TLC) ממוצעת של ~6.0 ליטר; נפח דם ~5.0–5.5 ליטר.',
      'שכבת דרמיס עבה בכ-20% בממוצע עם פיזור שומן תת-עורי מרכזי יותר.',
    ],
  },
  female: {
    title: 'דו-צורתיות אנטומית — מודל נקבה',
    points: [
      'אגן רחב ושטוח יותר עם כנפי כסל (Iliac Wings) פתוחות וזווית תת-חיקית רחבה (>90°) המותאמת ללידה.',
      'חגורת כתפיים צרה ועדינה יותר וזווית Q (ירך-ברך) גדולה מעט יותר (~17° מול ~13°).',
      'שכבת היפודרמיס (שומן תת-עורי) מרופדת יותר בירכיים, באגן ובאזור בית החזה.',
      'נפח דם ממוצע ~4.3–4.8 ליטר (ובמהלך היריון גדל בהדרגה ב-~40% להזנת השליה והעובר).',
    ],
  },
};

const PURE_ORGAN_FALLBACKS = {
  brain: {
    summary: 'המרכז העליון של מערכת העצבים בתוך הגולגולת — מעבד חישה, תנועה רצונית, שפה, זיכרון ובקרה אוטונומית.',
    anatomy: 'כולל שתי המיספרות קליפתיות (אונה מצחית, קודקודית, רקתית ועורפית), מערכת לימבית, תלמוס, היפותלמוס, מוחון וגזע המוח.',
    physiology: 'צורך כ-20% מצריכת החמצן והגלוקוז בגוף למרות שמהווה ~2% ממשקל הגוף; מוגן במחסום דם-מוח (BBB) ובנוזל CSF.',
  },
  eyes_pupils: {
    summary: 'איבר הראייה המתרגם פוטונים לאותות חשמליים ברשתית ומכוון את כניסת האור דרך הקשתית והאישון.',
    anatomy: 'גלגל העין בנוי משלוש שכבות: סקלרה/קרנית חיצונית, דמית/קשתית אמצעית ורשתית עצבית פנימית (קנים ומדוכים).',
    physiology: 'עצב הראייה (CN II) מעביר מידע ראייתי לאונה העורפית; עצב III וסיבים סימפתטיים מווסתים את קוטר האישון.',
  },
  thyroid: {
    summary: 'בלוטה אנדוקרינית בצורת פרפר בקדמת הצוואר המווסתת את קצב חילוף החומרים הבסיסי בגוף.',
    anatomy: 'שתי אונות צדיות המחוברות בגשר (Isthmus) קדמית לטבעות קנה הנשימה 2–4, בסמיכות לגרון ולבלוטות יותרת התריס.',
    physiology: 'זקיקי התריס מסנתזים T3 ו-T4 בהשראת TSH מההיפופיזה; תאי C מפרישים קלציטונין לאיזון סידן.',
  },
  carotid: {
    summary: 'ציר כלי הדם הצווארי המרכזי המזרים דם מחומצן למוח ומנקז דם ורידי אל הווריד הנבוב העליון.',
    anatomy: 'עורק התרדמה המשותף מתפצל בגובה C4 לקרוטיד חיצוני (לפנים) ופנימי (למוח ומעגל ויליס), מלווה בווריד הג׳וגולרי הפנימי ובעצב הוואגוס.',
    physiology: 'סינוס הקרוטיד מכיל בארורצפטורים המנטרים את לחץ הדם בכל אלפית שנייה וכמורצפטורים החשים O₂ ו-CO₂.',
  },
  trachea: {
    summary: 'צינור ההולכה המרכזי המחבר בין הגרון לסימפונות הראשיים ושומר על מעבר אוויר פתוח ברציפות.',
    anatomy: 'אורכו ~11 ס"מ וקוטרו ~2 ס"מ; מחוזק ב-16–20 טבעות סחוס היאליני בצורת C שגבן האחורי שרירי (Trachealis) לצד הוושט.',
    physiology: 'מצופה באפיתל עמודי מדומה-רב-שכבתי בעל ריסים (Cilia) ותאי גביע היוצרים את "המדרגות הנעות" הריריות לניקוי חלקיקים.',
  },
  heart: {
    summary: 'משאבה שרירית בעלת 4 מדורים ו-4 מסתמים המניעה דם במקביל במחזור הריאתי ובמחזור הגופני.',
    anatomy: 'שוכן במדיאסטינום האמצעי ועטוף בשק הפריקרד; דופן החדר השמאלי (12–15 מ"מ) עבה פי 3 מזו של החדר הימני (3–5 מ"מ).',
    physiology: 'מערכת הולכה עצמאית (SA → AV → His → פורקינייה) מפעילה מחזור לב סדיר; תפוקת הלב במנוחה ~5.2 ליטר לדקה (CO = HR × SV).',
  },
  lungs: {
    summary: 'זוג איברים ספוגיים בבית החזה המבצעים חילוף גזים (קליטת O₂ ופליטת CO₂) על פני שטח פנים של ~70 מ"ר.',
    anatomy: 'הריאה הימנית מחולקת ל-3 אונות (2 סדקים) והשמאלית ל-2 אונות עם שקע לבבי; עטופות בקרום הפלאורה הכפול.',
    physiology: 'בכ-300 מיליון נאדיות ריאה חוצה החמצן ממברנה בעובי 0.5 מיקרון בדיפוזיה לפי חוק פיק; סורפקטנט מפחית מתח פנים.',
  },
  aorta: {
    summary: 'העורק האלסטי הראשי בגוף היוצא מהחדר השמאלי ומחלק דם מחומצן לכל האיברים והגפיים.',
    anatomy: 'נחלק לאאורטה עולה (מוצא העורקים הכליליים), קשת האאורטה (3 ענפים לראש וזרועות), אאורטה חזית ובטנית המתפצלת בגובה L4.',
    physiology: 'דופן עשירה באלסטין יוצרת את אפקט ווינדקסל (Windkessel) ההופך פעימות סיסטוליות לזרימה מתמשכת בדיאסטולה.',
  },
  diaphragm: {
    summary: 'מחיצת שריר השלד הקמורה בין חלל החזה לבטן — המנוע העיקרי של מנגנון השאיפה.',
    anatomy: 'כיפה שרירית עם גיד מרכזי (Central Tendon) ושלושה פתחים אנטומיים: לווריד הנבוב (T8), לוושט (T10) ולאאורטה (T12).',
    physiology: 'התכווצותה (בעצבוב Phrenic Nerve C3–C5) מגדילה את נפח בית החזה ומורידה לחץ פלאורלי לפי חוק בויל לשאיבת אוויר.',
  },
  liver: {
    summary: 'הבלוטה הגדולה בגוף (כ-1.5 ק"ג) בבטן הימנית העליונה — מעבדה מטבולית מרכזית עם מעל 500 תפקודים.',
    anatomy: 'מחולק לאונה ימנית גדולה ואונה שמאלית, בנוי מכ-100,000 אוניות משושות (Lobules) סביב וריד מרכזי ושלשות שעריות.',
    physiology: 'מקבל אספקת דם כפולה (~75% וריד שער עשיר בנוטריינטים, ~25% עורק הכבד), מאזן גלוקוז, מסנתז אלבומין ומפריש מרה.',
  },
  stomach: {
    summary: 'איבר שרירי דמוי J במערכת העיכול העליונה המערבל מזון ומבצע פירוק כימי וחומצי ראשוני.',
    anatomy: 'בעל 4 אזורים (קרדיה, פונדוס, גוף, פילורוס) ו-3 שכבות שריר חלק (אורכית, מעגלית ואלכסונית) עם קפלי רירית (Rugae).',
    physiology: 'תאים פריאטליים מפרישים HCl (pH ~1.8) ופקטור פנימי ל-B12; תאים ראשיים מפרישים פפסינוגן; שכבת ריר-ביקרבונט מגינה על הדופן.',
  },
  spleen: {
    summary: 'האיבר הלימפתי הגדול בגוף, ממוקם בבטן השמאלית העליונה מתחת לצלעות 9–11.',
    anatomy: 'מורכב ממוח אדום (Red Pulp — סינוסואידים לסינון דם) ומוח לבן (White Pulp — זקיקים לימפואידיים עשירים בתאי T ו-B).',
    physiology: 'מפרק כדוריות דם אדומות זקנות (~120 יום), ממחזר ברזל, אוגר טסיות ומציג אנטיגנים מדם מחזורי למערכת החיסון.',
  },
  pancreas: {
    summary: 'בלוטה רטרופריטונאלית בעלת תפקיד כפול — אקסוקריני לעיכול ואנדוקריני לוויסות הסוכר בדם.',
    anatomy: 'כוללת ראש (בתוך קשת התריסריון), גוף וזנב; ~98% רקמה אצינרית ו-~2% איי לנגרהנס (תאי α, β, δ).',
    physiology: 'מפרישה ביקרבונט, עמילאז, טריפסין וליפאז לתריסריון; במקביל מפרישה אינסולין וגלוקגון בלולאת משוב שלילי לייצוב גלוקוז.',
  },
  kidneys: {
    summary: 'זוג איברים בצורת שעועית בדופן האחורית של הבטן המסננים את הדם ומווסתים מאזן נוזלים, מלחים ו-pH.',
    anatomy: 'קליפה (Cortex) ומדולה עם פירמידות כלייתיות המכילות כמיליון נפרונים בכל כליה; מעליהן יושבות בלוטות האדרנל.',
    physiology: 'מסננות ~180 ליטר פלזמה ביממה (GFR ~125 mL/min), סופגות חזרה ~99% מהנוזל ומפעילות את ציר RAAS וייצור אריתרופואטין.',
  },
  abdomen: {
    summary: 'צינור העיכול המרכזי בחלל הצפק: המעי הדק לספיגת נוטריינטים והמעי הגס לספיגת מים ואכלוס המיקרוביום.',
    anatomy: 'המעי הדק (~6 מ׳: תריסריון, ג׳ג׳ונום, איליום) מצויד בסיסים ומיקרו-סיסים; המעי הגס (~1.5 מ׳) מקיף אותו כמסגרת.',
    physiology: 'שטח פנים של עשרות מטרים רבועים מאפשר ספיגת גלוקוז וחומצות אמינו לווריד השער ושומנים לצינורות הלימפה (Lacteals).',
  },
  bladder: {
    summary: 'מאגר שרירי גמיש באגן הקדמי המקבל שתן מהכליות דרך שני השופכנים ואוגר אותו עד ההתרוקנות.',
    anatomy: 'דופן שריר חלק עבה (Detrusor) המרופדת באפיתל מעבר (Urothelium) המאפשר מתיחה מ-0 ועד ~500 מ"ל.',
    physiology: 'קשת רפלקס סקרלית (S2–S4) ובקרה קורטיקלית מתאמות הרפיית שריר הדטרוזור בזמן מילוי והתכווצותו בעת התרוקנות.',
  },
  reproductive: {
    summary: 'מערכת הרבייה האחראית על ייצור תאי מין (גמטות), הפרשת הורמוני מין והתפתחות עוברית.',
    anatomy: 'בנקבה: רחם שרירי (אנדומטריום/מיומטריום), חצוצרות ושחלות; בזכר: אשכים, יותרת האשך, צינור זרע ובלוטת הערמונית.',
    physiology: 'ציר היפותלמוס-היפופיזה-גונדות (GnRH → LH/FSH) מווסת אסטרוגן, פרוגסטרון וטסטוסטרון ומחזוריות ביוץ/ספרמטוגנזה.',
  },
  skeleton: {
    summary: 'המסגרת הגרמית של גוף האדם (206 עצמות) המעניקה יציבה, הגנה לאיברים, מנופים לתנועה וייצור תאי דם.',
    anatomy: 'שלד צירי (גולגולת, 24 חוליות עמ"ש, סקרום, צלעות וסטרנום) ושלד היקפי (חגורות כתף ואגן ועצמות הגפיים).',
    physiology: 'רקמת עצם חיה העוברת בנייה ופירוק מתמידים (אוסטאובלסטים ואוסטאוקלסטים), אוגרת 99% מסידן הגוף ומייצרת תאי דם במח העצם.',
  },
};

const PURE_TISSUE_LAYER_HISTOLOGY = {
  epidermis: {
    canonicalId: 'skin_envelope',
    cellTypes: ['קרטינוציטים (90%)', 'מלנוציטים (פיגמנט)', 'תאי לנגרהנס (חיסון)', 'תאי מרקל (מגע)'],
    byDepth: {
      basic: 'השכבה החיצונית והדקה של העור (0.05–0.2 מ"מ). משמשת כמעיל אטום למים המונע אובדן נוזלים וחדירת מיקרואורגניזמים.',
      student: 'אפיתל קשקשי רב-שכבתי מקורן (Stratified Squamous Keratinized Epithelium) הבנוי מ-4–5 תתי-שכבות (Basale → Spinosum → Granulosum → Corneum). השכבה אווסקולרית וניזונה בדיפוזיה מהדרמיס.',
      academic: 'תחלופה תאית מלאה נמשכת ~28 ימים מהשכבה הבזאלית המיטוטית עד נשירת קורנאוציטים מתים. צמתים הדוקים (Tight Junctions) וליפידים בין-תאיים יוצרים מחסום חדירות ומווסתים סינתזת ויטמין D3 מקרינת UVB.',
    },
    physiology: 'יוצרת מחסום פיזיקלי, כימי (מעטפת חומצית pH ~5.5) ואימונולוגי, מווסתת אידוי מים (TEWL) ומגנה מקרינת UV באמצעות מלנין.',
  },
  dermis: {
    canonicalId: 'skin_envelope',
    cellTypes: ['פיברובלסטים (קולגן/אלסטין)', 'קולטני מגע וטמפרטורה', 'בלוטות זיעה וחלב', 'זקיקי שיער'],
    byDepth: {
      basic: 'השכבה הפנימית והגמישה של העור המעניקה לו חוזק ואלסטיות, ומכילה עצבי חישה, בלוטות זיעה וכלי דם זעירים.',
      student: 'מחולקת לשכבה פפילרית עליונה (רקמת חיבור רופפת עם לולאות נימים) ולשכבה רשתית עמוקה (Reticular Dermis) עשירה בסיבי קולגן סוג I ואלסטין.',
      academic: 'קולטני חישה מתמחים — גופיפי מייסנר (מגע עדין), פצ׳יני (רטט ולחץ עמוק), רופיני (מתיחה) וקצות עצב חופשיים — מתרגמים גירויים מכניים ותרמיים לפוטנציאלי פעולה.',
    },
    physiology: 'מעניקה חוזק מתיחה ואלסטיות, מווסתת את טמפרטורת הגוף ע"י הזעה והרחבה/כיווץ כלי דם עוריים, ומספקת מידע סומטוסנסורי רציף למוח.',
  },
  capillaries: {
    canonicalId: 'systemic_veins',
    cellTypes: ['תאי אנדותל חד-שכבתיים', 'ממברנת בסיס דקה', 'פריציטים (Pericytes)'],
    byDepth: {
      basic: 'רשת כלי הדם הזעירים והעדינים ביותר בגוף — עוביים כתא אחד בלבד כדי שחמצן ומזון יעברו בקלות אל התאים.',
      student: 'קוטרם 5–10 מיקרון (כקוטר כדורית דם אדומה אחת!). קיימים שלושה סוגים היסטולוגיים: רציפים (שריר/מוח), מחוררים (כליה/מעי) וסינוסואידים (כבד/טחול).',
      academic: 'שיווי המשקל של כוחות סטרלינג (לחץ הידרוסטטי מול לחץ אונקוטי פלזמתי) מכתיב סינון נטו בצד העורקיקי וספיגה חוזרת בצד הוורידוני; שארית הנוזל מנוקזת ע"י נימי הלימפה.',
    },
    physiology: 'האתר הבלעדי לחילוף חמצן, פחמן דו-חמצני, גלוקוז, חומצות אמינו והורמונים בין מחזור הדם לבין הנוזל הבין-תאי והתאים.',
  },
  subcutaneous: {
    canonicalId: 'skin_envelope',
    cellTypes: ['אדיפוציטים (תאי שומן)', 'מחיצות רקמת חיבור', 'כלי דם ועצבים שטחיים'],
    byDepth: {
      basic: 'שכבת השומן שמתחת לעור — מבודדת מחום וקור, מרפדת איברים ועצמות ומהווה מאגר אנרגיה ארוך טווח.',
      student: 'היפודרמיס (Tela Subcutanea): אוניות של רקמת שומן לבן (Adipose Lobules) המופרדות במחיצות קולגן ומחברות בגמישות את העור לפאשיה העמוקה.',
      academic: 'רקמת השומן מתפקדת כאיבר אנדוקריני פעיל המפריש לפטין (ויסות שובע), אדיפונקטין (רגישות לאינסולין) וציטוקינים מטבוליים, ופיזורה מושפע מאסטרוגן וטסטוסטרון.',
    },
    physiology: 'בידוד תרמי, בלימת עומסים מכניים, אחסון טריגליצרידים כמאגר אנרגיה והפרשת אדיפוקינים מווסתי מטבוליזם.',
  },
  fascia: {
    canonicalId: 'rectus_abdominis',
    cellTypes: ['סיבי קולגן צפופים סדורים', 'פיברובלסטים שטוחים', 'קולטני פרופריוצפציה'],
    byDepth: {
      basic: 'יריעת מעטפת לבנה, חלקה וחזקה העוטפת כל שריר ומפרידה בין קבוצות שרירים כדי שיחליקו זו על זו בחופשיות.',
      student: 'רקמת חיבור צפופה רב-כיוונית (Dense Regular/Irregular Connective Tissue) המקיפה קבוצות שרירים במדורים אנטומיים וממשיכה אל מחיצות בין-שריריות ואל העצם.',
      academic: 'מערכת תמסורת כוח מיופאשיאלית המפזרת מתחים מכניים בין שרירים סינרגיסטיים, עשירה בקולטני מתיחה ומייצרת נקודת משען ל"משאבת השרירים" המסייעת להחזר הוורידי.',
    },
    physiology: 'תוחמת ומייצבת קבוצות שרירים, מפחיתה חיכוך בתנועה, מעבירה כוחות אלסטיים ומגבירה את יעילות ההחזר הוורידי והלימפתי.',
  },
  muscle: {
    canonicalId: 'quadriceps',
    cellTypes: ['מיוציטים משורטטים מרובי-גרעינים', 'סרקומרים (אקטין ומיוזין)', 'תאי לוויין (Satellite Cells)'],
    byDepth: {
      basic: 'רקמת השריר הרצונית המניעה את השלד, שומרת על יציבה ומייצרת חלק ניכר מחום הגוף.',
      student: 'אלומות מקבילות של סיבים ארוכים (Fascicles) עטופים באנדומיזיום, פרימיזיום ואפימיזיום; כל סיב מכיל אלפי מיופיברילות מסודרות בסרקומרים.',
      academic: 'הצמדת עירור-התכווצות (Excitation-Contraction Coupling): פוטנציאל פעולה בצינוריות T משחרר Ca²⁺ מהרשת הסרקופלזמית ← קישור לטרופונין ← חשיפת אתרי אקטין ← מחזור ראשי מיוזין תלוי-ATP. סיבי סוג I אירוביים מול סוג II מהירים.',
    },
    physiology: 'הפקת כוח ותנועה מבוקרת, שמירת טונוס ויציבה, ייצור חום תרמוגני וצריכת גלוקוז משמעותית דרך נשאי GLUT4.',
  },
  tendon: {
    canonicalId: 'gastrocnemius',
    cellTypes: ['טנוציטים (Tenocytes)', 'סיבי קולגן סוג I מקבילים (85%)', 'איברי גיד על שם גולג׳י'],
    byDepth: {
      basic: 'מיתרים לבנים וחזקים במיוחד המחברים את קצות השרירים אל העצמות ומעבירים את כוח המשיכה של השריר.',
      student: 'רקמת חיבור צפופה סדורה במבנה היררכי (קולגן → פיברילות → סיבים → פאסיקלים) בעלת עמידות אדירה למתיחה וכמות נמוכה של כלי דם.',
      academic: 'עוברת בהדרגה מרקמת שריר (Myotendinous Junction) אל אזור ההיאחזות בעצם (Enthesis) דרך סחוס סיבי; אוגרת ומחזירה אנרגיה אלסטית (כגון גיד אכילס בריצה) ומצוידת ב-Golgi Tendon Organs למדידת מתח.',
    },
    physiology: 'העברה מדויקת של כוח התכווצות השריר למנופי השלד, אגירת אנרגיה אלסטית בתנועה מחזורית ומשוב פרופריוצפטיבי על עומס.',
  },
  nerve: {
    canonicalId: 'median_ulnar_radial_nerves',
    cellTypes: ['אקסונים תחושתיים ומוטוריים', 'תאי שוואן (מעטפת מיאלין)', 'אנדונאוריום / פרינאוריום / אפינאוריום'],
    byDepth: {
      basic: 'כבלי התקשורת החשמלית של הגוף המעבירים תחושות אל המוח ופקודות תנועה אל השרירים תוך אלפיות שנייה.',
      student: 'צרורות אקסונים עטופים בשלוש שכבות מגן של רקמת חיבור. בסיבים עטופי מיאלין האות "קופץ" בין מפרקי רנוויה (Saltatory Conduction) במהירות עד 120 מ׳/שנייה.',
      academic: 'מיון סיבים לפי קוטר ומיאליניזציה (Aα/Aβ מהירים לתנועה ומגע, Aδ ו-C דקים לכאב וטמפרטורה). פוטנציאל מנוחה (-70 mV) ודה-פולריזציה דרך תעלות Na⁺ תלויות מתח משמרים הולכה ללא דעיכה.',
    },
    physiology: 'הולכה דו-כיוונית מהירה של אותות חושיים (אפרנטיים) ומוטוריים/אוטונומיים (אפרנטיים) לתיאום כל מערכות הגוף.',
  },
  vein: {
    canonicalId: 'vena_cava',
    cellTypes: ['אנדותל ושסתומים דו-צניפיים', 'שכבת שריר חלק דקה (Tunica Media)', 'אדוונטיציה קולגנית עבה'],
    byDepth: {
      basic: 'כלי דם גמישים המחזירים דם דל-חמצן מהרקמות בחזרה אל העלייה הימנית בלב, בסיוע שסתומים חד-כיווניים.',
      student: 'דופן דקה וחלל רחב יותר ביחס לעורק מקביל; מכילים ~64% מנפח הדם הכולל בגוף ומשמשים ככלי קיבול (Capacitance Vessels).',
      academic: 'היענות גבוהה (High Compliance) מאפשרת אגירת נפח בלחץ נמוך (2–15 mmHg). כיווץ ורידי סימפתטי מגייס דם במהירות להעלאת ההחזר הוורידי (Venous Return) וה-Preload.',
    },
    physiology: 'ניקוז דם ורידי חזרה ללב נגד כוח הכבידה באמצעות שסתומים, משאבת שרירי השלד ומשאבת הנשימה, ושמירה על מאגר נפח דם דינמי.',
  },
  artery: {
    canonicalId: 'aorta',
    cellTypes: ['אנדותל משחרר NO (Tunica Intima)', 'שריר חלק ואלסטין (Tunica Media)', 'מעטפת חיצונית (Tunica Adventitia)'],
    byDepth: {
      basic: 'כלי דם שריריים ואלסטיים בעלי דופן עבה המזרימים דם בלחץ גבוה מהלב אל כל איברי הגוף.',
      student: 'עורקים גדולים אלסטיים (אאורטה) בולמים את גל הלחץ הסיסטולי; עורקים שריריים ועורקיקים (Arterioles) מווסתים את חלוקת הזרימה בין האיברים.',
      academic: 'לפי חוק פואזיי (R ∝ 1/r⁴), שינוי קטן ברדיוס העורקיקים באמצעות שריר חלק ותגובת NO אנדותליאלית משנה דרמטית את התנגודת ההיקפית (SVR) ואת הזילוח המקומי.',
    },
    physiology: 'הובלת דם בלחץ גבוה ופעימתי מהלב, החלקת הזרימה באפקט ווינדקסל וויסות מדויק של לחץ הדם וחלוקת הזרימה לרקמות.',
  },
};

function resolvePureOrganPreview(canonicalId, organId, readingDepth, canonicalStruct) {
  let resolved = null;
  if (canonicalId && typeof getImmediateArticleSummary === 'function') {
    try {
      resolved = getImmediateArticleSummary(canonicalId, readingDepth);
    } catch {
      resolved = null;
    }
  }

  const fallback = PURE_ORGAN_FALLBACKS[organId] || {};

  if (typeof resolved === 'string' && resolved.trim()) {
    return {
      summary: resolved.trim(),
      anatomy: canonicalStruct?.deepAnatomy || canonicalStruct?.anatomyDeep || fallback.anatomy || '',
      physiology: canonicalStruct?.physiology || canonicalStruct?.physiologyDeep || fallback.physiology || '',
      formula: canonicalStruct?.formulaOrMetric || canonicalStruct?.formula || '',
      keyMetrics: [],
      readTimeMin: 6,
      chapterCount: 8,
    };
  }

  if (resolved && typeof resolved === 'object') {
    const summary =
      resolved.summary ||
      resolved.lead ||
      resolved.overview ||
      resolved.simpleSummary ||
      resolved.text ||
      fallback.summary ||
      canonicalStruct?.simpleSummary ||
      canonicalStruct?.summarySimple ||
      '';
    const anatomy =
      resolved.anatomy ||
      resolved.deepAnatomy ||
      resolved.morphology ||
      resolved.structure ||
      fallback.anatomy ||
      canonicalStruct?.deepAnatomy ||
      canonicalStruct?.anatomyDeep ||
      '';
    const physiology =
      resolved.physiology ||
      resolved.physiologyDeep ||
      resolved.function ||
      fallback.physiology ||
      canonicalStruct?.physiology ||
      canonicalStruct?.physiologyDeep ||
      '';
    const formula =
      resolved.formula ||
      resolved.formulaOrMetric ||
      canonicalStruct?.formulaOrMetric ||
      canonicalStruct?.formula ||
      '';
    const keyMetrics = Array.isArray(resolved.keyMetrics)
      ? resolved.keyMetrics
      : Array.isArray(resolved.keyFacts)
      ? resolved.keyFacts
      : [];

    return {
      summary,
      anatomy,
      physiology,
      formula,
      keyMetrics,
      readTimeMin: resolved.readingTimeMin || resolved.readTimeMin || 6,
      chapterCount: resolved.chapterCount || 8,
    };
  }

  return {
    summary: fallback.summary || canonicalStruct?.simpleSummary || canonicalStruct?.summarySimple || '',
    anatomy: fallback.anatomy || canonicalStruct?.deepAnatomy || canonicalStruct?.anatomyDeep || '',
    physiology: fallback.physiology || canonicalStruct?.physiology || canonicalStruct?.physiologyDeep || '',
    formula: canonicalStruct?.formulaOrMetric || canonicalStruct?.formula || '',
    keyMetrics: [],
    readTimeMin: 6,
    chapterCount: 8,
  };
}

/**
 * src/components/AnatomyLabTab.jsx
 * מעבדת אנטומיה והיסטולוגיה 2D טהורה (Pure Human Anatomy & Tissues Lab v4):
 * - מודל גוף מלא (זכר/נקבה) עם קילוף שכבות רציף, עדשת X-Ray וכל 18 האיברים הלחיצים בפיזיולוגיית מנוחה תקינה
 * - דפדוף משולב בין 10 שכבות הרקמה ההיסטולוגיות לבין 18 איברי הגוף המסוננים לפי מערכות + חיפוש חופשי
 * - בורר עומק קריאה (בסיסי / סטודנט / אקדמי), מאמרי עומק מלאים (8 פרקים + בוחן) והשוואה צד-לצד
 * - עדשה קלינית אופציונלית (כבויה כברירת מחדל) — 100% אנטומיה והיסטולוגיה נקייה ללא זליגת עזרה ראשונה!
 */
export default function AnatomyLabTab({
  gender = 'male',
  onChangeGender,
  bodyRegionId,
  onSelectBodyRegion,
  physiologyRef,
  interventionsRef,
  scenario,
  onOpenXRayModal,
  onStartCaseForRegion,
  onOpenAtlas3D,
  readingDepth,
  onChangeReadingDepth,
  showClinicalLens,
  onToggleClinicalLens,
  onOpenCompareStudio,
}) {
  const [storeState, setStoreState] = useState(() => getLearningState());
  useEffect(() => subscribeLearningState((next) => setStoreState({ ...next })), []);

  const activeReadingDepth = readingDepth || storeState.readingDepth || 'student';
  const activeShowClinicalLens =
    typeof showClinicalLens === 'boolean' ? showClinicalLens : Boolean(storeState.showClinicalLens);

  const handleReadingDepthChange = (nextDepth) => {
    if (onChangeReadingDepth) onChangeReadingDepth(nextDepth);
    else storeSetReadingDepth(nextDepth);
  };

  const handleToggleClinicalLens = (nextVal) => {
    const target = typeof nextVal === 'boolean' ? nextVal : !activeShowClinicalLens;
    if (onToggleClinicalLens) onToggleClinicalLens(target);
    else storeSetShowClinicalLens(target);
  };

  const [sidebarTab, setSidebarTab] = useState('layers'); // 'layers' | 'organs'
  const [activeLayerId, setActiveLayerId] = useState('artery');
  const [activeOrganId, setActiveOrganId] = useState('heart');
  const [systemFilter, setSystemFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Deep Article Drawer & Compare Studio Modal states
  const [articleDrawer, setArticleDrawer] = useState({
    isOpen: false,
    mode: 'structure',
    targetId: 'heart',
  });
  const [compareModalOpen, setCompareModalOpen] = useState(false);

  const activeLayer = ANATOMY_MAP[activeLayerId] || ANATOMY_LAYERS[9];
  const activeLayerHistology =
    PURE_TISSUE_LAYER_HISTOLOGY[activeLayer?.id] || PURE_TISSUE_LAYER_HISTOLOGY.artery;
  const activeOrgan = FULL_BODY_ORGANS[activeOrganId] || FULL_BODY_ORGANS.heart;
  const activeCanonical = activeOrgan?.canonicalId
    ? CANONICAL_STRUCTURES_MAP[activeOrgan.canonicalId]
    : null;
  const activeOrganSystem = activeOrgan?.organSystemId
    ? ORGAN_SYSTEMS_MAP[activeOrgan.organSystemId]
    : null;

  const genderNotes = PURE_GENDER_DIMORPHISM[gender] || PURE_GENDER_DIMORPHISM.male;
  const activeRegion = BODY_REGIONS[bodyRegionId] || BODY_REGIONS.forearm;

  const organPreview = useMemo(
    () =>
      resolvePureOrganPreview(
        activeCanonical?.id || activeOrgan?.canonicalId,
        activeOrgan?.id,
        activeReadingDepth,
        activeCanonical
      ),
    [activeCanonical, activeOrgan?.canonicalId, activeOrgan?.id, activeReadingDepth]
  );

  // Organ systems represented among the 18 full-body clickable organs
  const availableSystems = useMemo(() => {
    const presentIds = new Set(ALL_ORGANS_LIST.map((o) => o.organSystemId));
    return ORGAN_SYSTEMS.filter((s) => presentIds.has(s.id));
  }, []);

  // Filtered & grouped organs for sidebar search + system filter
  const groupedOrgans = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const filtered = ALL_ORGANS_LIST.filter((org) => {
      if (systemFilter !== 'all' && org.organSystemId !== systemFilter) return false;
      if (!q) return true;
      const canon = org.canonicalId ? CANONICAL_STRUCTURES_MAP[org.canonicalId] : null;
      const sys = ORGAN_SYSTEMS_MAP[org.organSystemId];
      const pureText = PURE_ORGAN_FALLBACKS[org.id]?.summary || '';
      const hay = [
        org.nameHe,
        pureText,
        canon?.nameEn,
        canon?.latin,
        sys?.nameHe,
        sys?.nameEn,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });

    const groups = [];
    for (const sys of ORGAN_SYSTEMS) {
      const items = filtered.filter((o) => o.organSystemId === sys.id);
      if (items.length > 0) {
        groups.push({ system: sys, items });
      }
    }
    return groups;
  }, [systemFilter, searchQuery]);

  const handleSelectLayerFromList = (layerId) => {
    setSidebarTab('layers');
    setActiveLayerId(layerId);
  };

  const handleSelectOrgan = (organOrId) => {
    const id = typeof organOrId === 'string' ? organOrId : organOrId?.id;
    if (!id || !FULL_BODY_ORGANS[id]) return;
    setSidebarTab('organs');
    setActiveOrganId(id);
  };

  const openArticleDrawer = (mode, targetId) => {
    if (!targetId) return;
    setArticleDrawer({ isOpen: true, mode, targetId });
  };

  const handleOpenCompare = () => {
    if (onOpenCompareStudio) onOpenCompareStudio();
    else setCompareModalOpen(true);
  };

  const handleSelectStructureFromDrawer = (structId) => {
    if (!structId) return;
    const matchOrgan = ALL_ORGANS_LIST.find((o) => o.canonicalId === structId);
    if (matchOrgan) {
      setSidebarTab('organs');
      setActiveOrganId(matchOrgan.id);
    }
    setArticleDrawer({ isOpen: true, mode: 'structure', targetId: structId });
  };

  const activeArticleTargetId =
    sidebarTab === 'organs'
      ? activeCanonical?.id || activeOrgan?.canonicalId || 'heart'
      : activeLayerHistology?.canonicalId || 'skin_envelope';

  return (
    <div className="anatomy-lab-layout">
      {/* RIGHT COLUMN (RTL First): 10 HISTOLOGICAL LAYERS + 18 ORGANS SYSTEM FILTER & SEARCH */}
      <aside className="panel anatomy-lab-sidebar">
        <div className="panel-header" style={{ flexWrap: 'wrap', gap: 6 }}>
          <div className="panel-title">
            <Layers size={16} className="text-sky" />
            <span>{sidebarTab === 'layers' ? '10 שכבות רקמה והיסטולוגיה' : '18 איברי הגוף לפי מערכות'}</span>
          </div>
          <div className="segmented" style={{ width: '100%' }}>
            <button
              type="button"
              className={sidebarTab === 'layers' ? 'active' : ''}
              style={{ flex: 1 }}
              onClick={() => setSidebarTab('layers')}
            >
              🧬 10 שכבות רקמה
            </button>
            <button
              type="button"
              className={sidebarTab === 'organs' ? 'active' : ''}
              style={{ flex: 1 }}
              onClick={() => setSidebarTab('organs')}
            >
              🫀 18 איברים
            </button>
          </div>
        </div>

        {sidebarTab === 'layers' ? (
          <div className="anatomy-lab-list">
            {ANATOMY_LAYERS.map((layer) => (
              <button
                key={layer.id}
                type="button"
                className={`anatomy-lab-item ${activeLayerId === layer.id ? 'active' : ''}`}
                onClick={() => handleSelectLayerFromList(layer.id)}
              >
                <span className="layer-swatch" style={{ background: layer.color, width: 12, height: 12 }} />
                <div style={{ flex: 1, textAlign: 'right' }}>
                  <div style={{ fontSize: '0.81rem', fontWeight: 700 }}>
                    {layer.depthOrder}. {layer.nameHe.split(' (')[0]}
                  </div>
                  <div style={{ fontSize: '0.69rem', color: '#94a3b8' }}>
                    {layer.nameEn} • עומק {layer.depthMm}
                  </div>
                </div>
              </button>
            ))}
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, padding: '8px 10px 4px', flex: 1, minHeight: 0 }}>
            {/* Search Bar */}
            <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
              <Search size={14} style={{ position: 'absolute', right: 10, color: '#94a3b8', pointerEvents: 'none' }} />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="חפש איבר (למשל: לב, כליה, Brain, Aorta)..."
                aria-label="חיפוש איבר במעבדת האנטומיה"
                style={{
                  width: '100%',
                  padding: '7px 32px 7px 10px',
                  borderRadius: 9,
                  border: '1px solid rgba(148,163,184,0.32)',
                  background: 'rgba(15, 23, 42, 0.78)',
                  color: '#f8fafc',
                  fontSize: '0.78rem',
                  outline: 'none',
                }}
              />
            </div>

            {/* Organ System Filter Pills */}
            <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
              <button
                type="button"
                className={`mini-chip ${systemFilter === 'all' ? 'on' : ''}`}
                onClick={() => setSystemFilter('all')}
              >
                הכל (18)
              </button>
              {availableSystems.map((sys) => (
                <button
                  key={sys.id}
                  type="button"
                  className={`mini-chip ${systemFilter === sys.id ? 'on' : ''}`}
                  onClick={() => setSystemFilter(sys.id)}
                  title={sys.nameEn}
                >
                  <span>{sys.icon}</span> {sys.nameHe.replace('מערכת ', '').replace('המערכת ', '')}
                </button>
              ))}
            </div>

            {/* Grouped 18-Organ List */}
            <div className="anatomy-lab-list" style={{ padding: 0, overflowY: 'auto', flex: 1 }}>
              {groupedOrgans.length === 0 ? (
                <div style={{ fontSize: '0.78rem', color: '#94a3b8', textAlign: 'center', padding: '18px 8px' }}>
                  לא נמצאו איברים התואמים לחיפוש &quot;{searchQuery}&quot;.
                </div>
              ) : (
                groupedOrgans.map(({ system, items }) => (
                  <div key={system.id} style={{ marginBottom: 6 }}>
                    <div
                      style={{
                        fontSize: '0.71rem',
                        fontWeight: 800,
                        color: system.color || '#7dd3fc',
                        padding: '4px 4px 3px',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 5,
                      }}
                    >
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                        <span>{system.icon}</span>
                        <span>{system.nameHe}</span>
                      </span>
                      <button
                        type="button"
                        onClick={() => openArticleDrawer('system', system.id)}
                        style={{
                          background: 'transparent',
                          border: 'none',
                          color: '#7dd3fc',
                          fontSize: '0.66rem',
                          fontWeight: 700,
                          cursor: 'pointer',
                          fontFamily: 'inherit',
                        }}
                        title={`פתח פרק מערכת מלא: ${system.nameHe}`}
                      >
                        📚 פרק מערכת
                      </button>
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                      {items.map((org) => {
                        const canon = org.canonicalId ? CANONICAL_STRUCTURES_MAP[org.canonicalId] : null;
                        return (
                          <button
                            key={org.id}
                            type="button"
                            className={`anatomy-lab-item ${activeOrganId === org.id ? 'active' : ''}`}
                            onClick={() => handleSelectOrgan(org.id)}
                          >
                            <span
                              className="layer-swatch"
                              style={{ background: system.color || '#38bdf8', width: 11, height: 11 }}
                            />
                            <div style={{ flex: 1, textAlign: 'right' }}>
                              <div style={{ fontSize: '0.8rem', fontWeight: 700 }}>
                                {org.nameHe.split(' (')[0]}
                              </div>
                              <div style={{ fontSize: '0.68rem', color: '#94a3b8' }}>
                                {canon?.latin || canon?.nameEn || org.id}
                              </div>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        <div className="gender-diff-card">
          <div style={{ fontSize: '0.8rem', fontWeight: 800, color: '#7dd3fc', display: 'flex', alignItems: 'center', gap: 6, marginBottom: 6 }}>
            <User size={14} /> {genderNotes.title}
          </div>
          <ul>
            {genderNotes.points.map((pt, idx) => (
              <li key={idx}>{pt}</li>
            ))}
          </ul>
        </div>
      </aside>

      {/* CENTER COLUMN: PURE HUMAN ANATOMY 2D FULL-BODY CANVAS */}
      <section className="anatomy-lab-center">
        <FullBodyAnatomyView
          gender={gender}
          onChangeGender={onChangeGender}
          bodyRegionId={bodyRegionId}
          onSelectBodyRegion={onSelectBodyRegion}
          physiologyRef={physiologyRef}
          interventionsRef={interventionsRef}
          scenario={scenario}
          viewContext="anatomy"
          showClinicalLens={activeShowClinicalLens}
          activeLayerId={sidebarTab === 'layers' ? activeLayerId : null}
          selectedOrganId={sidebarTab === 'organs' ? activeOrganId : null}
          onSelectOrgan={handleSelectOrgan}
          onOpenXRay={(lId) => onOpenXRayModal?.(lId || activeLayerId)}
          onOpenDeepArticle={(canonicalId) => openArticleDrawer('structure', canonicalId)}
        />
      </section>

      {/* LEFT COLUMN: PURE ANATOMY & HISTOLOGY TEXTBOOK INSPECTOR */}
      <aside className="panel anatomy-lab-inspector">
        <div className="panel-header" style={{ flexWrap: 'wrap', gap: 6 }}>
          <div className="panel-title">
            <BookOpen size={16} className="text-emerald" />
            <span>אנציקלופדיה אנטומית והיסטולוגית</span>
          </div>
          <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap', alignItems: 'center' }}>
            <button
              type="button"
              className="mini-chip"
              onClick={handleOpenCompare}
              style={{
                borderColor: 'rgba(129, 140, 248, 0.5)',
                background: 'rgba(99, 102, 241, 0.16)',
                color: '#c7d2fe',
                fontWeight: 700,
              }}
            >
              <Scale size={12} /> השוואה צד-לצד
            </button>
            {onOpenXRayModal && (
              <button
                type="button"
                className="mini-chip xray-accent"
                onClick={() => onOpenXRayModal(activeLayerId)}
              >
                <Scan size={12} /> סורק X-Ray
              </button>
            )}
            <button
              type="button"
              className={`mini-chip ${activeShowClinicalLens ? 'on' : ''}`}
              aria-pressed={activeShowClinicalLens}
              onClick={() => handleToggleClinicalLens()}
              title="עדשה קלינית אופציונלית — מציגה הקשר רפואי וטראומה רק בהפעלה יזומה"
              style={{
                fontSize: '0.68rem',
                borderColor: activeShowClinicalLens ? '#f59e0b' : 'rgba(148, 163, 184, 0.28)',
                background: activeShowClinicalLens ? 'rgba(245, 158, 11, 0.22)' : 'rgba(15, 23, 42, 0.6)',
                color: activeShowClinicalLens ? '#fde68a' : '#94a3b8',
              }}
            >
              <Link2 size={11} /> עדשה קלינית {activeShowClinicalLens ? 'פעילה' : 'כבויה'}
            </button>
          </div>
        </div>

        <div className="anatomy-lab-inspector-body">
          {/* 3-Level Reading Depth Switcher */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 8,
              background: 'rgba(15, 23, 42, 0.72)',
              border: '1px solid rgba(56, 189, 248, 0.22)',
              borderRadius: 10,
              padding: '6px 9px',
            }}
          >
            <span style={{ fontSize: '0.73rem', fontWeight: 700, color: '#94a3b8' }}>
              רמת עומק קריאה:
            </span>
            <div className="segmented" role="group" aria-label="בורר רמת עומק קריאה">
              {READING_DEPTH_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  className={activeReadingDepth === opt.id ? 'active' : ''}
                  onClick={() => handleReadingDepthChange(opt.id)}
                  style={{ fontSize: '0.72rem', padding: '3px 9px' }}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Primary Textbook Deep Article & 3D Atlas Launchers */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <button
              type="button"
              className="primary-btn"
              style={{
                width: '100%',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 7,
                padding: '9px 12px',
                background: 'linear-gradient(135deg, #0ea5e9, #2563eb)',
                borderRadius: 10,
                fontWeight: 800,
                fontSize: '0.82rem',
              }}
              onClick={() => openArticleDrawer('structure', activeArticleTargetId)}
            >
              <BookOpen size={15} />
              <span>📖 פתח מאמר עומק מלא (8 פרקים + בוחן)</span>
            </button>

            <div style={{ display: 'grid', gridTemplateColumns: onOpenAtlas3D ? '1fr 1fr' : '1fr', gap: 6 }}>
              {sidebarTab === 'organs' && activeOrganSystem && (
                <button
                  type="button"
                  className="mini-chip"
                  style={{
                    justifyContent: 'center',
                    padding: '7px 9px',
                    borderColor: `${activeOrganSystem.color || '#38bdf8'}66`,
                    background: `${activeOrganSystem.color || '#38bdf8'}18`,
                    color: '#f1f5f9',
                    fontWeight: 700,
                    fontSize: '0.74rem',
                  }}
                  onClick={() => openArticleDrawer('system', activeOrganSystem.id)}
                >
                  <BookMarked size={13} />
                  <span>📚 פרק מערכת מלא</span>
                </button>
              )}
              {onOpenAtlas3D && (
                <button
                  type="button"
                  className="mini-chip"
                  style={{
                    justifyContent: 'center',
                    padding: '7px 9px',
                    borderColor: 'rgba(129, 140, 248, 0.5)',
                    background: 'rgba(79, 70, 229, 0.2)',
                    color: '#e0e7ff',
                    fontWeight: 700,
                    fontSize: '0.74rem',
                    gridColumn: sidebarTab === 'organs' && activeOrganSystem ? undefined : '1 / -1',
                  }}
                  onClick={() => onOpenAtlas3D(sidebarTab === 'organs' ? activeOrgan?.canonicalId : null)}
                >
                  <Box size={13} />
                  <span>פתח באטלס 3D (112 מבנים)</span>
                </button>
              )}
            </div>
          </div>

          {sidebarTab === 'organs' && activeOrgan ? (
            <>
              <div className="xray-info-head">
                <span
                  className="layer-swatch"
                  style={{ background: activeOrganSystem?.color || '#38bdf8', width: 18, height: 18 }}
                />
                <div>
                  <h3 style={{ fontSize: '1.03rem', color: '#7dd3fc' }}>{activeOrgan.nameHe}</h3>
                  <div style={{ fontSize: '0.74rem', color: '#94a3b8' }}>
                    {activeOrganSystem ? `${activeOrganSystem.icon} ${activeOrganSystem.nameHe}` : ''}
                    {activeCanonical?.latin ? ` • ${activeCanonical.latin}` : ''}
                    {activeCanonical?.regionHe ? ` • ${activeCanonical.regionHe}` : ''}
                  </div>
                </div>
              </div>

              <div className="xray-section">
                <h4>📌 סקירה אנטומית ותפקיד בגוף</h4>
                <p>{organPreview.summary}</p>
              </div>

              {organPreview.anatomy && (
                <div className="xray-section">
                  <h4><Microscope size={14} /> מבנה אנטומי והיסטולוגי</h4>
                  <p>{organPreview.anatomy}</p>
                </div>
              )}

              {organPreview.physiology && (
                <div className="xray-section">
                  <h4><Activity size={14} /> פיזיולוגיה תקינה ומנגנון פעולה</h4>
                  <p>{organPreview.physiology}</p>
                  {organPreview.formula && (
                    <div className="bleed-profile-badge" style={{ marginTop: 6 }}>
                      📐 {organPreview.formula}
                    </div>
                  )}
                </div>
              )}

              {organPreview.keyMetrics.length > 0 && (
                <div className="xray-section">
                  <h4>📊 ערכים ומדדים פיזיולוגיים תקינים</h4>
                  <ul style={{ margin: 0, paddingRight: 16, fontSize: '0.76rem', color: '#cbd5e1', display: 'flex', flexDirection: 'column', gap: 3 }}>
                    {organPreview.keyMetrics.slice(0, 4).map((m, idx) => (
                      <li key={idx}>{typeof m === 'string' ? m : `${m.label || ''}: ${m.value || ''}`}</li>
                    ))}
                  </ul>
                </div>
              )}

              {/* STRICTLY OPT-IN CLINICAL LENS (HIDDEN BY DEFAULT!) */}
              {activeShowClinicalLens && (
                <details
                  className="xray-section"
                  style={{
                    borderColor: 'rgba(245, 158, 11, 0.38)',
                    background: 'rgba(120, 53, 15, 0.14)',
                  }}
                >
                  <summary
                    style={{
                      cursor: 'pointer',
                      fontWeight: 800,
                      fontSize: '0.8rem',
                      color: '#fde68a',
                      display: 'flex',
                      alignItems: 'center',
                      gap: 6,
                    }}
                  >
                    <AlertTriangle size={14} />
                    <span>🔗 עדשה קלינית — הקשר רפואי וטראומה (אופציונלי)</span>
                  </summary>
                  <div style={{ marginTop: 8, display: 'flex', flexDirection: 'column', gap: 6 }}>
                    {activeOrgan.clinicalNote && (
                      <p style={{ color: '#fde68a', fontWeight: 600, margin: 0 }}>{activeOrgan.clinicalNote}</p>
                    )}
                    {activeCanonical?.traumaRelevance && (
                      <p style={{ margin: 0, color: '#e2e8f0' }}>{activeCanonical.traumaRelevance}</p>
                    )}
                    {activeCanonical?.relatedCaseId && SCENARIOS[activeCanonical.relatedCaseId] && onStartCaseForRegion && (
                      <button
                        type="button"
                        className="mini-chip"
                        style={{
                          marginTop: 4,
                          justifyContent: 'center',
                          borderColor: 'rgba(245, 158, 11, 0.5)',
                          background: 'rgba(245, 158, 11, 0.16)',
                          color: '#fef3c7',
                        }}
                        onClick={() => {
                          const rel = SCENARIOS[activeCanonical.relatedCaseId];
                          onStartCaseForRegion(rel.bodyRegionId, rel.id);
                        }}
                      >
                        <Stethoscope size={13} /> פתח תרחיש קליני מקושר: {SCENARIOS[activeCanonical.relatedCaseId].shortTitle}
                      </button>
                    )}
                  </div>
                </details>
              )}
            </>
          ) : (
            <>
              <div className="xray-info-head">
                <span className="layer-swatch" style={{ background: activeLayer.color, width: 18, height: 18 }} />
                <div>
                  <h3 style={{ fontSize: '1.03rem', color: '#7dd3fc' }}>{activeLayer.nameHe}</h3>
                  <div style={{ fontSize: '0.74rem', color: '#94a3b8' }}>
                    {activeLayer.latin} • {activeLayer.categoryHe} • עומק {activeLayer.depthMm}
                  </div>
                </div>
              </div>

              <div className="xray-section">
                <h4><Microscope size={14} /> ארכיטקטורה היסטולוגית ({READING_DEPTH_OPTIONS.find((o) => o.id === activeReadingDepth)?.label})</h4>
                <p>{activeLayerHistology.byDepth[activeReadingDepth] || activeLayer.anatomyDetails}</p>
              </div>

              <div className="xray-section">
                <h4>🧬 סוגי תאים ומרכיבים מבניים</h4>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5, marginTop: 4 }}>
                  {activeLayerHistology.cellTypes.map((cell) => (
                    <span
                      key={cell}
                      style={{
                        fontSize: '0.71rem',
                        fontWeight: 700,
                        padding: '3px 8px',
                        borderRadius: 99,
                        background: 'rgba(56, 189, 248, 0.14)',
                        border: '1px solid rgba(56, 189, 248, 0.34)',
                        color: '#bae6fd',
                      }}
                    >
                      {cell}
                    </span>
                  ))}
                </div>
              </div>

              <div className="xray-section">
                <h4><Activity size={14} /> תפקיד פיזיולוגי בגוף התקין</h4>
                <p>{activeLayerHistology.physiology}</p>
              </div>

              {/* STRICTLY OPT-IN CLINICAL LENS FOR TISSUE LAYERS (HIDDEN BY DEFAULT!) */}
              {activeShowClinicalLens && (
                <details
                  className="xray-section"
                  style={{
                    borderColor: 'rgba(245, 158, 11, 0.38)',
                    background: 'rgba(120, 53, 15, 0.14)',
                  }}
                >
                  <summary
                    style={{
                      cursor: 'pointer',
                      fontWeight: 800,
                      fontSize: '0.8rem',
                      color: '#fde68a',
                      display: 'flex',
                      alignItems: 'center',
                      gap: 6,
                    }}
                  >
                    <AlertTriangle size={14} />
                    <span>🔗 עדשה קלינית — מאפייני פגיעה ורלוונטיות אזורית</span>
                  </summary>
                  <div style={{ marginTop: 8, display: 'flex', flexDirection: 'column', gap: 6, fontSize: '0.76rem' }}>
                    <p style={{ margin: 0 }}>{activeLayer.injuryCharacteristics}</p>
                    <p style={{ margin: 0, color: '#fde68a' }}>{activeLayer.firstAidGuidance}</p>
                    {activeRegion && (
                      <div style={{ borderTop: '1px solid rgba(148,163,184,0.2)', paddingTop: 6, color: '#cbd5e1' }}>
                        <strong>אזור גוף ({activeRegion.shortHe}):</strong> {activeRegion.arteryNameHe} • {activeRegion.nerveNameHe}
                      </div>
                    )}
                  </div>
                </details>
              )}
            </>
          )}
        </div>
      </aside>

      {/* DEEP TEXTBOOK ARTICLE DRAWER (8 CHAPTERS + SELF-TEST QUIZ) */}
      <DeepArticleDrawer
        isOpen={articleDrawer.isOpen}
        mode={articleDrawer.mode}
        targetId={articleDrawer.targetId}
        readingDepth={activeReadingDepth}
        onChangeReadingDepth={handleReadingDepthChange}
        showClinicalLens={activeShowClinicalLens}
        onToggleClinicalLens={handleToggleClinicalLens}
        onSelectStructure={handleSelectStructureFromDrawer}
        onClose={() => setArticleDrawer((prev) => ({ ...prev, isOpen: false }))}
      />

      {/* SIDE-BY-SIDE ANATOMY COMPARE STUDIO MODAL (10 COMPARISONS) */}
      <AnatomyCompareModal
        isOpen={compareModalOpen}
        initialStudyId={null}
        onClose={() => setCompareModalOpen(false)}
      />
    </div>
  );
}
