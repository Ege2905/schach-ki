import { describe, expect, it } from "vitest";
import { findeZug, zugname } from "./notation";
import { Partie } from "./partie";
import { perft, Stellung } from "./stellung";

/** Bekannte Werte aus dem Chess Programming Wiki. Schon ein einziger falscher Zug verändert die Summe. */
const PERFT: [string, string, number[]][] = [
  ["Grundstellung", "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1", [20, 400, 8902, 197281]],
  ["Rochaden und Fesselungen", "r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1", [48, 2039, 97862]],
  ["En passant im Endspiel", "8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - - 0 1", [14, 191, 2812, 43238, 674624]],
  ["Umwandlungen", "r3k2r/Pppp1ppp/1b3nbN/nP6/BBP1P3/q4N2/Pp1P2PP/R2Q1RK1 w kq - 0 1", [6, 264, 9467, 422333]],
  ["Schach durch Umwandlung", "rnbq1k1r/pp1Pbppp/2p5/8/2B5/8/PPP1NnPP/RNBQK2R w KQ - 1 8", [44, 1486, 62379]],
  ["Mittelspiel", "r4rk1/1pp1qppp/p1np1n2/2b1p1B1/2B1P1b1/P1NP1N2/1PP1QPPP/R4RK1 w - - 0 10", [46, 2079, 89890]],
];

describe("Zuggenerator", () => {
  it.each(PERFT)("%s: findet genau so viele Zugfolgen wie bekannt", (_, fen, werte) => {
    const s = new Stellung(fen);
    werte.forEach((wert, i) => expect(perft(s, i + 1)).toBe(wert));
    expect(s.fen).toBe(fen);
  });

  it("stellt nach dem Zurücknehmen alles wieder her, auch den Fingerabdruck", () => {
    for (const [, fen] of PERFT) {
      const s = new Stellung(fen);
      const { hashA, hashB } = s;
      for (const z of s.zuege()) {
        s.ziehe(z);
        const neu = new Stellung(s.fen);
        expect([s.hashA, s.hashB]).toEqual([neu.hashA, neu.hashB]);
        s.zurueck();
      }
      expect([s.fen, s.hashA, s.hashB]).toEqual([fen, hashA, hashB]);
    }
  });
});

const spiele = (zuege: string, fen?: string) => {
  const p = new Partie(fen);
  for (const name of zuege.split(" ").filter(Boolean)) {
    const z = findeZug(p.stellung, name);
    if (z === undefined) throw new Error(`${name} geht nicht in ${p.stellung.fen}`);
    p.ziehe(z);
  }
  return p;
};

describe("Partie", () => {
  it("erkennt Matt und Patt", () => {
    expect(spiele("f3 e5 g4 Dh4#").ende).toEqual({ sieger: -1, grund: "Schachmatt" });
    expect(new Partie("7k/5Q2/6K1/8/8/8/8/8 b - - 0 1").ende).toEqual({ sieger: 0, grund: "Patt" });
  });

  it("erkennt die dreifache Wiederholung", () => {
    const hinUndHer = "Sf3 Sf6 Sg1 Sg8 ";
    expect(spiele(hinUndHer).ende).toBeNull();
    expect(spiele(hinUndHer.repeat(2)).ende?.grund).toBe("Dreimal dieselbe Stellung");
  });

  it("erkennt die 50-Züge-Regel und zu wenig Material", () => {
    expect(spiele("Ta2", "7k/8/8/8/8/8/8/RK6 w - - 99 80").ende?.sieger).toBe(0);
    expect(new Partie("k7/8/8/8/8/8/8/KN6 w - - 0 1").ende?.sieger).toBe(0);
    expect(new Partie("k7/8/8/8/8/8/8/KNN5 w - - 0 1").ende).toBeNull();
    expect(new Partie("k7/p7/8/8/8/8/8/K7 w - - 0 1").ende).toBeNull();
  });

  it("schreibt Züge eindeutig", () => {
    const namen = (fen: string) => {
      const s = new Stellung(fen);
      return s.zuege().map((z) => zugname(s, z));
    };
    expect(namen("4k3/8/8/8/8/8/8/R4RK1 w - - 0 1")).toEqual(expect.arrayContaining(["Tad1", "Tfd1", "Tf8+"]));
    expect(namen("k7/4P3/8/8/8/8/8/K7 w - - 0 1")).toContain("e8D+");
    expect(namen("7k/8/8/8/R7/8/8/R3K3 w - - 0 1")).toEqual(expect.arrayContaining(["T1a2", "T4a2"]));
  });

  it("gibt die Partie als PGN aus", () => {
    expect(spiele("f3 e5 g4 Dh4#").pgn("Mensch", "KI")).toContain("1. f3 e5 2. g4 Qh4# 0-1");
  });
});
