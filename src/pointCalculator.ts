import type { Point } from "./types";

export function calcNextPoints(points: Point[]): Point[] {
  const nextPoints = [...points];
  const last = nextPoints.length - 1;
  nextPoints[last].value++;
  for (let i = last; i > 0; i--) {
    if (nextPoints[i].value > nextPoints[i].maxDigit) {
      nextPoints[i].value = 0;
      nextPoints[i - 1].value++;
    } else {
      break;
    }
  }
  return nextPoints;
}

export function calcPrevPoints(points: Point[]): Point[] {
  const prevPoints = [...points];
  const last = prevPoints.length - 1;
  prevPoints[last].value--;
  for (let i = last; i > 0; i--) {
    if (prevPoints[i].value < 0) {
      prevPoints[i].value = prevPoints[i].maxDigit;
      prevPoints[i - 1].value--;
    } else {
      break;
    }
  }
  return prevPoints;
}

const MAX_ARRAY_LENGTH = 2 ** 32 - 1;

function canOffsetArithmetically(points: Point[], delta: number): boolean {
  if (!Number.isInteger(delta) || Math.abs(delta) > MAX_ARRAY_LENGTH) {
    return false;
  }
  for (let i = 1; i < points.length; i++) {
    const { value, maxDigit } = points[i];
    if (!Number.isInteger(value) || value < 0 || value > maxDigit) {
      return false;
    }
  }
  return true;
}

function offsetPointsArithmetically(points: Point[], delta: number): Point[] {
  let span = 1;
  let lower = 0;
  for (let i = points.length - 1; i > 0; i--) {
    lower += points[i].value * span;
    span *= points[i].maxDigit + 1;
  }
  const total = lower + delta;
  const carry = Math.floor(total / span);
  let remainder = total - carry * span;
  for (let i = points.length - 1; i > 0; i--) {
    const radix = points[i].maxDigit + 1;
    points[i].value = remainder % radix;
    remainder = (remainder - points[i].value) / radix;
  }
  points[0].value += carry;
  return [...points];
}

function offsetPointsStepwise(points: Point[], delta: number): Point[] {
  const count = Math.abs(delta);
  let current = points;
  switch (Math.sign(delta)) {
    case 1:
      Array(count)
        .fill(0)
        .forEach(() => {
          current = calcNextPoints(current);
        });
      break;
    case -1:
      Array(count)
        .fill(0)
        .forEach(() => {
          current = calcPrevPoints(current);
        });
      break;
  }
  return current;
}

export function offsetPoints(points: Point[], delta: number): Point[] {
  if (delta === 0 || points.length === 0 || !canOffsetArithmetically(points, delta)) {
    return offsetPointsStepwise(points, delta);
  }
  return offsetPointsArithmetically(points, delta);
}
