/**
 * src/engines/PhysiologyEngine.js
 * מנוע פיזיולוגי-מתמטי מאוחד בזמן אמת (Unified Multi-System Physiology Engine v3):
 * - נפח דם, איבוד דם, הפרדת דימום חיצוני מפנימי ושלבי הלם (ATLS I–IV + קרדיוגני/חסימתי/אנפילקטי/נוירוגני)
 * - המודינמיקה מלאה: SV, CO, SVR, SBP/DBP, MAP, Pulse Pressure, Shock Index, Perfusion Index
 * - נשימה וגזים: RR, SpO2, SaO2, EtCO2 (קפנוגרפיה), חמצן משלים (FiO2), אטימת חזה אוטמת
 * - נוירולוגיה: AVPU, GCS מפורט (E+V+M), לחץ תוך-גולגולתי (ICP), CPP = MAP - ICP, משולש קושינג, אישונים
 * - מטבוליזם ותרמורגולציה: טמפרטורה, שמיכת מילוט (שלב E), לקטט/pH, גלוקוז בדם
 * - תרופות וגורמי רקע מ-SAMPLE: מדללי דם (אספירין/אליקוויס), חוסמי בטא, היריון (>20 שב' + לחץ IVC), ילדים
 * - מחולל אק"ג רב-קצבי (Sinus, VF, pVT, Asystole, PEA, STEMI, AFib, SVT, AV Block), פלת' וקפנוגרפיה
 */

export const TOTAL_BLOOD_VOLUME_ML = 5000;
export const CAT_OCCLUSION_MMHG = [0, 68, 118, 195];

export function createInitialPhysiology(scenario, gender = 'male') {
  const mods = scenario?.patientModifiers || {};
  const baseVol = mods.pediatricWeightKg
    ? Math.round(mods.pediatricWeightKg * 75)
    : gender === 'female'
      ? mods.pregnant
        ? 5800
        : 4500
      : TOTAL_BLOOD_VOLUME_ML;

  const initialBleed =
    (scenario?.baseArterialRate || 0) +
    (scenario?.baseVenousRate || 0) +
    (scenario?.internalBleedRate || 0);
  const respPen = scenario?.respiratoryCompromise || 0;
  const initSpo2 = Math.round(99 - respPen * 8);
  const initRr = Math.round(15 + respPen * 10);
  const initIcp = mods.initialIcpMmHg ?? 10;
  const initGlucose = mods.initialGlucoseMgDl ?? 96;
  const initSbp = mods.initialSbp ?? 122;
  const initDbp = mods.initialDbp ?? 78;
  const initHr = mods.initialHr ?? 76;
  const initMap = Math.round(initDbp + (initSbp - initDbp) / 3);

  return {
    elapsedSec: 0,
    totalBloodVolumeMl: baseVol,
    bloodLostMl: 0,
    bloodVolumeMl: baseVol,
    bloodLossPct: 0,

    // Live bleeding flow rates (mL/sec)
    arterialRate: scenario?.baseArterialRate || 0,
    venousRate: scenario?.baseVenousRate || 0,
    internalRate: scenario?.internalBleedRate || 0,
    totalBleedRate: initialBleed,
    bleedSurgeSec: 0,

    // Core Hemodynamic Vitals
    hr: initHr,
    rr: initRr,
    sbp: initSbp,
    dbp: initDbp,
    map: initMap,
    pulsePressure: Math.max(10, initSbp - initDbp),
    shockIndex: Number((initHr / Math.max(40, initSbp)).toFixed(2)),
    svMl: 72,
    coLpm: Number(((72 * initHr) / 1000).toFixed(2)),
    svrDynes: 1120,
    spo2: initSpo2,
    saO2: initSpo2,
    perfusionIndex: 4.2,
    etco2: 38,
    tempC: mods.initialTempC ?? 36.8,
    glucoseMgDl: initGlucose,
    lactateMmol: 1.1,
    arterialPh: 7.4,

    // Neurological state
    avpu: 'A',
    gcs: 15,
    gcsComponents: { e: 4, v: 5, m: 6 },
    icpMmHg: initIcp,
    cppMmHg: Math.max(20, initMap - initIcp),
    pupils: mods.initialPupils || 'PERRLA (3 מ"מ שווים ומגיבים)',
    cushingActive: false,

    // Cardiac Rhythm
    rhythm: scenario?.initialRhythm || 'sinus',

    // Shock classification & Perfusion
    shockType: scenario?.shockType || 'hypovolemic',
    shockClass: 0, // 0=Normal, 1..4=ATLS Classes I-IV
    compensationState: 'תקין (הומאוסטזיס)',
    isDecompensated: false,
    vasoconstriction: 0, // 0..1 sympathetic tone
    capillaryRefillSec: 1.5,
    skinSigns: 'חם, ורוד ויבש',

    // Patient physiological modifiers (from SAMPLE / Scenario)
    patientModifiers: {
      anticoagulantFactor: mods.anticoagulantFactor ?? 1.0, // <1 slows clotting (e.g., 0.55 on Eliquis, 0.72 on Aspirin)
      betaBlockerMaxHr: mods.betaBlockerMaxHr ?? null, // e.g., 88 bpm cap masking tachycardia
      pregnant: Boolean(mods.pregnant),
      pediatricWeightKg: mods.pediatricWeightKg ?? null,
      burnTbsaPct: mods.burnTbsaPct ?? 0,
      hasTbi: Boolean(mods.hasTbi || scenario?.hasTbi),
    },

    // Coagulation Model (Primary platelet plug -> Secondary fibrin mesh)
    clotProgress: 0, // 0..100
    clotStage: 'ללא קריש פעיל',
    clotStable: false,
    clotDisruptions: 0,
    lastClotWarning: null,
    continuousPressureSec: 0,

    // Dressing & Wound visual dynamics
    gauzeSaturation: 0, // 0..1
    woundPoolLevel: scenario?.isInternalBleed ? 0.06 : 0.25,
    pulsePhase: 0,

    // Outcome flags (explicitly separating external vs internal control!)
    externalBleedingStopped: initialBleed === 0,
    internalBleedActive: Boolean(scenario?.isInternalBleed && (scenario?.internalBleedRate || 0) > 0),
    bleedingStopped: false,
    bleedingStoppedAtSec: null,
    collapsed: false,

    // Time-series history for Debrief chart (sampled every 2s)
    lastSampleSec: 0,
    history: [
      {
        t: 0,
        hr: initHr,
        sbp: initSbp,
        spo2: initSpo2,
        bloodLostMl: 0,
      },
    ],
    interventionMarkers: [], // { t, label }
  };
}

/**
 * מדרגת זרימת לחץ עורקי (0..1): עלייה חדה בסיסטולה, שקע דיקרוטי, דעיכה דיאסטולית
 */
