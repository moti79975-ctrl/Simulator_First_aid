import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Microscope,
  GitBranch,
  Sliders,
  RefreshCw,
  Snowflake,
  Zap,
  Activity,
  Brain,
  Pill,
  Shield,
  Wind,
  HelpCircle,
  CheckCircle2,
  XCircle,
  Award,
  AlertTriangle,
} from 'lucide-react';
import {
  CAUSAL_NODES,
  CAUSAL_EDGES,
  LAB_PRESETS,
  PHYSIOLOGY_PREDICTION_CHALLENGES,
} from '../data/emergencyMedicalDatabase';
import { evaluateStaticPhysiologySnapshot } from '../engines/PhysiologyEngine';
import { clinicalAudio } from '../engines/ClinicalAudioEngine';
import { recordSessionAttempt } from '../engines/LearningStore';
import DeepDiveBox from './DeepDiveBox';

/**
 * src/components/PhysiologyLabTab.jsx
 * מעבדת פיזיולוגיה אינטראקטיבית מתקדמת (v3 — מקור אמת יחיד מ-PhysiologyEngine):
 * 1. מיקרוסקופ תוך-וסקולרי חי (Canvas 60FPS): כדוריות אדומות עם חמצן, טסיות, רשת פיברין,
 *    הרס קריש בשחרור מוקדם, כיווץ כלי דם, היפותרמיה, מדללי דם וחמצן משלים!
 * 2. 8 בקרות פיזיולוגיות חיות (איבוד דם, חום, חסימת אוורור, לחץ ישיר + מדללי דם, חוסמי בטא, חמצן, ICP/קושינג)
 * 3. מדדים נגזרים מלאים (CO, SV, SVR, CPP, PI, Shock Index, EtCO₂, Lactate/pH) ללא כפילות מתמטית!
 * 4. מפת סיבה-ותוצאה (Causal Graph SVG) עם חיבור אופקי תקין ונגישות מקלדת מלאה (tabIndex/Enter/Space)
 * 5. מצב חידון מדעי "נבא לפני שתנסה" (Predict-Observe-Explain) עם 6 אתגרים השומר תוצאה ב-LearningStore!
 */
