import React, { useMemo, useState } from 'react';
import {
  Layers,
  BookOpen,
  Activity,
  AlertTriangle,
  Stethoscope,
  User,
  Scan,
  Search,
  Box,
  HeartPulse,
  Sparkles,
} from 'lucide-react';
import {
  ANATOMY_LAYERS,
  ANATOMY_MAP,
  BODY_REGIONS,
  FULL_BODY_ORGANS,
  MALE_FEMALE_ANATOMY_NOTES,
  SCENARIOS,
} from '../data/anatomyDatabase';
import {
  ORGAN_SYSTEMS,
  ORGAN_SYSTEMS_MAP,
  CANONICAL_STRUCTURES_MAP,
} from '../data/canonicalAnatomyRegistry';
import FullBodyAnatomyView from './FullBodyAnatomyView';

const ALL_ORGANS_LIST = Object.values(FULL_BODY_ORGANS);
const ALL_SCENARIOS_LIST = Object.values(SCENARIOS);

/**
 * src/components/AnatomyLabTab.jsx
 * טאב ייעודי ונפרד ללימוד וחקירת אנטומיית הגוף המלא (זכר ונקבה):
 * - מודל גוף מלא ריאליסטי (זכר/נקבה) עם קילוף שכבות רציף, עדשת X-Ray וכל 18 האיברים הלחיצים
 * - דפדוף משולב בין 10 שכבות הרקמה ההיסטולוגיות לבין 18 איברי הגוף המסוננים לפי מערכות (ORGAN_SYSTEMS) + חיפוש חופשי
 * - אנציקלופדיה קלינית מקושרת ל-Canonical Anatomy Registry (112 מבנים) + מעבר ישיר לאטלס 3D או לתקריב הפצע
 */
