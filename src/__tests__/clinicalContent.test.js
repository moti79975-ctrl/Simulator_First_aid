import { describe, it, expect } from 'vitest';
import {
  EMERGENCY_ABC_SCENARIOS,
  EMERGENCY_CATEGORIES,
  TRAUMA_SAMPLE_ANSWERS,
  MCI_CASUALTIES_SCENARIOS,
  PHYSIOLOGY_PREDICTION_CHALLENGES,
  SAMPLE_QUESTIONS,
} from '../data/emergencyMedicalDatabase';
import { SCENARIOS } from '../data/anatomyDatabase';

describe('Expanded MDA & AHA 2025 Clinical Scenarios Database', () => {
  it('provides bespoke SAMPLE answers for all 12 built-in trauma scenarios', () => {
    const scenarioIds = Object.keys(SCENARIOS);
    expect(scenarioIds.length).toBe(12);
    for (const id of scenarioIds) {
      expect(TRAUMA_SAMPLE_ANSWERS[id], `Missing SAMPLE answers for ${id}`).toBeDefined();
      for (const q of SAMPLE_QUESTIONS) {
        expect(TRAUMA_SAMPLE_ANSWERS[id][q.key]).toBeTruthy();
      }
    }
  });

  it('contains >= 20 complete Emergency Clinical scenarios covering all 6 categories and AHA 2025 updates', () => {
    const list = Object.values(EMERGENCY_ABC_SCENARIOS);
    expect(list.length).toBeGreaterThanOrEqual(20);
    expect(EMERGENCY_CATEGORIES.length).toBeGreaterThanOrEqual(6);

    const mustHave = [
      'cpr_vf',
      'cpr_pvt',
      'cpr_asystole',
      'cpr_pea',
      'acs_stemi',
      'pulmonary_edema',
      'choking_airway',
      'choking_infant',
      'asthma_attack',
      'tension_pneumo',
      'drowning_hypoxia',
      'co_poisoning',
      'anaphylaxis_epipen',
      'opioid_overdose',
      'snake_viper_bite',
      'stroke_fast',
      'seizure_epilepsy',
      'hypoglycemia_dka',
      'syncope_vasovagal',
      'pregnancy_lud',
      'heatstroke_hypothermia',
      'pfa_maase',
    ];

    for (const id of mustHave) {
      const sc = EMERGENCY_ABC_SCENARIOS[id];
      expect(sc, `Missing emergency scenario ${id}`).toBeDefined();
      expect(sc.curriculumLevel).toBeGreaterThanOrEqual(1);
      expect(sc.curriculumLevel).toBeLessThanOrEqual(4);
      expect(sc.physicalExam).toBeDefined();
      expect(sc.sampleAnswers).toBeDefined();
      if (sc.interactiveMode === 'clinical_protocol') {
        expect(Array.isArray(sc.protocolSteps)).toBe(true);
        expect(sc.protocolSteps.some((s) => s.kind === 'required')).toBe(true);
      }
    }
  });

  it('provides 2 complete 8-casualty MCI START/JumpSTART scenarios with valid triage categories & pediatric cases', () => {
    const incidents = Object.values(MCI_CASUALTIES_SCENARIOS);
    expect(incidents.length).toBeGreaterThanOrEqual(2);
    const validTags = new Set(['green', 'yellow', 'red', 'black']);

    for (const inc of incidents) {
      expect(inc.casualties.length).toBe(8);
      const pediatricCount = inc.casualties.filter((c) => c.isPediatric).length;
      expect(pediatricCount).toBeGreaterThanOrEqual(2);

      for (const c of inc.casualties) {
        expect(validTags.has(c.expectedTag), `Invalid tag on ${c.id}`).toBe(true);
        expect(c.rationaleHe).toBeTruthy();
      }
    }
  });

  it('includes 6 Predict-Observe-Explain physiology lab challenges with valid answers', () => {
    expect(PHYSIOLOGY_PREDICTION_CHALLENGES.length).toBeGreaterThanOrEqual(6);
    for (const ch of PHYSIOLOGY_PREDICTION_CHALLENGES) {
      expect(ch.options.length).toBeGreaterThanOrEqual(3);
      expect(ch.options.some((o) => o.id === ch.correctId)).toBe(true);
    }
  });
});
