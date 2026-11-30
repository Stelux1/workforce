# DECISIONS — App za radnike

Obavezujuće odluke. Pre bilo kakve strukturne izmene pročitaj ovo. Ako odluka mora da se promeni, prvo pitaj Luku i upiši novu odluku sa datumom.

## D1 — Backend: Supabase umesto Base44 (2026-11-13)
Zadržavamo React/Vite/Tailwind/shadcn UI iz Base44 izvoza. Baza, prijava i fajlovi idu na Supabase (Postgres + Auth + Storage). `@base44/sdk` i `@base44/vite-plugin` se uklanjaju.
**Zašto:** podaci u našoj bazi, prave relacije (radnik ↔ angažman ↔ projekat), zaključavanje i RLS na nivou baze. Base44 izvoz je vezivao satnice za projekat po imenu i imao 4 izvora tarifa.
**Ne menjati:** nijedna stranica ne sme da priča direktno sa Base44.

## D2 — Valuta: sve u EUR
Svi iznosi (tarife, troškovi, obračun) su u EUR. Zakonski parametri (neoporezivi iznos, osnovice) su u RSD i preračunavaju se po kursu EUR/RSD koji admin unese za taj mesec (`paramsInEur`). **Bez kursa nema obračuna** — nikakav podrazumevani kurs.

## D3 — Ko unosi sate (izmenjeno 2026-11-13)
Sate unose samo prijavljeni korisnici sa pristupom. Radnici nemaju nalog u v1. Satnice odobrava samo admin (baza).
Uloge: `admin` (sve) i `operater` (radnici, projekti, unos sati). Operater **u bazi** nema pristup: `employee_private` (JMBG, banka, tarife iz profila), `rates`, `project_costs`, obračunima i podešavanjima.
**Svesno ograničenje:** snimci tarifa u redovima satnica (`timesheets.b2c_rate` …) i u `projects.assigned_employees`/`job_roles` su vidljivi i operateru kroz API, jer ih postojeće stranice tako čuvaju (D12). Stranice sa novcem su mu sakrivene (`src/lib/access.js`). Ako zatreba strogo, prebaciti te snimke u posebnu tabelu. Isto važi za `timesheets.worker_cost`: od Faze 2 ga računa baza i uključuje posebne satnice iz `employee_private` (prekovremeni/vikend/praznik), pa operater preko API-ja iz troška i sati može da izračuna tu satnicu (14.11.2026).
**Dopuna 14.11.2026:** angažman radnika (`employment_history`) upisuje, menja i briše samo admin — od njega zavise porez, doprinosi i kome se plaća. Operater ga vidi u profilu radnika (migracija `20261114250000`).

## D4 — Jedan izbor tarife sa jasnim redosledom (izmenjeno 2026-11-13)
Postojeća aplikacija ima više mesta za unos tarife; sva ostaju (D12), ali novac se računa samo kroz jednu funkciju (`src/lib/payroll/rates.js`) sa redosledom:
tarifa angažmana (Tarife) → satnica radnika na projektu (`assigned_employees`) → tarifa projekta/pozicije (Tarife) → zanimanje na projektu (`job_roles`, samo za klijenta) → tarifa radnika (Tarife) → satnica iz profila radnika.
Ništa od toga → greška, nikad 0. Satnica radnika je neto ili bruto — `employee_private.rate_basis` (podrazumevano neto).

## D5 — Vrste sati i koeficijenti (izmenjeno 2026-11-13)
Satnica ostaje nedeljna (pon–ned po projektu, D12). Sati se razvrstavaju automatski: praznik (lista praznika koju unosi admin) → vikend (subota, nedelja) → preko dnevnog praga (podrazumevano 8h) prekovremeno → ostalo redovno. Noćni rad se ne vodi (satnica ga ne beleži).
Koeficijente unosi admin ručno, posebno za radnika i za klijenta; redovni = 1. **Prazan koeficijent blokira obračun** (nema tihog 1,00). Ako radnik u profilu ima posebnu satnicu za prekovremeni/vikend/praznik, ona ima prednost nad koeficijentom.

## D6 — Bez odbitaka u v1
Nema odbitaka za smeštaj, prevoz ni akontacije. Za isplatu = neto.

## D7 — Neto i bruto računa aplikacija (`src/lib/payroll`)
Po srpskim propisima: porez 10% iznad neoporezivog iznosa, doprinosi zaposlenog 19,9%, poslodavca 15,15%, najniža i najviša osnovica. Parametri za 2026. su u `params.js`, a u bazi se čuvaju sa datumom važenja.
**Ograničenja (svesno):** nema minulog rada, toplog obroka, regresa ni olakšica; zarada ispod najniže osnovice dobija upozorenje; nisu pokrivena posebna pravila za upućene radnike u inostranstvu. Ovo je upravljački obračun i **ne zamenjuje PPP-PD prijavu i knjigovođu**.

