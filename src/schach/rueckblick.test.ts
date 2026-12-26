import { describe, expect, it } from "vitest";
import { findeZug } from "./notation";
import { Partie } from "./partie";
import { ABLAUF, besterAblauf, chance, erklaere, findeFehler, kommentierePartie, schluesselmoment, untersuche } from "./rueckblick";
import type { Farbe } from "./stellung";
import { MATT, Suche } from "./suche";

function blicke(text: string, sieger: Farbe | 0) {
  const partie = new Partie();
  for (const name of text.split(" ")) partie.ziehe(findeZug(partie.stellung, name)!);
  const { zuege, namen } = partie;
  const punkte = untersuche(zuege, new Suche(), { tiefe: 4 }, { tiefe: 6 });
  const moment = schluesselmoment(findeFehler(zuege, punkte), sieger);
  return { punkte, zuege, moment, kommentare: kommentierePartie(zuege, punkte, 1), name: moment && namen[moment.index], text: moment && erklaere(zuege, punkte, moment, 1) };
}

describe("Rückblick", () => {
  it("rechnet Bewertungen in Gewinnchancen um", () => {
    expect(chance(0)).toBe(0.5);
    expect(chance(300) + chance(-300)).toBeCloseTo(1);
    expect(chance(MATT - 3)).toBe(1);
    expect(chance(3 - MATT)).toBe(0);
  });

  it("findet im Narrenmatt den Zug, der das Matt erlaubt", () => {
    const { punkte, name, text } = blicke("f3 e5 g4 Dh4#", -1);
    expect(punkte).toHaveLength(5);
    expect(punkte[4].wert).toBe(-MATT);
    expect(name).toBe("g4");
    expect(text).toMatch(/^Dein Zug g4 erlaubt ein Matt in 1\. Besser war /);
  });

  it("erkennt eine verlorene Dame", () => {
    const { name, text } = blicke("e4 e5 Dh5 Sc6 Dxf7+ Kxf7", -1);
    expect(name).toBe("Dxf7+");
    expect(text).toMatch(/kostet die Dame, denn darauf folgt Kxf7\. Besser war /);
  });

  it("erkennt ein verpasstes Matt", () => {
    const { name, text } = blicke("e4 e5 Lc4 Sc6 Dh5 Sf6 Sf3", 1);
    expect(name).toBe("Sf6");
    expect(text).toMatch(/^Der KI-Zug Sf6 erlaubt ein Matt in 1/);
    const verpasst = blicke("e4 e5 Lc4 Sc6 Dh5 Sf6 Sf3", -1);
    expect(verpasst.text).toBe("Dein Zug Sf3 verpasst ein Matt in 1. Richtig war Dxf7#.");
  });

  it("benotet jeden Zug", () => {
    const { kommentare } = blicke("e4 e5 Dh5 Sc6 Dxf7+ Kxf7", -1);
    expect(kommentare.map((k) => k.note)).toEqual(["buch", "buch", expect.any(String), expect.any(String), "patzer", "einzig"]);
    expect(kommentare[5].text).toBe("Der einzige erlaubte Zug. Schlägt zurück und wehrt das Schach ab.");
  });

  it("zeigt den besten Zug und die fünf danach", () => {
    const { punkte, zuege } = blicke("e4 e5 Dh5 Sc6 Dxf7+", -1);
    const ablauf = besterAblauf(zuege, punkte[4], 4);
    expect(ablauf).toHaveLength(ABLAUF);
    expect(ablauf[0].name).not.toBe("Dxf7+");
    // Ein Matt beendet den Ablauf früher.
    const matt = blicke("e4 e5 Lc4 Sc6 Dh5 Sf6 Sf3", -1);
    expect(besterAblauf(matt.zuege, matt.punkte[6], 6)).toEqual([expect.objectContaining({ name: "Dxf7#", text: "Setzt matt." })]);
  });

  it("erfindet in einer normalen Eröffnung keinen Fehler", () => {
    expect(blicke("e4 e5 Sf3 Sc6 Lb5 a6 La4 Sf6 O-O Le7", 0).moment).toBeUndefined();
  });
});
