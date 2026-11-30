import fc from "fast-check";
import { describe, expect, test } from "vitest";
import { calcNextPoints, calcPrevPoints, offsetPoints } from "../pointCalculator";
import type { Point } from "../types";

function offsetStepByStep(points: Point[], delta: number): Point[] {
  let current = points.map((point) => ({ ...point }));
  for (let i = 0; i < Math.abs(delta); i++) {
    current = delta > 0 ? calcNextPoints(current) : calcPrevPoints(current);
  }
  return current;
}

const hierarchyArb = fc
  .tuple(
    fc.integer({ min: 0, max: 99 }),
    fc.integer({ min: 0, max: 7 }),
    fc.integer({ min: 0, max: 9 }),
    fc.integer({ min: 1, max: 3 }),
  )
  .map(([first, second, third, depth]) =>
    [
      { value: first, maxDigit: 99 },
      { value: second, maxDigit: 7 },
      { value: third, maxDigit: 9 },
    ].slice(0, depth),
  );

describe("pointCalculator", () => {
  test("calcNextPoints does not carry past the most-significant digit", () => {
    expect(
      calcNextPoints([
        { value: 99, maxDigit: 99 },
        { value: 7, maxDigit: 7 },
      ]),
    ).toEqual([
      { value: 100, maxDigit: 99 },
      { value: 0, maxDigit: 7 },
    ]);
  });

  test("calcPrevPoints does not borrow past the most-significant digit", () => {
    expect(
      calcPrevPoints([
        { value: 0, maxDigit: 99 },
        { value: 0, maxDigit: 7 },
      ]),
    ).toEqual([
      { value: -1, maxDigit: 99 },
      { value: 7, maxDigit: 7 },
    ]);
  });

  test("offsetPoints matches step-by-step carry/borrow propagation", () => {
    fc.assert(
      fc.property(hierarchyArb, fc.integer({ min: -2000, max: 2000 }), (points, delta) => {
        const expected = offsetStepByStep(points, delta);
        expect(
          offsetPoints(
            points.map((point) => ({ ...point })),
            delta,
          ),
        ).toEqual(expected);
      }),
    );
  });

  test("offsetPoints keeps step-by-step semantics for out-of-range lower digits", () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 99 }),
        fc.integer({ min: 8, max: 9 }),
        fc.integer({ min: -50, max: 50 }),
        (first, second, delta) => {
          const points = [
            { value: first, maxDigit: 99 },
            { value: second, maxDigit: 7 },
          ];
          const expected = offsetStepByStep(points, delta);
          expect(
            offsetPoints(
              points.map((point) => ({ ...point })),
              delta,
            ),
          ).toEqual(expected);
        },
      ),
    );
  });

  test("offsetPoints returns the same array when delta is zero", () => {
    const points = [{ value: 53, maxDigit: 99 }];
    expect(offsetPoints(points, 0)).toBe(points);
  });

  test("offsetPoints rejects non-integer deltas like before", () => {
    expect(() => offsetPoints([{ value: 53, maxDigit: 99 }], 1.5)).toThrow(RangeError);
  });

  test("offsetPoints handles large deltas in constant time", () => {
    expect(
      offsetPoints(
        [
          { value: 53, maxDigit: 99 },
          { value: 3, maxDigit: 7 },
          { value: 4, maxDigit: 9 },
        ],
        1_000_000_000,
      ),
    ).toEqual([
      { value: 53 + Math.floor((34 + 1_000_000_000) / 80), maxDigit: 99 },
      { value: Math.floor(((34 + 1_000_000_000) % 80) / 10), maxDigit: 7 },
      { value: (34 + 1_000_000_000) % 10, maxDigit: 9 },
    ]);
  });
});
