import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const PARTS = [
  {
    id: 'piston',
    label: 'Pistón',
    fig: 'FIG. 01 / PISTÓN',
    title: 'Afinación y motor',
    detail: 'Anillos · falda · pasador',
    fallback: 'assets/svg/hero-piston.svg',
    scale: 1
  },
  {
    id: 'bujia',
    label: 'Bujía',
    fig: 'FIG. 02 / BUJÍA',
    title: 'Encendido',
    detail: 'Electrodo · rosca · aislante',
    fallback: 'assets/svg/hero-bujia.svg',
    scale: 1.15
  },
  {
    id: 'disco',
    label: 'Disco de freno',
    fig: 'FIG. 03 / DISCO',
    title: 'Frenos',
    detail: 'Disco · caliper · ventilación',
    fallback: 'assets/svg/hero-disco.svg',
    scale: 0.86
  },
  {
    id: 'engrane',
    label: 'Engrane',
    fig: 'FIG. 04 / ENGRANE',
    title: 'Transmisión',
    detail: 'Dientes · cubo · eje',
    fallback: 'assets/svg/hero-engrane.svg',
    scale: 0.95
  },
  {
    id: 'llave',
    label: 'Llave española',
    fig: 'FIG. 05 / LLAVE',
    title: 'Herramienta y ajuste',
    detail: 'Boca · mango · torque',
    fallback: 'assets/svg/hero-llave.svg',
    scale: 1.05
  }
];

const canvas = document.querySelector('#hero-canvas');
const viewer = document.querySelector('.hero-viewer');
const inner = document.querySelector('.viewer-inner');
const fallbackImage = document.querySelector('#hero-fallback');
const loader = document.querySelector('#hero-loader');
const dots = document.querySelector('#hero-dots');
const figLabel = document.querySelector('#hero-fig');
const serviceLabel = document.querySelector('#hero-service');
const detailLabel = document.querySelector('#hero-detail');
const viewerLabel = document.querySelector('#hero-viewer-label');

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const mobile = window.matchMedia('(max-width: 1023px)').matches;
const lowPower = mobile || (navigator.hardwareConcurrency || 4) <= 4;
const modelCache = new Map();
const gltfLoader = new GLTFLoader();

let renderer = null;
let scene = null;
let camera = null;
let environmentTexture = null;
let currentGroup = null;
let running = false;
let rafId = 0;
let viewerVisible = true;
let dragging = false;
let lastPointerX = 0;
let spinVelocity = 0;
let currentIndex = 0;
let queuedIndex = null;
let transitioning = false;
let baseScale = 1;
let lastInteraction = performance.now();
const look = { x: 0, y: 0, tx: 0, ty: 0 };
const AUTO_DELAY = 7500;
const HOVER_Y = -0.15;

function supportsWebGL() {
  try {
    const probe = document.createElement('canvas');
    return Boolean(probe.getContext('webgl2') || probe.getContext('webgl'));
  } catch (error) {
    return false;
  }
}

const SEG = lowPower ? 56 : 112;

function makeMaterials() {
  const side = THREE.DoubleSide;
  return {
    steel: new THREE.MeshStandardMaterial({ color: 0xc9ced2, metalness: 1, roughness: 0.3, side }),
    dark: new THREE.MeshStandardMaterial({ color: 0x1b1d1c, metalness: 0.8, roughness: 0.45, side }),
    chrome: new THREE.MeshStandardMaterial({ color: 0xf4f6f7, metalness: 1, roughness: 0.1, side }),
    graphite: new THREE.MeshStandardMaterial({ color: 0x7a8086, metalness: 0.9, roughness: 0.4, side }),
    ceramic: new THREE.MeshStandardMaterial({ color: 0xf1ede4, metalness: 0, roughness: 0.35, side }),
    accent: new THREE.MeshPhysicalMaterial({ color: 0xff5a1f, metalness: 0.35, roughness: 0.38, clearcoat: 1, clearcoatRoughness: 0.2, side })
  };
}

function addMesh(group, geometry, material, position = [0, 0, 0], rotation = [0, 0, 0]) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(...position);
  mesh.rotation.set(...rotation);
  group.add(mesh);
  return mesh;
}

