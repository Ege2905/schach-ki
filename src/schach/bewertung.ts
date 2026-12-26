import { BAUER, KOENIG, LAEUFER, linie, reihe, TURM, type Farbe, type Stellung } from "./stellung";

/** Wert der Figuren in Hundertstel Bauern */
export const WERT = [0, 100, 320, 330, 500, 900, 0];

/**
 * Wo steht eine Figur gut? Die Tabellen sind von Weiß aus gesehen, oben ist die 8. Reihe.
 * Grundlage ist die „Simplified Evaluation Function“ von Tomasz Michniewski.
 */
const FELDER = [
  [],
  [ // Bauer: vorrücken und die Mitte besetzen
    0, 0, 0, 0, 0, 0, 0, 0,
    50, 50, 50, 50, 50, 50, 50, 50,
    10, 10, 20, 30, 30, 20, 10, 10,
    5, 5, 10, 25, 25, 10, 5, 5,
    0, 0, 0, 20, 20, 0, 0, 0,
    5, -5, -10, 0, 0, -10, -5, 5,
    5, 10, 10, -20, -20, 10, 10, 5,
    0, 0, 0, 0, 0, 0, 0, 0,
  ],
  [ // Springer: am Rand schwach
    -50, -40, -30, -30, -30, -30, -40, -50,
    -40, -20, 0, 0, 0, 0, -20, -40,
    -30, 0, 10, 15, 15, 10, 0, -30,
    -30, 5, 15, 20, 20, 15, 5, -30,
    -30, 0, 15, 20, 20, 15, 0, -30,
    -30, 5, 10, 15, 15, 10, 5, -30,
    -40, -20, 0, 5, 5, 0, -20, -40,
    -50, -40, -30, -30, -30, -30, -40, -50,
  ],
  [ // Läufer: lange Diagonalen
    -20, -10, -10, -10, -10, -10, -10, -20,
    -10, 0, 0, 0, 0, 0, 0, -10,
    -10, 0, 5, 10, 10, 5, 0, -10,
    -10, 5, 5, 10, 10, 5, 5, -10,
    -10, 0, 10, 10, 10, 10, 0, -10,
    -10, 10, 10, 10, 10, 10, 10, -10,
    -10, 5, 0, 0, 0, 0, 5, -10,
    -20, -10, -10, -10, -10, -10, -10, -20,
  ],
  [ // Turm: die 7. Reihe und die Mitte der Grundreihe
    0, 0, 0, 0, 0, 0, 0, 0,
    5, 10, 10, 10, 10, 10, 10, 5,
    -5, 0, 0, 0, 0, 0, 0, -5,
    -5, 0, 0, 0, 0, 0, 0, -5,
    -5, 0, 0, 0, 0, 0, 0, -5,
    -5, 0, 0, 0, 0, 0, 0, -5,
    -5, 0, 0, 0, 0, 0, 0, -5,
    0, 0, 0, 5, 5, 0, 0, 0,
  ],
  [ // Dame: nicht in die Ecke
    -20, -10, -10, -5, -5, -10, -10, -20,
    -10, 0, 0, 0, 0, 0, 0, -10,
    -10, 0, 5, 5, 5, 5, 0, -10,
    -5, 0, 5, 5, 5, 5, 0, -5,
    0, 0, 5, 5, 5, 5, 0, -5,
    -10, 5, 5, 5, 5, 5, 0, -10,
    -10, 0, 5, 0, 0, 0, 0, -10,
    -20, -10, -10, -5, -5, -10, -10, -20,
  ],
  [ // König im Mittelspiel: hinter den Bauern bleiben
    -30, -40, -40, -50, -50, -40, -40, -30,
    -30, -40, -40, -50, -50, -40, -40, -30,
    -30, -40, -40, -50, -50, -40, -40, -30,
    -30, -40, -40, -50, -50, -40, -40, -30,
    -20, -30, -30, -40, -40, -30, -30, -20,
    -10, -20, -20, -20, -20, -20, -20, -10,
    20, 20, 0, 0, 0, 0, 20, 20,
    20, 30, 10, 0, 0, 10, 30, 20,
  ],
];
/** Im Endspiel gehört der König in die Mitte. */
const KOENIG_ENDE = [
  -50, -40, -30, -20, -20, -30, -40, -50,
  -30, -20, -10, 0, 0, -10, -20, -30,
  -30, -10, 20, 30, 30, 20, -10, -30,
  -30, -10, 30, 40, 40, 30, -10, -30,
  -30, -10, 30, 40, 40, 30, -10, -30,
  -30, -10, 20, 30, 30, 20, -10, -30,
  -30, -30, 0, 0, 0, 0, -30, -30,
  -50, -30, -30, -30, -30, -30, -30, -50,
];

/** Figurenwert und Feldbonus zusammen, für beide Farben fertig ausgerechnet */
const baueTabelle = (ende: boolean) => {
  const t = new Int16Array(13 * 128);
  for (let art = BAUER; art <= KOENIG; art++) {
    const felder = ende && art === KOENIG ? KOENIG_ENDE : FELDER[art];
    for (let r = 0; r < 8; r++) {
      for (let l = 0; l < 8; l++) {
        const wert = WERT[art] + felder[(7 - r) * 8 + l];
        t[(6 + art) * 128 + r * 16 + l] = wert;
        t[(6 - art) * 128 + (7 - r) * 16 + l] = -wert;
      }
    }
  }
  return t;
};
const MITTE = baueTabelle(false);
const ENDE = baueTabelle(true);

