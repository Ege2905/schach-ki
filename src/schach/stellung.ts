/**
 * Das Brett liegt in einem Feld mit 128 Plätzen, 16 pro Reihe. Nur die linken 8 gehören zum Brett.
 * Der Trick: Bei jedem Platz neben dem Brett ist eines der Bits aus 0x88 gesetzt. Ob ein Zug vom
 * Brett führt, zeigt deshalb eine einzige Rechnung.
 */
export const BAUER = 1;
export const SPRINGER = 2;
export const LAEUFER = 3;
export const TURM = 4;
export const DAME = 5;
export const KOENIG = 6;

/** Weiß ist 1, Schwarz ist -1. Steine tragen das Vorzeichen ihrer Farbe. */
export type Farbe = 1 | -1;
export const WEISS: Farbe = 1;
export const SCHWARZ: Farbe = -1;

/**
 * Ein Zug steckt in einer einzigen Zahl: Startfeld, Zielfeld, Umwandlung und Art.
 * Das spart in der Suche Millionen kleiner Objekte.
 */
export type Zug = number;
const NORMAL = 0;
const DOPPELSCHRITT = 1;
const EN_PASSANT = 2;
const ROCHADE = 3;
const baue = (von: number, nach: number, art = NORMAL, umwandlung = 0): Zug =>
  von | (nach << 7) | (umwandlung << 14) | (art << 17);
export const von = (z: Zug) => z & 127;
export const nach = (z: Zug) => (z >> 7) & 127;
export const umwandlung = (z: Zug) => (z >> 14) & 7;
const art = (z: Zug) => z >> 17;
export const istRochade = (z: Zug) => art(z) === ROCHADE;
export const istEnPassant = (z: Zug) => art(z) === EN_PASSANT;

export const feld = (linie: number, reihe: number) => reihe * 16 + linie;
export const linie = (f: number) => f & 7;
export const reihe = (f: number) => f >> 4;

const SPRUENGE = [33, 31, 18, 14, -14, -18, -31, -33];
const GERADE = [16, -16, 1, -1];
const SCHRAEG = [17, 15, -15, -17];
const ALLE = [...GERADE, ...SCHRAEG];
const RICHTUNGEN = [[], [], SPRUENGE, SCHRAEG, GERADE, ALLE, ALLE];

// ---- Rochaderechte: ein Bit pro Seite ----
const W_KURZ = 1;
const W_LANG = 2;
const S_KURZ = 4;
const S_LANG = 8;
/** Wird auf einem dieser Felder gezogen oder geschlagen, erlischt das Recht. */
const BEHALTE = new Uint8Array(128).fill(15);
BEHALTE[0x00] = 15 & ~W_LANG;
BEHALTE[0x07] = 15 & ~W_KURZ;
BEHALTE[0x04] = 15 & ~(W_KURZ | W_LANG);
BEHALTE[0x70] = 15 & ~S_LANG;
BEHALTE[0x77] = 15 & ~S_KURZ;
BEHALTE[0x74] = 15 & ~(S_KURZ | S_LANG);

// ---- Zobrist: Jede Eigenschaft hat eine Zufallszahl, alle zusammen ergeben den Fingerabdruck ----
let samen = 20260101;
const zufall32 = () => {
  samen = (samen + 0x6d2b79f5) | 0;
  let t = Math.imul(samen ^ (samen >>> 15), 1 | samen);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return t ^ (t >>> 14);
};
const zufallsReihe = (n: number) => Int32Array.from({ length: n }, zufall32);
const STEIN_A = zufallsReihe(13 * 128);
const STEIN_B = zufallsReihe(13 * 128);
const RECHT_A = zufallsReihe(16);
const RECHT_B = zufallsReihe(16);
const PASSANT_A = zufallsReihe(128);
const PASSANT_B = zufallsReihe(128);
const [SEITE_A, SEITE_B] = zufallsReihe(2);

export const START = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
const BUCHSTABEN = " PNBRQK";

/** Werte, die ein Zug zerstört und die `zurueck` wieder braucht */
const PRO_ZUG = 7;

export class Stellung {
  readonly felder = new Int8Array(128);
  amZug: Farbe = WEISS;
  rechte = 0;
  /** Feld, auf dem en passant geschlagen werden darf, sonst -1 */
  enPassant = -1;
  /** Züge beider Seiten seit dem letzten Bauernzug oder Schlagen */
  ruhig = 0;
  nummer = 1;
  /** Fingerabdruck der Stellung aus zweimal 32 Bit */
  hashA = 0;
  hashB = 0;
  private koenigWeiss = 0;
  private koenigSchwarz = 0;
  private readonly stapel: number[] = [];

