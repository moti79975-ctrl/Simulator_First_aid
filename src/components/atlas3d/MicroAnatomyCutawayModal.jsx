import React, { useEffect, useRef, useState } from 'react';
import { X, Heart, Wind, Droplets, Brain, AlertTriangle, Activity, Sparkles } from 'lucide-react';

const CUTAWAYS = [
  {
    id: 'heart',
    labelHe: 'לב, מסתמים והולכה',
    icon: Heart,
    color: '#ef4444',
    titleHe: 'חתך מיקרו-אנטומי של הלב: 4 מדורים, מסתמים ומערכת ההולכה',
    subtitleHe: 'זרימת דם מחומצן/עני בחמצן, מחזור המסתמים, גל SA→AV→Purkinje והדמיית אוטם STEMI (חסימת LAD)',
    anatomyHe:
      'הלב מורכב מארבעה מדורים (פרוזדורים עליונים וחדרים תחתונים) המופרדים במחיצה (Septum) ו-4 מסתמים חד-כיווניים (טריקוספידלי, ריאתי, מיטרלי ואאורטלי). קוצב ה-SA שבפרוזדור ימין שולח דחף חשמלי לקשר ה-AV ומשם דרך צרור היס וסיבי פורקינייה להתכווצות סינכרונית של החדרים.',
    physiologyHe:
      'תפוקת הלב (CO = HR × SV) תלויה בקצב הלב ובנפח הפעימה (~70 מ"ל במנוחה). שריר חדר שמאל עבה פי 3 מחדר ימין כדי לדחוף דם לכל הגוף בלחץ סיסטולי 120 mmHg. עורקי הלב הכליליים (ובראשם LAD) מתמלאים בעיקר בדיאסטולה!',
    formula: 'CO = HR × SV  |  MAP ≈ DBP + ⅓(SBP − DBP)',
    firstAidHe:
      'בחסימת עורק LAD (אוטם STEMI): כל דקה הורסת מיליוני תאי שריר לב ועלולה להצית פרפור חדרים (VF) קטלני! הושב במנוחה, הזעק 101, תן אספירין 300 מ"ג בלעיסה (באין התוויית נגד) והכן דפיברילטור AED צמוד!',
  },
  {
    id: 'alveoli',
    labelHe: 'נאדית ריאה וחילוף גזים',
    icon: Wind,
    color: '#38bdf8',
    titleHe: 'הממברנה הנאדית-נימית (Alveolar-Capillary Unit) וחילוף גזים',
    subtitleHe: 'דיפוזיית O₂ ו-CO₂ בזמן אמת, חמצון כדוריות דם אדומות והדמיית אסתמה או בצקת ריאות',
    anatomyHe:
      'בגוף ~300 מיליון נאדיות המייצרות שטח פנים של ~70 מ"ר! הממברנה המפרידה בין אוויר הנאדית לדם בנימי הריאה דקה מ-0.5 מיקרון ומצופה בסורפקטנט המונע את תמט הנאדית (Atelectasis).',
    physiologyHe:
      'לפי חוק פיק (Fick\'s Law), דיפוזיית O₂ לדם ו-CO₂ החוצה יחסית למפל הלחצים ולשטח הפנים, והפוכה לעובי הממברנה. בבצקת ריאות נוזל מציף את הנאדית ומכפיל את מרחק הדיפוזיה → צניחת SpO₂ מהירה; באסתמה כיווץ הסימפונונים כולא CO₂.',
    formula: 'Diffusion ∝ (Area × ΔP) / Thickness  |  תקין: SpO₂ 95–100%',
    firstAidHe:
      'במצוקה נשימתית (בצקת ריאות/אסתמה): הושב זקוף (90° או חצי-ישיבה) להורדת עומס הנשימה, תן חמצן בריכוז גבוה (בחובש/מד"א), סייע במשאף מרחיב סמפונות באסתמה והזעק מד"א 101!',
  },
  {
    id: 'nephron',
    labelHe: 'נפרון הכליה והלם',
    icon: Droplets,
    color: '#06b6d4',
    titleHe: 'הנפרון הכלייתי: סינון גלומרולרי (GFR), מנגנון RAAS וכשל בהלם',
    subtitleHe: 'פקעית (Glomerulus), קופסית באומן, לולאת הנלה והשפעת לחץ דם עורקי ממוצע (MAP) ומעיכה (Crush)',
    anatomyHe:
      'כל כליה מכילה כמיליון נפרונים. דם נכנס דרך עורקיק מביא (Afferent) לפקעית (Glomerulus), מסתנן לקופסית באומן ועובר דרך אבובית קריבנית (PCT), לולאת הנלה, אבובית רחיקנית (DCT) וצינור מאסף.',
    physiologyHe:
      'לסינון תקין (GFR ~120 מ"ל/דקה) הכליה דורשת MAP ≥ 65 mmHg! בהלם (MAP < 65), הכליה מכווצת כלי דם, מפרישה רנין (הפעלת RAAS להעלאת ל"ד) ותפוקת השתן צונחת (אוליגוריה <0.5 מ"ל/ק"ג/שעה). בתסמונת מעיכה (Crush), מיוגלובין משריר פגוע סותם את האבוביות!',
    formula: 'NFP = P_GC − (P_BC + π_GC)  |  יעד זילוח כלייתי: MAP ≥ 65 mmHg',
    firstAidHe:
      'הכליה היא "ברומטר הזילוח" של הגוף! עצור דימום מהר ושמור על חום גוף (שמיכת מילוט) למניעת הלם ופגיעה כלייתית. בלכוד מתחת להריסות >15 דקות (Crush) — הזעק ALS לפני שחרור הלחץ!',
  },
  {
    id: 'brain',
    labelHe: 'מוח, קרומים ו-ICP',
    icon: Brain,
    color: '#c084fc',
    titleHe: 'קרומי המוח, מעגל וויליס ולחץ תוך-גולגולתי (ICP / CPP)',
    subtitleHe: 'דוקטרינת מונרו-קלי, דימום אפידורלי, משולש קושינג ואניסוקוריה (לחץ על CN III)',
    anatomyHe:
      'המוח עטוף ב-3 קרומים (Dura, Arachnoid, Pia) ומוזן ע"י מעגל וויליס בבסיס הגולגולת. מתחת לעצם הרקה הדקה (Pterion) עובר העורק המנינגאלי האמצעי בין העצם לדורה.',
    physiologyHe:
      'הגולגולת היא קופסה קשיחה (Monro-Kellie): כל תוספת נפח (דימום אפידורלי/בצקת) מעלה בחדות את ה-ICP (תקין 5–15 mmHg). לחץ זילוח המוח CPP = MAP − ICP חייב להישאר ≥60 mmHg. מעל ICP 25–30 מתפתח משולש קושינג והרניאציה הלוחצת על עצב CN III → אישון מורחב חד-צדדי!',
    formula: 'CPP = MAP − ICP (יעד ≥ 60 mmHg)  |  תקין: ICP 5–15 mmHg',
    firstAidHe:
      'בחבלת ראש: קבע עמ"ש צווארי, הגבה ראש 30° (אם ל"ד תקין) לשיפור ניקוז ורידי, מנע היפוקסיה (SpO₂ ≥95%) ותת-ל"ד, בדוק אישונים ו-GCS כל 5 דקות ופנה מיידית למרכז נוירוכירורגי!',
  },
];

const CANVAS_W = 540;
const CANVAS_H = 380;

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

