import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Siren,
  Timer,
  Users,
  Wind,
  HeartPulse,
  Brain,
  ShieldAlert,
  RotateCcw,
  Play,
  Pause,
  CheckCircle2,
  AlertTriangle,
  Award,
  Bandage,
  Megaphone,
  Baby,
  ClipboardCheck,
} from 'lucide-react';
import { MCI_CASUALTIES_SCENARIOS } from '../data/emergencyMedicalDatabase';
import { clinicalAudio } from '../engines/ClinicalAudioEngine';
import { recordSessionAttempt } from '../engines/LearningStore';
import DeepDiveBox from './DeepDiveBox';

const TAG_META = {
  green: {
    id: 'green',
    label: 'ירוק — קל',
    short: 'ירוק',
    desc: 'מתהלכים / פציעות קלות (Minor)',
    bg: 'rgba(16, 185, 129, 0.22)',
    solid: '#10b981',
    border: '#34d399',
    text: '#a7f3d0',
  },
  yellow: {
    id: 'yellow',
    label: 'צהוב — בינוני',
    short: 'צהוב',
    desc: 'דחוי — מדדי RPM תקינים (Delayed)',
    bg: 'rgba(245, 158, 11, 0.22)',
    solid: '#f59e0b',
    border: '#fbbf24',
    text: '#fde68a',
  },
  red: {
    id: 'red',
    label: 'אדום — דחוף!',
    short: 'אדום',
    desc: 'מידי — סכנת חיים / כשל RPM (Immediate)',
    bg: 'rgba(239, 68, 68, 0.24)',
    solid: '#ef4444',
    border: '#f87171',
    text: '#fecaca',
  },
  black: {
    id: 'black',
    label: 'שחור — חלל / אקספקטנט',
    short: 'שחור',
    desc: 'ללא נשימה לאחר פתיחת נתיב אוויר (Deceased)',
    bg: 'rgba(51, 65, 85, 0.72)',
    solid: '#475569',
    border: '#94a3b8',
    text: '#e2e8f0',
  },
};

