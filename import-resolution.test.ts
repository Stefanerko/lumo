import { expect, test } from "bun:test";
import { normalizeImportedResolution, parseStrictResolution } from "./parse.ts";

test("AdsPower-style resolutions are normalised before strict validation", () => {
  for (const [input, expected] of [
    ["1920_1080", "1920x1080"], ["1920 x 1080", "1920x1080"], ["1920,1080", "1920x1080"],
    ["1920*1080", "1920x1080"], ["1920x1080", "1920x1080"], ["1920 1080", "1920x1080"],
  ] as const) expect(normalizeImportedResolution(input)).toBe(expected);
});

test("words such as Default or Real mean no fixed size", () => {
  for (const word of ["Default", "Real", "Auto", "Custom", "-", "null", ""]) expect(normalizeImportedResolution(word)).toBe("");
});

test("numbers that are out of range are still rejected", () => {
  expect(() => parseStrictResolution(normalizeImportedResolution("100_100"))).toThrow("invalid resolution");
  expect(() => parseStrictResolution(normalizeImportedResolution("1920"))).toThrow("invalid resolution");
});
