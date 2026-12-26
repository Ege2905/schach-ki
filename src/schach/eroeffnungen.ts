/** Bekannte Eröffnungen. Die KI spielt sie aus dem Gedächtnis, damit nicht jede Partie gleich beginnt. */
export const EROEFFNUNGEN: { name: string; zuege: string }[] = [
  { name: "Spanische Partie", zuege: "e4 e5 Sf3 Sc6 Lb5 a6 La4 Sf6 O-O Le7 Te1 b5 Lb3 d6 c3 O-O" },
  { name: "Berliner Verteidigung", zuege: "e4 e5 Sf3 Sc6 Lb5 Sf6 O-O Sxe4 d4 Sd6" },
  { name: "Italienische Partie", zuege: "e4 e5 Sf3 Sc6 Lc4 Lc5 c3 Sf6 d3 d6 O-O O-O" },
  { name: "Zweispringerspiel", zuege: "e4 e5 Sf3 Sc6 Lc4 Sf6 d3 Le7 O-O O-O" },
  { name: "Schottische Partie", zuege: "e4 e5 Sf3 Sc6 d4 exd4 Sxd4 Sf6 Sxc6 bxc6" },
  { name: "Russische Verteidigung", zuege: "e4 e5 Sf3 Sf6 Sxe5 d6 Sf3 Sxe4 d4 d5" },
  { name: "Wiener Partie", zuege: "e4 e5 Sc3 Sf6 f4 d5 fxe5 Sxe4" },
  { name: "Sizilianisch, Najdorf", zuege: "e4 c5 Sf3 d6 d4 cxd4 Sxd4 Sf6 Sc3 a6 Le3 e5 Sb3 Le6" },
  { name: "Sizilianisch, Drachen", zuege: "e4 c5 Sf3 d6 d4 cxd4 Sxd4 Sf6 Sc3 g6 Le3 Lg7 f3 O-O" },
  { name: "Sizilianisch, Taimanow", zuege: "e4 c5 Sf3 e6 d4 cxd4 Sxd4 Sc6 Sc3 Dc7" },
  { name: "Französische Verteidigung", zuege: "e4 e6 d4 d5 Sc3 Sf6 Lg5 Le7 e5 Sfd7" },
  { name: "Französisch, Vorstoßvariante", zuege: "e4 e6 d4 d5 e5 c5 c3 Sc6 Sf3 Db6" },
  { name: "Caro-Kann", zuege: "e4 c6 d4 d5 Sc3 dxe4 Sxe4 Lf5 Sg3 Lg6 h4 h6" },
  { name: "Caro-Kann, Vorstoßvariante", zuege: "e4 c6 d4 d5 e5 Lf5 Sf3 e6 Le2 Sd7" },
  { name: "Skandinavische Verteidigung", zuege: "e4 d5 exd5 Dxd5 Sc3 Da5 d4 Sf6 Sf3 Lf5" },
  { name: "Pirc-Verteidigung", zuege: "e4 d6 d4 Sf6 Sc3 g6 Sf3 Lg7 Le2 O-O" },
  { name: "Damengambit, abgelehnt", zuege: "d4 d5 c4 e6 Sc3 Sf6 Lg5 Le7 e3 O-O Sf3 h6" },
  { name: "Damengambit, angenommen", zuege: "d4 d5 c4 dxc4 Sf3 Sf6 e3 e6 Lxc4 c5" },
  { name: "Slawische Verteidigung", zuege: "d4 d5 c4 c6 Sf3 Sf6 Sc3 dxc4 a4 Lf5" },
  { name: "Londoner System", zuege: "d4 d5 Lf4 Sf6 e3 c5 c3 Sc6 Sd2 e6 Sgf3 Ld6" },
  { name: "Königsindisch", zuege: "d4 Sf6 c4 g6 Sc3 Lg7 e4 d6 Sf3 O-O Le2 e5" },
  { name: "Nimzoindisch", zuege: "d4 Sf6 c4 e6 Sc3 Lb4 e3 O-O Ld3 d5" },
  { name: "Damenindisch", zuege: "d4 Sf6 c4 e6 Sf3 b6 g3 Lb7 Lg2 Le7" },
  { name: "Grünfeldindisch", zuege: "d4 Sf6 c4 g6 Sc3 d5 cxd5 Sxd5 e4 Sxc3 bxc3 Lg7" },
  { name: "Holländische Verteidigung", zuege: "d4 f5 g3 Sf6 Lg2 e6 Sf3 Le7 O-O O-O" },
  { name: "Englische Eröffnung", zuege: "c4 e5 Sc3 Sf6 Sf3 Sc6 g3 d5 cxd5 Sxd5" },
  { name: "Réti-Eröffnung", zuege: "Sf3 d5 g3 Sf6 Lg2 e6 O-O Le7 d3 O-O" },
];

const passt = (zuege: string, bisher: string) => zuege === bisher || zuege.startsWith(`${bisher} `) || bisher === "";

/** Ein Zug aus dem Buch oder null, wenn die Partie dort nicht mehr vorkommt. */
export function buchzug(bisher: string[], zufall = Math.random): string | null {
  const text = bisher.join(" ");
  const weiter = EROEFFNUNGEN.filter((e) => passt(e.zuege, text)).map((e) => e.zuege.split(" ")[bisher.length]).filter(Boolean);
  const auswahl = [...new Set(weiter)];
  return auswahl[Math.floor(zufall() * auswahl.length)] ?? null;
}

/** Name der Eröffnung, sobald nur noch eine infrage kommt. Danach bleibt er stehen. */
export function eroeffnungsname(namen: string[]): string | null {
  for (let n = Math.min(namen.length, 16); n > 0; n--) {
    const treffer = EROEFFNUNGEN.filter((e) => passt(e.zuege, namen.slice(0, n).join(" ")));
    if (treffer.length) return treffer.length === 1 ? treffer[0].name : null;
  }
  return null;
}
