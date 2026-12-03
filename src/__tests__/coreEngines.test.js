import { describe, it, expect, beforeEach } from 'vitest';
import {
  createInitialPhysiology,
  stepPhysiology,
  disruptClotOnEvent,
  computeEcgRhythmSample,
  computeCapnographySample,
  evaluateStaticPhysiologySnapshot,
  CAT_OCCLUSION_MMHG,
} from '../engines/PhysiologyEngine';
import {
  createFsrsCardState,
  scheduleFsrsCard,
  computeFsrsRetrievability,
  evaluateTraumaOsce,
  CURRICULUM_TRACKS,
  recordSessionAttempt,
  resetLearningState,
  getLearningState,
  exportFlashcardsToAnkiTsv,
} from '../engines/LearningStore';
import {
  ORGAN_SYSTEMS,
  CANONICAL_STRUCTURES,
  CANONICAL_STRUCTURES_MAP,
  PATHOLOGY_OVERLAYS,
  generateCanonicalFlashcards,
  getPinQuizBank,
} from '../data/canonicalAnatomyRegistry';
import { SCENARIOS, BODY_REGIONS, FULL_BODY_ORGANS } from '../data/anatomyDatabase';

describe('Canonical Anatomy Registry (All 12 Systems & 110+ Structures)', () => {
  it('covers all 12 biological organ systems (11 standard + special senses)', () => {
    expect(ORGAN_SYSTEMS.length).toBe(12);
    const ids = ORGAN_SYSTEMS.map((s) => s.id);
    expect(ids).toEqual(
      expect.arrayContaining([
        'nervous',
        'cardiovascular',
        'respiratory',
        'digestive',
        'urinary',
        'endocrine',
        'reproductive',
        'skeletal',
        'muscular',
        'lymphatic',
        'integumentary',
        'special_senses',
      ])
    );
  });

  it('contains >= 100 unique structures covering every single organ system', () => {
    expect(CANONICAL_STRUCTURES.length).toBeGreaterThanOrEqual(105);
    const uniqueIds = new Set(CANONICAL_STRUCTURES.map((s) => s.id));
    expect(uniqueIds.size).toBe(CANONICAL_STRUCTURES.length);

    for (const sys of ORGAN_SYSTEMS) {
      const count = CANONICAL_STRUCTURES.filter((s) => s.organSystemId === sys.id).length;
      expect(count, `System ${sys.id} should have structures`).toBeGreaterThan(0);
    }
  });

  it('includes previously missing & split critical organs', () => {
    const mustExist = [
      'pancreas',
      'esophagus',
      'urinary_bladder',
      'thyroid_parathyroid',
      'adrenal_glands',
      'uterus',
      'ovaries_fallopian',
      'prostate',
      'testes',
      'gallbladder',
      'ureters',
      'appendix',
      'coronary_arteries',
      'gluteus_maximus',
      'hamstrings',
      'triceps',
      'scapula',
      'eyes_pupils',
      'ears_tympanic',
      'brain_ventricles_csf',
      'lymph_nodes_chains',
      'thoracic_duct',
    ];
    for (const id of mustExist) {
      expect(CANONICAL_STRUCTURES_MAP[id], `Missing structure ${id}`).toBeDefined();
    }
  });

  it('provides 8 pathology overlays, 200+ FSRS flashcards, and Pin Quiz bank', () => {
    expect(PATHOLOGY_OVERLAYS.length).toBeGreaterThanOrEqual(8);
    const cards = generateCanonicalFlashcards();
    expect(cards.length).toBeGreaterThanOrEqual(200);
    const pins = getPinQuizBank();
    expect(pins.length).toBeGreaterThanOrEqual(100);
    expect(Object.keys(FULL_BODY_ORGANS).length).toBeGreaterThanOrEqual(18);
  });
});

