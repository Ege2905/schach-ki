import { mattIn } from "./schach/rueckblick";
import { MATT_GRENZE } from "./schach/suche";

const komma = new Intl.NumberFormat("de", { minimumFractionDigits: 1, maximumFractionDigits: 1, signDisplay: "exceptZero" });

/** Sagt eine Bewertung aus Sicht von Weiß in Worten. */
export function urteil(wert: number, vorbei: boolean): string {
  if (vorbei) return wert === 0 ? "Unentschieden" : `${wert > 0 ? "Weiß" : "Schwarz"} hat gewonnen`;
  const wer = wert > 0 ? "Weiß" : "Schwarz";
  const betrag = Math.abs(wert);
  if (betrag > MATT_GRENZE) return `${wer} setzt in ${mattIn(wert)} matt`;
  const stand = betrag < 30 ? "Ausgeglichen" : betrag < 100 ? `${wer} steht etwas besser` : betrag < 300 ? `${wer} steht besser` : `${wer} steht auf Gewinn`;
  return `${stand} (${komma.format(wert / 100)})`;
}
