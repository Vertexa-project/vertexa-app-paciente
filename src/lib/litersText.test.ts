import { expect, it } from "vitest";
import { litersText, WATER_GOAL_LITERS, WATER_INCREMENT_LITERS } from "@/lib/hydrationMath";

it("litros com vírgula", () => {
  expect([0, WATER_INCREMENT_LITERS, WATER_GOAL_LITERS].map(litersText)).toEqual(["0", "0,25", "2,5"]);
});
