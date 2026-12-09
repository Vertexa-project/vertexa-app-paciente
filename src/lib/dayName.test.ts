import { describe, expect, it } from "vitest";
import { tidyDayName } from "./dayName";

describe("tidyDayName", () => {
  it("colapsa '· ·', tira separador das pontas, mantém um só e é idempotente", () => {
    expect(tidyDayName("Dia 1 · · Segunda")).toBe("Dia 1 · Segunda");
    expect(tidyDayName("Dia 1 ·· Segunda")).toBe("Dia 1 · Segunda");
    expect(tidyDayName("· Segunda ·")).toBe("Segunda");
    expect(tidyDayName("Dia 1 · Segunda")).toBe("Dia 1 · Segunda");
    expect(tidyDayName(tidyDayName("A · · · B"))).toBe("A · B");
    expect(tidyDayName(null)).toBe("");
  });
});
