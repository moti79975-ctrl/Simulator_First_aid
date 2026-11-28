import { describe, it, expect } from 'vitest';
import {
  ATLAS_SYSTEMS,
  ATLAS_STRUCTURES,
  AXIAL_SLICE_LEVELS,
  CAMERA_PRESETS,
} from '../data/atlas3DDatabase';
import { CANONICAL_STRUCTURES_MAP } from '../data/canonicalAnatomyRegistry';
import { buildFullBody3D } from '../components/atlas3d/HumanBody3DBuilder';

describe('3D Atlas & Radiological Axial Slice Integrity', () => {
  it('maintains backward-compatible base exports alongside expanded slices', () => {
    expect(ATLAS_SYSTEMS.length).toBe(6);
    expect(ATLAS_STRUCTURES.length).toBe(40);
    expect(CAMERA_PRESETS.length).toBeGreaterThanOrEqual(7);
    expect(AXIAL_SLICE_LEVELS.length).toBeGreaterThanOrEqual(14);
  });

  it('cleanly separates torso vs limb axial stacks so sliders never interleave', () => {
    const torso = AXIAL_SLICE_LEVELS.filter((s) => s.stack === 'torso');
    const limb = AXIAL_SLICE_LEVELS.filter((s) => s.stack === 'limb');
    expect(torso.length).toBeGreaterThanOrEqual(9);
    expect(limb.length).toBeGreaterThanOrEqual(5);
    expect(torso.length + limb.length).toBe(AXIAL_SLICE_LEVELS.length);
  });

  it('fixes all audited CT/MRI axial slice defects', () => {
    // 1. head_brain ventricles mapped to brain_ventricles_csf (NOT spinal_cord!)
    const head = AXIAL_SLICE_LEVELS.find((s) => s.id === 'head_brain');
    expect(head).toBeDefined();
    expect(head.shapes.some((sh) => sh.structureId === 'brain_ventricles_csf')).toBe(true);
    expect(head.shapes.some((sh) => sh.structureId === 'spinal_cord')).toBe(false);

    // 2. mid_calf now includes skin_envelope
    const calf = AXIAL_SLICE_LEVELS.find((s) => s.id === 'mid_calf');
    expect(calf).toBeDefined();
    expect(calf.shapes.some((sh) => sh.structureId === 'skin_envelope')).toBe(true);

    // 3. pelvis_s1 has bilateral sciatic nerves (>= 2 shapes)
    const pelvis = AXIAL_SLICE_LEVELS.find((s) => s.id === 'pelvis_s1');
    expect(pelvis).toBeDefined();
    const sciaticCount = pelvis.shapes.filter((sh) => sh.structureId === 'sciatic_femoral_nerve').length;
    expect(sciaticCount).toBeGreaterThanOrEqual(2);

    // 4. clavicle_t1 and pelvis_bladder slices exist with newly added organs
    const clav = AXIAL_SLICE_LEVELS.find((s) => s.id === 'clavicle_t1');
    expect(clav).toBeDefined();
    expect(clav.shapes.some((sh) => sh.structureId === 'clavicle')).toBe(true);
    expect(clav.shapes.some((sh) => sh.structureId === 'esophagus')).toBe(true);

    const bladderSlice = AXIAL_SLICE_LEVELS.find((s) => s.id === 'pelvis_bladder');
    expect(bladderSlice).toBeDefined();
    expect(bladderSlice.shapes.some((sh) => sh.structureId === 'urinary_bladder')).toBe(true);
    expect(bladderSlice.shapes.some((sh) => sh.structureId === 'uterus')).toBe(true);

    // 5. Every single shape structureId across ALL slices resolves in CANONICAL_STRUCTURES_MAP!
    for (const slice of AXIAL_SLICE_LEVELS) {
      for (const sh of slice.shapes) {
        expect(
          CANONICAL_STRUCTURES_MAP[sh.structureId],
          `Unmapped structureId "${sh.structureId}" in slice "${slice.id}"`
        ).toBeDefined();
      }
    }
  });

  it('builds complete male and pregnant female 3D bodies with all new & split organs mapped to Canonical Registry', () => {
    const prevDoc = globalThis.document;
    const stubCtx = new Proxy(
      {},
      {
        get: () => () => ({ addColorStop() {} }),
      }
    );
    globalThis.document = {
      createElement: () => ({ width: 256, height: 256, getContext: () => stubCtx }),
    };

    try {
      const male = buildFullBody3D('male');
      const femPreg = buildFullBody3D('female', { pregnant: true });

      const maleIds = new Set();
      const femIds = new Set();
      male.rootGroup.traverse((o) => {
        if (o.isMesh && o.userData?.structureId) {
          maleIds.add(o.userData.structureId);
          expect(
            CANONICAL_STRUCTURES_MAP[o.userData.structureId],
            `Unmapped male 3D mesh ID: ${o.userData.structureId}`
          ).toBeDefined();
        }
      });
      femPreg.rootGroup.traverse((o) => {
        if (o.isMesh && o.userData?.structureId) {
          femIds.add(o.userData.structureId);
          expect(
            CANONICAL_STRUCTURES_MAP[o.userData.structureId],
            `Unmapped female 3D mesh ID: ${o.userData.structureId}`
          ).toBeDefined();
        }
      });

      const combined = new Set([...maleIds, ...femIds]);
      // Expanded from original 40 coarse IDs to 75+ distinct tagged 3D organs/muscles/bones/vessels/nerves!
      expect(combined.size).toBeGreaterThanOrEqual(70);

      // Verify previously missing & mis-tagged organs are now built and accurately tagged in 3D
      for (const id of [
        'gluteus_maximus',
        'hamstrings',
        'triceps',
        'scapula',
        'gallbladder',
        'adrenal_glands',
        'ureters',
        'pancreas',
        'esophagus',
        'urinary_bladder',
        'thyroid_parathyroid',
        'eyes_pupils',
        'lymph_nodes_chains',
        'coronary_arteries',
        'cervical_spine',
        'thoracic_spine',
        'lumbar_spine',
      ]) {
        expect(combined.has(id), `Expected 3D mesh for ${id}`).toBe(true);
      }

      // Sex-specific reproductive organs
      expect(maleIds.has('prostate')).toBe(true);
      expect(maleIds.has('testes')).toBe(true);
      expect(femIds.has('uterus')).toBe(true);
      expect(femIds.has('ovaries_fallopian')).toBe(true);

      // Pathology overlays exist
      expect(male.pathologyOverlays).toBeDefined();
      expect(Object.keys(male.pathologyOverlays).length).toBeGreaterThanOrEqual(7);

      // Clean GPU disposal
      expect(() => male.dispose()).not.toThrow();
      expect(() => femPreg.dispose()).not.toThrow();
    } finally {
      globalThis.document = prevDoc;
    }
  });
});
