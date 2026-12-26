import { figur } from "./figuren";
import { konfetti } from "./konfetti";
import type { Ende } from "./schach/partie";
import { KOENIG, type Farbe } from "./schach/stellung";

/** Zeigt am Ende der Partie, wie sie ausging. */
export class Endfenster {
  private wecker = 0;
  private stoppe = () => {};

  constructor(private readonly fenster: HTMLDialogElement, neuePartie: () => void, geschlossen: () => void) {
    const knopf = (id: string) => fenster.querySelector<HTMLButtonElement>(`#${id}`)!;
    knopf("nochmal").onclick = () => {
      this.schliesse();
      neuePartie();
    };
    knopf("ansehen").onclick = () => this.schliesse();
    // Auch Escape schließt das Fenster. Dann soll kein Konfetti weiterlaufen.
    fenster.addEventListener("close", () => {
      this.stoppe();
      geschlossen();
    });
  }

  get offen(): boolean {
    return this.fenster.open;
  }

  /** Wartet kurz, damit der letzte Zug auf dem Brett zu sehen ist. */
  zeige(ende: Ende, mensch: Farbe, halbzuege: number, stufe: string): void {
    this.schliesse();
    this.wecker = window.setTimeout(() => {
      const ausgang = ende.sieger === 0 ? "remis" : ende.sieger === mensch ? "sieg" : "niederlage";
      const { fenster } = this;
      const zuege = Math.ceil(halbzuege / 2);
      const text = (id: string, inhalt: string) => { fenster.querySelector(`#${id}`)!.textContent = inhalt; };
      fenster.dataset.ausgang = ausgang;
      fenster.querySelector("#koenige")!.innerHTML = figur(KOENIG * mensch) + (ausgang === "remis" ? figur(-KOENIG * mensch) : "");
      text("ausgang", { sieg: "Du hast gewonnen!", niederlage: "Du hast verloren", remis: "Unentschieden" }[ausgang]);
      text("grund", `${ende.grund} nach ${zuege} ${zuege === 1 ? "Zug" : "Zügen"} gegen Stufe „${stufe}“.`);
      fenster.showModal();
      if (ausgang === "sieg") this.stoppe = konfetti(fenster.querySelector("canvas")!);
    }, 700);
  }

  schliesse(): void {
    clearTimeout(this.wecker);
    if (this.fenster.open) this.fenster.close();
  }
}
