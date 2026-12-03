import React, { useEffect, useRef, useState, useCallback } from 'react';
import * as THREE from 'three';
import { ZoomIn, ZoomOut, RotateCcw } from 'lucide-react';
import { ATLAS_SYSTEMS, ATLAS_STRUCTURES_MAP } from '../../data/atlas3DDatabase';
import { CANONICAL_STRUCTURES_MAP } from '../../data/canonicalAnatomyRegistry';
import { buildFullBody3D } from './HumanBody3DBuilder';
import { computeArterialWave } from '../../engines/PhysiologyEngine';

const SYSTEM_IDS = ['skin', 'muscular', 'skeletal', 'organs', 'vascular', 'nervous'];

const DEFAULT_EXPLODE_OFFSETS = {
  skin: -1.25,
  muscular: -0.75,
  skeletal: -0.25,
  organs: 0.25,
  vascular: 0.75,
  nervous: 1.25,
};

const DEFAULT_LAYER_STATE = {
  skin: { visible: true, opacity: 0.34 },
  muscular: { visible: true, opacity: 0.28 },
  skeletal: { visible: true, opacity: 1 },
  organs: { visible: true, opacity: 1 },
  vascular: { visible: true, opacity: 1 },
  nervous: { visible: true, opacity: 0.9 },
};

const DEFAULT_CLIPPING_PLANES = {
  axialPct: 100,
  sagittalPct: 100,
  coronalPct: 100,
};

const COLOR_SELECTED_EMISSIVE = new THREE.Color(0x00e5ff);
const COLOR_HOVERED_EMISSIVE = new THREE.Color(0x38bdf8);
const COLOR_ARTERIAL_PULSE = new THREE.Color(0xdc2626);
const COLOR_STEMI_PULSE = new THREE.Color(0xf97316);

const HOVER_RAYCAST_INTERVAL_MS = 48;

function clamp(val, min, max) {
  return Math.max(min, Math.min(max, val));
}

function getStructureRecord(id) {
  if (!id) return null;
  return CANONICAL_STRUCTURES_MAP?.[id] || ATLAS_STRUCTURES_MAP?.[id] || null;
}

function getSystemsList() {
  if (Array.isArray(ATLAS_SYSTEMS)) return ATLAS_SYSTEMS;
  if (ATLAS_SYSTEMS && typeof ATLAS_SYSTEMS === 'object') {
    return Object.values(ATLAS_SYSTEMS);
  }
  return [];
}

function getExplodeOffsetMap() {
  const map = { ...DEFAULT_EXPLODE_OFFSETS };
  const list = getSystemsList();
  list.forEach((sys) => {
    if (sys && sys.id && typeof sys.explodeOffsetX === 'number') {
      map[sys.id] = sys.explodeOffsetX;
    }
  });
  return map;
}

function getSystemMetaMap() {
  const map = {};
  const list = getSystemsList();
  list.forEach((sys) => {
    if (sys && sys.id) {
      map[sys.id] = sys;
    }
  });
  return map;
}

function normalizeHiddenSet(hiddenStructureIds) {
  if (!hiddenStructureIds) return new Set();
  if (hiddenStructureIds instanceof Set) return hiddenStructureIds;
  if (Array.isArray(hiddenStructureIds)) return new Set(hiddenStructureIds);
  return new Set();
}

function matchesStructureOrChild(structureId, targetId) {
  if (!structureId || !targetId) return false;
  if (structureId === targetId) return true;
  const st = getStructureRecord(structureId);
  if (st?.parentId && st.parentId === targetId) return true;
  const targetSt = getStructureRecord(targetId);
  if (targetSt?.parentId && targetSt.parentId === structureId) return true;
  return false;
}

/**
 * Generates a high-resolution procedural CanvasTexture for the calibrated
 * glass medical pedestal degree dial (0°-360° ticks + anatomical orientation).
 */
