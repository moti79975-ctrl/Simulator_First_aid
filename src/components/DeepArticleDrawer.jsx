import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  X,
  Volume2,
  VolumeX,
  CheckCircle2,
  XCircle,
  Compass,
  Microscope,
  Droplets,
  Zap,
  Activity,
  Link2,
  Sparkles,
  Award,
  AlertTriangle,
  Info,
} from 'lucide-react';
import {
  loadDeepArticleForStructure,
  loadSystemChapter,
} from '../content/deepContentResolver';
import { MEDICAL_GLOSSARY } from '../data/medicalGlossary';
import {
  CANONICAL_STRUCTURES_MAP,
  ORGAN_SYSTEMS_MAP,
} from '../data/canonicalAnatomyRegistry';
import {
  recordArticleRead,
  recordSystemQuizAnswer,
} from '../engines/LearningStore';

/**
 * src/components/DeepArticleDrawer.jsx
 * מגירת קריאת עומק אקדמית (Deep Academic Reader v4):
 * - מציגה מונוגרפיות מלאות של 8 פרקים + בדיקת הבנה אינטראקטיבית לכל מבנה או מערכת גוף
 * - בורר 3 רמות קריאה (בסיסי / סטודנט / אקדמי) + הקראה קולית בעברית (Web Speech API)
 * - תוכן עניינים דביק לניווט מהיר בין הפרקים
 * - הדגשה חיה של מונחים רפואיים מ-MEDICAL_GLOSSARY עם כרטיס הגדרה מיידית
 * - עדשה קלינית אופציונלית (Opt-In בלבד — כבויה כברירת מחדל לשמירת טוהר אנטומי/פיזיולוגי!)
 */

const DEPTH_OPTIONS = [
  { id: 'basic', label: 'בסיסי' },
  { id: 'student', label: 'סטודנט' },
  { id: 'academic', label: 'אקדמי' },
];

const TOC_CHAPTERS = [
  { id: 'overview', label: '1. סקירה ורמת עומק', icon: BookOpen },
  { id: 'topography', label: '2. טופוגרפיה וגבולות', icon: Compass },
  { id: 'histology', label: '3. היסטולוגיה ומיקרו', icon: Microscope },
  { id: 'blood_lymph', label: '4. אספקת דם ולימפה', icon: Droplets },
  { id: 'innervation', label: '5. עצבוב ובקרה עצבית', icon: Zap },
  { id: 'physiology', label: '6. מנגנון פיזיולוגי ומשוואות', icon: Activity },
  { id: 'cross_links', label: '7. קשרי גומלין במערכות', icon: Link2 },
  { id: 'variations_myths', label: '8. שונות ומיתוסים מול עובדות', icon: Sparkles },
  { id: 'quiz', label: '9. בדיקת הבנה עצמית', icon: Award },
];

// =========================================================================
// Fast, Backtrack-Free Hebrew Medical Glossary Matcher
// =========================================================================
const HEBREW_CHAR_RE = /[\u0590-\u05FF]/;
const HEBREW_PREFIX_SET = new Set(['ה', 'ב', 'ל', 'מ', 'ו', 'כ', 'ש']);

function escapeRegex(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

const { GLOSSARY_REGEX, GLOSSARY_LOOKUP } = (() => {
  const lookup = new Map();
  const phrases = [];

  for (const item of MEDICAL_GLOSSARY) {
    if (!item?.term) continue;
    const rawTerm = item.term.trim();
    if (rawTerm.length >= 3) {
      lookup.set(rawTerm, item);
      phrases.push(rawTerm);
    }
    // Also index stripped Hebrew form if term contains parenthetical English
    const stripped = rawTerm.replace(/\s*\([^)]*\)\s*/g, '').trim();
    if (stripped.length >= 3 && stripped !== rawTerm && !lookup.has(stripped)) {
      lookup.set(stripped, item);
      phrases.push(stripped);
    }
  }

  // Sort longest-first for greedy accurate phrase matching without backtracking
  phrases.sort((a, b) => b.length - a.length);
  const uniquePhrases = Array.from(new Set(phrases));
  const pattern = uniquePhrases.length
    ? new RegExp(uniquePhrases.map(escapeRegex).join('|'), 'g')
    : null;

  return { GLOSSARY_REGEX: pattern, GLOSSARY_LOOKUP: lookup };
})();

function isValidHebrewBoundary(text, startIdx, endIdx) {
  // Trailing boundary: next char must not be a Hebrew letter
  if (endIdx < text.length && HEBREW_CHAR_RE.test(text[endIdx])) {
    return false;
  }
  // Leading boundary: either start/non-Hebrew, or a single Hebrew prefix after start/non-Hebrew
  if (startIdx === 0) return true;
  const prevChar = text[startIdx - 1];
  if (!HEBREW_CHAR_RE.test(prevChar)) return true;
  if (HEBREW_PREFIX_SET.has(prevChar)) {
    if (startIdx - 1 === 0) return true;
    const prevPrev = text[startIdx - 2];
    if (!HEBREW_CHAR_RE.test(prevPrev)) return true;
    // Allow common two-letter Hebrew prefix combinations like "וה", "שב", "ול", "מה"
    if (HEBREW_PREFIX_SET.has(prevPrev) && (startIdx - 2 === 0 || !HEBREW_CHAR_RE.test(text[startIdx - 3]))) {
      return true;
    }
  }
  return false;
}

function renderGlossaryHighlightedText(text, onSelectTerm, maxMatches = 8) {
  if (!text || typeof text !== 'string' || !GLOSSARY_REGEX) return text;

  const nodes = [];
  const usedTerms = new Set();
  let lastIndex = 0;
  let matchCount = 0;

  // Fresh RegExp instance from precompiled source prevents shared mutable state
  const regex = new RegExp(GLOSSARY_REGEX.source, 'g');
  let match;

  while (matchCount < maxMatches && (match = regex.exec(text)) !== null) {
    const matchedStr = match[0];
    const startIdx = match.index;
    const endIdx = startIdx + matchedStr.length;
    const entry = GLOSSARY_LOOKUP.get(matchedStr);

    if (
      !entry ||
      usedTerms.has(entry.term) ||
      !isValidHebrewBoundary(text, startIdx, endIdx)
    ) {
      continue;
    }

    if (startIdx > lastIndex) {
      nodes.push(text.slice(lastIndex, startIdx));
    }

    usedTerms.add(entry.term);
    matchCount += 1;

    nodes.push(
      <button
        key={`${startIdx}_${entry.term}`}
        type="button"
        className="v4-glossary-term"
        onClick={() => onSelectTerm(entry)}
        title={`${entry.term} (${entry.en}) — לחץ להגדרה`}
        style={{
          display: 'inline',
          background: 'rgba(56, 189, 248, 0.1)',
          color: '#7dd3fc',
          border: 'none',
          borderBottom: '1.5px dotted rgba(56, 189, 248, 0.75)',
          borderRadius: '4px',
          padding: '0 3px',
          margin: '0 1px',
          cursor: 'pointer',
          font: 'inherit',
          lineHeight: 'inherit',
        }}
      >
        {matchedStr}
      </button>
    );

    lastIndex = endIdx;
  }

  if (lastIndex === 0) return text;
  if (lastIndex < text.length) {
    nodes.push(text.slice(lastIndex));
  }
  return nodes;
}