/** Gewicht der Figuren für die Frage: Mittelspiel oder schon Endspiel? */
const PHASE = [0, 0, 1, 1, 2, 4, 0];
const VOLLE_PHASE = 24;

/** Bonus für einen Freibauern nach Reihe. Kein gegnerischer Bauer kann ihn mehr aufhalten. */
const FREIBAUER = [0, 5, 10, 20, 40, 70, 110, 0];

const ausMitte = (f: number) => Math.abs(2 * linie(f) - 7) + Math.abs(2 * reihe(f) - 7);
const abstand = (a: number, b: number) => Math.abs(linie(a) - linie(b)) + Math.abs(reihe(a) - reihe(b));

// Bauern je Linie, mit einem leeren Rand links und rechts. Einmal angelegt, weil die Suche millionenfach fragt.
const weissAnzahl = new Int8Array(10);
const schwarzAnzahl = new Int8Array(10);
const weissHinten = new Int8Array(10);
const schwarzHinten = new Int8Array(10);
const steine = new Uint8Array(32);

/** Schätzt die Stellung aus Sicht der Seite am Zug, in Hundertstel Bauern. */
export function bewerte(s: Stellung): number {
  const { felder } = s;
  let mitte = 0;
  let ende = 0;
  let phase = 0;
  let laeuferW = 0;
  let laeuferS = 0;
  let n = 0;
  let figurenW = 0;
  let figurenS = 0;
  weissAnzahl.fill(0);
  schwarzAnzahl.fill(0);
  weissHinten.fill(9);
  schwarzHinten.fill(-1);

  for (let f = 0; f < 120; f++) {
    if (f & 0x88) {
      f += 7;
      continue;
    }
    const stein = felder[f];
    if (stein === 0) continue;
    mitte += MITTE[(stein + 6) * 128 + f];
    ende += ENDE[(stein + 6) * 128 + f];
    phase += PHASE[stein < 0 ? -stein : stein];
    steine[n++] = f;
    if (stein !== KOENIG && stein !== -KOENIG) {
      if (stein > 0) figurenW++;
      else figurenS++;
    }
    const l = linie(f) + 1;
    if (stein === BAUER) {
      weissAnzahl[l]++;
      if (reihe(f) < weissHinten[l]) weissHinten[l] = reihe(f);
    } else if (stein === -BAUER) {
      schwarzAnzahl[l]++;
      if (reihe(f) > schwarzHinten[l]) schwarzHinten[l] = reihe(f);
    } else if (stein === LAEUFER) laeuferW++;
    else if (stein === -LAEUFER) laeuferS++;
  }

  let extra = (laeuferW > 1 ? 30 : 0) - (laeuferS > 1 ? 30 : 0);
  for (let l = 1; l <= 8; l++) {
    extra -= 12 * (Math.max(0, weissAnzahl[l] - 1) - Math.max(0, schwarzAnzahl[l] - 1));
    if (weissAnzahl[l] && !weissAnzahl[l - 1] && !weissAnzahl[l + 1]) extra -= 12;
    if (schwarzAnzahl[l] && !schwarzAnzahl[l - 1] && !schwarzAnzahl[l + 1]) extra += 12;
  }
  for (let i = 0; i < n; i++) {
    const f = steine[i];
    const stein = felder[f];
    const l = linie(f) + 1;
    const r = reihe(f);
    if (stein === BAUER) {
      if (Math.max(schwarzHinten[l - 1], schwarzHinten[l], schwarzHinten[l + 1]) <= r) extra += FREIBAUER[r];
    } else if (stein === -BAUER) {
      if (Math.min(weissHinten[l - 1], weissHinten[l], weissHinten[l + 1]) >= r) extra -= FREIBAUER[7 - r];
    } else if (stein === TURM && !weissAnzahl[l]) extra += schwarzAnzahl[l] ? 10 : 20;
    else if (stein === -TURM && !schwarzAnzahl[l]) extra -= weissAnzahl[l] ? 10 : 20;
  }

  // Im Mittelspiel braucht der König Bauern vor sich.
  const kW = linie(s.koenig(1)) + 1;
  const kS = linie(s.koenig(-1)) + 1;
  for (let l = -1; l <= 1; l++) {
    if (kW + l >= 1 && kW + l <= 8 && !weissAnzahl[kW + l]) mitte -= 18;
    if (kS + l >= 1 && kS + l <= 8 && !schwarzAnzahl[kS + l]) mitte += 18;
  }

  // Gegen einen einsamen König: an den Rand drängen und den eigenen König heranführen.
  if (!figurenS && figurenW) ende += draenge(s, 1);
  else if (!figurenW && figurenS) ende -= draenge(s, -1);

  const p = Math.min(phase, VOLLE_PHASE);
  const summe = (mitte * p + ende * (VOLLE_PHASE - p)) / VOLLE_PHASE + extra;
  // Wer am Zug ist, hat einen kleinen Vorteil.
  return Math.trunc(summe) * s.amZug + 10;
}

function draenge(s: Stellung, farbe: Farbe): number {
  const gejagter = s.koenig(-farbe as Farbe);
  return 10 * ausMitte(gejagter) + 8 * (14 - abstand(gejagter, s.koenig(farbe)));
}

