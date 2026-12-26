import "@fontsource-variable/bodoni-moda";
import "@fontsource-variable/hanken-grotesk";
import "./style.css";
import { Brett, type Pfeil } from "./brett";
import { Denker } from "./denker";
import { Endfenster } from "./endfenster";
import { eroeffnungsname } from "./schach/eroeffnungen";
import { zugname } from "./schach/notation";
import { Partie } from "./schach/partie";
import { Stellung, type Farbe, type Zug } from "./schach/stellung";
import { chance } from "./schach/rueckblick";
import { STUFEN } from "./schach/stufen";
import { MATT, type Gedanke } from "./schach/suche";
import { Rueckblick } from "./rueckblick";
import { urteil } from "./urteil";

const $ = <T extends Element = HTMLElement>(id: string) => document.getElementById(id) as unknown as T;
const zahl = new Intl.NumberFormat("de");

let partie = new Partie();
let mensch: Farbe = 1;
let stufe = 2;
let rechnet: "zug" | "tipp" | null = null;
/** Der letzte Gedanke und wer ihn hatte. Die Bewertung gilt aus Sicht dieser Farbe. */
let gedanke: { g: Gedanke; farbe: Farbe; start: string } | null = null;
let pfeile: Pfeil[] = [];
let ausBuch = false;
/** Beim Rückblick: die Züge, die auf dem Brett zu sehen sind. Sie können von der Partie abweichen. */
let blick: Zug[] | null = null;

const denker = new Denker();
const brett = new Brett($("gitter"), $("pfeile"), $("umwandlung"), (zug) => spiele(zug, false));
const endfenster = new Endfenster($("endfenster"), () => neuePartie(mensch), () => {
  if (!rueckblick.aktiv) return;
  rueckblick.oeffne($("lage").parentElement!);
  // Auf dem Handy liegt das Brett ganz oben.
  window.scrollTo({ top: 0 });
});
const rueckblick = new Rueckblick($("rueckblick"), () => {
  // Ein Klick auf die Kurve im Endfenster schließt es. Danach zeigt oeffne() die Stelle.
  if (endfenster.offen) return endfenster.schliesse();
  const vorher = blick;
  blick = rueckblick.folge;
  zeige();
  // Nur ein einzelner Schritt vorwärts gleitet, größere Sprünge nicht.
  if (vorher && blick.length === vorher.length + 1 && vorher.every((z, i) => z === blick![i])) brett.gleite(blick.at(-1)!);
});

// ---- Ablauf ----

function spiele(zug: Zug, gleiten: boolean): void {
  denker.brichAb();
  rechnet = null;
  partie.ziehe(zug);
  // Die Gedanken der KI bleiben nach ihrem Zug stehen. Nach dem Zug des Menschen sind sie veraltet.
  if (-partie.stellung.amZug === mensch) pfeile = [];
  zeige();
  if (gleiten) brett.gleite(zug);
  const { ende } = partie;
  if (ende) {
    rueckblick.starte(partie, mensch, $("verlauf"));
    endfenster.zeige(ende, mensch, partie.zuege.length, STUFEN[stufe].name);
  } else if (partie.stellung.amZug !== mensch) kiZieht();
}

function kiZieht(): void {
  const beginn = performance.now();
  ausBuch = false;
  frage(false, (zug, buch) => {
    ausBuch = buch;
    // Ein sofortiger Zug wirkt gehetzt. Eine kurze Pause lässt Zeit, den eigenen Zug zu sehen.
    const warte = Math.max(0, 500 - (performance.now() - beginn));
    const stand = partie;
    const n = partie.zuege.length;
    setTimeout(() => {
      if (partie === stand && partie.zuege.length === n && rechnet === "zug") spiele(zug, true);
    }, warte);
  });
}

function frage(tipp: boolean, fertig: (zug: Zug, ausBuch: boolean) => void): void {
  rechnet = tipp ? "tipp" : "zug";
  const farbe = partie.stellung.amZug;
  const start = partie.stellung.fen;
  const merke = (g: Gedanke) => {
    gedanke = { g, farbe, start };
    pfeile = tipp ? [] : gedankenpfeile(g);
    zeigeGedanken();
  };
  denker.frage({ zuege: partie.zuege, stufe, tipp }, merke, (e) => {
    if (e.gedanke) merke(e.gedanke);
    else gedanke = null;
    fertig(e.zug, e.ausBuch);
  });
  zeigeLage();
}

