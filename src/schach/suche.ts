import { bewerte, WERT } from "./bewertung";
import { BAUER, DAME, istEnPassant, nach, umwandlung, von, type Stellung, type Zug } from "./stellung";

export const MATT = 100_000;
const UNENDLICH = 1_000_000;
const MAX_TIEFE = 64;
/** Ab hier bedeutet ein Wert: Matt in Sicht. */
export const MATT_GRENZE = MATT - 1000;

/** Jeder Kniff lässt sich abschalten. So kann man messen, was er bringt, und testen, ob er das Ergebnis verfälscht. */
export type Kniffe = {
  /** Alpha-Beta: Äste weglassen, die das Ergebnis nicht mehr ändern können */
  abschneiden: boolean;
  /** Vielversprechende Züge zuerst */
  sortieren: boolean;
  /** Schon untersuchte Stellungen wiedererkennen */
  gedaechtnis: boolean;
  /** Aussichtslose Äste weniger tief untersuchen. Spart viel, kann aber etwas übersehen. */
  abkuerzen: boolean;
  /** Am Ende alle Schlagfolgen zu Ende rechnen */
  ruhesuche: boolean;
};
const ALLES_AN: Kniffe = { abschneiden: true, sortieren: true, gedaechtnis: true, abkuerzen: true, ruhesuche: true };

export type Grenzen = {
  tiefe?: number;
  /** Bedenkzeit in Millisekunden */
  zeit?: number;
  /** Jeden Zug genau bewerten statt nur den besten. Das kostet Zeit, die schwachen Stufen brauchen es zum Danebengreifen. */
  genau?: boolean;
};

export type Wurzelzug = { zug: Zug; /** nur beim besten Zug und bei `genau` verlässlich */ wert: number; /** So viele Stellungen hat die Suche hinter diesem Zug untersucht. */ stellungen: number };

export type Gedanke = {
  tiefe: number;
  /** aus Sicht der Seite am Zug, in Hundertstel Bauern */
  wert: number;
  /** So geht es weiter, wenn beide Seiten ihre besten Züge spielen. */
  linie: Zug[];
  zuege: Wurzelzug[];
  stellungen: number;
  abgeschnitten: number;
  millisekunden: number;
};

const EINTRAEGE = 1 << 20;
const GENAU = 1;
const MINDESTENS = 2;
const HOECHSTENS = 3;

/** Spielt Züge im Kopf durch und sucht den besten. */
export class Suche {
  private readonly kniffe: Kniffe;
  // Das Gedächtnis: große Zahlenfelder statt Objekten, damit der Speicher ruhig bleibt.
  private readonly merkHash = new Int32Array(EINTRAEGE);
  private readonly merkZug = new Int32Array(EINTRAEGE);
  private readonly merkWert = new Int32Array(EINTRAEGE);
  private readonly merkTiefe = new Int8Array(EINTRAEGE);
  private readonly merkArt = new Uint8Array(EINTRAEGE);
  /** Ruhige Züge, die auf dieser Ebene schon einmal einen Ast widerlegt haben */
  private readonly killer = new Int32Array(2 * (MAX_TIEFE + 1));
  /** Wie oft hat ein Zug von Feld zu Feld schon geholfen? */
  private readonly erfolg = new Int32Array(2 * 128 * 128);
  private readonly linien: Zug[][] = Array.from({ length: MAX_TIEFE + 1 }, () => []);

  private s!: Stellung;
  private stellungen = 0;
  private abgeschnitten = 0;
  private ablauf = Infinity;
  private abgebrochen = false;

  constructor(kniffe: Partial<Kniffe> = {}) {
    this.kniffe = { ...ALLES_AN, ...kniffe };
  }

