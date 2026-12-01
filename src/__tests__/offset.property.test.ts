import fc from "fast-check";
import { describe, expect, test } from "vitest";
import { offset } from "../meshCalculator";

const RADIX = [100, 8, 10];

function stepwise(digits: number[], delta: number): number[] {
  const ds = [...digits];
  for (let n = 0; n < Math.abs(delta); n++) {
    let i = ds.length - 1;
    if (delta > 0) {
      for (ds[i]++; i > 0 && ds[i] >= RADIX[i]; i--) {
        ds[i] = 0;
        ds[i - 1]++;
      }
    } else {
      for (ds[i]--; i > 0 && ds[i] < 0; i--) {
        ds[i] = RADIX[i] - 1;
        ds[i - 1]--;
      }
    }
  }
  return ds;
}

function expected(ys: number[], xs: number[], dx: number, dy: number): string {
  const y = stepwise(ys, dy);
  const x = stepwise(xs, dx);
  return y.map((v, i) => `${v}${x[i]}`).join("");
}

function code(ys: number[], xs: number[]): string {
  const pad = (v: number) => String(v).padStart(2, "0");
  return [`${pad(ys[0])}${pad(xs[0])}`, ...ys.slice(1).map((y, i) => `${y}${xs[i + 1]}`)].join("");
}

const axisArb = (second: fc.Arbitrary<number>) =>
  fc.tuple(fc.integer({ min: 0, max: 99 }), second, fc.integer({ min: 0, max: 9 }));
const deltaArb = fc.integer({ min: -2000, max: 2000 });

describe("offset", () => {
  test("matches step-by-step carry/borrow propagation", () => {
    fc.assert(
      fc.property(
        axisArb(fc.integer({ min: 0, max: 7 })),
        axisArb(fc.integer({ min: 0, max: 7 })),
        fc.integer({ min: 2, max: 3 }),
        deltaArb,
        deltaArb,
        (y, x, depth, dx, dy) => {
          const ys = y.slice(0, depth);
          const xs = x.slice(0, depth);
          expect(offset(code(ys, xs), dx, dy)).toBe(expected(ys, xs, dx, dy));
        },
      ),
    );
  });

  test("keeps step-by-step semantics for out-of-range second digits", () => {
    fc.assert(
      fc.property(
        axisArb(fc.integer({ min: 8, max: 9 })),
        axisArb(fc.integer({ min: 0, max: 9 })),
        fc.integer({ min: 2, max: 3 }),
        fc.integer({ min: -50, max: 50 }),
        fc.integer({ min: -50, max: 50 }),
        (y, x, depth, dx, dy) => {
          const ys = y.slice(0, depth);
          const xs = x.slice(0, depth);
          expect(offset(code(ys, xs), dx, dy)).toBe(expected(ys, xs, dx, dy));
        },
      ),
    );
  });

  test("does not carry past the most-significant digit", () => {
    expect(offset("9999-77", 1, 1)).toBe("10010000");
    expect(offset("0000-00", -1, -1)).toBe("-1-177");
    expect(offset("0000", -1, -1)).toBe("-1-1");
  });

  test("leaves the mesh unchanged for zero and NaN deltas", () => {
    expect(offset("5339-35-97", 0, Number.NaN)).toBe("53393597");
    expect(offset("5339-85", 0, 0)).toBe("533985");
    expect(offset("5339", Number.NaN, 0)).toBe("53NaN");
  });

  test("rejects non-integer and oversized deltas on subdivided meshes", () => {
    for (const delta of [1.5, -1.5, 2 ** 32, -(2 ** 32), Number.POSITIVE_INFINITY]) {
      expect(() => offset("5339-35", delta, 0)).toThrow(new RangeError("Invalid array length"));
      expect(() => offset("5339-35-97", 0, delta)).toThrow(RangeError);
    }
    expect(offset("5339-35", 2 ** 32 - 1, 0)).toBe("5353687095134");
    expect(offset("5339", 1.5, 0)).toBe("5340.5");
  });

  test("handles large deltas in constant time", () => {
    expect(offset("5339-35-97", 0, 1_000_000_000)).toBe("12500053393597");
    expect(offset("5339-95-97", -100_000, 0)).toBe("53-12119597");
    expect(offset("5339-95-97", -1_000_000_000, 0)).toBe("53-124999619597");
  });
});
