import React, { useState, useEffect, useRef } from 'react';
import { X, Layers, Scan, Eye, EyeOff, AlertTriangle, Activity, BookOpen } from 'lucide-react';
import { ANATOMY_LAYERS, ANATOMY_MAP, FULL_BODY_ORGANS } from '../data/anatomyDatabase';
import { computeArterialWave } from '../engines/PhysiologyEngine';

const CW = 420;
const CH = 560;

/**
 * Hit-test visible organs or tissue layers on the 420x560 modal canvas
 */
function pickCanvasTarget(x, y, state) {
  const { gender, scanMode, vis } = state;
  const isF = gender === 'female';
  const cx = CW * 0.5;
  const inEll = (px, py, ex, ey, rx, ry) => {
    const dx = (px - ex) / rx;
    const dy = (py - ey) / ry;
    return dx * dx + dy * dy <= 1.0;
  };

  // Inside head oval
  const headRx = isF ? 23 : 26;
  const headRy = isF ? 31 : 33;
  const hy = 52;
  if (inEll(x, y, cx, hy, headRx + 2, headRy + 2)) {
    if (!vis.epidermis || scanMode !== 'natural') {
      if (inEll(x, y, cx, hy - 5, headRx * 0.78, headRy * 0.6)) {
        return { kind: 'organ', id: 'brain', layerId: 'nerve', label: FULL_BODY_ORGANS.brain.nameHe.split(' (')[0], x: cx, y: hy - 5, rx: 18, ry: 15 };
      }
      return { kind: 'organ', id: 'eyes_pupils', layerId: 'nerve', label: FULL_BODY_ORGANS.eyes_pupils.nameHe.split(' (')[0], x: cx, y: hy + 4, rx: 16, ry: 7 };
    }
    return { kind: 'layer', id: 'epidermis', label: 'אפידרמיס (עור הראש)' };
  }

  // Rough body bounds check
  if (x < cx - 122 || x > cx + 122 || y < 84 || y > 548) return null;

  // In natural mode with intact outer skin layers covering deep structures:
  if (scanMode === 'natural') {
    if (vis.epidermis) return { kind: 'layer', id: 'epidermis', label: ANATOMY_MAP.epidermis.nameHe.split(' (')[0] };
    if (vis.dermis) {
      if (vis.capillaries && (Math.hypot(x - (cx - 86), y - 252) < 22 || Math.hypot(x - (cx + 86), y - 252) < 22)) {
        return { kind: 'layer', id: 'capillaries', label: ANATOMY_MAP.capillaries.nameHe.split(' (')[0] };
      }
      return { kind: 'layer', id: 'dermis', label: ANATOMY_MAP.dermis.nameHe.split(' (')[0] };
    }
    if (vis.capillaries && (Math.hypot(x - (cx - 86), y - 252) < 24 || Math.hypot(x - (cx + 86), y - 252) < 24 || Math.hypot(x - (cx - 32), y - 345) < 24 || Math.hypot(x - (cx + 32), y - 345) < 24)) {
      return { kind: 'layer', id: 'capillaries', label: ANATOMY_MAP.capillaries.nameHe.split(' (')[0] };
    }
    if (vis.subcutaneous) return { kind: 'layer', id: 'subcutaneous', label: ANATOMY_MAP.subcutaneous.nameHe.split(' (')[0] };
    if (vis.fascia) return { kind: 'layer', id: 'fascia', label: ANATOMY_MAP.fascia.nameHe.split(' (')[0] };
    if (vis.muscle) {
      if (vis.tendon && (Math.abs(x - cx) < 8 && y > 160 && y < 282)) {
        return { kind: 'layer', id: 'tendon', label: ANATOMY_MAP.tendon.nameHe.split(' (')[0] };
      }
      return { kind: 'layer', id: 'muscle', label: ANATOMY_MAP.muscle.nameHe.split(' (')[0] };
    }
  }

  // Deep organs & neurovascular picking (when peeled past muscle, OR in X-Ray / Vascular mode!)
  if (inEll(x, y, cx + 6, 166, 17, 19)) {
    return { kind: 'organ', id: 'heart', layerId: 'artery', label: FULL_BODY_ORGANS.heart.nameHe.split(' (')[0], x: cx + 6, y: 166, rx: 16, ry: 18 };
  }
  if (inEll(x, y, cx, 102, 11, 8)) {
    return { kind: 'organ', id: 'thyroid', layerId: 'artery', label: FULL_BODY_ORGANS.thyroid.nameHe.split(' (')[0], x: cx, y: 102, rx: 11, ry: 7 };
  }
  if (inEll(x, y, cx - 18, 210, 19, 13)) {
    return { kind: 'organ', id: 'liver', layerId: 'vein', label: FULL_BODY_ORGANS.liver.nameHe.split(' (')[0], x: cx - 18, y: 210, rx: 18, ry: 12 };
  }
  if (inEll(x, y, cx + 16, 212, 13, 12)) {
    return { kind: 'organ', id: 'stomach', layerId: 'muscle', label: FULL_BODY_ORGANS.stomach.nameHe.split(' (')[0], x: cx + 16, y: 212, rx: 13, ry: 12 };
  }
  if (inEll(x, y, cx + 30, 215, 9, 11)) {
    return { kind: 'organ', id: 'spleen', layerId: 'artery', label: FULL_BODY_ORGANS.spleen.nameHe.split(' (')[0], x: cx + 30, y: 215, rx: 9, ry: 11 };
  }
  if (inEll(x, y, cx - 20, 234, 9, 12) || inEll(x, y, cx + 20, 234, 9, 12)) {
    return { kind: 'organ', id: 'kidneys', layerId: 'artery', label: FULL_BODY_ORGANS.kidneys.nameHe.split(' (')[0], x: x < cx ? cx - 20 : cx + 20, y: 234, rx: 9, ry: 12 };
  }
  if (inEll(x, y, cx - 19, 164, 18, 30) || inEll(x, y, cx + 20, 164, 16, 28)) {
    return { kind: 'organ', id: 'lungs', layerId: 'artery', label: FULL_BODY_ORGANS.lungs.nameHe.split(' (')[0], x: x < cx ? cx - 19 : cx + 20, y: 164, rx: 18, ry: 30 };
  }
  if (inEll(x, y, cx, 254, 24, 18)) {
    return { kind: 'organ', id: 'abdomen', layerId: 'vein', label: FULL_BODY_ORGANS.abdomen.nameHe.split(' (')[0], x: cx, y: 254, rx: 24, ry: 18 };
  }
  if (inEll(x, y, cx, 292, 12, 9)) {
    return { kind: 'organ', id: 'bladder', layerId: 'vein', label: FULL_BODY_ORGANS.bladder.nameHe.split(' (')[0], x: cx, y: 292, rx: 12, ry: 9 };
  }

  // Vascular & Nerve trunks in limbs/neck/midline
  if (vis.artery && Math.abs(x - (cx + 3)) < 8 && y > 82 && y < 276) {
    return { kind: 'layer', id: 'artery', label: ANATOMY_MAP.artery.nameHe.split(' (')[0] };
  }
  if (vis.vein && Math.abs(x - (cx - 6)) < 8 && y > 82 && y < 276) {
    return { kind: 'layer', id: 'vein', label: ANATOMY_MAP.vein.nameHe.split(' (')[0] };
  }
  if (vis.nerve && Math.abs(x - cx) < 6 && y > 82 && y < 280) {
    return { kind: 'layer', id: 'nerve', label: ANATOMY_MAP.nerve.nameHe.split(' (')[0] };
  }

  // Arms / legs neurovascular pick
  if (y > 120 && y < 525) {
    if (vis.artery && scanMode === 'vascular') return { kind: 'layer', id: 'artery', label: ANATOMY_MAP.artery.nameHe.split(' (')[0] };
    if (vis.tendon && (Math.abs(y - 410) < 20 || Math.abs(y - 294) < 16)) {
      return { kind: 'layer', id: 'tendon', label: ANATOMY_MAP.tendon.nameHe.split(' (')[0] };
    }
    if (vis.artery) return { kind: 'layer', id: 'artery', label: ANATOMY_MAP.artery.nameHe.split(' (')[0] };
    if (vis.vein) return { kind: 'layer', id: 'vein', label: ANATOMY_MAP.vein.nameHe.split(' (')[0] };
    if (vis.nerve) return { kind: 'layer', id: 'nerve', label: ANATOMY_MAP.nerve.nameHe.split(' (')[0] };
  }

  return { kind: 'organ', id: 'skeleton', layerId: 'tendon', label: FULL_BODY_ORGANS.skeleton.nameHe.split(' (')[0], x: cx, y: 292, rx: 38, ry: 20 };
}

