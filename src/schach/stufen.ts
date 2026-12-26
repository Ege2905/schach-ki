import { buchzug } from "./eroeffnungen";
import { findeZug } from "./notation";
import type { Partie } from "./partie";
import type { Gedanke, Grenzen, Suche } from "./suche";
import type { Zug } from "./stellung";

export type Stufe = {
  name: string;
  text: string;
  grenzen: Grenzen;
  /** So weit, in Hundertstel Bauern, verschätzt sich die KI höchstens bei jedem Zug. */
  fehler: number;
};

export const STUFEN: Stufe[] = [
  { name: "Anfänger", text: "Sieht nur den eigenen nächsten Zug und verschätzt sich oft.", grenzen: { tiefe: 1, genau: true }, fehler: 260 },
  { name: "Leicht", text: "Rechnet mit deiner Antwort und macht Fehler.", grenzen: { tiefe: 2, genau: true }, fehler: 110 },
  { name: "Mittel", text: "Denkt drei Halbzüge voraus und patzt selten.", grenzen: { tiefe: 3, genau: true }, fehler: 30 },
  { name: "Stark", text: "Rechnet eine Sekunde lang, so tief sie kommt.", grenzen: { zeit: 1000 }, fehler: 0 },
  { name: "Sehr stark", text: "Rechnet bis zu vier Sekunden pro Zug.", grenzen: { zeit: 4000 }, fehler: 0 },
];

export type Entscheidung = { zug: Zug; ausBuch: boolean; gedanke: Gedanke | null };

export function entscheide(partie: Partie, stufe: Stufe, suche: Suche, melde?: (g: Gedanke) => void, zufall = Math.random): Entscheidung {
  const name = partie.start ? null : buchzug(partie.namen, zufall);
  const ausBuch = name ? findeZug(partie.stellung, name) : undefined;
  if (ausBuch !== undefined) return { zug: ausBuch, ausBuch: true, gedanke: null };
  const gedanke = suche.denke(partie.stellung, stufe.grenzen, melde);
  if (!stufe.fehler) return { zug: gedanke.linie[0], ausBuch: false, gedanke };
  // Jeder Zug bekommt einen zufälligen Irrtum. Ist der Abstand klein, gewinnt dadurch auch mal der falsche.
  const [wahl] = gedanke.zuege
    .map(({ zug, wert }) => ({ zug, wert: wert + zufall() * stufe.fehler }))
    .toSorted((a, b) => b.wert - a.wert);
  return { zug: wahl.zug, ausBuch: false, gedanke };
}
