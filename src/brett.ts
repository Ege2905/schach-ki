import { figur } from "./figuren";
import { feldname } from "./schach/notation";
import {
  DAME, feld, istRochade, LAEUFER, linie, nach, reihe, SPRINGER, TURM, umwandlung, von,
  type Farbe, type Stellung, type Zug,
} from "./schach/stellung";

export type Pfeil = { zug: Zug; /** 0 bis 1 */ staerke: number; art: "gedanke" | "bester" | "tipp" | "fehler" };

const NAMEN = ["", "Bauer", "Springer", "Läufer", "Turm", "Dame", "König"];
const ruhig = window.matchMedia("(prefers-reduced-motion: reduce)");

/** Zeichnet das Brett und macht aus Klicks, Ziehen und Pfeiltasten Züge. */
export class Brett {
  /** Von welcher Seite schaut man auf das Brett? */
  sicht: Farbe = 1;
  private readonly knoepfe = new Map<number, HTMLButtonElement>();
  private stellung!: Stellung;
  private erlaubt: Zug[] = [];
  private gewaehlt = -1;
  private fokus = feld(4, 1);
  private griff: { feld: number; x: number; y: number; figur: SVGElement; bewegt: boolean; warGewaehlt: boolean } | null = null;

  constructor(
    private readonly gitter: HTMLElement,
    private readonly pfeile: SVGElement,
    private readonly wahl: HTMLDialogElement,
    private readonly beiZug: (z: Zug) => void,
  ) {
    for (let i = 0; i < 64; i++) {
      const knopf = document.createElement("button");
      knopf.type = "button";
      knopf.tabIndex = -1;
      gitter.append(knopf);
    }
    this.ordne();
    gitter.addEventListener("pointerdown", (e) => this.greife(e));
    gitter.addEventListener("pointermove", (e) => this.bewege(e));
    gitter.addEventListener("pointerup", (e) => this.lasseLos(e));
    gitter.addEventListener("pointercancel", () => this.legeZurueck());
    // Mausklicks laufen über die Zeigerereignisse. Hier kommen nur Enter und Leertaste an.
    gitter.addEventListener("click", (e) => {
      if (e.detail === 0) this.tippe(this.feldVon(e.target));
    });
    gitter.addEventListener("keydown", (e) => this.taste(e));
    gitter.addEventListener("contextmenu", (e) => e.preventDefault());
  }

  drehe(sicht: Farbe): void {
    if (sicht === this.sicht) return;
    this.sicht = sicht;
    this.ordne();
  }

  /** Zeigt die Stellung. `erlaubt` ist leer, solange der Mensch nicht dran ist. */
  zeige(stellung: Stellung, erlaubt: Zug[], letzter: Zug | undefined): void {
    this.legeZurueck();
    this.stellung = stellung;
    this.erlaubt = erlaubt;
    this.gewaehlt = -1;
    const schach = stellung.imSchach ? stellung.koenig(stellung.amZug) : -1;
    for (const [f, knopf] of this.knoepfe) {
      const stein = stellung.felder[f];
      if (knopf.dataset.stein !== String(stein)) {
        knopf.dataset.stein = String(stein);
        knopf.innerHTML = stein ? figur(stein) : "";
      }
      const wer = stein ? `, ${NAMEN[Math.abs(stein)]} ${stein > 0 ? "Weiß" : "Schwarz"}` : "";
      knopf.setAttribute("aria-label", feldname(f) + wer + (f === schach ? ", im Schach" : ""));
      knopf.classList.toggle("zuletzt", !!letzter && (f === von(letzter) || f === nach(letzter)));
      knopf.classList.toggle("schach", f === schach);
      knopf.classList.toggle("eigen", erlaubt.some((z) => von(z) === f));
    }
    this.markiere();
  }

  /** Lässt die Figuren eines gerade gezeigten Zuges an ihren Platz gleiten. */
  gleite(zug: Zug): void {
    this.gleiteFigur(von(zug), nach(zug));
    if (istRochade(zug)) {
      const kurz = nach(zug) > von(zug);
      this.gleiteFigur(nach(zug) + (kurz ? 1 : -2), nach(zug) + (kurz ? -1 : 1));
    }
  }

  zeichnePfeile(liste: Pfeil[]): void {
    this.pfeile.innerHTML = liste.map(({ zug, staerke, art }) => {
      const [x1, y1] = this.mitte(von(zug));
      const [x2, y2] = this.mitte(nach(zug));
      const laenge = Math.hypot(x2 - x1, y2 - y1);
      const dicke = 0.05 + 0.13 * staerke;
      const kopf = 0.14 + dicke * 1.5;
      const hals = laenge - kopf - 0.12;
      const d = `M.22 ${-dicke / 2}H${hals}V${-kopf / 1.6}L${laenge - 0.12} 0L${hals} ${kopf / 1.6}V${dicke / 2}H.22z`;
      const winkel = (Math.atan2(y2 - y1, x2 - x1) * 180) / Math.PI;
      return `<path class="${art}" style="opacity:${(0.35 + 0.55 * staerke).toFixed(2)}" d="${d}" transform="translate(${x1} ${y1}) rotate(${winkel.toFixed(2)})"/>`;
    }).join("");
  }

  // ---- Felder ----

  private ordne(): void {
    const alle = [...this.gitter.children] as HTMLButtonElement[];
    this.knoepfe.clear();
    alle.forEach((knopf, i) => {
      const spalte = i % 8;
      const zeile = i >> 3;
      const f = this.sicht > 0 ? feld(spalte, 7 - zeile) : feld(7 - spalte, zeile);
      this.knoepfe.set(f, knopf);
      knopf.dataset.feld = String(f);
      knopf.className = (linie(f) + reihe(f)) % 2 ? "hell" : "dunkel";
      knopf.dataset.linie = zeile === 7 ? feldname(f)[0] : "";
      knopf.dataset.reihe = spalte === 0 ? feldname(f)[1] : "";
      knopf.tabIndex = f === this.fokus ? 0 : -1;
    });
  }

