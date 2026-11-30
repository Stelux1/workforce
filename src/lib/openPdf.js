/** Otvara prazan prozor odmah na klik, pre asinhronog generisanja PDF-a. */
export function preparePdfWindow() {
  if (typeof window === "undefined") return null;
  return window.open("about:blank", "_blank", "noopener,noreferrer");
}

/** Ubacuje generisani PDF u novi tabu/prozoru, gde browserov PDF pregledac nudi Print. */
export function openPdfInNewWindow(doc, filename, popup = null) {
  if (typeof window === "undefined") {
    doc.save(filename);
    return false;
  }

  const blob = doc.output("blob");
  const url = URL.createObjectURL(blob);
  const target = popup && !popup.closed ? popup : window.open(url, "_blank", "noopener,noreferrer");

  if (!target) {
    URL.revokeObjectURL(url);
    doc.save(filename);
    return false;
  }

  target.location.href = url;

  // Dajemo PDF pregledacu dovoljno vremena da učita blob URL.
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
  return true;
}
