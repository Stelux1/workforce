import { expect, it } from "vitest";
import { parseIdentityMrz, repairMrzScan } from "./identityMrz";

const today = new Date("2026-12-08T12:00:00Z");
const passport = [
  "P<UTOERIKSSON<<ANNA<MARIA<<<<<<<<<<<<<<<<<<<",
  "L898902C36UTO7408122F1204159ZE184226B<<<<<10",
].join("\n");
const card = [
  "I<UTOD231458907<<<<<<<<<<<<<<<",
  "7408122F1204159UTO<<<<<<<<<<<6",
  "ERIKSSON<<ANNA<MARIA<<<<<<<<<<",
].join("\n");

it("fills a passport MRZ and ignores an invalid document number checksum", () => {
  expect(parseIdentityMrz(passport, "passport", today)).toEqual({
    first_name: "ANNA MARIA", last_name: "ERIKSSON", date_of_birth: "1974-08-12",
    passport_number: "L898902C3", passport_expiry: "2012-04-15",
  });
  expect(parseIdentityMrz(passport.replace("L898902C36", "L898902C37"), "passport", today)).not.toHaveProperty("passport_number");
});

it("puts a foreign card number in the foreign fields and leaves existing card type distinct", () => {
  expect(parseIdentityMrz(card, "foreign", today)).toMatchObject({
    foreign_id_card_number: "D23145890", foreign_id_card_expiry: "2012-04-15",
  });
  expect(parseIdentityMrz(card, "local", today)).toHaveProperty("id_card_number", "D23145890");
  expect(parseIdentityMrz(card, "passport", today)).toEqual({});
});

it("repairs filler noise in a photo and leaves ambiguous leading 1/L for manual entry", () => {
  const scan = "P<UTOERIKSSON<<ANNA<MARIALKLLLLLLLLLLLLLLLLLL\n1898902C36UTO7408122F1204159ZE184226B<<<<<10";
  const options = { repairDocumentNumber: true };
  expect(parseIdentityMrz(repairMrzScan(scan, "passport"), "passport", today, options))
    .toEqual({ first_name: "ANNA MARIA", last_name: "ERIKSSON", date_of_birth: "1974-08-12", passport_expiry: "2012-04-15" });
  const valid = "P<UTOERIKSSON<<WILL<<<<<<<<<<<<<<<<<<<<<<<<<";
  expect(repairMrzScan(valid, "passport")).toBe(valid);
});
