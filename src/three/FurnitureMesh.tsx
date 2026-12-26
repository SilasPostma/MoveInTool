import { useMemo } from 'react';
import * as THREE from 'three';
import { hasDecor, partsFor } from '../model/furniture';
import type { Placed } from '../model/geometry';
import type { Part } from '../model/types';
import { useStore } from '../store';
import { persianRugTex, ribbedTex, rugTex, woodGrain } from './textures';

const M = 0.01; // cm → m

const matCache = new Map<string, THREE.Material>();

export function materialFor(p: Part, night: boolean): THREE.Material {
  const glows = p.mat === 'lamp' || p.mat === 'shade';
  const key = `${p.mat}|${p.color}|${glows ? night : ''}|${p.mat === 'ribbed' ? Math.round(p.w) : ''}`;
  const hit = matCache.get(key);
  if (hit) return hit;
  let m: THREE.Material;
  const color = new THREE.Color(p.color);
  switch (p.mat) {
    case 'fabric':
      m = new THREE.MeshStandardMaterial({ color, roughness: 0.95, metalness: 0 });
      break;
    case 'wood':
      // neutral grain texture, tinted by the part colour
      m = new THREE.MeshStandardMaterial({ color: color.clone().multiplyScalar(1.15), map: woodGrain('neutral', [235, 228, 220]), roughness: 0.6 });
      break;
    case 'metal':
      m = new THREE.MeshStandardMaterial({ color, roughness: 0.35, metalness: 0.6 });
      break;
    case 'brass':
      m = new THREE.MeshStandardMaterial({ color, roughness: 0.3, metalness: 0.85 });
      break;
    case 'ceramic':
      m = new THREE.MeshStandardMaterial({ color, roughness: 0.4, metalness: 0 });
      break;
    case 'leaf':
      m = new THREE.MeshStandardMaterial({ color, roughness: 0.7, metalness: 0, side: THREE.DoubleSide });
      break;
    case 'glass':
      m = new THREE.MeshStandardMaterial({ color, roughness: 0.05, transparent: true, opacity: 0.25 });
      break;
    case 'glassblock':
      m = new THREE.MeshStandardMaterial({ color, roughness: 0.15, metalness: 0.1, transparent: true, opacity: 0.55 });
      break;
    case 'mirror':
      m = new THREE.MeshStandardMaterial({ color, roughness: 0.04, metalness: 1, envMapIntensity: 1.4 });
      break;
    case 'ribbed': {
      const tex = ribbedTex().clone();
      tex.needsUpdate = true;
      tex.repeat.set(p.w / 16, 1);
      m = new THREE.MeshStandardMaterial({ color: '#ffffff', map: tex, roughness: 0.55 });
      break;
    }
    case 'rug':
      m = new THREE.MeshStandardMaterial({ color: '#ffffff', map: rugTex(), roughness: 1 });
      break;
    case 'persian':
      m = new THREE.MeshStandardMaterial({ color: '#ffffff', map: persianRugTex(), roughness: 1 });
      break;
    case 'screen':
      m = new THREE.MeshStandardMaterial({ color, roughness: 0.15, metalness: 0.3 });
      break;
    case 'lamp':
      m = new THREE.MeshStandardMaterial({ color, roughness: 0.6, emissive: new THREE.Color('#ffd7a0'), emissiveIntensity: night ? 1.4 : 0 });
      break;
    case 'shade':
      m = new THREE.MeshStandardMaterial({ color, roughness: 0.9, side: THREE.DoubleSide, emissive: new THREE.Color('#ffc887'), emissiveIntensity: night ? 0.9 : 0 });
      break;
    case 'curtain':
      m = new THREE.MeshStandardMaterial({ color, roughness: 1, side: THREE.DoubleSide });
      break;
    case 'sheer':
      m = new THREE.MeshStandardMaterial({ color, roughness: 1, side: THREE.DoubleSide, transparent: true, opacity: 0.55, depthWrite: false });
      break;
    default:
      m = new THREE.MeshStandardMaterial({ color, roughness: 0.55 });
  }
  matCache.set(key, m);
  return m;
}

const boxGeo = new THREE.BoxGeometry(1, 1, 1);
const sphereGeo = new THREE.SphereGeometry(0.5, 18, 12);
const discGeo = new THREE.CylinderGeometry(0.5, 0.5, 1, 32).rotateX(Math.PI / 2);
const cylCache = new Map<number, THREE.CylinderGeometry>();
export const geometryFor = (p: Part) => (p.shape === 'cyl' ? cylGeo(p.r2) : p.shape === 'sphere' ? sphereGeo : p.shape === 'disc' ? discGeo : boxGeo);

function cylGeo(r2 = 1) {
  const k = Math.round(r2 * 100) / 100;
  let g = cylCache.get(k);
  if (!g) {
    g = new THREE.CylinderGeometry(0.5 * k, 0.5, 1, 24);
    cylCache.set(k, g);
  }
  return g;
}

export function curtainGeometry(w: number, h: number) {
  // A pleated panel: sine folds whose depth grows as the curtain is bunched up.
  const folds = Math.max(3, Math.round(w / 11));
  const seg = folds * 8;
  const g = new THREE.PlaneGeometry(w * M, h * M, seg, 1);
  const pos = g.attributes.position;
  const amp = (w < 40 ? 4.5 : 2.6) * M;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    pos.setZ(i, Math.sin(((x / (w * M)) * folds + 0.25) * Math.PI * 2) * amp);
  }
  g.computeVertexNormals();
  return g;
}