export function computeArterialWave(phase) {
  const p = ((phase % 1) + 1) % 1;
  if (p < 0.15) {
    return Math.sin((p / 0.15) * Math.PI * 0.5);
  }
  if (p < 0.34) {
    const t = (p - 0.15) / 0.19;
    return 1.0 - 0.52 * Math.sin(t * Math.PI * 0.5);
  }
  if (p < 0.47) {
    const t = (p - 0.34) / 0.13;
    return 0.48 + 0.12 * Math.sin(t * Math.PI);
  }
  const t = (p - 0.47) / 0.53;
  return 0.48 * Math.pow(1 - t, 1.55);
}

/**
 * מחולל אות אק"ג (ECG Lead II) ריאליסטי לפי פאזת פעימה ודרגת הלם (תאימות מלאה לאחור)
 */
export function computeEcgSample(phase, shockClass = 0, rhythm = 'sinus') {
  return computeEcgRhythmSample(phase, rhythm, shockClass);
}

/**
 * מחולל אק"ג רב-קצבי (Sinus, VF, pVT, Asystole, PEA, STEMI, AFib, SVT, AV Block)
 */
export function computeEcgRhythmSample(phase, rhythm = 'sinus', shockClass = 0) {
  const p = ((phase % 1) + 1) % 1;
  const tAbs = phase;

  if (rhythm === 'asystole') {
    return Math.sin(tAbs * 1.4) * 0.012 + (Math.random() - 0.5) * 0.01;
  }

  if (rhythm === 'vf') {
    return (
      Math.sin(tAbs * 19.3) * 0.36 +
      Math.sin(tAbs * 31.7 + 1.1) * 0.24 +
      Math.cos(tAbs * 47.1) * 0.14 +
      (Math.random() - 0.5) * 0.08
    );
  }

  if (rhythm === 'pvt') {
    // Wide monomorphic ventricular tachycardia (sawtooth/sine-like wide complexes)
    const fastP = ((tAbs * 2.4) % 1 + 1) % 1;
    const base = Math.sin(fastP * Math.PI * 2);
    return base * 0.78 + Math.sin(fastP * Math.PI * 4) * 0.18;
  }

  if (rhythm === 'svt') {
    // Rapid narrow QRS, buried P-wave
    const fastP = ((tAbs * 2.1) % 1 + 1) % 1;
    if (fastP >= 0.18 && fastP < 0.24) return 1.05 * Math.sin(((fastP - 0.18) / 0.06) * Math.PI);
    if (fastP >= 0.24 && fastP < 0.28) return -0.24 * Math.sin(((fastP - 0.24) / 0.04) * Math.PI);
    if (fastP >= 0.4 && fastP < 0.62) return 0.22 * Math.sin(((fastP - 0.4) / 0.22) * Math.PI);
    return 0;
  }

  if (rhythm === 'afib') {
    // Fibrillatory baseline, no P wave, irregular QRS timing approximated via harmonic warp
    const fWave = Math.sin(tAbs * 38) * 0.045 + Math.cos(tAbs * 51) * 0.03;
    const warped = ((p + 0.07 * Math.sin(Math.floor(tAbs) * 2.3)) % 1 + 1) % 1;
    if (warped >= 0.21 && warped < 0.245) {
      return 1.08 * Math.sin(((warped - 0.21) / 0.035) * Math.PI) + fWave;
    }
    if (warped >= 0.245 && warped < 0.28) {
      return -0.22 * Math.sin(((warped - 0.245) / 0.035) * Math.PI) + fWave;
    }
    if (warped >= 0.42 && warped < 0.6) {
      return 0.21 * Math.sin(((warped - 0.42) / 0.18) * Math.PI) + fWave;
    }
    return fWave;
  }

  if (rhythm === 'av_block') {
    // 3rd-degree / Mobitz II: extra unconducted P waves + wide escape QRS
    const pRate = ((tAbs * 1.8) % 1 + 1) % 1;
    let v = 0;
    if (pRate > 0.1 && pRate < 0.22) {
      v += 0.16 * Math.sin(((pRate - 0.1) / 0.12) * Math.PI);
    }
    if (p >= 0.25 && p < 0.34) {
      v += 0.92 * Math.sin(((p - 0.25) / 0.09) * Math.PI);
    } else if (p >= 0.34 && p < 0.4) {
      v -= 0.3 * Math.sin(((p - 0.34) / 0.06) * Math.PI);
    } else if (p >= 0.5 && p < 0.72) {
      v += 0.24 * Math.sin(((p - 0.5) / 0.22) * Math.PI);
    }
    return v;
  }

  let v = 0;
  // P wave
  if (p > 0.06 && p < 0.15) {
    v = 0.15 * Math.sin(((p - 0.06) / 0.09) * Math.PI);
  }
  // Q dip
  else if (p >= 0.19 && p < 0.22) {
    v = -0.17 * ((p - 0.19) / 0.03);
  }
  // R spike
  else if (p >= 0.22 && p < 0.255) {
    const t = (p - 0.22) / 0.035;
    v = -0.17 + 1.22 * Math.sin(t * Math.PI);
  }
  // S dip
  else if (p >= 0.255 && p < 0.29) {
    const t = (p - 0.255) / 0.035;
    v = -0.27 * Math.sin(t * Math.PI);
  }
  // ST segment (Tombstone elevation in STEMI vs depression in severe shock)
  else if (p >= 0.29 && p < 0.42) {
    if (rhythm === 'stemi') {
      const t = (p - 0.29) / 0.13;
      v = 0.34 + 0.08 * Math.sin(t * Math.PI);
    } else if (shockClass >= 3) {
      v = -0.09;
    }
  }
  // T wave
  else if (p >= 0.42 && p < 0.61) {
    const tAmp = rhythm === 'stemi' ? 0.44 : 0.26;
    v = tAmp * Math.sin(((p - 0.42) / 0.19) * Math.PI);
  }

  // PEA looks like slow organized complexes without mechanical pulse
  if (rhythm === 'pea') {
    v *= 0.85;
  }

  return v + (Math.random() - 0.5) * 0.015;
}

/**
 * מחולל גל דופק פלת'יזמוגרף (SpO2 Pleth) — משרעתו נחלשת בכיווץ כלי דם ובהלם!
 */
export function computePlethSample(phase, vasoconstriction = 0, spo2 = 99) {
  const p = (((phase - 0.18) % 1) + 1) % 1;
  const wave = computeArterialWave(p);
  const perfusionAmp = Math.max(0.14, 1.0 - vasoconstriction * 0.68 - Math.max(0, 95 - spo2) * 0.018);
  return wave * perfusionAmp;
}

/**
 * מחולל גל קפנוגרפיה (EtCO2 Waveform) — מרובע תקין או "סנפיר כריש" בברונכוספזם!
 */
