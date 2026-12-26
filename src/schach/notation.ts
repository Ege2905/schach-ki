import { BAUER, istEnPassant, istRochade, KOENIG, linie, nach, reihe, umwandlung, von, type Stellung, type Zug } from "./stellung";

export const DEUTSCH = " BSLTDK";
export const ENGLISCH = " PNBRQK";

export const feldname = (f: number) => "abcdefgh"[linie(f)] + (reihe(f) + 1);

/** Schreibt einen Zug kurz, zum Beispiel Sf3, exd5 oder O-O. Die Stellung ist die vor dem Zug. */
export function zugname(s: Stellung, zug: Zug, buchstaben = DEUTSCH): string {
  const a = von(zug);
  const b = nach(zug);
  const stein = Math.abs(s.felder[a]);
  const schlaegt = s.felder[b] !== 0 || istEnPassant(zug);
  let name: string;
  if (istRochade(zug)) name = b > a ? "O-O" : "O-O-O";
  else if (stein === BAUER) {
    name = (schlaegt ? feldname(a)[0] + "x" : "") + feldname(b);
    if (umwandlung(zug)) name += (buchstaben === ENGLISCH ? "=" : "") + buchstaben[umwandlung(zug)];
  } else {
    name = buchstaben[stein] + (stein === KOENIG ? "" : unterscheide(s, zug)) + (schlaegt ? "x" : "") + feldname(b);
  }
  s.ziehe(zug);
  if (s.imSchach) name += s.zuege().length ? "+" : "#";
  s.zurueck();
  return name;
}

/** Können zwei gleiche Figuren auf das Feld, muss dabeistehen, welche gemeint ist. */
function unterscheide(s: Stellung, zug: Zug): string {
  const a = von(zug);
  const andere = s.zuege().filter((z) => nach(z) === nach(zug) && von(z) !== a && s.felder[von(z)] === s.felder[a]).map(von);
  if (!andere.length) return "";
  const name = feldname(a);
  if (!andere.some((f) => linie(f) === linie(a))) return name[0];
  if (!andere.some((f) => reihe(f) === reihe(a))) return name[1];
  return name;
}

export function findeZug(s: Stellung, name: string, buchstaben = DEUTSCH): Zug | undefined {
  return s.zuege().find((z) => zugname(s, z, buchstaben) === name);
}