describe('PhysiologyEngine v3 Clinical Fixes & Multi-System Math', () => {
  it('P0 FIX: internal abdominal bleed NEVER reports bleedingStopped=true while hemorrhaging internally', () => {
    const sc = SCENARIOS.abdomen_internal;
    let phys = createInitialPhysiology(sc, 'male');
    const interventions = {
      glovesOn: true,
      gauzeLayers: 3,
      personalBandageOn: true,
      pressureStrength: 1.0,
      catPlaced: false,
      catWindlassTurns: 0,
      elevated: true,
      thermalBlanketOn: true,
    };
    for (let i = 0; i < 40; i++) {
      const res = stepPhysiology(phys, interventions, sc, 0.5, 0.5);
      phys = res.physiology;
    }
    expect(phys.externalBleedingStopped).toBe(true);
    expect(phys.internalBleedActive).toBe(true);
    expect(phys.bleedingStopped).toBe(false);
    expect(phys.internalRate).toBeGreaterThan(2.0);
  });

  it('P0 FIX: arterial bleed cannot form 100% stable clot while actively squirting without CAT', () => {
    const sc = SCENARIOS.arterial_forearm;
    let phys = createInitialPhysiology(sc, 'male');
    const interventions = {
      glovesOn: true,
      gauzeLayers: 2,
      personalBandageOn: true,
      pressureStrength: 0.9,
      catPlaced: false,
      catWindlassTurns: 0,
    };
    for (let i = 0; i < 60; i++) {
      phys = stepPhysiology(phys, interventions, sc, 0.5, 0.5).physiology;
    }
    expect(phys.arterialRate).toBeGreaterThan(0.5);
    expect(phys.clotStable).toBe(false);
    expect(phys.clotProgress).toBeLessThan(85);
  });

  it('P0 FIX: SAMPLE medication modifiers (Beta-Blocker & Anticoagulant) directly affect physiology', () => {
    const femoral = SCENARIOS.femoral_thigh;
    let phys = createInitialPhysiology(femoral, 'male');
    const none = { pressureStrength: 0, gauzeLayers: 0 };
    for (let i = 0; i < 60; i++) {
      phys = stepPhysiology(phys, none, femoral, 1.0, 1.0).physiology;
    }
    expect(phys.bloodLossPct).toBeGreaterThan(20);
    // Beta-blocker caps HR at 88 even in Class II-III shock!
    expect(phys.hr).toBeLessThanOrEqual(89);

    // Anticoagulant slows clotting compared to baseline
    const snapNormal = evaluateStaticPhysiologySnapshot({
      bloodLossPct: 10,
      tempC: 36.8,
      directPressurePct: 80,
      anticoagulantFactor: 1.0,
    });
    const snapEliquis = evaluateStaticPhysiologySnapshot({
      bloodLossPct: 10,
      tempC: 36.8,
      directPressurePct: 80,
      anticoagulantFactor: 0.55,
    });
    expect(snapEliquis.clotEfficiencyPct).toBeLessThan(snapNormal.clotEfficiencyPct);
  });

  it('eliminates directPressurePct=55 jump discontinuity in static physiology lab snapshot', () => {
    const at54 = evaluateStaticPhysiologySnapshot({ directPressurePct: 54 });
    const at55 = evaluateStaticPhysiologySnapshot({ directPressurePct: 55 });
    expect(Math.abs(at55.clotEfficiencyPct - at54.clotEfficiencyPct)).toBeLessThanOrEqual(3);
  });

  it('models Cushing triad when ICP rises in TBI scenario', () => {
    const sc = SCENARIOS.head_tbi_cushing;
    let phys = createInitialPhysiology(sc, 'male');
    for (let i = 0; i < 80; i++) {
      phys = stepPhysiology(phys, { pressureStrength: 0.5, gauzeLayers: 1 }, sc, 0.5, 0.5).physiology;
    }
    expect(phys.icpMmHg).toBeGreaterThan(23);
    expect(phys.cushingActive).toBe(true);
    expect(phys.sbp).toBeGreaterThan(145);
    expect(phys.hr).toBeLessThan(70);
  });

  it('chest_penetrating improves respiration significantly more with Chest Seal than plain gauze', () => {
    const sc = SCENARIOS.chest_penetrating;
    let physGauze = createInitialPhysiology(sc, 'male');
    let physSeal = createInitialPhysiology(sc, 'male');
    for (let i = 0; i < 20; i++) {
      physGauze = stepPhysiology(physGauze, { gauzeLayers: 2, pressureStrength: 0.8 }, sc, 0.5, 0.5).physiology;
      physSeal = stepPhysiology(physSeal, { chestSealOn: true, pressureStrength: 0.8 }, sc, 0.5, 0.5).physiology;
    }
    expect(physSeal.spo2).toBeGreaterThan(physGauze.spo2);
    expect(physSeal.rr).toBeLessThan(physGauze.rr);
  });

  it('generates distinct multi-rhythm ECG and Capnography waveforms without NaN', () => {
    const rhythms = ['sinus', 'vf', 'pvt', 'asystole', 'pea', 'stemi', 'afib', 'svt', 'av_block'];
    for (const r of rhythms) {
      for (let p = 0; p < 1; p += 0.1) {
        const v = computeEcgRhythmSample(p, r, 2);
        expect(Number.isFinite(v)).toBe(true);
      }
    }
    for (let b = 0; b < 1; b += 0.1) {
      const normal = computeCapnographySample(b, 38, 0);
      const asthma = computeCapnographySample(b, 48, 0.7);
      expect(Number.isFinite(normal)).toBe(true);
      expect(Number.isFinite(asthma)).toBe(true);
    }
  });

  it('disruptClotOnEvent tears young clot and triggers bleed surge', () => {
    const sc = SCENARIOS.venous_forearm;
    const phys = { ...createInitialPhysiology(sc, 'male'), clotProgress: 60 };
    const after = disruptClotOnEvent(phys, 'test');
    expect(after.clotProgress).toBeLessThan(20);
    expect(after.clotDisruptions).toBe(1);
    expect(after.bleedSurgeSec).toBeGreaterThan(2);
    expect(CAT_OCCLUSION_MMHG[3]).toBeGreaterThanOrEqual(190);
  });
});

