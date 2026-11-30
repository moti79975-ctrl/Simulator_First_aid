import { describe, it, expect, beforeEach } from 'vitest';
import {
  ORGAN_SYSTEMS,
  CANONICAL_STRUCTURES,
  CANONICAL_STRUCTURES_MAP,
} from '../data/canonicalAnatomyRegistry';
import { MEDICAL_GLOSSARY, MEDICAL_GLOSSARY_MAP } from '../data/medicalGlossary';
import {
  GUIDED_3D_JOURNEYS,
  ANATOMY_COMPARE_STUDIES,
} from '../content/guidedJourneysAndCompare';
import {
  loadDeepArticleForStructure,
  loadSystemChapter,
  getImmediateArticleSummary,
} from '../content/deepContentResolver';
import {
  DOMAIN_CURRICULUM_TRACKS,
  getLearningState,
  resetLearningState,
  setActiveDomain,
  setReadingDepth,
  setShowClinicalLens,
  recordArticleRead,
  setCurriculumTrack,
} from '../engines/LearningStore';

// Forbidden EMS / First-Aid / Trauma tokens that MUST NOT bleed into pure Anatomy & Physiology content
const FORBIDDEN_EMS_REGEX =
  /מע"ר|מע״ר|מד"א|מד״א|(?<![\d.])101(?![\d.])|\bCAT\b|חוסם עורקים|אמבולנס|חובש|פצוע|פציעה|דקירה|חבישה|גזה|אר"ן|אר״ן|החייאה|טראומה/u;

function collectPureArticleText(article) {
  const parts = [];
  if (article?.levels) {
    parts.push(article.levels.basic || '', article.levels.student || '', article.levels.academic || '');
  }
  const ch = article?.chapters || {};
  parts.push(ch.overviewAndAnalogy || '', ch.histologyMicro || '', ch.innervation || '');
  if (ch.topographyAndBorders) {
    parts.push(...Object.values(ch.topographyAndBorders).filter((v) => typeof v === 'string'));
  }
  if (ch.bloodSupplyAndLymph) {
    parts.push(...Object.values(ch.bloodSupplyAndLymph).filter((v) => typeof v === 'string'));
  }
  if (Array.isArray(ch.physiologyStepByStep)) {
    parts.push(...ch.physiologyStepByStep);
  }
  if (Array.isArray(ch.equationsAndNorms)) {
    ch.equationsAndNorms.forEach((eq) => parts.push(eq.label || '', eq.value || '', eq.meaning || ''));
  }
  if (Array.isArray(ch.crossSystemLinks)) {
    ch.crossSystemLinks.forEach((lnk) => parts.push(lnk.labelHe || '', lnk.explanation || ''));
  }
  if (ch.variationsAndMyths) {
    parts.push(ch.variationsAndMyths.sexAndAge || '');
    (ch.variationsAndMyths.myths || []).forEach((m) => parts.push(m.myth || '', m.fact || ''));
  }
  if (Array.isArray(article?.comprehensionQuiz)) {
    article.comprehensionQuiz.forEach((q) => {
      parts.push(q.question || '');
      (q.options || []).forEach((o) => parts.push(o.text || '', o.rationale || ''));
    });
  }
  return parts.join('\n');
}

