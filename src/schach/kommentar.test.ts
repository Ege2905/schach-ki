import { expect, it } from "vitest";
import { kommentiere } from "./kommentar";
import { findeZug } from "./notation";
import { Stellung } from "./stellung";

const sage = (fen: string, name: string) => {
  const s = new Stellung(fen);
  const satz = kommentiere(s, findeZug(s, name)!);
  // Der Kommentar spielt Züge im Kopf durch und muss das Brett heil hinterlassen.
  expect(s.fen).toBe(new Stellung(fen).fen);
  return satz;
};

it.each([
  ["Matt", "6k1/5ppp/8/8/8/8/8/R5K1 w - - 0 1", "Ta8#", "Setzt matt."],
  ["ungedeckte Figur", "4k3/8/8/3n4/8/8/8/3R2K1 w - - 0 1", "Txd5", "Schlägt den ungedeckten Springer."],
  ["gedeckte Figur", "4k3/8/4p3/3r4/8/8/8/3Q2K1 w - - 0 1", "Dxd5", "Schlägt den Turm."],
  ["Gabel", "r3q2k/8/8/1N6/8/8/8/6K1 w - - 0 1", "Sc7", "Greift die Dame und den Turm zugleich an."],
  ["Gabel auf zwei Türme", "6k1/8/8/8/4n3/8/8/K2R3R b - - 0 1", "Sf2", "Greift beide Türme an."],
  ["Schach", "4k3/8/8/8/8/8/8/R5K1 w - - 0 1", "Ta8+", "Gibt Schach."],
  ["Schachabwehr", "4k3/8/8/8/8/8/8/r5K1 w - - 0 1", "Kf2", "Wehrt das Schach ab."],
  ["Rettung", "4k3/8/8/2p5/3N4/8/8/6K1 w - - 0 1", "Se2", "Bringt den angegriffenen Springer in Sicherheit."],
  ["stiller Zug", "4k3/8/8/8/8/8/8/6K1 w - - 0 1", "Kh1", "Ein ruhiger Zug."],
  ["Umwandlung", "8/P6k/8/8/8/8/8/6K1 w - - 0 1", "a8D", "Verwandelt den Bauern in eine Dame."],
  ["Rochade", "4k3/8/8/8/8/8/5PPP/4K2R w K - 0 1", "O-O", "Bringt den König in Sicherheit."],
  ["Entwicklung", "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1", "Sf3", "Bringt den Springer ins Spiel."],
  ["Mitte", "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1", "e4", "Besetzt die Mitte."],
  ["Freibauer", "4k3/8/8/P7/8/8/8/6K1 w - - 0 1", "a6", "Treibt den Freibauern voran."],
  ["offene Linie", "4k3/7p/8/8/8/8/P7/R5K1 w - - 0 1", "Tc1", "Stellt den Turm auf eine offene Linie."],
])("erkennt: %s", (_, fen, zug, satz) => expect(sage(fen, zug)).toBe(satz));

it("erkennt für Schwarz dasselbe wie für Weiß", () => {
  expect(sage("6k1/8/8/8/1n6/8/8/R3Q2K b - - 0 1", "Sc2")).toBe("Greift die Dame und den Turm zugleich an.");
});

it("nennt Schutz nur, wenn die Figur vorher wirklich in Gefahr war", () => {
  expect(sage("4k3/8/8/8/3N4/8/4P3/6K1 w - - 0 1", "Kh1")).toBe("Ein ruhiger Zug.");
  expect(sage("3rk3/8/8/8/3N4/8/4P3/6K1 w - - 0 1", "e3")).toBe("Schützt den Springer.");
});