  /**
   * Sucht erst einen Zug tief, dann zwei, dann drei. Das klingt nach Verschwendung, lohnt sich aber:
   * Jede Runde verrät, welche Züge gut sind, und die nächste schneidet dadurch viel mehr ab.
   */
  denke(s: Stellung, { tiefe = MAX_TIEFE - 1, zeit = Infinity, genau = false }: Grenzen, melde?: (g: Gedanke) => void): Gedanke {
    const beginn = performance.now();
    this.s = s;
    this.stellungen = this.abgeschnitten = 0;
    this.ablauf = beginn + zeit;
    this.abgebrochen = false;
    this.killer.fill(0);
    this.erfolg.fill(0);

    let zuege: Wurzelzug[] = this.sortiere(s.zuege(), 0, 0).map((zug) => ({ zug, wert: 0, stellungen: 0 }));
    if (!zuege.length) throw new Error("Die Partie ist schon zu Ende.");
    const fasse = (t: number, wert: number, linie: Zug[], stand: Wurzelzug[]): Gedanke => ({
      tiefe: t, wert, linie, zuege: stand.map((z) => ({ ...z })),
      stellungen: this.stellungen, abgeschnitten: this.abgeschnitten, millisekunden: performance.now() - beginn,
    });
    let bester = fasse(0, 0, [zuege[0].zug], zuege);
    let gemeldet = beginn;

    for (let t = 1; t <= tiefe; t++) {
      let alpha = -UNENDLICH;
      let linie: Zug[] = [];
      for (const [i, eintrag] of zuege.entries()) {
        const vorher = this.stellungen;
        s.ziehe(eintrag.zug);
        let wert: number;
        if (i === 0 || genau || !this.kniffe.abschneiden) wert = -this.suche(t - 1, -UNENDLICH, UNENDLICH, 1, true);
        else {
          wert = -this.suche(t - 1, -alpha - 1, -alpha, 1, true);
          if (wert > alpha) wert = -this.suche(t - 1, -UNENDLICH, -alpha, 1, true);
        }
        s.zurueck();
        if (this.abgebrochen) break;
        eintrag.wert = wert;
        eintrag.stellungen += this.stellungen - vorher;
        if (wert > alpha) {
          alpha = wert;
          linie = [eintrag.zug, ...this.linien[1]];
          bester = fasse(t, wert, linie, zuege);
        }
        if (melde && performance.now() - gemeldet > 120) {
          gemeldet = performance.now();
          melde({ ...fasse(t, bester.wert, bester.linie, zuege) });
        }
      }
      // Der beste Zug kommt in der nächsten Runde zuerst dran, danach die mit der meisten Arbeit.
      const [erster] = bester.linie;
      zuege = zuege.toSorted((a, b) => Number(b.zug === erster) - Number(a.zug === erster) || b.stellungen - a.stellungen);
      if (this.abgebrochen) break;
      bester = fasse(t, alpha, linie, zuege);
      melde?.(bester);
      if (Math.abs(alpha) > MATT_GRENZE && MATT - Math.abs(alpha) <= t) break;
      if (zeit < Infinity && (zuege.length === 1 || performance.now() - beginn > zeit * 0.55)) break;
    }
    return { ...fasse(bester.tiefe, bester.wert, bester.linie, zuege) };
  }

