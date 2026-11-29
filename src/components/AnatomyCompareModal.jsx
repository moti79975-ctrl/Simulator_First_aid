import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Scale,
  X,
  Search,
  ChevronLeft,
  ChevronRight,
  Sparkles,
  Layers,
  BookOpen,
} from 'lucide-react';
import { ANATOMY_COMPARE_STUDIES } from '../content/guidedJourneysAndCompare';

/**
 * src/components/AnatomyCompareModal.jsx
 * סטודיו השוואות אנטומיות-פיזיולוגיות צד-לצד (Compare Studio v4):
 * - מסנן לפי מערכת / קטגוריה + חיפוש חופשי בכל ההשוואות
 * - תמיכה מלאה בטבלאות דו-עמודיות ותלת-עמודיות (left / right / third|middle)
 * - נגישות מלאה (role="dialog", aria-modal, סגירה ב-Escape או לחיצה ברקע, RTL)
 */
export default function AnatomyCompareModal({
  isOpen,
  initialStudyId = null,
  onClose,
}) {
  const [selectedCategory, setSelectedCategory] = useState('הכל');
  const [searchQuery, setSearchQuery] = useState('');
  const [activeStudyId, setActiveStudyId] = useState(
    initialStudyId || ANATOMY_COMPARE_STUDIES[0]?.id || ''
  );
  const closeBtnRef = useRef(null);
  const stageRef = useRef(null);

  // Sync active study when modal opens or initialStudyId changes
  useEffect(() => {
    if (!isOpen) return;
    if (
      initialStudyId &&
      ANATOMY_COMPARE_STUDIES.some((study) => study.id === initialStudyId)
    ) {
      setActiveStudyId(initialStudyId);
      setSelectedCategory('הכל');
      setSearchQuery('');
    } else if (!activeStudyId && ANATOMY_COMPARE_STUDIES[0]) {
      setActiveStudyId(ANATOMY_COMPARE_STUDIES[0].id);
    }
  }, [isOpen, initialStudyId]);

  // Focus management & Escape key dismissal
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose?.();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    const timer = setTimeout(() => {
      closeBtnRef.current?.focus();
    }, 30);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      clearTimeout(timer);
    };
  }, [isOpen, onClose]);

  const categories = useMemo(() => {
    const unique = Array.from(
      new Set(ANATOMY_COMPARE_STUDIES.map((s) => s.categoryHe).filter(Boolean))
    );
    return ['הכל', ...unique];
  }, []);

  const filteredStudies = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return ANATOMY_COMPARE_STUDIES.filter((study) => {
      if (selectedCategory !== 'הכל' && study.categoryHe !== selectedCategory) {
        return false;
      }
      if (!q) return true;
      const haystack = [
        study.titleHe,
        study.categoryHe,
        study.leftTitle,
        study.rightTitle,
        study.thirdTitle || study.middleTitle || '',
        study.summaryEssay,
        study.takeaway,
        ...(study.rows || []).flatMap((r) => [
          r.criterion,
          r.left,
          r.right,
          r.third || r.middle || '',
        ]),
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [selectedCategory, searchQuery]);

  // Keep activeStudyId valid inside filtered list
  useEffect(() => {
    if (!filteredStudies.length) return;
    if (!filteredStudies.some((s) => s.id === activeStudyId)) {
      setActiveStudyId(filteredStudies[0].id);
    }
  }, [filteredStudies, activeStudyId]);

  // Scroll stage back to top when switching studies
  useEffect(() => {
    if (stageRef.current) {
      stageRef.current.scrollTop = 0;
    }
  }, [activeStudyId]);

  if (!isOpen) return null;

  const activeIndex = filteredStudies.findIndex((s) => s.id === activeStudyId);
  const activeStudy =
    (activeIndex >= 0 ? filteredStudies[activeIndex] : filteredStudies[0]) ||
    ANATOMY_COMPARE_STUDIES[0] ||
    null;

  const thirdColumnTitle = activeStudy?.thirdTitle || activeStudy?.middleTitle || null;
  const hasThirdColumn = Boolean(
    thirdColumnTitle ||
      activeStudy?.rows?.some((r) => Boolean(r.third || r.middle))
  );

  const handlePrev = () => {
    if (filteredStudies.length <= 1) return;
    const prevIdx =
      activeIndex <= 0 ? filteredStudies.length - 1 : activeIndex - 1;
    setActiveStudyId(filteredStudies[prevIdx].id);
  };

  const handleNext = () => {
    if (filteredStudies.length <= 1) return;
    const nextIdx =
      activeIndex < 0 || activeIndex >= filteredStudies.length - 1
        ? 0
        : activeIndex + 1;
    setActiveStudyId(filteredStudies[nextIdx].id);
  };

  return (
    <div
      className="v4-compare-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="v4-compare-modal-title"
      dir="rtl"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose?.();
      }}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 1200,
        background: 'rgba(5, 10, 20, 0.82)',
        backdropFilter: 'blur(8px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '16px',
      }}
    >
      <div
        className="v4-compare-modal"
        style={{
          width: '100%',
          maxWidth: '1160px',
          maxHeight: '90vh',
          background: '#0b1220',
          border: '1px solid rgba(56, 189, 248, 0.28)',
          borderRadius: '18px',
          boxShadow: '0 24px 70px rgba(0, 0, 0, 0.65)',
          color: '#e2e8f0',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
        }}
      >
        {/* Header */}
        <header
          className="v4-compare-header"
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '12px',
            padding: '16px 22px',
            background: 'linear-gradient(135deg, #111b2e 0%, #0f172a 100%)',
            borderBottom: '1px solid rgba(148, 163, 184, 0.18)',
            flexWrap: 'wrap',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <div
              style={{
                width: '40px',
                height: '40px',
                borderRadius: '12px',
                background: 'rgba(56, 189, 248, 0.14)',
                border: '1px solid rgba(56, 189, 248, 0.35)',
                color: '#38bdf8',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}
            >
              <Scale size={20} />
            </div>
            <div>
              <h2
                id="v4-compare-modal-title"
                style={{
                  margin: 0,
                  fontSize: '1.18rem',
                  fontWeight: 800,
                  color: '#f8fafc',
                }}
              >
                סטודיו השוואות אנטומיה ופיזיולוגיה
              </h2>
              <p
                style={{
                  margin: '2px 0 0',
                  fontSize: '0.84rem',
                  color: '#94a3b8',
                }}
              >
                {ANATOMY_COMPARE_STUDIES.length} השוואות עומק צד-לצד — מבנה תואם תפקוד
              </p>
            </div>
          </div>

          <button
            ref={closeBtnRef}
            type="button"
            className="v4-compare-close"
            onClick={() => onClose?.()}
            aria-label="סגור חלון השוואות"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              background: 'rgba(30, 41, 59, 0.85)',
              color: '#e2e8f0',
              border: '1px solid rgba(148, 163, 184, 0.25)',
              borderRadius: '10px',
              padding: '8px 14px',
              cursor: 'pointer',
              fontFamily: 'inherit',
              fontSize: '0.86rem',
              fontWeight: 600,
            }}
          >
            <X size={16} />
            <span>סגור</span>
          </button>
        </header>

        {/* Filter & Search Bar */}
        <div
          className="v4-compare-toolbar"
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '12px',
            padding: '12px 22px',
            background: '#0f172a',
            borderBottom: '1px solid rgba(148, 163, 184, 0.14)',
            flexWrap: 'wrap',
          }}
        >
          <div
            className="v4-compare-categories"
            role="tablist"
            aria-label="סינון לפי מערכת גוף"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              flexWrap: 'wrap',
              flex: '1 1 420px',
            }}
          >
            {categories.map((cat) => {
              const active = selectedCategory === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  className={`v4-compare-pill ${active ? 'is-active' : ''}`}
                  onClick={() => setSelectedCategory(cat)}
                  style={{
                    border: active
                      ? '1px solid rgba(56, 189, 248, 0.65)'
                      : '1px solid rgba(148, 163, 184, 0.18)',
                    background: active
                      ? 'rgba(56, 189, 248, 0.18)'
                      : 'rgba(17, 27, 46, 0.8)',
                    color: active ? '#7dd3fc' : '#cbd5e1',
                    borderRadius: '999px',
                    padding: '5px 12px',
                    fontSize: '0.8rem',
                    fontWeight: active ? 700 : 500,
                    cursor: 'pointer',
                    fontFamily: 'inherit',
                  }}
                >
                  {cat}
                </button>
              );
            })}
          </div>

          <div
            className="v4-compare-search"
            style={{
              position: 'relative',
              flex: '0 1 260px',
              minWidth: '200px',
            }}
          >
            <Search
              size={15}
              style={{
                position: 'absolute',
                right: '11px',
                top: '50%',
                transform: 'translateY(-50%)',
                color: '#94a3b8',
                pointerEvents: 'none',
              }}
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="חיפוש השוואה, מושג או איבר..."
              aria-label="חיפוש השוואות אנטומיות"
              style={{
                width: '100%',
                background: '#111b2e',
                color: '#f1f5f9',
                border: '1px solid rgba(148, 163, 184, 0.24)',
                borderRadius: '10px',
                padding: '8px 34px 8px 12px',
                fontFamily: 'inherit',
                fontSize: '0.86rem',
              }}
            />
          </div>
        </div>

        {/* Main Split Layout */}
        <div
          className="v4-compare-body"
          style={{
            display: 'grid',
            gridTemplateColumns: 'minmax(230px, 285px) minmax(0, 1fr)',
            flex: 1,
            minHeight: 0,
            overflow: 'hidden',
          }}
        >
          {/* Sidebar Study List */}
          <aside
            className="v4-compare-sidebar"
            aria-label="רשימת השוואות"
            style={{
              borderLeft: '1px solid rgba(148, 163, 184, 0.15)',
              background: '#0d1526',
              overflowY: 'auto',
              padding: '12px',
              display: 'flex',
              flexDirection: 'column',
              gap: '8px',
            }}
          >
            <div
              style={{
                fontSize: '0.78rem',
                color: '#94a3b8',
                padding: '2px 6px 6px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
              }}
            >
              <span>מציג {filteredStudies.length} השוואות</span>
              <Layers size={14} />
            </div>

            {filteredStudies.length === 0 ? (
              <div
                style={{
                  padding: '24px 12px',
                  textAlign: 'center',
                  color: '#94a3b8',
                  fontSize: '0.88rem',
                  background: 'rgba(17, 27, 46, 0.6)',
                  borderRadius: '12px',
                  border: '1px dashed rgba(148, 163, 184, 0.22)',
                }}
              >
                לא נמצאו השוואות התואמות לחיפוש.
              </div>
            ) : (
              filteredStudies.map((study, idx) => {
                const isSelected = activeStudy?.id === study.id;
                const colCount =
                  study.thirdTitle || study.middleTitle ? 3 : 2;
                return (
                  <button
                    key={study.id}
                    type="button"
                    className={`v4-compare-item ${isSelected ? 'is-active' : ''}`}
                    onClick={() => setActiveStudyId(study.id)}
                    style={{
                      textAlign: 'right',
                      width: '100%',
                      padding: '11px 12px',
                      borderRadius: '12px',
                      border: isSelected
                        ? '1px solid rgba(56, 189, 248, 0.6)'
                        : '1px solid rgba(148, 163, 184, 0.12)',
                      background: isSelected
                        ? 'linear-gradient(135deg, rgba(56, 189, 248, 0.16), rgba(45, 212, 191, 0.08))'
                        : 'rgba(17, 27, 46, 0.72)',
                      color: isSelected ? '#f8fafc' : '#cbd5e1',
                      cursor: 'pointer',
                      fontFamily: 'inherit',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '5px',
                      transition: 'background 0.15s ease, border-color 0.15s ease',
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '6px',
                        fontSize: '0.73rem',
                        color: isSelected ? '#38bdf8' : '#94a3b8',
                      }}
                    >
                      <span>{study.categoryHe}</span>
                      <span
                        style={{
                          padding: '1px 7px',
                          borderRadius: '999px',
                          background: 'rgba(30, 41, 59, 0.85)',
                          color: colCount === 3 ? '#2dd4bf' : '#7dd3fc',
                          fontWeight: 700,
                        }}
                      >
                        {colCount} עמודות
                      </span>
                    </div>
                    <div
                      style={{
                        fontSize: '0.9rem',
                        fontWeight: isSelected ? 700 : 600,
                        lineHeight: 1.4,
                      }}
                    >
                      {idx + 1}. {study.titleHe}
                    </div>
                  </button>
                );
              })
            )}
          </aside>

          {/* Main Comparison Stage */}
          <main
            ref={stageRef}
            className="v4-compare-stage"
            style={{
              overflowY: 'auto',
              padding: '22px 26px',
              display: 'flex',
              flexDirection: 'column',
              gap: '18px',
            }}
          >
            {activeStudy ? (
              <>
                {/* Study Heading */}
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'flex-start',
                    justifyContent: 'space-between',
                    gap: '12px',
                    flexWrap: 'wrap',
                  }}
                >
                  <div>
                    <div
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '6px',
                        padding: '4px 11px',
                        borderRadius: '999px',
                        background: 'rgba(45, 212, 191, 0.14)',
                        border: '1px solid rgba(45, 212, 191, 0.35)',
                        color: '#2dd4bf',
                        fontSize: '0.78rem',
                        fontWeight: 700,
                        marginBottom: '8px',
                      }}
                    >
                      <BookOpen size={13} />
                      <span>{activeStudy.categoryHe}</span>
                    </div>
                    <h3
                      style={{
                        margin: 0,
                        fontSize: '1.36rem',
                        fontWeight: 800,
                        color: '#f8fafc',
                        lineHeight: 1.35,
                      }}
                    >
                      {activeStudy.titleHe}
                    </h3>
                  </div>

                  {/* Prev / Next Navigation */}
                  <div
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '8px',
                    }}
                  >
                    <button
                      type="button"
                      onClick={handlePrev}
                      disabled={filteredStudies.length <= 1}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '4px',
                        padding: '7px 12px',
                        borderRadius: '10px',
                        border: '1px solid rgba(148, 163, 184, 0.24)',
                        background: '#111b2e',
                        color:
                          filteredStudies.length <= 1 ? '#64748b' : '#e2e8f0',
                        cursor:
                          filteredStudies.length <= 1
                            ? 'not-allowed'
                            : 'pointer',
                        fontFamily: 'inherit',
                        fontSize: '0.83rem',
                        fontWeight: 600,
                      }}
                    >
                      <ChevronRight size={15} />
                      <span>הקודם</span>
                    </button>
                    <span
                      style={{
                        fontSize: '0.82rem',
                        color: '#94a3b8',
                        minWidth: '48px',
                        textAlign: 'center',
                      }}
                    >
                      {activeIndex >= 0 ? activeIndex + 1 : 1} /{' '}
                      {Math.max(1, filteredStudies.length)}
                    </span>
                    <button
                      type="button"
                      onClick={handleNext}
                      disabled={filteredStudies.length <= 1}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '4px',
                        padding: '7px 12px',
                        borderRadius: '10px',
                        border: '1px solid rgba(148, 163, 184, 0.24)',
                        background: '#111b2e',
                        color:
                          filteredStudies.length <= 1 ? '#64748b' : '#e2e8f0',
                        cursor:
                          filteredStudies.length <= 1
                            ? 'not-allowed'
                            : 'pointer',
                        fontFamily: 'inherit',
                        fontSize: '0.83rem',
                        fontWeight: 600,
                      }}
                    >
                      <span>הבא</span>
                      <ChevronLeft size={15} />
                    </button>
                  </div>
                </div>

                {/* Comparative Essay */}
                <section
                  className="v4-compare-essay"
                  style={{
                    background: 'rgba(17, 27, 46, 0.85)',
                    border: '1px solid rgba(148, 163, 184, 0.16)',
                    borderRadius: '14px',
                    padding: '16px 20px',
                    fontSize: '0.98rem',
                    lineHeight: 1.78,
                    color: '#e2e8f0',
                  }}
                >
                  {activeStudy.summaryEssay}
                </section>

                {/* Responsive 2- or 3-Column Comparison Table */}
                <div
                  className="v4-compare-table-wrap"
                  style={{
                    overflowX: 'auto',
                    borderRadius: '14px',
                    border: '1px solid rgba(148, 163, 184, 0.2)',
                    background: '#111b2e',
                  }}
                >
                  <table
                    className="v4-compare-table"
                    style={{
                      width: '100%',
                      borderCollapse: 'collapse',
                      minWidth: hasThirdColumn ? '680px' : '500px',
                      fontSize: '0.94rem',
                      lineHeight: 1.65,
                    }}
                  >
                    <thead>
                      <tr
                        style={{
                          background: 'rgba(15, 23, 42, 0.95)',
                          borderBottom: '2px solid rgba(56, 189, 248, 0.28)',
                        }}
                      >
                        <th
                          scope="col"
                          style={{
                            textAlign: 'right',
                            padding: '13px 16px',
                            color: '#94a3b8',
                            fontWeight: 700,
                            width: hasThirdColumn ? '19%' : '24%',
                            borderLeft: '1px solid rgba(148, 163, 184, 0.14)',
                          }}
                        >
                          קריטריון השוואה
                        </th>
                        <th
                          scope="col"
                          style={{
                            textAlign: 'right',
                            padding: '13px 16px',
                            color: '#38bdf8',
                            fontWeight: 800,
                            borderLeft: '1px solid rgba(148, 163, 184, 0.14)',
                          }}
                        >
                          {activeStudy.leftTitle}
                        </th>
                        <th
                          scope="col"
                          style={{
                            textAlign: 'right',
                            padding: '13px 16px',
                            color: '#2dd4bf',
                            fontWeight: 800,
                            borderLeft: hasThirdColumn
                              ? '1px solid rgba(148, 163, 184, 0.14)'
                              : 'none',
                          }}
                        >
                          {activeStudy.rightTitle}
                        </th>
                        {hasThirdColumn && (
                          <th
                            scope="col"
                            style={{
                              textAlign: 'right',
                              padding: '13px 16px',
                              color: '#f59e0b',
                              fontWeight: 800,
                            }}
                          >
                            {thirdColumnTitle || 'עמודה שלישית'}
                          </th>
                        )}
                      </tr>
                    </thead>
                    <tbody>
                      {(activeStudy.rows || []).map((row, rowIdx) => (
                        <tr
                          key={row.criterion || rowIdx}
                          style={{
                            background:
                              rowIdx % 2 === 0
                                ? 'rgba(17, 27, 46, 0.72)'
                                : 'rgba(30, 41, 59, 0.42)',
                            borderBottom: '1px solid rgba(148, 163, 184, 0.12)',
                          }}
                        >
                          <th
                            scope="row"
                            style={{
                              textAlign: 'right',
                              padding: '13px 16px',
                              color: '#f8fafc',
                              fontWeight: 700,
                              verticalAlign: 'top',
                              borderLeft: '1px solid rgba(148, 163, 184, 0.12)',
                            }}
                          >
                            {row.criterion}
                          </th>
                          <td
                            style={{
                              padding: '13px 16px',
                              color: '#e2e8f0',
                              verticalAlign: 'top',
                              borderLeft: '1px solid rgba(148, 163, 184, 0.12)',
                            }}
                          >
                            {row.left}
                          </td>
                          <td
                            style={{
                              padding: '13px 16px',
                              color: '#e2e8f0',
                              verticalAlign: 'top',
                              borderLeft: hasThirdColumn
                                ? '1px solid rgba(148, 163, 184, 0.12)'
                                : 'none',
                            }}
                          >
                            {row.right}
                          </td>
                          {hasThirdColumn && (
                            <td
                              style={{
                                padding: '13px 16px',
                                color: '#e2e8f0',
                                verticalAlign: 'top',
                              }}
                            >
                              {row.third ?? row.middle ?? '—'}
                            </td>
                          )}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Highlighted Takeaway Card */}
                {activeStudy.takeaway && (
                  <div
                    className="v4-compare-takeaway"
                    style={{
                      display: 'flex',
                      alignItems: 'flex-start',
                      gap: '12px',
                      padding: '15px 18px',
                      borderRadius: '14px',
                      background:
                        'linear-gradient(135deg, rgba(245, 158, 11, 0.14), rgba(56, 189, 248, 0.08))',
                      border: '1px solid rgba(245, 158, 11, 0.38)',
                    }}
                  >
                    <Sparkles
                      size={20}
                      style={{
                        color: '#fbbf24',
                        flexShrink: 0,
                        marginTop: '2px',
                      }}
                    />
                    <div>
                      <div
                        style={{
                          fontSize: '0.84rem',
                          fontWeight: 800,
                          color: '#fbbf24',
                          marginBottom: '4px',
                        }}
                      >
                        תובנת מפתח לזיכרון (Takeaway)
                      </div>
                      <div
                        style={{
                          fontSize: '0.96rem',
                          lineHeight: 1.72,
                          color: '#f8fafc',
                        }}
                      >
                        {activeStudy.takeaway}
                      </div>
                    </div>
                  </div>
                )}
              </>
            ) : (
              <div style={{ padding: '40px', textAlign: 'center', color: '#94a3b8' }}>
                בחר השוואה מהרשימה לצפייה בטבלה המלאה.
              </div>
            )}
          </main>
        </div>
      </div>
    </div>
  );
}