/**
 * Parts of one piece often share a face (a pot rim and its soil, a box on a box). Coplanar faces flicker (z-fighting),
 * so every part gets a tiny size offset of its own (≤ 0.3 mm per index step, never more than 10% of a dimension).
 */
function jitter(v: number, i: number) {
  const step = (((i * 7) % 23) - 11) * 0.03; // -0.33 … +0.33 cm
  return v + Math.max(-v * 0.1, Math.min(v * 0.1, step));
}

export function PartMesh({ p, night, shadows = true, index = 0 }: { p: Part; night: boolean; shadows?: boolean; index?: number }) {
  const mat = materialFor(p, night);
  const curtainGeo = useMemo(() => (p.shape === 'curtain' ? curtainGeometry(p.w, p.h) : null), [p.shape, p.w, p.h]);
  const pos: [number, number, number] = [p.x * M, (p.z + p.h / 2) * M, p.y * M];
  if (p.shape === 'curtain' && curtainGeo) {
    return <mesh geometry={curtainGeo} material={mat} position={pos} castShadow={shadows} receiveShadow />;
  }
  if (p.mat === 'rug' || p.mat === 'persian') {
    // map the rug texture once across the full rug
    return (
      <mesh position={pos} scale={[p.w * M, p.h * M, p.d * M]} receiveShadow>
        <boxGeometry args={[1, 1, 1]} />
        <primitive object={mat} attach="material" />
      </mesh>
    );
  }
  const geo = geometryFor(p);
  // local frame → three: x → x, depth (y) → z, up (z) → y. rz turns around the vertical axis (clockwise in plan).
  const rotated = p.rx || p.ry || p.rz;
  const small = p.w < 4 && p.d < 4 && p.h < 4;
  return (
    <mesh
      geometry={geo}
      material={mat}
      position={pos}
      rotation={rotated ? [p.rx ?? 0, -(p.rz ?? 0), p.ry ?? 0] : undefined}
      scale={[jitter(p.w, index) * M, jitter(p.h, index + 5) * M, jitter(p.d, index + 11) * M]}
      castShadow={shadows && !small && p.mat !== 'glass' && p.mat !== 'sheer'}
      receiveShadow={shadows}
    />
  );
}

export function FurnitureMesh({ placed, selected, night, onSelect }: { placed: Placed; selected: boolean; night: boolean; onSelect?: (id: string, additive: boolean) => void }) {
  const { def, fp, dims, item, opts, uid } = placed;
  const toggleCurtain = def.curtain ? () => useStore.getState().patchItems({ [uid]: { open: !useStore.getState().items()[uid]?.open } }, true) : undefined;
  const showDecor = useStore((s) => s.showDecor);
  const decor = showDecor && hasDecor(def, item);
  const optKey = JSON.stringify(opts);
  const parts = useMemo(() => partsFor(def, { w: fp.w, d: dims.d, h: dims.h }, opts, decor), [def, fp.w, dims.d, dims.h, optKey, decor]); // eslint-disable-line react-hooks/exhaustive-deps
  const edges = useMemo(() => {
    const ex = placed.extras;
    // selection box covers extra footprint too (e.g. the footstool)
    let x1 = -fp.w / 2, x2 = fp.w / 2, y1 = -dims.d / 2, y2 = dims.d / 2;
    for (const r of ex) {
      x1 = Math.min(x1, r.x1);
      x2 = Math.max(x2, r.x2);
      y1 = Math.min(y1, r.y1);
      y2 = Math.max(y2, r.y2);
    }
    const g = new THREE.EdgesGeometry(new THREE.BoxGeometry((x2 - x1) * M + 0.02, dims.h * M + 0.02, (y2 - y1) * M + 0.02));
    g.translate(((x1 + x2) / 2) * M, (dims.h * M) / 2, ((y1 + y2) / 2) * M);
    return g;
  }, [fp.w, dims.h, dims.d, placed.extras]);
  return (
    <group
      position={[fp.cx * M, item.elev * M, fp.cy * M]}
      rotation={[0, (-fp.rot * Math.PI) / 180, 0]}
      userData={toggleCurtain ? { toggle: toggleCurtain, label: `${item.open ? 'close' : 'open'} the curtain` } : {}}
      onClick={(e) => {
        e.stopPropagation();
        if (onSelect) onSelect(uid, e.shiftKey);
        else toggleCurtain?.(); // walking: click a curtain to open/close it
      }}
      onDoubleClick={
        toggleCurtain && onSelect
          ? (e) => {
              e.stopPropagation();
              toggleCurtain();
            }
          : undefined
      }
    >
      {parts.map((p, i) => (
        <PartMesh key={i} p={p} night={night} index={i} />
      ))}
      {selected && (
        <lineSegments geometry={edges}>
          <lineBasicMaterial color="#2f7cf6" />
        </lineSegments>
      )}
      {/* every lamp glows at night; a floor lamp at 6 is a little softer than before (8), table lamps 4 */}
      {def.light && night && (def.id !== 'bedside' || decor) && <pointLight position={[0, def.light.z * M, 0]} color={def.light.color} intensity={def.light.intensity * 5} distance={6} decay={2} />}
    </group>
  );
}
