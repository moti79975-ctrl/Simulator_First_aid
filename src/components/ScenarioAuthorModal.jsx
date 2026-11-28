import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  X,
  Save,
  Code2,
  Sliders,
  Upload,
  Download,
  CheckCircle2,
  AlertTriangle,
  Sparkles,
} from 'lucide-react';
import { BODY_REGIONS } from '../data/anatomyDatabase';
import { CURRICULUM_TRACKS, saveCustomScenario } from '../engines/LearningStore';

function createEmptyScenario() {
  const id = `custom_${Date.now().toString(36)}`;
  return {
    id,
    bodyRegionId: 'forearm',
    group: 'תרחישי מדריך מותאמים',
    curriculumLevel: 2,
    title: 'תרחיש מותאם — דימום באמה',
    shortTitle: 'תרחיש מותאם חדש',
    mechanism: 'פציעה חדה מתאונת עבודה שגרמה לחתך עמוק בגפה.',
    bleedSummary: 'דימום פעיל הדורש הערכת SABCDE, עצירת דימום ופינוי מד"א 101.',
    hasArterial: true,
    hasVenous: false,
    isInternalBleed: false,
    baseArterialRate: 16,
    baseVenousRate: 0,
    internalBleedRate: 0,
    respiratoryCompromise: 0,
    needsTourniquet: true,
    forbidsTourniquet: false,
    needsChestSeal: false,
    needsWoundPacking: false,
    hasImpaledObject: false,
    isBurn: false,
    hasTbi: false,
    isFracture: false,
    pressureCanControl: false,
    patientModifiers: {
      anticoagulantFactor: 1.0,
      betaBlockerMaxHr: null,
      pregnant: false,
      hasTbi: false,
    },
    initialQuote: '"נחתכתי עמוק — תעזור לי, הדם לא מפסיק לצאת!"',
    sampleAnswers: {
      S: '"כאב חד במקום הפציעה וסחרחורת קלה."',
      A: '"אין אלרגיות ידועות."',
      M: '"ללא תרופות קבועות."',
      P: '"בריא בדרך כלל."',
      L: '"אכלתי לפני כשעתיים."',
      E: '"תאונת עבודה עם כלי חיתוך לפני דקות ספורות."',
    },
  };
}

function normalizeScenarioObject(raw) {
  const base = createEmptyScenario();
  const merged = {
    ...base,
    ...raw,
    patientModifiers: {
      ...base.patientModifiers,
      ...(raw?.patientModifiers || {}),
    },
    sampleAnswers: {
      ...base.sampleAnswers,
      ...(raw?.sampleAnswers || {}),
    },
  };
  const art = Math.max(0, Number(merged.baseArterialRate) || 0);
  const ven = Math.max(0, Number(merged.baseVenousRate) || 0);
  const intr = Math.max(0, Number(merged.internalBleedRate) || 0);
  merged.baseArterialRate = art;
  merged.baseVenousRate = ven;
  merged.internalBleedRate = intr;
  merged.hasArterial = art > 0;
  merged.hasVenous = ven > 0;
  merged.isInternalBleed = intr > 0 || Boolean(merged.isInternalBleed);
  merged.respiratoryCompromise = Math.max(0, Math.min(1, Number(merged.respiratoryCompromise) || 0));
  merged.curriculumLevel = Math.max(1, Math.min(4, Math.round(Number(merged.curriculumLevel) || 2)));
  merged.patientModifiers.hasTbi = Boolean(merged.hasTbi || merged.patientModifiers.hasTbi);
  merged.shortTitle = merged.shortTitle?.trim() || merged.title?.trim() || merged.id;
  return merged;
}