function createPedestalDialTexture() {
  const size = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const cx = size / 2;
  const cy = size / 2;

  ctx.clearRect(0, 0, size, size);

  const bgGrad = ctx.createRadialGradient(cx, cy, 30, cx, cy, 480);
  bgGrad.addColorStop(0, 'rgba(14, 165, 233, 0.22)');
  bgGrad.addColorStop(0.58, 'rgba(15, 23, 42, 0.45)');
  bgGrad.addColorStop(0.86, 'rgba(56, 189, 248, 0.16)');
  bgGrad.addColorStop(1, 'rgba(6, 13, 28, 0)');
  ctx.fillStyle = bgGrad;
  ctx.beginPath();
  ctx.arc(cx, cy, 485, 0, Math.PI * 2);
  ctx.fill();

  [120, 225, 330, 415, 462].forEach((r, idx) => {
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.strokeStyle =
      idx === 4
        ? 'rgba(56, 189, 248, 0.78)'
        : idx === 3
        ? 'rgba(56, 189, 248, 0.35)'
        : 'rgba(148, 163, 184, 0.18)';
    ctx.lineWidth = idx === 4 ? 3 : 1.5;
    ctx.stroke();
  });

  ctx.strokeStyle = 'rgba(56, 189, 248, 0.22)';
  ctx.lineWidth = 1.5;
  ctx.setLineDash([8, 10]);
  ctx.beginPath();
  ctx.moveTo(cx - 410, cy);
  ctx.lineTo(cx + 410, cy);
  ctx.moveTo(cx, cy - 410);
  ctx.lineTo(cx, cy + 410);
  ctx.stroke();
  ctx.setLineDash([]);

  for (let deg = 0; deg < 360; deg += 5) {
    const rad = ((deg - 90) * Math.PI) / 180;
    const isCardinal = deg % 90 === 0;
    const isMajor = deg % 45 === 0;
    const isMedium = deg % 15 === 0;
    const outerR = 458;
    const innerR = isCardinal ? 416 : isMajor ? 426 : isMedium ? 436 : 445;

    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(rad) * innerR, cy + Math.sin(rad) * innerR);
    ctx.lineTo(cx + Math.cos(rad) * outerR, cy + Math.sin(rad) * outerR);
    ctx.strokeStyle = isCardinal
      ? 'rgba(125, 211, 252, 0.95)'
      : isMajor
      ? 'rgba(56, 189, 248, 0.72)'
      : isMedium
      ? 'rgba(148, 163, 184, 0.45)'
      : 'rgba(148, 163, 184, 0.24)';
    ctx.lineWidth = isCardinal ? 3.2 : isMajor ? 2.2 : 1.3;
    ctx.stroke();

    if (isMajor) {
      const labelR = 384;
      const lx = cx + Math.cos(rad) * labelR;
      const ly = cy + Math.sin(rad) * labelR;
      ctx.save();
      ctx.translate(lx, ly);
      ctx.rotate(rad + Math.PI / 2);
      ctx.fillStyle = isCardinal ? '#7dd3fc' : 'rgba(148, 163, 184, 0.75)';
      ctx.font = isCardinal ? 'bold 26px "Segoe UI", sans-serif' : '600 18px "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      let label = `${deg}°`;
      if (deg === 180) label = '0° ANT';
      else if (deg === 0) label = '180° POST';
      else if (deg === 90) label = '90° L';
      else if (deg === 270) label = '270° R';
      ctx.fillText(label, 0, 0);
      ctx.restore();
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

/**
 * Fallback glowing cyan laser slice plane in case the builder does not expose one.
 */
function createFallbackSlicePlane() {
  const group = new THREE.Group();
  group.name = 'fallbackSlicePlane';

  const discGeo = new THREE.CircleGeometry(0.46, 64);
  const discMat = new THREE.MeshBasicMaterial({
    color: 0x0ea5e9,
    transparent: true,
    opacity: 0.14,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const disc = new THREE.Mesh(discGeo, discMat);
  disc.rotation.x = -Math.PI / 2;
  group.add(disc);

  const ringGeo = new THREE.TorusGeometry(0.46, 0.0045, 10, 80);
  const ringMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.88,
  });
  const ring = new THREE.Mesh(ringGeo, ringMat);
  ring.rotation.x = Math.PI / 2;
  group.add(ring);

  return { group, geometries: [discGeo, ringGeo], materials: [discMat, ringMat] };
}

/**
 * Walk up ancestor chain to resolve structureId and systemId attached via userData.
 */
function resolveMeshMeta(mesh, fallbackSystemId) {
  let structureId = null;
  let systemId = fallbackSystemId || null;
  let node = mesh;
  while (node) {
    if (!structureId && node.userData?.structureId) {
      structureId = node.userData.structureId;
    }
    if (!systemId && node.userData?.systemId) {
      systemId = node.userData.systemId;
    }
    node = node.parent;
  }
  if (!systemId && structureId) {
    const struct = getStructureRecord(structureId);
    if (struct) {
      systemId = struct.systemId || struct.system || null;
    }
  }
  return { structureId, systemId };
}

/**
 * Checks whether a mesh/structure represents an arterial blood vessel for live pulse glow.
 */
function isArterialStructure(structureId, mesh) {
  if (mesh?.userData?.isArterial) return true;
  if (!structureId) return false;
  const id = String(structureId).toLowerCase();
  return (
    id.includes('aorta') ||
    id.includes('artery') ||
    id.includes('arterial') ||
    id.includes('carotid') ||
    id.includes('subclavian') ||
    id.includes('brachial') ||
    id.includes('radial') ||
    id.includes('femoral') ||
    id.includes('coronary') ||
    id.includes('iliac_art') ||
    id.includes('popliteal') ||
    id.includes('pulmonary_trunk')
  );
}

/**
 * src/components/atlas3d/Atlas3DViewport.jsx
 * Pure Three.js interactive 3D Clinical Anatomy Studio Viewport:
 * - Dark clinical studio (#060d1c) + calibrated glowing glass pedestal + 3-point lighting
 * - Smooth 360° spherical orbit, zoom (0.55..4.4), vertical/horizontal pan & fly-to damping
 * - Real-time 6-system layer visibility & full 0-100% opacity (skin reaches 1.0 cleanly!)
 * - Real-time WebGL 3D Cross-Sectional Clipping Planes (Axial Y, Sagittal X, Coronal Z)
 * - Dissection controls: Isolate Structure, Ghost Mode, Hide Selected Structures
 * - Toggleable 3D Pathology Overlays + Pregnancy >20w gravid anatomy
 * - Live beating 4-chamber heart, pulsing coronary & systemic arteries, breathing lungs + diaphragm
 * - Throttled hover raycasting (>=45ms) + DOM-ref cursor tooltip (zero 120Hz React re-renders)
 * - Pin Quiz mode support (masks hovered structure name in tooltip)
 */
export default function Atlas3DViewport({
  gender = 'male',
  pregnant = false,
  layerState = DEFAULT_LAYER_STATE,
  exploded = false,
  sliceHeightPct = 68,
  showSlicePlane = true,
  clippingPlanes = DEFAULT_CLIPPING_PLANES,
  pathologyId = 'normal',
  isolatedStructureId = null,
  ghostMode = false,
  hiddenStructureIds = null,
  pinQuizTargetId = null,
  cameraTargetReq = null,
  selectedStructureId = null,
  hoveredStructureId = null,
  hr = 76,
  rr = 15,
  autoRotate = false,
  onSelectStructure,
  onHoverStructure,
}) {
  const containerRef = useRef(null);
  const canvasHostRef = useRef(null);
  const tooltipDomRef = useRef(null);

  // Core Three.js scene references
  const sceneRef = useRef(null);
  const cameraRef = useRef(null);
  const rendererRef = useRef(null);
  const bodyBundleRef = useRef(null);

  // Live prop refs for zero-recreation 60 FPS loop
  const layerStateRef = useRef(layerState || DEFAULT_LAYER_STATE);
  const explodedRef = useRef(exploded);
  const sliceHeightPctRef = useRef(sliceHeightPct);
  const showSlicePlaneRef = useRef(showSlicePlane);
  const clippingPlanesRef = useRef(clippingPlanes || DEFAULT_CLIPPING_PLANES);
  const pathologyIdRef = useRef(pathologyId || 'normal');
  const isolatedIdRef = useRef(isolatedStructureId);
  const ghostModeRef = useRef(Boolean(ghostMode));
  const hiddenSetRef = useRef(normalizeHiddenSet(hiddenStructureIds));
  const pinQuizTargetRef = useRef(pinQuizTargetId);
  const selectedIdRef = useRef(selectedStructureId);
  const hoveredIdRef = useRef(hoveredStructureId);
  const hrRef = useRef(hr);
  const rrRef = useRef(rr);
  const autoRotateRef = useRef(autoRotate);
  const onSelectRef = useRef(onSelectStructure);
  const onHoverRef = useRef(onHoverStructure);

  // Throttled hover & DOM-ref tooltip tracking (eliminates 120Hz React re-renders!)
  const lastHoverCheckTsRef = useRef(0);
  const tooltipPosRef = useRef({ x: 0, y: 0 });
  const tooltipIdRef = useRef(null);

  // Reusable THREE.Plane objects for live WebGL local clipping
  const clipPlaneObjsRef = useRef({
    axial: new THREE.Plane(new THREE.Vector3(0, -1, 0), 2.0),
    sagittal: new THREE.Plane(new THREE.Vector3(-1, 0, 0), 1.0),
    coronal: new THREE.Plane(new THREE.Vector3(0, 0, -1), 1.0),
    activeList: [],
  });

  // Spherical orbit camera state (smoothly damped current -> desired)
  const orbitRef = useRef({
    theta: 0.22,
    phi: 1.44,
    radius: 2.55,
    target: new THREE.Vector3(0, 0.92, 0),
    desiredTheta: 0.22,
    desiredPhi: 1.44,
    desiredRadius: 2.55,
    desiredTarget: new THREE.Vector3(0, 0.92, 0),
    isDragging: false,
    dragMode: 'orbit', // 'orbit' | 'pan'
    lastX: 0,
    lastY: 0,
    downX: 0,
    downY: 0,
    dragDist: 0,
    pinchDist: 0,
  });

  // Only update React tooltip state when hovered structure ID actually changes!
  const [tooltipId, setTooltipId] = useState(null);
  const [cursorStyle, setCursorStyle] = useState('grab');

  const positionTooltipDom = useCallback((x, y) => {
    tooltipPosRef.current = { x, y };
    const el = tooltipDomRef.current;
    const container = containerRef.current;
    if (!el || !container) return;
    const cw = container.clientWidth || 600;
    const ch = container.clientHeight || 600;
    const left = clamp(x + 16, 12, Math.max(12, cw - 245));
    const top = clamp(y - 18, 12, Math.max(12, ch - 96));
    el.style.left = `${left}px`;
    el.style.top = `${top}px`;
  }, []);

  // Re-position tooltip immediately when tooltipId mounts
  useEffect(() => {
    if (tooltipId) {
      positionTooltipDom(tooltipPosRef.current.x, tooltipPosRef.current.y);
    }
  }, [tooltipId, positionTooltipDom]);

  // Sync live refs cleanly
  useEffect(() => {
    layerStateRef.current = layerState || DEFAULT_LAYER_STATE;
  }, [layerState]);

  useEffect(() => {
    const wasExploded = explodedRef.current;
    explodedRef.current = exploded;
    if (exploded && !wasExploded) {
      const orb = orbitRef.current;
      if (orb.desiredRadius < 3.15) {
        orb.desiredRadius = 3.45;
      }
      orb.desiredTarget.x = 0;
    }
  }, [exploded]);

  useEffect(() => {
    sliceHeightPctRef.current = sliceHeightPct;
  }, [sliceHeightPct]);

  useEffect(() => {
    showSlicePlaneRef.current = showSlicePlane;
  }, [showSlicePlane]);

  useEffect(() => {
    clippingPlanesRef.current = clippingPlanes || DEFAULT_CLIPPING_PLANES;
  }, [clippingPlanes]);

  useEffect(() => {
    pathologyIdRef.current = pathologyId || 'normal';
  }, [pathologyId]);

  useEffect(() => {
    isolatedIdRef.current = isolatedStructureId || null;
  }, [isolatedStructureId]);

  useEffect(() => {
    ghostModeRef.current = Boolean(ghostMode);
  }, [ghostMode]);

  useEffect(() => {
    hiddenSetRef.current = normalizeHiddenSet(hiddenStructureIds);
  }, [hiddenStructureIds]);

  useEffect(() => {
    pinQuizTargetRef.current = pinQuizTargetId || null;
  }, [pinQuizTargetId]);

  useEffect(() => {
    selectedIdRef.current = selectedStructureId;
  }, [selectedStructureId]);

  useEffect(() => {
    hoveredIdRef.current = hoveredStructureId;
  }, [hoveredStructureId]);

  useEffect(() => {
    hrRef.current = hr;
  }, [hr]);

  useEffect(() => {
    rrRef.current = rr;
  }, [rr]);

  useEffect(() => {
    autoRotateRef.current = autoRotate;
  }, [autoRotate]);

  useEffect(() => {
    onSelectRef.current = onSelectStructure;
  }, [onSelectStructure]);

  useEffect(() => {
    onHoverRef.current = onHoverStructure;
  }, [onHoverStructure]);

  // Smooth camera fly-to whenever cameraTargetReq changes
  useEffect(() => {
    if (!cameraTargetReq) return;
    const targetArr = cameraTargetReq.target || [0, 0.92, 0];
    const posArr = cameraTargetReq.pos || [0, 1.0, 2.55];

    const tx = clamp(Number(targetArr[0]) || 0, -1.35, 1.35);
    const ty = clamp(Number(targetArr[1]) || 0.92, 0.1, 1.72);
    const tz = clamp(Number(targetArr[2]) || 0, -0.45, 0.45);

    const dx = (Number(posArr[0]) || 0) - tx;
    const dy = (Number(posArr[1]) || 1.0) - ty;
    const dz = (Number(posArr[2]) || 2.55) - tz;

    const r = clamp(Math.hypot(dx, dy, dz) || 2.55, 0.48, 4.4);
    const phi = clamp(Math.acos(clamp(dy / r, -1, 1)), 0.18, Math.PI - 0.18);
    const rawTheta = Math.atan2(dx, dz);

    const orb = orbitRef.current;
    let deltaTheta = rawTheta - orb.desiredTheta;
    while (deltaTheta > Math.PI) deltaTheta -= Math.PI * 2;
    while (deltaTheta < -Math.PI) deltaTheta += Math.PI * 2;

    orb.desiredTarget.set(tx, ty, tz);
    orb.desiredRadius = r;
    orb.desiredPhi = phi;
    orb.desiredTheta = orb.desiredTheta + deltaTheta;
  }, [cameraTargetReq]);

  // Quick viewport zoom / reset controls
  const handleQuickZoom = useCallback((factor) => {
    const orb = orbitRef.current;
    orb.desiredRadius = clamp(orb.desiredRadius * factor, 0.48, 4.4);
  }, []);

  const handleResetView = useCallback(() => {
    const orb = orbitRef.current;
    let deltaTheta = 0.22 - orb.desiredTheta;
    while (deltaTheta > Math.PI) deltaTheta -= Math.PI * 2;
    while (deltaTheta < -Math.PI) deltaTheta += Math.PI * 2;
    orb.desiredTheta += deltaTheta;
    orb.desiredPhi = 1.44;
    orb.desiredRadius = explodedRef.current ? 3.55 : 2.55;
    orb.desiredTarget.set(0, 0.92, 0);
  }, []);

  // =========================================================================
  // EFFECT 1: Initialize Persistent Three.js Clinical Studio Scene + Controls + RAF Loop
  // =========================================================================
  useEffect(() => {
    const host = canvasHostRef.current;
    if (!host) return;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x060d1c);
    scene.fog = new THREE.FogExp2(0x060d1c, 0.082);
    sceneRef.current = scene;

    const initW = Math.max(320, host.clientWidth || 640);
    const initH = Math.max(360, host.clientHeight || 620);

    const camera = new THREE.PerspectiveCamera(40, initW / initH, 0.05, 40);
    cameraRef.current = camera;

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
    });
    renderer.setSize(initW, initH);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    // Enable real-time WebGL local 3D cross-sectional clipping planes!
    renderer.localClippingEnabled = true;
    rendererRef.current = renderer;

    host.innerHTML = '';
    host.appendChild(renderer.domElement);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.touchAction = 'none';

    // ---------------------------------------------------------
    // 3-Point Clinical Studio Lighting
    // ---------------------------------------------------------
    const hemiLight = new THREE.HemisphereLight(0xd0e9ff, 0x0e182d, 0.88);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff1dc, 2.05);
    keyLight.position.set(2.3, 3.6, 2.9);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.width = 2048;
    keyLight.shadow.mapSize.height = 2048;
    keyLight.shadow.camera.near = 0.5;
    keyLight.shadow.camera.far = 11;
    keyLight.shadow.camera.left = -2.1;
    keyLight.shadow.camera.right = 2.1;
    keyLight.shadow.camera.top = 2.4;
    keyLight.shadow.camera.bottom = -0.5;
    keyLight.shadow.bias = -0.00045;
    keyLight.shadow.radius = 3;
    scene.add(keyLight);

    const cyanRimLight = new THREE.DirectionalLight(0x38bdf8, 1.38);
    cyanRimLight.position.set(-2.7, 2.35, -2.5);
    scene.add(cyanRimLight);

    const backFillLight = new THREE.DirectionalLight(0x818cf8, 0.56);
    backFillLight.position.set(2.0, 1.25, -2.6);
    scene.add(backFillLight);

    const pedestalUpLight = new THREE.PointLight(0x0ea5e9, 0.9, 3.2);
    pedestalUpLight.position.set(0, 0.16, 0.32);
    scene.add(pedestalUpLight);

    const studioLights = [hemiLight, keyLight, cyanRimLight, backFillLight, pedestalUpLight];

    // ---------------------------------------------------------
    // Glowing Glass Medical Pedestal at y = 0 with Degree Rings
    // ---------------------------------------------------------
    const studioDisposables = [];
    const pedestalGroup = new THREE.Group();

    const floorGeo = new THREE.CircleGeometry(7.5, 48);
    const floorMat = new THREE.MeshStandardMaterial({
      color: 0x060d1c,
      roughness: 0.94,
      metalness: 0.08,
    });
    const floorMesh = new THREE.Mesh(floorGeo, floorMat);
    floorMesh.rotation.x = -Math.PI / 2;
    floorMesh.position.y = -0.056;
    floorMesh.receiveShadow = true;
    pedestalGroup.add(floorMesh);
    studioDisposables.push(floorGeo, floorMat);

    const baseGeo = new THREE.CylinderGeometry(0.65, 0.72, 0.052, 64);
    const baseMat = new THREE.MeshStandardMaterial({
      color: 0x10203a,
      roughness: 0.34,
      metalness: 0.78,
    });
    const baseMesh = new THREE.Mesh(baseGeo, baseMat);
    baseMesh.position.y = -0.028;
    baseMesh.receiveShadow = true;
    pedestalGroup.add(baseMesh);
    studioDisposables.push(baseGeo, baseMat);

    const glassGeo = new THREE.CylinderGeometry(0.62, 0.62, 0.01, 64);
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: 0x0c2442,
      roughness: 0.16,
      metalness: 0.15,
      transparent: true,
      opacity: 0.78,
      clearcoat: 0.9,
      clearcoatRoughness: 0.12,
    });
    const glassMesh = new THREE.Mesh(glassGeo, glassMat);
    glassMesh.position.y = -0.004;
    glassMesh.receiveShadow = true;
    pedestalGroup.add(glassMesh);
    studioDisposables.push(glassGeo, glassMat);

    const dialTex = createPedestalDialTexture();
    const dialGeo = new THREE.CircleGeometry(0.62, 64);
    const dialMat = new THREE.MeshBasicMaterial({
      map: dialTex,
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
    });
    const dialMesh = new THREE.Mesh(dialGeo, dialMat);
    dialMesh.rotation.x = -Math.PI / 2;
    dialMesh.position.y = 0.002;
    pedestalGroup.add(dialMesh);
    studioDisposables.push(dialTex, dialGeo, dialMat);

    const innerRingGeo = new THREE.TorusGeometry(0.635, 0.006, 12, 96);
    const innerRingMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.85,
    });
    const innerRing = new THREE.Mesh(innerRingGeo, innerRingMat);
    innerRing.rotation.x = Math.PI / 2;
    innerRing.position.y = 0.001;
    pedestalGroup.add(innerRing);
    studioDisposables.push(innerRingGeo, innerRingMat);

    const outerRingGeo = new THREE.TorusGeometry(0.735, 0.004, 10, 96);
    const outerRingMat = new THREE.MeshBasicMaterial({
      color: 0x0ea5e9,
      transparent: true,
      opacity: 0.42,
    });
    const outerRing = new THREE.Mesh(outerRingGeo, outerRingMat);
    outerRing.rotation.x = Math.PI / 2;
    outerRing.position.y = -0.05;
    pedestalGroup.add(outerRing);
    studioDisposables.push(outerRingGeo, outerRingMat);

    scene.add(pedestalGroup);

    // ---------------------------------------------------------
    // Raycaster & Smart Translucent-Skin + Clipping-Aware Picking Helper
    // ---------------------------------------------------------
    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();

    const pickStructureAtClient = (clientX, clientY) => {
      const bundle = bodyBundleRef.current;
      if (!bundle || !bundle.pickableMeshes.length) return null;

      const rect = renderer.domElement.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return null;

      pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointerNdc, camera);

      const layers = layerStateRef.current || DEFAULT_LAYER_STATE;
      const hiddenSet = hiddenSetRef.current;
      const isoId = isolatedIdRef.current;
      const isGhost = ghostModeRef.current;
      const activeClips = clipPlaneObjsRef.current.activeList;

      const activeMeshes = bundle.pickableMeshes.filter((entry) => {
        if (!entry.mesh.visible) return false;
        if (hiddenSet.has(entry.structureId)) return false;
        if (isoId && !matchesStructureOrChild(entry.structureId, isoId)) {
          return false;
        }
        if (isoId && matchesStructureOrChild(entry.structureId, isoId)) {
          return true;
        }
        const cfg = layers[entry.systemId];
        if (!cfg) return true;
        return Boolean(cfg.visible) && (cfg.opacity ?? 1) > 0.05;
      });

      if (!activeMeshes.length) return null;

      const intersects = raycaster.intersectObjects(
        activeMeshes.map((e) => e.mesh),
        false
      );

      if (!intersects.length) return null;

      const validHits = [];
      for (let i = 0; i < intersects.length; i += 1) {
        const hit = intersects[i];
        // Ignore points sliced away by active 3D cross-sectional clipping planes!
        if (activeClips.length > 0) {
          let clippedOut = false;
          for (let c = 0; c < activeClips.length; c += 1) {
            if (activeClips[c].distanceToPoint(hit.point) < -0.0005) {
              clippedOut = true;
              break;
            }
          }
          if (clippedOut) continue;
        }

        const hitMesh = hit.object;
        const meta = bundle.meshMetaMap.get(hitMesh);
        if (!meta || !meta.structureId) continue;
        if (hiddenSet.has(meta.structureId)) continue;
        if (!isoId) {
          const cfg = layers[meta.systemId];
          if (cfg && (!cfg.visible || (cfg.opacity ?? 1) <= 0.05)) continue;
        }
        validHits.push({
          structureId: meta.structureId,
          systemId: meta.systemId,
          distance: hit.distance,
        });
      }

      if (!validHits.length) return null;

      // Smart translucent-skin pass-through:
      // If skin is semi-transparent (opacity < 0.55) or ghost mode is active, prefer internal structures behind skin!
      const skinCfg = layers.skin;
      const skinOpacity = skinCfg ? (skinCfg.visible ? skinCfg.opacity : 0) : 1;
      if (skinOpacity < 0.55 || isGhost) {
        const internalHit = validHits.find((h) => h.systemId !== 'skin');
        if (internalHit) return internalHit;
      }

      return validHits[0];
    };

    // ---------------------------------------------------------
    // Pointer, Wheel & Touch Controls (360° Orbit + Zoom + Pan)
    // ---------------------------------------------------------
    const dom = renderer.domElement;
    const activePointers = new Map();

    const clearTooltip = () => {
      if (tooltipIdRef.current !== null) {
        tooltipIdRef.current = null;
        setTooltipId(null);
      }
    };

    const onContextMenu = (e) => e.preventDefault();

    const onPointerDown = (e) => {
      dom.setPointerCapture?.(e.pointerId);
      activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

      const orb = orbitRef.current;
      if (activePointers.size === 1) {
        orb.isDragging = true;
        orb.dragMode = e.button === 2 || e.button === 1 || e.shiftKey ? 'pan' : 'orbit';
        orb.lastX = e.clientX;
        orb.lastY = e.clientY;
        orb.downX = e.clientX;
        orb.downY = e.clientY;
        orb.dragDist = 0;
        setCursorStyle('grabbing');
      } else if (activePointers.size === 2) {
        const pts = Array.from(activePointers.values());
        orb.pinchDist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
        orb.dragMode = 'pinch';
        orb.dragDist = 100;
      }
    };

    const onPointerMove = (e) => {
      const orb = orbitRef.current;
      if (activePointers.has(e.pointerId)) {
        activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      }

      if (activePointers.size === 2) {
        const pts = Array.from(activePointers.values());
        const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
        if (orb.pinchDist > 0 && dist > 0) {
          const scale = orb.pinchDist / dist;
          orb.desiredRadius = clamp(orb.desiredRadius * scale, 0.48, 4.4);
        }
        orb.pinchDist = dist;
        clearTooltip();
        return;
      }

      if (orb.isDragging) {
        const dx = e.clientX - orb.lastX;
        const dy = e.clientY - orb.lastY;
        orb.lastX = e.clientX;
        orb.lastY = e.clientY;
        orb.dragDist += Math.hypot(dx, dy);

        if (orb.dragMode === 'orbit') {
          orb.desiredTheta -= dx * 0.0082;
          orb.desiredPhi = clamp(orb.desiredPhi - dy * 0.0072, 0.18, Math.PI - 0.18);
        } else if (orb.dragMode === 'pan') {
          const panScale = orb.desiredRadius * 0.00145;
          orb.desiredTarget.y = clamp(orb.desiredTarget.y + dy * panScale, 0.1, 1.72);
          const rightX = Math.cos(orb.theta);
          const rightZ = -Math.sin(orb.theta);
          orb.desiredTarget.x = clamp(orb.desiredTarget.x - dx * panScale * rightX, -1.35, 1.35);
          orb.desiredTarget.z = clamp(orb.desiredTarget.z - dx * panScale * rightZ, -0.45, 0.45);
        }
        clearTooltip();
        return;
      }

      // Only hover-raycast if pointer is over the canvas element
      const container = containerRef.current;
      if (!container) return;
      const cRect = container.getBoundingClientRect();
      const relX = e.clientX - cRect.left;
      const relY = e.clientY - cRect.top;
      if (relX < 0 || relY < 0 || relX > cRect.width || relY > cRect.height) {
        return;
      }

      // Update tooltip DOM position smoothly at 60Hz+ with ZERO React re-renders
      if (tooltipIdRef.current) {
        positionTooltipDom(relX, relY);
      } else {
        tooltipPosRef.current = { x: relX, y: relY };
      }

      // Throttle expensive 3D raycasting to >= 48ms intervals
      const nowMs = performance.now();
      if (nowMs - lastHoverCheckTsRef.current < HOVER_RAYCAST_INTERVAL_MS) {
        return;
      }
      lastHoverCheckTsRef.current = nowMs;

      const hit = pickStructureAtClient(e.clientX, e.clientY);
      const nextHoverId = hit ? hit.structureId : null;

      if (nextHoverId !== hoveredIdRef.current) {
        hoveredIdRef.current = nextHoverId;
        onHoverRef.current?.(nextHoverId);
      }

      if (nextHoverId !== tooltipIdRef.current) {
        tooltipIdRef.current = nextHoverId;
        setTooltipId(nextHoverId);
        setCursorStyle(nextHoverId ? 'pointer' : 'grab');
      }
    };

    const onPointerUp = (e) => {
      activePointers.delete(e.pointerId);
      dom.releasePointerCapture?.(e.pointerId);

      const orb = orbitRef.current;
      const wasClick = orb.isDragging && orb.dragDist < 6 && e.button === 0 && !e.shiftKey;

      if (activePointers.size === 0) {
        orb.isDragging = false;
        orb.pinchDist = 0;
      }

      if (wasClick) {
        const hit = pickStructureAtClient(e.clientX, e.clientY);
        if (hit?.structureId) {
          onSelectRef.current?.(hit.structureId);
        }
      }

      setCursorStyle(hoveredIdRef.current ? 'pointer' : 'grab');
    };

    const onPointerLeave = () => {
      if (!orbitRef.current.isDragging) {
        clearTooltip();
        if (hoveredIdRef.current !== null) {
          hoveredIdRef.current = null;
          onHoverRef.current?.(null);
        }
      }
    };

    const onWheel = (e) => {
      e.preventDefault();
      const orb = orbitRef.current;
      const zoomFactor = e.deltaY > 0 ? 1.09 : 0.915;
      orb.desiredRadius = clamp(orb.desiredRadius * zoomFactor, 0.48, 4.4);
    };

    dom.addEventListener('contextmenu', onContextMenu);
    dom.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    dom.addEventListener('pointerleave', onPointerLeave);
    dom.addEventListener('wheel', onWheel, { passive: false });

    const resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = Math.max(260, Math.floor(entry.contentRect.width));
        const h = Math.max(300, Math.floor(entry.contentRect.height));
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h, false);
      }
    });
    resizeObserver.observe(host);

    // ---------------------------------------------------------
    // 60 FPS Animation Loop: Camera + Clipping + Layers/Dissection + Physiology + Pathology + Highlights
    // ---------------------------------------------------------
    const explodeOffsetMap = getExplodeOffsetMap();
    let rafId = 0;
    let lastTs = 0;
    let elapsed = 0;
    let cardiacPhase = 0;
    let respPhase = 0;
    let prevClipSignature = '';

    const animate = (ts) => {
      rafId = requestAnimationFrame(animate);
      if (!lastTs) lastTs = ts;
      const dt = Math.min(0.05, (ts - lastTs) / 1000);
      lastTs = ts;
      elapsed += dt;

      // 1. Update Smooth Spherical Orbit Camera
      const orb = orbitRef.current;
      if (autoRotateRef.current && !orb.isDragging) {
        orb.desiredTheta += dt * 0.42;
      }

      const damp = 1 - Math.exp(-9.0 * dt);
      orb.theta += (orb.desiredTheta - orb.theta) * damp;
      orb.phi += (orb.desiredPhi - orb.phi) * damp;
      orb.radius += (orb.desiredRadius - orb.radius) * damp;
      orb.target.lerp(orb.desiredTarget, damp);

      const sinPhi = Math.sin(orb.phi);
      camera.position.set(
        orb.target.x + orb.radius * sinPhi * Math.sin(orb.theta),
        orb.target.y + orb.radius * Math.cos(orb.phi),
        orb.target.z + orb.radius * sinPhi * Math.cos(orb.theta)
      );
      camera.lookAt(orb.target);

      // Subtle pedestal ring pulse
      innerRingMat.opacity = 0.72 + 0.18 * Math.sin(elapsed * 2.2);
      outerRingMat.opacity = 0.34 + 0.14 * Math.sin(elapsed * 2.2 + 1.1);

      const bundle = bodyBundleRef.current;
      if (bundle) {
        const layers = layerStateRef.current || DEFAULT_LAYER_STATE;
        const isExploded = Boolean(explodedRef.current);
        const activePathology = pathologyIdRef.current || 'normal';
        const isoId = isolatedIdRef.current;
        const isGhost = ghostModeRef.current;
        const hiddenSet = hiddenSetRef.current;
        const selId = selectedIdRef.current;
        const hovId = hoveredIdRef.current;

        // 1b. Update Real-Time WebGL 3D Cross-Sectional Clipping Planes (Axial Y, Sagittal X, Coronal Z)
        const clipCfg = clippingPlanesRef.current || DEFAULT_CLIPPING_PLANES;
        const axialPct = clamp(Number(clipCfg.axialPct ?? 100), 0, 100);
        const sagittalPct = clamp(Number(clipCfg.sagittalPct ?? 100), 0, 100);
        const coronalPct = clamp(Number(clipCfg.coronalPct ?? 100), 0, 100);

        const planesState = clipPlaneObjsRef.current;
        const nextActiveClips = [];
        if (axialPct < 99.5) {
          planesState.axial.constant = (axialPct / 100) * 1.78;
          nextActiveClips.push(planesState.axial);
        }
        if (sagittalPct < 99.5) {
          planesState.sagittal.constant = (sagittalPct / 100) * 0.88 - 0.44;
          nextActiveClips.push(planesState.sagittal);
        }
        if (coronalPct < 99.5) {
          planesState.coronal.constant = (coronalPct / 100) * 0.48 - 0.24;
          nextActiveClips.push(planesState.coronal);
        }
        planesState.activeList = nextActiveClips;
        const isClippingActive = nextActiveClips.length > 0;
        const clipSig = `${axialPct.toFixed(1)}|${sagittalPct.toFixed(1)}|${coronalPct.toFixed(1)}|${bundle.bundleUid}`;
        const clipChanged = clipSig !== prevClipSignature;
        if (clipChanged) {
          prevClipSignature = clipSig;
        }

        // 2. Real-Time Live Layer Visibility, Fixed Skin Opacity, Dissection (Isolate/Ghost/Hide) & Exploded 3D
        const lerpX = 1 - Math.exp(-7.5 * dt);
        SYSTEM_IDS.forEach((sysId) => {
          const group = bundle.systems[sysId];
          if (!group) return;

          const cfg = layers[sysId] || { visible: true, opacity: 1 };
          const userOpacity = clamp(cfg.opacity ?? 1, 0, 1);

          // In isolate mode, keep system group mounted if it contains the isolated structure
          const hasIsolatedInGroup = Boolean(isoId && bundle.systemHasStructure(sysId, isoId));
          const groupVisible =
            hasIsolatedInGroup || (Boolean(cfg.visible) && userOpacity > 0.01);
          group.visible = groupVisible;

          const targetX = isExploded ? (explodeOffsetMap[sysId] ?? 0) : 0;
          group.position.x += (targetX - group.position.x) * lerpX;

          const entries = bundle.systemMeshEntries[sysId] || [];
          const isOuterShell = sysId === 'skin' || sysId === 'muscular';

          for (let i = 0; i < entries.length; i += 1) {
            const item = entries[i];
            const mat = item.material;
            if (!mat) continue;

            const stId = item.structureId;
            const isHidden = Boolean(stId && hiddenSet.has(stId));
            const isIsoMatch = Boolean(isoId && matchesStructureOrChild(stId, isoId));
            const isSelMatch = Boolean(selId && matchesStructureOrChild(stId, selId));

            // Determine per-mesh visibility under Hide / Isolate / Ghost rules
            let meshVisible = true;
            if (isHidden) {
              meshVisible = false;
            } else if (isoId && !isIsoMatch && !isGhost) {
              meshVisible = false;
            } else if (!isoId && (!cfg.visible || userOpacity <= 0.01)) {
              meshVisible = false;
            }
            item.mesh.visible = meshVisible;
            if (!meshVisible) continue;

            // Compute effective opacity:
            // FIX Skin Opacity Multiplication Bug: Skin & opaque meshes reach full 1.0 when slider = 100%!
            // Genuinely translucent inner membranes (e.g. amniotic sac, gravid uterus wall) retain relative translucency.
            let effOpacity;
            if (sysId === 'skin' || item.baseOpacity >= 0.9) {
              effOpacity = userOpacity;
            } else {
              effOpacity = clamp(item.baseOpacity * userOpacity, 0, 1);
            }

            // Apply Dissection Overrides (Isolate / Ghost Mode)
            if (isoId) {
              if (isIsoMatch) {
                effOpacity = item.baseOpacity < 0.9 && sysId !== 'skin' ? Math.max(0.55, item.baseOpacity) : 1.0;
              } else if (isGhost) {
                effOpacity = Math.min(effOpacity, 0.11);
              }
            } else if (isGhost) {
              if (isSelMatch) {
                effOpacity = item.baseOpacity < 0.9 && sysId !== 'skin' ? Math.max(0.55, item.baseOpacity) : 1.0;
              } else {
                effOpacity = Math.min(effOpacity, sysId === 'skin' ? 0.09 : 0.15);
              }
            }

            effOpacity = clamp(effOpacity, 0, 1);
            mat.opacity = effOpacity;

            const shouldBeTransparent = effOpacity < 0.99 || (item.baseTransparent && effOpacity < 0.88);
            if (mat.transparent !== shouldBeTransparent) {
              mat.transparent = shouldBeTransparent;
              mat.needsUpdate = true;
            }

            // Depth-write rules: Skin & opaque surfaces write depth cleanly at >= 0.88; translucent ghosts don't occlude interiors!
            if (isOuterShell || isGhost || Boolean(isoId)) {
              const writeDepth = effOpacity >= 0.88;
              mat.depthWrite = writeDepth;
              item.mesh.renderOrder = writeDepth ? 0 : sysId === 'skin' ? 12 : 6;
            } else {
              mat.depthWrite = effOpacity >= 0.88 ? item.baseDepthWrite : false;
              item.mesh.renderOrder = effOpacity >= 0.88 ? 0 : 5;
            }

            // Apply WebGL local clipping planes & DoubleSide slicing cross-section rendering
            if (clipChanged) {
              mat.clippingPlanes = isClippingActive ? nextActiveClips : null;
              mat.clipShadows = isClippingActive;
              const targetSide = isClippingActive ? THREE.DoubleSide : item.baseSide;
              if (mat.side !== targetSide) {
                mat.side = targetSide;
                mat.needsUpdate = true;
              }
            }
          }
        });

        // 3. Synchronized 3D Laser CT Slice Plane
        const sliceObj = bundle.slicePlane;
        if (sliceObj) {
          sliceObj.visible = Boolean(showSlicePlaneRef.current);
          const targetY = clamp((sliceHeightPctRef.current / 100) * 1.76, 0.04, 1.76);
          sliceObj.position.y += (targetY - sliceObj.position.y) * (1 - Math.exp(-13 * dt));

          const targetScaleX = isExploded ? 2.95 : 1.0;
          sliceObj.scale.x += (targetScaleX - sliceObj.scale.x) * lerpX;

          const slicePulse = 0.5 + 0.5 * Math.sin(elapsed * 4.2);
          for (let i = 0; i < bundle.slicePlaneMaterials.length; i += 1) {
            const sm = bundle.slicePlaneMaterials[i];
            if (sm.mat.emissiveIntensity !== undefined && sm.baseEmissiveIntensity > 0) {
              sm.mat.emissiveIntensity = sm.baseEmissiveIntensity * (0.82 + 0.36 * slicePulse);
            }
            if (sm.baseOpacity < 0.99) {
              sm.mat.opacity = clamp(sm.baseOpacity * (0.8 + 0.35 * slicePulse), 0.06, 0.98);
            }
          }
        }

        // 3b. Toggleable 3D Clinical Pathology Overlays + Pulsing Alert Animation
        if (bundle.pathologyOverlays) {
          const pathoPulse = 0.5 + 0.5 * Math.sin(elapsed * 5.2);
          const overlayKeys = Object.keys(bundle.pathologyOverlays);
          for (let k = 0; k < overlayKeys.length; k += 1) {
            const key = overlayKeys[k];
            const pg = bundle.pathologyOverlays[key];
            if (!pg) continue;
            const isActive = activePathology !== 'normal' && key === activePathology;
            pg.visible = isActive;
            if (isActive) {
              pg.traverse((obj) => {
                if (obj.isMesh && obj.material) {
                  if (obj.material.emissiveIntensity !== undefined) {
                    obj.material.emissiveIntensity = 0.95 + pathoPulse * 0.85;
                  }
                  if (clipChanged) {
                    obj.material.clippingPlanes = isClippingActive ? nextActiveClips : null;
                  }
                }
              });
            }
          }
        }

        // 4. Real-Time Animated Physiology (4-Chamber Heart, Lungs + Diaphragm, Arterial + Coronary Pulse)
        const liveHr = clamp(Number(hrRef.current) || 76, 35, 210);
        const liveRr = clamp(Number(rrRef.current) || 15, 6, 50);
        cardiacPhase = (cardiacPhase + (liveHr / 60) * dt) % 10000;
        respPhase = (respPhase + (liveRr / 60) * dt) % 10000;

        const cPhase = cardiacPhase % 1;
        const rPhase = respPhase % 1;

        // 4a. Atria contract slightly ahead of ventricles (P-wave phase: 0.00..0.18)
        const atrialContract = cPhase < 0.18 ? Math.sin((cPhase / 0.18) * Math.PI) : 0;
        if (bundle.atriaGroup) {
          const bs = bundle.baseTransforms.atriaGroup.scale;
          bundle.atriaGroup.scale.set(
            bs.x * (1 - 0.088 * atrialContract),
            bs.y * (1 - 0.05 * atrialContract),
            bs.z * (1 - 0.088 * atrialContract)
          );
        }

        // 4b. Ventricles contract crisply during systole (QRS-ST phase: 0.15..0.44)
        let ventContract = 0;
        if (cPhase >= 0.15 && cPhase < 0.44) {
          const t = (cPhase - 0.15) / 0.29;
          ventContract = Math.pow(Math.sin(t * Math.PI), 0.72);
        }
        // In STEMI, left ventricular systolic excursion is visibly hypokinetic
        const stemiDamp = activePathology === 'stemi_lad' ? 0.58 : 1.0;
        if (bundle.ventriclesGroup) {
          const bs = bundle.baseTransforms.ventriclesGroup.scale;
          const br = bundle.baseTransforms.ventriclesGroup.rotation;
          bundle.ventriclesGroup.scale.set(
            bs.x * (1 - 0.135 * ventContract * stemiDamp),
            bs.y * (1 - 0.078 * ventContract * stemiDamp),
            bs.z * (1 - 0.135 * ventContract * stemiDamp)
          );
          bundle.ventriclesGroup.rotation.y = br.y + 0.045 * ventContract * stemiDamp;
        }

        // Mediastinal shift of heart toward patient LEFT (+X) during Tension Pneumothorax!
        if (bundle.heartGroup && bundle.baseTransforms.heartGroup) {
          const bp = bundle.baseTransforms.heartGroup.position;
          const shiftX = activePathology === 'tension_pneumothorax' ? 0.028 : 0;
          bundle.heartGroup.position.x += (bp.x + shiftX - bundle.heartGroup.position.x) * lerpX;
        }

        // 4c. Breathing Lungs & Diaphragm (realistic 1:2 inspiration-to-expiration curve)
        let breath = 0;
        if (rPhase < 0.36) {
          breath = 0.5 - 0.5 * Math.cos((rPhase / 0.36) * Math.PI);
        } else {
          breath = 0.5 + 0.5 * Math.cos(((rPhase - 0.36) / 0.64) * Math.PI);
        }

        const isTensionPneumo = activePathology === 'tension_pneumothorax';
        if (bundle.leftLung) {
          const bs = bundle.baseTransforms.leftLung.scale;
          const compBoost = isTensionPneumo ? 1.15 : 1.0;
          bundle.leftLung.scale.set(
            bs.x * (1 + 0.068 * breath * compBoost),
            bs.y * (1 + 0.052 * breath * compBoost),
            bs.z * (1 + 0.08 * breath * compBoost)
          );
        }
        if (bundle.rightLung) {
          const bs = bundle.baseTransforms.rightLung.scale;
          if (isTensionPneumo) {
            // Right lung collapses dramatically under tension pneumothorax!
            bundle.rightLung.scale.set(bs.x * 0.44, bs.y * 0.52, bs.z * 0.44);
          } else {
            bundle.rightLung.scale.set(
              bs.x * (1 + 0.068 * breath),
              bs.y * (1 + 0.052 * breath),
              bs.z * (1 + 0.08 * breath)
            );
          }
        }
        if (bundle.diaphragm) {
          const bp = bundle.baseTransforms.diaphragm.position;
          const bs = bundle.baseTransforms.diaphragm.scale;
          bundle.diaphragm.position.y = bp.y - 0.022 * breath;
          bundle.diaphragm.scale.set(bs.x, bs.y * (1 - 0.15 * breath), bs.z);
        }

        // 4d. Arterial & Coronary Pulse Wave via computeArterialWave
        const artWave = computeArterialWave((cPhase - 0.14 + 1) % 1);

        // 5. Apply Arterial & Coronary Pulse + Luminous Cyan Hover/Selection Emissive Highlight
        const selGlowPulse = 0.62 + 0.18 * Math.sin(elapsed * 4.6);

        for (let i = 0; i < bundle.materialRecords.length; i += 1) {
          const rec = bundle.materialRecords[i];
          const mat = rec.material;
          if (!mat || !mat.emissive) continue;

          if (selId && rec.structureId === selId) {
            mat.emissive.copy(COLOR_SELECTED_EMISSIVE);
            mat.emissiveIntensity = selGlowPulse;
          } else if (hovId && rec.structureId === hovId) {
            mat.emissive.copy(COLOR_HOVERED_EMISSIVE);
            mat.emissiveIntensity = 0.46;
          } else if (rec.isCoronary) {
            if (activePathology === 'stemi_lad') {
              mat.emissive.copy(COLOR_STEMI_PULSE);
              mat.emissiveIntensity = 0.65 + artWave * 1.05;
            } else {
              mat.emissive.copy(COLOR_ARTERIAL_PULSE);
              mat.emissiveIntensity = rec.baseEmissiveIntensity + artWave * 0.78;
            }
          } else if (rec.isArterial) {
            if (rec.baseEmissiveIsBlack) {
              mat.emissive.copy(COLOR_ARTERIAL_PULSE);
            } else {
              mat.emissive.copy(rec.baseEmissive);
            }
            mat.emissiveIntensity = rec.baseEmissiveIntensity + artWave * 0.58;
          } else {
            mat.emissive.copy(rec.baseEmissive);
            mat.emissiveIntensity = rec.baseEmissiveIntensity;
          }
        }
      }

      renderer.render(scene, camera);
    };

    rafId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      dom.removeEventListener('contextmenu', onContextMenu);
      dom.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      dom.removeEventListener('pointerleave', onPointerLeave);
      dom.removeEventListener('wheel', onWheel);

      // Cleanly dispose shadow maps, studio lights, pedestal resources & WebGL renderer
      if (keyLight.shadow?.map) {
        keyLight.shadow.map.dispose();
        keyLight.shadow.map = null;
      }
      studioLights.forEach((light) => {
        scene.remove(light);
        light.dispose?.();
      });
      scene.remove(pedestalGroup);
      studioDisposables.forEach((res) => res?.dispose?.());
      renderer.dispose();
      if (renderer.domElement.parentNode === host) {
        host.removeChild(renderer.domElement);
      }
      sceneRef.current = null;
      cameraRef.current = null;
      rendererRef.current = null;
    };
  }, [positionTooltipDom]);

  // =========================================================================
  // EFFECT 2: Build / Rebuild Full 3D Male or Female (or Pregnant) Body
  // =========================================================================
  useEffect(() => {
    const scene = sceneRef.current;
    if (!scene) return;

    const isPregnantMode = gender === 'female' && Boolean(pregnant);
    const body = buildFullBody3D(gender, { pregnant: isPregnantMode });
    if (!body) return;

    const root = body.rootGroup || body.root || body.bodyGroup || body.group || body;
    scene.add(root);

    const rawSystems = body.systems || body.systemGroups || body.groups || {};
    const systems = {};
    SYSTEM_IDS.forEach((sysId) => {
      if (rawSystems[sysId]) {
        systems[sysId] = rawSystems[sysId];
      } else {
        const found = root.getObjectByName?.(sysId);
        if (found) systems[sysId] = found;
      }
    });

    root.children?.forEach((child) => {
      const sid = child.userData?.systemId;
      if (sid && SYSTEM_IDS.includes(sid) && !systems[sid]) {
        systems[sid] = child;
      }
    });

    let slicePlane = body.slicePlane || body.ctSlicePlane || root.getObjectByName?.('slicePlane') || null;
    let fallbackSliceResources = null;
    if (!slicePlane) {
      const fb = createFallbackSlicePlane();
      slicePlane = fb.group;
      fallbackSliceResources = fb;
      scene.add(slicePlane);
    } else if (!slicePlane.parent) {
      root.add(slicePlane);
    }

    const slicePlaneMaterials = [];
    slicePlane.traverse((obj) => {
      if (obj.isMesh && obj.material) {
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        mats.forEach((mat) => {
          slicePlaneMaterials.push({
            mat,
            baseOpacity: mat.opacity ?? 1,
            baseEmissiveIntensity: mat.emissiveIntensity ?? 0,
          });
        });
      }
    });

    if (body.structureMeshes && typeof body.structureMeshes === 'object') {
      Object.entries(body.structureMeshes).forEach(([structId, meshes]) => {
        const list = Array.isArray(meshes) ? meshes : [meshes];
        list.forEach((m) => {
          if (m && m.userData && !m.userData.structureId) {
            m.userData.structureId = structId;
          }
        });
      });
    }

    const animSrc = body.animatedRefs || body.animated || body.physio || body;
    const heartGroup = animSrc.heartGroup || body.heartGroup || root.getObjectByName?.('heart_group') || null;
    const ventriclesGroup =
      animSrc.ventriclesGroup ||
      body.ventriclesGroup ||
      body.heart?.ventriclesGroup ||
      root.getObjectByName?.('ventriclesGroup') ||
      null;
    const atriaGroup =
      animSrc.atriaGroup ||
      body.atriaGroup ||
      body.heart?.atriaGroup ||
      root.getObjectByName?.('atriaGroup') ||
      null;
    const leftLung =
      animSrc.leftLung ||
      body.leftLung ||
      body.lungs?.leftLung ||
      root.getObjectByName?.('leftLung') ||
      null;
    const rightLung =
      animSrc.rightLung ||
      body.rightLung ||
      body.lungs?.rightLung ||
      root.getObjectByName?.('rightLung') ||
      null;
    const diaphragm =
      animSrc.diaphragm ||
      body.diaphragm ||
      root.getObjectByName?.('diaphragm') ||
      null;
    const primaryArterialMat =
      animSrc.arterialMaterial ||
      body.arterialMaterial ||
      body.materials?.arterial ||
      null;
    const coronaryMat =
      animSrc.coronaryMaterial ||
      body.coronaryMaterial ||
      null;

    const captureBaseTransform = (obj) =>
      obj
        ? {
            position: obj.position.clone(),
            scale: obj.scale.clone(),
            rotation: obj.rotation.clone(),
          }
        : null;

    const baseTransforms = {
      heartGroup: captureBaseTransform(heartGroup),
      ventriclesGroup: captureBaseTransform(ventriclesGroup),
      atriaGroup: captureBaseTransform(atriaGroup),
      leftLung: captureBaseTransform(leftLung),
      rightLung: captureBaseTransform(rightLung),
      diaphragm: captureBaseTransform(diaphragm),
    };

    const pickableMeshes = [];
    const meshMetaMap = new Map();
    const systemMeshEntries = {};
    const systemStructureSets = {};
    SYSTEM_IDS.forEach((s) => {
      systemMeshEntries[s] = [];
      systemStructureSets[s] = new Set();
    });

    const materialOwners = new Map();
    const allMeshRecords = [];

    SYSTEM_IDS.forEach((sysId) => {
      const grp = systems[sysId];
      if (!grp) return;
      grp.traverse((obj) => {
        if (!obj.isMesh || !obj.material) return;
        const { structureId, systemId } = resolveMeshMeta(obj, sysId);
        // Keep physical group ownership aligned with the Three.js system group where the mesh lives
        // (e.g., coronary_arteries lives inside heart ventriclesGroup under systems.organs)
        const resolvedSys = systems[systemId] && sysId === systemId ? systemId : sysId;
        const ownerKey = structureId || `__sys_${resolvedSys}`;

        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        mats.forEach((m) => {
          if (!materialOwners.has(m)) materialOwners.set(m, new Set());
          materialOwners.get(m).add(ownerKey);
        });

        if (structureId) {
          systemStructureSets[resolvedSys]?.add(structureId);
        }

        allMeshRecords.push({
          mesh: obj,
          structureId,
          systemId: resolvedSys,
          logicalSystemId: systemId || resolvedSys,
          ownerKey,
        });
      });
    });

    const clonedMaterialsSet = new Set();
    const perOwnerCloneMap = new Map();
    const recordedMaterialsSet = new Set();
    const materialRecords = [];

    allMeshRecords.forEach(({ mesh, structureId, systemId, ownerKey }) => {
      const processMaterial = (origMat) => {
        const owners = materialOwners.get(origMat);
        let finalMat = origMat;
        if (owners && owners.size > 1) {
          const cloneKey = `${origMat.uuid}::${ownerKey}`;
          if (perOwnerCloneMap.has(cloneKey)) {
            finalMat = perOwnerCloneMap.get(cloneKey);
          } else {
            finalMat = origMat.clone();
            perOwnerCloneMap.set(cloneKey, finalMat);
            clonedMaterialsSet.add(finalMat);
          }
        }

        const isCoronary =
          structureId === 'coronary_arteries' ||
          origMat === coronaryMat ||
          finalMat === coronaryMat;
        const isArterial =
          isCoronary ||
          origMat === primaryArterialMat ||
          finalMat === primaryArterialMat ||
          isArterialStructure(structureId, mesh);

        if (!recordedMaterialsSet.has(finalMat)) {
          recordedMaterialsSet.add(finalMat);
          const baseEmissive = finalMat.emissive ? finalMat.emissive.clone() : new THREE.Color(0x000000);
          const baseEmissiveIsBlack =
            baseEmissive.r < 0.02 && baseEmissive.g < 0.02 && baseEmissive.b < 0.02;
          materialRecords.push({
            material: finalMat,
            structureId,
            systemId,
            isArterial,
            isCoronary,
            baseEmissive,
            baseEmissiveIsBlack,
            baseEmissiveIntensity: finalMat.emissiveIntensity ?? 0,
          });
        }

        systemMeshEntries[systemId]?.push({
          mesh,
          structureId,
          material: finalMat,
          baseOpacity: origMat.opacity ?? 1,
          baseTransparent: Boolean(origMat.transparent),
          baseDepthWrite: origMat.depthWrite !== undefined ? origMat.depthWrite : true,
          baseSide: origMat.side !== undefined ? origMat.side : THREE.FrontSide,
        });

        return finalMat;
      };

      if (Array.isArray(mesh.material)) {
        mesh.material = mesh.material.map(processMaterial);
      } else {
        mesh.material = processMaterial(mesh.material);
      }

      if (structureId) {
        pickableMeshes.push({ mesh, structureId, systemId });
        meshMetaMap.set(mesh, { structureId, systemId });
      }
    });

    const offsetMap = getExplodeOffsetMap();
    SYSTEM_IDS.forEach((sysId) => {
      const grp = systems[sysId];
      if (!grp) return;
      grp.position.x = explodedRef.current ? (offsetMap[sysId] ?? 0) : 0;
    });
    if (slicePlane) {
      slicePlane.position.y = clamp((sliceHeightPctRef.current / 100) * 1.76, 0.04, 1.76);
      slicePlane.visible = Boolean(showSlicePlaneRef.current);
      slicePlane.scale.x = explodedRef.current ? 2.95 : 1.0;
    }

    const systemHasStructure = (sysId, targetId) => {
      const set = systemStructureSets[sysId];
      if (!set || !targetId) return false;
      if (set.has(targetId)) return true;
      for (const sid of set) {
        if (matchesStructureOrChild(sid, targetId)) return true;
      }
      return false;
    };

    bodyBundleRef.current = {
      bundleUid: `${gender}_${isPregnantMode ? 'preg' : 'std'}_${Date.now()}`,
      body,
      root,
      systems,
      slicePlane,
      slicePlaneMaterials,
      pathologyOverlays: body.pathologyOverlays || {},
      heartGroup,
      ventriclesGroup,
      atriaGroup,
      leftLung,
      rightLung,
      diaphragm,
      baseTransforms,
      pickableMeshes,
      meshMetaMap,
      systemMeshEntries,
      systemHasStructure,
      materialRecords,
    };

    return () => {
      bodyBundleRef.current = null;
      scene.remove(root);
      if (fallbackSliceResources) {
        scene.remove(fallbackSliceResources.group);
        fallbackSliceResources.geometries.forEach((g) => g.dispose());
        fallbackSliceResources.materials.forEach((m) => m.dispose());
      }
      // Dispose ONLY our uniquely cloned materials (builder.dispose handles original builder materials)
      clonedMaterialsSet.forEach((m) => m?.dispose?.());
      clonedMaterialsSet.clear();
      body.dispose?.();
    };
  }, [gender, pregnant]);

  // Resolve floating cursor tooltip metadata (supports all 112 canonical structures + Pin Quiz masking!)
  const systemMetaMap = getSystemMetaMap();
  const tooltipStructure = tooltipId ? getStructureRecord(tooltipId) : null;
  const tooltipSysId = tooltipStructure?.systemId || tooltipStructure?.system || null;
  const tooltipSystem = tooltipSysId ? systemMetaMap[tooltipSysId] : null;
  const isQuizMasking = Boolean(pinQuizTargetId);

  return (
    <div
      ref={containerRef}
      className="atlas3d-viewport-stage"
      style={{
        position: 'relative',
        width: '100%',
        height: '100%',
        minHeight: '580px',
        background: '#060d1c',
        overflow: 'hidden',
        userSelect: 'none',
        cursor: cursorStyle,
      }}
    >
      {/* Pure Three.js WebGL Mount */}
      <div
        ref={canvasHostRef}
        className="atlas3d-canvas-host"
        style={{ width: '100%', height: '100%', minHeight: '580px' }}
      />

      {/* Compact Zoom / Reset Controls in Lower-Left Corner */}
      <div
        className="atlas3d-viewport-tools"
        style={{
          position: 'absolute',
          bottom: 14,
          left: 14,
          display: 'flex',
          flexDirection: 'column',
          gap: 6,
          zIndex: 12,
        }}
      >
        <button
          type="button"
          className="icon-btn"
          title="התקרב (Zoom In)"
          onClick={() => handleQuickZoom(0.84)}
          style={{
            padding: '7px',
            background: 'rgba(10, 19, 36, 0.86)',
            backdropFilter: 'blur(8px)',
          }}
        >
          <ZoomIn size={15} />
        </button>
        <button
          type="button"
          className="icon-btn"
          title="התרחק (Zoom Out)"
          onClick={() => handleQuickZoom(1.18)}
          style={{
            padding: '7px',
            background: 'rgba(10, 19, 36, 0.86)',
            backdropFilter: 'blur(8px)',
          }}
        >
          <ZoomOut size={15} />
        </button>
        <button
          type="button"
          className="icon-btn"
          title="אפס זווית מצלמה"
          onClick={handleResetView}
          style={{
            padding: '7px',
            background: 'rgba(10, 19, 36, 0.86)',
            backdropFilter: 'blur(8px)',
          }}
        >
          <RotateCcw size={15} />
        </button>
      </div>

      {/* Floating Hebrew + Latin 3D Cursor Tooltip (DOM-ref positioned, zero 120Hz React re-renders!) */}
      {tooltipId && (tooltipStructure || isQuizMasking) && (
        <div
          ref={tooltipDomRef}
          className="atlas3d-hover-tooltip"
          style={{
            position: 'absolute',
            left: 16,
            top: 16,
            pointerEvents: 'none',
            zIndex: 25,
            maxWidth: 240,
            background: 'rgba(8, 15, 30, 0.94)',
            border: isQuizMasking
              ? '1px solid rgba(250, 204, 21, 0.65)'
              : '1px solid rgba(56, 189, 248, 0.55)',
            borderRadius: 10,
            padding: '8px 11px',
            boxShadow: '0 10px 28px rgba(0, 0, 0, 0.62)',
            backdropFilter: 'blur(8px)',
            direction: 'rtl',
            textAlign: 'right',
          }}
        >
          {isQuizMasking ? (
            <>
              <div style={{ fontSize: '0.8rem', fontWeight: 800, color: '#fde047', lineHeight: 1.3 }}>
                🎯 מצב חידון זיהוי (Pin Quiz)
              </div>
              <div style={{ fontSize: '0.7rem', color: '#cbd5e1', marginTop: 2 }}>
                לחץ לסימון מבנה אנטומי זה כתשובתך ↵
              </div>
            </>
          ) : (
            <>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 2 }}>
                <span
                  style={{
                    width: 9,
                    height: 9,
                    borderRadius: '50%',
                    background: tooltipStructure?.color || tooltipSystem?.color || '#38bdf8',
                    boxShadow: `0 0 8px ${tooltipStructure?.color || tooltipSystem?.color || '#38bdf8'}`,
                    flexShrink: 0,
                  }}
                />
                <span style={{ fontSize: '0.67rem', color: '#94a3b8', fontWeight: 700 }}>
                  {tooltipSystem?.nameHe || tooltipStructure?.regionHe || 'מבנה אנטומי'}
                </span>
              </div>
              <div style={{ fontSize: '0.86rem', fontWeight: 800, color: '#f8fafc', lineHeight: 1.25 }}>
                {tooltipStructure.nameHe}
              </div>
              {tooltipStructure.latin && (
                <div style={{ fontSize: '0.72rem', color: '#7dd3fc', fontStyle: 'italic', marginTop: 1 }}>
                  {tooltipStructure.latin}
                </div>
              )}
              <div style={{ fontSize: '0.65rem', color: '#64748b', marginTop: 4 }}>
                לחץ לחקירה אנטומית ורפואית ↵
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