describe('LearningStore: FSRS Spaced Repetition & OSCE Critical Fail Evaluator', () => {
  beforeEach(() => {
    resetLearningState();
  });

  it('schedules FSRS intervals monotonically across ratings (Again < Hard < Good < Easy)', () => {
    const now = 1700000000000;
    const base = createFsrsCardState('card_1', now);
    const rAgain = scheduleFsrsCard(base, 1, now);
    const rHard = scheduleFsrsCard(base, 2, now);
    const rGood = scheduleFsrsCard(base, 3, now);
    const rEasy = scheduleFsrsCard(base, 4, now);

    expect(rAgain.intervalDays).toBeLessThan(rHard.intervalDays);
    expect(rHard.intervalDays).toBeLessThan(rGood.intervalDays);
    expect(rGood.intervalDays).toBeLessThan(rEasy.intervalDays);

    // Subsequent Good review increases stability further
    const rGood2 = scheduleFsrsCard(rGood, 3, rGood.dueMs);
    expect(rGood2.stability).toBeGreaterThan(rGood.stability);
    expect(computeFsrsRetrievability(rGood, now)).toBeCloseTo(1, 2);
  });

  it('enforces Critical Safety Fail (0/28 hemorrhage pts & failed) when CAT is attempted on neck/chest/abdomen', () => {
    const result = evaluateTraumaOsce({
      physiology: { collapsed: false, bloodLossPct: 10, clotDisruptions: 0 },
      interventions: { glovesOn: true, gauzeLayers: 2, abAssessed: true, thermalBlanketOn: true },
      metrics: {
        touchedBloodWithoutGloves: false,
        firstPressureTimeSec: 10,
        catForbiddenAttempts: 1,
        catWrongAttempts: 0,
        gauzeRemovedErrors: 0,
      },
      scenario: SCENARIOS.neck_carotid,
      activeRegion: BODY_REGIONS.neck,
      mdaState: { called: true, callTimeSec: 15 },
      bystanders: { caller101: true },
      traumaSampleAsked: { S: true, A: true, M: true },
    });

    expect(result.criticalFail).toBe(true);
    expect(result.passed).toBe(false);
    expect(result.breakdown.controlScore).toBe(0);
    expect(result.errors).toContain('cat_forbidden_zone');
  });

  it('enforces Critical Safety Fail when impaled object is removed', () => {
    const result = evaluateTraumaOsce({
      physiology: { collapsed: false, bloodLossPct: 12, clotDisruptions: 0 },
      interventions: { glovesOn: true, gauzeLayers: 1, abAssessed: true },
      metrics: { impaledRemoved: true, firstPressureTimeSec: 12 },
      scenario: SCENARIOS.impaled_chest_object,
      activeRegion: BODY_REGIONS.chest,
      mdaState: { called: true, callTimeSec: 20 },
      bystanders: {},
      traumaSampleAsked: {},
    });
    expect(result.criticalFail).toBe(true);
    expect(result.passed).toBe(false);
    expect(result.errors).toContain('removed_impaled');
  });

  it('records session history, SABCDE mastery, and exports valid Anki TSV', () => {
    expect(CURRICULUM_TRACKS.length).toBe(4);
    recordSessionAttempt({
      type: 'trauma',
      scenarioId: 'arterial_forearm',
      title: 'אמה עורקי',
      score: 92,
      criticalFail: false,
      sabcdeChecks: { S: true, A: true, B: true, C: true, D: true, E: true },
      systemId: 'cardiovascular',
      errors: [],
    });
    const st = getLearningState();
    expect(st.history.length).toBe(1);
    expect(st.sabcdeMastery.C.passed).toBe(1);
    expect(st.completedScenarios.arterial_forearm.passed).toBe(true);

    const tsv = exportFlashcardsToAnkiTsv([{ front: 'שאלה\n1', back: 'תשובה\t1', tags: ['mda', 'cat'] }]);
    expect(tsv).toBe('שאלה 1\tתשובה 1\tmda cat');
  });
});