function splitParagraphs(text) {
  if (!text || typeof text !== 'string') return [];
  return text
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);
}

function hasClinicalLensContent(lens) {
  if (!lens) return false;
  if (typeof lens === 'string') return lens.trim().length > 0;
  if (Array.isArray(lens)) return lens.length > 0;
  if (typeof lens === 'object') {
    return Boolean(
      lens.summary ||
        lens.traumaRelevance ||
        lens.clinicalPearl ||
        lens.notes ||
        (Array.isArray(lens.items) && lens.items.length > 0) ||
        (Array.isArray(lens.conditions) && lens.conditions.length > 0) ||
        (Array.isArray(lens.points) && lens.points.length > 0)
    );
  }
  return false;
}

export default function DeepArticleDrawer({
  isOpen,
  mode = 'structure',
  targetId,
  readingDepth = 'student',
  onChangeReadingDepth,
  showClinicalLens = false,
  onToggleClinicalLens,
  onSelectStructure,
  onClose,
}) {
  const [article, setArticle] = useState(null);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState(null);
  const [localDepth, setLocalDepth] = useState(readingDepth);
  const [activeChapterId, setActiveChapterId] = useState('overview');
  const [activeGlossaryEntry, setActiveGlossaryEntry] = useState(null);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [quizAnswers, setQuizAnswers] = useState({}); // { [qIndex]: selectedOptionId }

  const scrollBodyRef = useRef(null);
  const sectionRefs = useRef({});
  const closeBtnRef = useRef(null);

  useEffect(() => {
    setLocalDepth(readingDepth);
  }, [readingDepth]);

  const effectiveDepth = onChangeReadingDepth ? readingDepth : localDepth;

  const handleDepthChange = (nextDepth) => {
    setLocalDepth(nextDepth);
    onChangeReadingDepth?.(nextDepth);
  };

  // Stop speech synthesis cleanly
  const stopSpeaking = useCallback(() => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore speech synthesis errors
      }
    }
    setIsSpeaking(false);
  }, []);

  // Cleanup speech on close or unmount or target change
  useEffect(() => {
    if (!isOpen) {
      stopSpeaking();
    }
    return () => stopSpeaking();
  }, [isOpen, targetId, mode, stopSpeaking]);

  // Escape key & focus close button on open
  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        stopSpeaking();
        onClose?.();
      }
    };
    window.addEventListener('keydown', handleKey);
    const t = setTimeout(() => closeBtnRef.current?.focus(), 40);
    return () => {
      window.removeEventListener('keydown', handleKey);
      clearTimeout(t);
    };
  }, [isOpen, onClose, stopSpeaking]);

  // Async load article or system chapter
  useEffect(() => {
    if (!isOpen || !targetId) return;
    let cancelled = false;

    setLoading(true);
    setLoadError(null);
    setActiveGlossaryEntry(null);
    setQuizAnswers({});
    setActiveChapterId('overview');

    const loader =
      mode === 'system'
        ? loadSystemChapter(targetId)
        : loadDeepArticleForStructure(targetId);

    Promise.resolve(loader)
      .then((data) => {
        if (cancelled) return;
        if (!data) {
          setArticle(null);
          setLoadError('לא נמצא מאמר עומק עבור הפריט שנבחר.');
        } else {
          setArticle(data);
          recordArticleRead(targetId, { depth: effectiveDepth });
        }
        setLoading(false);
        if (scrollBodyRef.current) {
          scrollBodyRef.current.scrollTop = 0;
        }
      })
      .catch(() => {
        if (cancelled) return;
        setArticle(null);
        setLoadError('אירעה שגיאה בטעינת מאמר העומק.');
        setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [isOpen, mode, targetId]);

  // Resolve metadata fallbacks cleanly from Canonical Registry
  const meta = useMemo(() => {
    const structObj =
      mode === 'structure' ? CANONICAL_STRUCTURES_MAP[targetId] : null;
    const sysId =
      article?.organSystem ||
      article?.organSystemId ||
      (mode === 'system' ? targetId : structObj?.organSystemId) ||
      null;
    const sysObj = sysId ? ORGAN_SYSTEMS_MAP[sysId] : null;

    return {
      nameHe:
        article?.nameHe ||
        article?.titleHe ||
        structObj?.nameHe ||
        sysObj?.nameHe ||
        targetId ||
        'מאמר עומק',
      nameEn:
        article?.nameEn ||
        article?.titleEn ||
        structObj?.nameEn ||
        sysObj?.nameEn ||
        '',
      latin: article?.latin || structObj?.latin || '',
      organSystemId: sysId,
      systemBadge: sysObj,
    };
  }, [article, mode, targetId]);

  // Hebrew Read-Aloud toggle
  const handleToggleSpeech = () => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    if (isSpeaking) {
      stopSpeaking();
      return;
    }
    if (!article) return;

    const levelText =
      article.levels?.[effectiveDepth] ||
      article.levels?.student ||
      article.levels?.basic ||
      '';
    const overviewText = article.chapters?.overviewAndAnalogy || '';
    const fullText = `${meta.nameHe}. ${levelText} ${overviewText}`.trim();
    if (!fullText) return;

    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(fullText);
      utter.lang = 'he-IL';
      utter.rate = 0.98;
      const voices = window.speechSynthesis.getVoices?.() || [];
      const heVoice = voices.find(
        (v) =>
          v.lang?.toLowerCase().startsWith('he') ||
          v.lang?.toLowerCase().startsWith('iw')
      );
      if (heVoice) utter.voice = heVoice;
      utter.onend = () => setIsSpeaking(false);
      utter.onerror = () => setIsSpeaking(false);
      setIsSpeaking(true);
      window.speechSynthesis.speak(utter);
    } catch {
      setIsSpeaking(false);
    }
  };

  // Smooth jump to chapter
  const scrollToChapter = (chapterId) => {
    setActiveChapterId(chapterId);
    const el = sectionRefs.current[chapterId];
    if (el && typeof el.scrollIntoView === 'function') {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  // Quiz answer handler
  const handleQuizOptionClick = (qIdx, question, optionId) => {
    if (quizAnswers[qIdx] !== undefined) return;
    const isCorrect = optionId === question.correctId;
    const nextAnswers = { ...quizAnswers, [qIdx]: optionId };
    setQuizAnswers(nextAnswers);

    if (meta.organSystemId) {
      recordSystemQuizAnswer(meta.organSystemId, isCorrect);
    }

    const quizList = article?.comprehensionQuiz || [];
    const answeredCount = Object.keys(nextAnswers).length;
    if (quizList.length > 0 && answeredCount === quizList.length) {
      const rightCount = quizList.filter(
        (q, i) => nextAnswers[i] === q.correctId
      ).length;
      const score = Math.round((rightCount / quizList.length) * 100);
      recordArticleRead(targetId, {
        depth: effectiveDepth,
        quizPassed: score >= 67,
        quizScore: score,
      });
    }
  };

  const renderRichParagraphs = useCallback(
    (text) => {
      const paras = splitParagraphs(text);
      return paras.map((para, idx) => (
        <p
          key={idx}
          style={{
            margin: idx === paras.length - 1 ? 0 : '0 0 13px',
            fontSize: '15.8px',
            lineHeight: 1.8,
            color: '#e2e8f0',
          }}
        >
          {renderGlossaryHighlightedText(para, setActiveGlossaryEntry, 8)}
        </p>
      ));
    },
    []
  );

  if (!isOpen) return null;

  const chapters = article?.chapters || {};
  const topo = chapters.topographyAndBorders || {};
  const blood = chapters.bloodSupplyAndLymph || {};
  const variations = chapters.variationsAndMyths || {};
  const quizItems = Array.isArray(article?.comprehensionQuiz)
    ? article.comprehensionQuiz
    : [];
  const answeredQuizCount = Object.keys(quizAnswers).length;
  const correctQuizCount = quizItems.filter(
    (q, idx) => quizAnswers[idx] === q.correctId
  ).length;
  const canSpeech =
    typeof window !== 'undefined' && 'speechSynthesis' in window;
  const clinicalLensVisible =
    showClinicalLens === true && hasClinicalLensContent(article?.optionalClinicalLens);

  return (
    <div
      className="v4-drawer-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="v4-deep-article-title"
      dir="rtl"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          stopSpeaking();
          onClose?.();
        }
      }}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 1250,
        background: 'rgba(4, 9, 19, 0.84)',
        backdropFilter: 'blur(8px)',
        display: 'flex',
        justifyContent: 'flex-start',
        padding: '0',
      }}
    >
      <div
        className="v4-drawer-panel"
        style={{
          width: '100%',
          maxWidth: '980px',
          height: '100vh',
          background: '#0b1220',
          borderLeft: '1px solid rgba(56, 189, 248, 0.28)',
          boxShadow: '-18px 0 60px rgba(0, 0, 0, 0.65)',
          color: '#e2e8f0',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
          position: 'relative',
        }}
      >
        {/* ================= HEADER ================= */}
        <header
          className="v4-drawer-header"
          style={{
            padding: '16px 24px',
            background: 'linear-gradient(135deg, #111b2e 0%, #0d1628 100%)',
            borderBottom: '1px solid rgba(148, 163, 184, 0.18)',
            display: 'flex',
            alignItems: 'flex-start',
            justifyContent: 'space-between',
            gap: '14px',
            flexWrap: 'wrap',
            flexShrink: 0,
          }}
        >
          <div style={{ minWidth: 0, flex: '1 1 320px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', marginBottom: '6px' }}>
              {meta.systemBadge && (
                <span
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '5px',
                    padding: '3px 10px',
                    borderRadius: '999px',
                    fontSize: '0.77rem',
                    fontWeight: 700,
                    background: `${meta.systemBadge.color || '#38bdf8'}20`,
                    border: `1px solid ${meta.systemBadge.color || '#38bdf8'}55`,
                    color: meta.systemBadge.color || '#7dd3fc',
                  }}
                >
                  <span>{meta.systemBadge.icon}</span>
                  <span>{meta.systemBadge.nameHe}</span>
                </span>
              )}
              <span
                style={{
                  padding: '3px 9px',
                  borderRadius: '999px',
                  fontSize: '0.74rem',
                  fontWeight: 600,
                  background: 'rgba(30, 41, 59, 0.9)',
                  color: '#94a3b8',
                }}
              >
                {mode === 'system' ? 'פרק מערכת גוף מלא' : 'מונוגרפיית מבנה אנטומי'}
              </span>
            </div>
            <h2
              id="v4-deep-article-title"
              style={{
                margin: 0,
                fontSize: '1.35rem',
                fontWeight: 800,
                color: '#f8fafc',
                lineHeight: 1.3,
              }}
            >
              {meta.nameHe}
            </h2>
            {(meta.nameEn || meta.latin) && (
              <div
                style={{
                  marginTop: '3px',
                  fontSize: '0.84rem',
                  color: '#94a3b8',
                  direction: 'ltr',
                  textAlign: 'right',
                }}
              >
                {[meta.nameEn, meta.latin].filter(Boolean).join(' • ')}
              </div>
            )}
          </div>

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              flexWrap: 'wrap',
            }}
          >
            {/* 3-Level Reading Depth Switcher */}
            <div
              className="v4-depth-switcher"
              role="group"
              aria-label="בחר רמת עומק קריאה"
              style={{
                display: 'inline-flex',
                background: '#08101f',
                border: '1px solid rgba(148, 163, 184, 0.22)',
                borderRadius: '10px',
                padding: '3px',
                gap: '3px',
              }}
            >
              {DEPTH_OPTIONS.map((d) => {
                const active = effectiveDepth === d.id;
                return (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => handleDepthChange(d.id)}
                    style={{
                      border: 'none',
                      borderRadius: '7px',
                      padding: '6px 12px',
                      cursor: 'pointer',
                      fontFamily: 'inherit',
                      fontSize: '0.8rem',
                      fontWeight: active ? 800 : 500,
                      background: active
                        ? 'rgba(56, 189, 248, 0.22)'
                        : 'transparent',
                      color: active ? '#7dd3fc' : '#94a3b8',
                    }}
                  >
                    {d.label}
                  </button>
                );
              })}
            </div>

            {/* Hebrew Read-Aloud Button */}
            {canSpeech && (
              <button
                type="button"
                className="v4-drawer-speech-btn"
                onClick={handleToggleSpeech}
                disabled={loading || !article}
                aria-pressed={isSpeaking}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  padding: '7px 12px',
                  borderRadius: '10px',
                  border: isSpeaking
                    ? '1px solid #2dd4bf'
                    : '1px solid rgba(148, 163, 184, 0.24)',
                  background: isSpeaking
                    ? 'rgba(45, 212, 191, 0.18)'
                    : 'rgba(30, 41, 59, 0.85)',
                  color: isSpeaking ? '#2dd4bf' : '#e2e8f0',
                  cursor: loading || !article ? 'not-allowed' : 'pointer',
                  fontFamily: 'inherit',
                  fontSize: '0.82rem',
                  fontWeight: 600,
                }}
              >
                {isSpeaking ? <VolumeX size={15} /> : <Volume2 size={15} />}
                <span>{isSpeaking ? 'עצור הקראה' : 'הקרא בעברית'}</span>
              </button>
            )}

            <button
              ref={closeBtnRef}
              type="button"
              className="v4-drawer-close"
              onClick={() => {
                stopSpeaking();
                onClose?.();
              }}
              aria-label="סגור מאמר עומק"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px',
                padding: '7px 12px',
                borderRadius: '10px',
                border: '1px solid rgba(148, 163, 184, 0.26)',
                background: 'rgba(30, 41, 59, 0.9)',
                color: '#f8fafc',
                cursor: 'pointer',
                fontFamily: 'inherit',
                fontSize: '0.83rem',
                fontWeight: 600,
              }}
            >
              <X size={16} />
              <span>סגור</span>
            </button>
          </div>
        </header>

        {/* ================= STICKY 9-CHAPTER TOC PILLS ================= */}
        {!loading && article && (
          <nav
            className="v4-drawer-toc"
            aria-label="תוכן עניינים של מאמר העומק"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              padding: '10px 22px',
              background: '#0e172a',
              borderBottom: '1px solid rgba(148, 163, 184, 0.15)',
              overflowX: 'auto',
              flexShrink: 0,
            }}
          >
            {TOC_CHAPTERS.map((ch) => {
              const Icon = ch.icon;
              const active = activeChapterId === ch.id;
              return (
                <button
                  key={ch.id}
                  type="button"
                  onClick={() => scrollToChapter(ch.id)}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '5px',
                    whiteSpace: 'nowrap',
                    padding: '6px 11px',
                    borderRadius: '999px',
                    cursor: 'pointer',
                    fontFamily: 'inherit',
                    fontSize: '0.78rem',
                    fontWeight: active ? 700 : 500,
                    border: active
                      ? '1px solid rgba(56, 189, 248, 0.65)'
                      : '1px solid rgba(148, 163, 184, 0.18)',
                    background: active
                      ? 'rgba(56, 189, 248, 0.18)'
                      : 'rgba(17, 27, 46, 0.8)',
                    color: active ? '#7dd3fc' : '#cbd5e1',
                    flexShrink: 0,
                  }}
                >
                  <Icon size={13} />
                  <span>{ch.label}</span>
                </button>
              );
            })}
          </nav>
        )}

        {/* ================= PINNED FLOATING GLOSSARY CARD ================= */}
        {activeGlossaryEntry && (
          <div
            className="v4-glossary-popover"
            role="status"
            aria-live="polite"
            style={{
              position: 'sticky',
              top: 0,
              zIndex: 20,
              margin: '12px 24px 0',
              padding: '13px 16px',
              borderRadius: '13px',
              background: 'linear-gradient(135deg, #13233d 0%, #0f1b30 100%)',
              border: '1px solid rgba(56, 189, 248, 0.55)',
              boxShadow: '0 10px 30px rgba(0, 0, 0, 0.45)',
              display: 'flex',
              alignItems: 'flex-start',
              justifyContent: 'space-between',
              gap: '12px',
            }}
          >
            <div style={{ flex: 1 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', marginBottom: '4px' }}>
                <Info size={16} style={{ color: '#38bdf8' }} />
                <strong style={{ color: '#f8fafc', fontSize: '0.96rem' }}>
                  {activeGlossaryEntry.term}
                </strong>
                <span style={{ color: '#7dd3fc', fontSize: '0.82rem', direction: 'ltr' }}>
                  ({activeGlossaryEntry.en})
                </span>
                <span
                  style={{
                    padding: '2px 8px',
                    borderRadius: '999px',
                    background: 'rgba(45, 212, 191, 0.16)',
                    color: '#2dd4bf',
                    fontSize: '0.73rem',
                    fontWeight: 700,
                  }}
                >
                  {activeGlossaryEntry.category}
                </span>
              </div>
              <p style={{ margin: 0, fontSize: '0.9rem', lineHeight: 1.65, color: '#e2e8f0' }}>
                {activeGlossaryEntry.definition}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setActiveGlossaryEntry(null)}
              aria-label="סגור הגדרת מונח"
              style={{
                background: 'rgba(30, 41, 59, 0.85)',
                border: '1px solid rgba(148, 163, 184, 0.25)',
                color: '#cbd5e1',
                borderRadius: '8px',
                padding: '5px',
                cursor: 'pointer',
                flexShrink: 0,
              }}
            >
              <X size={15} />
            </button>
          </div>
        )}

        {/* ================= MAIN SCROLLING ARTICLE BODY ================= */}
        <main
          ref={scrollBodyRef}
          className="v4-drawer-body"
          style={{
            flex: 1,
            overflowY: 'auto',
            padding: '24px 28px 36px',
            display: 'flex',
            flexDirection: 'column',
            gap: '22px',
          }}
        >
          {/* Loading Skeleton */}
          {loading && (
            <div
              className="v4-drawer-skeleton"
              aria-busy="true"
              style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}
            >
              {[1, 2, 3, 4].map((n) => (
                <div
                  key={n}
                  style={{
                    height: n === 1 ? '120px' : '86px',
                    borderRadius: '14px',
                    background:
                      'linear-gradient(90deg, rgba(17,27,46,0.9) 25%, rgba(30,41,59,0.8) 50%, rgba(17,27,46,0.9) 75%)',
                    border: '1px solid rgba(148, 163, 184, 0.12)',
                  }}
                />
              ))}
              <div style={{ textAlign: 'center', color: '#94a3b8', fontSize: '0.88rem' }}>
                טוען מאמר עומק אקדמי...
              </div>
            </div>
          )}

          {/* Error State */}
          {!loading && loadError && (
            <div
              style={{
                padding: '28px',
                borderRadius: '14px',
                background: 'rgba(17, 27, 46, 0.85)',
                border: '1px solid rgba(245, 158, 11, 0.3)',
                textAlign: 'center',
                color: '#cbd5e1',
              }}
            >
              <p style={{ margin: 0, fontSize: '0.96rem' }}>{loadError}</p>
            </div>
          )}

          {/* Loaded 8-Chapter + Quiz Content */}
          {!loading && article && (
            <>
              <div
                style={{
                  fontSize: '0.8rem',
                  color: '#94a3b8',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                }}
              >
                <Info size={14} style={{ color: '#38bdf8' }} />
                <span>
                  מונחים רפואיים מודגשים בקו מקווקו כחול — לחץ על כל מונח לפתיחת הגדרה מיידית מהמילון.
                </span>
              </div>

              {/* CHAPTER 1: Overview & Reading Depth */}
              <section
                ref={(el) => {
                  sectionRefs.current.overview = el;
                }}
                className="v4-article-chapter"
                style={{
                  background: '#111b2e',
                  border: '1px solid rgba(56, 189, 248, 0.22)',
                  borderRadius: '16px',
                  padding: '20px 22px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '14px',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', flexWrap: 'wrap' }}>
                  <h3 style={{ margin: 0, fontSize: '1.12rem', fontWeight: 800, color: '#38bdf8', display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <BookOpen size={18} />
                    <span>1. סקירה מעמיקה — רמת {DEPTH_OPTIONS.find((d) => d.id === effectiveDepth)?.label}</span>
                  </h3>
                </div>

                <div>
                  {renderRichParagraphs(
                    article.levels?.[effectiveDepth] ||
                      article.levels?.student ||
                      article.levels?.basic ||
                      ''
                  )}
                </div>

                {chapters.overviewAndAnalogy && (
                  <div
                    style={{
                      marginTop: '4px',
                      padding: '15px 18px',
                      borderRadius: '13px',
                      background: 'rgba(45, 212, 191, 0.08)',
                      border: '1px solid rgba(45, 212, 191, 0.28)',
                    }}
                  >
                    <div style={{ fontSize: '0.84rem', fontWeight: 800, color: '#2dd4bf', marginBottom: '7px' }}>
                      מבט-על ואנלוגיה להבנה אינטואיטיבית
                    </div>
                    {renderRichParagraphs(chapters.overviewAndAnalogy)}
                  </div>
                )}
              </section>

              {/* CHAPTER 2: Topography & 6-Direction Compass Grid */}
              {(topo.summary || topo.anterior || topo.posterior) && (
                <section
                  ref={(el) => {
                    sectionRefs.current.topography = el;
                  }}
                  className="v4-article-chapter"
                  style={{
                    background: '#111b2e',
                    border: '1px solid rgba(148, 163, 184, 0.18)',
                    borderRadius: '16px',
                    padding: '20px 22px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '14px',
                  }}
                >
                  <h3 style={{ margin: 0, fontSize: '1.12rem', fontWeight: 800, color: '#2dd4bf', display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <Compass size={18} />
                    <span>2. טופוגרפיה אנטומית וגבולות (6 כיוונים)</span>
                  </h3>

                  {topo.summary && (
                    <div style={{ padding: '12px 15px', borderRadius: '12px', background: 'rgba(15, 23, 42, 0.7)', border: '1px solid rgba(148, 163, 184, 0.14)' }}>
                      {renderRichParagraphs(topo.summary)}
                    </div>
                  )}

                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
                      gap: '10px',
                    }}
                  >
                    {[
                      { key: 'anterior', label: 'קדמי (Anterior)', val: topo.anterior, c: '#38bdf8' },
                      { key: 'posterior', label: 'אחורי (Posterior)', val: topo.posterior, c: '#818cf8' },
                      { key: 'superior', label: 'עליון (Superior)', val: topo.superior, c: '#2dd4bf' },
                      { key: 'inferior', label: 'תחתון (Inferior)', val: topo.inferior, c: '#f59e0b' },
                      { key: 'medialLateral', label: 'מדיאלי / לטראלי (Medial & Lateral)', val: topo.medialLateral, c: '#c084fc' },
                    ]
                      .filter((d) => Boolean(d.val))
                      .map((dir) => (
                        <div
                          key={dir.key}
                          style={{
                            padding: '12px 14px',
                            borderRadius: '12px',
                            background: '#0b1220',
                            border: '1px solid rgba(148, 163, 184, 0.16)',
                          }}
                        >
                          <div style={{ fontSize: '0.8rem', fontWeight: 800, color: dir.c, marginBottom: '5px' }}>
                            {dir.label}
                          </div>
                          <div style={{ fontSize: '0.93rem', lineHeight: 1.72, color: '#e2e8f0' }}>
                            {renderGlossaryHighlightedText(dir.val, setActiveGlossaryEntry, 5)}
                          </div>
                        </div>
                      ))}
                  </div>
                </section>
              )}

              {/* CHAPTER 3: Histology & Micro-Anatomy */}
              {chapters.histologyMicro && (
                <section
                  ref={(el) => {
                    sectionRefs.current.histology = el;
                  }}
                  className="v4-article-chapter"
                  style={{
                    background: '#111b2e',
                    border: '1px solid rgba(148, 163, 184, 0.18)',
                    borderRadius: '16px',
                    padding: '20px 22px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '12px',
                  }}
                >
                  <h3 style={{ margin: 0, fontSize: '1.12rem', fontWeight: 800, color: '#c084fc', display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <Microscope size={18} />
                    <span>3. היסטולוגיה ומיקרו-אנטומיה</span>
                  </h3>
                  {renderRichParagraphs(chapters.histologyMicro)}
                </section>
              )}

              {/* CHAPTER 4: Arterial / Venous / Lymphatic 3-Card Layout */}
              {(blood.arterial || blood.venous || blood.lymphatic) && (
                <section
                  ref={(el) => {
                    sectionRefs.current.blood_lymph = el;
                  }}
                  className="v4-article-chapter"
                  style={{
                    background: '#111b2e',
                    border: '1px solid rgba(148, 163, 184, 0.18)',
                    borderRadius: '16px',
                    padding: '20px 22px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '13px',
                  }}
                >
                  <h3 style={{ margin: 0, fontSize: '1.12rem', fontWeight: 800, color: '#f87171', display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <Droplets size={18} />
                    <span>4. אספקת דם וניקוז לימפטי</span>
                  </h3>
                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: 'repeat(auto-fit, minmax(235px, 1fr))',
                      gap: '12px',
                    }}
                  >
                    {[
                      { label: 'אספקה עורקית (Arterial)', val: blood.arterial, color: '#f87171', bg: 'rgba(248, 113, 113, 0.08)' },
                      { label: 'ניקוז ורידי (Venous)', val: blood.venous, color: '#60a5fa', bg: 'rgba(96, 165, 250, 0.08)' },
                      { label: 'ניקוז לימפטי (Lymphatic)', val: blood.lymphatic, color: '#4ade80', bg: 'rgba(74, 222, 128, 0.08)' },
                    ]
                      .filter((c) => Boolean(c.val))
                      .map((card) => (
                        <div
                          key={card.label}
                          style={{
                            padding: '14px 16px',
                            borderRadius: '13px',
                            background: card.bg,
                            border: `1px solid ${card.color}40`,
                          }}
                        >
                          <div style={{ fontSize: '0.83rem', fontWeight: 800, color: card.color, marginBottom: '6px' }}>
                            {card.label}
                          </div>
                          <div style={{ fontSize: '0.93rem', lineHeight: 1.74, color: '#e2e8f0' }}>
                            {renderGlossaryHighlightedText(card.val, setActiveGlossaryEntry, 6)}
                          </div>
                        </div>
                      ))}
                  </div>
                </section>
              )}

              {/* CHAPTER 5: Innervation & Neural Control */}
              {chapters.innervation && (
                <section
                  ref={(el) => {
                    sectionRefs.current.innervation = el;
                  }}
                  className="v4-article-chapter"
                  style={{
                    background: '#111b2e',
                    border: '1px solid rgba(148, 163, 184, 0.18)',
                    borderRadius: '16px',
                    padding: '20px 22px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '12px',
                  }}
                >
                  <h3 style={{ margin: 0, fontSize: '1.12rem', fontWeight: 800, color: '#facc15', display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <Zap size={18} />
                    <span>5. עצבוב ובקרה עצבית</span>
                  </h3>
                  {renderRichParagraphs(chapters.innervation)}
                </section>
              )}

              {/* CHAPTER 6: Step-by-Step Physiology & Quantitative Equations */}
              {(chapters.physiologyStepByStep?.length > 0 ||
                chapters.equationsAndNorms?.length > 0) && (
                <section
                  ref={(el) => {
                    sectionRefs.current.physiology = el;
                  }}
                  className="v4-article-chapter"
                  style={{
                    background: '#111b2e',
                    border: '1px solid rgba(148, 163, 184, 0.18)',
                    borderRadius: '16px',
                    padding: '20px 22px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '16px',
                  }}
                >
                  <h3 style={{ margin: 0, fontSize: '1.12rem', fontWeight: 800, color: '#38bdf8', display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <Activity size={18} />
                    <span>6. מנגנון פיזיולוגי שלב-אחר-שלב ומשוואות כמותיות</span>
                  </h3>

                  {Array.isArray(chapters.physiologyStepByStep) &&
                    chapters.physiologyStepByStep.length > 0 && (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '9px' }}>
                        {chapters.physiologyStepByStep.map((step, i) => (
                          <div
                            key={i}
                            style={{
                              display: 'flex',
                              alignItems: 'flex-start',
                              gap: '11px',
                              padding: '11px 14px',
                              borderRadius: '12px',
                              background: '#0b1220',
                              border: '1px solid rgba(148, 163, 184, 0.14)',
                            }}
                          >
                            <span
                              style={{
                                width: '24px',
                                height: '24px',
                                borderRadius: '999px',
                                background: 'rgba(56, 189, 248, 0.18)',
                                color: '#7dd3fc',
                                fontWeight: 800,
                                fontSize: '0.78rem',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                flexShrink: 0,
                                marginTop: '2px',
                              }}
                            >
                              {i + 1}
                            </span>
                            <div style={{ fontSize: '0.95rem', lineHeight: 1.75, color: '#e2e8f0' }}>
                              {renderGlossaryHighlightedText(
                                String(step).replace(/^\d+\.\s*/, ''),
                                setActiveGlossaryEntry,
                                5
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}

                  {Array.isArray(chapters.equationsAndNorms) &&
                    chapters.equationsAndNorms.length > 0 && (
                      <div
                        style={{
                          display: 'grid',
                          gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))',
                          gap: '10px',
                        }}
                      >
                        {chapters.equationsAndNorms.map((eq, i) => (
                          <div
                            key={eq.label || i}
                            style={{
                              padding: '13px 15px',
                              borderRadius: '13px',
                              background: 'rgba(15, 23, 42, 0.85)',
                              border: '1px solid rgba(45, 212, 191, 0.25)',
                              display: 'flex',
                              flexDirection: 'column',
                              gap: '5px',
                            }}
                          >
                            <div style={{ fontSize: '0.82rem', fontWeight: 800, color: '#2dd4bf' }}>
                              {eq.label}
                            </div>
                            <div
                              style={{
                                fontSize: '0.92rem',
                                fontWeight: 800,
                                color: '#f8fafc',
                                fontFamily: 'ui-monospace, SFMono-Regular, monospace',
                                direction: 'ltr',
                                textAlign: 'right',
                              }}
                            >
                              {eq.value}
                            </div>
                            {eq.meaning && (
                              <div style={{ fontSize: '0.84rem', lineHeight: 1.62, color: '#cbd5e1' }}>
                                {renderGlossaryHighlightedText(eq.meaning, setActiveGlossaryEntry, 4)}
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                </section>
              )}

              {/* CHAPTER 7: Cross-System Links (Clickable Jump Chips) */}
              {Array.isArray(chapters.crossSystemLinks) &&
                chapters.crossSystemLinks.length > 0 && (
                  <section
                    ref={(el) => {
                      sectionRefs.current.cross_links = el;
                    }}
                    className="v4-article-chapter"
                    style={{
                      background: '#111b2e',
                      border: '1px solid rgba(148, 163, 184, 0.18)',
                      borderRadius: '16px',
                      padding: '20px 22px',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '12px',
                    }}
                  >
                    <h3 style={{ margin: 0, fontSize: '1.12rem', fontWeight: 800, color: '#2dd4bf', display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <Link2 size={18} />
                      <span>7. קשרי גומלין עם מערכות גוף אחרות</span>
                    </h3>

                    <div
                      style={{
                        display: 'grid',
                        gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))',
                        gap: '10px',
                      }}
                    >
                      {chapters.crossSystemLinks.map((link, idx) => {
                        const linkSys = ORGAN_SYSTEMS_MAP[link.systemId];
                        const clickable = Boolean(
                          onSelectStructure && link.targetStructureId
                        );
                        return (
                          <div
                            key={`${link.targetStructureId || idx}_${idx}`}
                            style={{
                              padding: '13px 15px',
                              borderRadius: '13px',
                              background: '#0b1220',
                              border: '1px solid rgba(148, 163, 184, 0.16)',
                              display: 'flex',
                              flexDirection: 'column',
                              justifyContent: 'space-between',
                              gap: '8px',
                            }}
                          >
                            <div>
                              <div style={{ fontSize: '0.75rem', color: linkSys?.color || '#38bdf8', fontWeight: 700, marginBottom: '4px' }}>
                                {linkSys ? `${linkSys.icon} ${linkSys.nameHe}` : link.systemId}
                              </div>
                              <div style={{ fontSize: '0.94rem', fontWeight: 800, color: '#f8fafc', marginBottom: '5px' }}>
                                {link.labelHe}
                              </div>
                              <div style={{ fontSize: '0.86rem', lineHeight: 1.65, color: '#cbd5e1' }}>
                                {renderGlossaryHighlightedText(link.explanation, setActiveGlossaryEntry, 4)}
                              </div>
                            </div>

                            {clickable && (
                              <button
                                type="button"
                                className="v4-cross-link-chip"
                                onClick={() => onSelectStructure(link.targetStructureId)}
                                style={{
                                  alignSelf: 'flex-start',
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '5px',
                                  padding: '5px 11px',
                                  borderRadius: '999px',
                                  border: '1px solid rgba(56, 189, 248, 0.45)',
                                  background: 'rgba(56, 189, 248, 0.14)',
                                  color: '#7dd3fc',
                                  cursor: 'pointer',
                                  fontFamily: 'inherit',
                                  fontSize: '0.78rem',
                                  fontWeight: 700,
                                }}
                              >
                                <BookOpen size={13} />
                                <span>עבור למאמר המבנה</span>
                              </button>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </section>
                )}

              {/* CHAPTER 8: Variations (Sex/Age) & Myths vs Facts */}
              {(variations.sexAndAge ||
                (Array.isArray(variations.myths) && variations.myths.length > 0)) && (
                <section
                  ref={(el) => {
                    sectionRefs.current.variations_myths = el;
                  }}
                  className="v4-article-chapter"
                  style={{
                    background: '#111b2e',
                    border: '1px solid rgba(148, 163, 184, 0.18)',
                    borderRadius: '16px',
                    padding: '20px 22px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '14px',
                  }}
                >
                  <h3 style={{ margin: 0, fontSize: '1.12rem', fontWeight: 800, color: '#fbbf24', display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <Sparkles size={18} />
                    <span>8. שונות גיל ומין ומיתוסים מול עובדות מדעיות</span>
                  </h3>

                  {variations.sexAndAge && (
                    <div
                      style={{
                        padding: '14px 16px',
                        borderRadius: '13px',
                        background: '#0b1220',
                        border: '1px solid rgba(148, 163, 184, 0.15)',
                      }}
                    >
                      <div style={{ fontSize: '0.82rem', fontWeight: 800, color: '#7dd3fc', marginBottom: '6px' }}>
                        הבדלי גיל, התפתחות ודו-צורתיות מינית
                      </div>
                      {renderRichParagraphs(variations.sexAndAge)}
                    </div>
                  )}

                  {Array.isArray(variations.myths) && variations.myths.length > 0 && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                      {variations.myths.map((item, idx) => (
                        <div
                          key={idx}
                          style={{
                            display: 'grid',
                            gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
                            gap: '10px',
                            padding: '13px 15px',
                            borderRadius: '13px',
                            background: '#0b1220',
                            border: '1px solid rgba(148, 163, 184, 0.15)',
                          }}
                        >
                          <div
                            style={{
                              padding: '10px 12px',
                              borderRadius: '10px',
                              background: 'rgba(248, 113, 113, 0.08)',
                              border: '1px solid rgba(248, 113, 113, 0.25)',
                            }}
                          >
                            <div style={{ fontSize: '0.78rem', fontWeight: 800, color: '#f87171', marginBottom: '4px' }}>
                              ✗ מיתוס נפוץ
                            </div>
                            <div style={{ fontSize: '0.9rem', lineHeight: 1.65, color: '#e2e8f0' }}>
                              {item.myth}
                            </div>
                          </div>
                          <div
                            style={{
                              padding: '10px 12px',
                              borderRadius: '10px',
                              background: 'rgba(74, 222, 128, 0.08)',
                              border: '1px solid rgba(74, 222, 128, 0.25)',
                            }}
                          >
                            <div style={{ fontSize: '0.78rem', fontWeight: 800, color: '#4ade80', marginBottom: '4px' }}>
                              ✓ עובדה מדעית
                            </div>
                            <div style={{ fontSize: '0.9rem', lineHeight: 1.65, color: '#e2e8f0' }}>
                              {renderGlossaryHighlightedText(item.fact, setActiveGlossaryEntry, 5)}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              )}

              {/* CHAPTER 9: Interactive Comprehension Quiz */}
              {quizItems.length > 0 && (
                <section
                  ref={(el) => {
                    sectionRefs.current.quiz = el;
                  }}
                  className="v4-article-chapter v4-article-quiz"
                  style={{
                    background: 'linear-gradient(135deg, #111b2e 0%, #0e182a 100%)',
                    border: '1px solid rgba(250, 204, 21, 0.3)',
                    borderRadius: '16px',
                    padding: '20px 22px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '16px',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px', flexWrap: 'wrap' }}>
                    <h3 style={{ margin: 0, fontSize: '1.12rem', fontWeight: 800, color: '#fbbf24', display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <Award size={19} />
                      <span>9. בדיקת הבנה עצמית</span>
                    </h3>
                    <span
                      style={{
                        padding: '4px 11px',
                        borderRadius: '999px',
                        fontSize: '0.8rem',
                        fontWeight: 700,
                        background: 'rgba(30, 41, 59, 0.9)',
                        color:
                          answeredQuizCount === quizItems.length
                            ? '#4ade80'
                            : '#cbd5e1',
                      }}
                    >
                      ציון: {correctQuizCount} / {quizItems.length}
                      {answeredQuizCount === quizItems.length ? ' (נשמר ✓)' : ''}
                    </span>
                  </div>

                  {quizItems.map((q, qIdx) => {
                    const selectedId = quizAnswers[qIdx];
                    const hasAnswered = selectedId !== undefined;
                    return (
                      <div
                        key={qIdx}
                        style={{
                          background: '#0b1220',
                          border: '1px solid rgba(148, 163, 184, 0.18)',
                          borderRadius: '14px',
                          padding: '15px 17px',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: '10px',
                        }}
                      >
                        <div style={{ fontSize: '0.97rem', fontWeight: 700, color: '#f8fafc', lineHeight: 1.6 }}>
                          {qIdx + 1}. {q.question}
                        </div>

                        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                          {(q.options || []).map((opt) => {
                            const isPicked = selectedId === opt.id;
                            const isRight = opt.id === q.correctId;
                            let border = '1px solid rgba(148, 163, 184, 0.2)';
                            let bg = 'rgba(17, 27, 46, 0.8)';
                            if (hasAnswered) {
                              if (isRight) {
                                border = '1px solid #4ade80';
                                bg = 'rgba(74, 222, 128, 0.13)';
                              } else if (isPicked) {
                                border = '1px solid #f87171';
                                bg = 'rgba(248, 113, 113, 0.13)';
                              }
                            }
                            return (
                              <button
                                key={opt.id}
                                type="button"
                                disabled={hasAnswered}
                                onClick={() => handleQuizOptionClick(qIdx, q, opt.id)}
                                style={{
                                  textAlign: 'right',
                                  padding: '10px 13px',
                                  borderRadius: '11px',
                                  border,
                                  background: bg,
                                  color: '#e2e8f0',
                                  cursor: hasAnswered ? 'default' : 'pointer',
                                  fontFamily: 'inherit',
                                  display: 'flex',
                                  flexDirection: 'column',
                                  gap: '5px',
                                }}
                              >
                                <div style={{ display: 'flex', alignItems: 'flex-start', gap: '8px', fontSize: '0.92rem', lineHeight: 1.55 }}>
                                  {hasAnswered && isRight && (
                                    <CheckCircle2 size={16} style={{ color: '#4ade80', flexShrink: 0, marginTop: '3px' }} />
                                  )}
                                  {hasAnswered && isPicked && !isRight && (
                                    <XCircle size={16} style={{ color: '#f87171', flexShrink: 0, marginTop: '3px' }} />
                                  )}
                                  <span style={{ fontWeight: isPicked || (hasAnswered && isRight) ? 700 : 500 }}>
                                    {opt.text}
                                  </span>
                                </div>

                                {hasAnswered && opt.rationale && (
                                  <div
                                    style={{
                                      fontSize: '0.83rem',
                                      lineHeight: 1.6,
                                      color: isRight ? '#bbf7d0' : '#cbd5e1',
                                      paddingTop: '4px',
                                      borderTop: '1px solid rgba(148, 163, 184, 0.14)',
                                    }}
                                  >
                                    {opt.rationale}
                                  </div>
                                )}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </section>
              )}

              {/* ================= OPT-IN CLINICAL LENS (ONLY IF showClinicalLens === true) ================= */}
              {clinicalLensVisible && (
                <section
                  className="v4-clinical-lens-box"
                  style={{
                    background: 'rgba(245, 158, 11, 0.08)',
                    border: '1px solid rgba(245, 158, 11, 0.36)',
                    borderRadius: '16px',
                    padding: '18px 20px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '10px',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px', flexWrap: 'wrap' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#fbbf24', fontWeight: 800, fontSize: '0.98rem' }}>
                      <AlertTriangle size={17} />
                      <span>עדשה קלינית משלימה (Opt-In)</span>
                    </div>
                    {onToggleClinicalLens && (
                      <button
                        type="button"
                        onClick={() => onToggleClinicalLens(false)}
                        style={{
                          padding: '5px 10px',
                          borderRadius: '8px',
                          border: '1px solid rgba(245, 158, 11, 0.4)',
                          background: 'rgba(15, 23, 42, 0.7)',
                          color: '#fde68a',
                          cursor: 'pointer',
                          fontFamily: 'inherit',
                          fontSize: '0.78rem',
                          fontWeight: 600,
                        }}
                      >
                        הסתר עדשה קלינית
                      </button>
                    )}
                  </div>

                  {typeof article.optionalClinicalLens === 'string' && (
                    <p style={{ margin: 0, fontSize: '0.94rem', lineHeight: 1.75, color: '#f8fafc' }}>
                      {article.optionalClinicalLens}
                    </p>
                  )}

                  {typeof article.optionalClinicalLens === 'object' &&
                    !Array.isArray(article.optionalClinicalLens) && (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', fontSize: '0.93rem', lineHeight: 1.72, color: '#f8fafc' }}>
                        {article.optionalClinicalLens.summary && (
                          <p style={{ margin: 0 }}>{article.optionalClinicalLens.summary}</p>
                        )}
                        {article.optionalClinicalLens.traumaRelevance && (
                          <p style={{ margin: 0 }}>{article.optionalClinicalLens.traumaRelevance}</p>
                        )}
                        {article.optionalClinicalLens.clinicalPearl && (
                          <p style={{ margin: 0, color: '#fde68a', fontWeight: 600 }}>
                            💡 {article.optionalClinicalLens.clinicalPearl}
                          </p>
                        )}
                        {article.optionalClinicalLens.notes && (
                          <p style={{ margin: 0 }}>{article.optionalClinicalLens.notes}</p>
                        )}
                        {Array.isArray(article.optionalClinicalLens.points || article.optionalClinicalLens.items || article.optionalClinicalLens.conditions) && (
                          <ul style={{ margin: 0, paddingRight: '18px' }}>
                            {(
                              article.optionalClinicalLens.points ||
                              article.optionalClinicalLens.items ||
                              article.optionalClinicalLens.conditions
                            ).map((pt, idx) => (
                              <li key={idx}>
                                {typeof pt === 'string' ? pt : pt.text || pt.title || JSON.stringify(pt)}
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>
                    )}
                </section>
              )}

              {/* Muted Opt-In Footer Toggle when showClinicalLens is OFF */}
              {!showClinicalLens && onToggleClinicalLens && (
                <footer
                  style={{
                    display: 'flex',
                    justifyContent: 'flex-end',
                    paddingTop: '6px',
                    borderTop: '1px solid rgba(148, 163, 184, 0.12)',
                  }}
                >
                  <button
                    type="button"
                    className="v4-clinical-lens-toggle"
                    onClick={() => onToggleClinicalLens(true)}
                    style={{
                      background: 'transparent',
                      border: '1px solid rgba(148, 163, 184, 0.2)',
                      borderRadius: '9px',
                      padding: '6px 12px',
                      color: '#94a3b8',
                      cursor: 'pointer',
                      fontFamily: 'inherit',
                      fontSize: '0.8rem',
                      fontWeight: 600,
                    }}
                  >
                    🔗 הצג עדשה קלינית (אופציונלי)
                  </button>
                </footer>
              )}
            </>
          )}
        </main>
      </div>
    </div>
  );
}