// Biselado de esquinas: da el brillo de borde mecanizado en los perfiles de revolución.
function chamfer(points, c) {
  const out = [];
  points.forEach((p, i) => {
    if (i === 0 || i === points.length - 1) { out.push(new THREE.Vector2(p[0], p[1])); return; }
    const a = points[i - 1];
    const n = points[i + 1];
    const d1 = Math.hypot(p[0] - a[0], p[1] - a[1]) || 1;
    const d2 = Math.hypot(n[0] - p[0], n[1] - p[1]) || 1;
    const t1 = Math.min(c, d1 / 3) / d1;
    const t2 = Math.min(c, d2 / 3) / d2;
    out.push(new THREE.Vector2(p[0] + (a[0] - p[0]) * t1, p[1] + (a[1] - p[1]) * t1));
    out.push(new THREE.Vector2(p[0] + (n[0] - p[0]) * t2, p[1] + (n[1] - p[1]) * t2));
  });
  return out;
}

function lathe(points, c = 0.014) {
  return new THREE.LatheGeometry(chamfer(points, c), SEG);
}

function extrude(shape, depth, bevel = 0.025) {
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth,
    steps: 1,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 3,
    curveSegments: Math.round(SEG / 2)
  });
  geometry.translate(0, 0, -depth / 2);
  return geometry;
}

// Centra la pieza, la escala a un tamaño fijo y la envuelve para poder girarla y animarla.
function finalize(content, rotation, size = 2.5) {
  const box = new THREE.Box3().setFromObject(content);
  const dims = box.getSize(new THREE.Vector3());
  const center = box.getCenter(new THREE.Vector3());
  content.position.sub(center);
  const pivot = new THREE.Group();
  pivot.add(content);
  pivot.scale.setScalar(size / (Math.max(dims.x, dims.y, dims.z) || 1));
  const holder = new THREE.Group();
  holder.add(pivot);
  holder.rotation.set(...rotation);
  return holder;
}

function buildPiston() {
  const group = new THREE.Group();
  const m = makeMaterials();

  addMesh(group, lathe([
    [0, 0.95], [0.9, 0.95], [0.96, 0.89], [0.96, 0.8], [0.89, 0.8], [0.89, 0.72], [0.96, 0.72],
    [0.96, 0.62], [0.89, 0.62], [0.89, 0.54], [0.96, 0.54], [0.96, 0.44], [0.9, 0.44], [0.9, 0.35],
    [0.96, 0.35], [0.96, 0.27], [0.94, 0.27], [0.93, -0.7], [0.89, -0.78], [0.8, -0.78], [0.8, 0], [0, 0]
  ], 0.012), m.steel);
  addMesh(group, new THREE.TorusGeometry(0.9, 0.04, 16, SEG), m.accent, [0, 0.58, 0], [Math.PI / 2, 0, 0]);

  // Pasador con alma hueca, biela y cabeza de biela.
  addMesh(group, new THREE.CylinderGeometry(0.21, 0.21, 1.84, 48), m.chrome, [0, -0.33, 0], [0, 0, Math.PI / 2]);
  addMesh(group, new THREE.CylinderGeometry(0.11, 0.11, 1.86, 32), m.dark, [0, -0.33, 0], [0, 0, Math.PI / 2]);
  addMesh(group, new THREE.TorusGeometry(0.27, 0.07, 24, 64), m.steel, [0, -0.33, 0], [0, Math.PI / 2, 0]);
  addMesh(group, new THREE.BoxGeometry(0.26, 1.0, 0.13), m.steel, [0, -1.08, 0]);
  addMesh(group, new THREE.TorusGeometry(0.36, 0.11, 24, 64), m.steel, [0, -1.78, 0], [0, Math.PI / 2, 0]);
  addMesh(group, new THREE.CylinderGeometry(0.05, 0.05, 0.4, 16), m.chrome, [0.0, -2.12, 0.14], [0, 0, Math.PI / 2]);
  addMesh(group, new THREE.CylinderGeometry(0.05, 0.05, 0.4, 16), m.chrome, [0.0, -2.12, -0.14], [0, 0, Math.PI / 2]);

  return finalize(group, [0.28, -0.5, 0], 2.6);
}