export default function PhysiologyLabTab({ livePhysiology, gender = 'male' }) {
  // 8 Interactive Physiological Sandbox Parameters
  const [bloodLossPct, setBloodLossPct] = useState(18);
  const [tempC, setTempC] = useState(36.5);
  const [airwayBlockPct, setAirwayBlockPct] = useState(0);
  const [directPressurePct, setDirectPressurePct] = useState(0);
  const [anticoagulantFactor, setAnticoagulantFactor] = useState(1.0); // 1.0 none | 0.72 aspirin | 0.55 eliquis
  const [betaBlocker, setBetaBlocker] = useState(false);
  const [oxygenLpm, setOxygenLpm] = useState(0);
  const [icpMmHg, setIcpMmHg] = useState(10);

  const [selectedNodeId, setSelectedNodeId] = useState('vasoconstriction');
  const [clotBurstNotice, setClotBurstNotice] = useState(null);

  // Predict-Observe-Explain (POE) Quiz Mode State
  const [poeOpen, setPoeOpen] = useState(false);
  const [poeIndex, setPoeIndex] = useState(0);
  const [poeAnswers, setPoeAnswers] = useState({}); // { [challengeId]: { selectedId, correct } }
  const [poeSaved, setPoeSaved] = useState(false);

  const canvasRef = useRef(null);
  const clotNoticeTimerRef = useRef(null);
  const simRef = useRef({
    bloodLossPct: 18,
    tempC: 36.5,
    airwayBlockPct: 0,
    directPressurePct: 0,
    anticoagulantFactor: 1.0,
    oxygenLpm: 0,
    hr: 96,
    vasoconstriction: 0.4,
    saO2: 98,
    clotLevel: 0,
    prevPressurePct: 0,
  });

  // SINGLE SOURCE OF TRUTH: Compute ALL physiological outputs via PhysiologyEngine.js!
  const snap = useMemo(
    () =>
      evaluateStaticPhysiologySnapshot({
        bloodLossPct,
        tempC,
        airwayBlockPct,
        directPressurePct,
        gender,
        anticoagulantFactor,
        betaBlocker,
        oxygenLpm,
        icpMmHg,
      }),
    [
      bloodLossPct,
      tempC,
      airwayBlockPct,
      directPressurePct,
      gender,
      anticoagulantFactor,
      betaBlocker,
      oxygenLpm,
      icpMmHg,
    ]
  );

  // Sync microscope ref & detect premature pressure release (with clean timeout cleanup!)
  useEffect(() => {
    const prevP = simRef.current.prevPressurePct;
    if (prevP >= 60 && directPressurePct < 25 && simRef.current.clotLevel > 22 && simRef.current.clotLevel < 92) {
      simRef.current.clotLevel = 8;
      setClotBurstNotice(
        '💥 שחרור לחץ מוקדם! זרם הדם קרע מיד את סיבי הפיברין הצעירים במיקרוסקופ — לכן לעולם לא "מציצים" מתחת לגזה!'
      );
      if (clotNoticeTimerRef.current) clearTimeout(clotNoticeTimerRef.current);
      clotNoticeTimerRef.current = setTimeout(() => {
        setClotBurstNotice(null);
        clotNoticeTimerRef.current = null;
      }, 5000);
    }

    simRef.current.prevPressurePct = directPressurePct;
    simRef.current.bloodLossPct = bloodLossPct;
    simRef.current.tempC = tempC;
    simRef.current.airwayBlockPct = airwayBlockPct;
    simRef.current.directPressurePct = directPressurePct;
    simRef.current.anticoagulantFactor = anticoagulantFactor;
    simRef.current.oxygenLpm = oxygenLpm;
    simRef.current.hr = snap.hr;
    simRef.current.vasoconstriction = snap.vasoconstriction;
    simRef.current.saO2 = snap.saO2;
  }, [
    bloodLossPct,
    tempC,
    airwayBlockPct,
    directPressurePct,
    anticoagulantFactor,
    oxygenLpm,
    snap.hr,
    snap.vasoconstriction,
    snap.saO2,
  ]);

  // Clean up clotBurstNotice timeout on unmount
  useEffect(() => {
    return () => {
      if (clotNoticeTimerRef.current) {
        clearTimeout(clotNoticeTimerRef.current);
        clotNoticeTimerRef.current = null;
      }
    };
  }, []);

  const applyParams = (p) => {
    if (p.bloodLossPct !== undefined) setBloodLossPct(p.bloodLossPct);
    if (p.tempC !== undefined) setTempC(p.tempC);
    if (p.airwayBlockPct !== undefined) setAirwayBlockPct(p.airwayBlockPct);
    if (p.directPressurePct !== undefined) setDirectPressurePct(p.directPressurePct);
    setAnticoagulantFactor(p.anticoagulantFactor ?? 1.0);
    setBetaBlocker(Boolean(p.betaBlocker));
    setOxygenLpm(p.oxygenLpm ?? 0);
    setIcpMmHg(p.icpMmHg ?? 10);
    if (clotNoticeTimerRef.current) {
      clearTimeout(clotNoticeTimerRef.current);
      clotNoticeTimerRef.current = null;
    }
    setClotBurstNotice(null);
  };

  const syncFromLiveTrauma = () => {
    if (!livePhysiology) return;
    setBloodLossPct(Math.min(48, Math.round(livePhysiology.bloodLossPct || 0)));
    setTempC(Number((livePhysiology.tempC ?? 36.8).toFixed(1)));
    setAirwayBlockPct(livePhysiology.spo2 < 94 ? Math.min(70, Math.round((97 - livePhysiology.spo2) * 4)) : 0);
    setDirectPressurePct(livePhysiology.bleedingStopped ? 90 : 0);
    setAnticoagulantFactor(livePhysiology.patientModifiers?.anticoagulantFactor ?? 1.0);
    setBetaBlocker(Boolean(livePhysiology.patientModifiers?.betaBlockerMaxHr));
    setIcpMmHg(Math.max(10, Math.min(45, Math.round(livePhysiology.icpMmHg ?? 10))));
  };

  // Predict-Observe-Explain (POE) handlers
  const activeChallenge = PHYSIOLOGY_PREDICTION_CHALLENGES[poeIndex] || PHYSIOLOGY_PREDICTION_CHALLENGES[0];
  const activePoeResult = poeAnswers[activeChallenge.id];
  const poeCompletedCount = Object.keys(poeAnswers).length;
  const poeCorrectCount = Object.values(poeAnswers).filter((a) => a.correct).length;

  const handleSubmitPrediction = (optionId) => {
    if (poeAnswers[activeChallenge.id]) return;
    const isCorrect = optionId === activeChallenge.correctId;
    const nextAnswers = {
      ...poeAnswers,
      [activeChallenge.id]: { selectedId: optionId, correct: isCorrect },
    };
    setPoeAnswers(nextAnswers);
    // OBSERVE step: automatically apply exact experiment parameters to the live lab & microscope!
    applyParams(activeChallenge.params);
    if (isCorrect) {
      clinicalAudio.playTone(860, 110, 0.05, 'sine');
    } else {
      clinicalAudio.playTone(320, 140, 0.05, 'triangle');
    }

    // Auto-record once all 6 POE challenges are completed
    if (Object.keys(nextAnswers).length === PHYSIOLOGY_PREDICTION_CHALLENGES.length && !poeSaved) {
      const totalRight = Object.values(nextAnswers).filter((a) => a.correct).length;
      const pctScore = Math.round((totalRight / PHYSIOLOGY_PREDICTION_CHALLENGES.length) * 100);
      setPoeSaved(true);
      recordSessionAttempt({
        type: 'micro_drill',
        scenarioId: 'physiology_poe_lab',
        title: 'מעבדת פיזיולוגיה — חידון נבא-צפה-הסבר (POE)',
        score: pctScore,
        criticalFail: false,
        errors: [],
        durationSec: 120,
        systemId: 'cardiovascular',
      });
    }
  };

  const resetPoeQuiz = () => {
    setPoeAnswers({});
    setPoeIndex(0);
    setPoeSaved(false);
  };

  // =========================================================
  // LIVE INTRAVASCULAR MICROSCOPE CANVAS (60FPS)
  // =========================================================
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');

    const W = 680;
    const H = 260;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const rect = canvas.parentElement.getBoundingClientRect();
      canvas.width = Math.max(300, Math.floor(rect.width * dpr));
      canvas.height = Math.max(200, Math.floor(rect.height * dpr));
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas.parentElement);

    const rbcs = Array.from({ length: 44 }, () => ({
      x: Math.random() * W,
      y: 75 + Math.random() * 110,
      rx: 10 + Math.random() * 3.5,
      ry: 5.5 + Math.random() * 2,
      rot: (Math.random() - 0.5) * 0.5,
      speed: 70 + Math.random() * 65,
      escaping: false,
      vy: 0,
    }));

    const platelets = Array.from({ length: 28 }, () => ({
      x: Math.random() * W,
      y: 70 + Math.random() * 120,
      r: 3 + Math.random() * 1.8,
      speed: 85 + Math.random() * 55,
    }));

    let rafId = 0;
    let lastTs = 0;
    let clock = 0;

    const render = (ts) => {
      rafId = requestAnimationFrame(render);
      if (!lastTs) lastTs = ts;
      const dt = Math.min(0.05, (ts - lastTs) / 1000);
      lastTs = ts;
      clock += dt;

      const s = simRef.current;
      const vaso = s.vasoconstriction ?? Math.min(0.95, s.bloodLossPct / 38);
      const tempDeficit = Math.max(0, 36.5 - s.tempC);
      const hypoFactor = Math.max(0.18, 1 - tempDeficit * 0.14 - Math.max(0, 35.0 - s.tempC) * 0.1);
      const anticoag = s.anticoagulantFactor ?? 1.0;
      const oxyRatio = Math.max(0, Math.min(1, ((s.saO2 ?? 98) - 64) / 36));

      // Smooth continuous clot buildup inside microscope (no jump discontinuity!)
      const pressureBuild = Math.max(0, s.directPressurePct / 85);
      if (s.directPressurePct >= 35) {
        s.clotLevel = Math.min(100, s.clotLevel + dt * 19 * hypoFactor * anticoag * pressureBuild);
      } else {
        s.clotLevel = Math.max(0, s.clotLevel - dt * (24 - s.directPressurePct * 0.45));
      }

      const constrictPx = vaso * 28;
      const topWallY = 56 + constrictPx;
      const botWallY = 204 - constrictPx;
      const tearX1 = 304;
      const tearX2 = 376;

      const beatHz = Math.max(0.7, (s.hr || 76) / 60);
      const pulseBoost = 0.72 + Math.pow(Math.max(0, Math.sin(clock * Math.PI * 2 * beatHz)), 2) * 0.65;
      const pressureSlow = 1 - (s.directPressurePct / 100) * 0.65;
      const flowSpeedMult = pulseBoost * pressureSlow * (1 + vaso * 0.45);

      ctx.save();
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.scale(canvas.width / W, canvas.height / H);

      ctx.fillStyle = s.tempC < 35.5 ? '#141e33' : '#1b1018';
      ctx.fillRect(0, 0, W, H);

      const lumenGrad = ctx.createLinearGradient(0, topWallY, 0, botWallY);
      lumenGrad.addColorStop(0, '#3a0812');
      lumenGrad.addColorStop(0.5, '#590d1c');
      lumenGrad.addColorStop(1, '#360710');
      ctx.fillStyle = lumenGrad;
      ctx.fillRect(0, topWallY, W, botWallY - topWallY);

      const drawWallSegment = (x1, x2, y, isTop) => {
        ctx.fillStyle = '#a83644';
        ctx.fillRect(x1, isTop ? y - 22 : y, x2 - x1, 22);
        for (let ex = x1; ex < x2 - 8; ex += 24) {
          ctx.fillStyle = '#e88b92';
          ctx.strokeStyle = '#751c27';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.roundRect(ex + 1, isTop ? y - 8 : y, 22, 8, 3);
          ctx.fill();
          ctx.stroke();
        }
      };

      drawWallSegment(0, tearX1, topWallY, true);
      drawWallSegment(tearX2, W, topWallY, true);
      drawWallSegment(0, W, botWallY, false);

      if (s.directPressurePct > 15) {
        const alpha = Math.min(0.95, s.directPressurePct / 100);
        ctx.fillStyle = `rgba(56, 189, 248, ${alpha * 0.35})`;
        ctx.strokeStyle = `rgba(125, 211, 252, ${alpha})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(tearX1 - 18, Math.max(4, topWallY - 38), tearX2 - tearX1 + 36, 26, 8);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#e0f2fe';
        ctx.font = 'bold 11px "Segoe UI", Arial';
        ctx.textAlign = 'center';
        ctx.fillText(`לחץ ישיר (${s.directPressurePct}%)`, (tearX1 + tearX2) * 0.5, Math.max(20, topWallY - 21));
      }

      ctx.strokeStyle = '#fde68a';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(tearX1, topWallY - 12);
      ctx.lineTo(tearX1 + 8, topWallY + 2);
      ctx.moveTo(tearX2, topWallY - 12);
      ctx.lineTo(tearX2 - 8, topWallY + 2);
      ctx.stroke();

      const activeRbcCount = Math.max(14, Math.round(rbcs.length * (1 - s.bloodLossPct / 65)));
      const rCol = Math.round(110 + oxyRatio * 140);
      const gCol = Math.round(18 + oxyRatio * 20);
      const bCol = Math.round(92 - oxyRatio * 62);

      for (let i = 0; i < activeRbcCount; i++) {
        const c = rbcs[i];
        c.x += c.speed * flowSpeedMult * dt;

        const nearTear = c.x > tearX1 + 6 && c.x < tearX2 - 6 && c.y < topWallY + 28;
        if (nearTear && s.clotLevel < 72 && s.directPressurePct < 70 && Math.random() < 0.08) {
          c.escaping = true;
          c.vy = -(75 + Math.random() * 90);
        }

        if (c.escaping) {
          c.y += c.vy * dt;
          if (c.y < -15) {
            c.escaping = false;
            c.x = -12;
            c.y = topWallY + 14 + Math.random() * Math.max(20, botWallY - topWallY - 28);
          }
        } else {
          const minY = topWallY + 11;
          const maxY = botWallY - 11;
          if (c.y < minY) c.y = minY + 2;
          if (c.y > maxY) c.y = maxY - 2;
          if (c.x > W + 16) {
            c.x = -16;
            c.y = minY + Math.random() * Math.max(12, maxY - minY);
          }
        }

        ctx.save();
        ctx.translate(c.x, c.y);
        ctx.rotate(c.rot);
        ctx.fillStyle = `rgb(${rCol}, ${gCol}, ${bCol})`;
        ctx.beginPath();
        ctx.ellipse(0, 0, c.rx, c.ry, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(60, 4, 14, 0.45)';
        ctx.beginPath();
        ctx.ellipse(0, 0, c.rx * 0.46, c.ry * 0.42, 0, 0, Math.PI * 2);
        ctx.fill();
        if (oxyRatio > 0.35) {
          ctx.fillStyle = `rgba(125, 211, 252, ${Math.min(1, oxyRatio * 0.95)})`;
          ctx.beginPath();
          ctx.arc(-c.rx * 0.4, -1, 1.7, 0, Math.PI * 2);
          ctx.arc(c.rx * 0.4, 1, 1.7, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      const stuckQuota = Math.round((s.clotLevel / 100) * 16);
      platelets.forEach((p, idx) => {
        if (idx < stuckQuota) {
          const px = tearX1 + 6 + ((idx * 17) % (tearX2 - tearX1 - 12));
          const py = topWallY - 4 + ((idx * 7) % 14);
          ctx.fillStyle = '#fde047';
          ctx.beginPath();
          ctx.arc(px, py, p.r + 1.1, 0, Math.PI * 2);
          ctx.fill();
        } else {
          p.x += p.speed * flowSpeedMult * dt;
          if (p.x > W + 10) {
            p.x = -10;
            p.y = topWallY + 10 + Math.random() * Math.max(16, botWallY - topWallY - 20);
          }
          p.y = Math.max(topWallY + 7, Math.min(botWallY - 7, p.y));
          ctx.fillStyle = 'rgba(254, 240, 138, 0.78)';
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
          ctx.fill();
        }
      });

      if (s.clotLevel > 22) {
        const cf = (s.clotLevel - 22) / 78;
        ctx.save();
        ctx.strokeStyle = `rgba(254, 249, 195, ${0.35 + cf * 0.65})`;
        ctx.lineWidth = 1.4 + cf * 1.2;
        const strands = Math.max(2, Math.round(cf * 12));
        for (let k = 0; k < strands; k++) {
          const sx = tearX1 + (k / strands) * (tearX2 - tearX1);
          ctx.beginPath();
          ctx.moveTo(sx, topWallY - 10);
          ctx.lineTo(tearX2 - (k / strands) * (tearX2 - tearX1), topWallY + 9);
          ctx.stroke();
        }
        ctx.restore();
      }

      if (s.tempC < 35.5) {
        ctx.fillStyle = 'rgba(56, 189, 248, 0.14)';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#7dd3fc';
        ctx.font = 'bold 11.5px "Segoe UI", Arial';
        ctx.textAlign = 'left';
        ctx.fillText(`❄️ היפותרמיה (${s.tempC.toFixed(1)}°C) — אנזימי קרישה ${Math.round(hypoFactor * anticoag * 100)}%`, 14, 22);
      } else if (anticoag < 0.95) {
        ctx.fillStyle = '#fde68a';
        ctx.font = 'bold 11.5px "Segoe UI", Arial';
        ctx.textAlign = 'left';
        ctx.fillText(
          `💊 מדלל דם פעיל (${anticoag <= 0.6 ? 'אליקוויס 55%' : 'אספירין 72%'}) — האטת בניית פיברין!`,
          14,
          22
        );
      }

      ctx.fillStyle = 'rgba(241, 245, 249, 0.88)';
      ctx.font = 'bold 11.5px "Segoe UI", Arial';
      ctx.textAlign = 'right';
      ctx.fillText(
        `קוטר כלי דם: ${Math.round((1 - vaso * 0.42) * 100)}%  •  קריש פיברין: ${Math.round(s.clotLevel)}%  •  SaO₂ ${s.saO2}%`,
        W - 14,
        H - 12
      );

      ctx.restore();
    };

    rafId = requestAnimationFrame(render);
    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, []);

  // Determine live activation status of each node in Causal Graph
  const getNodeStatus = (id) => {
    if (id === 'trigger_loss') return bloodLossPct >= 30 ? 'crit' : bloodLossPct >= 10 ? 'warn' : 'ok';
    if (id === 'preload_drop') return bloodLossPct >= 28 ? 'crit' : bloodLossPct >= 12 ? 'warn' : 'ok';
    if (id === 'baroreceptors') return bloodLossPct >= 12 || airwayBlockPct >= 30 || snap.cushingActive ? 'warn' : 'ok';
    if (id === 'tachycardia') return snap.hr >= 125 || (betaBlocker && bloodLossPct >= 25) ? 'crit' : snap.hr >= 98 ? 'warn' : 'ok';
    if (id === 'vasoconstriction') return snap.vasoconstriction >= 0.7 ? 'crit' : snap.vasoconstriction >= 0.3 ? 'warn' : 'ok';
    if (id === 'respiratory_comp') return snap.saO2 < 90 || snap.rr >= 28 ? 'crit' : snap.rr >= 20 || airwayBlockPct > 15 ? 'warn' : 'ok';
    if (id === 'decompensation') return snap.sbp < 95 || snap.map < 65 ? 'crit' : snap.sbp < 110 ? 'warn' : 'ok';
    if (id === 'cerebral_hypoxia') return snap.avpu === 'P' || snap.avpu === 'U' || snap.cpp < 60 ? 'crit' : snap.avpu === 'V' || snap.cushingActive ? 'warn' : 'ok';
    if (id === 'lethal_triad') return snap.lethalTriadActive || tempC <= 35.0 ? 'crit' : tempC < 36.0 || anticoagulantFactor < 0.9 ? 'warn' : 'ok';
    return 'ok';
  };

  const selectedNode = CAUSAL_NODES.find((n) => n.id === selectedNodeId) || CAUSAL_NODES[4];
  const nodeMap = Object.fromEntries(CAUSAL_NODES.map((n) => [n.id, n]));

  return (
    <div className="phys-lab-layout">
      {/* RIGHT COLUMN: 8 INTERACTIVE CONTROLS + PRESETS */}
      <aside className="panel phys-controls-col">
        <div className="panel-header">
          <div className="panel-title">
            <Sliders size={16} className="text-sky" />
            <span>מעבדת ניסויים — "מה קורה אם...?"</span>
          </div>
          <button type="button" className="mini-chip" onClick={syncFromLiveTrauma} title="טען נתונים מהפצוע החי בטאב הטראומה">
            <RefreshCw size={12} /> סנכרן
          </button>
        </div>

        <div className="phys-controls-body">
          {/* Core 4 Sliders */}
          <div className="sandbox-slider-card">
            <div className="slider-head">
              <span>🩸 איבוד דם מהגוף</span>
              <strong style={{ color: bloodLossPct >= 30 ? '#fca5a5' : '#fcd34d' }}>
                {bloodLossPct}% ({snap.lostMl} מ"ל)
              </strong>
            </div>
            <input
              type="range"
              min={0}
              max={48}
              value={bloodLossPct}
              onChange={(e) => setBloodLossPct(Number(e.target.value))}
              className="peel-slider"
              aria-label="אחוז איבוד דם"
            />
            <div className="slider-sub">שלב הלם ATLS: {snap.shockClass === 0 ? 'תקין' : `שלב ${snap.shockClass}`}</div>
          </div>

          <div className="sandbox-slider-card">
            <div className="slider-head">
              <span><Snowflake size={13} style={{ verticalAlign: 'middle' }} /> חום גוף (המשולש הקטלני)</span>
              <strong style={{ color: tempC < 35.5 ? '#7dd3fc' : '#6ee7b7' }}>{tempC.toFixed(1)}°C</strong>
            </div>
            <input
              type="range"
              min={33.5}
              max={37.2}
              step={0.1}
              value={tempC}
              onChange={(e) => setTempC(Number(e.target.value))}
              className="peel-slider"
              aria-label="חום גוף"
            />
            <div className="slider-sub">פעילות אנזימי קרישה: <strong>{snap.enzymePct}%</strong></div>
          </div>

          <div className="sandbox-slider-card">
            <div className="slider-head">
              <span>🫁 חסימת אוורור / נתיב אוויר</span>
              <strong style={{ color: airwayBlockPct > 40 ? '#fca5a5' : '#38bdf8' }}>{airwayBlockPct}%</strong>
            </div>
            <input
              type="range"
              min={0}
              max={85}
              value={airwayBlockPct}
              onChange={(e) => setAirwayBlockPct(Number(e.target.value))}
              className="peel-slider"
              aria-label="חסימת אוורור"
            />
            <div className="slider-sub">גורם להורדת SaO₂ וצבירת EtCO₂!</div>
          </div>

          <div className="sandbox-slider-card">
            <div className="slider-head">
              <span>✋ עוצמת לחץ ישיר על הקרע</span>
              <strong style={{ color: directPressurePct >= 60 ? '#6ee7b7' : '#fcd34d' }}>{directPressurePct}%</strong>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              value={directPressurePct}
              onChange={(e) => setDirectPressurePct(Number(e.target.value))}
              className="peel-slider"
              aria-label="עוצמת לחץ ישיר"
            />
            <div className="slider-sub">רציף ללא קפיצות — העלה ל-90% ואז הורד ל-0% לצפייה בקריעת הקריש!</div>
          </div>

          {/* NEW CONTROL 5: Anticoagulants */}
          <div className="sandbox-slider-card">
            <div className="slider-head">
              <span><Pill size={13} style={{ verticalAlign: 'middle' }} /> מדללי דם (Anticoagulants)</span>
              <strong style={{ color: anticoagulantFactor < 1 ? '#fde68a' : '#6ee7b7' }}>
                {anticoagulantFactor === 1 ? 'ללא' : anticoagulantFactor === 0.72 ? 'אספירין (72%)' : 'אליקוויס (55%)'}
              </strong>
            </div>
            <div className="segmented" style={{ width: '100%' }}>
              {[
                { val: 1.0, label: 'ללא' },
                { val: 0.72, label: 'אספירין' },
                { val: 0.55, label: 'אליקוויס' },
              ].map((opt) => (
                <button
                  key={opt.val}
                  type="button"
                  style={{ flex: 1, justifyContent: 'center' }}
                  className={Math.abs(anticoagulantFactor - opt.val) < 0.02 ? 'active' : ''}
                  onClick={() => setAnticoagulantFactor(opt.val)}
                >
                  {opt.label}
                </button>
              ))}
            </div>
            <div className="slider-sub">מאט את מפל הקרישה וטוויית הפיברין במיקרוסקופ!</div>
          </div>

          {/* NEW CONTROL 6: Beta-Blocker Toggle */}
          <div className="sandbox-slider-card">
            <div className="slider-head">
              <span><Shield size={13} style={{ verticalAlign: 'middle' }} /> חוסמי בטא (Beta-Blocker)</span>
              <button
                type="button"
                className={`mini-chip ${betaBlocker ? 'active' : ''}`}
                style={{
                  borderColor: betaBlocker ? '#f59e0b' : undefined,
                  background: betaBlocker ? 'rgba(245,158,11,0.22)' : undefined,
                  color: betaBlocker ? '#fde68a' : undefined,
                }}
                onClick={() => setBetaBlocker((v) => !v)}
              >
                {betaBlocker ? 'פעיל (תקרת HR 82!) ✓' : 'כבוי'}
              </button>
            </div>
            <div className="slider-sub">ממסך טכיקרדיה מפצה בהלם — סכנת פספוס הלם עמוק!</div>
          </div>

          {/* NEW CONTROL 7: Supplemental Oxygen */}
          <div className="sandbox-slider-card">
            <div className="slider-head">
              <span><Wind size={13} style={{ verticalAlign: 'middle' }} /> חמצן משלים (L/min)</span>
              <strong style={{ color: oxygenLpm > 0 ? '#38bdf8' : '#94a3b8' }}>{oxygenLpm} ל׳/דק׳</strong>
            </div>
            <input
              type="range"
              min={0}
              max={15}
              step={1}
              value={oxygenLpm}
              onChange={(e) => setOxygenLpm(Number(e.target.value))}
              className="peel-slider"
              aria-label="חמצן משלים בליטרים לדקה"
            />
            <div className="slider-sub">0 (אוויר חדר 21%) ➔ 15 ל׳/דק׳ (מסיכת העשרה ~95%)</div>
          </div>

          {/* NEW CONTROL 8: ICP / Cushing's Triad */}
          <div className="sandbox-slider-card">
            <div className="slider-head">
              <span><Brain size={13} style={{ verticalAlign: 'middle' }} /> לחץ תוך-גולגולתי (ICP)</span>
              <strong style={{ color: snap.cushingActive ? '#fca5a5' : '#6ee7b7' }}>
                {icpMmHg} mmHg {snap.cushingActive ? '⚠️ קושינג!' : ''}
              </strong>
            </div>
            <input
              type="range"
              min={10}
              max={45}
              step={1}
              value={icpMmHg}
              onChange={(e) => setIcpMmHg(Number(e.target.value))}
              className="peel-slider"
              aria-label="לחץ תוך גולגולתי"
            />
            <div className="slider-sub">תקין 10–15 • מעל 22: משולש קושינג (↑SBP + ↓HR) וירידת CPP!</div>
          </div>

          {/* Preset Experiments */}
          <div>
            <div className="tool-section-label"><span>🧪 ניסויים מודרכים בלחיצה אחת ({LAB_PRESETS.length})</span></div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
              {LAB_PRESETS.map((pr) => (
                <button
                  key={pr.id}
                  type="button"
                  className="preset-exp-btn"
                  onClick={() => applyParams(pr)}
                >
                  <strong>{pr.name}</strong>
                  <span>{pr.desc}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </aside>

      {/* CENTER & LEFT MAIN LAB AREA */}
      <section className="phys-main-col">
        {/* TOP MODE BAR: PREDICT-OBSERVE-EXPLAIN TOGGLE + ALERTS */}
        <div
          className="panel"
          style={{
            padding: '9px 13px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 8,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <button
              type="button"
              onClick={() => setPoeOpen((v) => !v)}
              style={{
                background: poeOpen
                  ? 'linear-gradient(135deg, #7c3aed, #5b21b6)'
                  : 'rgba(124, 58, 237, 0.18)',
                border: '1px solid #a78bfa',
                color: '#fff',
                borderRadius: 8,
                padding: '6px 12px',
                fontSize: '0.79rem',
                fontWeight: 800,
                cursor: 'pointer',
                fontFamily: 'inherit',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
              }}
            >
              <HelpCircle size={15} />
              <span>
                {poeOpen ? 'הסתר אתגר "נבא לפני שתנסה"' : '🧠 מצב חידון מדעי: "נבא לפני שתנסה" (6 אתגרים)'}
              </span>
            </button>
            <span style={{ fontSize: '0.74rem', color: '#c4b5fd', fontWeight: 700 }}>
              הושלמו {poeCompletedCount}/{PHYSIOLOGY_PREDICTION_CHALLENGES.length} ({poeCorrectCount} נכונות)
            </span>
          </div>

          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            {snap.cushingActive && (
              <span style={{ padding: '3px 9px', borderRadius: 99, background: 'rgba(127,29,29,0.55)', border: '1px solid #ef4444', color: '#fecaca', fontSize: '0.72rem', fontWeight: 800 }}>
                🧠 משולש קושינג פעיל (ICP {snap.icpMmHg} • CPP {snap.cpp})!
              </span>
            )}
            {betaBlocker && bloodLossPct >= 20 && (
              <span style={{ padding: '3px 9px', borderRadius: 99, background: 'rgba(120,53,15,0.55)', border: '1px solid #f59e0b', color: '#fde68a', fontSize: '0.72rem', fontWeight: 800 }}>
                🛡️ חוסם בטא ממסך דופק בהלם!
              </span>
            )}
            {snap.lethalTriadActive && (
              <span style={{ padding: '3px 9px', borderRadius: 99, background: 'rgba(127,29,29,0.65)', border: '1px solid #ef4444', color: '#fecaca', fontSize: '0.72rem', fontWeight: 800 }}>
                ⚠️ המשולש הקטלני פעיל (חמצת pH {snap.arterialPh} + היפותרמיה + הפרעת קרישה)!
              </span>
            )}
          </div>
        </div>

        {/* PREDICT-OBSERVE-EXPLAIN (POE) INTERACTIVE CHALLENGE PANEL */}
        {poeOpen && (
          <div
            className="panel"
            style={{
              padding: '13px 15px',
              border: '1.5px solid rgba(167, 139, 250, 0.55)',
              background: 'rgba(17, 24, 46, 0.94)',
              display: 'flex',
              flexDirection: 'column',
              gap: 10,
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 7, fontWeight: 900, color: '#ddd6fe', fontSize: '0.92rem' }}>
                <Award size={18} style={{ color: '#a78bfa' }} />
                <span>נבא לפני שתנסה (Predict → Observe → Explain) — {activeChallenge.title}</span>
              </div>
              <div style={{ display: 'flex', gap: 4 }}>
                {PHYSIOLOGY_PREDICTION_CHALLENGES.map((ch, idx) => {
                  const res = poeAnswers[ch.id];
                  return (
                    <button
                      key={ch.id}
                      type="button"
                      onClick={() => setPoeIndex(idx)}
                      style={{
                        width: 28,
                        height: 26,
                        borderRadius: 6,
                        border: `1px solid ${poeIndex === idx ? '#a78bfa' : res ? (res.correct ? '#10b981' : '#ef4444') : 'var(--border)'}`,
                        background: poeIndex === idx ? 'rgba(124,58,237,0.35)' : res ? (res.correct ? 'rgba(16,185,129,0.2)' : 'rgba(239,68,68,0.2)') : 'rgba(15,23,42,0.8)',
                        color: '#fff',
                        fontSize: '0.73rem',
                        fontWeight: 800,
                        cursor: 'pointer',
                        fontFamily: 'inherit',
                      }}
                    >
                      {idx + 1}
                    </button>
                  );
                })}
                <button type="button" className="mini-chip" onClick={resetPoeQuiz}>איפוס</button>
              </div>
            </div>

            <div style={{ fontSize: '0.84rem', color: '#f8fafc', fontWeight: 600 }}>
              {activeChallenge.question}
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              {activeChallenge.options.map((opt) => {
                const answered = Boolean(activePoeResult);
                const isChosen = activePoeResult?.selectedId === opt.id;
                const isRight = opt.id === activeChallenge.correctId;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    disabled={answered}
                    onClick={() => handleSubmitPrediction(opt.id)}
                    style={{
                      textAlign: 'right',
                      padding: '8px 11px',
                      borderRadius: 8,
                      border: `1.5px solid ${
                        answered
                          ? isRight
                            ? '#10b981'
                            : isChosen
                              ? '#ef4444'
                              : 'var(--border)'
                          : 'rgba(148,163,184,0.28)'
                      }`,
                      background: answered
                        ? isRight
                          ? 'rgba(6, 78, 59, 0.4)'
                          : isChosen
                            ? 'rgba(127, 29, 29, 0.4)'
                            : 'rgba(15, 23, 42, 0.6)'
                        : 'rgba(22, 34, 58, 0.85)',
                      color: '#f8fafc',
                      fontSize: '0.79rem',
                      fontWeight: 700,
                      cursor: answered ? 'default' : 'pointer',
                      fontFamily: 'inherit',
                      display: 'flex',
                      alignItems: 'center',
                      gap: 8,
                    }}
                  >
                    {answered && isRight && <CheckCircle2 size={15} style={{ color: '#34d399', flexShrink: 0 }} />}
                    {answered && isChosen && !isRight && <XCircle size={15} style={{ color: '#f87171', flexShrink: 0 }} />}
                    <span>{opt.label}</span>
                  </button>
                );
              })}
            </div>

            {activePoeResult && (
              <div
                style={{
                  padding: '9px 12px',
                  borderRadius: 9,
                  background: activePoeResult.correct ? 'rgba(6, 78, 59, 0.35)' : 'rgba(120, 53, 15, 0.38)',
                  border: `1px solid ${activePoeResult.correct ? '#10b981' : '#f59e0b'}`,
                  fontSize: '0.79rem',
                  color: '#f8fafc',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: 10,
                  flexWrap: 'wrap',
                }}
              >
                <div style={{ flex: 1 }}>
                  <strong style={{ color: activePoeResult.correct ? '#6ee7b7' : '#fde68a' }}>
                    {activePoeResult.correct ? '🎉 ניבוי מדויק! ' : '💡 צפה בניסוי החי למטה וראה למה: '}
                  </strong>
                  {activeChallenge.explanation}
                </div>
                {poeIndex < PHYSIOLOGY_PREDICTION_CHALLENGES.length - 1 && (
                  <button
                    type="button"
                    className="mini-chip active"
                    onClick={() => setPoeIndex((i) => i + 1)}
                  >
                    לאתגר הבא ←
                  </button>
                )}
              </div>
            )}

            {poeSaved && (
              <div style={{ fontSize: '0.75rem', color: '#6ee7b7', fontWeight: 700 }}>
                ✓ השלמת את כל 6 אתגרי "נבא לפני שתנסה" ({poeCorrectCount}/6) — הציון נשמר במעקב הלמידה (LearningStore)!
              </div>
            )}
          </div>
        )}

        {/* PRIMARY VITALS RIBBON */}
        <div className="phys-vitals-ribbon">
          <div className="pv-chip"><span>❤️ דופק</span><strong style={{ color: '#34d399' }}>{snap.hr} BPM</strong></div>
          <div className="pv-chip"><span>🩺 לחץ דם</span><strong style={{ color: '#f472b6' }}>{snap.sbp}/{snap.dbp} (MAP {snap.map})</strong></div>
          <div className="pv-chip"><span>🫁 נשימה</span><strong style={{ color: '#38bdf8' }}>{snap.rr} /דקה</strong></div>
          <div className="pv-chip"><span>🫧 SaO₂</span><strong style={{ color: snap.saO2 < 90 ? '#fca5a5' : '#60a5fa' }}>{snap.saO2}%</strong></div>
          <div className="pv-chip"><span>🧠 AVPU / GCS</span><strong style={{ color: snap.avpu === 'A' ? '#6ee7b7' : '#fca5a5' }}>{snap.avpu} ({snap.gcs})</strong></div>
          <div className="pv-chip"><span>🧬 יעילות קרישה</span><strong style={{ color: snap.clotEfficiencyPct < 45 ? '#fca5a5' : '#fcd34d' }}>{snap.clotEfficiencyPct}%</strong></div>
        </div>

        {/* ADVANCED DERIVED HEMODYNAMICS & METABOLISM RIBBON */}
        <div className="phys-vitals-ribbon">
          <div className="pv-chip">
            <span>💓 CO / SV</span>
            <strong style={{ color: snap.coLpm < 4.0 ? '#fca5a5' : '#7dd3fc' }}>{snap.coLpm} L/m ({snap.svMl}mL)</strong>
          </div>
          <div className="pv-chip">
            <span>🩸 SVR</span>
            <strong style={{ color: snap.svrDynes > 1700 ? '#fde68a' : '#cbd5e1' }}>{snap.svrDynes} dyn</strong>
          </div>
          <div className="pv-chip">
            <span>🧠 CPP (MAP−ICP)</span>
            <strong style={{ color: snap.cpp < 60 ? '#fca5a5' : '#6ee7b7' }}>{snap.cpp} mmHg</strong>
          </div>
          <div className="pv-chip">
            <span>📡 PI / Shock Idx</span>
            <strong style={{ color: snap.perfusionIndex < 1.2 || snap.shockIndex >= 1.0 ? '#fca5a5' : '#a7f3d0' }}>
              {snap.perfusionIndex} / {snap.shockIndex}
            </strong>
          </div>
          <div className="pv-chip">
            <span>💨 EtCO₂</span>
            <strong style={{ color: snap.etco2 < 28 || snap.etco2 > 46 ? '#fde68a' : '#fbbf24' }}>{snap.etco2} mmHg</strong>
          </div>
          <div className="pv-chip">
            <span>🧪 לקטט / pH</span>
            <strong style={{ color: snap.arterialPh < 7.32 ? '#fca5a5' : '#6ee7b7' }}>
              {snap.lactateMmol} / {snap.arterialPh}
            </strong>
          </div>
        </div>

        {/* 1. LIVE INTRAVASCULAR MICROSCOPE */}
        <div className="panel">
          <div className="panel-header">
            <div className="panel-title">
              <Microscope size={16} className="text-sky" />
              <span>מיקרוסקופ תוך-וסקולרי חי — תאים, חמצן, טסיות, פיברין, מדללי דם וכיווץ כלי דם</span>
            </div>
            <span className="panel-badge">הגדלה ×400 (חי)</span>
          </div>

          <div className="microscope-host">
            <canvas ref={canvasRef} className="microscope-canvas" />
            {clotBurstNotice && (
              <div className="microscope-alert">
                <AlertTriangle size={14} style={{ verticalAlign: 'middle', marginLeft: 5 }} />
                {clotBurstNotice}
              </div>
            )}
          </div>

          <div style={{ padding: '10px 13px', borderTop: '1px solid var(--border)' }}>
            <DeepDiveBox
              title="מה רואים עכשיו במיקרוסקופ (מנוע מאוחד)"
              simpleText="הדיסקיות האדומות הן כדוריות דם אדומות עם מולקולות חמצן (O₂), הנקודות הצהובות הן טסיות, ודפנות כלי הדם מתכווצות בזמן הלם (Vasoconstriction)."
              deepText="כל המספרים במעבדה מחושבים ישירות מ-PhysiologyEngine.js (ללא כפילות!). ניתן לראות כיצד אליקוויס/אספירין והיפותרמיה (<35.5°C) מאטים ישירות את טוויית רשת הפיברין, כיצד חוסמי בטא ממסכים עליית HR בזמן ש-CO צונח, וכיצד עליית ICP מעל 22 mmHg מפעילה את משולש קושינג (↑SBP, ↓HR) להצלת ה-CPP!"
              formula="CO = HR × SV • MAP = DBP + ⅓(SBP−DBP) • CPP = MAP − ICP • Shock Index = HR ÷ SBP"
              clinicalPearl="נסה להפעיל 'אליקוויס' + '34.0°C' ולהעלות לחץ ישיר ל-90%, ואז שחרר ל-0% כדי לצפות בהרס הקריש השביר!"
            />
          </div>
        </div>

        {/* 2. INTERACTIVE LIVE CAUSAL GRAPH + DEEP DIVE INSPECTOR (Fixed Horizontal Edges + Keyboard Accessible!) */}
        <div className="panel">
          <div className="panel-header">
            <div className="panel-title">
              <GitBranch size={16} className="text-emerald" />
              <span>מפת סיבה ותוצאה פיזיולוגית חיה (לחץ או נווט ב-Tab + Enter להסבר!)</span>
            </div>
            <div style={{ display: 'flex', gap: 8, fontSize: '0.7rem' }}>
              <span style={{ color: '#6ee7b7' }}>● תקין</span>
              <span style={{ color: '#fcd34d' }}>● פיצוי פעיל</span>
              <span style={{ color: '#fca5a5' }}>● כשל קריטי</span>
            </div>
          </div>

          <div className="causal-grid">
            <div className="causal-svg-wrap">
              <svg viewBox="0 0 680 415" width="100%" style={{ display: 'block', background: '#070d1b', borderRadius: 10 }}>
                <defs>
                  <marker id="arrNorm" markerWidth="7" markerHeight="7" refX="6" refY="3.5" orient="auto">
                    <polygon points="0 0, 7 3.5, 0 7" fill="#64748b" />
                  </marker>
                  <marker id="arrHot" markerWidth="7" markerHeight="7" refX="6" refY="3.5" orient="auto">
                    <polygon points="0 0, 7 3.5, 0 7" fill="#f59e0b" />
                  </marker>
                </defs>

                {/* Connecting Causal Arrows — FIXES the 3 diagonal horizontal edges cleanly! */}
                {CAUSAL_EDGES.map(([fromId, toId], idx) => {
                  const a = nodeMap[fromId];
                  const b = nodeMap[toId];
                  if (!a || !b) return null;
                  const hot = getNodeStatus(fromId) !== 'ok' && getNodeStatus(toId) !== 'ok';
                  const isHorizontal = Math.abs(a.y - b.y) < 30;

                  let x1, y1, x2, y2;
                  if (isHorizontal) {
                    const goingLeft = b.x < a.x;
                    x1 = goingLeft ? a.x - 98 : a.x + 98;
                    y1 = a.y;
                    x2 = goingLeft ? b.x + 100 : b.x - 100;
                    y2 = b.y;
                  } else {
                    x1 = a.x;
                    y1 = a.y + 24;
                    x2 = b.x;
                    y2 = b.y - 26;
                  }

                  return (
                    <line
                      key={idx}
                      x1={x1}
                      y1={y1}
                      x2={x2}
                      y2={y2}
                      stroke={hot ? '#f59e0b' : 'rgba(148,163,184,0.35)'}
                      strokeWidth={hot ? 2.4 : 1.4}
                      strokeDasharray={hot ? '6 4' : undefined}
                      markerEnd={hot ? 'url(#arrHot)' : 'url(#arrNorm)'}
                    />
                  );
                })}

                {/* Interactive Keyboard-Accessible Physiological Nodes */}
                {CAUSAL_NODES.map((node) => {
                  const st = getNodeStatus(node.id);
                  const isSel = selectedNodeId === node.id;
                  const fill = st === 'crit' ? '#450a14' : st === 'warn' ? '#3b2508' : '#0b2920';
                  const stroke = isSel ? '#38bdf8' : st === 'crit' ? '#ef4444' : st === 'warn' ? '#f59e0b' : '#10b981';
                  return (
                    <g
                      key={node.id}
                      role="button"
                      tabIndex={0}
                      aria-label={`${node.label} — ${node.sub}`}
                      aria-pressed={isSel}
                      style={{ cursor: 'pointer', outline: 'none' }}
                      onClick={() => setSelectedNodeId(node.id)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          setSelectedNodeId(node.id);
                        }
                      }}
                    >
                      <rect
                        x={node.x - 98}
                        y={node.y - 24}
                        width={196}
                        height={48}
                        rx={10}
                        fill={fill}
                        stroke={stroke}
                        strokeWidth={isSel ? 2.8 : 1.5}
                      />
                      <text x={node.x} y={node.y - 4} textAnchor="middle" fill="#f8fafc" fontSize="11.5" fontWeight="800">
                        {node.label}
                      </text>
                      <text x={node.x} y={node.y + 13} textAnchor="middle" fill="#94a3b8" fontSize="9.8">
                        {node.sub}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>

            {/* Selected Node Deep Dive Card */}
            <div className="causal-inspector">
              <div style={{ display: 'flex', alignItems: 'center', gap: 7, marginBottom: 8 }}>
                <Activity size={17} className="text-sky" />
                <strong style={{ fontSize: '0.95rem', color: '#7dd3fc' }}>{selectedNode.label}</strong>
              </div>
              <DeepDiveBox
                title="הסבר בהיר למתחיל"
                simpleText={selectedNode.simple}
                deepText={selectedNode.deep}
                formula={selectedNode.formula}
                clinicalPearl={selectedNode.pearl}
                defaultOpen={true}
              />
              <div className="causal-status-pill">
                <Zap size={13} />
                <span>
                  סטטוס צומת בניסוי הנוכחי:{' '}
                  <strong>
                    {getNodeStatus(selectedNode.id) === 'crit'
                      ? '🔴 כשל קריטי / פעילות קיצונית'
                      : getNodeStatus(selectedNode.id) === 'warn'
                        ? '🟠 מנגנון פיצוי מופעל'
                        : '🟢 מאוזן ותקין'}
                  </strong>
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
