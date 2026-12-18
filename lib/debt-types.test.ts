import { describe, expect, it } from "vitest";
import { DEBT_TYPES, DEFAULT_DEBT_TYPE, interestTypeOf } from "./debt-types";

describe("the types of debt", () => {
  // The table of issue #47, in the order of the menu.
  it("lists each type in menu order, with the interest type that the plan uses for it", () => {
    expect(DEBT_TYPES.map((type) => [type, interestTypeOf(type)])).toEqual([
      ["creditCard", "compounds-daily"],
      ["storeCard", "compounds-daily"],
      ["carLoan", "simple-daily"],
      ["studentLoan", "simple-daily"],
      ["personalLoan", "simple-daily"],
      ["mortgage", "simple-daily"],
      ["otherLoan", "simple-daily"],
    ]);
  });

  // A new debt in the form starts with daily compound interest, so the two must agree.
  it("starts a new debt as a credit card, which compounds daily", () => {
    expect(DEFAULT_DEBT_TYPE).toBe("creditCard");
    expect(interestTypeOf(DEFAULT_DEBT_TYPE)).toBe("compounds-daily");
  });
});