export function computeCapnographySample(breathPhase, etco2 = 38, bronchospasm = 0) {
  const p = ((breathPhase % 1) + 1) % 1;
  const scale = Math.max(0, Math.min(1.4, etco2 / 40));
  // Inspiration (0..0.38): near zero
  if (p < 0.38) return 0.02;
  // Expiratory upstroke + alveolar plateau (0.38..0.92)
  if (p < 0.92) {
    const t = (p - 0.38) / 0.54;
    if (bronchospasm > 0.2) {
      // Classic "shark-fin" upward sloping plateau in asthma / anaphylaxis
      return Math.pow(t, 0.55 + bronchospasm * 0.6) * scale;
    }
    if (t < 0.14) return (t / 0.14) * 0.92 * scale;
    return (0.92 + 0.08 * t) * scale;
  }
  // Rapid drop on next inspiration
  const t = (p - 0.92) / 0.08;
  return (1 - t) * scale;
}

/**
 * הרס קריש יזום כאשר המשתמש מסיר גזה ספוגה או משחרר לחץ מוקדם מדי
 */
export function disruptClotOnEvent(phys, reason) {
  const next = { ...phys };
  if (next.clotProgress > 10) {
    next.clotProgress = Math.max(0, next.clotProgress * 0.18);
    next.clotStable = false;
    next.clotStage = getClotStageLabel(next.clotProgress);
    next.clotDisruptions = (next.clotDisruptions || 0) + 1;
    next.bleedSurgeSec = 3.2;
    next.continuousPressureSec = 0;
    next.lastClotWarning = reason;
  }
  return next;
}

function getClotStageLabel(progress) {
  if (progress < 12) return 'ללא קריש פעיל';
  if (progress < 42) return 'היצמדות טסיות (פקק ראשוני פגיע)';
  if (progress < 85) return 'רשת פיברין צעירה (שביר — אל תשחרר לחץ!)';
  return 'קריש פיברין יציב ✓';
}

function computeGcsBreakdown(gcs) {
  if (gcs >= 15) return { e: 4, v: 5, m: 6 };
  if (gcs >= 14) return { e: 4, v: 4, m: 6 };
  if (gcs >= 12) return { e: 3, v: 4, m: 5 };
  if (gcs >= 8) return { e: 2, v: 2, m: 4 };
  return { e: 1, v: 1, m: 1 };
}

/**
 * מקור אמת יחיד למעבדת הפיזיולוגיה (PhysiologyLabTab) — ללא כפילות או חוסר רציפות!
 */
export function evaluateStaticPhysiologySnapshot({
  bloodLossPct = 0,
  tempC = 36.8,
  airwayBlockPct = 0,
  directPressurePct = 0,
  gender = 'male',
  anticoagulantFactor = 1.0,
  betaBlocker = false,
  oxygenLpm = 0,
  icpMmHg = 10,
}) {
  const totalBloodMl = gender === 'female' ? 4500 : TOTAL_BLOOD_VOLUME_ML;
  const lostMl = Math.round((totalBloodMl * bloodLossPct) / 100);
  const loss = Math.max(0, Math.min(54, bloodLossPct));

  // Textbook continuous hypothermia coagulation penalty (~10% per 1°C below 36.5°C, steeper below 35°C)
  const tempDeficit = Math.max(0, 36.5 - tempC);
  const tempClotFactor = Math.max(0.18, 1 - tempDeficit * 0.14 - Math.max(0, 35.0 - tempC) * 0.1);
  const enzymePct = Math.round(tempClotFactor * anticoagulantFactor * 100);

  let shockClass = 0;
  let hr = 76;
  let sbp = 122;
  let dbp = 78;
  let rr = 15;
  let vasoconstriction = 0.08;
  let avpu = 'A';
  let gcs = 15;

  if (loss < 15) {
    const t = loss / 15;
    shockClass = loss < 5 ? 0 : 1;
    hr = 76 + t * 23;
    sbp = 122 - t * 3;
    dbp = 78 + t * 3;
    rr = 15 + t * 4;
    vasoconstriction = 0.1 + t * 0.25;
  } else if (loss < 30) {
    const t = (loss - 15) / 15;
    shockClass = 2;
    hr = 99 + t * 25;
    sbp = 119 - t * 17;
    dbp = 81 - t * 9;
    rr = 19 + t * 8;
    vasoconstriction = 0.35 + t * 0.35;
    avpu = loss < 22 ? 'A' : 'V';
    gcs = loss < 22 ? 14 : 12;
  } else if (loss < 40) {
    const t = (loss - 30) / 10;
    shockClass = 3;
    hr = 124 + t * 22;
    sbp = 102 - t * 26;
    dbp = 72 - t * 22;
    rr = 27 + t * 9;
    vasoconstriction = 0.7 + t * 0.2;
    avpu = 'P';
    gcs = 8;
  } else {
    const t = Math.min(1, (loss - 40) / 12);
    shockClass = 4;
    hr = t < 0.6 ? 146 + t * 22 : 159 - (t - 0.6) * 140;
    sbp = 76 - t * 30;
    dbp = 50 - t * 22;
    rr = 36 + t * 6;
    vasoconstriction = 0.9 + t * 0.08;
    avpu = 'U';
    gcs = 3;
  }

  // Cushing's triad if ICP elevated (>20 mmHg)
  const cushingActive = icpMmHg > 22;
  if (cushingActive) {
    const icpExcess = Math.min(30, icpMmHg - 22);
    sbp += icpExcess * 2.1; // Reflex hypertension to defend CPP
    hr = Math.max(44, hr - icpExcess * 1.4); // Reflex bradycardia
    rr = Math.max(8, rr - icpExcess * 0.25);
    if (icpMmHg > 28) {
      avpu = 'P';
      gcs = Math.min(gcs, 8);
    }
  }

  // Beta-blocker masks compensatory tachycardia!
  if (betaBlocker) {
    hr = Math.min(hr, 82);
  }

  // Airway block & supplemental O2 effect on SaO2 / SpO2 & RR
  const o2Rescue = Math.min(6, oxygenLpm * 0.45);
  const airwaySpo2Drop = Math.pow(airwayBlockPct / 100, 1.3) * 34;
  // Pure hemorrhage preserves arterial SaO2 (~95-99%) while dropping peripheral Perfusion Index!
  const saO2 = Math.max(64, Math.min(100, Math.round(99 - airwaySpo2Drop - Math.max(0, loss - 32) * 0.25 + o2Rescue)));
  const perfusionIndex = Number(Math.max(0.2, 4.5 * (1 - vasoconstriction * 0.85)).toFixed(2));
  rr = Math.round(rr + (airwayBlockPct / 100) * 14);

  const map = Math.round(dbp + (sbp - dbp) / 3);
  const cpp = Math.max(15, map - Math.round(icpMmHg));
  const pp = Math.max(10, Math.round(sbp - dbp));
  const shockIndex = Number((hr / Math.max(40, sbp)).toFixed(2));
  const svMl = Math.max(18, Math.round(72 * (1 - loss * 0.0135)));
  const coLpm = Number(((svMl * hr) / 1000).toFixed(2));
  const svrDynes = Math.round(950 + vasoconstriction * 1450);
  const etco2 = Math.max(14, Math.round(38 - (loss / 50) * 16 + (airwayBlockPct / 100) * 18));
  const lactateMmol = Number((1.0 + Math.pow(loss / 18, 2.1) + (airwayBlockPct / 100) * 2.2).toFixed(1));
  const arterialPh = Number(Math.max(7.05, 7.4 - (lactateMmol - 1.0) * 0.032).toFixed(2));

  // Smooth, continuous clotting efficiency (fixes jump discontinuity at directPressurePct === 55!)
  const pressureFactor = Math.min(1, directPressurePct / 75);
  const clotEfficiencyPct = Math.round(
    Math.max(5, Math.min(100, (15 + pressureFactor * 85) * tempClotFactor * anticoagulantFactor))
  );

  const o2DeliveryPct = Math.round(
    Math.max(12, Math.min(100, ((100 - loss) / 100) * (saO2 / 99) * (coLpm / 5.4) * 100))
  );

  return {
    totalBloodMl,
    lostMl,
    bloodLossPct: loss,
    shockClass,
    hr: Math.round(hr),
    sbp: Math.round(sbp),
    dbp: Math.round(dbp),
    map,
    cpp,
    icpMmHg: Math.round(icpMmHg),
    pp,
    shockIndex,
    svMl,
    coLpm,
    svrDynes,
    rr,
    spo2: saO2,
    saO2,
    perfusionIndex,
    etco2,
    lactateMmol,
    arterialPh,
    vasoconstriction,
    avpu,
    gcs,
    cushingActive,
    enzymePct,
    clotEfficiencyPct,
    o2DeliveryPct,
    lethalTriadActive: loss >= 25 && tempC <= 35.5 && arterialPh < 7.32,
  };
}

