import { describe, expect, it } from "vitest";
import { bewerte } from "./bewertung";
import { buchzug, EROEFFNUNGEN, eroeffnungsname } from "./eroeffnungen";
import { findeZug, zugname } from "./notation";
import { Partie } from "./partie";
import { Stellung } from "./stellung";
import { entscheide, STUFEN } from "./stufen";
import { MATT, Suche } from "./suche";

const MITTELSPIEL = "r1bqk2r/pp2bppp/2n1pn2/2pp4/3P1B2/2PBPN2/PP1N1PPP/R2QK2R w KQkq - 0 8";
const KIWI = "r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1";

/** Dreht Brett und Farben um. Für die Gegenseite muss alles genauso aussehen. */
const spiegle = (fen: string) => {
  const [brett, seite, rechte, , ...rest] = fen.split(" ");
  const tausche = (t: string) => t.replace(/[a-z]/gi, (c) => (c === c.toUpperCase() ? c.toLowerCase() : c.toUpperCase()));
  const neueRechte = [..."KQkq"].filter((c) => tausche(rechte).includes(c)).join("") || "-";
  return [tausche(brett).split("/").reverse().join("/"), seite === "w" ? "b" : "w", neueRechte, "-", ...rest].join(" ");
};

describe("Bewertung", () => {
  it("behandelt Weiß und Schwarz gleich", () => {
    for (const fen of [MITTELSPIEL, KIWI, "8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - - 0 1", "8/8/8/3k4/8/8/8/R3K3 w - - 0 1"]) {
      expect(bewerte(new Stellung(fen))).toBe(bewerte(new Stellung(spiegle(fen))));
    }
  });
});

describe("Suche", () => {
  it("findet mit Abschneiden genau denselben Wert wie ohne, aber mit viel weniger Arbeit", () => {
    const aus = { abkuerzen: false, gedaechtnis: false, ruhesuche: false };
    for (const fen of [MITTELSPIEL, KIWI]) {
      const alles = new Suche({ ...aus, abschneiden: false }).denke(new Stellung(fen), { tiefe: 3 });
      const klug = new Suche(aus).denke(new Stellung(fen), { tiefe: 3 });
      expect(klug.wert).toBe(alles.wert);
      expect(klug.stellungen).toBeLessThan(alles.stellungen / 5);
    }
  });

  it.each([
    ["Matt in 1", "6k1/5ppp/8/8/8/8/8/R6K w - - 0 1", 1],
    ["Matt in 2", "r2qkb1r/pp2nppp/3p4/2pNN1B1/2BnP3/3P4/PPP2PPP/R2bK2R w KQkq - 1 1", 3],
    ["Matt in 3", "r5rk/5p1p/5R2/4B3/8/8/7P/7K w - - 0 1", 5],
  ])("findet das %s", (_, fen, halbzuege) => {
    const g = new Suche().denke(new Stellung(fen), { tiefe: halbzuege + 2 });
    expect(g.wert).toBe(MATT - halbzuege);
    expect(g.linie).toHaveLength(halbzuege);
  });

  it("lässt die Stellung unverändert und hält die Zeit ein", () => {
    const s = new Stellung(KIWI);
    const g = new Suche().denke(s, { zeit: 300 });
    expect(s.fen).toBe(KIWI);
    expect(g.millisekunden).toBeLessThan(450);
    expect(g.tiefe).toBeGreaterThan(3);
  });

  it("setzt mit dem Turm gegen den einsamen König matt", () => {
    const p = new Partie("8/8/8/3k4/8/8/8/R3K3 w - - 0 1");
    const suche = new Suche();
    while (!p.ende) p.ziehe(suche.denke(p.stellung, { tiefe: 7 }).linie[0]);
    expect(p.ende).toEqual({ sieger: 1, grund: "Schachmatt" });
  });

  it("nimmt im Verlust das Dauerschach", () => {
    // Weiß hat zwei Damen weniger, kann aber ewig Schach geben.
    const s = new Stellung("6k1/6p1/8/7Q/8/8/qq4PP/7K w - - 0 1");
    const g = new Suche().denke(s, { tiefe: 8 });
    expect(g.wert).toBe(0);
    expect(zugname(s, g.linie[0])).toBe("De8+");
  });
});

describe("Eröffnungen und Stufen", () => {
  it("enthält nur erlaubte Züge", () => {
    for (const { name, zuege } of EROEFFNUNGEN) {
      const p = new Partie();
      for (const zug of zuege.split(" ")) {
        const z = findeZug(p.stellung, zug);
        expect(z, `${name}: ${zug}`).toBeDefined();
        p.ziehe(z!);
      }
      expect(eroeffnungsname(p.namen)).toBe(name);
    }
  });

  it("kennt Züge nur, solange die Partie im Buch steht", () => {
    expect(buchzug(["e4", "e5", "Sf3"], () => 0)).toBe("Sc6");
    expect(buchzug(["a4"])).toBeNull();
  });

  it("spielt auf jeder Stufe erlaubte Züge", () => {
    for (const stufe of STUFEN) {
      const p = new Partie(MITTELSPIEL);
      const { zug } = entscheide(p, { ...stufe, grenzen: { ...stufe.grenzen, ...(stufe.grenzen.zeit && { zeit: 100 }) } }, new Suche());
      expect(p.stellung.zuege()).toContain(zug);
    }
  });
});
