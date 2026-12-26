import { Partie } from "./partie";
import { STUFEN, entscheide, type Entscheidung } from "./stufen";
import { Suche, type Gedanke } from "./suche";
import type { Zug } from "./stellung";

export type Auftrag = { zuege: Zug[]; stufe: number; /** Ein Tipp nutzt weder Buch noch Fehler. */ tipp: boolean };
export type Antwort = { art: "gedanke"; gedanke: Gedanke } | ({ art: "fertig" } & Entscheidung);

/**
 * Läuft in einem eigenen Faden neben der Seite. So bleibt die Oberfläche flüssig,
 * auch wenn die Suche mehrere Sekunden rechnet.
 */
const suche = new Suche();
const sende = (a: Antwort) => self.postMessage(a);

self.onmessage = ({ data }: MessageEvent<Auftrag>) => {
  const partie = new Partie();
  for (const z of data.zuege) partie.ziehe(z);
  const melde = (gedanke: Gedanke) => sende({ art: "gedanke", gedanke });
  if (data.tipp) {
    const gedanke = suche.denke(partie.stellung, { zeit: 1000 }, melde);
    sende({ art: "fertig", zug: gedanke.linie[0], ausBuch: false, gedanke });
  } else sende({ art: "fertig", ...entscheide(partie, STUFEN[data.stufe], suche, melde) });
};
