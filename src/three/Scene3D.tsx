import { OrbitControls, PointerLockControls } from '@react-three/drei';
import type { PointerLockControls as PointerLockControlsImpl } from 'three-stdlib';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { RectAreaLightUniformsLib } from 'three/examples/jsm/lights/RectAreaLightUniformsLib.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { APARTMENT } from '../model/apartment';
import { placedItems, type Placed } from '../model/geometry';
import type { Rect } from '../model/types';
import { defaultDoorOpen, useItems, useStore } from '../store';
import { DRAG_MIME, commitDrop, draggedPiece, dropSpot, type DropSpot, type PieceDrag } from '../plan/drop';
import { ApartmentMesh } from './ApartmentMesh';
import { skyAt, type SkyState } from './daylight';
import { FurnitureMesh } from './FurnitureMesh';
import { Outside } from './Outside';

RectAreaLightUniformsLib.init();

const M = 0.01;

/** Locks the pointer for walking; set while the walker is mounted. */
const walkLock: { current: (() => void) | null } = { current: null };

function Environment() {
  const { gl, scene } = useThree();
  useEffect(() => {
    const pmrem = new THREE.PMREMGenerator(gl);
    const env = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = env;
    scene.environmentIntensity = 0.25;
    return () => {
      scene.environment = null;
      env.dispose();
      pmrem.dispose();
    };
  }, [gl, scene]);
  return null;
}

const sunTarget = new THREE.Object3D();
sunTarget.position.set(3.4, 0, 3.6);

function Lights({ sky }: { sky: SkyState }) {
  const { scene, gl } = useThree();
  useEffect(() => {
    scene.fog = new THREE.Fog(sky.fog, 150, 1300);
    gl.toneMappingExposure = sky.exposure;
  }, [scene, gl, sky.fog, sky.exposure]);
  return (
    <>
      {/* near-neutral sky light: a strongly blue tint turns the wood floor grey */}
      <primitive object={sunTarget} />
      <hemisphereLight args={[sky.night ? '#8090b0' : '#eef2f5', sky.night ? '#2a2620' : '#bfae96', sky.hemi]} />
      <ambientLight intensity={0.05 + sky.day * 0.15} />
      {/* The sun at its April position: behind the building at midday, in through the west and north windows late in the day. */}
      <directionalLight
        position={[3.4 + sky.sunDir[0] * 30, Math.max(0.5, sky.sunDir[1] * 30), 3.6 + sky.sunDir[2] * 30]}
        target={sunTarget}
        intensity={sky.sun}
        color={sky.dusk > 0.3 ? '#ffc690' : '#fff6ea'}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-12}
        shadow-camera-right={12}
        shadow-camera-top={12}
        shadow-camera-bottom={-12}
        shadow-camera-near={1}
        shadow-camera-far={80}
        shadow-bias={-0.0004}
        shadow-normalBias={0.02}
      />
      {/* Soft daylight coming in through each window */}
      {APARTMENT.windows.map((w) =>
        w.wall === 'n' ? (
          <rectAreaLight
            key={w.id}
            args={['#eef3f7', sky.windowLight, (w.x2 - w.x1) * M, (w.top - w.sill) * M]}
            position={[((w.x1 + w.x2) / 2) * M, ((w.top + w.sill) / 2) * M, -0.05]}
            rotation={[0, Math.PI, 0]}
          />
        ) : (
          <rectAreaLight
            key={w.id}
            args={['#eef3f7', sky.windowLight, (w.y2 - w.y1) * M, (w.top - w.sill) * M]}
            position={[-0.05, ((w.top + w.sill) / 2) * M, ((w.y1 + w.y2) / 2) * M]}
            rotation={[0, -Math.PI / 2, 0]}
          />
        ),
      )}
    </>
  );
}

// ── Walk mode ─────────────────────────────────────────────────────────────

function blockersFor(placed: Placed[], doors: Record<string, boolean>): Rect[] {
  const out: Rect[] = [...APARTMENT.walls];
  for (const d of APARTMENT.doors) {
    if (doors[d.id] ?? defaultDoorOpen(d.id)) continue;
    out.push({ x1: d.a1, x2: d.a2, y1: Math.min(d.at, d.at - d.dir * d.thickness), y2: Math.max(d.at, d.at - d.dir * d.thickness) });
  }
  for (const f of APARTMENT.fixed) if (f.solid && f.z1 < 120) out.push(f);
  for (const p of placed) {
    if (p.def.rug || p.def.curtain || p.z1 > 120 || p.z2 < 30) continue;
    for (const poly of p.polys) {
      const xs = poly.map((q) => q[0]);
      const ys = poly.map((q) => q[1]);
      out.push({ x1: Math.min(...xs), y1: Math.min(...ys), x2: Math.max(...xs), y2: Math.max(...ys) });
    }
  }
  return out;
}

