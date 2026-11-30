import React, { useState, useRef, useEffect, useCallback, useMemo, lazy, Suspense } from 'react';
import {
  Plus,
  GraduationCap,
  Stethoscope,
  Play,
  Pause,
  Zap,
  RotateCcw,
  Scan,
  X,
  Dna,
  User,
  ZoomIn,
  HeartPulse,
  Microscope,
  MessageSquare,
  Box,
  Siren,
  BookOpen,
  Activity,
  ShieldAlert,
  FlaskConical,
  Scale,
  Link2,
  Download,
  WifiOff,
  CheckCircle2,
} from 'lucide-react';
import { SCENARIOS, BODY_REGIONS, BYSTANDERS_DATA } from './data/anatomyDatabase';
import { SAMPLE_QUESTIONS, TRAUMA_SAMPLE_ANSWERS } from './data/emergencyMedicalDatabase';
import {
  createInitialPhysiology,
  stepPhysiology,
  disruptClotOnEvent,
} from './engines/PhysiologyEngine';
import {
  getLearningState,
  subscribeLearningState,
  setOsceExamMode,
  setActiveDomain,
  setReadingDepth,
  setShowClinicalLens,
  updatePreferences,
} from './engines/LearningStore';
import Scene3DViewport from './components/Scene3DViewport';
import AnatomyMacroView from './components/AnatomyMacroView';
import FullBodyAnatomyView from './components/FullBodyAnatomyView';
import DeepDiveBox from './components/DeepDiveBox';
import MedicalMonitor from './components/MedicalMonitor';
import ToolboxAndProtocol from './components/ToolboxAndProtocol';
import PhysicalExamPanel from './components/PhysicalExamPanel';

// Lazy-loaded heavy worlds, tabs & modals for optimal Vite code splitting
const Anatomy3DAtlasTab = lazy(() => import('./components/atlas3d/Anatomy3DAtlasTab'));
const AnatomyLabTab = lazy(() => import('./components/AnatomyLabTab'));
const PurePhysiologyTab = lazy(() => import('./components/PurePhysiologyTab'));
const PathologyWorkspaceTab = lazy(() => import('./components/PathologyWorkspaceTab'));
const EmergencyABCTab = lazy(() => import('./components/EmergencyABCTab'));
const MCITriageTab = lazy(() => import('./components/MCITriageTab'));
const LearningHubTab = lazy(() => import('./components/LearningHubTab'));
const DeepArticleDrawer = lazy(() => import('./components/DeepArticleDrawer'));
const AnatomyCompareModal = lazy(() => import('./components/AnatomyCompareModal'));
const AnatomyXRayModal = lazy(() => import('./components/AnatomyXRayModal'));
const DebriefingReport = lazy(() => import('./components/DebriefingReport'));
const MdaReportModal = lazy(() => import('./components/MdaReportModal'));

