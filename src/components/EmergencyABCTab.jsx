import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  HeartPulse,
  Zap,
  Wind,
  Syringe,
  MessageSquare,
  PhoneCall,
  Volume2,
  VolumeX,
  RotateCcw,
  CheckCircle2,
  AlertTriangle,
  Search,
  ShieldAlert,
  ClipboardCheck,
  Stethoscope,
  Activity,
  Award,
  XCircle,
} from 'lucide-react';
import {
  EMERGENCY_ABC_SCENARIOS,
  EMERGENCY_CATEGORIES,
  SAMPLE_QUESTIONS,
} from '../data/emergencyMedicalDatabase';
import {
  computeEcgRhythmSample,
  computeCapnographySample,
} from '../engines/PhysiologyEngine';
import { clinicalAudio } from '../engines/ClinicalAudioEngine';
import {
  CURRICULUM_TRACKS,
  getLearningState,
  recordSessionAttempt,
} from '../engines/LearningStore';
import DeepDiveBox from './DeepDiveBox';
import PhysicalExamPanel from './PhysicalExamPanel';

const METRONOME_LOOP_ID = 'abc_cpr_metronome';

const CATEGORY_SYSTEM_MAP = {
  cardiac: 'cardiovascular',
  airway: 'respiratory',
  respiratory: 'respiratory',
  shock_tox: 'cardiovascular',
  neuro_metabolic: 'nervous',
  special_pfa: 'nervous',
};

const PEA_CAUSES = [
  { id: 'hypovolemia', label: 'היפוולמיה / דימום (Hypovolemia)' },
  { id: 'hypoxia', label: 'היפוקסיה קשה (Hypoxia)' },
  { id: 'tension_pneumo', label: 'חזה אוויר בלחץ (Tension Pneumo)' },
  { id: 'hypothermia_tox', label: 'היפותרמיה / רעלנים (5H & 5T)' },
];

/**
 * src/components/EmergencyABCTab.jsx
 * סימולטור מצבי חירום רפואיים מקיף (22 תרחישי מד"א + AHA 2025):
 * - החייאה CPR + AED (VF, pVT, Asystole, PEA) עם בקרת איכות CPR (CCF%, קצב יעד 100-120, התראת Hands-Off)
 * - בטיחות שוק AED ("התרחקו מהפצוע! Clear") + הנחיות קוליות בעברית + כפתורי נגישות מקלדת
 * - חנק AHA 2025 מבוגר ותינוק (<שנה) עם אכיפת 5 טפיחות גב ⇄ 5 לחיצות (בטן / חזה) ומלכודת היימליך בתינוק
 * - חזה אוויר בלחץ, אנפילקסיס ואפיפן (+ מנה שנייה), ו-14 תרחישי פרוטוקול קליני אינטראקטיביים עם מלכודות
 * - בדיקה גופנית מלאה (PhysicalExamPanel: סטטוסקופ, פנס אישונים, גלוקומטר, FAST) + תשאול SAMPLE
 * - ניקוד OSCE + תחקיר PEARLS מלא הנשמר אוטומטית ב-LearningStore
 */
