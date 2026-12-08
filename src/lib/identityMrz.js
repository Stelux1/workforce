import { jmbgValid } from "./jmbg";

function check(value, digit) {
  const weights = [7, 3, 1];
  return /^\d$/.test(digit) && value.split("").reduce((sum, character, index) => {
    const code = character === "<" ? 0 : parseInt(character, 36);
    return sum + code * weights[index % 3];
  }, 0) % 10 === Number(digit);
}

function dateFromMrz(value, kind, today) {
  if (!/^\d{6}$/.test(value)) return undefined;
  const current = today.getUTCFullYear();
  const cutoff = kind === "expiry" ? current + 20 : current;
  const year = cutoff - ((cutoff - Number(value.slice(0, 2)) + 100) % 100);
  const iso = `${year}-${value.slice(2, 4)}-${value.slice(4, 6)}`;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== iso) return undefined;
  if (kind === "birth" && date > today) return undefined;
  return iso;
}

export function parseIdentityMrz(text, documentKind, today = new Date()) {
  const lines = text.toUpperCase().split(/\r?\n/).map((line) => line.replace(/\s/g, ""));
  for (let i = 0; i < lines.length; i++) {
    const first = lines[i];
    const second = lines[i + 1] || "";
    const third = lines[i + 2] || "";
    const passport = /^P[A-Z<][A-Z]{3}[A-Z<]{39}$/.test(first) && /^[A-Z0-9<]{44}$/.test(second);
    const card = /^[IAC][A-Z<][A-Z]{3}[A-Z0-9<]{25}$/.test(first)
      && /^[A-Z0-9<]{30}$/.test(second) && /^[A-Z<]{30}$/.test(third);
    if ((documentKind === "passport" && !passport) || (documentKind !== "passport" && !card)) continue;

    const [family, given] = (passport ? first.slice(5) : third).split("<<", 2);
    const id = passport ? second.slice(0, 9) : first.slice(5, 14);
    const idDigit = passport ? second[9] : first[14];
    const birth = passport ? second.slice(13, 19) : second.slice(0, 6);
    const birthDigit = passport ? second[19] : second[6];
    const expires = passport ? second.slice(21, 27) : second.slice(8, 14);
    const expiresDigit = passport ? second[27] : second[14];
    const optional = passport ? second.slice(28, 42) : `${first.slice(15)} ${second.slice(18, 29)}`;
    const personalNumber = optional.match(/(?:^|<|\s)(\d{13})(?=<|\s|$)/)?.[1];
    const name = (part) => part?.replace(/<+/g, " ").trim();
    const prefix = { passport: "passport", local: "id_card", foreign: "foreign_id_card" }[documentKind];
    const fields = {
      first_name: name(given),
      last_name: name(family),
      date_of_birth: check(birth, birthDigit) ? dateFromMrz(birth, "birth", today) : undefined,
      [`${prefix}_number`]: check(id, idDigit) ? id.replace(/<+$/, "") : undefined,
      [`${prefix}_expiry`]: check(expires, expiresDigit) ? dateFromMrz(expires, "expiry", today) : undefined,
      jmbg: first.slice(2, 5) === "SRB" && personalNumber && jmbgValid(personalNumber) ? personalNumber : undefined,
    };
    return Object.fromEntries(Object.entries(fields).filter(([, value]) => value));
  }
  return {};
}