## D8 — Trošak radnika na projektu
Za zaposlenog: **bruto 2** (bruto + doprinosi poslodavca), raspodeljen po projektima srazmerno zaradi na svakom projektu (`allocate`, zbir tačan u centima). Za radnika preko podizvođača: iznos sati × tarifa, bez poreza.
**Ostaje nama = prihod − trošak radnika − ostali troškovi projekta.**

## D9 — Naplata projekta samo po satu (v1)
Prihod = sati × satnica klijentu × koeficijent za klijenta. Paušal kasnije, ako zatreba.

## D10 — Odobreno je nepromenljivo
Odobrena satnica nosi snimak tarifa i koeficijenata (`b2c_rate`, `b2b_rate`, `rate_snapshot`, `hours_by_type`) i ne može da se menja ni briše dok je admin ne vrati u nacrt. Zaključan mesec (i nedelja koja u njega zalazi) i odobren obračun ne mogu da se menjaju — sprovodi se triggerom u bazi, ne samo u UI. Jedini izuzetak: osvežavanje imena za prikaz posle preimenovanja projekta/klijenta.

## D11 — Novčana logika samo na jednom mestu
Sve formule za novac su u `src/lib/payroll/` kao čiste funkcije sa testovima (`npm test`). UI i izveštaji ih pozivaju, ne prepisuju. Tarifa ili koeficijent koji fali baca `MissingRateError` — nikad ne računa 0.

## D13 — Bez prenosa podataka iz Base44 (2026-11-13)
Luka je odlučio da preskočimo proveru Base44. Kreće se od prazne baze; podaci se unose u novoj aplikaciji.

