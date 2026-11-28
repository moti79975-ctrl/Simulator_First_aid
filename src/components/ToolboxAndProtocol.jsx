import React from 'react';
import {
  ShieldCheck,
  Layers,
  Bandage,
  Lock,
  Triangle,
  Hand,
  ArrowUpCircle,
  PhoneCall,
  ClipboardCheck,
  Trash2,
  AlertCircle,
  Stethoscope,
  Shield,
  PackagePlus,
  ThermometerSun,
  Wind,
  Pin,
  Droplet,
  Bone,
  AlertOctagon,
} from 'lucide-react';
import { BODY_REGIONS, SABCDE_STEPS } from '../data/anatomyDatabase';
import { CAT_OCCLUSION_MMHG } from '../engines/PhysiologyEngine';
import { CURRICULUM_TRACKS } from '../engines/LearningStore';

function formatClock(sec) {
  const safe = Math.max(0, Number(sec) || 0);
  const m = Math.floor(safe / 60);
  const s = Math.floor(safe % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

/**
 * src/components/ToolboxAndProtocol.jsx
 * ארגז כלים קליני חכם (מותאם אזור פגיעה, תרחיש, מסלול הכשרה ומצב מבחן OSCE)
 * + מעקב אינטראקטיבי אחר פרוטוקול SABCDE עם בדיקת A/B אקטיבית
 */
export default function ToolboxAndProtocol({
  mode = 'learn',
  osceExamMode = false,
  curriculumTrackId = null,
  scenario = {},
  activeRegion: activeRegionProp = null,
  physiology = {},
  interventions = {},
  bystanders = {},
  mdaState = {},
  traumaSampleAsked = {},
  recommendedTool = null,
  onUseGloves,
  onAssessAB,
  onUseGauze,
  onRemoveGauzeAttempt,
  onUsePersonalBandage,
  onSelectCat,
  onAdjustWindlass,
  onStampCatTime,
  onToggleChestSeal,
  onToggleWoundPacking,
  onToggleThermalBlanket,
  onToggleOxygen,
  onStabilizeImpaled,
  onRemoveImpaledAttempt,
  onCoolBurn,
  onToggleSplint,
  onUseTriangle,
  onToggleDirectPressure,
  onToggleElevation,
  onOpenMdaModal,
  onOpenDebrief,
  onInspectProtocolStep,
}) {
  const activeRegion =
    activeRegionProp || BODY_REGIONS[scenario?.bodyRegionId] || BODY_REGIONS.forearm;
  const isLimb = activeRegion?.isLimb !== false;
  const canUseTriangle = activeRegion?.canUseTriangle === true;
  const isExam = Boolean(osceExamMode);
  const showHints = mode === 'learn' && !isExam;

  const activeTrack =
    CURRICULUM_TRACKS.find((t) => t.id === curriculumTrackId) || null;
  const trackLevel = activeTrack?.level || 3;

  const isDirectActive = Boolean(
    interventions.directPressureToggle || interventions.canvasPressing
  );
  const catPressure = CAT_OCCLUSION_MMHG[interventions.catWindlassTurns || 0] || 0;
  const oxygenActive = (interventions.oxygenLpm || 0) > 0;
  const sampleCount = Object.values(traumaSampleAsked || {}).filter(Boolean).length;

  const recClass = (key) => (showHints && recommendedTool === key ? 'recommended' : '');

  // Evaluate SABCDE completion statuses strictly from real learner actions (NO auto-pass at 8s!)
  const cComplete = (() => {
    if (scenario?.needsChestSeal) return Boolean(interventions.chestSealOn);
    if (scenario?.hasImpaledObject)
      return Boolean(interventions.impaledStabilized && (interventions.gauzeLayers || 0) > 0);
    if (scenario?.isBurn)
      return Boolean(interventions.burnCooled && (interventions.gauzeLayers || 0) > 0);
    if (scenario?.isInternalBleed)
      return Boolean(mdaState?.called && (interventions.thermalBlanketOn || interventions.splintOn));
    if (scenario?.needsWoundPacking)
      return Boolean(
        interventions.woundPackingOn &&
          (physiology.bleedingStopped || physiology.externalBleedingStopped)
      );
    return Boolean(
      (physiology.bleedingStopped || physiology.externalBleedingStopped) &&
        (!scenario?.needsTourniquet || Boolean(interventions.catTimeStamped))
    );
  })();

  const stepDone = {
    S: Boolean(interventions.glovesOn && (bystanders?.crowdController || mdaState?.called)),
    A: Boolean(interventions.abAssessed),
    B: Boolean(interventions.abAssessed) && (!scenario?.needsChestSeal || Boolean(interventions.chestSealOn)),
    C: cComplete,
    D: sampleCount >= 2 && !physiology.collapsed,
    E: Boolean(
      interventions.thermalBlanketOn ||
        (canUseTriangle && interventions.triangleOn) ||
        (scenario?.isFracture && interventions.splintOn)
    ),
  };

  // Region-aware labels for Triangular Bandage & Elevation (NEVER say "קיבוע האמה" on thigh/neck/chest/abdomen!)
  const triangleTitle = canUseTriangle
    ? 'משולש בד (מתלה גפה עליונה)'
    : isLimb
    ? 'משולש בד / רצועת קיבוע לרגל'
    : 'משולש בד (עיגון חבישה בלבד)';
  const triangleDesc = canUseTriangle
    ? `קיבוע ${activeRegion.shortHe} במתלה מוגבה ושמירת הקריש`
    : isLimb
    ? `עיגון חבישה ותמיכה ב${activeRegion.shortHe} — ללא מתלה כתף`
    : `קיבוע חבישה קל ב${activeRegion.shortHe} (לעולם לא לקשור סביב הצוואר!)`;

  const elevTitle = scenario?.hasTbi
    ? 'הגבהת ראש 30° (TBI)'
    : isLimb
    ? `הרמת גפה (${activeRegion.shortHe})`
    : 'מנח הלם / תנוחת נוחות';
  const elevDesc = scenario?.hasTbi
    ? 'שיפור ניקוז ורידי מהמוח והפחתת ICP (בשמירת C-Spine)'
    : isLimb
    ? 'הרמה מעל גובה הלב — תמיכה משלימה בדימום ורידי'
    : 'מנח הלם מבוקר / חצי-ישיבה בקוצר נשימה בחזה';
  const elevStatus = scenario?.hasTbi ? 'ראש מוגבה ↑' : isLimb ? 'מורמת ↑' : 'מנח מופעל ↑';

  // Show contextual specialized tools prominently when relevant, plus standard trauma kit
  const showChestSeal =
    Boolean(scenario?.needsChestSeal) ||
    activeRegion.id === 'chest' ||
    typeof onToggleChestSeal === 'function';
  const showWoundPacking =
    Boolean(scenario?.needsWoundPacking) ||
    !isLimb ||
    typeof onToggleWoundPacking === 'function';

  return (
    <aside className="panel toolkit-panel" aria-label="ארגז כלים ופרוטוקול SABCDE">
      <div className="panel-header">
        <div className="panel-title">
          <span>🧰 ארגז כלים</span>
          {isExam && (
            <span
              style={{
                fontSize: '0.64rem',
                fontWeight: 800,
                padding: '1px 6px',
                borderRadius: 99,
                background: 'rgba(239, 68, 68, 0.24)',
                border: '1px solid rgba(239, 68, 68, 0.55)',
                color: '#fecaca',
              }}
            >
              OSCE
            </span>
          )}
        </div>
        <span className={`panel-badge ${mdaState.called ? 'mda-active' : ''}`}>
          {mdaState.arrived
            ? '🚑 מד"א הגיע ✓'
            : mdaState.called
            ? `🚑 מד"א ${formatClock(mdaState.etaSec)}`
            : 'מד"א לא הוזעק'}
        </span>
      </div>

      <div className="toolkit-body">
        {/* SECTION 1: S / A / B Safety & Active Assessment */}
        <div>
          <div className="tool-section-label">
            <span>בטיחות והערכה ראשונית (S-A-B)</span>
            <span>{activeTrack ? activeTrack.shortHe : 'פרוטוקול מד"א'}</span>
          </div>

          <div className="tool-list">
            {/* Gloves */}
            <button
              type="button"
              aria-pressed={Boolean(interventions.glovesOn)}
              className={`tool-btn ${interventions.glovesOn ? 'active' : ''} ${recClass('gloves')}`}
              onClick={onUseGloves}
            >
              <div className="tool-icon text-sky">
                <ShieldCheck size={19} aria-hidden="true" />
              </div>
              <div className="tool-info">
                <div className="tool-name">
                  <span>כפפות חד-פעמיות (BSI)</span>
                  {interventions.glovesOn && <span className="tool-status">הולבש ✓</span>}
                </div>
                <div className="tool-desc">בטיחות המטפל (S) לפני כל מגע בדם</div>
              </div>
            </button>

            {/* Active A/B Assessment Button (Eliminates 8s auto-pass!) */}
            <button
              type="button"
              aria-pressed={Boolean(interventions.abAssessed)}
              className={`tool-btn ${interventions.abAssessed ? 'active' : ''} ${recClass('ab')}`}
              onClick={onAssessAB}
            >
              <div className="tool-icon" style={{ color: '#38bdf8' }}>
                <Stethoscope size={19} aria-hidden="true" />
              </div>
              <div className="tool-info">
                <div className="tool-name">
                  <span>בדיקת A/B (נתיב אוויר ונשימה)</span>
                  {interventions.abAssessed && <span className="tool-status">נבדק ✓</span>}
                </div>
                <div className="tool-desc">
                  הערכה אקטיבית: פתיחות נתיב אוויר, C-Spine, עליית חזה ו-RR
                </div>
              </div>
            </button>

            {/* Call MDA 101 */}
            <button
              type="button"
              aria-pressed={Boolean(mdaState.called)}
              className={`tool-btn ${mdaState.called ? 'active' : ''} ${recClass('mda')}`}
              onClick={onOpenMdaModal}
            >
              <div className="tool-icon" style={{ color: '#f87171' }}>
                <PhoneCall size={19} aria-hidden="true" />
              </div>
              <div className="tool-info">
                <div className="tool-name">
                  <span>קריאה למד&quot;א 101 (דיווח MIST)</span>
                  {mdaState.called && (
                    <span className="tool-status call">
                      {mdaState.arrived ? 'הגיע ✓' : formatClock(mdaState.etaSec)}
                    </span>
                  )}
                </div>
                <div className="tool-desc">הרכבת דיווח SBAR/MIST והזנקת אמבולנס 101</div>
              </div>
            </button>
          </div>
        </div>

        {/* SECTION 2: Contextual Scenario-Specific Specialized Interventions */}
        {(scenario?.hasImpaledObject || scenario?.isBurn || scenario?.isFracture) && (
          <div>
            <div className="tool-section-label">
              <span>טיפול ייעודי לפציעה</span>
              <span style={{ color: '#fcd34d' }}>קריטי לתרחיש</span>
            </div>

            <div className="tool-list">
              {scenario?.hasImpaledObject && (
                <div className="tool-compound">
                  <button
                    type="button"
                    aria-pressed={Boolean(interventions.impaledStabilized)}
                    className={`tool-btn ${interventions.impaledStabilized ? 'active' : ''} ${recClass('impaled')}`}
                    onClick={onStabilizeImpaled}
                  >
                    <div className="tool-icon" style={{ color: '#34d399' }}>
                      <Pin size={19} aria-hidden="true" />
                    </div>
                    <div className="tool-info">
                      <div className="tool-name">
                        <span>קיבוע גוף זר נעוץ</span>
                        {interventions.impaledStabilized && (
                          <span className="tool-status">מקובע ✓</span>
                        )}
                      </div>
                      <div className="tool-desc">
                        ריפוד וקיבוע הגוף הזר משני צדדיו בגזות מגולגלות ללא תזוזה
                      </div>
                    </div>
                  </button>

                  <button
                    type="button"
                    className="gauze-remove-subbtn"
                    onClick={onRemoveImpaledAttempt}
                    title="פעולה לבדיקת שיקול דעת קליני"
                  >
                    <AlertOctagon size={12} aria-hidden="true" />
                    <span>
                      {isExam
                        ? 'שליפת גוף זר מהפצע'
                        : 'שליפת גוף זר מהפצע (זהירות: בדיקת כלל בטיחות!)'}
                    </span>
                  </button>
                </div>
              )}

              {scenario?.isBurn && (
                <button
                  type="button"
                  aria-pressed={Boolean(interventions.burnCooled)}
                  className={`tool-btn ${interventions.burnCooled ? 'active' : ''} ${recClass('burn')}`}
                  onClick={onCoolBurn}
                >
                  <div className="tool-icon" style={{ color: '#38bdf8' }}>
                    <Droplet size={19} aria-hidden="true" />
                  </div>
                  <div className="tool-info">
                    <div className="tool-name">
                      <span>קירור כוויה במים פושרים</span>
                      {interventions.burnCooled && <span className="tool-status">מקורר ✓</span>}
                    </div>
                    <div className="tool-desc">
                      שטיפה במים פושרים זורמים (לא קרח!) + מניעת היפותרמיה
                    </div>
                  </div>
                </button>
              )}

              {scenario?.isFracture && (
                <button
                  type="button"
                  aria-pressed={Boolean(interventions.splintOn)}
                  className={`tool-btn ${interventions.splintOn ? 'active' : ''} ${recClass('splint')}`}
                  onClick={onToggleSplint}
                >
                  <div className="tool-icon" style={{ color: '#fbbf24' }}>
                    <Bone size={19} aria-hidden="true" />
                  </div>
                  <div className="tool-info">
                    <div className="tool-name">
                      <span>סד קיבוע לשבר (Splint)</span>
                      {interventions.splintOn && <span className="tool-status">מקובע ✓</span>}
                    </div>
                    <div className="tool-desc">
                      קיבוע המפרק מעל ומתחת לשבר להפחתת דימום פנימי וכאב
                    </div>
                  </div>
                </button>
              )}
            </div>
          </div>
        )}

        {/* SECTION 3: Hemorrhage & Wound Control (C) */}
        <div>
          <div className="tool-section-label">
            <span>עצירת דימום וטיפול בפצע (C)</span>
            <span>{activeRegion.shortHe}</span>
          </div>

          <div className="tool-list">
            {/* Sterile Gauze + Remove Gauze Trap */}
            <div className="tool-compound">
              <button
                type="button"
                aria-pressed={(interventions.gauzeLayers || 0) > 0}
                className={`tool-btn ${(interventions.gauzeLayers || 0) > 0 ? 'active' : ''} ${recClass('gauze')}`}
                onClick={onUseGauze}
              >
                <div className="tool-icon" style={{ color: '#f8fafc' }}>
                  <Layers size={19} aria-hidden="true" />
                </div>
                <div className="tool-info">
                  <div className="tool-name">
                    <span>גזה סטרילית</span>
                    {(interventions.gauzeLayers || 0) > 0 && (
                      <span
                        className={`tool-status ${(physiology.gauzeSaturation || 0) > 0.8 ? 'warn' : ''}`}
                      >
                        {(physiology.gauzeSaturation || 0) > 0.8
                          ? `ספוגה! (${interventions.gauzeLayers})`
                          : `${interventions.gauzeLayers} שכבות`}
                      </span>
                    )}
                  </div>
                  <div className="tool-desc">הנחה על הפצע והוספת שכבות נוספות בעת ספיגה</div>
                </div>
              </button>

              {(interventions.gauzeLayers || 0) > 0 && !interventions.personalBandageOn && (
                <button
                  type="button"
                  className="gauze-remove-subbtn"
                  onClick={onRemoveGauzeAttempt}
                  title="בדיקת החלטה קלינית לגבי גזה ספוגה"
                >
                  <Trash2 size={12} aria-hidden="true" />
                  <span>
                    {isExam ? 'הסר גזה קיימת' : 'הסר גזה קיימת (זהירות: הורס קריש!)'}
                  </span>
                </button>
              )}
            </div>

            {/* Direct Pressure */}
            <button
              type="button"
              aria-pressed={isDirectActive}
              className={`tool-btn ${isDirectActive ? 'active' : ''} ${recClass('pressure')}`}
              onClick={onToggleDirectPressure}
            >
              <div className="tool-icon" style={{ color: '#ef4444' }}>
                <Hand size={19} aria-hidden="true" />
              </div>
              <div className="tool-info">
                <div className="tool-name">
                  <span>הפעלת לחץ ישיר</span>
                  {isDirectActive && <span className="tool-status">לוחץ ✓</span>}
                </div>
                <div className="tool-desc">
                  {!isExam &&
                  isDirectActive &&
                  (physiology.clotProgress || 0) > 14 &&
                  (physiology.clotProgress || 0) < 85
                    ? '⚠️ קריש נבנה — אל תשחרר מוקדם מדי!'
                    : 'לחץ ישיר רציף על הגזה או החזקה ממושכת בתקריב'}
                </div>
                {(interventions.pressureStrength || 0) > 0.05 && (
                  <div className="pressure-bar-wrap visible">
                    <div
                      className="pressure-bar-fill"
                      style={{ width: `${Math.round(interventions.pressureStrength * 100)}%` }}
                    />
                  </div>
                )}
              </div>
            </button>

            {/* Personal Field Bandage */}
            <button
              type="button"
              aria-pressed={Boolean(interventions.personalBandageOn)}
              className={`tool-btn ${interventions.personalBandageOn ? 'active' : ''} ${recClass('bandage')}`}
              onClick={onUsePersonalBandage}
            >
              <div className="tool-icon" style={{ color: '#a3b18a' }}>
                <Bandage size={19} aria-hidden="true" />
              </div>
              <div className="tool-info">
                <div className="tool-name">
                  <span>תחבושת אישית</span>
                  {interventions.personalBandageOn && <span className="tool-status">נחבש ✓</span>}
                </div>
                <div className="tool-desc">חבישת לחץ קבועה וכיסוי סטרילי</div>
              </div>
            </button>

            {/* CAT Tourniquet */}
            <div className="tool-compound">
              <button
                type="button"
                aria-pressed={Boolean(interventions.catPlaced || interventions.catMode)}
                className={`tool-btn ${
                  interventions.catPlaced && interventions.catWindlassTurns === 3 ? 'active' : ''
                } ${interventions.catMode ? 'selected-mode' : ''} ${recClass('cat')}`}
                onClick={onSelectCat}
              >
                <div className="tool-icon" style={{ color: '#f59e0b' }}>
                  <Lock size={19} aria-hidden="true" />
                </div>
                <div className="tool-info">
                  <div className="tool-name">
                    <span>חוסם עורקים CAT</span>
                    {interventions.catPlaced && (
                      <span
                        className={`tool-status ${
                          interventions.catWindlassTurns < 3 || !interventions.catTimeStamped
                            ? 'warn'
                            : ''
                        }`}
                      >
                        {interventions.catWindlassTurns === 3
                          ? interventions.catTimeStamped
                            ? `${interventions.catTimeStamped} ✓`
                            : 'רשום שעה!'
                          : `הידוק ${interventions.catWindlassTurns}/3`}
                      </span>
                    )}
                  </div>
                  <div className="tool-desc">
                    {!isExam && (scenario?.forbidsTourniquet || !activeRegion.canUseCat)
                      ? `לגפיים בלבד (לא מניחים על ${activeRegion.shortHe}!)`
                      : 'לדימום פורץ בגפה — 5–7 ס"מ מעל הפצע (לא על מפרק)'}
                  </div>
                </div>
              </button>

              {interventions.catPlaced && (
                <div className="cat-inline-panel">
                  <div className="cat-inline-meta">
                    <span>
                      לחץ חסימה: <strong>~{catPressure} ממ&quot;כ</strong>
                    </span>
                    <span>
                      סיבוב מקל: <strong>{interventions.catWindlassTurns}/3</strong>
                    </span>
                  </div>
                  <div className="cat-inline-btns">
                    <button
                      type="button"
                      className="cat-btn"
                      disabled={interventions.catWindlassTurns >= 3}
                      onClick={() => onAdjustWindlass?.(1)}
                    >
                      ↻ הדק מקל
                    </button>
                    <button
                      type="button"
                      className="cat-btn"
                      disabled={interventions.catWindlassTurns <= 0}
                      onClick={() => onAdjustWindlass?.(-1)}
                    >
                      ↺ שחרר
                    </button>
                    <button
                      type="button"
                      aria-pressed={Boolean(interventions.catTimeStamped)}
                      className={`cat-btn time-btn ${interventions.catTimeStamped ? 'stamped' : ''}`}
                      onClick={onStampCatTime}
                    >
                      {interventions.catTimeStamped
                        ? `🕒 ${interventions.catTimeStamped}`
                        : '🕒 רשום שעה'}
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* 3-Sided / Vented Chest Seal */}
            {showChestSeal && (
              <button
                type="button"
                aria-pressed={Boolean(interventions.chestSealOn)}
                className={`tool-btn ${interventions.chestSealOn ? 'active' : ''} ${recClass('chestSeal')}`}
                onClick={onToggleChestSeal}
              >
                <div className="tool-icon" style={{ color: '#60a5fa' }}>
                  <Shield size={19} aria-hidden="true" />
                </div>
                <div className="tool-info">
                  <div className="tool-name">
                    <span>חבישה אוטמת 3-צדדית (Chest Seal)</span>
                    {interventions.chestSealOn && <span className="tool-status">אטום ✓</span>}
                  </div>
                  <div className="tool-desc">
                    אטימת פצע חזה יונק למניעת חזה אוויר בלחץ (שלב B+C)
                  </div>
                </div>
              </button>
            )}

            {/* Hemostatic Wound Packing */}
            {showWoundPacking && (
              <button
                type="button"
                aria-pressed={Boolean(interventions.woundPackingOn)}
                className={`tool-btn ${interventions.woundPackingOn ? 'active' : ''} ${recClass('woundPacking')}`}
                onClick={onToggleWoundPacking}
              >
                <div className="tool-icon" style={{ color: '#fb923c' }}>
                  <PackagePlus size={19} aria-hidden="true" />
                </div>
                <div className="tool-info">
                  <div className="tool-name">
                    <span>דחיסת פצע המוסטטית (Wound Packing)</span>
                    {interventions.woundPackingOn && <span className="tool-status">דחוס ✓</span>}
                  </div>
                  <div className="tool-desc">
                    דחיסת גזה עמוקה לצוואר / בית שחי / מפשעה (אזורי צומת)
                  </div>
                </div>
              </button>
            )}
          </div>
        </div>

        {/* SECTION 4: B / E Support — Oxygen, Hypothermia Prevention, Positioning & Immobilization */}
        <div>
          <div className="tool-section-label">
            <span>תמיכה, תרמורגולציה וקיבוע (B / E)</span>
            <span>מותאם אזור</span>
          </div>

          <div className="tool-list">
            {/* Thermal Blanket (Step E — Hypothermia / Lethal Triad prevention) */}
            <button
              type="button"
              aria-pressed={Boolean(interventions.thermalBlanketOn)}
              className={`tool-btn ${interventions.thermalBlanketOn ? 'active' : ''} ${recClass('thermalBlanket')}`}
              onClick={onToggleThermalBlanket}
            >
              <div className="tool-icon" style={{ color: '#facc15' }}>
                <ThermometerSun size={19} aria-hidden="true" />
              </div>
              <div className="tool-info">
                <div className="tool-name">
                  <span>שמיכת מילוט — מניעת היפותרמיה (שלב E)</span>
                  {interventions.thermalBlanketOn && <span className="tool-status">מכוסה ✓</span>}
                </div>
                <div className="tool-desc">
                  שמירת חום גוף לשבירת משולש המוות ושימור אנזימי הקרישה
                </div>
              </div>
            </button>

            {/* Supplemental Oxygen O2 15 L/min */}
            <button
              type="button"
              aria-pressed={oxygenActive}
              className={`tool-btn ${oxygenActive ? 'active' : ''} ${recClass('oxygen')}`}
              onClick={onToggleOxygen}
            >
              <div className="tool-icon" style={{ color: '#38bdf8' }}>
                <Wind size={19} aria-hidden="true" />
              </div>
              <div className="tool-info">
                <div className="tool-name">
                  <span>העשרת חמצן (O₂ 15 L/min)</span>
                  {oxygenActive ? (
                    <span className="tool-status">{interventions.oxygenLpm} L/m ✓</span>
                  ) : trackLevel < 3 ? (
                    <span className="tool-status warn">חובש+</span>
                  ) : null}
                </div>
                <div className="tool-desc">מסכת העשרה לשיפור SpO₂ בטראומת חזה, הלם או TBI</div>
              </div>
            </button>

            {/* Region-aware Elevation / Positioning */}
            <button
              type="button"
              aria-pressed={Boolean(interventions.elevated)}
              className={`tool-btn ${interventions.elevated ? 'active' : ''} ${recClass('elevate')}`}
              onClick={onToggleElevation}
            >
              <div className="tool-icon text-emerald">
                <ArrowUpCircle size={19} aria-hidden="true" />
              </div>
              <div className="tool-info">
                <div className="tool-name">
                  <span>{elevTitle}</span>
                  {interventions.elevated && <span className="tool-status">{elevStatus}</span>}
                </div>
                <div className="tool-desc">{elevDesc}</div>
              </div>
            </button>

            {/* Region-aware Triangular Bandage */}
            <button
              type="button"
              aria-pressed={Boolean(interventions.triangleOn)}
              className={`tool-btn ${interventions.triangleOn ? 'active' : ''} ${recClass('triangle')}`}
              onClick={onUseTriangle}
            >
              <div className="tool-icon" style={{ color: '#e2e8f0' }}>
                <Triangle size={19} aria-hidden="true" />
              </div>
              <div className="tool-info">
                <div className="tool-name">
                  <span>{triangleTitle}</span>
                  {interventions.triangleOn && <span className="tool-status">מקובע ✓</span>}
                </div>
                <div className="tool-desc">{triangleDesc}</div>
              </div>
            </button>
          </div>
        </div>

        {/* SABCDE Compact Tracker */}
        <div className="sabcde-mini-box">
          <div className="tool-section-label" style={{ marginBottom: 6 }}>
            <span>פרוטוקול SABCDE (לחץ להסבר)</span>
            <AlertCircle size={12} aria-hidden="true" />
          </div>
          <div className="sabcde-grid">
            {SABCDE_STEPS.map((st) => (
              <button
                key={st.key}
                type="button"
                aria-pressed={Boolean(stepDone[st.key])}
                className={`sabcde-mini-pill ${stepDone[st.key] ? 'done' : ''}`}
                onClick={() => onInspectProtocolStep?.(st)}
              >
                <span className="sabcde-letter">{st.key}</span>
                <span>{st.title}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Finish & Debrief CTA */}
        <button type="button" className="finish-btn" onClick={onOpenDebrief}>
          <ClipboardCheck size={16} aria-hidden="true" />
          <span>סיים טיפול וקבל תחקיר PEARLS / OSCE</span>
        </button>
      </div>
    </aside>
  );
}
