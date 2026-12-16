import { Canvas, useThree } from '@react-three/fiber';
import { useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import * as THREE from 'three';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { placedItems } from '../model/geometry';
import { useStore } from '../store';
import { ApartmentMesh } from './ApartmentMesh';
import { FurnitureMesh } from './FurnitureMesh';

/*
 * The active variant as a binary glTF (.glb), in metres with the floor at y = 0.
 * The scene is built once in a hidden canvas, so it works from the 2D view too.
 * Lights, the outside view and the rest of the building are left out: viewers bring their own lighting.
 */

/** One mesh per material: a headset struggles with thousands of small separate meshes. */
function mergeByMaterial(root: THREE.Object3D) {
  root.updateMatrixWorld(true);
  const groups = new Map<THREE.Material, THREE.BufferGeometry[]>();
  root.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    const mat = o.material as THREE.Material;
    const list = groups.get(mat) ?? [];
    list.push(o.geometry.clone().applyMatrix4(o.matrixWorld));
    groups.set(mat, list);
  });
  const out = new THREE.Group();
  for (const [mat, list] of groups) {
    const merged = mergeGeometries(list);
    list.forEach((g) => g.dispose());
    if (!merged) throw new Error('Could not merge the geometry');
    out.add(new THREE.Mesh(merged, mat));
  }
  return out;
}

function Capture({ onReady }: { onReady: (scene: THREE.Scene) => void }) {
  const scene = useThree((s) => s.scene);
  useEffect(() => onReady(scene), [scene, onReady]);
  return null;
}

/** `cut`: low walls and no ceiling (dollhouse), otherwise full rooms. */
export async function exportGlb(cut: boolean): Promise<ArrayBuffer> {
  const s = useStore.getState();
  const placed = placedItems(s.layouts[s.activeId].items, s.dims);
  const host = document.createElement('div');
  host.style.cssText = 'position:fixed;left:-100px;top:0;width:10px;height:10px;visibility:hidden';
  document.body.appendChild(host);
  const root = createRoot(host);
  try {
    const scene = await new Promise<THREE.Scene>((resolve) => {
      root.render(
        <Canvas frameloop="never">
          <ApartmentMesh cut={cut} building={false} />
          {placed.map((p) => (
            <FurnitureMesh key={p.uid} placed={p} selected={false} night={false} />
          ))}
          {/* last, so everything before it is in the scene */}
          <Capture onReady={resolve} />
        </Canvas>,
      );
    });
    const merged = mergeByMaterial(scene);
    const glb = (await new GLTFExporter().parseAsync(merged, { binary: true })) as ArrayBuffer;
    merged.traverse((o) => o instanceof THREE.Mesh && o.geometry.dispose());
    return glb;
  } finally {
    root.unmount();
    host.remove();
  }
}