/**
 * src/components/AnatomyXRayModal.jsx
 * סורק אנטומי גוף מלא (זכר ונקבה) לקילוף אינטראקטיבי של 10 השכבות:
 * - תוקן באג אתחול ה-RAF (שמירת HR/RR וסטייט ברפרנסים למניעת ריסטארט 8x בשנייה)
 * - תוקן סדר ציור השכבות (Z-Order אנטומי מהעמוק לשטחי: שלד/איברים ← עורקים/ורידים/עצבים ← שרירים ← פאשיה ← שומן ← נימים ← דרמיס ← אפידרמיס)
 * - בחירה וריחוף אינטראקטיביים על הקנבס + נגישות מלאה (role="dialog", aria-modal, מקש Escape)
 */
export default function AnatomyXRayModal({
  isOpen,
  initialLayerId,
  gender,
  onChangeGender,
  onClose,
  currentHr,
  currentRr,
}) {
  const [peelDepth, setPeelDepth] = useState(1);
  const [scanMode, setScanMode] = useState('natural'); // 'natural' | 'xray' | 'vascular'
  const [activeLayerId, setActiveLayerId] = useState(initialLayerId || 'artery');
  const [pickedOrgan, setPickedOrgan] = useState(null);
  const [hiddenOverrides, setHiddenOverrides] = useState({});
  const [hoverInfo, setHoverInfo] = useState(null);
  const canvasRef = useRef(null);

  // Refs to prevent RAF loop teardown on HR/RR/UI updates!
  const hrRef = useRef(currentHr || 76);
  const rrRef = useRef(currentRr || 15);
  const renderStateRef = useRef({
    gender: gender || 'male',
    scanMode: 'natural',
    peelDepth: 1,
    activeLayerId: initialLayerId || 'artery',
    hiddenOverrides: {},
    hoveredTarget: null,
  });

  useEffect(() => {
    hrRef.current = currentHr || 76;
  }, [currentHr]);

  useEffect(() => {
    rrRef.current = currentRr || 15;
  }, [currentRr]);

  useEffect(() => {
    renderStateRef.current.gender = gender || 'male';
    renderStateRef.current.scanMode = scanMode;
    renderStateRef.current.peelDepth = peelDepth;
    renderStateRef.current.activeLayerId = activeLayerId;
    renderStateRef.current.hiddenOverrides = hiddenOverrides;
  }, [gender, scanMode, peelDepth, activeLayerId, hiddenOverrides]);

  useEffect(() => {
    if (isOpen && initialLayerId) {
      setActiveLayerId(initialLayerId);
      setPickedOrgan(null);
      const layer = ANATOMY_MAP[initialLayerId];
      if (layer) setPeelDepth(Math.max(1, layer.depthOrder));
      setHiddenOverrides({});
    }
  }, [isOpen, initialLayerId]);

  // Escape key handler for dialog accessibility
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose?.();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  const computeVisibility = (depth, overrides) => {
    const res = {};
    for (const l of ANATOMY_LAYERS) {
      res[l.id] = overrides[l.id] !== undefined ? !overrides[l.id] : l.depthOrder >= depth;
    }
    return res;
  };

  const isLayerVisible = (layerId) => {
    if (hiddenOverrides[layerId] !== undefined) return !hiddenOverrides[layerId];
    const layer = ANATOMY_MAP[layerId];
    return layer ? layer.depthOrder >= peelDepth : true;
  };

  const toggleLayerOverride = (layerId) => {
    const currentlyVis = isLayerVisible(layerId);
    setHiddenOverrides((prev) => ({ ...prev, [layerId]: currentlyVis }));
  };

  // High-res Full-Body Male/Female Layered Canvas Renderer inside Modal
  // ONLY depends on [isOpen] — zero 8x/sec RAF restarts!
  useEffect(() => {
    if (!isOpen) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = CW * dpr;
    canvas.height = CH * dpr;

    let rafId = 0;
    let phase = 0;
    let lastTs = 0;
    let clock = 0;
    const cx = CW * 0.5;

    function traceFullSilhouette(isF, breath) {
      const neckW = isF ? 13.5 : 17.5;
      const shX = isF ? 54 : 67;
      const shY = isF ? 116 : 112;
      const axX = isF ? 38 : 48;
      const axY = isF ? 162 : 164;
      const chW = (isF ? 41 : 49) + breath * 1.8;
      const waW = isF ? 30 : 41;
      const hipW = isF ? 52 : 44;
      const elbOut = isF ? 82 : 94;
      const elbIn = isF ? 64 : 73;
      const wriOut = isF ? 102 : 114;
      const wriIn = isF ? 88 : 98;

      ctx.beginPath();
      ctx.moveTo(cx - neckW, 90);
      ctx.bezierCurveTo(cx - neckW - 12, 102, cx - shX + 10, shY - 6, cx - shX, shY + 10);
      ctx.bezierCurveTo(cx - shX - 8, shY + 34, cx - elbOut + 4, 190, cx - elbOut, 222);
      ctx.bezierCurveTo(cx - elbOut - 6, 245, cx - wriOut + 3, 272, cx - wriOut, 294);
      ctx.bezierCurveTo(cx - wriOut - 9, 314, cx - wriOut - 5, 344, cx - wriOut + 6, 342);
      ctx.bezierCurveTo(cx - wriIn + 4, 336, cx - wriIn + 5, 314, cx - wriIn, 294);
      ctx.bezierCurveTo(cx - wriIn + 10, 266, cx - elbIn - 3, 240, cx - elbIn, 218);
      ctx.bezierCurveTo(cx - elbIn + 11, 194, cx - axX - 9, axY + 14, cx - axX, axY);
      ctx.bezierCurveTo(cx - chW, axY + 20, cx - waW - 4, 224, cx - waW, 240);
      ctx.bezierCurveTo(cx - waW - 6, 258, cx - hipW, 270, cx - hipW, 288);
      ctx.bezierCurveTo(cx - hipW - 1, 328, cx - hipW + 5, 370, cx - 35, 412);
      ctx.bezierCurveTo(cx - 38, 434, cx - 36, 456, cx - 25, 518);
      ctx.bezierCurveTo(cx - 33, 536, cx - 33, 545, cx - 18, 544);
      ctx.bezierCurveTo(cx - 10, 544, cx - 9, 534, cx - 11, 518);
      ctx.bezierCurveTo(cx - 8, 464, cx - 7, 436, cx - 9, 412);
      ctx.bezierCurveTo(cx - 7, 370, cx - 8, 338, cx - 3, 316);
      ctx.quadraticCurveTo(cx, 321, cx + 3, 316);

      ctx.bezierCurveTo(cx + 8, 338, cx + 7, 370, cx + 9, 412);
      ctx.bezierCurveTo(cx + 7, 436, cx + 8, 464, cx + 11, 518);
      ctx.bezierCurveTo(cx + 9, 534, cx + 10, 544, cx + 18, 544);
      ctx.bezierCurveTo(cx + 33, 545, cx + 33, 536, cx + 25, 518);
      ctx.bezierCurveTo(cx + 36, 456, cx + 38, 434, cx + 35, 412);
      ctx.bezierCurveTo(cx + hipW - 5, 370, cx + hipW + 1, 328, cx + hipW, 288);
      ctx.bezierCurveTo(cx + hipW, 270, cx + waW + 6, 258, cx + waW, 240);
      ctx.bezierCurveTo(cx + waW + 4, 224, cx + chW, axY + 20, cx + axX, axY);
      ctx.bezierCurveTo(cx + axX + 9, axY + 14, cx + elbIn - 11, 194, cx + elbIn, 218);
      ctx.bezierCurveTo(cx + elbIn + 3, 240, cx + wriIn - 10, 266, cx + wriIn, 294);
      ctx.bezierCurveTo(cx + wriIn - 5, 314, cx + wriIn - 4, 336, cx + wriOut - 6, 342);
      ctx.bezierCurveTo(cx + wriOut + 5, 344, cx + wriOut + 9, 314, cx + wriOut, 294);
      ctx.bezierCurveTo(cx + wriOut - 3, 272, cx + elbOut + 6, 245, cx + elbOut, 222);
      ctx.bezierCurveTo(cx + elbOut - 4, 190, cx + shX + 8, shY + 34, cx + shX, shY + 10);
      ctx.bezierCurveTo(cx + shX - 10, shY - 6, cx + neckW + 12, 102, cx + neckW, 90);
      ctx.closePath();
    }

    const render = (ts) => {
      rafId = requestAnimationFrame(render);
      if (!lastTs) lastTs = ts;
      const dt = Math.min(0.05, (ts - lastTs) / 1000);
      lastTs = ts;
      clock += dt;

      const hr = Math.max(30, hrRef.current || 76);
      const rr = Math.max(8, rrRef.current || 15);
      phase += (hr / 60) * dt;
      const wave = computeArterialWave(phase);
      const breath = Math.sin(clock * Math.PI * 2 * (rr / 60));

      const rs = renderStateRef.current;
      const isF = rs.gender === 'female';
      const curMode = rs.scanMode;
      const curActive = rs.activeLayerId;
      const vis = computeVisibility(rs.peelDepth, rs.hiddenOverrides);
      const isNatural = curMode === 'natural';
      const isXRay = curMode === 'xray';
      const isVasc = curMode === 'vascular';

      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, CW, CH);

      // Background
      const bg = ctx.createRadialGradient(cx, CH * 0.45, 20, cx, CH * 0.5, 340);
      bg.addColorStop(0, isXRay ? '#0b254a' : '#12203a');
      bg.addColorStop(1, '#040914');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, CW, CH);

      // Blueprint grid
      ctx.strokeStyle = isXRay ? 'rgba(56, 189, 248, 0.09)' : 'rgba(148, 163, 184, 0.05)';
      ctx.lineWidth = 1;
      for (let x = 20; x < CW; x += 35) {
        ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, CH); ctx.stroke();
      }
      for (let y = 20; y < CH; y += 35) {
        ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(CW, y); ctx.stroke();
      }

      const shB = isF ? 48 : 58;
      const elB = isF ? 73 : 84;
      const wrB = isF ? 95 : 106;
      const hiB = isF ? 29 : 24;

      // Clipped Body Systems Stack — STRICT ANATOMICAL DEPTH Z-ORDER (Deepest FIRST -> Superficial LAST!)
      ctx.save();
      traceFullSilhouette(isF, breath);
      ctx.save();
      ctx.clip();

      // 0. Base deep cavity backdrop
      ctx.fillStyle = isXRay ? 'rgba(10, 28, 56, 0.94)' : '#1a1118';
      ctx.fillRect(0, 80, CW, CH - 80);

      // 1. DEEPEST LAYER: Skeleton & Internal Organs
      ctx.save();
      ctx.globalAlpha = isVasc ? 0.34 : 0.94;

      // Breathing Lungs
      ctx.save();
      ctx.translate(cx, 164);
      ctx.scale(1 + breath * 0.05, 1 + breath * 0.05);
      ctx.fillStyle = isXRay ? 'rgba(56, 189, 248, 0.28)' : 'rgba(205, 102, 118, 0.88)';
      ctx.beginPath();
      ctx.ellipse(-19, 0, isF ? 16 : 19, 31, 0.14, 0, Math.PI * 2);
      ctx.ellipse(20, 0, isF ? 14 : 17, 29, -0.14, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Thyroid & Trachea hint
      ctx.fillStyle = isXRay ? 'rgba(192, 132, 252, 0.45)' : 'rgba(192, 132, 252, 0.78)';
      ctx.beginPath();
      ctx.ellipse(cx - 5, 102, 4, 6, 0.2, 0, Math.PI * 2);
      ctx.ellipse(cx + 5, 102, 4, 6, -0.2, 0, Math.PI * 2);
      ctx.fill();

      // Liver, Stomach, Spleen, Kidneys, Intestines, Bladder
      ctx.fillStyle = isXRay ? 'rgba(56, 189, 248, 0.22)' : 'rgba(136, 42, 46, 0.88)';
      ctx.beginPath();
      ctx.moveTo(cx - 32, 200);
      ctx.quadraticCurveTo(cx - 8, 195, cx + 8, 205);
      ctx.quadraticCurveTo(cx - 10, 224, cx - 32, 218);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = isXRay ? 'rgba(56, 189, 248, 0.2)' : 'rgba(217, 119, 98, 0.85)';
      ctx.beginPath();
      ctx.ellipse(cx + 16, 212, 12, 11, -0.2, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = isXRay ? 'rgba(192, 132, 252, 0.35)' : 'rgba(126, 34, 73, 0.88)';
      ctx.beginPath();
      ctx.ellipse(cx + 30, 215, 7, 10, -0.2, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = isXRay ? 'rgba(56, 189, 248, 0.22)' : 'rgba(140, 55, 67, 0.82)';
      ctx.beginPath();
      ctx.ellipse(cx - 20, 234, 7, 11, 0.15, 0, Math.PI * 2);
      ctx.ellipse(cx + 20, 234, 7, 11, -0.15, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = isXRay ? 'rgba(56, 189, 248, 0.18)' : 'rgba(202, 132, 122, 0.78)';
      ctx.beginPath();
      ctx.ellipse(cx, 254, isF ? 22 : 25, 17, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = isXRay ? 'rgba(34, 211, 238, 0.4)' : 'rgba(8, 145, 178, 0.85)';
      ctx.beginPath();
      ctx.ellipse(cx, 292, 10, 7.5, 0, 0, Math.PI * 2);
      ctx.fill();

      // Beating Heart — CONTRACTS in systole (1 - wave * 0.085)!
      ctx.save();
      ctx.translate(cx + 6, 166);
      const heartScale = 1 - wave * 0.085;
      ctx.scale(heartScale, heartScale);
      ctx.fillStyle = '#dc1b30';
      ctx.beginPath();
      ctx.moveTo(0, -13);
      ctx.bezierCurveTo(15, -14, 18, 5, 3, 17);
      ctx.bezierCurveTo(-13, 9, -15, -10, 0, -13);
      ctx.fill();
      ctx.restore();

      // Spine, Ribs, Pelvis, Limb Bones
      ctx.strokeStyle = isXRay ? '#bae6fd' : '#e2e8f0';
      ctx.lineCap = 'round';
      ctx.lineWidth = 5.5;
      ctx.beginPath();
      ctx.moveTo(cx, 92);
      ctx.lineTo(cx, 282);
      ctx.stroke();

      ctx.lineWidth = 2.6;
      const ribW = isF ? 31 : 38;
      for (let r = 0; r < 7; r++) {
        const ry = 126 + r * 10.5;
        const rw = ribW + Math.sin((r / 6) * Math.PI) * 7 + breath;
        ctx.beginPath();
        ctx.moveTo(cx - 3, ry);
        ctx.bezierCurveTo(cx - rw, ry - 3, cx - rw, ry + 9, cx - 4, ry + 6);
        ctx.moveTo(cx + 3, ry);
        ctx.bezierCurveTo(cx + rw, ry - 3, cx + rw, ry + 9, cx + 4, ry + 6);
        ctx.stroke();
      }

      const pelW = isF ? 42 : 34;
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.moveTo(cx, 272);
      ctx.bezierCurveTo(cx - pelW, 255, cx - pelW - 3, 296, cx - 15, 307);
      ctx.quadraticCurveTo(cx, 314, cx + 15, 307);
      ctx.bezierCurveTo(cx + pelW + 3, 296, cx + pelW, 255, cx, 272);
      ctx.stroke();

      ctx.lineWidth = 5.5;
      ctx.beginPath();
      ctx.moveTo(cx - shB, 126); ctx.lineTo(cx - elB, 222); ctx.lineTo(cx - wrB, 294);
      ctx.moveTo(cx + shB, 126); ctx.lineTo(cx + elB, 222); ctx.lineTo(cx + wrB, 294);
      ctx.moveTo(cx - hiB, 298); ctx.lineTo(cx - 22, 412); ctx.lineTo(cx - 18, 518);
      ctx.moveTo(cx + hiB, 298); ctx.lineTo(cx + 22, 412); ctx.lineTo(cx + 18, 518);
      ctx.stroke();
      ctx.restore();

      // 2. DEPTH 10: Pulsing Systemic Arteries (deep neurovascular bundle)
      if (vis.artery) {
        ctx.save();
        ctx.strokeStyle = '#ff2438';
        ctx.lineWidth = (curActive === 'artery' ? 4.6 : 3.4) * (1 + wave * 0.35);
        ctx.shadowColor = 'rgba(255, 36, 56, 0.8)';
        ctx.shadowBlur = 5 + wave * 9;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(cx + 4, 162); ctx.lineTo(cx + 2, 272);
        ctx.moveTo(cx - 4, 134); ctx.lineTo(cx - 5, 80);
        ctx.moveTo(cx + 5, 134); ctx.lineTo(cx + 5, 80);
        ctx.moveTo(cx, 130); ctx.lineTo(cx - shB + 2, 130); ctx.lineTo(cx - elB + 1, 222); ctx.lineTo(cx - wrB + 1, 294);
        ctx.moveTo(cx, 130); ctx.lineTo(cx + shB - 2, 130); ctx.lineTo(cx + elB - 1, 222); ctx.lineTo(cx + wrB - 1, 294);
        ctx.moveTo(cx + 2, 272); ctx.lineTo(cx - hiB, 308); ctx.lineTo(cx - 23, 412); ctx.lineTo(cx - 19, 518);
        ctx.moveTo(cx + 2, 272); ctx.lineTo(cx + hiB, 308); ctx.lineTo(cx + 23, 412); ctx.lineTo(cx + 19, 518);
        ctx.stroke();
        ctx.restore();
      }

      // 3. DEPTH 9: Systemic Veins
      if (vis.vein) {
        ctx.save();
        ctx.strokeStyle = curActive === 'vein' ? '#60a5fa' : '#3b82f6';
        ctx.lineWidth = curActive === 'vein' ? 4.8 : 3.2;
        ctx.shadowColor = curActive === 'vein' ? '#60a5fa' : 'transparent';
        ctx.shadowBlur = curActive === 'vein' ? 8 : 0;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(cx - 5, 160); ctx.lineTo(cx - 5, 272);
        ctx.moveTo(cx - 7, 152); ctx.lineTo(cx - 8, 82);
        ctx.moveTo(cx + 7, 152); ctx.lineTo(cx + 8, 82);
        ctx.moveTo(cx - 5, 126); ctx.lineTo(cx - shB - 2, 134); ctx.lineTo(cx - elB - 3, 224); ctx.lineTo(cx - wrB - 3, 296);
        ctx.moveTo(cx + 5, 126); ctx.lineTo(cx + shB + 2, 134); ctx.lineTo(cx + elB + 3, 224); ctx.lineTo(cx + wrB + 3, 296);
        ctx.moveTo(cx - 5, 272); ctx.lineTo(cx - hiB + 3, 308); ctx.lineTo(cx - 19, 414); ctx.lineTo(cx - 15, 518);
        ctx.moveTo(cx - 5, 272); ctx.lineTo(cx + hiB - 3, 308); ctx.lineTo(cx + 19, 414); ctx.lineTo(cx + 15, 518);
        ctx.stroke();
        ctx.restore();
      }

      // 4. DEPTH 8: Peripheral & Central Nerves
      if (vis.nerve) {
        ctx.save();
        ctx.strokeStyle = '#facc15';
        ctx.lineWidth = curActive === 'nerve' ? 3.4 : 2.0;
        ctx.shadowColor = curActive === 'nerve' ? '#fde047' : 'transparent';
        ctx.shadowBlur = curActive === 'nerve' ? 8 : 0;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(cx, 74); ctx.lineTo(cx, 280);
        ctx.moveTo(cx, 114); ctx.lineTo(cx - shB, 128); ctx.lineTo(cx - elB + 4, 222); ctx.lineTo(cx - wrB + 3, 294);
        ctx.moveTo(cx, 114); ctx.lineTo(cx + shB, 128); ctx.lineTo(cx + elB - 4, 222); ctx.lineTo(cx + wrB - 3, 294);
        ctx.moveTo(cx, 272); ctx.lineTo(cx - hiB - 3, 304); ctx.lineTo(cx - 26, 412); ctx.lineTo(cx - 22, 514);
        ctx.moveTo(cx, 272); ctx.lineTo(cx + hiB + 3, 304); ctx.lineTo(cx + 26, 412); ctx.lineTo(cx + 22, 514);
        ctx.stroke();
        ctx.restore();
      }

      // 5. DEPTH 7: White Fibrous Tendons
      if (vis.tendon) {
        ctx.save();
        ctx.globalAlpha = isVasc ? 0.16 : isXRay ? 0.42 : 0.92;
        ctx.strokeStyle = curActive === 'tendon' ? '#38bdf8' : '#f8f5ef';
        ctx.lineWidth = curActive === 'tendon' ? 4.2 : 2.8;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(cx, 165); ctx.lineTo(cx, 280);
        ctx.moveTo(cx - elB, 226); ctx.lineTo(cx - wrB, 294);
        ctx.moveTo(cx + elB, 226); ctx.lineTo(cx + wrB, 294);
        ctx.moveTo(cx - 22, 392); ctx.lineTo(cx - 22, 428);
        ctx.moveTo(cx + 22, 392); ctx.lineTo(cx + 22, 428);
        ctx.stroke();
        ctx.restore();
      }

      // 6. DEPTH 6: Skeletal Striated Muscles
      if (vis.muscle) {
        ctx.save();
        ctx.globalAlpha = isVasc ? 0.1 : isXRay ? 0.24 : curActive === 'muscle' ? 0.94 : 0.84;
        ctx.fillStyle = '#99222c';
        ctx.fillRect(0, 90, CW, CH - 90);
        ctx.strokeStyle = 'rgba(255, 180, 185, 0.25)';
        ctx.lineWidth = 1.1;
        for (let my = 115; my < 520; my += 11) {
          ctx.beginPath();
          ctx.moveTo(cx - 110, my);
          ctx.lineTo(cx + 110, my);
          ctx.stroke();
        }
        ctx.restore();
      }

      // 7. DEPTH 5: Deep Muscular Fascia Sheath
      if (vis.fascia) {
        ctx.save();
        ctx.globalAlpha = isVasc ? 0.05 : isXRay ? 0.12 : curActive === 'fascia' ? 0.78 : 0.56;
        ctx.fillStyle = '#cbd5e1';
        ctx.fillRect(0, 90, CW, CH - 90);
        ctx.restore();
      }

      // 8. DEPTH 4: Subcutaneous Adipose Tissue
      if (vis.subcutaneous) {
        ctx.save();
        ctx.globalAlpha = isVasc ? 0.04 : isXRay ? 0.14 : curActive === 'subcutaneous' ? 0.88 : 0.72;
        ctx.fillStyle = '#eab308';
        ctx.fillRect(0, 90, CW, CH - 90);
        ctx.restore();
      }

      // 9. DEPTH 3: Superficial Dermal Capillaries Mesh
      if (vis.capillaries) {
        ctx.save();
        ctx.globalAlpha = isVasc ? 0.65 : isXRay ? 0.45 : curActive === 'capillaries' ? 1 : 0.85;
        ctx.strokeStyle = '#fb7185';
        ctx.lineWidth = 1.35;
        [
          [cx - 86, 252],
          [cx + 86, 252],
          [cx - 32, 345],
          [cx + 32, 345],
          [cx - 24, 175],
          [cx + 24, 175],
        ].forEach(([mx, my]) => {
          ctx.beginPath();
          ctx.moveTo(mx - 10, my); ctx.quadraticCurveTo(mx, my - 8, mx + 10, my + 2);
          ctx.moveTo(mx, my - 3); ctx.lineTo(mx + 6, my + 10);
          ctx.stroke();
        });
        ctx.restore();
      }

      // 10. DEPTH 2: Dermis
      if (vis.dermis) {
        ctx.save();
        ctx.globalAlpha = isVasc ? 0.04 : isXRay ? 0.1 : curActive === 'dermis' ? 0.9 : 0.78;
        ctx.fillStyle = '#e0867d';
        ctx.fillRect(0, 90, CW, CH - 90);
        ctx.restore();
      }

      // 11. DEPTH 1 (SUPERFICIAL OUTERMOST): Epidermis — OPAQUE in natural mode so deep vessels NEVER bleed over intact skin!
      if (vis.epidermis) {
        ctx.save();
        ctx.globalAlpha = isVasc ? 0.09 : isXRay ? 0.18 : 0.98;
        const sk = ctx.createLinearGradient(cx - 100, 90, cx + 100, 520);
        sk.addColorStop(0, '#a66e50');
        sk.addColorStop(0.3, '#e4ae8b');
        sk.addColorStop(0.55, '#f0c5a7');
        sk.addColorStop(1, '#925c40');
        ctx.fillStyle = sk;
        ctx.fillRect(0, 90, CW, CH - 90);
        // Subtle anatomical contour relief lines on intact natural skin
        if (isNatural) {
          ctx.strokeStyle = 'rgba(122, 68, 44, 0.32)';
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(cx - 6, 118);
          ctx.quadraticCurveTo(cx - (isF ? 22 : 28), 112, cx - (isF ? 42 : 52), 120);
          ctx.moveTo(cx + 6, 118);
          ctx.quadraticCurveTo(cx + (isF ? 22 : 28), 112, cx + (isF ? 42 : 52), 120);
          ctx.stroke();
        }
        ctx.restore();
      }

      ctx.restore(); // End silhouette clip

      // Crisp silhouette rim
      ctx.strokeStyle = isXRay ? 'rgba(56, 189, 248, 0.65)' : 'rgba(148, 163, 184, 0.42)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.restore();

      // Head silhouette (Cranium / Realistic Face silhouette)
      ctx.save();
      const headRx = isF ? 23 : 26;
      const headRy = isF ? 31 : 33;
      const hy = 52;
      if (isF && vis.epidermis && isNatural) {
        ctx.fillStyle = '#4c2c1b';
        ctx.beginPath();
        ctx.ellipse(cx, hy + 16, 33, 38, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = isXRay || !vis.epidermis ? 'rgba(203, 213, 225, 0.25)' : '#e4b391';
      ctx.strokeStyle = isXRay ? '#7dd3fc' : 'rgba(148,163,184,0.45)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.ellipse(cx, hy, headRx, headRy, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      if (vis.nerve && (!vis.epidermis || !isNatural)) {
        ctx.fillStyle = 'rgba(250, 204, 21, 0.35)';
        ctx.beginPath();
        ctx.ellipse(cx, hy - 6, headRx * 0.72, headRy * 0.56, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // Highlight hovered organ ring directly on canvas
      const hov = rs.hoveredTarget;
      if (hov && hov.kind === 'organ' && hov.rx) {
        ctx.save();
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 2.2;
        ctx.shadowColor = '#38bdf8';
        ctx.shadowBlur = 8;
        ctx.beginPath();
        ctx.ellipse(hov.x, hov.y, hov.rx + 3, hov.ry + 3, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      ctx.restore();
    };

    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, [isOpen]);

  if (!isOpen) return null;

  const clientToCanvas = (e) => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * CW,
      y: ((e.clientY - rect.top) / rect.height) * CH,
      px: e.clientX - rect.left,
      py: e.clientY - rect.top,
    };
  };

  const handleCanvasPointerMove = (e) => {
    const pt = clientToCanvas(e);
    if (!pt) return;
    const vis = computeVisibility(peelDepth, hiddenOverrides);
    const hit = pickCanvasTarget(pt.x, pt.y, { gender, scanMode, vis });
    renderStateRef.current.hoveredTarget = hit;
    if (hit) {
      setHoverInfo({ label: hit.label, x: pt.px, y: pt.py });
    } else {
      setHoverInfo(null);
    }
  };

  const handleCanvasPointerLeave = () => {
    renderStateRef.current.hoveredTarget = null;
    setHoverInfo(null);
  };

  const handleCanvasClick = (e) => {
    const pt = clientToCanvas(e);
    if (!pt) return;
    const vis = computeVisibility(peelDepth, hiddenOverrides);
    const hit = pickCanvasTarget(pt.x, pt.y, { gender, scanMode, vis });
    if (!hit) return;
    if (hit.kind === 'organ') {
      const org = FULL_BODY_ORGANS[hit.id];
      if (org) setPickedOrgan(org);
      if (hit.layerId && ANATOMY_MAP[hit.layerId]) setActiveLayerId(hit.layerId);
    } else if (hit.kind === 'layer' && ANATOMY_MAP[hit.id]) {
      setPickedOrgan(null);
      setActiveLayerId(hit.id);
    }
  };

  const activeLayer = ANATOMY_MAP[activeLayerId] || ANATOMY_LAYERS[9];

  return (
    <div className="modal-backdrop open" onClick={onClose}>
      <div
        className="modal-box xray-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="xray-modal-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-head">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <Scan size={20} className="text-sky" />
            <div>
              <strong id="xray-modal-title" style={{ fontSize: '1.03rem', color: '#f8fafc' }}>
                סורק אנטומי גוף מלא (זכר ונקבה) — קילוף שכבות אינטראקטיבי
              </strong>
              <div style={{ fontSize: '0.74rem', color: '#94a3b8' }}>
                קלף שכבה אחר שכבה או לחץ ישירות על איבר/רקמה במודל לחקירה מפורטת (Esc לסגירה)
              </div>
            </div>
          </div>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            <div className="segmented">
              <button type="button" className={gender === 'male' ? 'active' : ''} onClick={() => onChangeGender('male')}>
                👨 זכר
              </button>
              <button type="button" className={gender === 'female' ? 'active' : ''} onClick={() => onChangeGender('female')}>
                👩 נקבה
              </button>
            </div>
            <button type="button" className="icon-btn" onClick={onClose} aria-label="סגור סורק X-Ray">
              <X size={15} /> סגור
            </button>
          </div>
        </div>

        <div className="xray-body">
          {/* LEFT: FULL BODY CANVAS + LAYER PEELER */}
          <div className="xray-visual-col">
            <div className="xray-controls-card">
              <div className="xray-mode-row">
                <div className="segmented">
                  <button type="button" className={scanMode === 'natural' ? 'active' : ''} onClick={() => setScanMode('natural')}>
                    אנטומיה ריאליסטית
                  </button>
                  <button type="button" className={scanMode === 'xray' ? 'active' : ''} onClick={() => setScanMode('xray')}>
                    סורק X-Ray
                  </button>
                  <button type="button" className={scanMode === 'vascular' ? 'active' : ''} onClick={() => setScanMode('vascular')}>
                    כלי דם ועצבים
                  </button>
                </div>

                <button
                  type="button"
                  className="mini-chip"
                  onClick={() => {
                    setPeelDepth(1);
                    setHiddenOverrides({});
                    setPickedOrgan(null);
                  }}
                >
                  אפס שכבות
                </button>
              </div>

              <div className="peel-slider-row">
                <label htmlFor="peelSlider" style={{ fontSize: '0.78rem', fontWeight: 700, color: '#bae6fd' }}>
                  <Layers size={14} style={{ verticalAlign: 'middle', marginLeft: 5 }} />
                  קילוף שכבות גוף מלא ({peelDepth}/10 — חושף מ:{' '}
                  {ANATOMY_LAYERS.find((l) => l.depthOrder === peelDepth)?.nameHe.split(' (')[0]}):
                </label>
                <input
                  id="peelSlider"
                  type="range"
                  min={1}
                  max={10}
                  value={peelDepth}
                  onChange={(e) => {
                    setPeelDepth(Number(e.target.value));
                    setHiddenOverrides({});
                  }}
                  className="peel-slider"
                />
              </div>
            </div>

            <div className="xray-fullbody-split">
              <div
                className={`xray-svg-stage mode-${scanMode}`}
                style={{ display: 'flex', justifyContent: 'center', position: 'relative' }}
              >
                <canvas
                  ref={canvasRef}
                  style={{
                    width: '100%',
                    maxWidth: 320,
                    height: 'auto',
                    aspectRatio: '420/560',
                    cursor: hoverInfo ? 'pointer' : 'default',
                  }}
                  onPointerMove={handleCanvasPointerMove}
                  onPointerLeave={handleCanvasPointerLeave}
                  onClick={handleCanvasClick}
                />
                {hoverInfo && (
                  <div
                    className="anatomy-tooltip"
                    style={{
                      left: Math.max(8, Math.min(200, hoverInfo.x + 12)),
                      top: Math.max(8, hoverInfo.y - 30),
                      pointerEvents: 'none',
                    }}
                  >
                    {hoverInfo.label} — לחץ לחקירה
                  </div>
                )}
              </div>

              {/* 10 Layer Visibility Toggles beside full body */}
              <div className="xray-layer-chips single-col">
                {ANATOMY_LAYERS.map((layer) => {
                  const vis = isLayerVisible(layer.id);
                  const isSel = activeLayerId === layer.id;
                  return (
                    <div
                      key={layer.id}
                      className={`xray-chip-row ${isSel ? 'selected' : ''} ${!vis ? 'peeled' : ''}`}
                      onClick={() => {
                        setPickedOrgan(null);
                        setActiveLayerId(layer.id);
                      }}
                    >
                      <span className="layer-swatch" style={{ background: layer.color }} />
                      <span className="xray-chip-name">
                        {layer.depthOrder}. {layer.nameHe.split(' (')[0]}
                      </span>
                      <button
                        type="button"
                        className="eye-btn"
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleLayerOverride(layer.id);
                        }}
                        title={vis ? 'קלף/הסתר שכבה' : 'הצג שכבה'}
                      >
                        {vis ? <Eye size={13} /> : <EyeOff size={13} />}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* RIGHT: MEDICAL ENCYCLOPEDIA INSPECTOR */}
          <div className="xray-info-col">
            {pickedOrgan && (
              <div
                style={{
                  background: 'rgba(14, 116, 144, 0.22)',
                  border: '1px solid rgba(56, 189, 248, 0.5)',
                  borderRadius: 10,
                  padding: '9px 11px',
                  marginBottom: 10,
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                  <strong style={{ color: '#7dd3fc', fontSize: '0.86rem' }}>🎯 איבר נבחר מהמודל: {pickedOrgan.nameHe}</strong>
                  <button type="button" className="mini-chip" onClick={() => setPickedOrgan(null)}>✕</button>
                </div>
                <p style={{ fontSize: '0.76rem', color: '#e2e8f0', marginBottom: 4 }}>{pickedOrgan.summary}</p>
                <p style={{ fontSize: '0.74rem', color: '#fde68a' }}>🚑 {pickedOrgan.clinicalNote}</p>
              </div>
            )}

            <div className="xray-info-head">
              <span className="layer-swatch" style={{ background: activeLayer.color, width: 16, height: 16 }} />
              <div>
                <h3 style={{ fontSize: '1.02rem', color: '#7dd3fc' }}>{activeLayer.nameHe}</h3>
                <div style={{ fontSize: '0.75rem', color: '#94a3b8' }}>
                  {activeLayer.latin} • עומק: {activeLayer.depthMm} • מודל: {gender === 'male' ? 'זכר' : 'נקבה'}
                </div>
              </div>
            </div>

            <div className="xray-section">
              <h4><BookOpen size={14} /> מבנה אנטומי מפורט</h4>
              <p>{activeLayer.anatomyDetails}</p>
            </div>

            <div className="xray-section">
              <h4><Activity size={14} /> תפקיד פיזיולוגי</h4>
              <p>{activeLayer.physiology}</p>
            </div>

            <div className="xray-section">
              <h4>🩸 מאפייני פגיעה ודימום</h4>
              <p>{activeLayer.injuryCharacteristics}</p>
              <div className="bleed-profile-badge">{activeLayer.bleedingProfile}</div>
            </div>

            <div className="xray-section">
              <h4>🚑 הנחיות טיפול למע"ר</h4>
              <p>{activeLayer.firstAidGuidance}</p>
            </div>

            <div className="xray-section red-flags-box">
              <h4><AlertTriangle size={14} /> דגלים אדומים לזיהוי בשטח</h4>
              <ul>
                {activeLayer.redFlags.map((flag, idx) => (
                  <li key={idx}>{flag}</li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
