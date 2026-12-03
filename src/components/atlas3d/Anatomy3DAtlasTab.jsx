import React, { useState, useMemo, useCallback, useRef, useEffect } from 'react';
import {
  Eye,
  EyeOff,
  Layers,
  Camera,
  RotateCw,
  Scan,
  Search,
  X,
  HeartPulse,
  Wind,
  BookOpen,
  BookMarked,
  AlertTriangle,
  Stethoscope,
  Sparkles,
  Crosshair,
  User,
  Sliders,
  Link2,
  Scissors,
  Ghost,
  Target,
  Focus,
  RotateCcw,
  Microscope,
  Trophy,
  Zap,
  CheckCircle2,
  XCircle,
  ShieldAlert,
  Compass,
  Scale,
  Play,
  Pause,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import {
  ATLAS_SYSTEMS,
  ATLAS_STRUCTURES,
  ATLAS_STRUCTURES_MAP,
  CAMERA_PRESETS,
  AXIAL_SLICE_LEVELS,
} from '../../data/atlas3DDatabase';
import {
  ORGAN_SYSTEMS,
  ORGAN_SYSTEMS_MAP,
  CANONICAL_STRUCTURES,
  CANONICAL_STRUCTURES_MAP,
  PATHOLOGY_OVERLAYS,
  getPinQuizBank,
} from '../../data/canonicalAnatomyRegistry';
import {
  getLearningState,
  subscribeLearningState,
  setReadingDepth as storeSetReadingDepth,
  setShowClinicalLens as storeSetShowClinicalLens,
  recordSystemQuizAnswer,
  recordSessionAttempt,
} from '../../engines/LearningStore';
import { GUIDED_3D_JOURNEYS } from '../../content/guidedJourneysAndCompare';
import { getImmediateArticleSummary } from '../../content/deepContentResolver';
import Atlas3DViewport from './Atlas3DViewport';
import AxialSliceViewer from './AxialSliceViewer';
import MicroAnatomyCutawayModal from './MicroAnatomyCutawayModal';
import DeepDiveBox from '../DeepDiveBox';
import DeepArticleDrawer from '../DeepArticleDrawer';
import AnatomyCompareModal from '../AnatomyCompareModal';

const READING_DEPTH_OPTIONS = [
  { id: 'basic', label: 'בסיסי' },
  { id: 'student', label: 'סטודנט' },
  { id: 'academic', label: 'אקדמי' },
];

const PURE_ACTIVITY_PRESETS = [
  { id: 'rest', label: 'מנוחה (72/14)', hr: 72, rr: 14 },
  { id: 'walk', label: 'הליכה (98/18)', hr: 98, rr: 18 },
  { id: 'run', label: 'מאמץ (142/28)', hr: 142, rr: 28 },
];

const TRAUMA_BLEED_RE =
  /CAT|חוסם עורקים|מד"א|מד״א|101|מע"ר|מע״ר|SABCDE|SAMPLE|AED|דפיברילטור|החייאה|CPR|אפיפן|נלוקסון|אר"ן|טראומה|פצוע|חבלה|דקירה|תאונה|דימום פורץ|הלם|שוק|Chest Seal|עזרה ראשונה|גוף זר נעוץ/i;

function resolvePureStructureSummary(struct, readingDepth) {
  if (!struct) {
    return {
      summary: 'בחר מבנה בגוף ה-3D או בחתך ה-CT לצפייה בהסבר אנטומי ופיזיולוגי מלא.',
      deepText: '',
      formula: '',
      keyFacts: [],
    };
  }

  let resolved = null;
  if (typeof getImmediateArticleSummary === 'function') {
    try {
      resolved = getImmediateArticleSummary(struct.id, readingDepth);
    } catch {
      resolved = null;
    }
  }

  const rawSimple =
    struct.simpleSummary ||
    struct.summarySimple ||
    struct.simpleText ||
    struct.summary ||
    '';
  const rawAnatomy = struct.deepAnatomy || struct.anatomyDeep || '';
  const rawPhysiology = struct.physiology || struct.physiologyDeep || '';
  const rawFormula = struct.formulaOrMetric || struct.formula || '';

  if (typeof resolved === 'string' && resolved.trim()) {
    return {
      summary: resolved.trim(),
      deepText: [rawAnatomy, rawPhysiology].filter(Boolean).join('\n\n'),
      formula: rawFormula,
      keyFacts: [],
    };
  }

  if (resolved && typeof resolved === 'object') {
    const summary =
      resolved.summary ||
      resolved.lead ||
      resolved.overview ||
      resolved.simpleSummary ||
      resolved.text ||
      rawSimple;
    const anatomyPart =
      resolved.anatomy ||
      resolved.deepAnatomy ||
      resolved.morphology ||
      resolved.structure ||
      rawAnatomy;
    const physPart =
      resolved.physiology ||
      resolved.physiologyDeep ||
      resolved.function ||
      rawPhysiology;
    const formula = resolved.formula || resolved.formulaOrMetric || rawFormula;
    const keyFacts = Array.isArray(resolved.keyMetrics)
      ? resolved.keyMetrics
      : Array.isArray(resolved.keyFacts)
      ? resolved.keyFacts
      : [];
    return {
      summary,
      deepText: [anatomyPart, physPart].filter(Boolean).join('\n\n'),
      formula,
      keyFacts,
    };
  }

  return {
    summary: rawSimple,
    deepText: [rawAnatomy, rawPhysiology].filter(Boolean).join('\n\n'),
    formula: rawFormula,
    keyFacts: [],
  };
}

const FALLBACK_SYSTEMS = [
  { id: 'skin', nameHe: 'עור ומעטפת', color: '#e6b89c', explodeOffsetX: -1.25 },
  { id: 'muscular', nameHe: 'מערכת השרירים', color: '#dc6b6b', explodeOffsetX: -0.75 },
  { id: 'skeletal', nameHe: 'מערכת השלד', color: '#e2dcc8', explodeOffsetX: -0.25 },
  { id: 'organs', nameHe: 'איברים פנימיים', color: '#f97316', explodeOffsetX: 0.25 },
  { id: 'vascular', nameHe: 'כלי דם (עורקים/ורידים)', color: '#ef4444', explodeOffsetX: 0.75 },
  { id: 'nervous', nameHe: 'מערכת העצבים', color: '#facc15', explodeOffsetX: 1.25 },
];

const INITIAL_LAYER_STATE = {
  skin: { visible: true, opacity: 0.34 },
  muscular: { visible: true, opacity: 0.24 },
  skeletal: { visible: true, opacity: 1.0 },
  organs: { visible: true, opacity: 1.0 },
  vascular: { visible: true, opacity: 1.0 },
  nervous: { visible: true, opacity: 0.9 },
};

const DEFAULT_CLIPPING = {
  axialPct: 100,
  sagittalPct: 100,
  coronalPct: 100,
};

const QUICK_ORGAN_SPECS = [
  { key: 'heart', label: 'לב', icon: '❤️', ids: ['heart'], terms: ['לב', 'heart'] },
  { key: 'lungs', label: 'ריאות', icon: '🫁', ids: ['lungs'], terms: ['ריא', 'lung'] },
  { key: 'aorta', label: 'אבי העורקים', icon: '🩸', ids: ['aorta'], terms: ['אבי העורקים', 'aorta'] },
  { key: 'brain', label: 'מוח', icon: '🧠', ids: ['brain'], terms: ['מוח', 'brain', 'cerebr'] },
  { key: 'spine', label: 'עמוד שדרה', icon: '🦴', ids: ['spine', 'thoracic_spine'], terms: ['עמוד השדרה', 'spine'] },
  { key: 'pelvis', label: 'אגן', icon: '🩻', ids: ['pelvis'], terms: ['אגן', 'pelvi'] },
  { key: 'femoral', label: 'עורק פמורלי', icon: '🔴', ids: ['femoral_artery'], terms: ['פמורלי', 'femoral'] },
  { key: 'radial', label: 'עורק רדיאלי', icon: '⚡', ids: ['brachial_radial_artery'], terms: ['רדיאלי', 'radial'] },
  { key: 'sciatic', label: 'עצב סכיאטי', icon: '💛', ids: ['sciatic_femoral_nerve'], terms: ['סכיאטי', 'sciatic'] },
];

const CUTAWAY_LAUNCHERS = [
  { id: 'heart', label: 'לב ומסתמים', icon: '❤️', color: '#ef4444' },
  { id: 'alveoli', label: 'נאדית ריאה', icon: '🫁', color: '#38bdf8' },
  { id: 'nephron', label: 'נפרון הכליה', icon: '💧', color: '#06b6d4' },
  { id: 'brain', label: 'מוח ונוזל CSF', icon: '🧠', color: '#c084fc' },
];

const DIMORPHISM_HIGHLIGHTS = {
  male: {
    title: 'דו-צורתיות אנטומית — מודל זכר (3D)',
    bullets: [
      'כתפיים רחבות יותר ביחס לאגן, כלוב צלעות רחב ונפח ריאות ממוצע גבוה יותר (~6 ל׳).',
      'אגן צר וגבוה יותר עם זווית תת-חיקית חדה (~60°–70°) + ערמונית ואשכים.',
      'נפח דם כולל ממוצע ~5.0–5.5 ליטר ומסת שריר שלד גבוהה יותר.',
    ],
  },
  female: {
    title: 'דו-צורתיות אנטומית — מודל נקבה (3D)',
    bullets: [
      'אגן רחב ושטוח יותר המותאם ללידה (זווית תת-חיקית >90°) + רחם ושחלות.',
      'כלוב צלעות עדין וכתפיים צרות יותר; זווית Q (ירך-ברך) גדולה מעט יותר.',
      'נפח דם ממוצע ~4.3–4.8 ליטר (ובהיריון עולה בכ-40% להזנת השליה והעובר).',
    ],
  },
};

function normalizeArray(source, fallback = []) {
  if (Array.isArray(source)) return source;
  if (source && typeof source === 'object') return Object.values(source);
  return fallback;
}

function resolveGenderNote(struct, gender) {
  if (!struct) return null;
  const gn = struct.genderNote ?? struct.genderNotes;
  if (!gn) {
    return gender === 'female' ? struct.femaleNote || null : struct.maleNote || null;
  }
  if (typeof gn === 'string') return gn;
  if (typeof gn === 'object') {
    return gn[gender] || gn.both || gn.male || gn.female || null;
  }
  return null;
}

function getStructureSlicePct(struct) {
  if (!struct) return null;
  const direct =
    struct.sliceHeightPct ??
    struct.slicePct ??
    struct.axialHeightPct ??
    struct.yPct;
  if (typeof direct === 'number' && !Number.isNaN(direct)) {
    return Math.max(15, Math.min(95, Math.round(direct)));
  }
  const target =
    struct.cameraFocus?.target ||
    struct.camera?.target ||
    struct.cameraTarget ||
    struct.focusPoint ||
    struct.position;
  if (Array.isArray(target) && typeof target[1] === 'number') {
    return Math.max(15, Math.min(95, Math.round((target[1] / 1.76) * 100)));
  }
  return null;
}

function buildCameraReqForStructure(struct, seq) {
  if (!struct) return null;

  const focus = struct.cameraFocus || struct.camera;
  if (focus?.pos && focus?.target) {
    return { pos: focus.pos, target: focus.target, seq };
  }
  if (Array.isArray(struct.cameraPos) && Array.isArray(struct.cameraTarget)) {
    return { pos: struct.cameraPos, target: struct.cameraTarget, seq };
  }

  const pt = struct.focusPoint || struct.cameraTarget || struct.position || null;
  const isPosterior = /spine|vertebr|kidney|sciatic|glute|scapula|cerebellum|spinal|erector|latissimus|triceps|hamstring|achilles/i.test(
    `${struct.id || ''} ${struct.nameEn || ''} ${struct.latin || ''}`
  );

  if (Array.isArray(pt) && pt.length >= 3) {
    const [tx, ty, tz] = pt;
    const zOffset = isPosterior ? -1.05 : 1.05;
    return {
      target: [tx, ty, tz],
      pos: [tx + (tx >= 0 ? 0.16 : -0.16), Math.min(1.85, ty + 0.08), tz + zOffset],
      seq,
    };
  }

  const pct = getStructureSlicePct(struct);
  const y = pct !== null ? (pct / 100) * 1.76 : 1.15;
  return {
    target: [0, y, 0],
    pos: [0.18, Math.min(1.85, y + 0.1), isPosterior ? -1.25 : 1.25],
    seq,
  };
}

function pickRandomQuizQuestion(pool, excludeId = null, allowClinical = false) {
  if (!pool.length) return null;
  const candidates = pool.length > 1 && excludeId ? pool.filter((q) => q.structureId !== excludeId) : pool;
  const idx = Math.floor(Math.random() * candidates.length);
  const q = candidates[idx];
  const canAskDesc = Boolean(q.promptDescription) && Math.random() < 0.42;
  const canAskClin = allowClinical && Boolean(q.promptClinical) && Math.random() < 0.42;
  if (allowClinical && canAskClin) {
    return { ...q, activePrompt: q.promptClinical, promptMode: 'clinical' };
  }
  if (!allowClinical && canAskDesc) {
    return { ...q, activePrompt: q.promptDescription, promptMode: 'function' };
  }
  return {
    ...q,
    activePrompt: q.promptFind,
    promptMode: 'spatial',
  };
}

/**
 * src/components/atlas3d/Anatomy3DAtlasTab.jsx
 * אטלס האנטומיה התלת-ממדי המלא v4 (12 מערכות גוף, 112 מבנים קנוניים — אנטומיה ופיזיולוגיה טהורה כברירת מחדל!):
 * - 6 שכבות תצוגה 3D + פירוק Exploded 3D עם שחזור מצב מדויק
 * - כלי דיסקציה: בידוד מבנה, מצב רוח רפאים (Ghost), הסתרה ושחזור מוסתרים
 * - 3 מישורי חתך WebGL בזמן אמת (Axial Y, Sagittal X, Coronal Z)
 * - 4 מסעות 3D מודרכים (31 תחנות) עם הטסת מצלמה אוטומטית וסיור אוטומטי
 * - מאמרי עומק אקדמיים ב-8 פרקים (3 רמות קריאה) + סטודיו השוואה צד-לצד (10 השוואות)
 * - מודאל מיקרו-אנטומיה מונפש (לב / נאדית ריאה / נפרון / מוח) + מצב היריון >20 שבועות
 * - חידון "Pin & Identify" אנטומי טהור על 3D + CT/MRI + עדשה קלינית אופציונלית (כבויה כברירת מחדל)
 */
export default function Anatomy3DAtlasTab({
  gender = 'male',
  onChangeGender,
  liveHr,
  liveRr,
  livePhysiology,
  onJumpToCase,
  onJumpToEmergency,
  autoStartQuizSeq = 0,
  initialStructureId = null,
  readingDepth,
  onChangeReadingDepth,
  showClinicalLens,
  onToggleClinicalLens,
  initialPathologyId = null,
  initialJourneyId = null,
  initialJourneySeq = 0,
  onOpenCompareStudio,
}) {
  const [storeState, setStoreState] = useState(() => getLearningState());
  useEffect(() => subscribeLearningState((next) => setStoreState({ ...next })), []);

  const activeReadingDepth = readingDepth || storeState.readingDepth || 'student';
  const [localClinicalLens, setLocalClinicalLens] = useState(() =>
    Boolean(initialPathologyId && initialPathologyId !== 'normal')
  );
  const activeShowClinicalLens =
    typeof showClinicalLens === 'boolean' ? showClinicalLens : localClinicalLens;

  const handleReadingDepthChange = useCallback(
    (nextDepth) => {
      if (onChangeReadingDepth) onChangeReadingDepth(nextDepth);
      else storeSetReadingDepth(nextDepth);
    },
    [onChangeReadingDepth]
  );

  const handleToggleClinicalLens = useCallback(
    (nextVal) => {
      const target = typeof nextVal === 'boolean' ? nextVal : !activeShowClinicalLens;
      setLocalClinicalLens(target);
      if (onToggleClinicalLens) onToggleClinicalLens(target);
      else storeSetShowClinicalLens(target);
    },
    [activeShowClinicalLens, onToggleClinicalLens]
  );

  const systemsList = useMemo(() => {
    const arr = normalizeArray(ATLAS_SYSTEMS, FALLBACK_SYSTEMS);
    return arr.length ? arr : FALLBACK_SYSTEMS;
  }, []);

  const systemsById = useMemo(() => {
    const map = {};
    systemsList.forEach((sys) => {
      if (sys?.id) map[sys.id] = sys;
    });
    return map;
  }, [systemsList]);

  // All 112 canonical anatomical structures across 12 biological systems
  const structuresList = useMemo(() => {
    if (Array.isArray(CANONICAL_STRUCTURES) && CANONICAL_STRUCTURES.length) {
      return CANONICAL_STRUCTURES;
    }
    const arr = normalizeArray(ATLAS_STRUCTURES, []);
    return arr.length ? arr : normalizeArray(ATLAS_STRUCTURES_MAP, []);
  }, []);

  const structuresById = useMemo(() => {
    const map = { ...(ATLAS_STRUCTURES_MAP || {}), ...(CANONICAL_STRUCTURES_MAP || {}) };
    structuresList.forEach((s) => {
      if (s?.id && !map[s.id]) map[s.id] = s;
    });
    return map;
  }, [structuresList]);

  const cameraPresetsList = useMemo(() => normalizeArray(CAMERA_PRESETS, []), []);
  const axialLevelsList = useMemo(() => normalizeArray(AXIAL_SLICE_LEVELS, []), []);

  const defaultStructureId = useMemo(() => {
    const heartMatch =
      structuresById.heart ||
      structuresList.find((s) => /heart|לב/i.test(`${s.id} ${s.nameHe} ${s.nameEn}`));
    return heartMatch?.id || structuresList[0]?.id || null;
  }, [structuresById, structuresList]);

  // Core studio states
  const [layerState, setLayerState] = useState(INITIAL_LAYER_STATE);
  const [activeLayerPreset, setActiveLayerPreset] = useState('translucent_organs');
  const [exploded, setExploded] = useState(false);
  const [sliceHeightPct, setSliceHeightPct] = useState(68);
  const [showSlicePlane, setShowSlicePlane] = useState(true);
  const [autoRotate, setAutoRotate] = useState(false);
  const [cameraTargetReq, setCameraTargetReq] = useState(null);
  const [activeCameraPresetId, setActiveCameraPresetId] = useState(
    cameraPresetsList[0]?.id || null
  );

  // Snapshot for clean Exploded 3D & Guided Journey restoration!
  const preExplodeSnapshotRef = useRef(null);
  const preJourneySnapshotRef = useRef(null);
  const lastCameraRef = useRef({ pos: [0, 1.0, 2.55], target: [0, 0.92, 0] });

  // Dissection, Clipping, Pregnancy, Pathology & Cutaway Modal states
  const [isolatedStructureId, setIsolatedStructureId] = useState(null);
  const [ghostMode, setGhostMode] = useState(false);
  const [hiddenStructureIds, setHiddenStructureIds] = useState([]);
  const [clippingPlanes, setClippingPlanes] = useState(DEFAULT_CLIPPING);
  const [pregnant, setPregnant] = useState(false);
  const [pathologyId, setPathologyId] = useState(
    initialPathologyId && initialPathologyId !== 'normal' ? initialPathologyId : 'normal'
  );
  const [cutawayModalTab, setCutawayModalTab] = useState(null); // null | 'heart' | 'alveoli' | 'nephron' | 'brain'

  // Deep Article Drawer & Compare Studio Modal states
  const [articleDrawer, setArticleDrawer] = useState({
    isOpen: false,
    mode: 'structure',
    targetId: defaultStructureId || 'heart',
  });
  const [compareModalOpen, setCompareModalOpen] = useState(false);

  // Guided 3D Journeys state (4 journeys, 31 stops)
  const [journeyPickerOpen, setJourneyPickerOpen] = useState(false);
  const [activeJourneyId, setActiveJourneyId] = useState(null);
  const [journeyStopIdx, setJourneyStopIdx] = useState(0);
  const [journeyAutoTour, setJourneyAutoTour] = useState(false);

  const activeJourney = useMemo(
    () => GUIDED_3D_JOURNEYS.find((j) => j.id === activeJourneyId) || null,
    [activeJourneyId]
  );
  const currentJourneyStop = activeJourney?.stops?.[journeyStopIdx] || null;

  // Selection, Search & 12-Organ-System Filter states
  const [selectedStructureId, setSelectedStructureId] = useState(
    initialStructureId && structuresById[initialStructureId] ? initialStructureId : defaultStructureId
  );
  const [hoveredStructureId, setHoveredStructureId] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeOrganSystemId, setActiveOrganSystemId] = useState('all');

  // Pure Anatomy Resting Physiology by default (HR 72, RR 14; live patient sync strictly opt-in under Clinical Lens!)
  const [syncWithLivePatient, setSyncWithLivePatient] = useState(false);
  const [manualHr, setManualHr] = useState(72);
  const [manualRr, setManualRr] = useState(14);

  const syncedHrSource = liveHr ?? livePhysiology?.hr ?? 72;
  const syncedRrSource = liveRr ?? livePhysiology?.rr ?? 14;

  const isLiveSyncEnabled = activeShowClinicalLens && syncWithLivePatient;

  const effectiveHr = isLiveSyncEnabled
    ? Math.max(45, Math.min(180, Math.round(syncedHrSource)))
    : Math.max(45, Math.min(180, manualHr));
  const effectiveRr = isLiveSyncEnabled
    ? Math.max(8, Math.min(44, Math.round(syncedRrSource)))
    : Math.max(8, Math.min(44, manualRr));

  // Turn off pathology overlay & live patient sync whenever Clinical Lens is switched OFF
  useEffect(() => {
    if (!activeShowClinicalLens) {
      setPathologyId('normal');
      setSyncWithLivePatient(false);
    }
  }, [activeShowClinicalLens]);

  // Built-in "Pin & Identify" 3D/CT Quiz Mode + Rapid 3-Round Recall Drill
  const [quizState, setQuizState] = useState({
    active: false,
    mode: 'endless', // 'endless' | 'rapid3'
    target: null,
    round: 0,
    maxRounds: 3,
    score: 0,
    attempts: 0,
    streak: 0,
    bestStreak: 0,
    feedback: null, // { correct, clickedNameHe, expectedNameHe, pearl }
    completedSummary: null, // { score, maxRounds, pct, durationSec }
    startedAtMs: 0,
  });

  const pinQuizPool = useMemo(() => {
    const bank = getPinQuizBank();
    return bank
      .filter((q) => {
        const st = structuresById[q.structureId];
        if (!st) return false;
        if (st.genderSpecific && st.genderSpecific !== 'both' && st.genderSpecific !== gender) {
          return false;
        }
        return true;
      })
      .map((q) => {
        const st = structuresById[q.structureId];
        const pureSummary = resolvePureStructureSummary(st, 'basic').summary;
        const cleanPureDesc =
          pureSummary && !TRAUMA_BLEED_RE.test(pureSummary)
            ? `איזה מבנה אנטומי מתאים לתיאור: "${pureSummary}"?`
            : null;
        const cleanRawClinical =
          q.promptClinical && !TRAUMA_BLEED_RE.test(q.promptClinical) ? q.promptClinical : null;
        return {
          ...q,
          promptFind: `אתר וסמן על מודל ה-3D: ${st.nameHe}${st.latin ? ` (${st.latin})` : ''}`,
          promptDescription: cleanPureDesc || cleanRawClinical,
          hint: `מערכת: ${q.systemNameHe || st.organSystemId} • אזור אנטומי: ${st.regionHe || 'גוף האדם'}`,
          pureFact: `${st.nameHe}${st.latin ? ` (${st.latin})` : ''} — ${q.systemNameHe || ''}${st.regionHe ? ` • ${st.regionHe}` : ''}`,
        };
      });
  }, [structuresById, gender]);

  const effectivePregnant = gender === 'female' && pregnant;
  const effectivePathologyId = activeShowClinicalLens ? pathologyId : 'normal';

  const selectedStructure = selectedStructureId ? structuresById[selectedStructureId] : null;
  const selectedSysId = selectedStructure?.systemId || selectedStructure?.system || null;
  const selectedSystem = selectedSysId ? systemsById[selectedSysId] : null;
  const selectedOrganSys = selectedStructure?.organSystemId
    ? ORGAN_SYSTEMS_MAP?.[selectedStructure.organSystemId]
    : null;
  const activePathology = useMemo(
    () => PATHOLOGY_OVERLAYS.find((p) => p.id === effectivePathologyId) || PATHOLOGY_OVERLAYS[0],
    [effectivePathologyId]
  );

  // Resolve nearest Axial CT Level label for HUD badge
  const nearestAxialLevel = useMemo(() => {
    if (!axialLevelsList.length) return null;
    let best = axialLevelsList[0];
    let bestDiff = Infinity;
    axialLevelsList.forEach((lvl) => {
      const pct = lvl.heightPct ?? lvl.pct ?? lvl.yPct ?? 50;
      const diff = Math.abs(pct - sliceHeightPct);
      if (diff < bestDiff) {
        bestDiff = diff;
        best = lvl;
      }
    });
    return best;
  }, [axialLevelsList, sliceHeightPct]);

  const ensureStructureVisible = useCallback((struct) => {
    if (!struct) return;
    const sysId = struct.systemId || struct.system;
    if (!sysId) return;

    setHiddenStructureIds((prev) => (prev.includes(struct.id) ? prev.filter((id) => id !== struct.id) : prev));
    setLayerState((prev) => {
      const next = { ...prev };
      const curr = prev[sysId] || { visible: true, opacity: 1 };
      next[sysId] = {
        visible: true,
        opacity: Math.max(0.92, curr.opacity),
      };
      if (sysId !== 'skin' && prev.skin?.visible && prev.skin.opacity > 0.45) {
        next.skin = { visible: true, opacity: 0.24 };
      }
      if (
        (sysId === 'organs' || sysId === 'vascular' || sysId === 'skeletal' || sysId === 'nervous') &&
        prev.muscular?.visible &&
        prev.muscular.opacity > 0.55
      ) {
        next.muscular = { visible: true, opacity: 0.22 };
      }
      return next;
    });
  }, []);

  const flyCameraTo = useCallback((pos, target, presetId = null) => {
    lastCameraRef.current = { pos, target };
    setActiveCameraPresetId(presetId);
    setCameraTargetReq((prev) => ({
      pos,
      target,
      seq: (prev?.seq || 0) + 1,
    }));
  }, []);

  // Handle Gender Change cleanly (resets pregnancy when switching to male)
  const handleGenderSwitch = useCallback(
    (nextGender) => {
      if (nextGender === 'male') {
        setPregnant(false);
        if (pathologyId === 'aortocaval_compression') {
          setPathologyId('normal');
        }
      }
      onChangeGender?.(nextGender);
    },
    [onChangeGender, pathologyId]
  );

  // Pin & Identify Quiz Evaluation (works identically from 3D viewport OR Axial CT/MRI clicks!)
  const evaluateQuizClick = useCallback(
    (clickedId) => {
      setQuizState((prev) => {
        if (!prev.active || !prev.target || prev.completedSummary) return prev;
        const target = prev.target;
        const clickedStruct = structuresById[clickedId];
        const isCorrect =
          clickedId === target.structureId ||
          (target.parentId && clickedId === target.parentId) ||
          (clickedStruct?.parentId && clickedStruct.parentId === target.structureId);

        // Record mastery immediately in LearningStore!
        recordSystemQuizAnswer(target.organSystemId, isCorrect);

        const nextAttempts = prev.attempts + 1;
        const nextScore = prev.score + (isCorrect ? 1 : 0);
        const nextStreak = isCorrect ? prev.streak + 1 : 0;
        const nextBestStreak = Math.max(prev.bestStreak, nextStreak);
        const nextRound = prev.round + 1;

        const feedback = {
          correct: isCorrect,
          clickedNameHe: clickedStruct?.nameHe || clickedId,
          expectedNameHe: target.answerNameHe,
          expectedLatin: target.answerLatin,
          pearl: activeShowClinicalLens ? target.clinicalPearl : target.pureFact,
        };

        // Check Rapid 3-Round Drill completion
        if (prev.mode === 'rapid3' && nextRound >= prev.maxRounds) {
          const pct = Math.round((nextScore / prev.maxRounds) * 100);
          const durationSec = Math.max(1, Math.round((Date.now() - prev.startedAtMs) / 1000));
          recordSessionAttempt({
            type: 'pin_quiz',
            scenarioId: 'atlas_rapid_drill_3',
            title: 'אתגר שליפה אנטומי 3D/CT (3 סיבובים)',
            score: pct,
            maxScore: 100,
            criticalFail: false,
            errors: [],
            durationSec,
            systemId: target.organSystemId,
          });
          return {
            ...prev,
            round: nextRound,
            score: nextScore,
            attempts: nextAttempts,
            streak: nextStreak,
            bestStreak: nextBestStreak,
            feedback,
            completedSummary: {
              score: nextScore,
              maxRounds: prev.maxRounds,
              pct,
              durationSec,
            },
          };
        }

        // Advance immediately on correct answer or keep target visible until user clicks Next on wrong
        if (isCorrect) {
          const nextQ = pickRandomQuizQuestion(pinQuizPool, target.structureId, activeShowClinicalLens);
          return {
            ...prev,
            round: nextRound,
            score: nextScore,
            attempts: nextAttempts,
            streak: nextStreak,
            bestStreak: nextBestStreak,
            feedback,
            target: nextQ,
          };
        }

        return {
          ...prev,
          attempts: nextAttempts,
          streak: 0,
          feedback,
        };
      });
    },
    [structuresById, pinQuizPool, activeShowClinicalLens]
  );

  // Start Pin & Identify Quiz or Rapid 3-Round Recall Drill
  const startQuizMode = useCallback(
    (mode = 'endless') => {
      const firstQ = pickRandomQuizQuestion(pinQuizPool, null, activeShowClinicalLens);
      if (!firstQ) return;
      setActiveJourneyId(null);
      setJourneyAutoTour(false);
      setIsolatedStructureId(null);
      setHiddenStructureIds([]);
      setPathologyId('normal');
      // Make internal layers easily accessible for spatial identification
      setLayerState({
        skin: { visible: true, opacity: 0.22 },
        muscular: { visible: true, opacity: 0.22 },
        skeletal: { visible: true, opacity: 0.92 },
        organs: { visible: true, opacity: 1.0 },
        vascular: { visible: true, opacity: 1.0 },
        nervous: { visible: true, opacity: 0.95 },
      });
      setQuizState({
        active: true,
        mode,
        target: firstQ,
        round: 0,
        maxRounds: 3,
        score: 0,
        attempts: 0,
        streak: 0,
        bestStreak: 0,
        feedback: null,
        completedSummary: null,
        startedAtMs: Date.now(),
      });
    },
    [pinQuizPool, activeShowClinicalLens]
  );

  useEffect(() => {
    if (autoStartQuizSeq > 0) {
      startQuizMode('endless');
    }
  }, [autoStartQuizSeq, startQuizMode]);

  const stopQuizMode = useCallback(() => {
    setQuizState((prev) => {
      if (prev.active && prev.mode === 'endless' && prev.attempts > 0 && !prev.completedSummary) {
        const pct = Math.round((prev.score / prev.attempts) * 100);
        const durationSec = Math.max(1, Math.round((Date.now() - prev.startedAtMs) / 1000));
        recordSessionAttempt({
          type: 'pin_quiz',
          scenarioId: 'atlas_pin_identify',
          title: `חידון זיהוי אנטומי 3D/CT (${prev.score}/${prev.attempts})`,
          score: pct,
          maxScore: 100,
          criticalFail: false,
          errors: [],
          durationSec,
        });
      }
      return {
        ...prev,
        active: false,
        target: null,
        feedback: null,
        completedSummary: null,
      };
    });
  }, []);

  const handleNextQuizQuestion = useCallback(() => {
    setQuizState((prev) => {
      if (!prev.active) return prev;
      const nextRound = prev.round + 1;
      if (prev.mode === 'rapid3' && nextRound >= prev.maxRounds) {
        const pct = Math.round((prev.score / prev.maxRounds) * 100);
        const durationSec = Math.max(1, Math.round((Date.now() - prev.startedAtMs) / 1000));
        recordSessionAttempt({
          type: 'pin_quiz',
          scenarioId: 'atlas_rapid_drill_3',
          title: 'אתגר שליפה אנטומי 3D/CT (3 סיבובים)',
          score: pct,
          maxScore: 100,
          criticalFail: false,
          errors: [],
          durationSec,
        });
        return {
          ...prev,
          round: nextRound,
          completedSummary: {
            score: prev.score,
            maxRounds: prev.maxRounds,
            pct,
            durationSec,
          },
        };
      }
      const nextQ = pickRandomQuizQuestion(pinQuizPool, prev.target?.structureId, activeShowClinicalLens);
      return {
        ...prev,
        round: nextRound,
        target: nextQ,
        feedback: null,
      };
    });
  }, [pinQuizPool, activeShowClinicalLens]);

  const handleRevealQuizTarget = useCallback(() => {
    const tId = quizState.target?.structureId;
    if (!tId) return;
    const struct = structuresById[tId] || structuresById[quizState.target?.parentId];
    if (struct) {
      setSelectedStructureId(struct.id);
      ensureStructureVisible(struct);
      const pct = getStructureSlicePct(struct);
      if (pct !== null) setSliceHeightPct(pct);
      setCameraTargetReq((prev) => buildCameraReqForStructure(struct, (prev?.seq || 0) + 1));
    }
  }, [quizState.target, structuresById, ensureStructureVisible]);

  // Select structure from 3D viewport click (evaluates Pin Quiz when active!)
  const handleSelectFromViewport = useCallback(
    (structureId) => {
      if (!structureId) return;
      if (quizState.active && !quizState.completedSummary) {
        evaluateQuizClick(structureId);
        return;
      }
      setSelectedStructureId(structureId);
      const struct = structuresById[structureId];
      const pct = getStructureSlicePct(struct);
      if (pct !== null) {
        setSliceHeightPct(pct);
      }
    },
    [quizState.active, quizState.completedSummary, evaluateQuizClick, structuresById]
  );

  // Select structure from Axial CT/MRI Slice Viewer (evaluates Pin Quiz when active!)
  const handleSelectFromSlice = useCallback(
    (structureId) => {
      if (!structureId) return;
      if (quizState.active && !quizState.completedSummary) {
        evaluateQuizClick(structureId);
        return;
      }
      setSelectedStructureId(structureId);
      const struct = structuresById[structureId];
      if (struct) {
        ensureStructureVisible(struct);
      }
    },
    [quizState.active, quizState.completedSummary, evaluateQuizClick, structuresById, ensureStructureVisible]
  );

  // Focus & fly camera directly to structure
  const handleFocusStructure = useCallback(
    (structureId, options = {}) => {
      const struct = structuresById[structureId];
      if (!struct) return;
      setSelectedStructureId(struct.id);
      if (!options.preserveLayers) {
        ensureStructureVisible(struct);
      }

      const pct = getStructureSlicePct(struct);
      if (pct !== null) {
        setSliceHeightPct(pct);
      }

      const req = buildCameraReqForStructure(struct, Date.now());
      if (req) {
        lastCameraRef.current = { pos: req.pos, target: req.target };
        setCameraTargetReq(req);
      }
      setActiveCameraPresetId(null);
    },
    [structuresById, ensureStructureVisible]
  );

  // Deep Article Drawer & Compare Studio launchers
  const openArticleDrawer = useCallback((mode, targetId) => {
    if (!targetId) return;
    setArticleDrawer({ isOpen: true, mode, targetId });
  }, []);

  const handleOpenCompare = useCallback(() => {
    if (onOpenCompareStudio) onOpenCompareStudio();
    else setCompareModalOpen(true);
  }, [onOpenCompareStudio]);

  // Guided 3D Journeys (4 journeys, 31 stops) — applies layerPreset & flies camera to every stop!
  const focusJourneyStop = useCallback(
    (journey, stopIndex) => {
      if (!journey?.stops?.length) return;
      const safeIdx = Math.max(0, Math.min(journey.stops.length - 1, stopIndex));
      const stop = journey.stops[safeIdx];
      setJourneyStopIdx(safeIdx);

      // Apply the journey's curated layerPreset while ensuring the stop's own layer stays clearly visible
      const stopStruct = structuresById[stop.structureId];
      const stopSysId = stopStruct?.systemId || stopStruct?.system;
      const nextLayers = {
        ...INITIAL_LAYER_STATE,
        ...(journey.layerPreset || {}),
      };
      if (stopSysId && nextLayers[stopSysId]) {
        nextLayers[stopSysId] = {
          visible: true,
          opacity: Math.max(0.88, nextLayers[stopSysId].opacity || 0.9),
        };
      }
      setLayerState(nextLayers);
      setActiveLayerPreset(null);

      if (stopStruct) {
        handleFocusStructure(stopStruct.id, { preserveLayers: true });
      }
    },
    [structuresById, handleFocusStructure]
  );

  const handleStartJourney = useCallback(
    (journeyId) => {
      const journey = GUIDED_3D_JOURNEYS.find((j) => j.id === journeyId);
      if (!journey) return;
      if (!preJourneySnapshotRef.current) {
        preJourneySnapshotRef.current = {
          layerState: JSON.parse(JSON.stringify(layerState)),
          activeLayerPreset,
        };
      }
      setQuizState((prev) => (prev.active ? { ...prev, active: false, target: null, feedback: null } : prev));
      setExploded(false);
      setIsolatedStructureId(null);
      setHiddenStructureIds([]);
      setJourneyPickerOpen(false);
      setActiveJourneyId(journey.id);
      setJourneyAutoTour(false);
      focusJourneyStop(journey, 0);
    },
    [layerState, activeLayerPreset, focusJourneyStop]
  );

  const handleExitJourney = useCallback(() => {
    setJourneyAutoTour(false);
    setActiveJourneyId(null);
    setJourneyStopIdx(0);
    const snap = preJourneySnapshotRef.current;
    if (snap) {
      setLayerState(snap.layerState || INITIAL_LAYER_STATE);
      setActiveLayerPreset(snap.activeLayerPreset || 'translucent_organs');
      preJourneySnapshotRef.current = null;
    }
  }, []);

  // Auto-Tour 8-second timer for Guided 3D Journeys
  useEffect(() => {
    if (!activeJourney || !journeyAutoTour) return undefined;
    const id = setInterval(() => {
      setJourneyStopIdx((prevIdx) => {
        const nextIdx = (prevIdx + 1) % activeJourney.stops.length;
        focusJourneyStop(activeJourney, nextIdx);
        return nextIdx;
      });
    }, 8000);
    return () => clearInterval(id);
  }, [activeJourney, journeyAutoTour, focusJourneyStop]);

  // Launch Guided 3D Journey automatically when triggered from Guided Course Syllabus
  const lastJourneySeqRef = useRef(0);
  useEffect(() => {
    if (initialJourneyId && initialJourneySeq > lastJourneySeqRef.current) {
      lastJourneySeqRef.current = initialJourneySeq;
      handleStartJourney(initialJourneyId);
    }
  }, [initialJourneyId, initialJourneySeq, handleStartJourney]);

  // Select Clinical Pathology Overlay (syncs 3D camera, CT slice, layers & pregnancy if IVC compression)
  const handleSelectPathology = useCallback(
    (nextPathologyId) => {
      setPathologyId(nextPathologyId);
      const overlay = PATHOLOGY_OVERLAYS.find((p) => p.id === nextPathologyId);
      if (!overlay) return;

      if (nextPathologyId === 'normal') {
        flyCameraTo([0, 1.0, 2.55], [0, 0.92, 0], cameraPresetsList[0]?.id || null);
        return;
      }

      // Make outer layers translucent so internal pathology stands out immediately
      setLayerState((prev) => ({
        ...prev,
        skin: { visible: true, opacity: 0.22 },
        muscular: { visible: true, opacity: 0.16 },
        organs: { visible: true, opacity: 1.0 },
        vascular: { visible: true, opacity: 1.0 },
        skeletal: { visible: true, opacity: nextPathologyId === 'femur_fracture' ? 1.0 : 0.65 },
      }));

      if (nextPathologyId === 'aortocaval_compression') {
        if (gender !== 'female') onChangeGender?.('female');
        setPregnant(true);
      }

      if (overlay.cameraFocus?.pos && overlay.cameraFocus?.target) {
        flyCameraTo(overlay.cameraFocus.pos, overlay.cameraFocus.target, null);
      }

      if (overlay.sliceId) {
        const matchSlice = axialLevelsList.find((s) => s.id === overlay.sliceId);
        if (matchSlice && typeof matchSlice.heightPct === 'number') {
          setSliceHeightPct(matchSlice.heightPct);
        }
      }

      if (overlay.targetStructureIds?.[0] && structuresById[overlay.targetStructureIds[0]]) {
        setSelectedStructureId(overlay.targetStructureIds[0]);
      }
    },
    [flyCameraTo, cameraPresetsList, gender, onChangeGender, axialLevelsList, structuresById]
  );

  // Respond cleanly when jumping in from Pathology tab with initialPathologyId
  useEffect(() => {
    if (initialPathologyId && initialPathologyId !== 'normal') {
      setLocalClinicalLens(true);
      onToggleClinicalLens?.(true);
      handleSelectPathology(initialPathologyId);
    }
  }, [initialPathologyId, handleSelectPathology, onToggleClinicalLens]);

  // Respond cleanly when jumping in from 2D Anatomy Lab with initialStructureId
  useEffect(() => {
    if (initialStructureId && structuresById[initialStructureId]) {
      handleFocusStructure(initialStructureId);
    }
  }, [initialStructureId, structuresById, handleFocusStructure]);

  // Layer toggle & opacity handlers
  const handleToggleSystem = useCallback((sysId) => {
    setActiveLayerPreset(null);
    setLayerState((prev) => {
      const curr = prev[sysId] || { visible: true, opacity: 1 };
      const nextVisible = !curr.visible;
      return {
        ...prev,
        [sysId]: {
          visible: nextVisible,
          opacity: nextVisible && curr.opacity < 0.12 ? 0.85 : curr.opacity,
        },
      };
    });
  }, []);

  const handleOpacityChange = useCallback((sysId, pctVal) => {
    const opacity = Math.max(0, Math.min(1, pctVal / 100));
    setActiveLayerPreset(null);
    setLayerState((prev) => ({
      ...prev,
      [sysId]: {
        visible: opacity > 0.01,
        opacity,
      },
    }));
  }, []);

  // Quick Layer Presets — FIXED Exploded 3D toggle-off restores saved layerState & camera!
  const applyLayerPreset = useCallback(
    (presetKey) => {
      if (presetKey === 'exploded') {
        if (!exploded) {
          // Save current state snapshot before exploding!
          preExplodeSnapshotRef.current = {
            layerState: JSON.parse(JSON.stringify(layerState)),
            activeLayerPreset,
            cameraPos: lastCameraRef.current.pos,
            cameraTarget: lastCameraRef.current.target,
            activeCameraPresetId,
          };
          setExploded(true);
          setLayerState({
            skin: { visible: true, opacity: 0.88 },
            muscular: { visible: true, opacity: 0.94 },
            skeletal: { visible: true, opacity: 1.0 },
            organs: { visible: true, opacity: 1.0 },
            vascular: { visible: true, opacity: 1.0 },
            nervous: { visible: true, opacity: 1.0 },
          });
          flyCameraTo([0, 1.0, 4.35], [0, 0.92, 0], null);
        } else {
          // Restore saved layerState & camera cleanly on toggle-off!
          setExploded(false);
          const snap = preExplodeSnapshotRef.current;
          if (snap) {
            setLayerState(snap.layerState || INITIAL_LAYER_STATE);
            setActiveLayerPreset(snap.activeLayerPreset || 'translucent_organs');
            flyCameraTo(
              snap.cameraPos || [0, 1.0, 2.55],
              snap.cameraTarget || [0, 0.92, 0],
              snap.activeCameraPresetId || null
            );
            preExplodeSnapshotRef.current = null;
          } else {
            setLayerState(INITIAL_LAYER_STATE);
            flyCameraTo([0, 1.0, 2.55], [0, 0.92, 0], null);
          }
        }
        return;
      }

      preExplodeSnapshotRef.current = null;
      setExploded(false);
      setActiveLayerPreset(presetKey);
      if (presetKey === 'translucent_organs') {
        setLayerState({
          skin: { visible: true, opacity: 0.3 },
          muscular: { visible: false, opacity: 0.0 },
          skeletal: { visible: true, opacity: 0.72 },
          organs: { visible: true, opacity: 1.0 },
          vascular: { visible: true, opacity: 1.0 },
          nervous: { visible: true, opacity: 0.55 },
        });
      } else if (presetKey === 'skeleton_vascular') {
        setLayerState({
          skin: { visible: true, opacity: 0.14 },
          muscular: { visible: false, opacity: 0.0 },
          skeletal: { visible: true, opacity: 1.0 },
          organs: { visible: true, opacity: 0.22 },
          vascular: { visible: true, opacity: 1.0 },
          nervous: { visible: true, opacity: 0.82 },
        });
      } else if (presetKey === 'full_muscular') {
        setLayerState({
          skin: { visible: true, opacity: 0.18 },
          muscular: { visible: true, opacity: 1.0 },
          skeletal: { visible: true, opacity: 0.9 },
          organs: { visible: true, opacity: 0.75 },
          vascular: { visible: true, opacity: 0.85 },
          nervous: { visible: true, opacity: 0.6 },
        });
      }
    },
    [exploded, layerState, activeLayerPreset, activeCameraPresetId, flyCameraTo]
  );

  // Camera Preset click handler
  const handleSelectCameraPreset = useCallback(
    (preset) => {
      if (!preset) return;
      const pos = preset.pos || preset.position || [0, 1.0, 2.55];
      const target = preset.target || [0, 0.92, 0];
      flyCameraTo(pos, target, preset.id);
      if (typeof preset.sliceHeightPct === 'number') {
        setSliceHeightPct(preset.sliceHeightPct);
      }
    },
    [flyCameraTo]
  );

  // Dissection actions
  const handleToggleIsolate = useCallback(() => {
    if (!selectedStructureId) return;
    setIsolatedStructureId((prev) => (prev === selectedStructureId ? null : selectedStructureId));
  }, [selectedStructureId]);

  const handleHideSelected = useCallback(() => {
    if (!selectedStructureId) return;
    setHiddenStructureIds((prev) =>
      prev.includes(selectedStructureId) ? prev : [...prev, selectedStructureId]
    );
    if (isolatedStructureId === selectedStructureId) {
      setIsolatedStructureId(null);
    }
  }, [selectedStructureId, isolatedStructureId]);

  const handleRestoreHidden = useCallback(() => {
    setHiddenStructureIds([]);
  }, []);

  const isClippingActive =
    clippingPlanes.axialPct < 100 ||
    clippingPlanes.sagittalPct < 100 ||
    clippingPlanes.coronalPct < 100;

  // Live filtered structures across ALL 112 canonical structures + 12 Biological Organ Systems
  const filteredStructures = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return structuresList.filter((s) => {
      if (activeOrganSystemId !== 'all' && s.organSystemId !== activeOrganSystemId) {
        return false;
      }
      if (!q) return true;
      const sysName = systemsById[s.systemId || s.system]?.nameHe || '';
      const orgSysName = ORGAN_SYSTEMS_MAP?.[s.organSystemId]?.nameHe || '';
      const haystack = `${s.nameHe || ''} ${s.latin || ''} ${s.nameEn || ''} ${s.regionHe || ''} ${sysName} ${orgSysName}`.toLowerCase();
      return haystack.includes(q);
    });
  }, [searchQuery, activeOrganSystemId, structuresList, systemsById]);

  // Quick-select bar organs
  const quickOrgans = useMemo(() => {
    return QUICK_ORGAN_SPECS.map((spec) => {
      let match = null;
      for (let i = 0; i < spec.ids.length; i += 1) {
        if (structuresById[spec.ids[i]]) {
          match = structuresById[spec.ids[i]];
          break;
        }
      }
      if (!match) {
        match = structuresList.find((s) => {
          const text = `${s.id || ''} ${s.nameHe || ''} ${s.nameEn || ''} ${s.latin || ''}`.toLowerCase();
          return spec.terms.some((term) => text.includes(term.toLowerCase()));
        });
      }
      return {
        ...spec,
        structureId: match?.id || null,
      };
    }).filter((item) => Boolean(item.structureId));
  }, [structuresById, structuresList]);

  // Selected structure pure textbook summary (via getImmediateArticleSummary + fixed deepAnatomy/anatomyDeep fallbacks)
  const genderNoteText = resolveGenderNote(selectedStructure, gender);
  const resolvedSummary = useMemo(
    () => resolvePureStructureSummary(selectedStructure, activeReadingDepth),
    [selectedStructure, activeReadingDepth]
  );
  const simpleSummaryText = resolvedSummary.summary;
  const deepScienceText = resolvedSummary.deepText;
  const formulaText = resolvedSummary.formula;
  const traumaText =
    selectedStructure?.traumaRelevance ||
    selectedStructure?.mearRelevance ||
    selectedStructure?.firstAidRelevance ||
    selectedStructure?.firstAidGuidance ||
    selectedStructure?.traumaNote ||
    '';
  const relatedCaseId = selectedStructure?.relatedCaseId || selectedStructure?.scenarioId || null;
  const relatedEmergencyId = selectedStructure?.relatedEmergencyId || null;
  const dimorphism = DIMORPHISM_HIGHLIGHTS[gender] || DIMORPHISM_HIGHLIGHTS.male;

  const hrBadgeColor = effectiveHr >= 120 ? '#f87171' : effectiveHr >= 100 ? '#fbbf24' : '#4ade80';
  const rrBadgeColor = effectiveRr >= 26 ? '#f87171' : effectiveRr >= 21 ? '#fbbf24' : '#38bdf8';

  return (
    <div className="atlas3d-layout">
      {/* ====================================================================
          RIGHT COLUMN (RTL 1st): PURE 3D ATLAS CONTROLS, GUIDED JOURNEYS, DISSECTION, CLIPPING, CUTAWAYS & 112-STRUCTURE EXPLORER
          ==================================================================== */}
      <aside className="panel atlas3d-controls-col">
        <div className="panel-header">
          <div className="panel-title">
            <Layers size={16} className="text-sky" />
            <span>אטלס אנטומיה 3D מלא</span>
          </div>
          <span
            style={{
              fontSize: '0.68rem',
              color: '#7dd3fc',
              background: 'rgba(14, 165, 233, 0.14)',
              border: '1px solid rgba(56, 189, 248, 0.3)',
              borderRadius: 99,
              padding: '2px 8px',
              fontWeight: 700,
            }}
          >
            {structuresList.length} מבנים • 12 מערכות
          </span>
        </div>

        <div className="atlas3d-controls-scroll" style={{ padding: '10px 11px', display: 'flex', flexDirection: 'column', gap: 10 }}>
          {/* 1. GENDER TOGGLE + PREGNANCY >20W ANATOMICAL MODE */}
          <div className="atlas3d-card" style={{ background: 'rgba(15, 23, 42, 0.72)', border: '1px solid rgba(148, 163, 184, 0.16)', borderRadius: 10, padding: '9px 10px' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 7 }}>
              <span style={{ fontSize: '0.76rem', fontWeight: 800, color: '#e2e8f0', display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                <User size={13} className="text-sky" /> מודל גוף תלת-ממדי
              </span>
              <div className="segmented">
                <button
                  type="button"
                  className={gender === 'male' ? 'active' : ''}
                  onClick={() => handleGenderSwitch('male')}
                >
                  👨 זכר
                </button>
                <button
                  type="button"
                  className={gender === 'female' ? 'active' : ''}
                  onClick={() => handleGenderSwitch('female')}
                >
                  👩 נקבה
                </button>
              </div>
            </div>

            {/* Pregnancy >20 Weeks Toggle (Enabled for Female) */}
            {gender === 'female' && (
              <div style={{ marginBottom: 7 }}>
                <button
                  type="button"
                  onClick={() => setPregnant((v) => !v)}
                  style={{
                    width: '100%',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '6px 9px',
                    borderRadius: 8,
                    border: effectivePregnant ? '1px solid #ec4899' : '1px solid rgba(236, 72, 153, 0.3)',
                    background: effectivePregnant ? 'rgba(236, 72, 153, 0.24)' : 'rgba(236, 72, 153, 0.08)',
                    color: effectivePregnant ? '#fce7f3' : '#f9a8d4',
                    fontSize: '0.73rem',
                    fontWeight: 800,
                    fontFamily: 'inherit',
                    cursor: 'pointer',
                  }}
                >
                  <span>🤰 אנטומיית היריון מתקדם (&gt;20 שבועות)</span>
                  <span style={{ fontSize: '0.67rem', padding: '1px 6px', borderRadius: 99, background: effectivePregnant ? '#ec4899' : 'rgba(15,23,42,0.7)', color: '#fff' }}>
                    {effectivePregnant ? 'פעיל' : 'כבוי'}
                  </span>
                </button>
                {effectivePregnant && (
                  <div style={{ marginTop: 5, fontSize: '0.69rem', color: '#fbcfe8', background: 'rgba(131, 24, 67, 0.28)', borderRadius: 7, padding: '5px 8px', lineHeight: 1.4 }}>
                    {activeShowClinicalLens
                      ? 'הרחם ההריוני מועך אחורה את הווריד הנבוב התחתון (IVC)! יש להטות 15°–30° שמאלה או לבצע הסטת רחם ידנית שמאלה (LUD).'
                      : 'בהיריון מתקדם הרחם המוגדל עולה אל חלל הבטן, מרים את הסרעפת ויוצר לחץ אנטומי על הווריד הנבוב התחתון (Aortocaval Compression) בשכיבה על הגב.'}
                  </div>
                )}
              </div>
            )}

            <div
              style={{
                background: 'rgba(14, 165, 233, 0.08)',
                border: '1px solid rgba(56, 189, 248, 0.24)',
                borderRadius: 8,
                padding: '6px 8px',
                fontSize: '0.7rem',
                color: '#cbd5e1',
              }}
            >
              <div style={{ fontWeight: 800, color: '#7dd3fc', marginBottom: 3 }}>{dimorphism.title}</div>
              <ul style={{ paddingRight: 15, display: 'flex', flexDirection: 'column', gap: 2, margin: 0 }}>
                {dimorphism.bullets.map((pt, idx) => (
                  <li key={idx}>{pt}</li>
                ))}
              </ul>
            </div>
          </div>

          {/* 1B. GUIDED 3D ANATOMY & PHYSIOLOGY JOURNEYS (4 JOURNEYS, 31 STOPS) */}
          <div className="atlas3d-card" style={{ background: 'linear-gradient(135deg, rgba(14, 116, 144, 0.24), rgba(15, 23, 42, 0.85))', border: '1px solid rgba(56, 189, 248, 0.36)', borderRadius: 10, padding: '9px 10px' }}>
            <div style={{ fontSize: '0.76rem', fontWeight: 800, color: '#7dd3fc', marginBottom: 6, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                <Compass size={14} /> מסעות מודרכים ב-3D (31 תחנות)
              </span>
              {activeJourney && (
                <button
                  type="button"
                  onClick={handleExitJourney}
                  style={{
                    fontSize: '0.65rem',
                    fontWeight: 700,
                    padding: '1px 7px',
                    borderRadius: 99,
                    border: '1px solid rgba(248, 113, 113, 0.5)',
                    background: 'rgba(127, 29, 29, 0.35)',
                    color: '#fecaca',
                    cursor: 'pointer',
                    fontFamily: 'inherit',
                  }}
                >
                  צא ממסע
                </button>
              )}
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
              {GUIDED_3D_JOURNEYS.map((j) => {
                const isRunning = activeJourneyId === j.id;
                return (
                  <button
                    key={j.id}
                    type="button"
                    onClick={() => (isRunning ? handleExitJourney() : handleStartJourney(j.id))}
                    style={{
                      width: '100%',
                      padding: '6px 8px',
                      borderRadius: 8,
                      border: isRunning ? `1.5px solid ${j.color}` : '1px solid rgba(148, 163, 184, 0.2)',
                      background: isRunning ? `${j.color}28` : 'rgba(15, 23, 42, 0.72)',
                      color: '#f1f5f9',
                      textAlign: 'right',
                      fontFamily: 'inherit',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 7,
                    }}
                  >
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
                      <span style={{ fontSize: '0.95rem' }}>{j.icon}</span>
                      <span style={{ fontSize: '0.71rem', fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {j.titleHe}
                      </span>
                    </span>
                    <span style={{ fontSize: '0.64rem', color: isRunning ? '#fef08a' : '#94a3b8', flexShrink: 0, fontWeight: 700 }}>
                      {isRunning ? `תחנה ${journeyStopIdx + 1}/${j.stops.length}` : `${j.stops.length} תחנות`}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 2. PIN & IDENTIFY 3D/CT QUIZ + RAPID 3-ROUND DRILL LAUNCHER */}
          <div className="atlas3d-card" style={{ background: 'linear-gradient(135deg, rgba(30, 27, 75, 0.65), rgba(15, 23, 42, 0.85))', border: '1px solid rgba(250, 204, 21, 0.35)', borderRadius: 10, padding: '9px 10px' }}>
            <div style={{ fontSize: '0.76rem', fontWeight: 800, color: '#fde047', marginBottom: 6, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                <Target size={14} /> תרגול זיהוי מרחבי (3D + CT/MRI)
              </span>
              {quizState.active && (
                <span style={{ fontSize: '0.68rem', color: '#86efac' }}>
                  ניקוד: {quizState.score}/{quizState.attempts}
                </span>
              )}
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
              <button
                type="button"
                onClick={() => (quizState.active && quizState.mode === 'endless' ? stopQuizMode() : startQuizMode('endless'))}
                style={{
                  padding: '6px 7px',
                  borderRadius: 8,
                  border: quizState.active && quizState.mode === 'endless' ? '1px solid #facc15' : '1px solid rgba(250, 204, 21, 0.4)',
                  background: quizState.active && quizState.mode === 'endless' ? 'rgba(250, 204, 21, 0.28)' : 'rgba(250, 204, 21, 0.12)',
                  color: '#fef08a',
                  fontSize: '0.71rem',
                  fontWeight: 800,
                  fontFamily: 'inherit',
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 4,
                }}
              >
                <Target size={12} />
                <span>{quizState.active && quizState.mode === 'endless' ? 'סיים חידון' : 'חידון Pin & Identify'}</span>
              </button>
              <button
                type="button"
                onClick={() => startQuizMode('rapid3')}
                style={{
                  padding: '6px 7px',
                  borderRadius: 8,
                  border: quizState.active && quizState.mode === 'rapid3' ? '1px solid #38bdf8' : '1px solid rgba(56, 189, 248, 0.4)',
                  background: quizState.active && quizState.mode === 'rapid3' ? 'rgba(14, 165, 233, 0.3)' : 'rgba(14, 165, 233, 0.14)',
                  color: '#bae6fd',
                  fontSize: '0.71rem',
                  fontWeight: 800,
                  fontFamily: 'inherit',
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 4,
                }}
              >
                <Zap size={12} />
                <span>אתגר מהיר (3 סיבובים)</span>
              </button>
            </div>
          </div>

          {/* 3. 6 SYSTEM LAYER CONTROLS + QUICK PRESETS + FIXED EXPLODED 3D */}
          <div className="atlas3d-card" style={{ background: 'rgba(15, 23, 42, 0.72)', border: '1px solid rgba(148, 163, 184, 0.16)', borderRadius: 10, padding: '9px 10px' }}>
            <div style={{ fontSize: '0.77rem', fontWeight: 800, color: '#e2e8f0', marginBottom: 8, display: 'flex', alignItems: 'center', gap: 6 }}>
              <Sliders size={13} className="text-sky" />
              <span>6 שכבות תצוגה 3D (שקיפות 0–100%)</span>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              {systemsList.map((sys) => {
                const cfg = layerState[sys.id] || { visible: true, opacity: 1 };
                const pct = Math.round((cfg.visible ? cfg.opacity : 0) * 100);
                return (
                  <div
                    key={sys.id}
                    className="atlas3d-layer-row"
                    style={{
                      background: cfg.visible ? 'rgba(22, 34, 58, 0.85)' : 'rgba(15, 23, 42, 0.45)',
                      border: `1px solid ${cfg.visible ? 'rgba(148, 163, 184, 0.22)' : 'rgba(148, 163, 184, 0.1)'}`,
                      borderRadius: 8,
                      padding: '5px 8px',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 7, marginBottom: 3 }}>
                      <button
                        type="button"
                        onClick={() => handleToggleSystem(sys.id)}
                        title={cfg.visible ? 'הסתר שכבה' : 'הצג שכבה'}
                        style={{
                          background: cfg.visible ? 'rgba(56, 189, 248, 0.16)' : 'rgba(51, 65, 85, 0.5)',
                          border: `1px solid ${cfg.visible ? 'rgba(56, 189, 248, 0.45)' : 'rgba(148, 163, 184, 0.2)'}`,
                          color: cfg.visible ? '#7dd3fc' : '#64748b',
                          borderRadius: 6,
                          width: 22,
                          height: 22,
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          cursor: 'pointer',
                          flexShrink: 0,
                        }}
                      >
                        {cfg.visible ? <Eye size={12} /> : <EyeOff size={12} />}
                      </button>

                      <span
                        style={{
                          width: 9,
                          height: 9,
                          borderRadius: '50%',
                          background: sys.color || '#38bdf8',
                          boxShadow: cfg.visible ? `0 0 8px ${sys.color || '#38bdf8'}` : 'none',
                          flexShrink: 0,
                        }}
                      />

                      <span style={{ flex: 1, fontSize: '0.74rem', fontWeight: 700, color: cfg.visible ? '#f1f5f9' : '#64748b' }}>
                        {sys.nameHe || sys.id}
                      </span>

                      <span style={{ fontSize: '0.69rem', fontWeight: 700, color: '#94a3b8', minWidth: 32, textAlign: 'left' }}>
                        {pct}%
                      </span>
                    </div>

                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={pct}
                      onChange={(e) => handleOpacityChange(sys.id, Number(e.target.value))}
                      aria-label={`שקיפות ${sys.nameHe || sys.id}`}
                      style={{ width: '100%', accentColor: sys.color || '#38bdf8', cursor: 'pointer', height: 5 }}
                    />
                  </div>
                );
              })}
            </div>

            {/* 4 Quick Layer Preset Buttons */}
            <div style={{ marginTop: 8 }}>
              <div className="atlas3d-preset-grid" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 5 }}>
                <button
                  type="button"
                  className={`mini-chip ${activeLayerPreset === 'translucent_organs' && !exploded ? 'active' : ''}`}
                  onClick={() => applyLayerPreset('translucent_organs')}
                  style={{
                    justifyContent: 'center',
                    padding: '5px 6px',
                    fontSize: '0.7rem',
                    fontWeight: 700,
                    background: activeLayerPreset === 'translucent_organs' && !exploded ? 'rgba(14, 165, 233, 0.24)' : undefined,
                    borderColor: activeLayerPreset === 'translucent_organs' && !exploded ? '#38bdf8' : undefined,
                    color: activeLayerPreset === 'translucent_organs' && !exploded ? '#e0f2fe' : undefined,
                  }}
                >
                  עור שקוף + איברים
                </button>
                <button
                  type="button"
                  className={`mini-chip ${activeLayerPreset === 'skeleton_vascular' && !exploded ? 'active' : ''}`}
                  onClick={() => applyLayerPreset('skeleton_vascular')}
                  style={{
                    justifyContent: 'center',
                    padding: '5px 6px',
                    fontSize: '0.7rem',
                    fontWeight: 700,
                    background: activeLayerPreset === 'skeleton_vascular' && !exploded ? 'rgba(14, 165, 233, 0.24)' : undefined,
                    borderColor: activeLayerPreset === 'skeleton_vascular' && !exploded ? '#38bdf8' : undefined,
                    color: activeLayerPreset === 'skeleton_vascular' && !exploded ? '#e0f2fe' : undefined,
                  }}
                >
                  שלד וכלי דם
                </button>
                <button
                  type="button"
                  className={`mini-chip ${activeLayerPreset === 'full_muscular' && !exploded ? 'active' : ''}`}
                  onClick={() => applyLayerPreset('full_muscular')}
                  style={{
                    justifyContent: 'center',
                    padding: '5px 6px',
                    fontSize: '0.7rem',
                    fontWeight: 700,
                    background: activeLayerPreset === 'full_muscular' && !exploded ? 'rgba(14, 165, 233, 0.24)' : undefined,
                    borderColor: activeLayerPreset === 'full_muscular' && !exploded ? '#38bdf8' : undefined,
                    color: activeLayerPreset === 'full_muscular' && !exploded ? '#e0f2fe' : undefined,
                  }}
                >
                  שרירים מלאים
                </button>
                <button
                  type="button"
                  className={`mini-chip ${exploded ? 'active' : ''}`}
                  onClick={() => applyLayerPreset('exploded')}
                  style={{
                    justifyContent: 'center',
                    padding: '5px 6px',
                    fontSize: '0.7rem',
                    fontWeight: 800,
                    background: exploded ? 'rgba(168, 85, 247, 0.28)' : 'rgba(168, 85, 247, 0.1)',
                    borderColor: exploded ? '#c084fc' : 'rgba(192, 132, 252, 0.35)',
                    color: exploded ? '#f3e8ff' : '#d8b4fe',
                    gap: 4,
                  }}
                >
                  <Sparkles size={12} /> {exploded ? 'הרכב גוף חזרה' : 'פירוק 3D (Exploded)'}
                </button>
              </div>
            </div>
          </div>

          {/* 4. DISSECTION CONTROLS (ISOLATE / GHOST / HIDE / RESTORE) */}
          <div className="atlas3d-card" style={{ background: 'rgba(15, 23, 42, 0.72)', border: '1px solid rgba(148, 163, 184, 0.16)', borderRadius: 10, padding: '9px 10px' }}>
            <div style={{ fontSize: '0.76rem', fontWeight: 800, color: '#e2e8f0', marginBottom: 7, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                <Focus size={13} className="text-sky" /> כלי דיסקציה וביתור 3D
              </span>
              {selectedStructure && (
                <span style={{ fontSize: '0.65rem', color: '#7dd3fc', maxWidth: 110, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {selectedStructure.nameHe}
                </span>
              )}
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 5 }}>
              <button
                type="button"
                disabled={!selectedStructureId}
                onClick={handleToggleIsolate}
                style={{
                  padding: '6px 7px',
                  borderRadius: 7,
                  border: isolatedStructureId ? '1px solid #22d3ee' : '1px solid rgba(148, 163, 184, 0.24)',
                  background: isolatedStructureId ? 'rgba(6, 182, 212, 0.26)' : 'rgba(22, 34, 58, 0.8)',
                  color: isolatedStructureId ? '#cffafe' : '#cbd5e1',
                  fontSize: '0.7rem',
                  fontWeight: 700,
                  fontFamily: 'inherit',
                  cursor: selectedStructureId ? 'pointer' : 'not-allowed',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 4,
                }}
              >
                <Focus size={12} /> {isolatedStructureId ? 'בטל בידוד' : 'בודד מבנה'}
              </button>

              <button
                type="button"
                onClick={() => setGhostMode((v) => !v)}
                style={{
                  padding: '6px 7px',
                  borderRadius: 7,
                  border: ghostMode ? '1px solid #a78bfa' : '1px solid rgba(148, 163, 184, 0.24)',
                  background: ghostMode ? 'rgba(139, 92, 246, 0.26)' : 'rgba(22, 34, 58, 0.8)',
                  color: ghostMode ? '#ede9fe' : '#cbd5e1',
                  fontSize: '0.7rem',
                  fontWeight: 700,
                  fontFamily: 'inherit',
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 4,
                }}
              >
                <Ghost size={12} /> {ghostMode ? 'שקיפות רפאים פעילה' : 'מצב רוח רפאים'}
              </button>

              <button
                type="button"
                disabled={!selectedStructureId}
                onClick={handleHideSelected}
                style={{
                  padding: '6px 7px',
                  borderRadius: 7,
                  border: '1px solid rgba(248, 113, 113, 0.3)',
                  background: 'rgba(127, 29, 29, 0.25)',
                  color: '#fecaca',
                  fontSize: '0.7rem',
                  fontWeight: 700,
                  fontFamily: 'inherit',
                  cursor: selectedStructureId ? 'pointer' : 'not-allowed',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 4,
                }}
              >
                <EyeOff size={12} /> הסתר נבחר
              </button>

              <button
                type="button"
                disabled={hiddenStructureIds.length === 0}
                onClick={handleRestoreHidden}
                style={{
                  padding: '6px 7px',
                  borderRadius: 7,
                  border: hiddenStructureIds.length > 0 ? '1px solid #34d399' : '1px solid rgba(148, 163, 184, 0.16)',
                  background: hiddenStructureIds.length > 0 ? 'rgba(16, 185, 129, 0.22)' : 'rgba(15, 23, 42, 0.5)',
                  color: hiddenStructureIds.length > 0 ? '#a7f3d0' : '#64748b',
                  fontSize: '0.7rem',
                  fontWeight: 700,
                  fontFamily: 'inherit',
                  cursor: hiddenStructureIds.length > 0 ? 'pointer' : 'not-allowed',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 4,
                }}
              >
                <RotateCcw size={12} /> שחזר מוסתרים ({hiddenStructureIds.length})
              </button>
            </div>
          </div>

          {/* 5. REAL-TIME 3D WEBGL CROSS-SECTIONAL CLIPPING PLANES */}
          <div className="atlas3d-card" style={{ background: 'rgba(15, 23, 42, 0.72)', border: '1px solid rgba(148, 163, 184, 0.16)', borderRadius: 10, padding: '9px 10px' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 7 }}>
              <span style={{ fontSize: '0.76rem', fontWeight: 800, color: '#e2e8f0', display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                <Scissors size={13} className="text-sky" /> מישורי חתך 3D חיים (Clipping)
              </span>
              {isClippingActive && (
                <button
                  type="button"
                  onClick={() => setClippingPlanes(DEFAULT_CLIPPING)}
                  style={{
                    fontSize: '0.66rem',
                    fontWeight: 700,
                    padding: '2px 7px',
                    borderRadius: 99,
                    border: '1px solid rgba(56, 189, 248, 0.5)',
                    background: 'rgba(14, 165, 233, 0.2)',
                    color: '#bae6fd',
                    cursor: 'pointer',
                    fontFamily: 'inherit',
                  }}
                >
                  אפס חתך
                </button>
              )}
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              {[
                { key: 'axialPct', label: 'חתך צירי — Axial (Y)', color: '#38bdf8' },
                { key: 'sagittalPct', label: 'חתך סגיטלי — Sagittal (X)', color: '#a78bfa' },
                { key: 'coronalPct', label: 'חתך קורונלי — Coronal (Z)', color: '#34d399' },
              ].map((plane) => (
                <div key={plane.key}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.69rem', marginBottom: 2 }}>
                    <span style={{ color: '#cbd5e1', fontWeight: 600 }}>{plane.label}</span>
                    <span style={{ color: clippingPlanes[plane.key] < 100 ? plane.color : '#64748b', fontWeight: 700 }}>
                      {clippingPlanes[plane.key] === 100 ? 'מלא' : `${clippingPlanes[plane.key]}%`}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={5}
                    max={100}
                    value={clippingPlanes[plane.key]}
                    onChange={(e) =>
                      setClippingPlanes((prev) => ({ ...prev, [plane.key]: Number(e.target.value) }))
                    }
                    style={{ width: '100%', accentColor: plane.color, cursor: 'pointer', height: 5 }}
                  />
                </div>
              ))}
            </div>
          </div>

          {/* 6. PATHOLOGY OVERLAY SELECTOR (STRICTLY OPT-IN UNDER CLINICAL LENS!) */}
          {activeShowClinicalLens && (
            <div className="atlas3d-card" style={{ background: 'rgba(15, 23, 42, 0.72)', border: '1px solid rgba(239, 68, 68, 0.24)', borderRadius: 10, padding: '9px 10px' }}>
              <div style={{ fontSize: '0.76rem', fontWeight: 800, color: '#fca5a5', marginBottom: 7, display: 'flex', alignItems: 'center', gap: 5 }}>
                <ShieldAlert size={13} /> שכבות פתולוגיה וטראומה ב-3D + CT
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                {PATHOLOGY_OVERLAYS.map((p) => {
                  const active = effectivePathologyId === p.id;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => handleSelectPathology(p.id)}
                      style={{
                        padding: '4px 8px',
                        borderRadius: 99,
                        border: active ? `1px solid ${p.color}` : '1px solid rgba(148, 163, 184, 0.22)',
                        background: active ? `${p.color}30` : 'rgba(22, 34, 58, 0.78)',
                        color: active ? '#f8fafc' : '#cbd5e1',
                        fontSize: '0.68rem',
                        fontWeight: active ? 800 : 600,
                        fontFamily: 'inherit',
                        cursor: 'pointer',
                      }}
                    >
                      {p.shortHe}
                    </button>
                  );
                })}
              </div>

              {effectivePathologyId !== 'normal' && activePathology && (
                <div
                  style={{
                    marginTop: 8,
                    padding: '8px 9px',
                    borderRadius: 8,
                    background: 'rgba(127, 29, 29, 0.22)',
                    border: `1px solid ${activePathology.color}66`,
                    fontSize: '0.7rem',
                    color: '#fee2e2',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 4,
                  }}
                >
                  <div style={{ fontWeight: 800, color: '#fca5a5' }}>{activePathology.nameHe}</div>
                  <div style={{ lineHeight: 1.4 }}>{activePathology.summaryHe}</div>
                  {Array.isArray(activePathology.signsHe) && (
                    <ul style={{ margin: '2px 0', paddingRight: 15, display: 'flex', flexDirection: 'column', gap: 1 }}>
                      {activePathology.signsHe.map((s, idx) => (
                        <li key={idx}>{s}</li>
                      ))}
                    </ul>
                  )}
                  <div style={{ background: 'rgba(15, 23, 42, 0.65)', padding: '5px 7px', borderRadius: 6, color: '#fde68a', fontWeight: 700 }}>
                    🚑 דגש קליני: {activePathology.firstAidHe}
                  </div>
                  {(activePathology.relatedCaseId || activePathology.relatedEmergencyId) && (
                    <button
                      type="button"
                      onClick={() =>
                        activePathology.relatedCaseId
                          ? onJumpToCase?.(activePathology.relatedCaseId)
                          : onJumpToEmergency?.(activePathology.relatedEmergencyId)
                      }
                      style={{
                        marginTop: 2,
                        padding: '5px 8px',
                        borderRadius: 7,
                        border: '1px solid #f87171',
                        background: 'rgba(239, 68, 68, 0.25)',
                        color: '#fff',
                        fontSize: '0.7rem',
                        fontWeight: 800,
                        fontFamily: 'inherit',
                        cursor: 'pointer',
                      }}
                    >
                      תרגל תרחיש קליני זה ←
                    </button>
                  )}
                </div>
              )}
            </div>
          )}

          {/* 7. MICRO-ANATOMY ANIMATED CUTAWAY LAUNCHER */}
          <div className="atlas3d-card" style={{ background: 'rgba(15, 23, 42, 0.72)', border: '1px solid rgba(56, 189, 248, 0.24)', borderRadius: 10, padding: '9px 10px' }}>
            <div style={{ fontSize: '0.76rem', fontWeight: 800, color: '#7dd3fc', marginBottom: 7, display: 'flex', alignItems: 'center', gap: 5 }}>
              <Microscope size={14} /> חתכי מיקרו-אנטומיה מונפשים
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 5 }}>
              {CUTAWAY_LAUNCHERS.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setCutawayModalTab(c.id)}
                  style={{
                    padding: '6px 7px',
                    borderRadius: 8,
                    border: `1px solid ${c.color}55`,
                    background: `${c.color}18`,
                    color: '#f1f5f9',
                    fontSize: '0.71rem',
                    fontWeight: 700,
                    fontFamily: 'inherit',
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 5,
                  }}
                >
                  <span>{c.icon}</span>
                  <span>{c.label}</span>
                </button>
              ))}
            </div>
          </div>

          {/* 8. CAMERA PRESETS + AUTO-ROTATE 360° + LASER CT PLANE TOGGLE */}
          <div className="atlas3d-card" style={{ background: 'rgba(15, 23, 42, 0.72)', border: '1px solid rgba(148, 163, 184, 0.16)', borderRadius: 10, padding: '9px 10px' }}>
            <div style={{ fontSize: '0.76rem', fontWeight: 800, color: '#e2e8f0', marginBottom: 7, display: 'flex', alignItems: 'center', gap: 6 }}>
              <Camera size={13} className="text-sky" />
              <span>זוויות מצלמה ותצוגת לייזר</span>
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5, marginBottom: 8 }}>
              {cameraPresetsList.map((preset) => {
                const isActive = activeCameraPresetId === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    className="mini-chip"
                    onClick={() => handleSelectCameraPreset(preset)}
                    style={{
                      fontSize: '0.7rem',
                      padding: '4px 8px',
                      fontWeight: 700,
                      background: isActive ? 'rgba(14, 165, 233, 0.24)' : undefined,
                      borderColor: isActive ? '#38bdf8' : undefined,
                      color: isActive ? '#e0f2fe' : undefined,
                    }}
                  >
                    {preset.labelHe || preset.nameHe || preset.label || preset.id}
                  </button>
                );
              })}
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
              <button
                type="button"
                className={`icon-btn ${autoRotate ? 'active-toggle' : ''}`}
                onClick={() => setAutoRotate((v) => !v)}
                style={{ justifyContent: 'center', fontSize: '0.71rem', padding: '6px 7px' }}
              >
                <RotateCw size={13} />
                <span>סיבוב 360°</span>
              </button>

              <button
                type="button"
                className={`icon-btn ${showSlicePlane ? 'active-toggle' : ''}`}
                onClick={() => setShowSlicePlane((v) => !v)}
                style={{ justifyContent: 'center', fontSize: '0.71rem', padding: '6px 7px' }}
              >
                <Scan size={13} />
                <span>לייזר CT {showSlicePlane ? 'פעיל' : 'כבוי'}</span>
              </button>
            </div>
          </div>

          {/* 9. 3D PHYSIOLOGY ANIMATION CONTROLS (PURE RESTING HUMAN PHYSIOLOGY BY DEFAULT; LIVE SIMULATOR SYNC STRICTLY OPT-IN!) */}
          <div className="atlas3d-card" style={{ background: 'rgba(15, 23, 42, 0.72)', border: '1px solid rgba(148, 163, 184, 0.16)', borderRadius: 10, padding: '9px 10px' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6, marginBottom: 8 }}>
              <span style={{ fontSize: '0.75rem', fontWeight: 800, color: '#e2e8f0', display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                <HeartPulse size={13} style={{ color: '#f87171' }} /> פיזיולוגיה תקינה ב-3D
              </span>
              {activeShowClinicalLens ? (
                <button
                  type="button"
                  className={`mini-chip ${syncWithLivePatient ? 'active' : ''}`}
                  onClick={() => setSyncWithLivePatient((v) => !v)}
                  style={{
                    fontSize: '0.67rem',
                    fontWeight: 700,
                    padding: '3px 7px',
                    gap: 4,
                    background: syncWithLivePatient ? 'rgba(16, 185, 129, 0.2)' : 'rgba(245, 158, 11, 0.16)',
                    borderColor: syncWithLivePatient ? '#10b981' : '#f59e0b',
                    color: syncWithLivePatient ? '#a7f3d0' : '#fde68a',
                  }}
                >
                  <Link2 size={11} />
                  <span>{syncWithLivePatient ? 'מסונכרן לסימולטור' : 'סנכרן לסימולטור'}</span>
                </button>
              ) : (
                <span style={{ fontSize: '0.65rem', color: '#86efac', fontWeight: 700 }}>
                  מנוחה / מאמץ
                </span>
              )}
            </div>

            {!isLiveSyncEnabled && (
              <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', marginBottom: 8 }}>
                {PURE_ACTIVITY_PRESETS.map((pr) => {
                  const isMatch = manualHr === pr.hr && manualRr === pr.rr;
                  return (
                    <button
                      key={pr.id}
                      type="button"
                      className={`mini-chip ${isMatch ? 'on' : ''}`}
                      onClick={() => {
                        setSyncWithLivePatient(false);
                        setManualHr(pr.hr);
                        setManualRr(pr.rr);
                      }}
                      style={{ fontSize: '0.64rem', padding: '2px 7px' }}
                    >
                      {pr.label}
                    </button>
                  );
                })}
              </div>
            )}

            <div style={{ marginBottom: 8 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.71rem', marginBottom: 3 }}>
                <span style={{ color: '#cbd5e1', fontWeight: 700 }}>❤️ דופק הלב (HR)</span>
                <strong style={{ color: hrBadgeColor }}>{effectiveHr} BPM</strong>
              </div>
              <input
                type="range"
                min={45}
                max={180}
                value={effectiveHr}
                onChange={(e) => {
                  setSyncWithLivePatient(false);
                  setManualHr(Number(e.target.value));
                }}
                style={{ width: '100%', accentColor: hrBadgeColor, cursor: 'pointer', height: 5 }}
              />
            </div>

            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.71rem', marginBottom: 3 }}>
                <span style={{ color: '#cbd5e1', fontWeight: 700 }}>🫁 קצב נשימה (RR)</span>
                <strong style={{ color: rrBadgeColor }}>{effectiveRr} נשימות/דק׳</strong>
              </div>
              <input
                type="range"
                min={8}
                max={44}
                value={effectiveRr}
                onChange={(e) => {
                  setSyncWithLivePatient(false);
                  setManualRr(Number(e.target.value));
                }}
                style={{ width: '100%', accentColor: rrBadgeColor, cursor: 'pointer', height: 5 }}
              />
            </div>
          </div>

          {/* 10. 12 BIOLOGICAL ORGAN SYSTEMS FILTER + LIVE SEARCH ACROSS ALL 112 STRUCTURES */}
          <div className="atlas3d-card atlas3d-search-box" style={{ background: 'rgba(15, 23, 42, 0.72)', border: '1px solid rgba(148, 163, 184, 0.16)', borderRadius: 10, padding: '9px 10px' }}>
            <div style={{ fontSize: '0.76rem', fontWeight: 800, color: '#e2e8f0', marginBottom: 6, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <Search size={13} className="text-sky" />
                <span>חיפוש וסינון לפי 12 מערכות</span>
              </span>
              <span style={{ fontSize: '0.67rem', color: '#7dd3fc', fontWeight: 700 }}>
                {filteredStructures.length}/{structuresList.length}
              </span>
            </div>

            {activeOrganSystemId !== 'all' && ORGAN_SYSTEMS_MAP?.[activeOrganSystemId] && (
              <button
                type="button"
                onClick={() => openArticleDrawer('system', activeOrganSystemId)}
                style={{
                  width: '100%',
                  marginBottom: 7,
                  padding: '6px 9px',
                  borderRadius: 8,
                  border: `1px solid ${ORGAN_SYSTEMS_MAP[activeOrganSystemId].color || '#38bdf8'}66`,
                  background: `${ORGAN_SYSTEMS_MAP[activeOrganSystemId].color || '#38bdf8'}20`,
                  color: '#f8fafc',
                  fontSize: '0.72rem',
                  fontWeight: 800,
                  fontFamily: 'inherit',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 6,
                }}
              >
                <BookMarked size={13} />
                <span>📚 פרק מערכת מלא: {ORGAN_SYSTEMS_MAP[activeOrganSystemId].nameHe}</span>
              </button>
            )}

            {/* 12 Biological Organ System Filter Chips */}
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, marginBottom: 7 }}>
              <button
                type="button"
                onClick={() => setActiveOrganSystemId('all')}
                style={{
                  padding: '2.5px 7px',
                  borderRadius: 99,
                  fontSize: '0.64rem',
                  fontWeight: activeOrganSystemId === 'all' ? 800 : 600,
                  fontFamily: 'inherit',
                  cursor: 'pointer',
                  border: activeOrganSystemId === 'all' ? '1px solid #38bdf8' : '1px solid rgba(148, 163, 184, 0.2)',
                  background: activeOrganSystemId === 'all' ? 'rgba(14, 165, 233, 0.24)' : 'rgba(22, 34, 58, 0.72)',
                  color: activeOrganSystemId === 'all' ? '#e0f2fe' : '#cbd5e1',
                }}
              >
                הכל ({structuresList.length})
              </button>
              {ORGAN_SYSTEMS.map((os) => {
                const active = activeOrganSystemId === os.id;
                return (
                  <button
                    key={os.id}
                    type="button"
                    onClick={() => setActiveOrganSystemId(active ? 'all' : os.id)}
                    title={os.nameEn}
                    style={{
                      padding: '2.5px 6px',
                      borderRadius: 99,
                      fontSize: '0.63rem',
                      fontWeight: active ? 800 : 600,
                      fontFamily: 'inherit',
                      cursor: 'pointer',
                      border: active ? `1px solid ${os.color}` : '1px solid rgba(148, 163, 184, 0.18)',
                      background: active ? `${os.color}28` : 'rgba(22, 34, 58, 0.65)',
                      color: active ? '#f8fafc' : '#cbd5e1',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 3,
                    }}
                  >
                    <span>{os.icon}</span>
                    <span>{os.nameHe.replace(/^מערכת ה?|^המערכת ה?/, '')}</span>
                  </button>
                );
              })}
            </div>

            <div style={{ position: 'relative', marginBottom: 7 }}>
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="חפש בעברית, אנגלית או לטינית (112 מבנים)..."
                style={{
                  width: '100%',
                  background: 'rgba(9, 15, 29, 0.92)',
                  border: '1px solid rgba(56, 189, 248, 0.3)',
                  borderRadius: 8,
                  padding: '6px 10px 6px 28px',
                  color: '#f1f5f9',
                  fontSize: '0.74rem',
                  fontFamily: 'inherit',
                  outline: 'none',
                }}
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  title="נקה חיפוש"
                  style={{
                    position: 'absolute',
                    left: 6,
                    top: '50%',
                    transform: 'translateY(-50%)',
                    background: 'transparent',
                    border: 'none',
                    color: '#94a3b8',
                    cursor: 'pointer',
                    display: 'flex',
                  }}
                >
                  <X size={13} />
                </button>
              )}
            </div>

            <div
              className="atlas3d-search-results"
              style={{
                maxHeight: 225,
                overflowY: 'auto',
                display: 'flex',
                flexDirection: 'column',
                gap: 4,
              }}
            >
              {filteredStructures.length === 0 ? (
                <div style={{ fontSize: '0.73rem', color: '#64748b', textAlign: 'center', padding: '12px 4px' }}>
                  לא נמצאו מבנים תואמים ל-&quot;{searchQuery}&quot;
                </div>
              ) : (
                filteredStructures.map((item) => {
                  const sId = item.systemId || item.system;
                  const sys = systemsById[sId];
                  const orgSys = ORGAN_SYSTEMS_MAP?.[item.organSystemId];
                  const isSel = selectedStructureId === item.id;
                  const isHidden = hiddenStructureIds.includes(item.id);
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleFocusStructure(item.id)}
                      onMouseEnter={() => setHoveredStructureId(item.id)}
                      onMouseLeave={() => setHoveredStructureId(null)}
                      style={{
                        width: '100%',
                        background: isSel ? 'rgba(56, 189, 248, 0.2)' : 'rgba(22, 34, 58, 0.72)',
                        border: `1px solid ${isSel ? '#38bdf8' : 'rgba(148, 163, 184, 0.14)'}`,
                        borderRadius: 7,
                        padding: '5px 8px',
                        color: isHidden ? '#64748b' : '#f1f5f9',
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        gap: 7,
                        textAlign: 'right',
                        fontFamily: 'inherit',
                        transition: 'all 0.14s',
                        opacity: isHidden ? 0.55 : 1,
                      }}
                    >
                      <span
                        style={{
                          width: 8,
                          height: 8,
                          borderRadius: '50%',
                          background: orgSys?.color || sys?.color || '#38bdf8',
                          flexShrink: 0,
                        }}
                      />
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ fontSize: '0.74rem', fontWeight: 700, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                          {item.nameHe}
                        </div>
                        <div style={{ fontSize: '0.64rem', color: '#94a3b8', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                          {item.latin || item.nameEn}
                        </div>
                      </div>
                      {item.regionHe && (
                        <span
                          style={{
                            fontSize: '0.61rem',
                            color: '#7dd3fc',
                            background: 'rgba(14, 165, 233, 0.12)',
                            borderRadius: 5,
                            padding: '1px 5px',
                            flexShrink: 0,
                          }}
                        >
                          {item.regionHe}
                        </span>
                      )}
                    </button>
                  );
                })
              )}
            </div>
          </div>
        </div>
      </aside>

      {/* ====================================================================
          CENTER COLUMN: IMMERSIVE 3D VIEWPORT + TOP HUD + GUIDED 3D JOURNEYS + QUIZ BANNER + KEY ORGANS BAR
          ==================================================================== */}
      <section className="panel atlas3d-viewport-col" style={{ display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
        {/* TOP HUD BADGE & ACTION BAR */}
        <div
          className="atlas3d-hud-top"
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 8,
            padding: '8px 12px',
            background: 'rgba(9, 16, 32, 0.92)',
            borderBottom: '1px solid rgba(148, 163, 184, 0.16)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
            <span
              style={{
                fontSize: '0.73rem',
                fontWeight: 800,
                padding: '3px 9px',
                borderRadius: 99,
                background: 'rgba(56, 189, 248, 0.16)',
                border: '1px solid rgba(56, 189, 248, 0.35)',
                color: '#bae6fd',
              }}
            >
              {gender === 'female' ? (effectivePregnant ? '🤰 מודל נקבה (היריון >20w)' : '👩 מודל נקבה 3D') : '👨 מודל זכר 3D'}
            </span>

            <span
              style={{
                fontSize: '0.73rem',
                fontWeight: 800,
                padding: '3px 9px',
                borderRadius: 99,
                background: 'rgba(239, 68, 68, 0.14)',
                border: `1px solid ${hrBadgeColor}66`,
                color: hrBadgeColor,
                display: 'inline-flex',
                alignItems: 'center',
                gap: 4,
              }}
            >
              <HeartPulse size={12} /> {effectiveHr} BPM
            </span>

            <span
              style={{
                fontSize: '0.73rem',
                fontWeight: 700,
                padding: '3px 9px',
                borderRadius: 99,
                background: 'rgba(14, 165, 233, 0.14)',
                border: `1px solid ${rrBadgeColor}55`,
                color: rrBadgeColor,
                display: 'inline-flex',
                alignItems: 'center',
                gap: 4,
              }}
            >
              <Wind size={12} /> {effectiveRr}/דק׳
            </span>

            {activeShowClinicalLens && effectivePathologyId !== 'normal' && activePathology && (
              <span
                style={{
                  fontSize: '0.71rem',
                  fontWeight: 800,
                  padding: '3px 9px',
                  borderRadius: 99,
                  background: `${activePathology.color}28`,
                  border: `1px solid ${activePathology.color}`,
                  color: '#fef2f2',
                }}
              >
                ⚠️ {activePathology.shortHe}
              </span>
            )}

            {isClippingActive && (
              <span
                style={{
                  fontSize: '0.71rem',
                  fontWeight: 800,
                  padding: '3px 8px',
                  borderRadius: 99,
                  background: 'rgba(16, 185, 129, 0.2)',
                  border: '1px solid #34d399',
                  color: '#a7f3d0',
                }}
              >
                ✂️ חתך 3D פעיל
              </span>
            )}

            {exploded && (
              <span
                style={{
                  fontSize: '0.71rem',
                  fontWeight: 800,
                  padding: '3px 9px',
                  borderRadius: 99,
                  background: 'rgba(168, 85, 247, 0.24)',
                  border: '1px solid #c084fc',
                  color: '#f3e8ff',
                }}
              >
                ✨ פירוק 3D פעיל
              </span>
            )}

            {showSlicePlane && (
              <span
                style={{
                  fontSize: '0.71rem',
                  fontWeight: 700,
                  padding: '3px 8px',
                  borderRadius: 99,
                  background: 'rgba(6, 182, 212, 0.14)',
                  border: '1px solid rgba(34, 211, 238, 0.36)',
                  color: '#67e8f9',
                }}
              >
                CT {Math.round(sliceHeightPct)}%
                {nearestAxialLevel?.titleHe ? ` • ${nearestAxialLevel.titleHe}` : ''}
              </span>
            )}
          </div>

          {/* v4.0 Pure Anatomy Toolbar: Guided 3D Journeys + Compare Studio + Opt-In Clinical Lens */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
            <button
              type="button"
              className={`mini-chip ${activeJourney || journeyPickerOpen ? 'on' : ''}`}
              onClick={() => setJourneyPickerOpen((v) => !v)}
              style={{
                fontSize: '0.72rem',
                fontWeight: 800,
                padding: '4px 9px',
                gap: 5,
                borderColor: activeJourney || journeyPickerOpen ? '#38bdf8' : 'rgba(56, 189, 248, 0.45)',
                background: activeJourney || journeyPickerOpen ? 'rgba(14, 165, 233, 0.28)' : 'rgba(14, 165, 233, 0.14)',
                color: '#e0f2fe',
              }}
            >
              <Compass size={13} />
              <span>🗺️ מסעות מודרכים ({GUIDED_3D_JOURNEYS.length})</span>
            </button>

            <button
              type="button"
              className="mini-chip"
              onClick={handleOpenCompare}
              style={{
                fontSize: '0.72rem',
                fontWeight: 800,
                padding: '4px 9px',
                gap: 5,
                borderColor: 'rgba(129, 140, 248, 0.5)',
                background: 'rgba(99, 102, 241, 0.18)',
                color: '#e0e7ff',
              }}
            >
              <Scale size={13} />
              <span>⚖️ השוואה צד-לצד (10)</span>
            </button>

            <button
              type="button"
              className={`mini-chip ${activeShowClinicalLens ? 'on' : ''}`}
              aria-pressed={activeShowClinicalLens}
              onClick={() => handleToggleClinicalLens()}
              title="עדשה קלינית אופציונלית (כבויה כברירת מחדל) — מוסיפה שכבות פתולוגיה והקשר חירום רק בהפעלה יזומה"
              style={{
                fontSize: '0.7rem',
                fontWeight: 700,
                padding: '4px 9px',
                gap: 4,
                borderColor: activeShowClinicalLens ? '#f59e0b' : 'rgba(148, 163, 184, 0.28)',
                background: activeShowClinicalLens ? 'rgba(245, 158, 11, 0.22)' : 'rgba(15, 23, 42, 0.65)',
                color: activeShowClinicalLens ? '#fde68a' : '#94a3b8',
              }}
            >
              <Link2 size={12} />
              <span>🔗 עדשה קלינית {activeShowClinicalLens ? 'פעילה' : 'כבויה'}</span>
            </button>
          </div>
        </div>

        {/* GUIDED 3D JOURNEYS PICKER DRAWER */}
        {journeyPickerOpen && (
          <div
            style={{
              padding: '10px 12px',
              background: 'linear-gradient(135deg, rgba(12, 25, 48, 0.96), rgba(15, 23, 42, 0.96))',
              borderBottom: '1px solid rgba(56, 189, 248, 0.35)',
              display: 'flex',
              flexDirection: 'column',
              gap: 8,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <strong style={{ fontSize: '0.8rem', color: '#7dd3fc' }}>
                🗺️ בחר מסע אנטומי-פיזיולוגי מודרך ב-3D (הטסת מצלמה אוטומטית בכל תחנה):
              </strong>
              <button
                type="button"
                className="mini-chip"
                onClick={() => setJourneyPickerOpen(false)}
                style={{ fontSize: '0.68rem' }}
              >
                <X size={12} /> סגור
              </button>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: 7 }}>
              {GUIDED_3D_JOURNEYS.map((j) => {
                const isRunning = activeJourneyId === j.id;
                return (
                  <button
                    key={j.id}
                    type="button"
                    onClick={() => handleStartJourney(j.id)}
                    style={{
                      textAlign: 'right',
                      padding: '8px 10px',
                      borderRadius: 9,
                      border: isRunning ? `1.5px solid ${j.color}` : '1px solid rgba(148, 163, 184, 0.22)',
                      background: isRunning ? `${j.color}26` : 'rgba(15, 23, 42, 0.85)',
                      color: '#f1f5f9',
                      cursor: 'pointer',
                      fontFamily: 'inherit',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 3,
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
                      <strong style={{ fontSize: '0.76rem', color: '#f8fafc' }}>
                        {j.icon} {j.titleHe}
                      </strong>
                    </div>
                    <div style={{ fontSize: '0.68rem', color: '#cbd5e1', lineHeight: 1.38 }}>
                      {j.subtitleHe}
                    </div>
                    <div style={{ fontSize: '0.65rem', color: j.color, fontWeight: 800, marginTop: 2 }}>
                      {j.stops.length} תחנות • ~{j.estimatedMin} דק׳
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* BUILT-IN PIN & IDENTIFY QUIZ / RAPID 3-ROUND DRILL BANNER */}
        {quizState.active && (
          <div
            style={{
              padding: '10px 14px',
              background: quizState.completedSummary
                ? 'linear-gradient(90deg, rgba(6, 78, 59, 0.92), rgba(15, 23, 42, 0.95))'
                : 'linear-gradient(90deg, rgba(49, 46, 129, 0.92), rgba(15, 23, 42, 0.95))',
              borderBottom: '1px solid rgba(250, 204, 21, 0.45)',
              display: 'flex',
              flexDirection: 'column',
              gap: 6,
            }}
          >
            {quizState.completedSummary ? (
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <Trophy size={22} style={{ color: '#facc15' }} />
                  <div>
                    <div style={{ fontSize: '0.88rem', fontWeight: 800, color: '#fef08a' }}>
                      סיימת את אתגר השליפה המהיר! ציון: {quizState.completedSummary.score}/{quizState.completedSummary.maxRounds} ({quizState.completedSummary.pct}%)
                    </div>
                    <div style={{ fontSize: '0.72rem', color: '#a7f3d0' }}>
                      זמן: {quizState.completedSummary.durationSec} שניות • הנתונים נשמרו במפת השליטה שלך!
                    </div>
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 6 }}>
                  <button
                    type="button"
                    onClick={() => startQuizMode('rapid3')}
                    style={{
                      padding: '5px 11px',
                      borderRadius: 8,
                      border: '1px solid #38bdf8',
                      background: 'rgba(14, 165, 233, 0.25)',
                      color: '#e0f2fe',
                      fontSize: '0.74rem',
                      fontWeight: 800,
                      fontFamily: 'inherit',
                      cursor: 'pointer',
                    }}
                  >
                    סיבוב נוסף ⚡
                  </button>
                  <button
                    type="button"
                    onClick={stopQuizMode}
                    style={{
                      padding: '5px 11px',
                      borderRadius: 8,
                      border: '1px solid rgba(148, 163, 184, 0.35)',
                      background: 'rgba(30, 41, 59, 0.8)',
                      color: '#cbd5e1',
                      fontSize: '0.74rem',
                      fontWeight: 700,
                      fontFamily: 'inherit',
                      cursor: 'pointer',
                    }}
                  >
                    סגור
                  </button>
                </div>
              </div>
            ) : (
              <>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span
                      style={{
                        fontSize: '0.7rem',
                        fontWeight: 800,
                        padding: '2px 8px',
                        borderRadius: 99,
                        background: 'rgba(250, 204, 21, 0.22)',
                        border: '1px solid #facc15',
                        color: '#fef08a',
                      }}
                    >
                      {quizState.mode === 'rapid3'
                        ? `⚡ סיבוב ${Math.min(quizState.round + 1, quizState.maxRounds)}/${quizState.maxRounds}`
                        : '🎯 חידון Pin & Identify'}
                    </span>
                    <span style={{ fontSize: '0.84rem', fontWeight: 800, color: '#f8fafc' }}>
                      {quizState.target?.activePrompt}
                    </span>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <span style={{ fontSize: '0.72rem', fontWeight: 700, color: '#86efac' }}>
                      רצף: 🔥 {quizState.streak}
                    </span>
                    <button
                      type="button"
                      onClick={handleRevealQuizTarget}
                      style={{
                        padding: '3px 8px',
                        borderRadius: 7,
                        border: '1px solid rgba(56, 189, 248, 0.45)',
                        background: 'rgba(14, 165, 233, 0.2)',
                        color: '#bae6fd',
                        fontSize: '0.69rem',
                        fontWeight: 700,
                        fontFamily: 'inherit',
                        cursor: 'pointer',
                      }}
                    >
                      💡 רמז / מרכז
                    </button>
                    <button
                      type="button"
                      onClick={handleNextQuizQuestion}
                      style={{
                        padding: '3px 8px',
                        borderRadius: 7,
                        border: '1px solid rgba(148, 163, 184, 0.35)',
                        background: 'rgba(30, 41, 59, 0.8)',
                        color: '#e2e8f0',
                        fontSize: '0.69rem',
                        fontWeight: 700,
                        fontFamily: 'inherit',
                        cursor: 'pointer',
                      }}
                    >
                      דלג ←
                    </button>
                    <button
                      type="button"
                      onClick={stopQuizMode}
                      style={{
                        padding: '3px 7px',
                        borderRadius: 7,
                        border: '1px solid rgba(248, 113, 113, 0.45)',
                        background: 'rgba(127, 29, 29, 0.45)',
                        color: '#fecaca',
                        fontSize: '0.69rem',
                        fontWeight: 700,
                        fontFamily: 'inherit',
                        cursor: 'pointer',
                      }}
                    >
                      ✕ סיים
                    </button>
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 6, fontSize: '0.71rem' }}>
                  <span style={{ color: '#cbd5e1' }}>
                    {quizState.target?.hint} • לחץ על המבנה במודל ה-3D או בחתך ה-CT/MRI!
                  </span>

                  {quizState.feedback && (
                    <span
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 5,
                        padding: '2px 9px',
                        borderRadius: 99,
                        fontWeight: 800,
                        background: quizState.feedback.correct ? 'rgba(16, 185, 129, 0.22)' : 'rgba(239, 68, 68, 0.24)',
                        border: quizState.feedback.correct ? '1px solid #34d399' : '1px solid #f87171',
                        color: quizState.feedback.correct ? '#a7f3d0' : '#fecaca',
                      }}
                    >
                      {quizState.feedback.correct ? (
                        <>
                          <CheckCircle2 size={13} /> מדויק! ({quizState.feedback.expectedNameHe})
                        </>
                      ) : (
                        <>
                          <XCircle size={13} /> סימנת: {quizState.feedback.clickedNameHe} — נסה שוב או לחץ רמז!
                        </>
                      )}
                    </span>
                  )}
                </div>
              </>
            )}
          </div>
        )}

        {/* MAIN 3D VIEWPORT */}
        <div style={{ flex: 1, minHeight: activeJourney ? 430 : 590, position: 'relative' }}>
          <Atlas3DViewport
            gender={gender}
            pregnant={effectivePregnant}
            layerState={layerState}
            exploded={exploded}
            sliceHeightPct={sliceHeightPct}
            showSlicePlane={showSlicePlane}
            clippingPlanes={clippingPlanes}
            pathologyId={effectivePathologyId}
            isolatedStructureId={isolatedStructureId}
            ghostMode={ghostMode}
            hiddenStructureIds={hiddenStructureIds}
            pinQuizTargetId={quizState.active && !quizState.completedSummary ? quizState.target?.structureId : null}
            cameraTargetReq={cameraTargetReq}
            selectedStructureId={selectedStructureId}
            hoveredStructureId={hoveredStructureId}
            hr={effectiveHr}
            rr={effectiveRr}
            autoRotate={autoRotate}
            onSelectStructure={handleSelectFromViewport}
            onHoverStructure={setHoveredStructureId}
          />
        </div>

        {/* DOCKED GUIDED 3D JOURNEY PLAYER CARD */}
        {activeJourney && currentJourneyStop && (
          <div
            style={{
              padding: '11px 13px',
              background: 'linear-gradient(135deg, rgba(12, 24, 48, 0.98), rgba(15, 23, 42, 0.98))',
              borderTop: `2px solid ${activeJourney.color || '#38bdf8'}`,
              display: 'flex',
              flexDirection: 'column',
              gap: 8,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 7, flexWrap: 'wrap' }}>
                <span
                  style={{
                    fontSize: '0.7rem',
                    fontWeight: 800,
                    padding: '2px 9px',
                    borderRadius: 99,
                    background: `${activeJourney.color}28`,
                    border: `1px solid ${activeJourney.color}`,
                    color: '#f8fafc',
                  }}
                >
                  {activeJourney.icon} תחנה {journeyStopIdx + 1} מתוך {activeJourney.stops.length}
                </span>
                <strong style={{ fontSize: '0.84rem', color: '#f8fafc' }}>
                  {currentJourneyStop.titleHe}
                </strong>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: 5, flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="mini-chip"
                  disabled={journeyStopIdx <= 0}
                  onClick={() => {
                    setJourneyAutoTour(false);
                    focusJourneyStop(activeJourney, journeyStopIdx - 1);
                  }}
                  style={{ opacity: journeyStopIdx <= 0 ? 0.45 : 1 }}
                >
                  <ChevronRight size={13} /> הקודם
                </button>
                <button
                  type="button"
                  className="mini-chip"
                  disabled={journeyStopIdx >= activeJourney.stops.length - 1}
                  onClick={() => {
                    setJourneyAutoTour(false);
                    focusJourneyStop(activeJourney, journeyStopIdx + 1);
                  }}
                  style={{ opacity: journeyStopIdx >= activeJourney.stops.length - 1 ? 0.45 : 1 }}
                >
                  הבא <ChevronLeft size={13} />
                </button>
                <button
                  type="button"
                  className={`mini-chip ${journeyAutoTour ? 'on' : ''}`}
                  onClick={() => setJourneyAutoTour((v) => !v)}
                  style={{
                    borderColor: journeyAutoTour ? '#34d399' : 'rgba(56, 189, 248, 0.45)',
                    background: journeyAutoTour ? 'rgba(16, 185, 129, 0.25)' : 'rgba(14, 165, 233, 0.16)',
                    color: journeyAutoTour ? '#a7f3d0' : '#bae6fd',
                  }}
                >
                  {journeyAutoTour ? <Pause size={12} /> : <Play size={12} />}
                  <span>{journeyAutoTour ? 'השהה סיור' : 'סיור אוטומטי (8 שנ׳)'}</span>
                </button>
                <button
                  type="button"
                  className="mini-chip"
                  onClick={handleExitJourney}
                  style={{
                    borderColor: 'rgba(248, 113, 113, 0.45)',
                    background: 'rgba(127, 29, 29, 0.3)',
                    color: '#fecaca',
                  }}
                >
                  <X size={12} /> יציאה
                </button>
              </div>
            </div>

            {/* Step Dots Navigation */}
            <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
              {activeJourney.stops.map((st, idx) => (
                <button
                  key={st.step}
                  type="button"
                  onClick={() => {
                    setJourneyAutoTour(false);
                    focusJourneyStop(activeJourney, idx);
                  }}
                  title={st.titleHe}
                  style={{
                    minWidth: 24,
                    height: 20,
                    padding: '0 6px',
                    borderRadius: 99,
                    border: idx === journeyStopIdx ? `1px solid ${activeJourney.color}` : '1px solid rgba(148, 163, 184, 0.22)',
                    background: idx === journeyStopIdx ? activeJourney.color : idx < journeyStopIdx ? `${activeJourney.color}33` : 'rgba(30, 41, 59, 0.7)',
                    color: idx === journeyStopIdx ? '#0f172a' : '#cbd5e1',
                    fontSize: '0.67rem',
                    fontWeight: 800,
                    cursor: 'pointer',
                    fontFamily: 'inherit',
                  }}
                >
                  {idx + 1}
                </button>
              ))}
            </div>

            {currentJourneyStop.metrics && (
              <div
                style={{
                  fontSize: '0.71rem',
                  fontWeight: 700,
                  color: '#67e8f9',
                  background: 'rgba(6, 182, 212, 0.14)',
                  border: '1px solid rgba(34, 211, 238, 0.35)',
                  borderRadius: 7,
                  padding: '4px 9px',
                }}
              >
                📊 {currentJourneyStop.metrics}
              </div>
            )}

            <p style={{ margin: 0, fontSize: '0.78rem', color: '#e2e8f0', lineHeight: 1.55 }}>
              {currentJourneyStop.narrative}
            </p>

            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
              <div
                style={{
                  flex: 1,
                  minWidth: 220,
                  fontSize: '0.73rem',
                  color: '#fef08a',
                  background: 'rgba(234, 179, 8, 0.12)',
                  border: '1px solid rgba(250, 204, 21, 0.35)',
                  borderRadius: 8,
                  padding: '6px 9px',
                  lineHeight: 1.4,
                }}
              >
                <strong>💡 עיקרון מפתח: </strong>
                {currentJourneyStop.keyConcept}
              </div>

              <button
                type="button"
                className="primary-btn"
                onClick={() => openArticleDrawer('structure', currentJourneyStop.structureId)}
                style={{
                  padding: '7px 12px',
                  fontSize: '0.74rem',
                  background: 'linear-gradient(135deg, #0ea5e9, #2563eb)',
                  flexShrink: 0,
                }}
              >
                <BookOpen size={13} />
                <span>📖 מאמר עומק על תחנה זו</span>
              </button>
            </div>
          </div>
        )}

        {/* BOTTOM QUICK-SELECT BAR FOR KEY ORGANS */}
        <div
          className="atlas3d-quickbar"
          style={{
            padding: '8px 11px',
            background: 'rgba(9, 16, 32, 0.94)',
            borderTop: '1px solid rgba(148, 163, 184, 0.16)',
            display: 'flex',
            alignItems: 'center',
            gap: 6,
            flexWrap: 'wrap',
          }}
        >
          <span style={{ fontSize: '0.71rem', fontWeight: 800, color: '#94a3b8', marginLeft: 3 }}>
            מיקוד מהיר:
          </span>
          {quickOrgans.map((org) => {
            const isActive = selectedStructureId === org.structureId;
            return (
              <button
                key={org.key}
                type="button"
                className="mini-chip"
                onClick={() => handleFocusStructure(org.structureId)}
                onMouseEnter={() => setHoveredStructureId(org.structureId)}
                onMouseLeave={() => setHoveredStructureId(null)}
                style={{
                  fontSize: '0.72rem',
                  fontWeight: 700,
                  padding: '4px 9px',
                  gap: 5,
                  background: isActive ? 'rgba(14, 165, 233, 0.25)' : 'rgba(22, 34, 58, 0.85)',
                  borderColor: isActive ? '#38bdf8' : 'rgba(148, 163, 184, 0.2)',
                  color: isActive ? '#e0f2fe' : '#cbd5e1',
                }}
              >
                <span>{org.icon}</span>
                <span>{org.label}</span>
              </button>
            );
          })}
        </div>
      </section>

      {/* ====================================================================
          LEFT COLUMN (RTL 3rd): AXIAL CT/MRI SLICE VIEWER + 112-STRUCTURE PURE TEXTBOOK ENCYCLOPEDIA
          ==================================================================== */}
      <aside className="atlas3d-inspector-col" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        {/* TOP PANEL: SYNCHRONIZED BIDIRECTIONAL AXIAL CT/MRI SLICE VIEWER */}
        <div className="panel atlas3d-axial-panel" style={{ overflow: 'hidden' }}>
          <AxialSliceViewer
            sliceHeightPct={sliceHeightPct}
            onChangeSliceHeightPct={setSliceHeightPct}
            selectedStructureId={selectedStructureId}
            hoveredStructureId={hoveredStructureId}
            onSelectStructure={handleSelectFromSlice}
            onHoverStructure={setHoveredStructureId}
            gender={gender}
            pregnant={effectivePregnant}
            pathologyId={effectivePathologyId}
            quizMode={quizState.active && !quizState.completedSummary}
            hr={effectiveHr}
            rr={effectiveRr}
          />
        </div>

        {/* BOTTOM PANEL: SELECTED 3D STRUCTURE PURE ANATOMY & PHYSIOLOGY TEXTBOOK INSPECTOR */}
        <div className="panel atlas3d-encyclopedia">
          <div className="panel-header" style={{ flexWrap: 'wrap', gap: 6 }}>
            <div className="panel-title">
              <BookOpen size={16} className="text-emerald" />
              <span>ספר לימוד אנטומי ופיזיולוגי</span>
            </div>
            {selectedStructure && (
              <button
                type="button"
                className="mini-chip"
                onClick={() => handleFocusStructure(selectedStructure.id)}
                title="מקד מצלמת 3D על המבנה הנבחר"
                style={{ fontSize: '0.69rem', gap: 4, color: '#7dd3fc', borderColor: 'rgba(56, 189, 248, 0.35)' }}
              >
                <Crosshair size={12} /> מרכז מצלמה
              </button>
            )}
          </div>

          <div style={{ padding: '12px', display: 'flex', flexDirection: 'column', gap: 10 }}>
            {/* 3-Level Reading Depth Switcher directly in the Inspector */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 8,
                background: 'rgba(15, 23, 42, 0.72)',
                border: '1px solid rgba(56, 189, 248, 0.22)',
                borderRadius: 9,
                padding: '5px 8px',
              }}
            >
              <span style={{ fontSize: '0.71rem', fontWeight: 700, color: '#94a3b8' }}>עומק קריאה:</span>
              <div className="segmented" role="group" aria-label="בורר עומק קריאה באטלס 3D">
                {READING_DEPTH_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    className={activeReadingDepth === opt.id ? 'active' : ''}
                    onClick={() => handleReadingDepthChange(opt.id)}
                    style={{ fontSize: '0.7rem', padding: '3px 8px' }}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {selectedStructure ? (
              <>
                {/* Structure Identity Header */}
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'flex-start',
                    gap: 10,
                    background: 'rgba(15, 23, 42, 0.78)',
                    border: '1px solid rgba(56, 189, 248, 0.28)',
                    borderRadius: 10,
                    padding: '10px 11px',
                  }}
                >
                  <span
                    style={{
                      width: 16,
                      height: 16,
                      borderRadius: '50%',
                      background: selectedOrganSys?.color || selectedSystem?.color || '#38bdf8',
                      boxShadow: `0 0 12px ${selectedOrganSys?.color || selectedSystem?.color || '#38bdf8'}`,
                      marginTop: 3,
                      flexShrink: 0,
                    }}
                  />
                  <div style={{ flex: 1 }}>
                    <h3 style={{ fontSize: '1.02rem', fontWeight: 800, color: '#f8fafc', lineHeight: 1.25 }}>
                      {selectedStructure.nameHe}
                    </h3>
                    {selectedStructure.latin && (
                      <div style={{ fontSize: '0.78rem', color: '#7dd3fc', fontStyle: 'italic', marginTop: 2 }}>
                        {selectedStructure.latin}
                      </div>
                    )}
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 5, fontSize: '0.7rem', color: '#94a3b8' }}>
                      {selectedStructure.nameEn && <span>{selectedStructure.nameEn}</span>}
                      {selectedStructure.regionHe && (
                        <span
                          style={{
                            color: '#cbd5e1',
                            background: 'rgba(30, 41, 59, 0.9)',
                            border: '1px solid rgba(148, 163, 184, 0.22)',
                            borderRadius: 99,
                            padding: '1px 7px',
                            fontWeight: 700,
                          }}
                        >
                          📍 {selectedStructure.regionHe}
                        </span>
                      )}
                      {selectedOrganSys && (
                        <span
                          style={{
                            color: '#f8fafc',
                            background: `${selectedOrganSys.color}28`,
                            border: `1px solid ${selectedOrganSys.color}66`,
                            borderRadius: 99,
                            padding: '1px 7px',
                            fontWeight: 700,
                          }}
                        >
                          {selectedOrganSys.icon} {selectedOrganSys.nameHe}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* PRIMARY DEEP TEXTBOOK CTAs (Full 8-Chapter Organ Article + Full System Chapter) */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  <button
                    type="button"
                    className="primary-btn"
                    onClick={() => openArticleDrawer('structure', selectedStructure.id)}
                    style={{
                      width: '100%',
                      justifyContent: 'center',
                      gap: 7,
                      padding: '9px 12px',
                      background: 'linear-gradient(135deg, #0ea5e9, #2563eb)',
                      borderRadius: 9,
                      fontSize: '0.8rem',
                      fontWeight: 800,
                    }}
                  >
                    <BookOpen size={15} />
                    <span>📖 פתח מאמר עומק מלא (8 פרקים + בוחן)</span>
                  </button>

                  {selectedOrganSys && (
                    <button
                      type="button"
                      className="mini-chip"
                      onClick={() => openArticleDrawer('system', selectedOrganSys.id)}
                      style={{
                        width: '100%',
                        justifyContent: 'center',
                        gap: 6,
                        padding: '7px 10px',
                        borderColor: `${selectedOrganSys.color || '#38bdf8'}66`,
                        background: `${selectedOrganSys.color || '#38bdf8'}1a`,
                        color: '#f8fafc',
                        fontSize: '0.75rem',
                        fontWeight: 700,
                      }}
                    >
                      <BookMarked size={14} />
                      <span>📚 פרק מערכת מלא: {selectedOrganSys.nameHe}</span>
                    </button>
                  )}
                </div>

                {/* Contextual Micro-Anatomy Cutaway CTA when structure has an animated cutaway! */}
                {selectedStructure.hasCutaway && (
                  <button
                    type="button"
                    onClick={() => setCutawayModalTab(selectedStructure.hasCutaway)}
                    style={{
                      width: '100%',
                      padding: '8px 12px',
                      borderRadius: 9,
                      border: '1px solid rgba(56, 189, 248, 0.55)',
                      background: 'linear-gradient(135deg, rgba(14, 165, 233, 0.24), rgba(99, 102, 241, 0.22))',
                      color: '#e0f2fe',
                      fontSize: '0.78rem',
                      fontWeight: 800,
                      fontFamily: 'inherit',
                      cursor: 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: 7,
                    }}
                  >
                    <Microscope size={15} />
                    <span>🔬 פתח חתך מיקרו-אנטומי מונפש לאיבר זה</span>
                  </button>
                )}

                {/* Male / Female Gender-Specific Anatomical Note */}
                {genderNoteText && (
                  <div
                    style={{
                      background: 'rgba(99, 102, 241, 0.11)',
                      border: '1px solid rgba(129, 140, 248, 0.34)',
                      borderRadius: 9,
                      padding: '8px 10px',
                      fontSize: '0.75rem',
                      color: '#e0e7ff',
                    }}
                  >
                    <strong style={{ color: '#a5b4fc' }}>
                      {gender === 'female' ? '👩 הערה אנטומית (נקבה): ' : '👨 הערה אנטומית (זכר): '}
                    </strong>
                    <span>{genderNoteText}</span>
                  </div>
                )}

                {/* Dual-Layer Scientific DeepDiveBox (Zero Clinical/Trauma Bleed when Clinical Lens is OFF!) */}
                <DeepDiveBox
                  key={`${selectedStructure.id}_${activeReadingDepth}`}
                  title="הסבר אנטומי ופיזיולוגי"
                  simpleText={simpleSummaryText || 'בחר מבנה בגוף ה-3D או בחתך ה-CT לצפייה בהסבר מלא.'}
                  deepText={deepScienceText}
                  formula={formulaText}
                  clinicalPearl={activeShowClinicalLens ? selectedStructure.clinicalPearl : null}
                  defaultOpen={true}
                />

                {/* STRICTLY OPT-IN CLINICAL / TRAUMA SECTION (HIDDEN BY DEFAULT!) */}
                {activeShowClinicalLens && traumaText && (
                  <div
                    style={{
                      background: 'rgba(239, 68, 68, 0.09)',
                      border: '1px solid rgba(248, 113, 113, 0.35)',
                      borderRadius: 10,
                      padding: '9px 11px',
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 6,
                        fontSize: '0.78rem',
                        fontWeight: 800,
                        color: '#fca5a5',
                        marginBottom: 4,
                      }}
                    >
                      <AlertTriangle size={14} />
                      <span>🔗 עדשה קלינית — רלוונטיות לטראומה ועזרה ראשונה</span>
                    </div>
                    <p style={{ fontSize: '0.76rem', color: '#fee2e2', lineHeight: 1.48, margin: 0 }}>
                      {traumaText}
                    </p>
                  </div>
                )}

                {activeShowClinicalLens && relatedCaseId && onJumpToCase && (
                  <button
                    type="button"
                    className="finish-btn"
                    onClick={() => onJumpToCase(relatedCaseId)}
                    style={{ width: '100%', justifyContent: 'center', gap: 8 }}
                  >
                    <Stethoscope size={16} />
                    <span>🚑 תרגל מקרה טראומה באזור זה</span>
                  </button>
                )}

                {activeShowClinicalLens && relatedEmergencyId && onJumpToEmergency && (
                  <button
                    type="button"
                    onClick={() => onJumpToEmergency(relatedEmergencyId)}
                    style={{
                      width: '100%',
                      padding: '9px 12px',
                      borderRadius: 10,
                      border: '1px solid rgba(245, 158, 11, 0.55)',
                      background: 'linear-gradient(135deg, rgba(245, 158, 11, 0.25), rgba(234, 88, 12, 0.2))',
                      color: '#fef3c7',
                      fontSize: '0.8rem',
                      fontWeight: 800,
                      fontFamily: 'inherit',
                      cursor: 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: 7,
                    }}
                  >
                    <Zap size={15} />
                    <span>⚡ תרגל מצב חירום קליני קשור</span>
                  </button>
                )}
              </>
            ) : (
              <div style={{ textAlign: 'center', padding: '26px 12px', color: '#94a3b8', fontSize: '0.82rem' }}>
                לחץ על כל איבר, עצם, שריר, עורק או עצב במודל ה-3D או בחתך ה-CT לצפייה במידע אנטומי מלא.
              </div>
            )}
          </div>
        </div>
      </aside>

      {/* ANIMATED MICRO-ANATOMY CUTAWAY MODAL */}
      {cutawayModalTab && (
        <MicroAnatomyCutawayModal
          isOpen={Boolean(cutawayModalTab)}
          initialCutaway={cutawayModalTab}
          hr={effectiveHr}
          rr={effectiveRr}
          onClose={() => setCutawayModalTab(null)}
        />
      )}

      {/* DEEP TEXTBOOK ARTICLE DRAWER (8 CHAPTERS + SELF-TEST QUIZ) */}
      <DeepArticleDrawer
        isOpen={articleDrawer.isOpen}
        mode={articleDrawer.mode}
        targetId={articleDrawer.targetId}
        readingDepth={activeReadingDepth}
        onChangeReadingDepth={handleReadingDepthChange}
        showClinicalLens={activeShowClinicalLens}
        onToggleClinicalLens={handleToggleClinicalLens}
        onSelectStructure={(structId) => {
          handleFocusStructure(structId);
          setArticleDrawer({ isOpen: true, mode: 'structure', targetId: structId });
        }}
        onClose={() => setArticleDrawer((prev) => ({ ...prev, isOpen: false }))}
      />

      {/* SIDE-BY-SIDE ANATOMY COMPARE STUDIO MODAL (10 STUDIES) */}
      <AnatomyCompareModal
        isOpen={compareModalOpen}
        initialStudyId={null}
        onClose={() => setCompareModalOpen(false)}
      />
    </div>
  );
}
