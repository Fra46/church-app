import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { isFirstSundayOfMonth, roleAppliesToService } from "./rules";

describe("isFirstSundayOfMonth", () => {
  it("returns true for 2026-02-01 (first Sunday)", () => {
    assert.equal(isFirstSundayOfMonth(new Date("2026-02-01T14:00:00Z")), true);
  });
  it("returns false for 2026-02-08 (second Sunday)", () => {
    assert.equal(isFirstSundayOfMonth(new Date("2026-02-08T14:00:00Z")), false);
  });
  it("returns false for 2026-02-04 (Wednesday)", () => {
    assert.equal(isFirstSundayOfMonth(new Date("2026-02-04T14:00:00Z")), false);
  });
});

describe("roleAppliesToService", () => {
  it("allows Cena del Señor on first Sunday", () => {
    assert.equal(
      roleAppliesToService({
        roleSlug: "cena-del-senor",
        serviceStartsAt: new Date("2026-02-01T14:00:00Z"),
        serviceDayOfWeek: 0,
      }),
      true
    );
  });
  it("blocks Cena del Señor on other Sundays", () => {
    assert.equal(
      roleAppliesToService({
        roleSlug: "cena-del-senor",
        serviceStartsAt: new Date("2026-02-08T14:00:00Z"),
        serviceDayOfWeek: 0,
      }),
      false
    );
  });
  it("blocks Cena del Señor on Wednesday", () => {
    assert.equal(
      roleAppliesToService({
        roleSlug: "cena-del-senor",
        serviceStartsAt: new Date("2026-02-04T19:00:00Z"),
        serviceDayOfWeek: 3,
      }),
      false
    );
  });
  it("allows other roles on any service", () => {
    assert.equal(
      roleAppliesToService({
        roleSlug: "ujieres",
        serviceStartsAt: new Date("2026-02-04T19:00:00Z"),
        serviceDayOfWeek: 3,
      }),
      true
    );
  });
});