function buildBujia() {
  const group = new THREE.Group();
  const m = makeMaterials();

  addMesh(group, new THREE.CylinderGeometry(0.09, 0.09, 0.34, 24), m.chrome, [0, 1.72, 0]);
  addMesh(group, new THREE.CylinderGeometry(0.17, 0.17, 0.07, 32), m.chrome, [0, 1.52, 0]);
  addMesh(group, lathe([
    [0, 1.5], [0.25, 1.5], [0.25, 1.4], [0.2, 1.35], [0.2, 1.3], [0.27, 1.25], [0.27, 1.15], [0.2, 1.1],
    [0.2, 1.05], [0.27, 1], [0.27, 0.9], [0.22, 0.85], [0.22, 0.6], [0, 0.6]
  ], 0.02), m.ceramic);
  addMesh(group, new THREE.TorusGeometry(0.265, 0.028, 16, SEG), m.accent, [0, 0.76, 0], [Math.PI / 2, 0, 0]);

  addMesh(group, new THREE.CylinderGeometry(0.42, 0.42, 0.32, 6), m.steel, [0, 0.46, 0], [0, Math.PI / 6, 0]);
  addMesh(group, new THREE.TorusGeometry(0.34, 0.04, 12, SEG), m.chrome, [0, 0.26, 0], [Math.PI / 2, 0, 0]);

  const shell = [[0, 0.24], [0.3, 0.24]];
  for (let index = 0; index < 8; index += 1) {
    const y = 0.2 - index * 0.085;
    shell.push([0.3, y], [0.35, y - 0.025], [0.35, y - 0.045], [0.3, y - 0.07]);
  }
  shell.push([0.3, -0.5], [0.2, -0.5], [0.2, -0.2], [0, -0.2]);
  addMesh(group, lathe(shell, 0.008), m.steel);

  addMesh(group, lathe([[0, 0.5], [0.19, 0.5], [0.19, -0.5], [0.14, -0.66], [0.08, -0.7], [0, -0.7]], 0.02), m.ceramic);
  addMesh(group, new THREE.CylinderGeometry(0.04, 0.04, 0.16, 16), m.chrome, [0, -0.76, 0]);
  addMesh(group, new THREE.BoxGeometry(0.07, 0.42, 0.07), m.steel, [0.27, -0.7, 0]);
  addMesh(group, new THREE.BoxGeometry(0.34, 0.07, 0.07), m.steel, [0.1, -0.9, 0]);

  return finalize(group, [0.12, -0.5, 0.1], 2.7);
}

function ringShape(outer, inner, holes = []) {
  const shape = new THREE.Shape();
  shape.absarc(0, 0, outer, 0, Math.PI * 2, false);
  const bore = new THREE.Path();
  bore.absarc(0, 0, inner, 0, Math.PI * 2, true);
  shape.holes.push(bore);
  holes.forEach(([x, y, r]) => {
    const hole = new THREE.Path();
    hole.absarc(x, y, r, 0, Math.PI * 2, true);
    shape.holes.push(hole);
  });
  return shape;
}

function sectorShape(inner, outer, a0, a1) {
  const shape = new THREE.Shape();
  shape.absarc(0, 0, outer, a0, a1, false);
  shape.absarc(0, 0, inner, a1, a0, true);
  shape.closePath();
  return shape;
}