export default function EmergencyABCTab({
  gender = 'male',
  onChangeGender,
  initialCaseId = null,
  osceExamMode = false,
}) {
  const validInitial =
    initialCaseId && EMERGENCY_ABC_SCENARIOS[initialCaseId] ? initialCaseId : 'cpr_vf';

  const [caseId, setCaseId] = useState(validInitial);
  const sc = EMERGENCY_ABC_SCENARIOS[caseId] || EMERGENCY_ABC_SCENARIOS.cpr_vf;

  // Scenario browser filters
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [levelFilter, setLevelFilter] = useState('all'); // 'all' | 1 | 2 | 3 | 4
  const [searchQuery, setSearchQuery] = useState('');
  const [rightPanelTab, setRightPanelTab] = useState('exam'); // 'exam' | 'sample'
  const [completedMap, setCompletedMap] = useState(() => getLearningState().completedScenarios || {});

  // Core clinical state
  const [mdaCalled, setMdaCalled] = useState(false);
  const [askedSample, setAskedSample] = useState({});
  const [inspectedExams, setInspectedExams] = useState({});
  const [feedback, setFeedback] = useState(null);
  const [resolved, setResolved] = useState(false);
  const [showDebrief, setShowDebrief] = useState(false);
  const [caseStartMs, setCaseStartMs] = useState(() => Date.now());

  // CPR & AED + Quality Analytics State
  const [compressionCount, setCompressionCount] = useState(0);
  const [inBandCompressions, setInBandCompressions] = useState(0);
  const [compressionBpm, setCompressionBpm] = useState(0);
  const [perfusionPct, setPerfusionPct] = useState(0);
  const [ccfPct, setCcfPct] = useState(0);
  const [handsOffSec, setHandsOffSec] = useState(0);
  const [metronomeOn, setMetronomeOn] = useState(false);
  const [aedOn, setAedOn] = useState(false);
  const [padsPlaced, setPadsPlaced] = useState({ rightUpper: false, leftLower: false });
  const [aedAnalyzed, setAedAnalyzed] = useState(false);
  const [aedClearConfirmed, setAedClearConfirmed] = useState(false);
  const [shockDelivered, setShockDelivered] = useState(false);
  const [roscAchieved, setRoscAchieved] = useState(false);
  const [peaCauseIdentified, setPeaCauseIdentified] = useState(null);
  const [cprErrors, setCprErrors] = useState([]);

  // Choking (AHA 2025 alternating 5 back blows <-> 5 thrusts)
  const [chokingPhase, setChokingPhase] = useState('back_blows'); // 'back_blows' | 'thrusts'
  const [backBlowsInCycle, setBackBlowsInCycle] = useState(0);
  const [thrustsInCycle, setThrustsInCycle] = useState(0);
  const [chokingCycles, setChokingCycles] = useState(0);
  const [bolusProgress, setBolusProgress] = useState(0);
  const [chokingTrapHit, setChokingTrapHit] = useState(false);

  // Tension Pneumothorax
  const [pneumoSeverity, setPneumoSeverity] = useState(58);
  const [chestSealed, setChestSealed] = useState(false);
  const [semiSeated, setSemiSeated] = useState(false);
  const [pneumoO2Given, setPneumoO2Given] = useState(false);

  // Anaphylaxis + EpiPen
  const [epiSelected, setEpiSelected] = useState(false);
  const [epiInjected, setEpiInjected] = useState(false);
  const [epiSecondDose, setEpiSecondDose] = useState(false);
  const [epiPositioned, setEpiPositioned] = useState(false);
  const [airwayOpenPct, setAirwayOpenPct] = useState(26);

  // Clinical Protocol Interactive Steps (for the 14 protocol scenarios)
  const [doneSteps, setDoneSteps] = useState({});
  const [triggeredTraps, setTriggeredTraps] = useState([]);
  const [protocolLog, setProtocolLog] = useState([]);

  // Live Vitals
  const [spo2, setSpo2] = useState(sc.initialSpo2);
  const [hr, setHr] = useState(sc.initialHr);
  const [rr, setRr] = useState(sc.initialRr);
  const [bp, setBp] = useState(sc.initialBp);
  const [avpu, setAvpu] = useState(sc.initialAvpu);
  const [glucose, setGlucose] = useState(sc.initialGlucose ?? 100);
  const [tempC, setTempC] = useState(sc.initialTempC ?? 36.8);

  // Stable refs for 60FPS canvases, keyboard handler, and CPR quality timers (ZERO churn/wipe!)
  const visualCanvasRef = useRef(null);
  const ecgCanvasRef = useRef(null);
  const pressTimestampsRef = useRef([]);
  const cprFirstPressMsRef = useRef(null);
  const cprLastPressMsRef = useRef(null);
  const cprActiveMsRef = useRef(0);
  const chestPressAnimRef = useRef(0);
  const thrustAnimRef = useRef(0);
  const shockDeliveredRef = useRef(false);
  const roscAchievedRef = useRef(false);
  const recordedAttemptRef = useRef(false);

  const monitorRef = useRef({
    hr: sc.initialHr,
    rr: sc.initialRr,
    spo2: sc.initialSpo2,
    rhythmType: sc.rhythmType,
    roscAchieved: false,
    bronchospasm: sc.bronchospasm || 0,
    etco2: sc.initialEtco2 ?? 38,
  });

  const visualStateRef = useRef({});
  const performCompressionRef = useRef(null);

  // Keep refs synchronized cheaply on every render
  shockDeliveredRef.current = shockDelivered;
  roscAchievedRef.current = roscAchieved;

  monitorRef.current = {
    hr,
    rr,
    spo2,
    rhythmType: roscAchieved ? 'sinus' : sc.rhythmType,
    roscAchieved,
    bronchospasm:
      sc.interactiveMode === 'anaphylaxis'
        ? Math.max(0, 1 - airwayOpenPct / 92)
        : resolved
          ? 0.1
          : sc.bronchospasm || 0,
    etco2:
      sc.interactiveMode === 'cpr_aed'
        ? roscAchieved
          ? 38
          : Math.round(10 + (perfusionPct / 100) * 16)
        : resolved
          ? 37
          : sc.initialEtco2 ?? 38,
  };

  visualStateRef.current = {
    sc,
    gender,
    padsPlaced,
    roscAchieved,
    shockDelivered,
    perfusionPct,
    compressionBpm,
    compressionCount,
    ccfPct,
    handsOffSec,
    bolusProgress,
    chokingPhase,
    backBlowsInCycle,
    thrustsInCycle,
    resolved,
    pneumoSeverity,
    chestSealed,
    airwayOpenPct,
    epiInjected,
    epiSecondDose,
    hr,
    rr,
    spo2,
    bp,
    avpu,
    glucose,
    tempC,
    doneStepsCount: Object.keys(doneSteps).length,
    requiredStepsCount: (sc.protocolSteps || []).filter((s) => s.kind === 'required').length,
    doneRequiredCount: (sc.protocolSteps || []).filter((s) => s.kind === 'required' && doneSteps[s.id]).length,
    trapsCount: triggeredTraps.length,
  };

  // Switch if parent passes a new initialCaseId
  useEffect(() => {
    if (initialCaseId && EMERGENCY_ABC_SCENARIOS[initialCaseId] && initialCaseId !== caseId) {
      resetCase(initialCaseId);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialCaseId]);

  const resetCase = (nextId = caseId) => {
    const nextSc = EMERGENCY_ABC_SCENARIOS[nextId] || EMERGENCY_ABC_SCENARIOS.cpr_vf;
    clinicalAudio.stopLoop(METRONOME_LOOP_ID);
    setCaseId(nextSc.id);
    setMetronomeOn(false);
    setMdaCalled(false);
    setAskedSample({});
    setInspectedExams({});
    setFeedback(null);
    setResolved(false);
    setShowDebrief(false);
    setCaseStartMs(Date.now());
    recordedAttemptRef.current = false;

    // CPR/AED
    setCompressionCount(0);
    setInBandCompressions(0);
    setCompressionBpm(0);
    setPerfusionPct(0);
    setCcfPct(0);
    setHandsOffSec(0);
    setAedOn(false);
    setPadsPlaced({ rightUpper: false, leftLower: false });
    setAedAnalyzed(false);
    setAedClearConfirmed(false);
    setShockDelivered(false);
    setRoscAchieved(false);
    setPeaCauseIdentified(null);
    setCprErrors([]);
    shockDeliveredRef.current = false;
    roscAchievedRef.current = false;
    pressTimestampsRef.current = [];
    cprFirstPressMsRef.current = null;
    cprLastPressMsRef.current = null;
    cprActiveMsRef.current = 0;

    // Choking
    setChokingPhase('back_blows');
    setBackBlowsInCycle(0);
    setThrustsInCycle(0);
    setChokingCycles(0);
    setBolusProgress(0);
    setChokingTrapHit(false);

    // Pneumo
    setPneumoSeverity(58);
    setChestSealed(false);
    setSemiSeated(false);
    setPneumoO2Given(false);

    // Anaphylaxis
    setEpiSelected(false);
    setEpiInjected(false);
    setEpiSecondDose(false);
    setEpiPositioned(false);
    setAirwayOpenPct(26);

    // Protocol
    setDoneSteps({});
    setTriggeredTraps([]);
    setProtocolLog([]);

    // Vitals
    setSpo2(nextSc.initialSpo2);
    setHr(nextSc.initialHr);
    setRr(nextSc.initialRr);
    setBp(nextSc.initialBp);
    setAvpu(nextSc.initialAvpu);
    setGlucose(nextSc.initialGlucose ?? 100);
    setTempC(nextSc.initialTempC ?? 36.8);
  };

  // Stop all audio loops cleanly on unmount
  useEffect(() => {
    return () => {
      clinicalAudio.stopLoop(METRONOME_LOOP_ID);
    };
  }, []);

  // ClinicalAudioEngine 110 BPM metronome (no drifting setInterval!)
  useEffect(() => {
    if (metronomeOn && sc.interactiveMode === 'cpr_aed' && !roscAchieved) {
      clinicalAudio.startMetronome(METRONOME_LOOP_ID, 110);
    } else {
      clinicalAudio.stopLoop(METRONOME_LOOP_ID);
    }
    return () => clinicalAudio.stopLoop(METRONOME_LOOP_ID);
  }, [metronomeOn, sc.interactiveMode, roscAchieved]);

  // Achieve ROSC helper (shared by handleDeliverShock and performCompression — fixes soft-lock!)
  const triggerRoscSuccess = () => {
    roscAchievedRef.current = true;
    setRoscAchieved(true);
    setResolved(true);
    setMetronomeOn(false);
    clinicalAudio.stopLoop(METRONOME_LOOP_ID);
    setHr(86);
    setRr(16);
    setSpo2(96);
    setBp('114/72');
    setAvpu('V');
    setPerfusionPct(95);
    setHandsOffSec(0);
    clinicalAudio.playTone(880, 140, 0.06, 'sine');
    clinicalAudio.speakAedPrompt('חזרת דופק ספונטני! המשך ניטור הדוק עד הגעת ניידת טיפול נמרץ.');
    setFeedback({
      kind: 'ok',
      text: '🎉 חזרת דופק ספונטני (ROSC)! הקצב חזר לסינוס תקין (86 BPM) — המשך מעקב נשימה וניטור עד הגעת נט"ן 101!',
    });
  };

  // Perform 1 Chest Compression
  const performCompression = () => {
    if (sc.interactiveMode !== 'cpr_aed' || roscAchievedRef.current) return;
    const now = performance.now();
    if (!cprFirstPressMsRef.current) {
      cprFirstPressMsRef.current = now;
    }
    if (cprLastPressMsRef.current) {
      const gap = now - cprLastPressMsRef.current;
      // Count gaps <= 1.2s as active compression time for CCF%
      if (gap <= 1200) {
        cprActiveMsRef.current += gap;
      } else {
        cprActiveMsRef.current += 550;
      }
    } else {
      cprActiveMsRef.current += 550;
    }
    cprLastPressMsRef.current = now;
    setHandsOffSec(0);

    const list = [...pressTimestampsRef.current.filter((t) => now - t < 4500), now];
    pressTimestampsRef.current = list;
    let bpm = 110;
    if (list.length >= 2) {
      const avgGap = (list[list.length - 1] - list[0]) / (list.length - 1);
      bpm = Math.round(60000 / Math.max(240, avgGap));
    }

    const totalElapsed = Math.max(600, now - cprFirstPressMsRef.current);
    setCcfPct(Math.min(100, Math.round((cprActiveMsRef.current / totalElapsed) * 100)));

    const nextCount = compressionCount + 1;
    const inTargetBand = bpm >= 100 && bpm <= 120;
    const qualityGood = bpm >= 95 && bpm <= 126;

    setCompressionBpm(bpm);
    setCompressionCount(nextCount);
    if (inTargetBand) {
      setInBandCompressions((c) => c + 1);
    }
    chestPressAnimRef.current = 1.0;

    setPerfusionPct((p) => Math.min(100, p + (qualityGood ? 14 : 7)));
    setSpo2((s) => Math.min(94, s + (qualityGood ? 0.6 : 0.2)));
    clinicalAudio.playTone(qualityGood ? 540 : 320, 48, 0.045, 'sine');

    // P0 FIX: If VF/pVT shock was delivered BEFORE 5 compressions, reaching 5 compressions NOW achieves ROSC!
    if (sc.shockable && shockDeliveredRef.current && nextCount >= 5 && !roscAchievedRef.current) {
      triggerRoscSuccess();
    }
  };
  performCompressionRef.current = performCompression;

  // Spacebar shortcut attached ONCE (fixes listener re-bind churn!)
  useEffect(() => {
    const onKey = (e) => {
      if (e.code === 'Space') {
        const tag = document.activeElement?.tagName;
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'BUTTON' || tag === 'SELECT') return;
        const curr = visualStateRef.current;
        if (curr.sc?.interactiveMode === 'cpr_aed' && !curr.roscAchieved) {
          e.preventDefault();
          performCompressionRef.current?.();
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // Derived resolution checks — fixes ALL order-dependent deadlocks (Asystole, PEA, Pneumo, Anaphylaxis, Clinical Protocols)!
  useEffect(() => {
    if (resolved) return;

    // 1. Asystole & PEA completion regardless of order (101, AED analyze, >=15 compressions, + PEA cause check)
    if (sc.interactiveMode === 'cpr_aed' && !sc.shockable) {
      const peaOk = sc.id !== 'cpr_pea' || Boolean(peaCauseIdentified);
      if (compressionCount >= 15 && aedAnalyzed && mdaCalled && peaOk) {
        setResolved(true);
        setMetronomeOn(false);
        clinicalAudio.stopLoop(METRONOME_LOOP_ID);
        clinicalAudio.playTone(840, 120, 0.05, 'sine');
        setFeedback({
          kind: 'ok',
          text:
            sc.id === 'cpr_pea'
              ? '✅ מצוין! ביצעת החייאה איכותית ב-PEA ללא שוק מיותר, זיהית גורם הפיך (5H & 5T) והזנקת נט"ן 101!'
              : '✅ מעולה! ביצעת החייאה איכותית ורציפה באסיסטולה ללא מתן שוק מיותר והזנקת נט"ן 101 — בדיוק לפי פרוטוקול AHA 2025!',
        });
      }
    }

    // 2. Tension Pneumothorax completion regardless of order (101 + 3-sided chest seal + semi-sitting)
    if (sc.interactiveMode === 'pneumo') {
      if (mdaCalled && chestSealed && semiSeated) {
        setResolved(true);
        setBp('104/68');
        setHr(112);
        setRr(24);
        setAvpu('A');
        clinicalAudio.playTone(840, 120, 0.05, 'sine');
        setFeedback({
          kind: 'ok',
          text: '✅ ייצוב מע"ר הושלם! הפצע אטום (3 צדדים), הפצוע בחצי-ישיבה ונט"ן 101 בדרך בדחיפות עליונה לביצוע ניקוז מחט ALS!',
        });
      }
    }

    // 3. Anaphylaxis requires 101 + EpiPen + positioning (order-independent!)
    if (sc.interactiveMode === 'anaphylaxis') {
      if (mdaCalled && epiInjected && epiPositioned) {
        setResolved(true);
        clinicalAudio.playTone(860, 120, 0.05, 'sine');
        setFeedback({
          kind: 'ok',
          text: '✅ טיפול באנפילקסיס הושלם במלואו! הזרקת אפיפן לירך, תנוחה בטוחה (אסור לעמוד!) והזעקת מד"א 101 למעקב תגובה דו-פאזית!',
        });
      }
    }

    // 4. Declarative clinical_protocol scenarios
    if (sc.interactiveMode === 'clinical_protocol') {
      const requiredSteps = (sc.protocolSteps || []).filter((s) => s.kind === 'required');
      const allReqDone = requiredSteps.length > 0 && requiredSteps.every((s) => doneSteps[s.id]);
      const needs101 = !['syncope_vasovagal', 'pfa_maase'].includes(sc.id);
      if (allReqDone && (!needs101 || mdaCalled)) {
        setResolved(true);
        clinicalAudio.playTone(860, 120, 0.05, 'sine');
        setFeedback({
          kind: 'ok',
          text: `✅ פרוטוקול "${sc.shortTitle}" הושלם בהצלחה! לחץ על "סיים ותחקר (OSCE + PEARLS)" לצפייה בציון ובמשוב המלא.`,
        });
      }
    }
  }, [
    resolved,
    sc,
    compressionCount,
    aedAnalyzed,
    mdaCalled,
    peaCauseIdentified,
    chestSealed,
    semiSeated,
    epiInjected,
    epiPositioned,
    doneSteps,
  ]);

  // Natural progression / decay + Hands-off timer (900ms ticks)
  useEffect(() => {
    const id = setInterval(() => {
      if (sc.interactiveMode === 'cpr_aed' && !roscAchieved) {
        setPerfusionPct((p) => Math.max(0, p - 7));
        if (cprLastPressMsRef.current && cprFirstPressMsRef.current) {
          const now = performance.now();
          const pauseSec = Math.floor((now - cprLastPressMsRef.current) / 1000);
          setHandsOffSec(pauseSec);
          const totalElapsed = Math.max(600, now - cprFirstPressMsRef.current);
          setCcfPct(Math.min(100, Math.round((cprActiveMsRef.current / totalElapsed) * 100)));
        }
      } else if ((sc.interactiveMode === 'choking_adult' || sc.interactiveMode === 'choking_infant') && !resolved) {
        setSpo2((s) => Math.max(66, s - 0.7));
      } else if (sc.interactiveMode === 'pneumo' && !resolved) {
        setPneumoSeverity((p) => {
          const delta = chestSealed ? (semiSeated ? -1.6 : -0.6) : 1.5;
          return Math.max(22, Math.min(96, p + delta));
        });
        setSpo2((s) => {
          const target = pneumoO2Given ? 96 : 93;
          return chestSealed ? Math.min(target, s + (pneumoO2Given ? 1.0 : 0.6)) : Math.max(68, s - 0.7);
        });
      } else if (sc.interactiveMode === 'anaphylaxis') {
        if (epiInjected) {
          const openCap = epiSecondDose ? 98 : 88;
          setAirwayOpenPct((a) => Math.min(openCap, a + 5));
          setSpo2((s) => Math.min(epiSecondDose ? 99 : 96, s + 1.1));
          setHr((h) => Math.max(epiSecondDose ? 90 : 98, h - 2));
          setRr((r) => Math.max(epiSecondDose ? 16 : 19, r - 1));
          setBp(epiSecondDose ? '120/76' : '112/70');
          setAvpu('A');
        } else {
          setAirwayOpenPct((a) => Math.max(12, a - 0.7));
          setSpo2((s) => Math.max(72, s - 0.6));
        }
      }
    }, 900);
    return () => clearInterval(id);
  }, [sc.interactiveMode, roscAchieved, resolved, chestSealed, semiSeated, pneumoO2Given, epiInjected, epiSecondDose]);

  // AED Shock handler with mandatory "Clear!" safety check + voice prompts
  const handleDeliverShock = () => {
    if (!aedAnalyzed) {
      setFeedback({ kind: 'warn', text: 'לחץ קודם על "נתח קצב (Analyze)" כדי שה-AED יבדוק את האק"ג!' });
      return;
    }
    if (!sc.shockable) {
      setCprErrors((prev) => [...prev, 'shock_non_shockable']);
      clinicalAudio.playCriticalAlarm('critical');
      clinicalAudio.speakAedPrompt('לא מומלץ שוק! המשך מיד בעיסויי חזה.');
      setFeedback({
        kind: 'err',
        text: `⛔ ה-AED חסם שוק! זהו קצב ${sc.rhythmType === 'pea' ? 'PEA' : 'אסיסטולה'} (לא בר-שוק) — לעולם לא נותנים שוק! חזור מיד לעיסויי חזה איכותיים!`,
      });
      return;
    }
    if (!aedClearConfirmed) {
      setCprErrors((prev) => [...prev, 'missed_critical_step']);
      clinicalAudio.playCriticalAlarm('warn');
      clinicalAudio.speakAedPrompt('עצור! הרחק את כל הסובבים מהפצוע לפני מתן שוק!');
      setFeedback({
        kind: 'err',
        text: '⚠️ סכנת התחשמלות מטפל! חובה ללחוץ קודם על "התרחקו מהפצוע! (Clear!)" ולוודא שאיש אינו נוגע לפני מתן שוק!',
      });
      return;
    }

    setShockDelivered(true);
    shockDeliveredRef.current = true;
    clinicalAudio.playTone(1080, 220, 0.08, 'sawtooth');
    clinicalAudio.speakAedPrompt('שוק ניתן! המשך מיד בעיסויי חזה.');

    if (compressionCount >= 5) {
      triggerRoscSuccess();
    } else {
      setFeedback({
        kind: 'warn',
        text: `⚡ שוק חשמלי ניתן! כעת בצע מיד לפחות ${5 - compressionCount} עיסויי חזה איכותיים להזרמת דם לשריר הלב והשגת ROSC!`,
      });
    }
  };

  // AHA 2025 Choking Handlers (strict alternating 5 back blows <-> 5 abdominal/chest thrusts!)
  const handleChokingBackBlow = () => {
    if (resolved) return;
    if (chokingPhase !== 'back_blows') {
      setFeedback({
        kind: 'warn',
        text:
          sc.interactiveMode === 'choking_infant'
            ? '⚠️ כבר השלמת 5 טפיחות גב בסבב זה! לפי AHA 2025 הפוך את התינוק ועבור כעת ל-5 לחיצות חזה!'
            : '⚠️ כבר השלמת 5 טפיחות גב בסבב זה! לפי AHA 2025 עבור כעת ל-5 לחיצות בטן (היימליך)!',
      });
      return;
    }
    thrustAnimRef.current = 1.0;
    const nextB = Math.min(5, backBlowsInCycle + 1);
    setBackBlowsInCycle(nextB);
    setBolusProgress((p) => Math.min(92, p + 9));
    clinicalAudio.playTone(460, 55, 0.05, 'triangle');

    if (nextB >= 5) {
      setChokingPhase('thrusts');
      setThrustsInCycle(0);
      setFeedback({
        kind: 'info',
        text:
          sc.interactiveMode === 'choking_infant'
            ? '✓ 5/5 טפיחות גב הושלמו! הפוך בבטחה על הגב (ראש נמוך) ובצע כעת 5 לחיצות חזה!'
            : '✓ 5/5 טפיחות גב הושלמו! עבור מיד ל-5 לחיצות בטן (היימליך) לסירוגין!',
      });
    }
  };

  const handleChokingThrust = () => {
    if (resolved) return;
    if (chokingPhase !== 'thrusts') {
      setFeedback({
        kind: 'warn',
        text: `⚠️ לפי פרוטוקול AHA 2025 מתחילים קודם ב-5 טפיחות גב (${backBlowsInCycle}/5) לפני המעבר ללחיצות!`,
      });
      return;
    }
    thrustAnimRef.current = 1.0;
    const nextT = Math.min(5, thrustsInCycle + 1);
    setThrustsInCycle(nextT);
    clinicalAudio.playTone(580, 65, 0.055, 'sine');

    const nextProgress = Math.min(100, bolusProgress + 12);
    setBolusProgress(nextProgress);

    if (nextProgress >= 100 || (chokingCycles >= 1 && nextT >= 3)) {
      setBolusProgress(100);
      setResolved(true);
      setSpo2(98);
      setHr(sc.interactiveMode === 'choking_infant' ? 128 : 92);
      setRr(sc.interactiveMode === 'choking_infant' ? 28 : 18);
      clinicalAudio.playTone(880, 140, 0.06, 'sine');
      setFeedback({
        kind: 'ok',
        text:
          sc.interactiveMode === 'choking_infant'
            ? '🎉 הגוף הזר נפלט מפי התינוק! התינוק בוכה בקול רם ונושם היטב (SpO₂ 98%) — בצע בדיקת רופא לאחר חנק!'
            : '🎉 הגוף הזר נפלט מנתיב האוויר! הסועד משתעל ונושם לרווחה (SpO₂ 98%)!',
      });
    } else if (nextT >= 5) {
      setChokingCycles((c) => c + 1);
      setChokingPhase('back_blows');
      setBackBlowsInCycle(0);
      setThrustsInCycle(0);
      setFeedback({
        kind: 'info',
        text: 'סבב 5+5 הושלם והגוף הזר כמעט בחוץ! חזור מיידית ל-5 טפיחות גב (סבב 2) לפי AHA 2025!',
      });
    }
  };

  const handleInfantHeimlichTrap = () => {
    setChokingTrapHit(true);
    clinicalAudio.playCriticalAlarm('critical');
    setFeedback({
      kind: 'err',
      text: '⛔ אסור בהחלט לבצע לחיצות בטן (היימליך) בתינוק מתחת לגיל שנה! סכנת קרע קטלני בכבד ובאיברי הבטן — רק 5 טפיחות גב ⇄ 5 לחיצות חזה!',
    });
  };

  // Accessible EpiPen injection helper (used by canvas click AND keyboard button!)
  const performEpiPenInjection = () => {
    if (epiInjected) return;
    setEpiSelected(true);
    setEpiInjected(true);
    clinicalAudio.playTone(820, 140, 0.06, 'sine');
    setFeedback({
      kind: 'ok',
      text: '💉 הזרקת אפיפן 0.3 מ"ג מושלמת לשריר הירך החיצוני (Vastus Lateralis)! אל תשכח 101 ותנוחה בטוחה (אסור להעמיד)!',
    });
  };

  // Declarative Clinical Protocol Step click handler
  const handleProtocolStepClick = (step) => {
    if (doneSteps[step.id]) return;

    if (step.kind === 'trap') {
      setTriggeredTraps((prev) => (prev.some((t) => t.id === step.id) ? prev : [...prev, step]));
      setProtocolLog((prev) => [{ label: step.label, kind: 'trap', rationale: step.rationale }, ...prev]);
      clinicalAudio.playCriticalAlarm(step.criticalFail ? 'critical' : 'warn');
      setFeedback({ kind: 'err', text: step.rationale });
      if (step.vitalsEffect) {
        if (step.vitalsEffect.hr !== undefined) setHr(step.vitalsEffect.hr);
        if (step.vitalsEffect.rr !== undefined) setRr(step.vitalsEffect.rr);
        if (step.vitalsEffect.spo2 !== undefined) setSpo2(step.vitalsEffect.spo2);
        if (step.vitalsEffect.bp !== undefined) setBp(step.vitalsEffect.bp);
        if (step.vitalsEffect.avpu !== undefined) setAvpu(step.vitalsEffect.avpu);
        if (step.vitalsEffect.glucose !== undefined) setGlucose(step.vitalsEffect.glucose);
        if (step.vitalsEffect.tempC !== undefined) setTempC(step.vitalsEffect.tempC);
      }
      return;
    }

    setDoneSteps((prev) => ({ ...prev, [step.id]: true }));
    setProtocolLog((prev) => [{ label: step.label, kind: 'ok', rationale: step.rationale }, ...prev]);
    clinicalAudio.playTone(740, 85, 0.045, 'sine');
    setFeedback({ kind: 'ok', text: `✓ ${step.rationale}` });

    if (step.vitalsEffect) {
      if (step.vitalsEffect.hr !== undefined) setHr(step.vitalsEffect.hr);
      if (step.vitalsEffect.rr !== undefined) setRr(step.vitalsEffect.rr);
      if (step.vitalsEffect.spo2 !== undefined) setSpo2(step.vitalsEffect.spo2);
      if (step.vitalsEffect.bp !== undefined) setBp(step.vitalsEffect.bp);
      if (step.vitalsEffect.avpu !== undefined) setAvpu(step.vitalsEffect.avpu);
      if (step.vitalsEffect.glucose !== undefined) setGlucose(step.vitalsEffect.glucose);
      if (step.vitalsEffect.tempC !== undefined) setTempC(step.vitalsEffect.tempC);
    }
  };

  // =========================================================================
  // OSCE SCORE + PEARLS DEBRIEF EVALUATION
  // =========================================================================
  const osceReport = useMemo(() => {
    const errors = [...cprErrors];
    const criticalFails = [];
    const positives = [];
    const improvements = [];
    let score = 0;

    const needs101 = !['syncope_vasovagal', 'pfa_maase'].includes(sc.id);
    if (!needs101 || mdaCalled) {
      score += 20;
      if (mdaCalled) positives.push('הזעקת מד"א 101 בזמן לפינוי וטיפול מתקדם.');
    } else {
      errors.push('no_101_call');
      improvements.push('חובה להזעיק מד"א / נט"ן 101 במצב חירום מסכן חיים.');
    }

    // Mode-specific clinical execution (55 pts)
    if (sc.interactiveMode === 'cpr_aed') {
      const inBandPct = compressionCount > 0 ? Math.round((inBandCompressions / compressionCount) * 100) : 0;
      if (sc.shockable) {
        if (roscAchieved) {
          score += 45;
          positives.push(`השגת ROSC מלא עם דפיברילציה מוקדמת (${compressionCount} עיסויים, CCF ${ccfPct}%).`);
        } else if (shockDelivered) {
          score += 30;
          improvements.push('יש לבצע לפחות 5 עיסויי חזה איכותיים סביב השוק להשגת ROSC.');
        } else if (compressionCount >= 5) {
          score += 18;
          improvements.push('קצב בר-שוק (VF/pVT) דורש הפעלת AED, חיבור מדבקות ומתן שוק מוקדם.');
        }
      } else {
        const peaOk = sc.id !== 'cpr_pea' || Boolean(peaCauseIdentified);
        if (compressionCount >= 15 && aedAnalyzed && peaOk) {
          score += 45;
          positives.push('החלטה מדויקת: הימנעות משוק בקצב לא בר-שוק + המשך החייאה רציפה.');
        } else {
          score += Math.min(25, compressionCount * 1.5);
          improvements.push('באסיסטולה/PEA נדרשים ניתוח AED, הימנעות משוק ו-≥15 עיסויים איכותיים (+ זיהוי 5H/5T ב-PEA).');
        }
      }
      if (ccfPct >= 75 && inBandPct >= 50) {
        score += 10;
        positives.push(`איכות CPR גבוהה: CCF ${ccfPct}% ו-${inBandPct}% מהעיסויים בקצב היעד 100–120/דקה.`);
      } else if (compressionCount > 0) {
        score += 5;
        improvements.push('שפר את קצב הלחיצות (היעזר במטרונום 110 BPM) ומזער הפסקות Hands-Off.');
      }
      if (cprErrors.includes('shock_non_shockable')) {
        criticalFails.push('ניסיון מתן שוק חשמלי בקצב שאינו בר-שוק (אסיסטולה/PEA).');
        score -= 20;
      }
    } else if (sc.interactiveMode === 'choking_adult' || sc.interactiveMode === 'choking_infant') {
      if (resolved) {
        score += 55;
        positives.push('פתיחת נתיב אוויר בהצלחה לפי AHA 2025 (סבבים של 5 טפיחות גב ⇄ 5 לחיצות).');
      } else {
        score += Math.round((bolusProgress / 100) * 40);
        improvements.push('המשך בסבבים מלאים של 5 טפיחות גב ו-5 לחיצות עד פליטת הגוף הזר.');
      }
      if (chokingTrapHit) {
        criticalFails.push('ניסיון לחיצות בטן (היימליך) בתינוק מתחת לגיל שנה — סכנת קרע כבד!');
        errors.push('missed_critical_step');
        score -= 30;
      }
    } else if (sc.interactiveMode === 'pneumo') {
      if (chestSealed) {
        score += 25;
        positives.push('אטימת פצע החזה היונק בחבישה אוטמת 3-צדדית/שסתומית.');
      } else improvements.push('חסרה חבישה אוטמת 3-צדדית למניעת שאיבת אוויר נוספת לחזה.');
      if (semiSeated) {
        score += 20;
        positives.push('הושבת הפצוע בחצי-ישיבה להקלת הנשימה.');
      } else improvements.push('חסרה הושבה בחצי-ישיבה (Semi-Fowler).');
      if (pneumoO2Given) {
        score += 10;
        positives.push('מתן חמצן משלים לשיפור SpO₂ עד הגעת ALS.');
      }
    } else if (sc.interactiveMode === 'anaphylaxis') {
      if (epiInjected) {
        score += 35;
        positives.push('הזרקת אפיפן 0.3 מ"ג לשריר הירך החיצוני (Vastus Lateralis).');
      } else improvements.push('חובה להזריק אפיפן לשריר הירך החיצוני ללא דיחוי!');
      if (epiPositioned) {
        score += 20;
        positives.push('קביעת תנוחה בטוחה (שכיבה/חצי-ישיבה ללא העמדת הפצוע).');
      } else improvements.push('יש להשכיב את הפצוע (או חצי-ישיבה בקוצר נשימה) ולמנוע עמידה!');
    } else {
      // Declarative clinical_protocol
      const req = (sc.protocolSteps || []).filter((s) => s.kind === 'required');
      const doneReq = req.filter((s) => doneSteps[s.id]);
      const opt = (sc.protocolSteps || []).filter((s) => s.kind === 'optional' && doneSteps[s.id]);
      const ratio = req.length > 0 ? doneReq.length / req.length : 1;
      score += Math.round(ratio * 50) + Math.min(5, opt.length * 5);
      if (doneReq.length === req.length) {
        positives.push(`בוצעו כל ${req.length} פעולות הפרוטוקול החיוניות במלואן!`);
      } else {
        const missed = req.filter((s) => !doneSteps[s.id]).map((s) => s.label);
        improvements.push(`פעולות חיוניות שנותרו: ${missed.join(' • ')}`);
      }
      triggeredTraps.forEach((trap) => {
        if (trap.criticalFail) {
          criticalFails.push(`מלכודת קלינית מסוכנת: ${trap.label}`);
          score -= 25;
        } else {
          improvements.push(`הימנע בעתיד: ${trap.label}`);
          score -= 10;
        }
        if (trap.errorKey) errors.push(trap.errorKey);
      });
    }

    // Physical Exam & SAMPLE assessment (25 pts)
    const examCount = Object.keys(inspectedExams).length;
    const sampleCount = Object.values(askedSample).filter(Boolean).length;
    const examScore = Math.min(13, examCount * 5);
    const sampleScore = Math.min(12, sampleCount * 3);
    score += examScore + sampleScore;
    if (examCount >= 2) positives.push(`בדיקה גופנית יסודית (${examCount}/4 כלי אבחון נבדקו).`);
    else improvements.push('השתמש יותר בכלי הבדיקה הגופנית (סטטוסקופ, פנס אישונים, גלוקומטר, FAST).');
    if (sampleCount >= 3) positives.push(`תשאול SAMPLE מלא (${sampleCount}/6 שאלות אנמנזה).`);
    else improvements.push('הרחב את תשאול ה-SAMPLE לגילוי אלרגיות, תרופות וסיפור מקרה.');

    const finalScore = Math.max(0, Math.min(100, Math.round(score)));
    const hasCriticalFail = criticalFails.length > 0;
    const passed = !hasCriticalFail && finalScore >= 75;

    return {
      score: finalScore,
      passed,
      criticalFail: hasCriticalFail,
      criticalFails,
      errors: [...new Set(errors)],
      positives,
      improvements,
      durationSec: Math.round((Date.now() - caseStartMs) / 1000),
      sabcdeChecks: {
        S: !needs101 || mdaCalled,
        A: sc.category !== 'airway' || resolved,
        B: sc.category !== 'respiratory' || resolved,
        C: sc.category !== 'cardiac' || resolved,
        D: examCount >= 1 || sampleCount >= 2,
      },
    };
  }, [
    sc,
    mdaCalled,
    cprErrors,
    compressionCount,
    inBandCompressions,
    ccfPct,
    roscAchieved,
    shockDelivered,
    aedAnalyzed,
    peaCauseIdentified,
    resolved,
    bolusProgress,
    chokingTrapHit,
    chestSealed,
    semiSeated,
    pneumoO2Given,
    epiInjected,
    epiPositioned,
    doneSteps,
    triggeredTraps,
    inspectedExams,
    askedSample,
    caseStartMs,
  ]);

  const saveAttemptToStore = () => {
    if (recordedAttemptRef.current) return;
    recordedAttemptRef.current = true;
    recordSessionAttempt({
      type: 'emergency',
      scenarioId: sc.id,
      title: sc.shortTitle,
      score: osceReport.score,
      criticalFail: osceReport.criticalFail,
      errors: osceReport.errors,
      durationSec: osceReport.durationSec,
      sabcdeChecks: osceReport.sabcdeChecks,
      systemId: CATEGORY_SYSTEM_MAP[sc.category] || 'cardiovascular',
    });
    setCompletedMap({ ...(getLearningState().completedScenarios || {}) });
  };

  // Auto-record once when case resolves cleanly
  useEffect(() => {
    if (resolved && !recordedAttemptRef.current) {
      saveAttemptToStore();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resolved]);

  const handleOpenDebrief = () => {
    saveAttemptToStore();
    setShowDebrief(true);
  };

  // =========================================================================
  // LIVE ANATOMICAL VISUAL CANVAS (Mounted ONCE — zero ResizeObserver/clock churn!)
  // =========================================================================
  useEffect(() => {
    const canvas = visualCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const W = 640;
    const H = 320;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const rect = canvas.parentElement.getBoundingClientRect();
      canvas.width = Math.max(300, Math.floor(rect.width * dpr));
      canvas.height = Math.max(220, Math.floor(rect.height * dpr));
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas.parentElement);

    let rafId = 0;
    let clock = 0;

    const render = () => {
      rafId = requestAnimationFrame(render);
      clock += 0.016;
      chestPressAnimRef.current = Math.max(0, chestPressAnimRef.current - 0.07);
      thrustAnimRef.current = Math.max(0, thrustAnimRef.current - 0.07);

      const st = visualStateRef.current;
      const curSc = st.sc || EMERGENCY_ABC_SCENARIOS.cpr_vf;
      const mode = curSc.interactiveMode;

      ctx.save();
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.scale(canvas.width / W, canvas.height / H);

      const bg = ctx.createRadialGradient(W * 0.5, H * 0.5, 25, W * 0.5, H * 0.5, 360);
      bg.addColorStop(0, '#12213d');
      bg.addColorStop(1, '#060c18');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);

      if (mode === 'cpr_aed') {
        const isF = st.gender === 'female';
        const depress = chestPressAnimRef.current * 14;
        const cx = W * 0.54;
        const cy = H * 0.52;

        ctx.save();
        ctx.translate(0, depress * 0.45);
        const torGrad = ctx.createLinearGradient(cx - 140, cy - 115, cx + 140, cy + 115);
        torGrad.addColorStop(0, '#a87052');
        torGrad.addColorStop(0.5, '#eac0a2');
        torGrad.addColorStop(1, '#945d42');
        ctx.fillStyle = torGrad;
        ctx.beginPath();
        ctx.roundRect(cx - (isF ? 114 : 132), cy - 104, isF ? 228 : 264, 214, 50);
        ctx.fill();
        ctx.strokeStyle = 'rgba(148,163,184,0.35)';
        ctx.lineWidth = 1.6;
        ctx.stroke();

        // Clavicles
        ctx.strokeStyle = 'rgba(110, 62, 40, 0.42)';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(cx - 18, cy - 88);
        ctx.quadraticCurveTo(cx - 72, cy - 98, cx - 104, cy - 78);
        ctx.moveTo(cx + 18, cy - 88);
        ctx.quadraticCurveTo(cx + 72, cy - 98, cx + 104, cy - 78);
        ctx.stroke();

        // Heart
        const heartBeat = st.roscAchieved
          ? 1 + Math.sin(clock * 9) * 0.1
          : curSc.rhythmType === 'vf' || curSc.rhythmType === 'pvt'
            ? 1 + Math.sin(clock * 32) * 0.03 - chestPressAnimRef.current * 0.2
            : 1 - chestPressAnimRef.current * 0.22;
        ctx.save();
        ctx.translate(cx + 12, cy - 8);
        ctx.scale(heartBeat, heartBeat);
        ctx.fillStyle = st.roscAchieved ? 'rgba(225, 29, 72, 0.88)' : 'rgba(185, 28, 28, 0.58)';
        ctx.beginPath();
        ctx.moveTo(0, -24);
        ctx.bezierCurveTo(28, -28, 34, 8, 6, 32);
        ctx.bezierCurveTo(-26, 18, -28, -18, 0, -24);
        ctx.fill();
        ctx.restore();

        // Central Sternum Target
        ctx.strokeStyle = '#38bdf8';
        ctx.setLineDash([5, 4]);
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(cx, cy + 4, 34 - depress * 0.6, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = '#e0f2fe';
        ctx.font = 'bold 11px "Segoe UI", Arial';
        ctx.textAlign = 'center';
        ctx.fillText('מרכז עצם החזה', cx, cy + 4);
        ctx.font = '10px "Segoe UI", Arial';
        ctx.fillText('(SPACE / עיסוי)', cx, cy + 18);

        // AED Pad 1 (Upper-Right Subclavicular -> viewer left)
        const p1x = cx - 72;
        const p1y = cy - 48;
        ctx.fillStyle = st.padsPlaced?.rightUpper ? '#facc15' : 'rgba(250, 204, 21, 0.16)';
        ctx.strokeStyle = '#facc15';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(p1x - 28, p1y - 21, 56, 42, 8);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = st.padsPlaced?.rightUpper ? '#0f172a' : '#fef08a';
        ctx.font = 'bold 10.5px "Segoe UI", Arial';
        ctx.fillText(st.padsPlaced?.rightUpper ? 'מדבקה 1 ✓' : 'AED 1', p1x, p1y + 4);

        // AED Pad 2 (Lower-Left Apex -> viewer right)
        const p2x = cx + 80;
        const p2y = cy + 46;
        ctx.fillStyle = st.padsPlaced?.leftLower ? '#facc15' : 'rgba(250, 204, 21, 0.16)';
        ctx.strokeStyle = '#facc15';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(p2x - 28, p2y - 21, 56, 42, 8);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = st.padsPlaced?.leftLower ? '#0f172a' : '#fef08a';
        ctx.fillText(st.padsPlaced?.leftLower ? 'מדבקה 2 ✓' : 'AED 2', p2x, p2y + 4);

        if (st.shockDelivered && st.roscAchieved) {
          ctx.strokeStyle = 'rgba(250, 204, 21, 0.85)';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(p1x + 28, p1y + 10);
          ctx.lineTo(cx, cy);
          ctx.lineTo(p2x - 28, p2y - 10);
          ctx.stroke();
        }
        ctx.restore();

        // CPR Quality & Perfusion HUD on left
        ctx.fillStyle = 'rgba(10, 17, 32, 0.9)';
        ctx.strokeStyle = st.handsOffSec >= 10 && !st.roscAchieved ? '#ef4444' : 'rgba(56, 189, 248, 0.4)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.roundRect(12, 14, 166, 126, 10);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#bae6fd';
        ctx.font = 'bold 11px "Segoe UI", Arial';
        ctx.textAlign = 'right';
        ctx.fillText('🧠 זילוח מוח + איכות CPR:', 168, 34);
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(22, 42, 146, 11);
        ctx.fillStyle = st.perfusionPct >= 60 ? '#10b981' : '#f59e0b';
        ctx.fillRect(22, 42, (146 * Math.min(100, st.perfusionPct || 0)) / 100, 11);
        ctx.fillStyle = '#f8fafc';
        ctx.fillText(`קצב: ${st.compressionBpm || 0} /דקה (100–120)`, 168, 72);
        ctx.fillText(`עיסויים: ${st.compressionCount || 0} | CCF: ${st.ccfPct || 0}%`, 168, 90);
        ctx.fillStyle = curSc.shockable ? '#fde047' : '#fca5a5';
        ctx.fillText(`קצב: ${curSc.rhythmType.toUpperCase()} (${curSc.shockable ? 'בר-שוק' : 'לא בר-שוק'})`, 168, 108);
        if (st.handsOffSec >= 8 && !st.roscAchieved) {
          ctx.fillStyle = '#f87171';
          ctx.fillText(`⚠️ הפסקת עיסויים: ${st.handsOffSec} שנ׳!`, 168, 128);
        }
      } else if (mode === 'choking_adult' || mode === 'choking_infant') {
        const isInfant = mode === 'choking_infant';
        const cx = W * 0.5;
        const pushUp = thrustAnimRef.current * 24;

        ctx.strokeStyle = '#cbd5e1';
        ctx.lineWidth = isInfant ? 22 : 32;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(cx, 54);
        ctx.lineTo(cx, 196);
        ctx.stroke();

        ctx.strokeStyle = '#1e293b';
        ctx.lineWidth = isInfant ? 15 : 24;
        ctx.beginPath();
        ctx.moveTo(cx, 54);
        ctx.lineTo(cx, 196);
        ctx.stroke();

        const lungCol = st.resolved ? '#f48fb1' : '#5b4b7a';
        const breathExpand = st.resolved ? 1 + Math.sin(clock * 3.8) * 0.08 : 0.92;
        ctx.save();
        ctx.translate(cx, 224);
        ctx.scale(breathExpand * (isInfant ? 0.8 : 1), breathExpand * (isInfant ? 0.8 : 1));
        ctx.fillStyle = lungCol;
        ctx.beginPath();
        ctx.ellipse(-62, 0, 44, 58, 0.16, 0, Math.PI * 2);
        ctx.ellipse(62, 0, 44, 58, -0.16, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        // Diaphragm / Chest thrust line
        ctx.strokeStyle = isInfant ? '#38bdf8' : '#f59e0b';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(cx - 110, 294 - pushUp);
        ctx.quadraticCurveTo(cx, 260 - pushUp * 1.5, cx + 110, 294 - pushUp);
        ctx.stroke();
        ctx.fillStyle = '#fde68a';
        ctx.font = 'bold 11px "Segoe UI", Arial';
        ctx.textAlign = 'center';
        ctx.fillText(
          isInfant
            ? 'תינוק (<שנה): 5 טפיחות גב ⇄ 5 לחיצות חזה (⛔ אסור לחיצות בטן!)'
            : 'AHA 2025 מבוגר: 5 טפיחות גב ⇄ 5 לחיצות בטן (היימליך)',
          cx,
          312
        );

        if (!st.resolved) {
          const by = 148 - ((st.bolusProgress || 0) / 100) * 102;
          ctx.fillStyle = '#b45309';
          ctx.strokeStyle = '#ef4444';
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.ellipse(cx, by, isInfant ? 9 : 13, isInfant ? 12 : 16, 0.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#fecaca';
          ctx.font = 'bold 11.5px "Segoe UI", Arial';
          ctx.textAlign = 'left';
          ctx.fillText('◄ גוף זר חוסם את הקנה!', cx + 26, by + 4);
        } else {
          ctx.strokeStyle = '#38bdf8';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(cx, 50);
          ctx.lineTo(cx, 192);
          ctx.moveTo(cx, 190);
          ctx.lineTo(cx - 46, 218);
          ctx.moveTo(cx, 190);
          ctx.lineTo(cx + 46, 218);
          ctx.stroke();
          ctx.fillStyle = '#6ee7b7';
          ctx.font = 'bold 13px "Segoe UI", Arial';
          ctx.textAlign = 'center';
          ctx.fillText('✓ נתיב האוויר פתוח — כניסת חמצן תקינה!', cx, 34);
        }
      } else if (mode === 'pneumo') {
        const cx = W * 0.52;
        const sev = (st.pneumoSeverity || 55) / 100;
        const shiftPx = sev * 32;

        ctx.strokeStyle = 'rgba(226, 232, 240, 0.45)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.ellipse(cx, 162, 152, 124, 0, 0, Math.PI * 2);
        ctx.stroke();

        ctx.fillStyle = `rgba(56, 189, 248, ${0.15 + sev * 0.28})`;
        ctx.beginPath();
        ctx.ellipse(cx - 78, 162, 66, 104, 0.1, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#7dd3fc';
        ctx.font = 'bold 11px "Segoe UI", Arial';
        ctx.textAlign = 'center';
        ctx.fillText(`אוויר כלוא (${Math.round(st.pneumoSeverity || 55)}%)`, cx - 86, 82);

        const rightLungScale = Math.max(0.32, 1 - sev * 0.65);
        ctx.fillStyle = '#9d4d63';
        ctx.beginPath();
        ctx.ellipse(cx - 48 + shiftPx * 0.4, 164, 44 * rightLungScale, 78 * rightLungScale, 0.12, 0, Math.PI * 2);
        ctx.fill();

        const breath = 1 + Math.sin(clock * 5) * 0.05;
        ctx.fillStyle = '#d46a82';
        ctx.beginPath();
        ctx.ellipse(cx + 80, 164, 46 * breath, 84 * breath, -0.1, 0, Math.PI * 2);
        ctx.fill();

        ctx.save();
        ctx.translate(cx + 12 + shiftPx, 172);
        ctx.fillStyle = '#dc1b30';
        ctx.beginPath();
        ctx.moveTo(0, -24);
        ctx.bezierCurveTo(26, -26, 30, 8, 5, 32);
        ctx.bezierCurveTo(-24, 16, -24, -18, 0, -24);
        ctx.fill();
        ctx.restore();

        ctx.fillStyle = st.chestSealed ? '#10b981' : '#ef4444';
        ctx.beginPath();
        ctx.roundRect(cx - 166, 146, 26, 34, 6);
        ctx.fill();
        ctx.fillStyle = '#f8fafc';
        ctx.font = 'bold 11px "Segoe UI", Arial';
        ctx.textAlign = 'right';
        ctx.fillText(st.chestSealed ? 'חבישה אוטמת 3-צדדית ✓' : 'פצע חזה יונק ➔', cx - 172, 167);
        ctx.textAlign = 'center';
        ctx.fillStyle = st.chestSealed ? '#6ee7b7' : '#fca5a5';
        ctx.fillText(
          st.chestSealed
            ? '✓ כניסת אוויר נבלמה — ייצוב מע"ר עד ניקוז מחט ע"י פרמדיק 101!'
            : '⚠️ דחיקת לב (Mediastinal Shift) ➔ הלם חסימתי!',
          cx,
          306
        );
      } else if (mode === 'anaphylaxis') {
        const bx = 175;
        const by = 160;
        const lumenR = 12 + ((st.airwayOpenPct || 26) / 100) * 44;

        ctx.fillStyle = '#881337';
        ctx.beginPath();
        ctx.arc(bx, by, 76, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = st.epiInjected ? '#d9778b' : '#be123c';
        ctx.beginPath();
        ctx.arc(bx, by, 64, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#070f1e';
        ctx.strokeStyle = st.epiInjected ? '#38bdf8' : '#fda4af';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(bx, by, lumenR, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#f8fafc';
        ctx.font = 'bold 12px "Segoe UI", Arial';
        ctx.textAlign = 'center';
        ctx.fillText(`פתח דרכי האוויר: ${Math.round(st.airwayOpenPct || 26)}%`, bx, 48);
        ctx.fillStyle = st.epiInjected ? '#6ee7b7' : '#fca5a5';
        ctx.fillText(
          st.epiSecondDose
            ? 'מנה 2 הוזרקה — פתיחה מלאה ✓'
            : st.epiInjected
              ? 'אדרנלין β₂ מרחיב סימפונות ✓'
              : 'בצקת וכיווץ סימפונות קשה!',
          bx,
          266
        );

        const tx = 465;
        const ty = 160;
        const thGrad = ctx.createLinearGradient(tx - 65, ty, tx + 65, ty);
        thGrad.addColorStop(0, '#a66e50');
        thGrad.addColorStop(0.5, '#ecc2a3');
        thGrad.addColorStop(1, '#945c40');
        ctx.fillStyle = thGrad;
        ctx.beginPath();
        ctx.roundRect(tx - 58, 54, 116, 218, 42);
        ctx.fill();

        ctx.strokeStyle = st.epiInjected ? '#10b981' : '#facc15';
        ctx.fillStyle = st.epiInjected ? 'rgba(16,185,129,0.25)' : 'rgba(250,204,21,0.22)';
        ctx.lineWidth = 2.2;
        ctx.setLineDash([5, 4]);
        ctx.beginPath();
        ctx.ellipse(tx - 32, ty, 24, 40, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.fillStyle = '#fef08a';
        ctx.font = 'bold 11px "Segoe UI", Arial';
        ctx.fillText(st.epiInjected ? 'אפיפן הוזרק לירך ✓' : 'לחץ כאן (או בכפתור) להזרקת אפיפן', tx, 40);
        ctx.fillStyle = '#cbd5e1';
        ctx.font = '10.5px "Segoe UI", Arial';
        ctx.fillText('שליש אמצעי — צד חיצוני של הירך (Vastus Lateralis)', tx, 296);
      } else {
        // ---- RICH CLINICAL TELEMETRY & PROGRESS CANVAS FOR ALL 14 PROTOCOL SCENARIOS ----
        const pct = st.requiredStepsCount > 0 ? st.doneRequiredCount / st.requiredStepsCount : 0;
        const pulse = 1 + Math.sin(clock * Math.max(2, (st.hr || 80) / 14)) * 0.05;

        // Left: Animated Clinical Status Ring
        const rx = 155;
        const ry = 158;
        ctx.strokeStyle = 'rgba(148,163,184,0.18)';
        ctx.lineWidth = 14;
        ctx.beginPath();
        ctx.arc(rx, ry, 78, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = st.resolved ? '#10b981' : st.trapsCount > 0 ? '#f59e0b' : '#38bdf8';
        ctx.lineWidth = 14;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(rx, ry, 78, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.max(0.06, pct));
        ctx.stroke();

        ctx.save();
        ctx.translate(rx, ry - 12);
        ctx.scale(pulse, pulse);
        ctx.fillStyle = st.resolved ? '#6ee7b7' : '#f8fafc';
        ctx.font = 'bold 28px "Segoe UI", Arial';
        ctx.textAlign = 'center';
        ctx.fillText(`${st.doneRequiredCount}/${st.requiredStepsCount}`, 0, 8);
        ctx.restore();
        ctx.fillStyle = '#94a3b8';
        ctx.font = 'bold 11px "Segoe UI", Arial';
        ctx.textAlign = 'center';
        ctx.fillText('פעולות פרוטוקול חיוניות', rx, ry + 26);
        ctx.fillStyle = st.resolved ? '#34d399' : '#7dd3fc';
        ctx.fillText(st.resolved ? '✓ המטופל יציב ומטופל!' : 'בחר פעולות קליניות מימין', rx, ry + 46);

        // Right: Live Clinical Vitals & Diagnostic Summary Panel
        ctx.fillStyle = 'rgba(10, 17, 32, 0.85)';
        ctx.strokeStyle = 'rgba(56,189,248,0.32)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.roundRect(275, 24, 345, 270, 14);
        ctx.fill();
        ctx.stroke();

        ctx.textAlign = 'right';
        ctx.fillStyle = '#bae6fd';
        ctx.font = 'bold 13.5px "Segoe UI", Arial';
        ctx.fillText(curSc.shortTitle, 602, 54);
        ctx.fillStyle = '#94a3b8';
        ctx.font = '11px "Segoe UI", Arial';
        ctx.fillText(`קטגוריה: ${curSc.categoryHe}  •  רמה ${curSc.curriculumLevel}`, 602, 74);

        const rows = [
          { k: 'הכרה (AVPU)', v: `${st.avpu}`, col: st.avpu === 'A' ? '#6ee7b7' : '#fca5a5' },
          { k: 'דופק / קצב', v: `${st.hr} BPM (${curSc.rhythmType.toUpperCase()})`, col: '#34d399' },
          { k: 'נשימה / SpO₂', v: `${st.rr}/דק׳  •  ${Math.round(st.spo2)}%`, col: st.spo2 < 90 ? '#fca5a5' : '#60a5fa' },
          { k: 'לחץ דם (BP)', v: `${st.bp} mmHg`, col: '#f472b6' },
          { k: 'גלוקוז / חום', v: `${st.glucose} mg/dL  •  ${Number(st.tempC).toFixed(1)}°C`, col: st.glucose < 60 || st.tempC >= 40 ? '#fca5a5' : '#fcd34d' },
        ];
        rows.forEach((r, idx) => {
          const y = 108 + idx * 32;
          ctx.fillStyle = 'rgba(22, 34, 58, 0.72)';
          ctx.beginPath();
          ctx.roundRect(292, y - 18, 312, 26, 6);
          ctx.fill();
          ctx.fillStyle = '#94a3b8';
          ctx.textAlign = 'right';
          ctx.font = 'bold 11px "Segoe UI", Arial';
          ctx.fillText(r.k, 594, y - 1);
          ctx.fillStyle = r.col;
          ctx.textAlign = 'left';
          ctx.fillText(r.v, 302, y - 1);
        });

        ctx.textAlign = 'center';
        ctx.fillStyle = '#cbd5e1';
        ctx.font = '10.5px "Segoe UI", Arial';
        ctx.fillText('השתמש גם בסטטוסקופ, פנס אישונים, גלוקומטר ו-SAMPLE משמאל!', 448, 282);
      }

      ctx.restore();
    };

    rafId = requestAnimationFrame(render);
    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, []);

  // =========================================================================
  // LIVE ECG + CAPNOGRAPHY MONITOR (Mounted ONCE — NEVER wipes when hr updates!)
  // =========================================================================
  useEffect(() => {
    const canvas = ecgCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const ecgBuf = new Array(210).fill(0);
    const capBuf = new Array(210).fill(0);
    let ecgPhase = 0;
    let breathPhase = 0;
    let rafId = 0;

    const tick = () => {
      rafId = requestAnimationFrame(tick);
      const m = monitorRef.current;
      const rhythm = m.rhythmType || 'sinus';

      const effectiveHr =
        rhythm === 'vf' || rhythm === 'pvt'
          ? 145
          : rhythm === 'pea'
            ? 52
            : rhythm === 'asystole'
              ? 60
              : Math.max(42, m.hr || 82);

      ecgPhase += (effectiveHr / 60) * 0.016;
      const ecgSample = computeEcgRhythmSample(ecgPhase, rhythm, m.spo2 < 85 ? 3 : 0);

      const effectiveRr = Math.max(0, m.rr || 0);
      let capSample = 0;
      if (effectiveRr > 0 || m.etco2 > 0) {
        breathPhase += (Math.max(8, effectiveRr || 12) / 60) * 0.016;
        capSample = computeCapnographySample(breathPhase, m.etco2 || 0, m.bronchospasm || 0);
      }

      ecgBuf.push(ecgSample);
      if (ecgBuf.length > 210) ecgBuf.shift();
      capBuf.push(capSample);
      if (capBuf.length > 210) capBuf.shift();

      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      // Subtle clinical grid
      ctx.strokeStyle = 'rgba(148,163,184,0.08)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, h * 0.56);
      ctx.lineTo(w, h * 0.56);
      ctx.stroke();

      // Top trace: ECG Lead II
      const ecgColor =
        rhythm === 'vf' || rhythm === 'pvt' || rhythm === 'asystole'
          ? '#ef4444'
          : rhythm === 'stemi'
            ? '#f59e0b'
            : '#10b981';
      ctx.strokeStyle = ecgColor;
      ctx.lineWidth = 1.9;
      ctx.beginPath();
      for (let i = 0; i < ecgBuf.length; i++) {
        const x = (i / (ecgBuf.length - 1)) * w;
        const y = h * 0.36 - ecgBuf[i] * (h * 0.24);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();

      // Bottom trace: EtCO2 Capnography (shows shark-fin in asthma/anaphylaxis!)
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      for (let i = 0; i < capBuf.length; i++) {
        const x = (i / (capBuf.length - 1)) * w;
        const y = h * 0.92 - capBuf[i] * (h * 0.28);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, []);

  // Canvas click handler for AED Pads & EpiPen Thigh
  const handleVisualCanvasClick = (e) => {
    const canvas = visualCanvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 640;
    const y = ((e.clientY - rect.top) / rect.height) * 320;

    if (sc.interactiveMode === 'cpr_aed') {
      if (!aedOn) {
        setFeedback({ kind: 'warn', text: 'הפעל קודם את מכשיר ה-AED ("הפעל AED") לפני הדבקת המדבקות!' });
        return;
      }
      const cx = 640 * 0.54;
      const cy = 320 * 0.52;
      if (Math.hypot(x - (cx - 72), y - (cy - 48)) < 56) {
        setPadsPlaced((p) => ({ ...p, rightUpper: true }));
        clinicalAudio.playTone(720, 70, 0.04, 'sine');
        setFeedback({ kind: 'ok', text: '✓ מדבקה 1 הודבקה מתחת לעצם הבריח הימנית!' });
      } else if (Math.hypot(x - (cx + 80), y - (cy + 46)) < 56) {
        setPadsPlaced((p) => ({ ...p, leftLower: true }));
        clinicalAudio.playTone(720, 70, 0.04, 'sine');
        setFeedback({ kind: 'ok', text: '✓ מדבקה 2 הודבקה בצד שמאל תחתון (מתחת לבית השחי)!' });
      }
    } else if (sc.interactiveMode === 'anaphylaxis') {
      if (!epiSelected) {
        setFeedback({ kind: 'warn', text: 'בחר תחילה במזרק האפיפן (או לחץ על כפתור ההזרקה הנגיש מימין)!' });
        return;
      }
      if (Math.hypot(x - 433, y - 160) < 58) {
        performEpiPenInjection();
      } else {
        clinicalAudio.playCriticalAlarm('warn');
        setFeedback({
          kind: 'err',
          text: '❌ מיקום שגוי! אפיפן מזריקים אך ורק לשליש האמצעי בצד החיצוני של שריר הירך (המסומן בצהוב)!',
        });
      }
    }
  };

  // Filtered scenario list
  const filteredScenarios = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return Object.values(EMERGENCY_ABC_SCENARIOS).filter((item) => {
      if (categoryFilter !== 'all' && item.category !== categoryFilter) return false;
      if (levelFilter !== 'all' && item.curriculumLevel !== Number(levelFilter)) return false;
      if (q) {
        const hay = `${item.title} ${item.shortTitle} ${item.categoryHe} ${item.badge}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [categoryFilter, levelFilter, searchQuery]);

  const bothPadsPlaced = padsPlaced.rightUpper && padsPlaced.leftLower;
  const inBandPct = compressionCount > 0 ? Math.round((inBandCompressions / compressionCount) * 100) : 0;
  const allScenariosList = Object.values(EMERGENCY_ABC_SCENARIOS);
  const passedCount = allScenariosList.filter((s) => completedMap[s.id]?.passed).length;

  return (
    <div className="abc-layout">
      {/* RIGHT COLUMN: 22-SCENARIO BROWSER + INTERVENTIONS */}
      <aside className="panel" style={{ maxHeight: 'calc(100vh - 82px)', display: 'flex', flexDirection: 'column' }}>
        <div className="panel-header">
          <div className="panel-title">
            <HeartPulse size={16} style={{ color: '#ef4444' }} />
            <span>מצבי חירום A-B-C ({allScenariosList.length})</span>
          </div>
          <div style={{ display: 'flex', gap: 5, alignItems: 'center' }}>
            <span className="mini-chip" style={{ color: '#6ee7b7', borderColor: 'rgba(16,185,129,0.4)' }}>
              ✓ {passedCount}/{allScenariosList.length}
            </span>
            <button type="button" className="mini-chip" onClick={() => resetCase(caseId)}>
              <RotateCcw size={12} /> איפוס
            </button>
          </div>
        </div>

        <div className="toolkit-body" style={{ overflowY: 'auto', flex: 1 }}>
          {/* Search + Level Filter + Category Filter */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <div style={{ position: 'relative' }}>
              <Search size={13} style={{ position: 'absolute', right: 9, top: '50%', transform: 'translateY(-50%)', color: '#64748b' }} />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="חפש תרחיש (למשל: אסתמה, שבץ, תינוק, CO...)"
                aria-label="חיפוש תרחיש חירום"
                style={{
                  width: '100%',
                  background: 'rgba(15, 23, 42, 0.9)',
                  border: '1px solid var(--border)',
                  borderRadius: 8,
                  padding: '6px 28px 6px 8px',
                  color: '#f1f5f9',
                  fontSize: '0.75rem',
                  fontFamily: 'inherit',
                }}
              />
            </div>

            {/* Category Pills */}
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
              {EMERGENCY_CATEGORIES.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setCategoryFilter(cat.id)}
                  style={{
                    border: `1px solid ${categoryFilter === cat.id ? cat.color : 'var(--border)'}`,
                    background: categoryFilter === cat.id ? 'rgba(56, 189, 248, 0.18)' : 'rgba(15, 23, 42, 0.72)',
                    color: categoryFilter === cat.id ? '#fff' : '#94a3b8',
                    borderRadius: 99,
                    padding: '3px 7px',
                    fontSize: '0.66rem',
                    fontWeight: 700,
                    cursor: 'pointer',
                    fontFamily: 'inherit',
                  }}
                >
                  {cat.label}
                </button>
              ))}
            </div>

            {/* Curriculum Level Filter (1-4) */}
            <div style={{ display: 'flex', gap: 4, alignItems: 'center', flexWrap: 'wrap' }}>
              <span style={{ fontSize: '0.67rem', color: '#94a3b8' }}>רמה:</span>
              {['all', 1, 2, 3, 4].map((lvl) => {
                const track = CURRICULUM_TRACKS.find((t) => t.level === lvl);
                return (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => setLevelFilter(lvl)}
                    style={{
                      border: `1px solid ${levelFilter === lvl ? '#38bdf8' : 'var(--border)'}`,
                      background: levelFilter === lvl ? 'rgba(14,165,233,0.22)' : 'transparent',
                      color: levelFilter === lvl ? '#e0f2fe' : '#94a3b8',
                      borderRadius: 6,
                      padding: '2px 6px',
                      fontSize: '0.66rem',
                      fontWeight: 700,
                      cursor: 'pointer',
                      fontFamily: 'inherit',
                    }}
                  >
                    {lvl === 'all' ? 'הכל' : `רמה ${lvl} (${track?.shortHe?.split(' ')[0] || ''})`}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Scrollable 22-Scenario Selector */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4, maxHeight: 205, overflowY: 'auto', paddingLeft: 2 }}>
            {filteredScenarios.map((item) => {
              const record = completedMap[item.id];
              return (
                <button
                  key={item.id}
                  type="button"
                  className={`anatomy-lab-item ${caseId === item.id ? 'active' : ''}`}
                  style={{ padding: '6px 8px' }}
                  onClick={() => resetCase(item.id)}
                >
                  <div style={{ textAlign: 'right', flex: 1 }}>
                    <div style={{ fontSize: '0.75rem', fontWeight: 700, display: 'flex', justifyContent: 'space-between', gap: 4 }}>
                      <span>{item.title}</span>
                      {record?.passed && <span style={{ color: '#34d399', fontSize: '0.68rem' }}>✓ {record.bestScore}</span>}
                    </div>
                    <div style={{ fontSize: '0.64rem', color: '#94a3b8', display: 'flex', justifyContent: 'space-between' }}>
                      <span>{item.categoryHe}</span>
                      <span style={{ color: '#7dd3fc' }}>רמה {item.curriculumLevel} • {item.badge}</span>
                    </div>
                  </div>
                </button>
              );
            })}
            {filteredScenarios.length === 0 && (
              <div style={{ fontSize: '0.74rem', color: '#94a3b8', textAlign: 'center', padding: 10 }}>
                לא נמצאו תרחישים תואמים לסינון.
              </div>
            )}
          </div>

          <hr style={{ border: 'none', borderTop: '1px solid var(--border)' }} />

          {/* ACTION PANEL PER SCENARIO MODE */}
          <div className="tool-section-label">
            <span>פעולות מע"ר למקרה ({osceExamMode ? 'מצב מבחן OSCE' : 'אינטראקטיבי'})</span>
          </div>

          {/* Universal MDA 101 Call Button */}
          <button
            type="button"
            className={`tool-btn ${mdaCalled ? 'active' : ''}`}
            onClick={() => {
              setMdaCalled(true);
              clinicalAudio.playTone(680, 90, 0.04, 'sine');
              setFeedback({ kind: 'ok', text: '🚑 מד"א / נט"ן 101 הוזנק בדחיפות עליונה עם דיווח קליני!' });
            }}
          >
            <div className="tool-icon" style={{ color: '#f87171' }}><PhoneCall size={18} /></div>
            <div className="tool-info">
              <div className="tool-name">
                <span>הזעק מד"א / נט"ן 101</span>
                {mdaCalled && <span className="tool-status">בדרך ✓</span>}
              </div>
              <div className="tool-desc">הזנקה מוקדמת ודיווח MIST למוקד 101</div>
            </div>
          </button>

          {/* MODE 1: CPR + AED (VF, pVT, Asystole, PEA) */}
          {sc.interactiveMode === 'cpr_aed' && (
            <>
              <button type="button" className="finish-btn" onClick={performCompression} disabled={roscAchieved}>
                <HeartPulse size={17} /> <span>בצע עיסוי חזה! (או לחץ SPACE)</span>
              </button>

              <button
                type="button"
                className={`tool-btn ${metronomeOn ? 'active' : ''}`}
                onClick={() => setMetronomeOn((v) => !v)}
              >
                <div className="tool-icon text-sky">{metronomeOn ? <Volume2 size={18} /> : <VolumeX size={18} />}</div>
                <div className="tool-info">
                  <div className="tool-name"><span>מטרונום החייאה (110 BPM)</span></div>
                  <div className="tool-desc">שעון Web Audio מדויק לקצב 100–120/דקה</div>
                </div>
              </button>

              {/* CPR Quality Analytics Card */}
              <div
                style={{
                  background: 'rgba(15, 23, 42, 0.85)',
                  border: `1px solid ${handsOffSec >= 10 && !roscAchieved ? '#ef4444' : 'var(--border)'}`,
                  borderRadius: 9,
                  padding: '7px 9px',
                  fontSize: '0.71rem',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 4,
                }}
              >
                <div style={{ fontWeight: 800, color: '#7dd3fc', display: 'flex', justifyContent: 'space-between' }}>
                  <span>📊 אנליטיקת איכות CPR</span>
                  <span>עיסויים: {compressionCount}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span>CCF (חלק זמן עיסוי): <strong style={{ color: ccfPct >= 80 ? '#6ee7b7' : '#fcd34d' }}>{ccfPct}%</strong></span>
                  <span>בטווח 100–120: <strong style={{ color: inBandPct >= 60 ? '#6ee7b7' : '#fcd34d' }}>{inBandPct}%</strong></span>
                </div>
                {handsOffSec >= 10 && !roscAchieved && (
                  <div style={{ color: '#fca5a5', fontWeight: 800 }}>
                    🚨 אזהרת Hands-Off! חלפו {handsOffSec} שנ׳ ללא עיסוי!
                  </div>
                )}
              </div>

              {/* PEA Reversible Causes selector */}
              {sc.id === 'cpr_pea' && (
                <div
                  style={{
                    background: 'rgba(88, 28, 135, 0.25)',
                    border: '1px solid rgba(192, 132, 252, 0.45)',
                    borderRadius: 9,
                    padding: '8px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 4,
                  }}
                >
                  <div style={{ fontSize: '0.73rem', fontWeight: 800, color: '#e9d5ff' }}>
                    🔍 חיפוש גורם הפיך ב-PEA (5H & 5T):
                  </div>
                  {PEA_CAUSES.map((cause) => (
                    <button
                      key={cause.id}
                      type="button"
                      className={`cat-btn ${peaCauseIdentified === cause.id ? 'time-btn stamped' : ''}`}
                      onClick={() => {
                        setPeaCauseIdentified(cause.id);
                        setFeedback({
                          kind: 'ok',
                          text: `✓ דווח לצוות נט"ן חשד לגורם הפיך (${cause.label}) — המשך עיסויים איכותיים ללא שוק!`,
                        });
                      }}
                    >
                      {peaCauseIdentified === cause.id ? '✓ ' : ''}{cause.label}
                    </button>
                  ))}
                </div>
              )}

              {/* AED Unit with Keyboard Fallback Pads + Mandatory Clear Toggle */}
              <div className="aed-unit-box">
                <div style={{ fontSize: '0.77rem', fontWeight: 800, color: '#facc15', marginBottom: 6 }}>
                  ⚡ דפיברילטור חצי-אוטומטי (AED)
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                  <button
                    type="button"
                    className={`cat-btn ${aedOn ? 'time-btn stamped' : ''}`}
                    onClick={() => {
                      setAedOn(true);
                      clinicalAudio.playTone(660, 100, 0.05, 'sine');
                      clinicalAudio.speakAedPrompt('חבר מדבקות לחזה החשוף של המטופל.');
                      setFeedback({ kind: 'info', text: '⚡ ה-AED הופעל! הדבק כעת את 2 המדבקות על החזה (או דרך כפתורי הנגישות).' });
                    }}
                  >
                    1. {aedOn ? 'המכשיר דולק ✓' : 'הפעל AED'}
                  </button>

                  {/* Accessible Pad Buttons (individual + both) */}
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 4 }}>
                    <button
                      type="button"
                      className={`cat-btn ${padsPlaced.rightUpper ? 'time-btn stamped' : ''}`}
                      disabled={!aedOn}
                      onClick={() => {
                        setPadsPlaced((p) => ({ ...p, rightUpper: true }));
                        clinicalAudio.playTone(720, 65, 0.04, 'sine');
                      }}
                    >
                      {padsPlaced.rightUpper ? 'מדבקה 1 ✓' : 'הדבק מדבקה 1 (ימין עליון)'}
                    </button>
                    <button
                      type="button"
                      className={`cat-btn ${padsPlaced.leftLower ? 'time-btn stamped' : ''}`}
                      disabled={!aedOn}
                      onClick={() => {
                        setPadsPlaced((p) => ({ ...p, leftLower: true }));
                        clinicalAudio.playTone(720, 65, 0.04, 'sine');
                      }}
                    >
                      {padsPlaced.leftLower ? 'מדבקה 2 ✓' : 'הדבק מדבקה 2 (שמאל צד)'}
                    </button>
                  </div>

                  <button
                    type="button"
                    className="cat-btn"
                    disabled={!bothPadsPlaced}
                    onClick={() => {
                      setAedAnalyzed(true);
                      setAedClearConfirmed(false);
                      if (sc.shockable) {
                        clinicalAudio.playTone(880, 140, 0.06, 'triangle');
                        clinicalAudio.speakAedPrompt('מומלץ שוק חשמלי! הרחק את כולם מהפצוע ולחץ על כפתור השוק.');
                        setFeedback({
                          kind: 'warn',
                          text: `⚡ אבחון AED: זוהה ${sc.rhythmType.toUpperCase()} (בר-שוק)! הרחק כעת את כולם ("התרחקו!") ולחץ SHOCK!`,
                        });
                      } else {
                        clinicalAudio.playCriticalAlarm('asystole');
                        clinicalAudio.speakAedPrompt('לא מומלץ שוק! המשך מיד בעיסויי חזה.');
                        setFeedback({
                          kind: 'err',
                          text: `🛑 אבחון AED: קצב ${sc.rhythmType.toUpperCase()} (לא בר-שוק)! אל תתן שוק — המשך מיד בעיסויי חזה!`,
                        });
                      }
                    }}
                  >
                    3. {aedAnalyzed ? 'קצב נותח ✓' : 'נתח קצב ECG (Analyze)'}
                  </button>

                  {/* Mandatory Clear Safety Toggle */}
                  <button
                    type="button"
                    className={`cat-btn ${aedClearConfirmed ? 'time-btn stamped' : ''}`}
                    style={{
                      borderColor: aedAnalyzed && sc.shockable && !aedClearConfirmed ? '#f59e0b' : undefined,
                      background: aedClearConfirmed ? 'rgba(16,185,129,0.22)' : undefined,
                    }}
                    disabled={!aedAnalyzed}
                    onClick={() => {
                      setAedClearConfirmed(true);
                      clinicalAudio.speakAedPrompt('כולם רחוקים! התרחקו מהפצוע!');
                      setFeedback({ kind: 'info', text: '🔊 הוכרז: "התרחקו מהפצוע! (Clear!)" — וידאת שאיש אינו נוגע! ניתן ללחוץ SHOCK.' });
                    }}
                  >
                    <ShieldAlert size={13} style={{ verticalAlign: 'middle', marginLeft: 4 }} />
                    4. {aedClearConfirmed ? 'כולם רחוקים (CLEAR ✓)' : 'הכרז: התרחקו מהפצוע! (Clear!)'}
                  </button>

                  <button
                    type="button"
                    className="finish-btn"
                    style={{
                      background: sc.shockable && aedAnalyzed && aedClearConfirmed ? 'linear-gradient(135deg,#dc2626,#b91c1c)' : undefined,
                    }}
                    disabled={!aedAnalyzed || roscAchieved}
                    onClick={handleDeliverShock}
                  >
                    <Zap size={16} /> 5. תן שוק חשמלי! (SHOCK)
                  </button>
                </div>
              </div>
            </>
          )}

          {/* MODE 2 & 3: CHOKING ADULT & INFANT (AHA 2025) */}
          {(sc.interactiveMode === 'choking_adult' || sc.interactiveMode === 'choking_infant') && (
            <>
              <div
                style={{
                  padding: '6px 9px',
                  borderRadius: 8,
                  background: 'rgba(14, 165, 233, 0.12)',
                  border: '1px solid rgba(56,189,248,0.35)',
                  fontSize: '0.73rem',
                  color: '#bae6fd',
                }}
              >
                <strong>AHA 2025 (סבב {chokingCycles + 1}):</strong>{' '}
                {chokingPhase === 'back_blows'
                  ? `בצע 5 טפיחות גב (${backBlowsInCycle}/5)`
                  : sc.interactiveMode === 'choking_infant'
                    ? `עבור ל-5 לחיצות חזה (${thrustsInCycle}/5)`
                    : `עבור ל-5 לחיצות בטן היימליך (${thrustsInCycle}/5)`}
              </div>

              <button
                type="button"
                className={`tool-btn ${chokingPhase === 'back_blows' && !resolved ? 'recommended' : ''}`}
                onClick={handleChokingBackBlow}
                disabled={resolved}
              >
                <div className="tool-icon" style={{ color: '#f59e0b' }}><Wind size={18} /></div>
                <div className="tool-info">
                  <div className="tool-name">
                    <span>טפיחה בין השכמות</span>
                    <span className="tool-status warn">{backBlowsInCycle}/5</span>
                  </div>
                  <div className="tool-desc">שלב א׳ בסבב: 5 טפיחות גב מבוקרות</div>
                </div>
              </button>

              <button
                type="button"
                className="finish-btn"
                onClick={handleChokingThrust}
                disabled={resolved}
              >
                <span>
                  {sc.interactiveMode === 'choking_infant'
                    ? `לחיצת חזה (2 אצבעות / מרכז החזה) — ${thrustsInCycle}/5`
                    : `לחיצת בטן (תמרון היימליך) — ${thrustsInCycle}/5`}
                </span>
              </button>

              {sc.interactiveMode === 'choking_infant' && (
                <button
                  type="button"
                  className="tool-btn"
                  style={{ borderColor: chokingTrapHit ? '#ef4444' : 'var(--border)' }}
                  onClick={handleInfantHeimlichTrap}
                >
                  <div className="tool-icon" style={{ color: '#f87171' }}><AlertTriangle size={17} /></div>
                  <div className="tool-info">
                    <div className="tool-name"><span>לחיצות בטן (היימליך) לתינוק</span></div>
                    <div className="tool-desc">בדוק ידע קליני: האם מותר מתחת לגיל שנה?</div>
                  </div>
                </button>
              )}
            </>
          )}

          {/* MODE 4: TENSION PNEUMOTHORAX */}
          {sc.interactiveMode === 'pneumo' && (
            <>
              <button
                type="button"
                className={`tool-btn ${chestSealed ? 'active' : ''}`}
                onClick={() => {
                  setChestSealed(true);
                  clinicalAudio.playTone(720, 90, 0.045, 'sine');
                  setFeedback({
                    kind: 'ok',
                    text: '🩹 הונחה חבישה אוטמת 3-צדדית/שסתומית — כניסת האוויר נעצרה! המתן לפרמדיק 101 לניקוז מחט ALS.',
                  });
                }}
              >
                <div className="tool-icon text-emerald"><CheckCircle2 size={18} /></div>
                <div className="tool-info">
                  <div className="tool-name"><span>חבישה אוטמת (3 צדדים / שסתום)</span>{chestSealed && <span className="tool-status">אטום ✓</span>}</div>
                  <div className="tool-desc">מונעת כניסת אוויר נוספת לחלל הפלאורה</div>
                </div>
              </button>

              <button
                type="button"
                className={`tool-btn ${semiSeated ? 'active' : ''}`}
                onClick={() => {
                  setSemiSeated(true);
                  clinicalAudio.playTone(720, 90, 0.045, 'sine');
                  setFeedback({ kind: 'ok', text: '🪑 הפצוע הושב בחצי-ישיבה (Semi-Fowler) להקלת עבודת הנשימה.' });
                }}
              >
                <div className="tool-icon text-sky"><Wind size={18} /></div>
                <div className="tool-info">
                  <div className="tool-name"><span>הושבה בחצי-ישיבה (Semi-Fowler)</span>{semiSeated && <span className="tool-status">בוצע ✓</span>}</div>
                  <div className="tool-desc">מקלה על תנועת הסרעפת והריאה הבריאה</div>
                </div>
              </button>

              <button
                type="button"
                className={`tool-btn ${pneumoO2Given ? 'active' : ''}`}
                onClick={() => {
                  setPneumoO2Given(true);
                  setFeedback({ kind: 'ok', text: '💨 סופק חמצן 15 ל׳/דקה במסיכה עם שקית העשרה לשיפור SpO₂ עד ALS!' });
                }}
              >
                <div className="tool-icon text-sky"><Activity size={18} /></div>
                <div className="tool-info">
                  <div className="tool-name"><span>העשרת חמצן גבוהה (15 ל׳/דק׳)</span>{pneumoO2Given && <span className="tool-status">פעיל ✓</span>}</div>
                  <div className="tool-desc">ייצוב מע"ר/חובש עד ביצוע ניקוז מחט ע"י פרמדיק ALS</div>
                </div>
              </button>
            </>
          )}

          {/* MODE 5: ANAPHYLAXIS + EPIPEN (Canvas OR Accessible Button + Positioning + 2nd Dose) */}
          {sc.interactiveMode === 'anaphylaxis' && (
            <>
              <button
                type="button"
                className={`tool-btn ${epiInjected ? 'active' : epiSelected ? 'selected-mode' : 'recommended'}`}
                onClick={() => {
                  setEpiSelected(true);
                  setFeedback({
                    kind: 'info',
                    text: '💉 מזרק אפיפן מוכן! לחץ על האזור הצהוב בצד הירך החיצונית בציור (או על כפתור ההזרקה הנגיש מטה)!',
                  });
                }}
              >
                <div className="tool-icon" style={{ color: '#facc15' }}><Syringe size={18} /></div>
                <div className="tool-info">
                  <div className="tool-name">
                    <span>1. בחר מזרק אפיפן (0.3 מ"ג)</span>
                    {epiInjected && <span className="tool-status">הוזרק ✓</span>}
                  </div>
                  <div className="tool-desc">אדרנלין לשריר הירך החיצוני (Vastus Lateralis)</div>
                </div>
              </button>

              {/* Keyboard-accessible direct injection fallback */}
              {!epiInjected && (
                <button
                  type="button"
                  className="finish-btn"
                  onClick={performEpiPenInjection}
                >
                  <Syringe size={15} /> <span>הזרק אפיפן לירך החיצונית (כפתור נגישות)</span>
                </button>
              )}

              <button
                type="button"
                className={`tool-btn ${epiPositioned ? 'active' : ''}`}
                onClick={() => {
                  setEpiPositioned(true);
                  clinicalAudio.playTone(720, 80, 0.04, 'sine');
                  setFeedback({
                    kind: 'ok',
                    text: '✓ תנוחה בטוחה: שכיבה עם רגליים מורמות (או חצי-ישיבה אם קוצר הנשימה קשה) — לעולם לא מעמידים!',
                  });
                }}
              >
                <div className="tool-icon text-emerald"><CheckCircle2 size={18} /></div>
                <div className="tool-info">
                  <div className="tool-name"><span>2. השכבה במנח הלם / חצי-ישיבה</span>{epiPositioned && <span className="tool-status">בוצע ✓</span>}</div>
                  <div className="tool-desc">מונע "תסמונת החדר הריק" ודום לב בעמידה</div>
                </div>
              </button>

              {epiInjected && !epiSecondDose && (
                <button
                  type="button"
                  className="tool-btn"
                  onClick={() => {
                    setEpiSecondDose(true);
                    clinicalAudio.playTone(860, 110, 0.05, 'sine');
                    setFeedback({
                      kind: 'ok',
                      text: '💉 ניתנה מנת אפיפן שנייה (אחרי 5 דק׳ לירך הנגדית) — הסימפונות נפתחו במלואם ולחץ הדם עלה ל-120/76!',
                    });
                  }}
                >
                  <div className="tool-icon" style={{ color: '#facc15' }}><Syringe size={18} /></div>
                  <div className="tool-info">
                    <div className="tool-name"><span>אופציה: מנת אפיפן 2 (אחרי 5 דק׳)</span></div>
                    <div className="tool-desc">אם התסמינים לא חולפים במלואם — מזריקים מנה שנייה</div>
                  </div>
                </button>
              )}
            </>
          )}

          {/* MODE 6: DECLARATIVE CLINICAL PROTOCOL STEPS (14 Scenarios) */}
          {sc.interactiveMode === 'clinical_protocol' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              {(sc.protocolSteps || []).map((step) => {
                const isDone = Boolean(doneSteps[step.id]);
                const isTrapHit = triggeredTraps.some((t) => t.id === step.id);
                return (
                  <button
                    key={step.id}
                    type="button"
                    className={`tool-btn ${isDone ? 'active' : ''}`}
                    style={{
                      borderColor: isTrapHit ? '#ef4444' : isDone ? '#10b981' : undefined,
                      background: isTrapHit ? 'rgba(127, 29, 29, 0.35)' : undefined,
                    }}
                    onClick={() => handleProtocolStepClick(step)}
                  >
                    <div className="tool-icon" style={{ color: isTrapHit ? '#f87171' : isDone ? '#34d399' : '#38bdf8' }}>
                      {isTrapHit ? <XCircle size={17} /> : isDone ? <CheckCircle2 size={17} /> : <ClipboardCheck size={17} />}
                    </div>
                    <div className="tool-info">
                      <div className="tool-name">
                        <span>{step.label}</span>
                        {isDone && <span className="tool-status">בוצע ✓</span>}
                        {isTrapHit && <span className="tool-status" style={{ background: 'rgba(239,68,68,0.28)', color: '#fecaca' }}>מלכודת ⛔</span>}
                      </div>
                      <div className="tool-desc">{step.desc}</div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {/* OSCE & PEARLS Debrief Trigger */}
          <button
            type="button"
            onClick={handleOpenDebrief}
            style={{
              marginTop: 6,
              width: '100%',
              background: resolved
                ? 'linear-gradient(135deg, #059669, #047857)'
                : 'rgba(56, 189, 248, 0.16)',
              border: `1px solid ${resolved ? '#10b981' : 'rgba(56, 189, 248, 0.45)'}`,
              color: '#fff',
              borderRadius: 9,
              padding: '9px 11px',
              fontSize: '0.8rem',
              fontWeight: 800,
              cursor: 'pointer',
              fontFamily: 'inherit',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 6,
            }}
          >
            <Award size={16} />
            <span>{resolved ? 'צפה בתחקיר OSCE + PEARLS ✓' : 'סיים ותחקר (OSCE + PEARLS)'}</span>
          </button>
        </div>
      </aside>

      {/* CENTER COLUMN: VISUALIZER + ECG/CAPNOGRAPHY MONITOR + OSCE DEBRIEF + DEEP DIVE */}
      <section className="stage-column">
        <div className="panel">
          <div className="panel-header">
            <div className="panel-title">
              <span>{sc.title}</span>
            </div>
            <div className="segmented">
              <button type="button" className={gender === 'male' ? 'active' : ''} onClick={() => onChangeGender?.('male')}>👨 זכר</button>
              <button type="button" className={gender === 'female' ? 'active' : ''} onClick={() => onChangeGender?.('female')}>👩 נקבה</button>
            </div>
          </div>

          <div style={{ padding: '9px 13px', background: 'rgba(15,23,42,0.75)', borderBottom: '1px solid var(--border)', fontSize: '0.8rem' }}>
            <div style={{ color: '#e2e8f0', marginBottom: 4 }}><strong>תיאור המקרה:</strong> {sc.scenarioStory}</div>
            {!osceExamMode && (
              <div style={{ color: '#7dd3fc', fontSize: '0.75rem' }}><strong>יעד הטיפול:</strong> {sc.goalSummary}</div>
            )}
          </div>

          {/* Live ECG + EtCO2 Capnography Monitor Strip */}
          <div className="abc-monitor-strip">
            <div className="abc-ecg-wrap">
              <div style={{ fontSize: '0.67rem', color: '#34d399', fontWeight: 700, display: 'flex', justifyContent: 'space-between' }}>
                <span>ECG — {roscAchieved ? 'ROSC (סינוס!)' : sc.rhythmType.toUpperCase()}</span>
                <span style={{ color: '#fbbf24' }}>EtCO₂ {monitorRef.current.etco2} mmHg{monitorRef.current.bronchospasm > 0.25 ? ' (סנפיר כריש!)' : ''}</span>
              </div>
              <canvas ref={ecgCanvasRef} width={340} height={64} style={{ width: '100%', height: 60, display: 'block' }} />
            </div>
            <div className="abc-vitals-pills">
              <div className="pv-chip"><span>❤️ דופק</span><strong>{hr} BPM</strong></div>
              <div className="pv-chip"><span>🫁 נשימה</span><strong>{rr}/דק׳</strong></div>
              <div className="pv-chip"><span>🫧 SpO₂</span><strong style={{ color: spo2 < 90 ? '#fca5a5' : '#60a5fa' }}>{Math.round(spo2)}%</strong></div>
              <div className="pv-chip"><span>🩺 BP</span><strong>{bp}</strong></div>
            </div>
          </div>

          {/* Interactive Case Canvas */}
          <div className="abc-canvas-host" style={{ height: 325 }}>
            <canvas ref={visualCanvasRef} className="abc-canvas" onClick={handleVisualCanvasClick} />
            {feedback && (
              <div className={`canvas-toast show toast-${feedback.kind}`} style={{ top: 10 }}>
                {feedback.text}
              </div>
            )}
          </div>

          {/* Protocol Decision Feed (when actions clicked in clinical_protocol) */}
          {protocolLog.length > 0 && (
            <div style={{ padding: '8px 13px', background: 'rgba(9,15,29,0.9)', borderTop: '1px solid var(--border)', display: 'flex', flexDirection: 'column', gap: 5 }}>
              <div style={{ fontSize: '0.72rem', fontWeight: 800, color: '#94a3b8' }}>יומן החלטות קליניות:</div>
              {protocolLog.slice(0, 3).map((item, i) => (
                <div
                  key={i}
                  style={{
                    fontSize: '0.74rem',
                    padding: '5px 8px',
                    borderRadius: 7,
                    background: item.kind === 'trap' ? 'rgba(127,29,29,0.35)' : 'rgba(6,78,59,0.28)',
                    border: `1px solid ${item.kind === 'trap' ? '#ef4444' : '#10b981'}`,
                    color: item.kind === 'trap' ? '#fecaca' : '#d1fae5',
                  }}
                >
                  <strong>{item.label}:</strong> {item.rationale}
                </div>
              ))}
            </div>
          )}

          {/* OSCE + PEARLS DEBRIEFING PANEL */}
          {showDebrief && (
            <div
              style={{
                margin: '12px 14px',
                padding: '13px 15px',
                borderRadius: 12,
                background: 'rgba(11, 20, 38, 0.96)',
                border: `1.5px solid ${osceReport.passed ? '#10b981' : '#ef4444'}`,
                display: 'flex',
                flexDirection: 'column',
                gap: 10,
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <Award size={20} style={{ color: osceReport.passed ? '#34d399' : '#f87171' }} />
                  <div>
                    <div style={{ fontWeight: 900, fontSize: '0.95rem' }}>
                      תחקיר OSCE + PEARLS — {osceReport.passed ? 'עבר בהצלחה ✓' : 'נדרש שיפור'}
                    </div>
                    <div style={{ fontSize: '0.72rem', color: '#94a3b8' }}>
                      הניסיון נשמר אוטומטית במעקב הלמידה (LearningStore) • משך: {osceReport.durationSec} שנ׳
                    </div>
                  </div>
                </div>
                <div
                  style={{
                    fontSize: '1.35rem',
                    fontWeight: 900,
                    padding: '4px 12px',
                    borderRadius: 9,
                    background: osceReport.passed ? 'rgba(16,185,129,0.2)' : 'rgba(239,68,68,0.2)',
                    color: osceReport.passed ? '#6ee7b7' : '#fca5a5',
                  }}
                >
                  {osceReport.score}/100
                </div>
              </div>

              {osceReport.criticalFails.length > 0 && (
                <div style={{ background: 'rgba(127,29,29,0.45)', border: '1px solid #ef4444', borderRadius: 8, padding: '8px 10px', fontSize: '0.77rem', color: '#fecaca' }}>
                  <strong>⛔ כשל בטיחות קריטי (Critical Fail):</strong>
                  <ul style={{ paddingRight: 18, marginTop: 4 }}>
                    {osceReport.criticalFails.map((cf, i) => <li key={i}>{cf}</li>)}
                  </ul>
                </div>
              )}

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, fontSize: '0.76rem' }}>
                <div style={{ background: 'rgba(6,78,59,0.25)', border: '1px solid rgba(16,185,129,0.35)', borderRadius: 8, padding: 9 }}>
                  <strong style={{ color: '#6ee7b7' }}>✓ מה בוצע היטב (PEARLS Analysis):</strong>
                  <ul style={{ paddingRight: 16, marginTop: 4, color: '#d1fae5' }}>
                    {osceReport.positives.length > 0
                      ? osceReport.positives.map((p, i) => <li key={i}>{p}</li>)
                      : <li>המשך לתרגל פעולות מצילות חיים בזמן קצר.</li>}
                  </ul>
                </div>
                <div style={{ background: 'rgba(120,53,15,0.25)', border: '1px solid rgba(245,158,11,0.35)', borderRadius: 8, padding: 9 }}>
                  <strong style={{ color: '#fde68a' }}>🎯 נקודות לשיפור (Takeaway):</strong>
                  <ul style={{ paddingRight: 16, marginTop: 4, color: '#fef3c7' }}>
                    {osceReport.improvements.length > 0
                      ? osceReport.improvements.map((im, i) => <li key={i}>{im}</li>)
                      : <li>ביצוע קליני מדויק ומלא לפי הנחיות מד"א + AHA 2025!</li>}
                  </ul>
                </div>
              </div>

              <div style={{ background: 'rgba(14,165,233,0.12)', border: '1px solid rgba(56,189,248,0.35)', borderRadius: 8, padding: '7px 10px', fontSize: '0.75rem', color: '#bae6fd' }}>
                <strong>💡 מסר מפתח לשימור (PEARLS Summary):</strong> {sc.deepDive.clinicalPearl}
              </div>

              <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
                <button type="button" className="mini-chip" onClick={() => setShowDebrief(false)}>סגור תחקיר</button>
                <button type="button" className="mini-chip active" onClick={() => resetCase(caseId)}>תרגל מקרה זה שוב</button>
              </div>
            </div>
          )}

          {/* Deep Dive Box */}
          <div style={{ padding: '11px 14px', borderTop: '1px solid var(--border)' }}>
            <DeepDiveBox
              title={sc.deepDive.title}
              simpleText={sc.deepDive.simpleText}
              deepText={sc.deepDive.deepText}
              formula={sc.deepDive.formula}
              clinicalPearl={sc.deepDive.clinicalPearl}
              defaultOpen={!osceExamMode}
            />
          </div>
        </div>
      </section>

      {/* LEFT COLUMN: BEDSIDE PHYSICAL EXAM + INTERACTIVE SAMPLE INTERVIEW */}
      <aside className="panel">
        <div className="panel-header">
          <div className="segmented" style={{ width: '100%' }}>
            <button
              type="button"
              className={rightPanelTab === 'exam' ? 'active' : ''}
              style={{ flex: 1, justifyContent: 'center' }}
              onClick={() => setRightPanelTab('exam')}
            >
              <Stethoscope size={14} /> בדיקה גופנית
            </button>
            <button
              type="button"
              className={rightPanelTab === 'sample' ? 'active' : ''}
              style={{ flex: 1, justifyContent: 'center' }}
              onClick={() => setRightPanelTab('sample')}
            >
              <MessageSquare size={14} /> תשאול SAMPLE ({Object.keys(askedSample).length}/6)
            </button>
          </div>
        </div>

        <div className="sample-body">
          {rightPanelTab === 'exam' ? (
            <>
              <PhysicalExamPanel
                examKey={sc.id}
                physicalExam={sc.physicalExam}
                glucoseMgDl={glucose}
                tempC={tempC}
                onFindingInspected={(toolKey) => {
                  setInspectedExams((prev) => ({ ...prev, [toolKey]: true }));
                }}
              />

              <div style={{ fontSize: '0.73rem', color: '#94a3b8', padding: '4px 2px' }}>
                💡 טיפ קליני: שלב בין <strong>האזנה בסטטוסקופ, פנס אישונים וגלוקומטר</strong> לבין לשונית <strong>תשאול SAMPLE</strong> כדי לגלות אלרגיות, תרופות וסיפור מקרה!
              </div>
            </>
          ) : (
            <>
              <div style={{ fontSize: '0.74rem', color: '#94a3b8' }}>
                לחץ על כל אות בסכמת <strong>SAMPLE</strong> כדי לשאול את הפצוע (או עוברי אורח) ולחשוף רמזים קליניים קריטיים!
              </div>

              {SAMPLE_QUESTIONS.map((q) => {
                const asked = Boolean(askedSample[q.key]);
                return (
                  <div key={q.key} className={`sample-card ${asked ? 'asked' : ''}`}>
                    <button
                      type="button"
                      className="sample-ask-btn"
                      onClick={() => setAskedSample((prev) => ({ ...prev, [q.key]: true }))}
                    >
                      <span className="sample-badge">{q.key}</span>
                      <div style={{ flex: 1, textAlign: 'right' }}>
                        <div style={{ fontWeight: 700, fontSize: '0.78rem' }}>{q.label}</div>
                        <div style={{ fontSize: '0.69rem', color: '#94a3b8' }}>{q.prompt}</div>
                      </div>
                    </button>

                    {asked && (
                      <div className="sample-answer-wrap">
                        <div className="sample-reply">{sc.sampleAnswers[q.key]}</div>
                        {!osceExamMode && (
                          <DeepDiveBox
                            title="למה שואלים את זה"
                            simpleText={q.whySimple}
                            deepText={q.whyDeep}
                            compact
                          />
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </>
          )}

          {resolved && (
            <div className="abc-resolved-banner">
              <CheckCircle2 size={16} />
              <span>המקרה הושלם! לחץ על "צפה בתחקיר OSCE + PEARLS" או בחר את התרחיש הבא מ-22 המקרים.</span>
            </div>
          )}
        </div>
      </aside>
    </div>
  );
}
