import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Layers, Scan, Info, Activity, Crosshair, Heart, Wind, AlertTriangle } from 'lucide-react';
import { AXIAL_SLICE_LEVELS, ATLAS_STRUCTURES_MAP } from '../../data/atlas3DDatabase';
import { CANONICAL_STRUCTURES_MAP, PATHOLOGY_OVERLAYS } from '../../data/canonicalAnatomyRegistry';
import { computeArterialWave } from '../../engines/PhysiologyEngine';

const CW = 320;
const CH = 320;
const HALF = 160;
const SAFE_RADIUS = 132;
const HOVER_THROTTLE_MS = 42;

const IMAGING_MODES = [
  { id: 'anatomical', labelHe: 'אנטומיה צבעונית', badge: 'HISTO • ATLAS', icon: Layers },
  { id: 'ct', labelHe: 'CT קליני (HU)', badge: 'CT • HU', icon: Scan },
  { id: 'mri', labelHe: 'MRI קליני', badge: 'MRI • 3.0T', icon: Activity },
];

const CT_WINDOW_PRESETS = [
  { id: 'soft_tissue', labelHe: 'רקמה רכה', w: 400, l: 40, tag: 'W:400 L:40' },
  { id: 'lung', labelHe: 'ריאות', w: 1500, l: -600, tag: 'W:1500 L:-600' },
  { id: 'bone', labelHe: 'עצמות', w: 2000, l: 400, tag: 'W:2000 L:400' },
  { id: 'brain', labelHe: 'מוח', w: 80, l: 40, tag: 'W:80 L:40' },
];

const MRI_SEQUENCES = [
  { id: 'T2', labelHe: 'T2', badge: 'T2-W • TR:4000 TE:95', desc: 'נוזלים/CSF ובצקת בהירים מאוד' },
  { id: 'T1', labelHe: 'T1', badge: 'T1-W • TR:500 TE:15', desc: 'שומן בהיר מאוד, נוזלים/CSF כהים' },
  { id: 'FLAIR', labelHe: 'FLAIR', badge: 'FLAIR • TI:2500', desc: 'דיכוי CSF (כהה) והבלטת בצקת/דימום!' },
];

const CT_HU_LEGEND = [
  { label: 'אוויר', hu: -1000, huText: '-1000' },
  { label: 'ריאה', hu: -750, huText: '-750' },
  { label: 'שומן', hu: -100, huText: '-100' },
  { label: 'רקמה', hu: 50, huText: '+50' },
  { label: 'ניגוד', hu: 220, huText: '+220' },
  { label: 'עצם', hu: 1000, huText: '+1000' },
];

const MRI_LEGENDS = {
  T2: [
    { label: 'אוויר/עצם', signal: 'כהה', bg: '#0d131d', text: '#94a3b8' },
    { label: 'זרימת דם', signal: 'Flow Void', bg: '#1a2434', text: '#cbd5e1' },
    { label: 'שריר/כבד', signal: 'בינוני', bg: '#4b5769', text: '#f1f5f9' },
    { label: 'מוח/כליה', signal: 'בהיר', bg: '#8a9ab0', text: '#0b1324' },
    { label: 'CSF/בצקת', signal: 'היפר-אינטנסי', bg: '#e6effc', text: '#0b1324' },
  ],
  T1: [
    { label: 'אוויר/CSF', signal: 'כהה מאוד', bg: '#121926', text: '#94a3b8' },
    { label: 'עצם קליפתית', signal: 'כהה', bg: '#1e2736', text: '#cbd5e1' },
    { label: 'שריר/טחול', signal: 'בינוני', bg: '#647285', text: '#f8fafc' },
    { label: 'כבד/מוח', signal: 'בהיר', bg: '#9ba9bc', text: '#0b1324' },
    { label: 'שומן/דם', signal: 'היפר-אינטנסי', bg: '#eff4fb', text: '#0b1324' },
  ],
  FLAIR: [
    { label: 'אוויר/CSF', signal: 'מדוכא (כהה)', bg: '#0c111b', text: '#94a3b8' },
    { label: 'עצם/זרימה', signal: 'כהה', bg: '#1d2636', text: '#cbd5e1' },
    { label: 'שריר/כבד', signal: 'בינוני', bg: '#4e5b6e', text: '#f1f5f9' },
    { label: 'רקמת מוח', signal: 'בהיר', bg: '#a3b2c6', text: '#0b1324' },
    { label: 'פתולוגיה/בצקת', signal: 'זוהר!', bg: '#f1f7ff', text: '#0b1324' },
  ],
};

const SLICE_CHIP_BY_ID = {
  head_brain: 'גולגולת',
  neck_c5: 'צוואר C5',
  clavicle_t1: 'בריח T1',
  upper_thorax_t3: 'חזה T3',
  mid_thorax_t6: 'לב T6',
  upper_arm_mid: 'זרוע',
  upper_abdomen_t11: 'כבד T11',
  mid_abdomen_l2: 'כליות L2',
  forearm_mid: 'אמה',
  pelvis_s1: 'אגן S1',
  pelvis_bladder: 'שלפוחית',
  mid_thigh: 'ירך',
  knee_level: 'ברך',
  mid_calf: 'שוק',
};

// Realistic anatomical single-contour half-width in centimeters for calibrated 5cm ruler
const SLICE_HALF_WIDTH_CM = {
  head_brain: 8.2,
  neck_c5: 6.4,
  clavicle_t1: 18.2,
  upper_thorax_t3: 17.5,
  mid_thorax_t6: 16.8,
  upper_abdomen_t11: 16.2,
  mid_abdomen_l2: 15.6,
  pelvis_s1: 17.0,
  pelvis_bladder: 16.5,
  upper_arm_mid: 5.4,
  forearm_mid: 4.5,
  mid_thigh: 8.4,
  knee_level: 6.2,
  mid_calf: 5.8,
};

function getStructureInfo(id) {
  if (!id) return null;
  return CANONICAL_STRUCTURES_MAP?.[id] || ATLAS_STRUCTURES_MAP?.[id] || null;
}

/* ==========================================================================
   COLOR & RADIOLOGICAL PHYSICS HELPERS (CT Window/Level + MRI T2/T1/FLAIR)
   ========================================================================== */

function parseColorToRgb(colorStr, fallback = [148, 163, 184]) {
  if (!colorStr || typeof colorStr !== 'string') return fallback;
  const s = colorStr.trim();
  if (s.startsWith('#')) {
    let hex = s.slice(1);
    if (hex.length === 3) {
      hex = hex[0] + hex[0] + hex[1] + hex[1] + hex[2] + hex[2];
    }
    if (hex.length >= 6) {
      const r = parseInt(hex.slice(0, 2), 16);
      const g = parseInt(hex.slice(2, 4), 16);
      const b = parseInt(hex.slice(4, 6), 16);
      if (!Number.isNaN(r) && !Number.isNaN(g) && !Number.isNaN(b)) {
        return [r, g, b];
      }
    }
  }
  const m = s.match(/rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)/i);
  if (m) {
    return [
      Math.max(0, Math.min(255, Math.round(Number(m[1])))),
      Math.max(0, Math.min(255, Math.round(Number(m[2])))),
      Math.max(0, Math.min(255, Math.round(Number(m[3])))),
    ];
  }
  return fallback;
}

function shadeRgb(rgb, delta) {
  return [
    Math.max(0, Math.min(255, Math.round(rgb[0] + delta))),
    Math.max(0, Math.min(255, Math.round(rgb[1] + delta))),
    Math.max(0, Math.min(255, Math.round(rgb[2] + delta))),
  ];
}

function rgbStr(rgb, alpha = 1) {
  return alpha >= 1
    ? `rgb(${rgb[0]}, ${rgb[1]}, ${rgb[2]})`
    : `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${alpha})`;
}

