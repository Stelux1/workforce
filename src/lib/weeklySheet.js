// Podaci za nedeljni PDF jednog radnika (izgled „Teamora_Individual_Weekly_Timesheet_Alternative_Overtime", Luka
// 25.11.2026): svaki projekat ima red Regular i red Overtime po danu. Prekovremeno je isto pravilo kao classifyWeek
// (src/lib/payroll/hours.js): sati radnim danom preko dnevnog praga; vikend i ostalo ostaje u Regular. Prikazuju se
// stvarni sati, bez koeficijenata. Čiste funkcije — ništa se ne čita iz baze.
import { addDays, DAY_FIELDS } from "@/lib/payroll/timesheetDays";

export const MIN_PROJECT_ROWS = 6;
const r2 = (n) => Math.round(n * 100) / 100;
const num = (v) => {
  const n = Number.parseFloat(v);
  return Number.isFinite(n) && n > 0 ? r2(n) : 0;
};
const sum = (arr) => r2(arr.reduce((s, v) => s + v, 0));

/** Redovni i prekovremeni sati jednog reda satnice po danu (pon–ned). */
export function splitDays(row, dailyThreshold = 8) {
  const snapshot = row.rate_snapshot;
  const threshold = Number(snapshot?.daily_regular_hours ?? dailyThreshold);
  const t = threshold > 0 ? threshold : 8;
  const holidays = new Set(snapshot?.holidays || []);
  const recordedDays = row.approval_status === "approved" ? snapshot?.days : row.estimate_days;
  const overtimeByDate = new Map();
  for (const line of recordedDays || []) {
    if (line.code === "prekovremeni") overtimeByDate.set(line.date, (overtimeByDate.get(line.date) || 0) + num(line.hours));
  }
  const regular = [];
  const overtime = [];
  DAY_FIELDS.forEach((f, i) => {
    const h = num(row?.[f]);
    const date = row.week_start ? addDays(row.week_start, i) : "";
    const classified = i < 5 && !holidays.has(date) ? Math.max(0, h - t) : 0;
    const overtimeHours = Array.isArray(recordedDays) ? Math.min(h, overtimeByDate.get(date) || 0) : classified;
    const ot = r2(overtimeHours);
    regular.push(r2(h - ot));
    overtime.push(ot);
  });
  return { regular, overtime };
}

/** Redovi satnice istog radnika i nedelje → projekti + zbirovi po danu. */
export function buildWeeklySheet(rows, { dailyThreshold = 8, projectNumber = () => "" } = {}) {
  const projects = rows.map((row) => {
    const { regular, overtime } = splitDays(row, dailyThreshold);
    return {
      name: row.project || "",
      number: projectNumber(row) || "",
      regular,
      overtime,
      regularTotal: sum(regular),
      overtimeTotal: sum(overtime),
    };
  });
  const byDay = (key) => DAY_FIELDS.map((_, i) => sum(projects.map((p) => p[key][i])));
  const regular = byDay("regular");
  const overtime = byDay("overtime");
  const total = regular.map((v, i) => r2(v + overtime[i]));
  return {
    projects,
    regular,
    overtime,
    total,
    regularTotal: sum(regular),
    overtimeTotal: sum(overtime),
    grandTotal: sum(total),
  };
}

/** Redovi grupisani po radniku i nedelji (jedna strana PDF-a po grupi), redosledom prvog pojavljivanja. */
export function groupByEmployeeWeek(rows) {
  const map = new Map();
  rows.forEach((row) => {
    const key = `${row.employee_id || row.employee_name || ""}|${String(row.week_start || "").slice(0, 10)}`;
    if (!map.has(key)) map.set(key, []);
    map.get(key).push(row);
  });
  return [...map.values()];
}
