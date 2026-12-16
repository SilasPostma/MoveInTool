import { useFrame } from '@react-three/fiber';
import { useMemo, useRef, type ReactNode } from 'react';
import * as THREE from 'three';
import { APARTMENT } from '../model/apartment';
import type { DoorSpec, FixedBlock, Rect, WindowSpec } from '../model/types';
import { defaultDoorOpen, useStore } from '../store';
import { facadeTex, floorTiles, woodFloor } from './textures';

const M = 0.01;
const CUT = 110; // wall height in the cut-away (dollhouse) view, cm

const wallMat = new THREE.MeshStandardMaterial({ color: '#f1efe9', roughness: 0.9 });
const capMat = new THREE.MeshStandardMaterial({ color: '#3b3c40', roughness: 0.9 });
const whiteMat = new THREE.MeshStandardMaterial({ color: '#f6f6f3', roughness: 0.45 });
const frameMat = new THREE.MeshStandardMaterial({ color: '#f3f2ee', roughness: 0.4 });
const glassMat = new THREE.MeshStandardMaterial({ color: '#cfe0ea', roughness: 0.02, metalness: 0.1, transparent: true, opacity: 0.16, depthWrite: false });
const blackTop = new THREE.MeshStandardMaterial({ color: '#141416', roughness: 0.35 });
const steel = new THREE.MeshStandardMaterial({ color: '#b9bcbf', roughness: 0.25, metalness: 0.8 });
const darkGlass = new THREE.MeshStandardMaterial({ color: '#0d0d0f', roughness: 0.1, metalness: 0.2 });
const sillMat = new THREE.MeshStandardMaterial({ color: '#b98a5e', roughness: 0.6 });
const showerGlass = new THREE.MeshStandardMaterial({ color: '#d8ecf2', roughness: 0.05, transparent: true, opacity: 0.25, depthWrite: false });
const doorMat = new THREE.MeshStandardMaterial({ color: '#f4f4f1', roughness: 0.5 });
const frontDoorMat = new THREE.MeshStandardMaterial({ color: '#4a4d52', roughness: 0.5 });
const ledMat = new THREE.MeshStandardMaterial({ color: '#fff3dc', emissive: '#ffe2b0', emissiveIntensity: 1.2 });

/** Box from plan rect (cm) and z range (cm). */
function Block({ r, z1, z2, mat, cast = true }: { r: Rect; z1: number; z2: number; mat: THREE.Material; cast?: boolean }) {
  const w = r.x2 - r.x1;
  const d = r.y2 - r.y1;
  const h = z2 - z1;
  if (w <= 0 || d <= 0 || h <= 0) return null;
  return (
    <mesh position={[(r.x1 + w / 2) * M, (z1 + h / 2) * M, (r.y1 + d / 2) * M]} castShadow={cast} receiveShadow material={mat}>
      <boxGeometry args={[w * M, h * M, d * M]} />
    </mesh>
  );
}

function Floor() {
  const wood = useMemo(() => {
    const t = woodFloor().clone();
    t.needsUpdate = true;
    t.repeat.set(7.15 / 2.4, 7.4 / 1.2);
    return t;
  }, []);
  const tiles = useMemo(() => {
    const t = floorTiles().clone();
    t.needsUpdate = true;
    t.repeat.set(1, 1);
    return t;
  }, []);
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[3.425, 0, 3.55]} receiveShadow>
        <planeGeometry args={[6.85, 7.1]} />
        <meshStandardMaterial map={wood} roughness={0.55} />
      </mesh>
      {APARTMENT.rooms
        .filter((r) => r.floor === 'tile')
        .flatMap((r) => r.rects)
        .map((r, i) => {
          const t = tiles.clone();
          t.needsUpdate = true;
          t.repeat.set(((r.x2 - r.x1) * M) / 0.6, ((r.y2 - r.y1) * M) / 0.6);
          return (
            <mesh key={i} rotation={[-Math.PI / 2, 0, 0]} position={[((r.x1 + r.x2) / 2) * M, 0.002, ((r.y1 + r.y2) / 2) * M]} receiveShadow>
              <planeGeometry args={[(r.x2 - r.x1) * M, (r.y2 - r.y1) * M]} />
              <meshStandardMaterial map={t} roughness={0.3} />
            </mesh>
          );
        })}
    </group>
  );
}

