import { useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { APARTMENT } from '../model/apartment';
import { rng } from './textures';
import type { SkyState } from './daylight';

/*
 * A stylised north view from the top floor, based on the window photos:
 * treetops/bushes right below, then an elevated metro/rail station with its platform canopies,
 * then trees and low-rise town, with a few residential towers on the hazy horizon.
 * North is -z. The apartment floor is at y = 0, the street at y = -30 m.
 */

const G = -APARTMENT.floorLevel / 100; // ground level in metres

function SkyDome({ sky }: { sky: SkyState }) {
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
        uniforms: {
          top: { value: new THREE.Color() },
          horizon: { value: new THREE.Color() },
          bottom: { value: new THREE.Color() },
          sunDir: { value: new THREE.Vector3(0, 1, 0) },
          sunColor: { value: new THREE.Color() },
          sunUp: { value: 0 },
        },
        vertexShader: `varying vec3 vPos; void main(){ vPos = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
        // gradient sky + the sun: a bright disc (≈1.4° across, a bit larger than real so it reads) with a soft glow
        fragmentShader: `uniform vec3 top; uniform vec3 horizon; uniform vec3 bottom; uniform vec3 sunDir; uniform vec3 sunColor; uniform float sunUp; varying vec3 vPos;
          void main(){
            vec3 p = normalize(vPos);
            float h = p.y;
            vec3 c = h > 0.0 ? mix(horizon, top, pow(min(h*1.6,1.0), 0.7)) : mix(horizon, bottom, min(-h*6.0,1.0));
            float d = dot(p, sunDir);
            float above = smoothstep(-0.01, 0.01, h);
            float disc = smoothstep(0.99968, 0.99978, d);
            float glow = pow(max(d, 0.0), 900.0) * 0.9 + pow(max(d, 0.0), 40.0) * 0.18;
            c += sunColor * (disc * 6.0 + glow) * sunUp * above;
            gl_FragColor = vec4(c,1.0);
          }`,
      }),
    [],
  );
  mat.uniforms.top.value.set(sky.top);
  mat.uniforms.horizon.value.set(sky.horizon);
  mat.uniforms.bottom.value.set(sky.ground);
  mat.uniforms.sunDir.value.set(...sky.sunDir);
  // white-yellow high up, orange near the horizon
  mat.uniforms.sunColor.value.set(sky.sunEl > 12 ? '#fff4dc' : sky.sunEl > 4 ? '#ffd9a0' : '#ff9a55');
  mat.uniforms.sunUp.value = Math.min(1, Math.max(0, (sky.sunEl + 1.5) / 3));
  return (
    <mesh material={mat} renderOrder={-1}>
      <sphereGeometry args={[1800, 32, 16]} />
    </mesh>
  );
}

type Inst = { pos: [number, number, number]; scale: [number, number, number]; color: string };

function Instances({ items, geometry, roughness = 0.9, emissiveNight = 0 }: { items: Inst[]; geometry: THREE.BufferGeometry; roughness?: number; emissiveNight?: number }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    const m = ref.current!;
    const o = new THREE.Object3D();
    const c = new THREE.Color();
    items.forEach((it, i) => {
      o.position.set(...it.pos);
      o.scale.set(...it.scale);
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
      m.setColorAt(i, c.set(it.color));
    });
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
  }, [items]);
  return (
    <instancedMesh ref={ref} args={[geometry, undefined, items.length]} castShadow={false} receiveShadow>
      <meshStandardMaterial roughness={roughness} emissive={emissiveNight > 0 ? '#ffcf8a' : '#000'} emissiveIntensity={emissiveNight} />
    </instancedMesh>
  );
}

const unitBox = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
const treeGeo = new THREE.IcosahedronGeometry(1, 1);

export function Outside({ sky }: { sky: SkyState }) {
  const { buildings, windowsLit, trees, concrete } = useMemo(() => {
    const r = rng(2024);
    const buildings: Inst[] = [];
    const windowsLit: Inst[] = [];
    const palette = ['#b9a58e', '#a08a76', '#c7beb1', '#8f7f72', '#d2cbc0', '#9c9a95', '#b3a08a'];
    // low-rise town to the north, east and west
    for (let i = 0; i < 520; i++) {
      const dist = 90 + Math.pow(r(), 0.8) * 1100;
      const ang = (r() - 0.5) * Math.PI * 1.25; // fan around north
      const x = Math.sin(ang) * dist + 3.5;
      const z = -Math.cos(ang) * dist;
      if (z > -75 && x > -70) continue; // keep the station area (and the street right below) free
      const tower = r() < 0.035;
      const h = tower ? 30 + r() * 18 : 7 + r() * 9;
      const w = tower ? 18 + r() * 10 : 12 + r() * 40;
      const d = tower ? 14 + r() * 6 : 9 + r() * 6;
      const rot = r() < 0.5;
      buildings.push({ pos: [x, G, z], scale: rot ? [d, h, w] : [w, h, d], color: palette[Math.floor(r() * palette.length)] });
      if (r() < 0.6) windowsLit.push({ pos: [x, G + h * (0.2 + r() * 0.6), z + (rot ? w : d) / 2 + 0.05], scale: [Math.min(w, 8) * 0.4, 1, 0.1], color: '#ffd28a' });
    }
    // a few known towers on the horizon (photo: one residential tower slightly left of the view)
    buildings.push({ pos: [-140, G, -420], scale: [22, 42, 16], color: '#a9a39b' });
    buildings.push({ pos: [260, G, -650], scale: [20, 36, 18], color: '#b8b1a6' });
    buildings.push({ pos: [-520, G, -900], scale: [26, 48, 20], color: '#9e9890' });

    const trees: Inst[] = [];
    const greens = ['#6f7d4a', '#7d8a50', '#5f6e3f', '#8a8a4e', '#a08a4a', '#77824a'];
    // dense trees/bushes right below the windows
    for (let i = 0; i < 260; i++) {
      const x = -70 + r() * 150;
      const z = -4 - r() * 34;
      const s = 2.5 + r() * 3.5;
      trees.push({ pos: [x, G + s * 0.8 + r() * 3, z], scale: [s, s * 1.1, s], color: greens[Math.floor(r() * greens.length)] });
    }
    // trees scattered through the neighbourhood
    for (let i = 0; i < 700; i++) {
      const dist = 60 + r() * 900;
      const ang = (r() - 0.5) * Math.PI * 1.3;
      const s = 3 + r() * 4;
      trees.push({ pos: [Math.sin(ang) * dist, G + s, -Math.cos(ang) * dist], scale: [s, s * 1.2, s], color: greens[Math.floor(r() * greens.length)] });
    }

    // elevated rail/metro line + station (east–west), ~45–65 m north
    const concrete: Inst[] = [
      { pos: [0, G, -52], scale: [1600, 7, 14], color: '#9d9c98' }, // viaduct
      { pos: [0, G + 7, -52], scale: [1600, 0.4, 14], color: '#55524e' }, // track bed
      { pos: [0, G, -70], scale: [1600, 4.5, 10], color: '#a3a29e' }, // second (road) viaduct
      { pos: [-10, G + 7.4, -52], scale: [160, 0.25, 4], color: '#cfcfcb' }, // platform
      { pos: [-10, G + 10.6, -52], scale: [150, 0.5, 6], color: '#e9e9e6' }, // canopy roof
    ];
    for (let x = -80; x <= 60; x += 14) concrete.push({ pos: [x, G + 7.4, -52], scale: [0.4, 3.2, 0.4], color: '#d9d9d6' });
    for (let x = -800; x <= 800; x += 30) concrete.push({ pos: [x, G, -52], scale: [3, 7, 3], color: '#8d8c88' });
    return { buildings, windowsLit, trees, concrete };
  }, []);

  return (
    <group>
      <SkyDome sky={sky} />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, G, 0]} receiveShadow>
        <planeGeometry args={[4000, 4000]} />
        <meshStandardMaterial color={sky.night ? '#1d211c' : '#7b8466'} roughness={1} />
      </mesh>
      {/* streets */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, G + 0.03, -30]}>
        <planeGeometry args={[4000, 9]} />
        <meshStandardMaterial color="#5e5f60" roughness={1} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-40, G + 0.03, -400]}>
        <planeGeometry args={[10, 800]} />
        <meshStandardMaterial color="#5e5f60" roughness={1} />
      </mesh>
      <Instances items={buildings} geometry={unitBox} />
      {sky.night && <Instances items={windowsLit} geometry={unitBox} emissiveNight={1.5} />}
      <Instances items={concrete} geometry={unitBox} roughness={0.8} />
      <Instances items={trees} geometry={treeGeo} roughness={1} />
    </group>
  );
}
