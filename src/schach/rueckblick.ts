import { WERT } from "./bewertung";
import { EROEFFNUNGEN } from "./eroeffnungen";
import { kommentiere, wen } from "./kommentar";
import { zugname } from "./notation";
import { Partie } from "./partie";
import { istEnPassant, nach, SPRINGER, type Farbe, type Zug } from "./stellung";
import { MATT, MATT_GRENZE, type Grenzen, type Suche } from "./suche";

/** Was die Suche zu einer Stellung der Partie sagt. */
export type Punkt = { /** aus Sicht von Weiß */ wert: number; /** beste Fortsetzung, leer am Ende der Partie */ linie: Zug[] };

export type Fehler = {
  /** Der wievielte Halbzug, ab 0 gezählt? */
  index: number;
  farbe: Farbe;
  /** So viel Gewinnchance ging verloren, 0 bis 1. */
  verlust: number;
};

/** Ab hier gilt ein Zug als Fehler: Er kostet mindestens ein Zehntel der Gewinnchance. */
const FEHLER_AB = 0.1;
const UNGENAU_AB = 0.05;
const PATZER_AB = 0.2;
/** So viel muss ein Fehler kosten, um als Schlüsselmoment zu gelten. */
const MOMENT_AB = 0.15;
/** So viele Verdächtige werden noch einmal gründlicher geprüft. */
const NACHPRUEFEN = 8;
/** So viele Halbzüge lang ist der beste Ablauf: der beste Zug und die fünf danach. */
export const ABLAUF = 6;

/** Wie gut war ein Zug? `egal` heißt: nicht der beste, aber am Ausgang änderte er kaum etwas. */
export type Note = "buch" | "einzig" | "best" | "gut" | "egal" | "ungenau" | "fehler" | "patzer";
export type Kommentar = { note: Note; text: string };

/**
 * Rechnet eine Bewertung in eine Gewinnchance für Weiß um, 0 bis 1.
 * Bei Gleichstand zählt ein verlorener Turm viel, im längst gewonnenen Spiel kaum noch.
 */
export function chance(wert: number): number {
  if (Math.abs(wert) > MATT_GRENZE) return wert > 0 ? 1 : 0;
  return 1 / (1 + Math.exp(-wert / 250));
}

/** In so vielen Zügen ist matt. */
export const mattIn = (wert: number) => Math.ceil((MATT - Math.abs(wert)) / 2);

/** Bewertet jede Stellung der Partie. `punkte` wächst dabei und wird nach jedem Schritt gemeldet. */
export function untersuche(zuege: Zug[], suche: Suche, schnell: Grenzen, gruendlich: Grenzen, melde?: (punkte: Punkt[]) => void): Punkt[] {
  const punkte: Punkt[] = [];
  const partie = new Partie();
  for (let i = 0; i <= zuege.length; i++) {
    punkte.push(pruefe(partie, suche, schnell));
    melde?.(punkte);
    if (i < zuege.length) partie.ziehe(zuege[i]);
  }
  // Ein flüchtiger Blick täuscht sich manchmal. Bevor ein Zug als Fehler gilt, schaut die Suche genauer hin.
  const verdacht = findeFehler(zuege, punkte).slice(0, NACHPRUEFEN);
  for (const i of new Set(verdacht.flatMap(({ index }) => [index, index + 1]))) {
    const stand = new Partie();
    for (const z of zuege.slice(0, i)) stand.ziehe(z);
    punkte[i] = pruefe(stand, suche, gruendlich);
  }
  if (verdacht.length) melde?.(punkte);
  return punkte;
}

function pruefe(partie: Partie, suche: Suche, grenzen: Grenzen): Punkt {
  const { ende, stellung } = partie;
  if (ende) return { wert: ende.sieger * MATT, linie: [] };
  const g = suche.denke(stellung, grenzen);
  const punkt = { wert: g.wert * stellung.amZug, linie: [...g.linie] };
  // Manchmal kennt die Suche nur den Anfang des Ablaufs. Dann denkt sie von dessen Ende aus weiter.
  let gespielt = 0;
  while (true) {
    for (; gespielt < punkt.linie.length; gespielt++) partie.ziehe(punkt.linie[gespielt]);
    if (gespielt >= ABLAUF || partie.ende) break;
    punkt.linie.push(...suche.denke(stellung, { ...grenzen, zeit: (grenzen.zeit ?? Infinity) / 3 }).linie);
  }
  while (gespielt--) partie.zurueck();
  return punkt;
}

/** So viel Gewinnchance hat der Zug seine Seite gekostet. */
function pruefeZug(zuege: Zug[], punkte: Punkt[], index: number): Fehler {
  const farbe: Farbe = index % 2 ? -1 : 1;
  // Der beste Zug kann kein Fehler sein. Ein Unterschied kommt hier nur daher, dass die Suche nun weiter sieht.
  const verlust = zuege[index] === punkte[index].linie[0] ? 0 : farbe * (chance(punkte[index].wert) - chance(punkte[index + 1].wert));
  return { index, farbe, verlust };
}

/** Alle Fehler beider Seiten, der schlimmste zuerst. */
export function findeFehler(zuege: Zug[], punkte: Punkt[]): Fehler[] {
  return zuege
    .map((_, index) => pruefeZug(zuege, punkte, index))
    .filter((f) => f.verlust >= FEHLER_AB)
    .toSorted((a, b) => b.verlust - a.verlust);
}

