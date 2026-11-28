import React, { useEffect, useMemo, useState } from 'react';
import { PhoneCall, X, CheckCircle2, ShieldAlert, Radio, ClipboardList } from 'lucide-react';
import { BODY_REGIONS } from '../data/anatomyDatabase';
import { getAvpuDisplay } from '../engines/PhysiologyEngine';

function deriveMechanismKey(scenario) {
  if (scenario?.isBurn) return 'burn';
  if (scenario?.hasTbi) return 'fall_head';
  if (scenario?.isFracture) return 'crush_fracture';
  if (scenario?.hasImpaledObject) return 'impaled';
  if (scenario?.needsChestSeal) return 'penetrating_chest';
  if (scenario?.isInternalBleed) return 'blunt_mvc_abdomen';
  if (scenario?.bodyRegionId === 'neck') return 'penetrating_neck';
  return 'penetrating_limb';
}

function deriveInjuryKey(scenario, activeRegion) {
  if (scenario?.isBurn) return 'burn_tbsa';
  if (scenario?.hasTbi) return 'tbi_head';
  if (scenario?.isFracture) return 'femur_closed';
  if (scenario?.hasImpaledObject) return 'impaled_chest';
  if (scenario?.needsChestSeal) return 'sucking_chest';
  if (scenario?.isInternalBleed) return 'internal_abdomen';
  if (activeRegion?.id === 'neck') return 'neck_junctional';
  if (scenario?.hasArterial) return `arterial_${activeRegion?.id || 'limb'}`;
  return `venous_${activeRegion?.id || 'limb'}`;
}

function deriveSignsKey(physiology) {
  if (physiology?.cushingActive) return 'cushing_icp';
  if (physiology?.collapsed || physiology?.avpu === 'U' || (physiology?.shockClass || 0) >= 4) {
    return 'shock_class_4';
  }
  if ((physiology?.shockClass || 0) === 3 || (physiology?.sbp ?? 120) < 95) {
    return 'shock_decompensated';
  }
  if ((physiology?.spo2 ?? 99) < 92) {
    return 'hypoxia_resp';
  }
  if ((physiology?.shockClass || 0) >= 1 || (physiology?.hr ?? 76) >= 98) {
    return 'shock_compensated';
  }
  return 'stable_alert';
}

function deriveActualTreatments(interventions = {}) {
  const active = [];
  if (interventions.gauzeLayers > 0 || interventions.directPressureToggle || interventions.canvasPressing) {
    active.push('direct_pressure_gauze');
  }
  if (interventions.catPlaced) {
    active.push('cat_tourniquet');
  }
  if (interventions.chestSealOn) {
    active.push('chest_seal');
  }
  if (interventions.woundPackingOn) {
    active.push('wound_packing');
  }
  if (interventions.personalBandageOn) {
    active.push('personal_bandage');
  }
  if (interventions.thermalBlanketOn) {
    active.push('thermal_blanket');
  }
  if ((interventions.oxygenLpm || 0) > 0) {
    active.push('oxygen');
  }
  if (interventions.impaledStabilized) {
    active.push('impaled_stabilized');
  }
  if (interventions.burnCooled) {
    active.push('burn_cooled');
  }
  if (interventions.splintOn) {
    active.push('splint');
  }
  if (active.length === 0) {
    active.push('early_dispatch_only');
  }
  return active;
}

const MECHANISM_OPTIONS = [
  {
    key: 'penetrating_limb',
    label: 'חבלה חודרת בגפה (שבר זכוכית / מתכת בתאונה)',
  },
  {
    key: 'blunt_mvc_abdomen',
    label: 'חבלה קהה לבטן מהגה בתאונת דרכים (חשד לקרע איבר פנימי)',
  },
  {
    key: 'penetrating_chest',
    label: 'חדירת חלק מתכת לבית החזה — פצע חזה פתוח/יונק',
  },
  {
    key: 'penetrating_neck',
    label: 'רסיס זכוכית חדר לצידי הצוואר (אזור צומת)',
  },
  {
    key: 'impaled',
    label: 'חדירת מוט מתכת שנשאר נעוץ בבית החזה',
  },
  {
    key: 'burn',
    label: 'כוויה תרמית נרחבת משמן/נוזל רותח (~18% TBSA)',
  },
  {
    key: 'fall_head',
    label: 'נפילה מאופניים ללא קסדה עם חבלת ראש ישירה ברקה',
  },
  {
    key: 'crush_fracture',
    label: 'לכידת רגל ומעיכה מתחת לקורת בטון (חשד לתסמונת מעיכה)',
  },
];