  constructor(fen = START) {
    const [brett, seite, rechte, passant, ruhig, nummer] = fen.trim().split(/\s+/);
    brett.split("/").forEach((zeile, k) => {
      let l = 0;
      for (const c of zeile) {
        if (c >= "1" && c <= "8") l += Number(c);
        else {
          const gross = c.toUpperCase();
          this.setze(feld(l++, 7 - k), BUCHSTABEN.indexOf(gross) * (c === gross ? 1 : -1));
        }
      }
    });
    if (seite === "b") this.wechsle();
    for (const [i, c] of [..."KQkq"].entries()) if (rechte?.includes(c)) this.rechte |= 1 << i;
    this.hashA ^= RECHT_A[this.rechte];
    this.hashB ^= RECHT_B[this.rechte];
    if (passant && passant !== "-") this.erlaubePassant(feld(passant.charCodeAt(0) - 97, Number(passant[1]) - 1));
    this.ruhig = Number(ruhig ?? 0);
    this.nummer = Number(nummer ?? 1);
  }

  get fen(): string {
    const zeilen = [];
    for (let r = 7; r >= 0; r--) {
      let zeile = "";
      for (let l = 0; l < 8; l++) {
        const s = this.felder[feld(l, r)];
        const c = BUCHSTABEN[Math.abs(s)];
        zeile += s === 0 ? "1" : s > 0 ? c : c.toLowerCase();
      }
      zeilen.push(zeile.replace(/1+/g, (einsen) => String(einsen.length)));
    }
    const rechte = [..."KQkq"].filter((_, i) => this.rechte & (1 << i)).join("") || "-";
    const passant = this.enPassant < 0 ? "-" : "abcdefgh"[linie(this.enPassant)] + (reihe(this.enPassant) + 1);
    return `${zeilen.join("/")} ${this.amZug > 0 ? "w" : "b"} ${rechte} ${passant} ${this.ruhig} ${this.nummer}`;
  }

  koenig(farbe: Farbe): number {
    return farbe > 0 ? this.koenigWeiss : this.koenigSchwarz;
  }

  get imSchach(): boolean {
    return this.bedroht(this.koenig(this.amZug), -this.amZug as Farbe);
  }

  // ---- Züge finden ----

  /** Alle Züge nach Gangart. Ob der eigene König danach im Schach steht, prüft erst `ziehe`. */
  kandidaten(nurSchlagen = false): Zug[] {
    const { felder, amZug } = this;
    const zuege: Zug[] = [];
    for (let f = 0; f < 120; f++) {
      if (f & 0x88) {
        f += 7;
        continue;
      }
      const stein = felder[f] * amZug;
      if (stein <= 0) continue;
      if (stein === BAUER) {
        this.bauernzuege(f, zuege, nurSchlagen);
        continue;
      }
      const gleitet = stein === LAEUFER || stein === TURM || stein === DAME;
      for (const r of RICHTUNGEN[stein]) {
        for (let ziel = f + r; !(ziel & 0x88); ziel += r) {
          const dort = felder[ziel] * amZug;
          if (dort > 0) break;
          if (dort < 0 || !nurSchlagen) zuege.push(baue(f, ziel));
          if (dort < 0 || !gleitet) break;
        }
      }
      if (stein === KOENIG && !nurSchlagen) this.rochaden(f, zuege);
    }
    return zuege;
  }

  private bauernzuege(f: number, zuege: Zug[], nurSchlagen: boolean): void {
    const { felder, amZug } = this;
    const vor = 16 * amZug;
    const letzte = amZug > 0 ? 7 : 0;
    const fuegeHinzu = (ziel: number) => {
      if (reihe(ziel) === letzte) for (const u of [DAME, SPRINGER, TURM, LAEUFER]) zuege.push(baue(f, ziel, NORMAL, u));
      else zuege.push(baue(f, ziel));
    };
    for (const seite of [-1, 1]) {
      const ziel = f + vor + seite;
      if (ziel & 0x88) continue;
      if (felder[ziel] * amZug < 0) fuegeHinzu(ziel);
      else if (ziel === this.enPassant) zuege.push(baue(f, ziel, EN_PASSANT));
    }
    const ziel = f + vor;
    if (felder[ziel] !== 0) return;
    // Eine Umwandlung verändert so viel wie ein Schlagzug und zählt deshalb dazu.
    if (!nurSchlagen || reihe(ziel) === letzte) fuegeHinzu(ziel);
    if (!nurSchlagen && reihe(f) === (amZug > 0 ? 1 : 6) && felder[ziel + vor] === 0) {
      zuege.push(baue(f, ziel + vor, DOPPELSCHRITT));
    }
  }

