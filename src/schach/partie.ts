import { ENGLISCH, zugname } from "./notation";
import { Stellung, type Farbe, type Zug } from "./stellung";

export type Ende = { sieger: Farbe | 0; grund: string };

/** Eine laufende Partie: die Stellung und alles, was bisher geschah. */
export class Partie {
  readonly stellung: Stellung;
  readonly zuege: Zug[] = [];
  readonly namen: string[] = [];

  constructor(readonly start?: string) {
    this.stellung = new Stellung(start);
  }

  ziehe(zug: Zug): void {
    const name = zugname(this.stellung, zug);
    if (!this.stellung.ziehe(zug)) throw new Error(`Verbotener Zug: ${name}`);
    this.zuege.push(zug);
    this.namen.push(name);
  }

  zurueck(): void {
    if (!this.zuege.pop()) return;
    this.namen.pop();
    this.stellung.zurueck();
  }

  get ende(): Ende | null {
    const s = this.stellung;
    if (s.zuege().length === 0) {
      return s.imSchach ? { sieger: -s.amZug as Farbe, grund: "Schachmatt" } : { sieger: 0, grund: "Patt" };
    }
    if (s.zuWenigMaterial) return { sieger: 0, grund: "Zu wenig Figuren für ein Matt" };
    if (s.wiederholungen() >= 2) return { sieger: 0, grund: "Dreimal dieselbe Stellung" };
    if (s.ruhig >= 100) return { sieger: 0, grund: "50 Züge ohne Schlagen und Bauernzug" };
    return null;
  }

  /** Die Partie im üblichen Austauschformat, das andere Schachprogramme lesen. */
  pgn(weiss: string, schwarz: string): string {
    const { ende } = this;
    const ergebnis = !ende ? "*" : ende.sieger === 0 ? "1/2-1/2" : ende.sieger > 0 ? "1-0" : "0-1";
    const s = new Stellung(this.start);
    const text = this.zuege.map((z, i) => {
      const name = zugname(s, z, ENGLISCH);
      s.ziehe(z);
      return i % 2 ? name : `${i / 2 + 1}. ${name}`;
    });
    return `[White "${weiss}"]\n[Black "${schwarz}"]\n[Result "${ergebnis}"]\n\n${[...text, ergebnis].join(" ")}\n`;
  }
}
