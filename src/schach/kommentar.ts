import { WERT } from "./bewertung";
import {
  BAUER, DAME, istEnPassant, istRochade, KOENIG, LAEUFER, linie, nach, reihe, SPRINGER, TURM, umwandlung, von,
  type Farbe, type Stellung, type Zug,
} from "./stellung";

const NAME = ["", "Bauern", "Springer", "Läufer", "Turm", "Dame", "König"];
const MEHRZAHL = ["", "Bauern", "Springer", "Läufer", "Türme", "Damen"];
export const wen = (stein: number, eigenschaft = "") => {
  const art = Math.abs(stein);
  const weiblich = art === DAME;
  return `${weiblich ? "die" : "den"} ${eigenschaft && `${eigenschaft}${weiblich ? "e" : "en"} `}${NAME[art]}`;
};

/**
 * Beschreibt in einem Satz, was ein Zug tut. Jede Aussage wird am Brett nachgerechnet, nichts ist geraten.
 * Die Stellung ist die vor dem Zug, `vorher` der Zug davor.
 */
export function kommentiere(s: Stellung, zug: Zug, vorher?: { zug: Zug; schlug: boolean }): string {
  const ich = s.amZug;
  const gegner = -ich as Farbe;
  const a = von(zug);
  const b = nach(zug);
  const stein = Math.abs(s.felder[a]);
  const opfer = s.felder[b];
  const warSchach = s.imSchach;
  const griffAn = new Set(ziele(s, a));
  const inGefahr = gefaehrdete(s, ich);
  const startreihe = ich > 0 ? 0 : 7;

  const teile: string[] = [];
  s.ziehe(zug);
  const schach = s.imSchach;
  if (schach && !s.zuege().length) {
    s.zurueck();
    return "Setzt matt.";
  }

  if (istEnPassant(zug)) teile.push("schlägt en passant");
  else if (opfer) {
    if (vorher?.schlug && nach(vorher.zug) === b) teile.push("schlägt zurück");
    else teile.push(`schlägt ${wen(opfer, s.bedroht(b, gegner) ? "" : "ungedeckt")}`);
  }
  if (umwandlung(zug)) teile.push(`verwandelt den Bauern in ${umwandlung(zug) === DAME ? "eine" : "einen"} ${NAME[umwandlung(zug)]}`);
  if (istRochade(zug)) teile.push("bringt den König in Sicherheit");
  if (warSchach) teile.push("wehrt das Schach ab");
  if (schach) teile.push("gibt Schach");

  const nochInGefahr = gefaehrdete(s, ich);
  const sicher = !nochInGefahr.includes(b);
  let gabel = false;
  if (sicher) {
    // Der Gegner ist dran. Um zu sehen, was die Figur jetzt angreift, setzt er in Gedanken aus.
    s.setzeAus();
    const neu = ziele(s, b).filter((f) => !griffAn.has(f) && (WERT[Math.abs(s.felder[f])] > WERT[stein] || !s.bedroht(f, gegner)));
    s.setzeWiederEin();
    const opferliste = neu.map((f) => s.felder[f]).toSorted((x, y) => Math.abs(y) - Math.abs(x)).filter((x, i) => i === 0 || Math.abs(x) > BAUER);
    gabel = opferliste.length > 1;
    if (gabel) {
      const [erste, zweite] = opferliste;
      teile.push(erste === zweite ? `greift beide ${MEHRZAHL[Math.abs(erste)]} an` : `greift ${wen(erste)} und ${wen(zweite)} zugleich an`);
    } else if (opferliste.length) teile.push(`greift ${wen(opferliste[0])} an`);
  }
  if (sicher && !gabel && !opfer && !warSchach && inGefahr.includes(a)) teile.push(`bringt ${wen(stein, "angegriffen")} in Sicherheit`);
  const gerettet = inGefahr.find((f) => f !== a && Math.abs(s.felder[f]) > BAUER && !nochInGefahr.includes(f));
  if (gerettet !== undefined && !opfer && !warSchach) teile.push(`schützt ${wen(s.felder[gerettet])}`);

  if (!teile.length) {
    const ruhe = ruhigerZug(s, stein, a, b, ich, startreihe);
    if (ruhe) teile.push(ruhe);
  }
  s.zurueck();
  if (!teile.length) return "Ein ruhiger Zug.";
  const [erster, zweiter] = teile;
  const satz = zweiter ? `${erster} und ${zweiter}` : erster;
  return `${satz[0].toUpperCase()}${satz.slice(1)}.`;
}

/** Was ein Zug ohne Drohung für die Stellung bringt. Die Stellung ist die nach dem Zug. */
function ruhigerZug(s: Stellung, stein: number, a: number, b: number, ich: Farbe, startreihe: number): string | undefined {
  const mitte = (f: number) => Math.max(Math.abs(linie(f) - 3.5), Math.abs(reihe(f) - 3.5));
  if (stein === BAUER) {
    if (istFrei(s, b, ich)) return "treibt den Freibauern voran";
    if (mitte(b) < 1) return "besetzt die Mitte";
  }
  if ((stein === SPRINGER || stein === LAEUFER) && reihe(a) === startreihe && reihe(b) !== startreihe) return `bringt ${wen(stein)} ins Spiel`;
  if (stein === TURM && linie(a) !== linie(b) && ![...s.felder].some((x, f) => !(f & 0x88) && linie(f) === linie(b) && Math.abs(x) === BAUER)) {
    return "stellt den Turm auf eine offene Linie";
  }
  if (stein === KOENIG && ![...s.felder].some((x) => Math.abs(x) === DAME) && mitte(b) < mitte(a)) return "führt den König näher zur Mitte";
  return undefined;
}

/** Kann kein gegnerischer Bauer diesen Bauern mehr aufhalten? */
function istFrei(s: Stellung, f: number, farbe: Farbe): boolean {
  for (let g = f + 16 * farbe; !(g & 0x88); g += 16 * farbe) {
    for (const seite of [-1, 0, 1]) if (!((g + seite) & 0x88) && s.felder[g + seite] === -BAUER * farbe) return false;
  }
  return true;
}

/** Felder mit gegnerischen Figuren, die die Figur auf `f` erlaubt schlagen könnte. Sie muss am Zug sein. */
function ziele(s: Stellung, f: number): number[] {
  const gefunden = s.kandidaten(true).filter((z) => von(z) === f && s.felder[nach(z)] !== 0 && Math.abs(s.felder[nach(z)]) !== KOENIG && s.ziehe(z) && (s.zurueck(), true));
  return [...new Set(gefunden.map(nach))];
}

/** Eigene Figuren, die ungedeckt angegriffen sind oder von einer billigeren Figur. */
function gefaehrdete(s: Stellung, besitzer: Farbe): number[] {
  const aussetzen = s.amZug === besitzer;
  if (aussetzen) s.setzeAus();
  const gefunden = s.kandidaten(true).filter((z) => {
    const opfer = Math.abs(s.felder[nach(z)]);
    if (!opfer || opfer === KOENIG) return false;
    if (s.bedroht(nach(z), besitzer) && WERT[Math.abs(s.felder[von(z)])] >= WERT[opfer]) return false;
    return s.ziehe(z) && (s.zurueck(), true);
  });
  if (aussetzen) s.setzeWiederEin();
  return [...new Set(gefunden.map(nach))];
}
