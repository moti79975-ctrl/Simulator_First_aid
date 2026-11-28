import React, { useEffect, useRef, useState } from 'react';
import {
  Volume2,
  VolumeX,
  Bell,
  BellOff,
  Heart,
  Wind,
  Activity,
  Brain,
  Droplets,
  ShieldAlert,
  Clock,
  ChevronDown,
  ChevronUp,
  CheckCircle2,
  AlertTriangle,
  OctagonAlert,
  PauseCircle,
  Eye,
  Gauge,
} from 'lucide-react';
import {
  computeEcgRhythmSample,
  computePlethSample,
  computeCapnographySample,
  generateVitalExplanations,
  getAvpuDisplay,
} from '../engines/PhysiologyEngine';
import { clinicalAudio } from '../engines/ClinicalAudioEngine';
import DeepDiveBox from './DeepDiveBox';

function formatClock(sec) {
  const safe = Math.max(0, Number(sec) || 0);
  const m = Math.floor(safe / 60);
  const s = Math.floor(safe % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function getRhythmLabelHe(rhythm, hr, shockClass) {
  switch (rhythm) {
    case 'vf':
      return 'פרפור חדרים (VF — בר-שוק!)';
    case 'pvt':
      return 'טכיקרדיה חדרית (pVT — בר-שוק!)';
    case 'asystole':
      return 'אסיסטולה (לא בר-שוק)';
    case 'pea':
      return 'פעילות ללא דופק (PEA)';
    case 'stemi':
      return 'עליית ST (STEMI)';
    case 'afib':
      return 'פרפור פרוזדורים (AFib)';
    case 'svt':
      return 'טכיקרדיה על-חדרית (SVT)';
    case 'av_block':
      return 'חסם הולכה (AV Block)';
    case 'sinus':
    default:
      if (hr < 55) return 'ברדיקרדיה סינוס';
      if (shockClass >= 3) return 'טכיקרדיה חמורה / היפוקסיה';
      if (shockClass >= 1 || hr >= 100) return 'טכיקרדיה מפצה';
      return 'קצב סינוס תקין';
  }
}

/**
 * תגית חומרה נגישה לעיוורי צבעים — משלבת צורה + אייקון + מלל לצד הצבע
 */
function SeverityChip({ severity }) {
  if (severity === 'crit') {
    return (
      <span
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: 3,
          padding: '1px 6px',
          borderRadius: 99,
          fontSize: '0.64rem',
          fontWeight: 800,
          background: 'rgba(239, 68, 68, 0.25)',
          border: '1px solid rgba(239, 68, 68, 0.65)',
          color: '#fecaca',
        }}
        aria-label="מצב קריטי"
      >
        <OctagonAlert size={10} aria-hidden="true" />
        <span>◆ קריטי</span>
      </span>
    );
  }
  if (severity === 'warn') {
    return (
      <span
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: 3,
          padding: '1px 6px',
          borderRadius: 99,
          fontSize: '0.64rem',
          fontWeight: 800,
          background: 'rgba(245, 158, 11, 0.22)',
          border: '1px solid rgba(245, 158, 11, 0.6)',
          color: '#fde68a',
        }}
        aria-label="אזהרה"
      >
        <AlertTriangle size={10} aria-hidden="true" />
        <span>▲ חריג</span>
      </span>
    );
  }
  return (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 3,
        padding: '1px 6px',
        borderRadius: 99,
        fontSize: '0.64rem',
        fontWeight: 700,
        background: 'rgba(16, 185, 129, 0.16)',
        border: '1px solid rgba(16, 185, 129, 0.45)',
        color: '#a7f3d0',
      }}
      aria-label="תקין"
    >
      <CheckCircle2 size={10} aria-hidden="true" />
      <span>● תקין</span>
    </span>
  );
}

/**
 * src/components/MedicalMonitor.jsx
 * מוניטור רפואי חי (Multi-Parameter Monitor v3):
 * - אק"ג רב-קצבי (ECG Lead II) + גל דופק פלת' (SpO₂ Pleth) + קפנוגרפיה (EtCO₂)
 * - עצירה נקייה של סריקת הגלים בעת השהיה (paused) ללא סחיפת DC-offset
 * - שמע מאוחד דרך ClinicalAudioEngine (ביפ SpO₂ + התראות מדדים קריטיים)
 * - רצועת מדדים מתקדמים נפתחת (ALS / חובש): CO, SV, SVR, PI, EtCO₂, ICP/CPP, Lactate/pH, GCS, Pupils
 * - סימוני צורה + אייקון לצד הצבעים לנגישות עיוורי צבעים
 */
