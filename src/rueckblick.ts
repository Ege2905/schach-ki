import type { Pfeil } from "./brett";
import { besterAblauf, chance, findeFehler, kommentierePartie, schluesselmoment, type Fehler, type Kommentar, type Note, type Punkt } from "./schach/rueckblick";
import type { Bericht } from "./schach/rueckblick-arbeiter";
import type { Partie } from "./schach/partie";
import type { Farbe, Zug } from "./schach/stellung";
import { urteil } from "./urteil";

const ZEICHEN: Partial<Record<Note, string>> = { ungenau: "?!", fehler: "?", patzer: "??" };
const SPALTEN: Note[][] = [["best", "buch", "einzig"], ["gut", "egal"], ["ungenau"], ["fehler"], ["patzer"]];
const SCHRITTZEIT = 1500;

/**
 * Zeigt nach der Partie als Kurve, wer wann besser stand. Erst im Endfenster, danach in der Tafel.
 * Eine Stelle ist die Zahl der gespielten Halbzüge: 0 ist die Grundstellung.
 */
export class Rueckblick {
  /** Wurde schon eine Partie zum Ansehen geladen? */
  aktiv = false;
  stelle = 0;
  private arbeiter: Worker | null = null;
  private zuege: Zug[] = [];
  private namen: string[] = [];
  private mensch: Farbe = 1;
  private sieger: Farbe | 0 = 0;
  private punkte: Punkt[] = [];
  private fertig = false;
  private fehler: Fehler[] = [];
  private moment: Fehler | undefined;
  private kommentare: Kommentar[] = [];
  /** Der beste Ablauf, falls er gerade statt der Partie gezeigt wird, und wie viele seiner Züge zu sehen sind */
  private ablauf: ReturnType<typeof besterAblauf> | null = null;
  private schritt = 0;
  private wecker = 0;
  /** Hat der Mensch selbst eine Stelle gewählt? Dann springt die Anzeige nicht mehr von allein. */
  private selbstGewaehlt = false;
  private imFenster = true;