/**
 * צעד סימולציה מתמטי מלא בזמן אמת (dtSim בשניות סימולציה, dtReal בשניות אמת)
 */
export function stepPhysiology(prev, interventions, scenario, dtSim, dtReal) {
  const events = [];
  const next = { ...prev };
  const mods = prev.patientModifiers || scenario?.patientModifiers || {};

  next.elapsedSec += dtSim;
  if (next.bleedSurgeSec > 0) {
    next.bleedSurgeSec = Math.max(0, next.bleedSurgeSec - dtSim);
  }

  const hasDirectPressure = (interventions.pressureStrength || 0) > 0.35;
  const hasFirmCompression = hasDirectPressure || Boolean(interventions.personalBandageOn) || Boolean(interventions.woundPackingOn);
  const catOcclusion = interventions.catPlaced
    ? CAT_OCCLUSION_MMHG[interventions.catWindlassTurns || 0] || 0
    : 0;

  // Consistent CAT occlusion threshold (16 mmHg above SBP, higher on massive thigh girth)
  const catGirthMargin = scenario?.bodyRegionId === 'thigh' ? 28 : 16;
  const catFullyBlocked = catOcclusion > 0 && catOcclusion >= prev.sbp + catGirthMargin;

  // -----------------------------------------------------------
  // 1. PREMATURE PRESSURE RELEASE -> CLOT DESTRUCTION CHECK
  // -----------------------------------------------------------
  const prevWasPressing = prev.continuousPressureSec > 1.2;
  if (
    prevWasPressing &&
    !hasFirmCompression &&
    !catFullyBlocked &&
    prev.clotProgress >= 14 &&
    prev.clotProgress < 85
  ) {
    next.clotProgress = Math.max(0, prev.clotProgress * 0.2);
    next.clotStable = false;
    next.clotDisruptions = prev.clotDisruptions + 1;
    next.bleedSurgeSec = 3.5;
    next.continuousPressureSec = 0;
    const msg =
      '⚠️ קריש הדם נהרס! שחררת את הלחץ הישיר מוקדם מדי לפני שרשת הפיברין התייצבה — זרם הדם קרע את הקריש והדימום התגבר מחדש!';
    next.lastClotWarning = msg;
    events.push({ type: 'clot_destroyed', severity: 'bad', message: msg });
  }

  if (hasFirmCompression) {
    next.continuousPressureSec = prev.continuousPressureSec + dtSim;
  } else {
    next.continuousPressureSec = 0;
  }

  // -----------------------------------------------------------
  // 2. HEMODYNAMIC BLEEDING RATES (Arterial, Venous, Internal)
  // -----------------------------------------------------------
  const bpFactor = Math.max(0.32, prev.sbp / 122);
  const surgeMultiplier = next.bleedSurgeSec > 0 ? 1.38 : 1.0;

  // --- Arterial flow ---
  let artRate = 0;
  if (scenario.hasArterial) {
    artRate = (scenario.baseArterialRate || 0) * bpFactor * surgeMultiplier;

    if (catOcclusion > 0) {
      if (catFullyBlocked) {
        artRate = 0;
      } else {
        const remain = Math.max(0, 1 - catOcclusion / (prev.sbp + catGirthMargin));
        artRate *= Math.pow(remain, 1.35);
      }
    }

    if (artRate > 0) {
      let damp = 1.0;
      const gauzeBonus =
        (interventions.gauzeLayers || 0) > 0
          ? 0.08 + Math.min(3, interventions.gauzeLayers) * 0.04
          : 0;
      if ((interventions.pressureStrength || 0) > 0.05) {
        damp *= 1 - interventions.pressureStrength * (0.64 + gauzeBonus);
      }
      if (interventions.personalBandageOn) {
        damp *= (interventions.pressureStrength || 0) > 0.4 ? 0.78 : 0.44;
      }
      // Junctional hemostatic wound packing + sustained pressure can achieve arterial control where CAT is forbidden!
      if (interventions.woundPackingOn) {
        damp *= hasDirectPressure ? 0.06 : 0.22;
      }
      if (interventions.impaledStabilized && scenario.hasImpaledObject) {
        damp *= 0.14;
      }
      if (interventions.splintOn && scenario.isFracture) {
        damp *= 0.45;
      }
      artRate *= damp;
      artRate *= 1 - Math.min(0.28, (next.clotProgress / 100) * 0.35);
      if (interventions.woundPackingOn && next.clotStable && hasFirmCompression) {
        artRate = 0;
      }
    }
  }

  // --- Venous flow ---
  let venRate = 0;
  if (scenario.hasVenous) {
    venRate = (scenario.baseVenousRate || 0) * bpFactor * surgeMultiplier;

    if (catOcclusion >= 115) {
      venRate = 0;
    } else {
      // Mild hydrostatic assist on limb venous bleeds only (per updated guidelines: primary control is pressure/packing)
      if (interventions.elevated && scenario.bodyRegionId !== 'abdomen' && scenario.bodyRegionId !== 'chest' && scenario.bodyRegionId !== 'neck') {
        venRate *= 0.82;
      }
      if ((interventions.pressureStrength || 0) > 0.05) {
        const gauzeBoost = (interventions.gauzeLayers || 0) > 0 ? 0.86 : 0.68;
        venRate *= 1 - interventions.pressureStrength * gauzeBoost;
      }
      if (interventions.personalBandageOn) {
        venRate *= 0.16;
      }
      if (interventions.woundPackingOn) {
        venRate *= 0.12;
      }
      if (interventions.chestSealOn && scenario.needsChestSeal) {
        venRate *= 0.18;
      }
      venRate *= Math.max(0, 1 - Math.pow(next.clotProgress / 100, 1.15));
      if (next.clotStable && hasFirmCompression) {
        venRate = 0;
      }
    }
  }

  // --- Internal bleeding (cannot be stopped externally! Elevation does NOT reduce liver/spleen hemorrhage!) ---
  let internalRate = 0;
  if (scenario.isInternalBleed && scenario.internalBleedRate) {
    // Only gentle decrease from hypotension (lower driving pressure) or splinting in pelvic/femur fracture
    const splintBonus = interventions.splintOn && scenario.isFracture ? 0.55 : 1.0;
    internalRate = scenario.internalBleedRate * bpFactor * splintBonus;
  }

  // --- Burn plasma shift (if burn scenario) ---
  if (scenario.isBurn) {
    const coolFactor = interventions.burnCooled ? 0.35 : 1.0;
    internalRate += 1.6 * coolFactor;
  }

  // -----------------------------------------------------------
  // 3. COAGULATION CASCADE PROGRESSION (Continuous Hypothermia + Anticoagulant Modifiers!)
  // -----------------------------------------------------------
  const localShearFlow = artRate + venRate;
  const tempDeficit = Math.max(0, 36.5 - next.tempC);
  const hypothermiaFactor = Math.max(0.25, 1 - tempDeficit * 0.14); // Continuous ~14%/°C
  const anticoagFactor = mods.anticoagulantFactor ?? 1.0; // Aspirin ~0.72, Eliquis ~0.55
  const gauzeSurfaceFactor =
    interventions.woundPackingOn ? 1.55 : (interventions.gauzeLayers || 0) > 0 ? 1.25 : 0.75;

  // P0 FIX: Arterial bleeds cannot reach 100% stable clot while actively squirting!
  const arterialStillActive = scenario.hasArterial && artRate >= 0.45 && !catFullyBlocked;

  if (catFullyBlocked) {
    next.clotProgress = Math.min(100, next.clotProgress + dtSim * 9.5 * hypothermiaFactor * anticoagFactor);
  } else if (hasFirmCompression && localShearFlow < 1.2 && !arterialStillActive) {
    const buildSpeed = 7.4 * gauzeSurfaceFactor * hypothermiaFactor * anticoagFactor;
    next.clotProgress = Math.min(100, next.clotProgress + dtSim * buildSpeed);
  } else if (hasFirmCompression && (arterialStillActive || localShearFlow >= 1.2)) {
    // High arterial shear caps fragile clot at 42% until CAT or wound packing reduces flow
    next.clotProgress = Math.min(42, next.clotProgress + dtSim * 3.0 * gauzeSurfaceFactor * anticoagFactor);
  } else if (!hasFirmCompression && localShearFlow > 1.5 && !next.clotStable) {
    next.clotProgress = Math.max(0, next.clotProgress - dtSim * 5.5);
  }

  next.clotStable = next.clotProgress >= 85 && !arterialStillActive;
  next.clotStage = getClotStageLabel(next.clotProgress);

  if (next.clotStable && !prev.clotStable) {
    events.push({
      type: 'clot_stable',
      severity: 'good',
      message: '🧬 נוצר קריש פיברין יציב! שמור על תחבושת לוחצת וקיבוע למניעת פתיחה מחדש.',
    });
  }

  if (next.clotStable && !scenario.hasArterial) {
    venRate = 0;
  }

  next.arterialRate = Math.max(0, artRate);
  next.venousRate = Math.max(0, venRate);
  next.internalRate = Math.max(0, internalRate);
  next.totalBleedRate = next.arterialRate + next.venousRate + next.internalRate;

  // -----------------------------------------------------------
  // 4. BLOOD LOSS & GAUZE SATURATION (Separating External vs Internal!)
  // -----------------------------------------------------------
  const tbv = prev.totalBloodVolumeMl || TOTAL_BLOOD_VOLUME_ML;
  next.bloodLostMl = Math.min(tbv * 0.54, prev.bloodLostMl + next.totalBleedRate * dtSim);
  next.bloodVolumeMl = Math.max(0, tbv - next.bloodLostMl);
  next.bloodLossPct = (next.bloodLostMl / tbv) * 100;

  const externalRate = next.arterialRate + next.venousRate;
  const externalStoppedNow = externalRate < 0.32;
  const internalActiveNow = next.internalRate >= 0.35;

  next.externalBleedingStopped = externalStoppedNow;
  next.internalBleedActive = internalActiveNow;

  // P0 FIX: Internal abdominal bleed NEVER falsely claims "all bleeding stopped!"
  const allBleedStoppedNow = externalStoppedNow && !internalActiveNow;

  if (allBleedStoppedNow && !prev.bleedingStopped && next.elapsedSec > 1.2) {
    next.bleedingStopped = true;
    if (next.bleedingStoppedAtSec === null) next.bleedingStoppedAtSec = next.elapsedSec;
    events.push({
      type: 'bleeding_stopped',
      severity: 'good',
      message: '✅ הדימום הפעיל נעצר בהצלחה! המשך בחבישה, שמיכת מילוט ומעקב מדדים.',
    });
  } else if (!allBleedStoppedNow) {
    next.bleedingStopped = false;
    if (
      internalActiveNow &&
      externalStoppedNow &&
      !prev.externalBleedingStopped &&
      next.elapsedSec > 2.0
    ) {
      events.push({
        type: 'internal_bleed_warning',
        severity: 'warn',
        message:
          '⚠️ החתך השטחי נעצר, אך הדימום הפנימי בחלל הבטן נמשך! אין דרך לעצור אותו בשטח — פינוי דחוף במד"א 101 לחדר ניתוח!',
      });
    }
  }

  // Gauze saturation soak progression (driven by EXTERNAL bleed rate only)
  if ((interventions.gauzeLayers || 0) > 0 && externalRate > 0.35) {
    const soakDelta = (externalRate / (16 * interventions.gauzeLayers)) * dtSim;
    next.gauzeSaturation = Math.min(1, prev.gauzeSaturation + soakDelta);
    if (prev.gauzeSaturation < 0.82 && next.gauzeSaturation >= 0.82) {
      events.push({
        type: 'gauze_soaked',
        severity: 'warn',
        message:
          '🩸 הגזה נספגה בדם! כלל מע"ר: לעולם אל תסיר גזה ספוגה — הוסף שכבה נוספת מעליה או שקול CAT/דחיסת פצע.',
      });
    }
  } else if ((interventions.gauzeLayers || 0) === 0) {
    next.gauzeSaturation = 0;
  }

  // Wound cavity liquid level (minimal external pooling on purely internal bleeds)
  const targetPool = scenario.isInternalBleed
    ? 0.08
    : externalStoppedNow
      ? 0.2
      : Math.min(1, 0.32 + externalRate / 18);
  next.woundPoolLevel += (targetPool - prev.woundPoolLevel) * Math.min(1, dtReal * 1.6);

  // -----------------------------------------------------------
  // 5. COMPENSATED vs DECOMPENSATED SHOCK + NEURO + PREGNANCY + RESPIRATORY
  // -----------------------------------------------------------
  const lossPct = next.bloodLossPct;
  const calmBonus = allBleedStoppedNow ? 1 : 0;

  let targetHR, targetRR, targetSBP, targetDBP, targetSaO2, targetVasoconstriction, targetCapRefill;
  let shockClass, compState, isDecomp, newAvpu, newGcs, skinSigns;

  // Pediatric decompensation cliff: children compensate longer (<30%) then crash sharply
  const isPediatric = Boolean(mods.pediatricWeightKg);
  const decompThreshold = isPediatric ? 33 : 30;

  if (lossPct < 15) {
    const t = lossPct / 15;
    shockClass = lossPct < 5 ? 0 : 1;
    compState = lossPct < 5 ? 'תקין (הומאוסטזיס)' : 'הלם שלב I — מפוצה (Compensated)';
    isDecomp = false;
    targetHR = (isPediatric ? 105 : 76) + t * 23 - calmBonus * 4;
    targetRR = (isPediatric ? 22 : 15) + t * 4 - calmBonus * 1;
    targetSBP = (isPediatric ? 102 : 122) - t * 3;
    targetDBP = (isPediatric ? 64 : 78) + t * 3;
    targetSaO2 = 99 - t * 0.5;
    targetVasoconstriction = 0.1 + t * 0.25;
    targetCapRefill = 1.5 + t * 0.5;
    newAvpu = 'A';
    newGcs = 15;
    skinSigns = lossPct < 8 ? 'חם, ורוד ויבש' : 'קריר קלות, חיוור מעט';
  } else if (lossPct < decompThreshold) {
    const t = (lossPct - 15) / (decompThreshold - 15);
    shockClass = 2;
    compState = t < 0.65 ? 'הלם שלב II — מפוצה (פיצוי מרבי)' : 'הלם שלב II — גבול פיצוי!';
    isDecomp = t >= 0.78;
    targetHR = (isPediatric ? 128 : 99) + t * 25 - calmBonus * 5;
    targetRR = (isPediatric ? 26 : 19) + t * 8 - calmBonus * 1.5;
    targetSBP = (isPediatric ? 99 : 119) - t * (isPediatric ? 8 : 17);
    targetDBP = (isPediatric ? 67 : 81) - t * 9;
    targetSaO2 = 98.5 - t * 1.5;
    targetVasoconstriction = 0.35 + t * 0.35;
    targetCapRefill = 2.0 + t * 1.2;
    newAvpu = lossPct < 22 ? 'A' : 'V';
    newGcs = lossPct < 22 ? 14 : 12;
    skinSigns = 'חיוור, קר ולח (זיעה קרה)';
  } else if (lossPct < 40) {
    const t = (lossPct - decompThreshold) / (40 - decompThreshold);
    shockClass = 3;
    compState = 'הלם שלב III — לא מפוצה (Decompensated!)';
    isDecomp = true;
    targetHR = (isPediatric ? 152 : 124) + t * 22 - calmBonus * 4;
    targetRR = (isPediatric ? 34 : 27) + t * 9 - calmBonus * 1.5;
    targetSBP = (isPediatric ? 91 : 102) - t * 28;
    targetDBP = (isPediatric ? 58 : 72) - t * 22;
    targetSaO2 = 97 - t * 3.0; // Arterial SaO2 drops modestly; peripheral PI plunges!
    targetVasoconstriction = 0.7 + t * 0.2;
    targetCapRefill = 3.2 + t * 1.1;
    newAvpu = 'P';
    newGcs = 8;
    skinSigns = 'חיוור מאוד, קר ומזיע (מילוי קפילרי איטי)';
  } else {
    const t = Math.min(1, (lossPct - 40) / 12);
    shockClass = 4;
    compState = 'הלם שלב IV — קריסה המודינמית (סכנת חיים!)';
    isDecomp = true;
    targetHR = t < 0.6 ? 146 + t * 22 : 159 - (t - 0.6) * 140;
    targetRR = 36 + t * 6;
    targetSBP = 74 - t * 30;
    targetDBP = 50 - t * 22;
    targetSaO2 = 94 - t * 6;
    targetVasoconstriction = 0.9 + t * 0.08;
    targetCapRefill = 4.3 + t * 1.5;
    newAvpu = 'U';
    newGcs = 3;
    skinSigns = 'אפרפר-כחלחל, קר מאוד ודביק';
  }

  // Pregnancy >20w Aortocaval Compression on IVC if supine without Left Uterine Displacement!
  if (mods.pregnant && !interventions.leftUterineDisplacement) {
    targetSBP -= 18;
    targetHR += 12;
  }

  // TBI / Elevated ICP -> Cushing's Triad (hypertension + bradycardia + anisocoria)
  let targetIcp = mods.initialIcpMmHg ?? 10;
  if (mods.hasTbi) {
    const tbiDrift = Math.min(26, next.elapsedSec * 0.28);
    const headElevBonus = interventions.elevated ? 6 : 0;
    targetIcp = Math.max(12, 16 + tbiDrift - headElevBonus);
  }
  next.icpMmHg = prev.icpMmHg + (targetIcp - prev.icpMmHg) * Math.min(1, dtReal * 0.6);
  const cushingActive = next.icpMmHg >= 23;
  next.cushingActive = cushingActive;

  if (cushingActive) {
    const excess = Math.min(25, next.icpMmHg - 22);
    targetSBP += 22 + excess * 2.6;
    targetDBP += Math.min(8, excess * 0.35);
    targetHR = Math.max(44, Math.min(targetHR, 62) - excess * 1.3);
    targetRR = Math.max(9, targetRR - excess * 0.25);
    newAvpu = next.icpMmHg > 29 ? 'P' : 'V';
    newGcs = next.icpMmHg > 29 ? 7 : 11;
    next.pupils =
      next.icpMmHg > 26
        ? '⚠️ אניסוקוריה! אישון ימין מורחב (6 מ"מ) ואינו מגיב לאור (חשד להרניאציה!)'
        : 'אישונים איטיים בתגובה לאור (4 מ"מ)';
  } else {
    next.pupils =
      mods.initialPupils ||
      (lossPct >= 38 ? 'אישונים מורחבים דו-צדדית (היפוקסיה/אדרנלין)' : 'PERRLA (3 מ"מ שווים ומגיבים)');
  }

  // Beta-blocker blunting (teaches real-world SAMPLE trap!)
  if (mods.betaBlockerMaxHr) {
    targetHR = Math.min(targetHR, mods.betaBlockerMaxHr);
  }

  // Respiratory compromise (e.g. sucking chest wound): requires CHEST SEAL, not plain gauze!
  const respPen = scenario.respiratoryCompromise || 0;
  if (respPen > 0) {
    let sealedFactor = 1.0;
    if (scenario.needsChestSeal) {
      sealedFactor = interventions.chestSealOn ? 0.28 : (interventions.gauzeLayers || 0) > 0 ? 0.85 : 1.0;
    } else {
      sealedFactor = (interventions.gauzeLayers || 0) > 0 || interventions.personalBandageOn ? 0.55 : 1.0;
    }
    targetRR += respPen * 12 * sealedFactor;
    targetSaO2 = Math.max(74, targetSaO2 - respPen * 14 * sealedFactor);
  }

  // Supplemental Oxygen (FiO2 boost)
  if ((interventions.oxygenLpm || 0) > 0) {
    const o2Gain = Math.min(7, interventions.oxygenLpm * 0.45);
    targetSaO2 = Math.min(100, targetSaO2 + o2Gain);
  }

  // Smooth vitals update
  const smooth = Math.min(1, dtReal * 1.45);
  next.hr = prev.hr + (targetHR - prev.hr) * smooth;
  next.rr = prev.rr + (targetRR - prev.rr) * smooth;
  next.sbp = prev.sbp + (targetSBP - prev.sbp) * smooth;
  next.dbp = prev.dbp + (targetDBP - prev.dbp) * smooth;
  next.saO2 = prev.saO2 + (targetSaO2 - prev.saO2) * smooth;
  next.spo2 = next.saO2;
  next.vasoconstriction = prev.vasoconstriction + (targetVasoconstriction - prev.vasoconstriction) * smooth;
  next.capillaryRefillSec = prev.capillaryRefillSec + (targetCapRefill - prev.capillaryRefillSec) * smooth;
  next.perfusionIndex = Number(Math.max(0.2, 4.4 * (1 - next.vasoconstriction * 0.85)).toFixed(2));

  // Thermoregulation (Exposure / Step E): Thermal blanket actively prevents & reverses hypothermia!
  const ambientCooling = interventions.thermalBlanketOn ? 0.25 : 1.85;
  const targetTemp = interventions.thermalBlanketOn
    ? Math.min(36.7, 36.6 - (lossPct / 50) * ambientCooling)
    : 36.8 - (lossPct / 50) * ambientCooling;
  next.tempC = prev.tempC + (targetTemp - prev.tempC) * Math.min(1, dtSim * (interventions.thermalBlanketOn ? 0.08 : 0.05));

  // Derived advanced hemodynamic & metabolic metrics
  next.map = Math.round(next.dbp + (next.sbp - next.dbp) / 3);
  next.cppMmHg = Math.max(15, next.map - Math.round(next.icpMmHg));
  next.pulsePressure = Math.max(10, Math.round(next.sbp - next.dbp));
  next.shockIndex = Number((next.hr / Math.max(40, next.sbp)).toFixed(2));
  next.svMl = Math.max(18, Math.round(72 * (1 - lossPct * 0.0135)));
  next.coLpm = Number(((next.svMl * next.hr) / 1000).toFixed(2));
  next.svrDynes = Math.round(950 + next.vasoconstriction * 1450);
  next.etco2 = Math.max(14, Math.round(38 - (lossPct / 50) * 16 + respPen * 6));
  next.lactateMmol = Number((1.0 + Math.pow(lossPct / 18, 2.0)).toFixed(1));
  next.arterialPh = Number(Math.max(7.08, 7.4 - (next.lactateMmol - 1.0) * 0.032).toFixed(2));

  next.shockClass = shockClass;
  next.compensationState = cushingActive ? '⚠️ לחץ תוך-גולגולתי (משולש קושינג!)' : compState;
  next.isDecompensated = isDecomp;
  next.skinSigns = skinSigns;
  next.gcs = newGcs;
  next.gcsComponents = computeGcsBreakdown(newGcs);

  if (newAvpu !== prev.avpu) {
    const rank = { A: 0, V: 1, P: 2, U: 3 };
    const worsened = rank[newAvpu] > rank[prev.avpu];
    next.avpu = newAvpu;
    events.push({
      type: 'avpu_change',
      severity: worsened ? 'bad' : 'good',
      message: `🧠 שינוי ברמת ההכרה (AVPU): ${getAvpuDisplay(newAvpu)}`,
    });
  } else {
    next.avpu = newAvpu;
  }

  if (isDecomp && !prev.isDecompensated) {
    events.push({
      type: 'decompensated_shock',
      severity: 'bad',
      message: '🚨 מעבר להלם לא-מפוצה (Decompensated Shock)! לחץ הדם צונח — סכנת חיים מיידית!',
    });
  }

  // Advance pulse beat counter
  next.pulsePhase = prev.pulsePhase + Math.max(0.45, next.hr / 60) * dtReal;

  // Record history point every 2 simulated seconds
  if (next.elapsedSec - prev.lastSampleSec >= 2.0) {
    next.lastSampleSec = next.elapsedSec;
    next.history = [
      ...prev.history.slice(-120),
      {
        t: Math.round(next.elapsedSec),
        hr: Math.round(next.hr),
        sbp: Math.round(next.sbp),
        spo2: Math.round(next.spo2),
        bloodLostMl: Math.round(next.bloodLostMl),
      },
    ];
  }

  // Critical exsanguination check (>= 50% blood loss) -> progresses to cardiac arrest (VF/Asystole)
  if (next.bloodLossPct >= 50 && !prev.collapsed) {
    next.collapsed = true;
    next.rhythm = 'vf';
    events.push({
      type: 'collapsed',
      severity: 'bad',
      message: '❌ הפצוע קרס עקב איבוד מעל 50% מנפח הדם (הלם היפוולמי בלתי-הפיך -> דום לב).',
    });
  }

  return { physiology: next, events };
}