function buildDisco() {
  const group = new THREE.Group();
  const m = makeMaterials();

  // Disco ventilado: dos caras perforadas con aletas en medio.
  const drilled = [];
  for (let index = 0; index < 20; index += 1) {
    const angle = (index / 20) * Math.PI * 2;
    drilled.push([Math.cos(angle) * 1.14, Math.sin(angle) * 1.14, 0.045]);
  }
  const faceGeometry = extrude(ringShape(1.5, 0.74, drilled), 0.07, 0.012);
  addMesh(group, faceGeometry, m.steel, [0, 0, 0.11]);
  addMesh(group, faceGeometry, m.steel, [0, 0, -0.11]);
  for (let index = 0; index < 36; index += 1) {
    const angle = (index / 36) * Math.PI * 2;
    addMesh(group, new THREE.BoxGeometry(0.78, 0.035, 0.16), m.graphite,
      [Math.cos(angle) * 1.12, Math.sin(angle) * 1.12, 0], [0, 0, angle]);
  }

  // Campana central con tuercas de rueda.
  addMesh(group, lathe([[0.74, 0.14], [0.74, -0.06], [0.68, -0.22], [0.62, -0.24], [0.2, -0.24], [0.2, -0.2], [0.62, -0.2]], 0.015),
    m.graphite, [0, 0, 0], [Math.PI / 2, 0, 0]);
  addMesh(group, new THREE.CylinderGeometry(0.17, 0.17, 0.12, 32), m.dark, [0, 0, -0.26], [Math.PI / 2, 0, 0]);
  for (let index = 0; index < 5; index += 1) {
    const angle = (index / 5) * Math.PI * 2 + Math.PI / 2;
    addMesh(group, new THREE.CylinderGeometry(0.07, 0.07, 0.12, 6),
      m.chrome, [Math.cos(angle) * 0.42, Math.sin(angle) * 0.42, -0.28], [Math.PI / 2, 0, 0]);
  }

  // Caliper en C que abraza el borde del disco.
  const caliper = new THREE.Group();
  const span = 0.5;
  addMesh(caliper, extrude(sectorShape(1.02, 1.68, -span, span), 0.16, 0.03), m.accent, [0, 0, 0.27]);
  addMesh(caliper, extrude(sectorShape(1.02, 1.68, -span, span), 0.16, 0.03), m.accent, [0, 0, -0.27]);
  addMesh(caliper, extrude(sectorShape(1.52, 1.68, -span, span), 0.7, 0.03), m.accent);
  [-0.22, 0.22].forEach((a) => {
    addMesh(caliper, new THREE.CylinderGeometry(0.05, 0.05, 0.12, 16), m.chrome,
      [Math.cos(a) * 1.3, Math.sin(a) * 1.3, 0.38], [Math.PI / 2, 0, 0]);
  });
  caliper.rotation.z = 0.5;
  group.add(caliper);

  return finalize(group, [0.28, -0.7, 0.05], 2.8);
}

function gearShape(teeth, root, tip, bore, lightHoles = 0, lightRadius = 0, lightAt = 0) {
  const shape = new THREE.Shape();
  const pitch = (Math.PI * 2) / teeth;
  let first = true;
  const push = (a, r) => {
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (first) { shape.moveTo(x, y); first = false; } else shape.lineTo(x, y);
  };
  for (let index = 0; index < teeth; index += 1) {
    const a = index * pitch;
    push(a - 0.27 * pitch, root);
    push(a - 0.14 * pitch, tip);
    push(a + 0.14 * pitch, tip);
    push(a + 0.27 * pitch, root);
    push(a + 0.5 * pitch, root);
  }
  shape.closePath();
  const hole = new THREE.Path();
  hole.absarc(0, 0, bore, 0, Math.PI * 2, true);
  shape.holes.push(hole);
  for (let index = 0; index < lightHoles; index += 1) {
    const a = (index / lightHoles) * Math.PI * 2;
    const light = new THREE.Path();
    light.absarc(Math.cos(a) * lightAt, Math.sin(a) * lightAt, lightRadius, 0, Math.PI * 2, true);
    shape.holes.push(light);
  }
  return shape;
}

function buildEngrane() {
  const group = new THREE.Group();
  const m = makeMaterials();

  const big = new THREE.Group();
  addMesh(big, extrude(gearShape(20, 1.0, 1.25, 0.2, 6, 0.17, 0.62), 0.42, 0.03), m.steel);
  addMesh(big, lathe([[0.2, 0.34], [0.42, 0.34], [0.42, -0.34], [0.2, -0.34]], 0.02), m.graphite, [0, 0, 0], [Math.PI / 2, 0, 0]);
  addMesh(big, new THREE.TorusGeometry(0.86, 0.035, 16, SEG), m.accent, [0, 0, 0.245]);
  addMesh(big, new THREE.TorusGeometry(0.86, 0.035, 16, SEG), m.accent, [0, 0, -0.245]);
  group.add(big);

  const small = new THREE.Group();
  addMesh(small, extrude(gearShape(12, 0.6, 0.85, 0.12), 0.42, 0.03), m.accent);
  addMesh(small, lathe([[0.12, 0.34], [0.26, 0.34], [0.26, -0.34], [0.12, -0.34]], 0.02), m.chrome, [0, 0, 0], [Math.PI / 2, 0, 0]);
  small.position.set(1.9, 0, 0);
  small.rotation.z = Math.PI / 12;
  group.add(small);

  // Eje pasante.
  addMesh(group, new THREE.CylinderGeometry(0.12, 0.12, 1.1, 32), m.chrome, [1.9, 0, 0], [Math.PI / 2, 0, 0]);

  return finalize(group, [0.3, -0.5, 0.05], 3.1);
}