export function validateScenarioSchema(obj) {
  const errors = [];
  const warnings = [];
  if (!obj || typeof obj !== 'object') {
    return { valid: false, errors: ['אובייקט JSON לא תקין.'], warnings };
  }
  if (!obj.id || typeof obj.id !== 'string' || !/^[a-zA-Z0-9_-]{3,48}$/.test(obj.id.trim())) {
    errors.push('מזהה (id) חייב לכלול 3–48 תווים באנגלית, ספרות, "_" או "-".');
  }
  if (!obj.title || typeof obj.title !== 'string' || obj.title.trim().length < 3) {
    errors.push('יש להזין כותרת תרחיש (לפחות 3 תווים).');
  }
  if (!obj.bodyRegionId || !BODY_REGIONS[obj.bodyRegionId]) {
    errors.push(`אזור גוף לא תקין (${obj.bodyRegionId}). ערכים מותרים: ${Object.keys(BODY_REGIONS).join(', ')}.`);
  }
  const lvl = Number(obj.curriculumLevel);
  if (!Number.isFinite(lvl) || lvl < 1 || lvl > 4) {
    errors.push('רמת הכשרה (curriculumLevel) חייבת להיות בין 1 ל-4.');
  }
  const art = Number(obj.baseArterialRate ?? 0);
  const ven = Number(obj.baseVenousRate ?? 0);
  const intr = Number(obj.internalBleedRate ?? 0);
  const resp = Number(obj.respiratoryCompromise ?? 0);
  if (art < 0 || art > 40 || ven < 0 || ven > 40 || intr < 0 || intr > 25) {
    errors.push('קצבי דימום חייבים להיות בתחום תקין (0–40 mL/s חיצוני, 0–25 mL/s פנימי).');
  }
  if (resp < 0 || resp > 1) {
    errors.push('פגיעה נשימתית (respiratoryCompromise) חייבת להיות בין 0 ל-1.');
  }
  if (obj.needsTourniquet && obj.forbidsTourniquet) {
    errors.push('סתירה קלינית: לא ניתן לסמן גם "דורש CAT" וגם "אוסר CAT" בו-זמנית!');
  }
  const region = BODY_REGIONS[obj.bodyRegionId];
  if (region && !region.canUseCat && obj.needsTourniquet) {
    errors.push(`סתירה אנטומית: אזור "${region.shortHe}" אינו מאפשר הנחת CAT!`);
  }
  const af = Number(obj.patientModifiers?.anticoagulantFactor ?? 1);
  if (af < 0.3 || af > 1.2) {
    errors.push('מקדם מדללי דם (anticoagulantFactor) חייב להיות בין 0.3 ל-1.2.');
  }
  const bb = obj.patientModifiers?.betaBlockerMaxHr;
  if (bb !== null && bb !== undefined && bb !== '' && (Number(bb) < 50 || Number(bb) > 130)) {
    errors.push('תקרת דופק בחוסמי בטא (betaBlockerMaxHr) חייבת להיות בין 50 ל-130 BPM.');
  }
  if (art === 0 && ven === 0 && intr === 0 && !obj.isBurn && !obj.hasTbi && !obj.needsChestSeal) {
    warnings.push('אין דימום פעיל, כוויה, חזה חודר או TBI — התרחיש יהיה יציב לחלוטין.');
  }
  return { valid: errors.length === 0, errors, warnings };
}

/**
 * src/components/ScenarioAuthorModal.jsx
 * עורך תרחישים דקלרטיבי למדריכים (טופס חזותי + עורך JSON מסונכרן בזמן אמת + אימות סכימה + ייבוא/ייצוא)
 */
