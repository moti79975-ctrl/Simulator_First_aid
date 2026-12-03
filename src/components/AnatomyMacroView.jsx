import React, { useEffect, useRef, useState } from 'react';
import { Scan, Tag, ZoomIn, ZoomOut, Eye, AlertTriangle, User, Crosshair } from 'lucide-react';
import { ANATOMY_LAYERS, ANATOMY_MAP, BODY_REGIONS } from '../data/anatomyDatabase';
import { computeArterialWave, CAT_OCCLUSION_MMHG } from '../engines/PhysiologyEngine';

const LOGICAL_W = 880;
const LOGICAL_H = 510;
const PIVOT_X = 770;
const PIVOT_Y = 262;
const WOUND_X = 435;
const WOUND_Y = 262;

function mulberry32(seed) {
  let a = seed;
  return function () {
    let t = (a += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Precompute deterministic organic fat lobules, skin hairs & burn blisters once (zero flicker)
const rng = mulberry32(202611);
const FAT_LOBULES = Array.from({ length: 68 }, (_, i) => {
  const angle = (i / 68) * Math.PI * 2 + (rng() - 0.5) * 0.08;
  const rx = 100 + (rng() - 0.5) * 14;
  const ry = 52 + (rng() - 0.5) * 10;
  return {
    x: Math.cos(angle) * rx,
    y: Math.sin(angle) * ry,
    r: 6.2 + rng() * 5.0,
    shade: rng(),
  };
});

const SKIN_HAIRS = Array.from({ length: 145 }, () => ({
  x: 115 + rng() * 675,
  y: 120 + rng() * 280,
  len: 3 + rng() * 5.5,
  ang: -0.38 + (rng() - 0.5) * 0.36,
}));

const BURN_BLISTERS = Array.from({ length: 16 }, () => ({
  x: 245 + rng() * 395,
  y: 168 + rng() * 190,
  rx: 7 + rng() * 13,
  ry: 5 + rng() * 9,
  rot: (rng() - 0.5) * 0.9,
}));

const BASE_CALLOUT_PINS = [
  { id: 'epidermis', tx: 326, ty: 222, lx: 120, ly: 78 },
  { id: 'dermis', tx: 368, ty: 204, lx: 238, ly: 66 },
  { id: 'fascia', tx: 405, ty: 220, lx: 356, ly: 50 },
  { id: 'artery', tx: 448, ty: 239, lx: 562, ly: 66 },
  { id: 'capillaries', tx: 486, ty: 210, lx: 694, ly: 78 },

  { id: 'subcutaneous', tx: 356, ty: 306, lx: 122, ly: 438 },
  { id: 'muscle', tx: 398, ty: 296, lx: 266, ly: 446 },
  { id: 'tendon', tx: 438, ty: 263, lx: 420, ly: 446 },
  { id: 'nerve', tx: 465, ty: 277, lx: 568, ly: 446 },
  { id: 'vein', tx: 492, ty: 288, lx: 702, ly: 438 },
];

const REGION_MACRO_CONFIG = {
  forearm: {
    proxLabel: 'לכיוון המרפק והלב (פרוקסימלי)',
    distLabel: 'לכיוון שורש כף היד (דיסטלי)',
    catHint: 'לחץ על האמה 5–7 ס"מ מעל הפצע (בצד המרפק/ימין, לא על מפרק!)',
    catGuideSub: '(5–7 ס"מ מעל הפצע לכיוון המרפק)',
    labels: {
      epidermis: 'אפידרמיס',
      dermis: 'דרמיס',
      capillaries: 'נימים',
      subcutaneous: 'שומן תת-עורי',
      fascia: 'פאשיה של האמה',
      muscle: 'שרירי האמה',
      tendon: 'גידי האמה',
      nerve: 'עצב מדיאני',
      vein: 'וריד צפאלי',
      artery: 'עורק רדיאלי',
    },
  },
  upperArm: {
    proxLabel: 'לכיוון הכתף והלב (פרוקסימלי)',
    distLabel: 'לכיוון המרפק (דיסטלי)',
    catHint: 'לחץ על הזרוע העליונה 5–7 ס"מ מעל הפצע (בצד הכתף/ימין, לא על מפרק!)',
    catGuideSub: '(5–7 ס"מ מעל הפצע לכיוון הכתף)',
    labels: {
      epidermis: 'אפידרמיס',
      dermis: 'דרמיס',
      capillaries: 'נימים',
      subcutaneous: 'שומן תת-עורי',
      fascia: 'פאשיה ברכיאלית',
      muscle: 'דו-ראשי (Biceps)',
      tendon: 'גיד הזרוע',
      nerve: 'עצב אולנרי/מדיאני',
      vein: 'וריד בזילי',
      artery: 'עורק ברכיאלי',
    },
  },
  thigh: {
    proxLabel: 'לכיוון המפשעה והאגן (פרוקסימלי)',
    distLabel: 'לכיוון הברך והשוק (דיסטלי)',
    catHint: 'לחץ גבוה בירך 5–7 ס"מ מעל הפצע (בצד המפשעה/ימין, לא על מפרק הברך!)',
    catGuideSub: '(גבוה בירך — לכיוון המפשעה)',
    labels: {
      epidermis: 'אפידרמיס',
      dermis: 'דרמיס',
      capillaries: 'נימים',
      subcutaneous: 'שומן ירכי',
      fascia: 'פאשיה לאטה',
      muscle: 'ארבע-ראשי (Quads)',
      tendon: 'גיד הירך',
      nerve: 'עצב פמורלי',
      vein: 'וריד פמורלי',
      artery: 'עורק פמורלי',
    },
  },
  lowerLeg: {
    proxLabel: 'לכיוון הברך והירך (פרוקסימלי)',
    distLabel: 'לכיוון הקרסול וכף הרגל (דיסטלי)',
    catHint: 'לחץ על השוק 5–7 ס"מ מעל הפצע (בצד הברך/ימין — אסור על מפרק הברך!)',
    catGuideSub: '(5–7 ס"מ מעל הפצע מתחת לברך)',
    labels: {
      epidermis: 'אפידרמיס',
      dermis: 'דרמיס',
      capillaries: 'נימים',
      subcutaneous: 'שומן תת-עורי',
      fascia: 'פאשיה של השוק',
      muscle: 'שרירי השוק',
      tendon: 'גיד השוק',
      nerve: 'עצב טיביאלי',
      vein: 'וריד ספנה',
      artery: 'עורק טיביאלי',
    },
  },
  neck: {
    proxLabel: 'לכיוון הראש והלסת (עליון / Cranial)',
    distLabel: 'לכיוון עצם הבריח והחזה (תחתון)',
    catHint: '⛔ אסור להניח CAT על הצוואר! עצור בדחיסת פצע ולחץ ישיר ממוקד בלבד.',
    catGuideSub: '(אסור CAT בצוואר!)',
    labels: {
      epidermis: 'אפידרמיס',
      dermis: 'דרמיס',
      capillaries: 'נימים',
      subcutaneous: 'שומן צווארי',
      fascia: 'פאשיה צווארית',
      muscle: 'שריר SCM',
      tendon: 'טבעות קנה / סחוס',
      nerve: 'עצב הוואגוס',
      vein: 'וריד ג\'וגולרי',
      artery: 'עורק התרדמה',
    },
  },
  chest: {
    proxLabel: 'לכיוון עצם הבריח והכתף (עליון)',
    distLabel: 'לכיוון הסרעפת והבטן (תחתון)',
    catHint: '⛔ אסור להניח CAT על בית החזה! הנח חבישה אוטמת 3-צדדית (Chest Seal).',
    catGuideSub: '(אסור CAT בחזה!)',
    labels: {
      epidermis: 'אפידרמיס',
      dermis: 'דרמיס',
      capillaries: 'נימים',
      subcutaneous: 'שומן דופן החזה',
      fascia: 'פאשיה חזית',
      muscle: 'שריר בין-צלעי',
      tendon: 'צלעות ופלאורה',
      nerve: 'עצב בין-צלעי',
      vein: 'וריד בין-צלעי',
      artery: 'עורק בין-צלעי',
    },
  },
  abdomen: {
    proxLabel: 'לכיוון הצלעות והחזה (עליון)',
    distLabel: 'לכיוון האגן והמפשעה (תחתון)',
    catHint: '⛔ אסור להניח CAT על הבטן! כסה סטרילית, שמיכת מילוט ופינוי 101.',
    catGuideSub: '(אסור CAT בבטן!)',
    labels: {
      epidermis: 'אפידרמיס',
      dermis: 'דרמיס',
      capillaries: 'נימים',
      subcutaneous: 'שומן בטני',
      fascia: 'פאשיה וצפק',
      muscle: 'ישר בטני',
      tendon: 'ליניאה אלבה',
      nerve: 'מקלעת הבטן',
      vein: 'וריד השער/נבוב',
      artery: 'עורקי הבטן',
    },
  },
};

function getLocalizedCalloutPins(bodyRegionId) {
  const cfg = REGION_MACRO_CONFIG[bodyRegionId] || REGION_MACRO_CONFIG.forearm;
  const reg = BODY_REGIONS[bodyRegionId] || BODY_REGIONS.forearm;
  return BASE_CALLOUT_PINS.map((pin) => ({
    ...pin,
    label:
      cfg.labels[pin.id] ||
      (pin.id === 'artery'
        ? reg.arteryNameHe?.split(' (')[0]
        : ANATOMY_MAP[pin.id]?.nameHe?.split(' (')[0]) ||
      pin.id,
  }));
}

/**
 * src/components/AnatomyMacroView.jsx
 * חלון תקריב אנטומי ברזולוציה גבוהה (HTML5 Canvas מתקדם):
 * - אנטומיה ייעודית לכל אחד מ-7 אזורי הגוף (אמה, זרוע, ירך, שוק, צוואר, חזה ובטן)
 * - 10 שכבות מלאות + תגובות חיות לציוד מע"ר: Chest Seal, דחיסת פצע, גוף זר נעוץ, כוויות וקירור, סד קיבוע, שמיכת מילוט ו-CAT
 * - נגישות מקלדת מלאה להנחת CAT + ניהול ביצועים וטיימרים ללא דליפות
 */
export default function AnatomyMacroView({
  gender,
  bodyRegionId,
  physiologyRef,
  interventionsRef,
  interventions,
  scenario,
  mode,
  selectedLayerId,
  onSelectLayer,
  onOpenXRay,
  onSwitchToFullBody,
  onCanvasPressChange,
  onAttemptCatPlacement,
  onAdjustWindlass,
  onStampCatTime,
}) {
  const canvasRef = useRef(null);
  const [showLabels, setShowLabels] = useState(true);
  const [zoomed, setZoomed] = useState(false);
  const [hoveredLayer, setHoveredLayer] = useState(null);
  const [tooltipPos, setTooltipPos] = useState({ x: 0, y: 0 });

  // Live prop refs so the RAF loop stays continuously alive without teardown on prop changes
  const genderRef = useRef(gender);
  const bodyRegionIdRef = useRef(bodyRegionId);
  const scenarioRef = useRef(scenario);

  useEffect(() => {
    genderRef.current = gender;
  }, [gender]);

  useEffect(() => {
    bodyRegionIdRef.current = bodyRegionId;
  }, [bodyRegionId]);

  useEffect(() => {
    scenarioRef.current = scenario;
  }, [scenario]);

  const viewStateRef = useRef({
    showLabels: true,
    zoomed: false,
    zoomLevel: 1.0,
    elevationAngle: 0,
    hoveredLayer: null,
    selectedLayerId: null,
    particles: [],
    rivulets: [],
    lastDisruptions: 0,
  });

  useEffect(() => {
    viewStateRef.current.showLabels = showLabels;
  }, [showLabels]);

  useEffect(() => {
    viewStateRef.current.zoomed = zoomed;
  }, [zoomed]);

  useEffect(() => {
    viewStateRef.current.selectedLayerId = selectedLayerId;
  }, [selectedLayerId]);

  // Reset fluid particles on scenario or region change
  useEffect(() => {
    viewStateRef.current.particles = [];
    viewStateRef.current.rivulets = [];
    viewStateRef.current.lastDisruptions = 0;
  }, [scenario?.id, bodyRegionId]);

  // Interactive Pointer Refs & Unmount Cleanup
  const pressTimerRef = useRef(null);
  const pointerDownRef = useRef(null);
  const ignoreNextUpRef = useRef(false);
  const isHoldingRef = useRef(false);
  const lastHoverEmitRef = useRef({ ts: 0, layer: null, x: -999, y: -999 });

  useEffect(() => {
    return () => {
      if (pressTimerRef.current) {
        clearTimeout(pressTimerRef.current);
        pressTimerRef.current = null;
      }
    };
  }, []);

  // Coordinate helpers
  function getFitTransform(canvas) {
    const sx = canvas.width / LOGICAL_W;
    const sy = canvas.height / LOGICAL_H;
    const scaleFit = Math.min(sx, sy);
    const offsetX = (canvas.width - LOGICAL_W * scaleFit) * 0.5;
    const offsetY = (canvas.height - LOGICAL_H * scaleFit) * 0.5;
    return { scaleFit, offsetX, offsetY };
  }

  function screenToLocal(clientX, clientY) {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    const dprX = (clientX - rect.left) * (canvas.width / rect.width);
    const dprY = (clientY - rect.top) * (canvas.height / rect.height);
    const { scaleFit, offsetX, offsetY } = getFitTransform(canvas);

    let lx = (dprX - offsetX) / scaleFit;
    let ly = (dprY - offsetY) / scaleFit;

    const z = viewStateRef.current.zoomLevel;
    lx = (lx - LOGICAL_W * 0.5) / z + WOUND_X + (LOGICAL_W * 0.5 - WOUND_X) / z;
    ly = (ly - LOGICAL_H * 0.5) / z + WOUND_Y + (LOGICAL_H * 0.5 - WOUND_Y) / z;

    const dx = lx - PIVOT_X;
    const dy = ly - PIVOT_Y;
    const ang = -viewStateRef.current.elevationAngle;
    const cos = Math.cos(ang);
    const sin = Math.sin(ang);
    return {
      x: PIVOT_X + dx * cos - dy * sin,
      y: PIVOT_Y + dx * sin + dy * cos,
    };
  }

  function hitTestCalloutPill(fx, fy) {
    if (!viewStateRef.current.showLabels || interventionsRef.current?.personalBandageOn) return null;
    const pins = getLocalizedCalloutPins(bodyRegionIdRef.current);
    for (const p of pins) {
      if (Math.abs(fx - p.lx) < 58 && Math.abs(fy - p.ly) < 16) return p.id;
    }
    return null;
  }

  function hitTestLayer(fx, fy) {
    const ang = 0.085;
    const rx = (fx - WOUND_X) * Math.cos(ang) - (fy - WOUND_Y) * Math.sin(ang);
    const ry = (fx - WOUND_X) * Math.sin(ang) + (fy - WOUND_Y) * Math.cos(ang);

    const outer = (rx * rx) / (122 * 122) + (ry * ry) / (70 * 70);
    if (outer > 1.2) {
      if (fx > 85 && fx < 840 && fy > 110 && fy < 410) return 'epidermis';
      return null;
    }

    // Specific internal structures front-to-back
    if (Math.abs(rx) < 88 && Math.abs(ry - (-22 + Math.sin(rx * 0.024) * 2.5)) < 10.5) return 'artery';
    if (Math.abs(rx) < 86 && Math.abs(ry - (25 + Math.cos(rx * 0.024) * 2.5)) < 11) return 'vein';
    if (Math.abs(rx) < 86 && Math.abs(ry - 13) < 6) return 'nerve';
    if (Math.abs(rx) < 86 && (Math.abs(ry + 5) < 6 || Math.abs(ry - 4) < 5)) return 'tendon';

    const muscleEll = (rx * rx) / (86 * 86) + (ry * ry) / (41 * 41);
    if (muscleEll <= 1.0) return 'muscle';

    const fasciaEll = (rx * rx) / (93 * 93) + (ry * ry) / (46 * 46);
    if (fasciaEll <= 1.0) return 'fascia';

    const fatEll = (rx * rx) / (105 * 105) + (ry * ry) / (55 * 55);
    if (fatEll <= 1.0) return 'subcutaneous';

    const dermEll = (rx * rx) / (115 * 115) + (ry * ry) / (63 * 63);
    if (dermEll <= 1.0) {
      if ((rx > 15 && ry < -26) || (rx < -15 && ry > 26)) return 'capillaries';
      return 'dermis';
    }
    return 'epidermis';
  }

  // Main Canvas Animation & Rendering Effect (kept alive continuously via refs!)
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');

    const resize = () => {
      if (!canvas.parentElement) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const rect = canvas.parentElement.getBoundingClientRect();
      canvas.width = Math.max(320, Math.floor(rect.width * dpr));
      canvas.height = Math.max(240, Math.floor(rect.height * dpr));
    };
    resize();
    const ro = new ResizeObserver(resize);
    if (canvas.parentElement) ro.observe(canvas.parentElement);

    let rafId = 0;
    let lastTs = 0;
    let animTime = 0;

    function traceWoundPath(rx, ry) {
      ctx.beginPath();
      ctx.moveTo(-rx, 0);
      ctx.bezierCurveTo(-rx * 0.72, -ry * 0.95, -rx * 0.25, -ry * 1.06, 0, -ry);
      ctx.bezierCurveTo(rx * 0.3, -ry * 1.04, rx * 0.74, -ry * 0.9, rx, 0);
      ctx.bezierCurveTo(rx * 0.72, ry * 0.92, rx * 0.28, ry * 1.06, 0, ry);
      ctx.bezierCurveTo(-rx * 0.28, ry * 1.04, -rx * 0.72, ry * 0.94, -rx, 0);
      ctx.closePath();
    }

    function localToWorld(fx, fy) {
      const ang = viewStateRef.current.elevationAngle;
      const cos = Math.cos(ang);
      const sin = Math.sin(ang);
      const dx = fx - PIVOT_X;
      const dy = fy - PIVOT_Y;
      return { x: PIVOT_X + dx * cos - dy * sin, y: PIVOT_Y + dx * sin + dy * cos };
    }

    function spawnAndUpdateParticles(dt, phys, interv, sc) {
      const vs = viewStateRef.current;
      const wave = computeArterialWave(phys.pulsePhase);

      // Burst visual particles when a fragile clot shatters
      if (phys.clotDisruptions > vs.lastDisruptions) {
        vs.lastDisruptions = phys.clotDisruptions;
        const burstOrigin = localToWorld(WOUND_X, WOUND_Y);
        for (let i = 0; i < 28; i++) {
          const ang = -Math.PI * 0.85 + Math.random() * Math.PI * 0.7;
          const spd = 90 + Math.random() * 190;
          vs.particles.push({
            type: 'clot_burst',
            x: burstOrigin.x + (Math.random() - 0.5) * 20,
            y: burstOrigin.y + (Math.random() - 0.5) * 10,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd,
            r: 2.8 + Math.random() * 2.5,
            life: 0,
            maxLife: 0.75 + Math.random() * 0.4,
          });
        }
      }

      // Arterial systolic jet (external only)
      if (phys.arterialRate > 0.25 && !sc?.isBurn && !sc?.isFracture) {
        const origin = localToWorld(WOUND_X - 5, WOUND_Y - 22);
        const strength = Math.min(1.4, phys.arterialRate / 15.0);
        const pulsePower = 0.16 + Math.pow(wave, 1.45) * 1.4;
        const count = Math.floor(pulsePower * strength * 92 * dt + Math.random());
        const covered = interv.gauzeLayers > 0 || interv.personalBandageOn || interv.woundPackingOn;
        for (let i = 0; i < count; i++) {
          const baseAng = covered
            ? -Math.PI * 0.5 + (Math.random() - 0.5) * 2.4
            : -Math.PI * 0.53 + (Math.random() - 0.5) * 0.26;
          const speed = covered
            ? (24 + Math.random() * 52) * strength * (0.4 + wave * 0.6)
            : (148 + wave * 255 + Math.random() * 60) * Math.max(0.45, strength);
          vs.particles.push({
            type: 'arterial',
            x: origin.x + (Math.random() - 0.5) * (covered ? 24 : 5),
            y: origin.y + (Math.random() - 0.5) * (covered ? 14 : 4),
            vx: Math.cos(baseAng) * speed,
            vy: Math.sin(baseAng) * speed,
            r: covered ? 1.8 + Math.random() * 2 : 2.1 + wave * 2.2 + Math.random() * 1.3,
            life: 0,
            maxLife: covered ? 0.42 + Math.random() * 0.4 : 0.72 + Math.random() * 0.6,
          });
        }
      }

      // Venous dark continuous flow
      if (phys.venousRate > 0.2 && !sc?.isBurn && !sc?.isFracture) {
        const origin = localToWorld(WOUND_X + 14, WOUND_Y + 24);
        const strength = Math.min(1.3, phys.venousRate / 10.0);
        const count = Math.floor(strength * 40 * dt + Math.random() * 0.8);
        for (let i = 0; i < count; i++) {
          vs.particles.push({
            type: 'venous',
            x: origin.x + (Math.random() - 0.5) * 18,
            y: origin.y + (Math.random() - 0.5) * 8,
            vx: (Math.random() - 0.5) * 26,
            vy: 15 + Math.random() * 34 * strength,
            r: 2.6 + Math.random() * 2.3,
            life: 0,
            maxLife: 0.72 + Math.random() * 0.62,
          });
        }
      }

      // Skin blood rivulets (driven by external bleed only)
      const extBleed = (phys.arterialRate || 0) + (phys.venousRate || 0);
      if (extBleed > 1.2 && !sc?.isBurn && !sc?.isFracture && Math.random() < dt * Math.min(4.2, extBleed * 0.24)) {
        if (vs.rivulets.length < 32) {
          vs.rivulets.push({
            fx: WOUND_X - 54 + Math.random() * 112,
            fy: WOUND_Y + 44 + Math.random() * 10,
            len: 7,
            maxLen: 46 + Math.random() * 64,
            width: 2.1 + Math.random() * 2.2,
            speed: 14 + Math.random() * 20,
            type: phys.arterialRate > phys.venousRate ? 'arterial' : 'venous',
            alpha: 0.86,
          });
        }
      }

      // Integrate particle physics
      const g = 520;
      for (let i = vs.particles.length - 1; i >= 0; i--) {
        const p = vs.particles[i];
        p.life += dt;
        if (p.life >= p.maxLife || p.y > LOGICAL_H + 15) {
          vs.particles.splice(i, 1);
          continue;
        }
        p.vy += (p.type === 'venous' ? g * 0.3 : g) * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
      }

      for (let i = vs.rivulets.length - 1; i >= 0; i--) {
        const r = vs.rivulets[i];
        if (r.len < r.maxLen && !phys.externalBleedingStopped && !phys.bleedingStopped) {
          r.len += r.speed * dt;
        } else if (phys.externalBleedingStopped || phys.bleedingStopped) {
          r.alpha = Math.max(0.24, r.alpha - dt * 0.04);
        }
      }
    }

    function drawCapillaryTree(x, y, rot, scale, stopped) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rot);
      ctx.scale(scale, scale);
      ctx.strokeStyle = 'rgba(225, 29, 72, 0.8)';
      ctx.lineCap = 'round';
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.moveTo(-16, 0);
      ctx.quadraticCurveTo(-4, -3, 16, 2);
      ctx.moveTo(-5, -1);
      ctx.quadraticCurveTo(2, -9, 11, -10);
      ctx.moveTo(2, 0);
      ctx.quadraticCurveTo(9, 7, 15, 9);
      ctx.moveTo(-10, -1);
      ctx.quadraticCurveTo(-6, 6, 0, 8);
      ctx.stroke();
      if (!stopped) {
        ctx.fillStyle = 'rgba(244, 63, 94, 0.58)';
        ctx.beginPath();
        ctx.arc(6, -2, 2.2 + Math.sin(animTime * 2 + x) * 0.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    function drawTendon(yCenter, thickness) {
      ctx.save();
      ctx.strokeStyle = 'rgba(35, 5, 8, 0.55)';
      ctx.lineWidth = thickness + 3;
      ctx.beginPath();
      ctx.moveTo(-90, yCenter + 2.2);
      ctx.bezierCurveTo(-30, yCenter + 1, 30, yCenter + 3.5, 90, yCenter + 1.5);
      ctx.stroke();

      const tGrad = ctx.createLinearGradient(0, yCenter - thickness, 0, yCenter + thickness);
      tGrad.addColorStop(0, '#c8c0b4');
      tGrad.addColorStop(0.35, '#fbf9f4');
      tGrad.addColorStop(0.7, '#e2dbd0');
      tGrad.addColorStop(1, '#a89f92');
      ctx.strokeStyle = tGrad;
      ctx.lineWidth = thickness;
      ctx.beginPath();
      ctx.moveTo(-90, yCenter);
      ctx.bezierCurveTo(-30, yCenter - 1.5, 30, yCenter + 1.5, 90, yCenter - 0.5);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
      ctx.lineWidth = 1.05;
      ctx.beginPath();
      ctx.moveTo(-88, yCenter - thickness * 0.2);
      ctx.bezierCurveTo(-30, yCenter - 2.1, 30, yCenter + 0.8, 88, yCenter - 1.2);
      ctx.stroke();
      ctx.restore();
    }

    function drawPeripheralNerve(yCenter) {
      ctx.save();
      ctx.strokeStyle = 'rgba(30, 8, 10, 0.52)';
      ctx.lineWidth = 7.4;
      ctx.beginPath();
      ctx.moveTo(-90, yCenter + 1.8);
      ctx.bezierCurveTo(-25, yCenter + 4, 25, yCenter - 2.5, 90, yCenter + 1.5);
      ctx.stroke();

      const nGrad = ctx.createLinearGradient(0, yCenter - 5, 0, yCenter + 5);
      nGrad.addColorStop(0, '#ca9a1e');
      nGrad.addColorStop(0.35, '#fef08a');
      nGrad.addColorStop(0.7, '#facc15');
      nGrad.addColorStop(1, '#92670d');
      ctx.strokeStyle = nGrad;
      ctx.lineWidth = 5.2;
      ctx.beginPath();
      ctx.moveTo(-90, yCenter);
      ctx.bezierCurveTo(-25, yCenter + 2.5, 25, yCenter - 3.5, 90, yCenter);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(220, 38, 38, 0.48)';
      ctx.lineWidth = 0.9;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(-84, yCenter - 0.8);
      ctx.bezierCurveTo(-25, yCenter + 1.8, 25, yCenter - 4.2, 84, yCenter - 0.8);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }

    /**
     * Draws true region-specific anatomical silhouette & underlying landmarks for all 7 regions!
     */
    function drawRegionAnatomyBase(regionId, gnd, phys, interv, sc, breath) {
      const isFemale = gnd === 'female';

      // Drop shadow beneath region
      ctx.save();
      ctx.fillStyle = 'rgba(0, 0, 0, 0.44)';
      ctx.beginPath();
      const shadowY = regionId === 'thigh' || regionId === 'chest' || regionId === 'abdomen' ? 416 : 376;
      ctx.ellipse(455, shadowY, 370, 32, 0, 0, Math.PI * 2);
      ctx.fill();

      // Define region-specific silhouette path
      ctx.beginPath();
      if (regionId === 'forearm') {
        // Volar forearm tapering to wrist & palm (left) and elbow (right)
        ctx.moveTo(860, 142);
        ctx.bezierCurveTo(750, 144, 650, 154, 520, 166);
        ctx.bezierCurveTo(380, 179, 255, 192, 175, 200);
        ctx.bezierCurveTo(132, 196, 95, 176, 56, 174);
        ctx.bezierCurveTo(28, 174, 24, 204, 46, 224);
        ctx.bezierCurveTo(18, 242, 18, 294, 52, 314);
        ctx.bezierCurveTo(96, 332, 138, 326, 178, 322);
        ctx.bezierCurveTo(275, 336, 405, 354, 540, 364);
        ctx.bezierCurveTo(675, 372, 765, 376, 860, 372);
        ctx.closePath();
      } else if (regionId === 'upperArm') {
        // Upper arm: Deltoid/shoulder flare on right, biceps/triceps belly in middle, cubital/elbow taper on left
        const bulge = isFemale ? 0 : 12;
        ctx.moveTo(864, 114 - bulge * 0.4);
        ctx.bezierCurveTo(780, 108 - bulge * 0.5, 690, 134, 560, 140 - bulge * 0.4);
        ctx.bezierCurveTo(410, 146 - bulge * 0.5, 250, 156, 110, 168);
        ctx.bezierCurveTo(64, 172, 30, 184, 26, 206);
        ctx.lineTo(26, 326);
        ctx.bezierCurveTo(34, 348, 70, 358, 118, 362);
        ctx.bezierCurveTo(255, 372, 420, 386 + bulge * 0.5, 570, 384 + bulge * 0.3);
        ctx.bezierCurveTo(700, 380, 785, 396, 864, 392);
        ctx.closePath();
      } else if (regionId === 'thigh') {
        // Wide muscular Thigh (Quadriceps + Hip/Inguinal right, Knee/Patella contour left — NO wrist/palm!)
        const thighFlare = isFemale ? 14 : 6;
        ctx.moveTo(868, 86 - thighFlare * 0.3);
        ctx.bezierCurveTo(745, 92, 600, 102, 435, 112);
        ctx.bezierCurveTo(280, 122, 175, 146, 94, 158);
        ctx.bezierCurveTo(46, 166, 26, 198, 26, 262);
        ctx.bezierCurveTo(26, 326, 48, 358, 96, 368);
        ctx.bezierCurveTo(185, 384, 295, 404, 450, 412 + thighFlare * 0.3);
        ctx.bezierCurveTo(615, 420 + thighFlare * 0.5, 755, 426, 868, 426);
        ctx.closePath();
      } else if (regionId === 'lowerLeg') {
        // Lower leg / Calf: Knee/popliteal proximal (right), sculpted gastrocnemius belly, ankle malleolus distal (left)
        ctx.moveTo(862, 134);
        ctx.bezierCurveTo(760, 136, 650, 132, 530, 146);
        ctx.bezierCurveTo(385, 162, 240, 182, 125, 196);
        ctx.bezierCurveTo(80, 200, 42, 196, 26, 214);
        ctx.lineTo(26, 314);
        ctx.bezierCurveTo(44, 330, 82, 328, 130, 332);
        ctx.bezierCurveTo(240, 344, 350, 382, 510, 388);
        ctx.bezierCurveTo(645, 392, 760, 376, 862, 376);
        ctx.closePath();
      } else if (regionId === 'neck') {
        // Lateral Neck: Jaw/Chin/Mastoid on right, cylindrical neck column in center, Clavicle & Trapezius on left
        ctx.moveTo(852, 82);
        ctx.bezierCurveTo(765, 96, 705, 132, 625, 144);
        ctx.bezierCurveTo(500, 150, 340, 150, 215, 144);
        ctx.bezierCurveTo(138, 136, 84, 108, 34, 98);
        ctx.lineTo(34, 412);
        ctx.bezierCurveTo(96, 404, 156, 378, 232, 372);
        ctx.bezierCurveTo(360, 366, 510, 366, 635, 372);
        ctx.bezierCurveTo(715, 380, 778, 412, 852, 424);
        ctx.closePath();
      } else if (regionId === 'chest') {
        // Broad Thoracic Wall: Clavicle/shoulder superior (right), ribcage curvature, costal margin inferior (left)
        const br = breath * 4.5;
        ctx.moveTo(860, 82 - br);
        ctx.bezierCurveTo(680, 68 - br, 220, 70 - br, 32, 92 - br);
        ctx.lineTo(32, 426 + br);
        ctx.bezierCurveTo(220, 444 + br, 680, 446 + br, 860, 434 + br);
        ctx.closePath();
      } else {
        // Abdomen: Broad anterior-lateral abdominal wall with rib arch right & iliac pelvis flare left
        ctx.moveTo(860, 84);
        ctx.bezierCurveTo(660, 74, 240, 76, 32, 94);
        ctx.lineTo(32, 424);
        ctx.bezierCurveTo(240, 442, 660, 444, 860, 432);
        ctx.closePath();
      }

      // Base sculpted skin gradient
      const skinGrad = ctx.createLinearGradient(0, 95, 0, 425);
      skinGrad.addColorStop(0.0, '#b07858');
      skinGrad.addColorStop(0.18, '#dca887');
      skinGrad.addColorStop(0.46, '#edc3a5');
      skinGrad.addColorStop(0.78, '#d49b79');
      skinGrad.addColorStop(1.0, '#8f5a3e');
      ctx.fillStyle = skinGrad;
      ctx.fill();
      ctx.strokeStyle = 'rgba(72, 38, 22, 0.56)';
      ctx.lineWidth = 1.6;
      ctx.stroke();

      ctx.save();
      ctx.clip();

      // ---- Region-Specific Anatomical Landmarks Inside Skin Silhouette ----
      if (regionId === 'forearm') {
        // Elbow & wrist flexor creases
        ctx.strokeStyle = 'rgba(120, 68, 44, 0.28)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(745, 165);
        ctx.quadraticCurveTo(725, 260, 748, 355);
        ctx.stroke();

        ctx.strokeStyle = 'rgba(130, 75, 48, 0.34)';
        ctx.lineWidth = 1.8;
        for (let i = 0; i < 2; i++) {
          ctx.beginPath();
          ctx.moveTo(168 - i * 11, 205);
          ctx.quadraticCurveTo(160 - i * 11, 262, 170 - i * 11, 318);
          ctx.stroke();
        }
        // Superficial veins
        ctx.strokeStyle = 'rgba(56, 84, 138, 0.24)';
        ctx.lineCap = 'round';
        ctx.lineWidth = 5.4;
        ctx.beginPath();
        ctx.moveTo(145, 286);
        ctx.bezierCurveTo(260, 294, 340, 292, 540, 286);
        ctx.bezierCurveTo(640, 280, 720, 268, 840, 254);
        ctx.stroke();
        ctx.lineWidth = 3.4;
        ctx.beginPath();
        ctx.moveTo(155, 232);
        ctx.bezierCurveTo(260, 218, 350, 212, 505, 204);
        ctx.bezierCurveTo(620, 198, 725, 194, 835, 188);
        ctx.stroke();
      } else if (regionId === 'upperArm') {
        // Deltoid curve (right) & cubital fossa (left)
        ctx.strokeStyle = 'rgba(116, 62, 38, 0.3)';
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.moveTo(742, 118);
        ctx.quadraticCurveTo(690, 256, 752, 388);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(118, 178);
        ctx.quadraticCurveTo(136, 262, 118, 352);
        ctx.stroke();
        // Biceps groove & faint humerus shaft shadow
        ctx.fillStyle = 'rgba(90, 42, 26, 0.1)';
        ctx.beginPath();
        ctx.roundRect(90, 232, 700, 56, 28);
        ctx.fill();
        // Basilic & cephalic superficial veins
        ctx.strokeStyle = 'rgba(56, 84, 138, 0.25)';
        ctx.lineWidth = 5.6;
        ctx.beginPath();
        ctx.moveTo(60, 292);
        ctx.bezierCurveTo(280, 304, 540, 295, 835, 272);
        ctx.stroke();
        ctx.lineWidth = 4.2;
        ctx.beginPath();
        ctx.moveTo(65, 214);
        ctx.bezierCurveTo(300, 204, 560, 196, 835, 184);
        ctx.stroke();
      } else if (regionId === 'thigh') {
        // Faint deep Femur shaft shadow (anatomical bone silhouette)
        ctx.fillStyle = 'rgba(241, 245, 249, 0.11)';
        ctx.strokeStyle = 'rgba(226, 232, 240, 0.18)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(105, 224, 690, 74, 34);
        ctx.fill();
        ctx.stroke();

        // If closed femur fracture scenario: show fracture crack & internal hematoma ecchymosis!
        if (sc?.isFracture) {
          const fracGlow = ctx.createRadialGradient(435, 262, 18, 435, 262, 195);
          fracGlow.addColorStop(0, 'rgba(88, 28, 135, 0.44)');
          fracGlow.addColorStop(0.55, 'rgba(127, 29, 29, 0.34)');
          fracGlow.addColorStop(1, 'rgba(127, 29, 29, 0)');
          ctx.fillStyle = fracGlow;
          ctx.fillRect(180, 95, 510, 330);

          // Bone fracture line shadow
          ctx.strokeStyle = 'rgba(254, 226, 226, 0.65)';
          ctx.lineWidth = 3;
          ctx.setLineDash([6, 4]);
          ctx.beginPath();
          ctx.moveTo(418, 218);
          ctx.lineTo(445, 260);
          ctx.lineTo(426, 304);
          ctx.stroke();
          ctx.setLineDash([]);
        }

        // Quadriceps muscle contour shading
        ctx.strokeStyle = 'rgba(115, 62, 38, 0.24)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(150, 178);
        ctx.quadraticCurveTo(460, 152, 795, 146);
        ctx.moveTo(150, 346);
        ctx.quadraticCurveTo(460, 370, 795, 378);
        ctx.stroke();

        // Patella / knee contour (left) & inguinal crease (right)
        ctx.strokeStyle = 'rgba(110, 58, 36, 0.32)';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.ellipse(92, 262, 36, 52, 0, -Math.PI * 0.45, Math.PI * 0.45);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(790, 108);
        ctx.quadraticCurveTo(752, 262, 792, 412);
        ctx.stroke();

        // Great saphenous superficial vein
        ctx.strokeStyle = 'rgba(56, 84, 138, 0.26)';
        ctx.lineWidth = 6.2;
        ctx.beginPath();
        ctx.moveTo(85, 304);
        ctx.bezierCurveTo(280, 316, 550, 310, 845, 294);
        ctx.stroke();
      } else if (regionId === 'lowerLeg') {
        // Faint Tibia bone shaft shadow (anterior shin ridge)
        ctx.fillStyle = 'rgba(241, 245, 249, 0.12)';
        ctx.beginPath();
        ctx.roundRect(110, 198, 665, 36, 18);
        ctx.fill();
        // Gastrocnemius calf belly contour
        ctx.strokeStyle = 'rgba(112, 60, 38, 0.28)';
        ctx.lineWidth = 2.8;
        ctx.beginPath();
        ctx.moveTo(170, 326);
        ctx.quadraticCurveTo(465, 376, 742, 348);
        ctx.stroke();
        // Ankle malleolus (left) & knee joint line (right)
        ctx.beginPath();
        ctx.arc(88, 262, 24, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(768, 152);
        ctx.quadraticCurveTo(748, 262, 768, 366);
        ctx.stroke();
        // Saphenous vein
        ctx.strokeStyle = 'rgba(56, 84, 138, 0.25)';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(75, 296);
        ctx.bezierCurveTo(260, 304, 520, 298, 830, 282);
        ctx.stroke();
      } else if (regionId === 'neck') {
        // Sternocleidomastoid (SCM) prominent diagonal muscle band
        const scmGrad = ctx.createLinearGradient(150, 355, 720, 165);
        scmGrad.addColorStop(0, 'rgba(148, 42, 48, 0.34)');
        scmGrad.addColorStop(0.5, 'rgba(176, 58, 62, 0.22)');
        scmGrad.addColorStop(1, 'rgba(130, 36, 42, 0.36)');
        ctx.strokeStyle = scmGrad;
        ctx.lineWidth = 52;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(152, 350);
        ctx.quadraticCurveTo(440, 272, 745, 168);
        ctx.stroke();

        // Trachea with visible C-shaped cartilaginous rings (anterior upper border)
        ctx.save();
        ctx.fillStyle = 'rgba(148, 163, 184, 0.26)';
        ctx.strokeStyle = 'rgba(226, 232, 240, 0.58)';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.roundRect(140, 148, 560, 38, 18);
        ctx.fill();
        ctx.stroke();
        for (let tx = 166; tx <= 676; tx += 22) {
          ctx.beginPath();
          ctx.arc(tx, 167, 15, -Math.PI * 0.42, Math.PI * 0.42);
          ctx.strokeStyle = 'rgba(241, 245, 249, 0.62)';
          ctx.lineWidth = 3.2;
          ctx.stroke();
        }
        ctx.fillStyle = 'rgba(224, 242, 254, 0.9)';
        ctx.font = 'bold 11px "Segoe UI", Arial';
        ctx.textAlign = 'center';
        ctx.fillText('קנה הנשימה (טבעות סחוס — Trachea)', 435, 167);
        ctx.restore();

        // Translucent Carotid & Internal Jugular course along neck
        ctx.strokeStyle = 'rgba(220, 38, 38, 0.26)';
        ctx.lineWidth = 10;
        ctx.beginPath();
        ctx.moveTo(120, 236);
        ctx.lineTo(760, 230);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(37, 99, 235, 0.26)';
        ctx.lineWidth = 12;
        ctx.beginPath();
        ctx.moveTo(120, 286);
        ctx.lineTo(760, 280);
        ctx.stroke();

        // Red "NO CAT!" Warning Zone Banner directly on neck edges
        ctx.save();
        const warnPulse = 0.72 + 0.25 * Math.sin(animTime * 5);
        ctx.fillStyle = `rgba(185, 28, 28, ${0.22 * warnPulse})`;
        ctx.fillRect(585, 140, 130, 240);
        ctx.strokeStyle = `rgba(248, 113, 113, ${warnPulse})`;
        ctx.lineWidth = 2.2;
        ctx.setLineDash([7, 5]);
        ctx.strokeRect(588, 144, 124, 232);
        ctx.setLineDash([]);
        ctx.fillStyle = '#fecaca';
        ctx.font = 'bold 12px "Segoe UI", Arial';
        ctx.textAlign = 'center';
        ctx.fillText('⛔ NO CAT!', 650, 248);
        ctx.font = 'bold 10px "Segoe UI", Arial';
        ctx.fillText('אסור חוסם עורקים', 650, 266);
        ctx.fillText('דחיסה + לחץ ישיר', 650, 282);
        ctx.restore();
      } else if (regionId === 'chest') {
        // Translucent Curved Ribcage & Intercostal Muscles
        ctx.save();
        // Sternum ridge along top
        ctx.fillStyle = 'rgba(241, 245, 249, 0.16)';
        ctx.beginPath();
        ctx.roundRect(120, 90, 620, 26, 12);
        ctx.fill();

        // Curved Ribs (arcing vertically across lateral thoracic wall)
        for (let rx = 145; rx <= 745; rx += 96) {
          // Intercostal muscle striations between ribs
          ctx.fillStyle = 'rgba(153, 27, 36, 0.15)';
          ctx.fillRect(rx + 26, 108, 66, 305);

          const ribGrad = ctx.createLinearGradient(rx, 0, rx + 26, 0);
          ribGrad.addColorStop(0, 'rgba(203, 213, 225, 0.18)');
          ribGrad.addColorStop(0.5, 'rgba(248, 250, 252, 0.34)');
          ribGrad.addColorStop(1, 'rgba(148, 163, 184, 0.18)');
          ctx.fillStyle = ribGrad;
          ctx.strokeStyle = 'rgba(226, 232, 240, 0.32)';
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(rx, 102);
          ctx.quadraticCurveTo(rx - 18, 262, rx + 8, 420);
          ctx.lineTo(rx + 32, 420);
          ctx.quadraticCurveTo(rx + 6, 262, rx + 24, 102);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        }
        // Subtle "NO CAT" corner badge on thorax
        ctx.fillStyle = 'rgba(153, 27, 27, 0.72)';
        ctx.beginPath();
        ctx.roundRect(620, 112, 180, 28, 8);
        ctx.fill();
        ctx.fillStyle = '#fecaca';
        ctx.font = 'bold 10.5px "Segoe UI", Arial';
        ctx.textAlign = 'center';
        ctx.fillText('🫁 כלוב צלעות וריאה • ⛔ אסור CAT', 710, 130);
        ctx.restore();
      } else if (regionId === 'abdomen') {
        // Rectus Abdominis muscle contours & Linea Alba
        ctx.save();
        ctx.strokeStyle = 'rgba(130, 74, 48, 0.25)';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(90, 262);
        ctx.lineTo(790, 262);
        ctx.stroke();

        // Translucent deep Liver (RUQ — top-right) & Spleen (LUQ — bottom-right/left) silhouettes
        // Liver silhouette
        ctx.fillStyle = 'rgba(127, 29, 29, 0.26)';
        ctx.strokeStyle = 'rgba(248, 113, 113, 0.34)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(575, 114);
        ctx.bezierCurveTo(710, 108, 760, 185, 695, 224);
        ctx.bezierCurveTo(620, 240, 540, 200, 575, 114);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = 'rgba(254, 226, 226, 0.78)';
        ctx.font = 'bold 10.5px "Segoe UI", Arial';
        ctx.textAlign = 'center';
        ctx.fillText('כבד (Liver — RUQ)', 650, 168);

        // Spleen silhouette
        ctx.fillStyle = 'rgba(136, 19, 55, 0.32)';
        ctx.strokeStyle = 'rgba(251, 113, 133, 0.42)';
        ctx.beginPath();
        ctx.ellipse(655, 344, 62, 34, -0.22, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = 'rgba(254, 205, 211, 0.85)';
        ctx.fillText('טחול (Spleen — LUQ)', 655, 348);

        // Internal hemorrhage pulsing glow when scenario.isInternalBleed!
        if (sc?.isInternalBleed) {
          const bleedPulse = 0.55 + 0.35 * Math.sin(animTime * 4.5);
          const intGlow = ctx.createRadialGradient(635, 336, 16, 615, 312, 185);
          intGlow.addColorStop(0, `rgba(220, 38, 38, ${0.65 * bleedPulse})`);
          intGlow.addColorStop(0.55, `rgba(153, 27, 27, ${0.38 * bleedPulse})`);
          intGlow.addColorStop(1, 'rgba(127, 29, 29, 0)');
          ctx.fillStyle = intGlow;
          ctx.fillRect(360, 140, 460, 290);

          ctx.fillStyle = 'rgba(127, 29, 29, 0.88)';
          ctx.strokeStyle = '#f87171';
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.roundRect(560, 382, 232, 28, 9);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#fecaca';
          ctx.font = 'bold 11px "Segoe UI", Arial';
          ctx.fillText('⚠️ דימום פנימי סמוי (קרע טחול/כבד)!', 676, 400);
        }
        ctx.restore();
      }

      // Thermal Burn Visual Overlay (erythema + fluid blisters + cooling water sheen)
      if (sc?.isBurn) {
        const burnGrad = ctx.createRadialGradient(WOUND_X, WOUND_Y, 24, WOUND_X, WOUND_Y, 235);
        burnGrad.addColorStop(0, 'rgba(185, 28, 28, 0.62)');
        burnGrad.addColorStop(0.55, 'rgba(234, 88, 12, 0.44)');
        burnGrad.addColorStop(1, 'rgba(234, 88, 12, 0)');
        ctx.fillStyle = burnGrad;
        ctx.fillRect(140, 105, 590, 310);

        for (const bl of BURN_BLISTERS) {
          ctx.save();
          ctx.translate(bl.x, bl.y);
          ctx.rotate(bl.rot);
          const bGrad = ctx.createRadialGradient(-bl.rx * 0.3, -bl.ry * 0.3, 1, 0, 0, bl.rx);
          bGrad.addColorStop(0, 'rgba(255, 251, 235, 0.85)');
          bGrad.addColorStop(0.65, 'rgba(253, 186, 116, 0.62)');
          bGrad.addColorStop(1, 'rgba(194, 65, 12, 0.55)');
          ctx.fillStyle = bGrad;
          ctx.beginPath();
          ctx.ellipse(0, 0, bl.rx, bl.ry, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }

        if (interv.burnCooled) {
          const waterShift = (animTime * 48) % 60;
          const wGrad = ctx.createLinearGradient(160, 120, 710, 390);
          wGrad.addColorStop(0, 'rgba(56, 189, 248, 0.24)');
          wGrad.addColorStop(0.5, 'rgba(125, 211, 252, 0.38)');
          wGrad.addColorStop(1, 'rgba(14, 165, 233, 0.22)');
          ctx.fillStyle = wGrad;
          ctx.fillRect(140, 105, 590, 310);

          // Flowing water shimmer streaks
          ctx.strokeStyle = 'rgba(224, 242, 254, 0.55)';
          ctx.lineWidth = 2;
          for (let wx = 180 + waterShift; wx < 710; wx += 60) {
            ctx.beginPath();
            ctx.moveTo(wx, 130);
            ctx.quadraticCurveTo(wx - 16, 260, wx + 8, 388);
            ctx.stroke();
          }
        }
      }

      // Fine skin hairs (lighter/omitted on female skin)
      if (!isFemale) {
        ctx.strokeStyle = 'rgba(92, 56, 36, 0.14)';
        ctx.lineWidth = 0.85;
        for (const h of SKIN_HAIRS) {
          ctx.beginPath();
          ctx.moveTo(h.x, h.y);
          ctx.lineTo(h.x + Math.cos(h.ang) * h.len, h.y + Math.sin(h.ang) * h.len);
          ctx.stroke();
        }
      }

      // Real-time skin pallor with hypovolemic shock
      if (phys.bloodLossPct > 10) {
        const pallor = Math.min(0.45, ((phys.bloodLossPct - 10) / 40) * 0.45);
        ctx.fillStyle = `rgba(210, 222, 236, ${pallor})`;
        ctx.fillRect(0, 60, LOGICAL_W, 400);
      }

      // Mild distal cyanotic tint under tight CAT tourniquet on limbs
      if (interv.catPlaced && interv.catWindlassTurns >= 2) {
        const cGrad = ctx.createLinearGradient(interv.catX, 0, 80, 0);
        cGrad.addColorStop(0, 'rgba(67, 56, 135, 0.05)');
        cGrad.addColorStop(1, 'rgba(76, 65, 140, 0.17)');
        ctx.fillStyle = cGrad;
        ctx.fillRect(20, 80, interv.catX - 20, 350);
      }

      ctx.restore();
      ctx.restore();
    }

    function renderFrame(ts) {
      rafId = requestAnimationFrame(renderFrame);
      if (!lastTs) lastTs = ts;
      const dt = Math.min(0.05, (ts - lastTs) / 1000);
      lastTs = ts;
      animTime += dt;

      const phys = physiologyRef.current;
      const interv = interventionsRef.current;
      const vs = viewStateRef.current;
      const regionId = bodyRegionIdRef.current || 'forearm';
      const gnd = genderRef.current || 'male';
      const sc = scenarioRef.current || {};
      const regionMeta = BODY_REGIONS[regionId] || BODY_REGIONS.forearm;
      const regionCfg = REGION_MACRO_CONFIG[regionId] || REGION_MACRO_CONFIG.forearm;
      if (!phys || !interv) return;

      // Smooth elevation (limbs only — central regions use leg elevation/shock position instead of tilting torso!)
      const targetElev = interv.elevated && regionMeta.isLimb ? 0.28 : 0;
      vs.elevationAngle += (targetElev - vs.elevationAngle) * Math.min(1, dt * 5);
      const targetZoom = vs.zoomed ? 1.5 : 1.0;
      vs.zoomLevel += (targetZoom - vs.zoomLevel) * Math.min(1, dt * 6);

      const breathHz = Math.max(0.16, (phys.rr || 15) / 60);
      const breath = Math.sin(animTime * Math.PI * 2 * breathHz);

      spawnAndUpdateParticles(dt, phys, interv, sc);

      ctx.save();
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      // Clinical dark stage background
      const bgGrad = ctx.createRadialGradient(
        canvas.width * 0.5,
        canvas.height * 0.5,
        35,
        canvas.width * 0.5,
        canvas.height * 0.5,
        canvas.width * 0.72
      );
      bgGrad.addColorStop(0, '#132038');
      bgGrad.addColorStop(1, '#060b16');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      const { scaleFit, offsetX, offsetY } = getFitTransform(canvas);
      ctx.translate(offsetX, offsetY);
      ctx.scale(scaleFit, scaleFit);

      // Medical grid
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.045)';
      ctx.lineWidth = 1;
      for (let gx = 0; gx <= LOGICAL_W; gx += 40) {
        ctx.beginPath();
        ctx.moveTo(gx, 0);
        ctx.lineTo(gx, LOGICAL_H);
        ctx.stroke();
      }
      for (let gy = 0; gy <= LOGICAL_H; gy += 40) {
        ctx.beginPath();
        ctx.moveTo(0, gy);
        ctx.lineTo(LOGICAL_W, gy);
        ctx.stroke();
      }

      // Smooth Zoom around wound
      const z = vs.zoomLevel;
      ctx.save();
      ctx.translate(LOGICAL_W * 0.5, LOGICAL_H * 0.5);
      ctx.scale(z, z);
      ctx.translate(
        -(WOUND_X + (LOGICAL_W * 0.5 - WOUND_X) / z),
        -(WOUND_Y + (LOGICAL_H * 0.5 - WOUND_Y) / z)
      );

      // Heart-level dashed reference line when limb elevated
      if (vs.elevationAngle > 0.04) {
        ctx.save();
        ctx.globalAlpha = Math.min(1, vs.elevationAngle * 3.6);
        ctx.strokeStyle = 'rgba(16, 185, 129, 0.58)';
        ctx.setLineDash([7, 6]);
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(38, 294);
        ctx.lineTo(842, 294);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = '#6ee7b7';
        ctx.font = 'bold 12px "Segoe UI", Arial';
        ctx.textAlign = 'left';
        ctx.fillText(`❤️ קו גובה הלב — ה${regionMeta.shortHe} מורמת (הפחתת לחץ הידרוסטטי)`, 48, 312);
        ctx.restore();
      } else if (interv.elevated && !regionMeta.isLimb) {
        ctx.save();
        ctx.fillStyle = 'rgba(16, 185, 129, 0.16)';
        ctx.strokeStyle = 'rgba(52, 211, 153, 0.7)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.roundRect(36, 466, 265, 24, 8);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#6ee7b7';
        ctx.font = 'bold 11px "Segoe UI", Arial';
        ctx.textAlign = 'center';
        ctx.fillText('⬆️ מנח הלם פעיל (הרמת רגליים לשיפור החזר ורידי)', 168, 482);
        ctx.restore();
      }

      // Dynamic Region-Localized Proximal / Distal outward vector arrows
      if (!vs.zoomed) {
        ctx.save();
        ctx.fillStyle = 'rgba(148, 163, 184, 0.86)';
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.86)';
        ctx.lineWidth = 1.6;
        ctx.font = 'bold 12px "Segoe UI", Arial';
        ctx.textBaseline = 'middle';
        const ry = LOGICAL_H - 18;

        ctx.textAlign = 'right';
        ctx.fillText(regionCfg.proxLabel, LOGICAL_W - 44, ry);
        ctx.beginPath();
        ctx.moveTo(LOGICAL_W - 38, ry);
        ctx.lineTo(LOGICAL_W - 18, ry);
        ctx.moveTo(LOGICAL_W - 24, ry - 4.5);
        ctx.lineTo(LOGICAL_W - 18, ry);
        ctx.lineTo(LOGICAL_W - 24, ry + 4.5);
        ctx.stroke();

        ctx.textAlign = 'left';
        ctx.fillText(regionCfg.distLabel, 44, ry);
        ctx.beginPath();
        ctx.moveTo(38, ry);
        ctx.lineTo(18, ry);
        ctx.moveTo(24, ry - 4.5);
        ctx.lineTo(18, ry);
        ctx.lineTo(24, ry + 4.5);
        ctx.stroke();
        ctx.restore();
      }

      // ========= REGION LOCAL SPACE =========
      ctx.save();
      ctx.translate(PIVOT_X, PIVOT_Y);
      ctx.rotate(vs.elevationAngle);
      ctx.translate(-PIVOT_X, -PIVOT_Y);

      // 1. Region-specific silhouette & landmarks
      drawRegionAnatomyBase(regionId, gnd, phys, interv, sc, breath);

      // 2. DEEP ANATOMICAL 10-LAYER CUTAWAY
      const wave = computeArterialWave(phys.pulsePhase);
      const catBlocked = interv.catPlaced && interv.catWindlassTurns >= 3;
      const pulseScale = catBlocked ? 0.04 : interv.catPlaced ? 1 - interv.catWindlassTurns * 0.3 : 1;
      const arteryPulsePx = wave * 2.6 * pulseScale * Math.max(0.45, phys.sbp / 122);

      ctx.save();
      ctx.translate(WOUND_X, WOUND_Y);
      ctx.rotate(-0.085);

      // Layer 1: Epidermis beveled rim
      traceWoundPath(126, 73);
      ctx.fillStyle = sc?.isBurn ? 'rgba(154, 52, 18, 0.44)' : 'rgba(72, 22, 18, 0.34)';
      ctx.fill();

      traceWoundPath(120, 68);
      const epiGrad = ctx.createLinearGradient(0, -68, 0, 68);
      epiGrad.addColorStop(0, sc?.isBurn ? '#b45309' : '#c89171');
      epiGrad.addColorStop(0.5, sc?.isBurn ? '#ea580c' : '#e8be9e');
      epiGrad.addColorStop(1, sc?.isBurn ? '#9a3412' : '#b87d5e');
      ctx.fillStyle = epiGrad;
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 228, 206, 0.58)';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // Layer 2: Dermis rim + Layer 3: Capillaries
      ctx.save();
      traceWoundPath(115, 63);
      const dermGrad = ctx.createRadialGradient(0, 0, 34, 0, 0, 118);
      dermGrad.addColorStop(0, '#c95c55');
      dermGrad.addColorStop(0.76, '#e2887f');
      dermGrad.addColorStop(1, '#c4635c');
      ctx.fillStyle = dermGrad;
      ctx.fill();
      ctx.clip();
      drawCapillaryTree(44, -49, 0.45, 1.0, phys.externalBleedingStopped || phys.bleedingStopped);
      drawCapillaryTree(-56, -43, 0.88, 0.88, phys.externalBleedingStopped || phys.bleedingStopped);
      drawCapillaryTree(-46, 45, -0.7, 0.95, phys.externalBleedingStopped || phys.bleedingStopped);
      drawCapillaryTree(58, 42, -1.08, 0.88, phys.externalBleedingStopped || phys.bleedingStopped);
      ctx.restore();

      // Layer 4: Subcutaneous Adipose Tissue (Lobulated golden fat)
      ctx.save();
      traceWoundPath(106, 55);
      ctx.fillStyle = '#ce9322';
      ctx.fill();
      ctx.clip();
      for (const lob of FAT_LOBULES) {
        const g = ctx.createRadialGradient(lob.x - lob.r * 0.3, lob.y - lob.r * 0.3, 1, lob.x, lob.y, lob.r);
        g.addColorStop(0, lob.shade > 0.5 ? '#ffe794' : '#ffdd73');
        g.addColorStop(0.7, '#ebb332');
        g.addColorStop(1, '#b67317');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(lob.x, lob.y, lob.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(176, 58, 46, 0.38)';
        ctx.lineWidth = 0.85;
        ctx.stroke();
      }
      ctx.restore();

      // Layer 5: Deep Fascia / Peritoneum / Thoracic Fascia
      ctx.save();
      traceWoundPath(94, 47);
      const fasGrad = ctx.createLinearGradient(-90, -47, 90, 47);
      fasGrad.addColorStop(0, '#cbd5e1');
      fasGrad.addColorStop(0.35, '#f1f5f9');
      fasGrad.addColorStop(0.65, '#94a3b8');
      fasGrad.addColorStop(1, '#e2e8f0');
      ctx.fillStyle = fasGrad;
      ctx.fill();
      ctx.strokeStyle = 'rgba(226, 232, 240, 0.78)';
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.restore();

      // Layer 6: Deep Skeletal Muscle Bed (or Pleural Cavity + Breathing Lung on Chest!)
      ctx.save();
      traceWoundPath(87, 42);
      const musGrad = ctx.createLinearGradient(0, -42, 0, 42);
      if (regionId === 'chest') {
        musGrad.addColorStop(0, '#2a0912');
        musGrad.addColorStop(0.5, '#4c1120');
        musGrad.addColorStop(1, '#1e060c');
      } else {
        musGrad.addColorStop(0, '#5a1017');
        musGrad.addColorStop(0.28, '#961e28');
        musGrad.addColorStop(0.55, '#ad2934');
        musGrad.addColorStop(0.85, '#7c1620');
        musGrad.addColorStop(1, '#490c12');
      }
      ctx.fillStyle = musGrad;
      ctx.fill();
      ctx.clip();

      if (regionId === 'chest') {
        // Breathing Lung surface moving beneath pleural opening!
        const lungScale = 1 + breath * 0.08;
        ctx.save();
        ctx.scale(lungScale, lungScale);
        const lGrad = ctx.createRadialGradient(-10, -4, 6, 0, 4, 68);
        lGrad.addColorStop(0, '#fda4af');
        lGrad.addColorStop(0.65, '#be4c62');
        lGrad.addColorStop(1, '#681b2a');
        ctx.fillStyle = lGrad;
        ctx.beginPath();
        ctx.ellipse(0, 6, 74, 34, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        // Intercostal border muscle fibers
        for (let my = -40; my <= -18; my += 4) {
          ctx.beginPath();
          ctx.moveTo(-90, my);
          ctx.lineTo(90, my);
          ctx.strokeStyle = 'rgba(220, 78, 86, 0.34)';
          ctx.lineWidth = 1.6;
          ctx.stroke();
        }
      } else {
        for (let my = -40; my <= 40; my += 3.5) {
          ctx.beginPath();
          ctx.moveTo(-92, my);
          ctx.bezierCurveTo(-30, my - 3.5, 30, my + 3.5, 92, my);
          ctx.strokeStyle = Math.abs(my) % 7 < 3.5 ? 'rgba(220, 78, 86, 0.36)' : 'rgba(55, 8, 12, 0.45)';
          ctx.lineWidth = 1.4;
          ctx.stroke();
        }
      }

      // Layer 7: White Tendons / Rib Edge / Peritoneum Band
      drawTendon(-5, regionId === 'chest' ? 7.2 : 5.8);
      drawTendon(4.5, 4.4);

      // Layer 8: Peripheral / Region Nerve
      drawPeripheralNerve(13.5);

      // Layer 9: Region Vein (wider for thigh/neck)
      ctx.save();
      const vy = 25.5;
      const veinThick = regionId === 'thigh' || regionId === 'neck' ? 12.5 : 10;
      ctx.strokeStyle = 'rgba(15, 6, 22, 0.6)';
      ctx.lineWidth = veinThick + 3;
      ctx.beginPath();
      ctx.moveTo(-90, vy + 2);
      ctx.bezierCurveTo(-30, vy + 5, 30, vy - 2, 90, vy + 1);
      ctx.stroke();

      const vGrad = ctx.createLinearGradient(0, vy - 8, 0, vy + 8);
      vGrad.addColorStop(0, '#2a3363');
      vGrad.addColorStop(0.32, '#6274ba');
      vGrad.addColorStop(0.68, '#384682');
      vGrad.addColorStop(1, '#1c2142');
      ctx.strokeStyle = vGrad;
      ctx.lineWidth = veinThick;
      ctx.beginPath();
      ctx.moveTo(-90, vy);
      ctx.bezierCurveTo(-30, vy + 3.5, 30, vy - 3.5, 90, vy - 1);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(191, 219, 254, 0.35)';
      ctx.lineWidth = 1.9;
      ctx.beginPath();
      ctx.moveTo(-85, vy - 2.4);
      ctx.bezierCurveTo(-30, vy + 1, 30, vy - 6, 85, vy - 3.4);
      ctx.stroke();

      if (sc?.hasVenous) {
        ctx.fillStyle = '#38020d';
        ctx.beginPath();
        ctx.ellipse(14, vy - 1.5, 9.2, 4.2, -0.15, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#7f1d38';
        ctx.lineWidth = 1.2;
        ctx.stroke();

        // Coagulation fibrin mesh visually forming over venous tear
        if (phys.clotProgress > 12) {
          const cf = phys.clotProgress / 100;
          ctx.fillStyle = `rgba(128, 12, 26, ${0.45 + cf * 0.5})`;
          ctx.beginPath();
          ctx.ellipse(14, vy - 1.5, 9.5 * cf, 4.6 * cf, -0.15, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = `rgba(254, 240, 138, ${cf * 0.85})`;
          ctx.lineWidth = 1.1;
          for (let k = -6; k <= 6; k += 3) {
            ctx.beginPath();
            ctx.moveTo(14 + k, vy - 5);
            ctx.lineTo(14 - k * 0.7, vy + 2);
            ctx.stroke();
          }
        }
      }
      ctx.restore();

      // Layer 10: Pulsing Region Artery (wider caliber on femoral/carotid/brachial!)
      ctx.save();
      const ay = -22;
      const baseArtW = regionId === 'thigh' ? 12.2 : regionId === 'neck' || regionId === 'upperArm' ? 10.8 : 9.2;
      const thick = baseArtW + arteryPulsePx;
      ctx.strokeStyle = 'rgba(28, 3, 6, 0.65)';
      ctx.lineWidth = thick + 4;
      ctx.beginPath();
      ctx.moveTo(-92, ay + 2.5);
      ctx.bezierCurveTo(-30, ay - 2, 30, ay + 4, 92, ay + 1);
      ctx.stroke();

      const aGrad = ctx.createLinearGradient(0, ay - 8, 0, ay + 8);
      aGrad.addColorStop(0, '#9e1120');
      aGrad.addColorStop(0.3, arteryPulsePx > 1.2 ? '#ff6b78' : '#f44353');
      aGrad.addColorStop(0.65, '#d61c2e');
      aGrad.addColorStop(1, '#750c16');
      ctx.strokeStyle = aGrad;
      ctx.lineWidth = thick;
      ctx.beginPath();
      ctx.moveTo(-92, ay);
      ctx.bezierCurveTo(-30, ay - 4.2, 30, ay + 1.5, 92, ay - 1.5);
      ctx.stroke();

      ctx.strokeStyle = `rgba(255, 225, 228, ${0.42 + wave * 0.34})`;
      ctx.lineWidth = 2.1;
      ctx.beginPath();
      ctx.moveTo(-88, ay - thick * 0.24);
      ctx.bezierCurveTo(-30, ay - 4.2 - thick * 0.24, 30, ay + 1.5 - thick * 0.24, 88, ay - 1.5 - thick * 0.24);
      ctx.stroke();

      if (sc?.hasArterial) {
        const gapY = 2.8 + (phys.arterialRate > 0.3 ? wave * 2.2 : 0);
        ctx.fillStyle = '#4a020a';
        ctx.beginPath();
        ctx.ellipse(-5, ay - 1.5, 6.2, gapY, 0.12, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#ff9aa2';
        ctx.lineWidth = 1.1;
        ctx.stroke();

        // Arterial pressurized spurt stream base
        if (phys.arterialRate > 0.3 && interv.gauzeLayers === 0 && !interv.personalBandageOn && !interv.woundPackingOn) {
          const jetLen = (15 + wave * 44) * Math.min(1.25, phys.arterialRate / 14);
          const jetGrad = ctx.createLinearGradient(-5, ay, -5 - jetLen * 0.2, ay - jetLen);
          jetGrad.addColorStop(0, 'rgba(255, 28, 42, 0.98)');
          jetGrad.addColorStop(0.6, 'rgba(255, 48, 58, 0.78)');
          jetGrad.addColorStop(1, 'rgba(255, 48, 58, 0)');
          ctx.strokeStyle = jetGrad;
          ctx.lineWidth = 2.2 + wave * 3.1;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(-5, ay - 2);
          ctx.quadraticCurveTo(-8, ay - jetLen * 0.6, -5 - jetLen * 0.2, ay - jetLen);
          ctx.stroke();
        }
      }
      ctx.restore();

      // Animated Air-Sucking Hemorrhagic Bubbles for Open Sucking Chest Wound!
      if (sc?.needsChestSeal && !interv.chestSealOn) {
        ctx.save();
        const inhale = Math.max(0, breath);
        for (let b = 0; b < 9; b++) {
          const angB = (b / 9) * Math.PI * 2 + animTime * 1.4;
          const radB = 10 + (b % 3) * 8 + inhale * 7;
          const bx = Math.cos(angB) * radB;
          const by = Math.sin(angB) * radB * 0.55;
          const br = 3.5 + (b % 3) * 2.2 + Math.sin(animTime * 6 + b) * 1.4;
          ctx.fillStyle = 'rgba(254, 205, 211, 0.65)';
          ctx.strokeStyle = 'rgba(225, 29, 72, 0.82)';
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.arc(bx, by, Math.max(1.5, br), 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
        ctx.restore();
      }

      // Wound cavity liquid pool & depth shadow
      const poolAlpha = sc?.isBurn || sc?.isFracture ? 0.08 : Math.min(0.72, 0.16 + phys.woundPoolLevel * 0.48);
      const poolGrad = ctx.createLinearGradient(0, 8, 0, 44);
      poolGrad.addColorStop(0, 'rgba(120, 5, 18, 0)');
      poolGrad.addColorStop(
        0.48,
        sc?.hasVenous && !sc?.hasArterial
          ? `rgba(74, 4, 18, ${poolAlpha})`
          : `rgba(145, 8, 22, ${poolAlpha * 0.85})`
      );
      poolGrad.addColorStop(1, 'rgba(55, 3, 12, 0.85)');
      ctx.fillStyle = poolGrad;
      ctx.fillRect(-95, 4, 190, 44);

      // Hemostatic Wound Packing Z-fold gauze stuffed inside cavity!
      if (interv.woundPackingOn) {
        ctx.save();
        for (let k = -54; k <= 54; k += 18) {
          ctx.fillStyle = '#f8fafc';
          ctx.strokeStyle = '#94a3b8';
          ctx.lineWidth = 1.3;
          ctx.beginPath();
          ctx.roundRect(k - 11, -30 + Math.abs(k) * 0.14, 24, 60 - Math.abs(k) * 0.28, 7);
          ctx.fill();
          ctx.stroke();
        }
        // Blood-tinged edges on packed hemostatic dressing
        const pkGrad = ctx.createRadialGradient(0, 0, 18, 0, 0, 68);
        pkGrad.addColorStop(0, 'rgba(254, 249, 195, 0.18)');
        pkGrad.addColorStop(0.72, 'rgba(220, 38, 38, 0.34)');
        pkGrad.addColorStop(1, 'rgba(153, 27, 27, 0.65)');
        ctx.fillStyle = pkGrad;
        ctx.fillRect(-75, -36, 150, 72);
        ctx.fillStyle = '#0f172a';
        ctx.font = 'bold 10px "Segoe UI", Arial';
        ctx.textAlign = 'center';
        ctx.fillText('דחיסת פצע המוסטטית ✓', 0, 3);
        ctx.restore();
      }

      ctx.strokeStyle = 'rgba(18, 2, 5, 0.62)';
      ctx.lineWidth = 7.5;
      traceWoundPath(88, 43);
      ctx.stroke();

      ctx.restore(); // End muscle clip
      ctx.restore(); // End wound transform

      // Floating callout alert for sucking chest wound if unsealed
      if (sc?.needsChestSeal && !interv.chestSealOn) {
        ctx.save();
        ctx.fillStyle = 'rgba(153, 27, 27, 0.9)';
        ctx.strokeStyle = '#fca5a5';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.roundRect(WOUND_X - 132, WOUND_Y - 108, 264, 26, 10);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#fef2f2';
        ctx.font = 'bold 11.5px "Segoe UI", Arial';
        ctx.textAlign = 'center';
        ctx.fillText('💨 פצע חזה יונק! הנח חבישה אוטמת 3-צדדית', WOUND_X, WOUND_Y - 91);
        ctx.restore();
      }

      // 3. Rivulets down skin
      ctx.save();
      ctx.lineCap = 'round';
      for (const r of vs.rivulets) {
        ctx.strokeStyle =
          r.type === 'arterial' ? `rgba(215, 16, 30, ${r.alpha})` : `rgba(88, 6, 22, ${r.alpha})`;
        ctx.lineWidth = r.width;
        ctx.beginPath();
        ctx.moveTo(r.fx, r.fy);
        ctx.quadraticCurveTo(r.fx + Math.sin(r.fx) * 5, r.fy + r.len * 0.55, r.fx + Math.cos(r.fx) * 4, r.fy + r.len);
        ctx.stroke();
        ctx.fillStyle = ctx.strokeStyle;
        ctx.beginPath();
        ctx.arc(r.fx + Math.cos(r.fx) * 4, r.fy + r.len, r.width * 0.72, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // 4. CAT Placement Guide Zone (limbs only)
      if (interv.catMode && !interv.catPlaced && regionMeta.canUseCat) {
        ctx.save();
        const pulse = 0.45 + 0.35 * Math.sin(animTime * 6);
        ctx.fillStyle = `rgba(245, 158, 11, ${0.14 + pulse * 0.14})`;
        ctx.strokeStyle = `rgba(251, 191, 36, ${0.65 + pulse * 0.3})`;
        ctx.lineWidth = 2.2;
        ctx.setLineDash([6, 4]);
        ctx.beginPath();
        ctx.roundRect(560, 148, 130, 232, 14);
        ctx.fill();
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = '#fef3c7';
        ctx.font = 'bold 12.5px "Segoe UI", Arial';
        ctx.textAlign = 'center';
        ctx.fillText('לחץ כאן להנחת CAT', 625, 140);
        ctx.font = '11px "Segoe UI", Arial';
        ctx.fillText(regionCfg.catGuideSub, 625, 396);
        ctx.restore();
      }

      // 5. Applied Equipment Overlays
      // 5a. Impaled Metal Rod + Stabilization Gauze Rolls
      if (sc?.hasImpaledObject) {
        ctx.save();
        ctx.translate(WOUND_X, WOUND_Y);
        // Stabilization gauze rolls flanking the impaled rod!
        if (interv.impaledStabilized || interv.gauzeLayers > 0) {
          [-46, 46].forEach((gx) => {
            ctx.fillStyle = '#f1f5f9';
            ctx.strokeStyle = '#94a3b8';
            ctx.lineWidth = 1.6;
            ctx.beginPath();
            ctx.roundRect(gx - 22, -48, 44, 96, 18);
            ctx.fill();
            ctx.stroke();
          });
          // Criss-crossing stabilization tape strips
          ctx.strokeStyle = 'rgba(226, 232, 240, 0.85)';
          ctx.lineWidth = 10;
          ctx.beginPath();
          ctx.moveTo(-88, -32);
          ctx.lineTo(88, -32);
          ctx.moveTo(-88, 32);
          ctx.lineTo(88, 32);
          ctx.stroke();
        }
        // Embedded metal rebar rod protruding diagonally
        ctx.save();
        ctx.rotate(-0.42);
        // Cast shadow
        ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
        ctx.beginPath();
        ctx.roundRect(-8, -118, 22, 132, 5);
        ctx.fill();
        // Steel body
        const rodGrad = ctx.createLinearGradient(-11, 0, 11, 0);
        rodGrad.addColorStop(0, '#334155');
        rodGrad.addColorStop(0.35, '#cbd5e1');
        rodGrad.addColorStop(0.7, '#64748b');
        rodGrad.addColorStop(1, '#1e293b');
        ctx.fillStyle = rodGrad;
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.roundRect(-11, -124, 22, 136, 4);
        ctx.fill();
        ctx.stroke();
        // Metallic rebar ridges
        ctx.strokeStyle = 'rgba(15, 23, 42, 0.55)';
        ctx.lineWidth = 2;
        for (let ry = -112; ry <= -6; ry += 14) {
          ctx.beginPath();
          ctx.moveTo(-10, ry);
          ctx.lineTo(10, ry + 5);
          ctx.stroke();
        }
        // Blood collar at entry point
        ctx.fillStyle = 'rgba(153, 27, 27, 0.86)';
        ctx.beginPath();
        ctx.ellipse(0, 8, 16, 7, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        // Status tag
        ctx.fillStyle = interv.impaledStabilized ? 'rgba(6, 95, 70, 0.92)' : 'rgba(153, 27, 27, 0.92)';
        ctx.strokeStyle = interv.impaledStabilized ? '#6ee7b7' : '#fca5a5';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.roundRect(-108, -148, 216, 26, 9);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 11px "Segoe UI", Arial';
        ctx.textAlign = 'center';
        ctx.fillText(
          interv.impaledStabilized
            ? '✓ גוף זר מקובע משני הצדדים בגזות'
            : '⛔ גוף זר נעוץ — לעולם אל תשלוף!',
          0,
          -131
        );
        ctx.restore();
      }

      // 5b. 3-Sided Vented Chest Seal Patch
      if (interv.chestSealOn) {
        ctx.save();
        ctx.translate(WOUND_X, WOUND_Y);
        // Translucent hydrocolloid occlusive dressing
        ctx.fillStyle = 'rgba(186, 230, 253, 0.42)';
        ctx.beginPath();
        ctx.roundRect(-112, -88, 224, 176, 16);
        ctx.fill();

        // 3 Sealed adhesive tape borders (Top, Right, Bottom — Left edge left OPEN as 1-way flutter valve!)
        ctx.strokeStyle = 'rgba(248, 250, 252, 0.92)';
        ctx.lineWidth = 10;
        ctx.lineCap = 'square';
        ctx.beginPath();
        ctx.moveTo(-110, -86);
        ctx.lineTo(110, -86);
        ctx.lineTo(110, 86);
        ctx.lineTo(-110, 86);
        ctx.stroke();

        // Dashed open 4th side (vent channel)
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 2.6;
        ctx.setLineDash([7, 5]);
        ctx.beginPath();
        ctx.moveTo(-110, -76);
        ctx.lineTo(-110, 76);
        ctx.stroke();
        ctx.setLineDash([]);

        // Central 4-channel Vented Valve Dome
        ctx.fillStyle = 'rgba(14, 116, 144, 0.85)';
        ctx.strokeStyle = '#7dd3fc';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, 28, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#e0f2fe';
        ctx.font = 'bold 10px "Segoe UI", Arial';
        ctx.textAlign = 'center';
        ctx.fillText('VENT', 0, 4);

        // Seal badge
        ctx.fillStyle = 'rgba(6, 78, 59, 0.92)';
        ctx.beginPath();
        ctx.roundRect(-102, -118, 204, 24, 8);
        ctx.fill();
        ctx.fillStyle = '#a7f3d0';
        ctx.font = 'bold 11px "Segoe UI", Arial';
        ctx.fillText('חבישה אוטמת 3-צדדית (Chest Seal) ✓', 0, -102);

        // Vent flutter label on open side
        ctx.fillStyle = '#7dd3fc';
        ctx.font = 'bold 10px "Segoe UI", Arial';
        ctx.textAlign = 'right';
        ctx.fillText('← צד 4 פתוח (שסתום)', -118, 4);
        ctx.restore();
      }

      // 5c. Gauze layers (skip full cover when impaled rod is present — bolsters drawn above!)
      if (interv.gauzeLayers > 0 && !sc?.hasImpaledObject && !interv.chestSealOn) {
        ctx.save();
        ctx.translate(WOUND_X, WOUND_Y);
        for (let layer = 0; layer < interv.gauzeLayers; layer++) {
          ctx.save();
          ctx.rotate(-0.07 + layer * 0.06);
          ctx.translate(layer * 3, -layer * 3);
          const w = 186;
          const h = 128;
          ctx.fillStyle = 'rgba(0,0,0,0.28)';
          ctx.beginPath();
          ctx.roundRect(-w / 2 + 4, -h / 2 + 5, w, h, 8);
          ctx.fill();
          ctx.fillStyle = '#f8fafc';
          ctx.beginPath();
          ctx.roundRect(-w / 2, -h / 2, w, h, 8);
          ctx.fill();
          ctx.strokeStyle = '#cbd5e1';
          ctx.lineWidth = 1.4;
          ctx.stroke();
          ctx.save();
          ctx.clip();
          ctx.strokeStyle = 'rgba(148, 163, 184, 0.24)';
          ctx.lineWidth = 0.8;
          for (let gx = -w / 2; gx < w / 2; gx += 7) {
            ctx.beginPath();
            ctx.moveTo(gx, -h / 2);
            ctx.lineTo(gx, h / 2);
            ctx.stroke();
          }
          for (let gy = -h / 2; gy < h / 2; gy += 7) {
            ctx.beginPath();
            ctx.moveTo(-w / 2, gy);
            ctx.lineTo(w / 2, gy);
            ctx.stroke();
          }
          if (layer === interv.gauzeLayers - 1 && phys.gauzeSaturation > 0.02) {
            const rad = 18 + phys.gauzeSaturation * 88;
            const stain = ctx.createRadialGradient(0, 0, 6, 0, 0, rad);
            stain.addColorStop(0, sc?.hasArterial ? 'rgba(205, 16, 30, 0.94)' : 'rgba(98, 8, 26, 0.94)');
            stain.addColorStop(0.65, sc?.hasArterial ? 'rgba(225, 36, 48, 0.72)' : 'rgba(120, 16, 36, 0.72)');
            stain.addColorStop(1, 'rgba(220, 38, 38, 0)');
            ctx.fillStyle = stain;
            ctx.beginPath();
            ctx.ellipse(0, 0, rad * 1.15, rad * 0.82, 0.1, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
          ctx.restore();
        }
        ctx.restore();
      }

      // 5d. Personal Bandage
      if (interv.personalBandageOn && !sc?.hasImpaledObject) {
        ctx.save();
        ctx.translate(WOUND_X, WOUND_Y);
        [-54, -18, 18, 54].forEach((wx) => {
          const bGrad = ctx.createLinearGradient(0, -108, 0, 108);
          bGrad.addColorStop(0, '#505c44');
          bGrad.addColorStop(0.25, '#7c8b6a');
          bGrad.addColorStop(0.55, '#8c9c78');
          bGrad.addColorStop(0.85, '#647255');
          bGrad.addColorStop(1, '#3e4735');
          ctx.fillStyle = bGrad;
          ctx.beginPath();
          ctx.roundRect(wx - 22, -102, 44, 206, 7);
          ctx.fill();
          ctx.strokeStyle = 'rgba(30, 38, 25, 0.45)';
          ctx.lineWidth = 1.2;
          ctx.stroke();
        });
        ctx.fillStyle = '#e5e7eb';
        ctx.strokeStyle = '#475569';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.roundRect(-26, -18, 52, 36, 6);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#334155';
        ctx.font = 'bold 9.5px "Segoe UI", Arial';
        ctx.textAlign = 'center';
        ctx.fillText('תחבושת', 0, -2);
        ctx.fillText('אישית', 0, 10);
        if (phys.arterialRate > 1.0) {
          const soak = Math.min(0.85, 0.25 + phys.gauzeSaturation * 0.65);
          const sGrad = ctx.createRadialGradient(0, 0, 8, 0, 0, 64);
          sGrad.addColorStop(0, `rgba(220, 18, 32, ${soak})`);
          sGrad.addColorStop(1, 'rgba(220, 18, 32, 0)');
          ctx.fillStyle = sGrad;
          ctx.beginPath();
          ctx.arc(0, 0, 64, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      // 5e. Padded Orthopedic Splint Rails (when interventions.splintOn)
      if (interv.splintOn) {
        ctx.save();
        const topRailY = regionId === 'thigh' ? 104 : 138;
        const botRailY = regionId === 'thigh' ? 396 : 362;
        [topRailY, botRailY].forEach((ry) => {
          const rGrad = ctx.createLinearGradient(0, ry, 0, ry + 24);
          rGrad.addColorStop(0, '#f59e0b');
          rGrad.addColorStop(0.5, '#fbbf24');
          rGrad.addColorStop(1, '#b45309');
          ctx.fillStyle = rGrad;
          ctx.strokeStyle = '#78350f';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.roundRect(120, ry, 640, 22, 8);
          ctx.fill();
          ctx.stroke();
        });
        // Velcro immobilization straps across limb
        [220, 650].forEach((sx) => {
          ctx.fillStyle = 'rgba(30, 41, 59, 0.88)';
          ctx.strokeStyle = '#64748b';
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.roundRect(sx - 15, topRailY - 4, 30, botRailY - topRailY + 30, 6);
          ctx.fill();
          ctx.stroke();
        });
        ctx.fillStyle = 'rgba(120, 53, 15, 0.92)';
        ctx.beginPath();
        ctx.roundRect(345, botRailY - 1, 185, 24, 7);
        ctx.fill();
        ctx.fillStyle = '#fef3c7';
        ctx.font = 'bold 11px "Segoe UI", Arial';
        ctx.textAlign = 'center';
        ctx.fillText('🦴 סד קיבוע מרופד (Splint) ✓', 437, botRailY + 15);
        ctx.restore();
      }

      // 5f. CAT Tourniquet
      if (interv.catPlaced) {
        ctx.save();
        const x = interv.catX;
        const pinch = interv.catWindlassTurns * 3.5;
        const topY = (regionId === 'thigh' ? 112 : 152) + pinch;
        const botY = (regionId === 'thigh' ? 408 : 368) - pinch;
        const h = botY - topY;
        ctx.fillStyle = 'rgba(0,0,0,0.48)';
        ctx.beginPath();
        ctx.roundRect(x - 24, topY + 2, 52, h + 4, 8);
        ctx.fill();

        const bandGrad = ctx.createLinearGradient(0, topY, 0, botY);
        bandGrad.addColorStop(0, '#111827');
        bandGrad.addColorStop(0.35, '#27303f');
        bandGrad.addColorStop(0.7, '#1f2937');
        bandGrad.addColorStop(1, '#0b0f19');
        ctx.fillStyle = bandGrad;
        ctx.beginPath();
        ctx.roundRect(x - 22, topY, 44, h, 7);
        ctx.fill();
        ctx.strokeStyle = '#475569';
        ctx.lineWidth = 1.4;
        ctx.stroke();

        ctx.fillStyle = '#dc2626';
        ctx.beginPath();
        ctx.roundRect(x - 14, botY - 8, 28, 22, 4);
        ctx.fill();

        ctx.fillStyle = '#f8fafc';
        ctx.beginPath();
        ctx.roundRect(x - 19, topY + 14, 38, 26, 3);
        ctx.fill();
        ctx.fillStyle = '#0f172a';
        ctx.font = 'bold 8.5px Arial';
        ctx.textAlign = 'center';
        ctx.fillText('TIME', x, topY + 24);
        ctx.fillStyle = interv.catTimeStamped ? '#059669' : '#dc2626';
        ctx.font = 'bold 9.5px Arial';
        ctx.fillText(interv.catTimeStamped || '--:--', x, topY + 35);

        ctx.fillStyle = '#334155';
        ctx.beginPath();
        ctx.roundRect(x - 17, 232, 34, 58, 5);
        ctx.fill();
        ctx.strokeStyle = '#64748b';
        ctx.stroke();

        ctx.save();
        ctx.translate(x, 261);
        ctx.rotate(interv.catWindlassTurns * 0.92 + 0.35);
        ctx.fillStyle = '#1e293b';
        ctx.beginPath();
        ctx.roundRect(-5.5, -38, 11, 76, 5);
        ctx.fill();
        ctx.strokeStyle = interv.catWindlassTurns === 3 ? '#10b981' : '#f59e0b';
        ctx.lineWidth = 1.6;
        ctx.stroke();
        ctx.restore();
        ctx.restore();
      }

      // 5g. Triangular Bandage Sling
      if (interv.triangleOn) {
        ctx.save();
        ctx.strokeStyle = 'rgba(226, 232, 240, 0.78)';
        ctx.lineWidth = 16;
        ctx.beginPath();
        ctx.moveTo(220, 325);
        ctx.lineTo(310, 40);
        ctx.moveTo(645, 360);
        ctx.lineTo(540, 40);
        ctx.stroke();

        const slingGrad = ctx.createLinearGradient(0, 295, 0, 412);
        slingGrad.addColorStop(0, '#f1f5f9');
        slingGrad.addColorStop(0.5, '#e2e8f0');
        slingGrad.addColorStop(1, '#cbd5e1');
        ctx.fillStyle = slingGrad;
        ctx.strokeStyle = '#94a3b8';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(195, 304);
        ctx.quadraticCurveTo(435, 336, 680, 344);
        ctx.lineTo(665, 392);
        ctx.quadraticCurveTo(430, 412, 205, 352);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#1e293b';
        ctx.font = 'bold 11px "Segoe UI", Arial';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('מתלה משולש בד — קיבוע והגבהה ✓', 436, 366);
        ctx.restore();
      }

      // 5h. Direct Pressure Hands
      if (interv.pressureStrength > 0.05) {
        ctx.save();
        ctx.translate(WOUND_X, WOUND_Y);
        ctx.globalAlpha = Math.min(0.92, interv.pressureStrength);
        const ringR = 54 + Math.sin(animTime * 7) * 6;
        ctx.strokeStyle = interv.glovesOn ? 'rgba(56, 189, 248, 0.78)' : 'rgba(239, 68, 68, 0.85)';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.arc(0, 0, ringR, 0, Math.PI * 2);
        ctx.stroke();

        ctx.fillStyle = interv.glovesOn ? '#38bdf8' : '#e5b293';
        ctx.strokeStyle = interv.glovesOn ? '#0284c7' : '#b45309';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(-48, -32, 96, 62, 22);
        ctx.fill();
        ctx.stroke();
        for (let i = -1.5; i <= 1.5; i++) {
          ctx.beginPath();
          ctx.roundRect(i * 21 - 8.5, -56, 17, 36, 8);
          ctx.fill();
          ctx.stroke();
        }
        ctx.fillStyle = interv.glovesOn ? '#082f49' : '#450a0a';
        ctx.font = 'bold 11.5px "Segoe UI", Arial';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(interv.glovesOn ? 'לחץ ישיר' : 'ללא כפפות!', 0, 2);
        ctx.restore();
      }

      // Layer highlight outline
      const hl = vs.hoveredLayer || vs.selectedLayerId;
      if (hl && !interv.personalBandageOn) {
        ctx.save();
        ctx.translate(WOUND_X, WOUND_Y);
        ctx.rotate(-0.085);
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 3;
        ctx.shadowColor = '#38bdf8';
        ctx.shadowBlur = 12;
        if (hl === 'epidermis') {
          traceWoundPath(120, 68);
          ctx.stroke();
        } else if (hl === 'dermis') {
          traceWoundPath(114, 62);
          ctx.stroke();
        } else if (hl === 'subcutaneous') {
          traceWoundPath(105, 54);
          ctx.stroke();
        } else if (hl === 'fascia') {
          traceWoundPath(94, 47);
          ctx.stroke();
        } else if (hl === 'muscle') {
          traceWoundPath(86, 41);
          ctx.stroke();
        } else if (hl === 'artery') {
          ctx.beginPath();
          ctx.roundRect(-86, -31, 172, 19, 9);
          ctx.stroke();
        } else if (hl === 'vein') {
          ctx.beginPath();
          ctx.roundRect(-86, 16, 172, 19, 9);
          ctx.stroke();
        } else if (hl === 'tendon') {
          ctx.beginPath();
          ctx.roundRect(-86, -11, 172, 22, 8);
          ctx.stroke();
        } else if (hl === 'nerve') {
          ctx.beginPath();
          ctx.roundRect(-86, 8, 172, 12, 6);
          ctx.stroke();
        } else if (hl === 'capillaries') {
          ctx.beginPath();
          ctx.arc(44, -49, 20, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.restore();
      }

      // Region-Localized 10-Layer Callout Labels
      if (vs.showLabels && !interv.personalBandageOn) {
        const pins = getLocalizedCalloutPins(regionId);
        ctx.save();
        for (const p of pins) {
          const active = vs.hoveredLayer === p.id || vs.selectedLayerId === p.id;
          const color = ANATOMY_MAP[p.id]?.color || '#38bdf8';
          ctx.strokeStyle = active ? '#38bdf8' : 'rgba(203, 213, 225, 0.48)';
          ctx.lineWidth = active ? 2 : 1.1;
          ctx.beginPath();
          ctx.moveTo(p.lx, p.ly + (p.ly < 250 ? 12 : -12));
          ctx.lineTo(p.tx, p.ty);
          ctx.stroke();

          ctx.fillStyle = color;
          ctx.beginPath();
          ctx.arc(p.tx, p.ty, active ? 4.4 : 3.1, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#fff';
          ctx.lineWidth = 1;
          ctx.stroke();

          ctx.font = 'bold 11px "Segoe UI", Arial';
          const tw = ctx.measureText(p.label).width;
          const pw = tw + 22;
          const ph = 23;
          ctx.fillStyle = active ? 'rgba(14, 116, 144, 0.96)' : 'rgba(10, 17, 32, 0.88)';
          ctx.strokeStyle = active ? '#7dd3fc' : 'rgba(148, 163, 184, 0.4)';
          ctx.lineWidth = active ? 1.8 : 1;
          ctx.beginPath();
          ctx.roundRect(p.lx - pw / 2, p.ly - ph / 2, pw, ph, 11.5);
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = color;
          ctx.beginPath();
          ctx.arc(p.lx + pw / 2 - 9, p.ly, 3.8, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = '#f8fafc';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(p.label, p.lx - 4, p.ly + 0.5);
        }
        ctx.restore();
      }

      ctx.restore(); // END REGION LOCAL SPACE

      // World-space ballistic blood droplets & clot-burst particles
      ctx.save();
      for (const p of vs.particles) {
        const fade = Math.max(0, 1 - p.life / p.maxLife);
        if (p.type === 'arterial') {
          ctx.strokeStyle = `rgba(255, 24, 38, ${0.93 * fade})`;
          ctx.lineWidth = p.r * 1.15;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(p.x - p.vx * 0.022, p.y - p.vy * 0.022);
          ctx.stroke();
        } else if (p.type === 'clot_burst') {
          ctx.fillStyle = `rgba(185, 28, 28, ${0.95 * fade})`;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillStyle = `rgba(92, 6, 22, ${0.9 * fade})`;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();

      ctx.restore(); // END ZOOM

      // Stage-level Gold/Silver Thermal Mylar Blanket Border & Badge (when interventions.thermalBlanketOn)
      if (interv.thermalBlanketOn) {
        ctx.save();
        const foilGrad = ctx.createLinearGradient(0, 0, LOGICAL_W, LOGICAL_H);
        foilGrad.addColorStop(0, '#fde047');
        foilGrad.addColorStop(0.32, '#e2e8f0');
        foilGrad.addColorStop(0.65, '#f59e0b');
        foilGrad.addColorStop(1, '#fef08a');
        ctx.strokeStyle = foilGrad;
        ctx.lineWidth = 6;
        ctx.strokeRect(4, 4, LOGICAL_W - 8, LOGICAL_H - 8);

        ctx.fillStyle = 'rgba(120, 53, 15, 0.9)';
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.roundRect(16, LOGICAL_H - 54, 246, 24, 8);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#fef9c3';
        ctx.font = 'bold 11px "Segoe UI", Arial';
        ctx.textAlign = 'center';
        ctx.fillText('🛡️ שמיכת מילוט תרמית — מניעת היפותרמיה ✓', 139, LOGICAL_H - 38);
        ctx.restore();
      }

      // Burn Cooling Active Badge
      if (sc?.isBurn && interv.burnCooled) {
        ctx.save();
        ctx.fillStyle = 'rgba(12, 74, 110, 0.9)';
        ctx.strokeStyle = '#7dd3fc';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.roundRect(LOGICAL_W - 246, LOGICAL_H - 54, 230, 24, 8);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#e0f2fe';
        ctx.font = 'bold 11px "Segoe UI", Arial';
        ctx.textAlign = 'center';
        ctx.fillText('💧 קירור כוויה במים פושרים פעיל ✓', LOGICAL_W - 131, LOGICAL_H - 38);
        ctx.restore();
      }

      ctx.restore(); // END LOGICAL SCALE
    }

    rafId = requestAnimationFrame(renderFrame);
    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, [physiologyRef, interventionsRef]);

  const handlePointerDown = (e) => {
    const pt = screenToLocal(e.clientX, e.clientY);
    pointerDownRef.current = { x: e.clientX, y: e.clientY };

    if (interventionsRef.current?.catMode && !interventionsRef.current?.catPlaced) {
      ignoreNextUpRef.current = true;
      onAttemptCatPlacement(pt.x, pt.y);
      return;
    }

    const distWound = Math.hypot((pt.x - WOUND_X) / 1.4, pt.y - WOUND_Y);
    if (distWound < 92) {
      if (pressTimerRef.current) clearTimeout(pressTimerRef.current);
      pressTimerRef.current = setTimeout(() => {
        isHoldingRef.current = true;
        onCanvasPressChange(true);
      }, 170);
    }
  };

  const handlePointerUp = (e) => {
    if (pressTimerRef.current) {
      clearTimeout(pressTimerRef.current);
      pressTimerRef.current = null;
    }
    if (ignoreNextUpRef.current) {
      ignoreNextUpRef.current = false;
      pointerDownRef.current = null;
      return;
    }
    if (isHoldingRef.current) {
      isHoldingRef.current = false;
      onCanvasPressChange(false);
      pointerDownRef.current = null;
      return;
    }
    if (!pointerDownRef.current || interventionsRef.current?.catMode) return;
    const moved = Math.hypot(e.clientX - pointerDownRef.current.x, e.clientY - pointerDownRef.current.y);
    if (moved < 10) {
      const pt = screenToLocal(e.clientX, e.clientY);
      const pinId = hitTestCalloutPill(pt.x, pt.y);
      const hit = pinId || hitTestLayer(pt.x, pt.y);
      if (hit) onSelectLayer(hit);
    }
    pointerDownRef.current = null;
  };

  const handlePointerMove = (e) => {
    const pt = screenToLocal(e.clientX, e.clientY);
    if (interventionsRef.current?.catMode && !interventionsRef.current?.catPlaced) {
      if (lastHoverEmitRef.current.layer !== null) {
        lastHoverEmitRef.current.layer = null;
        viewStateRef.current.hoveredLayer = null;
        setHoveredLayer(null);
      }
      return;
    }

    const pinId = hitTestCalloutPill(pt.x, pt.y);
    const layer = pinId || hitTestLayer(pt.x, pt.y);
    viewStateRef.current.hoveredLayer = layer;

    const now = performance.now();
    const prev = lastHoverEmitRef.current;
    const layerChanged = layer !== prev.layer;
    if (layerChanged) {
      prev.layer = layer;
      setHoveredLayer(layer);
    }

    if (layer && canvasRef.current) {
      const rect = canvasRef.current.parentElement.getBoundingClientRect();
      const nx = Math.min(rect.width - 220, Math.max(10, e.clientX - rect.left + 12));
      const ny = Math.max(10, e.clientY - rect.top - 34);
      if (layerChanged || (now - prev.ts > 38 && (Math.abs(nx - prev.x) >= 3 || Math.abs(ny - prev.y) >= 3))) {
        prev.ts = now;
        prev.x = nx;
        prev.y = ny;
        setTooltipPos({ x: nx, y: ny });
      }
    }
  };

  const handlePointerLeave = () => {
    if (pressTimerRef.current) {
      clearTimeout(pressTimerRef.current);
      pressTimerRef.current = null;
    }
    if (isHoldingRef.current) {
      isHoldingRef.current = false;
      onCanvasPressChange(false);
    }
    viewStateRef.current.hoveredLayer = null;
    if (lastHoverEmitRef.current.layer !== null) {
      lastHoverEmitRef.current.layer = null;
      setHoveredLayer(null);
    }
  };

  const phys = physiologyRef.current;
  const bleedRate = phys ? phys.totalBleedRate : 0;
  const stopped = phys ? phys.bleedingStopped : false;
  const externalOnlyStopped = Boolean(phys?.externalBleedingStopped && scenario?.isInternalBleed && !stopped);
  const selectedLayer = selectedLayerId ? ANATOMY_MAP[selectedLayerId] : null;
  const catPressure = CAT_OCCLUSION_MMHG[interventions.catWindlassTurns] || 0;
  const regionMeta = BODY_REGIONS[bodyRegionId] || BODY_REGIONS.forearm;
  const regionCfg = REGION_MACRO_CONFIG[bodyRegionId] || REGION_MACRO_CONFIG.forearm;

  return (
    <div className="panel macro-panel">
      <div className="macro-canvas-wrapper">
        <canvas
          ref={canvasRef}
          className="macro-canvas"
          style={{
            cursor: interventions.catMode && !interventions.catPlaced ? 'crosshair' : hoveredLayer ? 'pointer' : 'default',
          }}
          onPointerDown={handlePointerDown}
          onPointerUp={handlePointerUp}
          onPointerMove={handlePointerMove}
          onPointerLeave={handlePointerLeave}
          onPointerCancel={handlePointerLeave}
        />

        {/* Top Floating Controls */}
        <div className="macro-overlay-top">
          <div className="macro-toolbar">
            {onSwitchToFullBody && (
              <button type="button" className="mini-chip on" onClick={onSwitchToFullBody}>
                <User size={12} /> חזור לתצוגת גוף מלא ({gender === 'male' ? 'זכר' : 'נקבה'})
              </button>
            )}
            <button type="button" className={`mini-chip ${showLabels ? 'on' : ''}`} onClick={() => setShowLabels((v) => !v)}>
              <Tag size={12} /> תוויות (10)
            </button>
            <button type="button" className={`mini-chip ${zoomed ? 'on' : ''}`} onClick={() => setZoomed((v) => !v)}>
              {zoomed ? <ZoomOut size={12} /> : <ZoomIn size={12} />} {zoomed ? 'מבט מלא' : 'זום לפצע'}
            </button>
            <button type="button" className="mini-chip xray-accent" onClick={() => onOpenXRay(selectedLayerId || 'artery')}>
              <Scan size={12} /> סורק X-Ray גוף מלא
            </button>
          </div>

          <div className={`bleed-pill ${stopped ? 'ok' : externalOnlyStopped || bleedRate < 6 ? 'slow' : 'crit'}`}>
            <span className="pulse-dot" />
            <span>
              {stopped
                ? 'הדימום נעצר בהצלחה ✓'
                : externalOnlyStopped
                ? `${regionMeta.shortHe}: חיצוני נעצר — דימום פנימי פעיל! (~${(phys?.internalRate || 0).toFixed(1)} מ"ל/שנ')`
                : scenario?.isBurn
                ? `${regionMeta.shortHe}: ${interventions.burnCooled ? 'כוויה מקוררת ✓ — מנע היפותרמיה' : 'כוויה תרמית פעילה — קרר במים פושרים'}`
                : `${regionMeta.shortHe}: ${scenario?.shortTitle || ''} (~${bleedRate.toFixed(1)} מ"ל/שנ')`}
            </span>
          </div>
        </div>

        {/* Hover Tooltip */}
        {hoveredLayer && !interventions.personalBandageOn && (
          <div className="anatomy-tooltip" style={{ left: tooltipPos.x, top: tooltipPos.y }}>
            {regionCfg.labels[hoveredLayer] || ANATOMY_MAP[hoveredLayer]?.nameHe} — לחץ לחקירה
          </div>
        )}

        {/* Interactive CAT Control Bar (with Keyboard-Accessible Fallback Button!) */}
        {(interventions.catMode || interventions.catPlaced) && (
          <div className="cat-control-bar visible">
            <div className="cat-bar-text">
              <strong style={{ color: '#fcd34d' }}>
                {interventions.catPlaced
                  ? `חוסם עורקים CAT (לחץ חסימה: ~${catPressure} ממ"כ):`
                  : `בחירת מיקום אנטומי ל-CAT (${regionMeta.shortHe}):`}
              </strong>{' '}
              <span>
                {!interventions.catPlaced
                  ? regionCfg.catHint
                  : interventions.catWindlassTurns < 3
                  ? 'סובב את מקל ההידוק עד עצירה מוחלטת של התזת הדם!'
                  : interventions.catTimeStamped
                  ? `מהודק ונעול + שעת הנחה (${interventions.catTimeStamped}) ✓`
                  : 'הדימום נעצר! כעת חובה לרשום את שעת ההנחה ←'}
              </span>
            </div>

            {interventions.catMode && !interventions.catPlaced && regionMeta.canUseCat && (
              <div className="cat-controls-group">
                <button
                  type="button"
                  className="cat-btn"
                  onClick={() => onAttemptCatPlacement(625, 262)}
                  aria-label="הנח חוסם עורקים CAT במיקום פרוקסימלי תקין באמצעות מקלדת"
                >
                  <Crosshair size={13} style={{ verticalAlign: 'middle', marginLeft: 4 }} />
                  הנח CAT במיקום פרוקסימלי תקין
                </button>
              </div>
            )}

            {interventions.catPlaced && (
              <div className="cat-controls-group">
                <button
                  type="button"
                  className="cat-btn"
                  disabled={interventions.catWindlassTurns >= 3}
                  onClick={() => onAdjustWindlass(1)}
                >
                  ↻ הדק מקל ({interventions.catWindlassTurns}/3)
                </button>
                <button
                  type="button"
                  className="cat-btn"
                  disabled={interventions.catWindlassTurns <= 0}
                  onClick={() => onAdjustWindlass(-1)}
                >
                  ↺ שחרר
                </button>
                <button
                  type="button"
                  className={`cat-btn time-btn ${interventions.catTimeStamped ? 'stamped' : ''}`}
                  onClick={onStampCatTime}
                >
                  {interventions.catTimeStamped ? `✓ שעה: ${interventions.catTimeStamped}` : '🕒 רשום שעת הנחה'}
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* 10 Clickable Anatomical Layer Explorer Pills */}
      <div className="layers-strip">
        <div className="layers-strip-header">
          <span>🔬 חקירת 10 השכבות האנטומיות ב{regionMeta.shortHe} (לחץ על רקמה בציור או כאן):</span>
          <span style={{ color: '#38bdf8' }}>
            {mode === 'learn' ? 'מצב לימוד פעיל — כולל הסברי פיזיולוגיה' : 'חקירת אנטומיה זמינה'}
          </span>
        </div>
        <div className="layer-pills">
          {ANATOMY_LAYERS.map((layer) => (
            <button
              key={layer.id}
              type="button"
              className={`layer-pill ${selectedLayerId === layer.id ? 'selected' : ''}`}
              onClick={() => onSelectLayer(layer.id)}
            >
              <span className="layer-swatch" style={{ background: layer.color }} />
              {regionCfg.labels[layer.id] || layer.nameHe.split(' (')[0]}
            </button>
          ))}
        </div>
      </div>

      {/* Selected Layer Compact Info Card */}
      {selectedLayer && (
        <div className="anatomy-card">
          <div className="anatomy-card-head">
            <div className="anatomy-card-title">
              <span className="layer-swatch" style={{ background: selectedLayer.color, width: 13, height: 13 }} />
              <span>{selectedLayer.nameHe}</span>
              <span className="anatomy-card-latin">({selectedLayer.latin}) • עומק: {selectedLayer.depthMm}</span>
            </div>
            <div style={{ display: 'flex', gap: 6 }}>
              <button type="button" className="mini-chip xray-accent" onClick={() => onOpenXRay(selectedLayer.id)}>
                <Eye size={12} /> פתח בסורק X-Ray
              </button>
              <button type="button" className="mini-chip" onClick={() => onSelectLayer(null)}>✕</button>
            </div>
          </div>
          <div className="anatomy-grid">
            <div className="anatomy-fact">
              <h5>📌 אנטומיה ופיזיולוגיה</h5>
              <p>{selectedLayer.anatomyDetails}</p>
            </div>
            <div className="anatomy-fact">
              <h5>🩸 מאפייני פגיעה ודימום</h5>
              <p>{selectedLayer.injuryCharacteristics}</p>
            </div>
            <div className="anatomy-fact">
              <h5>🚑 הנחיות למע"ר</h5>
              <p>{selectedLayer.firstAidGuidance}</p>
              {selectedLayer.redFlags?.[0] && (
                <div className="red-flag-inline">
                  <AlertTriangle size={12} /> {selectedLayer.redFlags[0]}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