function formatClock(sec) {
  const safe = Math.max(0, Number(sec) || 0);
  const m = Math.floor(safe / 60);
  const s = Math.floor(safe % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function createInitialInterventions() {
  return {
    glovesOn: false,
    abAssessed: false,
    gauzeLayers: 0,
    personalBandageOn: false,
    catMode: false,
    catPlaced: false,
    catX: 605,
    catWindlassTurns: 0,
    catTimeStamped: null,
    chestSealOn: false,
    woundPackingOn: false,
    thermalBlanketOn: false,
    oxygenLpm: 0,
    impaledStabilized: false,
    burnCooled: false,
    splintOn: false,
    leftUterineDisplacement: false,
    triangleOn: false,
    directPressureToggle: false,
    canvasPressing: false,
    pressureStrength: 0,
    elevated: false,
  };
}

function createInitialMetrics() {
  return {
    touchedBloodWithoutGloves: false,
    firstPressureTimeSec: null,
    firstGauzeTimeSec: null,
    catWrongAttempts: 0,
    catForbiddenAttempts: 0,
    gauzeRemovedErrors: 0,
    impaledRemoved: false,
  };
}

function buildTraumaPhysicalExam(scenario, physiology, interventions) {
  const isChest = Boolean(scenario?.needsChestSeal || scenario?.hasImpaledObject);
  const isTbi = Boolean(scenario?.hasTbi);
  const lungRight = isChest && !interventions?.chestSealOn
    ? {
        pattern: 'absent_lung',
        labelHe: 'ירידה חדה / היעדר כניסת אוויר בריאה הימנית! (חשד לחזה אוויר / פגיעה חודרת)',
      }
    : {
        pattern: 'normal_lung',
        labelHe: 'כניסת אוויר בועיתית שווה בריאה הימנית',
      };

  const lungLeft = {
    pattern: 'normal_lung',
    labelHe: 'כניסת אוויר תקינה ונקייה בריאה השמאלית',
  };

  const heartSound =
    (physiology?.hr || 76) >= 105
      ? { pattern: 'heart_tachy', labelHe: `קולות לב S1/S2 מהירים (טכיקרדיה ${Math.round(physiology.hr)} פ/ד)` }
      : isChest && scenario?.hasImpaledObject
        ? { pattern: 'heart_muffled', labelHe: 'קולות לב עמומים מעט — היזהר מטמפונדה לבבית!' }
        : { pattern: 'heart_normal', labelHe: 'קולות לב S1/S2 תקינים וסדירים' };

  const pupils = isTbi && (physiology?.icpMmHg || 10) >= 24
    ? {
        state: 'anisocoria',
        leftMm: 3,
        rightMm: 6,
        reactive: false,
        labelHe: '⚠️ אניסוקוריה! אישון ימין מורחב (6 מ"מ) ואינו מגיב לאור — עליית ICP מסכנת חיים!',
      }
    : (physiology?.bloodLossPct || 0) >= 36
      ? {
          state: 'dilated',
          leftMm: 5.5,
          rightMm: 5.5,
          reactive: false,
          labelHe: 'אישונים מורחבים דו-צדדית (הלם עמוק / אדרנלין)',
        }
      : {
          state: 'normal',
          leftMm: 3,
          rightMm: 3,
          reactive: true,
          labelHe: 'PERRLA — שווים (3 מ"מ), עגולים ומגיבים במהירות לאור',
        };

  return {
    lungLeft,
    lungRight,
    heartSound,
    pupils,
    fastFindings: {
      abnormal: isTbi && (physiology?.icpMmHg || 10) >= 24,
      summaryHe: isTbi
        ? 'אי-שקט, בלבול מתגבר וכאב ראש מפוצץ (עקוב אחר GCS ואישונים!).'
        : 'ללא סימני צד נוירולוגיים מוקדיים; הכרה מושפעת ממצב הזילוח (AVPU).',
    },
    skinSigns: {
      summaryHe: `${physiology?.skinSigns || 'חם, ורוד ויבש'} • מילוי קפילרי ${(physiology?.capillaryRefillSec || 1.5).toFixed(1)} שנ'`,
    },
  };
}

function LazyFallback({ label = 'טוען מודול...' }) {
  return (
    <div className="lazy-tab-fallback" role="status" aria-live="polite">
      <Activity size={26} className="text-sky" />
      <span>{label}</span>
    </div>
  );
}

const DOMAIN_META = {
  anatomy: {
    id: 'anatomy',
    label: 'אנטומיה',
    subtitle: 'אנטומיה אנושית טהורה • 12 מערכות (112+ מבנים) • מאמרי עומק ב-8 פרקים • מסעות 3D',
    logoGradient: 'linear-gradient(135deg, #38bdf8, #4f46e5)',
    logoShadow: '0 0 18px rgba(56, 189, 248, 0.4)',
  },
  physiology: {
    id: 'physiology',
    label: 'פיזיולוגיה',
    subtitle: 'פיזיולוגיה תקינה של גוף האדם • 6 מעבדות אינטראקטיביות • עקומות ומשוואות בזמן אמת',
    logoGradient: 'linear-gradient(135deg, #2dd4bf, #059669)',
    logoShadow: '0 0 18px rgba(45, 212, 191, 0.4)',
  },
  pathology: {
    id: 'pathology',
    label: 'פתולוגיה ואבחון',
    subtitle: 'פתולוגיה קלינית • 8 מנגנוני מחלה • פתופיזיולוגיית הלם • אטלס אק״ג (9) והאזנה (8)',
    logoGradient: 'linear-gradient(135deg, #f59e0b, #d97706)',
    logoShadow: '0 0 18px rgba(245, 158, 11, 0.4)',
  },
  first_aid: {
    id: 'first_aid',
    label: 'עזרה ראשונה וחירום',
    subtitle: 'רפואת חירום (מד״א / AHA 2025) • 12+ תרחישי טראומה • 22 מצבי חירום • אר״ן ו-OSCE',
    logoGradient: 'linear-gradient(135deg, #ef4444, #991b1b)',
    logoShadow: '0 0 18px rgba(239, 68, 68, 0.42)',
  },
  learning: {
    id: 'learning',
    label: 'מרכז למידה',
    subtitle: 'מרכז למידה מופרד-תחומים • מסלולים, כרטיסיות FSRS, תרגילי בזק ומפת שליטה',
    logoGradient: 'linear-gradient(135deg, #a78bfa, #6366f1)',
    logoShadow: '0 0 18px rgba(167, 139, 250, 0.4)',
  },
};

const TAB_TO_DOMAIN = {
  atlas3d: 'anatomy',
  anatomy: 'anatomy',
  physiology: 'physiology',
  pathology: 'pathology',
  cases: 'first_aid',
  emergency: 'first_aid',
  mci: 'first_aid',
  learning: 'learning',
};

const READING_DEPTH_OPTIONS = [
  { id: 'basic', label: 'בסיסי' },
  { id: 'student', label: 'סטודנט' },
  { id: 'academic', label: 'אקדמי' },
];

/**
 * src/App.jsx
 * אטלס ומעבדת גוף האדם v4 — 5 עולמות מופרדים לחלוטין:
 * 1. אנטומיה טהורה (אטלס 3D עם 112+ מבנים, 4 מסעות 3D, אנטומיה 2D ורקמות, סטודיו השוואות ומאמרי עומק ב-8 פרקים)
 * 2. פיזיולוגיה טהורה (6 מעבדות תפקודיות חיות: לב, נשימה, כליה, נוירופיזיולוגיה, אנדוקרינולוגיה והמטולוגיה)
 * 3. פתולוגיה ואבחון קליני (8 פתולוגיות, פתופיזיולוגיית הלם, אטלס 9 קצבי אק"ג ו-8 קולות סטטוסקופ)
 * 4. עזרה ראשונה ורפואת חירום — מד"א (12+ תרחישי טראומה, 22 מצבי חירום A-B-C/AHA 2025, אר"ן START/JumpSTART)
 * 5. מרכז למידה מופרד-תחומים (מסלולי לימוד, כרטיסיות FSRS נקיות לפי תחום, תרגילי בזק ואנליטיקה)
 */
export default function App() {
  const [learningState, setLearningState] = useState(() => getLearningState());
  const osceExamMode = Boolean(learningState.osceExamMode);
  const curriculumTrackId = learningState.trackId || 'mear';
  const readingDepth = learningState.readingDepth || 'student';
  const showClinicalLens = Boolean(learningState.showClinicalLens);

  useEffect(() => {
    return subscribeLearningState((next) => setLearningState({ ...next }));
  }, []);

  // Merge built-in 12 scenarios + instructor-authored custom scenarios
  const allTraumaScenarios = useMemo(() => {
    const merged = { ...SCENARIOS };
    (learningState.customScenarios || []).forEach((cs) => {
      if (cs?.id) merged[cs.id] = cs;
    });
    return merged;
  }, [learningState.customScenarios]);

  const initialDomain = learningState.activeDomain || 'anatomy';
  const initialTab =
    initialDomain === 'anatomy'
      ? 'atlas3d'
      : initialDomain === 'first_aid'
        ? 'cases'
        : initialDomain;

  const [activeTab, setActiveTab] = useState(initialTab);
  const [lastAnatomyTab, setLastAnatomyTab] = useState('atlas3d');
  const [lastFirstAidTab, setLastFirstAidTab] = useState('cases');
  const [mountedTabs, setMountedTabs] = useState(() => ({ [initialTab]: true }));
  const [gender, setGender] = useState(() => learningState.preferences?.gender || 'male');
  const [caseVisualMode, setCaseVisualMode] = useState('fullbody'); // 'fullbody' | 'macro'
  const [mode, setMode] = useState(() => (osceExamMode ? 'practice' : 'learn'));
  const [scenarioId, setScenarioId] = useState('arterial_forearm');
  const [anatomyRegionId, setAnatomyRegionId] = useState('forearm');
  const [paused, setPaused] = useState(false);
  const [speed, setSpeed] = useState(() => (osceExamMode ? 1.0 : 0.7));
  const [finished, setFinished] = useState(false);
  const [scene3DExpanded, setScene3DExpanded] = useState(false);

  // Cross-world launch targets & global v4 drawers/modals
  const [emergencyTargetCaseId, setEmergencyTargetCaseId] = useState(null);
  const [atlasQuizSeq, setAtlasQuizSeq] = useState(0);
  const [atlasTargetStructureId, setAtlasTargetStructureId] = useState(null);
  const [atlasTargetPathologyId, setAtlasTargetPathologyId] = useState(null);
  const [atlasTargetJourney, setAtlasTargetJourney] = useState({ id: null, seq: 0 });
  const [physTargetLab, setPhysTargetLab] = useState({ id: null, seq: 0 });
  const [pathologyTargetSubTab, setPathologyTargetSubTab] = useState({ id: null, seq: 0 });
  const [learningSubTab, setLearningSubTab] = useState('tracks');
  const [learningDomainFilter, setLearningDomainFilter] = useState('anatomy');
  const [compareModalOpen, setCompareModalOpen] = useState(false);
  const [compareStudyId, setCompareStudyId] = useState(null);
  const [globalArticle, setGlobalArticle] = useState({ isOpen: false, mode: 'structure', targetId: null });

  const activeDomain = TAB_TO_DOMAIN[activeTab] || 'anatomy';
  const currentDomainMeta = DOMAIN_META[activeDomain] || DOMAIN_META.anatomy;

  const scenario = allTraumaScenarios[scenarioId] || SCENARIOS.arterial_forearm;
  const activeRegionId = scenario.bodyRegionId || 'forearm';
  const activeRegion = BODY_REGIONS[activeRegionId] || BODY_REGIONS.forearm;

  // Refs for 60FPS renderers
  const physiologyRef = useRef(createInitialPhysiology(scenario, gender));
  const interventionsRef = useRef(createInitialInterventions());
  const metricsRef = useRef(createInitialMetrics());
  const pausedRef = useRef(false);
  const activeTabRef = useRef(initialTab);
  const speedRef = useRef(osceExamMode ? 1.0 : 0.7);
  const finishedRef = useRef(false);
  const scenarioRef = useRef(scenario);

  // React UI state snapshots
  const [physiology, setPhysiology] = useState(() => physiologyRef.current);
  const [interventions, setInterventions] = useState(() => interventionsRef.current);
  const [bystanders, setBystanders] = useState({
    caller101: false,
    aedRunner: false,
    crowdController: false,
  });
  const bystandersRef = useRef(bystanders);
  const [mdaState, setMdaState] = useState({
    called: false,
    callTimeSec: null,
    etaSec: 110,
    arrived: false,
  });
  const mdaStateRef = useRef(mdaState);
  const [mistReportScore, setMistReportScore] = useState(null);

  const [selectedLayerId, setSelectedLayerId] = useState(null);
  const [xrayOpen, setXrayOpen] = useState(false);
  const [xrayLayerId, setXrayLayerId] = useState('artery');
  const [sampleModalOpen, setSampleModalOpen] = useState(false);
  const [physicalExamOpen, setPhysicalExamOpen] = useState(false);
  const [traumaSampleAsked, setTraumaSampleAsked] = useState({});
  const [mdaModalOpen, setMdaModalOpen] = useState(false);
  const [debriefOpen, setDebriefOpen] = useState(false);
  const [criticalFail, setCriticalFail] = useState(false);
  const [toast, setToast] = useState(null);

  // Timers cleaned up properly on reset & unmount
  const toastTimerRef = useRef(null);
  const debriefTimerRef = useRef(null);

  const [eventLog, setEventLog] = useState([
    {
      time: '00:00',
      severity: 'info',
      message: 'ברוך הבא לסימולטור מד"א ואנטומיה v3! 12 מקרי טראומה, 22 מקרי חירום, אר"ן, אטלס 112 איברים ומרכז למידה FSRS.',
    },
  ]);

  useEffect(() => { pausedRef.current = paused; }, [paused]);
  useEffect(() => { activeTabRef.current = activeTab; }, [activeTab]);
  useEffect(() => { speedRef.current = speed; }, [speed]);
  useEffect(() => { finishedRef.current = finished; }, [finished]);
  useEffect(() => { scenarioRef.current = scenario; }, [scenario]);
  useEffect(() => { bystandersRef.current = bystanders; }, [bystanders]);
  useEffect(() => { mdaStateRef.current = mdaState; }, [mdaState]);

  // Enforce OSCE exam mode constraints live
  useEffect(() => {
    if (osceExamMode) {
      setMode('practice');
      setPaused(false);
      setSpeed(1.0);
    }
  }, [osceExamMode]);

  // Clean up timers on unmount
  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
      if (debriefTimerRef.current) clearTimeout(debriefTimerRef.current);
    };
  }, []);

  // Offline Standalone & PWA Install/Precache Support
  const isOfflineStandalone =
    typeof window !== 'undefined' &&
    (window.location.protocol === 'file:' || Boolean(window.__HUMAN_BODY_ATLAS_OFFLINE_FILE__));
  const [offlineModalOpen, setOfflineModalOpen] = useState(false);
  const [pwaInstallPrompt, setPwaInstallPrompt] = useState(null);
  const [swCacheState, setSwCacheState] = useState({ status: 'idle', cached: 0, total: 0 });

  useEffect(() => {
    if (typeof window === 'undefined' || isOfflineStandalone) return undefined;
    const onBeforeInstall = (e) => {
      e.preventDefault();
      setPwaInstallPrompt(e);
    };
    const onSwMessage = (event) => {
      if (event.data && event.data.type === 'PRECACHE_DONE') {
        setSwCacheState({
          status: 'ready',
          cached: event.data.cached || 0,
          total: event.data.total || 0,
        });
      }
    };
    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    navigator.serviceWorker?.addEventListener('message', onSwMessage);
    // Check if Service Worker already cached assets
    if ('caches' in window) {
      window.caches.keys().then((keys) => {
        if (keys.some((k) => k.startsWith('human-body-atlas-v'))) {
          setSwCacheState((prev) => (prev.status === 'idle' ? { ...prev, status: 'cached' } : prev));
        }
      }).catch(() => {});
    }
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      navigator.serviceWorker?.removeEventListener('message', onSwMessage);
    };
  }, [isOfflineStandalone]);

  const handlePrecacheOffline = useCallback(async () => {
    if (isOfflineStandalone || !('serviceWorker' in navigator)) return;
    setSwCacheState((prev) => ({ ...prev, status: 'caching' }));
    try {
      const reg = await navigator.serviceWorker.ready;
      const target = reg.active || navigator.serviceWorker.controller;
      if (target) {
        target.postMessage({ type: 'PRECACHE_ALL' });
      } else {
        setSwCacheState({ status: 'cached', cached: 0, total: 0 });
      }
    } catch {
      setSwCacheState({ status: 'error', cached: 0, total: 0 });
    }
  }, [isOfflineStandalone]);

  const handleInstallPwa = useCallback(async () => {
    if (!pwaInstallPrompt) return;
    pwaInstallPrompt.prompt();
    try {
      await pwaInstallPrompt.userChoice;
    } catch {
      // Ignore user dismissal
    }
    setPwaInstallPrompt(null);
  }, [pwaInstallPrompt]);

  // Global Escape-to-close for App-owned modals (SAMPLE, Physical Exam & Offline Modal)
  useEffect(() => {
    if (!sampleModalOpen && !physicalExamOpen && !offlineModalOpen) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        if (sampleModalOpen) setSampleModalOpen(false);
        if (physicalExamOpen) setPhysicalExamOpen(false);
        if (offlineModalOpen) setOfflineModalOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [sampleModalOpen, physicalExamOpen, offlineModalOpen]);

  const navigateTab = useCallback((nextTab) => {
    setActiveTab(nextTab);
    setMountedTabs((prev) => (prev[nextTab] ? prev : { ...prev, [nextTab]: true }));
    if (nextTab === 'atlas3d' || nextTab === 'anatomy') {
      setLastAnatomyTab(nextTab);
    } else if (nextTab === 'cases' || nextTab === 'emergency' || nextTab === 'mci') {
      setLastFirstAidTab(nextTab);
    }
    const nextDomain = TAB_TO_DOMAIN[nextTab];
    if (nextDomain) setActiveDomain(nextDomain);
  }, []);

  const navigateDomain = useCallback(
    (domainId) => {
      if (domainId === 'anatomy') {
        navigateTab(lastAnatomyTab || 'atlas3d');
      } else if (domainId === 'first_aid') {
        navigateTab(lastFirstAidTab || 'cases');
      } else if (domainId === 'physiology') {
        navigateTab('physiology');
      } else if (domainId === 'pathology') {
        navigateTab('pathology');
      } else if (domainId === 'learning') {
        navigateTab('learning');
      }
    },
    [lastAnatomyTab, lastFirstAidTab, navigateTab]
  );

  const openGlobalArticle = useCallback((mode = 'structure', targetId) => {
    if (!targetId) return;
    setGlobalArticle({ isOpen: true, mode, targetId });
  }, []);

  const openCompareStudio = useCallback((studyId = null) => {
    setCompareStudyId(studyId || null);
    setCompareModalOpen(true);
  }, []);

  const handleOpen3DPathology = useCallback(
    (pathologyId, structureId = null) => {
      setShowClinicalLens(true);
      setAtlasTargetPathologyId(pathologyId || null);
      if (structureId) setAtlasTargetStructureId(structureId);
      navigateTab('atlas3d');
    },
    [navigateTab]
  );

  const showToast = useCallback((text, kind = 'info', duration = 3800) => {
    setToast({ text, kind });
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToast(null), duration);
  }, []);

  const addLog = useCallback((message, severity = 'info') => {
    const t = formatClock(physiologyRef.current.elapsedSec || 0);
    setEventLog((prev) => [{ time: t, severity, message }, ...prev.slice(0, 60)]);
  }, []);

  const pushInterventionMarker = useCallback((label) => {
    const curr = physiologyRef.current;
    const t = Math.round(curr.elapsedSec || 0);
    const prevMarkers = Array.isArray(curr.interventionMarkers) ? curr.interventionMarkers : [];
    physiologyRef.current = {
      ...curr,
      interventionMarkers: [...prevMarkers.slice(-15), { t, label }],
    };
  }, []);

  const syncInterventions = useCallback((updater) => {
    const next = typeof updater === 'function' ? updater(interventionsRef.current) : updater;
    interventionsRef.current = next;
    setInterventions({ ...next });
  }, []);

  const resetAll = useCallback(
    (nextMode, nextScId, nextGender = gender) => {
      if (debriefTimerRef.current) {
        clearTimeout(debriefTimerRef.current);
        debriefTimerRef.current = null;
      }
      const effectiveMode = osceExamMode ? 'practice' : nextMode;
      const sc = allTraumaScenarios[nextScId] || SCENARIOS.arterial_forearm;
      const initPhys = createInitialPhysiology(sc, nextGender);
      const initInt = createInitialInterventions();
      const initMda = { called: false, callTimeSec: null, etaSec: 110, arrived: false };
      const resetByst = { caller101: false, aedRunner: false, crowdController: false };

      physiologyRef.current = initPhys;
      interventionsRef.current = initInt;
      metricsRef.current = createInitialMetrics();
      bystandersRef.current = resetByst;
      mdaStateRef.current = initMda;
      finishedRef.current = false;

      setMode(effectiveMode);
      setScenarioId(sc.id);
      setAnatomyRegionId(sc.bodyRegionId || 'forearm');
      const nextSpd = effectiveMode === 'learn' ? 0.7 : 1.0;
      setSpeed(nextSpd);
      speedRef.current = nextSpd;
      setPaused(false);
      setFinished(false);
      setCriticalFail(false);
      setDebriefOpen(false);
      setMdaModalOpen(false);
      setSampleModalOpen(false);
      setPhysicalExamOpen(false);
      setTraumaSampleAsked({});
      setMistReportScore(null);
      setSelectedLayerId(null);
      setPhysiology(initPhys);
      setInterventions(initInt);
      setBystanders(resetByst);
      setMdaState(initMda);
      setEventLog([
        {
          time: '00:00',
          severity: 'info',
          message: `${sc.title} (${nextGender === 'male' ? 'זכר' : 'נקבה'}) — ${
            osceExamMode ? 'מצב מבחן OSCE מחמיר' : effectiveMode === 'learn' ? 'מצב לימוד' : 'מצב תרגול'
          }`,
        },
      ]);
    },
    [gender, osceExamMode, allTraumaScenarios]
  );

  const handleChangeGender = (nextGender) => {
    if (nextGender === gender) return;
    setGender(nextGender);
    updatePreferences({ gender: nextGender });
    const nextTbv = nextGender === 'female' ? 4500 : 5000;
    const curr = physiologyRef.current;
    physiologyRef.current = {
      ...curr,
      totalBloodVolumeMl: nextTbv,
      bloodVolumeMl: Math.max(0, nextTbv - curr.bloodLostMl),
      bloodLossPct: (curr.bloodLostMl / nextTbv) * 100,
    };
    setPhysiology({ ...physiologyRef.current });
    addLog(`מודל גוף הפצוע הוחלף ל${nextGender === 'male' ? 'זכר (נפח דם ~5.0 ל\')' : 'נקבה (נפח דם ~4.5 ל\')'}`, 'info');
  };

  // =========================================================
  // MAIN SIMULATION LOOP (Auto-pauses blood loss outside Trauma Tab!)
  // =========================================================
  useEffect(() => {
    let rafId = 0;
    let lastTs = 0;
    let uiAccum = 0;

    const loop = (ts) => {
      rafId = requestAnimationFrame(loop);
      if (!lastTs) lastTs = ts;
      const dtReal = Math.min(0.05, (ts - lastTs) / 1000);
      lastTs = ts;

      if (activeTabRef.current !== 'cases') {
        const p = physiologyRef.current;
        p.pulsePhase += Math.max(0.5, p.hr / 60) * dtReal;
        return;
      }

      if (pausedRef.current || finishedRef.current) return;

      const dtSim = dtReal * speedRef.current;
      const interv = interventionsRef.current;
      const targetP = interv.directPressureToggle || interv.canvasPressing ? 1.0 : 0.0;
      const nextP = interv.pressureStrength + (targetP - interv.pressureStrength) * Math.min(1, dtReal * 8);
      if (Math.abs(nextP - interv.pressureStrength) > 0.001) {
        interv.pressureStrength = nextP;
      }

      const { physiology: nextPhys, events } = stepPhysiology(
        physiologyRef.current,
        interv,
        scenarioRef.current,
        dtSim,
        dtReal
      );
      physiologyRef.current = nextPhys;

      if (events.length > 0) {
        events.forEach((ev) => {
          addLog(ev.message, ev.severity);
          if (ev.type === 'clot_destroyed') showToast(ev.message, 'err', 5200);
          else if (ev.type === 'clot_stable') showToast(ev.message, 'ok', 4200);
          else if (ev.type === 'bleeding_stopped') showToast(ev.message, 'ok', 4200);
          else if (ev.type === 'internal_bleed_warning') showToast(ev.message, 'warn', 5200);
          else if (ev.type === 'gauze_soaked') showToast(ev.message, 'warn', 4600);
          else if (ev.type === 'decompensated_shock') showToast(ev.message, 'err', 4800);
          else if (ev.type === 'collapsed') {
            finishedRef.current = true;
            setFinished(true);
            setCriticalFail(true);
            setDebriefOpen(true);
          }
        });
      }

      const mda = mdaStateRef.current;
      if (mda.called && !mda.arrived) {
        const etaDecay = nextPhys.bleedingStopped ? dtSim * 2.5 : dtSim;
        const nextEta = Math.max(0, mda.etaSec - etaDecay);
        if (nextEta <= 0) {
          const arrivedMda = { ...mda, etaSec: 0, arrived: true };
          mdaStateRef.current = arrivedMda;
          setMdaState(arrivedMda);
          addLog('🚑 צוות אמבולנס מד"א הגיע לזירה ולוקח פיקוד על הפינוי!', 'good');
          showToast('🚑 צוות מד"א הגיע לזירה! פותח דוח תחקיר PEARLS...', 'ok', 3500);
          finishedRef.current = true;
          setFinished(true);
          if (debriefTimerRef.current) clearTimeout(debriefTimerRef.current);
          debriefTimerRef.current = setTimeout(() => {
            debriefTimerRef.current = null;
            setDebriefOpen(true);
          }, 1200);
        } else {
          mdaStateRef.current = { ...mda, etaSec: nextEta };
        }
      }

      uiAccum += dtReal;
      if (uiAccum >= 0.12) {
        uiAccum = 0;
        setPhysiology({ ...nextPhys });
        setInterventions({ ...interv });
        if (mdaStateRef.current.called && !mdaStateRef.current.arrived) {
          setMdaState({ ...mdaStateRef.current });
        }
      }
    };

    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, [addLog, showToast]);

  // =========================================================
  // FIRST-AID TOOLKIT & 3D BYSTANDER HANDLERS
  // =========================================================
  const checkGloves = useCallback(
    (actionLabel) => {
      if (!interventionsRef.current.glovesOn) {
        metricsRef.current.touchedBloodWithoutGloves = true;
        addLog(`אזהרת בטיחות: בוצעה פעולה (${actionLabel}) ללא כפפות!`, 'bad');
        if (!osceExamMode) {
          showToast('⚠️ נגעת בפצוע ללא כפפות! חובה להניח כפפות חד-פעמיות לבטיחות המטפל (שלב S).', 'err', 4200);
        }
      }
    },
    [addLog, showToast, osceExamMode]
  );

  const handleActivateBystander = useCallback(
    (id) => {
      if (finishedRef.current) return;
      const profile = BYSTANDERS_DATA.find((b) => b.id === id);
      if (!profile) return;

      if (bystandersRef.current[id]) {
        showToast(`${profile.name} כבר פועל בזירה ✓`, 'info', 2200);
        return;
      }

      const nextByst = { ...bystandersRef.current, [id]: true };
      bystandersRef.current = nextByst;
      setBystanders(nextByst);

      addLog(`עובר אורח הופעל (${profile.name}): ${profile.role}`, 'good');
      showToast(`🗣️ ${profile.activatedQuote}`, 'ok', 4400);

      if (id === 'caller101' && !mdaStateRef.current.called) {
        const nextMda = {
          called: true,
          callTimeSec: physiologyRef.current.elapsedSec,
          etaSec: 105,
          arrived: false,
        };
        mdaStateRef.current = nextMda;
        setMdaState(nextMda);
        pushInterventionMarker('101');
        addLog('🚑 עובר האורח דניאל הזעיק מד"א 101 — האמבולנס בדרך!', 'good');
      }
    },
    [addLog, showToast, pushInterventionMarker]
  );

  const handleUseGloves = () => {
    if (finished) return;
    if (interventionsRef.current.glovesOn) {
      showToast('הכפפות החד-פעמיות כבר מולבשות ✓', 'ok', 2200);
      return;
    }
    syncInterventions((prev) => ({ ...prev, glovesOn: true }));
    pushInterventionMarker('כפפות');
    addLog('הולבשו כפפות חד-פעמיות (שלב S — בטיחות המטפל)', 'good');
    showToast('🧤 כפפות מולבשות! כעת ניתן לגשת לפצע בבטיחות.', 'ok');
  };

  const handleAssessAB = () => {
    if (finished) return;
    syncInterventions((prev) => ({ ...prev, abAssessed: true }));
    pushInterventionMarker('בדיקת A/B');
    const respNote = scenario.needsChestSeal
      ? '⚠️ נשמע קול יניקת אוויר בפצע החזה והנשימה מואצת — נדרשת חבישה אוטמת 3-צדדית!'
      : physiology.avpu === 'A'
        ? '✅ נתיב אוויר (A) פתוח (דיבור תקין), נשימה (B) מוערכת במוניטור.'
        : '⚠️ הכרה ירודה — שמור על נתיב אוויר פתוח ועקוב אחר נשימה!';
    addLog(`בוצעה הערכת נתיב אוויר ונשימה (A/B): ${respNote}`, scenario.needsChestSeal ? 'warn' : 'good');
    showToast(`🫁 הערכת A/B הושלמה: ${respNote}`, scenario.needsChestSeal ? 'warn' : 'ok', 4600);
  };

  const handleUseGauze = () => {
    if (finished) return;
    checkGloves('הנחת גזה סטרילית');
    const curr = interventionsRef.current.gauzeLayers;
    if (curr === 0) {
      if (metricsRef.current.firstGauzeTimeSec === null) {
        metricsRef.current.firstGauzeTimeSec = physiologyRef.current.elapsedSec;
      }
      syncInterventions((prev) => ({ ...prev, gauzeLayers: 1 }));
      physiologyRef.current = { ...physiologyRef.current, gauzeSaturation: 0.08 };
      pushInterventionMarker('גזה');
      addLog(`הונחה גזה סטרילית על הפצע ב${activeRegion.shortHe}`, 'good');
      showToast('🩹 גזה סטרילית הונחה! הפעל מיד לחץ ישיר רציף (או טפל בהתאם לפציעה).', 'ok');
    } else if (curr < 3) {
      syncInterventions((prev) => ({ ...prev, gauzeLayers: curr + 1 }));
      physiologyRef.current = {
        ...physiologyRef.current,
        gauzeSaturation: Math.max(0.15, physiologyRef.current.gauzeSaturation - 0.45),
      };
      addLog(`הונחה שכבת גזה נוספת (#${curr + 1}) מעל הקיימת מבלי להסיר אותה`, 'good');
      showToast(`🩹 שכבת גזה #${curr + 1} הונחה מעל הקיימת מבלי להרוס את הקריש.`, 'ok', 4200);
    } else {
      showToast('כבר הונחו 3 שכבות גזה. המשך בלחץ ישיר חזק (או CAT/דחיסת פצע לפי מיקום)!', 'warn');
    }
  };

  const handleRemoveGauzeAttempt = () => {
    if (finished) return;
    metricsRef.current.gauzeRemovedErrors += 1;
    syncInterventions((prev) => ({ ...prev, gauzeLayers: 0 }));
    physiologyRef.current = disruptClotOnEvent(
      { ...physiologyRef.current, gauzeSaturation: 0 },
      'הסרת גזה ספוגה קרעה את רשת הפיברין!'
    );
    addLog('❌ טעות קלינית: הוסרה גזה ספוגה — קריש הדם נקרע והדימום התחדש!', 'bad');
    if (!osceExamMode) {
      showToast('❌ לעולם לא מסירים גזה ספוגה! הסרת הגזה קרעה את הקריש שהתחיל להיווצר!', 'err', 5200);
    }
  };

  const handleUsePersonalBandage = () => {
    if (finished) return;
    checkGloves('הנחת תחבושת אישית');
    if (interventionsRef.current.personalBandageOn) {
      showToast('תחבושת אישית כבר מונחת בחוזקה ✓', 'ok', 2200);
      return;
    }
    syncInterventions((prev) => ({
      ...prev,
      gauzeLayers: Math.max(1, prev.gauzeLayers),
      personalBandageOn: true,
    }));
    pushInterventionMarker('תחבושת');
    addLog('נחבשה תחבושת אישית על הפצע', 'good');
    if (scenario.hasArterial && !scenario.forbidsTourniquet && (!interventionsRef.current.catPlaced || interventionsRef.current.catWindlassTurns < 3)) {
      showToast('🩹 תחבושת אישית הונחה — אך הדימום העורקי עדיין פורץ! נדרש חוסם עורקים CAT.', 'warn', 4500);
    } else if (scenario.isInternalBleed) {
      showToast('🩹 הפצע השטחי נחבש — אך שים לב שהדימום הפנימי בבטן נמשך! פינוי 101 ושמיכת מילוט דחוף!', 'warn', 4800);
    } else {
      showToast('🩹 תחבושת אישית הונחה ושומרת על לחץ יציב!', 'ok');
    }
  };

  const handleSelectCat = () => {
    if (finished) return;
    if (scenario.forbidsTourniquet || !activeRegion.canUseCat) {
      metricsRef.current.catForbiddenAttempts += 1;
      addLog(`❌ כשל בטיחות קריטי: ניסיון להניח CAT על ${activeRegion.shortHe} (אסור בהחלט!)`, 'bad');
      if (!osceExamMode) {
        showToast(
          `⛔ אסור בהחלט להניח חוסם עורקים CAT על ${activeRegion.shortHe}! חוסם עורקים מיועד לגפיים בלבד — כאן עוצרים בדחיסת פצע / חבישה אוטמת!`,
          'err',
          5600
        );
      } else {
        showToast('נרשם ניסיון הנחת CAT באזור אסור.', 'warn', 2600);
      }
      return;
    }

    if (interventionsRef.current.catPlaced) {
      showToast('חוסם העורקים CAT מונח — השתמש בכפתורי הידוק המקל ורישום השעה.', 'info');
      return;
    }
    setCaseVisualMode('macro');
    const nextMode = !interventionsRef.current.catMode;
    syncInterventions((prev) => ({ ...prev, catMode: nextMode }));
    if (nextMode) {
      showToast(`🎯 לחץ על הגפה בתקריב 5–7 ס"מ מעל הפצע (או השתמש בכפתור הנגישות להנחה פרוקסימלית)!`, 'info', 4500);
    }
  };

  const handleAttemptCatPlacement = (fx, fy) => {
    if (fy < 150 || fy > 370 || fx < 110 || fx > 820) {
      showToast('לחץ ישירות על הגפה בציור כדי למקם את חוסם העורקים.', 'warn');
      return;
    }
    if (fx < 325) {
      metricsRef.current.catWrongAttempts += 1;
      addLog('ניסיון CAT שגוי: מתחת לפצע (דיסטלית)', 'bad');
      if (!osceExamMode) {
        showToast('❌ שגיאה אנטומית! מיקמת מתחת לפצע — הדם העורקי מגיע מהלב (ימין), חובה להניח מעל הפצע!', 'err', 5000);
      }
      return;
    }
    if (fx >= 325 && fx < 548) {
      metricsRef.current.catWrongAttempts += 1;
      addLog('ניסיון CAT שגוי: ישירות על הפצע', 'bad');
      if (!osceExamMode) {
        showToast('❌ לא מניחים חוסם עורקים ישירות על הפצע! מקם 5–7 ס"מ מימין לפצע (פרוקסימלית).', 'err', 4600);
      }
      return;
    }
    if (fx > 708) {
      metricsRef.current.catWrongAttempts += 1;
      addLog('ניסיון CAT שגוי: על מפרק', 'bad');
      if (!osceExamMode) {
        showToast('❌ אסור להניח CAT על מפרק! עצמות המפרק מונעות דחיסת העורק. מקם על הגפה מעל הפצע.', 'err', 4800);
      }
      return;
    }

    checkGloves('הנחת חוסם עורקים CAT');
    syncInterventions((prev) => ({
      ...prev,
      catMode: false,
      catPlaced: true,
      catX: Math.max(575, Math.min(665, fx)),
      catWindlassTurns: 0,
    }));
    pushInterventionMarker('CAT');
    if (!scenario.needsTourniquet) {
      addLog('הונח חוסם CAT במיקום תקין (הערה: בדימום ורידי/לא-פורץ עדיף לחץ ישיר ותחבושת)', 'warn');
      showToast('⚠️ מיקום אנטומי נכון — אך בדימום שאינו עורקי פורץ עדיף לעצור בלחץ ישיר ותחבושת אישית!', 'warn', 4800);
    } else {
      addLog(`הונח חוסם עורקים CAT במיקום פרוקסימלי תקין ב${activeRegion.shortHe}`, 'good');
      showToast('✅ מיקום מדויק! כעת הדק את מקל ההידוק עד עצירה מלאה (3/3) ורשום שעת הנחה.', 'ok', 4500);
    }
  };

  const handleAdjustWindlass = (delta) => {
    if (finished || !interventionsRef.current.catPlaced) return;
    const prevTurns = interventionsRef.current.catWindlassTurns;
    const nextTurns = Math.max(0, Math.min(3, prevTurns + delta));
    if (nextTurns === prevTurns) return;

    syncInterventions((prev) => ({ ...prev, catWindlassTurns: nextTurns }));

    if (delta > 0) {
      if (nextTurns === 1) {
        addLog('הידוק CAT — סיבוב 1/3 (~68 ממ"כ — דימום מוחלש חלקית)', 'info');
        showToast('סיבוב 1/3: הלחץ עדיין נמוך מלחץ הדם הסיסטולי — הדק עוד!', 'warn');
      } else if (nextTurns === 2) {
        addLog('הידוק CAT — סיבוב 2/3 (~118 ממ"כ — דליפה קלה בסיסטולה)', 'info');
        showToast('סיבוב 2/3: כמעט חסום! סובב סיבוב נוסף לעצירה מוחלטת.', 'warn');
      } else if (nextTurns === 3) {
        pushInterventionMarker('CAT 3/3');
        addLog('הידוק CAT — סיבוב 3/3 (~195 ממ"כ — חסימה עורקית מלאה!)', 'good');
        showToast('🛑 חסימה עורקית מלאה! כעת רשום שעת הנחה על התווית.', 'ok', 4600);
      }
    } else {
      addLog(`שחרור חלקי של מקל ההידוק ל-${nextTurns}/3`, 'warn');
      if (nextTurns < 3 && scenario.hasArterial) {
        physiologyRef.current = disruptClotOnEvent(physiologyRef.current, 'שחרור CAT חידש דימום עורקי!');
        showToast('⚠️ זהירות! שחרור CAT חידש את הדימום העורקי הפורץ!', 'err', 4500);
      }
    }
  };

  const handleStampCatTime = () => {
    if (finished || !interventionsRef.current.catPlaced) return;
    const stamp = formatClock(physiologyRef.current.elapsedSec || 0);
    syncInterventions((prev) => ({ ...prev, catTimeStamped: stamp }));
    addLog(`נרשמה שעת הנחת CAT (זמן אירוע ${stamp})`, 'good');
    showToast(`🕒 שעת הנחה (${stamp}) נרשמה על תווית ה-CAT!`, 'ok');
  };

  const handleToggleChestSeal = () => {
    if (finished) return;
    checkGloves('הנחת חבישה אוטמת בחזה');
    const nextVal = !interventionsRef.current.chestSealOn;
    syncInterventions((prev) => ({ ...prev, chestSealOn: nextVal }));
    if (nextVal) {
      pushInterventionMarker('אטימת חזה');
      addLog('הונחה חבישה אוטמת 3-צדדית (Vented Chest Seal) על פצע החזה!', 'good');
      showToast('🛡️ חבישה אוטמת 3-צדדית הונחה! יניקת האוויר נבלמה והנשימה מתייצבת.', 'ok', 4500);
    } else {
      addLog('חבישה אוטמת בחזה הוסרה', 'warn');
    }
  };

  const handleToggleWoundPacking = () => {
    if (finished) return;
    checkGloves('דחיסת פצע המוסטטית');
    const nextVal = !interventionsRef.current.woundPackingOn;
    syncInterventions((prev) => ({
      ...prev,
      woundPackingOn: nextVal,
      gauzeLayers: nextVal ? Math.max(2, prev.gauzeLayers) : prev.gauzeLayers,
    }));
    if (nextVal) {
      if (metricsRef.current.firstPressureTimeSec === null) {
        metricsRef.current.firstPressureTimeSec = physiologyRef.current.elapsedSec;
      }
      pushInterventionMarker('דחיסת פצע');
      addLog(`בוצעה דחיסת פצע המוסטטית עמוקה (Wound Packing) ב${activeRegion.shortHe}`, 'good');
      showToast('🩹 דחיסת פצע המוסטטית בוצעה! שמור על לחץ ישיר רציף לבניית קריש יציב.', 'ok', 4600);
    }
  };

  const handleToggleThermalBlanket = () => {
    if (finished) return;
    const nextVal = !interventionsRef.current.thermalBlanketOn;
    syncInterventions((prev) => ({ ...prev, thermalBlanketOn: nextVal }));
    if (nextVal) {
      pushInterventionMarker('שמיכת מילוט');
      addLog('הפצוע כוסה בשמיכת מילוט תרמית (שלב E — מניעת היפותרמיה במשולש המוות)', 'good');
      showToast('🌡️ שמיכת מילוט הונחה! שמירת חום הגוף מונעת כשל קרישה (שובר משולש המוות).', 'ok', 4400);
    } else {
      addLog('שמיכת המילוט הוסרה', 'info');
    }
  };

  const handleToggleOxygen = () => {
    if (finished) return;
    const nextLpm = (interventionsRef.current.oxygenLpm || 0) > 0 ? 0 : 15;
    syncInterventions((prev) => ({ ...prev, oxygenLpm: nextLpm }));
    if (nextLpm > 0) {
      pushInterventionMarker('חמצן O₂');
      addLog('חוברה מסכת חמצן עם שקית העשרה (15 ליטר/דקה)', 'good');
      showToast('💨 חמצן בריכוז גבוה (15 ל\'/דק\') פעיל — עקוב אחר עליית SpO₂!', 'ok');
    } else {
      addLog('העשרת חמצן הופסקה', 'info');
    }
  };

  const handleStabilizeImpaled = () => {
    if (finished) return;
    checkGloves('קיבוע גוף זר נעוץ');
    syncInterventions((prev) => ({
      ...prev,
      impaledStabilized: true,
      gauzeLayers: Math.max(2, prev.gauzeLayers),
    }));
    pushInterventionMarker('קיבוע גוף זר');
    addLog('✅ הגוף הזר הנעוץ קובע במקומו באמצעות גזות מגולגלות משני צדדיו (מבלי לשלוף!)', 'good');
    showToast('✅ מעולה! קיבעת את הגוף הזר במקומו ומנעת קריעת כלי דם נוספת.', 'ok', 4600);
  };

  const handleRemoveImpaledAttempt = () => {
    if (finished) return;
    metricsRef.current.impaledRemoved = true;
    physiologyRef.current = {
      ...physiologyRef.current,
      arterialRate: 28,
      bleedSurgeSec: 8,
    };
    addLog('❌ כשל בטיחות קריטי: נשלף גוף זר נעוץ! התפרץ דימום מסיבי בלתי נשלט!', 'bad');
    showToast('❌ אסור בהחלט לשלוף גוף זר נעוץ! הגוף הזר שימש כ"פקק" — כעת פרץ דימום קטלני!', 'err', 5800);
  };

  const handleCoolBurn = () => {
    if (finished) return;
    checkGloves('קירור כוויה');
    syncInterventions((prev) => ({ ...prev, burnCooled: true }));
    pushInterventionMarker('קירור כוויה');
    addLog('💧 הכוויה קוררה במים פושרים זורמים (לא קרח!) — אובדן הפלזמה והכאב פחתו.', 'good');
    showToast('💧 קירור במים פושרים הופעל! כסה כעת בגזה סטרילית רפויה ושמיכת מילוט.', 'ok', 4500);
  };

  const handleToggleSplint = () => {
    if (finished) return;
    checkGloves('קיבוע שבר בסד');
    const nextVal = !interventionsRef.current.splintOn;
    syncInterventions((prev) => ({ ...prev, splintOn: nextVal }));
    if (nextVal) {
      pushInterventionMarker('סד קיבוע');
      addLog('🦴 השבר בירך קובע בסד ייעודי — תזוזת קצוות העצם והדימום הפנימי הופחתו!', 'good');
      showToast('🦴 קיבוע השבר הושלם! בדוק דופק Dorsalis Pedis ושמור חום גוף.', 'ok', 4400);
    }
  };

  const handleUseTriangle = () => {
    if (finished) return;
    if (!physiologyRef.current.externalBleedingStopped && physiologyRef.current.arterialRate + physiologyRef.current.venousRate > 2.4) {
      showToast('⚠️ עצור קודם את הדימום החיצוני הפעיל לפני קיבוע במשולש בד!', 'warn');
      return;
    }
    syncInterventions((prev) => ({ ...prev, triangleOn: true }));
    pushInterventionMarker('משולש בד');
    addLog(
      activeRegion.canUseTriangle
        ? 'הגפה העליונה קובעה במתלה משולש בד (שלב E)'
        : 'משולש בד הונח כתמיכת קיבוע (שלב E)',
      'good'
    );
    showToast('🔺 קיבוע במשולש בד בוצע בהצלחה!', 'ok');
  };

  const handleToggleDirectPressure = () => {
    if (finished) return;
    const nextVal = !interventionsRef.current.directPressureToggle;
    if (nextVal) {
      checkGloves('הפעלת לחץ ישיר');
      if (metricsRef.current.firstPressureTimeSec === null) {
        metricsRef.current.firstPressureTimeSec = physiologyRef.current.elapsedSec;
      }
      pushInterventionMarker('לחץ ישיר');
      addLog('הופעל לחץ ישיר רציף על הפצע', 'good');
      showToast('✋ לחץ ישיר רציף פעיל! שמור עליו ללא הפסקה לבניית קריש פיברין יציב.', 'ok');
    } else {
      addLog(
        'שוחרר לחץ ישיר ידני',
        interventionsRef.current.personalBandageOn || physiologyRef.current.externalBleedingStopped ? 'info' : 'warn'
      );
    }
    syncInterventions((prev) => ({ ...prev, directPressureToggle: nextVal }));
  };

  const handleCanvasPressChange = (pressing) => {
    if (finished) return;
    if (pressing) {
      checkGloves('הפעלת לחץ ישיר על הפצע');
      if (metricsRef.current.firstPressureTimeSec === null) {
        metricsRef.current.firstPressureTimeSec = physiologyRef.current.elapsedSec;
      }
    }
    syncInterventions((prev) => ({ ...prev, canvasPressing: pressing }));
  };

  const handleToggleElevation = () => {
    if (finished) return;
    const nextElev = !interventionsRef.current.elevated;
    syncInterventions((prev) => ({ ...prev, elevated: nextElev }));
    addLog(
      nextElev
        ? scenario.hasTbi
          ? 'ראש הפצוע הוגבה ב-30° לניקוז ורידי מוחי והפחתת ICP!'
          : activeRegion.isLimb
            ? 'הגפה הפצועה הורמה קלות (תמיכה הידרוסטטית משלימה)'
            : 'הפצוע הושכב במנח הלם (הרמת רגליים קלה)'
        : 'המנח הוחזר למצב אופקי',
      nextElev ? 'good' : 'info'
    );
  };

  const handleConfirmMdaCall = (reportResult) => {
    setMdaModalOpen(false);
    if (reportResult && typeof reportResult.mistScore === 'number') {
      setMistReportScore(reportResult.mistScore);
    }
    if (mdaStateRef.current.called) return;
    const nextMda = {
      called: true,
      callTimeSec: physiologyRef.current.elapsedSec,
      etaSec: 110,
      arrived: false,
    };
    mdaStateRef.current = nextMda;
    setMdaState(nextMda);
    pushInterventionMarker('מד"א 101');
    const scoreSuffix =
      reportResult && typeof reportResult.mistScore === 'number'
        ? ` (איכות דיווח MIST: ${reportResult.mistScore}%)`
        : '';
    addLog(`🚑 הוזעק מד"א 101 ונמסר דיווח MIST${scoreSuffix}`, 'good');
    showToast(`🚑 אמבולנס מד"א בדרך לזירה!${scoreSuffix}`, 'ok');
  };

  // Launch a specific body region / scenario from Anatomy Lab, 3D Atlas, or Learning Hub
  const handleStartCaseForRegion = (regionId, secondArg = null) => {
    let explicitScenarioId = null;
    let openMacro = false;
    if (typeof secondArg === 'string') {
      explicitScenarioId = secondArg;
    } else if (secondArg && typeof secondArg === 'object') {
      explicitScenarioId = secondArg.scenarioId || null;
      openMacro = Boolean(secondArg.openMacro);
    }
    const targetSc =
      explicitScenarioId || BODY_REGIONS[regionId]?.defaultScenarioId || 'arterial_forearm';
    navigateTab('cases');
    if (openMacro) setCaseVisualMode('macro');
    resetAll(mode, targetSc, gender);
  };

  const handleLaunchEmergencyCase = (emCaseId) => {
    if (emCaseId) setEmergencyTargetCaseId(emCaseId);
    navigateTab('emergency');
  };

  // Safe structured Guided Learning directive (NO dangerouslySetInnerHTML!)
  const { recommendedTool, guidanceBadge, guidanceText } = useMemo(() => {
    if (osceExamMode) {
      return {
        recommendedTool: null,
        guidanceBadge: 'מצב מבחן OSCE מחמיר',
        guidanceText: `${scenario.shortTitle}: ללא רמזים, ללא השהיה וללא האטה. בצע הערכת SABCDE, בדיקה פיזיקלית, SAMPLE, דיווח MIST ל-101 ושמירת חום גוף.`,
      };
    }
    if (mode !== 'learn') {
      return {
        recommendedTool: null,
        guidanceBadge: 'מצב תרגול עצמאי',
        guidanceText: `${scenario.shortTitle}: פעל לפי פרוטוקול SABCDE, בצע בדיקת A/B ו-SAMPLE, הפעל עוברי אורח ב-3D ושמור על מנגנון הקרישה!`,
      };
    }

    if (!interventions.glovesOn) {
      return {
        recommendedTool: 'gloves',
        guidanceBadge: `שלב S — בטיחות (${activeRegion.shortHe})`,
        guidanceText: 'אבטח את הזירה בזירת ה-3D ולבש מיד כפפות חד-פעמיות לפני מגע בדם.',
      };
    }
    if (!mdaState.called) {
      return {
        recommendedTool: 'mda',
        guidanceBadge: 'שלב S — הזעקת מד"א 101',
        guidanceText: 'לחץ על "קריאה למד"א 101" ובנה דיווח MIST מדויק (או הפעל את דניאל ב-3D ושלח את נועה ל-AED).',
      };
    }
    if (!interventions.abAssessed) {
      return {
        recommendedTool: 'ab',
        guidanceBadge: 'שלב A/B — נתיב אוויר ונשימה',
        guidanceText: 'בצע הערכת נתיב אוויר ונשימה (A/B) ופתח את כלי הבדיקה הפיזיקלית להאזנה בסטטוסקופ ובדיקת אישונים.',
      };
    }
    if (scenario.needsChestSeal && !interventions.chestSealOn) {
      return {
        recommendedTool: 'chestSeal',
        guidanceBadge: 'שלב B — אטימת פצע חזה יונק!',
        guidanceText: 'הנח מיד חבישה אוטמת 3-צדדית (Vented Chest Seal) — גזה רגילה אינה אוטמת יניקת אוויר! אסור CAT!',
      };
    }
    if (scenario.hasImpaledObject && !interventions.impaledStabilized) {
      return {
        recommendedTool: 'impaledStabilize',
        guidanceBadge: 'שלב C — גוף זר נעוץ (אל תשלוף!)',
        guidanceText: 'קבע את הגוף הזר במקומו באמצעות גזות מגולגלות משני צדדיו. לעולם אל תשלוף!',
      };
    }
    if (scenario.isBurn && !interventions.burnCooled) {
      return {
        recommendedTool: 'burnCool',
        guidanceBadge: 'שלב C/E — קירור כוויה תרמית',
        guidanceText: 'קרר במים פושרים זורמים (לא קרח!), לאחר מכן כסה בגזה סטרילית רפויה ושמיכת מילוט.',
      };
    }
    if (scenario.isFracture && !interventions.splintOn) {
      return {
        recommendedTool: 'splint',
        guidanceBadge: 'שלב C/E — קיבוע שבר ירך',
        guidanceText: 'קבע את השבר בסד ייעודי להפחתת דימום פנימי, אל תניח CAT ללא דימום חיצוני, וכסה בשמיכת מילוט.',
      };
    }
    if (scenario.needsWoundPacking && !interventions.woundPackingOn) {
      return {
        recommendedTool: 'woundPacking',
        guidanceBadge: 'שלב C — דחיסת פצע צווארי (אסור CAT!)',
        guidanceText: 'בצע דחיסת פצע המוסטטית (Wound Packing) ולחץ ישיר רציף — אסור בהחלט להניח CAT על הצוואר!',
      };
    }
    if (!scenario.isBurn && !scenario.isFracture && interventions.gauzeLayers === 0) {
      return {
        recommendedTool: 'gauze',
        guidanceBadge: `שלב C — עצירת דימום (${activeRegion.shortHe})`,
        guidanceText: scenario.forbidsTourniquet
          ? 'הנח מיד גזה סטרילית על הפצע — זכור שבאזור זה אסור חוסם עורקים CAT!'
          : 'הנח מיד גזה סטרילית ישירות על הפצע.',
      };
    }
    if (
      !scenario.isBurn &&
      !scenario.isFracture &&
      !scenario.hasImpaledObject &&
      !interventions.directPressureToggle &&
      !interventions.canvasPressing &&
      !interventions.personalBandageOn &&
      !physiology.externalBleedingStopped
    ) {
      return {
        recommendedTool: 'pressure',
        guidanceBadge: 'שלב C — לחץ ישיר רציף',
        guidanceText: 'הפעל לחץ ישיר רציף ושמור עליו ללא הפסקה — צפה במד הקרישה (Coagulation) במוניטור!',
      };
    }
    if (scenario.needsTourniquet && !interventions.catPlaced) {
      return {
        recommendedTool: 'cat',
        guidanceBadge: 'שלב C — חוסם עורקים CAT',
        guidanceText: `הדימום העורקי ב${activeRegion.shortHe} פורץ! בחר ב-CAT והנח 5–7 ס"מ מעל הפצע (ולא על מפרק).`,
      };
    }
    if (scenario.needsTourniquet && interventions.catWindlassTurns < 3) {
      return {
        recommendedTool: 'cat',
        guidanceBadge: 'שלב C — הידוק מקל CAT',
        guidanceText: 'סובב את מקל ההידוק עד 3/3 לחסימה עורקית מלאה!',
      };
    }
    if (scenario.needsTourniquet && !interventions.catTimeStamped) {
      return {
        recommendedTool: 'cat',
        guidanceBadge: 'שלב C — רישום שעת הנחה',
        guidanceText: 'הדימום נעצר! לחץ על "רשום שעת הנחה" על תווית ה-CAT לתיעוד לצוות מד"א.',
      };
    }
    if (!scenario.isBurn && !scenario.isFracture && !interventions.personalBandageOn && !scenario.needsChestSeal) {
      return {
        recommendedTool: 'bandage',
        guidanceBadge: 'שלב C — תחבושת אישית',
        guidanceText: 'חבוש בתחבושת אישית לקיבוע הלחץ ומניעת זיהום.',
      };
    }
    if (!interventions.thermalBlanketOn) {
      return {
        recommendedTool: 'thermalBlanket',
        guidanceBadge: 'שלב E — שמיכת מילוט (שובר משולש המוות!)',
        guidanceText: 'כסה את הפצוע בשמיכת מילוט לשמירת חום הגוף ומניעת היפותרמיה הפוגעת בקרישה.',
      };
    }
    if (activeRegion.canUseTriangle && !interventions.triangleOn) {
      return {
        recommendedTool: 'triangle',
        guidanceBadge: 'שלב E — קיבוע במשולש בד',
        guidanceText: 'קבע את הגפה העליונה במתלה משולש בד, בדוק SAMPLE והמתן לפינוי מד"א.',
      };
    }
    return {
      recommendedTool: null,
      guidanceBadge: scenario.isInternalBleed ? 'דימום פנימי פעיל — פינוי דחוף!' : 'הטיפול הראשוני הושלם ✓',
      guidanceText: scenario.isInternalBleed
        ? 'החתך החיצוני טופל, אך הדימום הפנימי בבטן נמשך! עקוב אחר המדדים עד הגעת מד"א או עבור לתחקיר PEARLS.'
        : 'כל הכבוד! עקוב אחר המדדים, השלם תשאול SAMPLE, או לחץ על "סיים טיפול וקבל תחקיר PEARLS".',
    };
  }, [mode, osceExamMode, interventions, mdaState.called, scenario, activeRegion, physiology.externalBleedingStopped]);

  const patientQuote =
    physiology.avpu === 'A'
      ? physiology.bleedingStopped && !scenario.isInternalBleed
        ? '"תודה... אני מרגיש הרבה יותר רגוע עכשיו שהטיפול בוצע."'
        : scenario.initialQuote
      : physiology.avpu === 'V'
        ? '"הראש מסתובב לי... נהיה לי קר וחשוך בעיניים..."'
        : physiology.avpu === 'P'
          ? '"...אחחח... (נאנח חלש למגע בלבד)"'
          : '(מחוסר הכרה — ללא תגובה! בדוק נשימה והכן AED!)';

  const traumaPhysicalExam = useMemo(
    () => buildTraumaPhysicalExam(scenario, physiology, interventions),
    [scenario, physiology, interventions]
  );

  const customScenariosList = learningState.customScenarios || [];

  return (
    <div className={`app-shell domain-${activeDomain}`}>
      {/* TIER 1: TOP BAR — 5 SEPARATED WORLDS + CONTEXT-SENSITIVE CONTROLS */}
      <header className="topbar">
        <div className="brand">
          <div
            className="brand-logo"
            style={{
              background: currentDomainMeta.logoGradient,
              boxShadow: currentDomainMeta.logoShadow,
            }}
          >
            {activeDomain === 'anatomy' ? (
              <Dna size={21} strokeWidth={2.4} />
            ) : activeDomain === 'physiology' ? (
              <FlaskConical size={20} strokeWidth={2.3} />
            ) : activeDomain === 'pathology' ? (
              <Microscope size={20} strokeWidth={2.3} />
            ) : activeDomain === 'learning' ? (
              <GraduationCap size={21} strokeWidth={2.3} />
            ) : (
              <Plus size={22} strokeWidth={3} />
            )}
          </div>
          <div>
            <div className="brand-title">אטלס ומעבדת גוף האדם</div>
            <div className="brand-sub">{currentDomainMeta.subtitle}</div>
          </div>
        </div>

        <nav className="primary-tabs v4-domain-nav" role="tablist" aria-label="בחירת תחום לימוד">
          <button
            type="button"
            role="tab"
            aria-selected={activeDomain === 'anatomy'}
            className={`primary-tab domain-tab-anatomy ${activeDomain === 'anatomy' ? 'active' : ''}`}
            onClick={() => navigateDomain('anatomy')}
          >
            <Dna size={15} />
            <span>אנטומיה</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeDomain === 'physiology'}
            className={`primary-tab domain-tab-physiology ${activeDomain === 'physiology' ? 'active' : ''}`}
            onClick={() => navigateDomain('physiology')}
          >
            <FlaskConical size={15} />
            <span>פיזיולוגיה (6)</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeDomain === 'pathology'}
            className={`primary-tab domain-tab-pathology ${activeDomain === 'pathology' ? 'active' : ''}`}
            onClick={() => navigateDomain('pathology')}
          >
            <Microscope size={15} />
            <span>פתולוגיה ואבחון</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeDomain === 'first_aid'}
            className={`primary-tab domain-tab-firstaid ${activeDomain === 'first_aid' ? 'active' : ''}`}
            onClick={() => navigateDomain('first_aid')}
          >
            <HeartPulse size={15} />
            <span>עזרה ראשונה וחירום</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeDomain === 'learning'}
            className={`primary-tab domain-tab-learning ${activeDomain === 'learning' ? 'active' : ''}`}
            onClick={() => navigateDomain('learning')}
          >
            <BookOpen size={15} />
            <span>מרכז למידה</span>
          </button>
        </nav>

        <div className="topbar-controls">
          {isOfflineStandalone ? (
            <span
              className="v4-subaction-btn"
              style={{
                borderColor: 'rgba(16, 185, 129, 0.55)',
                background: 'rgba(16, 185, 129, 0.14)',
                color: '#6ee7b7',
                cursor: 'default',
              }}
              title="פועל מקומית מקובץ אופליין על המחשב — ללא צורך באינטרנט"
            >
              <CheckCircle2 size={13} /> אופליין מקומי
            </span>
          ) : (
            <button
              type="button"
              className="v4-subaction-btn"
              onClick={() => setOfflineModalOpen(true)}
              style={{
                borderColor: 'rgba(16, 185, 129, 0.5)',
                background: 'rgba(16, 185, 129, 0.12)',
                color: '#6ee7b7',
              }}
              title="הורד קובץ אופליין למחשב או התקן כאפליקציה לעבודה ללא אינטרנט"
            >
              <Download size={13} /> הורד לאופליין
            </button>
          )}

          {/* Reading Depth Switcher — visible in Anatomy, Physiology & Pathology worlds */}
          {(activeDomain === 'anatomy' || activeDomain === 'physiology' || activeDomain === 'pathology') && (
            <div className="segmented v4-topbar-depth" title="רמת עומק ההסברים והמאמרים">
              {READING_DEPTH_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  aria-pressed={readingDepth === opt.id}
                  className={readingDepth === opt.id ? 'active' : ''}
                  onClick={() => setReadingDepth(opt.id)}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          )}

          {/* Anatomical Model Gender — visible where 3D/2D/patient models exist */}
          {activeDomain !== 'learning' && activeDomain !== 'physiology' && (
            <div className="segmented" title="בחר מין אנטומי של המודל">
              <button
                type="button"
                aria-pressed={gender === 'male'}
                className={gender === 'male' ? 'active' : ''}
                onClick={() => handleChangeGender('male')}
              >
                👨 זכר
              </button>
              <button
                type="button"
                aria-pressed={gender === 'female'}
                className={gender === 'female' ? 'active' : ''}
                onClick={() => handleChangeGender('female')}
              >
                👩 נקבה
              </button>
            </div>
          )}

          {/* OSCE & Simulation Controls — strictly scoped to First Aid world! */}
          {activeDomain === 'first_aid' && osceExamMode && (
            <button
              type="button"
              className="osce-exam-pill"
              onClick={() => setOsceExamMode(false)}
              title="לחץ ליציאה ממצב מבחן OSCE מחמיר"
            >
              <ShieldAlert size={13} /> מצב מבחן OSCE
            </button>
          )}

          {activeTab === 'cases' && (
            <>
              {!osceExamMode && (
                <div className="segmented">
                  <button
                    type="button"
                    aria-pressed={mode === 'learn'}
                    className={mode === 'learn' ? 'active' : ''}
                    onClick={() => resetAll('learn', scenarioId, gender)}
                  >
                    <GraduationCap size={14} /> לימוד
                  </button>
                  <button
                    type="button"
                    aria-pressed={mode === 'practice'}
                    className={mode === 'practice' ? 'active-practice' : ''}
                    onClick={() => resetAll('practice', scenarioId, gender)}
                  >
                    <Stethoscope size={14} /> תרגול
                  </button>
                </div>
              )}

              {!osceExamMode && (
                <>
                  <button
                    type="button"
                    aria-pressed={paused}
                    className={`icon-btn ${paused ? 'active-toggle' : ''}`}
                    onClick={() => setPaused((p) => !p)}
                  >
                    {paused ? <Play size={14} /> : <Pause size={14} />}
                    {paused ? 'המשך' : 'השהה'}
                  </button>

                  <button
                    type="button"
                    className="icon-btn"
                    title="שינוי מהירות סימולציה"
                    onClick={() => {
                      const speeds = [0.5, 0.7, 1.0, 2.0];
                      const idx = speeds.findIndex((s) => Math.abs(s - speed) < 0.05);
                      setSpeed(speeds[(idx + 1) % speeds.length]);
                    }}
                  >
                    <Zap size={14} /> ×{speed}
                  </button>
                </>
              )}

              <button type="button" className="icon-btn danger-btn" onClick={() => resetAll(mode, scenarioId, gender)}>
                <RotateCcw size={14} /> איפוס
              </button>
            </>
          )}
        </div>
      </header>

      {/* TIER 2: DOMAIN SUB-RIBBON FOR ANATOMY (Pure Anatomy Tools) */}
      {activeDomain === 'anatomy' && (
        <div className="v4-subribbon v4-subribbon-anatomy" role="region" aria-label="תתי-מודולים באנטומיה">
          <div className="v4-subribbon-tabs" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'atlas3d'}
              className={`v4-subtab ${activeTab === 'atlas3d' ? 'active' : ''}`}
              onClick={() => navigateTab('atlas3d')}
            >
              <Box size={15} />
              <span>אטלס 3D (112+ מבנים) ומסעות מודרכים</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'anatomy'}
              className={`v4-subtab ${activeTab === 'anatomy' ? 'active' : ''}`}
              onClick={() => navigateTab('anatomy')}
            >
              <Dna size={15} />
              <span>אנטומיה 2D ו-10 שכבות רקמה</span>
            </button>
          </div>
          <div className="v4-subribbon-actions">
            <button
              type="button"
              className="v4-subaction-btn"
              onClick={() => openCompareStudio(null)}
            >
              <Scale size={14} />
              <span>השוואה צד-לצד (10 נושאים)</span>
            </button>
            <button
              type="button"
              aria-pressed={showClinicalLens}
              className={`v4-subaction-btn v4-lens-pill ${showClinicalLens ? 'active' : ''}`}
              onClick={() => setShowClinicalLens(!showClinicalLens)}
              title="ברירת המחדל היא אנטומיה טהורה ללא תכני חירום. ניתן להפעיל עדשה קלינית רק לפי בחירה."
            >
              <Link2 size={14} />
              <span>{showClinicalLens ? 'עדשה קלינית: פעילה' : 'מצב אנטומיה טהורה (עדשה קלינית כבויה)'}</span>
            </button>
          </div>
        </div>
      )}

      {/* TIER 2: DOMAIN SUB-RIBBON FOR FIRST AID & EMS (Strictly Scoped to MDA/Trauma/ABC/MCI) */}
      {activeDomain === 'first_aid' && (
        <div className="v4-subribbon v4-subribbon-firstaid" role="region" aria-label="מודולי עזרה ראשונה וחירום">
          <div className="v4-subribbon-tabs" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'cases'}
              className={`v4-subtab ${activeTab === 'cases' ? 'active' : ''}`}
              onClick={() => navigateTab('cases')}
            >
              <Stethoscope size={15} />
              <span>טראומה ודימומים ({Object.keys(allTraumaScenarios).length})</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'emergency'}
              className={`v4-subtab ${activeTab === 'emergency' ? 'active' : ''}`}
              onClick={() => navigateTab('emergency')}
            >
              <HeartPulse size={15} />
              <span>מצבי חירום A-B-C ו-AHA 2025 (22)</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'mci'}
              className={`v4-subtab ${activeTab === 'mci' ? 'active' : ''}`}
              onClick={() => navigateTab('mci')}
            >
              <Siren size={15} />
              <span>אר״ן ומיון נפגעים (START / JumpSTART)</span>
            </button>
          </div>
          <div className="v4-subribbon-actions">
            <button
              type="button"
              aria-pressed={osceExamMode}
              className={`v4-subaction-btn ${osceExamMode ? 'active-danger' : ''}`}
              onClick={() => setOsceExamMode(!osceExamMode)}
            >
              <ShieldAlert size={14} />
              <span>{osceExamMode ? 'מצב מבחן OSCE פעיל' : 'הפעל מבחן OSCE'}</span>
            </button>
          </div>
        </div>
      )}

      {/* =========================================================
          STATE-PRESERVING LAZY-LOADED WORLD PANELS (5 WORLDS)
          ========================================================= */}

      {/* WORLD 1A: PURE 3D ANATOMY ATLAS + GUIDED JOURNEYS (dedicated WebGL context) */}
      {activeTab === 'atlas3d' && (
        <Suspense fallback={<LazyFallback label="טוען אטלס 3D (112+ מבנים), מסעות מודרכים וחתכי CT/MRI..." />}>
          <Anatomy3DAtlasTab
            gender={gender}
            onChangeGender={handleChangeGender}
            liveHr={Math.round(physiology.hr)}
            liveRr={Math.round(physiology.rr)}
            livePhysiology={physiology}
            autoStartQuizSeq={atlasQuizSeq}
            initialStructureId={atlasTargetStructureId}
            initialPathologyId={atlasTargetPathologyId}
            initialJourneyId={atlasTargetJourney.id}
            initialJourneySeq={atlasTargetJourney.seq}
            readingDepth={readingDepth}
            onChangeReadingDepth={setReadingDepth}
            showClinicalLens={showClinicalLens}
            onToggleClinicalLens={setShowClinicalLens}
            onOpenCompareStudio={openCompareStudio}
            onJumpToCase={(targetScId) => {
              const targetSc = allTraumaScenarios[targetScId] || SCENARIOS.arterial_forearm;
              handleStartCaseForRegion(targetSc.bodyRegionId || 'forearm', targetSc.id);
            }}
            onJumpToEmergency={handleLaunchEmergencyCase}
          />
        </Suspense>
      )}

      {/* WORLD 1B: PURE 2D ANATOMY & 10 TISSUE LAYERS */}
      {mountedTabs.anatomy && (
        <div className={activeTab === 'anatomy' ? '' : 'tab-pane-hidden'}>
          <Suspense fallback={<LazyFallback label="טוען מעבדת אנטומיה 2D ורקמות..." />}>
            <AnatomyLabTab
              gender={gender}
              onChangeGender={handleChangeGender}
              bodyRegionId={anatomyRegionId}
              onSelectBodyRegion={setAnatomyRegionId}
              physiologyRef={physiologyRef}
              interventionsRef={interventionsRef}
              scenario={scenario}
              readingDepth={readingDepth}
              onChangeReadingDepth={setReadingDepth}
              showClinicalLens={showClinicalLens}
              onToggleClinicalLens={setShowClinicalLens}
              onOpenCompareStudio={openCompareStudio}
              onOpenXRayModal={(layerId) => {
                setXrayLayerId(layerId || 'artery');
                setXrayOpen(true);
              }}
              onStartCaseForRegion={handleStartCaseForRegion}
              onOpenAtlas3D={() => navigateTab('atlas3d')}
            />
          </Suspense>
        </div>
      )}

      {/* WORLD 2: PURE MULTI-SYSTEM HUMAN PHYSIOLOGY (6 INTERACTIVE LABS) */}
      {mountedTabs.physiology && (
        <div className={activeTab === 'physiology' ? '' : 'tab-pane-hidden'}>
          <Suspense fallback={<LazyFallback label="טוען 6 מעבדות פיזיולוגיה תקינה של גוף האדם..." />}>
            <PurePhysiologyTab
              readingDepth={readingDepth}
              onChangeReadingDepth={setReadingDepth}
              initialLabId={physTargetLab.id}
              initialLabSeq={physTargetLab.seq}
              onOpenDeepArticle={(structureId) => openGlobalArticle('structure', structureId)}
            />
          </Suspense>
        </div>
      )}

      {/* WORLD 3: PATHOLOGY & CLINICAL DIAGNOSTICS (8 PATHOLOGIES, SHOCK LAB, ECG & AUSCULTATION) */}
      {mountedTabs.pathology && (
        <div className={activeTab === 'pathology' ? '' : 'tab-pane-hidden'}>
          <Suspense fallback={<LazyFallback label="טוען מעבדת פתולוגיה, הלם, אק״ג (9) והאזנה (8)..." />}>
            <PathologyWorkspaceTab
              readingDepth={readingDepth}
              onChangeReadingDepth={setReadingDepth}
              physiologyRef={physiologyRef}
              livePhysiology={physiology}
              gender={gender}
              initialSubTab={pathologyTargetSubTab.id}
              initialSubTabSeq={pathologyTargetSubTab.seq}
              onOpen3DPathology={handleOpen3DPathology}
              onLaunchEmergencyPractice={handleLaunchEmergencyCase}
            />
          </Suspense>
        </div>
      )}

      {/* WORLD 4B: 22 CLINICAL EMERGENCIES & AHA 2025 */}
      {mountedTabs.emergency && (
        <div className={activeTab === 'emergency' ? '' : 'tab-pane-hidden'}>
          <Suspense fallback={<LazyFallback label="טוען 22 תרחישי חירום A-B-C ו-AED..." />}>
            <EmergencyABCTab
              gender={gender}
              onChangeGender={handleChangeGender}
              initialCaseId={emergencyTargetCaseId}
              osceExamMode={osceExamMode}
            />
          </Suspense>
        </div>
      )}

      {/* WORLD 4C: MASS CASUALTY INCIDENT — START / JUMPSTART TRIAGE */}
      {mountedTabs.mci && (
        <div className={activeTab === 'mci' ? '' : 'tab-pane-hidden'}>
          <Suspense fallback={<LazyFallback label="טוען זירת אירוע רב-נפגעים (אר״ן — START/JumpSTART)..." />}>
            <MCITriageTab />
          </Suspense>
        </div>
      )}

      {/* WORLD 5: DOMAIN-SEPARATED LEARNING HUB */}
      {mountedTabs.learning && (
        <div className={activeTab === 'learning' ? '' : 'tab-pane-hidden'}>
          <Suspense fallback={<LazyFallback label="טוען מרכז למידה מופרד-תחומים וכרטיסיות FSRS..." />}>
            <LearningHubTab
              initialSubTab={learningSubTab}
              initialDomain={learningDomainFilter}
              onLaunchTrauma={(scId) => {
                const target = allTraumaScenarios[scId] || SCENARIOS.arterial_forearm;
                handleStartCaseForRegion(target.bodyRegionId || 'forearm', target.id);
              }}
              onLaunchEmergency={handleLaunchEmergencyCase}
              onLaunchMci={() => navigateTab('mci')}
              onLaunchAtlasQuiz={() => {
                setAtlasQuizSeq((n) => n + 1);
                navigateTab('atlas3d');
              }}
              onOpenAtlas3D={({ structureId, journeyId } = {}) => {
                if (structureId) setAtlasTargetStructureId(structureId);
                if (journeyId) {
                  setAtlasTargetJourney((prev) => ({ id: journeyId, seq: prev.seq + 1 }));
                }
                navigateTab('atlas3d');
              }}
              onOpenAnatomyLab={() => navigateTab('anatomy')}
              onOpenPhysiologyLab={(labId) => {
                if (typeof labId === 'string' && labId) {
                  setPhysTargetLab((prev) => ({ id: labId, seq: prev.seq + 1 }));
                }
                navigateTab('physiology');
              }}
              onOpenPathology={(subTabId) => {
                if (typeof subTabId === 'string' && subTabId) {
                  setPathologyTargetSubTab((prev) => ({ id: subTabId, seq: prev.seq + 1 }));
                }
                navigateTab('pathology');
              }}
            />
          </Suspense>
        </div>
      )}

      {/* WORLD 4A: TRAUMA & BLEEDING SIMULATOR (12 BUILT-IN + CUSTOM SCENARIOS) */}
      <div className={activeTab === 'cases' ? '' : 'tab-pane-hidden'}>
        <section className="protocol-bar">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <select
              className="scenario-select"
              aria-label="בחר תרחיש טראומה"
              value={scenarioId}
              onChange={(e) => resetAll(mode, e.target.value, gender)}
            >
              <optgroup label="גפיים עליונות (אמה / זרוע)">
                <option value="arterial_forearm">{SCENARIOS.arterial_forearm.title}</option>
                <option value="venous_forearm">{SCENARIOS.venous_forearm.title}</option>
                <option value="brachial_upper_arm">{SCENARIOS.brachial_upper_arm.title}</option>
              </optgroup>
              <optgroup label="גפיים תחתונות (ירך / שוק)">
                <option value="femoral_thigh">{SCENARIOS.femoral_thigh.title}</option>
                <option value="tibial_lower_leg">{SCENARIOS.tibial_lower_leg.title}</option>
              </optgroup>
              <optgroup label="אזורים מרכזיים — צוואר, חזה ובטן (אסור CAT!)">
                <option value="neck_carotid">{SCENARIOS.neck_carotid.title}</option>
                <option value="chest_penetrating">{SCENARIOS.chest_penetrating.title}</option>
                <option value="abdomen_internal">{SCENARIOS.abdomen_internal.title}</option>
              </optgroup>
              <optgroup label="טראומה מורכבת — מד״א מורחב (גוף זר / כוויה / TBI / שבר)">
                <option value="impaled_chest_object">{SCENARIOS.impaled_chest_object.title}</option>
                <option value="thermal_burn_arm_torso">{SCENARIOS.thermal_burn_arm_torso.title}</option>
                <option value="head_tbi_cushing">{SCENARIOS.head_tbi_cushing.title}</option>
                <option value="femur_fracture_crush">{SCENARIOS.femur_fracture_crush.title}</option>
              </optgroup>
              {customScenariosList.length > 0 && (
                <optgroup label="תרחישי מדריך מותאמים אישית">
                  {customScenariosList.map((cs) => (
                    <option key={cs.id} value={cs.id}>
                      ★ {cs.title}
                    </option>
                  ))}
                </optgroup>
              )}
            </select>
          </div>

          <div className={`guidance-box ${mode === 'practice' || osceExamMode ? 'practice-mode' : ''}`}>
            <div className="guidance-text">
              <strong>{guidanceBadge}: </strong>
              {guidanceText}
            </div>
          </div>

          <div className="patient-bubble">
            <div className="patient-avatar">
              {physiology.avpu === 'A'
                ? physiology.bleedingStopped && !scenario.isInternalBleed
                  ? '😌'
                  : '😰'
                : physiology.avpu === 'V'
                  ? '😵‍💫'
                  : physiology.avpu === 'P'
                    ? '😖'
                    : '🚨'}
            </div>
            <div className="patient-quote">{patientQuote}</div>
          </div>
        </section>

        <main className="workspace">
          {/* RIGHT COLUMN: UPGRADED ME'AR/MEDIC TOOLKIT & SABCDE */}
          <ToolboxAndProtocol
            mode={mode}
            osceExamMode={osceExamMode}
            curriculumTrackId={curriculumTrackId}
            scenario={scenario}
            activeRegion={activeRegion}
            physiology={physiology}
            interventions={interventions}
            bystanders={bystanders}
            mdaState={mdaState}
            traumaSampleAsked={traumaSampleAsked}
            recommendedTool={recommendedTool}
            onUseGloves={handleUseGloves}
            onAssessAB={handleAssessAB}
            onUseGauze={handleUseGauze}
            onRemoveGauzeAttempt={handleRemoveGauzeAttempt}
            onUsePersonalBandage={handleUsePersonalBandage}
            onSelectCat={handleSelectCat}
            onAdjustWindlass={handleAdjustWindlass}
            onStampCatTime={handleStampCatTime}
            onToggleChestSeal={handleToggleChestSeal}
            onToggleWoundPacking={handleToggleWoundPacking}
            onToggleThermalBlanket={handleToggleThermalBlanket}
            onToggleOxygen={handleToggleOxygen}
            onStabilizeImpaled={handleStabilizeImpaled}
            onRemoveImpaledAttempt={handleRemoveImpaledAttempt}
            onCoolBurn={handleCoolBurn}
            onToggleSplint={handleToggleSplint}
            onUseTriangle={handleUseTriangle}
            onToggleDirectPressure={handleToggleDirectPressure}
            onToggleElevation={handleToggleElevation}
            onOpenMdaModal={() => {
              if (mdaState.called) {
                showToast(`🚑 מד"א כבר בדרך! הגעה משוערת: ${formatClock(mdaState.etaSec)}`, 'info');
              } else {
                setMdaModalOpen(true);
              }
            }}
            onOpenDebrief={() => {
              finishedRef.current = true;
              setFinished(true);
              setDebriefOpen(true);
            }}
            onInspectProtocolStep={(step) =>
              showToast(`${step.key} (${step.en}) — ${step.title}: ${step.desc}`, 'info', 4800)
            }
          />

          {/* CENTER COLUMN: 3D SCENE + FULL-BODY / REGION-SPECIFIC MACRO VIEW */}
          <section className="stage-column">
            {activeTab === 'cases' && (
              <Scene3DViewport
                gender={gender}
                bodyRegionId={activeRegionId}
                scenario={scenario}
                physiologyRef={physiologyRef}
                interventionsRef={interventionsRef}
                bystanders={bystanders}
                onActivateBystander={handleActivateBystander}
                expanded={scene3DExpanded}
                onToggleExpand={() => setScene3DExpanded((e) => !e)}
              />
            )}

            <div className="case-visual-tabs">
              <button
                type="button"
                className={`case-vtab ${caseVisualMode === 'fullbody' ? 'active' : ''}`}
                onClick={() => setCaseVisualMode('fullbody')}
              >
                <User size={15} /> גוף מלא ({gender === 'male' ? 'זכר' : 'נקבה'})
              </button>
              <button
                type="button"
                className={`case-vtab ${caseVisualMode === 'macro' ? 'active' : ''}`}
                onClick={() => setCaseVisualMode('macro')}
              >
                <ZoomIn size={15} /> תקריב פצע ({activeRegion.shortHe})
              </button>
              <button
                type="button"
                className="case-vtab xray-pill-btn"
                onClick={() => setPhysicalExamOpen(true)}
              >
                <Stethoscope size={15} /> בדיקה פיזיקלית (סטטוסקופ/אישונים)
              </button>
              <button
                type="button"
                className="case-vtab xray-pill-btn"
                onClick={() => setSampleModalOpen(true)}
              >
                <MessageSquare size={15} /> תשאול SAMPLE ({Object.values(traumaSampleAsked).filter(Boolean).length}/6)
              </button>
              <button
                type="button"
                className="case-vtab xray-pill-btn"
                onClick={() => {
                  setXrayLayerId(selectedLayerId || 'artery');
                  setXrayOpen(true);
                }}
              >
                <Scan size={15} /> סורק X-Ray
              </button>
            </div>

            {caseVisualMode === 'fullbody' ? (
              <FullBodyAnatomyView
                gender={gender}
                onChangeGender={handleChangeGender}
                bodyRegionId={activeRegionId}
                onSelectBodyRegion={(regId) => handleStartCaseForRegion(regId)}
                physiologyRef={physiologyRef}
                interventionsRef={interventionsRef}
                scenario={scenario}
                viewContext="cases"
                onSwitchToMacro={() => setCaseVisualMode('macro')}
                onOpenXRay={(lId) => {
                  setXrayLayerId(lId || 'artery');
                  setXrayOpen(true);
                }}
              />
            ) : (
              <AnatomyMacroView
                gender={gender}
                bodyRegionId={activeRegionId}
                physiologyRef={physiologyRef}
                interventionsRef={interventionsRef}
                interventions={interventions}
                scenario={scenario}
                mode={mode}
                selectedLayerId={selectedLayerId}
                onSelectLayer={setSelectedLayerId}
                onOpenXRay={(lId) => {
                  setXrayLayerId(lId || 'artery');
                  setXrayOpen(true);
                }}
                onSwitchToFullBody={() => setCaseVisualMode('fullbody')}
                onCanvasPressChange={handleCanvasPressChange}
                onAttemptCatPlacement={handleAttemptCatPlacement}
                onAdjustWindlass={handleAdjustWindlass}
                onStampCatTime={handleStampCatTime}
              />
            )}
          </section>

          {/* LEFT COLUMN: LIVE MULTI-RHYTHM MEDICAL MONITOR + CAPNOGRAPHY */}
          <MedicalMonitor
            physiologyRef={physiologyRef}
            physiology={physiology}
            eventLog={eventLog}
            paused={paused || activeTab !== 'cases'}
          />
        </main>
      </div>

      {/* GLOBAL CLINICAL FEEDBACK TOAST */}
      {toast && (
        <div className={`global-toast toast-${toast.kind || 'info'}`} role="alert">
          {toast.text}
        </div>
      )}

      {/* BEDSIDE PHYSICAL EXAM MODAL (STETHOSCOPE + PENLIGHT PUPILS + GLUCOMETER + FAST) */}
      {physicalExamOpen && (
        <div
          className="modal-backdrop open"
          role="dialog"
          aria-modal="true"
          aria-label="בדיקה פיזיקלית ליד הפצוע"
          onClick={() => setPhysicalExamOpen(false)}
        >
          <div className="modal-box" style={{ maxWidth: 680 }} onClick={(e) => e.stopPropagation()}>
            <div className="modal-head">
              <strong style={{ color: '#7dd3fc', display: 'flex', alignItems: 'center', gap: 7 }}>
                <Stethoscope size={17} /> בדיקה פיזיקלית אינטראקטיבית — {scenario.shortTitle}
              </strong>
              <button type="button" className="icon-btn" onClick={() => setPhysicalExamOpen(false)}>
                <X size={15} /> סגור
              </button>
            </div>
            <div className="modal-content">
              <PhysicalExamPanel
                examKey={scenario.id}
                physicalExam={traumaPhysicalExam}
                glucoseMgDl={physiology.glucoseMgDl || 96}
                tempC={physiology.tempC || 36.8}
                onFindingInspected={(key) => {
                  if (key === 'lungRight' || key === 'lungLeft') {
                    syncInterventions((prev) => ({ ...prev, abAssessed: true }));
                  }
                }}
              />
            </div>
          </div>
        </div>
      )}

      {/* TRAUMA INTERACTIVE SAMPLE PATIENT INTERVIEW MODAL */}
      {sampleModalOpen && (
        <div
          className="modal-backdrop open"
          role="dialog"
          aria-modal="true"
          aria-label="תשאול פצוע SAMPLE"
          onClick={() => setSampleModalOpen(false)}
        >
          <div className="modal-box" style={{ maxWidth: 640 }} onClick={(e) => e.stopPropagation()}>
            <div className="modal-head">
              <strong style={{ color: '#7dd3fc', display: 'flex', alignItems: 'center', gap: 7 }}>
                <MessageSquare size={17} /> תשאול פצוע אינטראקטיבי — SAMPLE ({scenario.shortTitle})
              </strong>
              <button type="button" className="icon-btn" onClick={() => setSampleModalOpen(false)}>
                <X size={15} /> סגור
              </button>
            </div>
            <div className="modal-content">
              <p style={{ fontSize: '0.8rem', color: '#a8b7cc' }}>
                לחץ על כל אות בסכמת <strong>SAMPLE</strong> כדי לתשאל את הפצוע ולחשוף תרופות (מדללי דם/חוסמי בטא!) ואלרגיות שמשפיעות בפועל על המנוע הפיזיולוגי:
              </p>
              {SAMPLE_QUESTIONS.map((q) => {
                const asked = Boolean(traumaSampleAsked[q.key]);
                const answers =
                  scenario.sampleAnswers ||
                  TRAUMA_SAMPLE_ANSWERS[scenarioId] ||
                  TRAUMA_SAMPLE_ANSWERS.default;
                const reply =
                  physiology.avpu === 'U'
                    ? '(הפצוע מחוסר הכרה — אינו מסוגל לענות! שאל עוברי אורח או חפש צמיד רפואי.)'
                    : answers[q.key] || TRAUMA_SAMPLE_ANSWERS.default[q.key];
                return (
                  <div key={q.key} className={`sample-card ${asked ? 'asked' : ''}`}>
                    <button
                      type="button"
                      className="sample-ask-btn"
                      onClick={() => setTraumaSampleAsked((prev) => ({ ...prev, [q.key]: true }))}
                    >
                      <span className="sample-badge">{q.key}</span>
                      <div style={{ flex: 1, textAlign: 'right' }}>
                        <div style={{ fontWeight: 700, fontSize: '0.82rem' }}>{q.label}</div>
                        <div style={{ fontSize: '0.72rem', color: '#a8b7cc' }}>{q.prompt}</div>
                      </div>
                    </button>
                    {asked && (
                      <div className="sample-answer-wrap">
                        <div className="sample-reply">{reply}</div>
                        <DeepDiveBox title="למה שואלים את זה" simpleText={q.whySimple} deepText={q.whyDeep} compact />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* INTERACTIVE MDA 101 MIST / SBAR DISPATCH MODAL */}
      {mdaModalOpen && (
        <Suspense fallback={null}>
          <MdaReportModal
            isOpen={mdaModalOpen}
            scenario={scenario}
            activeRegion={activeRegion}
            gender={gender}
            physiology={physiology}
            interventions={interventions}
            mode={mode}
            osceExamMode={osceExamMode}
            onClose={() => setMdaModalOpen(false)}
            onConfirm={handleConfirmMdaCall}
          />
        </Suspense>
      )}

      {/* FULL-BODY MALE & FEMALE ANATOMY X-RAY MODAL */}
      {xrayOpen && (
        <Suspense fallback={null}>
          <AnatomyXRayModal
            isOpen={xrayOpen}
            initialLayerId={xrayLayerId}
            gender={gender}
            onChangeGender={handleChangeGender}
            onClose={() => setXrayOpen(false)}
            currentHr={physiology.hr}
            currentRr={physiology.rr}
          />
        </Suspense>
      )}

      {/* STRUCTURED PEARLS / OSCE MEDICAL DEBRIEFING REPORT */}
      {debriefOpen && (
        <Suspense fallback={null}>
          <DebriefingReport
            isOpen={debriefOpen}
            isCriticalFailure={criticalFail}
            mode={mode}
            osceExamMode={osceExamMode}
            scenario={scenario}
            activeRegion={activeRegion}
            physiology={physiology}
            interventions={interventions}
            bystanders={bystanders}
            mdaState={mdaState}
            metrics={metricsRef.current}
            eventLog={eventLog}
            traumaSampleAsked={traumaSampleAsked}
            mistReportScore={mistReportScore}
            onClose={() => setDebriefOpen(false)}
            onRetry={() => resetAll(mode, scenarioId, gender)}
            onSwitchScenario={(nextSc) => resetAll(mode, nextSc, gender)}
            onSwitchToLearn={() => {
              setOsceExamMode(false);
              resetAll('learn', scenarioId, gender);
            }}
            onOpenLearningHub={(targetSub = 'fsrs') => {
              setDebriefOpen(false);
              setLearningSubTab(targetSub);
              setLearningDomainFilter('first_aid');
              navigateTab('learning');
            }}
          />
        </Suspense>
      )}

      {/* GLOBAL v4 DEEP TEXTBOOK ARTICLE DRAWER (opened from Pure Physiology / cross-links) */}
      {globalArticle.isOpen && (
        <Suspense fallback={null}>
          <DeepArticleDrawer
            isOpen={globalArticle.isOpen}
            mode={globalArticle.mode}
            targetId={globalArticle.targetId}
            readingDepth={readingDepth}
            onChangeReadingDepth={setReadingDepth}
            showClinicalLens={showClinicalLens}
            onToggleClinicalLens={setShowClinicalLens}
            onSelectStructure={(nextStructureId) =>
              setGlobalArticle({ isOpen: true, mode: 'structure', targetId: nextStructureId })
            }
            onClose={() => setGlobalArticle((prev) => ({ ...prev, isOpen: false }))}
          />
        </Suspense>
      )}

      {/* GLOBAL v4 SIDE-BY-SIDE ANATOMY & PHYSIOLOGY COMPARE STUDIO */}
      {compareModalOpen && (
        <Suspense fallback={null}>
          <AnatomyCompareModal
            isOpen={compareModalOpen}
            initialStudyId={compareStudyId}
            onClose={() => setCompareModalOpen(false)}
          />
        </Suspense>
      )}

      {/* OFFLINE DOWNLOAD & PWA INSTALL MODAL */}
      {offlineModalOpen && (
        <div
          className="modal-backdrop open"
          role="dialog"
          aria-modal="true"
          aria-label="הורדה למחשב ועבודה 100% אופליין"
          onClick={() => setOfflineModalOpen(false)}
        >
          <div className="modal-box" style={{ maxWidth: 640 }} onClick={(e) => e.stopPropagation()}>
            <div className="modal-head">
              <strong style={{ color: '#6ee7b7', display: 'flex', alignItems: 'center', gap: 8 }}>
                <WifiOff size={18} /> הורדה למחשב ועבודה 100% אופליין (ללא אינטרנט)
              </strong>
              <button type="button" className="icon-btn" onClick={() => setOfflineModalOpen(false)}>
                <X size={15} /> סגור
              </button>
            </div>
            <div className="modal-content" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <p style={{ margin: 0, fontSize: '0.84rem', color: '#cbd5e1', lineHeight: 1.6 }}>
                בחר את הדרך הנוחה לך ללימוד בלילה ללא חיבור אינטרנט — שתי הדרכים שומרות את <strong>כל אטלס ה-3D, כל 113 מאמרי העומק, 6 מעבדות הפיזיולוגיה, הפתולוגיה, האק״ג והסימולטורים</strong> מקומית על המחשב שלך:
              </p>

              {/* OPTION 1: SINGLE STANDALONE HTML FILE */}
              <div
                style={{
                  padding: 15,
                  borderRadius: 12,
                  background: 'linear-gradient(145deg, rgba(16, 185, 129, 0.14), rgba(15, 23, 42, 0.92))',
                  border: '1.5px solid rgba(16, 185, 129, 0.55)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 10,
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <strong style={{ fontSize: '0.94rem', color: '#a7f3d0' }}>
                    1. הורדת קובץ אחד עצמאי למחשב (מומלץ!)
                  </strong>
                  <span style={{ fontSize: '0.72rem', color: '#6ee7b7', fontWeight: 700 }}>
                    ללא התקנה • עובד בלחיצה כפולה
                  </span>
                </div>
                <p style={{ margin: 0, fontSize: '0.8rem', color: '#e2e8f0', lineHeight: 1.55 }}>
                  קובץ <code>Human_Body_Atlas_Offline.html</code> יחיד שמכיל בתוכו את כל המערכת (~2.8 MB). פשוט הורד אותו לשולחן העבודה או לתיקיית ההורדות — ובלילה כשאין אינטרנט לחץ עליו לחיצה כפולה והוא ייפתח מיד בדפדפן ויעבוד ב-100% כולל 3D וכל מאמרי העומק!
                </p>
                <a
                  href="./downloads/Human_Body_Atlas_Offline.html"
                  download="Human_Body_Atlas_Offline.html"
                  className="primary-btn"
                  style={{
                    textDecoration: 'none',
                    justifyContent: 'center',
                    padding: '10px 16px',
                    fontSize: '0.88rem',
                    fontWeight: 800,
                    background: 'linear-gradient(135deg, #10b981, #059669)',
                  }}
                >
                  <Download size={16} /> הורד עכשיו: Human_Body_Atlas_Offline.html
                </a>
              </div>

              {/* OPTION 2: BROWSER PWA OFFLINE CACHE & INSTALL */}
              <div
                style={{
                  padding: 15,
                  borderRadius: 12,
                  background: 'rgba(15, 23, 42, 0.78)',
                  border: '1px solid rgba(56, 189, 248, 0.38)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 10,
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <strong style={{ fontSize: '0.92rem', color: '#7dd3fc' }}>
                    2. התקנה כאפליקציה בדפדפן (PWA — אופליין אוטומטי)
                  </strong>
                  {swCacheState.status === 'ready' ? (
                    <span style={{ fontSize: '0.72rem', color: '#6ee7b7', fontWeight: 800 }}>
                      ✓ {swCacheState.cached}/{swCacheState.total} קבצים שמורים אופליין
                    </span>
                  ) : swCacheState.status === 'cached' ? (
                    <span style={{ fontSize: '0.72rem', color: '#6ee7b7', fontWeight: 800 }}>
                      ✓ מטמון אופליין פעיל
                    </span>
                  ) : null}
                </div>
                <p style={{ margin: 0, fontSize: '0.79rem', color: '#cbd5e1', lineHeight: 1.55 }}>
                  האתר שומר את כל קבציו במטמון הדפדפן (Service Worker) כך שגם פתיחה רגילה של האתר או האפליקציה המותקנת תעבוד ללא אינטרנט.
                </p>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className="primary-btn"
                    onClick={handlePrecacheOffline}
                    disabled={swCacheState.status === 'caching'}
                    style={{ flex: '1 1 200px', justifyContent: 'center' }}
                  >
                    <CheckCircle2 size={15} />
                    <span>
                      {swCacheState.status === 'caching'
                        ? 'שומר את כל הקבצים לאופליין...'
                        : swCacheState.status === 'ready'
                          ? '✅ הכל שמור! רענן מטמון אופליין'
                          : 'שמור את כל המאמרים וה-3D לאופליין'}
                    </span>
                  </button>
                  {pwaInstallPrompt && (
                    <button
                      type="button"
                      className="primary-btn"
                      onClick={handleInstallPwa}
                      style={{
                        flex: '1 1 180px',
                        justifyContent: 'center',
                        background: 'linear-gradient(135deg, #6366f1, #4f46e5)',
                      }}
                    >
                      <Download size={15} /> התקן אפליקציה למחשב
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