/**
 * One facade window, built in a local frame: u runs along the wall, v from the outside (-30) to the inside face (0).
 * North windows: u = x, v = y. West windows: the group is turned 90°, u = -y, v = x.
 */
function WindowMesh({ win, H, cut }: { win: WindowSpec; H: number; cut: boolean }) {
  const west = win.wall === 'w';
  const u1 = west ? -win.y2 : win.x1;
  const u2 = west ? -win.y1 : win.x2;
  const top = Math.min(win.top, H);
  const fy1 = -12; // frame sits in the outer part of the reveal
  const fy2 = -6;
  const mid = (u1 + u2) / 2;
  const ft = 6; // frame profile
  return (
    <group rotation={west ? [0, Math.PI / 2, 0] : undefined}>
      {/* reveal sill + lintel */}
      <Block r={{ x1: u1, y1: fy2, x2: u2, y2: 0 }} z1={0} z2={win.sill} mat={sillMat} />
      <Block r={{ x1: u1, y1: -30, x2: u2, y2: fy1 }} z1={0} z2={win.sill} mat={wallMat} />
      {!cut && <Block r={{ x1: u1, y1: -30, x2: u2, y2: 0 }} z1={win.top} z2={APARTMENT.ceiling} mat={wallMat} />}
      {cut && <Block r={{ x1: u1, y1: -30, x2: u2, y2: 0 }} z1={top} z2={top + 0.6} mat={capMat} cast={false} />}
      {/* frame */}
      <Block r={{ x1: u1, y1: fy1, x2: u1 + ft, y2: fy2 }} z1={win.sill} z2={top} mat={frameMat} />
      <Block r={{ x1: u2 - ft, y1: fy1, x2: u2, y2: fy2 }} z1={win.sill} z2={top} mat={frameMat} />
      {!win.single && <Block r={{ x1: mid - ft / 2, y1: fy1, x2: mid + ft / 2, y2: fy2 }} z1={win.sill} z2={top} mat={frameMat} />}
      <Block r={{ x1: u1, y1: fy1, x2: u2, y2: fy2 }} z1={win.sill} z2={win.sill + ft} mat={frameMat} />
      {win.transom < top && <Block r={{ x1: u1, y1: fy1, x2: u2, y2: fy2 }} z1={win.transom} z2={win.transom + ft} mat={frameMat} />}
      {!cut && <Block r={{ x1: u1, y1: fy1, x2: u2, y2: fy2 }} z1={win.top - ft} z2={win.top} mat={frameMat} />}
      {/* outside safety bar in front of the opening sash */}
      {top > 100 && (
        <Block r={win.single ? { x1: u1, y1: -22, x2: u2, y2: -20 } : { x1: win.sash === 'left' ? u1 : mid, y1: -22, x2: win.sash === 'left' ? mid : u2, y2: -20 }} z1={win.transom + 18} z2={win.transom + 22} mat={blackTop} />
      )}
      {/* glass */}
      <mesh position={[mid * M, ((win.sill + top) / 2) * M, -9 * M]} material={glassMat}>
        <boxGeometry args={[(u2 - u1) * M, (top - win.sill) * M, 0.006]} />
      </mesh>
      {win.blinds && <Blinds win={win} u1={u1} u2={u2} top={top} />}
    </group>
  );
}

const slatMat = new THREE.MeshStandardMaterial({ color: '#f2f1ec', roughness: 0.5, side: THREE.DoubleSide });
const slatGeo = new THREE.BoxGeometry(1, 1, 1);