  constructor(private readonly kasten: HTMLElement, private readonly beiSprung: () => void) {
    const kurve = this.teil("kurve");
    kurve.addEventListener("pointerdown", (e) => {
      if (e.button !== 0) return;
      // Im Endfenster öffnet der Klick den Rückblick. Danach kann man die Stelle auch ziehen.
      if (!this.imFenster) kurve.setPointerCapture(e.pointerId);
      this.springe(this.stelleBei(e.clientX));
    });
    kurve.addEventListener("pointermove", (e) => {
      if (kurve.hasPointerCapture(e.pointerId)) this.springe(this.stelleBei(e.clientX));
    });
    kurve.addEventListener("keydown", (e) => {
      const ziel = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1, Home: -Infinity, End: Infinity }[e.key];
      if (ziel === undefined) return;
      e.preventDefault();
      this.blaettere(ziel);
    });
    this.teil("anfang").onclick = () => this.blaettere(-Infinity);
    this.teil("davor").onclick = () => this.blaettere(-1);
    this.teil("danach").onclick = () => this.blaettere(1);
    this.teil("schluss").onclick = () => this.blaettere(Infinity);
    this.teil("zeigeAblauf").onclick = () => this.spieleAblauf();
    this.teil("nochmal").onclick = () => this.spieleAblauf();
    this.teil("schliesse").onclick = () => this.springe(this.stelle);
  }

  /** Beginnt im Hintergrund mit der Untersuchung. Die Kurve wächst dabei mit. */
  starte(partie: Partie, mensch: Farbe, fenster: HTMLElement): void {
    this.beende();
    this.zuege = [...partie.zuege];
    this.namen = [...partie.namen];
    this.mensch = mensch;
    this.sieger = partie.ende?.sieger ?? 0;
    this.stelle = this.zuege.length;
    this.aktiv = true;
    this.imFenster = true;
    fenster.replaceChildren(this.kasten);
    this.kasten.hidden = false;
    this.zeichne();
    this.arbeiter = new Worker(new URL("./schach/rueckblick-arbeiter.ts", import.meta.url), { type: "module" });
    this.arbeiter.onmessage = ({ data }: MessageEvent<Bericht>) => {
      this.punkte = data.punkte;
      if (data.fertig) this.schliesseAb();
      this.zeichne();
    };
    this.arbeiter.postMessage(this.zuege);
  }

  beende(): void {
    this.arbeiter?.terminate();
    this.arbeiter = null;
    this.aktiv = this.fertig = this.selbstGewaehlt = false;
    this.punkte = [];
    this.fehler = [];
    this.kommentare = [];
    this.moment = undefined;
    this.verlasseAblauf();
    this.kasten.hidden = true;
  }

  /** Zieht vom Endfenster in die Tafel um und zeigt den Schlüsselmoment. */
  oeffne(nach: Element): void {
    this.imFenster = false;
    nach.after(this.kasten);
    if (!this.selbstGewaehlt) this.zumSchwerstenFehler();
    this.beiSprung();
    this.zeichne();
    this.teil("kurve").focus({ preventScroll: true });
  }

  private zumSchwerstenFehler(): void {
    const ziel = this.moment ?? this.fehler[0];
    if (ziel) this.stelle = ziel.index + 1;
  }

  springe(stelle: number): void {
    this.verlasseAblauf();
    this.selbstGewaehlt = true;
    this.stelle = Math.max(0, Math.min(this.zuege.length, stelle));
    this.zeichne();
    this.beiSprung();
  }

  /** Geht in der Partie weiter oder, wenn er offen ist, im besten Ablauf. */
  private blaettere(schritte: number): void {
    if (this.ablauf) this.zeigeSchritt(this.schritt + schritte);
    else this.springe(this.stelle + schritte);
  }

  // ---- Bester Ablauf ----

  /** Der Ablauf beginnt vor dem gezeigten Zug: So sieht man, was statt dessen möglich war. */
  private get beginn(): number {
    return Math.max(0, this.stelle - 1);
  }

  private spieleAblauf(): void {
    this.ablauf ??= besterAblauf(this.zuege, this.punkte[this.beginn], this.beginn);
    this.zeigeSchritt(0);
    const { length } = this.ablauf;
    const weiter = () => {
      this.zeigeSchritt(this.schritt + 1);
      if (this.schritt < length) this.wecker = window.setTimeout(weiter, SCHRITTZEIT);
    };
    this.wecker = window.setTimeout(weiter, SCHRITTZEIT / 2);
  }

  private zeigeSchritt(schritt: number): void {
    clearTimeout(this.wecker);
    this.schritt = Math.max(0, Math.min(this.ablauf!.length, schritt));
    this.zeichne();
    this.beiSprung();
  }

  private verlasseAblauf(): void {
    clearTimeout(this.wecker);
    this.ablauf = null;
    this.schritt = 0;
  }

  /** Alle Züge, die zur gezeigten Stellung führen */
  get folge(): Zug[] {
    if (!this.ablauf) return this.zuege.slice(0, this.stelle);
    return [...this.zuege.slice(0, this.beginn), ...this.ablauf.slice(0, this.schritt).map((z) => z.zug)];
  }

  get zeigtAblauf(): boolean {
    return !!this.ablauf;
  }

  get amEnde(): boolean {
    return !this.ablauf && this.stelle === this.zuege.length;
  }

  zeichen(stelle: number): string {
    const k = this.kommentare[stelle - 1];
    return (k && ZEICHEN[k.note]) ?? "";
  }

  /** Bewertung der gezeigten Stellung aus Sicht von Weiß */
  get wert(): number {
    return this.punkte[this.ablauf ? this.beginn : this.stelle]?.wert ?? 0;
  }

  /** Bei einem Fehler: rot der gespielte Zug, grün der bessere. Im besten Ablauf: grün der letzte Zug. */
  get pfeile(): Pfeil[] {
    if (this.ablauf) return this.ablauf.slice(Math.max(0, this.schritt - 1), this.schritt).map(({ zug }) => ({ zug, staerke: 0.8, art: "tipp" }));
    const f = this.fehlerHier;
    if (!f) return [];
    return [
      { zug: this.zuege[f.index], staerke: 0.8, art: "fehler" },
      { zug: this.punkte[f.index].linie[0], staerke: 0.8, art: "tipp" },
    ];
  }

  private get fehlerHier(): Fehler | undefined {
    return this.fehler.find((f) => f.index === this.stelle - 1);
  }

  private schliesseAb(): void {
    this.arbeiter?.terminate();
    this.arbeiter = null;
    this.fertig = true;
    this.fehler = findeFehler(this.zuege, this.punkte);
    this.moment = schluesselmoment(this.fehler, this.sieger);
    this.kommentare = kommentierePartie(this.zuege, this.punkte, this.mensch);
    this.zeichneBilanz();
    if (this.imFenster) return;
    if (!this.selbstGewaehlt) this.zumSchwerstenFehler();
    this.beiSprung();
  }

  // ---- Anzeige ----

  private teil(name: string): HTMLElement {
    return this.kasten.querySelector<HTMLElement>(`[data-teil="${name}"]`)!;
  }

  private stelleBei(x: number): number {
    const r = this.teil("kurve").getBoundingClientRect();
    return Math.round(((x - r.left) / r.width) * this.zuege.length);
  }

  /** Abstand vom oberen Rand in Prozent. Oben steht der Mensch besser, egal mit welcher Farbe. */
  private hoehe(i: number): number {
    const weiss = chance(this.punkte[i].wert);
    return 100 * (1 - (this.mensch > 0 ? weiss : 1 - weiss));
  }

  private zeichne(): void {
    const n = this.zuege.length;
    const x = (i: number) => (100 * i) / n;
    // Etwas Luft oben und unten, damit die Linie bei 0 und 100 Prozent nicht abgeschnitten wird.
    const y = (i: number) => 4 + 0.92 * this.hoehe(i);
    const punkte = this.punkte.map((_, i) => `${x(i).toFixed(2)} ${y(i).toFixed(2)}`);
    const linie = punkte.length ? `M${punkte.join("L")}` : "";
    this.teil("linie").setAttribute("d", linie);
    this.teil("flaeche").setAttribute("d", linie && `${linie}V100H0z`);

    const setze = (name: string, i: number, sichtbar: boolean) => {
      const el = this.teil(name);
      el.hidden = !sichtbar || !this.punkte[i];
      if (el.hidden) return;
      el.style.left = `${x(i)}%`;
      el.style.top = `${y(i)}%`;
    };
    setze("punkt", (this.moment?.index ?? 0) + 1, !!this.moment);
    setze("zeiger", this.stelle, !this.imFenster);

    const stelle = this.imFenster && this.moment ? this.moment.index + 1 : this.stelle;
    const [titel, text, stand = ""] = this.ablauf ? this.beschreibeAblauf() : this.beschreibe(stelle);
    this.teil("stand").textContent = stand;
    this.zeichneAblauf();
    this.teil("titel").textContent = titel;
    this.teil("text").textContent = text;
    this.kasten.classList.toggle("im-fenster", this.imFenster);
    const kurve = this.teil("kurve");
    kurve.setAttribute("aria-valuemax", String(n));
    kurve.setAttribute("aria-valuenow", String(stelle));
    kurve.setAttribute("aria-valuetext", `${titel}. ${text} ${stand}`);
    const amAnfang = this.ablauf ? this.schritt === 0 : stelle === 0;
    const amSchluss = this.ablauf ? this.schritt === this.ablauf.length : stelle === n;
    for (const [name, aus] of [["anfang", amAnfang], ["davor", amAnfang], ["danach", amSchluss], ["schluss", amSchluss], ["zeigeAblauf", !this.fertig]] as const) {
      (this.teil(name) as HTMLButtonElement).disabled = aus;
    }
  }

  private zeichneAblauf(): void {
    const { ablauf } = this;
    this.teil("zeigeAblauf").hidden = !!ablauf;
    this.kasten.querySelector<HTMLElement>("#abhier")!.hidden = !!ablauf;
    for (const name of ["ablauf", "nochmal", "schliesse"]) this.teil(name).hidden = !ablauf;
    this.teil("bilanz").hidden = !!ablauf || !this.fertig;
    if (!ablauf) return;
    this.teil("ablauf").replaceChildren(...ablauf.map(({ name, text }, i) => {
      const zeile = document.createElement("li");
      const knopf = document.createElement("button");
      const zug = document.createElement("strong");
      const stelle = this.beginn + i;
      zug.textContent = `${Math.floor(stelle / 2) + 1}${stelle % 2 ? " …" : "."} ${name}`;
      const satz = document.createElement("span");
      satz.textContent = text;
      knopf.type = "button";
      knopf.append(zug, satz);
      knopf.classList.toggle("gezeigt", i === this.schritt - 1);
      if (i === this.schritt - 1) knopf.setAttribute("aria-current", "step");
      knopf.onclick = () => {
        this.zeigeSchritt(i + 1);
        this.teil("ablauf").querySelectorAll("button")[i].focus({ preventScroll: true });
      };
      zeile.append(knopf);
      return zeile;
    }));
  }

  private beschreibeAblauf(): [string, string, string] {
    const { beginn } = this;
    const gespielt = this.zuege[beginn];
    const gleich = gespielt === this.ablauf![0].zug;
    return [
      gleich ? `Bester Ablauf mit ${this.namen[beginn]}` : `Bester Ablauf statt ${this.namen[beginn]}`,
      gleich ? "Der gespielte Zug war der beste. Damit rechnet die KI danach:" : "So geht es weiter, wenn beide Seiten ihre besten Züge spielen:",
      gleich ? `${urteil(this.wert, false)}.` : `${urteil(this.wert, false)}. In der Partie danach: ${urteil(this.punkte[beginn + 1].wert, beginn + 1 === this.zuege.length)}.`,
    ];
  }

  private zeichneBilanz(): void {
    const zeilen = [["Du", this.mensch], ["KI", -this.mensch]] as const;
    this.teil("bilanz").querySelector("tbody")!.replaceChildren(...zeilen.map(([wer, farbe]) => {
      const noten = this.kommentare.filter((_, i) => (i % 2 ? -1 : 1) === farbe).map((k) => k.note);
      const zeile = document.createElement("tr");
      const kopf = document.createElement("th");
      kopf.scope = "row";
      kopf.textContent = wer;
      zeile.append(kopf, ...SPALTEN.map((spalte) => {
        const zelle = document.createElement("td");
        zelle.textContent = String(noten.filter((x) => spalte.includes(x)).length);
        return zelle;
      }));
      return zeile;
    }));
  }

  private beschreibe(stelle: number): [string, string, string?] {
    const nummer = Math.ceil(stelle / 2);
    const istMoment = !!this.moment && stelle === this.moment.index + 1;
    if (this.imFenster) {
      if (!this.fertig) return ["Der Verlauf deiner Partie", "Die KI sucht den Schlüsselmoment …"];
      if (!istMoment) return ["Der Verlauf deiner Partie", "Kein einzelner Zug hat die Partie entschieden. Sie kippte Stück für Stück."];
    }
    const titel = stelle === 0 ? "Grundstellung" : istMoment ? `Schlüsselmoment: Zug ${nummer}` : `Zug ${nummer}: ${this.namen[stelle - 1]}${this.zeichen(stelle)}`;
    const punkt = this.punkte[stelle];
    const stand = punkt ? `${urteil(punkt.wert, stelle === this.zuege.length)}.` : "";
    const kommentar = this.kommentare[stelle - 1];
    if (this.imFenster) return [titel, kommentar.text];
    if (stelle === 0) return [titel, "Blättere durch die Partie. Zu jedem Zug gibt es einen Kommentar.", stand];
    return [titel, kommentar?.text ?? "Der Kommentar kommt gleich …", stand];
  }
}