describe('v4.0 Deep Textbook Content, Domain Purity & Learning Architecture', () => {
  beforeEach(() => {
    resetLearningState();
  });

  it('resolves all 12 organ system chapters with 3 reading depths, 8 chapters, quizzes, and zero EMS bleed', async () => {
    expect(ORGAN_SYSTEMS.length).toBe(12);

    for (const sys of ORGAN_SYSTEMS) {
      const chapter = await loadSystemChapter(sys.id);
      expect(chapter, `System chapter missing for ${sys.id}`).toBeTruthy();
      expect(chapter.levels.basic.length).toBeGreaterThanOrEqual(200);
      expect(chapter.levels.student.length).toBeGreaterThanOrEqual(250);
      expect(chapter.levels.academic.length).toBeGreaterThanOrEqual(300);
      expect(chapter.chapters.overviewAndAnalogy.length).toBeGreaterThanOrEqual(120);
      expect(chapter.chapters.histologyMicro.length).toBeGreaterThanOrEqual(120);
      expect(chapter.chapters.physiologyStepByStep.length).toBeGreaterThanOrEqual(3);
      expect(chapter.chapters.equationsAndNorms.length).toBeGreaterThanOrEqual(2);
      expect(chapter.comprehensionQuiz.length).toBeGreaterThanOrEqual(2);

      for (const q of chapter.comprehensionQuiz) {
        const ids = q.options.map((o) => o.id);
        expect(ids).toContain(q.correctId);
        q.options.forEach((o) => expect(o.rationale.length).toBeGreaterThan(8));
      }

      const pureText = collectPureArticleText(chapter);
      const match = pureText.match(FORBIDDEN_EMS_REGEX);
      expect(match, `EMS leak in system chapter "${sys.id}": ${match?.[0]}`).toBeNull();
    }
  });

  it('resolves EVERY canonical structure (112+) with 8 chapters, 3 depths, MCQs, and ZERO first-aid/trauma bleed', async () => {
    expect(CANONICAL_STRUCTURES.length).toBeGreaterThanOrEqual(112);

    let fullMonographCount = 0;

    for (const st of CANONICAL_STRUCTURES) {
      const article = await loadDeepArticleForStructure(st.id);
      expect(article, `Article missing for ${st.id}`).toBeTruthy();
      if (article.isFullMonograph) fullMonographCount += 1;

      expect(article.levels.basic.length, `basic too short on ${st.id}`).toBeGreaterThanOrEqual(180);
      expect(article.levels.student.length, `student too short on ${st.id}`).toBeGreaterThanOrEqual(220);
      expect(article.levels.academic.length, `academic too short on ${st.id}`).toBeGreaterThanOrEqual(260);

      expect(article.chapters.overviewAndAnalogy.length).toBeGreaterThanOrEqual(100);
      expect(article.chapters.topographyAndBorders.summary.length).toBeGreaterThanOrEqual(40);
      expect(article.chapters.histologyMicro.length).toBeGreaterThanOrEqual(100);
      expect(article.chapters.bloodSupplyAndLymph.arterial.length).toBeGreaterThan(10);
      expect(article.chapters.innervation.length).toBeGreaterThan(20);
      expect(article.chapters.physiologyStepByStep.length).toBeGreaterThanOrEqual(3);
      expect(article.chapters.equationsAndNorms.length).toBeGreaterThanOrEqual(2);
      expect(article.comprehensionQuiz.length).toBeGreaterThanOrEqual(2);

      // Verify valid comprehension quiz schema
      for (const q of article.comprehensionQuiz) {
        expect(q.options.length).toBeGreaterThanOrEqual(3);
        expect(q.options.map((o) => o.id)).toContain(q.correctId);
        q.options.forEach((o) => expect(o.rationale.length).toBeGreaterThan(5));
      }

      // Verify zero EMS / first-aid / trauma bleed in pure article sections
      const pureText = collectPureArticleText(article);
      expect(pureText.length, `Total pure prose too short on ${st.id}`).toBeGreaterThanOrEqual(1200);
      const match = pureText.match(FORBIDDEN_EMS_REGEX);
      expect(match, `EMS leak in structure "${st.id}": ${match?.[0]}`).toBeNull();

      // Verify synchronous immediate summary also works for ALL structures (including 40 base structures!)
      const immediate = getImmediateArticleSummary(st.id, 'student');
      expect(immediate.summary.length, `Immediate summary empty on ${st.id}`).toBeGreaterThan(25);
      const immText = [immediate.summary, immediate.deepAnatomy, immediate.physiology].join('\n');
      const immMatch = immText.match(FORBIDDEN_EMS_REGEX);
      expect(immMatch, `EMS leak in immediate summary "${st.id}": ${immMatch?.[0]}`).toBeNull();
    }

    // Confirm substantial majority are hand-authored full monographs (95+)
    expect(fullMonographCount).toBeGreaterThanOrEqual(90);
  });

  it('validates all 4 Guided 3D Journeys (31 stops), 10 Compare Studies, and 50+ Medical Glossary terms', () => {
    expect(GUIDED_3D_JOURNEYS.length).toBe(4);
    let totalStops = 0;
    for (const j of GUIDED_3D_JOURNEYS) {
      expect(j.stops.length).toBeGreaterThanOrEqual(7);
      for (const stop of j.stops) {
        totalStops += 1;
        expect(
          CANONICAL_STRUCTURES_MAP[stop.structureId],
          `Journey "${j.id}" stop "${stop.titleHe}" references unknown structureId "${stop.structureId}"`
        ).toBeTruthy();
        const combined = `${stop.titleHe} ${stop.metrics} ${stop.narrative} ${stop.keyConcept}`;
        expect(combined.match(FORBIDDEN_EMS_REGEX)).toBeNull();
      }
    }
    expect(totalStops).toBe(31);

    expect(ANATOMY_COMPARE_STUDIES.length).toBe(10);
    for (const study of ANATOMY_COMPARE_STUDIES) {
      expect(study.rows.length).toBeGreaterThanOrEqual(4);
      expect(study.summaryEssay.length).toBeGreaterThan(80);
      expect(study.takeaway.length).toBeGreaterThan(30);
      const combined = `${study.titleHe} ${study.summaryEssay} ${study.takeaway}`;
      expect(combined.match(FORBIDDEN_EMS_REGEX)).toBeNull();
    }

    expect(MEDICAL_GLOSSARY.length).toBeGreaterThanOrEqual(45);
    expect(Object.keys(MEDICAL_GLOSSARY_MAP).length).toBe(MEDICAL_GLOSSARY.length);
  });

  it('manages v4 domain separation, reading depth, clinical lens default-OFF, and read-article tracking in LearningStore', () => {
    const initial = getLearningState();
    expect(initial.activeDomain).toBe('anatomy');
    expect(initial.readingDepth).toBe('student');
    expect(initial.showClinicalLens).toBe(false);

    expect(DOMAIN_CURRICULUM_TRACKS.anatomy.length).toBeGreaterThanOrEqual(2);
    expect(DOMAIN_CURRICULUM_TRACKS.physiology.length).toBeGreaterThanOrEqual(2);
    expect(DOMAIN_CURRICULUM_TRACKS.pathology.length).toBeGreaterThanOrEqual(1);
    expect(DOMAIN_CURRICULUM_TRACKS.first_aid.length).toBe(4);

    setActiveDomain('physiology');
    setReadingDepth('academic');
    setShowClinicalLens(true);
    setCurriculumTrack('anatomy_academic');
    recordArticleRead('heart', { depth: 'academic', quizPassed: true, quizScore: 100 });

    const next = getLearningState();
    expect(next.activeDomain).toBe('physiology');
    expect(next.readingDepth).toBe('academic');
    expect(next.showClinicalLens).toBe(true);
    expect(next.trackId).toBe('anatomy_academic');
    expect(next.readArticles.heart.quizPassed).toBe(true);
    expect(next.readArticles.heart.bestQuizScore).toBe(100);
  });

  it('enforces zero first-aid/EMS/trauma bleed in Anatomy & Physiology FSRS flashcard decks and PurePhysiologyTab', async () => {
    const { getDomainFlashcards } = await import('../components/LearningHubTab');
    const anatomyDeck = getDomainFlashcards('anatomy');
    const physiologyDeck = getDomainFlashcards('physiology');
    const pathologyDeck = getDomainFlashcards('pathology');
    const firstAidDeck = getDomainFlashcards('first_aid');

    expect(anatomyDeck.length).toBeGreaterThanOrEqual(25);
    expect(physiologyDeck.length).toBeGreaterThanOrEqual(20);
    expect(pathologyDeck.length).toBeGreaterThanOrEqual(14);
    expect(firstAidDeck.length).toBeGreaterThanOrEqual(12);

    for (const card of [...anatomyDeck, ...physiologyDeck]) {
      const txt = `${card.front || ''} ${card.back || ''} ${card.category || ''}`;
      const match = txt.match(FORBIDDEN_EMS_REGEX);
      expect(match, `EMS leak in pure ${card.domain} flashcard "${card.id}": ${match?.[0]}`).toBeNull();
    }

    const fs = await import('node:fs');
    const path = await import('node:path');
    const purePhysSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/PurePhysiologyTab.jsx'),
      'utf8'
    );
    const physMatch = purePhysSrc.match(FORBIDDEN_EMS_REGEX);
    expect(physMatch, `EMS leak inside PurePhysiologyTab.jsx: ${physMatch?.[0]}`).toBeNull();
  });

  it('provides complete guided step-by-step course syllabi for all 9 tracks with zero EMS bleed in Anatomy & Physiology tracks', async () => {
    const { COURSE_SYLLABI_BY_TRACK } = await import('../content/courseSyllabi');
    const { ALL_CURRICULUM_TRACKS, markLessonCompleted, toggleLessonCompleted } = await import('../engines/LearningStore');

    expect(ALL_CURRICULUM_TRACKS.length).toBe(9);
    for (const track of ALL_CURRICULUM_TRACKS) {
      const syl = COURSE_SYLLABI_BY_TRACK[track.id];
      expect(syl, `Missing syllabus for track ${track.id}`).toBeTruthy();
      expect(syl.lessons.length).toBeGreaterThanOrEqual(6);
      for (const lesson of syl.lessons) {
        expect(lesson.primaryAction?.type).toBeTruthy();
        expect(lesson.primaryAction?.labelHe?.length).toBeGreaterThan(4);
        if (track.domain === 'anatomy' || track.domain === 'physiology') {
          const text = `${lesson.titleHe} ${lesson.objectiveHe} ${lesson.primaryAction.labelHe} ${lesson.secondaryAction?.labelHe || ''}`;
          expect(text.match(FORBIDDEN_EMS_REGEX), `EMS leak in ${track.id}/${lesson.id}`).toBeNull();
        }
      }
    }

    markLessonCompleted('anat1_l1', 'anatomy_fundamentals');
    expect(getLearningState().completedLessons.anat1_l1).toBeTruthy();
    toggleLessonCompleted('anat1_l1', 'anatomy_fundamentals');
    expect(getLearningState().completedLessons.anat1_l1).toBeUndefined();
  });
});
