import React, { useEffect, useRef, useState } from 'react';
import { Layers, Scan, Crosshair, ZoomIn, User, BookOpen } from 'lucide-react';
import { ANATOMY_MAP, BODY_REGIONS, FULL_BODY_ORGANS } from '../data/anatomyDatabase';
import { computeArterialWave } from '../engines/PhysiologyEngine';

const W = 540;
const H = 680;

const LAYER_PEEL_PRESETS = {
  epidermis: 0,
  dermis: 15,
  capillaries: 24,
  subcutaneous: 28,
  fascia: 36,
  muscle: 44,
  tendon: 52,
  nerve: 78,
  vein: 84,
  artery: 90,
};

const PURE_ORGAN_SUMMARIES = {
  brain: 'מרכז העיבוד, התודעה, התנועה הרצונית והבקרה האוטונומית בתוך חלל הגולגולת — כולל שתי המיספרות, מוחון וגזע המוח.',
  eyes_pupils: 'איבר הראייה הקולט אור ברשתית ומעביר אותות דרך עצב הראייה (CN II); קוטר האישון מווסת ע"י עצב III והמערכת האוטונומית.',
  thyroid: 'בלוטה אנדוקרינית בצורת פרפר בקדמת הצוואר המפרישה הורמוני T3/T4 לוויסות חילוף החומרים, בסמיכות לגרון ומיתרי הקול.',
  carotid: 'עורקי התרדמה והוורידים הג׳וגולריים מובילים דם מחומצן למוח ומנקזים דם ורידי חזרה אל הווריד הנבוב העליון.',
  trachea: 'צינור הולכת אוויר המחוזק ב-16–20 טבעות סחוס היאליני בצורת C ומתפצל בקרינה לשני סימפונות ראשיים.',
  heart: 'משאבה שרירית בת 4 מדורים ו-4 מסתמים במדיאסטינום האמצעי הפועמת במנוחה ~72 פעימות לדקה ומזרימה ~5 ליטר דם בדקה.',
  lungs: 'שתי ריאות ספוגיות בחלל בית החזה (3 אונות בימין, 2 בשמאל) המכילות ~300 מיליון נאדיות לחילוף O₂ ו-CO₂.',
  aorta: 'העורק האלסטי הגדול ביותר בגוף — יוצא מהחדר השמאלי, מתקשת מעל הלב ויורד לאורך עמוד השדרה לחלוקת דם לכל האיברים.',
  diaphragm: 'כיפת שריר שלד דקה המפרידה בין חלל החזה לבטן ומייצרת כ-70% משינוי הנפח בשאיפה תחת עצבוב עצב הסרעפת (C3–C5).',
  liver: 'האיבר הפנימי הגדול ביותר בבטן הימנית העליונה — מווסת גלוקוז, מייצר חלבוני פלזמה ומרה ומסנן דם ממערכת העיכול.',
  stomach: 'שק שרירי תלת-שכבתי בבטן השמאלית העליונה המפריש HCl ופפסין לפירוק מכני וכימי ראשוני של המזון.',
  spleen: 'איבר לימפתי עשיר בכלי דם בבטן השמאלית העליונה — מסנן כדוריות דם אדומות ישנות ומשתתף בבקרה חיסונית.',
  pancreas: 'בלוטה משולבת מאחורי הקיבה: חלק אקסוקריני מפריש אנזימי עיכול וביקרבונט, וחלק אנדוקריני (איי לנגרהנס) מפריש אינסולין וגלוקגון.',
  kidneys: 'זוג איברים רטרופריטונאליים המכילים כמיליון נפרונים בכל כליה לסינון פלזמה, איזון נוזלים, אלקטרוליטים ו-pH.',
  abdomen: 'המעי הדק (~6 מ׳, אתר הספיגה העיקרי באמצעות סיסים) והמעי הגס (~1.5 מ׳, ספיגת מים ומיקרוביום) בחלל הצפק.',
  bladder: 'איבר שריר חלק (Detrusor) באגן הקדמי האוגר שתן מהכליות דרך שני השופכנים ומאפשר התרוקנות מבוקרת.',
  reproductive: 'מערכת הרבייה האנושית: בנקבה רחם, חצוצרות ושחלות לייצור ביציות והורמוני מין; בזכר ערמונית ואשכים.',
  skeleton: '206 עצמות השלד הצירי וההיקפי — מסגרת מבנית לתנועה, הגנה על איברים חיוניים, מאגר סידן וייצור תאי דם במח העצם.',
};

const PURE_QUICK_ORGAN_IDS = [
  'brain',
  'thyroid',
  'trachea',
  'heart',
  'lungs',
  'aorta',
  'diaphragm',
  'liver',
  'stomach',
  'spleen',
  'pancreas',
  'kidneys',
  'abdomen',
  'bladder',
  'skeleton',
];

/**
 * Coordinates (in logical 540x680 canvas space) for all 18 clickable FULL_BODY_ORGANS
 * used for rendering highlights, hover hints, and accurate hit-testing.
 */
function getOrganAnchors(gender) {
  const cx = W * 0.5;
  const isF = gender === 'female';
  return {
    brain: { x: cx, y: 46, rx: 25, ry: 20 },
    eyes_pupils: { x: cx, y: 65, rx: 22, ry: 9 },
    thyroid: { x: cx, y: 118, rx: 12, ry: 8 },
    carotid: { x: cx - 12, y: 108, rx: 10, ry: 16, altX: cx + 12, altY: 108 },
    trachea: { x: cx, y: 146, rx: 9, ry: 20 },
    heart: { x: cx + 8, y: 198, rx: 19, ry: 21 },
    aorta: { x: cx + 2, y: 168, rx: 11, ry: 14, descY1: 214, descY2: 318 },
    lungs: { x: cx - 25, y: 192, rx: 20, ry: 36, altX: cx + 26, altY: 192 },
    diaphragm: { x: cx, y: 233, rx: 42, ry: 9 },
    liver: { x: cx - 21, y: 249, rx: 22, ry: 15 },
    stomach: { x: cx + 17, y: 252, rx: 15, ry: 14 },
    spleen: { x: cx + 35, y: 255, rx: 10, ry: 12 },
    pancreas: { x: cx + 3, y: 268, rx: 18, ry: 7 },
    kidneys: { x: cx - 25, y: 279, rx: 11, ry: 14, altX: cx + 25, altY: 279 },
    abdomen: { x: cx, y: 300, rx: 32, ry: 24 },
    bladder: { x: cx, y: 346, rx: 14, ry: 10 },
    reproductive: { x: cx, y: isF ? 334 : 362, rx: isF ? 18 : 13, ry: 10 },
    skeleton: { x: cx, y: 344, rx: isF ? 52 : 44, ry: 26 },
  };
}

function getRegionPillPos(reg, gender) {
  const pos = reg.bodyPos[gender] || reg.bodyPos.male;
  const rx = pos.x * W;
  const ry = pos.y * H;
  // Place central region pills cleanly outside the torso margins so they never occlude organs
  if (reg.id === 'neck') return { px: W * 0.5 - 92, py: 114, rx, ry };
  if (reg.id === 'chest') return { px: W * 0.5 - 122, py: 186, rx, ry };
  if (reg.id === 'abdomen') return { px: W * 0.5 + 114, py: 282, rx, ry };
  if (reg.id === 'upperArm') return { px: rx - 62, py: ry - 10, rx, ry };
  if (reg.id === 'forearm') return { px: rx - 58, py: ry + 4, rx, ry };
  if (reg.id === 'thigh') return { px: rx - 76, py: ry, rx, ry };
  return { px: rx - 66, py: ry, rx, ry };
}

function hitTestAll18Organs(x, y, gender) {
  const a = getOrganAnchors(gender);
  const inEll = (px, py, ex, ey, rx, ry) => {
    const dx = (px - ex) / rx;
    const dy = (py - ey) / ry;
    return dx * dx + dy * dy <= 1.0;
  };

  // Ordered most-specific -> broadest so every single one of the 18 organs is cleanly pickable!
  if (inEll(x, y, a.eyes_pupils.x, a.eyes_pupils.y, a.eyes_pupils.rx, a.eyes_pupils.ry)) return FULL_BODY_ORGANS.eyes_pupils;
  if (inEll(x, y, a.brain.x, a.brain.y, a.brain.rx, a.brain.ry)) return FULL_BODY_ORGANS.brain;
  if (inEll(x, y, a.thyroid.x, a.thyroid.y, a.thyroid.rx, a.thyroid.ry)) return FULL_BODY_ORGANS.thyroid;
  if (
    inEll(x, y, a.carotid.x, a.carotid.y, a.carotid.rx, a.carotid.ry) ||
    inEll(x, y, a.carotid.altX, a.carotid.altY, a.carotid.rx, a.carotid.ry)
  ) {
    return FULL_BODY_ORGANS.carotid;
  }
  if (inEll(x, y, a.trachea.x, a.trachea.y, a.trachea.rx, a.trachea.ry)) return FULL_BODY_ORGANS.trachea;
  if (inEll(x, y, a.heart.x, a.heart.y, a.heart.rx, a.heart.ry)) return FULL_BODY_ORGANS.heart;
  if (
    inEll(x, y, a.aorta.x, a.aorta.y, a.aorta.rx, a.aorta.ry) ||
    (Math.abs(x - a.aorta.x) < 7 && y >= a.aorta.descY1 && y <= a.aorta.descY2 && Math.abs(y - 268) > 8)
  ) {
    return FULL_BODY_ORGANS.aorta;
  }
  if (inEll(x, y, a.diaphragm.x, a.diaphragm.y, a.diaphragm.rx, a.diaphragm.ry)) return FULL_BODY_ORGANS.diaphragm;
  if (inEll(x, y, a.spleen.x, a.spleen.y, a.spleen.rx, a.spleen.ry)) return FULL_BODY_ORGANS.spleen;
  if (inEll(x, y, a.pancreas.x, a.pancreas.y, a.pancreas.rx, a.pancreas.ry)) return FULL_BODY_ORGANS.pancreas;
  if (inEll(x, y, a.stomach.x, a.stomach.y, a.stomach.rx, a.stomach.ry)) return FULL_BODY_ORGANS.stomach;
  if (inEll(x, y, a.liver.x, a.liver.y, a.liver.rx, a.liver.ry)) return FULL_BODY_ORGANS.liver;
  if (
    inEll(x, y, a.kidneys.x, a.kidneys.y, a.kidneys.rx, a.kidneys.ry) ||
    inEll(x, y, a.kidneys.altX, a.kidneys.altY, a.kidneys.rx, a.kidneys.ry)
  ) {
    return FULL_BODY_ORGANS.kidneys;
  }
  if (inEll(x, y, a.reproductive.x, a.reproductive.y, a.reproductive.rx, a.reproductive.ry)) return FULL_BODY_ORGANS.reproductive;
  if (inEll(x, y, a.bladder.x, a.bladder.y, a.bladder.rx, a.bladder.ry)) return FULL_BODY_ORGANS.bladder;
  if (
    inEll(x, y, a.lungs.x, a.lungs.y, a.lungs.rx, a.lungs.ry) ||
    inEll(x, y, a.lungs.altX, a.lungs.altY, a.lungs.rx, a.lungs.ry)
  ) {
    return FULL_BODY_ORGANS.lungs;
  }
  if (inEll(x, y, a.abdomen.x, a.abdomen.y, a.abdomen.rx, a.abdomen.ry)) return FULL_BODY_ORGANS.abdomen;
  if (inEll(x, y, a.skeleton.x, a.skeleton.y, a.skeleton.rx, a.skeleton.ry)) return FULL_BODY_ORGANS.skeleton;

  // Limb bones / clavicles fallback -> skeleton
  const cx = W * 0.5;
  if (Math.abs(x - cx) < 62 && y > 130 && y < 148) return FULL_BODY_ORGANS.skeleton;
  if (Math.abs(x - cx) < 48 && y > 380 && y < 630) return FULL_BODY_ORGANS.skeleton;

  return null;
}

