import { useSyncExternalStore } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { FURNITURE_BY_ID, optsFor, partsFor } from '../model/furniture';
import type { Dims, Opts, Part } from '../model/types';
import { curtainGeometry, geometryFor, materialFor } from './FurnitureMesh';

/*
 * Catalogue previews: every piece is rendered once with a small offscreen renderer
 * (front-right, slightly from above, like a product shot) and cached as an image URL.
 * Rendering happens a few pieces per frame so the UI stays responsive.
 */

const M = 0.01;
const SIZE = 192;

let renderer: THREE.WebGLRenderer | null = null;
let failed = false;
let scene: THREE.Scene;
let camera: THREE.PerspectiveCamera;

function setup() {
  if (renderer || failed) return !!renderer;
  try {
    const canvas = document.createElement('canvas');
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true });
  } catch {
    failed = true;
    return false;
  }
  renderer.setSize(SIZE, SIZE, false);
  renderer.setPixelRatio(1);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.55;
  scene.add(new THREE.HemisphereLight('#fff8ee', '#8a7a68', 1.2));
  const key = new THREE.DirectionalLight('#fff4e4', 1.9);
  key.position.set(2, 4, 3);
  scene.add(key);
  const rim = new THREE.DirectionalLight('#dfe8ff', 0.6);
  rim.position.set(-3, 2, -2);
  scene.add(rim);
  camera = new THREE.PerspectiveCamera(28, 1, 0.01, 100);
  return true;
}

function meshFor(p: Part): THREE.Mesh {
  const mat = materialFor(p, false);
  if (p.shape === 'curtain') {
    const m = new THREE.Mesh(curtainGeometry(p.w, p.h), mat);
    m.position.set(p.x * M, (p.z + p.h / 2) * M, p.y * M);
    return m;
  }
  const m = new THREE.Mesh(geometryFor(p), mat);
  m.position.set(p.x * M, (p.z + p.h / 2) * M, p.y * M);
  m.scale.set(p.w * M, p.h * M, p.d * M);
  if (p.rx || p.ry || p.rz) m.rotation.set(p.rx ?? 0, -(p.rz ?? 0), p.ry ?? 0);
  return m;
}

function render(parts: Part[], dims: Dims, wall: boolean): string {
  const group = new THREE.Group();
  for (const p of parts) group.add(meshFor(p));
  scene.add(group);
  // frame the bounding box
  const box = new THREE.Box3().setFromObject(group);
  const size = box.getSize(new THREE.Vector3());
  const center = box.getCenter(new THREE.Vector3());
  const flat = dims.h < 8;
  const dir = flat ? new THREE.Vector3(0.35, 1.6, 1).normalize() : wall ? new THREE.Vector3(0.45, 0.25, 1).normalize() : new THREE.Vector3(0.75, 0.55, 1).normalize();
  const radius = Math.max(size.length() / 2, 0.05);
  const dist = radius / Math.sin(THREE.MathUtils.degToRad(camera.fov / 2)) * 0.92;
  camera.position.copy(center).addScaledVector(dir, dist);
  camera.lookAt(center);
  camera.updateProjectionMatrix();
  renderer!.render(scene, camera);
  const url = renderer!.domElement.toDataURL('image/png');
  scene.remove(group);
  return url;
}

// ── cache + scheduler ────────────────────────────────────────────────────

const cache = new Map<string, string>();
const queue: { key: string; defId: string; decor: boolean; opts?: Opts; dims?: Dims }[] = [];
const listeners = new Set<() => void>();
let scheduled = false;

function pump() {
  scheduled = false;
  if (!setup()) return;
  const start = performance.now();
  while (queue.length && performance.now() - start < 24) {
    const job = queue.shift()!;
    if (cache.has(job.key)) continue;
    const def = FURNITURE_BY_ID[job.defId];
    if (!def) continue;
    const dims = job.dims ?? def.dims;
    const d = def.round && !def.resize?.d ? { ...dims, d: dims.w } : dims;
    const opts = job.opts ?? optsFor(def);
    cache.set(job.key, render(partsFor(def, d, opts, job.decor), d, !!def.wallMounted && !def.curtain));
  }
  listeners.forEach((l) => l());
  if (queue.length) schedule();
}

function schedule() {
  if (scheduled) return;
  scheduled = true;
  requestAnimationFrame(pump);
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

/** A rendered preview of a piece (null while it is still being drawn). */
export function useThumb(defId: string, decor = true, opts?: Opts, dims?: Dims): string | null {
  const key = `${defId}|${decor ? 1 : 0}|${opts ? JSON.stringify(opts) : ''}|${dims ? `${dims.w}x${dims.d}x${dims.h}` : ''}`;
  const url = useSyncExternalStore(subscribe, () => cache.get(key) ?? null);
  if (!url && !failed && !queue.some((j) => j.key === key)) {
    queue.push({ key, defId, decor, opts, dims });
    schedule();
  }
  return url;
}