function traceRoundedRect(ctx, x, y, w, h, r) {
  const rad = Math.min(r, w * 0.5, h * 0.5);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

function getSliceHeightPct(slice) {
  if (!slice) return 68;
  const raw =
    slice.heightPct ??
    slice.yPct ??
    slice.levelPct ??
    slice.pct ??
    slice.height ??
    68;
  const n = Number(raw);
  if (!Number.isFinite(n)) return 68;
  return n <= 1 && n > 0 ? Math.round(n * 100) : Math.round(n);
}

function getSliceStack(slice) {
  if (slice?.stack === 'limb' || slice?.stack === 'torso') return slice.stack;
  if (slice?.bodyContour?.dualLimb) return 'limb';
  return 'torso';
}

function getSliceCode(slice) {
  if (!slice) return 'T6';
  if (slice.code) return String(slice.code).split(/[—–]/)[0].trim();
  if (slice.levelCode) return String(slice.levelCode).split(/[—–]/)[0].trim();
  if (slice.vertebra) return String(slice.vertebra);
  const combined = `${slice.titleHe || ''} ${slice.subtitleHe || ''} ${slice.id || ''}`;
  const match = combined.match(/\b(C\d+|T\d+|L\d+|S\d+)\b/i);
  if (match) return match[1].toUpperCase();
  if (/skull|brain|head|גולגולת|מוח/i.test(combined)) return 'Cranium';
  if (/bladder|שלפוחית/i.test(combined)) return 'Pelvis';
  if (/forearm|אמה/i.test(combined)) return 'Forearm';
  if (/humerus|upper_arm|זרוע/i.test(combined)) return 'Humerus';
  if (/thigh|femur|ירך/i.test(combined)) return 'Femur';
  if (/knee|patella|ברך/i.test(combined)) return 'Patella';
  if (/calf|tibia|שוק/i.test(combined)) return 'Tibia';
  return String(slice.id || 'AX').slice(0, 6).toUpperCase();
}

function getSliceChipLabel(slice) {
  if (!slice) return '';
  if (slice.shortHe) return slice.shortHe;
  if (slice.chipHe) return slice.chipHe;
  if (slice.shortLabel) return slice.shortLabel;
  if (slice.id && SLICE_CHIP_BY_ID[slice.id]) return SLICE_CHIP_BY_ID[slice.id];
  const title = String(slice.titleHe || slice.id || '');
  const trimmed = title.split(/[—–\-:(]/)[0].trim();
  return trimmed.split(/\s+/).slice(0, 2).join(' ') || title.slice(0, 12);
}

function parseHuNumber(shape, structure) {
  if (typeof shape?.hu === 'number' && Number.isFinite(shape.hu)) return shape.hu;
  if (typeof structure?.hu === 'number' && Number.isFinite(structure.hu)) return structure.hu;
  const label = String(shape?.huLabel || structure?.huLabel || '');
  const rangeMatch = label.match(/([+-]?\d+)\s*[–\-~]\s*([+-]?\d+)/);
  if (rangeMatch) {
    return Math.round((Number(rangeMatch[1]) + Number(rangeMatch[2])) * 0.5);
  }
  const singleMatch = label.match(/([+-]?\d+)/);
  if (singleMatch) return Number(singleMatch[1]);
  return null;
}

function classifyTissue(shape, structure) {
  const explicit = String(shape?.tissue || shape?.tissueType || structure?.tissue || '').toLowerCase();
  if (explicit) return explicit;

  const token = [
    shape?.pulseType,
    shape?.structureId,
    shape?.labelHe,
    structure?.id,
    structure?.category,
    structure?.system,
    structure?.nameEn,
    structure?.nameHe,
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();

  if (shape?.pulseType === 'heart' || /heart|myocard|ventric|atrium|לב|שריר הלב/.test(token)) return 'heart';
  if (shape?.pulseType === 'artery' || /arter|aort|carotid|subclav|brachial|radial|ulnar|femoral|popliteal|tibial|iliac|עורק|אבי העורקים/.test(token)) return 'artery';
  if (/vein|vena|jugular|saphen|cava|וריד|נבוב/.test(token)) return 'vein';
  if (shape?.pulseType === 'lung' || /lung|pulmon|ריאה|ריאות/.test(token)) return 'lung';
  if (/trachea|airway|bronch|larynx|sinus|air|קנה נשימה|נתיב אוויר|אוויר/.test(token)) return 'air';
  if (/csf|ventricle|fluid|bladder|gallbladder|urine|נוזל|שלפוחית|מרה/.test(token)) return 'fluid';
  if (/skull|cranium|bone|verteb|rib|sternum|femur|tibia|fibula|humerus|radius|ulna|pelvis|sacrum|ilium|clavicle|scapula|patella|עצם|גולגולת|חוליה|צלע|אגן|ירך|שוקה|בריח|שכמה/.test(token)) return 'bone';
  if (/brain|cerebr|cortex|stem|cerebell|מוח/.test(token)) return 'brain';
  if (/spinal|cord|nerve|sciatic|vagus|plexus|median|radial_n|עצב|חוט השדרה/.test(token)) return 'nerve';
  if (/liver|hepat|כבד/.test(token)) return 'liver';
  if (/spleen|טחול/.test(token)) return 'spleen';
  if (/kidney|renal|כליה|כליות/.test(token)) return 'kidney';
  if (/pancreas|thyroid|prostate|uterus|לבלב|תריס|ערמונית|רחם/.test(token)) return 'organ';
  if (/stomach|bowel|intest|colon|esophag|קיבה|מעי|ושט/.test(token)) return 'bowel';
  if (/fat|adipos|שומן/.test(token)) return 'fat';
  if (/cartilage|disc|סחוס/.test(token)) return 'cartilage';
  if (/muscle|musc|שריר|סרעפת|עכוז|ירך/.test(token)) return 'muscle';
  return 'organ';
}

function inferDefaultHu(tissue) {
  switch (tissue) {
    case 'air': return -980;
    case 'lung': return -780;
    case 'fat': return -95;
    case 'fluid': return 8;
    case 'bowel': return -35;
    case 'brain': return 36;
    case 'nerve': return 32;
    case 'muscle': return 48;
    case 'heart': return 145;
    case 'kidney': return 52;
    case 'spleen': return 55;
    case 'liver': return 62;
    case 'cartilage': return 110;
    case 'vein': return 135;
    case 'artery': return 225;
    case 'bone': return 950;
    default: return 46;
  }
}

function getHuLabel(shape, structure, tissue) {
  if (shape?.huLabel) return String(shape.huLabel);
  const n = parseHuNumber(shape, structure);
  const val = n !== null ? n : inferDefaultHu(tissue);
  return `${val > 0 ? '+' : ''}${Math.round(val)} HU`;
}

function getCompactHu(huLabel) {
  if (!huLabel) return '';
  return String(huLabel).split('(')[0].trim();
}

function inferAnatomicalColor(shape, structure, tissue) {
  if (shape?.colorAnat) return shape.colorAnat;
  if (shape?.color) return shape.color;
  if (shape?.fill) return shape.fill;
  if (shape?.anatColor) return shape.anatColor;
  if (structure?.color) return structure.color;
  switch (tissue) {
    case 'bone': return '#efe5cf';
    case 'cartilage': return '#a5d8e6';
    case 'artery': return '#ef4444';
    case 'vein': return '#2563eb';
    case 'heart': return '#c83444';
    case 'lung': return '#8f5f6d';
    case 'air': return '#162032';
    case 'liver': return '#7d342d';
    case 'spleen': return '#6f2e49';
    case 'kidney': return '#8f4038';
    case 'brain': return '#d9b5a6';
    case 'nerve': return '#facc15';
    case 'fluid': return '#38bdf8';
    case 'bowel': return '#b87d68';
    case 'fat': return '#e5b95b';
    case 'muscle': return '#8a2f3a';
    default: return '#9b5968';
  }
}

/**
 * Authentic Hounsfield Unit (HU) -> Clinical CT Window/Level Grayscale LUT
 * Applies true DICOM linear windowing: [L - W/2 .. L + W/2] -> [6 .. 252]
 */
function huToCtWindowRgb(hu, windowId) {
  const preset = CT_WINDOW_PRESETS.find((p) => p.id === windowId) || CT_WINDOW_PRESETS[0];
  const low = preset.l - preset.w * 0.5;
  const high = preset.l + preset.w * 0.5;
  const norm = Math.max(0, Math.min(1, (hu - low) / Math.max(1, high - low)));
  const v = Math.round(6 + norm * 246);
  // Subtle clinical blue-steel radiological tint
  return [v, Math.min(255, v + 2), Math.min(255, v + 5)];
}

/**
 * Authentic MRI Signal Intensity LUT supporting T2, T1, and FLAIR sequences!
 */
function tissueToMriStyle(tissue, sequence) {
  if (sequence === 'T1') {
    switch (tissue) {
      case 'fluid':
        return { fill: [24, 32, 46], edge: [72, 86, 108], innerFill: [16, 22, 34] }; // Dark CSF/urine on T1!
      case 'fat':
        return { fill: [236, 240, 248], edge: [255, 255, 255], innerFill: [222, 228, 240] }; // Hyperintense bright fat!
      case 'air':
        return { fill: [7, 10, 15], edge: [32, 42, 56], innerFill: [5, 7, 11] };
      case 'lung':
        return { fill: [16, 22, 32], edge: [48, 60, 76], innerFill: [12, 16, 25] };
      case 'bone':
        return { fill: [20, 26, 36], edge: [64, 76, 94], innerFill: [216, 224, 236] }; // Fatty yellow marrow bright on T1!
      case 'artery':
        return { fill: [26, 34, 48], edge: [136, 150, 170], innerFill: [18, 24, 36] };
      case 'vein':
        return { fill: [42, 52, 68], edge: [114, 128, 148], innerFill: [30, 38, 52] };
      case 'heart':
        return { fill: [88, 98, 114], edge: [140, 152, 170], innerFill: [44, 54, 70] };
      case 'brain':
        return { fill: [154, 164, 180], edge: [192, 204, 220], innerFill: [176, 186, 200] }; // White matter brighter than gray!
      case 'nerve':
        return { fill: [148, 158, 174], edge: [198, 210, 226], innerFill: [134, 144, 160] };
      case 'liver':
        return { fill: [142, 152, 166], edge: [176, 186, 202], innerFill: [128, 138, 154] }; // Liver brighter than spleen on T1
      case 'spleen':
        return { fill: [96, 106, 122], edge: [132, 144, 162], innerFill: [84, 94, 110] };
      case 'kidney':
        return { fill: [108, 118, 136], edge: [152, 164, 182], innerFill: [82, 92, 110] };
      case 'muscle':
        return { fill: [92, 102, 118], edge: [128, 138, 154], innerFill: [78, 88, 104] };
      default:
        return { fill: [118, 128, 144], edge: [156, 166, 184], innerFill: [102, 112, 128] };
    }
  }

  if (sequence === 'FLAIR') {
    switch (tissue) {
      case 'fluid':
        return { fill: [15, 21, 32], edge: [62, 76, 98], innerFill: [10, 14, 22] }; // Free CSF/fluid suppressed dark!
      case 'fat':
        return { fill: [176, 188, 204], edge: [204, 216, 232], innerFill: [162, 174, 190] };
      case 'air':
        return { fill: [6, 9, 14], edge: [30, 40, 54], innerFill: [4, 6, 10] };
      case 'lung':
        return { fill: [12, 17, 26], edge: [42, 54, 70], innerFill: [9, 13, 20] };
      case 'bone':
        return { fill: [18, 24, 34], edge: [58, 70, 88], innerFill: [134, 148, 168] };
      case 'artery':
        return { fill: [18, 26, 38], edge: [126, 142, 164], innerFill: [12, 18, 28] };
      case 'vein':
        return { fill: [30, 40, 56], edge: [104, 120, 142], innerFill: [22, 30, 44] };
      case 'brain':
        return { fill: [164, 176, 194], edge: [204, 216, 234], innerFill: [136, 148, 168] }; // Crisp brain cortex against dark CSF
      case 'nerve':
        return { fill: [152, 166, 186], edge: [196, 210, 230], innerFill: [132, 146, 166] };
      case 'liver':
        return { fill: [78, 90, 106], edge: [116, 128, 146], innerFill: [68, 78, 94] };
      case 'spleen':
        return { fill: [128, 140, 158], edge: [168, 182, 200], innerFill: [112, 124, 142] };
      case 'kidney':
        return { fill: [134, 148, 168], edge: [178, 192, 212], innerFill: [118, 132, 152] };
      case 'muscle':
        return { fill: [68, 80, 96], edge: [104, 118, 136], innerFill: [56, 66, 82] };
      default:
        return { fill: [116, 128, 146], edge: [158, 170, 190], innerFill: [100, 112, 130] };
    }
  }

  // Default: T2-Weighted MRI
  switch (tissue) {
    case 'fluid':
      return { fill: [236, 245, 255], edge: [255, 255, 255], innerFill: [224, 238, 255] };
    case 'fat':
      return { fill: [204, 214, 228], edge: [224, 232, 244], innerFill: [190, 202, 218] };
    case 'air':
      return { fill: [7, 10, 16], edge: [34, 44, 58], innerFill: [5, 7, 11] };
    case 'lung':
      return { fill: [13, 18, 27], edge: [45, 56, 72], innerFill: [10, 14, 22] };
    case 'bone':
      return { fill: [18, 24, 34], edge: [62, 74, 92], innerFill: [152, 166, 184] };
    case 'artery':
      return { fill: [20, 28, 42], edge: [132, 148, 170], innerFill: [14, 20, 32] };
    case 'vein':
      return { fill: [34, 45, 62], edge: [108, 124, 146], innerFill: [26, 35, 50] };
    case 'heart':
      return { fill: [60, 72, 90], edge: [122, 138, 158], innerFill: [36, 46, 62] };
    case 'brain':
      return { fill: [146, 160, 180], edge: [215, 228, 246], innerFill: [112, 126, 146] };
    case 'nerve':
      return { fill: [138, 154, 176], edge: [216, 230, 248], innerFill: [118, 134, 156] };
    case 'kidney':
      return { fill: [148, 164, 186], edge: [194, 208, 226], innerFill: [170, 186, 208] };
    case 'spleen':
      return { fill: [124, 138, 158], edge: [164, 178, 198], innerFill: [108, 122, 142] };
    case 'liver':
      return { fill: [76, 88, 104], edge: [114, 128, 146], innerFill: [68, 78, 94] };
    case 'bowel':
      return { fill: [108, 122, 140], edge: [176, 190, 208], innerFill: [64, 76, 92] };
    case 'cartilage':
      return { fill: [102, 114, 130], edge: [142, 156, 174], innerFill: [86, 98, 114] };
    case 'muscle':
      return { fill: [66, 77, 94], edge: [102, 116, 134], innerFill: [56, 66, 82] };
    default:
      return { fill: [112, 126, 146], edge: [154, 168, 188], innerFill: [96, 110, 130] };
  }
}

/* ==========================================================================
   COORDINATE NORMALIZER & DUAL-LIMB LAYOUT SOLVER
   ========================================================================== */

function expandMirroredShapes(rawShapes) {
  const out = [];
  for (let i = 0; i < rawShapes.length; i++) {
    const s = rawShapes[i];
    if (!s) continue;
    out.push(s);
    if (s.mirror || s.bilateral) {
      const xVal = s.x ?? s.cx ?? 0;
      if (Math.abs(xVal) > 0.0001) {
        out.push({
          ...s,
          x: -xVal,
          cx: s.cx != null ? -s.cx : undefined,
          rot: s.rot != null ? -s.rot : undefined,
          rotation: s.rotation != null ? -s.rotation : undefined,
          mirror: false,
          bilateral: false,
        });
      }
    }
  }
  return out;
}

function normalizeRotation(rot) {
  if (rot == null || !Number.isFinite(Number(rot))) return 0;
  const r = Number(rot);
  return Math.abs(r) > Math.PI * 2 + 0.01 ? (r * Math.PI) / 180 : r;
}

function buildSliceGeometryTransform(slice, cachedShapes, femaleBlend) {
  const bc = slice?.bodyContour || { rx: 112, ry: 84 };
  const baseRx = Number(bc.rx ?? 112);
  const baseRy = Number(bc.ry ?? 84);
  const femRx = Number(bc.femaleRx ?? baseRx);
  const femRy = Number(bc.femaleRy ?? baseRy);
  const dataRx = baseRx + (femRx - baseRx) * femaleBlend;
  const dataRy = baseRy + (femRy - baseRy) * femaleBlend;
  const isDual = Boolean(bc.dualLimb);

  let hasNegative = false;
  let sumX = 0;
  let sumY = 0;
  const count = cachedShapes.length;

  for (let i = 0; i < count; i++) {
    const s = cachedShapes[i];
    if (s.baseX < 0 || s.baseY < 0) hasNegative = true;
    sumX += s.baseX;
    sumY += s.baseY;
  }

  const avgX = count > 0 ? sumX / count : 0;
  const avgY = count > 0 ? sumY / count : 0;

  let originX = 0;
  let originY = 0;
  let baseScale = 1;

  if (bc.cx != null && bc.cy != null) {
    originX = Number(bc.cx);
    originY = Number(bc.cy);
    if (Math.max(dataRx, dataRy) <= 1.2) {
      baseScale = Math.abs(originX - 0.5) < 0.2 ? 276 : 124;
    } else if (Math.abs(originX - 50) < 15 && Math.max(dataRx, dataRy) <= 55) {
      baseScale = 2.6;
    }
  } else if (Math.max(dataRx, dataRy) <= 1.25) {
    if (!hasNegative && count > 0 && avgX > 0.25 && avgX < 0.75 && avgY > 0.25 && avgY < 0.75 && dataRx <= 0.52) {
      originX = 0.5;
      originY = 0.5;
      baseScale = 270;
    } else {
      originX = 0;
      originY = 0;
      baseScale = 122;
    }
  } else if (!hasNegative && count > 0 && avgX > 105 && avgX < 215 && avgY > 105 && avgY < 215) {
    originX = 160;
    originY = 160;
    baseScale = 1;
  } else if (!hasNegative && count > 0 && avgX > 32 && avgX < 68 && avgY > 32 && avgY < 68 && Math.max(dataRx, dataRy) <= 52) {
    originX = 50;
    originY = 50;
    baseScale = 2.6;
  } else {
    originX = 0;
    originY = 0;
    baseScale = 1;
  }

  let effLimbRx = dataRx;
  let dataLimbOffset = 0;
  if (isDual) {
    const explicitOffset =
      bc.limbOffset ??
      bc.limbOffsetX ??
      bc.dualOffset ??
      bc.offsetX ??
      bc.cxOffset ??
      (bc.limbGap != null ? dataRx + Number(bc.limbGap) * 0.5 : null);

    if (explicitOffset != null && Number.isFinite(Number(explicitOffset))) {
      dataLimbOffset = Math.abs(Number(explicitOffset));
    } else if (dataRx > dataRy * 1.48) {
      effLimbRx = dataRx * 0.45;
      dataLimbOffset = dataRx * 0.54;
    } else {
      let posMin = Infinity;
      let posMax = -Infinity;
      let posCount = 0;
      for (let i = 0; i < count; i++) {
        const s = cachedShapes[i];
        const dx = s.baseX - originX;
        const r = s.baseRx;
        if (dx > 0.001) {
          if (dx - r < posMin) posMin = dx - r;
          if (dx + r > posMax) posMax = dx + r;
          posCount += 1;
        }
      }
      if (posCount > 0 && Number.isFinite(posMin) && Number.isFinite(posMax)) {
        dataLimbOffset = Math.max(effLimbRx * 1.08, (posMin + posMax) * 0.5);
      } else {
        dataLimbOffset = effLimbRx * 1.18;
      }
    }
  }

  const extentX = (isDual ? dataLimbOffset + effLimbRx : effLimbRx) * baseScale;
  const extentY = dataRy * baseScale;
  const maxExtent = Math.max(extentX, extentY, 1);
  const fitFactor = maxExtent > SAFE_RADIUS ? SAFE_RADIUS / maxExtent : 1;
  const scale = baseScale * fitFactor;

  return {
    originX,
    originY,
    scale,
    isDual,
    rx: effLimbRx * scale,
    ry: dataRy * scale,
    limbOffset: dataLimbOffset * scale,
    toCanvasX: (x) => HALF + (x - originX) * scale,
    toCanvasY: (y) => HALF + (y - originY) * scale,
    toCanvasR: (r) => Math.max(1.2, Math.abs(r) * scale),
  };
}

function createNoiseCanvas() {
  const off = document.createElement('canvas');
  off.width = CW;
  off.height = CH;
  const octx = off.getContext('2d');
  const img = octx.createImageData(CW, CH);
  const data = img.data;
  let seed = 133791;
  for (let i = 0; i < data.length; i += 4) {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    const v = (seed >>> 24) & 255;
    data[i] = v;
    data[i + 1] = v;
    data[i + 2] = v;
    data[i + 3] = 255;
  }
  octx.putImageData(img, 0, 0);
  return off;
}

/* ==========================================================================
   MAIN COMPONENT
   ========================================================================== */

export default function AxialSliceViewer({
  sliceHeightPct = 68,
  onChangeSliceHeightPct,
  gender = 'male',
  pregnant = false,
  pathologyId = 'normal',
  quizMode = false,
  hr = 76,
  rr = 15,
  selectedStructureId = null,
  hoveredStructureId = null,
  onSelectStructure,
  onHoverStructure,
}) {
  const [imagingMode, setImagingMode] = useState('anatomical'); // 'anatomical' | 'ct' | 'mri'
  const [ctWindow, setCtWindow] = useState('soft_tissue'); // 'soft_tissue' | 'lung' | 'bone' | 'brain'
  const [mriSequence, setMriSequence] = useState('T2'); // 'T2' | 'T1' | 'FLAIR'
  const [activeStack, setActiveStack] = useState('torso'); // 'torso' | 'limb'
  const [tooltip, setTooltip] = useState(null);

  const canvasRef = useRef(null);
  const noiseCanvasRef = useRef(null);
  const renderedShapesRef = useRef([]);
  const femaleBlendRef = useRef(gender === 'female' ? 1 : 0);
  const lastHoverTsRef = useRef(0);

  // Normalize all slices sorted head-to-toe
  const allSlices = useMemo(() => {
    const raw = Array.isArray(AXIAL_SLICE_LEVELS)
      ? AXIAL_SLICE_LEVELS
      : Object.values(AXIAL_SLICE_LEVELS || {});
    return [...raw].sort((a, b) => getSliceHeightPct(b) - getSliceHeightPct(a));
  }, []);

  // Separate Torso vs Limb stacks cleanly so slices NEVER interleave jarringly!
  const slicesByStack = useMemo(() => {
    const torso = [];
    const limb = [];
    allSlices.forEach((s) => {
      if (getSliceStack(s) === 'limb') limb.push(s);
      else torso.push(s);
    });
    return { torso, limb };
  }, [allSlices]);

  const stackSlices = slicesByStack[activeStack]?.length ? slicesByStack[activeStack] : allSlices;

  // Auto-switch stack when active pathology lives on the opposite stack (e.g., femur_fracture -> limb)
  useEffect(() => {
    if (!pathologyId || pathologyId === 'normal') return;
    const pObj = PATHOLOGY_OVERLAYS?.find((p) => p.id === pathologyId);
    if (!pObj?.sliceId) return;
    const targetSlice = allSlices.find((s) => s.id === pObj.sliceId);
    if (!targetSlice) return;
    const reqStack = getSliceStack(targetSlice);
    if (reqStack !== activeStack) {
      setActiveStack(reqStack);
    }
  }, [pathologyId, allSlices]); // eslint-disable-line react-hooks/exhaustive-deps

  const minStackPct = useMemo(
    () => (stackSlices.length ? Math.min(...stackSlices.map(getSliceHeightPct)) : 15),
    [stackSlices]
  );
  const maxStackPct = useMemo(
    () => (stackSlices.length ? Math.max(...stackSlices.map(getSliceHeightPct)) : 95),
    [stackSlices]
  );

  const clampedHeightPct = useMemo(() => {
    const n = Number(sliceHeightPct);
    if (!Number.isFinite(n)) return 68;
    return Math.max(15, Math.min(95, Math.round(n)));
  }, [sliceHeightPct]);

  // Nearest slice strictly within the active stack (torso OR limb)
  const activeSlice = useMemo(() => {
    if (!stackSlices.length) return null;
    let best = stackSlices[0];
    let bestDist = Math.abs(getSliceHeightPct(best) - clampedHeightPct);
    for (let i = 1; i < stackSlices.length; i++) {
      const d = Math.abs(getSliceHeightPct(stackSlices[i]) - clampedHeightPct);
      if (d < bestDist) {
        best = stackSlices[i];
        bestDist = d;
      }
    }
    return best;
  }, [stackSlices, clampedHeightPct]);

  // Switch stack handler: snaps sliceHeightPct to closest slice inside target stack
  const handleSwitchStack = (nextStack) => {
    if (nextStack === activeStack) return;
    setActiveStack(nextStack);
    const list = slicesByStack[nextStack];
    if (list && list.length && onChangeSliceHeightPct) {
      let best = list[0];
      let bestDist = Math.abs(getSliceHeightPct(best) - clampedHeightPct);
      for (let i = 1; i < list.length; i++) {
        const d = Math.abs(getSliceHeightPct(list[i]) - clampedHeightPct);
        if (d < bestDist) {
          best = list[i];
          bestDist = d;
        }
      }
      onChangeSliceHeightPct(getSliceHeightPct(best));
    }
  };

  // PERFORMANCE UPGRADE: Cache prepared shape classification, regexes, HU, colors & labels with useMemo!
  // Eliminates 60Hz regex recomputation inside renderFrame!
  const cachedSliceShapes = useMemo(() => {
    if (!activeSlice || !Array.isArray(activeSlice.shapes)) return [];
    const genderFiltered = activeSlice.shapes.filter((sh) => {
      if (!sh) return false;
      if (sh.genderSpecific && sh.genderSpecific !== 'both' && sh.genderSpecific !== gender) {
        return false;
      }
      return true;
    });
    const expanded = expandMirroredShapes(genderFiltered);
    return expanded.map((sh, idx) => {
      const sid = sh.structureId || sh.id || `shape_${idx}`;
      const st = getStructureInfo(sid);
      const tissue = classifyTissue(sh, st);
      const type = String(sh.type || sh.kind || (sh.r != null && sh.rx == null ? 'circle' : 'ellipse')).toLowerCase();
      const parsedHu = parseHuNumber(sh, st);
      const hu = parsedHu !== null ? parsedHu : inferDefaultHu(tissue);
      const huLabel = getHuLabel(sh, st, tissue);
      const labelHe = sh.labelHe || sh.nameHe || sh.label || st?.nameHe || st?.titleHe || sid;
      const explicitThick = sh.thickness ?? sh.ringWidth ?? sh.strokeWidth ?? sh.lineWidth;

      return {
        idx,
        structureId: sid,
        labelHe,
        nameEn: st?.nameEn || st?.latin || '',
        hu,
        huLabel,
        tissue,
        type,
        baseX: Number(sh.x ?? sh.cx ?? 0),
        baseY: Number(sh.y ?? sh.cy ?? 0),
        baseRx: Number(sh.rx ?? sh.r ?? 10),
        baseRy: Number(sh.ry ?? sh.r ?? 10),
        innerRxRaw: sh.innerRx ?? sh.innerR ?? null,
        innerRyRaw: sh.innerRy ?? sh.innerR ?? null,
        explicitThick: explicitThick != null && Number.isFinite(Number(explicitThick)) ? Number(explicitThick) : null,
        femaleShiftX: Number(sh.femaleShiftX) || 0,
        femaleShiftY: Number(sh.femaleShiftY) || 0,
        femaleScaleX: Number(sh.femaleScaleX) || 1,
        femaleScaleY: Number(sh.femaleScaleY) || 1,
        rot: normalizeRotation(sh.rot ?? sh.rotation ?? 0),
        pulseType: sh.pulseType || null,
        anatColor: inferAnatomicalColor(sh, st, tissue),
        opacity: sh.opacity,
      };
    });
  }, [activeSlice, gender]);

  // Unique structures visible in current slice for quick-identify pills
  const sliceStructurePills = useMemo(() => {
    const seen = new Set();
    const list = [];
    for (let i = 0; i < cachedSliceShapes.length; i++) {
      const sh = cachedSliceShapes[i];
      if (!sh.structureId || seen.has(sh.structureId)) continue;
      seen.add(sh.structureId);
      list.push({
        structureId: sh.structureId,
        labelHe: sh.labelHe,
        nameEn: sh.nameEn,
        huLabel: sh.huLabel,
        color: sh.anatColor,
        tissue: sh.tissue,
        pulseType: sh.pulseType,
      });
    }
    return list;
  }, [cachedSliceShapes]);

  // Latest reactive state for zero-recreation 60 FPS canvas loop
  const stateRef = useRef({
    activeSlice,
    cachedSliceShapes,
    clampedHeightPct,
    gender,
    pregnant,
    pathologyId,
    quizMode,
    hr,
    rr,
    imagingMode,
    ctWindow,
    mriSequence,
    selectedStructureId,
    hoveredStructureId,
  });

  stateRef.current = {
    activeSlice,
    cachedSliceShapes,
    clampedHeightPct,
    gender,
    pregnant,
    pathologyId,
    quizMode,
    hr,
    rr,
    imagingMode,
    ctWindow,
    mriSequence,
    selectedStructureId,
    hoveredStructureId,
  };

  // High-DPI 60FPS HTML5 Canvas Renderer
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = CW * dpr;
    canvas.height = CH * dpr;

    if (!noiseCanvasRef.current) {
      noiseCanvasRef.current = createNoiseCanvas();
    }

    let rafId = 0;
    let lastTs = 0;
    let cardiacPhase = 0;
    let respPhase = 0;
    let clock = 0;

    function drawBodyContourEllipse(cx, cy, rx, ry, mode, windowId, mriSeq, femBlend, isDual) {
      const fatFrac = 0.082 + femBlend * 0.026;
      const skinThick = Math.max(2.2, Math.min(3.8, Math.min(rx, ry) * 0.045));
      const fatRx = Math.max(4, rx - skinThick);
      const fatRy = Math.max(4, ry - skinThick);
      const muscRx = Math.max(3, fatRx * (1 - fatFrac));
      const muscRy = Math.max(3, fatRy * (1 - fatFrac));

      ctx.save();

      // 1. Outer Epidermis / Dermis contour
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
      if (mode === 'ct') {
        const skinRgb = huToCtWindowRgb(20, windowId);
        ctx.fillStyle = rgbStr(skinRgb);
        ctx.fill();
        ctx.strokeStyle = 'rgba(180, 194, 212, 0.36)';
        ctx.lineWidth = 1.2;
        ctx.stroke();
      } else if (mode === 'mri') {
        ctx.fillStyle = mriSeq === 'T1' ? '#6e7c91' : '#556275';
        ctx.fill();
        ctx.strokeStyle = 'rgba(205, 220, 240, 0.28)';
        ctx.lineWidth = 1.1;
        ctx.stroke();
      } else {
        const skinGrad = ctx.createRadialGradient(
          cx - rx * 0.25,
          cy - ry * 0.25,
          rx * 0.1,
          cx,
          cy,
          Math.max(rx, ry) * 1.05
        );
        skinGrad.addColorStop(0, '#e0ac8c');
        skinGrad.addColorStop(0.75, '#c68a68');
        skinGrad.addColorStop(1, '#9f684c');
        ctx.fillStyle = skinGrad;
        ctx.fill();
        ctx.strokeStyle = 'rgba(248, 212, 186, 0.42)';
        ctx.lineWidth = 1.1;
        ctx.stroke();
      }

      // 2. Subcutaneous Adipose Rim (-100 HU on CT; Bright on T1/T2, Moderate on FLAIR)
      ctx.beginPath();
      ctx.ellipse(cx, cy, fatRx, fatRy, 0, 0, Math.PI * 2);
      if (mode === 'ct') {
        const fatRgb = huToCtWindowRgb(-100, windowId);
        const ctFat = ctx.createRadialGradient(cx, cy, muscRx * 0.7, cx, cy, Math.max(fatRx, fatRy));
        ctFat.addColorStop(0, rgbStr(shadeRgb(fatRgb, 6)));
        ctFat.addColorStop(1, rgbStr(shadeRgb(fatRgb, -8)));
        ctx.fillStyle = ctFat;
        ctx.fill();
      } else if (mode === 'mri') {
        const fatStyle = tissueToMriStyle('fat', mriSeq);
        const mriFat = ctx.createRadialGradient(cx, cy, muscRx * 0.7, cx, cy, Math.max(fatRx, fatRy));
        mriFat.addColorStop(0, rgbStr(fatStyle.fill));
        mriFat.addColorStop(1, rgbStr(fatStyle.innerFill));
        ctx.fillStyle = mriFat;
        ctx.fill();
      } else {
        const fatGrad = ctx.createRadialGradient(
          cx - fatRx * 0.2,
          cy - fatRy * 0.2,
          fatRx * 0.15,
          cx,
          cy,
          Math.max(fatRx, fatRy)
        );
        fatGrad.addColorStop(0, '#f0c96f');
        fatGrad.addColorStop(0.7, '#d9a848');
        fatGrad.addColorStop(1, '#b5842e');
        ctx.fillStyle = fatGrad;
        ctx.fill();
        ctx.strokeStyle = 'rgba(255, 236, 179, 0.22)';
        ctx.lineWidth = 0.8;
        ctx.setLineDash([3, 3]);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // 3. Deep Fascia + Skeletal Muscle Bed (+50 HU on CT)
      ctx.beginPath();
      ctx.ellipse(cx, cy, muscRx, muscRy, 0, 0, Math.PI * 2);
      if (mode === 'ct') {
        const muscRgb = huToCtWindowRgb(48, windowId);
        const ctMusc = ctx.createRadialGradient(cx, cy, 4, cx, cy, Math.max(muscRx, muscRy));
        ctMusc.addColorStop(0, rgbStr(shadeRgb(muscRgb, -8)));
        ctMusc.addColorStop(0.75, rgbStr(shadeRgb(muscRgb, 6)));
        ctMusc.addColorStop(1, rgbStr(shadeRgb(muscRgb, -10)));
        ctx.fillStyle = ctMusc;
        ctx.fill();
        ctx.strokeStyle = 'rgba(180, 192, 208, 0.24)';
        ctx.lineWidth = 0.9;
        ctx.stroke();
      } else if (mode === 'mri') {
        const mStyle = tissueToMriStyle('muscle', mriSeq);
        const mriMusc = ctx.createRadialGradient(cx, cy, 4, cx, cy, Math.max(muscRx, muscRy));
        mriMusc.addColorStop(0, rgbStr(mStyle.innerFill));
        mriMusc.addColorStop(0.72, rgbStr(mStyle.fill));
        mriMusc.addColorStop(1, rgbStr(shadeRgb(mStyle.innerFill, -12)));
        ctx.fillStyle = mriMusc;
        ctx.fill();
        ctx.strokeStyle = 'rgba(20, 26, 36, 0.65)';
        ctx.lineWidth = 1.0;
        ctx.stroke();
      } else {
        const muscGrad = ctx.createRadialGradient(
          cx - muscRx * 0.18,
          cy - muscRy * 0.18,
          4,
          cx,
          cy,
          Math.max(muscRx, muscRy)
        );
        muscGrad.addColorStop(0, '#8d313d');
        muscGrad.addColorStop(0.68, '#6e222e');
        muscGrad.addColorStop(1, '#4c1620');
        ctx.fillStyle = muscGrad;
        ctx.fill();
        ctx.strokeStyle = 'rgba(241, 224, 212, 0.34)';
        ctx.lineWidth = 1.05;
        ctx.stroke();
      }

      // 4. Intermuscular Fascial Septa
      ctx.save();
      ctx.beginPath();
      ctx.ellipse(cx, cy, muscRx, muscRy, 0, 0, Math.PI * 2);
      ctx.clip();

      ctx.strokeStyle =
        mode === 'ct'
          ? 'rgba(30, 36, 44, 0.28)'
          : mode === 'mri'
            ? 'rgba(195, 208, 226, 0.14)'
            : 'rgba(235, 198, 178, 0.12)';
      ctx.lineWidth = 0.85;

      ctx.beginPath();
      ctx.ellipse(cx, cy, muscRx * 0.84, muscRy * 0.84, 0, 0, Math.PI * 2);
      ctx.stroke();

      const septaAngles = isDual
        ? [0.35, 1.35, 2.55, 3.65, 4.95]
        : [0, Math.PI * 0.5, Math.PI, Math.PI * 1.5, 0.6, 2.54, 3.74, 5.68];
      for (let i = 0; i < septaAngles.length; i++) {
        const a = septaAngles[i];
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * muscRx * 0.25, cy + Math.sin(a) * muscRy * 0.25);
        ctx.lineTo(cx + Math.cos(a) * muscRx * 0.99, cy + Math.sin(a) * muscRy * 0.99);
        ctx.stroke();
      }
      ctx.restore();
      ctx.restore();
    }

    function drawSingleShape(item, mode, windowId, mriSeq, arterialWave, breathWave, isSelected, isHovered, pulseGlow) {
      const {
        structureId,
        type,
        cx,
        cy,
        rx,
        ry,
        innerRx,
        innerRy,
        rot,
        tissue,
        hu,
        anatColor,
        pulseType,
        hasInnerNestedShape,
        opacity,
      } = item;

      ctx.save();
      ctx.translate(cx, cy);
      if (rot) ctx.rotate(rot);
      if (opacity != null && opacity < 1) ctx.globalAlpha = opacity;

      let baseRgb;
      let edgeRgb;
      let innerMarrowRgb = null;

      if (mode === 'ct') {
        baseRgb = huToCtWindowRgb(hu, windowId);
        if (pulseType === 'artery' || pulseType === 'heart') {
          baseRgb = shadeRgb(baseRgb, Math.round(arterialWave * 14));
        }
        edgeRgb = tissue === 'bone' ? [255, 255, 255] : shadeRgb(baseRgb, tissue === 'air' || tissue === 'lung' ? 28 : 20);
        if (tissue === 'bone') innerMarrowRgb = huToCtWindowRgb(180, windowId);
        if (tissue === 'air') innerMarrowRgb = huToCtWindowRgb(-1000, windowId);
      } else if (mode === 'mri') {
        const mStyle = tissueToMriStyle(tissue, mriSeq);
        baseRgb = mStyle.fill;
        edgeRgb = mStyle.edge;
        innerMarrowRgb = mStyle.innerFill;
      } else {
        baseRgb = parseColorToRgb(anatColor);
        if (pulseType === 'artery') {
          baseRgb = shadeRgb(baseRgb, Math.round(arterialWave * 22));
        } else if (pulseType === 'heart') {
          baseRgb = shadeRgb(baseRgb, Math.round(arterialWave * 14));
        }
        edgeRgb =
          tissue === 'artery'
            ? [254, 180, 180]
            : tissue === 'vein'
              ? [147, 197, 253]
              : tissue === 'bone'
                ? [255, 250, 236]
                : shadeRgb(baseRgb, 34);
        if (tissue === 'bone') innerMarrowRgb = [166, 98, 86];
        if (tissue === 'air') innerMarrowRgb = [14, 22, 36];
      }

      const maxR = Math.max(rx, ry, 2);

      if (type === 'ring') {
        if (!hasInnerNestedShape && innerMarrowRgb && innerRx > 1.5 && innerRy > 1.5) {
          ctx.beginPath();
          ctx.ellipse(0, 0, innerRx + 0.5, innerRy + 0.5, 0, 0, Math.PI * 2);
          const innerGrad = ctx.createRadialGradient(-innerRx * 0.2, -innerRy * 0.2, 0.5, 0, 0, Math.max(innerRx, innerRy));
          innerGrad.addColorStop(0, rgbStr(shadeRgb(innerMarrowRgb, 14)));
          innerGrad.addColorStop(1, rgbStr(shadeRgb(innerMarrowRgb, -16)));
          ctx.fillStyle = innerGrad;
          ctx.fill();
        }

        ctx.beginPath();
        ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
        if (innerRx > 0.8 && innerRy > 0.8) {
          ctx.moveTo(innerRx, 0);
          ctx.ellipse(0, 0, innerRx, innerRy, 0, 0, Math.PI * 2, true);
        }

        const ringGrad = ctx.createRadialGradient(-rx * 0.22, -ry * 0.22, innerRx * 0.5, 0, 0, maxR * 1.05);
        ringGrad.addColorStop(0, rgbStr(shadeRgb(baseRgb, mode === 'anatomical' ? 24 : 12)));
        ringGrad.addColorStop(0.65, rgbStr(baseRgb));
        ringGrad.addColorStop(1, rgbStr(shadeRgb(baseRgb, mode === 'anatomical' ? -24 : -12)));
        ctx.fillStyle = ringGrad;
        ctx.fill('evenodd');

        ctx.beginPath();
        ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
        ctx.strokeStyle = rgbStr(edgeRgb, mode === 'ct' && tissue === 'bone' ? 0.9 : 0.55);
        ctx.lineWidth = mode === 'ct' && tissue === 'bone' ? 1.25 : 0.95;
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);

        const grad = ctx.createRadialGradient(-rx * 0.28, -ry * 0.28, maxR * 0.08, 0, 0, maxR * 1.06);
        if (mode === 'anatomical') {
          grad.addColorStop(0, rgbStr(shadeRgb(baseRgb, 36)));
          grad.addColorStop(0.55, rgbStr(baseRgb));
          grad.addColorStop(1, rgbStr(shadeRgb(baseRgb, -34)));
        } else if (mode === 'ct') {
          grad.addColorStop(0, rgbStr(shadeRgb(baseRgb, 12)));
          grad.addColorStop(0.7, rgbStr(baseRgb));
          grad.addColorStop(1, rgbStr(shadeRgb(baseRgb, -14)));
        } else {
          grad.addColorStop(0, rgbStr(shadeRgb(baseRgb, 16)));
          grad.addColorStop(0.65, rgbStr(baseRgb));
          grad.addColorStop(1, rgbStr(shadeRgb(baseRgb, -16)));
        }

        ctx.fillStyle = grad;
        ctx.fill();

        ctx.save();
        ctx.clip();

        if (structureId === 'trachea' || tissue === 'air') {
          ctx.fillStyle = mode === 'anatomical' ? 'rgba(9, 16, 29, 0.88)' : 'rgba(4, 6, 10, 0.92)';
          ctx.beginPath();
          ctx.ellipse(0, 0, rx * 0.72, ry * 0.72, 0, 0, Math.PI * 2);
          ctx.fill();
        } else if (tissue === 'lung' || pulseType === 'lung') {
          ctx.strokeStyle =
            mode === 'ct'
              ? windowId === 'lung'
                ? 'rgba(215, 228, 244, 0.44)'
                : 'rgba(130, 148, 168, 0.24)'
              : mode === 'mri'
                ? 'rgba(100, 118, 142, 0.16)'
                : 'rgba(225, 168, 178, 0.26)';
          ctx.lineWidth = windowId === 'lung' && mode === 'ct' ? 1.15 : 0.9;
          const bScale = 1 + (breathWave - 0.5) * 0.06;
          for (let b = -1; b <= 1; b++) {
            ctx.beginPath();
            ctx.moveTo(0, b * ry * 0.22);
            ctx.quadraticCurveTo(rx * 0.35 * bScale, b * ry * 0.4, rx * 0.68 * bScale, (b * 0.55 - 0.12) * ry);
            ctx.stroke();
            ctx.beginPath();
            ctx.moveTo(0, b * ry * 0.22);
            ctx.quadraticCurveTo(-rx * 0.35 * bScale, b * ry * 0.36, -rx * 0.62 * bScale, (b * 0.5 + 0.14) * ry);
            ctx.stroke();
          }
        } else if (pulseType === 'heart' || tissue === 'heart') {
          const lumenShrink = 1 - arterialWave * 0.22;
          ctx.fillStyle =
            mode === 'ct'
              ? `rgba(228, 238, 248, ${0.42 + arterialWave * 0.22})`
              : mode === 'mri'
                ? 'rgba(18, 26, 38, 0.72)'
                : `rgba(110, 14, 26, ${0.48 + arterialWave * 0.16})`;
          ctx.beginPath();
          ctx.ellipse(rx * 0.2, ry * 0.08, rx * 0.34 * lumenShrink, ry * 0.32 * lumenShrink, -0.3, 0, Math.PI * 2);
          ctx.fill();
          ctx.beginPath();
          ctx.ellipse(-rx * 0.24, -ry * 0.12, rx * 0.26 * lumenShrink, ry * 0.22 * lumenShrink, 0.25, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = mode === 'anatomical' ? 'rgba(255, 185, 195, 0.28)' : 'rgba(160, 175, 194, 0.28)';
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(-rx * 0.06, -ry * 0.45);
          ctx.quadraticCurveTo(rx * 0.02, 0, -rx * 0.08, ry * 0.48);
          ctx.stroke();
        } else if (tissue === 'artery' || pulseType === 'artery') {
          ctx.fillStyle =
            mode === 'ct'
              ? `rgba(255, 255, 255, ${0.32 + arterialWave * 0.25})`
              : mode === 'mri'
                ? 'rgba(10, 14, 22, 0.45)'
                : `rgba(255, 220, 220, ${0.35 + arterialWave * 0.28})`;
          ctx.beginPath();
          ctx.ellipse(-rx * 0.24, -ry * 0.24, Math.max(1, rx * 0.34), Math.max(1, ry * 0.34), 0, 0, Math.PI * 2);
          ctx.fill();
        } else if (tissue === 'brain') {
          ctx.strokeStyle =
            mode === 'mri'
              ? mriSeq === 'T2'
                ? 'rgba(232, 244, 255, 0.45)'
                : 'rgba(42, 54, 72, 0.42)'
              : mode === 'ct'
                ? windowId === 'brain'
                  ? 'rgba(24, 30, 40, 0.52)'
                  : 'rgba(54, 62, 74, 0.38)'
                : 'rgba(122, 78, 72, 0.26)';
          ctx.lineWidth = 1;
          for (let g = -2; g <= 2; g++) {
            ctx.beginPath();
            ctx.arc(g * rx * 0.22, -ry * 0.15 + Math.abs(g) * 4, rx * 0.26, 0.2, Math.PI - 0.2);
            ctx.stroke();
          }
        } else if (tissue === 'bone' && rx > 5 && ry > 5) {
          ctx.fillStyle =
            mode === 'ct'
              ? rgbStr(huToCtWindowRgb(180, windowId), 0.78)
              : mode === 'mri'
                ? rgbStr(innerMarrowRgb || [164, 178, 198], 0.88)
                : 'rgba(176, 108, 92, 0.58)';
          ctx.beginPath();
          ctx.ellipse(0, 0, rx * 0.55, ry * 0.55, 0, 0, Math.PI * 2);
          ctx.fill();
        } else if (tissue === 'nerve' && rx >= 2.5) {
          ctx.fillStyle = mode === 'anatomical' ? 'rgba(254, 249, 195, 0.55)' : 'rgba(220, 232, 248, 0.35)';
          ctx.beginPath();
          ctx.arc(-rx * 0.25, -ry * 0.15, Math.max(0.8, rx * 0.2), 0, Math.PI * 2);
          ctx.arc(rx * 0.25, ry * 0.18, Math.max(0.8, rx * 0.2), 0, Math.PI * 2);
          ctx.fill();
        }

        ctx.restore();

        ctx.beginPath();
        ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
        ctx.strokeStyle = rgbStr(edgeRgb, tissue === 'artery' ? 0.82 : 0.48);
        ctx.lineWidth = tissue === 'artery' ? 1.35 : 0.9;
        ctx.stroke();

        if (pulseType === 'artery' && arterialWave > 0.22) {
          ctx.beginPath();
          ctx.ellipse(0, 0, rx + 2.2 + arterialWave * 2.8, ry + 2.2 + arterialWave * 2.8, 0, 0, Math.PI * 2);
          ctx.strokeStyle =
            mode === 'anatomical'
              ? `rgba(248, 113, 113, ${arterialWave * 0.42})`
              : `rgba(186, 230, 253, ${arterialWave * 0.35})`;
          ctx.lineWidth = 1.1;
          ctx.stroke();
        }
      }

      // Selection / Hover Glowing Cyan Highlight
      if (isSelected || isHovered) {
        ctx.save();
        ctx.shadowColor = '#22d3ee';
        ctx.shadowBlur = isSelected ? 14 + pulseGlow * 6 : 10;
        ctx.strokeStyle = isSelected ? '#38bdf8' : '#67e8f9';
        ctx.lineWidth = isSelected ? 2.4 : 1.9;
        if (!isSelected && isHovered) {
          ctx.setLineDash([4, 2.5]);
        }
        ctx.beginPath();
        ctx.ellipse(0, 0, rx + 2.2, ry + 2.2, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);

        if (isSelected) {
          ctx.shadowBlur = 0;
          ctx.strokeStyle = `rgba(56, 189, 248, ${0.32 + pulseGlow * 0.35})`;
          ctx.lineWidth = 1.1;
          ctx.beginPath();
          ctx.ellipse(0, 0, rx + 5.5 + pulseGlow * 2.5, ry + 5.5 + pulseGlow * 2.5, 0, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.restore();
      }

      ctx.restore();
    }

    /**
     * Render clinical pathology visual overlays directly onto matching axial CT/MRI/Anatomical slices!
     * Radiological Convention: Patient RIGHT = Canvas LEFT (x < HALF); Patient LEFT = Canvas RIGHT (x > HALF).
     */
    function drawPathologySliceOverlay(slice, geom, mode, mriSeq, pId, isPreg, pulseGlow) {
      const sid = slice?.id;
      if (!sid) return;

      ctx.save();

      // 1. Epidural Hematoma on head_brain: biconvex lenticular mass on right temporal + midline shift!
      if (pId === 'epidural_hematoma' && sid === 'head_brain') {
        const hx = geom.toCanvasX(106); // Patient RIGHT temporal inner table
        const hy = geom.toCanvasY(156);
        const hrx = geom.toCanvasR(16);
        const hry = geom.toCanvasR(34);

        ctx.beginPath();
        ctx.ellipse(hx, hy, hrx, hry, -0.1, 0, Math.PI * 2);
        if (mode === 'ct') {
          // Acute epidural blood is hyperdense (+65 HU bright white-gray lens!)
          ctx.fillStyle = `rgba(235, 242, 250, ${0.86 + pulseGlow * 0.1})`;
        } else if (mode === 'mri') {
          ctx.fillStyle = mriSeq === 'FLAIR' ? 'rgba(248, 252, 255, 0.92)' : 'rgba(220, 232, 248, 0.84)';
        } else {
          ctx.fillStyle = `rgba(220, 38, 38, ${0.8 + pulseGlow * 0.15})`;
        }
        ctx.fill();
        ctx.strokeStyle = '#f87171';
        ctx.lineWidth = 1.8;
        ctx.stroke();

        // Midline shift dashed arrow pushing cerebral falx toward patient LEFT (screen right)
        ctx.strokeStyle = '#fb923c';
        ctx.lineWidth = 1.5;
        ctx.setLineDash([3, 2]);
        ctx.beginPath();
        ctx.moveTo(HALF, hy - 44);
        ctx.quadraticCurveTo(HALF + 14, hy, HALF, hy + 44);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // 2. Tension Pneumothorax on mid_thorax_t6 or upper_thorax_t3
      if (pId === 'tension_pneumothorax' && (sid === 'mid_thorax_t6' || sid === 'upper_thorax_t3')) {
        // Jet-black pressurized pleural air space on patient RIGHT (screen LEFT: x ≈ 108)
        const ax = geom.toCanvasX(104);
        const ay = geom.toCanvasY(162);
        const arx = geom.toCanvasR(38);
        const ary = geom.toCanvasR(46);

        ctx.beginPath();
        ctx.ellipse(ax, ay, arx, ary, 0, 0, Math.PI * 2);
        ctx.fillStyle = mode === 'anatomical' ? 'rgba(8, 22, 44, 0.88)' : 'rgba(3, 5, 9, 0.94)';
        ctx.fill();
        ctx.strokeStyle = `rgba(239, 68, 68, ${0.65 + pulseGlow * 0.35})`;
        ctx.lineWidth = 1.9;
        ctx.setLineDash([4, 3]);
        ctx.stroke();
        ctx.setLineDash([]);

        // Collapsed right lung remnant squashed medially
        ctx.beginPath();
        ctx.ellipse(geom.toCanvasX(132), ay, geom.toCanvasR(12), geom.toCanvasR(19), 0, 0, Math.PI * 2);
        ctx.fillStyle = mode === 'anatomical' ? 'rgba(153, 27, 27, 0.86)' : 'rgba(128, 138, 152, 0.84)';
        ctx.fill();

        // Mediastinal shift arrows pushing toward patient LEFT (screen right)
        ctx.strokeStyle = '#ef4444';
        ctx.fillStyle = '#ef4444';
        ctx.lineWidth = 1.6;
        for (const dy of [-18, 0, 18]) {
          const sx = ax + 8;
          const ex = HALF + 14;
          ctx.beginPath();
          ctx.moveTo(sx, ay + dy);
          ctx.lineTo(ex, ay + dy);
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(ex + 5, ay + dy);
          ctx.lineTo(ex - 2, ay + dy - 3.5);
          ctx.lineTo(ex - 2, ay + dy + 3.5);
          ctx.closePath();
          ctx.fill();
        }
      }

      // 3. STEMI (LAD occlusion) on mid_thorax_t6
      if (pId === 'stemi_lad' && sid === 'mid_thorax_t6') {
        const cx = geom.toCanvasX(176);
        const cy = geom.toCanvasY(134);
        ctx.beginPath();
        ctx.arc(cx, cy, geom.toCanvasR(14) + pulseGlow * 2.5, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(249, 115, 22, ${0.35 + pulseGlow * 0.28})`;
        ctx.fill();
        ctx.strokeStyle = '#fb923c';
        ctx.lineWidth = 2;
        ctx.stroke();
      }

      // 4. Splenic Rupture & Hemoperitoneum on upper_abdomen_t11
      if (pId === 'splenic_rupture' && sid === 'upper_abdomen_t11') {
        // Free fluid/blood crescent around spleen (patient LEFT = screen RIGHT: x ≈ 224, y ≈ 178)
        const sx = geom.toCanvasX(224);
        const sy = geom.toCanvasY(182);
        ctx.beginPath();
        ctx.ellipse(sx, sy, geom.toCanvasR(34), geom.toCanvasR(28), 0.3, 0, Math.PI * 2);
        ctx.fillStyle =
          mode === 'ct'
            ? `rgba(195, 206, 220, ${0.46 + pulseGlow * 0.16})`
            : mode === 'mri'
              ? `rgba(235, 245, 255, ${0.52 + pulseGlow * 0.18})`
              : `rgba(220, 38, 38, ${0.48 + pulseGlow * 0.2})`;
        ctx.fill();
        ctx.strokeStyle = '#f43f5e';
        ctx.lineWidth = 1.8;
        ctx.stroke();

        // Splenic laceration jagged crack
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(sx - 10, sy - 10);
        ctx.lineTo(sx + 2, sy);
        ctx.lineTo(sx - 5, sy + 9);
        ctx.stroke();
      }

      // 5. Femur Fracture & Compartment Hematoma on mid_thigh
      if (pId === 'femur_fracture' && sid === 'mid_thigh') {
        const fx = geom.toCanvasX(218); // Left thigh (screen right)
        const fy = geom.toCanvasY(160);
        ctx.beginPath();
        ctx.ellipse(fx, fy, geom.toCanvasR(30), geom.toCanvasR(30), 0, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(220, 38, 38, ${0.32 + pulseGlow * 0.18})`;
        ctx.fill();
        ctx.strokeStyle = '#ef4444';
        ctx.lineWidth = 1.8;
        ctx.stroke();

        // Fracture crack line across femur bone
        ctx.strokeStyle = '#fef08a';
        ctx.lineWidth = 2.1;
        ctx.beginPath();
        ctx.moveTo(fx - 12, fy - 9);
        ctx.lineTo(fx, fy + 2);
        ctx.lineTo(fx + 13, fy + 8);
        ctx.stroke();
      }

      // 6. Airway Obstruction on neck_c5
      if (pId === 'airway_obstruction' && sid === 'neck_c5') {
        const tx = geom.toCanvasX(160);
        const ty = geom.toCanvasY(128);
        ctx.beginPath();
        ctx.arc(tx, ty, geom.toCanvasR(9.5), 0, Math.PI * 2);
        ctx.fillStyle = `rgba(168, 85, 247, ${0.8 + pulseGlow * 0.16})`;
        ctx.fill();
        ctx.strokeStyle = '#f0abfc';
        ctx.lineWidth = 1.8;
        ctx.stroke();
      }

      // 7. Aortocaval Compression / Pregnancy >20w on mid_abdomen_l2 or pelvis_bladder
      if ((pId === 'aortocaval_compression' || isPreg) && (sid === 'mid_abdomen_l2' || sid === 'pelvis_bladder')) {
        // Enlarged Gravid Uterus anteriorly pressing back onto IVC (x ≈ 148, y ≈ 178)
        const ux = geom.toCanvasX(160);
        const uy = geom.toCanvasY(126);
        ctx.beginPath();
        ctx.ellipse(ux, uy, geom.toCanvasR(54), geom.toCanvasR(38), 0, 0, Math.PI * 2);
        ctx.fillStyle =
          mode === 'anatomical'
            ? `rgba(236, 72, 153, ${0.34 + pulseGlow * 0.12})`
            : `rgba(186, 200, 218, ${0.32 + pulseGlow * 0.12})`;
        ctx.fill();
        ctx.strokeStyle = '#ec4899';
        ctx.lineWidth = 1.8;
        ctx.stroke();

        if (pId === 'aortocaval_compression') {
          // Highlight IVC compression pinch zone + cyan LUD arrow toward patient LEFT (screen right!)
          const ivcX = geom.toCanvasX(148);
          const ivcY = geom.toCanvasY(176);
          ctx.beginPath();
          ctx.arc(ivcX, ivcY, geom.toCanvasR(12) + pulseGlow * 2, 0, Math.PI * 2);
          ctx.strokeStyle = '#f43f5e';
          ctx.lineWidth = 2;
          ctx.stroke();

          // Cyan LUD rescue arrow pointing screen RIGHT (patient left)
          ctx.strokeStyle = '#22d3ee';
          ctx.fillStyle = '#22d3ee';
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.moveTo(ux - 14, uy);
          ctx.lineTo(ux + 28, uy);
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(ux + 34, uy);
          ctx.lineTo(ux + 25, uy - 4.5);
          ctx.lineTo(ux + 25, uy + 4.5);
          ctx.closePath();
          ctx.fill();
        }
      }

      ctx.restore();
    }

    function drawCanvasCalloutLabel(item, mode) {
      if (!item) return;
      const shortHu = getCompactHu(item.huLabel);
      const text = mode === 'ct' && shortHu ? `${item.labelHe} • ${shortHu}` : item.labelHe;
      ctx.save();
      ctx.font = '700 10.5px "Segoe UI", "Heebo", Arial, sans-serif';
      const padX = 7;
      const boxH = 20;
      const textW = ctx.measureText(text).width;
      const boxW = Math.min(200, textW + padX * 2);

      let bx = item.cx - boxW * 0.5;
      let by = item.cy - item.ry - boxH - 10;
      if (by < 28) by = item.cy + item.ry + 10;
      if (by + boxH > CH - 28) by = Math.max(28, CH - 28 - boxH);
      bx = Math.max(22, Math.min(CW - 22 - boxW, bx));

      const anchorY = by < item.cy ? by + boxH : by;
      const anchorX = Math.max(bx + 8, Math.min(bx + boxW - 8, item.cx));
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.85)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(item.cx, item.cy);
      ctx.lineTo(anchorX, anchorY);
      ctx.stroke();

      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.arc(item.cx, item.cy, 2.6, 0, Math.PI * 2);
      ctx.fill();

      traceRoundedRect(ctx, bx, by, boxW, boxH, 6);
      ctx.fillStyle = 'rgba(7, 14, 28, 0.92)';
      ctx.fill();
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 1.15;
      ctx.stroke();

      ctx.fillStyle = '#e0f2fe';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, bx + boxW * 0.5, by + boxH * 0.5 + 0.5, boxW - 10);
      ctx.restore();
    }

    function drawRadiologicalHud(slice, geom, heightPct, mode, windowId, mriSeq, genderNow, arterialWave, activeHuText, isQuiz) {
      ctx.save();

      if (mode === 'ct' || mode === 'mri') {
        if (noiseCanvasRef.current) {
          ctx.save();
          ctx.globalAlpha = mode === 'ct' ? 0.055 : 0.038;
          ctx.drawImage(noiseCanvasRef.current, 0, 0, CW, CH);
          ctx.restore();
        }

        const vig = ctx.createRadialGradient(HALF, HALF, 92, HALF, HALF, 168);
        vig.addColorStop(0, 'rgba(0,0,0,0)');
        vig.addColorStop(0.74, mode === 'ct' ? 'rgba(0,0,0,0.22)' : 'rgba(2,6,16,0.28)');
        vig.addColorStop(1, mode === 'ct' ? 'rgba(0,0,0,0.72)' : 'rgba(2,5,14,0.76)');
        ctx.fillStyle = vig;
        ctx.fillRect(0, 0, CW, CH);

        ctx.strokeStyle = mode === 'ct' ? 'rgba(148, 163, 184, 0.16)' : 'rgba(56, 189, 248, 0.14)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(HALF, HALF, 144, 0, Math.PI * 2);
        ctx.stroke();
      }

      const markerColor = mode === 'anatomical' ? '#7dd3fc' : '#cbd5e1';
      const subColor = mode === 'anatomical' ? 'rgba(148, 163, 184, 0.85)' : 'rgba(148, 163, 184, 0.72)';

      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.font = '800 11px "Segoe UI", Arial, sans-serif';
      ctx.fillStyle = markerColor;
      ctx.fillText('A', HALF, 5);
      ctx.font = '600 8.5px "Segoe UI", "Heebo", Arial, sans-serif';
      ctx.fillStyle = subColor;
      ctx.fillText('(קדמי)', HALF, 17);

      ctx.textBaseline = 'bottom';
      ctx.font = '800 11px "Segoe UI", Arial, sans-serif';
      ctx.fillStyle = markerColor;
      ctx.fillText('P', HALF, CH - 15);
      ctx.font = '600 8.5px "Segoe UI", "Heebo", Arial, sans-serif';
      ctx.fillStyle = subColor;
      ctx.fillText('(אחורי)', HALF, CH - 4);

      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.font = '800 11px "Segoe UI", Arial, sans-serif';
      ctx.fillStyle = markerColor;
      ctx.fillText('R', 7, HALF - 6);
      ctx.font = '600 7.8px "Segoe UI", "Heebo", Arial, sans-serif';
      ctx.fillStyle = subColor;
      ctx.fillText('ימין', 5, HALF + 6);
      ctx.fillText('המטופל', 5, HALF + 15);

      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      ctx.font = '800 11px "Segoe UI", Arial, sans-serif';
      ctx.fillStyle = markerColor;
      ctx.fillText('L', CW - 7, HALF - 6);
      ctx.font = '600 7.8px "Segoe UI", "Heebo", Arial, sans-serif';
      ctx.fillStyle = subColor;
      ctx.fillText('שמאל', CW - 5, HALF + 6);
      ctx.fillText('המטופל', CW - 5, HALF + 15);

      // Top-Right Corner: Slice Code & Height
      const codeText = `${getSliceCode(slice)} / ${heightPct}%`;
      ctx.font = '700 9.5px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
      const codeW = ctx.measureText(codeText).width + 12;
      ctx.fillStyle = 'rgba(7, 13, 26, 0.78)';
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.42)';
      ctx.lineWidth = 1;
      traceRoundedRect(ctx, CW - codeW - 7, 7, codeW, 18, 5);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#7dd3fc';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(codeText, CW - codeW * 0.5 - 7, 16.5);

      // Top-Left Corner: Modality + Window/Sequence Badge
      const winPreset = CT_WINDOW_PRESETS.find((w) => w.id === windowId) || CT_WINDOW_PRESETS[0];
      const compactActiveHu = !isQuiz ? getCompactHu(activeHuText) : '';
      const modeBadgeText =
        mode === 'ct'
          ? compactActiveHu
            ? `CT • ${compactActiveHu}`
            : `CT • ${winPreset.tag}`
          : mode === 'mri'
            ? `MRI • ${mriSeq}`
            : 'ATLAS • 3D';
      ctx.font = '700 9.2px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
      const badgeW = ctx.measureText(modeBadgeText).width + 20;
      ctx.fillStyle = 'rgba(7, 13, 26, 0.78)';
      ctx.strokeStyle =
        mode === 'ct'
          ? 'rgba(226, 232, 240, 0.34)'
          : mode === 'mri'
            ? 'rgba(129, 140, 248, 0.45)'
            : 'rgba(16, 185, 129, 0.42)';
      traceRoundedRect(ctx, 7, 7, badgeW, 18, 5);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle =
        mode === 'ct'
          ? `rgba(248, 250, 252, ${0.45 + arterialWave * 0.55})`
          : `rgba(56, 189, 248, ${0.45 + arterialWave * 0.55})`;
      ctx.beginPath();
      ctx.arc(15, 16, 2.6 + arterialWave * 0.8, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = mode === 'ct' ? '#f1f5f9' : '#bae6fd';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(modeBadgeText, 22, 16.5);

      // CALIBRATED 5cm Radiological Scale Ruler using actual geom.rx & geom.scale!
      const halfWidthCm = SLICE_HALF_WIDTH_CM[slice?.id] || (geom.isDual ? 6.8 : 16.2);
      const pxPerCm = (geom.rx / Math.max(2.5, halfWidthCm)) * (geom.scale > 0 ? 1 : 1);
      const calibratedRulerW = Math.max(24, Math.min(92, Math.round(5 * pxPerCm)));
      const rulerX = 11;
      const rulerY = CH - 12;
      ctx.strokeStyle = 'rgba(203, 213, 225, 0.72)';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(rulerX, rulerY);
      ctx.lineTo(rulerX + calibratedRulerW, rulerY);
      for (let t = 0; t <= 5; t++) {
        const tx = rulerX + (calibratedRulerW / 5) * t;
        const th = t === 0 || t === 5 ? 5 : 2.8;
        ctx.moveTo(tx, rulerY - th);
        ctx.lineTo(tx, rulerY + 1);
      }
      ctx.stroke();
      ctx.font = '600 8.5px "Segoe UI", "Heebo", Arial, sans-serif';
      ctx.fillStyle = 'rgba(203, 213, 225, 0.82)';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'bottom';
      ctx.fillText('5 ס"מ', rulerX, rulerY - 6);

      // Bottom-Right: Plane & Gender Tag
      ctx.font = '600 8.5px "Segoe UI", "Heebo", Arial, sans-serif';
      ctx.fillStyle = 'rgba(148, 163, 184, 0.78)';
      ctx.textAlign = 'right';
      ctx.textBaseline = 'bottom';
      ctx.fillText(`AXIAL • ${genderNow === 'female' ? 'נקבה' : 'זכר'}`, CW - 10, CH - 7);

      ctx.restore();
    }

    const renderFrame = (ts) => {
      rafId = requestAnimationFrame(renderFrame);
      if (!lastTs) lastTs = ts;
      const dt = Math.min(0.05, (ts - lastTs) / 1000);
      lastTs = ts;
      clock += dt;

      const {
        activeSlice: slice,
        cachedSliceShapes: cached,
        clampedHeightPct: hPct,
        gender: g,
        pregnant: isPreg,
        pathologyId: pId,
        quizMode: isQuiz,
        hr: curHr,
        rr: curRr,
        imagingMode: mode,
        ctWindow: windowId,
        mriSequence: mriSeq,
        selectedStructureId: selId,
        hoveredStructureId: hovId,
      } = stateRef.current;

      const targetBlend = g === 'female' ? 1 : 0;
      femaleBlendRef.current += (targetBlend - femaleBlendRef.current) * Math.min(1, dt * 8);
      const femBlend = femaleBlendRef.current;

      cardiacPhase += Math.max(0.45, (Number(curHr) || 76) / 60) * dt;
      respPhase += Math.max(0.12, (Number(curRr) || 15) / 60) * dt;
      const arterialWave = computeArterialWave(cardiacPhase);
      const breathWave = 0.5 - 0.5 * Math.cos(respPhase * Math.PI * 2);
      const pulseGlow = 0.5 + 0.5 * Math.sin(clock * 5.2);

      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, CW, CH);

      if (mode === 'ct') {
        ctx.fillStyle = '#020408';
        ctx.fillRect(0, 0, CW, CH);
      } else if (mode === 'mri') {
        const bg = ctx.createRadialGradient(HALF, HALF, 16, HALF, HALF, 185);
        bg.addColorStop(0, '#09101e');
        bg.addColorStop(1, '#020409');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, CW, CH);
      } else {
        const bg = ctx.createRadialGradient(HALF, HALF, 18, HALF, HALF, 190);
        bg.addColorStop(0, '#101d35');
        bg.addColorStop(0.7, '#091122');
        bg.addColorStop(1, '#050914');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, CW, CH);

        ctx.strokeStyle = 'rgba(56, 189, 248, 0.055)';
        ctx.lineWidth = 0.8;
        for (let p = 32; p < CW; p += 32) {
          ctx.beginPath();
          ctx.moveTo(p, 0);
          ctx.lineTo(p, CH);
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(0, p);
          ctx.lineTo(CW, p);
          ctx.stroke();
        }
      }

      ctx.strokeStyle =
        mode === 'anatomical' ? 'rgba(56, 189, 248, 0.09)' : 'rgba(148, 163, 184, 0.08)';
      ctx.lineWidth = 0.8;
      ctx.setLineDash([3, 4]);
      ctx.beginPath();
      ctx.moveTo(HALF, 26);
      ctx.lineTo(HALF, CH - 26);
      ctx.moveTo(26, HALF);
      ctx.lineTo(CW - 26, HALF);
      ctx.stroke();
      ctx.setLineDash([]);

      if (!slice) {
        ctx.restore();
        return;
      }

      const geom = buildSliceGeometryTransform(slice, cached, femBlend);
      const hasLungs = cached.some((sh) => sh.pulseType === 'lung');
      const chestBreathScale = hasLungs ? 1 + (breathWave - 0.5) * 0.022 : 1;

      if (geom.isDual) {
        drawBodyContourEllipse(HALF - geom.limbOffset, HALF, geom.rx, geom.ry, mode, windowId, mriSeq, femBlend, true);
        drawBodyContourEllipse(HALF + geom.limbOffset, HALF, geom.rx, geom.ry, mode, windowId, mriSeq, femBlend, true);
      } else {
        drawBodyContourEllipse(HALF, HALF, geom.rx * chestBreathScale, geom.ry * chestBreathScale, mode, windowId, mriSeq, femBlend, false);
      }

      // Fast numeric transform over pre-cached shape descriptors (zero regexes per frame!)
      const prepared = cached.map((sh) => {
        const shiftX = sh.femaleShiftX * femBlend;
        const shiftY = sh.femaleShiftY * femBlend;
        const fScaleX = 1 + (sh.femaleScaleX - 1) * femBlend;
        const fScaleY = 1 + (sh.femaleScaleY - 1) * femBlend;

        const cx = geom.toCanvasX(sh.baseX + shiftX);
        const cy = geom.toCanvasY(sh.baseY + shiftY);
        let rx = geom.toCanvasR(sh.baseRx * fScaleX);
        let ry = geom.toCanvasR(sh.baseRy * fScaleY);

        if (sh.pulseType === 'heart') {
          const heartScale = 1 - arterialWave * 0.088;
          rx *= heartScale;
          ry *= heartScale;
        } else if (sh.pulseType === 'artery') {
          const arteryScale = 1 + arterialWave * 0.145;
          rx *= arteryScale;
          ry *= arteryScale;
        } else if (sh.pulseType === 'lung') {
          rx *= 1 + (breathWave - 0.5) * 0.075;
          ry *= 1 + (breathWave - 0.5) * 0.095;
        }

        let innerRx = 0;
        let innerRy = 0;
        if (sh.type === 'ring') {
          if (sh.innerRxRaw != null || sh.innerRyRaw != null) {
            innerRx = geom.toCanvasR((sh.innerRxRaw ?? 0) * fScaleX);
            innerRy = geom.toCanvasR((sh.innerRyRaw ?? 0) * fScaleY);
          } else if (sh.explicitThick != null) {
            const tPx = sh.explicitThick <= 1.2 && geom.scale > 20 ? sh.explicitThick * geom.scale : sh.explicitThick * Math.min(geom.scale, 1.4);
            innerRx = Math.max(1.2, rx - tPx);
            innerRy = Math.max(1.2, ry - tPx);
          } else {
            const minDim = Math.min(rx, ry);
            let wallPx;
            if (sh.structureId === 'skin_envelope') wallPx = Math.max(5.5, Math.min(9.5, minDim * 0.1)) + femBlend * 1.4;
            else if (sh.structureId === 'skull') wallPx = Math.max(6.5, Math.min(9.2, minDim * 0.115));
            else if (sh.structureId === 'ribcage') wallPx = Math.max(4.5, Math.min(6.4, minDim * 0.085));
            else if (sh.structureId === 'diaphragm') wallPx = Math.max(3.4, Math.min(5.0, minDim * 0.07));
            else wallPx = Math.max(4.0, Math.min(8.5, minDim * 0.13));
            innerRx = Math.max(1.5, rx - wallPx);
            innerRy = Math.max(1.5, ry - wallPx);
          }
        }

        return {
          ...sh,
          cx,
          cy,
          rx,
          ry,
          innerRx,
          innerRy,
          hasInnerNestedShape: false,
        };
      });

      for (let i = 0; i < prepared.length; i++) {
        const ring = prepared[i];
        if (ring.type !== 'ring' || ring.innerRx < 3) continue;
        for (let j = 0; j < prepared.length; j++) {
          if (i === j) continue;
          const other = prepared[j];
          const dx = other.cx - ring.cx;
          const dy = other.cy - ring.cy;
          const normDist =
            (dx * dx) / Math.max(1, ring.innerRx * ring.innerRx) +
            (dy * dy) / Math.max(1, ring.innerRy * ring.innerRy);
          if (normDist < 0.72) {
            ring.hasInnerNestedShape = true;
            break;
          }
        }
      }

      renderedShapesRef.current = prepared;

      let selectedItemForCallout = null;
      let activeHuReadout = null;

      for (let i = 0; i < prepared.length; i++) {
        const item = prepared[i];
        const isSel = Boolean(selId && item.structureId === selId);
        const isHov = Boolean(hovId && item.structureId === hovId);
        drawSingleShape(item, mode, windowId, mriSeq, arterialWave, breathWave, isSel, isHov, pulseGlow);
        if (isSel) {
          selectedItemForCallout = item;
          activeHuReadout = item.huLabel;
        }
        if (isHov) {
          activeHuReadout = item.huLabel;
        }
      }

      // Render pathology/pregnancy overlay directly on matching slice!
      if ((pId && pId !== 'normal') || (g === 'female' && isPreg)) {
        drawPathologySliceOverlay(slice, geom, mode, mriSeq, pId, g === 'female' && isPreg, pulseGlow);
      }

      // Suppress structure name callout in Quiz Mode so answer isn't spoiled!
      if (!isQuiz) {
        const calloutTarget =
          selectedItemForCallout ||
          (hovId ? prepared.find((p) => p.structureId === hovId) : null);
        if (calloutTarget) {
          drawCanvasCalloutLabel(calloutTarget, mode);
        }
      }

      drawRadiologicalHud(slice, geom, hPct, mode, windowId, mriSeq, g, arterialWave, activeHuReadout, isQuiz);
      ctx.restore();
    };

    rafId = requestAnimationFrame(renderFrame);
    return () => cancelAnimationFrame(rafId);
  }, []);

  /* ==========================================================================
     REVERSE DRAW-ORDER INTERACTIVE POINTER PICKING (THROTTLED HOVER)
     ========================================================================== */

  const pickShapeAtPointer = (event) => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;

    const px = ((event.clientX - rect.left) / rect.width) * CW;
    const py = ((event.clientY - rect.top) / rect.height) * CH;
    const items = renderedShapesRef.current;

    for (let i = items.length - 1; i >= 0; i--) {
      const item = items[i];
      const dx = px - item.cx;
      const dy = py - item.cy;
      const cosR = Math.cos(-item.rot);
      const sinR = Math.sin(-item.rot);
      const lx = dx * cosR - dy * sinR;
      const ly = dx * sinR + dy * cosR;

      const pad = Math.min(item.rx, item.ry) < 9 ? 4.5 : 2.5;
      const outRx = item.rx + pad;
      const outRy = item.ry + pad;
      const outEq = (lx * lx) / (outRx * outRx) + (ly * ly) / (outRy * outRy);

      if (outEq <= 1) {
        if (item.type === 'ring' && item.hasInnerNestedShape && item.innerRx > 5 && item.innerRy > 5) {
          const inRx = Math.max(1, item.innerRx - 3.5);
          const inRy = Math.max(1, item.innerRy - 3.5);
          const inEq = (lx * lx) / (inRx * inRx) + (ly * ly) / (inRy * inRy);
          if (inEq < 1) continue;
        }
        return { item, px, py };
      }
    }
    return null;
  };

  const handlePointerMove = (e) => {
    const now = performance.now();
    if (now - lastHoverTsRef.current < HOVER_THROTTLE_MS) return;
    lastHoverTsRef.current = now;

    const hit = pickShapeAtPointer(e);
    if (hit) {
      const { item, px, py } = hit;
      if (hoveredStructureId !== item.structureId) {
        onHoverStructure?.(item.structureId);
      }
      setTooltip({
        xPct: (px / CW) * 100,
        yPct: (py / CH) * 100,
        structureId: item.structureId,
        labelHe: item.labelHe,
        nameEn: item.nameEn,
        huLabel: item.huLabel,
        color: item.anatColor,
      });
    } else {
      if (hoveredStructureId !== null) {
        onHoverStructure?.(null);
      }
      if (tooltip) setTooltip(null);
    }
  };

  const handlePointerLeave = () => {
    setTooltip(null);
    onHoverStructure?.(null);
  };

  const handleCanvasClick = (e) => {
    const hit = pickShapeAtPointer(e);
    if (hit?.item?.structureId) {
      onSelectStructure?.(hit.item.structureId);
    }
  };

  const activeSliceCode = getSliceCode(activeSlice);
  const activeSlicePct = activeSlice ? getSliceHeightPct(activeSlice) : clampedHeightPct;
  const activeWindowMeta = CT_WINDOW_PRESETS.find((w) => w.id === ctWindow) || CT_WINDOW_PRESETS[0];
  const activeMriMeta = MRI_SEQUENCES.find((s) => s.id === mriSequence) || MRI_SEQUENCES[0];
  const activePathologyMeta =
    pathologyId && pathologyId !== 'normal'
      ? PATHOLOGY_OVERLAYS?.find((p) => p.id === pathologyId)
      : null;
  const pathologyMatchesSlice = Boolean(
    activePathologyMeta &&
      activeSlice &&
      (activePathologyMeta.sliceId === activeSlice.id ||
        (pathologyId === 'tension_pneumothorax' && activeSlice.id === 'upper_thorax_t3') ||
        (pathologyId === 'aortocaval_compression' && activeSlice.id === 'pelvis_bladder'))
  );

  return (
    <div
      className="axial-viewer-card"
      dir="rtl"
      style={{
        background: 'linear-gradient(180deg, #10192d 0%, #0b1324 100%)',
        border: '1px solid rgba(148, 163, 184, 0.18)',
        borderRadius: 14,
        overflow: 'hidden',
        display: 'flex',
        flexDirection: 'column',
        boxShadow: '0 14px 36px rgba(0, 0, 0, 0.45)',
        color: '#f1f5f9',
      }}
    >
      {/* HEADER: TITLE + IMAGING MODES + WINDOW/SEQUENCE CONTROLS */}
      <div
        className="axial-header"
        style={{
          padding: '10px 12px',
          background: 'rgba(11, 19, 36, 0.92)',
          borderBottom: '1px solid rgba(148, 163, 184, 0.14)',
          display: 'flex',
          flexDirection: 'column',
          gap: 7,
        }}
      >
        <div
          className="axial-header-top"
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 8,
            flexWrap: 'wrap',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
            <div
              style={{
                width: 28,
                height: 28,
                borderRadius: 8,
                background: 'rgba(56, 189, 248, 0.15)',
                border: '1px solid rgba(56, 189, 248, 0.35)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#38bdf8',
                flexShrink: 0,
              }}
            >
              <Scan size={15} />
            </div>
            <div>
              <div style={{ fontSize: '0.84rem', fontWeight: 800, color: '#f8fafc', lineHeight: 1.2 }}>
                חתך אקסיאלי CT / MRI חי
              </div>
              <div style={{ fontSize: '0.68rem', color: '#94a3b8' }}>
                סריקה רוחבית מסונכרנת למודל ה-3D ולדופק
              </div>
            </div>
          </div>

          <div
            className="axial-vitals-mini"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 8,
              padding: '3px 8px',
              borderRadius: 99,
              background: 'rgba(15, 23, 42, 0.85)',
              border: '1px solid rgba(148, 163, 184, 0.18)',
              fontSize: '0.7rem',
              fontWeight: 700,
            }}
          >
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3, color: '#fb7185' }}>
              <Heart size={11} /> {Math.round(hr)}
            </span>
            <span style={{ color: '#475569' }}>|</span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3, color: '#38bdf8' }}>
              <Wind size={11} /> {Math.round(rr)}
            </span>
          </div>
        </div>

        {/* 3 CLINICAL IMAGING MODES */}
        <div
          className="axial-mode-tabs"
          role="tablist"
          aria-label="מצב הדמיה קלינית"
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(3, 1fr)',
            gap: 4,
            padding: 3,
            background: 'rgba(7, 13, 26, 0.88)',
            borderRadius: 9,
            border: '1px solid rgba(148, 163, 184, 0.14)',
          }}
        >
          {IMAGING_MODES.map((m) => {
            const Icon = m.icon;
            const active = imagingMode === m.id;
            return (
              <button
                key={m.id}
                type="button"
                role="tab"
                aria-selected={active}
                className={`axial-mode-btn ${active ? 'active' : ''}`}
                onClick={() => setImagingMode(m.id)}
                style={{
                  border: active ? '1px solid rgba(56, 189, 248, 0.55)' : '1px solid transparent',
                  background: active
                    ? 'linear-gradient(135deg, rgba(2, 132, 199, 0.42), rgba(14, 165, 233, 0.24))'
                    : 'transparent',
                  color: active ? '#e0f2fe' : '#94a3b8',
                  borderRadius: 7,
                  padding: '5px 6px',
                  fontSize: '0.72rem',
                  fontWeight: active ? 800 : 600,
                  fontFamily: 'inherit',
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 4,
                  transition: 'all 0.16s ease',
                  whiteSpace: 'nowrap',
                }}
              >
                <Icon size={12} />
                <span>{m.labelHe}</span>
              </button>
            );
          })}
        </div>

        {/* CT CLINICAL WINDOW PRESETS (Soft Tissue / Lung / Bone / Brain) */}
        {imagingMode === 'ct' && (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 4 }}>
            {CT_WINDOW_PRESETS.map((w) => {
              const active = ctWindow === w.id;
              return (
                <button
                  key={w.id}
                  type="button"
                  onClick={() => setCtWindow(w.id)}
                  title={`חלון CT: ${w.tag}`}
                  style={{
                    border: active ? '1px solid #38bdf8' : '1px solid rgba(148, 163, 184, 0.2)',
                    background: active ? 'rgba(56, 189, 248, 0.22)' : 'rgba(15, 23, 42, 0.72)',
                    color: active ? '#e0f2fe' : '#94a3b8',
                    borderRadius: 7,
                    padding: '4px 4px',
                    fontSize: '0.67rem',
                    fontWeight: active ? 800 : 600,
                    fontFamily: 'inherit',
                    cursor: 'pointer',
                  }}
                >
                  {w.labelHe}
                </button>
              );
            })}
          </div>
        )}

        {/* MRI SEQUENCE TOGGLE (T2 / T1 / FLAIR) */}
        {imagingMode === 'mri' && (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 4 }}>
            {MRI_SEQUENCES.map((seq) => {
              const active = mriSequence === seq.id;
              return (
                <button
                  key={seq.id}
                  type="button"
                  onClick={() => setMriSequence(seq.id)}
                  title={seq.desc}
                  style={{
                    border: active ? '1px solid #818cf8' : '1px solid rgba(148, 163, 184, 0.2)',
                    background: active ? 'rgba(99, 102, 241, 0.26)' : 'rgba(15, 23, 42, 0.72)',
                    color: active ? '#e0e7ff' : '#94a3b8',
                    borderRadius: 7,
                    padding: '4px 6px',
                    fontSize: '0.69rem',
                    fontWeight: active ? 800 : 600,
                    fontFamily: 'ui-monospace, SFMono-Regular, monospace',
                    cursor: 'pointer',
                  }}
                >
                  MRI {seq.labelHe}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* STACK TOGGLE (גו וראש vs גפיים) + SLICE HEIGHT SLIDER + CHIPS */}
      <div
        className="axial-level-controls"
        style={{
          padding: '8px 12px',
          background: 'rgba(13, 22, 40, 0.78)',
          borderBottom: '1px solid rgba(148, 163, 184, 0.12)',
          display: 'flex',
          flexDirection: 'column',
          gap: 7,
        }}
      >
        {/* Torso vs Limb Stack Toggle */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
          <span style={{ fontSize: '0.69rem', color: '#94a3b8', fontWeight: 700 }}>ערימת חתכים:</span>
          <div
            style={{
              display: 'inline-grid',
              gridTemplateColumns: '1fr 1fr',
              gap: 3,
              padding: 2,
              background: 'rgba(7, 13, 26, 0.85)',
              borderRadius: 8,
              border: '1px solid rgba(148, 163, 184, 0.18)',
            }}
          >
            <button
              type="button"
              onClick={() => handleSwitchStack('torso')}
              style={{
                border: 'none',
                borderRadius: 6,
                padding: '3px 10px',
                fontSize: '0.69rem',
                fontWeight: activeStack === 'torso' ? 800 : 600,
                fontFamily: 'inherit',
                cursor: 'pointer',
                background: activeStack === 'torso' ? 'rgba(14, 165, 233, 0.34)' : 'transparent',
                color: activeStack === 'torso' ? '#e0f2fe' : '#94a3b8',
              }}
            >
              🧍 גו וראש ({slicesByStack.torso.length})
            </button>
            <button
              type="button"
              onClick={() => handleSwitchStack('limb')}
              style={{
                border: 'none',
                borderRadius: 6,
                padding: '3px 10px',
                fontSize: '0.69rem',
                fontWeight: activeStack === 'limb' ? 800 : 600,
                fontFamily: 'inherit',
                cursor: 'pointer',
                background: activeStack === 'limb' ? 'rgba(14, 165, 233, 0.34)' : 'transparent',
                color: activeStack === 'limb' ? '#e0f2fe' : '#94a3b8',
              }}
            >
              🦵 גפיים ({slicesByStack.limb.length})
            </button>
          </div>
        </div>

        <div
          className="axial-slider-row"
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 8,
          }}
        >
          <span style={{ fontSize: '0.7rem', color: '#94a3b8', fontWeight: 700, whiteSpace: 'nowrap' }}>
            גובה חתך:
          </span>
          <input
            type="range"
            className="axial-height-slider"
            min={minStackPct}
            max={maxStackPct}
            step={1}
            dir="ltr"
            value={Math.max(minStackPct, Math.min(maxStackPct, clampedHeightPct))}
            aria-label="גובה החתך האקסיאלי באחוזים"
            onChange={(e) => onChangeSliceHeightPct?.(Number(e.target.value))}
            style={{
              flex: 1,
              accentColor: '#38bdf8',
              cursor: 'pointer',
              height: 5,
            }}
          />
          <span
            className="axial-height-badge"
            style={{
              fontSize: '0.72rem',
              fontWeight: 800,
              color: '#7dd3fc',
              background: 'rgba(56, 189, 248, 0.12)',
              border: '1px solid rgba(56, 189, 248, 0.34)',
              borderRadius: 6,
              padding: '2px 7px',
              fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
              whiteSpace: 'nowrap',
            }}
          >
            {activeSliceCode} • {clampedHeightPct}%
          </span>
        </div>

        {/* QUICK CLICKABLE LEVEL CHIPS FOR ACTIVE STACK */}
        <div
          className="axial-level-chips"
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: 4,
          }}
        >
          {stackSlices.map((s) => {
            const sPct = getSliceHeightPct(s);
            const isActive = activeSlice && s.id === activeSlice.id;
            return (
              <button
                key={s.id || sPct}
                type="button"
                className={`axial-level-chip ${isActive ? 'active' : ''}`}
                onClick={() => onChangeSliceHeightPct?.(sPct)}
                title={`${s.titleHe || ''} (${sPct}%)`}
                style={{
                  border: isActive ? '1px solid #38bdf8' : '1px solid rgba(148, 163, 184, 0.2)',
                  background: isActive ? 'rgba(14, 165, 233, 0.24)' : 'rgba(22, 34, 58, 0.78)',
                  color: isActive ? '#e0f2fe' : '#cbd5e1',
                  borderRadius: 99,
                  padding: '2.5px 8px',
                  fontSize: '0.69rem',
                  fontWeight: isActive ? 800 : 600,
                  fontFamily: 'inherit',
                  cursor: 'pointer',
                  transition: 'all 0.14s ease',
                  boxShadow: isActive ? '0 0 10px rgba(56, 189, 248, 0.26)' : 'none',
                }}
              >
                {getSliceChipLabel(s)}
              </button>
            );
          })}
        </div>
      </div>

      {/* HIGH-DPI 60FPS INTERACTIVE AXIAL CANVAS STAGE */}
      <div
        className="axial-canvas-stage"
        style={{
          position: 'relative',
          width: '100%',
          maxWidth: 344,
          aspectRatio: '1 / 1',
          margin: '10px auto 6px',
          borderRadius: 12,
          overflow: 'hidden',
          background: '#03060d',
          border: pathologyMatchesSlice
            ? '1px solid rgba(239, 68, 68, 0.65)'
            : '1px solid rgba(56, 189, 248, 0.24)',
          boxShadow: 'inset 0 0 28px rgba(0, 0, 0, 0.72), 0 8px 22px rgba(0, 0, 0, 0.45)',
          userSelect: 'none',
        }}
      >
        <canvas
          ref={canvasRef}
          className="axial-canvas"
          onPointerMove={handlePointerMove}
          onPointerLeave={handlePointerLeave}
          onClick={handleCanvasClick}
          style={{
            width: '100%',
            height: '100%',
            display: 'block',
            cursor: tooltip ? 'pointer' : 'crosshair',
          }}
        />

        {/* CRISP FLOATING HOVER TOOLTIP (MASKED IN QUIZ MODE!) */}
        {tooltip && (
          <div
            className="axial-tooltip"
            style={{
              position: 'absolute',
              left: `${Math.max(18, Math.min(82, tooltip.xPct))}%`,
              top: tooltip.yPct < 28 ? `${tooltip.yPct + 8}%` : `${tooltip.yPct - 7}%`,
              transform: tooltip.yPct < 28 ? 'translate(-50%, 0)' : 'translate(-50%, -100%)',
              pointerEvents: 'none',
              zIndex: 10,
              background: 'rgba(7, 13, 26, 0.95)',
              border: quizMode ? '1px solid rgba(250, 204, 21, 0.72)' : '1px solid rgba(56, 189, 248, 0.72)',
              borderRadius: 9,
              padding: '5px 9px',
              boxShadow: '0 8px 24px rgba(0, 0, 0, 0.68)',
              backdropFilter: 'blur(6px)',
              minWidth: 132,
              maxWidth: 230,
              textAlign: 'right',
            }}
          >
            {quizMode ? (
              <div style={{ fontSize: '0.73rem', fontWeight: 800, color: '#fde047' }}>
                🎯 לחץ לסימון מבנה זה (חידון CT/MRI)
              </div>
            ) : (
              <>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.75rem', fontWeight: 800, color: '#f8fafc' }}>
                  <span
                    style={{
                      width: 8,
                      height: 8,
                      borderRadius: '50%',
                      background: tooltip.color,
                      border: '1px solid rgba(255,255,255,0.45)',
                      flexShrink: 0,
                    }}
                  />
                  <span>
                    {tooltip.labelHe} • <span style={{ color: '#7dd3fc', fontFamily: 'ui-monospace, monospace' }}>{tooltip.huLabel}</span>
                  </span>
                </div>
                {tooltip.nameEn && (
                  <div style={{ fontSize: '0.65rem', color: '#94a3b8', marginTop: 1 }}>
                    {tooltip.nameEn}
                  </div>
                )}
                <div style={{ fontSize: '0.62rem', color: '#38bdf8', marginTop: 2, display: 'flex', alignItems: 'center', gap: 3 }}>
                  <Crosshair size={9} /> לחץ למיקוד במודל ה-3D ובמדריך
                </div>
              </>
            )}
          </div>
        )}
      </div>

      {/* ACTIVE PATHOLOGY BANNER ON MATCHING SLICE */}
      {pathologyMatchesSlice && activePathologyMeta && (
        <div
          style={{
            margin: '0 12px 6px',
            padding: '5px 9px',
            borderRadius: 8,
            background: 'rgba(239, 68, 68, 0.14)',
            border: '1px solid rgba(248, 113, 113, 0.45)',
            fontSize: '0.69rem',
            color: '#fecaca',
            display: 'flex',
            alignItems: 'center',
            gap: 6,
            fontWeight: 700,
          }}
        >
          <AlertTriangle size={13} style={{ color: '#f87171', flexShrink: 0 }} />
          <span>ממצא פתולוגי פעיל בחתך: {activePathologyMeta.nameHe}</span>
        </div>
      )}

      {/* RADIOLOGICAL CALIBRATION SCALE BAR FOR CT / MRI MODES */}
      {imagingMode !== 'anatomical' && (
        <div
          className="axial-modality-legend"
          style={{
            margin: '0 12px 6px',
            padding: '5px 8px',
            borderRadius: 8,
            background: 'rgba(7, 13, 26, 0.76)',
            border: '1px solid rgba(148, 163, 184, 0.14)',
            display: 'flex',
            flexDirection: 'column',
            gap: 4,
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.65rem', color: '#94a3b8', fontWeight: 700 }}>
            <span>
              {imagingMode === 'ct'
                ? `חלון ${activeWindowMeta.labelHe} (HU)`
                : `רצף MRI ${activeMriMeta.labelHe} — ${activeMriMeta.desc}`}
            </span>
            <span style={{ color: '#7dd3fc', fontFamily: 'ui-monospace, monospace', flexShrink: 0 }}>
              {imagingMode === 'ct' ? activeWindowMeta.tag : activeMriMeta.badge}
            </span>
          </div>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: `repeat(${imagingMode === 'ct' ? CT_HU_LEGEND.length : MRI_LEGENDS[mriSequence].length}, 1fr)`,
              gap: 2,
              borderRadius: 5,
              overflow: 'hidden',
            }}
          >
            {imagingMode === 'ct'
              ? CT_HU_LEGEND.map((stop, idx) => {
                  const rgb = huToCtWindowRgb(stop.hu, ctWindow);
                  const lum = rgb[0] * 0.299 + rgb[1] * 0.587 + rgb[2] * 0.114;
                  return (
                    <div
                      key={idx}
                      style={{
                        background: rgbStr(rgb),
                        color: lum > 132 ? '#0b1324' : '#e2e8f0',
                        padding: '2.5px 2px',
                        textAlign: 'center',
                        fontSize: '0.58rem',
                        fontWeight: 700,
                        lineHeight: 1.15,
                        border: '1px solid rgba(148, 163, 184, 0.16)',
                      }}
                    >
                      <div>{stop.label}</div>
                      <div style={{ opacity: 0.85, fontSize: '0.54rem', fontFamily: 'ui-monospace, monospace' }}>
                        {stop.huText}
                      </div>
                    </div>
                  );
                })
              : MRI_LEGENDS[mriSequence].map((stop, idx) => (
                  <div
                    key={idx}
                    style={{
                      background: stop.bg,
                      color: stop.text,
                      padding: '2.5px 2px',
                      textAlign: 'center',
                      fontSize: '0.58rem',
                      fontWeight: 700,
                      lineHeight: 1.15,
                      border: '1px solid rgba(148, 163, 184, 0.16)',
                    }}
                  >
                    <div>{stop.label}</div>
                    <div style={{ opacity: 0.85, fontSize: '0.54rem', fontFamily: 'ui-monospace, monospace' }}>
                      {stop.signal}
                    </div>
                  </div>
                ))}
          </div>
        </div>
      )}

      {/* COMPACT CLINICAL SLICE SUMMARY FOOTER */}
      {activeSlice && (
        <div
          className="axial-footer"
          style={{
            padding: '10px 12px 12px',
            background: 'rgba(11, 19, 36, 0.94)',
            borderTop: '1px solid rgba(148, 163, 184, 0.14)',
            display: 'flex',
            flexDirection: 'column',
            gap: 8,
          }}
        >
          <div className="axial-slice-heading">
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
              <h4 style={{ margin: 0, fontSize: '0.84rem', fontWeight: 800, color: '#e0f2fe' }}>
                {activeSlice.titleHe}
              </h4>
              <span
                style={{
                  fontSize: '0.67rem',
                  fontWeight: 700,
                  color: '#94a3b8',
                  fontFamily: 'ui-monospace, monospace',
                  whiteSpace: 'nowrap',
                }}
              >
                {activeSliceCode} ({activeSlicePct}%)
              </span>
            </div>
            {activeSlice.subtitleHe && (
              <div style={{ fontSize: '0.71rem', color: '#94a3b8', marginTop: 2 }}>
                {activeSlice.subtitleHe}
              </div>
            )}
          </div>

          {(activeSlice.clinicalNote || activeSlice.noteHe || activeSlice.descriptionHe) && (
            <div
              className="axial-clinical-note"
              style={{
                display: 'flex',
                alignItems: 'flex-start',
                gap: 7,
                padding: '7px 9px',
                borderRadius: 9,
                background: 'rgba(14, 165, 233, 0.09)',
                border: '1px solid rgba(56, 189, 248, 0.26)',
                fontSize: '0.72rem',
                lineHeight: 1.42,
                color: '#cbd5e1',
              }}
            >
              <Info size={14} style={{ color: '#38bdf8', flexShrink: 0, marginTop: 2 }} />
              <span>{activeSlice.clinicalNote || activeSlice.noteHe || activeSlice.descriptionHe}</span>
            </div>
          )}

          {/* Structure Pills hidden in Quiz Mode to prevent spoilers */}
          {quizMode ? (
            <div
              style={{
                padding: '7px 9px',
                borderRadius: 9,
                background: 'rgba(250, 204, 21, 0.1)',
                border: '1px solid rgba(250, 204, 21, 0.35)',
                fontSize: '0.71rem',
                color: '#fef08a',
                fontWeight: 700,
                textAlign: 'center',
              }}
            >
              🎯 מצב חידון זיהוי פעיל — לחץ ישירות על המבנה בתמונת החתך או במודל ה-3D!
            </div>
          ) : (
            <div className="axial-structures-section">
              <div
                style={{
                  fontSize: '0.69rem',
                  fontWeight: 700,
                  color: '#94a3b8',
                  marginBottom: 5,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                }}
              >
                <span>מבנים נצפים בחתך ({sliceStructurePills.length}) — לחץ לזיהוי ומיקוד:</span>
              </div>
              <div
                className="axial-structure-pills"
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  gap: 5,
                }}
              >
                {sliceStructurePills.map((st) => {
                  const isSelected = selectedStructureId === st.structureId;
                  const isHovered = hoveredStructureId === st.structureId;
                  return (
                    <button
                      key={st.structureId}
                      type="button"
                      className={`axial-structure-pill ${isSelected ? 'selected' : ''} ${isHovered ? 'hovered' : ''}`}
                      onMouseEnter={() => onHoverStructure?.(st.structureId)}
                      onMouseLeave={() => onHoverStructure?.(null)}
                      onClick={() => onSelectStructure?.(st.structureId)}
                      title={`${st.labelHe}${st.nameEn ? ` (${st.nameEn})` : ''} • ${st.huLabel}`}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 5,
                        padding: '3.5px 8px',
                        borderRadius: 99,
                        fontSize: '0.7rem',
                        fontWeight: isSelected ? 800 : 600,
                        fontFamily: 'inherit',
                        cursor: 'pointer',
                        transition: 'all 0.14s ease',
                        background: isSelected
                          ? 'rgba(56, 189, 248, 0.25)'
                          : isHovered
                            ? 'rgba(56, 189, 248, 0.14)'
                            : 'rgba(22, 34, 58, 0.85)',
                        color: isSelected || isHovered ? '#e0f2fe' : '#cbd5e1',
                        border: isSelected
                          ? '1px solid #38bdf8'
                          : isHovered
                            ? '1px solid rgba(103, 232, 249, 0.55)'
                            : '1px solid rgba(148, 163, 184, 0.2)',
                        boxShadow: isSelected ? '0 0 12px rgba(56, 189, 248, 0.3)' : 'none',
                      }}
                    >
                      <span
                        style={{
                          width: 7,
                          height: 7,
                          borderRadius: '50%',
                          background: st.color,
                          border: '1px solid rgba(255, 255, 255, 0.4)',
                          flexShrink: 0,
                        }}
                      />
                      <span>{st.labelHe}</span>
                      {imagingMode === 'ct' && (
                        <span
                          style={{
                            fontSize: '0.62rem',
                            color: '#7dd3fc',
                            fontFamily: 'ui-monospace, monospace',
                            opacity: 0.9,
                          }}
                        >
                          {getCompactHu(st.huLabel)}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