/** Venetian blinds (Luxaflex) hanging in the window reveal. Click them (or E while walking) to raise or lower them. */
function Blinds({ win, u1, u2, top }: { win: WindowSpec; u1: number; u2: number; top: number }) {
  const key = `blinds-${win.id}`;
  const raised = useStore((st) => st.doors[key] ?? defaultDoorOpen(key));
  const headTop = Math.min(win.top, APARTMENT.ceiling) - 1;
  if (top < headTop - 10) return null; // cut-away view: the head rail is gone with the wall
  const pitch = 2.4;
  const bottom = raised ? headTop - 22 : win.sill + 3;
  const n = Math.max(1, Math.floor((headTop - 6 - bottom) / (raised ? 0.35 : pitch)));
  const step = (headTop - 6 - bottom) / n;
  const w = u2 - u1 - 3;
  const mid = (u1 + u2) / 2;
  const toggle = () => useStore.getState().toggleDoor(key);
  return (
    <group
      userData={{ toggle, label: raised ? 'lower the blinds' : 'raise the blinds' }}
      onClick={(e) => {
        e.stopPropagation();
        toggle();
      }}
    >
      <Block r={{ x1: u1 + 1, y1: -5, x2: u2 - 1, y2: -1 }} z1={headTop - 5} z2={headTop} mat={whiteMat} cast={false} />
      {Array.from({ length: n + 1 }, (_, i) => (
        <mesh
          key={i}
          geometry={slatGeo}
          material={slatMat}
          position={[mid * M, (bottom + i * step) * M, -3 * M]}
          rotation={[raised ? 0 : 0.55, 0, 0]}
          scale={[w * M, 0.002, 2.5 * M]}
          castShadow
          receiveShadow
        />
      ))}
      {/* ladder cords */}
      {[u1 + w * 0.2, u2 - w * 0.2].map((u) => (
        <Block key={u} r={{ x1: u - 0.2, y1: -3.2, x2: u + 0.2, y2: -2.8 }} z1={bottom} z2={headTop - 5} mat={slatMat} cast={false} />
      ))}
    </group>
  );
}

function Walls({ cut }: { cut: boolean }) {
  const H = cut ? CUT : APARTMENT.ceiling;
  return (
    <group>
      {APARTMENT.walls.map((w) => (
        <group key={w.id}>
          <Block r={w} z1={0} z2={H} mat={wallMat} />
          {cut && <Block r={w} z1={H} z2={H + 0.6} mat={capMat} cast={false} />}
        </group>
      ))}
      {APARTMENT.windows.map((win) => (
        <WindowMesh key={win.id} win={win} H={H} cut={cut} />
      ))}
    </group>
  );
}

/** A door leaf on its hinge. Click it (or look at it and press E while walking) to open or close it. */
function DoorLeaf({ d }: { d: DoorSpec }) {
  const open = useStore((st) => st.doors[d.id] ?? defaultDoorOpen(d.id));
  const ref = useRef<THREE.Group>(null);
  const w = d.a2 - d.a1;
  const s = d.hinge === 'a1' ? 1 : -1;
  const hx = d.hinge === 'a1' ? d.a1 + 2.5 : d.a2 - 2.5;
  const L = w - 5;
  const target = open ? (-d.dir * s * Math.PI) / 2 : 0;
  useFrame((_, dt) => {
    const g = ref.current;
    if (!g) return;
    const diff = target - g.rotation.y;
    g.rotation.y = Math.abs(diff) < 0.002 ? target : g.rotation.y + diff * Math.min(1, dt * 7);
  });
  const toggle = () => useStore.getState().toggleDoor(d.id);
  return (
    <group
      ref={ref}
      position={[hx * M, 0, (d.at - d.dir * 2) * M]}
      rotation={[0, target, 0]}
      userData={{ toggle, label: `${open ? 'close' : 'open'} the ${d.label.toLowerCase()}` }}
      onClick={(e) => {
        e.stopPropagation();
        toggle();
      }}
    >
      <mesh position={[(s * L * M) / 2, 1.06, 0]} material={d.id === 'door-front' ? frontDoorMat : doorMat} castShadow receiveShadow>
        <boxGeometry args={[L * M, 2.1, 0.04]} />
      </mesh>
      {[-1, 1].map((side) => (
        <mesh key={side} position={[s * (L - 7) * M, 1.02, side * 0.032]} material={steel}>
          <boxGeometry args={[0.12, 0.02, 0.02]} />
        </mesh>
      ))}
    </group>
  );
}