function neuePartie(farbe: Farbe): void {
  verlasseRueckblick();
  endfenster.schliesse();
  denker.brichAb();
  rechnet = null;
  partie = new Partie();
  mensch = farbe;
  gedanke = null;
  pfeile = [];
  ausBuch = false;
  brett.drehe(farbe);
  zeige();
  if (farbe < 0) kiZieht();
}

function verlasseRueckblick(): void {
  rueckblick.beende();
  blick = null;
}

/** Nimmt mindestens einen Zug zurück und dann so viele, bis der Mensch wieder dran ist. */
function nimmZurueck(): void {
  verlasseRueckblick();
  endfenster.schliesse();
  denker.brichAb();
  rechnet = null;
  gedanke = null;
  pfeile = [];
  ausBuch = false;
  do partie.zurueck();
  while (partie.zuege.length && partie.stellung.amZug !== mensch);
  zeige();
  if (partie.stellung.amZug !== mensch) kiZieht();
}

/** Setzt die Partie an der gezeigten Stelle fort. Nach einem eigenen Fehler darf man es besser machen. */
function spieleAbHier(): void {
  const { stelle } = rueckblick;
  // nimmZurueck() nimmt immer einen Zug weg. Ist der Mensch an dieser Stelle dran, darf es nur der danach sein.
  const dran = (stelle % 2 ? -1 : 1) === mensch;
  while (partie.zuege.length > stelle + (dran ? 1 : 0)) partie.zurueck();
  nimmZurueck();
}

function gibTipp(): void {
  frage(true, (zug) => {
    rechnet = null;
    pfeile = [{ zug, staerke: 1, art: "tipp" }];
    zeige();
  });
}

// ---- Anzeige ----

/** Je mehr Arbeit die Suche in einen Zug gesteckt hat, desto dicker sein Pfeil. */
function gedankenpfeile(g: Gedanke): Pfeil[] {
  const summe = g.zuege.reduce((s, z) => s + z.stellungen, 0) || 1;
  const bester = g.linie[0];
  return g.zuege
    .toSorted((a, b) => b.stellungen - a.stellungen)
    .filter((z, i) => z.zug === bester || i < 5)
    .map((z) => ({ zug: z.zug, staerke: Math.min(1, Math.sqrt(z.stellungen / summe)), art: z.zug === bester ? "bester" as const : "gedanke" as const }))
    .toSorted((a, b) => a.staerke - b.staerke);
}

function zeige(): void {
  const dran = !partie.ende && partie.stellung.amZug === mensch;
  if (blick === null) brett.zeige(partie.stellung, dran ? partie.stellung.zuege() : [], partie.zuege.at(-1));
  else {
    const damals = new Stellung();
    for (const z of blick) damals.ziehe(z);
    brett.zeige(damals, [], blick.at(-1));
  }
  document.body.classList.toggle("im-rueckblick", blick !== null);
  document.body.classList.toggle("im-ablauf", rueckblick.zeigtAblauf);
  zeigeLage();
  zeigeGedanken();
  zeigeZuege();
}

function zeigeLage(): void {
  const { ende, stellung, zuege } = partie;
  const dran = stellung.amZug === mensch;
  let text: string;
  if (ende) text = ende.sieger === 0 ? `Remis. ${ende.grund}.` : `${ende.grund}. ${ende.sieger === mensch ? "Du hast gewonnen." : "Die KI hat gewonnen."}`;
  else if (rechnet === "tipp") text = "Suche einen guten Zug für dich";
  else if (!dran) text = "Die KI denkt nach";
  else text = stellung.imSchach ? "Schach! Du bist am Zug" : "Du bist am Zug";
  $("lage").textContent = text;
  $("eroeffnung").textContent = eroeffnungsname(partie.namen) ?? "";
  $<HTMLButtonElement>("zurueck").disabled = !zuege.some((_, i) => (i % 2 ? -1 : 1) === mensch);
  $<HTMLButtonElement>("tipp").disabled = !!ende || !dran || rechnet !== null;
  $<HTMLButtonElement>("kopieren").disabled = !zuege.length;
}

