// Nedeljni PDF satnice jednog radnika. Izgled po uzorku „Teamora_Individual_Weekly_Timesheet_Alternative_Overtime"
// (Luka, 25.11.2026): naslov WEEKLY TIMESHEET + period i nedelja, firma desno, Employee / Designation / Reference,
// tabela do 6 projekata sa redovima Regular i Overtime po danu, zbirovi, tri potpisa i podnožje sa referencom.
// Jedna strana = jedan radnik u jednoj nedelji (svi njegovi projekti te nedelje). Podela na prekovremeno:
// src/lib/weeklySheet.js. Podaci firme iz Podešavanja → Podaci firme (company_settings, D18); bez njih nema zaglavlja
// firme ni izmišljenog teksta. PDF se otvara u novom prozoru radi štampe ili čuvanja (src/lib/pdfWindow.js).
import jsPDF from "jspdf";
import { addDays, getISOWeek, getISOWeekYear, parseISO } from "date-fns";
import { applyPdfFonts, loadCompanyForPdf, loadPdfFonts } from "@/lib/companyPdf";
import { MONTH_LABELS } from "@/lib/timesheetReport";
import { buildWeeklySheet, groupByEmployeeWeek, MIN_PROJECT_ROWS } from "@/lib/weeklySheet";
import { showPdf } from "@/lib/pdfWindow";

const LABELS = {
  en: {
    title: "WEEKLY TIMESHEET",
    week: "Week",
    employeeName: "Employee name",
    designation: "Designation",
    reference: "Reference ID",
    no: "No.",
    location: "Location / Project",
    projectNo: "Project No.",
    hoursType: "Hours type",
    regular: "Regular",
    overtime: "Overtime",
    total: "Total / h",
    days: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"],
    totalRegular: "Total regular hours",
    totalOvertime: "Total overtime hours",
    totalWorking: "TOTAL WORKING HOURS",
    note: "Total working hours include overtime. All figures represent actual hours, without rate multipliers.",
    employee: "Employee",
    contractor: "Contractor",
    client: "Client",
    signatureDate: "Signature / Date",
  },
  rs: {
    title: "NEDELJNA EVIDENCIJA SATI",
    week: "Nedelja",
    employeeName: "Ime zaposlenog",
    designation: "Radno mesto",
    reference: "Referenca",
    no: "Br.",
    location: "Lokacija / Projekat",
    projectNo: "Br. projekta",
    hoursType: "Vrsta sati",
    regular: "Redovni",
    overtime: "Prekovremeni",
    total: "Ukupno / h",
    days: ["Pon", "Uto", "Sre", "Čet", "Pet", "Sub", "Ned"],
    totalRegular: "Ukupno redovnih sati",
    totalOvertime: "Ukupno prekovremenih sati",
    totalWorking: "UKUPNO RADNIH SATI",
    note: "Ukupni radni sati uključuju prekovremene. Svi brojevi su stvarni sati, bez koeficijenata.",
    employee: "Zaposleni",
    contractor: "Izvođač radova",
    client: "Naručilac",
    signatureDate: "Potpis / Datum",
  },
  sk: {
    title: "TÝŽDENNÝ VÝKAZ",
    week: "Týždeň",
    employeeName: "Meno zamestnanca",
    designation: "Pozícia",
    reference: "Referenčné ID",
    no: "Č.",
    location: "Miesto / Projekt",
    projectNo: "Č. projektu",
    hoursType: "Druh hodín",
    regular: "Riadne",
    overtime: "Nadčas",
    total: "Spolu / h",
    days: ["Po", "Ut", "St", "Št", "Pi", "So", "Ne"],
    totalRegular: "Riadne hodiny spolu",
    totalOvertime: "Nadčasové hodiny spolu",
    totalWorking: "ODPRACOVANÉ HODINY SPOLU",
    note: "Odpracované hodiny zahŕňajú nadčasy. Všetky údaje sú skutočné hodiny, bez koeficientov.",
    employee: "Zamestnanec",
    contractor: "Dodávateľ",
    client: "Klient",
    signatureDate: "Podpis / dátum",
  },
};

