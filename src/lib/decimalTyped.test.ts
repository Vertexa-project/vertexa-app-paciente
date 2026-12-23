import { describe, expect, it } from "vitest";
import { decimalTyped } from "./decimalTyped";

describe("decimalTyped", () => {
  it.each([["72.4", "72,4"], ["72,4", "72,4"], ["72,", "72,"], ["7a2 kg", "72"], ["72,4,5", "72,45"], ["", ""]])("%s vira %s", (a, b) => expect(decimalTyped(a)).toBe(b));
});