  private rochaden(k: number, zuege: Zug[]): void {
    const { felder, amZug } = this;
    const [kurz, lang] = amZug > 0 ? [W_KURZ, W_LANG] : [S_KURZ, S_LANG];
    if (!(this.rechte & (kurz | lang))) return;
    const gegner = -amZug as Farbe;
    if (this.bedroht(k, gegner)) return;
    if (this.rechte & kurz && !felder[k + 1] && !felder[k + 2] && !this.bedroht(k + 1, gegner)) {
      zuege.push(baue(k, k + 2, ROCHADE));
    }
    if (this.rechte & lang && !felder[k - 1] && !felder[k - 2] && !felder[k - 3] && !this.bedroht(k - 1, gegner)) {
      zuege.push(baue(k, k - 2, ROCHADE));
    }
  }

  /** Alle erlaubten Züge */
  zuege(): Zug[] {
    return this.kandidaten().filter((z) => {
      if (!this.ziehe(z)) return false;
      this.zurueck();
      return true;
    });
  }

  /** Kann diese Farbe das Feld angreifen? Gesucht wird vom Feld aus nach außen. */
  bedroht(f: number, farbe: Farbe): boolean {
    const { felder } = this;
    const dahinter = f - 16 * farbe;
    for (const seite of [-1, 1]) {
      if (!((dahinter + seite) & 0x88) && felder[dahinter + seite] === BAUER * farbe) return true;
    }
    for (const r of SPRUENGE) if (!((f + r) & 0x88) && felder[f + r] === SPRINGER * farbe) return true;
    for (let i = 0; i < 8; i++) {
      const r = ALLE[i];
      const gleiter = i < 4 ? TURM : LAEUFER;
      for (let ziel = f + r, schritt = 1; !(ziel & 0x88); ziel += r, schritt++) {
        const stein = felder[ziel] * farbe;
        if (stein === 0) continue;
        if (stein === gleiter || stein === DAME || (stein === KOENIG && schritt === 1)) return true;
        break;
      }
    }
    return false;
  }

  // ---- Ziehen und zurücknehmen ----

  /** Führt den Zug aus. Stünde der eigene König danach im Schach, bleibt alles beim Alten und es kommt false. */
  ziehe(zug: Zug): boolean {
    const { felder, amZug } = this;
    const a = von(zug);
    const b = nach(zug);
    const stein = felder[a];
    const opferFeld = istEnPassant(zug) ? b - 16 * amZug : b;
    const opfer = felder[opferFeld];
    this.stapel.push(zug, opfer, this.rechte, this.enPassant, this.ruhig, this.hashA, this.hashB);

    if (opfer) this.nimm(opferFeld);
    this.nimm(a);
    this.setze(b, umwandlung(zug) ? umwandlung(zug) * amZug : stein);
    if (istRochade(zug)) {
      const [ecke, daneben] = b > a ? [b + 1, b - 1] : [b - 2, b + 1];
      this.nimm(ecke);
      this.setze(daneben, TURM * amZug);
    }

    const rechte = this.rechte & BEHALTE[a] & BEHALTE[b];
    if (rechte !== this.rechte) {
      this.hashA ^= RECHT_A[this.rechte] ^ RECHT_A[rechte];
      this.hashB ^= RECHT_B[this.rechte] ^ RECHT_B[rechte];
      this.rechte = rechte;
    }
    this.verbietePassant();
    this.ruhig = opfer || stein === BAUER * amZug ? 0 : this.ruhig + 1;
    if (amZug < 0) this.nummer++;
    this.wechsle();
    if (art(zug) === DOPPELSCHRITT) this.erlaubePassant((a + b) >> 1);

    if (!this.bedroht(this.koenig(amZug), -amZug as Farbe)) return true;
    this.zurueck();
    return false;
  }

  zurueck(): void {
    const { stapel, felder } = this;
    // Einzeln vom Stapel nehmen: splice() würde jedes Mal eine neue Liste anlegen.
    const hashB = stapel.pop()!;
    const hashA = stapel.pop()!;
    const ruhig = stapel.pop()!;
    const enPassant = stapel.pop()!;
    const rechte = stapel.pop()!;
    const opfer = stapel.pop()!;
    const zug = stapel.pop()!;
    this.amZug = -this.amZug as Farbe;
    const { amZug } = this;
    if (amZug < 0) this.nummer--;
    const a = von(zug);
    const b = nach(zug);
    const stein = umwandlung(zug) ? BAUER * amZug : felder[b];
    this.nimm(b);
    this.setze(a, stein);
    if (opfer) this.setze(istEnPassant(zug) ? b - 16 * amZug : b, opfer);
    if (istRochade(zug)) {
      const [ecke, daneben] = b > a ? [b + 1, b - 1] : [b - 2, b + 1];
      this.nimm(daneben);
      this.setze(ecke, TURM * amZug);
    }
    this.rechte = rechte;
    this.enPassant = enPassant;
    this.ruhig = ruhig;
    this.hashA = hashA;
    this.hashB = hashB;
  }