function formatTimer(sec) {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

function classifyMismatch(chosen, expected) {
  if (!chosen) return 'untagged';
  if (chosen === expected) return 'exact';
  // Under-triage: giving lower priority than needed or marking a live/salvageable casualty as black!
  if (expected === 'red' && (chosen === 'yellow' || chosen === 'green' || chosen === 'black')) {
    return 'under';
  }
  if (expected === 'yellow' && (chosen === 'green' || chosen === 'black')) {
    return 'under';
  }
  if (expected === 'green' && chosen === 'black') {
    return 'under';
  }
  // Over-triage: allocating higher acute priority than indicated (including tagging deceased as alive)
  return 'over';
}

/**
 * src/components/MCITriageTab.jsx
 * סימולטור מיון אר"ן (אירוע רב-נפגעים — START למבוגרים ו-JumpSTART לילדים <8):
 * - 2 תרחישי אר"ן מלאים (8 נפגעים כ"א, כולל ילדים <8)
 * - טיימר 7 הדקות הראשונות + מלאי ציוד מוגבל (2 חוסמי עורקים CAT, 3 תחבושות לחץ)
 * - הכרזת "מי שיכול ללכת אליי!", בדיקת RPM מובנית, פתיחת נתיב אוויר, 5 הנשמות JumpSTART, הנחת CAT
 * - תחקיר אר"ן מפורט המפריד בין מיון-יתר (Over-Triage) לתת-מיון מסכן חיים (Under-Triage) ושומר ב-LearningStore!
 */
export default function MCITriageTab() {
  const [scenarioId, setScenarioId] = useState('highway_pileup');
  const scenario = MCI_CASUALTIES_SCENARIOS[scenarioId] || MCI_CASUALTIES_SCENARIOS.highway_pileup;

  const [selectedId, setSelectedId] = useState(scenario.casualties[0].id);
  const [timeLeftSec, setTimeLeftSec] = useState(scenario.timeLimitSec || 420);
  const [timerPaused, setTimerPaused] = useState(false);
  const [walkCommandIssued, setWalkCommandIssued] = useState(false);
  const [feedback, setFeedback] = useState(null);
  const [debriefOpen, setDebriefOpen] = useState(false);

  // Per-casualty assessment & intervention state
  // { [casualtyId]: { checkedWalk, checkedR, airwayOpened, rescueBreathsGiven, checkedP, catApplied, pressureApplied, checkedM, tag } }
  const [states, setStates] = useState({});
  const savedAttemptRef = useRef(false);

  const resetIncident = (nextId = scenarioId) => {
    const nextSc = MCI_CASUALTIES_SCENARIOS[nextId] || MCI_CASUALTIES_SCENARIOS.highway_pileup;
    setScenarioId(nextSc.id);
    setSelectedId(nextSc.casualties[0].id);
    setTimeLeftSec(nextSc.timeLimitSec || 420);
    setTimerPaused(false);
    setWalkCommandIssued(false);
    setStates({});
    setFeedback(null);
    setDebriefOpen(false);
    savedAttemptRef.current = false;
  };

  // First 7 Minutes countdown timer
  useEffect(() => {
    if (timerPaused || debriefOpen) return;
    const id = setInterval(() => {
      setTimeLeftSec((prev) => {
        if (prev <= 1) {
          clearInterval(id);
          clinicalAudio.playCriticalAlarm('warn');
          setFeedback({ kind: 'warn', text: '⏰ חלפו 7 הדקות הראשונות! סיים את התיוג וצפה בתחקיר האר"ן.' });
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [timerPaused, debriefOpen]);

  const updateCasualty = (id, patch) => {
    setStates((prev) => ({
      ...prev,
      [id]: { ...(prev[id] || {}), ...patch },
    }));
  };

  // Equipment accounting
  const catsUsed = Object.values(states).filter((s) => s.catApplied).length;
  const bandagesUsed = Object.values(states).filter((s) => s.pressureApplied).length;
  const catsRemaining = Math.max(0, (scenario.equipment?.cat ?? 2) - catsUsed);
  const bandagesRemaining = Math.max(0, (scenario.equipment?.bandages ?? 3) - bandagesUsed);

  const activeCas = scenario.casualties.find((c) => c.id === selectedId) || scenario.casualties[0];
  const activeState = states[activeCas.id] || {};

  // Issue Global Walking Wounded Command
  const handleWalkingCommand = () => {
    setWalkCommandIssued(true);
    clinicalAudio.playTone(760, 110, 0.05, 'triangle');
    setStates((prev) => {
      const next = { ...prev };
      scenario.casualties.forEach((c) => {
        next[c.id] = { ...(next[c.id] || {}), checkedWalk: true };
      });
      return next;
    });
    const walkers = scenario.casualties.filter((c) => c.canWalk).map((c) => c.name);
    setFeedback({
      kind: 'ok',
      text: `📢 הכרזת: "מי שיכול ללכת — אליי!" — ${walkers.length} נפגעים קמו והלכו עצמאית (${walkers.join(', ')}). תייג אותם כ-ירוק ועבור מיד לשוכבים!`,
    });
  };

  // Life-saving field interventions on active casualty
  const handleOpenAirway = () => {
    updateCasualty(activeCas.id, { checkedR: true, airwayOpened: true });
    clinicalAudio.playTone(620, 80, 0.04, 'sine');
    if (activeCas.breathingAfterAirway) {
      setFeedback({
        kind: 'ok',
        text: `🫁 פתיחת נתיב אוויר הצליחה! ${activeCas.name} החל לנשום עצמאית (${activeCas.rr}/דקה) ➔ סווג מיד כ-אדום (דחוף)!`,
      });
    } else if (activeCas.isPediatric) {
      setFeedback({
        kind: 'warn',
        text: `👶 JumpSTART (ילד <8): עדיין אינו נושם לאחר פתיחת נתיב אוויר! בדוק דופק מרכזי: ${activeCas.hasPulse ? 'יש דופק! בצע מיד 5 הנשמות הצלה!' : 'אין דופק — שחור!'}`,
      });
    } else {
      setFeedback({
        kind: 'info',
        text: `START (מבוגר): עדיין אינו נושם גם לאחר פתיחת נתיב אוויר ➔ סווג כ-שחור והמשך מיד לנפגע הבא!`,
      });
    }
  };

  const handleJumpStartRescueBreaths = () => {
    updateCasualty(activeCas.id, { checkedR: true, airwayOpened: true, rescueBreathsGiven: true });
    clinicalAudio.playTone(840, 110, 0.05, 'sine');
    if (activeCas.breathingAfterRescueBreaths) {
      setFeedback({
        kind: 'ok',
        text: `🎉 JumpSTART הציל חיים! לאחר 5 הנשמות הצלה, ${activeCas.name} חזר לנשום (${activeCas.rr}/דקה)! סווג מיד כ-אדום (דחוף)!`,
      });
    } else {
      setFeedback({
        kind: 'warn',
        text: 'למרות 5 הנשמות הצלה הילד אינו חוזר לנשום — לפי JumpSTART מסווג כשחור.',
      });
    }
  };

  const handleApplyCat = () => {
    if (activeState.catApplied) {
      updateCasualty(activeCas.id, { catApplied: false });
      return;
    }
    if (catsRemaining <= 0) {
      clinicalAudio.playCriticalAlarm('warn');
      setFeedback({
        kind: 'err',
        text: '⚠️ נגמרו חוסמי העורקים (CAT 0/2)! באר"ן מקצים CAT אך ורק לדימום עורקי פורץ בגפה!',
      });
      return;
    }
    updateCasualty(activeCas.id, { checkedP: true, catApplied: true });
    clinicalAudio.playTone(780, 90, 0.05, 'sine');
    setFeedback({
      kind: 'ok',
      text: `🛑 חוסם עורקים CAT הונח על ${activeCas.name} לעצירת הדימום הפורץ! (נותרו ${catsRemaining - 1} CAT במלאי)`,
    });
  };

  const handleApplyBandage = () => {
    if (activeState.pressureApplied) {
      updateCasualty(activeCas.id, { pressureApplied: false });
      return;
    }
    if (bandagesRemaining <= 0) {
      clinicalAudio.playCriticalAlarm('warn');
      setFeedback({ kind: 'err', text: '⚠️ נגמרו התחבושות האישיות במלאי (0/3)!' });
      return;
    }
    updateCasualty(activeCas.id, { checkedP: true, pressureApplied: true });
    clinicalAudio.playTone(700, 80, 0.04, 'sine');
    setFeedback({
      kind: 'ok',
      text: `🩹 תחבושת לחץ הונחה על ${activeCas.name} (נותרו ${bandagesRemaining - 1} תחבושות במלאי).`,
    });
  };

  const handleAssignTag = (tagId) => {
    updateCasualty(activeCas.id, { tag: tagId });
    clinicalAudio.playTone(tagId === 'red' ? 840 : 620, 65, 0.04, 'sine');
    setFeedback({
      kind: 'info',
      text: `🏷️ ${activeCas.name} תויג כ-${TAG_META[tagId].label}. המשך לנפגע הבא!`,
    });
  };

  // Triage counts summary
  const tagCounts = useMemo(() => {
    const counts = { green: 0, yellow: 0, red: 0, black: 0, untagged: 0 };
    scenario.casualties.forEach((c) => {
      const t = states[c.id]?.tag;
      if (t && counts[t] !== undefined) counts[t] += 1;
      else counts.untagged += 1;
    });
    return counts;
  }, [scenario.casualties, states]);

  // Comprehensive MCI Debrief & Scoring Engine
  const evaluation = useMemo(() => {
    let exactCount = 0;
    let overTriageCount = 0;
    let underTriageCount = 0;
    let untaggedCount = 0;
    let criticalUnderTriage = false;
    let interventionsRequired = 0;
    let interventionsDone = 0;

    const details = scenario.casualties.map((c) => {
      const st = states[c.id] || {};
      const chosen = st.tag || null;
      const status = classifyMismatch(chosen, c.expectedTag);
      if (status === 'exact') exactCount += 1;
      else if (status === 'over') overTriageCount += 1;
      else if (status === 'under') {
        underTriageCount += 1;
        if (c.expectedTag === 'red' || (c.isPediatric && chosen === 'black')) {
          criticalUnderTriage = true;
        }
      } else {
        untaggedCount += 1;
      }

      let interventionOk = true;
      let interventionNote = 'לא נדרשה פעולה מצילת חיים מיידית';
      if (c.requiresImmediateIntervention === 'cat') {
        interventionsRequired += 1;
        interventionOk = Boolean(st.catApplied);
        if (interventionOk) interventionsDone += 1;
        interventionNote = interventionOk ? '✓ CAT הונח לעצירת דימום עורקי' : '❌ לא הונח CAT על דימום עורקי פורץ!';
      } else if (c.requiresImmediateIntervention === 'rescue_breaths') {
        interventionsRequired += 1;
        interventionOk = Boolean(st.rescueBreathsGiven);
        if (interventionOk) interventionsDone += 1;
        interventionNote = interventionOk
          ? '✓ בוצעו 5 הנשמות הצלה (JumpSTART)'
          : '❌ פספסת 5 הנשמות הצלה לילד אפניאי עם דופק (JumpSTART)!';
      } else if (c.requiresImmediateIntervention === 'airway') {
        interventionsRequired += 1;
        interventionOk = Boolean(st.airwayOpened);
        if (interventionOk) interventionsDone += 1;
        interventionNote = interventionOk ? '✓ בוצעה פתיחת נתיב אוויר' : '❌ חובה לפתוח נתיב אוויר לפני סיווג אפניאי!';
      } else if (c.requiresImmediateIntervention === 'pressure') {
        interventionsRequired += 1;
        interventionOk = Boolean(st.pressureApplied || st.catApplied);
        if (interventionOk) interventionsDone += 1;
        interventionNote = interventionOk ? '✓ דימום ורידי נשלט בחבישת לחץ' : '⚠️ מומלץ להניח תחבושת לחץ על הדימום הוורידי';
      }

      return {
        casualty: c,
        chosen,
        expected: c.expectedTag,
        status,
        interventionOk,
        interventionNote,
      };
    });

    const triageAccuracyPct = Math.round((exactCount / scenario.casualties.length) * 100);
    const interventionRatio = interventionsRequired > 0 ? interventionsDone / interventionsRequired : 1;
    const walkBonus = walkCommandIssued ? 6 : 0;
    const rawScore =
      (exactCount / scenario.casualties.length) * 70 +
      interventionRatio * 24 +
      walkBonus -
      underTriageCount * 8 -
      overTriageCount * 3;
    const score = Math.max(0, Math.min(100, Math.round(rawScore)));
    const criticalFail = criticalUnderTriage || untaggedCount >= 3;
    const passed = !criticalFail && score >= 75;

    return {
      details,
      exactCount,
      overTriageCount,
      underTriageCount,
      untaggedCount,
      interventionsRequired,
      interventionsDone,
      triageAccuracyPct,
      score,
      criticalFail,
      passed,
      durationSec: Math.max(1, (scenario.timeLimitSec || 420) - timeLeftSec),
    };
  }, [scenario, states, walkCommandIssued, timeLeftSec]);

  const handleFinishTriage = () => {
    setDebriefOpen(true);
    setTimerPaused(true);
    if (!savedAttemptRef.current) {
      savedAttemptRef.current = true;
      const errors = [];
      if (evaluation.underTriageCount > 0 || evaluation.overTriageCount > 0) {
        errors.push('wrong_triage');
      }
      if (evaluation.interventionsDone < evaluation.interventionsRequired) {
        errors.push('missed_critical_step');
      }
      recordSessionAttempt({
        type: 'mci',
        scenarioId: `mci_${scenario.id}`,
        title: scenario.title,
        score: evaluation.score,
        criticalFail: evaluation.criticalFail,
        errors,
        durationSec: evaluation.durationSec,
        sabcdeChecks: {
          S: walkCommandIssued,
          A: evaluation.interventionsDone >= Math.max(1, evaluation.interventionsRequired - 1),
          C: evaluation.interventionsDone === evaluation.interventionsRequired,
          D: evaluation.underTriageCount === 0,
        },
      });
    }
  };

  return (
    <div style={{ maxWidth: 1740, margin: '0 auto', padding: '13px 16px 26px', display: 'flex', flexDirection: 'column', gap: 13 }}>
      {/* TOP COMMAND BAR: SCENARIO SWITCHER + 7-MIN TIMER + LIMITED EQUIPMENT + WALK COMMAND */}
      <div className="panel" style={{ padding: '11px 14px' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 7, fontWeight: 900, fontSize: '0.96rem', color: '#fca5a5' }}>
              <Siren size={20} style={{ color: '#ef4444' }} />
              <span>סימולטור מיון אר"ן (START / JumpSTART)</span>
            </div>

            <div className="segmented">
              {Object.values(MCI_CASUALTIES_SCENARIOS).map((sc) => (
                <button
                  key={sc.id}
                  type="button"
                  className={scenarioId === sc.id ? 'active' : ''}
                  onClick={() => resetIncident(sc.id)}
                >
                  {sc.id === 'highway_pileup' ? '🚗 אר"ן 1: תאונת שרשרת (8)' : '💥 אר"ן 2: פיצוץ בתחנה (8)'}
                </button>
              ))}
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            {/* 7-Minute Countdown Timer */}
            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                padding: '6px 11px',
                borderRadius: 9,
                background: timeLeftSec < 120 ? 'rgba(127, 29, 29, 0.65)' : 'rgba(15, 23, 42, 0.9)',
                border: `1px solid ${timeLeftSec < 120 ? '#ef4444' : 'rgba(56,189,248,0.4)'}`,
                fontFamily: 'Consolas, monospace',
                fontWeight: 900,
                fontSize: '0.95rem',
                color: timeLeftSec < 120 ? '#fecaca' : '#7dd3fc',
              }}
            >
              <Timer size={15} />
              <span>7 דק׳ ראשונות: {formatTimer(timeLeftSec)}</span>
            </div>

            {/* Limited Equipment Stock */}
            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 10,
                padding: '6px 11px',
                borderRadius: 9,
                background: 'rgba(15, 23, 42, 0.9)',
                border: '1px solid var(--border)',
                fontSize: '0.78rem',
                fontWeight: 700,
              }}
            >
              <span style={{ color: catsRemaining === 0 ? '#fca5a5' : '#fde047' }}>
                🛑 CAT: {catsRemaining}/{scenario.equipment.cat}
              </span>
              <span style={{ color: bandagesRemaining === 0 ? '#fca5a5' : '#6ee7b7' }}>
                🩹 תחבושות: {bandagesRemaining}/{scenario.equipment.bandages}
              </span>
            </div>

            <button
              type="button"
              className="mini-chip"
              onClick={() => setTimerPaused((p) => !p)}
            >
              {timerPaused ? <Play size={13} /> : <Pause size={13} />}
              {timerPaused ? 'המשך שעון' : 'השהה'}
            </button>

            <button type="button" className="mini-chip" onClick={() => resetIncident(scenarioId)}>
              <RotateCcw size={13} /> איפוס אר"ן
            </button>
          </div>
        </div>

        <div style={{ marginTop: 8, fontSize: '0.79rem', color: '#cbd5e1', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
          <span>{scenario.briefing}</span>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button
              type="button"
              onClick={handleWalkingCommand}
              style={{
                background: walkCommandIssued
                  ? 'rgba(16, 185, 129, 0.22)'
                  : 'linear-gradient(135deg, #059669, #047857)',
                border: '1px solid #34d399',
                color: '#fff',
                borderRadius: 8,
                padding: '6px 12px',
                fontSize: '0.77rem',
                fontWeight: 800,
                cursor: 'pointer',
                fontFamily: 'inherit',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
              }}
            >
              <Megaphone size={14} />
              <span>{walkCommandIssued ? 'הכרזת הליכה בוצעה ✓' : '📢 הכרז: "מי שיכול ללכת — אליי!"'}</span>
            </button>

            <button
              type="button"
              onClick={handleFinishTriage}
              style={{
                background: 'linear-gradient(135deg, #2563eb, #1d4ed8)',
                border: '1px solid #60a5fa',
                color: '#fff',
                borderRadius: 8,
                padding: '6px 13px',
                fontSize: '0.78rem',
                fontWeight: 800,
                cursor: 'pointer',
                fontFamily: 'inherit',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
              }}
            >
              <Award size={15} />
              <span>סיים מיון והצג תחקיר אר"ן ({8 - tagCounts.untagged}/8 מוינו)</span>
            </button>
          </div>
        </div>

        {/* Live Triage Distribution Strip */}
        <div style={{ display: 'flex', gap: 8, marginTop: 9, flexWrap: 'wrap', fontSize: '0.74rem', fontWeight: 700 }}>
          <span style={{ padding: '3px 9px', borderRadius: 99, background: TAG_META.red.bg, color: TAG_META.red.text, border: `1px solid ${TAG_META.red.border}` }}>
            🔴 אדום (דחוף): {tagCounts.red}
          </span>
          <span style={{ padding: '3px 9px', borderRadius: 99, background: TAG_META.yellow.bg, color: TAG_META.yellow.text, border: `1px solid ${TAG_META.yellow.border}` }}>
            🟡 צהוב (בינוני): {tagCounts.yellow}
          </span>
          <span style={{ padding: '3px 9px', borderRadius: 99, background: TAG_META.green.bg, color: TAG_META.green.text, border: `1px solid ${TAG_META.green.border}` }}>
            🟢 ירוק (קל): {tagCounts.green}
          </span>
          <span style={{ padding: '3px 9px', borderRadius: 99, background: TAG_META.black.bg, color: TAG_META.black.text, border: `1px solid ${TAG_META.black.border}` }}>
            ⚫ שחור (חלל): {tagCounts.black}
          </span>
          <span style={{ padding: '3px 9px', borderRadius: 99, background: 'rgba(15,23,42,0.85)', color: '#94a3b8', border: '1px solid var(--border)' }}>
            ⚪ טרם מוינו: {tagCounts.untagged}
          </span>
        </div>
      </div>

      {feedback && (
        <div
          style={{
            padding: '9px 14px',
            borderRadius: 10,
            fontSize: '0.82rem',
            fontWeight: 700,
            background:
              feedback.kind === 'err'
                ? 'rgba(127, 29, 29, 0.55)'
                : feedback.kind === 'warn'
                  ? 'rgba(120, 53, 15, 0.5)'
                  : feedback.kind === 'ok'
                    ? 'rgba(6, 78, 59, 0.45)'
                    : 'rgba(14, 165, 233, 0.16)',
            border: `1px solid ${
              feedback.kind === 'err'
                ? '#ef4444'
                : feedback.kind === 'warn'
                  ? '#f59e0b'
                  : feedback.kind === 'ok'
                    ? '#10b981'
                    : '#38bdf8'
            }`,
            color: '#f8fafc',
          }}
        >
          {feedback.text}
        </div>
      )}

      {/* MAIN WORKSPACE: LEFT/RIGHT TACTICAL GRID + RPM ASSESSMENT PANEL */}
      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(440px, 1.25fr) minmax(380px, 1fr)', gap: 14, alignItems: 'start' }}>
        {/* TACTICAL SCENE GRID — 8 CASUALTY CARDS */}
        <section className="panel">
          <div className="panel-header">
            <div className="panel-title">
              <Users size={16} className="text-sky" />
              <span>זירת האר"ן — בחר נפגע לביצוע מיון RPM מהיר (8 נפגעים)</span>
            </div>
            <span style={{ fontSize: '0.7rem', color: '#94a3b8' }}>👶 סמל תינוק = ילד &lt;8 (JumpSTART!)</span>
          </div>

          <div
            style={{
              padding: 12,
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill, minmax(235px, 1fr))',
              gap: 10,
            }}
          >
            {scenario.casualties.map((c, idx) => {
              const st = states[c.id] || {};
              const tag = st.tag ? TAG_META[st.tag] : null;
              const isSelected = c.id === activeCas.id;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setSelectedId(c.id)}
                  style={{
                    textAlign: 'right',
                    background: isSelected ? 'rgba(14, 165, 233, 0.16)' : 'rgba(22, 34, 58, 0.85)',
                    border: `2px solid ${isSelected ? '#38bdf8' : tag ? tag.border : 'var(--border)'}`,
                    borderRadius: 11,
                    padding: '10px 11px',
                    color: '#f1f5f9',
                    cursor: 'pointer',
                    fontFamily: 'inherit',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 6,
                    transition: 'all 0.15s',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                    <span style={{ fontWeight: 800, fontSize: '0.84rem', display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                      <span style={{ color: '#7dd3fc' }}>#{idx + 1}</span>
                      {c.name}
                      {c.isPediatric && (
                        <span
                          style={{
                            background: 'rgba(168,85,247,0.28)',
                            border: '1px solid #c084fc',
                            color: '#f3e8ff',
                            borderRadius: 6,
                            padding: '1px 5px',
                            fontSize: '0.64rem',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 2,
                          }}
                        >
                          <Baby size={11} /> JumpSTART
                        </span>
                      )}
                    </span>
                    <span
                      style={{
                        fontSize: '0.68rem',
                        fontWeight: 800,
                        padding: '2px 7px',
                        borderRadius: 99,
                        background: tag ? tag.bg : 'rgba(15,23,42,0.9)',
                        color: tag ? tag.text : '#94a3b8',
                        border: `1px solid ${tag ? tag.border : 'var(--border)'}`,
                      }}
                    >
                      {tag ? tag.short : 'לא מוין'}
                    </span>
                  </div>

                  <div style={{ fontSize: '0.7rem', color: '#94a3b8' }}>
                    📍 {c.zone} • גיל {c.age}
                  </div>

                  <div style={{ fontSize: '0.74rem', color: '#e2e8f0', lineHeight: 1.38 }}>
                    {c.visualSummary}
                  </div>

                  {/* Quick status pills */}
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, marginTop: 2 }}>
                    {st.checkedWalk && (
                      <span style={{ fontSize: '0.65rem', padding: '1px 6px', borderRadius: 5, background: c.canWalk ? 'rgba(16,185,129,0.22)' : 'rgba(245,158,11,0.18)', color: c.canWalk ? '#6ee7b7' : '#fde68a' }}>
                        {c.canWalk ? '🚶 מתהלך' : '🛏️ אינו הולך'}
                      </span>
                    )}
                    {st.airwayOpened && <span style={{ fontSize: '0.65rem', padding: '1px 6px', borderRadius: 5, background: 'rgba(56,189,248,0.2)', color: '#bae6fd' }}>Airway ✓</span>}
                    {st.rescueBreathsGiven && <span style={{ fontSize: '0.65rem', padding: '1px 6px', borderRadius: 5, background: 'rgba(168,85,247,0.25)', color: '#e9d5ff' }}>5 הנשמות ✓</span>}
                    {st.catApplied && <span style={{ fontSize: '0.65rem', padding: '1px 6px', borderRadius: 5, background: 'rgba(239,68,68,0.25)', color: '#fecaca' }}>🛑 CAT ✓</span>}
                    {st.pressureApplied && <span style={{ fontSize: '0.65rem', padding: '1px 6px', borderRadius: 5, background: 'rgba(16,185,129,0.22)', color: '#a7f3d0' }}>🩹 לחץ ✓</span>}
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* RIGHT INSPECTOR: ACTIVE CASUALTY RPM ASSESSMENT + INTERVENTIONS + TAGGER */}
        <aside className="panel">
          <div className="panel-header">
            <div className="panel-title">
              <ClipboardCheck size={16} className="text-emerald" />
              <span>בדיקת RPM: {activeCas.name} (גיל {activeCas.age})</span>
            </div>
            <span
              style={{
                fontSize: '0.7rem',
                fontWeight: 800,
                padding: '3px 8px',
                borderRadius: 99,
                background: activeCas.isPediatric ? 'rgba(168,85,247,0.25)' : 'rgba(56,189,248,0.18)',
                color: activeCas.isPediatric ? '#f3e8ff' : '#bae6fd',
                border: `1px solid ${activeCas.isPediatric ? '#c084fc' : '#38bdf8'}`,
              }}
            >
              {activeCas.isPediatric ? '👶 פרוטוקול JumpSTART (<8)' : '🧑 פרוטוקול START (מבוגר)'}
            </span>
          </div>

          <div style={{ padding: 12, display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div style={{ background: 'rgba(15,23,42,0.85)', border: '1px solid var(--border)', borderRadius: 9, padding: '9px 11px', fontSize: '0.79rem' }}>
              <div style={{ color: '#7dd3fc', fontWeight: 800, marginBottom: 3 }}>📍 מיקום: {activeCas.zone}</div>
              <div style={{ color: '#f1f5f9' }}>{activeCas.visualSummary}</div>
            </div>

            {/* STEP 1: WALKING */}
            <div className="sandbox-slider-card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <strong style={{ fontSize: '0.8rem', color: '#6ee7b7' }}>1. יכולת הליכה (Walking Wounded)</strong>
                <button
                  type="button"
                  className="mini-chip"
                  onClick={() => updateCasualty(activeCas.id, { checkedWalk: true })}
                >
                  {activeState.checkedWalk ? 'נבדק ✓' : 'בדוק הליכה'}
                </button>
              </div>
              {activeState.checkedWalk && (
                <div style={{ fontSize: '0.76rem', color: activeCas.canWalk ? '#a7f3d0' : '#fde68a' }}>
                  {activeCas.canWalk
                    ? '✓ מסוגל לקום וללכת עצמאית לנקודת הירוקים! (לפי START/JumpSTART ➔ ירוק!)'
                    : '✗ אינו מסוגל ללכת — המשך מיד לשלב R (נשימה)!'}
                </div>
              )}
            </div>

            {/* STEP 2: R — RESPIRATION & AIRWAY & JUMPSTART 5 RESCUE BREATHS */}
            <div className="sandbox-slider-card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <strong style={{ fontSize: '0.8rem', color: '#38bdf8', display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                  <Wind size={14} /> 2. R — נשימה (Respiration)
                </strong>
                <button
                  type="button"
                  className="mini-chip"
                  onClick={() => updateCasualty(activeCas.id, { checkedR: true })}
                >
                  {activeState.checkedR ? 'נבדק ✓' : 'בדוק נשימה ו-RR'}
                </button>
              </div>

              {activeState.checkedR && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: '0.76rem' }}>
                  {activeCas.breathingInitial ? (
                    <div style={{ color: (activeCas.isPediatric ? activeCas.rr < 15 || activeCas.rr > 45 : activeCas.rr > 30) ? '#fca5a5' : '#e2e8f0' }}>
                      <strong>נושם עצמאית! קצב נשימה (RR): {activeCas.rr} בדקה</strong>{' '}
                      {activeCas.isPediatric
                        ? activeCas.rr < 15 || activeCas.rr > 45
                          ? '— ⚠️ חורג מטווח JumpSTART (15–45)! ➔ אדום!'
                          : '— ✓ בטווח JumpSTART (15–45), המשך ל-P.'
                        : activeCas.rr > 30
                          ? '— ⚠️ מעל 30/דקה (START)! ➔ אדום!'
                          : '— ✓ מתחת ל-30/דקה, המשך ל-P.'}
                    </div>
                  ) : (
                    <>
                      <div style={{ color: '#fca5a5', fontWeight: 700 }}>
                        ⚠️ אינו נושם ספונטנית! פתח נתיב אוויר מיד:
                      </div>
                      <button
                        type="button"
                        className={`cat-btn ${activeState.airwayOpened ? 'time-btn stamped' : ''}`}
                        onClick={handleOpenAirway}
                      >
                        {activeState.airwayOpened ? 'נתיב אוויר נפתח ✓' : '🫁 פתח נתיב אוויר (Head-Tilt / Jaw-Thrust)'}
                      </button>

                      {activeState.airwayOpened && (
                        <div style={{ padding: '6px 8px', borderRadius: 7, background: 'rgba(7,13,27,0.85)', border: '1px solid var(--border)' }}>
                          {activeCas.breathingAfterAirway ? (
                            <span style={{ color: '#6ee7b7', fontWeight: 700 }}>
                              ✓ חזר לנשום עצמאית מיד ({activeCas.rr}/דקה)! ➔ סווג אדום (דחוף)!
                            </span>
                          ) : activeCas.isPediatric ? (
                            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                              <span style={{ color: '#fde68a' }}>
                                👶 JumpSTART: עדיין לא נושם. בדיקת דופק היקפי/מרכזי:{' '}
                                <strong>{activeCas.hasPulse ? 'יש דופק! ✓' : 'אין דופק ✗ (➔ שחור)'}</strong>
                              </span>
                              {activeCas.hasPulse && (
                                <button
                                  type="button"
                                  className="finish-btn"
                                  onClick={handleJumpStartRescueBreaths}
                                >
                                  {activeState.rescueBreathsGiven
                                    ? '✓ ניתנו 5 הנשמות הצלה (JumpSTART) — הילד חזר לנשום!'
                                    : '💨 בצע 5 הנשמות הצלה (JumpSTART Rescue Breaths)!'}
                                </button>
                              )}
                            </div>
                          ) : (
                            <span style={{ color: '#cbd5e1', fontWeight: 700 }}>
                              ✗ מבוגר עדיין אפניאי לאחר פתיחת נתיב אוויר ➔ סווג שחור (אקספקטנט)!
                            </span>
                          )}
                        </div>
                      )}
                    </>
                  )}
                </div>
              )}
            </div>

            {/* STEP 3: P — PERFUSION & HEMORRHAGE CONTROL */}
            <div className="sandbox-slider-card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <strong style={{ fontSize: '0.8rem', color: '#f472b6', display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                  <HeartPulse size={14} /> 3. P — זילוח ודימום (Perfusion)
                </strong>
                <button
                  type="button"
                  className="mini-chip"
                  onClick={() => updateCasualty(activeCas.id, { checkedP: true })}
                >
                  {activeState.checkedP ? 'נבדק ✓' : 'בדוק דופק / CRT / דימום'}
                </button>
              </div>

              {activeState.checkedP && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: '0.76rem' }}>
                  <div>
                    דופק רדיאלי:{' '}
                    <strong style={{ color: activeCas.perfusion.radialPulse ? '#6ee7b7' : '#fca5a5' }}>
                      {activeCas.perfusion.radialPulse ? 'נמוש ✓' : 'נעדר / חלש מאוד! ➔ אדום'}
                    </strong>{' '}
                    | מילוי קפילרי (CRT):{' '}
                    <strong style={{ color: activeCas.perfusion.crtSec > 2.0 ? '#fca5a5' : '#6ee7b7' }}>
                      {activeCas.perfusion.crtSec.toFixed(1)} שנ׳
                    </strong>
                  </div>

                  {activeCas.perfusion.severeBleed && (
                    <div style={{ color: '#fecaca', fontWeight: 700 }}>
                      🩸 זוהה דימום משמעותי: {activeCas.perfusion.bleedZone}
                    </div>
                  )}

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
                    <button
                      type="button"
                      className={`cat-btn ${activeState.catApplied ? 'time-btn stamped' : ''}`}
                      onClick={handleApplyCat}
                    >
                      <ShieldAlert size={13} style={{ verticalAlign: 'middle', marginLeft: 4 }} />
                      {activeState.catApplied ? 'CAT מונח ✓ (הסר)' : `הנח CAT (נותרו ${catsRemaining})`}
                    </button>
                    <button
                      type="button"
                      className={`cat-btn ${activeState.pressureApplied ? 'time-btn stamped' : ''}`}
                      onClick={handleApplyBandage}
                    >
                      <Bandage size={13} style={{ verticalAlign: 'middle', marginLeft: 4 }} />
                      {activeState.pressureApplied ? 'תחבושת מונחת ✓ (הסר)' : `לחץ/תחבושת (${bandagesRemaining})`}
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* STEP 4: M — MENTAL STATUS / AVPU */}
            <div className="sandbox-slider-card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <strong style={{ fontSize: '0.8rem', color: '#c084fc', display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                  <Brain size={14} /> 4. M — הכרה ומילוי פקודות (Mental / AVPU)
                </strong>
                <button
                  type="button"
                  className="mini-chip"
                  onClick={() => updateCasualty(activeCas.id, { checkedM: true })}
                >
                  {activeState.checkedM ? 'נבדק ✓' : 'בדוק הכרה / פקודה'}
                </button>
              </div>

              {activeState.checkedM && (
                <div style={{ fontSize: '0.76rem', color: activeCas.mental.obeysCommands ? '#d1fae5' : '#fca5a5' }}>
                  <strong>AVPU: {activeCas.mental.avpu}</strong> — {activeCas.mental.description}
                </div>
              )}
            </div>

            {/* STEP 5: ASSIGN TRIAGE TAG */}
            <div style={{ background: 'rgba(11, 18, 34, 0.92)', border: '1px solid rgba(56,189,248,0.3)', borderRadius: 10, padding: 10 }}>
              <div style={{ fontSize: '0.78rem', fontWeight: 800, color: '#bae6fd', marginBottom: 7 }}>
                🏷️ קבע תג מיון עבור {activeCas.name}:
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
                {['green', 'yellow', 'red', 'black'].map((tid) => {
                  const meta = TAG_META[tid];
                  const active = activeState.tag === tid;
                  return (
                    <button
                      key={tid}
                      type="button"
                      onClick={() => handleAssignTag(tid)}
                      style={{
                        background: active ? meta.solid : meta.bg,
                        border: `2px solid ${active ? '#fff' : meta.border}`,
                        color: active ? (tid === 'yellow' ? '#0f172a' : '#fff') : meta.text,
                        borderRadius: 9,
                        padding: '8px 9px',
                        cursor: 'pointer',
                        fontFamily: 'inherit',
                        textAlign: 'right',
                        fontWeight: 800,
                        fontSize: '0.78rem',
                      }}
                    >
                      <div>{meta.label} {active ? '✓' : ''}</div>
                      <div style={{ fontSize: '0.65rem', opacity: 0.9, fontWeight: 500 }}>{meta.desc}</div>
                    </button>
                  );
                })}
              </div>
            </div>

            <DeepDiveBox
              title="תזכורת מהירה: START מול JumpSTART (ילדים <8)"
              simpleText="במבוגר בודקים RPM (30-2-פקודה). בילד <8 בודקים טווח נשימה 15–45, ובילד אפניאי עם דופק נותנים 5 הנשמות הצלה לפני תיוג!"
              deepText="אלגוריתם START (Simple Triage And Rapid Treatment) נועד למיין כל נפגע בפחות מ-30–60 שניות. בילדים (JumpSTART) הדום הלב כמעט תמיד נשימתי-היפוקסי ולא לבבי — לכן ילד שאינו נושם אך עדיין יש לו דופק זוכה ל-5 הנשמות הצלה ('הנעת מנוע'): אם חזר לנשום הוא הופך משחור לאדום וניצל!"
              formula="START מבוגר: 30 (RR) • 2 (CRT/רדיאלי) • פקודה | JumpSTART ילד: 15–45 (RR) • דופק • 5 הנשמות • AVPU"
              clinicalPearl={'באר"ן תת-מיון (Under-Triage — סימון אדום כצהוב/ירוק/שחור) הוא קטלני! מיון-יתר (Over-Triage) מציף את חדר הטראומה ופוגע בדחופים האמיתיים.'}
            />
          </div>
        </aside>
      </div>

      {/* FULL MCI DEBRIEFING & OVER/UNDER-TRIAGE ANALYTICS */}
      {debriefOpen && (
        <section
          className="panel"
          style={{
            padding: 15,
            border: `2px solid ${evaluation.passed ? '#10b981' : '#ef4444'}`,
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 12 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
              <Award size={22} style={{ color: evaluation.passed ? '#34d399' : '#f87171' }} />
              <div>
                <div style={{ fontSize: '1.05rem', fontWeight: 900 }}>
                  תחקיר מיון אר"ן (START / JumpSTART) — {evaluation.passed ? 'מיון מקצועי ✓' : 'נדרש שיפור במיון'}
                </div>
                <div style={{ fontSize: '0.75rem', color: '#94a3b8' }}>
                  התוצאה נשמרה אוטומטית ב-LearningStore • זמן מיון: {formatTimer(evaluation.durationSec)}
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
              <div className="pv-chip"><span>🎯 דיוק מיון</span><strong style={{ color: '#7dd3fc' }}>{evaluation.exactCount}/8 ({evaluation.triageAccuracyPct}%)</strong></div>
              <div className="pv-chip"><span>⬆️ מיון-יתר (Over)</span><strong style={{ color: evaluation.overTriageCount > 0 ? '#fde68a' : '#6ee7b7' }}>{evaluation.overTriageCount}</strong></div>
              <div className="pv-chip"><span>⬇️ תת-מיון (Under!)</span><strong style={{ color: evaluation.underTriageCount > 0 ? '#fca5a5' : '#6ee7b7' }}>{evaluation.underTriageCount}</strong></div>
              <div className="pv-chip"><span>🩺 פעולות מצילות חיים</span><strong style={{ color: '#6ee7b7' }}>{evaluation.interventionsDone}/{evaluation.interventionsRequired}</strong></div>
              <div
                style={{
                  fontSize: '1.4rem',
                  fontWeight: 900,
                  padding: '6px 14px',
                  borderRadius: 10,
                  background: evaluation.passed ? 'rgba(16,185,129,0.22)' : 'rgba(239,68,68,0.22)',
                  color: evaluation.passed ? '#6ee7b7' : '#fca5a5',
                }}
              >
                {evaluation.score}/100
              </div>
            </div>
          </div>

          {evaluation.criticalFail && (
            <div style={{ marginBottom: 12, padding: '9px 12px', borderRadius: 9, background: 'rgba(127, 29, 29, 0.5)', border: '1px solid #ef4444', color: '#fecaca', fontSize: '0.8rem', fontWeight: 700 }}>
              <AlertTriangle size={15} style={{ verticalAlign: 'middle', marginLeft: 5 }} />
              אזהרת Critical Fail: בוצע תת-מיון מסכן חיים (Under-Triage של פצוע אדום או ילד JumpSTART שניתן להציל) או שנותרו נפגעים רבים ללא תיוג!
            </div>
          )}

          {/* Casualty-by-Casualty Explanation Table */}
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.78rem' }}>
              <thead>
                <tr style={{ background: 'rgba(15, 23, 42, 0.92)', borderBottom: '1px solid var(--border)', textAlign: 'right' }}>
                  <th style={{ padding: '8px 10px' }}>נפגע</th>
                  <th style={{ padding: '8px 10px' }}>תיוג שלך</th>
                  <th style={{ padding: '8px 10px' }}>תיוג נכון</th>
                  <th style={{ padding: '8px 10px' }}>סטטוס</th>
                  <th style={{ padding: '8px 10px' }}>פעולה מצילת חיים</th>
                  <th style={{ padding: '8px 10px' }}>מסלול החלטה START / JumpSTART</th>
                </tr>
              </thead>
              <tbody>
                {evaluation.details.map((row) => {
                  const chosenMeta = row.chosen ? TAG_META[row.chosen] : null;
                  const expMeta = TAG_META[row.expected];
                  return (
                    <tr key={row.casualty.id} style={{ borderBottom: '1px solid rgba(148,163,184,0.12)' }}>
                      <td style={{ padding: '8px 10px', fontWeight: 700 }}>
                        {row.casualty.name} ({row.casualty.age})
                        {row.casualty.isPediatric && <span style={{ color: '#d8b4fe', fontSize: '0.68rem', marginRight: 4 }}>[ילד]</span>}
                      </td>
                      <td style={{ padding: '8px 10px' }}>
                        <span style={{ padding: '2px 8px', borderRadius: 99, background: chosenMeta ? chosenMeta.bg : 'rgba(15,23,42,0.8)', color: chosenMeta ? chosenMeta.text : '#94a3b8', fontWeight: 700 }}>
                          {chosenMeta ? chosenMeta.short : 'לא תויג'}
                        </span>
                      </td>
                      <td style={{ padding: '8px 10px' }}>
                        <span style={{ padding: '2px 8px', borderRadius: 99, background: expMeta.bg, color: expMeta.text, fontWeight: 700 }}>
                          {expMeta.short}
                        </span>
                      </td>
                      <td style={{ padding: '8px 10px', fontWeight: 800 }}>
                        {row.status === 'exact' && <span style={{ color: '#6ee7b7' }}><CheckCircle2 size={13} style={{ verticalAlign: 'middle' }} /> מדויק</span>}
                        {row.status === 'over' && <span style={{ color: '#fde68a' }}>⬆️ Over-Triage</span>}
                        {row.status === 'under' && <span style={{ color: '#fca5a5' }}>⬇️ Under-Triage!</span>}
                        {row.status === 'untagged' && <span style={{ color: '#94a3b8' }}>ללא תג</span>}
                      </td>
                      <td style={{ padding: '8px 10px', color: row.interventionOk ? '#a7f3d0' : '#fca5a5' }}>
                        {row.interventionNote}
                      </td>
                      <td style={{ padding: '8px 10px', color: '#cbd5e1' }}>
                        {row.casualty.rationaleHe}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div style={{ marginTop: 12, display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
            <button type="button" className="mini-chip" onClick={() => setDebriefOpen(false)}>חזור לזירה</button>
            <button type="button" className="mini-chip active" onClick={() => resetIncident(scenarioId)}>תרגל אר"ן זה שוב</button>
          </div>
        </section>
      )}
    </div>
  );
}