export function getAvpuDisplay(avpu) {
  switch (avpu) {
    case 'A':
      return 'A — ערני ומדבר (Alert)';
    case 'V':
      return 'V — מגיב לקול בלבד (Voice)';
    case 'P':
      return 'P — מגיב לכאב בלבד (Pain)';
    case 'U':
      return 'U — מחוסר הכרה (Unresponsive)';
    default:
      return avpu;
  }
}

/**
 * מחולל הסברי "למה זה קורה?" בזמן אמת לכל מדד פיזיולוגי
 */
export function generateVitalExplanations(phys) {
  const hr = Math.round(phys.hr);
  const rr = Math.round(phys.rr);
  const sbp = Math.round(phys.sbp);
  const spo2 = Math.round(phys.spo2);
  const mods = phys.patientModifiers || {};

  let hrWhy;
  if (phys.cushingActive) {
    hrWhy = '⚠️ ברדיקרדיה רפלקסיבית כחלק ממשולש קושינג (עלייה מסכנת חיים בלחץ התוך-גולגולתי ICP)!';
  } else if (mods.betaBlockerMaxHr && phys.bloodLossPct > 12) {
    hrWhy = `⚠️ חוסמי בטא (מ-SAMPLE) ממסכים את הטכיקרדיה! הדופק מוגבל ל-${hr} למרות איבוד דם של ${Math.round(phys.bloodLossPct)}%!`;
  } else if (hr < 96) {
    hrWhy = phys.bleedingStopped
      ? 'הדימום נעצר והלב שומר על קצב סינוס תקין (60–100).'
      : 'הדופק עדיין בטווח התקין, אך עולה בהדרגה בעקבות שחרור אדרנלין וירידת נפח הדם.';
  } else if (hr < 124) {
    hrWhy =
      'טכיקרדיה מפצה (Compensated Shock): קולטני הלחץ מזהים ירידת נפח דם והלב פועם מהר יותר כדי לשמר תפוקת לב למוח.';
  } else if (phys.bloodLossPct < 47) {
    hrWhy =
      'טכיקרדיה קיצונית (דופק מהיר וחוטי)! הלב מתאמץ למקסימום למרות שחדרי הלב מתמלאים פחות בכל פעימה.';
  } else {
    hrWhy =
      'ברדיקרדיה טרמינלית! שריר הלב סובל מהיפוקסיה קשה ועומד לפני דום לב — נדרש פינוי והחייאה מיידיים!';
  }

  let rrWhy;
  if (rr <= 20) {
    rrWhy = 'קצב נשימה תקין במבוגר (12–20 נשימות/דקה) — מאזן חמצן ו-CO₂ שמור.';
  } else if (rr <= 28) {
    rrWhy =
      'טכיפנאה (נשימה מהירה): איבוד תאי דם אדומים או פגיעת חזה מפחיתים אספקת חמצן, ומרכז הנשימה מאיץ את קצב הריאות.';
  } else {
    rrWhy =
      'נשימה מהירה ושטחית מאוד — ניסיון לפצות על חמצת מטבולית (לקטט גבוה) והיפוקסיה ברקמות.';
  }

  let bpWhy;
  if (phys.cushingActive) {
    bpWhy = `⚠️ עליית לחץ דם סיסטולי קיצונית (PP=${phys.pulsePressure}) לשימור זילוח המוח (CPP=${phys.cppMmHg}) נגד ה-ICP!`;
  } else if (sbp >= 112 && phys.bloodLossPct > 8) {
    bpWhy = `הלם מפוצה! כיווץ כלי דם היקפיים (SVR=${phys.svrDynes}) שומר על לחץ דם "תקין", אך הפרש הדופק הצטמצם ל-${phys.pulsePressure} ממ"כ — אל תוטעה!`;
  } else if (sbp >= 112) {
    bpWhy = 'לחץ דם תקין — נפח הדם ותפוקת הלב מבטיחים זילוח מיטבי למוח, ללב ולכליות.';
  } else if (sbp >= 95) {
    bpWhy = `מנגנוני הפיצוי קרובים למיצוי! מדד ההלם (Shock Index) עלה ל-${phys.shockIndex} (תקין < 0.7).`;
  } else {
    bpWhy =
      'הלם לא מפוצה (Decompensated Shock)! נפח הדם ירד מתחת לסף הקריטי ולחץ הדם צונח.';
  }

  let spo2Why;
  if (spo2 >= 96) {
    spo2Why =
      phys.perfusionIndex < 1.5
        ? `ריווי החמצן העורקי (SaO₂) עדיין תקין (${spo2}%), אך מדד הזילוח ההיקפי צנח (PI=${phys.perfusionIndex}) בגלל כיווץ כלי דם בהלם!`
        : 'ריווי החמצן בדם תקין (96%–100%). גל הפלת\' מראה זילוח היקפי טוב באצבע.';
  } else if (spo2 >= 91) {
    spo2Why =
      'ירידה הדרגתית ב-SpO₂ ובגובה גל הפלת\' — שקול חבישה אוטמת בפגיעת חזה והעשרת חמצן.';
  } else {
    spo2Why =
      'היפוקסמיה חמורה (<90%)! חובה לאבטח נתיב אוויר/אטימת חזה ולספק חמצן בריכוז גבוה.';
  }

  let avpuWhy;
  if (phys.avpu === 'A') {
    avpuWhy = 'זילוח המוח תקין כרגע — הפצוע ערני ומדבר (GCS 15).';
  } else if (phys.avpu === 'V') {
    avpuWhy = 'תת-זילוח מוחי או עליית ICP: בלבול, סחרחורת ותגובה לקול בלבד.';
  } else if (phys.avpu === 'P') {
    avpuWhy = 'דיכוי הכרה חמור (GCS ≤ 8)! סכנה מיידית לאובדן נתיב אוויר.';
  } else {
    avpuWhy = 'חוסר הכרה מלא! בדוק נתיב אוויר, נשימה ודופק והכן AED מיידית!';
  }

  let clotWhy;
  if (phys.internalBleedActive) {
    clotWhy =
      '🚨 דימום פנימי פעיל! חבישה חיצונית אינה עוצרת קרע בטחול/כבד — נדרשים שמירת חום גוף (שמיכה) ופינוי דחוף לניתוח.';
  } else if (phys.clotStable) {
    clotWhy = 'רשת הפיברין התייצבה ואטמה את הקרע בכלי הדם. שמור על חבישה, קיבוע ושמיכת מילוט.';
  } else if (mods.anticoagulantFactor < 0.85) {
    clotWhy =
      '⚠️ הפצוע נוטל מדללי דם (מ-SAMPLE)! יצירת הקריש איטית משמעותית — אל תשחרר לחץ ועבור מהר לדחיסת פצע / CAT!';
  } else if (phys.clotProgress >= 14) {
    clotWhy =
      'טסיות דם וסיבי פיברין בונים קריש תחת הלחץ הישיר — שמור על לחץ רציף ללא הפרעה!';
  } else if (phys.clotDisruptions > 0) {
    clotWhy = `קריש הדם נהרס (${phys.clotDisruptions} פעמים) עקב שחרור לחץ/הסרת גזה מוקדמת. חדש לחץ רציף!`;
  } else {
    clotWhy = 'זרם הדם המהיר שוטף את גורמי הקרישה — נדרש לחץ ישיר רציף (או CAT/דחיסת פצע בדימום עורקי).';
  }

  return { hrWhy, rrWhy, bpWhy, spo2Why, avpuWhy, clotWhy };
}