function zeigeGedanken(): void {
  const zeigen = $<HTMLInputElement>("zeigen").checked;
  brett.zeichnePfeile(blick === null ? pfeile.filter((p) => zeigen || p.art === "tipp") : rueckblick.pfeile);
  const g = gedanke?.g;
  const { ende } = partie;
  // Alle Anzeigen aus Sicht von Weiß, damit Balken und Zahl nicht bei jedem Zug springen.
  let wert = gedanke ? gedanke.g.wert * gedanke.farbe : 0;
  if (blick !== null) wert = rueckblick.wert;
  else if (ende) wert = ende.sieger * MATT;
  const waage = $("waage");
  waage.style.setProperty("--weiss", `${(chance(wert) * 100).toFixed(1)}%`);
  waage.classList.toggle("gedreht", brett.sicht < 0);
  const text = urteil(wert, !!ende && (blick === null || rueckblick.amEnde));
  waage.setAttribute("aria-label", `Bewertung: ${text}`);

  $("urteil").textContent = ausBuch ? "Dieser Zug stand im Eröffnungsbuch." : g || ende ? text : "Die KI hat noch nicht gerechnet.";
  $("tiefe").textContent = g ? `${g.tiefe} ${g.tiefe === 1 ? "Halbzug" : "Halbzüge"}` : "–";
  $("stellungen").textContent = g ? zahl.format(g.stellungen) : "–";
  $("abgeschnitten").textContent = g ? zahl.format(g.abgeschnitten) : "–";
  $("tempo").textContent = g && g.millisekunden > 5 ? zahl.format(Math.round(g.stellungen / g.millisekunden) * 1000) : "–";
  $("erwartung").textContent = gedanke && gedanke.g.linie.length > 1 ? `Erwartet: ${schreibe(gedanke.start, gedanke.g.linie.slice(0, 6))}` : "";
}

function schreibe(fen: string, linie: Zug[]): string {
  const s = new Stellung(fen);
  return linie.map((z) => {
    const name = zugname(s, z);
    s.ziehe(z);
    return name;
  }).join(" ");
}

function zeigeZuege(): void {
  const { namen } = partie;
  const liste = $("zuege");
  liste.replaceChildren(...Array.from({ length: Math.ceil(namen.length / 2) }, (_, i) => {
    const li = document.createElement("li");
    namen.slice(2 * i, 2 * i + 2).forEach((name, k) => {
      const span = document.createElement("span");
      const stelle = 2 * i + k + 1;
      const zeichen = blick === null ? "" : rueckblick.zeichen(stelle);
      span.textContent = name + zeichen;
      if (zeichen) span.classList.add(zeichen === "?!" ? "ungenau" : "falsch");
      span.classList.toggle("gezeigt", blick !== null && stelle === rueckblick.stelle);
      if (blick !== null) span.onclick = () => rueckblick.springe(stelle);
      li.append(span);
    });
    return li;
  }));
  liste.hidden = !namen.length;
  liste.classList.toggle("anklickbar", blick !== null);
  const zeile = blick === null ? undefined : liste.children[Math.max(0, Math.ceil(rueckblick.stelle / 2) - 1)] as HTMLElement | undefined;
  liste.scrollTop = zeile ? zeile.offsetTop - liste.offsetTop - liste.clientHeight / 2 : liste.scrollHeight;
}

// ---- Bedienung ----

$("stufen").replaceChildren(...STUFEN.map((s, i) => {
  const knopf = document.createElement("button");
  knopf.type = "button";
  knopf.textContent = String(i + 1);
  knopf.setAttribute("aria-label", `Stufe ${i + 1}, ${s.name}`);
  knopf.onclick = () => {
    stufe = i;
    zeigeStufe();
    // Mitten im Nachdenken gilt die neue Stärke sofort.
    if (rechnet === "zug") kiZieht();
  };
  return knopf;
}));
function zeigeStufe(): void {
  [...$("stufen").children].forEach((k, i) => k.setAttribute("aria-pressed", String(i === stufe)));
  $("stufenname").textContent = STUFEN[stufe].name;
  $("stufentext").textContent = STUFEN[stufe].text;
}

$("zeigen").onchange = zeigeGedanken;
$("zurueck").onclick = nimmZurueck;
$("abhier").onclick = spieleAbHier;
$("tipp").onclick = gibTipp;
$("weiss").onclick = () => neuePartie(1);
$("schwarz").onclick = () => neuePartie(-1);
$("drehen").onclick = () => {
  brett.drehe(-brett.sicht as Farbe);
  zeige();
};
$("kopieren").onclick = async () => {
  const ki = `Schach-KI (${STUFEN[stufe].name})`;
  const text = partie.pgn(mensch > 0 ? "Mensch" : ki, mensch > 0 ? ki : "Mensch");
  const knopf = $("kopieren");
  try {
    await navigator.clipboard.writeText(text);
    knopf.textContent = "Kopiert";
  } catch {
    knopf.textContent = "Kopieren nicht erlaubt";
  }
  setTimeout(() => { knopf.textContent = "Partie kopieren"; }, 1800);
};

zeigeStufe();
zeige();