## D14 — Lokalni razvoj
Lokalni Supabase radi na portovima 573xx (54xxx/55xxx/56xxx zauzimaju drugi projekti). Javna registracija je isključena — naloge otvara admin.
**Dopuna 14.11.2026:** nov nalog (otvoren u Supabase-u) je neaktivan operater dok ga admin ne aktivira; od 25.11.2026 admin pravi naloge i iz aplikacije (D31) (Podešavanja → „Korisnici", migracija `20261114260000`; nalog se i dalje otvara u Supabase-u, lozinke se ne menjaju iz aplikacije); samo prvi nalog u praznom sistemu postaje aktivan admin. Testovi koji prave korisnike u `auth.users` moraju da ih aktiviraju. Pre pravog servera: isključiti registraciju, lozinka bar 10 znakova, `seed.sql` se ne pokreće, Lukin nalog se pravi prvi. Poslednji aktivan admin je zaštićen u bazi i pri istovremenim izmenama dva admina; admin sme sebi da skine ulogu ili da se deaktivira samo dok postoji drugi aktivan admin.
**Dopuna 22.11.2026 (produkcija):** dozvole nad tabelama su izričite (migracija `20261122120000_dozvole_tabela`) — server ih ne daje sam kao lokalni CLI, pa je prijava na produkciji padala na 403. `authenticated` ima select/insert/update/delete na svim tabelama u `public` (pristup i dalje određuje RLS), `anon` nema ništa; nove tabele to dobijaju automatski. **Ne menjati:** ne skidati ove dozvole i ne davati ništa `anon`-u. Push na `main` = deploy migracija na produkcioni Supabase i novi build sajta na Shipvela-i.

## D12 — Zadržavamo postojeću aplikaciju: isti dizajn, isti ekrani (izmenjeno 2026-11-13)
Luka: „nastavi tamo da bude isti dizajn, isto sve, ne moraš da radiš dupli posao". Nijedan postojeći ekran se ne pravi iznova i nijedan modul se ne izbacuje. Stranice zadržavaju izgled, komponente i prevode (`translations.js`, SR/EN); menja se samo izvor podataka (Base44 → Supabase) i novčana logika tamo gde je bila pogrešna. Baza prati imena polja i vrednosti koje stranice već koriste, osim gde je to uzrok greške (veza po imenu umesto po ID-u, više izvora tarifa).

## D15 — Sloj podataka sa Base44 pozivima (2026-11-13)
`src/api/base44Client.js` izlaže iste pozive kao Base44 SDK (`entities.X.list/filter/get/create/update/delete`, `integrations.Core.UploadFile`, `auth.*`) nad Supabase-om, pa stranice rade bez izmena. Pravila:
- tabela po entitetu (`ENTITY_TABLES`), kolone iz `src/api/schema.generated.js` (`npm run gen:schema` posle svake migracije); nepoznata polja se ne čuvaju (upozorenje u konzoli u razvoju);
- `Employee` spaja `employees` + `employee_private`; privatna polja upisuje samo admin;
- fajlovi su u privatnom bucketu `files`; u bazi `storage://files/…`, stranica dobija potpisan link (1h);
- slanje mejla baca jasnu grešku dok servis nije podešen.
**Ne menjati:** stranice ne pričaju sa Supabase-om direktno za Base44 entitete — sve ide kroz ovaj sloj, da pravila ostanu na jednom mestu.

## D16 — Iznose satnice računa baza (2026-11-14, posle QA prolaza)
Trošak, prihod, zarada i prekovremeno u `timesheets` računa trigger `guard_timesheet` iz sati i tarifa (zaokruženo na cent; od Faze 2 po vrsti sati — vidi ispod); vrednosti koje pošalje ekran se ignorišu. Odobravanje traži tarifu > 0 (D4/D11: „nikad 0"), a odobravanje i odbijanje sme samo admin.
**Zašto:** QA je pokazao da je baza prihvatala i odobravala proizvoljne iznose (8 h × 12 € upisano kao trošak 1 €, prihod 9.999 €), jer je novac računao samo pregledač.
**Faza 2 (izmenjeno 2026-11-14, migracija `20261114150000_satnice_vrste_sati.sql`):** baza i razvrstava sate — `hours_by_type` uvek računa trigger po istom pravilu kao `classifyWeek` (praznik → vikend → preko dnevnog praga `work_rules` prekovremeno → redovno), a `overtime_hours` = prekovremeni sati (više nije „preko 40h"). Iznosi su uvek `hours_by_type` × tarifa reda × koeficijent (`hour_types`), a posebna satnica radnika iz profila (prekovremeni/vikend/praznik) ima prednost nad koeficijentom radnika — isto kao `timesheetAmountsByType`; zaokruženo na cent po vrsti, pa zbir. Strana kojoj fali tarifa ili koeficijent ima prazan iznos (nacrt se čuva), a odobravanje se odbija uz poruku koja vrsta/strana fali. Pri odobravanju baza upisuje `rate_snapshot` (tarife reda + izvor/oznaka tarife, korišćeni koeficijenti i posebne satnice po vrsti, dnevni prag, praznici te nedelje); odobren red se više ne preračunava, pa kasnija promena tarife, koeficijenta, praga ili praznika ne menja odobrenu satnicu (D10). Neodobren red nema snimak. Ekran (Satnice) bira tarifu samo kroz `src/lib/payroll/rates.js` i šalje sate i tarife — `hours_by_type`, iznose, prekovremeno i snimak koje pošalje ekran baza ignoriše.
**Ne menjati:** ne vraćati poverenje u iznos ili `hours_by_type` sa ekrana. JS (`round2`) i baza zaokružuju isto (pola od nule); isti primeri su u `payroll.test.js` i `supabase/tests/03_vrste_sati.test.sql`. **Tarifa pri odobravanju (izmenjeno 2026-11-14, migracija `20261114180000_tarifa_pri_odobravanju.sql`):** baza u trenutku odobravanja bira tarifu za nedelju reda (`week_start`, kao `approvalPayload`) funkcijom `resolve_timesheet_rate` — isti redosled, datumi važenja, statusi i pravilo „samo EUR po satu" kao `rates.js` — i odbija red čija `b2c_rate`/`b2b_rate` nije ta tarifa (npr. broj koji je operater upisao u nacrt preko API-ja), kao i red bez važeće tarife; izvor i oznaku tarife u snimak upisuje baza. Svaka promena redosleda ide u oba (`rates.js` i migraciju), sa istim primerom u `payroll.test.js` i `supabase/tests/04_tarifa_pri_odobravanju.test.sql`.

## D17 — Mesečni obračun: tok, deljenje nedelje po danu, nepromenljivost (2026-11-14)
Stranica „Nedeljni obračun" je sada „Mesečni obračun" (`/payroll/monthly`; stari `/payroll/weekly` vodi na nju), isti izgled (D12). Novac računa `src/lib/payroll/payrollMonth.js` → `computeWorkerMonth`; baza čuva, proverava i zaključava (migracija `20261114200000_mesecni_obracun.sql`). Stari nedeljni zapisi (`payroll_records`) se više ne prave; tabela ostaje dok Faza 4 ne prebaci Platni spisak i Izveštaje na mesečni obračun.
- **Tok (samo admin, RLS + provere u funkcijama):** zaključaj mesec (`lock_month` — sve satnice koje zalaze u mesec odobrene) → kurs EUR/RSD za mesec (`payroll_runs.eur_rsd_rate`) → „Generiši obračun" = nacrt (`save_payroll_draft` u jednoj transakciji briše i upisuje listiće; može ponovo) → Odobri (`approve_payroll_run`) → Isplaćeno (`mark_payroll_paid`, samo posle odobravanja). **Izbor:** nacrt se pravi samo za već zaključan mesec (odobravanje ne zaključava samo); mesec sa obračunom ne može da se otključa — prvo se briše nacrt.
- **Bez kursa nema obračuna** ni nacrta ni odobravanja (ekran i baza, D2). Parametre (porez, doprinosi, osnovice u RSD) u obračun upisuje baza iz `payroll_params`: red sa najkasnijim `valid_from` do prvog dana meseca (isto pravilo kao `paramsRowForMonth`); nacrt računat sa drugim parametrima se odbija. Promena kursa nacrta briše njegove listiće.
- **Samo odobrene satnice.** Nedelja preko granice meseca se deli **po danu** (datum rada) — i sati i iznosi. Dan se razvrstava kao pri odobravanju, ali prag, praznici, tarife, koeficijenti i posebne satnice su iz `rate_snapshot` satnice, ne trenutna podešavanja (D10). Iznos sabira sate po (projekat, vrsta, tarife, koeficijenti) pa množi i zaokružuje po grupi, pa zbir dva meseca može da odstupi od odobrene satnice za cent.
- **Problem, nikad tiho 0 ili 1,00:** odobrena satnica bez snimka (odobrena pre Faze 2 — vratiti u nacrt i odobriti ponovo), snimak koji ne odgovara satima, tarifa/koeficijent koji fali u snimku, radnik bez angažmana (`employment_history`) ili sa promenom angažmana u toku meseca → poruka sa radnikom, nedeljom i projektom. Taj radnik nema listić; nacrt se čuva za ostale (da se vidi šta je izračunato), a baza ne odobrava obračun dok svaki radnik sa odobrenim satima nema listić.
- **Trošak (D8):** zaposleni = bruto 2, podizvođač = iznos sati bez poreza. Raspodela po projektima srazmerno zaradi (`allocate`); ostatak centa ide najvećem odsečenom ostatku, pa projektu sa manjim ID-om (stabilno, ne zavisi od redosleda učitavanja). Zbir raspodele = trošak listića, na cent.
- **Baza pre odobravanja** (`payroll_run_problems`, prikazuje se i na stranici): kurs, zaključan mesec, satnice bez snimka, listić za svakog radnika sa satima, sati po radniku i projektu prema `timesheet_days`, zbirovi listića (sati, zarada, raspodela = trošak), angažman, osnova satnice i udeo iz profila, i da su bruto/neto/porez/doprinosi međusobno usklađeni. Iznose po vrsti sati i porez računa samo `src/lib/payroll` (D11) — baza ih ne računa ponovo.
- **Odobren i isplaćen obračun, njegovi listići i raspodela su nepromenljivi** (trigger u bazi; zabranjeno je i prebacivanje listića u drugi obračun).
- **Pojednostavljenja (proverava knjigovođa):** parametri važe po prvom danu meseca obračuna, ne po datumu isplate; udeo radnog vremena je iz profila, a početak/kraj rada u toku meseca se ne srazmerava (zarada ispod najniže osnovice dobija upozorenje, D7).
**Ne menjati:** ne računati obračun iz trenutnih tarifa i koeficijenata umesto snimka; ne uvoditi podrazumevani kurs; ne dozvoliti izmenu ili brisanje odobrenog obračuna. Svaka promena pravila deljenja ide sa testom u `payroll.test.js` i primerom u `supabase/tests/05_mesecni_obracun.test.sql`.
**Dopuna 14.11.2026:** problem (bez listića, obračun se ne odobrava) je i isplata manja od nule i zaposleni sa bruto satnicom čiji je bruto ispod najniže osnovice (srazmerno udelu radnog vremena) — dok knjigovođa ne potvrdi pravilo za deo meseca. Neto satnica ispod osnovice ostaje upozorenje. Isti primeri: `payrollProblems.test.js` i pgTAP 09.

## D18 — Podaci firme (2026-11-14)
Naziv, PIB (9 cifara), matični broj (8 cifara), adresa, mesto, tekući račun i logo firme su jedan red u `company_settings` (kao `work_rules`), entitet `CompanySettings`, stranica Podešavanja → „Podaci firme". Admin menja, svi prijavljeni čitaju (zaglavlje PDF-a platnog listića i satnice). Logo je PNG ili JPG do 2 MB, proveren po sadržaju. PDF bez podataka nema zaglavlje firme.
**Ne menjati:** podaci firme se ne seeduju i nema izmišljenih vrednosti — prazno dok ih Luka ne unese.

## D19 — Troškovi projekta u RSD: kurs uz trošak, EUR iznos računa baza (2026-11-14)
Trošak projekta van EUR nosi kurs koji admin unese uz trošak (`project_costs.eur_rsd_rate`, RSD za 1 EUR) i EUR iznos (`eur_amount`) koji računa trigger `guard_project_cost` (migracija `20261114220000_troskovi_kurs.sql`): EUR → `eur_amount = amount`; ostalo → `round(amount / kurs, 2)`, pola od nule kao `round2`. Trošak van EUR bez kursa > 0 baza ne prima, ni pri izmeni — nema podrazumevanog kursa (D2). Kurs je po trošku, ne mesečni kurs obračuna. Svi zbirovi troškova (Troškovi projekata, finansijski izveštaj projekta, „ostaje nama" iz D8, Izveštaji o platama) idu kroz `src/lib/payroll/costs.js` (`sumCostsEur`). Stari RSD red bez kursa nema EUR iznos, ne sabira se ni kao 0 ni kao RSD i prikazuje se kao „nedostaje kurs".
**Ne menjati:** ne vraćati poverenje u `eur_amount` sa ekrana; JS i baza zaokružuju isto (isti primeri u `payroll.test.js` i `supabase/tests/06_troskovi_kurs.test.sql`).

## D20 — Finansijski izveštaj projekta: bruto 2 ili procena (2026-11-14)
Trošak radnika za mesec sa odobrenim ili isplaćenim obračunom = `payslip_projects.labor_cost` (bruto 2, D17). Za ostale mesece (bez obračuna ili nacrt) procena = trošak odobrenih satnica (sati × tarifa radnika, bez poreza i doprinosa), podeljen po danu kao u obračunu, uvek označena kao „procena" — za zaposlene je niža od stvarnog bruto 2. Troškovi projekta nemaju mesec i oduzimaju se od ukupnog (`src/lib/payroll/projectReport.js`). „Payroll Due" na kontrolnoj tabli = zbir „za isplatu" odobrenih, a neisplaćenih obračuna.

## D21 — Platni listić PDF i spisak isplata za banku (2026-11-14)
Platni listić (PDF za jednog radnika ili svi listići obračuna u jednom fajlu) i Excel spisak isplata prave se na stranici Mesečni obračun (samo admin) iz sačuvanih redova `payslips`/`payslip_projects`/`payroll_runs`. Iznosi se samo formatiraju (`src/lib/payroll/payslipExport.js`), nikad se ne računaju ponovo. PDF nacrta je dozvoljen, sa vodenim žigom „NACRT — nije za isplatu" na svakoj strani i „NACRT_" u nazivu fajla; spisak za banku postoji samo za odobren ili isplaćen obračun. Iznos u spisku je `payslips.neto` (D6), valuta (EUR) u svakom redu. Iznos ≤ 0 ide na list „Iznos nije za isplatu", radnik bez računa na list „Nedostaje račun", radnik preko podizvođača na list „Podizvođači" (plaća se faktura, ne zarada) — niko se tiho ne preskače. Radnik bez JMBG-a ostaje u spisku (banka plaća po računu), uz list „Nedostaje JMBG" i upozorenje. Zaglavlje PDF-a platnog listića i satnice su podaci firme i logo iz `company_settings` (D18); prazni podaci firme → PDF bez zaglavlja.
**Otvoreno:** tačan format uvoza za banku (Luka); da li se rezidentima isplaćuje u RSD (knjigovođa).
**Ne menjati:** ne računati iznose u kodu za PDF/Excel; ne stavljati iznos ≤ 0 ni radnika bez računa u spisak za banku.

## D22 — Tarife menja samo admin (2026-11-14, posle pregleda; migracija `20261114240000_tarife_samo_admin.sql`)
Satnicu radnika na projektu (`projects.assigned_employees` b2c/b2b), zanimanja sa tarifom (`job_roles`) i dodele radnika kome je admin odredio tarifu (red u Tarifama, pozicija sa tarifom ili satnica na projektu) menja samo admin — u bazi triggerima, ne samo skrivanjem na ekranu. Operater raspoređuje radnike bez tarife, ali ne na poziciju koja ima tarifu u Tarifama. `rates.assignment_id`/`rates.project_id` su `on delete restrict` (brisanje dodele ili projekta sa tarifom prvo traži brisanje tarife). Izbor zanimanja (utiče samo na tarifu klijenta) ostaje operateru.
**Zašto:** pregled je dokazao da operater preko stranice projekta može da odredi tarifu koju baza bira pri odobravanju (99 €/h umesto 12 €/h).
**Ne menjati:** ne vraćati kaskadno brisanje tarifa; svaka nova kolona koju čita `resolve_timesheet_rate` mora i u ove triggere.

## D23 — Teamora: novi brend, tema i navigacija (2026-11-24, menja D12 u delu dizajna)
Klijent (Filip) je tražio rebrend u Teamora sa slika (logo, dashboard, sidebar). D12 i dalje važi za funkcije (nijedan modul se ne izbacuje), ali izgled je sada Teamora: svetla tema sa ljubičastim akcentima kroz shadcn tokene u `src/index.css` (`--primary` 263 70% 51%, `--accent` 252 90% 96%, `--foreground` 243 47% 20%, radius 12px; `text-success`/`bg-success-soft`, `text-warning`/`bg-warning-soft`, `shadow-card`). Logo: `public/teamora-logo.png`, `teamora-mark.png`, `favicon.png`. Sidebar po slici 5 (Vendors = handshake, spec §11), zaglavlje: globalna pretraga, obaveštenja, korisnički meni; EN/RS i EUR/RSD prekidači uklonjeni iz zaglavlja. Značka na Timesheets = broj satnica `approval_status = 'submitted'`.
Glavna kontrolna tabla (slika 2) računa iz `src/lib/payroll/dashboard.js`: Client Revenue = zbir `client_revenue` odobrenih satnica, Payroll Cost = zbir `worker_cost` (sati × tarifa radnika × koeficijent, kao spec §10 — NE bruto 2), Gross Profit = razlika (Labor Margin), bez dodatnih troškova projekta; satnica se deli po danu srazmerno satima. Operater ne vidi finansije.
**Ne menjati:** boje se ne hardkoduju po stranicama — samo tokeni; brojevi na kontrolnoj tabli samo iz stvarnih podataka.

## D24 — Jezik i valuta su podešavanje cele aplikacije (2026-11-24, dopuna D2)
`app_settings` (jedan red): jezik `en` | `sk` | `rs`, valuta samo `EUR`; čitaju svi prijavljeni, menja samo admin (RLS, pgTAP 12). Stranica Podešavanja → „Language & Currency" (`/settings/general`). localStorage je samo keš. Novi tekst se piše kao `L(en, rs, sk)` ili `{ rs, sk }` u `translations.js`; slovački za stari set je u `translations.sk.js`. Polja za unos srpskog prevoda (odeljenja, pozicije, kategorije troškova) su uklonjena; kolone `translation` ostaju u bazi, ali se ne koriste.

## D25 — Šifarnici i unos (2026-11-24)
- Vendor ID dodeljuje baza: `VEN-NNN` (advisory lock + najveći postojeći + 1, unique); vrednost sa ekrana pri insertu i izmena postojećeg ID-a se ignorišu (migracija `20261124110000`, pgTAP 12_vendor_id).
- CSV uvoz zaposlenih i vendora (`src/lib/csvImport.js`, `csvEmployees.js`, `vendorImport.js`): duplikati se preskaču, privatna polja zaposlenog uvozi samo admin (D3), Employee ID po istom pravilu kao forma (`nextEmployeeId`), red koji počinje sa `#` je komentar.
- Podrazumevane kategorije troškova (12 kategorija / 86 podkategorija) su u `default_cost_categories()`; migracija dopunjava bez duplikata, „Restore default categories" (samo admin) vraća samo obrisane.
- Podrazumevani evropski praznici (zapadni Uskrs, `src/lib/europeanHolidays.js`) za 2026–2027 u migraciji `20261124130000` + dugme za izabranu godinu; postojeći datum se nikad ne prepisuje.

## D26 — Forma radnika bez tarifa; podaci firme i adresa projekta (2026-11-24, dopuna D4, D17, D18)
- Forma radnika više ne unosi profilne tarife, osnovu (neto/bruto) ni udeo radnog vremena (zahtev klijenta, slika 3; tarife se vode po projektu). Novi radnik je neto sa udelom 1. Postojeće vrednosti u `employee_private` ostaju i i dalje se primenjuju (D4 poslednji nivo, D5 posebne satnice, D17); admin ih vidi kao napomenu „Legacy profile rate set". Izmena radnika te kolone ne šalje.
- D18: firma je u Slovačkoj — PIB je ukinut, kolona `pib` preimenovana u `tax_id` (slobodan format, do 30 znakova), dodat `zip`. PDF zaglavlje: „Adresa, ZIP Grad" i „Tax ID: …" (migracija `20261124120000`, pgTAP 07).
- Projekat ima `address`, `zip`, `city`; `location` je sastavljena adresa za stare izveštaje, prikaz uvek kroz `projectAddress()`.
- Svaka izmena projekta osvežava `["project", id]` i `["projects"]`; dijalog satnice čita izabrani projekat sveže (uzrok buga „ne može da se izabere Employee", slika 16/17).
- B2C > B2B je samo upozorenje adminu (spec §5), tarife se nikad ne menjaju automatski.

## D27 — Koeficijenti u procentima (2026-11-24, dopuna D5)
Na ekranu se koeficijenti unose u procentima (100% = 1,0; spec §5), u bazi ostaje koeficijent; baza dozvoljava 0 < k ≤ 10, vrednosti ≥ 10 su migracijom podeljene sa 100 (bile su uneti procenti). Prazan koeficijent i dalje blokira obračun.

## D28 — Spec v1.4 klijenta (2026-11-24)
`Teamora_Master_Development_Specification_v1.4` je funkcionalna osnova za dalji rad; stanje svakog zahteva je u `IMPLEMENTATION-MATRIX.md`, posao u `BACKLOG.md` Phase 7. Konflikti spec-a sa D2, D3, D7/D8/D17, D10, D13 i D16 (sekcija „Konflikti" u matrici) čekaju Lukinu odluku — dok se ne odluči, važe postojeće odluke.

## D29 — Praznik vikendom: veći koeficijent (2026-11-24, izmena D5, dopuna D16/D17, spec §5)
Svaki sat ide u jednu konačnu vrstu: praznik u subotu/nedelju = **praznik vikendom** (`praznik_vikend`) → praznik radnim danom → vikend → preko dnevnog praga prekovremeno → redovno. Praznik vikendom nema svoj koeficijent: primenjuje se **veći** od koeficijenata praznika i vikenda, posebno za radnika (veća satnica: posebna satnica iz profila ili tarifa × koeficijent) i za klijenta; bez sabiranja i dvostrukog množenja; jednaki → praznik; oba koeficijenta moraju biti upisana. Snimak upisuje `worker_from`/`client_from` (migracija `20261124150000_praznik_vikendom.sql`; isti primeri u `payroll.test.js` i `supabase/tests/14_praznik_vikendom.test.sql`). Snimak bez linije `praznik_vikend` (odobren ranije) mesečni obračun deli po starom pravilu (D10).
**Otvoreno (Luka):** sati vikendom/praznikom preko dnevnog praga se i dalje ne dele na prekovremeno (D5).

## D30 — Spec v1.4 ima prednost nad ranijim odlukama (2026-11-24, Luka: „gledaj samo dokument, on je najnoviji izvor informacije")
`Teamora_Master_Development_Specification_v1.4` je jedini važeći funkcionalni izvor. Gde se ranija odluka razlikuje, važi spec; ranija odluka ostaje samo za ono što spec ne pokriva. Rešenje konflikata iz `IMPLEMENTATION-MATRIX.md`:
- **K1/K2 (D3, D14, D16):** uloge Admin, Project Manager, HR, Finance (+ ograničenje po korisniku/projektu); prava se proveravaju u bazi (RLS/trigeri) i u izvozu, ne samo u UI-u. Satnice odobravaju korisnici sa pravom odobravanja. Postojeći `operater` se prevodi u HR (operativni prikaz bez poverljivih tarifa i finansija).
- **K3 (D2, D19):** iznosi nose valutu; agregati ne sabiraju različite valute bez evidentiranog kursa i datuma konverzije — prikaz po valuti ili uz transparentan kurs. Podrazumevana valuta je EUR.
- **K4 (D7, D8, D17, D20):** Payroll Cost = Approved Hours × B2C × Worker Coefficient; Net Project Profit = Labor Revenue − Payroll Cost − Additional Project Costs (spec §10). Payroll = obračunata obaveza (Calculated/Payable) + stvarne isplate (Payment), delimične isplate, Remaining Balance (§7). Postojeći mesečni obračun (neto/bruto po srpskim propisima) se ne briše, ali više nije izvor troška projekta.
- **K5 (D4):** B2C je vezan za radnika/angažovanje i projekat, B2B polazi od Job Role uz izuzetak po angažovanju; obe tarife imaju Effective From/To, iznos, valutu i istoriju; preklapajuće tarife se odbijaju; tarifa koja fali je vidljiva greška. Profil radnika više nije izvor tarife.
- **K7 (D13):** plan migracije iz Base44 (§18) se piše; uvoz ide kroz CSV uvoz sa proverom duplikata.
- **K11 (D10):** korekcija odobrene satnice traži razlog, ovlašćenje, audit trag i kontrolisan ponovni obračun pogođenog perioda.
- **K12 (D16):** tarifa se bira po datumu rada, ne po početku nedelje (T07).
- **Jedan izvor istine (§2.3):** jedna evidencija angažovanja (Assignment) za Project Overview/Workers, Project Assignments, Timesheets i Workforce Planning; JSON `projects.assigned_employees` prestaje da bude izvor.
- **Audit trail (§15):** izmene Assignment, Rate, Timesheet, Leave, Document, Billing Summary, Client Payment, Payroll Payment i Project Cost, kao i preuzimanje osetljivih paketa.

## D31 — Korisnike pravi admin iz aplikacije; matrica prava po korisniku (2026-11-25, Luka: „kao u Blitzkriegu, apsolutno detaljno", menja D14 u delu otvaranja naloga)
- **Novi korisnik:** Podešavanja → Korisnici → „Novi korisnik" vidi i koristi **samo aktivan admin** (ne i `users.manage`). Admin zadaje ime, email i početnu lozinku (bar 10 znakova), ulogu, opseg projekata i celu matricu prava. RPC `admin_create_user` (migracija `20261125210000_kreiranje_korisnika_sekcije.sql`, pgTAP 38) u jednoj transakciji pravi `auth.users` + `auth.identities` (email potvrđen, bcrypt), profil odmah **aktivan**, projekte i override-e (`p_denied`/`p_granted` = razlika matrice u odnosu na ulogu). Duplikat email-a se odbija. Promena lozinke iz aplikacije i dalje ne postoji; ime se menja u dijalogu „Prava". Nalog otvoren u Supabase dashboardu i dalje čeka neaktivan kao HR (D14).
- **Matrica** (`PERMISSION_MATRIX` u `src/lib/permissions.js`, komponenta `src/components/users/PermissionMatrix.jsx`): oblast × **Vidi / Dodaje i menja / Odobrava / Dodatno**; svaki kod iz kataloga je tačno u jednoj ćeliji (test). Uloga je polazna tačka, svako polje se menja; brzi izbor: „Kao uloga", „Samo pregled svega" (kolona Vidi + B2C pregled + iznosi fakturisanja, bez ijedne izmene/odobravanja), „Sve osim administracije", „Ništa". Postojeći korisnik: ista matrica, snima se odjednom (`set_user_permissions`, users.manage; override-i se brišu i upisuju iznova kao razlika od uloge).
- **Nova prava (47 ukupno):** 13 sekcija `view.*` (Zaposleni, Dobavljači, Dokumenti, Prisustvo, Raspored, Zadaci, Odsustva, Izveštaji, Projekti, Angažmani, Planiranje, Radni sati, Klijenti) — sakrivaju meni i adresu; i izmene sa RLS-om: `attendance.manage`, `tasks.manage`, `leave.manage` (ranije svako, `is_staff`) i `vendors.manage` (ranije `employees.manage`). Podrazumevano ih imaju iste uloge kao i do sada, pa postojeći nalozi ne gube ništa. Početna i Obaveštenja su uvek vidljivi.
- **Dugmad:** stranice sakrivaju dodaj/izmeni/obriši/uvoz kad korisnik nema pravo za izmenu (Zaposleni, detalj radnika, Dokumenti, Prisustvo, Zadaci, Odsustva, Dobavljači, Projekti, detalj projekta, Satnice); `/employees/new|edit` bez `employees.manage` → „Nemate pristup".
- **Svesno ograničenje:** `view.*` nije RLS — podatke tih tabela korisnik i dalje čita kroz API koliko mu dozvoljavaju uloga i projekti (npr. radnike za unos sati). Izmene i poverljivo (tarife, lični podaci, novac) sprovodi baza.
**Ne menjati:** kreiranje naloga samo za admina i samo kroz `admin_create_user`; svaki nov kod prava mora u `PERMISSION_MATRIX` (test to proverava).

## D32 — Vendors i Billing Overview odvojeni (2026-11-30, Luka)
Dosadašnji Clients direktorijum iz Payroll-a prelazi u Staff Management → Vendors, sa nazivom Vendor u listi i formi. Postojeći Client ID-evi, veze sa projektima, prava billing.manage/rates.view_* i obračuni ostaju isti. Payroll → Billing Overview prikazuje samo obračun; stari link `?tab=clients` vodi na Vendors. Po Lukinom pojašnjenju, cela Vendors sekcija direktno prikazuje nekadašnji Clients ekran, bez dodatne kartice „Worker suppliers“. Podaci zasebnog Vendor entiteta i postojeći angažmani ostaju u bazi; ne spajamo evidencije niti migriramo podatke.