  /**
   * Der Kern: Was für mich gut ist, ist für dich schlecht. Deshalb genügt eine Funktion für beide Seiten,
   * nur das Vorzeichen wechselt. `alpha` ist, was ich schon sicher habe, `beta`, was du höchstens zulässt.
   */
  private suche(tiefe: number, alpha: number, beta: number, ebene: number, darfAussetzen: boolean): number {
    const { s, kniffe } = this;
    this.linien[ebene].length = 0;
    if ((++this.stellungen & 1023) === 0 && performance.now() > this.ablauf) this.abgebrochen = true;
    if (this.abgebrochen) return 0;
    if (s.ruhig >= 100 || s.wiederholungen() > 0 || s.zuWenigMaterial) return 0;

    const schach = s.imSchach;
    // Im Schach steht zu viel auf dem Spiel, um hier aufzuhören.
    if (schach && kniffe.ruhesuche && ebene < MAX_TIEFE / 2) tiefe++;
    if (tiefe <= 0 || ebene >= MAX_TIEFE) {
      if (kniffe.ruhesuche) return this.ruhesuche(alpha, beta, ebene);
      return s.zuege().length ? bewerte(s) : schach ? ebene - MATT : 0;
    }

    const breit = beta - alpha > 1;
    const platz = s.hashA & (EINTRAEGE - 1);
    let gemerkt: Zug = 0;
    if (kniffe.gedaechtnis && this.merkArt[platz] && this.merkHash[platz] === s.hashB) {
      gemerkt = this.merkZug[platz];
      if (!breit && this.merkTiefe[platz] >= tiefe) {
        const wert = ausGedaechtnis(this.merkWert[platz], ebene);
        const art = this.merkArt[platz];
        if (art === GENAU || (art === MINDESTENS && wert >= beta) || (art === HOECHSTENS && wert <= alpha)) return wert;
      }
    }

    // Steht es selbst dann noch zu gut, wenn ich aussetze, wird der Gegner diesen Ast nie zulassen.
    if (kniffe.abkuerzen && darfAussetzen && !breit && !schach && tiefe >= 3 && beta < MATT_GRENZE && this.hatFiguren() && bewerte(s) >= beta) {
      s.setzeAus();
      const wert = -this.suche(tiefe - 3, -beta, -beta + 1, ebene + 1, false);
      s.setzeWiederEin();
      if (this.abgebrochen) return 0;
      if (wert >= beta) {
        this.abgeschnitten++;
        return beta;
      }
    }

    const zuege = this.sortiere(s.kandidaten(), gemerkt, ebene);
    const anfang = alpha;
    let bester = -UNENDLICH;
    let besterZug: Zug = 0;
    let gespielt = 0;
    for (const zug of zuege) {
      const ruhig = !this.istScharf(zug);
      if (!s.ziehe(zug)) continue;
      gespielt++;
      let wert: number;
      if (!kniffe.abschneiden) wert = -this.suche(tiefe - 1, -UNENDLICH, UNENDLICH, ebene + 1, true);
      else if (gespielt === 1) wert = -this.suche(tiefe - 1, -beta, -alpha, ebene + 1, true);
      else {
        // Späte ruhige Züge sind selten die besten. Erst flacher prüfen, nur bei einer Überraschung genauer.
        const weniger = kniffe.abkuerzen && tiefe >= 3 && gespielt > 4 && ruhig && !schach && !s.imSchach ? (gespielt > 12 ? 2 : 1) : 0;
        wert = -this.suche(tiefe - 1 - weniger, -alpha - 1, -alpha, ebene + 1, true);
        if (weniger && wert > alpha) wert = -this.suche(tiefe - 1, -alpha - 1, -alpha, ebene + 1, true);
        if (wert > alpha && wert < beta) wert = -this.suche(tiefe - 1, -beta, -alpha, ebene + 1, true);
      }
      s.zurueck();
      if (this.abgebrochen) return 0;

      if (wert > bester) {
        bester = wert;
        besterZug = zug;
        if (wert > alpha) {
          alpha = wert;
          this.linien[ebene] = [zug, ...this.linien[ebene + 1]];
        }
      }
      if (kniffe.abschneiden && alpha >= beta) {
        this.abgeschnitten++;
        if (ruhig) this.merkeErfolg(zug, tiefe, ebene);
        break;
      }
    }
    // Je näher das Matt, desto größer der Wert. So wählt die Suche den kürzesten Weg.
    if (!gespielt) return schach ? ebene - MATT : 0;

    if (kniffe.gedaechtnis) {
      this.merkHash[platz] = s.hashB;
      this.merkZug[platz] = besterZug;
      this.merkWert[platz] = insGedaechtnis(bester, ebene);
      this.merkTiefe[platz] = tiefe;
      this.merkArt[platz] = bester >= beta ? MINDESTENS : bester > anfang ? GENAU : HOECHSTENS;
    }
    return bester;
  }