export default function AnatomyLabTab({
  gender,
  onChangeGender,
  bodyRegionId,
  onSelectBodyRegion,
  physiologyRef,
  interventionsRef,
  scenario,
  onOpenXRayModal,
  onStartCaseForRegion,
  onOpenAtlas3D,
}) {
  const [sidebarTab, setSidebarTab] = useState('layers'); // 'layers' | 'organs'
  const [activeLayerId, setActiveLayerId] = useState('artery');
  const [activeOrganId, setActiveOrganId] = useState('heart');
  const [systemFilter, setSystemFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');

  const activeLayer = ANATOMY_MAP[activeLayerId] || ANATOMY_LAYERS[9];
  const activeOrgan = FULL_BODY_ORGANS[activeOrganId] || FULL_BODY_ORGANS.heart;
  const activeCanonical = activeOrgan?.canonicalId ? CANONICAL_STRUCTURES_MAP[activeOrgan.canonicalId] : null;
  const activeOrganSystem = activeOrgan?.organSystemId ? ORGAN_SYSTEMS_MAP[activeOrgan.organSystemId] : null;

  const genderNotes = MALE_FEMALE_ANATOMY_NOTES[gender] || MALE_FEMALE_ANATOMY_NOTES.male;
  const activeRegion = BODY_REGIONS[bodyRegionId] || BODY_REGIONS.forearm;

  // Organ systems represented among the 18 full-body clickable organs
  const availableSystems = useMemo(() => {
    const presentIds = new Set(ALL_ORGANS_LIST.map((o) => o.organSystemId));
    return ORGAN_SYSTEMS.filter((s) => presentIds.has(s.id));
  }, []);

  // Filtered & grouped organs for sidebar search + system filter
  const groupedOrgans = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const filtered = ALL_ORGANS_LIST.filter((org) => {
      if (systemFilter !== 'all' && org.organSystemId !== systemFilter) return false;
      if (!q) return true;
      const canon = org.canonicalId ? CANONICAL_STRUCTURES_MAP[org.canonicalId] : null;
      const sys = ORGAN_SYSTEMS_MAP[org.organSystemId];
      const hay = [
        org.nameHe,
        org.summary,
        org.clinicalNote,
        canon?.nameEn,
        canon?.latin,
        sys?.nameHe,
        sys?.nameEn,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });

    const groups = [];
    for (const sys of ORGAN_SYSTEMS) {
      const items = filtered.filter((o) => o.organSystemId === sys.id);
      if (items.length > 0) {
        groups.push({ system: sys, items });
      }
    }
    return groups;
  }, [systemFilter, searchQuery]);

  const handleSelectLayerFromList = (layerId) => {
    setSidebarTab('layers');
    setActiveLayerId(layerId);
  };

  const handleSelectOrgan = (organOrId) => {
    const id = typeof organOrId === 'string' ? organOrId : organOrId?.id;
    if (!id || !FULL_BODY_ORGANS[id]) return;
    setSidebarTab('organs');
    setActiveOrganId(id);
  };

  return (
    <div className="anatomy-lab-layout">
      {/* RIGHT COLUMN (RTL First): 10 LAYERS + 18 ORGANS SYSTEM FILTER & SEARCH */}
      <aside className="panel anatomy-lab-sidebar">
        <div className="panel-header" style={{ flexWrap: 'wrap', gap: 6 }}>
          <div className="panel-title">
            <Layers size={16} className="text-sky" />
            <span>{sidebarTab === 'layers' ? '10 שכבות רקמה (מהחוץ פנימה)' : '18 איברי הגוף לפי מערכות'}</span>
          </div>
          <div className="segmented" style={{ width: '100%' }}>
            <button
              type="button"
              className={sidebarTab === 'layers' ? 'active' : ''}
              style={{ flex: 1 }}
              onClick={() => setSidebarTab('layers')}
            >
              🧬 10 שכבות
            </button>
            <button
              type="button"
              className={sidebarTab === 'organs' ? 'active' : ''}
              style={{ flex: 1 }}
              onClick={() => setSidebarTab('organs')}
            >
              🫀 18 איברים
            </button>
          </div>
        </div>

        {sidebarTab === 'layers' ? (
          <div className="anatomy-lab-list">
            {ANATOMY_LAYERS.map((layer) => (
              <button
                key={layer.id}
                type="button"
                className={`anatomy-lab-item ${activeLayerId === layer.id ? 'active' : ''}`}
                onClick={() => handleSelectLayerFromList(layer.id)}
              >
                <span className="layer-swatch" style={{ background: layer.color, width: 12, height: 12 }} />
                <div style={{ flex: 1, textAlign: 'right' }}>
                  <div style={{ fontSize: '0.81rem', fontWeight: 700 }}>
                    {layer.depthOrder}. {layer.nameHe.split(' (')[0]}
                  </div>
                  <div style={{ fontSize: '0.69rem', color: '#94a3b8' }}>
                    {layer.nameEn} • עומק {layer.depthMm}
                  </div>
                </div>
              </button>
            ))}
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, padding: '8px 10px 4px', flex: 1, minHeight: 0 }}>
            {/* Search Bar */}
            <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
              <Search size={14} style={{ position: 'absolute', right: 10, color: '#94a3b8', pointerEvents: 'none' }} />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="חפש איבר (למשל: לב, טחול, Brain, Aorta)..."
                aria-label="חיפוש איבר במעבדת האנטומיה"
                style={{
                  width: '100%',
                  padding: '7px 32px 7px 10px',
                  borderRadius: 9,
                  border: '1px solid rgba(148,163,184,0.32)',
                  background: 'rgba(15, 23, 42, 0.78)',
                  color: '#f8fafc',
                  fontSize: '0.78rem',
                  outline: 'none',
                }}
              />
            </div>

            {/* Organ System Filter Pills */}
            <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
              <button
                type="button"
                className={`mini-chip ${systemFilter === 'all' ? 'on' : ''}`}
                onClick={() => setSystemFilter('all')}
              >
                הכל (18)
              </button>
              {availableSystems.map((sys) => (
                <button
                  key={sys.id}
                  type="button"
                  className={`mini-chip ${systemFilter === sys.id ? 'on' : ''}`}
                  onClick={() => setSystemFilter(sys.id)}
                  title={sys.nameEn}
                >
                  <span>{sys.icon}</span> {sys.nameHe.replace('מערכת ', '').replace('המערכת ', '')}
                </button>
              ))}
            </div>

            {/* Grouped 18-Organ List */}
            <div className="anatomy-lab-list" style={{ padding: 0, overflowY: 'auto', flex: 1 }}>
              {groupedOrgans.length === 0 ? (
                <div style={{ fontSize: '0.78rem', color: '#94a3b8', textAlign: 'center', padding: '18px 8px' }}>
                  לא נמצאו איברים התואמים לחיפוש "{searchQuery}".
                </div>
              ) : (
                groupedOrgans.map(({ system, items }) => (
                  <div key={system.id} style={{ marginBottom: 6 }}>
                    <div
                      style={{
                        fontSize: '0.71rem',
                        fontWeight: 800,
                        color: system.color || '#7dd3fc',
                        padding: '4px 4px 3px',
                        display: 'flex',
                        alignItems: 'center',
                        gap: 5,
                      }}
                    >
                      <span>{system.icon}</span>
                      <span>{system.nameHe}</span>
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                      {items.map((org) => {
                        const canon = org.canonicalId ? CANONICAL_STRUCTURES_MAP[org.canonicalId] : null;
                        return (
                          <button
                            key={org.id}
                            type="button"
                            className={`anatomy-lab-item ${activeOrganId === org.id ? 'active' : ''}`}
                            onClick={() => handleSelectOrgan(org.id)}
                          >
                            <span
                              className="layer-swatch"
                              style={{ background: system.color || '#38bdf8', width: 11, height: 11 }}
                            />
                            <div style={{ flex: 1, textAlign: 'right' }}>
                              <div style={{ fontSize: '0.8rem', fontWeight: 700 }}>
                                {org.nameHe.split(' (')[0]}
                              </div>
                              <div style={{ fontSize: '0.68rem', color: '#94a3b8' }}>
                                {canon?.latin || canon?.nameEn || org.id}
                              </div>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        <div className="gender-diff-card">
          <div style={{ fontSize: '0.8rem', fontWeight: 800, color: '#7dd3fc', display: 'flex', alignItems: 'center', gap: 6, marginBottom: 6 }}>
            <User size={14} /> {genderNotes.title}
          </div>
          <ul>
            {genderNotes.points.map((pt, idx) => (
              <li key={idx}>{pt}</li>
            ))}
          </ul>
        </div>
      </aside>

      {/* CENTER COLUMN: FULL-HEIGHT REALISTIC MALE / FEMALE FULL-BODY INTERACTIVE CANVAS */}
      <section className="anatomy-lab-center">
        <FullBodyAnatomyView
          gender={gender}
          onChangeGender={onChangeGender}
          bodyRegionId={bodyRegionId}
          onSelectBodyRegion={onSelectBodyRegion}
          physiologyRef={physiologyRef}
          interventionsRef={interventionsRef}
          scenario={scenario}
          viewContext="anatomy"
          activeLayerId={sidebarTab === 'layers' ? activeLayerId : null}
          selectedOrganId={sidebarTab === 'organs' ? activeOrganId : null}
          onSelectOrgan={handleSelectOrgan}
          onSwitchToMacro={() => onStartCaseForRegion(bodyRegionId, { openMacro: true })}
          onOpenXRay={(lId) => onOpenXRayModal(lId || activeLayerId)}
        />
      </section>

      {/* LEFT COLUMN: FULL MEDICAL ENCYCLOPEDIA + DIRECT LAUNCH TO 3D ATLAS & BODY REGION CASES */}
      <aside className="panel anatomy-lab-inspector">
        <div className="panel-header" style={{ flexWrap: 'wrap', gap: 6 }}>
          <div className="panel-title">
            <BookOpen size={16} className="text-emerald" />
            <span>אנציקלופדיה אנטומית ורפואית</span>
          </div>
          <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
            <button
              type="button"
              className="mini-chip xray-accent"
              onClick={() => onOpenXRayModal(activeLayerId)}
            >
              <Scan size={12} /> סורק X-Ray
            </button>
          </div>
        </div>

        <div className="anatomy-lab-inspector-body">
          {/* Optional CTA button to open Full 3D Atlas (112 structures) */}
          {onOpenAtlas3D && (
            <button
              type="button"
              className="primary-btn"
              style={{
                width: '100%',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 7,
                padding: '9px 12px',
                background: 'linear-gradient(135deg, #0284c7, #4f46e5)',
                borderRadius: 10,
                fontWeight: 800,
                fontSize: '0.82rem',
              }}
              onClick={() => onOpenAtlas3D(sidebarTab === 'organs' ? activeOrgan?.canonicalId : null)}
            >
              <Box size={15} />
              <span>פתח באטלס 3D המלא (112 מבנים)</span>
            </button>
          )}

          {sidebarTab === 'organs' && activeOrgan ? (
            <>
              <div className="xray-info-head">
                <span
                  className="layer-swatch"
                  style={{ background: activeOrganSystem?.color || '#38bdf8', width: 18, height: 18 }}
                />
                <div>
                  <h3 style={{ fontSize: '1.03rem', color: '#7dd3fc' }}>{activeOrgan.nameHe}</h3>
                  <div style={{ fontSize: '0.74rem', color: '#94a3b8' }}>
                    {activeOrganSystem ? `${activeOrganSystem.icon} ${activeOrganSystem.nameHe}` : ''}
                    {activeCanonical?.latin ? ` • ${activeCanonical.latin}` : ''}
                    {activeCanonical?.regionHe ? ` • ${activeCanonical.regionHe}` : ''}
                  </div>
                </div>
              </div>

              <div className="xray-section">
                <h4>📌 תיאור אנטומי ותפקיד</h4>
                <p>{activeOrgan.summary}</p>
                {activeCanonical?.anatomyDeep && <p style={{ marginTop: 6 }}>{activeCanonical.anatomyDeep}</p>}
              </div>

              {activeCanonical?.physiologyDeep && (
                <div className="xray-section">
                  <h4><Activity size={14} /> פיזיולוגיה קלינית מעמיקה</h4>
                  <p>{activeCanonical.physiologyDeep}</p>
                  {activeCanonical.formula && (
                    <div className="bleed-profile-badge" style={{ marginTop: 6 }}>
                      📐 {activeCanonical.formula}
                    </div>
                  )}
                </div>
              )}

              <div className="xray-section red-flags-box">
                <h4><AlertTriangle size={14} /> דגש חירום וטראומה למע"ר</h4>
                <p style={{ color: '#fde68a', fontWeight: 600 }}>{activeOrgan.clinicalNote}</p>
                {activeCanonical?.traumaRelevance && (
                  <p style={{ marginTop: 6 }}>{activeCanonical.traumaRelevance}</p>
                )}
              </div>

              {activeCanonical?.clinicalPearl && (
                <div className="xray-section">
                  <h4><Sparkles size={14} /> פנינה קלינית למבחני מד"א</h4>
                  <p>{activeCanonical.clinicalPearl}</p>
                </div>
              )}

              {activeCanonical?.relatedCaseId && SCENARIOS[activeCanonical.relatedCaseId] && (
                <button
                  type="button"
                  className="finish-btn"
                  onClick={() => {
                    const rel = SCENARIOS[activeCanonical.relatedCaseId];
                    onStartCaseForRegion(rel.bodyRegionId, rel.id);
                  }}
                >
                  <HeartPulse size={15} />
                  <span>תרגל מקרה טראומה מקושר: {SCENARIOS[activeCanonical.relatedCaseId].shortTitle}</span>
                </button>
              )}
            </>
          ) : (
            <>
              <div className="xray-info-head">
                <span className="layer-swatch" style={{ background: activeLayer.color, width: 18, height: 18 }} />
                <div>
                  <h3 style={{ fontSize: '1.03rem', color: '#7dd3fc' }}>{activeLayer.nameHe}</h3>
                  <div style={{ fontSize: '0.74rem', color: '#94a3b8' }}>
                    {activeLayer.latin} • {activeLayer.categoryHe} • {activeLayer.depthMm}
                  </div>
                </div>
              </div>

              <div className="xray-section">
                <h4>📌 מבנה אנטומי מפורט</h4>
                <p>{activeLayer.anatomyDetails}</p>
              </div>

              <div className="xray-section">
                <h4><Activity size={14} /> תפקיד פיזיולוגי</h4>
                <p>{activeLayer.physiology}</p>
              </div>

              <div className="xray-section">
                <h4>🩸 מאפייני פגיעה ודימום</h4>
                <p>{activeLayer.injuryCharacteristics}</p>
                <div className="bleed-profile-badge">{activeLayer.bleedingProfile}</div>
              </div>

              <div className="xray-section">
                <h4>🚑 הנחיות למע"ר בשטח</h4>
                <p>{activeLayer.firstAidGuidance}</p>
              </div>

              <div className="xray-section red-flags-box">
                <h4><AlertTriangle size={14} /> דגלים אדומים</h4>
                <ul>
                  {activeLayer.redFlags.map((flag, i) => (
                    <li key={i}>{flag}</li>
                  ))}
                </ul>
              </div>
            </>
          )}

          {/* Direct Region-to-First-Aid Launcher */}
          <div className="region-practice-card">
            <div style={{ fontSize: '0.82rem', fontWeight: 800, color: '#a7f3d0', marginBottom: 4 }}>
              📍 אזור גוף נבחר: {activeRegion.nameHe}
            </div>
            <div style={{ fontSize: '0.74rem', color: '#cbd5e1', marginBottom: 8 }}>
              <div><strong>עורק מרכזי:</strong> {activeRegion.arteryNameHe} ({activeRegion.arteryLatin})</div>
              <div><strong>וריד:</strong> {activeRegion.veinNameHe}</div>
              <div><strong>עצב:</strong> {activeRegion.nerveNameHe}</div>
              <div><strong>שריר:</strong> {activeRegion.muscleNameHe}</div>
              <div style={{ marginTop: 4, color: activeRegion.canUseCat ? '#86efac' : '#fca5a5', fontWeight: 700 }}>
                {activeRegion.canUseCat
                  ? '✓ אזור גפה — ניתן להניח חוסם עורקים CAT בדימום עורקי פורץ.'
                  : '⛔ אזור צומת/גוו — אסור בהחלט להניח חוסם עורקים CAT! לחץ ישיר ממוקד / דחיסה / Chest Seal בלבד.'}
              </div>
            </div>

            <button
              type="button"
              className="finish-btn"
              onClick={() => onStartCaseForRegion(activeRegion.id)}
            >
              <Stethoscope size={16} />
              <span>עבור לטאב עזרה ראשונה ותרגל מקרה ב{activeRegion.shortHe}</span>
            </button>
          </div>

          {/* Quick List of All 12 Full-Body Cases */}
          <div>
            <div style={{ fontSize: '0.75rem', fontWeight: 700, color: '#94a3b8', marginBottom: 6 }}>
              🚑 כל {ALL_SCENARIOS_LIST.length} מקרי העזרה הראשונה בכל הגוף:
            </div>
            <div className="lab-cases-grid">
              {ALL_SCENARIOS_LIST.map((sc) => (
                <button
                  key={sc.id}
                  type="button"
                  className="mini-chip"
                  style={{ justifyContent: 'flex-start', textAlign: 'right' }}
                  onClick={() => onStartCaseForRegion(sc.bodyRegionId, sc.id)}
                >
                  {sc.title}
                </button>
              ))}
            </div>
          </div>
        </div>
      </aside>
    </div>
  );
}