function Doors({ cut }: { cut: boolean }) {
  return (
    <group>
      {APARTMENT.doors.map((d) => {
        const lintel: Rect = { x1: d.a1, y1: d.dir < 0 ? d.at : d.at - d.thickness, x2: d.a2, y2: d.dir < 0 ? d.at + d.thickness : d.at };
        return (
          <group key={d.id}>
            <DoorLeaf d={d} />
            {!cut && <Block r={lintel} z1={215} z2={APARTMENT.ceiling} mat={wallMat} />}
          </group>
        );
      })}
    </group>
  );
}

const COAT_COLORS = ['#2f3640', '#7a5a3c', '#1f2124', '#8a8f7a', '#4a5a72', '#b7a58a'];
const coatMats = COAT_COLORS.map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.95 }));
const shoeMat = new THREE.MeshStandardMaterial({ color: '#2a2522', roughness: 0.7 });
const sneakerMat = new THREE.MeshStandardMaterial({ color: '#e9e7e2', roughness: 0.7 });
const frostMat = new THREE.MeshStandardMaterial({ color: '#f4f4f1', roughness: 0.6, emissive: '#ffffff', emissiveIntensity: 0.08 });

/** The built-in coat rail with a shoe rack below (right of the front door). The rail runs north–south. */
function CoatRack({ f }: { f: FixedBlock }) {
  const cx = (f.x1 + f.x2) / 2;
  const coats: ReactNode[] = [];
  let y = f.y1 + 6;
  let i = 0;
  while (y < f.y2 - 8) {
    const t = 7 + ((i * 5) % 4); // coat thickness along the rail
    const long = i % 3 === 0;
    coats.push(
      <group key={i}>
        <Block r={{ x1: cx - 22, y1: y, x2: cx + 22, y2: y + t }} z1={long ? 70 : 100} z2={168} mat={coatMats[i % coatMats.length]} />
        <Block r={{ x1: cx - 16, y1: y + t / 2 - 2, x2: cx + 16, y2: y + t / 2 + 2 }} z1={168} z2={174} mat={coatMats[i % coatMats.length]} cast={false} />
      </group>,
    );
    y += t + 3;
    i++;
  }
  const shoes: ReactNode[] = [];
  for (let k = 0; k < 7; k++) {
    const sy = f.y1 + 8 + k * 15;
    for (const [lvl, z] of [[0, 4], [1, 24]] as const) {
      if ((k + lvl) % 4 === 3) continue;
      const m = (k + lvl) % 3 === 0 ? sneakerMat : shoeMat;
      shoes.push(<Block key={`${k}-${lvl}`} r={{ x1: cx - 13, y1: sy, x2: cx + 13, y2: sy + 10 }} z1={z} z2={z + 9} mat={m} />);
    }
  }
  return (
    <group>
      {/* rail + hat shelf, fixed to the north and south walls */}
      <Block r={{ x1: cx - 1, y1: f.y1 - 3, x2: cx + 1, y2: f.y2 + 2 }} z1={175} z2={177} mat={steel} cast={false} />
      <Block r={{ x1: f.x1, y1: f.y1 - 3, x2: f.x2, y2: f.y2 + 2 }} z1={190} z2={192} mat={whiteMat} />
      {/* two-level shoe rack */}
      {[3, 23].map((z) => (
        <Block key={z} r={{ x1: cx - 16, y1: f.y1, x2: cx + 16, y2: f.y2 }} z1={z} z2={z + 1} mat={sillMat} cast={false} />
      ))}
      {[f.y1 + 1, f.y2 - 2].map((yy) => [cx - 16, cx + 14].map((xx) => <Block key={`${yy}-${xx}`} r={{ x1: xx, y1: yy, x2: xx + 2, y2: yy + 1 }} z1={0} z2={24} mat={steel} cast={false} />))}
      {coats}
      {shoes}
    </group>
  );
}