const C = {
  brand: [92, 45, 170],
  ink: [33, 33, 43],
  muted: [110, 112, 122],
  faint: [160, 162, 170],
  grid: [205, 205, 212],
  strong: [95, 95, 105],
};

const fmt = (v) => (Number.isInteger(v) ? String(v) : String(Math.round(v * 100) / 100));
const fmt1 = (v) => v.toFixed(1);

/** „23–29 November 2026", „30 November – 6 December 2026", „29 December 2026 – 4 January 2027". */
export function weekRangeLabel(monday, lang = "en") {
  const months = MONTH_LABELS[lang] || MONTH_LABELS.en;
  const sunday = addDays(monday, 6);
  const [d1, m1, y1] = [monday.getDate(), monday.getMonth(), monday.getFullYear()];
  const [d2, m2, y2] = [sunday.getDate(), sunday.getMonth(), sunday.getFullYear()];
  if (y1 !== y2) return `${d1} ${months[m1]} ${y1} – ${d2} ${months[m2]} ${y2}`;
  if (m1 !== m2) return `${d1} ${months[m1]} – ${d2} ${months[m2]} ${y2}`;
  return `${d1}–${d2} ${months[m2]} ${y2}`;
}

function renderSheet(doc, rows, { emp, company, lang, font, pageWeekDate, projectNumber, dailyThreshold }) {
  const L = LABELS[lang] || LABELS.en;
  const first = rows[0];
  const monday = first.week_start ? parseISO(first.week_start) : pageWeekDate;
  const isoWeek = getISOWeek(monday);
  const isoYear = getISOWeekYear(monday);
  const baseRef = `${isoYear}W${String(isoWeek).padStart(2, "0")}-${emp?.employee_id || "???"}`;
  const ref = rows.length === 1 ? first.week_ref || baseRef : baseRef;
  const sheet = buildWeeklySheet(rows, { dailyThreshold, projectNumber });
  const clientNames = [...new Set(rows.map((r) => r.client_name).filter(Boolean))].join(", ");

  const W = doc.internal.pageSize.getWidth();
  const H = doc.internal.pageSize.getHeight();
  const ML = 12;
  const MR = 12;
  const CW = W - ML - MR;

  const setF = (bold, size, color = C.ink) => {
    doc.setFont(font, bold ? "bold" : "normal");
    doc.setFontSize(size);
    doc.setTextColor(...color);
  };
  const line = (x1, y1, x2, y2, color = C.grid, w = 0.2) => {
    doc.setDrawColor(...color);
    doc.setLineWidth(w);
    doc.line(x1, y1, x2, y2);
  };
  const fit = (txt, maxW) => {
    let s = String(txt ?? "");
    if (doc.getTextWidth(s) <= maxW) return s;
    while (s.length > 1 && doc.getTextWidth(s + "…") > maxW) s = s.slice(0, -1);
    return s + "…";
  };

  // ── zaglavlje ──
  setF(true, 21, C.brand);
  doc.text(L.title, ML, 20);
  setF(false, 10, C.muted);
  doc.text(`${weekRangeLabel(monday, lang)}  |  ${L.week} ${isoWeek}`, ML, 27);
  if (company) {
    setF(true, 12.5, C.ink);
    doc.text(company.name || "", W - MR, 18.5, { align: "right" });
    setF(false, 8, C.muted);
    (company.lines || []).slice(0, 2).forEach((l, i) => doc.text(l, W - MR, 24 + i * 4, { align: "right" }));
  }
  line(ML, 31, W - MR, 31, C.strong, 0.3);

  // ── podaci o radniku ──
  const fx = [ML, ML + CW * 0.3, ML + CW * 0.6];
  const field = (x, label, value, w) => {
    setF(true, 7.5, C.muted);
    doc.text(label.toUpperCase(), x, 39);
    if (value) {
      setF(true, 11.5, C.ink);
      doc.text(fit(value, w), x, 46);
    } else {
      line(x, 47.5, x + w, 47.5, C.grid, 0.25);
    }
  };
  field(fx[0], L.employeeName, first.employee_name || [emp?.first_name, emp?.last_name].filter(Boolean).join(" "), CW * 0.28);
  field(fx[1], L.designation, emp?.position || "", CW * 0.28);
  field(fx[2], L.reference, ref, CW * 0.4);

  // ── tabela ──
  const NO_W = 11;
  const LOC_W = 64;
  const PNO_W = 34;
  const TYPE_W = 34;
  const TOT_W = 25;
  const DAY_W = (CW - NO_W - LOC_W - PNO_W - TYPE_W - TOT_W) / 7;
  const xLoc = ML + NO_W;
  const xPno = xLoc + LOC_W;
  const xType = xPno + PNO_W;
  const xDays = xType + TYPE_W;
  const xTot = xDays + DAY_W * 7;
  const dayX = (i) => xDays + i * DAY_W;

  const top = 54;
  const headH = 11;
  const nRows = Math.max(MIN_PROJECT_ROWS, sheet.projects.length);
  const subH = nRows <= MIN_PROJECT_ROWS ? 5.8 : Math.max(4.4, (5.8 * 2 * MIN_PROJECT_ROWS) / (2 * nRows));
  const totH = 6.6;
  let y = top;

  // zaglavlje tabele
  setF(true, 8.5, C.ink);
  doc.text(L.no, ML + NO_W / 2, y + headH / 2 + 1.3, { align: "center" });
  doc.text(L.location, xLoc + 2.5, y + headH / 2 + 1.3);
  doc.text(L.projectNo, xPno + 2.5, y + headH / 2 + 1.3);
  doc.text(L.hoursType, xType + 2.5, y + headH / 2 + 1.3);
  L.days.forEach((d, i) => {
    setF(true, 8.5, C.ink);
    doc.text(d, dayX(i) + DAY_W / 2, y + 4.6, { align: "center" });
    setF(false, 7, C.muted);
    const dd = addDays(monday, i);
    doc.text(`${String(dd.getDate()).padStart(2, "0")}/${String(dd.getMonth() + 1).padStart(2, "0")}`, dayX(i) + DAY_W / 2, y + 8.6, { align: "center" });
  });
  setF(true, 8.5, C.ink);
  doc.text(L.total, xTot + TOT_W / 2, y + headH / 2 + 1.3, { align: "center" });
  y += headH;
  line(ML, y, W - MR, y, C.strong, 0.3);

  // projekti
  for (let r = 0; r < nRows; r++) {
    const p = sheet.projects[r];
    const blockTop = y;
    [["regular", L.regular, false], ["overtime", L.overtime, true]].forEach(([key, label, bold], k) => {
      setF(bold, 8, C.ink);
      doc.text(label, xType + 2.5, y + subH / 2 + 1.2);
      if (p) {
        p[key].forEach((v, i) => {
          if (!v) return;
          setF(bold, 8.5, C.ink);
          doc.text(fmt(v), dayX(i) + DAY_W / 2, y + subH / 2 + 1.3, { align: "center" });
        });
        const tot = key === "regular" ? p.regularTotal : p.overtimeTotal;
        if (tot || key === "regular") {
          setF(true, 9, C.ink);
          doc.text(fmt1(tot), xTot + TOT_W / 2, y + subH / 2 + 1.3, { align: "center" });
        }
      }
      y += subH;
      if (k === 0) line(xType, y, W - MR, y, C.grid, 0.15);
    });
    const mid = blockTop + subH + 1.3;
    setF(false, 8.5, C.ink);
    doc.text(String(r + 1), ML + NO_W / 2, mid, { align: "center" });
    if (p) {
      setF(true, 9, C.ink);
      doc.text(fit(p.name, LOC_W - 5), xLoc + 2.5, mid);
      setF(false, 8.5, C.ink);
      doc.text(fit(p.number, PNO_W - 5), xPno + 2.5, mid);
    }
    line(ML, y, W - MR, y, C.strong, 0.25);
  }
  const bodyBottom = y;

  // zbirovi
  const totalRow = (label, values, total, { bold = false, strong = false } = {}) => {
    setF(true, strong ? 8.8 : 8.3, C.ink);
    doc.text(label, ML + 2.5, y + totH / 2 + 1.3);
    values.forEach((v, i) => {
      setF(bold || strong, 8.5, v ? C.ink : C.muted);
      doc.text(v ? fmt(v) : "–", dayX(i) + DAY_W / 2, y + totH / 2 + 1.3, { align: "center" });
    });
    setF(true, strong ? 10 : 9.5, C.ink);
    doc.text(fmt1(total), xTot + TOT_W / 2, y + totH / 2 + 1.4, { align: "center" });
    y += totH;
    line(ML, y, W - MR, y, strong ? C.strong : C.grid, strong ? 0.3 : 0.2);
  };
  totalRow(L.totalRegular, sheet.regular, sheet.regularTotal);
  totalRow(L.totalOvertime, sheet.overtime, sheet.overtimeTotal, { bold: true });
  totalRow(L.totalWorking, sheet.total, sheet.grandTotal, { strong: true });

  // vertikalne linije i okvir
  [xLoc, xPno, xType].forEach((x) => line(x, top, x, bodyBottom, C.grid, 0.2));
  [...Array(7).keys()].forEach((i) => line(dayX(i), top, dayX(i), y, i === 0 ? C.strong : C.grid, i === 0 ? 0.25 : 0.2));
  line(xTot, top, xTot, y, C.strong, 0.25);
  doc.setDrawColor(...C.strong);
  doc.setLineWidth(0.35);
  doc.rect(ML, top, CW, y - top, "S");

  // napomena i potpisi (nova strana kad tabela ima mnogo projekata)
  if (y > H - 52) {
    doc.addPage();
    y = 16;
  }
  setF(false, 7.8, C.muted);
  doc.text(L.note, ML, y + 5.5);
  y += 13;

  const gap = 8;
  const sigW = (CW - 2 * gap) / 3;
  const sig = (i, label, name, sub) => {
    const x = ML + i * (sigW + gap);
    setF(true, 9.5, C.ink);
    doc.text(label, x, y);
    setF(false, 8.5, C.ink);
    if (name) doc.text(fit(name, sigW), x, y + 5);
    if (sub) {
      setF(false, 7.3, C.muted);
      doc.text(fit(sub, sigW), x, y + 9);
    }
    line(x, y + 19, x + sigW, y + 19, C.strong, 0.25);
    setF(false, 7.3, C.muted);
    doc.text(L.signatureDate, x, y + 23.5);
  };
  sig(0, L.employee, first.employee_name || "", "");
  sig(1, L.contractor, company?.name || "", company?.city || "");
  sig(2, L.client, clientNames, "");

  // podnožje
  line(ML, H - 10, W - MR, H - 10, C.grid, 0.25);
  setF(false, 7.5, C.muted);
  doc.text(["Teamora", company?.name].filter(Boolean).join("  /  "), ML, H - 5.5);
  doc.text(`Ref: ${ref}`, W - MR, H - 5.5, { align: "right" });
}

/**
 * @param rows       redovi satnice (svaki red = radnik × projekat × nedelja); grupišu se po radniku i nedelji
 * @param opts.win   prozor otvoren na klik (preparePdfWindow) — PDF se u njemu prikazuje
 * @param opts.dailyThreshold  dnevni prag iz work_rules (podrazumevano 8)
 * @returns true kad je PDF prikazan u prozoru, false kad je preuzet
 */
export async function exportTimesheetPDF(rows, employees, weekDate, filename, lang = "en", projects = [], opts = {}) {
  const [company, fonts] = await Promise.all([loadCompanyForPdf(), loadPdfFonts()]);
  const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
  const font = applyPdfFonts(doc, fonts);
  const projectNumber = (row) => projects.find((p) => p.id === row.project_id)?.project_number || "";

  groupByEmployeeWeek(rows).forEach((group, idx) => {
    if (idx > 0) doc.addPage();
    const emp = employees.find((e) => e.id === group[0].employee_id);
    renderSheet(doc, group, {
      emp, company, lang, font, pageWeekDate: weekDate, projectNumber, dailyThreshold: opts.dailyThreshold,
    });
  });

  return showPdf(doc, filename, opts.win);
}