/** Der schwerste Fehler der Partie. Bei einem Sieg zählt nur, was der Verlierer falsch machte. */
export function schluesselmoment(fehler: Fehler[], sieger: Farbe | 0): Fehler | undefined {
  return fehler.find((f) => f.verlust >= MOMENT_AB && (sieger === 0 || f.farbe === -sieger));
}

/** Sagt in ein, zwei Sätzen, was an dem Zug falsch war und was besser gewesen wäre. */
export function erklaere(zuege: Zug[], punkte: Punkt[], { index, farbe }: Fehler, mensch: Farbe): string {
  const partie = new Partie();
  for (const z of zuege.slice(0, index)) partie.ziehe(z);
  const vorher = punkte[index];
  const nachher = punkte[index + 1];
  const besser = zugname(partie.stellung, vorher.linie[0]);
  partie.ziehe(zuege[index]);
  const zug = `${farbe === mensch ? "Dein Zug" : "Der KI-Zug"} ${partie.namen[index]}`;

  if (vorher.wert * farbe > MATT_GRENZE) return `${zug} verpasst ein Matt in ${mattIn(vorher.wert)}. Richtig war ${besser}.`;
  const tipp = `Besser war ${besser}.`;
  if (nachher.wert * farbe < -MATT_GRENZE) return `${zug} erlaubt ein Matt in ${mattIn(nachher.wert)}. ${tipp}`;
  if (!nachher.linie.length) return `${zug} führt sofort zum Remis. ${tipp}`;

  const [antwort] = nachher.linie;
  const opfer = Math.abs(partie.stellung.felder[nach(antwort)]);
  const kosten = farbe * (vorher.wert - nachher.wert);
  const folge = zugname(partie.stellung, antwort);
  if (opfer >= SPRINGER && kosten >= 0.6 * WERT[opfer]) return `${zug} kostet ${wen(opfer)}, denn darauf folgt ${folge}. ${tipp}`;
  return `${zug} war ein Fehler. Die beste Antwort darauf ist ${folge}. ${tipp}`;
}

/** Gibt jedem Zug der Partie eine Note und einen Satz dazu. */
export function kommentierePartie(zuege: Zug[], punkte: Punkt[], mensch: Farbe): Kommentar[] {
  const partie = new Partie();
  return zuege.map((zug, index): Kommentar => {
    const fehler = pruefeZug(zuege, punkte, index);
    const { stellung } = partie;
    const [bester] = punkte[index].linie;
    const einzig = stellung.zuege().length === 1;
    const besser = zugname(stellung, bester);
    const satz = kommentiere(stellung, zug, letzter(zuege.slice(0, index)));
    partie.ziehe(zug);
    const { namen } = partie;

    if (EROEFFNUNGEN.some((e) => `${e.zuege} `.startsWith(`${namen.join(" ")} `))) return { note: "buch", text: `Bekannter Eröffnungszug. ${satz}` };
    if (einzig) return { note: "einzig", text: `Der einzige erlaubte Zug. ${satz}` };
    if (zug === bester) return { note: "best", text: `Bester Zug. ${satz}` };
    if (fehler.verlust >= FEHLER_AB) {
      return { note: fehler.verlust >= PATZER_AB ? "patzer" : "fehler", text: erklaere(zuege, punkte, fehler, mensch) };
    }
    if (fehler.verlust >= UNGENAU_AB) return { note: "ungenau", text: `Ungenau. ${satz} Genauer war ${besser}.` };
    // Ist die Partie schon entschieden, kostet auch ein großer Fehler kaum Gewinnchance. Ein Matt gehört trotzdem erwähnt.
    const vorher = fehler.farbe * punkte[index].wert;
    const nachher = fehler.farbe * punkte[index + 1].wert;
    if (nachher < -MATT_GRENZE && vorher > -MATT_GRENZE) return { note: "egal", text: `Erlaubt ein Matt in ${mattIn(nachher)}, die Stellung war aber schon verloren. Zäher war ${besser}.` };
    if (vorher > MATT_GRENZE && nachher < MATT_GRENZE) return { note: "egal", text: `Verpasst ein Matt in ${mattIn(vorher)}, steht aber weiter klar auf Gewinn. Schneller war ${besser}.` };
    const kosten = vorher - nachher;
    if (kosten >= 150) return { note: "egal", text: `Nicht der beste Zug, am Ausgang ändert er aber kaum etwas. Besser war ${besser}.` };
    return { note: "gut", text: `Guter Zug. ${satz}` };
  });
}

/** Der beste Ablauf ab einer Stelle der Partie, mit einem Satz zu jedem Zug. */
export function besterAblauf(zuege: Zug[], punkt: Punkt, stelle: number): { zug: Zug; name: string; text: string }[] {
  const partie = new Partie();
  for (const z of zuege.slice(0, stelle)) partie.ziehe(z);
  return punkt.linie.slice(0, ABLAUF).map((zug) => {
    const text = kommentiere(partie.stellung, zug, letzter(partie.zuege));
    partie.ziehe(zug);
    return { zug, name: partie.namen.at(-1)!, text };
  });
}

/** Der letzte Zug und ob er etwas schlug. So erkennt der Kommentar ein Zurückschlagen. */
function letzter(zuege: Zug[]): { zug: Zug; schlug: boolean } | undefined {
  const zug = zuege.at(-1);
  if (zug === undefined) return undefined;
  const partie = new Partie();
  for (const z of zuege.slice(0, -1)) partie.ziehe(z);
  return { zug, schlug: partie.stellung.felder[nach(zug)] !== 0 || istEnPassant(zug) };
}