  /** Mitten in einem Schlagabtausch wäre jede Bewertung falsch. Deshalb wird weitergeschlagen, bis Ruhe ist. */
  private ruhesuche(alpha: number, beta: number, ebene: number): number {
    const { s, kniffe } = this;
    if ((++this.stellungen & 1023) === 0 && performance.now() > this.ablauf) this.abgebrochen = true;
    if (this.abgebrochen) return 0;
    const stand = bewerte(s);
    if (stand >= beta && kniffe.abschneiden) return stand;
    if (ebene >= MAX_TIEFE) return stand;
    let bester = stand;
    if (stand > alpha) alpha = stand;
    for (const zug of this.sortiere(s.kandidaten(true), 0, ebene)) {
      const gewinn = WERT[Math.abs(s.felder[nach(zug)])] + (umwandlung(zug) ? 800 : 0) + (istEnPassant(zug) ? 100 : 0);
      if (kniffe.abkuerzen && stand + gewinn + 200 < alpha) continue;
      if (!s.ziehe(zug)) continue;
      const wert = -this.ruhesuche(-beta, -alpha, ebene + 1);
      s.zurueck();
      if (this.abgebrochen) return 0;
      if (wert > bester) bester = wert;
      if (wert > alpha) alpha = wert;
      if (alpha >= beta && kniffe.abschneiden) {
        this.abgeschnitten++;
        break;
      }
    }
    return bester;
  }

  /** Nur mit Bauern kann Zugzwang entstehen, dann wäre Aussetzen ein Vorteil und der Rechentrick falsch. */
  private hatFiguren(): boolean {
    const { felder, amZug } = this.s;
    for (let f = 0; f < 120; f++) {
      if (f & 0x88) continue;
      const stein = felder[f] * amZug;
      if (stein > BAUER && stein <= DAME) return true;
    }
    return false;
  }

  private istScharf(zug: Zug): boolean {
    return this.s.felder[nach(zug)] !== 0 || umwandlung(zug) !== 0 || istEnPassant(zug);
  }

  private merkeErfolg(zug: Zug, tiefe: number, ebene: number): void {
    const { killer } = this;
    if (killer[2 * ebene] !== zug) {
      killer[2 * ebene + 1] = killer[2 * ebene];
      killer[2 * ebene] = zug;
    }
    const i = this.erfolgsplatz(zug);
    this.erfolg[i] = Math.min(this.erfolg[i] + tiefe * tiefe, 800_000);
  }

  private erfolgsplatz(zug: Zug): number {
    return (this.s.amZug > 0 ? 0 : 128 * 128) + von(zug) * 128 + nach(zug);
  }

  /** Je früher der beste Zug drankommt, desto mehr lässt sich abschneiden. */
  private sortiere(zuege: Zug[], gemerkt: Zug, ebene: number): Zug[] {
    if (!this.kniffe.sortieren) return zuege;
    const { felder } = this.s;
    const { killer } = this;
    const rang = zuege.map((zug) => {
      if (zug === gemerkt) return 10_000_000;
      // Mit der billigsten Figur die wertvollste schlagen
      if (this.istScharf(zug)) {
        const opfer = istEnPassant(zug) ? 100 : WERT[Math.abs(felder[nach(zug)])];
        return 2_000_000 + 10 * (opfer + WERT[umwandlung(zug)]) - Math.abs(felder[von(zug)]);
      }
      if (zug === killer[2 * ebene]) return 1_000_001;
      if (zug === killer[2 * ebene + 1]) return 1_000_000;
      return this.erfolg[this.erfolgsplatz(zug)];
    });
    // Einfügen statt sort(): Die Listen sind kurz, und das hier läuft millionenfach.
    for (let i = 1; i < zuege.length; i++) {
      const zug = zuege[i];
      const r = rang[i];
      let k = i - 1;
      for (; k >= 0 && rang[k] < r; k--) {
        zuege[k + 1] = zuege[k];
        rang[k + 1] = rang[k];
      }
      zuege[k + 1] = zug;
      rang[k + 1] = r;
    }
    return zuege;
  }
}

/** Matt wird im Gedächtnis ab der gemerkten Stellung gezählt, in der Suche ab der Wurzel. */
const insGedaechtnis = (wert: number, ebene: number) =>
  wert > MATT_GRENZE ? wert + ebene : wert < -MATT_GRENZE ? wert - ebene : wert;
const ausGedaechtnis = (wert: number, ebene: number) =>
  wert > MATT_GRENZE ? wert - ebene : wert < -MATT_GRENZE ? wert + ebene : wert;
