import React, { useEffect, useRef, useState } from 'react';
import {
  Stethoscope,
  Eye,
  Droplets,
  Brain,
  Volume2,
  AlertTriangle,
  CheckCircle2,
  Thermometer,
} from 'lucide-react';
import { clinicalAudio } from '../engines/ClinicalAudioEngine';

/**
 * src/components/PhysicalExamPanel.jsx
 * פאנל בדיקה גופנית אינטראקטיבית ליד מיטת הפצוע (4 כלי אבחון):
 * 1. סטטוסקופ (Auscultation) — האזנה חיה ב-Web Audio לריאה ימין, ריאה שמאל וקולות לב!
 * 2. פנס אישונים (Penlight PERRLA) — עיניים SVG מונפשות עם קוטר מדויק ותגובת רפלקס לאור (תקין / סיכה / אניסוקוריה)
 * 3. גלוקומטר (Blood Glucose) — דקירת אצבע וחשיפת ערך מ"ג/ד"ל עם התראות היפוגליקמיה / DKA
 * 4. מבחן FAST + עור, חום ומילוי קפילרי (CRT)
 */
const DEFAULT_EXAM = {
  lungLeft: { sound: 'normal_lung', findingHe: 'כניסת אוויר תקינה ונקייה בשמאל', abnormal: false },
  lungRight: { sound: 'normal_lung', findingHe: 'כניסת אוויר תקינה ונקייה בימין', abnormal: false },
  heartSound: { sound: 'heart_normal', findingHe: 'קולות לב S1/S2 סדירים ותקינים', abnormal: false },
  pupils: { leftMm: 3.0, rightMm: 3.0, reactive: true, pattern: 'normal', findingHe: 'PERRLA תקין (3 מ"מ שווים ומגיבים)' },
  fastFindings: { face: 'סימטרי', arm: 'כוח תקין ושווה', speech: 'צלול ותקין', time: 'ללא ממצא מוקדי', abnormal: false },
  skinSigns: { colorTemp: 'חם, ורוד ויבש', crtSec: 1.6, pulseQuality: 'דופק רדיאלי סדיר וחזק' },
};

const SOUND_LABELS_HE = {
  normal_lung: 'נשימה תקינה (Vesicular)',
  wheezing: 'צפצופים נשיפתיים (Wheezing)',
  crackles: 'חרחורים רטובים (Crackles)',
  stridor: 'סטרידור שאיפתי (Stridor)',
  absent_lung: 'העדר כניסת אוויר / דממה!',
  heart_normal: 'קולות לב S1/S2 תקינים',
  heart_tachy: 'טכיקרדיה מהירה',
  heart_muffled: 'קולות עמומים / חסרים',
};

