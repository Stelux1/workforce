import { describe, it, expect, vi } from "vitest";

vi.mock("@/api/base44Client", () => ({ base44: {} }));
const { documentTitleFor, needsCustomTitle } = await import("./documentCategories");

describe("documentTitleFor", () => {
  it("koristi naziv vrste kad vrsta nije Ostalo", () => {
    expect(documentTitleFor({ category: "passport", title: "" }, "en")).toBe("Passport");
    expect(documentTitleFor({ category: "passport" }, "rs")).toBe("Pasoš");
    expect(documentTitleFor({ category: "passport", title: "stari naslov" }, "sk")).toBe("Pas");
  });
  it("vrsta iz baze dobija svoj naziv", () => {
    expect(documentTitleFor({ category: "a1_form" }, "en", [{ code: "a1_form", name: "A1 Form" }])).toBe("A1 Form");
  });
  it("za Ostalo traži uneti naslov", () => {
    expect(needsCustomTitle("other")).toBe(true);
    expect(documentTitleFor({ category: "other", title: "  Potvrda banke " }, "en")).toBe("Potvrda banke");
    expect(documentTitleFor({ category: "other" }, "en")).toBe("");
  });
  it("bez vrste nema naslova", () => {
    expect(documentTitleFor({}, "en")).toBe("");
  });
});
