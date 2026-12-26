import { untersuche, type Punkt } from "./rueckblick";
import { Suche } from "./suche";
import type { Zug } from "./stellung";

export type Bericht = { punkte: Punkt[]; fertig: boolean };

/** Untersucht eine beendete Partie in einem eigenen Faden, während auf der Seite schon das Ergebnis steht. */
self.onmessage = ({ data: zuege }: MessageEvent<Zug[]>) => {
  const sende = (b: Bericht) => self.postMessage(b);
  // Lange Partien bekommen weniger Zeit pro Stellung, damit niemand lange warten muss.
  const zeit = Math.min(150, Math.max(40, 6000 / zuege.length));
  const punkte = untersuche(zuege, new Suche(), { zeit }, { zeit: 250 }, (p) => sende({ punkte: p, fertig: false }));
  sende({ punkte, fertig: true });
};