  /** Setzt aus, ohne zu ziehen. Im Schach verboten, die Suche nutzt es nur als Rechentrick. */
  setzeAus(): void {
    this.stapel.push(0, 0, this.rechte, this.enPassant, this.ruhig, this.hashA, this.hashB);
    this.verbietePassant();
    // Mit 0 kann keine Wiederholung über den ausgesetzten Zug hinweg gefunden werden.
    this.ruhig = 0;
    this.wechsle();
  }

  setzeWiederEin(): void {
    const [, , , enPassant, ruhig, hashA, hashB] = this.stapel.splice(-PRO_ZUG);
    this.amZug = -this.amZug as Farbe;
    this.enPassant = enPassant;
    this.ruhig = ruhig;
    this.hashA = hashA;
    this.hashB = hashB;
  }

  // ---- Remis ----

  /** Wie oft gab es diese Stellung schon? Nach Bauernzügen und Schlagen kann sie nicht wiederkehren. */
  wiederholungen(): number {
    const { stapel } = this;
    let anzahl = 0;
    for (let k = 2; k <= this.ruhig; k += 2) {
      const i = stapel.length - k * PRO_ZUG;
      if (i < 0) break;
      if (stapel[i + 5] === this.hashA && stapel[i + 6] === this.hashB) anzahl++;
    }
    return anzahl;
  }

  /** Mit diesem Material ist auf keiner Seite ein Matt möglich. */
  get zuWenigMaterial(): boolean {
    let leichte = 0;
    let laeuferHell = 0;
    let laeuferDunkel = 0;
    for (let f = 0; f < 120; f++) {
      if (f & 0x88) continue;
      const stein = Math.abs(this.felder[f]);
      if (stein === 0 || stein === KOENIG) continue;
      if (stein !== SPRINGER && stein !== LAEUFER) return false;
      leichte++;
      if (stein === LAEUFER) {
        if ((linie(f) + reihe(f)) & 1) laeuferHell++;
        else laeuferDunkel++;
      }
    }
    return leichte <= 1 || laeuferHell === leichte || laeuferDunkel === leichte;
  }

  // ---- Kleine Änderungen, die den Fingerabdruck mitführen ----

  private setze(f: number, stein: number): void {
    this.felder[f] = stein;
    if (stein === KOENIG) this.koenigWeiss = f;
    else if (stein === -KOENIG) this.koenigSchwarz = f;
    this.hashA ^= STEIN_A[(stein + 6) * 128 + f];
    this.hashB ^= STEIN_B[(stein + 6) * 128 + f];
  }

  private nimm(f: number): void {
    const stein = this.felder[f];
    this.felder[f] = 0;
    this.hashA ^= STEIN_A[(stein + 6) * 128 + f];
    this.hashB ^= STEIN_B[(stein + 6) * 128 + f];
  }

  private wechsle(): void {
    this.amZug = -this.amZug as Farbe;
    this.hashA ^= SEITE_A;
    this.hashB ^= SEITE_B;
  }

  /** Zählt nur, wenn wirklich ein Bauer danebensteht. Sonst sähen gleiche Stellungen verschieden aus. */
  private erlaubePassant(f: number): void {
    const { felder, amZug } = this;
    const daneben = f - 16 * amZug;
    const bauer = BAUER * amZug;
    if (![-1, 1].some((s) => !((daneben + s) & 0x88) && felder[daneben + s] === bauer)) return;
    this.enPassant = f;
    this.hashA ^= PASSANT_A[f];
    this.hashB ^= PASSANT_B[f];
  }

  private verbietePassant(): void {
    if (this.enPassant < 0) return;
    this.hashA ^= PASSANT_A[this.enPassant];
    this.hashB ^= PASSANT_B[this.enPassant];
    this.enPassant = -1;
  }
}

/** Zählt alle Zugfolgen dieser Länge. Damit lassen sich die Regeln gegen bekannte Werte prüfen. */
export function perft(s: Stellung, tiefe: number): number {
  if (tiefe === 0) return 1;
  let summe = 0;
  for (const z of s.kandidaten()) {
    if (!s.ziehe(z)) continue;
    summe += perft(s, tiefe - 1);
    s.zurueck();
  }
  return summe;
}