export default function ScenarioAuthorModal({
  isOpen,
  initialScenario = null,
  onClose,
  onSaved,
}) {
  const [activeSubTab, setActiveSubTab] = useState('visual'); // 'visual' | 'json'
  const [draft, setDraft] = useState(() =>
    initialScenario ? normalizeScenarioObject(initialScenario) : createEmptyScenario()
  );
  const [jsonText, setJsonText] = useState('');
  const [jsonParseError, setJsonParseError] = useState('');
  const [statusBanner, setStatusBanner] = useState('');
  const fileInputRef = useRef(null);

  useEffect(() => {
    if (!isOpen) return;
    const init = initialScenario ? normalizeScenarioObject(initialScenario) : createEmptyScenario();
    setDraft(init);
    setJsonText(JSON.stringify(init, null, 2));
    setJsonParseError('');
    setStatusBanner('');
    setActiveSubTab('visual');
  }, [isOpen, initialScenario]);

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

  const validation = useMemo(() => validateScenarioSchema(draft), [draft]);

  if (!isOpen) return null;

  const updateDraft = (updater) => {
    setDraft((prev) => {
      const next = normalizeScenarioObject(typeof updater === 'function' ? updater(prev) : updater);
      setJsonText(JSON.stringify(next, null, 2));
      setJsonParseError('');
      return next;
    });
  };

  const handleJsonChange = (raw) => {
    setJsonText(raw);
    try {
      const parsed = JSON.parse(raw);
      setDraft(normalizeScenarioObject(parsed));
      setJsonParseError('');
    } catch (err) {
      setJsonParseError(`שגיאת תחביר JSON: ${err.message}`);
    }
  };

  const handleRegionChange = (regionId) => {
    const reg = BODY_REGIONS[regionId];
    updateDraft((prev) => ({
      ...prev,
      bodyRegionId: regionId,
      forbidsTourniquet: reg ? !reg.canUseCat : prev.forbidsTourniquet,
      needsTourniquet: reg && !reg.canUseCat ? false : prev.needsTourniquet,
    }));
  };

  const applyPreset = (presetKey) => {
    if (presetKey === 'pregnant_femoral') {
      updateDraft((prev) => ({
        ...prev,
        title: 'תרחיש מדריך: אישה הרה (28 שב׳) + דימום בירך',
        shortTitle: 'היריון + דימום ירך',
        bodyRegionId: 'thigh',
        curriculumLevel: 3,
        baseArterialRate: 22,
        baseVenousRate: 0,
        internalBleedRate: 0,
        respiratoryCompromise: 0.15,
        needsTourniquet: true,
        forbidsTourniquet: false,
        needsChestSeal: false,
        needsWoundPacking: false,
        hasImpaledObject: false,
        isBurn: false,
        hasTbi: false,
        patientModifiers: {
          anticoagulantFactor: 1.0,
          betaBlockerMaxHr: null,
          pregnant: true,
          hasTbi: false,
        },
        initialQuote: '"אני בחודש שביעי! הירך מדממת בחוזקה ונהיה לי חושך כשאני שוכבת על הגב..."',
        sampleAnswers: {
          ...prev.sampleAnswers,
          P: '"היריון תקין בשבוע 28 (⚠️ זכור לחץ רחם על IVC — הסטת רחם שמאלה!)."',
        },
      }));
      setStatusBanner('נטענה תבנית: אישה הרה + דימום עורקי בירך.');
    } else if (presetKey === 'neck_anticoag') {
      updateDraft((prev) => ({
        ...prev,
        title: 'תרחיש מדריך: פציעת צוואר + אליקוויס (דחיסת פצע)',
        shortTitle: 'צוואר + מדללי דם',
        bodyRegionId: 'neck',
        curriculumLevel: 3,
        baseArterialRate: 13,
        baseVenousRate: 6,
        internalBleedRate: 0,
        respiratoryCompromise: 0.3,
        needsTourniquet: false,
        forbidsTourniquet: true,
        needsChestSeal: false,
        needsWoundPacking: true,
        hasImpaledObject: false,
        isBurn: false,
        hasTbi: false,
        patientModifiers: {
          anticoagulantFactor: 0.55,
          betaBlockerMaxHr: 84,
          pregnant: false,
          hasTbi: false,
        },
        initialQuote: '"רסיס פגע לי בצוואר! אני לוקח אליקוויס וחוסמי בטא ללב..."',
        sampleAnswers: {
          ...prev.sampleAnswers,
          M: '"אליקוויס + ביסופרולול (חוסם בטא) — שים לב לממסך דופק ועיכוב קרישה!"',
        },
      }));
      setStatusBanner('נטענה תבנית: צוואר + אליקוויס + חוסם בטא.');
    }
  };

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(draft, null, 2)], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${draft.id || 'custom-scenario'}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportFile = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result || ''));
        const norm = normalizeScenarioObject(parsed);
        setDraft(norm);
        setJsonText(JSON.stringify(norm, null, 2));
        setJsonParseError('');
        setStatusBanner(`קובץ "${file.name}" יובא בהצלחה!`);
      } catch (err) {
        setJsonParseError(`ייבוא נכשל — קובץ JSON לא תקין: ${err.message}`);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleSave = () => {
    if (jsonParseError || !validation.valid) return;
    const finalObj = normalizeScenarioObject(draft);
    saveCustomScenario(finalObj);
    onSaved?.(finalObj);
    onClose?.();
  };

  const inputStyle = {
    width: '100%',
    background: 'rgba(15, 23, 42, 0.92)',
    color: '#f1f5f9',
    border: '1px solid rgba(148, 163, 184, 0.28)',
    borderRadius: 8,
    padding: '7px 10px',
    fontSize: '0.8rem',
    fontFamily: 'inherit',
  };

  const labelStyle = {
    display: 'block',
    fontSize: '0.73rem',
    fontWeight: 700,
    color: '#94a3b8',
    marginBottom: 4,
  };

  const flagItems = [
    { key: 'needsTourniquet', label: 'דורש חוסם עורקים CAT' },
    { key: 'forbidsTourniquet', label: 'אוסר CAT (אזור צומת/גוו)' },
    { key: 'needsChestSeal', label: 'דורש Chest Seal (פצע חזה יונק)' },
    { key: 'needsWoundPacking', label: 'דורש דחיסת פצע (Wound Packing)' },
    { key: 'hasImpaledObject', label: 'כולל גוף זר נעוץ' },
    { key: 'isBurn', label: 'כוויה תרמית' },
    { key: 'hasTbi', label: 'חבלת ראש (TBI / עליית ICP)' },
    { key: 'isFracture', label: 'שבר הדורש סד קיבוע (Splint)' },
  ];

  return (
    <div className="modal-backdrop open" onClick={onClose}>
      <div
        className="modal-box"
        role="dialog"
        aria-modal="true"
        aria-labelledby="scenario-author-title"
        style={{ maxWidth: 880 }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-head">
          <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
            <Sliders size={18} className="text-sky" aria-hidden="true" />
            <strong id="scenario-author-title" style={{ fontSize: '1rem' }}>
              {initialScenario ? 'עריכת תרחיש מדריך מותאם' : 'סטודיו יצירת תרחיש טראומה חדש (JSON)'}
            </strong>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <input
              ref={fileInputRef}
              type="file"
              accept=".json,application/json"
              style={{ display: 'none' }}
              onChange={handleImportFile}
            />
            <button
              type="button"
              className="icon-btn"
              onClick={() => fileInputRef.current?.click()}
            >
              <Upload size={13} aria-hidden="true" /> ייבוא JSON
            </button>
            <button type="button" className="icon-btn" onClick={handleExportJson}>
              <Download size={13} aria-hidden="true" /> ייצוא JSON
            </button>
            <button type="button" className="icon-btn" onClick={onClose} aria-label="סגור עורך תרחישים">
              <X size={15} aria-hidden="true" /> סגור
            </button>
          </div>
        </div>

        <div className="modal-content">
          {/* Sub-tab Switcher + Quick Templates */}
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: 8,
              flexWrap: 'wrap',
            }}
          >
            <div className="segmented">
              <button
                type="button"
                className={activeSubTab === 'visual' ? 'active' : ''}
                onClick={() => setActiveSubTab('visual')}
              >
                <Sliders size={13} aria-hidden="true" /> עורך טופס חזותי
              </button>
              <button
                type="button"
                className={activeSubTab === 'json' ? 'active' : ''}
                onClick={() => setActiveSubTab('json')}
              >
                <Code2 size={13} aria-hidden="true" /> עורך JSON חי (סכימה)
              </button>
            </div>

            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              <button
                type="button"
                className="mini-chip"
                onClick={() => applyPreset('pregnant_femoral')}
              >
                <Sparkles size={11} aria-hidden="true" /> תבנית: היריון + ירך
              </button>
              <button
                type="button"
                className="mini-chip"
                onClick={() => applyPreset('neck_anticoag')}
              >
                <Sparkles size={11} aria-hidden="true" /> תבנית: צוואר + אליקוויס + β-Blocker
              </button>
            </div>
          </div>

          {statusBanner && (
            <div
              style={{
                padding: '6px 10px',
                borderRadius: 8,
                background: 'rgba(16, 185, 129, 0.14)',
                border: '1px solid rgba(16, 185, 129, 0.4)',
                color: '#a7f3d0',
                fontSize: '0.76rem',
                fontWeight: 700,
              }}
            >
              ✓ {statusBanner}
            </div>
          )}

          {/* Validation Summary */}
          {(jsonParseError || !validation.valid || validation.warnings.length > 0) && (
            <div
              role="alert"
              style={{
                padding: '8px 11px',
                borderRadius: 8,
                background:
                  jsonParseError || !validation.valid
                    ? 'rgba(239, 68, 68, 0.14)'
                    : 'rgba(245, 158, 11, 0.14)',
                border:
                  jsonParseError || !validation.valid
                    ? '1px solid rgba(239, 68, 68, 0.45)'
                    : '1px solid rgba(245, 158, 11, 0.45)',
                color: jsonParseError || !validation.valid ? '#fecaca' : '#fde68a',
                fontSize: '0.76rem',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 800, marginBottom: 3 }}>
                <AlertTriangle size={14} aria-hidden="true" />
                <span>
                  {jsonParseError || !validation.valid
                    ? 'שגיאות אימות סכימה (יש לתקן לפני שמירה):'
                    : 'הערת בדיקה:'}
                </span>
              </div>
              <ul style={{ paddingRight: 18 }}>
                {jsonParseError && <li>{jsonParseError}</li>}
                {validation.errors.map((e, i) => (
                  <li key={i}>{e}</li>
                ))}
                {validation.warnings.map((w, i) => (
                  <li key={`w_${i}`}>{w}</li>
                ))}
              </ul>
            </div>
          )}

          {activeSubTab === 'visual' ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 13 }}>
              {/* Core Identity */}
              <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr 1fr', gap: 10 }}>
                <div>
                  <label htmlFor="sc-title" style={labelStyle}>
                    כותרת התרחיש (תוצג לתלמידים)
                  </label>
                  <input
                    id="sc-title"
                    type="text"
                    style={inputStyle}
                    value={draft.title}
                    onChange={(e) =>
                      updateDraft((p) => ({
                        ...p,
                        title: e.target.value,
                        shortTitle: e.target.value.slice(0, 34),
                      }))
                    }
                  />
                </div>
                <div>
                  <label htmlFor="sc-region" style={labelStyle}>
                    אזור גוף (BODY_REGIONS)
                  </label>
                  <select
                    id="sc-region"
                    style={inputStyle}
                    value={draft.bodyRegionId}
                    onChange={(e) => handleRegionChange(e.target.value)}
                  >
                    {Object.values(BODY_REGIONS).map((reg) => (
                      <option key={reg.id} value={reg.id}>
                        {reg.nameHe}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="sc-level" style={labelStyle}>
                    רמת הכשרה (1–4)
                  </label>
                  <select
                    id="sc-level"
                    style={inputStyle}
                    value={draft.curriculumLevel}
                    onChange={(e) =>
                      updateDraft((p) => ({ ...p, curriculumLevel: Number(e.target.value) }))
                    }
                  >
                    {CURRICULUM_TRACKS.map((t) => (
                      <option key={t.id} value={t.level}>
                        רמה {t.level} — {t.shortHe}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Bleed Rates & Respiratory Compromise */}
              <div
                style={{
                  background: 'rgba(15, 23, 42, 0.7)',
                  border: '1px solid var(--border)',
                  borderRadius: 10,
                  padding: 11,
                }}
              >
                <div style={{ fontSize: '0.77rem', fontWeight: 800, color: '#7dd3fc', marginBottom: 8 }}>
                  🩸 קצבי דימום ומצוקה נשימתית (פרמטרים למנוע הפיזיולוגי)
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 10 }}>
                  <div>
                    <label htmlFor="sc-art" style={labelStyle}>
                      דימום עורקי: {draft.baseArterialRate} mL/s
                    </label>
                    <input
                      id="sc-art"
                      type="range"
                      min="0"
                      max="32"
                      step="0.5"
                      style={{ width: '100%', accentColor: '#ef4444' }}
                      value={draft.baseArterialRate}
                      onChange={(e) =>
                        updateDraft((p) => ({ ...p, baseArterialRate: Number(e.target.value) }))
                      }
                    />
                  </div>
                  <div>
                    <label htmlFor="sc-ven" style={labelStyle}>
                      דימום ורידי: {draft.baseVenousRate} mL/s
                    </label>
                    <input
                      id="sc-ven"
                      type="range"
                      min="0"
                      max="22"
                      step="0.5"
                      style={{ width: '100%', accentColor: '#6366f1' }}
                      value={draft.baseVenousRate}
                      onChange={(e) =>
                        updateDraft((p) => ({ ...p, baseVenousRate: Number(e.target.value) }))
                      }
                    />
                  </div>
                  <div>
                    <label htmlFor="sc-int" style={labelStyle}>
                      דימום פנימי: {draft.internalBleedRate} mL/s
                    </label>
                    <input
                      id="sc-int"
                      type="range"
                      min="0"
                      max="14"
                      step="0.5"
                      style={{ width: '100%', accentColor: '#f59e0b' }}
                      value={draft.internalBleedRate}
                      onChange={(e) =>
                        updateDraft((p) => ({ ...p, internalBleedRate: Number(e.target.value) }))
                      }
                    />
                  </div>
                  <div>
                    <label htmlFor="sc-resp" style={labelStyle}>
                      פגיעה נשימתית: {Math.round(draft.respiratoryCompromise * 100)}%
                    </label>
                    <input
                      id="sc-resp"
                      type="range"
                      min="0"
                      max="1"
                      step="0.05"
                      style={{ width: '100%', accentColor: '#38bdf8' }}
                      value={draft.respiratoryCompromise}
                      onChange={(e) =>
                        updateDraft((p) => ({ ...p, respiratoryCompromise: Number(e.target.value) }))
                      }
                    />
                  </div>
                </div>
              </div>

              {/* Clinical Requirement Flags */}
              <div
                style={{
                  background: 'rgba(15, 23, 42, 0.7)',
                  border: '1px solid var(--border)',
                  borderRadius: 10,
                  padding: 11,
                }}
              >
                <div style={{ fontSize: '0.77rem', fontWeight: 800, color: '#7dd3fc', marginBottom: 8 }}>
                  🩺 אינדיקציות והתוויות נגד קליניות (לדירוג OSCE)
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 7 }}>
                  {flagItems.map((f) => (
                    <label
                      key={f.key}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 6,
                        fontSize: '0.74rem',
                        color: draft[f.key] ? '#fff' : '#cbd5e1',
                        background: draft[f.key]
                          ? 'rgba(56, 189, 248, 0.16)'
                          : 'rgba(15, 23, 42, 0.85)',
                        border: draft[f.key]
                          ? '1px solid rgba(56, 189, 248, 0.5)'
                          : '1px solid rgba(148, 163, 184, 0.18)',
                        borderRadius: 7,
                        padding: '6px 8px',
                        cursor: 'pointer',
                      }}
                    >
                      <input
                        type="checkbox"
                        checked={Boolean(draft[f.key])}
                        onChange={(e) =>
                          updateDraft((p) => ({ ...p, [f.key]: e.target.checked }))
                        }
                      />
                      <span>{f.label}</span>
                    </label>
                  ))}
                </div>
              </div>

              {/* Patient Modifiers (Anticoagulant / Beta-Blocker / Pregnancy) */}
              <div
                style={{
                  background: 'rgba(15, 23, 42, 0.7)',
                  border: '1px solid var(--border)',
                  borderRadius: 10,
                  padding: 11,
                }}
              >
                <div style={{ fontSize: '0.77rem', fontWeight: 800, color: '#c4b5fd', marginBottom: 8 }}>
                  💊 מאפייני מטופל ומלכודות SAMPLE (Patient Modifiers)
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 10, alignItems: 'center' }}>
                  <div>
                    <label htmlFor="sc-anticoag" style={labelStyle}>
                      מדללי דם (מקדם קרישה): {draft.patientModifiers.anticoagulantFactor}
                    </label>
                    <select
                      id="sc-anticoag"
                      style={inputStyle}
                      value={String(draft.patientModifiers.anticoagulantFactor)}
                      onChange={(e) =>
                        updateDraft((p) => ({
                          ...p,
                          patientModifiers: {
                            ...p.patientModifiers,
                            anticoagulantFactor: Number(e.target.value),
                          },
                        }))
                      }
                    >
                      <option value="1">1.0 — קרישה רגילה (ללא מדללים)</option>
                      <option value="0.72">0.72 — אספירין יומי (עיכוב טסיות)</option>
                      <option value="0.55">0.55 — אליקוויס / קומדין (עיכוב קרישה חזק)</option>
                    </select>
                  </div>

                  <div>
                    <label htmlFor="sc-bb" style={labelStyle}>
                      חוסם בטא — תקרת דופק (BPM, ריק = ללא)
                    </label>
                    <input
                      id="sc-bb"
                      type="number"
                      min="55"
                      max="120"
                      placeholder="לדוגמה: 85 (ממסך טכיקרדיה)"
                      style={inputStyle}
                      value={draft.patientModifiers.betaBlockerMaxHr ?? ''}
                      onChange={(e) =>
                        updateDraft((p) => ({
                          ...p,
                          patientModifiers: {
                            ...p.patientModifiers,
                            betaBlockerMaxHr: e.target.value === '' ? null : Number(e.target.value),
                          },
                        }))
                      }
                    />
                  </div>

                  <label
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 7,
                      padding: '8px 10px',
                      borderRadius: 8,
                      background: draft.patientModifiers.pregnant
                        ? 'rgba(244, 114, 182, 0.16)'
                        : 'rgba(15, 23, 42, 0.85)',
                      border: draft.patientModifiers.pregnant
                        ? '1px solid rgba(244, 114, 182, 0.55)'
                        : '1px solid rgba(148, 163, 184, 0.22)',
                      fontSize: '0.78rem',
                      color: '#f8fafc',
                      cursor: 'pointer',
                      marginTop: 14,
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={Boolean(draft.patientModifiers.pregnant)}
                      onChange={(e) =>
                        updateDraft((p) => ({
                          ...p,
                          patientModifiers: { ...p.patientModifiers, pregnant: e.target.checked },
                        }))
                      }
                    />
                    <span>🤰 היריון &gt;20 שב&apos; (לחץ IVC)</span>
                  </label>
                </div>
              </div>

              {/* Narrative & Quote */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                <div>
                  <label htmlFor="sc-quote" style={labelStyle}>
                    ציטוט פתיחה של הפצוע (Initial Quote)
                  </label>
                  <input
                    id="sc-quote"
                    type="text"
                    style={inputStyle}
                    value={draft.initialQuote}
                    onChange={(e) => updateDraft((p) => ({ ...p, initialQuote: e.target.value }))}
                  />
                </div>
                <div>
                  <label htmlFor="sc-mech" style={labelStyle}>
                    תיאור מנגנון הפציעה
                  </label>
                  <input
                    id="sc-mech"
                    type="text"
                    style={inputStyle}
                    value={draft.mechanism}
                    onChange={(e) => updateDraft((p) => ({ ...p, mechanism: e.target.value }))}
                  />
                </div>
              </div>

              {/* SAMPLE Answers */}
              <div
                style={{
                  background: 'rgba(15, 23, 42, 0.7)',
                  border: '1px solid var(--border)',
                  borderRadius: 10,
                  padding: 11,
                }}
              >
                <div style={{ fontSize: '0.77rem', fontWeight: 800, color: '#7dd3fc', marginBottom: 8 }}>
                  💬 תשובות תשאול SAMPLE של הפצוע
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                  {[
                    ['S', 'S — סימפטומים'],
                    ['A', 'A — אלרגיות'],
                    ['M', 'M — תרופות קבועות'],
                    ['P', 'P — היסטוריה רפואית'],
                    ['L', 'L — ארוחה אחרונה'],
                    ['E', 'E — אירוע מוביל'],
                  ].map(([key, label]) => (
                    <div key={key}>
                      <label htmlFor={`sc-sample-${key}`} style={labelStyle}>
                        {label}
                      </label>
                      <input
                        id={`sc-sample-${key}`}
                        type="text"
                        style={inputStyle}
                        value={draft.sampleAnswers?.[key] || ''}
                        onChange={(e) =>
                          updateDraft((p) => ({
                            ...p,
                            sampleAnswers: { ...(p.sampleAnswers || {}), [key]: e.target.value },
                          }))
                        }
                      />
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            /* Live Synchronized JSON Editor Tab */
            <div>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  marginBottom: 6,
                  fontSize: '0.76rem',
                }}
              >
                <span style={{ color: '#94a3b8' }}>
                  כל עריכה ב-JSON מסתנכרנת בזמן אמת עם הטופס החזותי ונבדקת מול סכימת הסימולטור:
                </span>
                {!jsonParseError && validation.valid && (
                  <span
                    style={{
                      color: '#6ee7b7',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 4,
                      fontWeight: 700,
                    }}
                  >
                    <CheckCircle2 size={13} aria-hidden="true" /> סכימה תקינה ✓
                  </span>
                )}
              </div>
              <textarea
                dir="ltr"
                aria-label="עורך JSON דקלרטיבי לתרחיש"
                value={jsonText}
                onChange={(e) => handleJsonChange(e.target.value)}
                rows={20}
                style={{
                  width: '100%',
                  background: '#050a14',
                  color: '#e2e8f0',
                  border:
                    jsonParseError || !validation.valid
                      ? '1px solid #ef4444'
                      : '1px solid rgba(56, 189, 248, 0.35)',
                  borderRadius: 10,
                  padding: 12,
                  fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
                  fontSize: '0.78rem',
                  lineHeight: 1.45,
                  resize: 'vertical',
                }}
              />
            </div>
          )}

          <div className="modal-actions" style={{ borderTop: '1px solid var(--border)', paddingTop: 12 }}>
            <button type="button" className="icon-btn" onClick={onClose}>
              ביטול
            </button>
            <button
              type="button"
              className="primary-btn"
              disabled={Boolean(jsonParseError) || !validation.valid}
              onClick={handleSave}
              style={{
                opacity: Boolean(jsonParseError) || !validation.valid ? 0.45 : 1,
                cursor: Boolean(jsonParseError) || !validation.valid ? 'not-allowed' : 'pointer',
              }}
            >
              <Save size={14} aria-hidden="true" />
              <span>שמור תרחיש בספריית המדריך</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