function Walker({ placed }: { placed: Placed[] }) {
  const { camera } = useThree();
  const seated = useStore((s) => s.seated);
  const walkStart = useStore((s) => s.walkStart);
  const keys = useRef<Record<string, boolean>>({});
  const doors = useStore((s) => s.doors);
  const blockers = useMemo(() => blockersFor(placed, doors), [placed, doors]);
  const { scene } = useThree();
  const ctrl = useRef<PointerLockControlsImpl>(null);
  const ray = useMemo(() => new THREE.Raycaster(), []);
  const lastHint = useRef(0);

  // the overlay button (outside the canvas) locks the pointer through this
  useEffect(() => {
    walkLock.current = () => ctrl.current?.lock();
    return () => {
      walkLock.current = null;
    };
  }, []);

  /** The door or curtain in the middle of the view, within reach. */
  const target = () => {
    ray.setFromCamera(new THREE.Vector2(0, 0), camera);
    ray.far = 2.6;
    for (const hit of ray.intersectObjects(scene.children, true)) {
      let o: THREE.Object3D | null = hit.object;
      while (o && !o.userData.toggle) o = o.parent;
      if (o) return o.userData as { toggle: () => void; label: string };
    }
    return null;
  };

  useEffect(() => {
    const start = walkStart ?? { x: 205, y: 560, yaw: 0.15 };
    camera.position.set(start.x * M, (seated ? 110 : 160) * M, start.y * M);
    camera.rotation.set(0, start.yaw, 0, 'YXZ');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [walkStart]);

  useEffect(() => {
    camera.position.y = (seated ? 110 : 160) * M;
  }, [seated, camera]);

  useEffect(() => {
    // the keys only walk once the view has been clicked (pointer locked); before that they belong to the rest of the app
    const down = (e: KeyboardEvent) => {
      if (!document.pointerLockElement) return;
      keys.current[e.code] = true;
      if (e.code === 'KeyC') useStore.getState().setSeated(!useStore.getState().seated);
      if (e.code === 'KeyE' || e.code === 'KeyF') target()?.toggle();
    };
    const up = (e: KeyboardEvent) => (keys.current[e.code] = false);
    const release = () => {
      if (!document.pointerLockElement) keys.current = {};
    };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    document.addEventListener('pointerlockchange', release);
    return () => {
      document.removeEventListener('pointerlockchange', release);
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      useStore.getState().setWalkHint(null);
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useFrame((state, dt) => {
    if (state.clock.elapsedTime - lastHint.current > 0.15) {
      lastHint.current = state.clock.elapsedTime;
      useStore.getState().setWalkHint(document.pointerLockElement ? (target()?.label ?? null) : null);
    }
    if (!document.pointerLockElement) return;
    const k = keys.current;
    const fwd = (k.KeyW || k.ArrowUp ? 1 : 0) - (k.KeyS || k.ArrowDown ? 1 : 0);
    const side = (k.KeyD || k.ArrowRight ? 1 : 0) - (k.KeyA || k.ArrowLeft ? 1 : 0);
    if (!fwd && !side) return;
    const speed = (k.ShiftLeft || k.ShiftRight ? 2.4 : 1.3) * Math.min(dt, 0.05);
    const dir = new THREE.Vector3();
    camera.getWorldDirection(dir);
    dir.y = 0;
    dir.normalize();
    const right = new THREE.Vector3(-dir.z, 0, dir.x);
    const move = dir.multiplyScalar(fwd * speed).add(right.multiplyScalar(side * speed));
    const R = 18; // body radius, cm
    const hits = (x: number, y: number) => blockers.some((b) => x + R > b.x1 && x - R < b.x2 && y + R > b.y1 && y - R < b.y2);
    const cx = camera.position.x / M;
    const cy = camera.position.z / M;
    const nx = cx + move.x / M;
    const ny = cy + move.z / M;
    if (!hits(nx, cy)) camera.position.x = nx * M;
    if (!hits(camera.position.x / M, ny)) camera.position.z = ny * M;
  });

  // selector points at nothing: drei would otherwise lock on any click; the overlay button calls walkLock instead
  return <PointerLockControls ref={ctrl} makeDefault selector="#walk-no-auto-lock" />;
}

/** The overview camera, kept so pieces dragged from the side panel can be dropped on the floor. */
const camRef: { current: THREE.Camera | null } = { current: null };
function CameraGrab() {
  const { camera } = useThree();
  useEffect(() => {
    camRef.current = camera;
    return () => {
      if (camRef.current === camera) camRef.current = null;
    };
  }, [camera]);
  return null;
}

/** Plan point (cm) on the floor under the cursor, or null when it points at the sky. */
function floorAt(e: React.DragEvent): [number, number] | null {
  const cam = camRef.current;
  if (!cam) return null;
  const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
  const ndc = new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
  const ray = new THREE.Raycaster();
  ray.setFromCamera(ndc, cam);
  const hit = new THREE.Vector3();
  if (!ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), hit)) return null;
  return [hit.x / M, hit.z / M];
}

/** Translucent footprint where a dragged piece would land. */
function DropGhost({ spot }: { spot: DropSpot }) {
  const { fp, dims, def } = spot.placed;
  const color = spot.level === 'error' ? '#d93b3b' : spot.level === 'warn' ? '#e58a14' : '#2f7cf6';
  return (
    <mesh position={[fp.cx * M, (spot.elev + dims.h / 2) * M, fp.cy * M]} rotation={[0, (-fp.rot * Math.PI) / 180, 0]}>
      {def.round ? <cylinderGeometry args={[(fp.w / 2) * M, (fp.w / 2) * M, dims.h * M, 32]} /> : <boxGeometry args={[fp.w * M, dims.h * M, fp.d * M]} />}
      <meshBasicMaterial color={color} transparent opacity={0.35} depthWrite={false} />
    </mesh>
  );
}

function OrbitRig() {
  const { camera } = useThree();
  useEffect(() => {
    camera.position.set(3.4, 8.5, 11.5);
    camera.lookAt(3.4, 0, 3.6);
  }, [camera]);
  return <OrbitControls makeDefault target={[3.4, 0.4, 3.6]} maxPolarAngle={Math.PI / 2 - 0.02} minDistance={1.5} maxDistance={60} enableDamping />;
}

export function Scene3D() {
  const items = useItems();
  const dims = useStore((s) => s.dims);
  const selection = useStore((s) => s.selection);
  const cam = useStore((s) => s.cam);
  const wallsCut = useStore((s) => s.wallsCut);
  const hour = useStore((s) => s.hour);
  const placed = useMemo(() => placedItems(items, dims), [items, dims]);
  const sky = useMemo(() => skyAt(hour), [hour]);
  const walking = cam === 'walk';
  const cut = !walking && wallsCut;
  const [locked, setLocked] = useState(false);
  const walkHint = useStore((s) => s.walkHint);
  const [ghost, setGhost] = useState<DropSpot | null>(null);

  useEffect(() => {
    const onChange = () => setLocked(!!document.pointerLockElement);
    document.addEventListener('pointerlockchange', onChange);
    return () => document.removeEventListener('pointerlockchange', onChange);
  }, []);

  const onSelect = (id: string, additive: boolean) => {
    const s = useStore.getState();
    if (additive) s.toggleSelect(id);
    else s.select([id]);
  };

  return (
    <div
      className="scene3d"
      onDragOver={(e) => {
        if (walking || !e.dataTransfer.types.includes(DRAG_MIME)) return;
        const pt = floorAt(e);
        const spot = pt && dropSpot(pt, e.altKey);
        e.preventDefault();
        e.dataTransfer.dropEffect = spot ? 'copy' : 'none';
        setGhost((g) => (g && spot && g.x === spot.x && g.y === spot.y && g.level === spot.level ? g : spot));
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node)) setGhost(null);
      }}
      onDrop={(e) => {
        if (walking || !e.dataTransfer.types.includes(DRAG_MIME)) return;
        e.preventDefault();
        setGhost(null);
        let piece: PieceDrag | null = draggedPiece();
        try {
          piece ??= JSON.parse(e.dataTransfer.getData(DRAG_MIME));
        } catch {
          /* not ours */
        }
        const pt = floorAt(e);
        const spot = pt && dropSpot(pt, e.altKey, piece);
        if (spot) commitDrop(spot);
      }}
    >
      <Canvas
        shadows="percentage"
        dpr={[1, 2]}
        camera={{ fov: walking ? 70 : 45, near: walking ? 0.05 : 0.1, far: 4000, position: [3.4, 8.5, 11.5] }}
        gl={{ antialias: true, toneMapping: THREE.ACESFilmicToneMapping }}
        key={cam}
      >
        <Environment />
        <Lights sky={sky} />
        <Outside sky={sky} />
        <ApartmentMesh cut={cut} />
        {placed.map((p) => (
          <FurnitureMesh key={p.uid} placed={p} selected={selection.includes(p.uid) && !walking} night={sky.night} onSelect={walking ? undefined : onSelect} />
        ))}
        {walking ? <Walker placed={placed} /> : <OrbitRig />}
        {!walking && <CameraGrab />}
        {ghost && <DropGhost spot={ghost} />}
      </Canvas>
      {walking && locked && (
        <>
          <div className="crosshair" />
          {walkHint && (
            <div className="walk-hint">
              <kbd>E</kbd> or click: {walkHint}
            </div>
          )}
        </>
      )}
      {walking && !locked && (
        <div className="walk-overlay">
          <button className="primary" onClick={() => walkLock.current?.()}>
            Click to walk around
          </button>
          <p>
            <b>W A S D</b> or arrows to walk · <b>Shift</b> to go faster · <b>C</b> to sit/stand · <b>E</b> or click to open/close doors and curtains · <b>Esc</b> to release the mouse
          </p>
          <p className="muted">Tip: double-click a spot in the plan to start walking from there.</p>
        </div>
      )}
    </div>
  );
}
