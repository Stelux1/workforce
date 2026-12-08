import jsPDF from "jspdf";
import * as XLSX from "xlsx";
import { format } from "date-fns";
import { WEEKDAY_LABELS, formatHours } from "@/lib/timesheetReport";
import { showPdf } from "@/lib/pdfWindow";

const DEJAVU = {
  normal: "https://cdn.jsdelivr.net/npm/dejavu-fonts-ttf@2.37.3/ttf/DejaVuSans.ttf",
  bold: "https://cdn.jsdelivr.net/npm/dejavu-fonts-ttf@2.37.3/ttf/DejaVuSans-Bold.ttf",
};

async function fetchBase64(url) {
  try {
    const res = await fetch(url);
    const buf = await res.arrayBuffer();
    const bytes = new Uint8Array(buf);
    let binary = "";
    for (let i = 0; i < bytes.byteLength; i++) binary += String.fromCharCode(bytes[i]);
    return btoa(binary);
  } catch {
    return null;
  }
}

const num = (v) => (v === null || v === undefined ? null : Math.round(v * 100) / 100);
const pdfCell = (v) => (v === null || v === undefined ? "" : formatHours(v));

/* ─────────────────────────  EXCEL  ───────────────────────── */

export function exportReportExcel({ report, columns, headGroups, viewMode, meta }) {
  const L = meta.labels;
  const rows = [];

  rows.push([L.reportTitle]);
  rows.push([L.vendor, meta.vendorLabel]);
  rows.push([L.range, meta.periodLabel]);
  rows.push([L.generated, meta.generatedAt]);
  rows.push([]);

  if (viewMode === "daily") {
    const groupRow = [L.no, L.employee, L.total];
    headGroups.forEach((g) => {
      groupRow.push(`${L.week}${String(g.isoWeek).padStart(2, "0")}`);
      for (let i = 1; i < g.dates.length; i++) groupRow.push("");
    });
    const dateRow = ["", "", ""];
    columns.forEach((c) => dateRow.push(`${WEEKDAY_LABELS.en[c.dow]} ${format(c.date, "dd.MM")}`));
    rows.push(groupRow);
    rows.push(dateRow);
  } else {
    const header = [L.no, L.employee, L.total];
    columns.forEach((c) =>
      header.push(
        `${L.week}${String(c.isoWeek).padStart(2, "0")} (${format(c.dates[0].date, "dd.MM")}-${format(c.dates[c.dates.length - 1].date, "dd.MM")})`
      )
    );
    rows.push(header);
  }

  report.vendorGroups.forEach((g) => {
    rows.push([g.vendor || L.noVendor]);
    g.rows.forEach((r) => rows.push([r.number || "", r.name, num(r.total), ...r.cells.map(num)]));
    rows.push(["", `${L.subtotal} — ${g.vendor || L.noVendor}`, num(g.total), ...g.columnTotals.map(num)]);
    rows.push([]);
  });

  rows.push(["", L.grandTotal, num(report.grandTotal), ...report.columnTotals.map(num)]);

  const sheet = XLSX.utils.aoa_to_sheet(rows);
  sheet["!cols"] = [
    { wch: 12 },
    { wch: 34 },
    { wch: 12 },
    ...columns.map(() => ({ wch: viewMode === "daily" ? 8 : 14 })),
  ];

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, sheet, "Timesheets");
  XLSX.writeFile(wb, meta.filename);
}

/* ─────────────────────────  PDF  ───────────────────────── */
// Izgled po uzorku „Teamora_Timesheet_Report.pdf" (Luka, 25.11.2026): A4 položeno, zaglavlje Teamora | Timesheet Report,
// ID · Employee · dani po nedeljama · Total hours desno, osenčen vikend, grupe po firmi sa međuzbirom, legenda i broj strane.
// PDF se otvara u novom prozoru (src/lib/pdfWindow.js) radi štampe ili čuvanja.

const DAY2 = {
  en: ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"],
  rs: ["Po", "Ut", "Sr", "Če", "Pe", "Su", "Ne"],
  sk: ["Po", "Ut", "St", "Št", "Pi", "So", "Ne"],
};

const C = {
  brand: [92, 45, 170],
  ink: [33, 33, 43],
  muted: [110, 112, 122],
  faint: [150, 152, 160],
  grid: [221, 221, 227],
  week: [150, 150, 160],
  border: [120, 120, 130],
  weekend: [242, 242, 245],
};