function arcPoints(cx, cy, radius, from, to, steps = 28) {
  const points = [];
  for (let index = 0; index <= steps; index += 1) {
    const a = from + ((to - from) * index) / steps;
    points.push([cx + Math.cos(a) * radius, cy + Math.sin(a) * radius]);
  }
  return points;
}

function wrenchShape() {
  const h = 0.2;
  const waist = 0.15;
  const top = { cy: 1.3, R: 0.66, w: 0.33 };
  const bottom = { cy: -1.3, R: 0.55, w: 0.26 };
  const s3 = Math.sqrt(3);
  const sT = Math.sqrt(top.R * top.R - h * h);
  const sB = Math.sqrt(bottom.R * bottom.R - h * h);
  const alphaT = Math.asin(top.w / top.R);
  const alphaB = Math.asin(bottom.w / bottom.R);
  const yT = top.cy + Math.sqrt(top.R * top.R - top.w * top.w);
  const yB = bottom.cy - Math.sqrt(bottom.R * bottom.R - bottom.w * bottom.w);
  const theta = Math.atan2(-sT, h);
  const pts = [];

  // Cabeza superior, boca abierta hacia arriba (hexágono de 2w entre caras).
  pts.push(...arcPoints(0, top.cy, top.R, theta, Math.PI / 2 - alphaT));
  pts.push([top.w, top.cy - top.w / s3], [0, top.cy - (2 * top.w) / s3], [-top.w, top.cy - top.w / s3], [-top.w, yT]);
  pts.push(...arcPoints(0, top.cy, top.R, Math.PI / 2 + alphaT, Math.PI - theta));
  pts.push([-waist, 0]);

  // Cabeza inferior, boca abierta hacia abajo.
  pts.push(...arcPoints(0, bottom.cy, bottom.R, Math.atan2(sB, -h), (3 * Math.PI) / 2 - alphaB));
  pts.push([-bottom.w, bottom.cy + bottom.w / s3], [0, bottom.cy + (2 * bottom.w) / s3], [bottom.w, bottom.cy + bottom.w / s3], [bottom.w, yB]);
  pts.push(...arcPoints(0, bottom.cy, bottom.R, (3 * Math.PI) / 2 + alphaB, Math.PI * 2 + Math.atan2(sB, h)));
  pts.push([waist, 0]);

  const shape = new THREE.Shape();
  pts.forEach(([x, y], index) => { if (index === 0) shape.moveTo(x, y); else shape.lineTo(x, y); });
  shape.closePath();
  return shape;
}

function buildLlave() {
  const group = new THREE.Group();
  const m = makeMaterials();

  addMesh(group, extrude(wrenchShape(), 0.18, 0.035), m.steel);
  addMesh(group, new THREE.BoxGeometry(0.4, 0.62, 0.3), m.accent, [0, -0.05, 0]);
  addMesh(group, new THREE.BoxGeometry(0.34, 0.05, 0.32), m.dark, [0, 0.28, 0]);
  addMesh(group, new THREE.BoxGeometry(0.34, 0.05, 0.32), m.dark, [0, -0.38, 0]);

  return finalize(group, [0.15, -0.45, -0.7], 3);
}

const BUILDERS = [buildPiston, buildBujia, buildDisco, buildEngrane, buildLlave];

function prepareModel(model, index) {
  const group = finalize(model.clone(true), [0.12, -0.42 + index * 0.05, 0], 2.4);
  group.traverse((object) => {
    if (!object.isMesh) return;
    object.castShadow = false;
    object.receiveShadow = false;
  });
  return group;
}

function loadModel(index) {
  if (modelCache.has(index)) return modelCache.get(index);
  const url = `assets/models/${PARTS[index].id}.glb`;
  const promise = (async () => {
    try {
      const response = await fetch(url, { method: 'HEAD' });
      if (!response.ok) return null;
      return await new Promise((resolve) => {
        gltfLoader.load(url, (gltf) => resolve(prepareModel(gltf.scene, index)), undefined, () => resolve(null));
      });
    } catch (error) {
      return null;
    }
  })();
  modelCache.set(index, promise);
  return promise;
}

async function buildPart(index) {
  const model = await loadModel(index);
  const group = model || BUILDERS[index]();
  group.position.y = HOVER_Y;
  return group;
}

function materialsOf(group) {
  const materials = [];
  group.traverse((object) => {
    if (!object.material) return;
    const list = Array.isArray(object.material) ? object.material : [object.material];
    list.forEach((material) => { if (!materials.includes(material)) materials.push(material); });
  });
  return materials;
}