export default function PhysicalExamPanel({
  examKey = 'default',
  physicalExam = DEFAULT_EXAM,
  glucoseMgDl = 98,
  tempC = 36.8,
  onFindingInspected,
  compact = false,
}) {
  const exam = {
    ...DEFAULT_EXAM,
    ...(physicalExam || {}),
    lungLeft: { ...DEFAULT_EXAM.lungLeft, ...(physicalExam?.lungLeft || {}) },
    lungRight: { ...DEFAULT_EXAM.lungRight, ...(physicalExam?.lungRight || {}) },
    heartSound: { ...DEFAULT_EXAM.heartSound, ...(physicalExam?.heartSound || {}) },
    pupils: { ...DEFAULT_EXAM.pupils, ...(physicalExam?.pupils || {}) },
    fastFindings: { ...DEFAULT_EXAM.fastFindings, ...(physicalExam?.fastFindings || {}) },
    skinSigns: { ...DEFAULT_EXAM.skinSigns, ...(physicalExam?.skinSigns || {}) },
  };

  const [activeTool, setActiveTool] = useState('stethoscope'); // 'stethoscope' | 'penlight' | 'glucometer' | 'fast'
  const [auscSite, setAuscSite] = useState(null); // 'lungRight' | 'lungLeft' | 'heartSound'
  const [auscPlaying, setAuscPlaying] = useState(false);
  const [inspectedSites, setInspectedSites] = useState({});

  const [penlightShining, setPenlightShining] = useState(false);
  const [penlightChecked, setPenlightChecked] = useState(false);

  const [glucoseMeasuring, setGlucoseMeasuring] = useState(false);
  const [glucoseRevealed, setGlucoseRevealed] = useState(false);

  const [fastRevealed, setFastRevealed] = useState(false);

  const timersRef = useRef([]);

  const scheduleTimer = (fn, ms) => {
    const id = setTimeout(fn, ms);
    timersRef.current.push(id);
    return id;
  };

  const clearTimers = () => {
    timersRef.current.forEach((id) => clearTimeout(id));
    timersRef.current = [];
  };

  useEffect(() => {
    clearTimers();
    setAuscSite(null);
    setAuscPlaying(false);
    setInspectedSites({});
    setPenlightShining(false);
    setPenlightChecked(false);
    setGlucoseMeasuring(false);
    setGlucoseRevealed(false);
    setFastRevealed(false);
  }, [examKey]);

  useEffect(() => () => clearTimers(), []);

  const handleAuscultate = (siteKey) => {
    const info = exam[siteKey];
    if (!info) return;
    setAuscSite(siteKey);
    setAuscPlaying(true);
    setInspectedSites((prev) => ({ ...prev, [siteKey]: true }));
    clinicalAudio.playStethoscopeSound(info.sound || 'normal_lung');
    onFindingInspected?.('stethoscope', info.findingHe);
    scheduleTimer(() => setAuscPlaying(false), 2100);
  };

  const handleShinePenlight = () => {
    setPenlightShining(true);
    setPenlightChecked(true);
    clinicalAudio.playTone(680, 70, 0.03, 'sine');
    onFindingInspected?.('penlight', exam.pupils.findingHe);
    scheduleTimer(() => setPenlightShining(false), 1200);
  };

  const handleCheckGlucose = () => {
    if (glucoseMeasuring) return;
    setGlucoseMeasuring(true);
    clinicalAudio.playTone(760, 60, 0.03, 'sine');
    scheduleTimer(() => {
      setGlucoseMeasuring(false);
      setGlucoseRevealed(true);
      if (glucoseMgDl < 60 || glucoseMgDl > 250) {
        clinicalAudio.playCriticalAlarm('warn');
      } else {
        clinicalAudio.playTone(940, 80, 0.04, 'sine');
      }
      onFindingInspected?.('glucometer', `${glucoseMgDl} mg/dL`);
    }, 450);
  };

  const handleRunFast = () => {
    setFastRevealed(true);
    clinicalAudio.playTone(620, 70, 0.03, 'sine');
    onFindingInspected?.('fast', exam.fastFindings.abnormal ? 'FAST חיובי!' : 'FAST תקין');
  };

  // Compute animated SVG pupil radii (1.5mm -> 4.2px .. 6.5mm -> 15.5px)
  const mmToPx = (mm, reactive) => {
    const constricted = penlightShining && reactive ? Math.max(1.6, mm * 0.56) : mm;
    return Math.max(3.5, Math.min(16, constricted * 2.45));
  };

  const rightPupilR = mmToPx(exam.pupils.rightMm ?? 3.0, exam.pupils.reactive);
  const leftPupilR = mmToPx(exam.pupils.leftMm ?? 3.0, exam.pupils.reactive);

  const glucoseStatus =
    glucoseMgDl < 60
      ? { label: '🔴 היפוגליקמיה מסכנת חיים (<60)!', color: '#fca5a5', bg: 'rgba(127, 29, 29, 0.55)', border: '#ef4444' }
      : glucoseMgDl < 70
        ? { label: '🟠 סוכר נמוך-גבולי (60–70)', color: '#fde68a', bg: 'rgba(120, 53, 15, 0.45)', border: '#f59e0b' }
        : glucoseMgDl > 250
          ? { label: '🟠 היפרגליקמיה משמעותית (>250 — חשד DKA)', color: '#fde68a', bg: 'rgba(120, 53, 15, 0.45)', border: '#f59e0b' }
          : { label: '🟢 רמת סוכר בטווח התקין (70–180)', color: '#6ee7b7', bg: 'rgba(6, 78, 59, 0.4)', border: '#10b981' };

  const activeAuscInfo = auscSite ? exam[auscSite] : null;
  const auscCount = Object.keys(inspectedSites).length;

  const toolTabs = [
    { id: 'stethoscope', label: 'סטטוסקופ', icon: Stethoscope, done: auscCount > 0 },
    { id: 'penlight', label: 'פנס אישונים', icon: Eye, done: penlightChecked },
    { id: 'glucometer', label: 'גלוקומטר', icon: Droplets, done: glucoseRevealed },
    { id: 'fast', label: 'FAST / עור', icon: Brain, done: fastRevealed },
  ];

  return (
    <div
      style={{
        background: 'rgba(10, 17, 32, 0.88)',
        border: '1px solid rgba(56, 189, 248, 0.28)',
        borderRadius: 11,
        overflow: 'hidden',
      }}
    >
      {/* Header */}
      <div
        style={{
          padding: compact ? '7px 10px' : '8px 12px',
          background: 'rgba(15, 23, 42, 0.92)',
          borderBottom: '1px solid var(--border)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 8,
          flexWrap: 'wrap',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.8rem', fontWeight: 800, color: '#bae6fd' }}>
          <Stethoscope size={15} className="text-sky" />
          <span>בדיקה גופנית ממוקדת (Bedside Exam)</span>
        </div>
        <span style={{ fontSize: '0.68rem', color: '#94a3b8' }}>
          נבדקו {[auscCount > 0, penlightChecked, glucoseRevealed, fastRevealed].filter(Boolean).length}/4 כלים
        </span>
      </div>

      {/* 4 Tool Tabs */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(4, 1fr)',
          gap: 4,
          padding: '6px 8px',
          background: 'rgba(7, 13, 27, 0.72)',
          borderBottom: '1px solid var(--border)',
        }}
      >
        {toolTabs.map((t) => {
          const Icon = t.icon;
          const active = activeTool === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTool(t.id)}
              style={{
                border: `1px solid ${active ? '#38bdf8' : t.done ? 'rgba(16,185,129,0.45)' : 'rgba(148,163,184,0.18)'}`,
                background: active ? 'rgba(14, 165, 233, 0.22)' : t.done ? 'rgba(16, 185, 129, 0.1)' : 'rgba(22, 34, 58, 0.7)',
                color: active ? '#e0f2fe' : t.done ? '#a7f3d0' : '#cbd5e1',
                borderRadius: 7,
                padding: '5px 4px',
                fontSize: '0.7rem',
                fontWeight: 700,
                cursor: 'pointer',
                fontFamily: 'inherit',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: 3,
              }}
            >
              <Icon size={14} />
              <span>{t.label}{t.done ? ' ✓' : ''}</span>
            </button>
          );
        })}
      </div>

      {/* Active Tool Workspace */}
      <div style={{ padding: compact ? '9px' : '11px' }}>
        {/* 1. STETHOSCOPE AUSCULTATION */}
        {activeTool === 'stethoscope' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div style={{ fontSize: '0.73rem', color: '#94a3b8' }}>
              לחץ על נקודות ההאזנה בבית החזה להשמעת קולות נשימה ולב מסונתזים בזמן אמת:
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '150px 1fr', gap: 10, alignItems: 'center' }}>
              {/* Clickable Mini Thorax SVG */}
              <svg viewBox="0 0 150 130" style={{ width: '100%', background: '#060c18', borderRadius: 9, border: '1px solid var(--border)' }}>
                {/* Stylized ribcage */}
                <path d="M 35 18 Q 75 8 115 18 L 124 114 Q 75 122 26 114 Z" fill="rgba(56,189,248,0.08)" stroke="rgba(148,163,184,0.35)" strokeWidth="1.5" />
                {/* Right Lung silhouette (viewer left!) */}
                <ellipse cx="52" cy="60" rx="20" ry="34" fill="rgba(244,114,182,0.16)" stroke="rgba(244,114,182,0.38)" strokeWidth="1.2" />
                {/* Left Lung silhouette (viewer right!) */}
                <ellipse cx="98" cy="60" rx="18" ry="34" fill="rgba(244,114,182,0.16)" stroke="rgba(244,114,182,0.38)" strokeWidth="1.2" />
                {/* Heart silhouette */}
                <path d="M 80 54 C 92 50 96 72 82 86 C 68 74 68 56 80 54 Z" fill="rgba(239,68,68,0.32)" stroke="rgba(248,113,113,0.65)" strokeWidth="1.2" />

                {/* Hotspot 1: Right Lung (viewer left) */}
                <g
                  role="button"
                  tabIndex={0}
                  aria-label="האזנה לריאה ימין"
                  style={{ cursor: 'pointer' }}
                  onClick={() => handleAuscultate('lungRight')}
                  onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && handleAuscultate('lungRight')}
                >
                  <circle
                    cx="50"
                    cy="54"
                    r={auscSite === 'lungRight' && auscPlaying ? 14 : 11}
                    fill={auscSite === 'lungRight' ? 'rgba(56,189,248,0.38)' : 'rgba(56,189,248,0.18)'}
                    stroke={inspectedSites.lungRight && exam.lungRight.abnormal ? '#f59e0b' : '#38bdf8'}
                    strokeWidth="2"
                  />
                  <text x="50" y="58" textAnchor="middle" fill="#f8fafc" fontSize="9.5" fontWeight="800">R</text>
                </g>

                {/* Hotspot 2: Left Lung (viewer right) */}
                <g
                  role="button"
                  tabIndex={0}
                  aria-label="האזנה לריאה שמאל"
                  style={{ cursor: 'pointer' }}
                  onClick={() => handleAuscultate('lungLeft')}
                  onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && handleAuscultate('lungLeft')}
                >
                  <circle
                    cx="102"
                    cy="54"
                    r={auscSite === 'lungLeft' && auscPlaying ? 14 : 11}
                    fill={auscSite === 'lungLeft' ? 'rgba(56,189,248,0.38)' : 'rgba(56,189,248,0.18)'}
                    stroke={inspectedSites.lungLeft && exam.lungLeft.abnormal ? '#f59e0b' : '#38bdf8'}
                    strokeWidth="2"
                  />
                  <text x="102" y="58" textAnchor="middle" fill="#f8fafc" fontSize="9.5" fontWeight="800">L</text>
                </g>

                {/* Hotspot 3: Heart Apex */}
                <g
                  role="button"
                  tabIndex={0}
                  aria-label="האזנה לקולות לב"
                  style={{ cursor: 'pointer' }}
                  onClick={() => handleAuscultate('heartSound')}
                  onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && handleAuscultate('heartSound')}
                >
                  <circle
                    cx="82"
                    cy="76"
                    r={auscSite === 'heartSound' && auscPlaying ? 13 : 10.5}
                    fill={auscSite === 'heartSound' ? 'rgba(239,68,68,0.45)' : 'rgba(239,68,68,0.22)'}
                    stroke="#f87171"
                    strokeWidth="2"
                  />
                  <text x="82" y="80" textAnchor="middle" fill="#fff" fontSize="9.5" fontWeight="800">♥</text>
                </g>
              </svg>

              {/* Accessible direct buttons for all 3 points */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                <button
                  type="button"
                  className={`mini-chip ${auscSite === 'lungRight' ? 'active' : ''}`}
                  style={{ justifyContent: 'space-between', width: '100%', padding: '6px 9px' }}
                  onClick={() => handleAuscultate('lungRight')}
                >
                  <span>🫁 ריאה ימין (R)</span>
                  <Volume2 size={13} />
                </button>
                <button
                  type="button"
                  className={`mini-chip ${auscSite === 'lungLeft' ? 'active' : ''}`}
                  style={{ justifyContent: 'space-between', width: '100%', padding: '6px 9px' }}
                  onClick={() => handleAuscultate('lungLeft')}
                >
                  <span>🫁 ריאה שמאל (L)</span>
                  <Volume2 size={13} />
                </button>
                <button
                  type="button"
                  className={`mini-chip ${auscSite === 'heartSound' ? 'active' : ''}`}
                  style={{ justifyContent: 'space-between', width: '100%', padding: '6px 9px' }}
                  onClick={() => handleAuscultate('heartSound')}
                >
                  <span>❤️ קולות לב (Apex)</span>
                  <Volume2 size={13} />
                </button>
              </div>
            </div>

            {activeAuscInfo && (
              <div
                style={{
                  padding: '8px 10px',
                  borderRadius: 8,
                  background: activeAuscInfo.abnormal ? 'rgba(120, 53, 15, 0.35)' : 'rgba(6, 78, 59, 0.32)',
                  border: `1px solid ${activeAuscInfo.abnormal ? '#f59e0b' : '#10b981'}`,
                  fontSize: '0.76rem',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 3 }}>
                  <strong style={{ color: activeAuscInfo.abnormal ? '#fde68a' : '#6ee7b7' }}>
                    {SOUND_LABELS_HE[activeAuscInfo.sound] || 'ממצא האזנה'}
                  </strong>
                  {auscPlaying && <span style={{ fontSize: '0.67rem', color: '#38bdf8' }}>🔊 משמיע...</span>}
                </div>
                <div style={{ color: '#f1f5f9' }}>{activeAuscInfo.findingHe}</div>
              </div>
            )}
          </div>
        )}

        {/* 2. PENLIGHT PERRLA PUPILS */}
        {activeTool === 'penlight' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
              <span style={{ fontSize: '0.73rem', color: '#94a3b8' }}>בדיקת גודל, סימטריה ותגובת אישונים לאור (PERRLA):</span>
              <button
                type="button"
                onClick={handleShinePenlight}
                style={{
                  background: penlightShining
                    ? 'linear-gradient(135deg, #facc15, #f59e0b)'
                    : 'linear-gradient(135deg, #0284c7, #0369a1)',
                  color: penlightShining ? '#0f172a' : '#fff',
                  border: 'none',
                  borderRadius: 7,
                  padding: '5px 10px',
                  fontSize: '0.73rem',
                  fontWeight: 800,
                  cursor: 'pointer',
                  fontFamily: 'inherit',
                }}
              >
                🔦 {penlightShining ? 'מאיר בפנס...' : 'האר בפנס אישונים'}
              </button>
            </div>

            <svg viewBox="0 0 280 94" style={{ width: '100%', background: '#050a14', borderRadius: 9, border: '1px solid var(--border)' }}>
              {/* Penlight beam overlay */}
              {penlightShining && (
                <>
                  <polygon points="78,94 42,46 114,46" fill="rgba(254,240,138,0.22)" />
                  <polygon points="202,94 166,46 238,46" fill="rgba(254,240,138,0.22)" />
                </>
              )}

              {/* Right Eye (viewer left) */}
              <g>
                <ellipse cx="78" cy="46" rx="44" ry="24" fill="#f8fafc" stroke="#94a3b8" strokeWidth="2" />
                <circle cx="78" cy="46" r="19" fill="#3b5b7d" />
                <circle
                  cx="78"
                  cy="46"
                  r={rightPupilR}
                  fill="#020617"
                  style={{ transition: 'r 0.25s ease' }}
                />
                <circle cx={78 - rightPupilR * 0.35} cy={46 - rightPupilR * 0.35} r="2.2" fill="rgba(255,255,255,0.85)" />
                <text x="78" y="84" textAnchor="middle" fill="#cbd5e1" fontSize="10" fontWeight="700">
                  ימין (R): {penlightChecked ? `${exam.pupils.rightMm} מ"מ` : '? מ"מ'}
                </text>
              </g>

              {/* Left Eye (viewer right) */}
              <g>
                <ellipse cx="202" cy="46" rx="44" ry="24" fill="#f8fafc" stroke="#94a3b8" strokeWidth="2" />
                <circle cx="202" cy="46" r="19" fill="#3b5b7d" />
                <circle
                  cx="202"
                  cy="46"
                  r={leftPupilR}
                  fill="#020617"
                  style={{ transition: 'r 0.25s ease' }}
                />
                <circle cx={202 - leftPupilR * 0.35} cy={46 - leftPupilR * 0.35} r="2.2" fill="rgba(255,255,255,0.85)" />
                <text x="202" y="84" textAnchor="middle" fill="#cbd5e1" fontSize="10" fontWeight="700">
                  שמאל (L): {penlightChecked ? `${exam.pupils.leftMm} מ"מ` : '? מ"מ'}
                </text>
              </g>
            </svg>

            {penlightChecked && (
              <div
                style={{
                  padding: '8px 10px',
                  borderRadius: 8,
                  background: exam.pupils.pattern !== 'normal' ? 'rgba(127, 29, 29, 0.42)' : 'rgba(6, 78, 59, 0.32)',
                  border: `1px solid ${exam.pupils.pattern !== 'normal' ? '#ef4444' : '#10b981'}`,
                  fontSize: '0.76rem',
                  color: '#f8fafc',
                }}
              >
                <div style={{ fontWeight: 800, marginBottom: 2, color: exam.pupils.pattern !== 'normal' ? '#fca5a5' : '#6ee7b7' }}>
                  {exam.pupils.pattern === 'pinpoint'
                    ? '⚠️ אישוני סיכה (Pinpoint <2 מ"מ) — חשד מובהק להרעלת אופיואידים!'
                    : exam.pupils.pattern === 'anisocoria'
                      ? '🚨 אניסוקוריה (אי-שוויון אישונים) — חשד ללחץ תוך-גולגולתי (ICP)!'
                      : exam.pupils.pattern === 'dilated_fixed'
                        ? '⚠️ אישונים מורחבים ללא תגובה לאור (היפוקסיה קשה / דום לב)'
                        : '✓ PERRLA — אישונים שווים ומגיבים לאור'}
                </div>
                <div>{exam.pupils.findingHe}</div>
              </div>
            )}
          </div>
        )}

        {/* 3. GLUCOMETER */}
        {activeTool === 'glucometer' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 10,
                background: '#050a14',
                border: '1px solid rgba(56,189,248,0.35)',
                borderRadius: 10,
                padding: '10px 12px',
              }}
            >
              <div>
                <div style={{ fontSize: '0.68rem', color: '#94a3b8' }}>מד סוכר בדם (Capillary Blood Glucose)</div>
                <div style={{ fontSize: '1.45rem', fontWeight: 900, fontFamily: 'Consolas, monospace', color: glucoseRevealed ? glucoseStatus.color : '#64748b' }}>
                  {glucoseMeasuring ? 'מודד...' : glucoseRevealed ? `${glucoseMgDl} mg/dL` : '--- mg/dL'}
                </div>
              </div>
              <button
                type="button"
                onClick={handleCheckGlucose}
                style={{
                  background: 'linear-gradient(135deg, #0ea5e9, #0284c7)',
                  color: '#fff',
                  border: 'none',
                  borderRadius: 8,
                  padding: '8px 12px',
                  fontSize: '0.76rem',
                  fontWeight: 800,
                  cursor: 'pointer',
                  fontFamily: 'inherit',
                }}
              >
                🩸 {glucoseRevealed ? 'מדוד שוב' : 'בצע בדיקת סוכר'}
              </button>
            </div>

            {glucoseRevealed && (
              <div
                style={{
                  padding: '8px 10px',
                  borderRadius: 8,
                  background: glucoseStatus.bg,
                  border: `1px solid ${glucoseStatus.border}`,
                  color: glucoseStatus.color,
                  fontSize: '0.76rem',
                  fontWeight: 700,
                }}
              >
                {glucoseStatus.label}
              </div>
            )}
          </div>
        )}

        {/* 4. FAST + SKIN / CRT / TEMP */}
        {activeTool === 'fast' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {!fastRevealed ? (
              <button
                type="button"
                onClick={handleRunFast}
                style={{
                  width: '100%',
                  background: 'linear-gradient(135deg, #7c3aed, #5b21b6)',
                  color: '#fff',
                  border: 'none',
                  borderRadius: 8,
                  padding: '9px 12px',
                  fontSize: '0.78rem',
                  fontWeight: 800,
                  cursor: 'pointer',
                  fontFamily: 'inherit',
                }}
              >
                🧠 בצע בדיקת BE-FAST, מילוי קפילרי (CRT), עור וחום גוף
              </button>
            ) : (
              <>
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(2, 1fr)',
                    gap: 6,
                    fontSize: '0.73rem',
                  }}
                >
                  <div style={{ background: 'rgba(15,23,42,0.85)', border: '1px solid var(--border)', borderRadius: 7, padding: '6px 8px' }}>
                    <strong style={{ color: '#7dd3fc' }}>F — פנים:</strong>
                    <div style={{ color: '#e2e8f0' }}>{exam.fastFindings.face}</div>
                  </div>
                  <div style={{ background: 'rgba(15,23,42,0.85)', border: '1px solid var(--border)', borderRadius: 7, padding: '6px 8px' }}>
                    <strong style={{ color: '#7dd3fc' }}>A — ידיים:</strong>
                    <div style={{ color: '#e2e8f0' }}>{exam.fastFindings.arm}</div>
                  </div>
                  <div style={{ background: 'rgba(15,23,42,0.85)', border: '1px solid var(--border)', borderRadius: 7, padding: '6px 8px' }}>
                    <strong style={{ color: '#7dd3fc' }}>S — דיבור:</strong>
                    <div style={{ color: '#e2e8f0' }}>{exam.fastFindings.speech}</div>
                  </div>
                  <div style={{ background: 'rgba(15,23,42,0.85)', border: '1px solid var(--border)', borderRadius: 7, padding: '6px 8px' }}>
                    <strong style={{ color: '#7dd3fc' }}>T — זמן:</strong>
                    <div style={{ color: '#e2e8f0' }}>{exam.fastFindings.time}</div>
                  </div>
                </div>

                <div
                  style={{
                    padding: '7px 9px',
                    borderRadius: 8,
                    background: 'rgba(15,23,42,0.9)',
                    border: `1px solid ${exam.skinSigns.crtSec > 2.5 ? '#f59e0b' : 'var(--border)'}`,
                    fontSize: '0.74rem',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 3,
                  }}
                >
                  <div><strong>עור וצבע:</strong> {exam.skinSigns.colorTemp}</div>
                  <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
                    <span>
                      <strong>מילוי קפילרי (CRT):</strong>{' '}
                      <span style={{ color: exam.skinSigns.crtSec > 2.5 ? '#fca5a5' : '#6ee7b7', fontWeight: 800 }}>
                        {exam.skinSigns.crtSec.toFixed(1)} שנ׳
                      </span>
                    </span>
                    <span>
                      <Thermometer size={12} style={{ verticalAlign: 'middle' }} />{' '}
                      <strong>חום:</strong>{' '}
                      <span style={{ color: tempC >= 39.5 || tempC <= 35.5 ? '#fca5a5' : '#6ee7b7', fontWeight: 800 }}>
                        {Number(tempC).toFixed(1)}°C
                      </span>
                    </span>
                  </div>
                  <div><strong>איכות דופק:</strong> {exam.skinSigns.pulseQuality}</div>
                  {exam.skinSigns.extraAlert && (
                    <div style={{ color: '#fde68a', fontWeight: 700, marginTop: 2, display: 'flex', alignItems: 'center', gap: 5 }}>
                      <AlertTriangle size={13} />
                      <span>{exam.skinSigns.extraAlert}</span>
                    </div>
                  )}
                </div>

                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 6,
                    fontSize: '0.73rem',
                    color: exam.fastFindings.abnormal ? '#fca5a5' : '#6ee7b7',
                    fontWeight: 700,
                  }}
                >
                  {exam.fastFindings.abnormal ? <AlertTriangle size={14} /> : <CheckCircle2 size={14} />}
                  <span>
                    {exam.fastFindings.abnormal
                      ? 'זוהו ממצאים נוירולוגיים / FAST חריגים — יש לדווח מיד למוקד מד"א 101!'
                      : 'אין ממצא מוקדי ב-FAST; המשך הערכה לפי SABCDE.'}
                  </span>
                </div>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