export default function MedicalMonitor({
  physiologyRef,
  physiology,
  eventLog = [],
  paused = false,
}) {
  const ecgCanvasRef = useRef(null);
  const plethCanvasRef = useRef(null);
  const capnoCanvasRef = useRef(null);

  const soundEnabledRef = useRef(false);
  const alarmsEnabledRef = useRef(false);
  const pausedRef = useRef(Boolean(paused));
  const lastBeatRef = useRef(-1);
  const lastAlarmMsRef = useRef(0);

  const [soundEnabled, setSoundEnabled] = useState(false);
  const [alarmsEnabled, setAlarmsEnabled] = useState(false);
  const [alsOpen, setAlsOpen] = useState(false);

  useEffect(() => {
    pausedRef.current = Boolean(paused);
  }, [paused]);

  const toggleSound = () => {
    const next = !soundEnabled;
    soundEnabledRef.current = next;
    setSoundEnabled(next);
    if (next) {
      if (clinicalAudio.isMuted()) clinicalAudio.setMuted(false);
      clinicalAudio.playMonitorBeep(physiologyRef?.current?.spo2 ?? physiology?.spo2 ?? 99);
    }
  };

  const toggleAlarms = () => {
    const next = !alarmsEnabled;
    alarmsEnabledRef.current = next;
    setAlarmsEnabled(next);
    if (next) {
      if (clinicalAudio.isMuted()) clinicalAudio.setMuted(false);
      clinicalAudio.playTone(740, 80, 0.04, 'triangle');
    }
  };

  // Live 60FPS ECG + Pleth + EtCO2 oscilloscope rendering & ClinicalAudioEngine beat/alarm sync
  useEffect(() => {
    const ecgC = ecgCanvasRef.current;
    const plethC = plethCanvasRef.current;
    const capnoC = capnoCanvasRef.current;
    if (!ecgC || !plethC || !capnoC) return;

    const ecgCtx = ecgC.getContext('2d');
    const plethCtx = plethC.getContext('2d');
    const capnoCtx = capnoC.getContext('2d');

    const ecgBuf = new Array(210).fill(0);
    const plethBuf = new Array(210).fill(0);
    const capnoBuf = new Array(210).fill(0.02);

    let breathPhase = 0;
    let lastTs = 0;
    let lastPulsePhase = null;

    const drawScope = (ctx, canvas, buf, color, baselineRatio, ampRatio, isPausedVisual) => {
      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      ctx.strokeStyle = 'rgba(148, 163, 184, 0.09)';
      ctx.lineWidth = 1;
      for (let x = 0; x < w; x += 24) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, h);
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.moveTo(0, h * baselineRatio);
      ctx.lineTo(w, h * baselineRatio);
      ctx.stroke();

      ctx.strokeStyle = isPausedVisual ? 'rgba(148, 163, 184, 0.72)' : color;
      ctx.lineWidth = 2;
      ctx.shadowColor = isPausedVisual ? 'transparent' : color;
      ctx.shadowBlur = isPausedVisual ? 0 : 5;
      ctx.beginPath();
      for (let i = 0; i < buf.length; i++) {
        const x = (i / (buf.length - 1)) * w;
        const y = h * baselineRatio - buf[i] * (h * ampRatio);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
      ctx.shadowBlur = 0;
    };

    const renderCurrentBuffers = () => {
      const phys = physiologyRef?.current;
      if (!phys) return;
      const rhythm = phys.rhythm || 'sinus';
      const ecgColor =
        rhythm === 'vf' || rhythm === 'pvt' || rhythm === 'asystole' || phys.shockClass >= 3
          ? '#ef4444'
          : phys.cushingActive || phys.shockClass === 2
          ? '#f59e0b'
          : '#10b981';
      const plethColor = phys.spo2 < 90 ? '#ef4444' : phys.spo2 < 94 ? '#f59e0b' : '#38bdf8';
      const capnoColor = phys.etco2 < 28 || phys.etco2 > 48 ? '#fb923c' : '#facc15';

      drawScope(ecgCtx, ecgC, ecgBuf, ecgColor, 0.66, 0.52, pausedRef.current);
      drawScope(plethCtx, plethC, plethBuf, plethColor, 0.84, 0.66, pausedRef.current);
      drawScope(capnoCtx, capnoC, capnoBuf, capnoColor, 0.88, 0.68, pausedRef.current);
    };

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const r1 = ecgC.getBoundingClientRect();
      ecgC.width = Math.max(180, Math.floor(r1.width * dpr));
      ecgC.height = Math.max(42, Math.floor(r1.height * dpr));

      const r2 = plethC.getBoundingClientRect();
      plethC.width = Math.max(180, Math.floor(r2.width * dpr));
      plethC.height = Math.max(34, Math.floor(r2.height * dpr));

      const r3 = capnoC.getBoundingClientRect();
      capnoC.width = Math.max(180, Math.floor(r3.width * dpr));
      capnoC.height = Math.max(30, Math.floor(r3.height * dpr));

      renderCurrentBuffers();
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(ecgC);

    let rafId = 0;

    const tick = (ts) => {
      rafId = requestAnimationFrame(tick);
      const phys = physiologyRef?.current;
      if (!phys) return;

      if (!lastTs) lastTs = ts;
      const dt = Math.min(0.05, Math.max(0, (ts - lastTs) / 1000));
      lastTs = ts;

      // CRITICAL FIX: Do NOT advance ECG/Pleth/Capno sweep buffers while paused (eliminates DC-offset flatline bug!)
      if (pausedRef.current) {
        renderCurrentBuffers();
        return;
      }

      // Also guard against frozen pulsePhase (e.g., when scenario finished) so buffer does not smear into a DC offset
      const phaseMoved =
        lastPulsePhase === null || Math.abs((phys.pulsePhase || 0) - lastPulsePhase) > 1e-6;
      if (!phaseMoved) {
        renderCurrentBuffers();
        return;
      }
      lastPulsePhase = phys.pulsePhase || 0;

      const rhythm = phys.rhythm || 'sinus';
      const hasMechanicalPulse =
        rhythm !== 'asystole' && rhythm !== 'vf' && rhythm !== 'pvt' && rhythm !== 'pea';

      const beatIdx = Math.floor(phys.pulsePhase || 0);
      if (beatIdx !== lastBeatRef.current) {
        lastBeatRef.current = beatIdx;
        if (soundEnabledRef.current && hasMechanicalPulse) {
          clinicalAudio.playMonitorBeep(phys.spo2 ?? 99);
        }
      }

      // Optional Critical Vital Alarms (Shock III-IV, SpO2 < 90%, Cushing's Triad, Asystole/VF)
      if (alarmsEnabledRef.current) {
        const nowMs = Date.now();
        if (nowMs - lastAlarmMsRef.current > 3400) {
          if (rhythm === 'asystole') {
            lastAlarmMsRef.current = nowMs;
            clinicalAudio.playCriticalAlarm('asystole');
          } else if (
            phys.collapsed ||
            rhythm === 'vf' ||
            rhythm === 'pvt' ||
            phys.shockClass >= 3 ||
            (phys.spo2 ?? 99) < 90 ||
            phys.cushingActive
          ) {
            lastAlarmMsRef.current = nowMs;
            clinicalAudio.playCriticalAlarm('critical');
          } else if (phys.shockClass === 2 || (phys.spo2 ?? 99) < 93) {
            lastAlarmMsRef.current = nowMs;
            clinicalAudio.playCriticalAlarm('warn');
          }
        }
      }

      // Advance ECG buffer with multi-rhythm generator
      ecgBuf.push(computeEcgRhythmSample(phys.pulsePhase || 0, rhythm, phys.shockClass || 0));
      if (ecgBuf.length > 210) ecgBuf.shift();

      // Advance Pleth buffer
      const plethVal = hasMechanicalPulse
        ? computePlethSample(phys.pulsePhase || 0, phys.vasoconstriction || 0, phys.spo2 ?? 99)
        : (Math.random() - 0.5) * 0.02;
      plethBuf.push(plethVal);
      if (plethBuf.length > 210) plethBuf.shift();

      // Advance Capnography (EtCO2) buffer using live respiratory rate
      breathPhase += (Math.max(4, phys.rr || 16) / 60) * dt;
      const bronchospasm = phys.shockType === 'anaphylactic' ? 0.55 : 0;
      const capnoVal = computeCapnographySample(breathPhase, phys.etco2 ?? 38, bronchospasm);
      capnoBuf.push(capnoVal);
      if (capnoBuf.length > 210) capnoBuf.shift();

      renderCurrentBuffers();
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, [physiologyRef]);

  const explanations = generateVitalExplanations(physiology);
  const hr = Math.round(physiology.hr ?? 76);
  const rr = Math.round(physiology.rr ?? 16);
  const sbp = Math.round(physiology.sbp ?? 120);
  const dbp = Math.round(physiology.dbp ?? 78);
  const spo2 = Math.round(physiology.spo2 ?? 99);
  const etco2 = Math.round(physiology.etco2 ?? 38);
  const lossMl = Math.round(physiology.bloodLostMl ?? 0);
  const lossPct = Number(physiology.bloodLossPct ?? 0);
  const rhythm = physiology.rhythm || 'sinus';
  const gcsParts = physiology.gcsComponents || { e: 4, v: 5, m: 6 };

  const hrSeverity =
    rhythm === 'vf' || rhythm === 'pvt' || rhythm === 'asystole' || hr >= 124 || hr < 52
      ? 'crit'
      : hr >= 96 || hr < 60
      ? 'warn'
      : 'ok';
  const rrSeverity = rr > 28 || rr < 9 ? 'crit' : rr > 20 || rr < 12 ? 'warn' : 'ok';
  const bpSeverity =
    physiology.cushingActive || sbp < 95 || sbp >= 170 ? 'crit' : sbp < 112 || sbp >= 145 ? 'warn' : 'ok';
  const spo2Severity = spo2 < 90 ? 'crit' : spo2 < 95 ? 'warn' : 'ok';
  const avpuSeverity =
    physiology.avpu === 'U' || physiology.avpu === 'P'
      ? 'crit'
      : physiology.avpu === 'V'
      ? 'warn'
      : 'ok';
  const shockSeverity =
    physiology.cushingActive || physiology.shockClass >= 3
      ? 'crit'
      : physiology.shockClass >= 1
      ? 'warn'
      : 'ok';

  return (
    <aside className="panel monitor-panel" aria-label="מוניטור מדדים חיים">
      <div className="panel-header">
        <div className="panel-title">
          <Activity size={16} className="text-emerald" aria-hidden="true" />
          <span>מוניטור מדדים חיים</span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 5, flexWrap: 'wrap' }}>
          <button
            type="button"
            className={`mini-chip ${soundEnabled ? 'on' : ''}`}
            onClick={toggleSound}
            aria-pressed={soundEnabled}
            title="הפעל/השתק צליל ביפ מוניטור (ClinicalAudioEngine)"
          >
            {soundEnabled ? <Volume2 size={12} aria-hidden="true" /> : <VolumeX size={12} aria-hidden="true" />}
            <span>{soundEnabled ? 'ביפ' : 'שקט'}</span>
          </button>
          <button
            type="button"
            className={`mini-chip ${alarmsEnabled ? 'on' : ''}`}
            onClick={toggleAlarms}
            aria-pressed={alarmsEnabled}
            title="התראות קוליות אוטומטיות בהלם III–IV, SpO₂ < 90% או משולש קושינג"
            style={
              alarmsEnabled
                ? {
                    background: 'rgba(239, 68, 68, 0.22)',
                    borderColor: 'rgba(239, 68, 68, 0.65)',
                    color: '#fecaca',
                  }
                : undefined
            }
          >
            {alarmsEnabled ? <Bell size={12} aria-hidden="true" /> : <BellOff size={12} aria-hidden="true" />}
            <span>אזעקה</span>
          </button>
          <span className="panel-badge">
            <Clock size={11} aria-hidden="true" style={{ verticalAlign: 'middle', marginLeft: 3 }} />
            {formatClock(physiology.elapsedSec)}
          </span>
        </div>
      </div>

      <div className="monitor-body">
        {/* Triple Live Oscilloscopes: Multi-Rhythm ECG + Pleth + EtCO2 Capnography */}
        <div className="scope-box" style={{ position: 'relative' }}>
          {paused && (
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 5,
                background: 'rgba(245, 158, 11, 0.16)',
                border: '1px solid rgba(245, 158, 11, 0.45)',
                color: '#fde68a',
                borderRadius: 6,
                padding: '2px 8px',
                fontSize: '0.68rem',
                fontWeight: 800,
                marginBottom: 4,
              }}
            >
              <PauseCircle size={12} aria-hidden="true" />
              <span>סימולציה מושהית — גרפים קפואים ללא עיוות</span>
            </div>
          )}

          <div className="scope-header">
            <span style={{ color: '#34d399' }}>ECG II • {hr} BPM</span>
            <span style={{ color: rhythm === 'vf' || rhythm === 'asystole' ? '#fca5a5' : '#94a3b8' }}>
              {getRhythmLabelHe(rhythm, hr, physiology.shockClass)}
            </span>
          </div>
          <canvas ref={ecgCanvasRef} className="scope-canvas" aria-label="גרף אקג חי" />

          <div className="scope-header" style={{ marginTop: 4 }}>
            <span style={{ color: '#38bdf8' }}>PLETH SpO₂ • {spo2}%</span>
            <span style={{ color: '#94a3b8' }}>
              PI {physiology.perfusionIndex ?? '—'} •{' '}
              {(physiology.vasoconstriction || 0) > 0.65
                ? 'זילוח חלש (כיווץ כלי דם)'
                : (physiology.vasoconstriction || 0) > 0.35
                ? 'זילוח בינוני'
                : 'זילוח תקין'}
            </span>
          </div>
          <canvas ref={plethCanvasRef} className="scope-canvas pleth" aria-label="גרף פלת סטורציה חי" />

          <div className="scope-header" style={{ marginTop: 4 }}>
            <span style={{ color: '#facc15' }}>CAPNO EtCO₂ • {etco2} mmHg</span>
            <span style={{ color: '#94a3b8' }}>
              {etco2 < 30 ? 'נמוך (תת-זילוח / היפרוונטילציה)' : etco2 > 45 ? 'גבוה (היפוונטילציה)' : 'נורמוקפניה (35–45)'}
            </span>
          </div>
          <canvas
            ref={capnoCanvasRef}
            className="scope-canvas"
            style={{ height: 32 }}
            aria-label="גרף קפנוגרפיה חי"
          />
        </div>

        {/* Blood Volume + Compensated vs Decompensated Shock / Cushing Alert */}
        <div className={`shock-summary-card shock-lvl-${physiology.shockClass || 0}`}>
          <div className="shock-top-row">
            <span>
              איבוד דם:{' '}
              <strong style={{ color: '#fca5a5' }}>
                {lossMl} מ&quot;ל ({lossPct.toFixed(1)}%)
              </strong>
            </span>
            <SeverityChip severity={shockSeverity} />
          </div>
          <div style={{ marginBottom: 5 }}>
            <span className="shock-state-tag">{physiology.compensationState}</span>
          </div>
          <div className="loss-bar-bg">
            <div className="loss-bar-fill" style={{ width: `${Math.min(100, lossPct * 2)}%` }} />
          </div>
          <div className="loss-scale-labels">
            <span>נותר: {Math.round(physiology.bloodVolumeMl ?? 5000)} מ&quot;ל</span>
            <span>SI: {physiology.shockIndex ?? '0.62'}</span>
            <span>MAP: {physiology.map ?? 92}</span>
          </div>
        </div>

        {/* Expandable Advanced ALS / Medic Strip */}
        <div
          style={{
            background: 'rgba(12, 20, 38, 0.9)',
            border: '1px solid rgba(167, 139, 250, 0.35)',
            borderRadius: 9,
            overflow: 'hidden',
          }}
        >
          <button
            type="button"
            onClick={() => setAlsOpen((v) => !v)}
            aria-expanded={alsOpen}
            style={{
              width: '100%',
              background: 'rgba(124, 58, 237, 0.14)',
              border: 'none',
              color: '#ddd6fe',
              padding: '6px 10px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              cursor: 'pointer',
              fontFamily: 'inherit',
              fontSize: '0.73rem',
              fontWeight: 800,
            }}
          >
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
              <Gauge size={13} aria-hidden="true" />
              <span>מדדים מתקדמים (ALS / חובש)</span>
            </span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: '0.68rem' }}>
              <span>{alsOpen ? 'הסתר' : 'CO • ICP • Lactate • GCS'}</span>
              {alsOpen ? <ChevronUp size={13} aria-hidden="true" /> : <ChevronDown size={13} aria-hidden="true" />}
            </span>
          </button>

          {alsOpen && (
            <div style={{ padding: '8px 9px', display: 'flex', flexDirection: 'column', gap: 6 }}>
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(3, 1fr)',
                  gap: 5,
                  fontSize: '0.69rem',
                }}
              >
                <div
                  style={{
                    background: 'rgba(15, 23, 42, 0.85)',
                    border: '1px solid var(--border)',
                    borderRadius: 7,
                    padding: '4px 6px',
                  }}
                >
                  <div style={{ color: '#94a3b8', fontSize: '0.63rem' }}>CO (תפוקת לב)</div>
                  <strong style={{ color: (physiology.coLpm ?? 5) < 3.5 ? '#fca5a5' : '#6ee7b7' }}>
                    {physiology.coLpm ?? '5.2'} L/m
                  </strong>
                </div>
                <div
                  style={{
                    background: 'rgba(15, 23, 42, 0.85)',
                    border: '1px solid var(--border)',
                    borderRadius: 7,
                    padding: '4px 6px',
                  }}
                >
                  <div style={{ color: '#94a3b8', fontSize: '0.63rem' }}>SV (נפח פעימה)</div>
                  <strong style={{ color: '#e2e8f0' }}>{physiology.svMl ?? 72} mL</strong>
                </div>
                <div
                  style={{
                    background: 'rgba(15, 23, 42, 0.85)',
                    border: '1px solid var(--border)',
                    borderRadius: 7,
                    padding: '4px 6px',
                  }}
                >
                  <div style={{ color: '#94a3b8', fontSize: '0.63rem' }}>SVR (התנגדות)</div>
                  <strong style={{ color: (physiology.svrDynes ?? 1100) > 1650 ? '#fcd34d' : '#e2e8f0' }}>
                    {physiology.svrDynes ?? 1120}
                  </strong>
                </div>
                <div
                  style={{
                    background: 'rgba(15, 23, 42, 0.85)',
                    border: '1px solid var(--border)',
                    borderRadius: 7,
                    padding: '4px 6px',
                  }}
                >
                  <div style={{ color: '#94a3b8', fontSize: '0.63rem' }}>PI (זילוח)</div>
                  <strong style={{ color: (physiology.perfusionIndex ?? 4) < 1.4 ? '#fca5a5' : '#38bdf8' }}>
                    {physiology.perfusionIndex ?? 4.2}%
                  </strong>
                </div>
                <div
                  style={{
                    background: 'rgba(15, 23, 42, 0.85)',
                    border: '1px solid var(--border)',
                    borderRadius: 7,
                    padding: '4px 6px',
                  }}
                >
                  <div style={{ color: '#94a3b8', fontSize: '0.63rem' }}>EtCO₂</div>
                  <strong style={{ color: '#facc15' }}>{etco2} mmHg</strong>
                </div>
                <div
                  style={{
                    background: 'rgba(15, 23, 42, 0.85)',
                    border: '1px solid var(--border)',
                    borderRadius: 7,
                    padding: '4px 6px',
                  }}
                >
                  <div style={{ color: '#94a3b8', fontSize: '0.63rem' }}>ICP / CPP</div>
                  <strong
                    style={{
                      color:
                        (physiology.icpMmHg ?? 10) >= 22 || (physiology.cppMmHg ?? 80) < 60
                          ? '#fca5a5'
                          : '#a7f3d0',
                    }}
                  >
                    {Math.round(physiology.icpMmHg ?? 10)} / {Math.round(physiology.cppMmHg ?? 80)}
                  </strong>
                </div>
              </div>

              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: '1fr 1fr',
                  gap: 5,
                  fontSize: '0.69rem',
                }}
              >
                <div
                  style={{
                    background: 'rgba(15, 23, 42, 0.85)',
                    border: '1px solid var(--border)',
                    borderRadius: 7,
                    padding: '5px 7px',
                  }}
                >
                  <div style={{ color: '#94a3b8', fontSize: '0.63rem' }}>Lactate / pH</div>
                  <strong
                    style={{
                      color:
                        (physiology.lactateMmol ?? 1.1) >= 4 || (physiology.arterialPh ?? 7.4) < 7.3
                          ? '#fca5a5'
                          : '#e2e8f0',
                    }}
                  >
                    {physiology.lactateMmol ?? 1.1} mmol • pH {physiology.arterialPh ?? 7.4}
                  </strong>
                </div>
                <div
                  style={{
                    background: 'rgba(15, 23, 42, 0.85)',
                    border: '1px solid var(--border)',
                    borderRadius: 7,
                    padding: '5px 7px',
                  }}
                >
                  <div style={{ color: '#94a3b8', fontSize: '0.63rem' }}>GCS (E+V+M)</div>
                  <strong style={{ color: (physiology.gcs ?? 15) <= 8 ? '#fca5a5' : '#c4b5fd' }}>
                    {physiology.gcs ?? 15} (E{gcsParts.e} V{gcsParts.v} M{gcsParts.m})
                  </strong>
                </div>
              </div>

              <div
                style={{
                  background: physiology.cushingActive
                    ? 'rgba(239, 68, 68, 0.16)'
                    : 'rgba(15, 23, 42, 0.85)',
                  border: physiology.cushingActive
                    ? '1px solid rgba(239, 68, 68, 0.5)'
                    : '1px solid var(--border)',
                  borderRadius: 7,
                  padding: '5px 7px',
                  fontSize: '0.69rem',
                  color: physiology.cushingActive ? '#fecaca' : '#cbd5e1',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 6,
                }}
              >
                <Eye size={13} aria-hidden="true" style={{ flexShrink: 0, color: '#60a5fa' }} />
                <div>
                  <strong>אישונים (Pupils):</strong>{' '}
                  {physiology.pupils || 'PERRLA (3 מ"מ שווים ומגיבים)'}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Coagulation Engine Progress Bar */}
        <div
          className={`clot-card ${
            physiology.clotStable
              ? 'stable'
              : physiology.clotDisruptions > 0 && physiology.clotProgress < 20
              ? 'disrupted'
              : ''
          }`}
        >
          <div className="clot-head">
            <span style={{ display: 'flex', alignItems: 'center', gap: 5, fontWeight: 700, fontSize: '0.76rem' }}>
              <Droplets size={13} style={{ color: '#fbbf24' }} aria-hidden="true" />
              מנגנון קרישת דם (Coagulation)
            </span>
            <span className="clot-pct">{Math.round(physiology.clotProgress ?? 0)}%</span>
          </div>
          <div className="clot-bar-bg">
            <div className="clot-bar-fill" style={{ width: `${Math.round(physiology.clotProgress ?? 0)}%` }} />
          </div>
          <div className="clot-stage-label">{physiology.clotStage}</div>
          <div className="vital-why">
            <span className="why-tag">פיזיולוגיה:</span> {explanations.clotWhy}
          </div>
        </div>

        {/* Core Vital Cards with Shape+Color Severity Indicators & Dynamic "למה זה קורה?" */}
        <div className={`vital-card sev-${hrSeverity}`}>
          <div className="vital-top">
            <span className="vital-label">
              <Heart size={13} color="#ef4444" aria-hidden="true" /> דופק (HR)
              <SeverityChip severity={hrSeverity} />
            </span>
            <div className="vital-val-group">
              <span className="vital-val" style={{ color: '#34d399' }}>{hr}</span>
              <span className="vital-unit">פעימות/דקה</span>
            </div>
          </div>
          <DeepDiveBox
            title="למה זה קורה"
            simpleText={explanations.hrWhy}
            deepText="קולטני לחץ בצוואר (Baroreceptors) מזהים ירידת מתיחת דופן ומפעילים מיד הפרשת אדרנלין המאיצה את קשר ה-SA בלב — כך הגוף שומר על תפוקת לב למרות ירידת נפח הפעימה."
            formula="CO (תפוקת לב) = HR × SV"
            compact
          />
        </div>

        <div className={`vital-card sev-${bpSeverity}`}>
          <div className="vital-top">
            <span className="vital-label">
              🩺 לחץ דם (BP)
              <SeverityChip severity={bpSeverity} />
            </span>
            <div className="vital-val-group">
              <span className="vital-val" style={{ color: '#f472b6' }}>
                {sbp}/{dbp}
              </span>
              <span className="vital-unit">ממ&quot;כ</span>
            </div>
          </div>
          <DeepDiveBox
            title="למה זה קורה"
            simpleText={explanations.bpWhy}
            deepText="בשלבים הראשונים של הלם (עד ~30% איבוד דם) כיווץ העורקיקים ההיקפיים (↑SVR) שומר על לחץ הדם הסיסטולי ומצמצם את הפרש הדופק (Pulse Pressure). רק כשהפיצוי קורס לחץ הדם צונח (Decompensated Shock)."
            formula="BP = CO × SVR | MAP = DBP + ⅓(SBP − DBP)"
            compact
          />
        </div>

        <div className="vitals-compact-pair">
          <div className={`vital-card sev-${rrSeverity}`}>
            <div className="vital-top">
              <span className="vital-label">
                <Wind size={13} color="#38bdf8" aria-hidden="true" /> נשימה
              </span>
              <div className="vital-val-group">
                <span className="vital-val" style={{ color: '#38bdf8', fontSize: '1.22rem' }}>{rr}</span>
                <span className="vital-unit">/דק&apos;</span>
              </div>
            </div>
            <div style={{ marginTop: 3 }}>
              <SeverityChip severity={rrSeverity} />
            </div>
            <DeepDiveBox
              title="למה"
              simpleText={explanations.rrWhy}
              deepText="כשהתאים עוברים לנשימה אנאירובית מחוסר חמצן נוצרת חומצת חלב; מרכז הנשימה בגזע המוח מאיץ את הנשימה כדי לפנות CO₂ ולהגביר קליטת O₂."
              compact
            />
          </div>

          <div className={`vital-card sev-${spo2Severity}`}>
            <div className="vital-top">
              <span className="vital-label">🫧 סטורציה</span>
              <div className="vital-val-group">
                <span className="vital-val" style={{ color: '#60a5fa', fontSize: '1.22rem' }}>{spo2}%</span>
              </div>
            </div>
            <div style={{ marginTop: 3 }}>
              <SeverityChip severity={spo2Severity} />
            </div>
            <DeepDiveBox
              title="למה"
              simpleText={explanations.spo2Why}
              deepText="מד הסטורציה מודד את אחוז ההמוגלובין הרווי בחמצן ואת גל הזילוח באצבע. בהלם חמור כיווץ כלי דם היקפיים מחליש את גל הפלת' ופגיעת חזה מורידה ישירות את חמצון הדם."
              compact
            />
          </div>
        </div>

        <div className={`vital-card sev-${avpuSeverity}`}>
          <div className="vital-top">
            <span className="vital-label">
              <Brain size={13} color="#a78bfa" aria-hidden="true" /> הכרה (AVPU)
              <SeverityChip severity={avpuSeverity} />
            </span>
            <span className="avpu-summary-text">{getAvpuDisplay(physiology.avpu)}</span>
          </div>
          <div className="avpu-row">
            {['A', 'V', 'P', 'U'].map((l) => (
              <div key={l} className={`avpu-pill ${physiology.avpu === l ? `active-${l}` : ''}`}>
                {l === 'A' ? 'A ערני' : l === 'V' ? 'V קול' : l === 'P' ? 'P כאב' : 'U חוסר הכרה'}
              </div>
            ))}
          </div>
          <DeepDiveBox
            title="למה זה קורה"
            simpleText={explanations.avpuWhy}
            deepText="המוח צורך ~20% מחמצן הגוף ואינו אוגר עתודות. צניחה בלחץ הזילוח המוחי פוגעת תחילה בקליפת המוח (בלבול וישנוניות — V) ובהמשך בגזע המוח (תגובה לכאב P ואובדן הכרה מלא U)."
            compact
          />
        </div>

        {/* Physical Perfusion Signs */}
        <div className="skin-signs-box">
          <div>
            <strong>🖐️ עור:</strong> {physiology.skinSigns}
          </div>
          <div>
            <strong>⏱️ מילוי קפילרי:</strong> {(physiology.capillaryRefillSec ?? 1.5).toFixed(1)} שנ&apos; •{' '}
            <strong>🌡️ חום:</strong> {(physiology.tempC ?? 36.8).toFixed(1)}°C
          </div>
        </div>

        {/* Clinical Event Feed */}
        <div>
          <div className="log-title">
            <ShieldAlert size={12} aria-hidden="true" /> יומן אירועים ופעולות קליניות
          </div>
          <div className="event-log">
            {eventLog.slice(0, 18).map((item, idx) => (
              <div key={idx} className={`log-item ${item.severity}`}>
                <span className="log-time">[{item.time}]</span>
                <span>{item.message}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </aside>
  );
}
