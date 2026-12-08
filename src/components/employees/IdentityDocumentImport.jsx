import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { useLang } from "@/lib/LanguageContext";
import { pick } from "@/lib/translations";

export default function IdentityDocumentImport({ onRead }) {
  const { lang } = useLang();
  const L = (en, rs, sk) => pick(lang, en, rs, sk);
  const [kind, setKind] = useState("passport");
  const [reading, setReading] = useState(false);
  const [file, setFile] = useState(null);

  async function read() {
    setReading(true);
    try {
      const { readIdentityDocument } = await import("@/lib/identityOcr");
      const fields = await readIdentityDocument(file, kind);
      if (!Object.keys(fields).length) {
        toast.error(L("The machine-readable lines could not be read.", "Mašinski čitljivi redovi nisu prepoznati.", "Strojovo čitateľné riadky sa nepodarilo prečítať."));
        return;
      }
      onRead(fields);
      toast.success(L("Check the suggested fields before saving.", "Proveri popunjena polja pre čuvanja.", "Pred uložením skontrolujte navrhnuté polia."));
    } catch {
      toast.error(L("Could not read the document. Try a clear image or PDF up to 15 MB.", "Čitanje nije uspelo. Probaj jasnu sliku ili PDF do 15 MB.", "Doklad sa nepodarilo prečítať. Skúste ostrý obrázok alebo PDF do 15 MB."));
    } finally {
      setReading(false);
    }
  }

  return (
    <div className="space-y-2 rounded-lg border p-3">
      <Label htmlFor="identity-source">{L("Fill from identity document", "Popuni iz ličnog dokumenta", "Vyplniť z dokladu totožnosti")}</Label>
      <div className="flex flex-wrap items-center gap-2">
        <select className="rounded-md border bg-background px-2 py-2 text-sm" value={kind} disabled={reading}
          aria-label={L("Identity document type", "Vrsta ličnog dokumenta", "Typ dokladu totožnosti")}
          onChange={(event) => setKind(event.target.value)}>
          <option value="passport">{L("Passport", "Pasoš", "Pas")}</option>
          <option value="local">{L("Serbian ID card", "Srpska lična karta", "Srbský občiansky preukaz")}</option>
          <option value="foreign">{L("Foreign ID card", "Strana lična karta", "Zahraničný občiansky preukaz")}</option>
        </select>
        <input id="identity-source" type="file" accept="image/png,image/jpeg,image/webp,application/pdf" disabled={reading}
          className="max-w-full text-sm" onChange={(event) => setFile(event.target.files?.[0] ?? null)} />
        <Button type="button" variant="outline" onClick={read} disabled={!file || reading}>
          {reading ? L("Reading…", "Čitanje…", "Čítanie…") : L("Read document", "Pročitaj dokument", "Prečítať doklad")}
        </Button>
      </div>
      <p className="text-xs text-muted-foreground">{L("Use a clear image of the machine-readable lines. The file stays in this browser. Suggestions fill empty fields.", "Koristi jasnu sliku mašinski čitljivih redova. Fajl ostaje u pregledaču. Predlozi popunjavaju prazna polja.", "Použite ostrý obrázok strojovo čitateľných riadkov. Súbor zostane v prehliadači. Návrhy vyplnia prázdne polia.")}</p>
    </div>
  );
}