/**
 * מצייר קווי מתאר אנטומיים מדויקים וריאליסטיים של גוף אדם מלא (זכר או נקבה)
 */
function traceBodySilhouette(ctx, gender, breathOffset = 0) {
  const cx = W * 0.5;
  const isF = gender === 'female';

  const neckW = isF ? 16.5 : 21.5;
  const shX = isF ? 66 : 82;
  const shY = isF ? 140 : 136;
  const axillaX = isF ? 46 : 58;
  const axillaY = isF ? 194 : 198;
  const chestW = (isF ? 49 : 58) + breathOffset * 2.2;
  const waistW = isF ? 36 : 49;
  const hipW = isF ? 62 : 53;
  const hipY = isF ? 344 : 338;
  const crotchY = isF ? 378 : 374;

  const elbowOutX = isF ? 100 : 114;
  const elbowInX = isF ? 78 : 88;
  const elbowY = 266;
  const wristOutX = isF ? 124 : 138;
  const wristInX = isF ? 108 : 119;
  const wristY = 352;
  const handTipY = 412;

  const thighOutX = isF ? 61 : 55;
  const kneeOutX = isF ? 42 : 44;
  const kneeInX = isF ? 11 : 12;
  const kneeY = 496;
  const calfOutX = isF ? 44 : 46;
  const calfInX = isF ? 10 : 11;
  const calfY = 548;
  const ankleOutX = isF ? 29 : 31;
  const ankleInX = isF ? 13 : 14;
  const ankleY = 626;
  const footY = 656;

  ctx.beginPath();
  ctx.moveTo(cx - neckW, 108);
  ctx.bezierCurveTo(cx - neckW - 14, 122, cx - shX + 12, shY - 8, cx - shX, shY + 12);
  ctx.bezierCurveTo(cx - shX - 10, shY + 42, cx - elbowOutX + 4, elbowY - 38, cx - elbowOutX, elbowY);
  ctx.bezierCurveTo(cx - elbowOutX - 8, elbowY + 26, cx - wristOutX + 4, wristY - 26, cx - wristOutX, wristY);
  ctx.bezierCurveTo(cx - wristOutX - 12, wristY + 18, cx - wristOutX - 14, wristY + 34, cx - wristOutX - 4, wristY + 36);
  ctx.bezierCurveTo(cx - wristOutX - 12, wristY + 46, cx - wristOutX - 8, handTipY + 4, cx - wristOutX + 4, handTipY);
  ctx.bezierCurveTo(cx - wristInX + 2, handTipY - 4, cx - wristInX + 6, wristY + 28, cx - wristInX, wristY);
  ctx.bezierCurveTo(cx - wristInX + 12, wristY - 32, cx - elbowInX - 4, elbowY + 24, cx - elbowInX, elbowY - 4);
  ctx.bezierCurveTo(cx - elbowInX + 14, elbowY - 32, cx - axillaX - 12, axillaY + 18, cx - axillaX, axillaY);
  ctx.bezierCurveTo(cx - chestW, axillaY + 24, cx - waistW - 4, 266, cx - waistW, 286);
  ctx.bezierCurveTo(cx - waistW - 8, 308, cx - hipW, 322, cx - hipW, hipY);
  ctx.bezierCurveTo(cx - thighOutX - 2, 392, cx - thighOutX + 6, 444, cx - kneeOutX, kneeY);
  ctx.bezierCurveTo(cx - calfOutX - 4, 520, cx - calfOutX, calfY, cx - ankleOutX, ankleY);
  ctx.bezierCurveTo(cx - ankleOutX - 10, footY - 8, cx - ankleOutX - 12, footY + 4, cx - ankleOutX + 4, footY + 4);
  ctx.bezierCurveTo(cx - ankleInX - 2, footY + 6, cx - ankleInX + 4, footY - 4, cx - ankleInX, ankleY);
  ctx.bezierCurveTo(cx - calfInX + 2, calfY + 8, cx - calfInX - 4, 524, cx - kneeInX, kneeY);
  ctx.bezierCurveTo(cx - kneeInX + 4, 446, cx - 10, 405, cx - 4, crotchY);
  ctx.quadraticCurveTo(cx, crotchY + 6, cx + 4, crotchY);

  ctx.bezierCurveTo(cx + 10, 405, cx + kneeInX - 4, 446, cx + kneeInX, kneeY);
  ctx.bezierCurveTo(cx + calfInX + 4, 524, cx + calfInX - 2, calfY + 8, cx + ankleInX, ankleY);
  ctx.bezierCurveTo(cx + ankleInX - 4, footY - 4, cx + ankleInX + 2, footY + 6, cx + ankleOutX - 4, footY + 4);
  ctx.bezierCurveTo(cx + ankleOutX + 12, footY + 4, cx + ankleOutX + 10, footY - 8, cx + ankleOutX, ankleY);
  ctx.bezierCurveTo(cx + calfOutX, calfY, cx + calfOutX + 4, 520, cx + kneeOutX, kneeY);
  ctx.bezierCurveTo(cx + thighOutX - 6, 444, cx + thighOutX + 2, 392, cx + hipW, hipY);
  ctx.bezierCurveTo(cx + hipW, 322, cx + waistW + 8, 308, cx + waistW, 286);
  ctx.bezierCurveTo(cx + waistW + 4, 266, cx + chestW, axillaY + 24, cx + axillaX, axillaY);
  ctx.bezierCurveTo(cx + axillaX + 12, axillaY + 18, cx + elbowInX - 14, elbowY - 32, cx + elbowInX, elbowY - 4);
  ctx.bezierCurveTo(cx + elbowInX + 4, elbowY + 24, cx + wristInX - 12, wristY - 32, cx + wristInX, wristY);
  ctx.bezierCurveTo(cx + wristInX - 6, wristY + 28, cx + wristInX - 2, handTipY - 4, cx + wristOutX - 4, handTipY);
  ctx.bezierCurveTo(cx + wristOutX + 8, handTipY + 4, cx + wristOutX + 12, wristY + 46, cx + wristOutX + 4, wristY + 36);
  ctx.bezierCurveTo(cx + wristOutX + 14, wristY + 34, cx + wristOutX + 12, wristY + 18, cx + wristOutX, wristY);
  ctx.bezierCurveTo(cx + wristOutX - 4, wristY - 26, cx + elbowOutX + 8, elbowY + 26, cx + elbowOutX, elbowY);
  ctx.bezierCurveTo(cx + elbowOutX - 4, elbowY - 38, cx + shX + 10, shY + 42, cx + shX, shY + 12);
  ctx.bezierCurveTo(cx + shX - 12, shY - 8, cx + neckW + 14, 122, cx + neckW, 108);
  ctx.closePath();
}

