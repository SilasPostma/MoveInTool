import * as THREE from 'three';

// Procedural canvas textures. Nothing is downloaded, so the app works offline.

const cache = new Map<string, THREE.Texture>();

function canvasTex(key: string, w: number, h: number, draw: (g: CanvasRenderingContext2D) => void, srgb = true) {
  const hit = cache.get(key);
  if (hit) return hit;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d')!);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  cache.set(key, t);
  return t;
}

/** Deterministic pseudo-random numbers. */
export function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/** Warm, medium-brown wood-look vinyl planks. One texture tile covers 2.4 m × 1.2 m. */
export function woodFloor() {
  return canvasTex('wood', 1024, 512, (g) => {
    const r = rng(7);
    const plankH = 512 / 6; // 20 cm planks
    for (let row = 0; row < 6; row++) {
      let x = -r() * 400;
      while (x < 1024) {
        const len = 380 + r() * 260; // 0.9–1.5 m
        const base = 118 + r() * 30;
        g.fillStyle = `rgb(${base + 34}, ${base - 10}, ${base - 52})`;
        g.fillRect(x, row * plankH, len, plankH);
        // grain
        for (let i = 0; i < 26; i++) {
          const y = row * plankH + r() * plankH;
          g.strokeStyle = `rgba(${60 + r() * 30}, ${35 + r() * 20}, ${15}, ${0.08 + r() * 0.1})`;
          g.lineWidth = 0.6 + r() * 1.6;
          g.beginPath();
          g.moveTo(x, y);
          g.bezierCurveTo(x + len * 0.3, y + (r() - 0.5) * 6, x + len * 0.7, y + (r() - 0.5) * 6, x + len, y + (r() - 0.5) * 4);
          g.stroke();
        }
        g.fillStyle = 'rgba(40,25,12,0.55)';
        g.fillRect(x, row * plankH, 1.5, plankH);
        x += len;
      }
      g.fillStyle = 'rgba(40,25,12,0.45)';
      g.fillRect(0, row * plankH, 1024, 1.2);
    }
  });
}

export function floorTiles() {
  return canvasTex('tiles', 256, 256, (g) => {
    const r = rng(3);
    for (let i = 0; i < 2; i++)
      for (let j = 0; j < 2; j++) {
        const v = 58 + r() * 8;
        g.fillStyle = `rgb(${v},${v + 1},${v + 4})`;
        g.fillRect(i * 128, j * 128, 128, 128);
      }
    g.strokeStyle = '#8a8c90';
    g.lineWidth = 2;
    for (let i = 0; i <= 2; i++) {
      g.beginPath();
      g.moveTo(i * 128, 0);
      g.lineTo(i * 128, 256);
      g.moveTo(0, i * 128);
      g.lineTo(256, i * 128);
      g.stroke();
    }
  });
}

/** Shaggy cream rug with a dark-grey Berber diamond lattice. */
export function rugTex() {
  return canvasTex('rug', 1024, 648, (g) => {
    const r = rng(11);
    g.fillStyle = '#eee6d6';
    g.fillRect(0, 0, 1024, 648);
    for (let i = 0; i < 9000; i++) {
      const v = 215 + r() * 35;
      g.fillStyle = `rgba(${v},${v - 6},${v - 18},0.6)`;
      g.fillRect(r() * 1024, r() * 648, 2, 3 + r() * 4);
    }
    g.strokeStyle = 'rgba(70,70,78,0.85)';
    g.lineWidth = 9;
    g.lineCap = 'round';
    const cell = 1024 / 6.5;
    for (let k = -8; k < 16; k++) {
      g.beginPath();
      g.moveTo(k * cell, 0);
      g.lineTo(k * cell + 648, 648);
      g.stroke();
      g.beginPath();
      g.moveTo(k * cell, 648);
      g.lineTo(k * cell + 648, 0);
      g.stroke();
    }
    // fuzz over the lines
    for (let i = 0; i < 6000; i++) {
      const v = 220 + r() * 30;
      g.fillStyle = `rgba(${v},${v - 6},${v - 18},0.35)`;
      g.fillRect(r() * 1024, r() * 648, 2, 4);
    }
    g.strokeStyle = 'rgba(200,190,170,0.9)';
    g.lineWidth = 10;
    g.strokeRect(0, 0, 1024, 648);
  });
}

/** Vertical ribs: walnut-look slatted BESTÅ fronts. */
export function ribbedTex() {
  return canvasTex('ribbed', 256, 256, (g) => {
    const r = rng(5);
    for (let x = 0; x < 256; x += 16) {
      const v = 82 + r() * 14;
      g.fillStyle = `rgb(${v + 16},${v - 14},${v - 40})`;
      g.fillRect(x, 0, 11, 256);
      g.fillStyle = 'rgb(38,24,14)';
      g.fillRect(x + 11, 0, 5, 256);
      g.fillStyle = 'rgba(255,220,180,0.10)';
      g.fillRect(x + 1, 0, 2, 256);
    }
  });
}

export function woodGrain(key: string, base: [number, number, number]) {
  return canvasTex(`grain-${key}`, 256, 512, (g) => {
    const r = rng(key.length * 31);
    g.fillStyle = `rgb(${base.join(',')})`;
    g.fillRect(0, 0, 256, 512);
    for (let i = 0; i < 90; i++) {
      const x = r() * 256;
      g.strokeStyle = `rgba(${base[0] * 0.55},${base[1] * 0.5},${base[2] * 0.45},${0.12 + r() * 0.2})`;
      g.lineWidth = 0.5 + r() * 2.5;
      g.beginPath();
      g.moveTo(x, 0);
      g.bezierCurveTo(x + (r() - 0.5) * 20, 170, x + (r() - 0.5) * 20, 340, x + (r() - 0.5) * 10, 512);
      g.stroke();
    }
  });
}

/** Facade with a window grid: one tile = 1 floor (3 m) × 3.6 m bay. */
export function facadeTex() {
  return canvasTex('facade', 256, 256, (g) => {
    g.fillStyle = '#c9c1b4';
    g.fillRect(0, 0, 256, 256);
    const r = rng(9);
    for (let i = 0; i < 1600; i++) {
      g.fillStyle = `rgba(${150 + r() * 40},${135 + r() * 35},${115 + r() * 30},0.35)`;
      g.fillRect(r() * 256, r() * 256, 6, 3);
    }
    g.fillStyle = '#3c4650';
    g.fillRect(60, 20, 136, 190);
    g.fillStyle = '#e8e8e4';
    g.fillRect(126, 20, 4, 190);
    g.fillRect(60, 150, 136, 4);
  });
}