const SIGNS_OPTIONS = [
  {
    key: 'stable_alert',
    label: 'ערני (A), מדדים יציבים יחסית בשלב מוקדם — נדרש פינוי ומעקב',
  },
  {
    key: 'shock_compensated',
    label: 'ערני/מבולבל קל (A/V), טכיקרדיה ועור קריר — הלם מפוצה (שלב I–II)',
  },
  {
    key: 'shock_decompensated',
    label: 'ירידת לחץ דם סיסטולי (<95) ושינוי הכרה (V/P) — הלם לא-מפוצה (שלב III)!',
  },
  {
    key: 'shock_class_4',
    label: 'מחוסר הכרה (U) / קריסה המודינמית קשה (הלם שלב IV) — נדרש נט"ן דחוף!',
  },
  {
    key: 'hypoxia_resp',
    label: 'מצוקה נשימתית וצניחת סטורציה (SpO₂ < 92%) + טכיפנאה',
  },
  {
    key: 'cushing_icp',
    label: 'משולש קושינג (ל"ד גבוה + ברדיקרדיה) / חשד לאניסוקוריה ועליית ICP!',
  },
];

const TREATMENT_OPTIONS = [
  { key: 'early_dispatch_only', label: 'הזנקה ראשונית מוקדמת (טרם הונח ציוד חבישה)' },
  { key: 'direct_pressure_gauze', label: 'גזה סטרילית ולחץ ישיר רציף' },
  { key: 'cat_tourniquet', label: 'הנחת חוסם עורקים CAT בגפה (+ רישום שעה)' },
  { key: 'chest_seal', label: 'חבישה אוטמת 3-צדדית (Chest Seal)' },
  { key: 'wound_packing', label: 'דחיסת פצע המוסטטית (Wound Packing)' },
  { key: 'personal_bandage', label: 'חבישה בתחבושת אישית' },
  { key: 'thermal_blanket', label: 'כיסוי בשמיכת מילוט (מניעת היפותרמיה)' },
  { key: 'oxygen', label: 'העשרת חמצן (O₂)' },
  { key: 'impaled_stabilized', label: 'קיבוע גוף זר נעוץ ללא שליפה' },
  { key: 'burn_cooled', label: 'קירור כוויה במים פושרים' },
  { key: 'splint', label: 'קיבוע שבר באמצעות סד (Splint)' },
];

/**
 * src/components/MdaReportModal.jsx
 * בונה דיווח אינטראקטיבי למוקד מד"א 101 בפורמט MIST / SBAR:
 * - M: Mechanism (מנגנון הפציעה)
 * - I: Injuries (מיקום ואופי הפציעה)
 * - S: Signs (מדדים חיים, הכרה ומצב הלם)
 * - T: Treatments (טיפולים שבוצעו בשטח)
 * במצב לימוד מסמן שדות מדויקים; במצב מבחן OSCE מדרג דיוק 0–100% ללא רמזים!
 */
