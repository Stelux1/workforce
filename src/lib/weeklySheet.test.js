import { describe, it, expect } from "vitest";
import { buildWeeklySheet, groupByEmployeeWeek, splitDays } from "./weeklySheet";

const row = (h, extra = {}) => ({
  mon_hours: h[0], tue_hours: h[1], wed_hours: h[2], thu_hours: h[3], fri_hours: h[4], sat_hours: h[5], sun_hours: h[6], ...extra,
});

describe("nedeljni PDF — Regular / Overtime", () => {
  it("radnim danom preko praga je prekovremeno, vikend ostaje redovno", () => {
    expect(splitDays(row([8, 10, 8, 10, 8, 9, 0]), 8)).toEqual({
      regular: [8, 8, 8, 8, 8, 9, 0],
      overtime: [0, 2, 0, 2, 0, 0, 0],
    });
  });
  it("zbirovi kao na uzorku (40 + 4 = 44)", () => {
    const s = buildWeeklySheet([row([8, 10, 8, 10, 8, 0, 0], { project: "INEOS Project ONE" })], { projectNumber: () => "MS26003" });
    expect(s.projects[0]).toMatchObject({ name: "INEOS Project ONE", number: "MS26003", regularTotal: 40, overtimeTotal: 4 });
    expect(s.total).toEqual([8, 10, 8, 10, 8, 0, 0]);
    expect([s.regularTotal, s.overtimeTotal, s.grandTotal]).toEqual([40, 4, 44]);
  });
  it("više projekata se sabira po danu; prag iz pravila rada", () => {
    const s = buildWeeklySheet([row([4, 4, "", null, 0, 0, 0]), row([4, 5, 7.5, 0, 0, 0, 0])], { dailyThreshold: 7.5 });
    expect(s.projects[1].overtime).toEqual([0, 0, 0, 0, 0, 0, 0]);
    expect(s.regular).toEqual([8, 9, 7.5, 0, 0, 0, 0]);
    expect(s.grandTotal).toBe(24.5);
  });
  it("koristi snimljene prekovremene sate i ne preklasifikuje odobreni praznik", () => {
    const approved = row([10, 10], {
      week_start: "2026-11-23", approval_status: "approved",
      rate_snapshot: { days: [
        { date: "2026-11-23", code: "praznik", hours: 10 },
        { date: "2026-11-24", code: "redovni", hours: 9 },
        { date: "2026-11-24", code: "prekovremeni", hours: 1 },
      ] },
    });
    expect(splitDays(approved, 8)).toMatchObject({ overtime: [0, 1, 0, 0, 0, 0, 0] });
  });
  it("jedna strana po radniku i nedelji", () => {
    const g = groupByEmployeeWeek([
      { employee_id: "a", week_start: "2026-11-23", project: "P1" },
      { employee_id: "b", week_start: "2026-11-23", project: "P1" },
      { employee_id: "a", week_start: "2026-11-23", project: "P2" },
      { employee_id: "a", week_start: "2026-11-16", project: "P1" },
    ]);
    expect(g.map((x) => x.map((r) => `${r.employee_id}${r.project}`))).toEqual([["aP1", "aP2"], ["bP1"], ["aP1"]]);
  });
});
