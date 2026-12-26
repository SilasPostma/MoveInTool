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

/** Vintage Persian rug: dense dusty-pink palmettes, vines and curled leaves on worn dark green, inside a wide pink border. */
export function persianRugTex() {
  const W = 1024;
  const H = 648;
  const GREEN = '#2f453d';
  const PINK = '#b98f7c';
  const LIGHT = '#c9a592';
  const ROSE = '#a07464';
  const MUTED = '#5d6d66';
  const SCALE = 2;
  return canvasTex('persian', W * SCALE, H * SCALE, (g) => {
    const r = rng(23);
    g.scale(SCALE, SCALE);
    g.lineCap = 'round';
    const at = (x: number, y: number, a: number, draw: () => void) => {
      g.save();
      g.translate(x, y);
      g.rotate(a);
      draw();
      g.restore();
    };
    // a round shape with a jagged, petalled edge
    const petals = (rx: number, ry: number, n: number, depth: number, fill: string) => {
      g.fillStyle = fill;
      g.beginPath();
      for (let i = 0; i <= n * 8; i++) {
        const a = (i / (n * 8)) * Math.PI * 2;
        const k = 1 - depth + depth * Math.abs(Math.cos((a * n) / 2));
        g.lineTo(Math.cos(a) * rx * k, Math.sin(a) * ry * k);
      }
      g.fill();
    };
    const rosette = (x: number, y: number, s: number, base = LIGHT, ink = MUTED) =>
      at(x, y, 0, () => {
        petals(s, s, 8, 0.28, base);
        petals(s * 0.62, s * 0.62, 8, 0.25, ink);
        petals(s * 0.48, s * 0.48, 8, 0.2, ROSE);
        petals(s * 0.2, s * 0.2, 6, 0.1, base);
      });
    // palmette: a pointed flower seen from the side, tip along +x
    const palmette = (x: number, y: number, s: number, a = 0) =>
      at(x, y, a, () => {
        petals(s * 1.15, s, 14, 0.2, PINK);
        g.fillStyle = PINK;
        g.beginPath();
        g.moveTo(s * 0.7, -s * 0.5);
        g.quadraticCurveTo(s * 1.1, -s * 0.2, s * 1.5, 0);
        g.quadraticCurveTo(s * 1.1, s * 0.2, s * 0.7, s * 0.5);
        g.fill();
        petals(s * 0.78, s * 0.66, 12, 0.16, MUTED);
        petals(s * 0.7, s * 0.58, 12, 0.16, LIGHT);
        petals(s * 0.42, s * 0.3, 8, 0.15, ROSE);
        petals(s * 0.26, s * 0.13, 6, 0.1, GREEN);
      });
    const leaf = (x: number, y: number, s: number, a: number, fill = PINK) =>
      at(x, y, a, () => {
        g.fillStyle = fill;
        g.beginPath();
        g.moveTo(0, 0);
        g.quadraticCurveTo(s * 0.4, -s * 0.42, s, 0);
        g.quadraticCurveTo(s * 0.4, s * 0.42, 0, 0);
        g.fill();
      });
    // long serrated leaf bent around a flower: centre, radius, start angle, sweep
    const sickle = (x: number, y: number, rad: number, a0: number, sweep: number, t: number) => {
      const n = 11;
      g.fillStyle = PINK;
      g.beginPath();
      for (let i = 0; i <= n * 2; i++) {
        const u = i / (n * 2);
        const a = a0 + sweep * u;
        const o = rad + t * Math.sin(Math.PI * u) * (i % 2 ? 1 : 0.62);
        g.lineTo(x + Math.cos(a) * o, y + Math.sin(a) * o);
      }
      for (let i = n * 2; i >= 0; i--) {
        const u = i / (n * 2);
        const a = a0 + sweep * u;
        const o = rad - t * 0.35 * Math.sin(Math.PI * u);
        g.lineTo(x + Math.cos(a) * o, y + Math.sin(a) * o);
      }
      g.fill();
      g.strokeStyle = ROSE;
      g.lineWidth = 1.2;
      g.beginPath();
      g.arc(x, y, rad + t * 0.15, a0 + sweep * 0.12, a0 + sweep * 0.88, sweep < 0);
      g.stroke();
    };
    // a vine with leaves in pairs along it
    const vine = (p: number[], n: number) => {
      const [x0, y0, x1, y1, x2, y2, x3, y3] = p;
      g.strokeStyle = PINK;
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(x0, y0);
      g.bezierCurveTo(x1, y1, x2, y2, x3, y3);
      g.stroke();
      for (let i = 1; i <= n; i++) {
        const t = i / (n + 1);
        const m = 1 - t;
        const x = m ** 3 * x0 + 3 * m * m * t * x1 + 3 * m * t * t * x2 + t ** 3 * x3;
        const y = m ** 3 * y0 + 3 * m * m * t * y1 + 3 * m * t * t * y2 + t ** 3 * y3;
        const a = Math.atan2(m * m * (y1 - y0) + 2 * m * t * (y2 - y1) + t * t * (y3 - y2), m * m * (x1 - x0) + 2 * m * t * (x2 - x1) + t * t * (x3 - x2));
        const s = i % 2 ? 1 : -1;
        leaf(x, y, 13, a + s * 0.9, i % 3 ? PINK : LIGHT);
        if (i % 3 === 0) rosette(x - Math.sin(a) * 9 * s, y + Math.cos(a) * 9 * s, 5.5);
      }
    };

    // ── field: one quarter, mirrored both ways ──
    const F = 118;
    // small sprigs fill the ground between the large flowers, so little green is left open
    const big = [[66, 58, 38], [214, 98, 42], [318, 140, 46], [110, 152, 36], [300, 40, 32], [0, 104, 26], [0, 168, 20], [0, 0, 36], [52, 0, 15], [112, 0, 32], [172, 0, 16], [232, 0, 44], [318, 0, 38], [368, 0, 18]];
    const sprigs: { x: number; y: number; a: number; kind: number }[] = [];
    for (let i = 0; i < 6000; i++) {
      const p = { x: r() * 392, y: r() * 204, a: r() * Math.PI * 2, kind: Math.floor(r() * 4) };
      if (big.every(([x, y, s]) => Math.hypot(p.x - x, p.y - y) > s + 7) && sprigs.every((q) => Math.hypot(p.x - q.x, p.y - q.y) > 19)) sprigs.push(p);
    }
    g.fillStyle = GREEN;
    g.fillRect(0, 0, W, H);
    for (const sx of [1, -1])
      for (const sy of [1, -1]) {
        g.save();
        g.translate(W / 2, H / 2);
        g.scale(sx, sy);
        g.beginPath();
        g.rect(-1, -1, W / 2 - F + 1, H / 2 - F + 1);
        g.clip();
        for (const { x, y, a, kind } of sprigs) {
          g.strokeStyle = ROSE;
          g.lineWidth = 1.5;
          g.beginPath();
          g.arc(x + Math.cos(a) * 9, y + Math.sin(a) * 9, 9, a + Math.PI, a + Math.PI * 2.1);
          g.stroke();
          if (kind === 0) rosette(x, y, 8);
          else for (let k = 0; k < 3 + kind; k++) leaf(x, y, 12, a + (k - 1) * 0.95, k % 2 ? PINK : ROSE);
        }
        vine([0, 0, 40, 60, 90, -10, 128, 44], 7);
        vine([128, 44, 150, 100, 60, 130, 0, 96], 9);
        vine([60, 62, 20, 90, 40, 150, 92, 158], 7);
        vine([92, 158, 150, 170, 170, 100, 214, 96], 8);
        vine([128, 44, 170, 10, 200, 60, 214, 96], 7);
        vine([214, 96, 240, 150, 180, 190, 150, 200], 7);
        vine([214, 96, 270, 70, 280, 30, 330, 44], 8);
        vine([330, 44, 380, 60, 360, 120, 318, 142], 8);
        vine([318, 142, 270, 170, 250, 130, 236, 200], 7);
        vine([318, 142, 350, 180, 380, 160, 392, 190], 5);
        vine([0, 160, 30, 190, 60, 180, 92, 158], 5);
        vine([176, 0, 190, 40, 250, 40, 262, 0], 6);
        vine([346, 0, 360, 24, 380, 24, 394, 20], 3);
        sickle(66, 58, 36, 2.5, 3.6, 18);
        sickle(214, 98, 41, 0.3, 3.3, 19);
        sickle(318, 140, 45, 3.3, 3.2, 19);
        sickle(110, 152, 35, 5.2, 2.8, 16);
        sickle(300, 40, 30, 1.2, 2.8, 15);
        for (const [x, y, a] of [[150, 128, 0.2], [262, 176, -0.4], [28, 122, 1.2], [372, 92, 1.4], [168, 176, 0], [252, 60, 2.4], [104, 98, 0.8], [376, 168, 2.2], [40, 182, 0.2]]) {
          for (const k of [-0.9, 0, 0.9]) leaf(x, y, 17, a + k, k ? PINK : LIGHT);
          rosette(x, y, 6);
        }
        rosette(66, 58, 27);
        palmette(214, 98, 30, 0.5);
        palmette(318, 140, 34, 0.7);
        rosette(110, 152, 24);
        rosette(300, 40, 19);
        palmette(0, 104, 23, Math.PI / 2);
        rosette(0, 168, 18);
        // centre line, along the length of the rug
        rosette(0, 0, 34);
        rosette(52, 0, 14);
        palmette(112, 0, 28);
        rosette(172, 0, 15);
        palmette(232, 0, 40);
        palmette(318, 0, 34, Math.PI);
        rosette(368, 0, 16);
        g.restore();
      }

    // ── border: wide pink band between two rows of small rosettes ──
    const band = (i: number, t: number, color: string) => {
      g.strokeStyle = color;
      g.lineWidth = t;
      g.strokeRect(i + t / 2, i + t / 2, W - 2 * i - t, H - 2 * i - t);
    };
    // motifs along all four sides at inset i; a points towards the middle of the rug
    const along = (i: number, step: number, draw: (x: number, y: number, a: number, k: number) => void) => {
      const nx = Math.round((W - 2 * i) / step / 2) * 2;
      const ny = Math.round((H - 2 * i) / step / 2) * 2;
      for (let k = 0; k < nx; k++) {
        draw(i + ((k + 0.5) * (W - 2 * i)) / nx, i, Math.PI / 2, k);
        draw(i + ((k + 0.5) * (W - 2 * i)) / nx, H - i, -Math.PI / 2, k);
      }
      for (let k = 0; k < ny; k++) {
        draw(i, i + ((k + 0.5) * (H - 2 * i)) / ny, 0, k);
        draw(W - i, i + ((k + 0.5) * (H - 2 * i)) / ny, Math.PI, k);
      }
    };
    band(0, F, PINK);
    for (const i of [3, 23, 92, 114]) band(i, 1.8, MUTED);
    for (const i of [13, 104])
      along(i, 24, (x, y, a, k) => {
        if (k % 2) rosette(x, y, 7, MUTED, GREEN);
        else for (const s of [-1, 1]) leaf(x, y, 9, a + (s * Math.PI) / 2, ROSE);
      });
    along(58, 62, (x, y, a, k) =>
      at(x, y, a, () => {
        g.strokeStyle = MUTED;
        g.lineWidth = 1.5;
        // scrolls that link one motif to the next
        for (const s of [-1, 1]) {
          g.beginPath();
          g.moveTo(-16, s * 4);
          g.bezierCurveTo(-32, s * 18, 26, s * 16, 14, s * 31);
          g.stroke();
          leaf(-16, s * 17, 12, s * 0.5, ROSE);
          leaf(12, s * 20, 11, s * 2.2, MUTED);
        }
        if (k % 2) {
          for (let i = -3; i <= 3; i++) leaf(-13, 0, 28 - Math.abs(i) * 3, i * 0.42, i % 2 ? GREEN : MUTED);
          petals(6, 6, 6, 0.2, ROSE);
        } else {
          petals(21, 18, 12, 0.2, LIGHT);
          petals(14, 12, 10, 0.2, MUTED);
          petals(12, 10, 10, 0.2, PINK);
          petals(5, 4, 6, 0.2, GREEN);
        }
      }),
    );

    // ── wear: faded patches, then rubbed knots that let the other colour through ──
    for (let i = 0; i < 110; i++) {
      const x = r() * W;
      const y = r() * H;
      const s = 40 + r() * 110;
      const fade = g.createRadialGradient(x, y, 0, x, y, s);
      const c = r() < 0.6 ? '206,172,152' : '60,62,56';
      fade.addColorStop(0, `rgba(${c},${0.1 + r() * 0.14})`);
      fade.addColorStop(1, `rgba(${c},0)`);
      g.fillStyle = fade;
      g.fillRect(x - s, y - s, 2 * s, 2 * s);
    }
    for (let i = 0; i < 150000; i++) {
      const v = r();
      g.fillStyle = v < 0.45 ? 'rgba(200,164,144,0.3)' : v < 0.85 ? 'rgba(44,58,52,0.27)' : 'rgba(150,100,84,0.25)';
      g.fillRect(r() * W, r() * H, 0.8 + r() * 1.6, 0.8);
    }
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