export default function MdaReportModal({
  isOpen,
  scenario = {},
  activeRegion: activeRegionProp = null,
  gender = 'male',
  physiology = {},
  interventions = {},
  mode = 'learn',
  osceExamMode = false,
  onClose,
  onConfirm,
}) {
  const activeRegion =
    activeRegionProp || BODY_REGIONS[scenario?.bodyRegionId] || BODY_REGIONS.forearm;
  const showHints = !osceExamMode && mode === 'learn';

  const correctM = useMemo(() => deriveMechanismKey(scenario), [scenario]);
  const correctI = useMemo(() => deriveInjuryKey(scenario, activeRegion), [scenario, activeRegion]);

  // Snapshot signs & treatments when modal opens so choices stay stable while user builds report
  const [snapshotSignsKey, setSnapshotSignsKey] = useState('stable_alert');
  const [snapshotTreatments, setSnapshotTreatments] = useState(['early_dispatch_only']);

  const [selectedM, setSelectedM] = useState('');
  const [selectedI, setSelectedI] = useState('');
  const [selectedS, setSelectedS] = useState('');
  const [selectedT, setSelectedT] = useState([]);
  const [validationMsg, setValidationMsg] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setSnapshotSignsKey(deriveSignsKey(physiology));
    setSnapshotTreatments(deriveActualTreatments(interventions));
    setSelectedM('');
    setSelectedI('');
    setSelectedS('');
    setSelectedT([]);
    setValidationMsg('');
  }, [isOpen, scenario?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  // Escape-to-close accessibility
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

  const mechChoices = useMemo(() => {
    const correct = MECHANISM_OPTIONS.find((o) => o.key === correctM) || MECHANISM_OPTIONS[0];
    const distractors = MECHANISM_OPTIONS.filter((o) => o.key !== correct.key).slice(0, 3);
    // Deterministic ordering based on scenario id hash so correct answer isn't always first
    const all = [correct, ...distractors];
    const shift = (scenario?.id?.length || 1) % all.length;
    return [...all.slice(shift), ...all.slice(0, shift)];
  }, [correctM, scenario?.id]);

  const injuryChoices = useMemo(() => {
    const regionLabel = activeRegion?.shortHe || 'גפה';
    const dynamicPool = [
      {
        key: correctI,
        label: scenario?.isBurn
          ? `כוויה תרמית נרחבת (${activeRegion?.shortHe} וחזה — 18% TBSA)`
          : scenario?.hasTbi
          ? 'חשד לחבלת ראש קשה (TBI) ודימום תוך-גולגולתי'
          : scenario?.isFracture
          ? `שבר סגור ב${regionLabel} עם חשד לדימום פנימי`
          : scenario?.hasImpaledObject
          ? 'גוף זר נעוץ בבית החזה עם דימום נלווה'
          : scenario?.needsChestSeal
          ? 'פצע חזה חודר/יונק — סכנת חזה אוויר בלחץ'
          : scenario?.isInternalBleed
          ? 'חבלת בטן עמוקה — חשד לקרע טחול ודימום פנימי פעיל'
          : activeRegion?.id === 'neck'
          ? 'פציעת צוואר חודרת (אזור צומת — עורק תרדמה/ג׳וגולרי)'
          : scenario?.hasArterial
          ? `דימום עורקי פורץ ב${regionLabel} (${activeRegion?.arteryNameHe || 'עורק ראשי'})`
          : `דימום ורידי עמוק ורציף ב${regionLabel}`,
      },
      {
        key: 'dist_superficial',
        label: 'שפשוף שטחי בכף היד ללא דימום משמעותי',
      },
      {
        key: 'dist_chest_alt',
        label:
          correctI === 'sucking_chest'
            ? 'שבר פתוח בקרסול ימין ללא פגיעת חזה'
            : 'פצע חזה חודר יונק בצד שמאל',
      },
      {
        key: 'dist_abdomen_alt',
        label:
          correctI === 'internal_abdomen'
            ? 'דימום עורקי פורץ בזרוע העליונה'
            : 'דימום פנימי סמוי בחלל הבטן בלבד',
      },
    ];
    const shift = ((scenario?.id?.charCodeAt(0) || 2) + 1) % dynamicPool.length;
    return [...dynamicPool.slice(shift), ...dynamicPool.slice(0, shift)];
  }, [correctI, scenario, activeRegion]);

  const signsChoices = useMemo(() => {
    const correct = SIGNS_OPTIONS.find((o) => o.key === snapshotSignsKey) || SIGNS_OPTIONS[0];
    const distractors = SIGNS_OPTIONS.filter((o) => o.key !== correct.key).slice(0, 3);
    const all = [correct, ...distractors];
    const shift = ((scenario?.id?.length || 2) + 2) % all.length;
    return [...all.slice(shift), ...all.slice(0, shift)];
  }, [snapshotSignsKey, scenario?.id]);

  if (!isOpen) return null;

  const toggleTreatment = (key) => {
    setSelectedT((prev) => {
      if (key === 'early_dispatch_only') {
        return prev.includes(key) ? [] : ['early_dispatch_only'];
      }
      const withoutEarly = prev.filter((k) => k !== 'early_dispatch_only');
      return withoutEarly.includes(key)
        ? withoutEarly.filter((k) => k !== key)
        : [...withoutEarly, key];
    });
  };

  const evaluateMist = () => {
    const mPts = selectedM === correctM ? 25 : 0;
    const iPts = selectedI === correctI ? 25 : 0;
    const sPts = selectedS === snapshotSignsKey ? 25 : 0;

    // Score T based on overlap (F1-like / Jaccard balance scaled to 25)
    let tPts = 0;
    if (selectedT.length > 0) {
      const actualSet = new Set(snapshotTreatments);
      const hits = selectedT.filter((k) => actualSet.has(k)).length;
      const falsePos = selectedT.filter((k) => !actualSet.has(k)).length;
      const recall = hits / Math.max(1, actualSet.size);
      const precision = hits / Math.max(1, selectedT.length);
      if (hits > 0) {
        const f1 = (2 * recall * precision) / (recall + precision);
        tPts = Math.round(Math.max(0, f1 * 25 - falsePos * 2));
      }
    }

    const mistScore = Math.max(0, Math.min(100, mPts + iPts + sPts + tPts));
    return { mistScore, breakdown: { mPts, iPts, sPts, tPts } };
  };

  const mLabel = mechChoices.find((c) => c.key === selectedM)?.label || '—';
  const iLabel = injuryChoices.find((c) => c.key === selectedI)?.label || '—';
  const sLabel = signsChoices.find((c) => c.key === selectedS)?.label || '—';
  const tLabels = selectedT
    .map((k) => TREATMENT_OPTIONS.find((o) => o.key === k)?.label)
    .filter(Boolean);

  const summaryText = [
    `דיווח MIST למוקד מד"א 101 (${gender === 'male' ? 'פצוע גבר' : 'פצועה אישה'}):`,
    `M (מנגנון): ${mLabel}`,
    `I (פציעה): ${iLabel}`,
    `S (מדדים): ${sLabel} | HR ${Math.round(physiology.hr ?? 76)}, BP ${Math.round(
      physiology.sbp ?? 120
    )}/${Math.round(physiology.dbp ?? 78)}, SpO₂ ${Math.round(physiology.spo2 ?? 99)}%, ${getAvpuDisplay(
      physiology.avpu || 'A'
    )}`,
    `T (טיפולים): ${tLabels.length > 0 ? tLabels.join(', ') : 'הזנקה ראשונית'}`,
  ].join(' | ');

  const handleSubmit = () => {
    if (!selectedM || !selectedI || !selectedS || selectedT.length === 0) {
      setValidationMsg('יש לבחור לפחות פריט אחד בכל 4 סעיפי הדיווח M-I-S-T לפני ההזנקה.');
      return;
    }
    const { mistScore, breakdown } = evaluateMist();
    onConfirm?.({
      mistScore,
      summaryText,
      breakdown,
      selections: { M: selectedM, I: selectedI, S: selectedS, T: selectedT },
    });
  };

  const choiceStyle = (selected, isHintMatch) => ({
    textAlign: 'right',
    padding: '8px 10px',
    borderRadius: 8,
    cursor: 'pointer',
    fontFamily: 'inherit',
    fontSize: '0.78rem',
    fontWeight: selected ? 700 : 500,
    color: selected ? '#fff' : '#cbd5e1',
    background: selected
      ? 'rgba(2, 132, 199, 0.32)'
      : isHintMatch
      ? 'rgba(16, 185, 129, 0.12)'
      : 'rgba(15, 23, 42, 0.85)',
    border: selected
      ? '1px solid #38bdf8'
      : isHintMatch
      ? '1px solid rgba(16, 185, 129, 0.5)'
      : '1px solid rgba(148, 163, 184, 0.2)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    width: '100%',
    transition: 'all 0.15s',
  });

  return (
    <div className="modal-backdrop open" onClick={onClose}>
      <div
        className="modal-box"
        role="dialog"
        aria-modal="true"
        aria-labelledby="mda-modal-title"
        style={{ maxWidth: 740 }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-head">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <PhoneCall size={18} color="#f87171" aria-hidden="true" />
            <strong id="mda-modal-title" style={{ color: '#fca5a5', fontSize: '0.98rem' }}>
              מוקד חירום מד&quot;א 101 — בונה דיווח MIST / SBAR
            </strong>
            {osceExamMode && (
              <span
                style={{
                  fontSize: '0.68rem',
                  fontWeight: 800,
                  padding: '2px 8px',
                  borderRadius: 99,
                  background: 'rgba(239, 68, 68, 0.24)',
                  border: '1px solid rgba(239, 68, 68, 0.55)',
                  color: '#fecaca',
                }}
              >
                מצב מבחן OSCE — ללא רמזים
              </span>
            )}
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="סגור חלון דיווח 101">
            <X size={15} aria-hidden="true" /> סגור
          </button>
        </div>

        <div className="modal-content">
          <div
            style={{
              background: 'rgba(220, 38, 38, 0.1)',
              border: '1px solid rgba(239, 68, 68, 0.35)',
              borderRadius: 10,
              padding: '9px 12px',
              fontSize: '0.8rem',
              color: '#fecaca',
              display: 'flex',
              alignItems: 'center',
              gap: 9,
            }}
          >
            <Radio size={17} aria-hidden="true" style={{ flexShrink: 0 }} />
            <div>
              <strong>מוקדנית מד&quot;א 101:</strong> &quot;מד&quot;א שלום! הרכב דיווח קצר ומדויק לפי סכמת{' '}
              <strong>M-I-S-T</strong> כדי שנזניק נט&quot;ן ונודיע לחדר הטראומה.&quot;
            </div>
          </div>

          {/* M — Mechanism */}
          <div>
            <div style={{ fontSize: '0.8rem', fontWeight: 800, color: '#7dd3fc', marginBottom: 6 }}>
              1. M — Mechanism (מנגנון הפציעה)
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
              {mechChoices.map((opt) => {
                const isHint = showHints && opt.key === correctM;
                const isSel = selectedM === opt.key;
                return (
                  <button
                    key={opt.key}
                    type="button"
                    aria-pressed={isSel}
                    style={choiceStyle(isSel, isHint)}
                    onClick={() => {
                      setSelectedM(opt.key);
                      setValidationMsg('');
                    }}
                  >
                    <span>{opt.label}</span>
                    {isHint && (
                      <span style={{ fontSize: '0.66rem', color: '#6ee7b7', flexShrink: 0 }}>
                        תואם ✓
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* I — Injuries */}
          <div>
            <div style={{ fontSize: '0.8rem', fontWeight: 800, color: '#7dd3fc', marginBottom: 6 }}>
              2. I — Injuries (מיקום ואופי הפציעה המרכזית)
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
              {injuryChoices.map((opt) => {
                const isHint = showHints && opt.key === correctI;
                const isSel = selectedI === opt.key;
                return (
                  <button
                    key={opt.key}
                    type="button"
                    aria-pressed={isSel}
                    style={choiceStyle(isSel, isHint)}
                    onClick={() => {
                      setSelectedI(opt.key);
                      setValidationMsg('');
                    }}
                  >
                    <span>{opt.label}</span>
                    {isHint && (
                      <span style={{ fontSize: '0.66rem', color: '#6ee7b7', flexShrink: 0 }}>
                        תואם ✓
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* S — Signs & Vitals */}
          <div>
            <div style={{ fontSize: '0.8rem', fontWeight: 800, color: '#7dd3fc', marginBottom: 6 }}>
              3. S — Signs (מדדים חיים, הכרה ומצב הלם כרגע)
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
              {signsChoices.map((opt) => {
                const isHint = showHints && opt.key === snapshotSignsKey;
                const isSel = selectedS === opt.key;
                return (
                  <button
                    key={opt.key}
                    type="button"
                    aria-pressed={isSel}
                    style={choiceStyle(isSel, isHint)}
                    onClick={() => {
                      setSelectedS(opt.key);
                      setValidationMsg('');
                    }}
                  >
                    <span>{opt.label}</span>
                    {isHint && (
                      <span style={{ fontSize: '0.66rem', color: '#6ee7b7', flexShrink: 0 }}>
                        תואם ✓
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* T — Treatments Applied */}
          <div>
            <div style={{ fontSize: '0.8rem', fontWeight: 800, color: '#7dd3fc', marginBottom: 6 }}>
              4. T — Treatments (טיפולים שניתנו בשטח — בחר את כל הרלוונטיים)
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              {TREATMENT_OPTIONS.map((opt) => {
                const isSel = selectedT.includes(opt.key);
                const isHint = showHints && snapshotTreatments.includes(opt.key);
                return (
                  <button
                    key={opt.key}
                    type="button"
                    aria-pressed={isSel}
                    onClick={() => {
                      toggleTreatment(opt.key);
                      setValidationMsg('');
                    }}
                    style={{
                      padding: '6px 10px',
                      borderRadius: 99,
                      cursor: 'pointer',
                      fontFamily: 'inherit',
                      fontSize: '0.75rem',
                      fontWeight: isSel ? 700 : 600,
                      color: isSel ? '#fff' : '#cbd5e1',
                      background: isSel
                        ? 'rgba(16, 185, 129, 0.28)'
                        : isHint
                        ? 'rgba(56, 189, 248, 0.14)'
                        : 'rgba(15, 23, 42, 0.85)',
                      border: isSel
                        ? '1px solid #10b981'
                        : isHint
                        ? '1px solid rgba(56, 189, 248, 0.55)'
                        : '1px solid rgba(148, 163, 184, 0.22)',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 5,
                    }}
                  >
                    {isSel && <CheckCircle2 size={12} aria-hidden="true" />}
                    <span>{opt.label}</span>
                    {isHint && !isSel && (
                      <span style={{ fontSize: '0.64rem', color: '#7dd3fc' }}>• בוצע</span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Live Assembled Dispatch Preview */}
          <div className="mda-summary-box">
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 6,
                color: '#7dd3fc',
                fontWeight: 800,
                fontSize: '0.77rem',
              }}
            >
              <ClipboardList size={14} aria-hidden="true" />
              <span>תצוגה מקדימה של הדיווח למוקד 101:</span>
            </div>
            <div style={{ fontSize: '0.76rem', color: '#e2e8f0', lineHeight: 1.5 }}>{summaryText}</div>
          </div>

          {validationMsg && (
            <div
              role="alert"
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 7,
                padding: '8px 11px',
                borderRadius: 8,
                background: 'rgba(245, 158, 11, 0.15)',
                border: '1px solid rgba(245, 158, 11, 0.5)',
                color: '#fde68a',
                fontSize: '0.78rem',
                fontWeight: 700,
              }}
            >
              <ShieldAlert size={15} aria-hidden="true" />
              <span>{validationMsg}</span>
            </div>
          )}

          <div className="modal-actions">
            <button type="button" className="icon-btn" onClick={onClose}>
              ביטול
            </button>
            <button
              type="button"
              className="primary-btn"
              style={{ background: 'linear-gradient(135deg,#dc2626,#991b1b)' }}
              onClick={handleSubmit}
            >
              <PhoneCall size={14} aria-hidden="true" />
              <span>שדר דיווח MIST והזנק אמבולנס 101</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
