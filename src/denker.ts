import type { Antwort, Auftrag } from "./schach/arbeiter";
import type { Entscheidung } from "./schach/stufen";
import type { Gedanke } from "./schach/suche";

/** Verbindung zum Rechenfaden. Es läuft immer höchstens ein Auftrag. */
export class Denker {
  private arbeiter: Worker | null = null;
  private beschaeftigt = false;

  frage(auftrag: Auftrag, melde: (g: Gedanke) => void, fertig: (e: Entscheidung) => void): void {
    this.brichAb();
    this.arbeiter ??= new Worker(new URL("./schach/arbeiter.ts", import.meta.url), { type: "module" });
    this.beschaeftigt = true;
    this.arbeiter.onmessage = ({ data }: MessageEvent<Antwort>) => {
      if (data.art === "gedanke") return melde(data.gedanke);
      this.beschaeftigt = false;
      fertig(data);
    };
    this.arbeiter.postMessage(auftrag);
  }

  /** Ein rechnender Faden hört nicht zu. Deshalb wird er beendet und bei Bedarf neu gestartet. */
  brichAb(): void {
    if (!this.beschaeftigt) return;
    this.arbeiter?.terminate();
    this.arbeiter = null;
    this.beschaeftigt = false;
  }
}
