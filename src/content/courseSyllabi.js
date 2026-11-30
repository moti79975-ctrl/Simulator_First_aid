/**
 * src/content/courseSyllabi.js
 * סילבוס קורסים מודרך שלב-אחר-שלב (Guided Course Syllabi) לכל 9 מסלולי הלמידה:
 * - אנטומיה יסודית (רמה 1 — 8 שיעורים) ואנטומיה אקדמית (רמה 2 — 7 שיעורים) — טהור לחלוטין!
 * - פיזיולוגיה יסודית (רמה 1 — 7 שיעורים) ופיזיולוגיה מתקדמת (רמה 2 — 6 שיעורים) — טהור לחלוטין!
 * - פתולוגיה ואבחון קליני (6 שיעורים)
 * - עזרה ראשונה וחירום: אזרח (6 שיעורים), מע"ר (7 שיעורים), חובש (6 שיעורים), ALS (6 שיעורים)
 * כל שיעור משגר ישירות לפעולת הלימוד האמיתית (מאמר עומק 8 פרקים, מסע 3D, מעבדה חיה, השוואה, כרטיסיות FSRS, תרגיל בזק או תרחיש).
 */

export const COURSE_SYLLABI_BY_TRACK = {
  // =========================================================================
  // 1. ANATOMY LEVEL 1 — אנטומיה יסודית (12 מערכות הגוף)
  // =========================================================================
  anatomy_fundamentals: {
    trackId: 'anatomy_fundamentals',
    domain: 'anatomy',
    recommendedDepth: 'basic',
    headlineHe: 'מסלול לימוד מודרך — אנטומיה יסודית (8 שיעורים)',
    introHe:
      'למד את 12 מערכות גוף האדם בצורה מסודרת מהשלד והשרירים ועד הלב, הנשימה, המוח והאיברים הפנימיים. לחץ על "התחל שיעור" בכל שלב — המאמרים והמסעות ייפתחו ישירות וההתקדמות תישמר אוטומטית.',
    lessons: [
      {
        id: 'anat1_l1',
        step: 1,
        titleHe: 'שיעור 1 — מבנה השלד, העצמות והמפרקים',
        durationMin: 8,
        objectiveHe: 'הכרת שלד הציר ושלד הגפיים, תפקידי עמוד השדרה וכלוב הצלעות, וההבדל בין עצם צפופה לספוגית.',
        autoCompleteArticleId: 'skeletal',
        primaryAction: {
          type: 'system_article',
          targetId: 'skeletal',
          labelHe: '📖 פתח פרק מערכת השלד (8 פרקים)',
        },
        secondaryAction: {
          type: 'compare',
          targetId: 'compact_vs_spongy_bone',
          labelHe: '⚖️ עצם צפופה מול ספוגית',
        },
      },
      {
        id: 'anat1_l2',
        step: 2,
        titleHe: 'שיעור 2 — העור, 10 שכבות הרקמה ומערכת השרירים',
        durationMin: 8,
        objectiveHe: 'היכרות עם שכבות האפידרמיס, הדרמיס, הפאשיה ושלושת סוגי רקמת השריר (שלד, לב וחלק) במודל 2D.',
        autoCompleteArticleId: 'muscular',
        primaryAction: {
          type: 'system_article',
          targetId: 'muscular',
          labelHe: '📖 פתח פרק מערכת השרירים',
        },
        secondaryAction: {
          type: 'anatomy2d',
          targetId: 'skin_envelope',
          labelHe: '🧬 חקור 10 שכבות רקמה ב-2D',
        },
      },
      {
        id: 'anat1_l3',
        step: 3,
        titleHe: 'שיעור 3 — הלב ומחזור הדם + מסע טיפת דם ב-3D',
        durationMin: 10,
        objectiveHe: 'הבנת 4 מדורי הלב, 4 המסתמים, המחזור הקטן והגדול — כולל סיור תלת-ממדי מודרך ב-9 תחנות.',
        autoCompleteArticleId: 'heart',
        primaryAction: {
          type: 'structure_article',
          targetId: 'heart',
          labelHe: '📖 קרא מאמר עומק: הלב',
        },
        secondaryAction: {
          type: 'journey3d',
          targetId: 'blood_drop_circulation',
          labelHe: '🗺️ מסע 3D: טיפת דם (9 תחנות)',
        },
      },
      {
        id: 'anat1_l4',
        step: 4,
        titleHe: 'שיעור 4 — מערכת הנשימה, הסרעפת וחילוף הגזים',
        durationMin: 9,
        objectiveHe: 'מבנה קנה הנשימה, הסימפונות, נאדיות הריאה, ההבדל בין ריאה ימין לשמאל ומסלול מולקולת החמצן.',
        autoCompleteArticleId: 'lungs',
        primaryAction: {
          type: 'structure_article',
          targetId: 'lungs',
          labelHe: '📖 קרא מאמר עומק: הריאות',
        },
        secondaryAction: {
          type: 'journey3d',
          targetId: 'oxygen_molecule_path',
          labelHe: '🗺️ מסע 3D: מולקולת חמצן',
        },
      },
      {
        id: 'anat1_l5',
        step: 5,
        titleHe: 'שיעור 5 — המוח, חוט השדרה ואיברי החושים',
        durationMin: 10,
        objectiveHe: 'הכרת אונות המוח, המוחון, גזע המוח, קרומי המוח וחלוקת מערכת העצבים המרכזית וההיקפית.',
        autoCompleteArticleId: 'brain',
        primaryAction: {
          type: 'structure_article',
          targetId: 'brain',
          labelHe: '📖 קרא מאמר עומק: המוח',
        },
        secondaryAction: {
          type: 'journey3d',
          targetId: 'neural_reflex_pathway',
          labelHe: '🗺️ מסע 3D: קשת רפלקס עצבית',
        },
      },
      {
        id: 'anat1_l6',
        step: 6,
        titleHe: 'שיעור 6 — מערכת העיכול, הכבד ומערכת השתן',
        durationMin: 9,
        objectiveHe: 'מסלול המזון מהפה למעי, תפקידי הכבד והלבלב, ומבנה הכליות והנפרון כמסנני הדם.',
        autoCompleteArticleId: 'digestive',
        primaryAction: {
          type: 'system_article',
          targetId: 'digestive',
          labelHe: '📖 פתח פרק מערכת העיכול',
        },
        secondaryAction: {
          type: 'journey3d',
          targetId: 'digestive_absorption_journey',
          labelHe: '🗺️ מסע 3D: מסלול העיכול',
        },
      },
      {
        id: 'anat1_l7',
        step: 7,
        titleHe: 'שיעור 7 — המערכת האנדוקרינית, הלימפה והרבייה',
        durationMin: 8,
        objectiveHe: 'ציר היפותלמוס-היפופיזה, בלוטת התריס והאדרנל, מבנה בלוטות הלימפה והטחול וההבדלים בין זכר לנקבה.',
        autoCompleteArticleId: 'endocrine',
        primaryAction: {
          type: 'system_article',
          targetId: 'endocrine',
          labelHe: '📖 פתח פרק המערכת האנדוקרינית',
        },
        secondaryAction: {
          type: 'compare',
          targetId: 'male_vs_female_anatomy',
          labelHe: '⚖️ השוואה: אנטומיית זכר מול נקבה',
        },
      },
      {
        id: 'anat1_l8',
        step: 8,
        titleHe: 'שיעור 8 — סיכום, שינון חכם ובחינת זיהוי מרחבי',
        durationMin: 10,
        objectiveHe: 'קיבוע כל 12 המערכות בזיכרון ארוך-טווח באמצעות כרטיסיות FSRS, תרגיל בזק וזיהוי איברים ב-3D.',
        primaryAction: {
          type: 'fsrs',
          targetId: 'anatomy',
          labelHe: '🧠 תרגל 32 כרטיסיות אנטומיה (FSRS)',
        },
        secondaryAction: {
          type: 'atlas_quiz',
          targetId: 'atlas3d',
          labelHe: '🎯 חידון זיהוי Pin & Identify ב-3D',
        },
      },
    ],
  },

  // =========================================================================
  // 2. ANATOMY LEVEL 2 — אנטומיה אקדמית
  // =========================================================================
  anatomy_academic: {
    trackId: 'anatomy_academic',
    domain: 'anatomy',
    recommendedDepth: 'academic',
    headlineHe: 'מסלול לימוד מודרך — אנטומיה אקדמית מעמיקה (7 שיעורים)',
    introHe:
      'התעמקות בגבולות טופוגרפיים, היסטולוגיה מיקרוסקופית, אספקת דם עורקית/ורידית/לימפטית, עצבוב וחתכי הדמיה אקסיאליים ברמת אקדמיה.',
    lessons: [
      {
        id: 'anat2_l1',
        step: 1,
        titleHe: 'שיעור 1 — טופוגרפיה של המדיאסטינום והעורקים הכליליים',
        durationMin: 12,
        objectiveHe: 'גבולות קדמי/אחורי/צידי של הלב, מהלך עורקי LAD/LCx/RCA וניקוז ה-Coronary Sinus.',
        autoCompleteArticleId: 'coronary_arteries',
        primaryAction: {
          type: 'structure_article',
          targetId: 'coronary_arteries',
          labelHe: '📖 מאמר אקדמי: העורקים הכליליים',
        },
        secondaryAction: {
          type: 'compare',
          targetId: 'artery_vs_vein_vs_capillary',
          labelHe: '⚖️ השוואת דופן עורק / וריד / נים',
        },
      },
      {
        id: 'anat2_l2',
        step: 2,
        titleHe: 'שיעור 2 — היסטולוגיה של ממברנת הנאדית והפלאורה',
        durationMin: 10,
        objectiveHe: 'תאי פנאומוציטים Type I & II, ייצור סרפקטנט, המחסום האלוואולרי-קפילרי (0.5 מיקרון) וגבולות הריאה.',
        autoCompleteArticleId: 'alveoli_micro',
        primaryAction: {
          type: 'structure_article',
          targetId: 'alveoli_micro',
          labelHe: '📖 מאמר אקדמי: נאדיות הריאה',
        },
        secondaryAction: {
          type: 'compare',
          targetId: 'right_lung_vs_left_lung',
          labelHe: '⚖️ ריאה ימין מול שמאל',
        },
      },
      {
        id: 'anat2_l3',
        step: 3,
        titleHe: 'שיעור 3 — גזע המוח, עצב תועה (CN X) ועצב הסרעפת (C3–C5)',
        durationMin: 12,
        objectiveHe: 'גרעינים קרניאליים בגזע המוח, מהלך עצב הוואגוס בחזה ובבטן ומעצבוב הסרעפת.',
        autoCompleteArticleId: 'cranial_nerves_vagus',
        primaryAction: {
          type: 'structure_article',
          targetId: 'cranial_nerves_vagus',
          labelHe: '📖 מאמר אקדמי: עצב התועה (CN X)',
        },
        secondaryAction: {
          type: 'compare',
          targetId: 'sympathetic_vs_parasympathetic',
          labelHe: '⚖️ סימפתטי מול פאראסימפתטי',
        },
      },
      {
        id: 'anat2_l4',
        step: 4,
        titleHe: 'שיעור 4 — רטרופריטונאום, מערכת הפורטל והנפרון',
        durationMin: 12,
        objectiveHe: 'אספקת הדם הכפולה של הכבד (Hepatic Artery + Portal Vein), אונית הכבד ומבנה הגלומרולוס והפודוציטים.',
        autoCompleteArticleId: 'nephron_micro',
        primaryAction: {
          type: 'structure_article',
          targetId: 'nephron_micro',
          labelHe: '📖 מאמר אקדמי: הנפרון',
        },
        secondaryAction: {
          type: 'structure_article',
          targetId: 'liver',
          labelHe: '📖 מאמר אקדמי: הכבד',
        },
      },
      {
        id: 'anat2_l5',
        step: 5,
        titleHe: 'שיעור 5 — עמוד השדרה, מקלעות עצבים ומבנה מפרקים',
        durationMin: 10,
        objectiveHe: 'הבדלים מורפולוגיים בין חוליות צוואר, חזה ומותן ומהלך מקלעת הזרוע (C5–T1) ועצב השת.',
        autoCompleteArticleId: 'brachial_plexus',
        primaryAction: {
          type: 'structure_article',
          targetId: 'brachial_plexus',
          labelHe: '📖 מאמר אקדמי: מקלעת הזרוע',
        },
        secondaryAction: {
          type: 'compare',
          targetId: 'cervical_thoracic_lumbar_vertebrae',
          labelHe: '⚖️ השוואת חוליות צוואר / חזה / מותן',
        },
      },
      {
        id: 'anat2_l6',
        step: 6,
        titleHe: 'שיעור 6 — חתכי CT/MRI אקסיאליים ואטלס 3D',
        durationMin: 10,
        objectiveHe: 'זיהוי קשרים מרחביים בחתכים אקסיאליים בראש, צוואר, חזה, בטן ואגן בתוך האטלס התלת-ממדי.',
        primaryAction: {
          type: 'atlas3d',
          targetId: 'aorta',
          labelHe: '🧊 פתח אטלס 3D וחתכי CT/MRI',
        },
        secondaryAction: {
          type: 'compare',
          targetId: 'cns_vs_pns',
          labelHe: '⚖️ השוואת CNS מול PNS',
        },
      },
      {
        id: 'anat2_l7',
        step: 7,
        titleHe: 'שיעור 7 — תרגיל שליפה מהירה (60 שנ׳) וחזרת FSRS',
        durationMin: 8,
        objectiveHe: 'בדיקת שליטה מלאה בגבולות, אספקת דם, עצבוב והיסטולוגיה של 12 המערכות.',
        primaryAction: {
          type: 'drill',
          targetId: 'anatomy_pure',
          labelHe: '⚡ התחל תרגיל בזק אנטומיה (60 שנ׳)',
        },
        secondaryAction: {
          type: 'fsrs',
          targetId: 'anatomy',
          labelHe: '🧠 המשך בכרטיסיות FSRS אנטומיה',
        },
      },
    ],
  },

  // =========================================================================
  // 3. PHYSIOLOGY LEVEL 1 — פיזיולוגיה יסודית (6 מעבדות תפקודיות)
  // =========================================================================
  physiology_core: {
    trackId: 'physiology_core',
    domain: 'physiology',
    recommendedDepth: 'basic',
    headlineHe: 'מסלול לימוד מודרך — פיזיולוגיה של גוף האדם (7 שיעורים)',
    introHe:
      'למד כיצד גוף האדם מתפקד במצב תקין דרך 6 מעבדות סימולציה חיות — שחק עם המשתנים, צפה בעקומות משתנות בזמן אמת וענה על שאלות הניבוי.',
    lessons: [
      {
        id: 'phys1_l1',
        step: 1,
        titleHe: 'שיעור 1 — מחזור הלב: דיאגרמת Wiggers וחוק Frank-Starling',
        durationMin: 10,
        objectiveHe: 'הבנת הקשר בין עומס קדם (Preload), נפח פעימה (SV), מקטע פליטה (EF) וקולות הלב S1/S2.',
        primaryAction: {
          type: 'physiology_lab',
          targetId: 'cardio',
          labelHe: '🧪 פתח מעבדה 1: לב ומחזור הדם',
        },
        secondaryAction: {
          type: 'structure_article',
          targetId: 'cardiac_conduction',
          labelHe: '📖 קרא על מערכת ההולכה בלב',
        },
      },
      {
        id: 'phys1_l2',
        step: 2,
        titleHe: 'שיעור 2 — מכניקת הנשימה, ספירומטריה וחמצון בדם',
        durationMin: 10,
        objectiveHe: 'הבחנה בין אוורור כולל (V_E) לאוורור נאדיתי (V_A) והבנת קשירת החמצן להמוגלובין (אפקט בוהר).',
        primaryAction: {
          type: 'physiology_lab',
          targetId: 'respiratory',
          labelHe: '🧪 פתח מעבדה 2: נשימה וחילוף גזים',
        },
        secondaryAction: {
          type: 'compare',
          targetId: 'arterial_vs_venous_blood',
          labelHe: '⚖️ דם עורקי מול דם ורידי',
        },
      },
      {
        id: 'phys1_l3',
        step: 3,
        titleHe: 'שיעור 3 — הכליה, קצב הסינון (GFR) ואיזון חומצה-בסיס',
        durationMin: 10,
        objectiveHe: 'כיצד הנפרון שומר על GFR יציב (~125 מ״ל/דקה), כיצד ADH מרכז שתן וכיצד נשמר pH תקין (7.35–7.45).',
        primaryAction: {
          type: 'physiology_lab',
          targetId: 'renal',
          labelHe: '🧪 פתח מעבדה 3: כליה ו-pH',
        },
        secondaryAction: {
          type: 'structure_article',
          targetId: 'kidneys',
          labelHe: '📖 קרא מאמר עומק: הכליות',
        },
      },
      {
        id: 'phys1_l4',
        step: 4,
        titleHe: 'שיעור 4 — פוטנציאל פעולה עצבי והולכה קופצנית',
        durationMin: 9,
        objectiveHe: 'עקרון הכול-או-כלום בסף -55 mV, פתיחת תעלות Na⁺ ו-K⁺ והשפעת מעטפת המיאלין על מהירות ההולכה.',
        primaryAction: {
          type: 'physiology_lab',
          targetId: 'neuro',
          labelHe: '🧪 פתח מעבדה 4: נוירופיזיולוגיה',
        },
        secondaryAction: {
          type: 'system_article',
          targetId: 'nervous',
          labelHe: '📖 פתח פרק מערכת העצבים',
        },
      },
      {
        id: 'phys1_l5',
        step: 5,
        titleHe: 'שיעור 5 — משוב אינסולין-גלוקגון וויסות חום הגוף',
        durationMin: 9,
        objectiveHe: 'לולאות משוב שלילי לשמירת גלוקוז (70–100 mg/dL) וויסות טמפרטורה בהיפותלמוס.',
        primaryAction: {
          type: 'physiology_lab',
          targetId: 'endocrine',
          labelHe: '🧪 פתח מעבדה 5: אנדוקרינולוגיה',
        },
        secondaryAction: {
          type: 'structure_article',
          targetId: 'pancreatic_islets',
          labelHe: '📖 מאמר עומק: איי לנגרהנס',
        },
      },
      {
        id: 'phys1_l6',
        step: 6,
        titleHe: 'שיעור 6 — המטולוגיה, מערכת החיסון והמוסטזיס תקין',
        durationMin: 8,
        objectiveHe: 'הובלת חמצן, בקרת EPO, פעילות תאי חיסון ואיזון עדין בין קרישה פיזיולוגית לפיברינוליזה.',
        primaryAction: {
          type: 'physiology_lab',
          targetId: 'hematology',
          labelHe: '🧪 פתח מעבדה 6: המטולוגיה',
        },
        secondaryAction: {
          type: 'compare',
          targetId: 'innate_vs_adaptive_immunity',
          labelHe: '⚖️ חיסון מולד מול נרכש',
        },
      },
      {
        id: 'phys1_l7',
        step: 7,
        titleHe: 'שיעור 7 — איחוד החומר: כרטיסיות FSRS ותרגיל בזק',
        durationMin: 10,
        objectiveHe: 'קיבוע כלל המנגנונים ההומאוסטטיים באמצעות 24 כרטיסיות פיזיולוגיה ותרגיל בזק.',
        primaryAction: {
          type: 'fsrs',
          targetId: 'physiology',
          labelHe: '🧠 תרגל 24 כרטיסיות פיזיולוגיה',
        },
        secondaryAction: {
          type: 'drill',
          targetId: 'physiology_pure',
          labelHe: '⚡ תרגיל בזק פיזיולוגיה (60 שנ׳)',
        },
      },
    ],
  },

  // =========================================================================
  // 4. PHYSIOLOGY LEVEL 2 — פיזיולוגיה מתקדמת (משוואות ובקרה)
  // =========================================================================
  physiology_advanced: {
    trackId: 'physiology_advanced',
    domain: 'physiology',
    recommendedDepth: 'academic',
    headlineHe: 'מסלול לימוד מודרך — פיזיולוגיה מתקדמת ומשוואות (6 שיעורים)',
    introHe:
      'ניתוח כמותי מעמיק של משוואות פיזיקליות-ביולוגיות: פואזיי, פיק, היל, סטרלינג, נרנסט והנדרסון-הסלבאך.',
    lessons: [
      {
        id: 'phys2_l1',
        step: 1,
        titleHe: 'שיעור 1 — המודינמיקה כמותית: MAP = CO × SVR וחוק פואזיי',
        durationMin: 12,
        objectiveHe: 'בחינת תגובת SV ו-EF לשינויי Afterload וכוויצות בגרף Frank-Starling ו-Wiggers.',
        primaryAction: {
          type: 'physiology_lab',
          targetId: 'cardio',
          labelHe: '🧪 נתח עקומות לב (רמה אקדמית)',
        },
        secondaryAction: {
          type: 'structure_article',
          targetId: 'aorta',
          labelHe: '📖 אפקט ווינדקסל באבי העורקים',
        },
      },
      {
        id: 'phys2_l2',
        step: 2,
        titleHe: 'שיעור 2 — משוואת היל (P50), אפקט בוהר וחוק פיק',
        durationMin: 12,
        objectiveHe: 'כיצד pH, PaCO₂, טמפרטורה ו-2,3-BPG מזיזים את P50 ומגדילים פריקת חמצן לשרירים.',
        primaryAction: {
          type: 'physiology_lab',
          targetId: 'respiratory',
          labelHe: '🧪 מעבדת עקומת O₂-Hb ובוהר',
        },
        secondaryAction: {
          type: 'structure_article',
          targetId: 'alveoli_micro',
          labelHe: '📖 דיפוזיית גזים בנאדית',
        },
      },
      {
        id: 'phys2_l3',
        step: 3,
        titleHe: 'שיעור 3 — כוחות סטרלינג בגלומרולוס ומשוואת הנדרסון-הסלבאך',
        durationMin: 12,
        objectiveHe: 'השפעת טונוס עורקיק מביא/מוציא על NFP ו-GFR וחישוב pH מעליית/ירידת HCO₃⁻ ו-PaCO₂.',
        primaryAction: {
          type: 'physiology_lab',
          targetId: 'renal',
          labelHe: '🧪 מעבדת GFR, RAAS ו-pH',
        },
        secondaryAction: {
          type: 'structure_article',
          targetId: 'nephron_micro',
          labelHe: '📖 מנגנון זרם נגדי בנפרון',
        },
      },
      {
        id: 'phys2_l4',
        step: 4,
        titleHe: 'שיעור 4 — משוואת נרנסט, מוליכויות gNa/gK וצימוד עירור-התכווצות',
        durationMin: 11,
        objectiveHe: 'כיצד שינוי [K⁺] חוץ-תאי משנה את פוטנציאל המנוחה והסף העצבי בזמן אמת.',
        primaryAction: {
          type: 'physiology_lab',
          targetId: 'neuro',
          labelHe: '🧪 אוסילוסקופ תעלות יונים ונרנסט',
        },
        secondaryAction: {
          type: 'compare',
          targetId: 'skeletal_cardiac_smooth_muscle',
          labelHe: '⚖️ מנגנון התכווצות ב-3 סוגי שריר',
        },
      },
      {
        id: 'phys2_l5',
        step: 5,
        titleHe: 'שיעור 5 — קינטיקת גלוקוז-אינסולין ורגישות רקמות',
        durationMin: 10,
        objectiveHe: 'השוואת תגובת תאי β ו-α לעומס פחמימות, פעילות גופנית ושינויי רגישות לאינסולין.',
        primaryAction: {
          type: 'physiology_lab',
          targetId: 'endocrine',
          labelHe: '🧪 סימולציית משוב אנדוקריני',
        },
      },
      {
        id: 'phys2_l6',
        step: 6,
        titleHe: 'שיעור 6 — בחינת שליטה כמותית: תרגיל בזק וכרטיסיות FSRS',
        durationMin: 10,
        objectiveHe: 'שליפת נוסחאות, ערכי נורמה וניבויים פיזיולוגיים תחת זמני מבחן.',
        primaryAction: {
          type: 'drill',
          targetId: 'physiology_pure',
          labelHe: '⚡ תרגיל בזק משוואות (60 שנ׳)',
        },
        secondaryAction: {
          type: 'fsrs',
          targetId: 'physiology',
          labelHe: '🧠 שינון FSRS פיזיולוגיה',
        },
      },
    ],
  },

  // =========================================================================
  // 5. PATHOLOGY & CLINICAL DIAGNOSTICS — פתולוגיה ואבחון קליני
  // =========================================================================
  pathology_clinical: {
    trackId: 'pathology_clinical',
    domain: 'pathology',
    recommendedDepth: 'student',
    headlineHe: 'מסלול לימוד מודרך — פתולוגיה ואבחון קליני (6 שיעורים)',
    introHe:
      'מעבר מהפיזיולוגיה התקינה להבנת מנגנוני מחלה, פתופיזיולוגיית הלם, פיענוח 9 קצבי אק״ג והאזנה ל-8 קולות לב וריאה.',
    lessons: [
      {
        id: 'path1_l1',
        step: 1,
        titleHe: 'שיעור 1 — אטלס 8 הפתולוגיות: תקין מול פתולוגי',
        durationMin: 12,
        objectiveHe: 'השוואת אטיולוגיה, מנגנון פתופיזיולוגי וממצאי הדמיה ב-8 מצבי מחלה מרכזיים.',
        primaryAction: {
          type: 'pathology_tab',
          targetId: 'explorer',
          labelHe: '🔬 פתח אטלס 8 הפתולוגיות',
        },
      },
      {
        id: 'path1_l2',
        step: 2,
        titleHe: 'שיעור 2 — פתופיזיולוגיית הלם, פיצוי ו״משולש המוות״',
        durationMin: 12,
        objectiveHe: 'הבנת הקריסה ההמודינמית, היפותרמיה, חמצת וקואגולופתיה במיקרוסקופ וסימולטור ההלם.',
        primaryAction: {
          type: 'pathology_tab',
          targetId: 'shock_lab',
          labelHe: '🩸 פתח מעבדת פתופיזיולוגיית הלם',
        },
        secondaryAction: {
          type: 'drill',
          targetId: 'shock',
          labelHe: '⚡ תרגיל בזק שלבי הלם',
        },
      },
      {
        id: 'path1_l3',
        step: 3,
        titleHe: 'שיעור 3 — פיענוח 9 קצבי אק״ג (Lead II) חיים',
        durationMin: 12,
        objectiveHe: 'זיהוי קצב סינוס, AFib, SVT, STEMI, VT, VF ואסיסטולה לפי גלי P, רוחב QRS ומקטע ST.',
        primaryAction: {
          type: 'pathology_tab',
          targetId: 'diagnostics',
          labelHe: '📈 פתח אטלס אק״ג (9 קצבים)',
        },
        secondaryAction: {
          type: 'drill',
          targetId: 'ecg',
          labelHe: '⚡ תרגיל זיהוי אק״ג (60 שנ׳)',
        },
      },
      {
        id: 'path1_l4',
        step: 4,
        titleHe: 'שיעור 4 — האזנה בסטטוסקופ: 8 קולות לב וריאה',
        durationMin: 10,
        objectiveHe: 'זיהוי צפצופים (Wheezing), חרחורים (Crackles), סטרידור, היעדר כניסת אוויר וקולות לב עמומים.',
        primaryAction: {
          type: 'pathology_tab',
          targetId: 'diagnostics',
          labelHe: '🩺 פתח סטודיו האזנה בסטטוסקופ',
        },
      },
      {
        id: 'path1_l5',
        step: 5,
        titleHe: 'שיעור 5 — שינון מרווח FSRS לפתולוגיה ואבחון',
        durationMin: 8,
        objectiveHe: 'חזרה מרווחת על 16 כרטיסיות פתולוגיה, מנגנונים, אק״ג והאזנה.',
        primaryAction: {
          type: 'fsrs',
          targetId: 'pathology',
          labelHe: '🧠 תרגל 16 כרטיסיות פתולוגיה',
        },
      },
      {
        id: 'path1_l6',
        step: 6,
        titleHe: 'שיעור 6 — סיכום פתולוגיה ב-3D (עדשה קלינית)',
        durationMin: 8,
        objectiveHe: 'צפייה בשכבות פתולוגיה על גבי מודל התלת-ממד לחיבור בין אנטומיה לפתולוגיה.',
        primaryAction: {
          type: 'atlas3d',
          targetId: 'lungs',
          labelHe: '🧊 צפה במודל התלת-ממדי',
        },
      },
    ],
  },

  // =========================================================================
  // 6. FIRST AID LEVEL 1 — אזרח / נאמן עזרה ראשונה (22 ש׳)
  // =========================================================================
  citizen: {
    trackId: 'citizen',
    domain: 'first_aid',
    recommendedDepth: 'basic',
    headlineHe: 'מסלול מעשי — רמה 1: אזרח / נאמן עזרה ראשונה (6 שיעורים)',
    introHe:
      'הצעדים מצילי החיים הראשונים שכל אזרח חייב לשלוט בהם: הזעקת 101, החייאה ו-AED, חנק (AHA 2025), עצירת דימום ואפיפן.',
    lessons: [
      {
        id: 'fa1_l1',
        step: 1,
        titleHe: 'שיעור 1 — דום לב, החייאת ידיים ושימוש ב-AED',
        durationMin: 10,
        objectiveHe: 'זיהוי חוסר הכרה ונשימה, קריאה ל-101, עיסויי חזה איכותיים והפעלת דפיברילטור AED.',
        primaryAction: {
          type: 'emergency_case',
          targetId: 'cpr_vf',
          labelHe: '⚡ תרגל תרחיש: דום לב + AED (VF)',
        },
      },
      {
        id: 'fa1_l2',
        step: 2,
        titleHe: 'שיעור 2 — השתנקות (חנק מגוף זר) לפי הנחיות AHA 2025',
        durationMin: 8,
        objectiveHe: 'ביצוע 5 טפיחות בין השכמות לסירוגין עם 5 לחיצות בטן (היימליך) במבוגר ובתינוק.',
        primaryAction: {
          type: 'emergency_case',
          targetId: 'choking_airway',
          labelHe: '🫁 תרגל תרחיש: חנק מבוגר (AHA 2025)',
        },
        secondaryAction: {
          type: 'emergency_case',
          targetId: 'choking_infant',
          labelHe: '👶 תרגל חנק תינוק',
        },
      },
      {
        id: 'fa1_l3',
        step: 3,
        titleHe: 'שיעור 3 — עצירת דימום חיצוני בלחץ ישיר ותחבושת',
        durationMin: 10,
        objectiveHe: 'כפפות (BSI), הנחת גזה, לחץ ישיר רציף מבלי להסיר גזה ספוגה וחבישה אישית.',
        primaryAction: {
          type: 'trauma_case',
          targetId: 'venous_forearm',
          labelHe: '🩹 תרגל תרחיש: דימום ורידי באמה',
        },
      },
      {
        id: 'fa1_l4',
        step: 4,
        titleHe: 'שיעור 4 — שוק אנפילקטי והזרקת אפיפן (EpiPen)',
        durationMin: 8,
        objectiveHe: 'זיהוי תגובה אלרגית מסכנת חיים והזרקת אדרנלין לשריר הירך הצדדי.',
        primaryAction: {
          type: 'emergency_case',
          targetId: 'anaphylaxis_epipen',
          labelHe: '💉 תרגל תרחיש: אנפילקסיס ואפיפן',
        },
      },
      {
        id: 'fa1_l5',
        step: 5,
        titleHe: 'שיעור 5 — זיהוי שבץ מוחי (FAST) והתעלפות',
        durationMin: 8,
        objectiveHe: 'בדיקת FAST מהירה, תיעוד שעת הופעת תסמינים ופינוי דחוף.',
        primaryAction: {
          type: 'emergency_case',
          targetId: 'stroke_fast',
          labelHe: '🧠 תרגל תרחיש: שבץ מוחי (FAST)',
        },
      },
      {
        id: 'fa1_l6',
        step: 6,
        titleHe: 'שיעור 6 — שינון עקרונות יסוד בכרטיסיות FSRS',
        durationMin: 8,
        objectiveHe: 'חזרה מרווחת על פרוטוקולי עזרה ראשונה בסיסיים ותרגיל בזק.',
        primaryAction: {
          type: 'fsrs',
          targetId: 'first_aid',
          labelHe: '🧠 תרגל כרטיסיות עזרה ראשונה',
        },
        secondaryAction: {
          type: 'drill',
          targetId: 'first_aid_protocols',
          labelHe: '⚡ תרגיל בזק פרוטוקולים (60 שנ׳)',
        },
      },
    ],
  },

  // =========================================================================
  // 7. FIRST AID LEVEL 2 — מגיש עזרה ראשונה מע"ר (44–60 ש׳)
  // =========================================================================
  mear: {
    trackId: 'mear',
    domain: 'first_aid',
    recommendedDepth: 'student',
    headlineHe: 'מסלול מעשי — רמה 2: מגיש עזרה ראשונה מע״ר (7 שיעורים)',
    introHe:
      'שליטה מלאה בפרוטוקול SABCDE, חוסם עורקים CAT, חבישה אוטמת בחזה, דחיסת פצע, תשאול SAMPLE ודיווח MIST ל-101.',
    lessons: [
      {
        id: 'fa2_l1',
        step: 1,
        titleHe: 'שיעור 1 — דימום עורקי פורץ והנחת חוסם עורקים CAT',
        durationMin: 12,
        objectiveHe: 'הנחת CAT 5–7 ס״מ פרוקסימלית לפצע (לא על מפרק), הידוק 3/3, רישום שעה ושמיכת מילוט.',
        primaryAction: {
          type: 'trauma_case',
          targetId: 'arterial_forearm',
          labelHe: '🩸 תרגל תרחיש: דימום עורקי באמה',
        },
        secondaryAction: {
          type: 'drill',
          targetId: 'cat',
          labelHe: '⚡ תרגיל בזק CAT — מותר או אסור?',
        },
      },
      {
        id: 'fa2_l2',
        step: 2,
        titleHe: 'שיעור 2 — פצע חזה יונק וחבישה אוטמת 3-צדדית',
        durationMin: 10,
        objectiveHe: 'זיהוי פצע חזה חודר, אטימה ב-Vented Chest Seal ומניעת חזה אוויר בלחץ.',
        primaryAction: {
          type: 'trauma_case',
          targetId: 'chest_penetrating',
          labelHe: '🛡️ תרגל תרחיש: פצע חזה חודר',
        },
      },
      {
        id: 'fa2_l3',
        step: 3,
        titleHe: 'שיעור 3 — דימום צווארי ודחיסת פצע (אזור אסור ל-CAT!)',
        durationMin: 10,
        objectiveHe: 'ביצוע Wound Packing המוסטטי ולחץ ישיר רציף ללא שימוש בחוסם עורקים.',
        primaryAction: {
          type: 'trauma_case',
          targetId: 'neck_carotid',
          labelHe: '🩹 תרגל תרחיש: דימום עורקי בצוואר',
        },
      },
      {
        id: 'fa2_l4',
        step: 4,
        titleHe: 'שיעור 4 — כוויה תרמית וקירור נכון בשטח',
        durationMin: 8,
        objectiveHe: 'קירור במים פושרים (לעולם לא קרח), חבישה רפויה ושמירת חום גוף.',
        primaryAction: {
          type: 'trauma_case',
          targetId: 'thermal_burn_arm_torso',
          labelHe: '🔥 תרגל תרחיש: כוויה תרמית',
        },
      },
      {
        id: 'fa2_l5',
        step: 5,
        titleHe: 'שיעור 5 — אוטם בשריר הלב (STEMI) והתקף אסתמה',
        durationMin: 10,
        objectiveHe: 'זיהוי כאב חזה איסכמי, אספירין, הכנת AED וניהול התקף אסתמה חריף.',
        primaryAction: {
          type: 'emergency_case',
          targetId: 'acs_stemi',
          labelHe: '❤️ תרגל תרחיש: אוטם חד (STEMI)',
        },
        secondaryAction: {
          type: 'emergency_case',
          targetId: 'asthma_attack',
          labelHe: '💨 תרגל התקף אסתמה',
        },
      },
      {
        id: 'fa2_l6',
        step: 6,
        titleHe: 'שיעור 6 — מינון יתר אופיואידים (נלוקסון) והיפוגליקמיה',
        durationMin: 9,
        objectiveHe: 'זיהוי דיכוי נשימתי ואישוני סיכה (נלוקסון) והבדלה מהיפוגליקמיה.',
        primaryAction: {
          type: 'emergency_case',
          targetId: 'opioid_overdose',
          labelHe: '💊 תרגל תרחיש: מינון יתר אופיואידים',
        },
        secondaryAction: {
          type: 'emergency_case',
          targetId: 'hypoglycemia_dka',
          labelHe: '🍬 תרגל היפוגליקמיה',
        },
      },
      {
        id: 'fa2_l7',
        step: 7,
        titleHe: 'שיעור 7 — סיכום מע״ר: כרטיסיות FSRS ותרגיל CAT',
        durationMin: 10,
        objectiveHe: 'בדיקת מוכנות SABCDE ושינון כללי הפרוטוקול ב-FSRS.',
        primaryAction: {
          type: 'fsrs',
          targetId: 'first_aid',
          labelHe: '🧠 כרטיסיות FSRS עזרה ראשונה',
        },
        secondaryAction: {
          type: 'drill',
          targetId: 'first_aid_protocols',
          labelHe: '⚡ תרגיל בזק פרוטוקולים',
        },
      },
    ],
  },

  // =========================================================================
  // 8. FIRST AID LEVEL 3 — חובש רפואת חירום (227 ש׳)
  // =========================================================================
  medic: {
    trackId: 'medic',
    domain: 'first_aid',
    recommendedDepth: 'student',
    headlineHe: 'מסלול מעשי — רמה 3: חובש רפואת חירום (6 שיעורים)',
    introHe:
      'ניהול מקרים מורכבים: פגיעת ראש וטריאדת קושינג, דימום פנימי וגוף זר נעוץ, חזה אוויר בלחץ, טראומה בהיריון ואירוע רב-נפגעים (אר״ן).',
    lessons: [
      {
        id: 'fa3_l1',
        step: 1,
        titleHe: 'שיעור 1 — פגיעת ראש (TBI), טריאדת קושינג ואישונים',
        durationMin: 12,
        objectiveHe: 'בדיקת אישונים (אניסוקוריה), שמירת חמצון, הגבהת ראש 30° ומניעת פגיעה שניונית.',
        primaryAction: {
          type: 'trauma_case',
          targetId: 'head_tbi_cushing',
          labelHe: '🧠 תרגל תרחיש: פגיעת ראש (TBI)',
        },
      },
      {
        id: 'fa3_l2',
        step: 2,
        titleHe: 'שיעור 2 — גוף זר נעוץ בחזה ודימום בטני פנימי',
        durationMin: 12,
        objectiveHe: 'קיבוע גוף זר ללא שליפה, זיהוי דימום פנימי סמוי, שמיכת מילוט ופינוי דחוף.',
        primaryAction: {
          type: 'trauma_case',
          targetId: 'impaled_chest_object',
          labelHe: '⚠️ תרגל תרחיש: גוף זר נעוץ בחזה',
        },
        secondaryAction: {
          type: 'trauma_case',
          targetId: 'abdomen_internal',
          labelHe: '🩸 תרגל דימום בטני פנימי',
        },
      },
      {
        id: 'fa3_l3',
        step: 3,
        titleHe: 'שיעור 3 — חזה אוויר בלחץ ובצקת ריאות חריפה',
        durationMin: 10,
        objectiveHe: 'האזנה בסטטוסקופ להיעדר כניסת אוויר לעומת חרחורים, הושבה והעשרת חמצן.',
        primaryAction: {
          type: 'emergency_case',
          targetId: 'tension_pneumo',
          labelHe: '🫁 תרגל תרחיש: חזה אוויר בלחץ',
        },
        secondaryAction: {
          type: 'emergency_case',
          targetId: 'pulmonary_edema',
          labelHe: '💧 תרגל בצקת ריאות',
        },
      },
      {
        id: 'fa3_l4',
        step: 4,
        titleHe: 'שיעור 4 — היריון מתקדם (הטיית רחם שמאלה) והכשת צפע',
        durationMin: 10,
        objectiveHe: 'שחרור לחץ מה-IVC בהיריון >20 שבועות וניהול שדה נכון להכשת נחש.',
        primaryAction: {
          type: 'emergency_case',
          targetId: 'pregnancy_lud',
          labelHe: '🤰 תרגל תרחיש: היריון מתקדם (LUD)',
        },
        secondaryAction: {
          type: 'emergency_case',
          targetId: 'snake_viper_bite',
          labelHe: '🐍 תרגל הכשת צפע',
        },
      },
      {
        id: 'fa3_l5',
        step: 5,
        titleHe: 'שיעור 5 — זירת אירוע רב-נפגעים (אר״ן — START / JumpSTART)',
        durationMin: 12,
        objectiveHe: 'סיווג מהיר ומדויק של פצועים (אדום/צהוב/ירוק/שחור) תוך צמצום Under-Triage.',
        primaryAction: {
          type: 'mci',
          targetId: 'mci',
          labelHe: '🚨 פתח זירת מיון אר״ן (START)',
        },
      },
      {
        id: 'fa3_l6',
        step: 6,
        titleHe: 'שיעור 6 — אימון בזק הלם + חזרת FSRS',
        durationMin: 8,
        objectiveHe: 'הערכת שלבי הלם I–IV וחיזוק כלל פרוטוקולי החובש.',
        primaryAction: {
          type: 'drill',
          targetId: 'shock',
          labelHe: '⚡ תרגיל בזק שלבי הלם',
        },
        secondaryAction: {
          type: 'fsrs',
          targetId: 'first_aid',
          labelHe: '🧠 כרטיסיות FSRS',
        },
      },
    ],
  },

  // =========================================================================
  // 9. FIRST AID LEVEL 4 — פראמדיק / סטודנט לרפואה (ALS)
  // =========================================================================
  als: {
    trackId: 'als',
    domain: 'first_aid',
    recommendedDepth: 'academic',
    headlineHe: 'מסלול מתקדם — רמה 4: ALS / פראמדיק וסטודנט לרפואה (6 שיעורים)',
    introHe:
      'אינטגרציה קלינית מלאה: הפרעות קצב ברות-שוק ולא-ברות-שוק, טראומה מורכבת תחת מדללי דם וחוסמי בטא, ואימון מבחן OSCE מחמיר.',
    lessons: [
      {
        id: 'fa4_l1',
        step: 1,
        titleHe: 'שיעור 1 — אלגוריתם דום לב: VF/pVT מול Asystole/PEA',
        durationMin: 12,
        objectiveHe: 'הבחנה מיידית בין קצב בר-שוק ללא-בר-שוק, זיהוי H׳s & T׳s ומניעת שוק שגוי.',
        primaryAction: {
          type: 'emergency_case',
          targetId: 'cpr_pea',
          labelHe: '📉 תרגל תרחיש: PEA (לא בר-שוק)',
        },
        secondaryAction: {
          type: 'drill',
          targetId: 'ecg',
          labelHe: '⚡ תרגיל בזק פיענוח אק״ג',
        },
      },
      {
        id: 'fa4_l2',
        step: 2,
        titleHe: 'שיעור 2 — דימום עורקי פמורלי תחת פיצוי מורכב',
        durationMin: 12,
        objectiveHe: 'ניהול טראומה קשה בירך, תשאול SAMPLE לזיהוי תרופות (מדללי דם/חוסמי בטא) ודיווח MIST מלא.',
        primaryAction: {
          type: 'trauma_case',
          targetId: 'femoral_thigh',
          labelHe: '🩸 תרגל תרחיש: עורק פמורלי בירך',
        },
      },
      {
        id: 'fa4_l3',
        step: 3,
        titleHe: 'שיעור 3 — שבר ירך ותסמונת מעיכה',
        durationMin: 10,
        objectiveHe: 'איזון בין קיבוע שבר, אובדן דם פנימי סמוי ומעקב דופק דיסטלי.',
        primaryAction: {
          type: 'trauma_case',
          targetId: 'femur_fracture_crush',
          labelHe: '🦴 תרגל תרחיש: שבר ירך ומעיכה',
        },
      },
      {
        id: 'fa4_l4',
        step: 4,
        titleHe: 'שיעור 4 — הרעלת CO, טביעה ומכת חום/היפותרמיה',
        durationMin: 10,
        objectiveHe: 'הבנת מלכודת SpO₂ תקין כוזב ב-CO והבדלי ניהול חמצון והחזרת חום.',
        primaryAction: {
          type: 'emergency_case',
          targetId: 'co_poisoning',
          labelHe: '💨 תרגל תרחיש: הרעלת CO',
        },
        secondaryAction: {
          type: 'emergency_case',
          targetId: 'heatstroke_hypothermia',
          labelHe: '🌡️ תרגל מכת חום / היפותרמיה',
        },
      },
      {
        id: 'fa4_l5',
        step: 5,
        titleHe: 'שיעור 5 — ניהול אירוע רב-נפגעים מורכב (אר״ן)',
        durationMin: 12,
        objectiveHe: 'קבלת החלטות מיון תחת עומס ובחינת דיוק START/JumpSTART.',
        primaryAction: {
          type: 'mci',
          targetId: 'mci',
          labelHe: '🚨 פתח זירת אר״ן',
        },
      },
      {
        id: 'fa4_l6',
        step: 6,
        titleHe: 'שיעור 6 — חיבור מערכתי: מעבדת הלם ו-FSRS מלא',
        durationMin: 10,
        objectiveHe: 'מעבר על מנגנוני הלם ומשולש המוות וחיזוק כל חבילת ה-FSRS.',
        primaryAction: {
          type: 'pathology_tab',
          targetId: 'shock_lab',
          labelHe: '🔬 מעבדת הלם ומיקרוסקופ',
        },
        secondaryAction: {
          type: 'fsrs',
          targetId: 'first_aid',
          labelHe: '🧠 שינון FSRS מלא',
        },
      },
    ],
  },
};

export function getSyllabusForTrack(trackId) {
  return COURSE_SYLLABI_BY_TRACK[trackId] || COURSE_SYLLABI_BY_TRACK.anatomy_fundamentals;
}
