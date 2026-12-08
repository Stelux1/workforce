// PDF se otvara u novom prozoru (ugrađeni PDF pregledač pregledača), odakle korisnik štampa ili čuva u izabrani
// folder (Luka, 25.11.2026). Prozor se otvara odmah na klik — posle `await` (fontovi) pregledač bi ga blokirao —
// a PDF se u njega učita kad je gotov. Ako je prozor blokiran, PDF se preuzima kao ranije.

export function preparePdfWindow(message = "Preparing PDF…") {
  try {
    const win = window.open("", "_blank");
    if (win?.document) {
      win.opener = null;
      win.document.title = message;
      win.document.body.style.cssText = "margin:0;font:14px system-ui,sans-serif;color:#555;display:flex;align-items:center;justify-content:center;height:100vh";
      win.document.body.textContent = message;
    }
    return win || null;
  } catch {
    return null;
  }
}

// Vraća true kad je PDF prikazan u prozoru, false kad je preuzet (prozor blokiran).
export function showPdf(doc, filename, win) {
  // Naslov PDF-a je i naslov kartice i predlog imena pri „Sačuvaj kao PDF" iz dijaloga za štampu.
  doc.setProperties({ title: filename.replace(/\.pdf$/i, "") });
  const url = URL.createObjectURL(doc.output("blob"));
  let target = win && !win.closed ? win : null;
  if (!target && typeof window !== "undefined") target = preparePdfWindow();
  if (!target) {
    URL.revokeObjectURL(url);
    doc.save(filename);
    return false;
  }
  target.location.href = url;
  setTimeout(() => URL.revokeObjectURL(url), 10 * 60 * 1000);
  return true;
}

export function closePdfWindow(win) {
  try {
    if (win && !win.closed) win.close();
  } catch {
    // prozor je već zatvoren
  }
}