function disposeGroup(group) {
  if (!group) return;
  group.traverse((object) => {
    if (object.geometry) object.geometry.dispose();
    materialsOf(object).forEach((material) => {
      Object.values(material).forEach((value) => {
        if (value && value.isTexture && value !== environmentTexture) value.dispose();
      });
      material.dispose();
    });
  });
}

// Plataforma luminosa bajo la pieza: sustituye al antiguo fondo negro.
function addStage() {
  const size = 256;
  const glowCanvas = document.createElement('canvas');
  glowCanvas.width = size;
  glowCanvas.height = size;
  const ctx = glowCanvas.getContext('2d');
  const gradient = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  gradient.addColorStop(0, 'rgba(255,110,50,0.55)');
  gradient.addColorStop(0.45, 'rgba(255,90,31,0.16)');
  gradient.addColorStop(1, 'rgba(255,90,31,0)');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, size, size);

  const floorY = -1.6;
  const stage = new THREE.Group();
  const glow = new THREE.Mesh(
    new THREE.PlaneGeometry(4.6, 4.6),
    new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(glowCanvas), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })
  );
  glow.rotation.x = -Math.PI / 2;
  glow.position.y = floorY;
  stage.add(glow);

  [[1.15, 1.18, 0.7], [1.6, 1.62, 0.35], [2.05, 2.06, 0.16]].forEach(([inner, outer, opacity]) => {
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(inner, outer, 128),
      new THREE.MeshBasicMaterial({ color: 0xff5a1f, transparent: true, opacity, side: THREE.DoubleSide, depthWrite: false })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = floorY;
    stage.add(ring);
  });
  scene.add(stage);
}

function applySize() {
  if (!renderer || !camera || !inner) return;
  const width = Math.max(inner.clientWidth, 1);
  const height = Math.max(inner.clientHeight, 1);
  const ratio = width / height;
  baseScale = ratio < 0.9 ? 1 : 1.08;
  camera.aspect = ratio;
  camera.fov = ratio < 0.9 ? 46 : 38;
  camera.updateProjectionMatrix();
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, mobile ? 1.5 : 2));
  renderer.setSize(width, height, false);
  if (currentGroup && !transitioning) currentGroup.scale.setScalar(baseScale * PARTS[currentIndex].scale);
  if (viewerVisible && !document.hidden) renderer.render(scene, camera);
}

function frame(now) {
  if (!running) return;
  rafId = requestAnimationFrame(frame);
  if (!viewerVisible || document.hidden) return;
  const delta = Math.min((now - (frame.last || now)) / 1000, 0.05);
  frame.last = now;
  if (currentGroup && !dragging) {
    currentGroup.rotation.y += (0.22 + spinVelocity) * delta;
    spinVelocity *= Math.pow(0.94, delta * 60);
  }
  look.x += (look.tx - look.x) * Math.min(1, delta * 4);
  look.y += (look.ty - look.y) * Math.min(1, delta * 4);
  camera.position.x = look.x * 0.9;
  camera.position.y = 1.0 + look.y * 0.5;
  camera.lookAt(0, -0.3, 0);
  if (currentGroup && !transitioning) currentGroup.position.y = HOVER_Y + Math.sin(now / 900) * 0.07;
  if (!transitioning && now - lastInteraction > AUTO_DELAY) {
    lastInteraction = now;
    transitionTo((currentIndex + 1) % PARTS.length);
  }
  renderer.render(scene, camera);
}

function startLoop() {
  if (running || !renderer) return;
  running = true;
  frame.last = performance.now();
  rafId = requestAnimationFrame(frame);
}

function stopLoop() {
  running = false;
  cancelAnimationFrame(rafId);
}

function dotElements() {
  return dots ? Array.from(dots.children) : [];
}

function updateCaption(index) {
  const part = PARTS[index];
  if (!part) return;
  if (figLabel) figLabel.textContent = part.fig;
  if (serviceLabel) serviceLabel.textContent = part.title;
  if (detailLabel) detailLabel.textContent = part.detail;
  if (viewerLabel) viewerLabel.textContent = part.fig;
  dotElements().forEach((dot, dotIndex) => dot.setAttribute('aria-current', String(dotIndex === index)));
  if (fallbackImage) fallbackImage.alt = `Ilustración técnica del ${part.label.toLowerCase()}`;
}

