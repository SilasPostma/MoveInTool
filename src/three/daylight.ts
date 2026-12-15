import * as THREE from 'three';

export type SkyState = {
  day: number; // 0 = night … 1 = full daylight
  dusk: number; // 0 … 1, peaks at sunrise/sunset
  night: boolean;
  top: string;
  horizon: string;
  ground: string;
  fog: string;
  hemi: number;
  sun: number;
  windowLight: number;
  exposure: number;
  /** unit vector towards the sun in scene axes (x east, y up, z south) */
  sunDir: [number, number, number];
  /** sun elevation in degrees (negative = below the horizon) */
  sunEl: number;
};

/*
 * Sun position for the Amsterdam area (≈ 52.3° N, 4.9° E) in mid-April (declination ≈ +10°), on summer time (UTC+2).
 * Solar noon is then at about 13:40 local time; sunrise ≈ 6:45, sunset ≈ 20:35, noon elevation ≈ 47°.
 */
const LAT = (52.34 * Math.PI) / 180;
const DECL = (10 * Math.PI) / 180;
const SOLAR_NOON = 13.67;

export function sunAt(hour: number): { el: number; az: number; dir: [number, number, number] } {
  const H = ((hour - SOLAR_NOON) * 15 * Math.PI) / 180; // hour angle
  const sinEl = Math.sin(LAT) * Math.sin(DECL) + Math.cos(LAT) * Math.cos(DECL) * Math.cos(H);
  const el = Math.asin(sinEl);
  // azimuth from north, clockwise (east = 90°)
  const az = Math.atan2(Math.sin(H), Math.cos(H) * Math.sin(LAT) - Math.tan(DECL) * Math.cos(LAT)) + Math.PI;
  const c = Math.cos(el);
  return { el: (el * 180) / Math.PI, az: (az * 180) / Math.PI, dir: [Math.sin(az) * c, Math.sin(el), -Math.cos(az) * c] };
}

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

const mix = (a: string, b: string, t: number) => '#' + new THREE.Color(a).lerp(new THREE.Color(b), t).getHexString();

/** A mid-April day: light follows the sun's elevation. The windows face north and west, so direct sun comes in late in the day. */
export function skyAt(hour: number): SkyState {
  const sun = sunAt(hour);
  const day = smooth(-6, 8, sun.el);
  const dusk = sun.el > -8 && sun.el < 14 ? 1 - Math.abs(sun.el - 2) / 12 : 0;
  const nightTop = '#070b18';
  const nightHorizon = '#1a2236';
  // Overcast-bright Dutch sky (the photos are hazy)
  let top = mix(nightTop, '#8fb2d6', day);
  let horizon = mix(nightHorizon, '#dfe6ea', day);
  top = mix(top, '#4d5d86', dusk * 0.5);
  horizon = mix(horizon, '#f0a873', Math.min(1, dusk) * 0.65);
  return {
    day,
    dusk: Math.min(1, dusk),
    night: day < 0.25,
    top,
    horizon,
    ground: mix('#0c0f0c', '#6f7a60', day),
    fog: horizon,
    hemi: 0.06 + day * 0.75,
    sun: smooth(-1, 6, sun.el) * 1.3,
    windowLight: day * 2.2,
    exposure: 1.0 + (1 - day) * 0.15,
    sunDir: sun.dir,
    sunEl: sun.el,
  };
}