function drawHeadInternalAnatomy(ctx, gender, peelRatio, activeOrganId, wave) {
  if (peelRatio < 0.35) return;
  const cx = W * 0.5;
  const isF = gender === 'female';
  const headRx = isF ? 29.5 : 32.5;
  const headRy = isF ? 39 : 41.5;
  const hy = 64;
  const alpha = Math.min(1, (peelRatio - 0.32) * 1.9);

  ctx.save();
  ctx.globalAlpha = alpha;

  // Translucent skull outline
  ctx.strokeStyle = 'rgba(226, 232, 240, 0.72)';
  ctx.fillStyle = 'rgba(15, 23, 42, 0.65)';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.ellipse(cx, hy - 2, headRx * 0.92, headRy * 0.88, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Brain Hemispheres + Gyri folds
  const brainHL = activeOrganId === 'brain';
  const bGrad = ctx.createRadialGradient(cx, 44, 4, cx, 48, 26);
  bGrad.addColorStop(0, brainHL ? '#fde68a' : '#f5d0dc');
  bGrad.addColorStop(0.7, brainHL ? '#f59e0b' : '#d697ad');
  bGrad.addColorStop(1, '#8c4b62');
  ctx.fillStyle = bGrad;
  ctx.beginPath();
  ctx.ellipse(cx - 10, 46, 13, 17, -0.1, 0, Math.PI * 2);
  ctx.ellipse(cx + 10, 46, 13, 17, 0.1, 0, Math.PI * 2);
  ctx.fill();
  // Cortical gyri squiggles
  ctx.strokeStyle = 'rgba(104, 38, 64, 0.65)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(cx, 30);
  ctx.lineTo(cx, 62);
  ctx.moveTo(cx - 18, 42);
  ctx.quadraticCurveTo(cx - 10, 38, cx - 4, 44);
  ctx.moveTo(cx + 18, 42);
  ctx.quadraticCurveTo(cx + 10, 38, cx + 4, 44);
  ctx.moveTo(cx - 17, 52);
  ctx.quadraticCurveTo(cx - 9, 48, cx - 3, 54);
  ctx.moveTo(cx + 17, 52);
  ctx.quadraticCurveTo(cx + 9, 48, cx + 3, 54);
  ctx.stroke();

  // Optic globes, optic nerves & pupils (eyes_pupils)
  const eyeHL = activeOrganId === 'eyes_pupils';
  ctx.strokeStyle = '#fde047';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(cx - 11, 65);
  ctx.lineTo(cx, 57);
  ctx.lineTo(cx + 11, 65);
  ctx.stroke();
  [-11, 11].forEach((ex) => {
    ctx.fillStyle = eyeHL ? '#7dd3fc' : '#e0f2fe';
    ctx.beginPath();
    ctx.arc(cx + ex, 65, 5.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(cx + ex, 65, 2.3, 0, Math.PI * 2);
    ctx.fill();
  });

  // Neck Carotids + Thyroid + Trachea visible over neck when peeled
  const neckW = isF ? 16.5 : 21.5;
  ctx.fillStyle = 'rgba(15, 23, 42, 0.55)';
  ctx.beginPath();
  ctx.roundRect(cx - neckW + 2, 95, (neckW - 2) * 2, 30, 6);
  ctx.fill();

  // Trachea cartilage rings in neck
  ctx.strokeStyle = activeOrganId === 'trachea' ? '#38bdf8' : '#cbd5e1';
  ctx.lineWidth = 2;
  for (let ty = 102; ty <= 130; ty += 5.5) {
    ctx.beginPath();
    ctx.moveTo(cx - 5.5, ty);
    ctx.lineTo(cx + 5.5, ty);
    ctx.stroke();
  }

  // Thyroid butterfly gland
  ctx.fillStyle = activeOrganId === 'thyroid' ? '#e879f9' : '#c084fc';
  ctx.beginPath();
  ctx.ellipse(cx - 6.5, 118, 5, 7, 0.2, 0, Math.PI * 2);
  ctx.ellipse(cx + 6.5, 118, 5, 7, -0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(cx - 4, 116, 8, 4);

  // Pulsing bilateral Carotid Arteries + Internal Jugular Veins in neck
  ctx.strokeStyle = '#3b82f6';
  ctx.lineWidth = 3.0;
  ctx.beginPath();
  ctx.moveTo(cx - 13, 96);
  ctx.lineTo(cx - 12, 132);
  ctx.moveTo(cx + 13, 96);
  ctx.lineTo(cx + 12, 132);
  ctx.stroke();

  ctx.strokeStyle = activeOrganId === 'carotid' ? '#ff6b78' : '#ff2438';
  ctx.lineWidth = 2.8 * (1 + wave * 0.35);
  ctx.beginPath();
  ctx.moveTo(cx - 9, 96);
  ctx.lineTo(cx - 9, 132);
  ctx.moveTo(cx + 9, 96);
  ctx.lineTo(cx + 9, 132);
  ctx.stroke();

  ctx.restore();
}

function drawRealisticHead(ctx, gender, pallor, avpu, peelRatio, activeOrganId, wave) {
  const cx = W * 0.5;
  const isF = gender === 'female';
  const headRx = isF ? 29.5 : 32.5;
  const headRy = isF ? 39 : 41.5;
  const hy = 64;
  const skinOpacity = Math.max(0.18, 1 - peelRatio * 1.15);

  ctx.save();
  ctx.globalAlpha = skinOpacity;

  if (isF) {
    const backHairGrad = ctx.createLinearGradient(cx - 46, 20, cx + 46, 138);
    backHairGrad.addColorStop(0, '#3b2417');
    backHairGrad.addColorStop(0.5, '#593622');
    backHairGrad.addColorStop(1, '#26150d');
    ctx.fillStyle = backHairGrad;
    ctx.beginPath();
    ctx.moveTo(cx - 36, 48);
    ctx.bezierCurveTo(cx - 50, 76, cx - 52, 114, cx - 36, 134);
    ctx.quadraticCurveTo(cx, 122, cx + 36, 134);
    ctx.bezierCurveTo(cx + 52, 114, cx + 50, 76, cx + 36, 48);
    ctx.closePath();
    ctx.fill();
  }

  // Neck cylinder
  const neckW = isF ? 16.5 : 21.5;
  const neckGrad = ctx.createLinearGradient(cx - neckW, 0, cx + neckW, 0);
  neckGrad.addColorStop(0, '#a66e50');
  neckGrad.addColorStop(0.35, '#dfb090');
  neckGrad.addColorStop(0.65, '#ecc3a6');
  neckGrad.addColorStop(1, '#986144');
  ctx.fillStyle = neckGrad;
  ctx.beginPath();
  ctx.roundRect(cx - neckW, 92, neckW * 2, 34, 8);
  ctx.fill();

  ctx.fillStyle = 'rgba(72, 36, 20, 0.35)';
  ctx.beginPath();
  ctx.ellipse(cx, 104, neckW * 0.92, 8, 0, 0, Math.PI * 2);
  ctx.fill();

  // Ears
  ctx.fillStyle = '#cf9777';
  ctx.beginPath();
  ctx.ellipse(cx - headRx - 1, hy + 4, 4.5, 9.5, -0.1, 0, Math.PI * 2);
  ctx.ellipse(cx + headRx + 1, hy + 4, 4.5, 9.5, 0.1, 0, Math.PI * 2);
  ctx.fill();

  // Face oval
  ctx.beginPath();
  ctx.moveTo(cx, hy - headRy);
  ctx.bezierCurveTo(cx + headRx + 2, hy - headRy + 4, cx + headRx + 2, hy + 8, cx + headRx * (isF ? 0.72 : 0.84), hy + 24);
  ctx.bezierCurveTo(cx + headRx * 0.42, hy + headRy - 2, cx + (isF ? 8 : 12), hy + headRy + 2, cx, hy + headRy + 2);
  ctx.bezierCurveTo(cx - (isF ? 8 : 12), hy + headRy + 2, cx - headRx * 0.42, hy + headRy - 2, cx - headRx * (isF ? 0.72 : 0.84), hy + 24);
  ctx.bezierCurveTo(cx - headRx - 2, hy + 8, cx - headRx - 2, hy - headRy + 4, cx, hy - headRy);
  ctx.closePath();

  const faceGrad = ctx.createRadialGradient(cx + 8, hy - 8, 6, cx, hy, headRy * 1.15);
  faceGrad.addColorStop(0, '#f4cfb3');
  faceGrad.addColorStop(0.58, '#dfb08e');
  faceGrad.addColorStop(0.9, '#ba8160');
  faceGrad.addColorStop(1, '#945d40');
  ctx.fillStyle = faceGrad;
  ctx.fill();
  ctx.strokeStyle = 'rgba(84, 46, 28, 0.42)';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  if (pallor > 0.01) {
    ctx.fillStyle = `rgba(212, 224, 238, ${pallor * 0.85})`;
    ctx.fill();
  }

  // Facial features
  const eyeY = hy + 1;
  ctx.strokeStyle = '#3b2416';
  ctx.lineWidth = isF ? 1.5 : 2.1;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - 17, eyeY - 7);
  ctx.quadraticCurveTo(cx - 10, eyeY - 10, cx - 4, eyeY - 6);
  ctx.moveTo(cx + 4, eyeY - 6);
  ctx.quadraticCurveTo(cx + 10, eyeY - 10, cx + 17, eyeY - 7);
  ctx.stroke();

  if (avpu === 'U' || avpu === 'P') {
    ctx.strokeStyle = '#4a2e1e';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(cx - 15, eyeY);
    ctx.quadraticCurveTo(cx - 10, eyeY + 3, cx - 5, eyeY);
    ctx.moveTo(cx + 5, eyeY);
    ctx.quadraticCurveTo(cx + 10, eyeY + 3, cx + 15, eyeY);
    ctx.stroke();
  } else {
    [-10.5, 10.5].forEach((ex) => {
      ctx.fillStyle = '#f8fafc';
      ctx.beginPath();
      ctx.ellipse(cx + ex, eyeY, 5, avpu === 'V' ? 1.8 : 2.8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#2d3a4b';
      ctx.beginPath();
      ctx.arc(cx + ex, eyeY, avpu === 'V' ? 1.4 : 2.1, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  ctx.strokeStyle = 'rgba(128, 76, 52, 0.45)';
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.moveTo(cx - 1, eyeY + 1);
  ctx.lineTo(cx - 2.5, eyeY + 14);
  ctx.quadraticCurveTo(cx, eyeY + 16.5, cx + 3.5, eyeY + 14);
  ctx.stroke();

  const lipColor = pallor > 0.25 ? '#9e7c8c' : isF ? '#c97875' : '#bc796c';
  ctx.fillStyle = lipColor;
  ctx.beginPath();
  ctx.ellipse(cx, hy + 25, isF ? 7.5 : 8.5, 2.8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(92, 42, 38, 0.45)';
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.moveTo(cx - 7.5, hy + 25);
  ctx.lineTo(cx + 7.5, hy + 25);
  ctx.stroke();

  const hairGrad = ctx.createLinearGradient(cx - 32, 20, cx + 32, 62);
  hairGrad.addColorStop(0, isF ? '#4c2c1b' : '#241b16');
  hairGrad.addColorStop(0.5, isF ? '#6b3f28' : '#3a2c24');
  hairGrad.addColorStop(1, '#1a120e');
  ctx.fillStyle = hairGrad;
  ctx.beginPath();
  if (isF) {
    ctx.moveTo(cx - headRx - 2, hy + 4);
    ctx.bezierCurveTo(cx - headRx - 6, hy - 34, cx - 16, hy - headRy - 6, cx, hy - headRy - 5);
    ctx.bezierCurveTo(cx + 16, hy - headRy - 6, cx + headRx + 6, hy - 34, cx + headRx + 2, hy + 4);
    ctx.bezierCurveTo(cx + headRx - 4, hy - 20, cx + 10, hy - 22, cx - 2, hy - 25);
    ctx.bezierCurveTo(cx - 18, hy - 20, cx - headRx + 2, hy - 14, cx - headRx - 2, hy + 4);
  } else {
    ctx.moveTo(cx - headRx, hy - 4);
    ctx.bezierCurveTo(cx - headRx - 2, hy - 34, cx - 14, hy - headRy - 5, cx, hy - headRy - 4);
    ctx.bezierCurveTo(cx + 14, hy - headRy - 5, cx + headRx + 2, hy - 34, cx + headRx, hy - 4);
    ctx.bezierCurveTo(cx + headRx - 4, hy - 22, cx + 12, hy - 26, cx, hy - 24);
    ctx.bezierCurveTo(cx - 12, hy - 26, cx - headRx + 4, hy - 22, cx - headRx, hy - 4);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Draw deep cranial & neck anatomy on top when peeled!
  drawHeadInternalAnatomy(ctx, gender, peelRatio, activeOrganId, wave);
}

/**
 * מצייר את כל 18 האיברים, השרירים, השלד, העצבים, הוורידים והעורקים הפועמים בגוף המלא!
 */
function drawInternalAnatomy(ctx, gender, phys, peelRatio, breathOffset, activeLayerId, activeOrganId) {
  const cx = W * 0.5;
  const isF = gender === 'female';
  const wave = computeArterialWave(phys?.pulsePhase || 0);
  const pulseW = 1 + wave * 0.35;

  // 1. FULL STRIATED MUSCULATURE (visible from peel >= 0.10)
  if (peelRatio >= 0.1) {
    const musAlpha = peelRatio < 0.72 ? Math.min(1, peelRatio * 2.2) : Math.max(0.28, 1 - (peelRatio - 0.72) * 2.4);
    ctx.save();
    ctx.globalAlpha = activeLayerId === 'muscle' ? Math.max(0.88, musAlpha) : musAlpha;

    const musBase = ctx.createLinearGradient(cx - 110, 120, cx + 110, 620);
    musBase.addColorStop(0, '#721922');
    musBase.addColorStop(0.5, activeLayerId === 'muscle' ? '#c83440' : '#9d2530');
    musBase.addColorStop(1, '#68151d');
    ctx.fillStyle = musBase;
    ctx.fillRect(cx - 160, 108, 320, 560);

    const drawMuscleGroup = (x, y, rx, ry, rot, highlight = '#bf3743') => {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rot);
      const g = ctx.createRadialGradient(-rx * 0.25, -ry * 0.25, 2, 0, 0, Math.max(rx, ry));
      g.addColorStop(0, highlight);
      g.addColorStop(0.72, '#8b1e28');
      g.addColorStop(1, '#4c0d14');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 195, 198, 0.22)';
      ctx.lineWidth = 0.9;
      for (let i = -ry * 0.65; i <= ry * 0.65; i += 4.5) {
        ctx.beginPath();
        ctx.moveTo(-rx * 0.75, i);
        ctx.lineTo(rx * 0.75, i);
        ctx.stroke();
      }
      ctx.restore();
    };

    const shX = isF ? 58 : 70;
    drawMuscleGroup(cx - shX, 160, isF ? 16 : 21, 24, 0.22);
    drawMuscleGroup(cx + shX, 160, isF ? 16 : 21, 24, -0.22);
    drawMuscleGroup(cx - (isF ? 22 : 27), 178, isF ? 22 : 28, isF ? 18 : 22, -0.12);
    drawMuscleGroup(cx + (isF ? 22 : 27), 178, isF ? 22 : 28, isF ? 18 : 22, 0.12);
    drawMuscleGroup(cx - (isF ? 78 : 90), 226, 12, 34, 0.25);
    drawMuscleGroup(cx + (isF ? 78 : 90), 226, 12, 34, -0.25);
    drawMuscleGroup(cx - (isF ? 102 : 114), 305, 10.5, 38, 0.22);
    drawMuscleGroup(cx + (isF ? 102 : 114), 305, 10.5, 38, -0.22);
    [224, 254, 284, 314].forEach((ay) => {
      drawMuscleGroup(cx - 12, ay, 10.5, 13, 0);
      drawMuscleGroup(cx + 12, ay, 10.5, 13, 0);
    });

    // Tendons & Linea Alba (bright highlight when activeLayerId === 'tendon')
    ctx.strokeStyle = activeLayerId === 'tendon' ? '#38bdf8' : 'rgba(241, 237, 228, 0.8)';
    ctx.lineWidth = activeLayerId === 'tendon' ? 4.4 : 2.6;
    ctx.beginPath();
    ctx.moveTo(cx, 198);
    ctx.lineTo(cx, 338);
    ctx.stroke();

    drawMuscleGroup(cx - 32, 424, isF ? 19 : 21, 56, 0.06);
    drawMuscleGroup(cx + 32, 424, isF ? 19 : 21, 56, -0.06);
    drawMuscleGroup(cx - 27, 554, 13.5, 44, 0.04);
    drawMuscleGroup(cx + 27, 554, 13.5, 44, -0.04);

    ctx.fillStyle = activeLayerId === 'tendon' ? '#7dd3fc' : 'rgba(244, 240, 232, 0.85)';
    [-27, 27].forEach((kx) => {
      ctx.beginPath();
      ctx.ellipse(cx + kx, 496, 11, 14, 0, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.restore();
  }

  // Subcutaneous / Fascia / Dermis / Capillaries highlight overlays when selected in Anatomy Lab!
  if (activeLayerId === 'subcutaneous' && peelRatio >= 0.15) {
    ctx.save();
    ctx.fillStyle = 'rgba(250, 204, 21, 0.34)';
    ctx.fillRect(cx - 160, 108, 320, 560);
    ctx.restore();
  } else if (activeLayerId === 'fascia' && peelRatio >= 0.2) {
    ctx.save();
    ctx.fillStyle = 'rgba(226, 232, 240, 0.32)';
    ctx.fillRect(cx - 160, 108, 320, 560);
    ctx.restore();
  } else if (activeLayerId === 'dermis' && peelRatio >= 0.05) {
    ctx.save();
    ctx.fillStyle = 'rgba(224, 134, 125, 0.36)';
    ctx.fillRect(cx - 160, 108, 320, 560);
    ctx.restore();
  } else if (activeLayerId === 'capillaries' && peelRatio >= 0.1) {
    ctx.save();
    ctx.strokeStyle = 'rgba(244, 63, 94, 0.78)';
    ctx.lineWidth = 1.4;
    for (let cy = 160; cy <= 580; cy += 48) {
      ctx.beginPath();
      ctx.moveTo(cx - 60, cy);
      ctx.quadraticCurveTo(cx, cy - 12, cx + 60, cy + 6);
      ctx.stroke();
    }
    ctx.restore();
  }

  // 2. FULL SKELETON & ALL LIVING INTERNAL ORGANS (visible from peel >= 0.38)
  if (peelRatio >= 0.38) {
    const skelAlpha = Math.min(1, (peelRatio - 0.35) * 2.1);
    ctx.save();
    ctx.globalAlpha = skelAlpha;

    // Trachea & Main Bronchi (extending from neck into thorax)
    ctx.save();
    ctx.strokeStyle = activeOrganId === 'trachea' ? '#38bdf8' : '#cbd5e1';
    ctx.lineWidth = 6.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx, 124);
    ctx.lineTo(cx, 168);
    ctx.lineTo(cx - 14, 182);
    ctx.moveTo(cx, 168);
    ctx.lineTo(cx + 14, 182);
    ctx.stroke();
    // Cartilage rings
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 1.1;
    for (let ty = 128; ty <= 164; ty += 5.5) {
      ctx.beginPath();
      ctx.moveTo(cx - 4, ty);
      ctx.lineTo(cx + 4, ty);
      ctx.stroke();
    }
    ctx.restore();

    // Breathing Lungs (expand dynamically with RR!)
    const lungScale = 1 + breathOffset * 0.055;
    ctx.save();
    ctx.translate(cx, 194);
    ctx.scale(lungScale, lungScale);
    const lungGrad = ctx.createRadialGradient(0, -10, 6, 0, 0, 52);
    lungGrad.addColorStop(0, activeOrganId === 'lungs' ? '#fbcfe8' : '#f4a8b0');
    lungGrad.addColorStop(0.7, activeOrganId === 'lungs' ? '#ec4899' : '#c76473');
    lungGrad.addColorStop(1, '#853644');
    ctx.fillStyle = lungGrad;
    // Right Lung (viewer left)
    ctx.beginPath();
    ctx.ellipse(-24, 0, isF ? 18 : 22, 37, 0.14, 0, Math.PI * 2);
    ctx.fill();
    // Left Lung (viewer right, cardiac notch)
    ctx.beginPath();
    ctx.ellipse(25, 0, isF ? 16 : 20, 35, -0.14, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Diaphragm (curved muscular dome oscillating with breathing!)
    ctx.save();
    const diagY = 232 - breathOffset * 3.2;
    ctx.strokeStyle = activeOrganId === 'diaphragm' ? '#38bdf8' : '#d9776c';
    ctx.lineWidth = activeOrganId === 'diaphragm' ? 6.5 : 5.0;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx - (isF ? 39 : 46), diagY + 7);
    ctx.quadraticCurveTo(cx - 18, diagY - 7, cx, diagY);
    ctx.quadraticCurveTo(cx + 18, diagY - 5, cx + (isF ? 39 : 46), diagY + 8);
    ctx.stroke();
    ctx.restore();

    // Retroperitoneal Kidneys + Adrenal Caps (bilateral behind intestines)
    [-25, 25].forEach((kx) => {
      ctx.save();
      ctx.translate(cx + kx, 279);
      ctx.rotate(kx < 0 ? 0.16 : -0.16);
      ctx.fillStyle = activeOrganId === 'kidneys' ? '#38bdf8' : '#8c3743';
      ctx.strokeStyle = '#fda4af';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.ellipse(0, 0, 8.5, 13, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Golden adrenal cap
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.ellipse(0, -13, 5.5, 3, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });

    // Pancreas (retroperitoneal horizontal golden-amber gland)
    ctx.save();
    ctx.fillStyle = activeOrganId === 'pancreas' ? '#fde047' : '#e5b84b';
    ctx.strokeStyle = '#a16207';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(cx - 14, 272);
    ctx.quadraticCurveTo(cx + 4, 263, cx + 23, 264);
    ctx.quadraticCurveTo(cx + 21, 273, cx - 10, 277);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // Spleen (LUQ — viewer right lateral)
    ctx.save();
    ctx.fillStyle = activeOrganId === 'spleen' ? '#c084fc' : '#7e2249';
    ctx.strokeStyle = '#f472b6';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.ellipse(cx + 35, 255, 8.5, 12.5, -0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // Stomach (LUQ — viewer right, J-shaped)
    ctx.save();
    ctx.fillStyle = activeOrganId === 'stomach' ? '#fb923c' : '#d97762';
    ctx.strokeStyle = '#9a3412';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(cx + 8, 239);
    ctx.bezierCurveTo(cx + 28, 237, cx + 34, 256, cx + 22, 266);
    ctx.bezierCurveTo(cx + 12, 270, cx + 5, 260, cx + 8, 239);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // Liver (RUQ — viewer left) + tiny emerald Gallbladder
    ctx.save();
    ctx.fillStyle = activeOrganId === 'liver' ? '#ef4444' : 'rgba(136, 42, 46, 0.94)';
    ctx.strokeStyle = '#7f1d1d';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(cx - 38, 240);
    ctx.quadraticCurveTo(cx - 10, 233, cx + 10, 244);
    ctx.quadraticCurveTo(cx - 14, 268, cx - 38, 259);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Gallbladder peek
    ctx.fillStyle = '#10b981';
    ctx.beginPath();
    ctx.ellipse(cx - 16, 261, 4.2, 6, 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Intestines (Colon frame + Small intestine coils — 'abdomen')
    ctx.save();
    const intColor = activeOrganId === 'abdomen' ? 'rgba(251, 146, 60, 0.92)' : 'rgba(202, 132, 122, 0.82)';
    ctx.fillStyle = intColor;
    ctx.strokeStyle = 'rgba(124, 45, 18, 0.55)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.ellipse(cx, 300, isF ? 27 : 31, 21, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Coiled folds
    ctx.strokeStyle = 'rgba(120, 40, 36, 0.45)';
    ctx.lineWidth = 2.4;
    for (let iy = 288; iy <= 312; iy += 8) {
      ctx.beginPath();
      ctx.moveTo(cx - 18, iy);
      ctx.bezierCurveTo(cx - 6, iy - 5, cx + 6, iy + 5, cx + 18, iy);
      ctx.stroke();
    }
    ctx.restore();

    // Urinary Bladder (suprapubic midline)
    ctx.save();
    ctx.fillStyle = activeOrganId === 'bladder' ? '#22d3ee' : '#0891b2';
    ctx.strokeStyle = '#a5f3fc';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.ellipse(cx, 347, 12, 9, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // Reproductive Organs (Female: Uterus + Ovaries; Male: Prostate / Pelvic floor)
    ctx.save();
    ctx.fillStyle = activeOrganId === 'reproductive' ? '#f472b6' : '#db2777';
    ctx.strokeStyle = '#fbcfe8';
    ctx.lineWidth = 1.1;
    if (isF) {
      // Uterus pear shape + bilateral ovaries
      ctx.beginPath();
      ctx.moveTo(cx, 326);
      ctx.bezierCurveTo(cx + 11, 326, cx + 8, 340, cx, 342);
      ctx.bezierCurveTo(cx - 8, 340, cx - 11, 326, cx, 326);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(cx - 15, 332, 4, 3, 0, 0, Math.PI * 2);
      ctx.ellipse(cx + 15, 332, 4, 3, 0, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Prostate gland inferior to bladder
      ctx.beginPath();
      ctx.ellipse(cx, 360, 8.5, 6.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();

    // Living Beating Heart — FIXED PHYSIOLOGY: CONTRACTS during systole (1 - wave * 0.085)!
    const heartScale = 1 - wave * 0.085;
    ctx.save();
    ctx.translate(cx + 8, 198);
    ctx.scale(heartScale, heartScale);
    const hGrad = ctx.createRadialGradient(-4, -5, 2, 0, 0, 22);
    hGrad.addColorStop(0, activeOrganId === 'heart' ? '#ff858f' : '#ff4d5a');
    hGrad.addColorStop(0.65, '#c81427');
    hGrad.addColorStop(1, '#7a0916');
    ctx.fillStyle = hGrad;
    ctx.beginPath();
    ctx.moveTo(0, -16);
    ctx.bezierCurveTo(18, -18, 22, 6, 4, 21);
    ctx.bezierCurveTo(-16, 12, -18, -12, 0, -16);
    ctx.fill();
    ctx.restore();

    // Crisp Anatomical Skeleton Overlay (Spine, Ribcage, Clavicles, Pelvis, Long Bones)
    const skelHL = activeOrganId === 'skeleton';
    ctx.strokeStyle = skelHL ? '#7dd3fc' : 'rgba(226, 232, 240, 0.78)';
    ctx.fillStyle = skelHL ? 'rgba(186, 230, 253, 0.92)' : 'rgba(241, 245, 249, 0.76)';
    ctx.lineCap = 'round';

    // Vertebral column
    ctx.lineWidth = 6.5;
    ctx.beginPath();
    ctx.moveTo(cx, 108);
    ctx.lineTo(cx, 336);
    ctx.stroke();

    // Clavicles
    ctx.lineWidth = 4.8;
    const clX = isF ? 52 : 64;
    ctx.beginPath();
    ctx.moveTo(cx - 6, 138);
    ctx.quadraticCurveTo(cx - clX * 0.5, 130, cx - clX, 142);
    ctx.moveTo(cx + 6, 138);
    ctx.quadraticCurveTo(cx + clX * 0.5, 130, cx + clX, 142);
    ctx.stroke();

    // Ribcage (7 pairs of curved anatomical ribs + Sternum)
    ctx.lineWidth = 2.8;
    const ribBaseW = isF ? 38 : 46;
    for (let r = 0; r < 7; r++) {
      const ry = 152 + r * 12.5;
      const rw = ribBaseW + Math.sin((r / 6) * Math.PI) * 9 + breathOffset * 1.4;
      ctx.beginPath();
      ctx.moveTo(cx - 4, ry);
      ctx.bezierCurveTo(cx - rw, ry - 4, cx - rw, ry + 11, cx - 5, ry + 7);
      ctx.moveTo(cx + 4, ry);
      ctx.bezierCurveTo(cx + rw, ry - 4, cx + rw, ry + 11, cx + 5, ry + 7);
      ctx.stroke();
    }
    ctx.fillRect(cx - 4, 142, 8, 56);

    // Pelvis (Anatomically broader iliac wings for Female)
    const pelW = isF ? 50 : 42;
    ctx.lineWidth = 5.5;
    ctx.beginPath();
    ctx.moveTo(cx, 326);
    ctx.bezierCurveTo(cx - pelW, 304, cx - pelW - 4, 354, cx - 18, 368);
    ctx.quadraticCurveTo(cx, 376, cx + 18, 368);
    ctx.bezierCurveTo(cx + pelW + 4, 354, cx + pelW, 304, cx, 326);
    ctx.stroke();

    // Limb Bones
    const drawBone = (x1, y1, x2, y2, w) => {
      ctx.strokeStyle = skelHL ? '#7dd3fc' : '#cbd5e1';
      ctx.lineWidth = w;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
      ctx.fillStyle = '#f8fafc';
      ctx.beginPath();
      ctx.arc(x1, y1, w * 0.72, 0, Math.PI * 2);
      ctx.arc(x2, y2, w * 0.68, 0, Math.PI * 2);
      ctx.fill();
    };
    const shBoneX = isF ? 58 : 70;
    const elbX = isF ? 88 : 100;
    const wriX = isF ? 114 : 126;
    drawBone(cx - shBoneX, 152, cx - elbX, 266, 6.5);
    drawBone(cx + shBoneX, 152, cx + elbX, 266, 6.5);
    drawBone(cx - elbX - 3, 268, cx - wriX - 3, 352, 3.6);
    drawBone(cx - elbX + 3, 268, cx - wriX + 3, 352, 3.2);
    drawBone(cx + elbX + 3, 268, cx + wriX + 3, 352, 3.6);
    drawBone(cx + elbX - 3, 268, cx + wriX - 3, 352, 3.2);
    const hipJ = isF ? 36 : 30;
    drawBone(cx - hipJ, 356, cx - 28, 496, 8.5);
    drawBone(cx + hipJ, 356, cx + 28, 496, 8.5);
    drawBone(cx - 28, 500, cx - 22, 626, 6.5);
    drawBone(cx + 28, 500, cx + 22, 626, 6.5);

    ctx.restore();
  }

  // 3. SYSTEMIC NERVOUS, VENOUS & PULSING ARTERIAL TREES (visible from peel >= 0.22)
  if (peelRatio >= 0.22) {
    const vascAlpha = Math.min(1, (peelRatio - 0.18) * 2.0);
    ctx.save();
    ctx.globalAlpha = vascAlpha;
    ctx.lineCap = 'round';

    const shX = isF ? 54 : 65;
    const elbX = isF ? 88 : 100;
    const wriX = isF ? 114 : 126;
    const hipJ = isF ? 34 : 29;

    // Yellow Peripheral Nervous System
    ctx.strokeStyle = activeLayerId === 'nerve' ? '#fef08a' : '#facc15';
    ctx.shadowColor = activeLayerId === 'nerve' ? '#fde047' : 'transparent';
    ctx.shadowBlur = activeLayerId === 'nerve' ? 10 : 0;
    ctx.lineWidth = activeLayerId === 'nerve' ? 3.4 : 2.0;
    ctx.beginPath();
    ctx.moveTo(cx, 88);
    ctx.lineTo(cx, 334);
    ctx.moveTo(cx, 134);
    ctx.lineTo(cx - shX, 152);
    ctx.lineTo(cx - elbX + 4, 266);
    ctx.lineTo(cx - wriX + 4, 352);
    ctx.moveTo(cx, 134);
    ctx.lineTo(cx + shX, 152);
    ctx.lineTo(cx + elbX - 4, 266);
    ctx.lineTo(cx + wriX - 4, 352);
    ctx.moveTo(cx, 326);
    ctx.lineTo(cx - hipJ - 4, 366);
    ctx.lineTo(cx - 32, 496);
    ctx.lineTo(cx - 26, 622);
    ctx.moveTo(cx, 326);
    ctx.lineTo(cx + hipJ + 4, 366);
    ctx.lineTo(cx + 32, 496);
    ctx.lineTo(cx + 26, 622);
    ctx.stroke();
    ctx.shadowBlur = 0;

    // Blue Systemic Venous Return
    ctx.strokeStyle = activeLayerId === 'vein' ? '#60a5fa' : '#3b82f6';
    ctx.shadowColor = activeLayerId === 'vein' ? '#60a5fa' : 'transparent';
    ctx.shadowBlur = activeLayerId === 'vein' ? 10 : 0;
    ctx.lineWidth = activeLayerId === 'vein' ? 5.0 : 3.4;
    ctx.beginPath();
    ctx.moveTo(cx - 6, 190);
    ctx.lineTo(cx - 6, 322);
    ctx.moveTo(cx - 8, 182);
    ctx.lineTo(cx - 10, 96);
    ctx.moveTo(cx + 8, 182);
    ctx.lineTo(cx + 10, 96);
    ctx.moveTo(cx - 6, 150);
    ctx.lineTo(cx - shX - 2, 160);
    ctx.lineTo(cx - elbX - 3, 268);
    ctx.lineTo(cx - wriX - 3, 355);
    ctx.moveTo(cx + 6, 150);
    ctx.lineTo(cx + shX + 2, 160);
    ctx.lineTo(cx + elbX + 3, 268);
    ctx.lineTo(cx + wriX + 3, 355);
    ctx.moveTo(cx - 6, 322);
    ctx.lineTo(cx - hipJ + 3, 368);
    ctx.lineTo(cx - 23, 498);
    ctx.lineTo(cx - 19, 625);
    ctx.moveTo(cx - 6, 322);
    ctx.lineTo(cx + hipJ - 3, 368);
    ctx.lineTo(cx + 23, 498);
    ctx.lineTo(cx + 19, 625);
    ctx.stroke();
    ctx.shadowBlur = 0;

    // Bright Red Pulsing Systemic Arterial Tree (Aorta, Carotids, Limbs)
    const artHL = activeLayerId === 'artery' || activeOrganId === 'aorta';
    ctx.strokeStyle = artHL ? '#ff4d5e' : '#ff2438';
    ctx.shadowColor = 'rgba(255, 36, 56, 0.78)';
    ctx.shadowBlur = (artHL ? 11 : 4) + wave * 7;
    ctx.lineWidth = (artHL ? 4.8 : 3.6) * pulseW;
    ctx.beginPath();
    ctx.moveTo(cx + 5, 192);
    ctx.bezierCurveTo(cx + 4, 156, cx - 2, 156, cx + 1, 182);
    ctx.lineTo(cx + 2, 324);
    ctx.moveTo(cx - 4, 162);
    ctx.lineTo(cx - 6, 94);
    ctx.moveTo(cx + 6, 162);
    ctx.lineTo(cx + 6, 94);
    ctx.moveTo(cx, 156);
    ctx.lineTo(cx - shX + 3, 156);
    ctx.lineTo(cx - elbX + 1, 266);
    ctx.lineTo(cx - wriX + 1, 354);
    ctx.moveTo(cx, 156);
    ctx.lineTo(cx + shX - 3, 156);
    ctx.lineTo(cx + elbX - 1, 266);
    ctx.lineTo(cx + wriX - 1, 354);
    ctx.moveTo(cx + 2, 324);
    ctx.lineTo(cx - hipJ, 368);
    ctx.lineTo(cx - 28, 496);
    ctx.lineTo(cx - 23, 624);
    ctx.moveTo(cx + 2, 324);
    ctx.lineTo(cx + hipJ, 368);
    ctx.lineTo(cx + 28, 496);
    ctx.lineTo(cx + 23, 624);
    ctx.stroke();
    ctx.shadowBlur = 0;

    ctx.restore();
  }
}

function drawRealisticSkinLayer(ctx, gender, pallor, breathOffset, skinOpacity) {
  if (skinOpacity <= 0.02) return;
  const cx = W * 0.5;
  const isF = gender === 'female';

  ctx.save();
  ctx.globalAlpha = skinOpacity;

  const bodyGrad = ctx.createLinearGradient(cx - 130, 120, cx + 130, 620);
  bodyGrad.addColorStop(0.0, '#aa7152');
  bodyGrad.addColorStop(0.24, '#dfa886');
  bodyGrad.addColorStop(0.5, '#f0c5a7');
  bodyGrad.addColorStop(0.78, '#d59c79');
  bodyGrad.addColorStop(1.0, '#965f42');
  ctx.fillStyle = bodyGrad;
  ctx.fillRect(cx - 170, 104, 340, 570);

  ctx.strokeStyle = 'rgba(130, 74, 48, 0.34)';
  ctx.lineWidth = 1.8;
  ctx.lineCap = 'round';
  const clX = isF ? 50 : 62;
  ctx.beginPath();
  ctx.moveTo(cx - 7, 141);
  ctx.quadraticCurveTo(cx - clX * 0.5, 134, cx - clX, 145);
  ctx.moveTo(cx + 7, 141);
  ctx.quadraticCurveTo(cx + clX * 0.5, 134, cx + clX, 145);
  ctx.stroke();

  if (!isF) {
    ctx.strokeStyle = 'rgba(125, 70, 44, 0.28)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(cx - 52, 184);
    ctx.quadraticCurveTo(cx - 26, 200, cx - 4, 194);
    ctx.moveTo(cx + 52, 184);
    ctx.quadraticCurveTo(cx + 26, 200, cx + 4, 194);
    ctx.moveTo(cx, 195);
    ctx.lineTo(cx, 304);
    ctx.stroke();
  }

  ctx.fillStyle = 'rgba(122, 68, 44, 0.45)';
  ctx.beginPath();
  ctx.ellipse(cx, 294, 2.5, 4.2, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = 'rgba(128, 72, 46, 0.25)';
  ctx.lineWidth = 1.5;
  [-28, 28].forEach((kx) => {
    ctx.beginPath();
    ctx.arc(cx + kx, 496, 11, 0.4, Math.PI - 0.4);
    ctx.stroke();
  });

  const clothMat = ctx.createLinearGradient(cx - 60, 0, cx + 60, 0);
  clothMat.addColorStop(0, '#1e293b');
  clothMat.addColorStop(0.5, '#334155');
  clothMat.addColorStop(1, '#172033');
  ctx.fillStyle = clothMat;

  const hipW = isF ? 63 : 54;
  ctx.beginPath();
  ctx.moveTo(cx - (isF ? 46 : 49), 312);
  ctx.lineTo(cx + (isF ? 46 : 49), 312);
  ctx.lineTo(cx + hipW, 354);
  ctx.lineTo(cx + hipW - 4, 384);
  ctx.lineTo(cx + 5, 382);
  ctx.lineTo(cx, 372);
  ctx.lineTo(cx - 5, 382);
  ctx.lineTo(cx - hipW + 4, 384);
  ctx.lineTo(cx - hipW, 354);
  ctx.closePath();
  ctx.fill();

  if (isF) {
    ctx.beginPath();
    ctx.moveTo(cx - 32, 140);
    ctx.lineTo(cx - 22, 140);
    ctx.quadraticCurveTo(cx, 174 + breathOffset, cx + 22, 140);
    ctx.lineTo(cx + 32, 140);
    ctx.lineTo(cx + 49, 198);
    ctx.lineTo(cx + 44, 218);
    ctx.quadraticCurveTo(cx, 222, cx - 44, 218);
    ctx.lineTo(cx - 49, 198);
    ctx.closePath();
    ctx.fill();
  }

  if (pallor > 0.01) {
    ctx.fillStyle = `rgba(212, 224, 238, ${pallor})`;
    ctx.fillRect(cx - 170, 104, 340, 570);
  }
  ctx.restore();
}

/**
 * src/components/FullBodyAnatomyView.jsx
 * תצוגת גוף אדם מלא ריאליסטית — זכר ונקבה — על HTML5 Canvas:
 * - כל 18 האיברים הפנימיים מצוירים ולחיצים (מוח, אישונים, תריס, קרוטיד, קנה, לב מתכווץ בסיסטולה, ריאות, אאורטה, סרעפת, כבד, קיבה, טחול, לבלב, כליות, מעיים, שלפוחית, רבייה ושלד)
 * - הפרדה נקייה בין מצב 'cases' (מוקד פציעה + דימום חי) למצב 'anatomy' (למידה נקייה ללא דם + קדימות בחירה לאיברים)
 * - תמיכה מלאה ב-Pointer Events לעדשת ה-X-Ray (עכבר ומגע) ובסנכרון activeLayerId / selectedOrganId
 */
export default function FullBodyAnatomyView({
  gender,
  onChangeGender,
  bodyRegionId,
  onSelectBodyRegion,
  physiologyRef,
  interventionsRef,
  scenario,
  onSwitchToMacro,
  onOpenXRay,
  viewContext = 'cases',
  activeLayerId = null,
  selectedOrganId = null,
  onSelectOrgan = null,
  showClinicalLens = false,
  onOpenDeepArticle = null,
}) {
  const canvasRef = useRef(null);
  const [peelPct, setPeelPct] = useState(viewContext === 'anatomy' ? 84 : 0);
  const [lensEnabled, setLensEnabled] = useState(true);
  const [clickedOrgan, setClickedOrgan] = useState(null);

  const genderRef = useRef(gender);
  const bodyRegionIdRef = useRef(bodyRegionId);
  const scenarioRef = useRef(scenario);
  const viewContextRef = useRef(viewContext);
  const activeLayerIdRef = useRef(activeLayerId);

  useEffect(() => {
    genderRef.current = gender;
  }, [gender]);

  useEffect(() => {
    bodyRegionIdRef.current = bodyRegionId;
  }, [bodyRegionId]);

  useEffect(() => {
    scenarioRef.current = scenario;
  }, [scenario]);

  useEffect(() => {
    viewContextRef.current = viewContext;
  }, [viewContext]);

  useEffect(() => {
    activeLayerIdRef.current = activeLayerId;
    if (activeLayerId && LAYER_PEEL_PRESETS[activeLayerId] !== undefined) {
      const needed = LAYER_PEEL_PRESETS[activeLayerId];
      setPeelPct((prev) => (activeLayerId === 'epidermis' ? 0 : Math.max(prev, needed)));
    }
  }, [activeLayerId]);

  useEffect(() => {
    if (selectedOrganId && FULL_BODY_ORGANS[selectedOrganId]) {
      setClickedOrgan(FULL_BODY_ORGANS[selectedOrganId]);
      setPeelPct((prev) => Math.max(prev, 84));
    }
  }, [selectedOrganId]);

  const uiStateRef = useRef({
    peelPct: viewContext === 'anatomy' ? 84 : 0,
    lensEnabled: true,
    mouseX: -999,
    mouseY: -999,
    hoveredOrganId: null,
    activeOrganId: null,
    particles: [],
  });

  useEffect(() => {
    uiStateRef.current.peelPct = peelPct;
  }, [peelPct]);

  useEffect(() => {
    uiStateRef.current.lensEnabled = lensEnabled;
  }, [lensEnabled]);

  useEffect(() => {
    uiStateRef.current.activeOrganId = selectedOrganId || clickedOrgan?.id || null;
  }, [selectedOrganId, clickedOrgan]);

  // Clear fluid particles whenever scenario, region, or view context changes
  useEffect(() => {
    uiStateRef.current.particles = [];
  }, [scenario?.id, bodyRegionId, viewContext]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');

    const resize = () => {
      if (!canvas.parentElement) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const rect = canvas.parentElement.getBoundingClientRect();
      canvas.width = Math.max(280, Math.floor(rect.width * dpr));
      canvas.height = Math.max(380, Math.floor(rect.height * dpr));
    };
    resize();
    const ro = new ResizeObserver(resize);
    if (canvas.parentElement) ro.observe(canvas.parentElement);

    let rafId = 0;
    let lastTs = 0;
    let clock = 0;

    function render(ts) {
      rafId = requestAnimationFrame(render);
      if (!lastTs) lastTs = ts;
      const dt = Math.min(0.05, (ts - lastTs) / 1000);
      lastTs = ts;
      clock += dt;

      const rawPhys = physiologyRef?.current;
      const interv = interventionsRef?.current || {};
      const st = uiStateRef.current;
      const gnd = genderRef.current || 'male';
      const regId = bodyRegionIdRef.current || 'forearm';
      const sc = scenarioRef.current || {};
      const isAnatomyMode = viewContextRef.current === 'anatomy';
      const layerHL = activeLayerIdRef.current;
      const organHL = st.activeOrganId || st.hoveredOrganId;

      // Pure Anatomy Mode ALWAYS uses calm resting human physiology (HR 72, RR 14), never a live trauma patient!
      const phys =
        isAnatomyMode || !rawPhys
          ? {
              hr: 72,
              rr: 14,
              pulsePhase: (clock * (72 / 60)) % 1,
              bloodLossPct: 0,
              avpu: 'A',
              arterialRate: 0,
              venousRate: 0,
              bloodLostMl: 0,
              bleedingStopped: true,
            }
          : rawPhys;

      const breathHz = Math.max(0.15, (phys.rr || 14) / 60);
      const breathOffset = Math.sin(clock * Math.PI * 2 * breathHz);
      const pallor = isAnatomyMode
        ? 0
        : phys.bloodLossPct > 10
        ? Math.min(0.45, ((phys.bloodLossPct - 10) / 38) * 0.45)
        : 0;
      const avpuDisplay = isAnatomyMode ? 'A' : phys.avpu;
      const peelRatio = st.peelPct / 100;

      const region = BODY_REGIONS[regId] || BODY_REGIONS.forearm;
      const normPos = region.bodyPos[gnd] || region.bodyPos.male;
      const wx = normPos.x * W;
      const wy = normPos.y * H;

      const wave = computeArterialWave(phys.pulsePhase);

      // Spawn blood droplets ONLY in trauma 'cases' mode (never in Anatomy Lab!)
      if (!isAnatomyMode && !sc.isBurn && !sc.isFracture) {
        if (phys.arterialRate > 0.3) {
          const count = Math.floor(
            (0.2 + wave * 1.4) * Math.min(1.4, phys.arterialRate / 14) * 55 * dt + Math.random() * 0.6
          );
          for (let i = 0; i < count; i++) {
            const ang = -Math.PI * 0.72 + (Math.random() - 0.5) * 0.45;
            const spd = (80 + wave * 155) * Math.min(1.2, phys.arterialRate / 14);
            st.particles.push({
              art: true,
              x: wx,
              y: wy,
              vx: Math.cos(ang) * spd,
              vy: Math.sin(ang) * spd,
              r: 1.8 + wave * 1.6,
              life: 0,
              maxLife: 0.65 + Math.random() * 0.4,
            });
          }
        }
        if (phys.venousRate > 0.3) {
          const count = Math.floor(Math.min(1.2, phys.venousRate / 10) * 28 * dt + Math.random() * 0.5);
          for (let i = 0; i < count; i++) {
            st.particles.push({
              art: false,
              x: wx + (Math.random() - 0.5) * 6,
              y: wy,
              vx: (Math.random() - 0.5) * 18,
              vy: 20 + Math.random() * 28,
              r: 2.2 + Math.random() * 1.4,
              life: 0,
              maxLife: 0.75 + Math.random() * 0.4,
            });
          }
        }
      }

      for (let i = st.particles.length - 1; i >= 0; i--) {
        const p = st.particles[i];
        p.life += dt;
        if (p.life >= p.maxLife || p.y > H - 14) {
          st.particles.splice(i, 1);
          continue;
        }
        p.vy += (p.art ? 420 : 140) * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
      }

      // Draw Background
      ctx.save();
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      const bg = ctx.createRadialGradient(
        canvas.width * 0.5,
        canvas.height * 0.42,
        30,
        canvas.width * 0.5,
        canvas.height * 0.5,
        canvas.height * 0.75
      );
      bg.addColorStop(0, '#13223e');
      bg.addColorStop(1, '#060c18');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      const scaleFit = Math.min(canvas.width / W, canvas.height / H);
      const offX = (canvas.width - W * scaleFit) * 0.5;
      const offY = (canvas.height - H * scaleFit) * 0.5;
      ctx.translate(offX, offY);
      ctx.scale(scaleFit, scaleFit);

      // Subtle anatomical measurement grid
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.05)';
      ctx.lineWidth = 1;
      for (let x = 20; x < W; x += 40) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, H);
        ctx.stroke();
      }
      for (let y = 20; y < H; y += 40) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(W, y);
        ctx.stroke();
      }

      // Ground elliptical shadow + dynamic floor blood puddle (hidden in Anatomy Lab & pure internal bleeds!)
      ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
      ctx.beginPath();
      ctx.ellipse(W * 0.5, 658, 92, 14, 0, 0, Math.PI * 2);
      ctx.fill();

      const hasExternalBloodPuddle = !isAnatomyMode && !sc.isInternalBleed && !sc.isBurn && !sc.isFracture;
      if (hasExternalBloodPuddle && phys.bloodLostMl > 20) {
        const puddleR = Math.min(72, 16 + (phys.bloodLostMl / 1600) * 58);
        const pudGrad = ctx.createRadialGradient(wx, 658, 3, wx, 658, puddleR);
        pudGrad.addColorStop(0, sc.hasArterial ? 'rgba(185, 14, 28, 0.92)' : 'rgba(92, 6, 22, 0.92)');
        pudGrad.addColorStop(1, 'rgba(92, 6, 22, 0)');
        ctx.fillStyle = pudGrad;
        ctx.beginPath();
        ctx.ellipse(wx, 658, puddleR, puddleR * 0.24, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      // 1. RENDER FULL BODY CLIPPED TO REALISTIC SILHOUETTE
      ctx.save();
      traceBodySilhouette(ctx, gnd, breathOffset);
      ctx.save();
      ctx.clip();

      drawInternalAnatomy(ctx, gnd, phys, peelRatio, breathOffset, layerHL, organHL);
      const skinAlpha = Math.max(0, 1 - peelRatio * 1.45);
      drawRealisticSkinLayer(ctx, gnd, pallor, breathOffset, skinAlpha);

      ctx.restore();

      // Contour outline (glowing highlight when activeLayerId === 'epidermis')
      if (layerHL === 'epidermis') {
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 2.6;
        ctx.shadowColor = '#38bdf8';
        ctx.shadowBlur = 10;
      } else {
        ctx.strokeStyle = peelRatio > 0.35 ? 'rgba(125, 211, 252, 0.42)' : 'rgba(92, 52, 34, 0.5)';
        ctx.lineWidth = 1.4;
      }
      ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.restore();

      // 2. REALISTIC HEAD + DEEP CRANIAL/NECK ANATOMY WHEN PEELED
      drawRealisticHead(ctx, gnd, pallor, avpuDisplay, peelRatio, organHL, wave);

      // Highlight pulsing ring over selected/clicked internal organ
      if (organHL) {
        const anchors = getOrganAnchors(gnd);
        const a = anchors[organHL];
        if (a) {
          ctx.save();
          const pulse = 1 + Math.sin(clock * 5.5) * 0.08;
          ctx.strokeStyle = '#38bdf8';
          ctx.lineWidth = 2.2;
          ctx.shadowColor = '#38bdf8';
          ctx.shadowBlur = 10;
          ctx.beginPath();
          ctx.ellipse(a.x, a.y, (a.rx + 4) * pulse, (a.ry + 4) * pulse, 0, 0, Math.PI * 2);
          ctx.stroke();
          if (a.altX !== undefined) {
            ctx.beginPath();
            ctx.ellipse(a.altX, a.altY, (a.rx + 4) * pulse, (a.ry + 4) * pulse, 0, 0, Math.PI * 2);
            ctx.stroke();
          }
          ctx.shadowBlur = 0;
          ctx.restore();
        }
      }

      // 3. MAGIC X-RAY CURSOR LENS (Pointer Events — Mouse & Touch!)
      if (st.lensEnabled && st.mouseX > 0 && st.mouseY > 0 && peelRatio < 0.72) {
        const lx = (st.mouseX - offX) / scaleFit;
        const ly = (st.mouseY - offY) / scaleFit;
        if (lx > 32 && lx < W - 32 && ly > 18 && ly < H - 18) {
          ctx.save();
          ctx.beginPath();
          ctx.arc(lx, ly, 70, 0, Math.PI * 2);
          ctx.clip();

          ctx.fillStyle = 'rgba(5, 14, 30, 0.95)';
          ctx.fillRect(lx - 74, ly - 74, 148, 148);

          ctx.save();
          traceBodySilhouette(ctx, gnd, breathOffset);
          ctx.clip();
          drawInternalAnatomy(ctx, gnd, phys, 0.92, breathOffset, layerHL, organHL);
          ctx.restore();

          // Also reveal brain, eyes, thyroid, trachea & carotids inside X-Ray lens!
          drawHeadInternalAnatomy(ctx, gnd, 0.95, organHL, wave);

          ctx.restore();
          ctx.save();
          ctx.strokeStyle = '#38bdf8';
          ctx.lineWidth = 2.2;
          ctx.shadowColor = '#38bdf8';
          ctx.shadowBlur = 10;
          ctx.beginPath();
          ctx.arc(lx, ly, 70, 0, Math.PI * 2);
          ctx.stroke();
          ctx.shadowBlur = 0;

          const lensOrgan = hitTestAll18Organs(lx, ly, gnd);
          ctx.fillStyle = '#bae6fd';
          ctx.font = 'bold 10.5px "Segoe UI", Arial';
          ctx.textAlign = 'center';
          ctx.fillText(
            lensOrgan ? `🔍 ${lensOrgan.nameHe.split(' (')[0]}` : 'עדשת X-Ray חיה',
            lx,
            Math.max(14, ly - 76)
          );
          ctx.restore();
        }
      }

      // 4. ACTIVE WOUND MARKER, EQUIPMENT & LIVE BLOOD PARTICLES (ONLY in 'cases' mode!)
      if (!isAnatomyMode) {
        ctx.save();
        ctx.fillStyle = sc.isBurn ? '#ea580c' : '#6b0714';
        ctx.strokeStyle = sc.isBurn ? '#fdba74' : '#ff4d5a';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.ellipse(wx, wy, 10, 5.5, -0.35, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        if (interv.chestSealOn && regId === 'chest') {
          ctx.fillStyle = 'rgba(56, 189, 248, 0.55)';
          ctx.strokeStyle = '#f8fafc';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.roundRect(wx - 13, wy - 11, 26, 22, 4);
          ctx.fill();
          ctx.stroke();
        } else if (interv.gauzeLayers > 0 || interv.personalBandageOn || interv.woundPackingOn) {
          ctx.fillStyle = interv.personalBandageOn ? '#7c8b6a' : '#f8fafc';
          ctx.strokeStyle = '#334155';
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.roundRect(wx - 13, wy - 9, 26, 18, 4);
          ctx.fill();
          ctx.stroke();
        }

        if (interv.catPlaced) {
          const catOffY = -24;
          const catOffX = regId === 'forearm' || regId === 'upperArm' ? 8 : 0;
          ctx.fillStyle = '#0f172a';
          ctx.strokeStyle = interv.catWindlassTurns === 3 ? '#10b981' : '#f59e0b';
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.roundRect(wx + catOffX - 15, wy + catOffY - 5, 30, 10, 3);
          ctx.fill();
          ctx.stroke();
        }

        if (interv.triangleOn && (regId === 'forearm' || regId === 'upperArm')) {
          ctx.strokeStyle = 'rgba(226, 232, 240, 0.85)';
          ctx.lineWidth = 10;
          ctx.beginPath();
          ctx.moveTo(W * 0.5 + 16, 128);
          ctx.lineTo(wx, wy + 8);
          ctx.stroke();
        }

        if (interv.thermalBlanketOn) {
          ctx.fillStyle = 'rgba(250, 204, 21, 0.28)';
          ctx.strokeStyle = '#fde047';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.roundRect(W * 0.5 - 52, 220, 104, 210, 14);
          ctx.fill();
          ctx.stroke();
        }

        const ringPulse = 14 + Math.sin(clock * 5) * 3;
        ctx.strokeStyle = phys.bleedingStopped ? 'rgba(16, 185, 129, 0.85)' : 'rgba(239, 68, 68, 0.85)';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(wx, wy, ringPulse, 0, Math.PI * 2);
        ctx.stroke();

        for (const p of st.particles) {
          const a = Math.max(0, 1 - p.life / p.maxLife);
          ctx.fillStyle = p.art ? `rgba(255, 28, 42, ${a})` : `rgba(96, 6, 24, ${a})`;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      // 5. CLICKABLE TRAUMA WOUND REGION HOTSPOTS (ONLY in trauma/cases mode — NEVER in pure anatomy mode!)
      if (!isAnatomyMode) {
        Object.values(BODY_REGIONS).forEach((reg) => {
          const { px, py, rx, ry } = getRegionPillPos(reg, gnd);
          const isActive = reg.id === regId;

          ctx.save();
          // Subtle leader line from offset pill to region marker
          ctx.strokeStyle = isActive ? 'rgba(248, 113, 113, 0.72)' : 'rgba(148, 163, 184, 0.42)';
          ctx.lineWidth = 1.1;
          ctx.beginPath();
          ctx.moveTo(px, py);
          ctx.lineTo(rx, ry);
          ctx.stroke();

          const dotR = isActive ? 5.5 : 4.2;
          ctx.fillStyle = isActive ? '#ef4444' : 'rgba(56, 189, 248, 0.85)';
          ctx.strokeStyle = '#fff';
          ctx.lineWidth = 1.3;
          ctx.beginPath();
          ctx.arc(rx, ry, dotR, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();

          // Compact Hebrew pill placed cleanly outside the torso
          ctx.font = 'bold 10px "Segoe UI", Arial';
          const tw = ctx.measureText(reg.shortHe).width;
          ctx.fillStyle = isActive ? 'rgba(185, 28, 28, 0.92)' : 'rgba(10, 17, 32, 0.86)';
          ctx.strokeStyle = isActive ? '#fca5a5' : 'rgba(148, 163, 184, 0.45)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.roundRect(px - tw / 2 - 6, py - 9.5, tw + 12, 19, 9);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#f8fafc';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(reg.shortHe, px, py);
          ctx.restore();
        });
      }

      // Active Layer visual badge in Anatomy Lab when a tissue layer is selected
      if (layerHL && ANATOMY_MAP[layerHL]) {
        const lObj = ANATOMY_MAP[layerHL];
        ctx.save();
        ctx.fillStyle = 'rgba(12, 24, 46, 0.9)';
        ctx.strokeStyle = lObj.color || '#38bdf8';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.roundRect(14, 12, 224, 26, 9);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = lObj.color || '#38bdf8';
        ctx.beginPath();
        ctx.arc(224, 25, 4.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#f8fafc';
        ctx.font = 'bold 10.5px "Segoe UI", Arial';
        ctx.textAlign = 'right';
        ctx.textBaseline = 'middle';
        ctx.fillText(`שכבה מודגשת: ${lObj.nameHe.split(' (')[0]}`, 212, 25);
        ctx.restore();
      }

      ctx.restore();
    }

    rafId = requestAnimationFrame(render);
    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, [physiologyRef, interventionsRef]);

  function clientToLogical(clientX, clientY) {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    const dprX = (clientX - rect.left) * (canvas.width / rect.width);
    const dprY = (clientY - rect.top) * (canvas.height / rect.height);
    const scaleFit = Math.min(canvas.width / W, canvas.height / H);
    const offX = (canvas.width - W * scaleFit) * 0.5;
    const offY = (canvas.height - H * scaleFit) * 0.5;
    return {
      dprX,
      dprY,
      x: (dprX - offX) / scaleFit,
      y: (dprY - offY) / scaleFit,
    };
  }

  const handlePointerMove = (e) => {
    const pt = clientToLogical(e.clientX, e.clientY);
    if (!pt) return;
    uiStateRef.current.mouseX = pt.dprX;
    uiStateRef.current.mouseY = pt.dprY;
    const hovOrg = hitTestAll18Organs(pt.x, pt.y, genderRef.current);
    uiStateRef.current.hoveredOrganId = hovOrg ? hovOrg.id : null;
  };

  const handlePointerDown = (e) => {
    const pt = clientToLogical(e.clientX, e.clientY);
    if (!pt) return;
    uiStateRef.current.mouseX = pt.dprX;
    uiStateRef.current.mouseY = pt.dprY;
  };

  const handlePointerLeave = () => {
    uiStateRef.current.mouseX = -999;
    uiStateRef.current.mouseY = -999;
    uiStateRef.current.hoveredOrganId = null;
  };

  const handleCanvasClick = (e) => {
    const pt = clientToLogical(e.clientX, e.clientY);
    if (!pt) return;
    const { x, y } = pt;
    const isAnatomy = viewContext === 'anatomy';

    if (isAnatomy) {
      // Pure Anatomy Mode: 100% pure 18-organ selection without trauma region hijack!
      const organHit = hitTestAll18Organs(x, y, gender);
      if (organHit) {
        setClickedOrgan(organHit);
        onSelectOrgan?.(organHit);
      }
      return;
    }

    // Trauma / Cases mode: Check outer floating region pill badges first
    for (const reg of Object.values(BODY_REGIONS)) {
      const { px, py } = getRegionPillPos(reg, gender);
      if (Math.abs(x - px) < 42 && Math.abs(y - py) < 13) {
        setClickedOrgan(null);
        onSelectBodyRegion?.(reg.id);
        return;
      }
    }

    // Trauma / Cases mode: Limb hotspots stay easy to click; central region dots have a tight 13px radius so organs remain clickable!
    for (const reg of Object.values(BODY_REGIONS)) {
      const pos = reg.bodyPos[gender] || reg.bodyPos.male;
      const rx = pos.x * W;
      const ry = pos.y * H;
      const hitRadius = reg.isLimb ? 28 : 13;
      if (Math.hypot(x - rx, y - ry) < hitRadius) {
        setClickedOrgan(null);
        onSelectBodyRegion?.(reg.id);
        return;
      }
    }

    // Inspect any of the 18 organs cleanly!
    const organHit = hitTestAll18Organs(x, y, gender);
    if (organHit) {
      setClickedOrgan(organHit);
      onSelectOrgan?.(organHit);
    }
  };

  const activeRegion = BODY_REGIONS[bodyRegionId] || BODY_REGIONS.forearm;
  const isAnatomyMode = viewContext === 'anatomy';

  return (
    <div className="panel fullbody-panel">
      <div className="panel-header">
        <div className="panel-title">
          <User size={16} className="text-sky" />
          <span>אנטומיית גוף מלא ריאליסטית — {gender === 'male' ? 'זכר' : 'נקבה'}</span>
        </div>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          <div className="segmented">
            <button
              type="button"
              className={gender === 'male' ? 'active' : ''}
              onClick={() => onChangeGender?.('male')}
            >
              👨 זכר
            </button>
            <button
              type="button"
              className={gender === 'female' ? 'active' : ''}
              onClick={() => onChangeGender?.('female')}
            >
              👩 נקבה
            </button>
          </div>
          <button
            type="button"
            className={`mini-chip ${lensEnabled ? 'on' : ''}`}
            onClick={() => setLensEnabled((v) => !v)}
            title="הזז את העכבר או גע בגוף כדי לסרוק 18 איברים, שרירים, שלד וכלי דם מתחת לעור"
          >
            <Scan size={12} /> עדשת X-Ray חיה
          </button>
          {!isAnatomyMode && onSwitchToMacro && (
            <button type="button" className="mini-chip xray-accent" onClick={onSwitchToMacro}>
              <ZoomIn size={12} /> תקריב 10 שכבות לפצע
            </button>
          )}
        </div>
      </div>

      {/* Live Layer Peel Controls */}
      <div className="fullbody-controls-bar">
        <div className="fullbody-peel-wrap">
          <label htmlFor="fullBodyPeel" style={{ fontSize: '0.75rem', fontWeight: 700, color: '#bae6fd', whiteSpace: 'nowrap' }}>
            <Layers size={13} style={{ verticalAlign: 'middle', marginLeft: 4 }} />
            קילוף שכבות חי ({peelPct}%):
          </label>
          <input
            id="fullBodyPeel"
            type="range"
            min={0}
            max={100}
            value={peelPct}
            onChange={(e) => setPeelPct(Number(e.target.value))}
            className="peel-slider"
          />
          <div style={{ display: 'flex', gap: 4 }}>
            <button type="button" className={`mini-chip ${peelPct === 0 ? 'on' : ''}`} onClick={() => setPeelPct(0)}>עור</button>
            <button type="button" className={`mini-chip ${peelPct === 40 ? 'on' : ''}`} onClick={() => setPeelPct(40)}>שרירים</button>
            <button type="button" className={`mini-chip ${peelPct >= 82 ? 'on' : ''}`} onClick={() => setPeelPct(88)}>18 איברים ועורקים</button>
          </div>
        </div>
      </div>

      {/* Main Realistic Full Body Canvas */}
      <div className="fullbody-canvas-host">
        <canvas
          ref={canvasRef}
          className="fullbody-canvas"
          style={{ touchAction: 'none', cursor: 'pointer' }}
          onPointerMove={handlePointerMove}
          onPointerDown={handlePointerDown}
          onPointerLeave={handlePointerLeave}
          onPointerCancel={handlePointerLeave}
          onClick={handleCanvasClick}
        />

        {/* Floating Guide / Region Overlay (Pure Anatomy vs Trauma Mode) */}
        {isAnatomyMode ? (
          <div className="fullbody-region-card">
            <div
              style={{
                fontSize: '0.75rem',
                fontWeight: 800,
                color: '#7dd3fc',
                display: 'flex',
                alignItems: 'center',
                gap: 5,
              }}
            >
              <Layers size={13} /> חקירת גוף האדם — 18 איברים ו-10 שכבות
            </div>
            <div style={{ fontSize: '0.69rem', color: '#86efac', marginTop: 3, fontWeight: 700 }}>
              פיזיולוגיית מנוחה תקינה • דופק 72 BPM • נשימה 14/דק׳
            </div>
            <div style={{ fontSize: '0.69rem', color: '#94a3b8', marginTop: 2 }}>
              לחץ על כל איבר בגוף (מוח, לב, ריאות, כבד, קיבה, כליות, לבלב...) או הפעל עדשת X-Ray חיה.
            </div>
            {onOpenXRay && (
              <button
                type="button"
                className="mini-chip xray-accent"
                style={{ marginTop: 6, width: '100%', justifyContent: 'center' }}
                onClick={() => onOpenXRay(activeLayerId || 'artery')}
              >
                <Scan size={12} /> פתח סורק אנטומי גוף מלא (X-Ray)
              </button>
            )}
          </div>
        ) : (
          <div className="fullbody-region-card">
            <div
              style={{
                fontSize: '0.75rem',
                fontWeight: 800,
                color: '#fca5a5',
                display: 'flex',
                alignItems: 'center',
                gap: 5,
              }}
            >
              <Crosshair size={13} /> מוקד פציעה פעיל: {activeRegion.nameHe}
            </div>
            <div style={{ fontSize: '0.7rem', color: '#cbd5e1', marginTop: 3 }}>
              <strong>כלי דם:</strong> {activeRegion.arteryNameHe} ({activeRegion.arteryLatin})
            </div>
            <div style={{ fontSize: '0.69rem', color: '#94a3b8', marginTop: 2 }}>
              לחץ על תוויות הצד להחלפת אזור פציעה, או על כל איבר פנימי בגוף לחקירה!
            </div>
            {onOpenXRay && (
              <button
                type="button"
                className="mini-chip xray-accent"
                style={{ marginTop: 6, width: '100%', justifyContent: 'center' }}
                onClick={() => onOpenXRay(activeLayerId || 'artery')}
              >
                <Scan size={12} /> פתח סורק אנטומי גוף מלא (X-Ray)
              </button>
            )}
          </div>
        )}

        {/* Clicked Organ Quick Fact Card */}
        {clickedOrgan && (
          <div className="fullbody-organ-popup">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4, gap: 6 }}>
              <strong style={{ color: '#7dd3fc', fontSize: '0.8rem' }}>{clickedOrgan.nameHe}</strong>
              <button type="button" className="mini-chip" onClick={() => setClickedOrgan(null)}>✕</button>
            </div>
            <p style={{ fontSize: '0.73rem', color: '#e2e8f0', marginBottom: 4 }}>
              {isAnatomyMode
                ? PURE_ORGAN_SUMMARIES[clickedOrgan.id] || clickedOrgan.summary
                : clickedOrgan.summary}
            </p>
            {(!isAnatomyMode || showClinicalLens) && clickedOrgan.clinicalNote && (
              <p style={{ fontSize: '0.71rem', color: '#fde68a', marginBottom: 4 }}>
                {isAnatomyMode ? '🔗 עדשה קלינית: ' : '🚑 '}
                {clickedOrgan.clinicalNote}
              </p>
            )}
            {isAnatomyMode && onOpenDeepArticle && clickedOrgan.canonicalId && (
              <button
                type="button"
                className="mini-chip"
                style={{
                  marginTop: 4,
                  width: '100%',
                  justifyContent: 'center',
                  background: 'rgba(14, 165, 233, 0.2)',
                  borderColor: 'rgba(56, 189, 248, 0.5)',
                  color: '#e0f2fe',
                  fontWeight: 700,
                }}
                onClick={() => onOpenDeepArticle(clickedOrgan.canonicalId)}
              >
                <BookOpen size={12} /> פתח מאמר עומק מלא
              </button>
            )}
          </div>
        )}
      </div>

      {/* Footer Strip: Pure Organ Quick Focus in Anatomy Mode; Trauma Wound Region Switcher in Trauma/Cases Mode */}
      {isAnatomyMode ? (
        <div className="fullbody-region-strip">
          <span style={{ fontSize: '0.72rem', color: '#94a3b8', fontWeight: 700 }}>
            מיקוד מהיר באיברי הגוף:
          </span>
          <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
            {PURE_QUICK_ORGAN_IDS.map((orgId) => {
              const org = FULL_BODY_ORGANS[orgId];
              if (!org) return null;
              const isSelected = (selectedOrganId || clickedOrgan?.id) === org.id;
              return (
                <button
                  key={org.id}
                  type="button"
                  className={`mini-chip ${isSelected ? 'on' : ''}`}
                  onClick={() => {
                    setClickedOrgan(org);
                    setPeelPct((prev) => Math.max(prev, 84));
                    onSelectOrgan?.(org);
                  }}
                >
                  {org.nameHe.split(' (')[0]}
                </button>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="fullbody-region-strip">
          <span style={{ fontSize: '0.72rem', color: '#94a3b8', fontWeight: 700 }}>
            בחר אזור פציעה על הגוף:
          </span>
          <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
            {Object.values(BODY_REGIONS).map((reg) => (
              <button
                key={reg.id}
                type="button"
                className={`mini-chip ${reg.id === bodyRegionId ? 'on' : ''}`}
                onClick={() => onSelectBodyRegion?.(reg.id)}
              >
                {reg.nameHe}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