function updateFallbackImage(index) {
  if (!fallbackImage) return;
  fallbackImage.style.opacity = '0';
  setTimeout(() => {
    fallbackImage.src = PARTS[index].fallback;
    fallbackImage.style.opacity = '1';
  }, reducedMotion ? 0 : 120);
}

function renderDots() {
  if (!dots) return;
  dots.innerHTML = PARTS.map((part, index) => `
    <button type="button" class="hero-dot" data-part-index="${index}" aria-label="Ver ${part.label}" aria-current="${index === 0}">
      <span class="sr-only">${String(index + 1).padStart(2, '0')}</span>
    </button>
  `).join('');
  Array.from(dots.children).forEach((dot) => {
    dot.addEventListener('click', () => selectPart(Number(dot.dataset.partIndex)));
  });
}

function selectPart(index) {
  lastInteraction = performance.now();
  if (index === currentIndex) return;
  transitionTo(index);
  window.dispatchEvent(new CustomEvent('hero-viewer:select', { detail: { index, total: PARTS.length } }));
}

async function transitionTo(index) {
  const nextIndex = Math.max(0, Math.min(index, PARTS.length - 1));
  if (nextIndex === currentIndex) return;
  currentIndex = nextIndex;
  updateCaption(nextIndex);
  window.dispatchEvent(new CustomEvent('hero-viewer:change', { detail: { index: nextIndex, total: PARTS.length } }));

  if (!renderer || !scene || !currentGroup) {
    updateFallbackImage(nextIndex);
    return;
  }
  if (transitioning) {
    queuedIndex = nextIndex;
    return;
  }

  const oldGroup = currentGroup;
  const newGroup = await buildPart(nextIndex);
  if (!scene) {
    disposeGroup(newGroup);
    transitioning = false;
    return;
  }
  const targetScale = baseScale * PARTS[nextIndex].scale;
  const baseRotation = { x: newGroup.rotation.x, y: newGroup.rotation.y, z: newGroup.rotation.z };
  newGroup.scale.setScalar(targetScale * 0.05);
  materialsOf(newGroup).forEach((material) => { material.transparent = true; material.opacity = 0; });
  scene.add(newGroup);
  currentGroup = newGroup;
  transitioning = true;

  const oldMaterials = materialsOf(oldGroup);
  const newMaterials = materialsOf(newGroup);
  const finish = () => {
    scene.remove(oldGroup);
    disposeGroup(oldGroup);
    newMaterials.forEach((material) => { material.transparent = false; material.opacity = 1; });
    transitioning = false;
    if (queuedIndex !== null) {
      const pending = queuedIndex;
      queuedIndex = null;
      transitionTo(pending);
    }
  };

  if (!window.gsap) {
    finish();
    return;
  }

  window.gsap.timeline({ onComplete: finish })
    .to(oldGroup.scale, { x: targetScale * 0.05, y: targetScale * 0.05, z: targetScale * 0.05, duration: 0.42 }, 0)
    .to(oldGroup.rotation, { y: oldGroup.rotation.y - 0.7, z: oldGroup.rotation.z + 0.6, duration: 0.6 }, 0)
    .to(oldMaterials, { opacity: 0, duration: 0.46 }, 0)
    .to(newGroup.scale, { x: targetScale, y: targetScale, z: targetScale, duration: 0.8, ease: 'expo.out' }, 0.3)
    .fromTo(newGroup.rotation,
      { y: baseRotation.y - 1.1, z: baseRotation.z - 0.25 },
      { y: baseRotation.y, z: baseRotation.z, duration: 0.9, ease: 'expo.out' }, 0.3)
    .to(newMaterials, { opacity: 1, duration: 0.5 }, 0.42);
}

function setupScrollControl() {
  const section = document.querySelector('#inicio');
  if (!section || !window.gsap || !window.ScrollTrigger || reducedMotion) return;
  window.gsap.registerPlugin(window.ScrollTrigger);
  const progress = { value: 0 };
  window.gsap.to(progress, {
    value: 1,
    ease: 'none',
    scrollTrigger: {
      trigger: section,
      start: 'top top',
      end: 'bottom bottom',
      scrub: 0.35
    },
    onUpdate: () => {
      lastInteraction = performance.now();
      transitionTo(Math.round(progress.value * (PARTS.length - 1)));
    }
  });
}