export default function MicroAnatomyCutawayModal({
  isOpen = true,
  initialCutaway = 'heart',
  hr = 76,
  rr = 15,
  onClose,
}) {
  const [activeTab, setActiveTab] = useState(
    CUTAWAYS.some((c) => c.id === initialCutaway) ? initialCutaway : 'heart'
  );

  // Interactive per-cutaway physiological controls
  const [simHr, setSimHr] = useState(clamp(Math.round(hr || 76), 45, 180));
  const [stemiMode, setStemiMode] = useState(false);

  const [simRr, setSimRr] = useState(clamp(Math.round(rr || 15), 8, 44));
  const [alveoliState, setAlveoliState] = useState('normal'); // 'normal' | 'asthma' | 'edema'

  const [nephronMap, setNephronMap] = useState(92); // 40..120 mmHg
  const [crushMode, setCrushMode] = useState(false);

  const [brainIcp, setBrainIcp] = useState(12); // 10..45 mmHg
  const [brainMap, setBrainMap] = useState(95); // 65..130 mmHg

  const canvasRef = useRef(null);

  // Sync initial cutaway when prop changes
  useEffect(() => {
    if (initialCutaway && CUTAWAYS.some((c) => c.id === initialCutaway)) {
      setActiveTab(initialCutaway);
    }
  }, [initialCutaway]);

  // Escape-to-close keyboard listener
  useEffect(() => {
    if (!isOpen) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        onClose?.();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  const simRef = useRef({
    activeTab,
    simHr,
    stemiMode,
    simRr,
    alveoliState,
    nephronMap,
    crushMode,
    brainIcp,
    brainMap,
  });
  simRef.current = {
    activeTab,
    simHr,
    stemiMode,
    simRr,
    alveoliState,
    nephronMap,
    crushMode,
    brainIcp,
    brainMap,
  };

  // 60 FPS High-DPI Micro-Anatomy 2D Canvas Engine
  useEffect(() => {
    if (!isOpen) return undefined;
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = CANVAS_W * dpr;
    canvas.height = CANVAS_H * dpr;

    let rafId = 0;
    let lastTs = 0;
    let elapsed = 0;
    let cardiacPhase = 0;
    let respPhase = 0;

    // -----------------------------------------------------------------------
    // 1. HEART 4-CHAMBER + VALVES + SA/AV/PURKINJE + LIVE MINI-ECG RENDERER
    // -----------------------------------------------------------------------
    function renderHeart(st, cPhase, t) {
      const atrialBeat = cPhase < 0.18 ? Math.sin((cPhase / 0.18) * Math.PI) : 0;
      const ventBeat = cPhase >= 0.16 && cPhase < 0.45 ? Math.sin(((cPhase - 0.16) / 0.29) * Math.PI) : 0;
      const effVentBeat = st.stemiMode ? ventBeat * 0.56 : ventBeat;

      const cx = 270;
      const cy = 158;

      // Subtle cardiac chamber glow backdrop
      const bg = ctx.createRadialGradient(cx, cy, 24, cx, cy, 195);
      bg.addColorStop(0, st.stemiMode ? 'rgba(249, 115, 22, 0.14)' : 'rgba(239, 68, 68, 0.12)');
      bg.addColorStop(1, 'rgba(6, 13, 28, 0)');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

      // Great Vessels: SVC (blue left-top), Aorta Arch (red center-top), Pulmonary Artery (blue-violet)
      ctx.lineCap = 'round';
      // SVC -> RA
      ctx.strokeStyle = '#2563eb';
      ctx.lineWidth = 22;
      ctx.beginPath();
      ctx.moveTo(186, 26);
      ctx.lineTo(188, 92);
      ctx.stroke();

      // IVC -> RA
      ctx.beginPath();
      ctx.moveTo(186, 282);
      ctx.lineTo(186, 188);
      ctx.stroke();

      // Pulmonary Trunk curving from RV up-right
      ctx.strokeStyle = '#3b82f6';
      ctx.lineWidth = 20;
      ctx.beginPath();
      ctx.moveTo(234, 154);
      ctx.quadraticCurveTo(238, 74, 286, 54);
      ctx.lineTo(352, 46);
      ctx.stroke();

      // Ascending Aorta & Arch curving from LV up-left
      ctx.strokeStyle = '#dc2626';
      ctx.lineWidth = 24;
      ctx.beginPath();
      ctx.moveTo(298, 152);
      ctx.quadraticCurveTo(294, 52, 244, 34);
      ctx.quadraticCurveTo(212, 24, 212, 58);
      ctx.stroke();

      // Pulmonary Veins entering LA
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = 11;
      ctx.beginPath();
      ctx.moveTo(418, 96);
      ctx.lineTo(356, 110);
      ctx.moveTo(418, 126);
      ctx.lineTo(356, 132);
      ctx.stroke();

      // Sculpted Outer Myocardial Silhouette (contracting live!)
      const sx = 1 - effVentBeat * 0.055;
      const sy = 1 - effVentBeat * 0.04;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(sx, sy);

      // Outer myocardial wall
      ctx.beginPath();
      ctx.moveTo(-98, -56);
      ctx.bezierCurveTo(-114, 18, -74, 114, 12, 134);
      ctx.bezierCurveTo(96, 116, 116, 20, 96, -56);
      ctx.bezierCurveTo(72, -88, -72, -88, -98, -56);
      ctx.closePath();
      const myoGrad = ctx.createLinearGradient(-105, -70, 105, 130);
      myoGrad.addColorStop(0, '#991b1b');
      myoGrad.addColorStop(0.55, '#7f1d1d');
      myoGrad.addColorStop(1, '#581111');
      ctx.fillStyle = myoGrad;
      ctx.fill();
      ctx.strokeStyle = '#f87171';
      ctx.lineWidth = 2.2;
      ctx.stroke();

      // STEMI Ischemic Apical LV Zone when LAD occluded!
      if (st.stemiMode) {
        ctx.save();
        ctx.clip();
        const ischGrad = ctx.createRadialGradient(34, 86, 10, 34, 82, 74);
        ischGrad.addColorStop(0, 'rgba(67, 20, 44, 0.92)');
        ischGrad.addColorStop(0.65, 'rgba(154, 52, 18, 0.72)');
        ischGrad.addColorStop(1, 'rgba(154, 52, 18, 0)');
        ctx.fillStyle = ischGrad;
        ctx.fillRect(-120, -20, 240, 170);
        ctx.restore();
      }

      // 4 Internal Chambers:
      // RA (top-left on screen = patient right)
      const raScale = 1 - atrialBeat * 0.1;
      ctx.fillStyle = '#1e3a8a';
      ctx.beginPath();
      ctx.ellipse(-54, -34, 34 * raScale, 28 * raScale, 0, 0, Math.PI * 2);
      ctx.fill();

      // RV (bottom-left on screen)
      const rvScale = 1 - effVentBeat * 0.14;
      ctx.fillStyle = '#1d4ed8';
      ctx.beginPath();
      ctx.ellipse(-44, 48, 34 * rvScale, 52 * rvScale, -0.18, 0, Math.PI * 2);
      ctx.fill();

      // LA (top-right on screen = patient left)
      ctx.fillStyle = '#b91c1c';
      ctx.beginPath();
      ctx.ellipse(54, -34, 32 * raScale, 27 * raScale, 0, 0, Math.PI * 2);
      ctx.fill();

      // LV (thick-walled bottom-right on screen)
      const lvScale = 1 - effVentBeat * 0.16;
      ctx.fillStyle = st.stemiMode ? '#9a3412' : '#dc2626';
      ctx.beginPath();
      ctx.ellipse(46, 48, 30 * lvScale, 50 * lvScale, 0.18, 0, Math.PI * 2);
      ctx.fill();

      // Interventricular Septum
      ctx.strokeStyle = '#fca5a5';
      ctx.lineWidth = 8;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(0, -64);
      ctx.quadraticCurveTo(-4, 28, 8, 114);
      ctx.stroke();

      // Animated Heart Valves (AV valves open during diastole; Semilunar valves open during systole!)
      const avOpen = 1 - ventBeat;
      ctx.strokeStyle = '#fef3c7';
      ctx.lineWidth = 3.2;
      // Tricuspid (RA -> RV)
      ctx.beginPath();
      ctx.moveTo(-74, -2);
      ctx.lineTo(-56, -2 + avOpen * 14);
      ctx.moveTo(-26, -2);
      ctx.lineTo(-42, -2 + avOpen * 14);
      // Mitral (LA -> LV)
      ctx.moveTo(26, -2);
      ctx.lineTo(42, -2 + avOpen * 14);
      ctx.moveTo(74, -2);
      ctx.lineTo(58, -2 + avOpen * 14);
      ctx.stroke();

      // Glowing Electrical Conduction System: SA Node -> AV Node -> Bundle of His -> Purkinje Fibers!
      const saGlow = cPhase < 0.12 ? 1 : 0.35;
      const avGlow = cPhase >= 0.1 && cPhase < 0.22 ? 1 : 0.3;
      const purkGlow = cPhase >= 0.18 && cPhase < 0.36 ? 1 : 0.25;

      // Conduction pathways
      ctx.strokeStyle = `rgba(250, 204, 21, ${0.32 + purkGlow * 0.68})`;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      // Internodal SA -> AV
      ctx.moveTo(-74, -52);
      ctx.quadraticCurveTo(-44, -44, -8, -8);
      // Bundle of His down septum
      ctx.lineTo(2, 92);
      // Left & Right Purkinje sweeps
      ctx.moveTo(2, 92);
      ctx.quadraticCurveTo(-56, 98, -76, 36);
      ctx.moveTo(2, 92);
      ctx.quadraticCurveTo(60, 98, 78, 36);
      ctx.stroke();

      // SA Node beacon
      ctx.fillStyle = `rgba(253, 224, 71, ${saGlow})`;
      ctx.beginPath();
      ctx.arc(-74, -52, 6 + saGlow * 3, 0, Math.PI * 2);
      ctx.fill();

      // AV Node beacon
      ctx.fillStyle = `rgba(253, 224, 71, ${avGlow})`;
      ctx.beginPath();
      ctx.arc(-8, -8, 5.5 + avGlow * 2.8, 0, Math.PI * 2);
      ctx.fill();

      // LAD Coronary Artery + STEMI Thrombus Clot!
      ctx.strokeStyle = st.stemiMode ? '#fb923c' : '#ff4d6d';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(14, -46);
      ctx.quadraticCurveTo(18, 12, 28, 92);
      ctx.stroke();

      if (st.stemiMode) {
        const pulse = 0.5 + 0.5 * Math.sin(t * 7);
        ctx.fillStyle = '#fb923c';
        ctx.beginPath();
        ctx.arc(19, 14, 7.5 + pulse * 3, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#fef08a';
        ctx.lineWidth = 2;
        ctx.stroke();
      }

      // Animated Blood Flow Particles (Blue = Deoxygenated Right Heart; Red = Oxygenated Left Heart)
      for (let i = 0; i < 10; i++) {
        const p = (cPhase + i * 0.1) % 1;
        // Right side flow: RA -> RV -> Pulm Artery
        let bx, by;
        if (p < 0.35) {
          const u = p / 0.35;
          bx = -68 + u * 22;
          by = -62 + u * 66;
        } else if (p < 0.7) {
          const u = (p - 0.35) / 0.35;
          bx = -46 + Math.sin(u * Math.PI) * 14;
          by = 4 + u * 56;
        } else {
          const u = (p - 0.7) / 0.3;
          bx = -46 + u * 54;
          by = 60 - u * 155;
        }
        ctx.fillStyle = '#60a5fa';
        ctx.beginPath();
        ctx.arc(bx, by, 3.6, 0, Math.PI * 2);
        ctx.fill();

        // Left side flow: Pulm Vein -> LA -> LV -> Aorta
        let rx, ry;
        if (p < 0.35) {
          const u = p / 0.35;
          rx = 110 - u * 58;
          ry = -44 + u * 40;
        } else if (p < 0.7) {
          const u = (p - 0.35) / 0.35;
          rx = 52 - Math.sin(u * Math.PI) * 10;
          ry = -4 + u * 64;
        } else {
          const u = (p - 0.7) / 0.3;
          rx = 52 - u * 34;
          ry = 60 - u * 165;
        }
        ctx.fillStyle = '#fca5a5';
        ctx.beginPath();
        ctx.arc(rx, ry, 3.6, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();

      // Crisp Hebrew Anatomical Labels
      ctx.font = '700 11px "Segoe UI", "Heebo", Arial, sans-serif';
      ctx.fillStyle = '#93c5fd';
      ctx.textAlign = 'right';
      ctx.fillText('פרוזדור ימין (RA)', 166, 126);
      ctx.fillText('חדר ימין (RV)', 164, 212);
      ctx.fillText('וריד נבוב עליון (SVC)', 168, 42);
      ctx.fillStyle = '#fca5a5';
      ctx.textAlign = 'left';
      ctx.fillText('פרוזדור שמאל (LA)', 382, 126);
      ctx.fillText('חדר שמאל (LV)', 382, 212);
      ctx.fillText('אבי העורקים (Aorta)', 318, 28);
      ctx.fillStyle = '#fde047';
      ctx.textAlign = 'right';
      ctx.fillText('⚡ SA → AV → Purkinje', 160, 82);

      if (st.stemiMode) {
        ctx.fillStyle = '#fb923c';
        ctx.font = '800 12px "Segoe UI", "Heebo", Arial, sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText('🔥 חסימת LAD! איסכמיית חוד חדר שמאל', 310, 260);
      }

      // Live Synchronized Mini-ECG Strip at bottom of canvas (y = 308..366)
      const ecgX = 24;
      const ecgY = 304;
      const ecgW = CANVAS_W - 48;
      const ecgH = 62;
      ctx.fillStyle = 'rgba(4, 10, 22, 0.92)';
      ctx.strokeStyle = st.stemiMode ? 'rgba(249, 115, 22, 0.65)' : 'rgba(16, 185, 129, 0.45)';
      ctx.lineWidth = 1.2;
      ctx.fillRect(ecgX, ecgY, ecgW, ecgH);
      ctx.strokeRect(ecgX, ecgY, ecgW, ecgH);

      ctx.strokeStyle = st.stemiMode ? '#fb923c' : '#34d399';
      ctx.lineWidth = 2;
      ctx.beginPath();
      const baseLine = ecgY + 42;
      for (let px = 0; px < ecgW; px += 2) {
        const beatPhase = ((px / ecgW) * 2.2 - t * (st.simHr / 60) + 100) % 1;
        let yOff = 0;
        if (beatPhase > 0.08 && beatPhase < 0.18) {
          yOff = -6 * Math.sin(((beatPhase - 0.08) / 0.1) * Math.PI); // P-wave
        } else if (beatPhase >= 0.22 && beatPhase < 0.25) {
          yOff = 6; // Q
        } else if (beatPhase >= 0.25 && beatPhase < 0.29) {
          yOff = -30 * Math.sin(((beatPhase - 0.25) / 0.04) * Math.PI); // R peak
        } else if (beatPhase >= 0.29 && beatPhase < 0.33) {
          yOff = st.stemiMode ? -14 : 9; // S or elevated J-point in STEMI!
        } else if (beatPhase >= 0.33 && beatPhase < 0.52) {
          const u = (beatPhase - 0.33) / 0.19;
          // Classic Tombstone ST Elevation in STEMI!
          yOff = st.stemiMode ? -16 - 8 * Math.sin(u * Math.PI) : -10 * Math.sin(u * Math.PI);
        }
        if (px === 0) ctx.moveTo(ecgX + px, baseLine + yOff);
        else ctx.lineTo(ecgX + px, baseLine + yOff);
      }
      ctx.stroke();

      ctx.font = '700 10.5px ui-monospace, SFMono-Regular, monospace';
      ctx.fillStyle = st.stemiMode ? '#fdba74' : '#6ee7b7';
      ctx.textAlign = 'left';
      ctx.fillText(
        st.stemiMode
          ? `ECG LEAD V2-V4 • HR ${st.simHr} BPM • ⚠️ ST-ELEVATION (STEMI)`
          : `ECG LEAD II • HR ${st.simHr} BPM • SINUS RHYTHM`,
        ecgX + 10,
        ecgY + 15
      );
    }

    // -----------------------------------------------------------------------
    // 2. ALVEOLI + CAPILLARY GAS DIFFUSION + ASTHMA / EDEMA RENDERER
    // -----------------------------------------------------------------------
    function renderAlveoli(st, rPhase, t) {
      const breath = 0.5 - 0.5 * Math.cos(rPhase * Math.PI * 2);
      const isAsthma = st.alveoliState === 'asthma';
      const isEdema = st.alveoliState === 'edema';
      const expand = isAsthma ? 1 + breath * 0.05 : 1 + breath * 0.13;

      const cx = 270;
      const cy = 186;

      // Bronchiole Airway Neck (constricts dramatically in Asthma!)
      const airwayHalfW = isAsthma ? 14 : 30;
      ctx.fillStyle = '#334155';
      ctx.strokeStyle = isAsthma ? '#f59e0b' : '#94a3b8';
      ctx.lineWidth = isAsthma ? 5 : 3;
      ctx.beginPath();
      ctx.rect(cx - airwayHalfW, 18, airwayHalfW * 2, 82);
      ctx.fill();
      ctx.stroke();

      if (isAsthma) {
        // Constricted smooth muscle rings + mucus narrowing
        ctx.strokeStyle = '#fbbf24';
        ctx.lineWidth = 3;
        for (let y = 32; y <= 84; y += 16) {
          ctx.beginPath();
          ctx.moveTo(cx - airwayHalfW - 8, y);
          ctx.lineTo(cx + airwayHalfW + 8, y);
          ctx.stroke();
        }
      }

      // Alveolar Sac (Elastic Type-I pneumocyte wall)
      const sacR = 86 * expand;
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, sacR, 0, Math.PI * 2);
      ctx.arc(cx - 56 * expand, cy + 20, 48 * expand, 0, Math.PI * 2);
      ctx.arc(cx + 56 * expand, cy + 20, 48 * expand, 0, Math.PI * 2);
      const airGrad = ctx.createRadialGradient(cx, cy - 10, 12, cx, cy, sacR * 1.25);
      airGrad.addColorStop(0, '#1e293b');
      airGrad.addColorStop(1, '#0f172a');
      ctx.fillStyle = airGrad;
      ctx.fill();
      ctx.strokeStyle = '#f472b6';
      ctx.lineWidth = 3.5;
      ctx.stroke();

      // Pulmonary Edema Intra-Alveolar Fluid Level!
      if (isEdema) {
        ctx.save();
        ctx.beginPath();
        ctx.arc(cx, cy, sacR - 2, 0, Math.PI * 2);
        ctx.clip();
        const waveY = cy + 8 + Math.sin(t * 2.5) * 4;
        const fluidGrad = ctx.createLinearGradient(cx, waveY, cx, cy + sacR);
        fluidGrad.addColorStop(0, 'rgba(56, 189, 248, 0.58)');
        fluidGrad.addColorStop(1, 'rgba(2, 132, 199, 0.84)');
        ctx.fillStyle = fluidGrad;
        ctx.fillRect(cx - sacR, waveY, sacR * 2, sacR);
        ctx.restore();
      }
      ctx.restore();

      // Wrapping Pulmonary Capillary Bed beneath the Alveolus (Deoxy Blue -> Oxy Crimson!)
      const capGrad = ctx.createLinearGradient(75, 290, 465, 290);
      capGrad.addColorStop(0, '#1d4ed8');
      capGrad.addColorStop(0.45, isEdema ? '#4f46e5' : '#7c3aed');
      capGrad.addColorStop(1, isEdema ? '#be123c' : isAsthma ? '#dc2626' : '#ef4444');

      ctx.strokeStyle = capGrad;
      ctx.lineWidth = 28;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(64, 292);
      ctx.quadraticCurveTo(270, 326, 476, 292);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
      ctx.lineWidth = 1.6;
      ctx.stroke();

      // Flowing Red Blood Cells (RBCs) changing color smoothly from venous blue to bright arterial red!
      for (let i = 0; i < 12; i++) {
        const u = ((t * 0.22 + i / 12) % 1);
        const rx = 64 + u * 412;
        const ry = 292 + Math.sin(u * Math.PI) * 18 + Math.sin(i * 2.3) * 4;
        const oxyFrac = isEdema ? Math.min(0.48, u * 0.65) : isAsthma ? Math.min(0.76, u * 0.9) : u;
        const r = Math.round(45 + oxyFrac * 205);
        const g = Math.round(90 - oxyFrac * 35);
        const b = Math.round(235 - oxyFrac * 185);
        ctx.fillStyle = `rgb(${r}, ${g}, ${b})`;
        ctx.beginPath();
        ctx.ellipse(rx, ry, 9, 5.5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.45)';
        ctx.lineWidth = 0.8;
        ctx.stroke();
      }

      // Diffusing O₂ (Cyan moving DOWN into capillary) & CO₂ (Amber moving UP into alveolus)
      const o2Count = isEdema ? 4 : isAsthma ? 6 : 11;
      for (let i = 0; i < o2Count; i++) {
        const u = ((t * (isEdema ? 0.22 : 0.48) + i * 0.19) % 1);
        const ox = cx - 64 + (i % 5) * 32 + Math.sin(t * 3 + i) * 5;
        const oy = 184 + u * 116;
        ctx.fillStyle = '#38bdf8';
        ctx.beginPath();
        ctx.arc(ox, oy, 4.2, 0, Math.PI * 2);
        ctx.fill();
      }

      const co2Count = isAsthma ? 4 : 7;
      for (let i = 0; i < co2Count; i++) {
        const u = ((t * (isAsthma ? 0.2 : 0.42) + i * 0.23) % 1);
        const gx = cx - 48 + (i % 4) * 32 + Math.cos(t * 2.7 + i) * 4;
        const gy = 296 - u * 130;
        ctx.fillStyle = '#fbbf24';
        ctx.beginPath();
        ctx.arc(gx, gy, 3.8, 0, Math.PI * 2);
        ctx.fill();
      }

      // Live SpO₂ & EtCO₂ Telemetry Strip
      const spo2 = isEdema ? 84 : isAsthma ? 90 : 99;
      const etco2 = isAsthma ? 54 : isEdema ? 32 : 38;
      ctx.fillStyle = 'rgba(7, 13, 26, 0.9)';
      ctx.fillRect(16, 16, 178, 64);
      ctx.strokeStyle = spo2 < 92 ? '#ef4444' : '#38bdf8';
      ctx.lineWidth = 1.2;
      ctx.strokeRect(16, 16, 178, 64);
      ctx.font = '800 13px ui-monospace, monospace';
      ctx.fillStyle = spo2 < 92 ? '#f87171' : '#38bdf8';
      ctx.textAlign = 'left';
      ctx.fillText(`SpO₂: ${spo2}%`, 26, 38);
      ctx.fillStyle = '#fbbf24';
      ctx.fillText(`EtCO₂: ${etco2} mmHg`, 26, 58);
      ctx.font = '600 10px "Segoe UI", "Heebo", sans-serif';
      ctx.fillStyle = '#cbd5e1';
      ctx.fillText(`RR: ${st.simRr} /דק׳`, 112, 38);

      // Labels
      ctx.font = '700 11px "Segoe UI", "Heebo", Arial, sans-serif';
      ctx.fillStyle = '#e0f2fe';
      ctx.textAlign = 'left';
      ctx.fillText('סימפונון (Bronchiole)', cx + airwayHalfW + 12, 54);
      ctx.fillStyle = '#38bdf8';
      ctx.fillText('● O₂ נכנס לדם', 385, 224);
      ctx.fillStyle = '#fbbf24';
      ctx.fillText('● CO₂ נפלט החוצה', 385, 242);
      ctx.fillStyle = '#93c5fd';
      ctx.fillText('דם ורידי (עני ב-O₂) →', 24, 344);
      ctx.fillStyle = '#fca5a5';
      ctx.textAlign = 'right';
      ctx.fillText('→ דם עורקי מחומצן', CANVAS_W - 24, 344);
    }

    // -----------------------------------------------------------------------
    // 3. NEPHRON + GLOMERULUS + SHOCK MAP / RAAS / CRUSH RENDERER
    // -----------------------------------------------------------------------
    function renderNephron(st, t) {
      const map = st.nephronMap;
      const perfFrac = clamp((map - 45) / 50, 0, 1);
      const gfr = Math.round(perfFrac * 120 * (st.crushMode ? 0.42 : 1));
      const urineHr = Math.round(perfFrac * 68 * (st.crushMode ? 0.32 : 1));
      const raasActive = map < 70;

      // Bowman's Capsule & Glomerulus (left upper)
      const gx = 128;
      const gy = 136;

      // Afferent Arteriole (vasoconstricts visibly in hypovolemic shock!)
      const affWidth = 7 + perfFrac * 9;
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = affWidth;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(20, 112);
      ctx.lineTo(gx - 22, gy - 12);
      ctx.stroke();

      // Efferent Arteriole
      ctx.strokeStyle = '#dc2626';
      ctx.lineWidth = raasActive ? 5.5 : 8.5;
      ctx.beginPath();
      ctx.moveTo(gx - 12, gy + 24);
      ctx.quadraticCurveTo(gx + 10, gy + 70, 185, 232);
      ctx.stroke();

      // Bowman's Capsule Cup
      ctx.fillStyle = 'rgba(250, 204, 21, 0.16)';
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.arc(gx, gy, 44, -Math.PI * 0.65, Math.PI * 0.65);
      ctx.stroke();
      ctx.fill();

      // Glomerular Capillary Tuft
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = 5;
      ctx.beginPath();
      for (let a = 0; a < Math.PI * 6; a += 0.3) {
        const r = 10 + 14 * Math.sin(a * 0.65);
        const px = gx - 4 + Math.cos(a) * r;
        const py = gy + Math.sin(a) * r;
        if (a === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();

      // Tubular System: PCT -> Loop of Henle -> DCT -> Collecting Duct
      ctx.strokeStyle = st.crushMode ? '#b45309' : '#f59e0b';
      ctx.lineWidth = 14;
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      ctx.beginPath();
      // PCT wavy
      ctx.moveTo(gx + 44, gy);
      ctx.bezierCurveTo(205, 92, 232, 174, 268, 128);
      // Descending & Ascending Loop of Henle
      ctx.lineTo(276, 308);
      ctx.quadraticCurveTo(302, 336, 326, 308);
      ctx.lineTo(334, 126);
      // DCT wavy -> Collecting Duct
      ctx.bezierCurveTo(366, 90, 398, 152, 438, 128);
      ctx.stroke();

      // Collecting Duct
      ctx.strokeStyle = '#06b6d4';
      ctx.lineWidth = 18;
      ctx.beginPath();
      ctx.moveTo(438, 92);
      ctx.lineTo(438, 344);
      ctx.stroke();

      // Animated Filtrate Droplets moving along tubules proportional to GFR!
      const flowSpeed = Math.max(0.04, perfFrac * (st.crushMode ? 0.14 : 0.45));
      const dropCount = Math.max(3, Math.round(perfFrac * 14));
      for (let i = 0; i < dropCount; i++) {
        const u = ((t * flowSpeed + i / dropCount) % 1);
        let dx, dy;
        if (u < 0.25) {
          const p = u / 0.25;
          dx = gx + 44 + p * 98;
          dy = gy + Math.sin(p * Math.PI * 2) * 18;
        } else if (u < 0.55) {
          const p = (u - 0.25) / 0.3;
          dx = 272 + (p > 0.5 ? (p - 0.5) * 124 : 0);
          dy = p < 0.5 ? 130 + p * 2 * 186 : 316 - (p - 0.5) * 2 * 186;
        } else if (u < 0.78) {
          const p = (u - 0.55) / 0.23;
          dx = 334 + p * 104;
          dy = 126 + Math.sin(p * Math.PI * 2) * 14;
        } else {
          const p = (u - 0.78) / 0.22;
          dx = 438;
          dy = 128 + p * 212;
        }
        ctx.fillStyle = st.crushMode ? '#9a3412' : '#fef08a';
        ctx.beginPath();
        ctx.arc(dx, dy, 4.2, 0, Math.PI * 2);
        ctx.fill();
      }

      // Crush Syndrome Myoglobin Casts obstructing Loop of Henle & DCT!
      if (st.crushMode) {
        ctx.fillStyle = '#7c2d12';
        ctx.strokeStyle = '#fb923c';
        ctx.lineWidth = 1.8;
        [
          [282, 268],
          [320, 276],
          [332, 214],
          [392, 132],
        ].forEach(([mx, my]) => {
          ctx.beginPath();
          ctx.ellipse(mx, my, 8, 5, 0.3, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        });
      }

      // RAAS Renin Activation Beacon at Juxtaglomerular Apparatus
      if (raasActive) {
        const pulse = 0.5 + 0.5 * Math.sin(t * 6.5);
        ctx.fillStyle = `rgba(192, 132, 252, ${0.45 + pulse * 0.45})`;
        ctx.beginPath();
        ctx.arc(gx - 28, gy - 12, 12 + pulse * 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.font = '800 11px "Segoe UI", "Heebo", sans-serif';
        ctx.fillStyle = '#e9d5ff';
        ctx.textAlign = 'left';
        ctx.fillText('⚡ הפעלת RAAS (רנין → כיווץ כלי דם!)', 18, 224);
      }

      // Live Telemetry Box
      ctx.fillStyle = 'rgba(7, 13, 26, 0.92)';
      ctx.strokeStyle = map < 65 ? '#ef4444' : '#06b6d4';
      ctx.lineWidth = 1.3;
      ctx.fillRect(16, 16, 228, 72);
      ctx.strokeRect(16, 16, 228, 72);
      ctx.font = '800 12.5px ui-monospace, monospace';
      ctx.textAlign = 'left';
      ctx.fillStyle = map < 65 ? '#f87171' : '#22d3ee';
      ctx.fillText(`MAP: ${map} mmHg  |  GFR: ${gfr} mL/min`, 26, 38);
      ctx.fillStyle = urineHr < 25 ? '#fbbf24' : '#67e8f9';
      ctx.fillText(`תפוקת שתן: ${urineHr} mL/hr`, 26, 58);
      ctx.font = '700 10.5px "Segoe UI", "Heebo", sans-serif';
      ctx.fillStyle = map < 65 ? '#fca5a5' : st.crushMode ? '#fdba74' : '#a7f3d0';
      ctx.fillText(
        map < 65
          ? '⚠️ הלם! כשל כלייתי טרום-כלייתי (אוליגוריה)'
          : st.crushMode
            ? '⚠️ מיוגלובין סותם אבוביות (תסמונת מעיכה!)'
            : '✓ זילוח וסינון כלייתי תקינים',
        26,
        76
      );

      // Labels
      ctx.font = '700 11px "Segoe UI", "Heebo", sans-serif';
      ctx.fillStyle = '#fef3c7';
      ctx.textAlign = 'center';
      ctx.fillText('פקעית + באומן', gx, gy + 62);
      ctx.fillText('לולאת הנלה', 302, 358);
      ctx.fillStyle = '#67e8f9';
      ctx.fillText('צינור מאסף', 438, 78);
    }

    // -----------------------------------------------------------------------
    // 4. BRAIN MENINGES + CIRCLE OF WILLIS + EPIDURAL HEMATOMA ICP RENDERER
    // -----------------------------------------------------------------------
    function renderBrain(st, t) {
      const icp = st.brainIcp;
      const map = st.brainMap;
      const cpp = map - icp;
      const severity = clamp((icp - 12) / 30, 0, 1); // 0..1
      const shiftPx = severity * 26;
      const herniation = icp >= 28;
      const cushing = icp >= 24;

      const cx = 256;
      const cy = 186;

      // 1. Cranial Bone Vault (Skull)
      ctx.fillStyle = '#e5dcc8';
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.ellipse(cx, cy, 134, 148, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // 2. Dura Mater (tough fibrous outer meningeal layer)
      ctx.fillStyle = '#1e293b';
      ctx.strokeStyle = '#a78bfa';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.ellipse(cx, cy, 120, 134, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // 3. Brain Parenchyma (visibly compressed & shifted right as right-side epidural hematoma grows!)
      ctx.save();
      ctx.beginPath();
      ctx.ellipse(cx, cy, 114, 128, 0, 0, Math.PI * 2);
      ctx.clip();

      const brainGrad = ctx.createRadialGradient(cx + shiftPx * 0.4, cy - 12, 16, cx, cy, 128);
      brainGrad.addColorStop(0, '#e8bfb8');
      brainGrad.addColorStop(0.75, '#c9938e');
      brainGrad.addColorStop(1, '#9e6968');
      ctx.fillStyle = brainGrad;
      ctx.beginPath();
      ctx.ellipse(cx + shiftPx * 0.45, cy + severity * 8, 108 - severity * 14, 122, 0, 0, Math.PI * 2);
      ctx.fill();

      // Shifted Midline Falx Cerebri!
      ctx.strokeStyle = severity > 0.25 ? '#fb923c' : '#cbd5e1';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(cx, cy - 124);
      ctx.quadraticCurveTo(cx + shiftPx, cy, cx + shiftPx * 0.2, cy + 124);
      ctx.stroke();

      // Lateral Ventricles with Circulating Cyan CSF Particles (ipsilateral ventricle squashed!)
      const leftVentW = Math.max(4, 18 - severity * 14);
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.ellipse(cx - 22 + shiftPx * 0.8, cy - 10, leftVentW, 28, -0.15, 0, Math.PI * 2);
      ctx.ellipse(cx + 26 + shiftPx * 0.55, cy - 10, 19, 30, 0.15, 0, Math.PI * 2);
      ctx.fill();

      // Circle of Willis Arterial Polygon at Center Base (pulses with CPP!)
      const cppPulse = cpp > 45 ? 0.5 + 0.5 * Math.sin(t * 5) : 0.2;
      ctx.strokeStyle = cpp < 60 ? '#fb923c' : `rgba(239, 68, 68, ${0.65 + cppPulse * 0.35})`;
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      const wx = cx + shiftPx * 0.55;
      const wy = cy + 28;
      ctx.moveTo(wx, wy - 20);
      ctx.lineTo(wx + 18, wy - 8);
      ctx.lineTo(wx + 14, wy + 14);
      ctx.lineTo(wx, wy + 22);
      ctx.lineTo(wx - 14, wy + 14);
      ctx.lineTo(wx - 18, wy - 8);
      ctx.closePath();
      ctx.stroke();

      // Brainstem descending toward Foramen Magnum (herniates downward under high ICP!)
      ctx.fillStyle = herniation ? '#f43f5e' : '#d6a49e';
      ctx.beginPath();
      ctx.ellipse(cx + shiftPx * 0.35, cy + 102 + severity * 14, 18, 30, 0, 0, Math.PI * 2);
      ctx.fill();

      // Biconvex Epidural Hematoma (Middle Meningeal Artery bleed between Skull & Dura!)
      if (severity > 0.04) {
        const pulse = 0.5 + 0.5 * Math.sin(t * 6);
        const hx = cx - 108 + severity * 16;
        const hy = cy - 6;
        const hrx = 8 + severity * 40;
        const hry = 28 + severity * 52;

        ctx.fillStyle = `rgba(220, 38, 38, ${0.86 + pulse * 0.12})`;
        ctx.beginPath();
        ctx.ellipse(hx, hy, hrx, hry, -0.06, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#fca5a5';
        ctx.lineWidth = 2;
        ctx.stroke();

        // Bleeding Middle Meningeal Artery spark
        ctx.strokeStyle = '#fef08a';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(hx - hrx * 0.5, hy + 26);
        ctx.lineTo(hx, hy);
        ctx.stroke();
      }
      ctx.restore();

      // Right-Side Live CN III Pupil Comparison (PERRLA vs Unilateral Blown Pupil Anisocoria!)
      const pBoxX = 408;
      const pBoxY = 20;
      ctx.fillStyle = 'rgba(7, 13, 26, 0.92)';
      ctx.strokeStyle = herniation ? '#ef4444' : 'rgba(56, 189, 248, 0.45)';
      ctx.lineWidth = 1.3;
      ctx.fillRect(pBoxX, pBoxY, 118, 128);
      ctx.strokeRect(pBoxX, pBoxY, 118, 128);

      ctx.font = '800 10.5px "Segoe UI", "Heebo", sans-serif';
      ctx.fillStyle = herniation ? '#f87171' : '#7dd3fc';
      ctx.textAlign = 'center';
      ctx.fillText('בדיקת אישונים (CN III)', pBoxX + 59, pBoxY + 18);

      // Right Eye (Ipsilateral to hematoma -> dilates to 7mm blown pupil when ICP high!)
      const rPupilR = 5.5 + severity * 9.5;
      const lPupilR = 5.5;
      [
        { x: pBoxX + 34, r: rPupilR, lbl: 'ימין' },
        { x: pBoxX + 84, r: lPupilR, lbl: 'שמאל' },
      ].forEach((eye) => {
        ctx.fillStyle = '#f8fafc';
        ctx.beginPath();
        ctx.arc(eye.x, pBoxY + 56, 17, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#38bdf8';
        ctx.beginPath();
        ctx.arc(eye.x, pBoxY + 56, 12, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#090d16';
        ctx.beginPath();
        ctx.arc(eye.x, pBoxY + 56, Math.min(11.5, eye.r), 0, Math.PI * 2);
        ctx.fill();
        ctx.font = '700 9.5px "Segoe UI", "Heebo", sans-serif';
        ctx.fillStyle = '#cbd5e1';
        ctx.fillText(eye.lbl, eye.x, pBoxY + 86);
      });

      ctx.font = '800 10px "Segoe UI", "Heebo", sans-serif';
      ctx.fillStyle = herniation ? '#fca5a5' : '#6ee7b7';
      ctx.fillText(herniation ? '⚠️ אניסוקוריה! (CN III)' : '✓ PERRLA שווים', pBoxX + 59, pBoxY + 112);

      // CPP / ICP Live Telemetry Panel (Left Top)
      ctx.fillStyle = 'rgba(7, 13, 26, 0.92)';
      ctx.strokeStyle = cpp < 60 ? '#ef4444' : '#c084fc';
      ctx.lineWidth = 1.3;
      ctx.fillRect(14, 16, 176, 94);
      ctx.strokeRect(14, 16, 176, 94);
      ctx.textAlign = 'left';
      ctx.font = '800 12px ui-monospace, monospace';
      ctx.fillStyle = icp > 20 ? '#f87171' : '#e9d5ff';
      ctx.fillText(`ICP: ${icp} mmHg`, 24, 38);
      ctx.fillStyle = '#cbd5e1';
      ctx.fillText(`MAP: ${map} mmHg`, 24, 56);
      ctx.fillStyle = cpp < 60 ? '#ef4444' : '#4ade80';
      ctx.fillText(`CPP = ${cpp} mmHg`, 24, 76);
      ctx.font = '700 10px "Segoe UI", "Heebo", sans-serif';
      ctx.fillStyle = cushing ? '#fb923c' : '#a7f3d0';
      ctx.fillText(
        cushing ? '🚨 משולש קושינג / הרניאציה!' : '✓ זילוח מוחי תקין (≥60)',
        24,
        98
      );

      // Labels
      ctx.font = '700 10.5px "Segoe UI", "Heebo", sans-serif';
      ctx.fillStyle = '#e9d5ff';
      ctx.textAlign = 'right';
      ctx.fillText('קרום דורה (Dura)', 124, 146);
      ctx.fillStyle = '#fca5a5';
      ctx.textAlign = 'left';
      ctx.fillText('מעגל וויליס', 404, 218);
      ctx.fillStyle = '#38bdf8';
      ctx.fillText('חדרי CSF', 404, 174);
    }

    const animate = (ts) => {
      rafId = requestAnimationFrame(animate);
      if (!lastTs) lastTs = ts;
      const dt = Math.min(0.05, (ts - lastTs) / 1000);
      lastTs = ts;
      elapsed += dt;

      const st = simRef.current;
      cardiacPhase = (cardiacPhase + (st.simHr / 60) * dt) % 1;
      respPhase = (respPhase + (st.simRr / 60) * dt) % 1;

      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.fillStyle = '#070e1d';
      ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

      // Subtle laboratory micro-grid
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.05)';
      ctx.lineWidth = 1;
      for (let x = 27; x < CANVAS_W; x += 27) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, CANVAS_H);
        ctx.stroke();
      }
      for (let y = 27; y < CANVAS_H; y += 27) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(CANVAS_W, y);
        ctx.stroke();
      }

      if (st.activeTab === 'heart') {
        renderHeart(st, cardiacPhase, elapsed);
      } else if (st.activeTab === 'alveoli') {
        renderAlveoli(st, respPhase, elapsed);
      } else if (st.activeTab === 'nephron') {
        renderNephron(st, elapsed);
      } else {
        renderBrain(st, elapsed);
      }

      ctx.restore();
    };

    rafId = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(rafId);
  }, [isOpen]);

  if (!isOpen) return null;

  const activeMeta = CUTAWAYS.find((c) => c.id === activeTab) || CUTAWAYS[0];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="micro-cutaway-modal-title"
      dir="rtl"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose?.();
      }}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 9999,
        background: 'rgba(2, 6, 18, 0.82)',
        backdropFilter: 'blur(8px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 16,
      }}
    >
      <div
        style={{
          width: '100%',
          maxWidth: 980,
          maxHeight: '92vh',
          background: 'linear-gradient(180deg, #0f1b33 0%, #091122 100%)',
          border: '1px solid rgba(56, 189, 248, 0.35)',
          borderRadius: 16,
          boxShadow: '0 24px 64px rgba(0, 0, 0, 0.75)',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
          color: '#f1f5f9',
        }}
      >
        {/* TOP MODAL HEADER */}
        <div
          style={{
            padding: '12px 16px',
            background: 'rgba(8, 15, 30, 0.95)',
            borderBottom: '1px solid rgba(148, 163, 184, 0.16)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 10,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div
              style={{
                width: 34,
                height: 34,
                borderRadius: 10,
                background: `${activeMeta.color}22`,
                border: `1px solid ${activeMeta.color}66`,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: activeMeta.color,
              }}
            >
              <Sparkles size={18} />
            </div>
            <div>
              <h2
                id="micro-cutaway-modal-title"
                style={{ margin: 0, fontSize: '1.02rem', fontWeight: 800, color: '#f8fafc' }}
              >
                {activeMeta.titleHe}
              </h2>
              <div style={{ fontSize: '0.73rem', color: '#94a3b8' }}>{activeMeta.subtitleHe}</div>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="סגור חלון מיקרו-אנטומיה"
            style={{
              background: 'rgba(30, 41, 59, 0.85)',
              border: '1px solid rgba(148, 163, 184, 0.3)',
              borderRadius: 9,
              width: 34,
              height: 34,
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#e2e8f0',
              cursor: 'pointer',
              flexShrink: 0,
            }}
          >
            <X size={18} />
          </button>
        </div>

        {/* 4 CUTAWAY SELECTOR TABS */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(4, 1fr)',
            gap: 6,
            padding: '10px 16px',
            background: 'rgba(11, 19, 36, 0.85)',
            borderBottom: '1px solid rgba(148, 163, 184, 0.12)',
          }}
        >
          {CUTAWAYS.map((c) => {
            const Icon = c.icon;
            const active = activeTab === c.id;
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => setActiveTab(c.id)}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 6,
                  padding: '8px 10px',
                  borderRadius: 10,
                  border: active ? `1px solid ${c.color}` : '1px solid rgba(148, 163, 184, 0.18)',
                  background: active ? `${c.color}26` : 'rgba(15, 23, 42, 0.72)',
                  color: active ? '#f8fafc' : '#94a3b8',
                  fontSize: '0.79rem',
                  fontWeight: active ? 800 : 600,
                  fontFamily: 'inherit',
                  cursor: 'pointer',
                  transition: 'all 0.15s ease',
                }}
              >
                <Icon size={15} style={{ color: c.color }} />
                <span>{c.labelHe}</span>
              </button>
            );
          })}
        </div>

        {/* MODAL BODY: LIVE ANIMATED CANVAS + SCIENTIFIC EXPLANATION */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'minmax(0, 1.32fr) minmax(260px, 1fr)',
            gap: 14,
            padding: 16,
            overflowY: 'auto',
          }}
        >
          {/* LEFT/MAIN: ANIMATED 2D MICRO-ANATOMY CANVAS + INTERACTIVE CONTROLS */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div
              style={{
                borderRadius: 12,
                overflow: 'hidden',
                border: '1px solid rgba(56, 189, 248, 0.3)',
                background: '#070e1d',
                boxShadow: 'inset 0 0 24px rgba(0, 0, 0, 0.65)',
              }}
            >
              <canvas
                ref={canvasRef}
                style={{ width: '100%', height: 'auto', display: 'block', aspectRatio: `${CANVAS_W} / ${CANVAS_H}` }}
              />
            </div>

            {/* CONTEXT-SPECIFIC INTERACTIVE PHYSIOLOGY CONTROLS */}
            <div
              style={{
                background: 'rgba(15, 23, 42, 0.82)',
                border: '1px solid rgba(148, 163, 184, 0.2)',
                borderRadius: 11,
                padding: '10px 12px',
                display: 'flex',
                flexDirection: 'column',
                gap: 9,
              }}
            >
              {activeTab === 'heart' && (
                <>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
                    <span style={{ fontSize: '0.78rem', fontWeight: 700, color: '#e2e8f0' }}>
                      ❤️ קצב לב (HR): <strong style={{ color: '#f87171' }}>{simHr} BPM</strong>
                    </span>
                    <button
                      type="button"
                      onClick={() => setStemiMode((v) => !v)}
                      style={{
                        padding: '5px 11px',
                        borderRadius: 8,
                        border: stemiMode ? '1px solid #fb923c' : '1px solid rgba(148, 163, 184, 0.28)',
                        background: stemiMode ? 'rgba(249, 115, 22, 0.28)' : 'rgba(30, 41, 59, 0.8)',
                        color: stemiMode ? '#ffedd5' : '#cbd5e1',
                        fontSize: '0.75rem',
                        fontWeight: 800,
                        fontFamily: 'inherit',
                        cursor: 'pointer',
                      }}
                    >
                      {stemiMode ? '🔥 אוטם STEMI (חסימת LAD) פעיל' : 'הפעל הדמיית אוטם STEMI'}
                    </button>
                  </div>
                  <input
                    type="range"
                    min={45}
                    max={180}
                    value={simHr}
                    onChange={(e) => setSimHr(Number(e.target.value))}
                    style={{ width: '100%', accentColor: '#ef4444', cursor: 'pointer' }}
                  />
                </>
              )}

              {activeTab === 'alveoli' && (
                <>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
                    <span style={{ fontSize: '0.78rem', fontWeight: 700, color: '#e2e8f0' }}>
                      🫁 קצב נשימה (RR): <strong style={{ color: '#38bdf8' }}>{simRr} /דק׳</strong>
                    </span>
                    <div style={{ display: 'flex', gap: 5 }}>
                      {[
                        { id: 'normal', label: '✓ תקין' },
                        { id: 'asthma', label: '⚡ אסתמה (כיווץ)' },
                        { id: 'edema', label: '💧 בצקת ריאות' },
                      ].map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setAlveoliState(opt.id)}
                          style={{
                            padding: '4px 10px',
                            borderRadius: 8,
                            border: alveoliState === opt.id ? '1px solid #38bdf8' : '1px solid rgba(148, 163, 184, 0.25)',
                            background: alveoliState === opt.id ? 'rgba(14, 165, 233, 0.26)' : 'rgba(30, 41, 59, 0.8)',
                            color: alveoliState === opt.id ? '#e0f2fe' : '#cbd5e1',
                            fontSize: '0.73rem',
                            fontWeight: 700,
                            fontFamily: 'inherit',
                            cursor: 'pointer',
                          }}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>
                  <input
                    type="range"
                    min={8}
                    max={44}
                    value={simRr}
                    onChange={(e) => setSimRr(Number(e.target.value))}
                    style={{ width: '100%', accentColor: '#38bdf8', cursor: 'pointer' }}
                  />
                </>
              )}

              {activeTab === 'nephron' && (
                <>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
                    <span style={{ fontSize: '0.78rem', fontWeight: 700, color: '#e2e8f0' }}>
                      🩸 לחץ דם עורקי ממוצע (MAP):{' '}
                      <strong style={{ color: nephronMap < 65 ? '#f87171' : '#22d3ee' }}>{nephronMap} mmHg</strong>
                    </span>
                    <button
                      type="button"
                      onClick={() => setCrushMode((v) => !v)}
                      style={{
                        padding: '5px 10px',
                        borderRadius: 8,
                        border: crushMode ? '1px solid #fb923c' : '1px solid rgba(148, 163, 184, 0.28)',
                        background: crushMode ? 'rgba(234, 88, 12, 0.28)' : 'rgba(30, 41, 59, 0.8)',
                        color: crushMode ? '#ffedd5' : '#cbd5e1',
                        fontSize: '0.73rem',
                        fontWeight: 800,
                        fontFamily: 'inherit',
                        cursor: 'pointer',
                      }}
                    >
                      {crushMode ? '💥 מיוגלובין (Crush) פעיל' : 'הדמיית מיוגלובין (Crush)'}
                    </button>
                  </div>
                  <input
                    type="range"
                    min={40}
                    max={120}
                    value={nephronMap}
                    onChange={(e) => setNephronMap(Number(e.target.value))}
                    style={{ width: '100%', accentColor: nephronMap < 65 ? '#ef4444' : '#06b6d4', cursor: 'pointer' }}
                  />
                </>
              )}

              {activeTab === 'brain' && (
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.76rem', marginBottom: 4 }}>
                      <span style={{ fontWeight: 700 }}>🧠 לחץ תוך-גולגולתי (ICP)</span>
                      <strong style={{ color: brainIcp > 20 ? '#f87171' : '#c084fc' }}>{brainIcp} mmHg</strong>
                    </div>
                    <input
                      type="range"
                      min={10}
                      max={45}
                      value={brainIcp}
                      onChange={(e) => setBrainIcp(Number(e.target.value))}
                      style={{ width: '100%', accentColor: brainIcp > 20 ? '#ef4444' : '#c084fc', cursor: 'pointer' }}
                    />
                  </div>
                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.76rem', marginBottom: 4 }}>
                      <span style={{ fontWeight: 700 }}>🩸 לחץ עורקי ממוצע (MAP)</span>
                      <strong style={{ color: '#38bdf8' }}>{brainMap} mmHg</strong>
                    </div>
                    <input
                      type="range"
                      min={65}
                      max={130}
                      value={brainMap}
                      onChange={(e) => setBrainMap(Number(e.target.value))}
                      style={{ width: '100%', accentColor: '#38bdf8', cursor: 'pointer' }}
                    />
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* RIGHT: SCIENTIFIC HEBREW EXPLANATIONS */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div
              style={{
                background: 'rgba(15, 23, 42, 0.78)',
                border: '1px solid rgba(148, 163, 184, 0.18)',
                borderRadius: 11,
                padding: '10px 12px',
              }}
            >
              <div style={{ fontSize: '0.8rem', fontWeight: 800, color: '#7dd3fc', marginBottom: 4, display: 'flex', alignItems: 'center', gap: 6 }}>
                <Activity size={14} /> מבנה מיקרו-אנטומי
              </div>
              <p style={{ margin: 0, fontSize: '0.78rem', lineHeight: 1.55, color: '#e2e8f0' }}>
                {activeMeta.anatomyHe}
              </p>
            </div>

            <div
              style={{
                background: 'rgba(14, 165, 233, 0.09)',
                border: '1px solid rgba(56, 189, 248, 0.28)',
                borderRadius: 11,
                padding: '10px 12px',
              }}
            >
              <div style={{ fontSize: '0.8rem', fontWeight: 800, color: '#bae6fd', marginBottom: 4 }}>
                🔬 פיזיולוגיה ונוסחה קלינית
              </div>
              <p style={{ margin: 0, fontSize: '0.78rem', lineHeight: 1.55, color: '#cbd5e1' }}>
                {activeMeta.physiologyHe}
              </p>
              <div
                style={{
                  marginTop: 8,
                  padding: '5px 9px',
                  borderRadius: 7,
                  background: 'rgba(7, 13, 26, 0.85)',
                  border: '1px solid rgba(56, 189, 248, 0.3)',
                  fontFamily: 'ui-monospace, SFMono-Regular, monospace',
                  fontSize: '0.72rem',
                  color: '#7dd3fc',
                  direction: 'ltr',
                  textAlign: 'center',
                }}
              >
                {activeMeta.formula}
              </div>
            </div>

            <div
              style={{
                background: 'rgba(239, 68, 68, 0.1)',
                border: '1px solid rgba(248, 113, 113, 0.38)',
                borderRadius: 11,
                padding: '10px 12px',
              }}
            >
              <div style={{ fontSize: '0.8rem', fontWeight: 800, color: '#fca5a5', marginBottom: 4, display: 'flex', alignItems: 'center', gap: 6 }}>
                <AlertTriangle size={14} /> משמעות למע&quot;ר ועזרה ראשונה
              </div>
              <p style={{ margin: 0, fontSize: '0.78rem', lineHeight: 1.55, color: '#fee2e2' }}>
                {activeMeta.firstAidHe}
              </p>
            </div>

            <div style={{ fontSize: '0.68rem', color: '#64748b', textAlign: 'center', marginTop: 'auto' }}>
              טיפ: ניתן ללחוץ על מקש <kbd style={{ padding: '1px 5px', borderRadius: 4, background: '#1e293b', color: '#cbd5e1' }}>Esc</kbd> לסגירה מהירה
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