/** A narrow vent door: white frame with opaque white glass (for fresh air, not light). */
function VentDoor({ f }: { f: FixedBlock }) {
  return (
    <group>
      <Block r={{ x1: f.x1, y1: f.y1, x2: f.x2 + 1, y2: f.y2 }} z1={f.z1} z2={f.z2} mat={frameMat} />
      <Block r={{ x1: f.x2, y1: f.y1 + 5, x2: f.x2 + 0.6, y2: f.y2 - 5 }} z1={f.z1 + 5} z2={f.z2 - 5} mat={frostMat} cast={false} />
      <Block r={{ x1: f.x2 + 0.6, y1: f.y2 - 9, x2: f.x2 + 3, y2: f.y2 - 7 }} z1={(f.z1 + f.z2) / 2 - 8} z2={(f.z1 + f.z2) / 2 + 8} mat={steel} cast={false} />
    </group>
  );
}

function Fixed({ f, cut }: { f: FixedBlock; cut: boolean }) {
  if (f.kind === 'coats') return <CoatRack f={f} />;
  if (f.kind === 'vent') return <VentDoor f={f} />;
  const z2 = f.kind === 'shaft' || f.kind === 'storage' ? (cut ? CUT : f.z2) : f.z2;
  if (f.id === 'k-counter') {
    // carcass, plinth, black worktop, sink, hob + oven
    return (
      <group>
        <Block r={{ ...f, x2: f.x2 - 2 }} z1={10} z2={87} mat={whiteMat} />
        <Block r={{ ...f, x2: f.x2 - 6 }} z1={0} z2={10} mat={blackTop} />
        <Block r={f} z1={87} z2={91} mat={blackTop} />
        <Block r={{ x1: 8, y1: 495, x2: 52, y2: 535 }} z1={91} z2={91.4} mat={steel} />
        <Block r={{ x1: 6, y1: 602, x2: 56, y2: 658 }} z1={91} z2={91.3} mat={darkGlass} />
        <Block r={{ x1: 60, y1: 604, x2: 61, y2: 656 }} z1={14} z2={74} mat={steel} />
        {[470, 545, 680].map((y) => (
          <Block key={y} r={{ x1: 60, y1: y, x2: 62, y2: y + 1 }} z1={12} z2={86} mat={blackTop} cast={false} />
        ))}
      </group>
    );
  }
  if (f.id === 'k-wall') {
    return (
      <group>
        <Block r={f} z1={f.z1} z2={f.z2} mat={whiteMat} />
        <Block r={{ x1: 30, y1: f.y1 + 2, x2: 33, y2: f.y2 - 2 }} z1={f.z1 - 0.6} z2={f.z1} mat={ledMat} cast={false} />
      </group>
    );
  }
  if (f.kind === 'glass') {
    return (
      <group>
        <Block r={f} z1={0} z2={4} mat={whiteMat} />
        <Block r={{ x1: f.x1, y1: f.y1, x2: f.x1 + 1, y2: f.y2 }} z1={4} z2={f.z2} mat={showerGlass} cast={false} />
        <Block r={{ x1: f.x1, y1: f.y2 - 1, x2: f.x2, y2: f.y2 }} z1={4} z2={f.z2} mat={showerGlass} cast={false} />
      </group>
    );
  }
  const mat = f.kind === 'shaft' || f.kind === 'storage' ? wallMat : whiteMat;
  return <Block r={f} z1={f.z1} z2={z2} mat={mat} />;
}