export async function loadPdfFonts(doc) {
  const [nrm, bld] = await Promise.all([fetchBase64(DEJAVU.normal), fetchBase64(DEJAVU.bold)]);
  if (!nrm || !bld) return "helvetica";
  doc.addFileToVFS("DejaVuSans.ttf", nrm);
  doc.addFont("DejaVuSans.ttf", "DejaVuSans", "normal");
  doc.addFileToVFS("DejaVuSans-Bold.ttf", bld);
  doc.addFont("DejaVuSans-Bold.ttf", "DejaVuSans", "bold");
  return "DejaVuSans";
}

export async function exportReportPDF({ report, columns, viewMode, meta, win }) {
  const L = meta.labels;
  const lang = ["rs", "sk"].includes(meta.lang) ? meta.lang : "en";
  const days = DAY2[lang];
  const daily = viewMode === "daily";

  const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
  const font = await loadPdfFonts(doc);

  const W = doc.internal.pageSize.getWidth();
  const H = doc.internal.pageSize.getHeight();
  const ML = 10;
  const MR = 10;
  const FOOT = 14; // prostor za podnožje strane
  const tableW = W - ML - MR;

  const ID_W = 17;
  const TOTAL_W = 16;
  const NAME_MIN = 36;
  const COL_MIN = daily ? 6.8 : 14;
  const COL_MAX = daily ? 12 : 30;
  const avail = tableW - ID_W - TOTAL_W - NAME_MIN;
  const perPage = Math.max(1, Math.floor(avail / COL_MIN));

  const chunks = [];
  for (let i = 0; i < columns.length; i += perPage) chunks.push(columns.slice(i, i + perPage));
  if (chunks.length === 0) chunks.push([]);

  const setF = (bold, size, color = C.ink) => {
    doc.setFont(font, bold ? "bold" : "normal");
    doc.setFontSize(size);
    doc.setTextColor(...color);
  };
  const line = (x1, y1, x2, y2, color, w) => {
    doc.setDrawColor(...color);
    doc.setLineWidth(w);
    doc.line(x1, y1, x2, y2);
  };
  const fit = (txt, maxW, bold, size) => {
    let str = String(txt ?? "");
    setF(bold, size);
    if (doc.getTextWidth(str) <= maxW) return str;
    while (str.length > 1 && doc.getTextWidth(str + "…") > maxW) str = str.slice(0, -1);
    return str + "…";
  };
  const hours = (v) => (v === null || v === undefined || v === 0 ? null : formatHours(v));

  // Geometrija trenutnog dela kolona (chunk).
  let chunk = [];
  let colW = COL_MIN;
  let nameW = NAME_MIN;
  let xCols = 0;
  let xTotal = 0;
  const layout = (ch) => {
    chunk = ch;
    const n = Math.max(1, ch.length);
    colW = Math.min(COL_MAX, Math.max(COL_MIN, (tableW - ID_W - TOTAL_W - NAME_MIN) / n));
    nameW = tableW - ID_W - TOTAL_W - colW * ch.length;
    xCols = ML + ID_W + nameW;
    xTotal = xCols + colW * ch.length;
  };
  const colX = (i) => xCols + i * colW;
  const weekStartsAt = (i) => i > 0 && (chunk[i].isoWeek !== chunk[i - 1].isoWeek || chunk[i].isoYear !== chunk[i - 1].isoYear);

  let y = 0;
  let tableTop = 0;
  let segments = []; // [y0, y1] delovi tabele sa vertikalnim linijama (redovi grupa ih nemaju)
  let segStart = null;

  const drawDocHeader = () => {
    const top = 10;
    setF(true, 19, C.brand);
    doc.text("Teamora", ML, top + 7);
    const bw = doc.getTextWidth("Teamora");
    setF(true, 19, C.ink);
    doc.text(`  |  ${L.pdfName}`, ML + bw, top + 7);
    setF(false, 8, C.muted);
    doc.text(`${L.generated}: ${meta.generatedAt}`, W - MR, top + 14, { align: "right" });
    setF(true, 10.5, C.ink);
    doc.text(`${L.range}: ${meta.periodLabel}`, ML, top + 14);
    setF(false, 9, C.ink);
    doc.text(`${L.vendor}: ${meta.vendorLabel}`, ML, top + 20);
    doc.text(`${L.project}: ${meta.projectLabel}`, W - MR, top + 20, { align: "right" });
    line(ML, top + 23.5, W - MR, top + 23.5, C.faint, 0.3);
    y = top + 30;
  };

  const drawTableHeader = () => {
    tableTop = y;
    const h1 = daily ? 8 : 0;
    const h2 = daily ? 9 : 12;
    const hh = h1 + h2;
    // vikend senka u zaglavlju
    if (daily) {
      chunk.forEach((c, i) => {
        if (!c.isWeekend) return;
        doc.setFillColor(...C.weekend);
        doc.rect(colX(i), y + h1, colW, h2, "F");
      });
    }
    setF(true, 8.5, C.ink);
    doc.text(L.idCol, ML + 2, y + hh / 2 + 1.2);
    doc.text(L.employee, ML + ID_W + 2.5, y + hh / 2 + 1.2);
    setF(true, 8.5, C.ink);
    doc.text(L.totalCol, xTotal + TOTAL_W / 2, y + hh / 2 - 0.4, { align: "center" });
    setF(false, 7.5, C.muted);
    doc.text(L.hoursCol, xTotal + TOTAL_W / 2, y + hh / 2 + 3.4, { align: "center" });

    if (daily) {
      // nedelje
      let i = 0;
      while (i < chunk.length) {
        let n = 1;
        while (i + n < chunk.length && !weekStartsAt(i + n)) n += 1;
        setF(true, 9, C.ink);
        doc.text(`${L.week}${String(chunk[i].isoWeek).padStart(2, "0")}`, colX(i) + (n * colW) / 2, y + 5.5, { align: "center" });
        i += n;
      }
      line(xCols, y + h1, xTotal, y + h1, C.grid, 0.2);
      chunk.forEach((c, k) => {
        const cx = colX(k) + colW / 2;
        setF(false, 6.3, C.muted);
        doc.text(days[c.dow], cx, y + h1 + 3.4, { align: "center" });
        setF(true, 8, C.ink);
        doc.text(format(c.date, "dd"), cx, y + h1 + 7.4, { align: "center" });
      });
    } else {
      chunk.forEach((c, k) => {
        const cx = colX(k) + colW / 2;
        setF(true, 8.5, C.ink);
        doc.text(`${L.week}${String(c.isoWeek).padStart(2, "0")}`, cx, y + 5, { align: "center" });
        setF(false, 6.3, C.muted);
        const first = c.dates[0].date;
        const last = c.dates[c.dates.length - 1].date;
        doc.text(`${format(first, "dd.MM")}–${format(last, "dd.MM")}`, cx, y + 9, { align: "center" });
      });
    }
    // vertikale zaglavlja (dani samo u donjem redu, nedelje kroz oba)
    line(ML + ID_W, y, ML + ID_W, y + hh, C.grid, 0.2);
    line(xCols, y, xCols, y + hh, C.border, 0.3);
    chunk.forEach((_, k) => {
      if (k === 0) return;
      if (!daily || weekStartsAt(k)) line(colX(k), y, colX(k), y + hh, C.week, 0.3);
      else line(colX(k), y + h1, colX(k), y + hh, C.grid, 0.2);
    });
    line(xTotal, y, xTotal, y + hh, C.border, 0.3);
    y += hh;
    line(ML, y, W - MR, y, C.border, 0.35);
    segStart = null;
  };

  const openSeg = () => { if (segStart === null) segStart = y; };
  const closeSeg = () => {
    if (segStart !== null && y > segStart) segments.push([segStart, y]);
    segStart = null;
  };

  const finishTable = () => {
    closeSeg();
    segments.forEach(([a, b]) => {
      line(xCols, a, xCols, b, C.border, 0.3);
      chunk.forEach((_, k) => {
        if (k === 0) return;
        if (daily && !weekStartsAt(k)) line(colX(k), a, colX(k), b, C.grid, 0.2);
        else line(colX(k), a, colX(k), b, C.week, 0.3);
      });
      line(xTotal, a, xTotal, b, C.border, 0.3);
    });
    segments = [];
    doc.setDrawColor(...C.border);
    doc.setLineWidth(0.35);
    doc.rect(ML, tableTop, tableW, y - tableTop, "S");
  };

  const ensure = (h) => {
    if (y + h <= H - FOOT - 2) return;
    finishTable();
    doc.addPage();
    drawDocHeader();
    drawTableHeader();
  };

  const weekendShade = (h) => {
    if (!daily) return;
    chunk.forEach((c, i) => {
      if (!c.isWeekend) return;
      doc.setFillColor(...C.weekend);
      doc.rect(colX(i), y, colW, h, "F");
    });
  };

  const drawValues = (cells, total, h, bold) => {
    chunk.forEach((_, i) => {
      const v = hours(cells[i]);
      const cx = colX(i) + colW / 2;
      if (v === null) {
        setF(false, 7, C.faint);
        doc.text("–", cx, y + h / 2 + 1.2, { align: "center" });
      } else {
        setF(bold, 7.8, C.ink);
        doc.text(v, cx, y + h / 2 + 1.3, { align: "center" });
      }
    });
    setF(true, bold ? 10 : 9.5, C.ink);
    doc.text(hours(total) ?? "–", xTotal + TOTAL_W / 2, y + h / 2 + 1.5, { align: "center" });
  };

  const drawGroupHeader = (g) => {
    const h = 9;
    ensure(h + 8);
    closeSeg();
    setF(true, 8.8, C.ink);
    const name = (g.vendor || L.noVendor).toUpperCase();
    doc.text(fit(`${name}  /  ${g.employeeCount} ${g.employeeCount === 1 ? L.workerWord : L.workersWord}`, tableW - 4, true, 8.8), ML + 2.5, y + 6);
    y += h;
    line(ML, y, W - MR, y, C.grid, 0.2);
  };

  const drawEmployee = (r, cellsOffset) => {
    const h = 8;
    ensure(h);
    openSeg();
    weekendShade(h);
    setF(false, 7, C.muted);
    doc.text(fit(r.number || "", ID_W - 3, false, 7), ML + 2, y + h / 2 + 1.2);
    setF(false, 8.5, C.ink);
    doc.text(fit(r.name, nameW - 4, false, 8.5), ML + ID_W + 2.5, y + h / 2 + 1.3);
    drawValues(r.cells.slice(cellsOffset, cellsOffset + chunk.length), r.total, h, false);
    line(ML + ID_W, y, ML + ID_W, y + h, C.grid, 0.2); // ID | Employee samo u redovima radnika
    y += h;
    line(ML, y, W - MR, y, C.grid, 0.2);
  };

  const drawTotalRow = (label, cells, total, cellsOffset, { grand = false } = {}) => {
    const h = grand ? 10 : 8;
    ensure(h);
    if (grand) line(ML, y, W - MR, y, C.border, 0.35);
    openSeg();
    weekendShade(h);
    setF(true, grand ? 9.5 : 8.8, C.ink);
    doc.text(label, ML + 2, y + h / 2 + 1.4);
    drawValues(cells.slice(cellsOffset, cellsOffset + chunk.length), total, h, true);
    y += h;
    line(ML, y, W - MR, y, grand ? C.border : C.week, grand ? 0.35 : 0.3);
  };

  const workers = report.vendorGroups.reduce((s, g) => s + (g.employeeCount || 0), 0);

  let offset = 0;
  chunks.forEach((ch, ci) => {
    if (ci > 0) doc.addPage();
    layout(ch);
    drawDocHeader();
    drawTableHeader();
    report.vendorGroups.forEach((g) => {
      drawGroupHeader(g);
      g.rows.forEach((r) => drawEmployee(r, offset));
      drawTotalRow(L.subtotal, g.columnTotals, g.total, offset);
    });
    drawTotalRow(L.grandTotal, report.columnTotals, report.grandTotal, offset, { grand: true });
    finishTable();
    offset += ch.length;
  });

  // legenda i zbir ispod tabele
  if (y + 9 > H - FOOT) {
    doc.addPage();
    drawDocHeader();
  }
  setF(false, 7.8, C.muted);
  doc.text(daily ? L.legend : L.legend.split(".")[0] + ".", ML, y + 5.5);
  setF(true, 8.8, C.ink);
  doc.text(`${workers} ${workers === 1 ? L.workerWord : L.workersWord}  |  ${hours(report.grandTotal) ?? 0} ${L.totalHoursWord}`, W - MR, y + 5.5, { align: "right" });

  const pageCount = doc.getNumberOfPages();
  for (let pg = 1; pg <= pageCount; pg++) {
    doc.setPage(pg);
    line(ML, H - 10, W - MR, H - 10, C.grid, 0.25);
    setF(false, 7.5, C.muted);
    doc.text(fit(`Teamora  /  ${meta.vendorLabel}  ·  ${meta.periodLabel}`, tableW - 30, false, 7.5), ML, H - 5.5);
    doc.text(`${L.page} ${pg} / ${pageCount}`, W - MR, H - 5.5, { align: "right" });
  }

  return showPdf(doc, meta.filename, win);
}