function initFallback() {
  if (canvas) canvas.hidden = true;
  if (loader) loader.hidden = true;
  if (fallbackImage) fallbackImage.style.opacity = '1';
  renderDots();
  updateCaption(0);
  if ('IntersectionObserver' in window && viewer) {
    new IntersectionObserver((entries) => { viewerVisible = entries[0].isIntersecting; }, { threshold: 0.01 }).observe(viewer);
  }
  if (!reducedMotion) {
    setInterval(() => {
      if (viewerVisible && !document.hidden) transitionTo((currentIndex + 1) % PARTS.length);
    }, AUTO_DELAY);
  }
  document.documentElement.dataset.heroReady = 'fallback';
  window.dispatchEvent(new CustomEvent('hero-viewer:ready'));
}

function setupParallax() {
  if (reducedMotion || mobile) return;
  window.addEventListener('pointermove', (event) => {
    look.tx = (event.clientX / window.innerWidth - 0.5) * 2;
    look.ty = -(event.clientY / window.innerHeight - 0.5) * 2;
  }, { passive: true });
}

function setupDrag() {
  if (!canvas) return;
  canvas.addEventListener('pointerdown', (event) => {
    dragging = true;
    lastInteraction = performance.now();
    lastPointerX = event.clientX;
    spinVelocity = 0;
    canvas.setPointerCapture?.(event.pointerId);
  });
  canvas.addEventListener('pointermove', (event) => {
    if (!dragging || !currentGroup) return;
    const delta = event.clientX - lastPointerX;
    lastPointerX = event.clientX;
    currentGroup.rotation.y += delta * 0.008;
    spinVelocity = delta * 0.09;
  });
  const release = () => { dragging = false; };
  canvas.addEventListener('pointerup', release);
  canvas.addEventListener('pointercancel', release);
  canvas.addEventListener('lostpointercapture', release);
}

async function initWebGL() {
  renderer = new THREE.WebGLRenderer({
    canvas,
    alpha: true,
    antialias: !lowPower,
    powerPreference: lowPower ? 'low-power' : 'high-performance'
  });
  renderer.setClearColor(0x0e0f0e, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;

  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(38, 1, 0.1, 100);
  camera.position.set(0, 1.0, 7.2);
  camera.lookAt(0, -0.3, 0);

  const pmrem = new THREE.PMREMGenerator(renderer);
  const room = new RoomEnvironment(renderer);
  environmentTexture = pmrem.fromScene(room, 0.04).texture;
  scene.environment = environmentTexture;
  room.dispose();
  pmrem.dispose();

  scene.add(new THREE.HemisphereLight(0xf3f0e9, 0x0e0f0e, 1.1));
  const key = new THREE.DirectionalLight(0xffffff, 2.3);
  key.position.set(3, 4, 5);
  scene.add(key);
  const fill = new THREE.DirectionalLight(0x9fb6c8, 1.2);
  fill.position.set(-4, -2, 3);
  scene.add(fill);
  const rim = new THREE.DirectionalLight(0xff5a1f, 3.1);
  rim.position.set(-4, 1, -3);
  scene.add(rim);

  addStage();

  currentGroup = await buildPart(0);
  currentGroup.scale.setScalar(baseScale * PARTS[0].scale);
  scene.add(currentGroup);

  if (loader) loader.hidden = true;
  if (fallbackImage) fallbackImage.style.opacity = '0';
  renderDots();
  updateCaption(0);
  applySize();

  setupDrag();
  setupParallax();
  setupScrollControl();
  if (inner && 'ResizeObserver' in window) new ResizeObserver(applySize).observe(inner);
  window.addEventListener('resize', applySize, { passive: true });

  if ('IntersectionObserver' in window && viewer) {
    new IntersectionObserver((entries) => {
      viewerVisible = entries[0].isIntersecting;
      if (viewerVisible) startLoop(); else stopLoop();
    }, { threshold: 0.01 }).observe(viewer);
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stopLoop(); else if (viewerVisible) startLoop();
  });

  startLoop();
  document.documentElement.dataset.heroReady = 'webgl';
  window.dispatchEvent(new CustomEvent('hero-viewer:ready'));
}

if (reducedMotion || !supportsWebGL() || !canvas || !inner) {
  initFallback();
} else {
  initWebGL().catch(() => {
    disposeGroup(currentGroup);
    renderer?.dispose();
    initFallback();
  });
}