function Ceiling() {
  const C = APARTMENT.ceiling;
  return (
    <group>
      <mesh rotation={[Math.PI / 2, 0, 0]} position={[3.425, C * M, 3.55]} receiveShadow>
        <planeGeometry args={[7.45, 7.6]} />
        <meshStandardMaterial color="#fbfbf9" roughness={0.95} />
      </mesh>
      {/* curtain rails along the window walls */}
      <Block r={{ x1: 0, y1: 2, x2: 362, y2: 6 }} z1={C - 3} z2={C} mat={frameMat} cast={false} />
      <Block r={{ x1: 458, y1: 2, x2: 685, y2: 6 }} z1={C - 3} z2={C} mat={frameMat} cast={false} />
    </group>
  );
}

/**
 * The rest of the building around the apartment, so the floor sits at its real height.
 * It is a top-floor corner unit: nothing above, nothing to the west.
 */
function Building({ cut }: { cut: boolean }) {
  const below = APARTMENT.floorLevel * M;
  const facade = useMemo(() => {
    const t = facadeTex().clone();
    t.needsUpdate = true;
    t.repeat.set(34 / 3.6, below / 3);
    return t;
  }, [below]);
  const facadeSide = useMemo(() => {
    const t = facadeTex().clone();
    t.needsUpdate = true;
    t.repeat.set(14.6 / 3.6, below / 3);
    return t;
  }, [below]);
  const facadeMat = useMemo(() => new THREE.MeshStandardMaterial({ map: facade, roughness: 0.9 }), [facade]);
  const sideMat = useMemo(() => new THREE.MeshStandardMaterial({ map: facadeSide, roughness: 0.9 }), [facadeSide]);
  const plain = useMemo(() => new THREE.MeshStandardMaterial({ color: '#c9c1b4', roughness: 0.9 }), []);
  const mats = [plain, sideMat, plain, plain, plain, facadeMat]; // +x, -x (west), +y, -y, +z, -z (north)
  const H = (cut ? CUT : APARTMENT.ceiling) * M; // neighbours on this floor are cut like the walls
  const x1 = -0.3; // the west facade
  const x2 = 33.5;
  return (
    <group>
      {/* floors below */}
      <mesh position={[(x1 + x2) / 2, -below / 2 - 0.3, 7]} material={mats} receiveShadow castShadow>
        <boxGeometry args={[x2 - x1, below - 0.6, 14.6]} />
      </mesh>
      {/* floor slab under the apartment */}
      <mesh position={[(x1 + x2) / 2, -0.165, 7]} material={plain} receiveShadow>
        <boxGeometry args={[x2 - x1, 0.3, 14.6]} />
      </mesh>
      {/* neighbour to the east on this floor */}
      <mesh position={[(7.15 + x2) / 2, H / 2, 7]} material={mats} castShadow>
        <boxGeometry args={[x2 - 7.15, H, 14.6]} />
      </mesh>
      {/* corridor side behind the apartment */}
      <mesh position={[3.425, H / 2, 7.25 + 3.55]} material={plain}>
        <boxGeometry args={[7.45, H, 7.1]} />
      </mesh>
    </group>
  );
}

export function ApartmentMesh({ cut, building = true }: { cut: boolean; building?: boolean }) {
  return (
    <group>
      <Floor />
      <Walls cut={cut} />
      <Doors cut={cut} />
      {APARTMENT.fixed.map((f) => (
        <Fixed key={f.id} f={f} cut={cut} />
      ))}
      {!cut && <Ceiling />}
      {building && <Building cut={cut} />}
    </group>
  );
}

export { CUT };