  private feldVon(ziel: EventTarget | null): number {
    const knopf = (ziel as Element | null)?.closest?.<HTMLElement>("[data-feld]");
    return knopf ? Number(knopf.dataset.feld) : -1;
  }

  private mitte(f: number): [number, number] {
    return this.sicht > 0 ? [linie(f) + 0.5, 7.5 - reihe(f)] : [7.5 - linie(f), reihe(f) + 0.5];
  }

  private markiere(): void {
    const ziele = new Set(this.erlaubt.filter((z) => von(z) === this.gewaehlt).map(nach));
    for (const [f, knopf] of this.knoepfe) {
      knopf.classList.toggle("gewaehlt", f === this.gewaehlt);
      knopf.classList.toggle("ziel", ziele.has(f));
    }
  }

  private waehle(f: number): void {
    this.gewaehlt = f;
    this.markiere();
  }

  private gleiteFigur(a: number, b: number): void {
    const bild = this.knoepfe.get(b)?.firstElementChild;
    if (!bild || ruhig.matches) return;
    const [x1, y1] = this.mitte(a);
    const [x2, y2] = this.mitte(b);
    bild.animate(
      [{ transform: `translate(${(x1 - x2) * 100}%, ${(y1 - y2) * 100}%)`, zIndex: 2 }, { transform: "none", zIndex: 2 }],
      { duration: 260, easing: "cubic-bezier(0.2, 0.8, 0.2, 1)" },
    );
  }

  // ---- Eingaben ----

  /** Erster Tipp wählt die Figur, der zweite das Ziel. */
  private tippe(f: number): void {
    if (f < 0) return;
    if (this.gewaehlt >= 0 && f !== this.gewaehlt && this.versuche(this.gewaehlt, f)) return;
    const eigene = this.erlaubt.some((z) => von(z) === f);
    this.waehle(eigene && f !== this.gewaehlt ? f : -1);
  }

  private versuche(a: number, b: number): boolean {
    const passend = this.erlaubt.filter((z) => von(z) === a && nach(z) === b);
    if (!passend.length) return false;
    this.waehle(-1);
    if (passend.length === 1) this.beiZug(passend[0]);
    else this.frageUmwandlung(passend);
    return true;
  }

  private frageUmwandlung(zuege: Zug[]): void {
    const { wahl } = this;
    const farbe = this.stellung.amZug;
    const reihenfolge = [DAME, TURM, LAEUFER, SPRINGER];
    wahl.querySelector("div")!.replaceChildren(...reihenfolge.map((art) => {
      const knopf = document.createElement("button");
      knopf.type = "button";
      knopf.innerHTML = figur(art * farbe);
      knopf.setAttribute("aria-label", NAMEN[art]);
      knopf.onclick = () => {
        wahl.close();
        this.beiZug(zuege.find((z) => umwandlung(z) === art)!);
      };
      return knopf;
    }));
    wahl.showModal();
  }

  private greife(e: PointerEvent): void {
    if (e.button !== 0 || this.griff) return;
    const f = this.feldVon(e.target);
    if (f < 0) return;
    this.setzeFokus(f);
    if (!this.erlaubt.some((z) => von(z) === f)) {
      this.tippe(f);
      return;
    }
    const bild = this.knoepfe.get(f)!.firstElementChild as SVGElement;
    this.griff = { feld: f, x: e.clientX, y: e.clientY, figur: bild, bewegt: false, warGewaehlt: this.gewaehlt === f };
    this.gitter.setPointerCapture(e.pointerId);
    this.waehle(f);
  }

  private bewege(e: PointerEvent): void {
    const { griff } = this;
    if (!griff) return;
    const dx = e.clientX - griff.x;
    const dy = e.clientY - griff.y;
    if (!griff.bewegt && Math.hypot(dx, dy) < 5) return;
    griff.bewegt = true;
    griff.figur.classList.add("schwebt");
    griff.figur.style.transform = `translate(${dx}px, ${dy}px) scale(1.12)`;
  }

  private lasseLos(e: PointerEvent): void {
    const { griff } = this;
    if (!griff) return;
    this.legeZurueck();
    if (griff.bewegt) {
      const ziel = this.feldVon(document.elementsFromPoint(e.clientX, e.clientY).find((el) => el.matches("[data-feld]")) ?? null);
      if (ziel >= 0 && ziel !== griff.feld) this.versuche(griff.feld, ziel);
    } else if (griff.warGewaehlt) this.waehle(-1);
  }

  private legeZurueck(): void {
    if (!this.griff) return;
    this.griff.figur.classList.remove("schwebt");
    this.griff.figur.style.transform = "";
    this.griff = null;
  }

  private setzeFokus(f: number): void {
    this.knoepfe.get(this.fokus)!.tabIndex = -1;
    this.fokus = f;
    this.knoepfe.get(f)!.tabIndex = 0;
  }

  private taste(e: KeyboardEvent): void {
    const schritt = { ArrowUp: 16, ArrowDown: -16, ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (e.key === "Escape") this.waehle(-1);
    if (!schritt) return;
    e.preventDefault();
    const f = this.fokus + schritt * this.sicht;
    if (f & 0x88) return;
    this.setzeFokus(f);
    this.knoepfe.get(f)!.focus();
  }
}

