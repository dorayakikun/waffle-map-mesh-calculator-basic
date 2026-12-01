import type { Bounds, LatLng } from "./types";

export const SCALES = [1, 2, 3];

const RADIX = [100, 8, 10];
const HEIGHT = [2 / 3, 1 / 12, 1 / 120];
const WIDTH = [1, 1 / 8, 1 / 80];

const invalid = (detail: string, code: string) =>
  new Error(`Invalid mesh code found.\n${detail}\nActual mesh code is "${code}".`);

function parse(meshCode: string): string {
  const code = meshCode.replace(/-/g, "");
  if (code.length !== 4 && code.length !== 6 && code.length !== 8) {
    throw new Error(
      `Invalid mesh code found.\nThe length of the mesh code is 4, 6, or 8.\nThe actual length is ${code.length}, the mesh code is "${code}".`,
    );
  }
  if (!/^\d+$/.test(code)) throw invalid("Only numbers are acceptable.", code);
  return code;
}

const digit = (code: string, i: number) => (i < code.length ? code.charCodeAt(i) - 48 : 0);

function axis(code: string, o: number): number[] {
  const head = digit(code, o * 2) * 10 + digit(code, o * 2 + 1);
  return [head, digit(code, 4 + o), digit(code, 6 + o)].slice(0, code.length / 2 - 1);
}

function origin(meshCode: string) {
  const code = parse(meshCode);
  if (digit(code, 4) > 7 || digit(code, 5) > 7) {
    throw invalid("Only [0-7] are acceptable in second division.", code);
  }
  const lat = digit(code, 0) * 10 + digit(code, 1) + (digit(code, 4) + digit(code, 6) / 10) / 8;
  const lng = digit(code, 2) * 10 + digit(code, 3) + (digit(code, 5) + digit(code, 7) / 10) / 8;
  return { level: code.length / 2 - 2, lat: lat / 1.5, lng: lng + 100 };
}

function shift(ds: number[], delta: number): number[] {
  if (ds.length === 1) return [ds[0] + delta];
  if (!delta) return ds;
  if (!Number.isInteger(delta) || Math.abs(delta) > 2 ** 32 - 1) {
    throw new RangeError("Invalid array length");
  }
  const s = Math.sign(delta);
  let rest = delta;
  for (let k = Math.min(Math.abs(delta), 20); k > 0 && ds[1] > 7; k--) {
    rest -= s;
    let i = ds.length - 1;
    for (ds[i] += s; i > 0 && (s > 0 ? ds[i] >= RADIX[i] : ds[i] < 0); i--) {
      ds[i] = s > 0 ? 0 : RADIX[i] - 1;
      ds[i - 1] += s;
    }
  }
  if (ds[1] > 7) return ds;
  let n = ds.reduce((acc, d, i) => acc * RADIX[i] + d) + rest;
  for (let i = ds.length - 1; i > 0; i--) {
    const q = Math.floor(n / RADIX[i]);
    ds[i] = n - q * RADIX[i];
    n = q;
  }
  ds[0] = n;
  return ds;
}

const frac = (v: number, n: number) => Math.trunc((v - Math.trunc(v)) * n);

export function scaleFrom(zoom: number): number {
  if (zoom <= 19 && zoom >= 14) return 3;
  if (zoom <= 13 && zoom >= 11) return 2;
  return 1;
}

export function toCenterLatLng(meshCode: string): LatLng {
  const { level, lat, lng } = origin(meshCode);
  return { lat: lat + HEIGHT[level] / 2, lng: lng + WIDTH[level] / 2 };
}

export function toBounds(meshCode: string): Bounds {
  const { level, lat, lng } = origin(meshCode);
  return {
    leftTop: { lat: lat + HEIGHT[level], lng },
    rightBottom: { lat, lng: lng + WIDTH[level] },
  };
}

export function toMeshCode(lat: number, lng: number, scale: number): string {
  if (scale !== 1 && scale !== 2 && scale !== 3) {
    throw new Error(
      `Illegal scale found.\nThe scale range is [1-3].\nThe actual scale is ${scale}.`,
    );
  }
  const first = `${Math.trunc(lat * 1.5)}${Math.trunc(lng - 100)}`;
  if (scale === 1) return first;
  const second = `${first}-${frac(lat * 1.5, 8)}${frac(lng, 8)}`;
  if (scale === 2) return second;
  return `${second}-${frac(lat * 12, 10)}${frac(lng * 8, 10)}`;
}

export function offset(mesh: string, offsetX: number, offsetY: number): string {
  const code = parse(mesh);
  const y = shift(axis(code, 0), offsetY);
  const x = shift(axis(code, 1), offsetX);
  let out = "";
  for (let i = 0; i < y.length; i++) out += `${y[i]}${x[i]}`;
  return out;
}
