const FARBEN = ["#f7b52c", "#6f8cff", "#c77dff", "#35c77b", "#ff5d6c"];
const DAUER = 5;

type Schnipsel = { x: number; y: number; vx: number; vy: number; breite: number; hoehe: number; farbe: string; winkel: number; drehung: number; kippen: number };

/** Schießt aus beiden unteren Ecken Konfetti. Gibt eine Funktion zum Abbrechen zurück. */
export function konfetti(leinwand: HTMLCanvasElement): () => void {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return () => {};
  const c = leinwand.getContext("2d")!;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const breite = window.innerWidth;
  const hoehe = window.innerHeight;
  leinwand.width = breite * dpr;
  leinwand.height = hoehe * dpr;

  const zwischen = (a: number, b: number) => a + Math.random() * (b - a);
  const anzahl = Math.min(260, Math.round(breite / 4) + 60);
  const schnipsel: Schnipsel[] = Array.from({ length: anzahl }, (_, i) => {
    const links = i % 2 === 0;
    return {
      x: links ? 0 : breite,
      y: hoehe,
      vx: (links ? 1 : -1) * zwischen(0.1, 0.95) * breite,
      vy: -zwischen(1.1, 2.3) * hoehe,
      breite: zwischen(6, 11),
      hoehe: zwischen(9, 16),
      farbe: FARBEN[i % FARBEN.length],
      winkel: zwischen(0, 7),
      drehung: zwischen(-6, 6),
      kippen: zwischen(4, 11),
    };
  });

  let bild = 0;
  let vorher = performance.now();
  let t = 0;
  const zeichne = (jetzt: number) => {
    const dt = Math.min((jetzt - vorher) / 1000, 0.05);
    vorher = jetzt;
    t += dt;
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.clearRect(0, 0, breite, hoehe);
    if (t > DAUER) return;
    c.globalAlpha = Math.min(1, DAUER - t);
    // Luft bremst Papier stark. Deshalb fliegt es schnell los und schwebt dann langsam herunter.
    const bremse = Math.exp(-2.2 * dt);
    for (const s of schnipsel) {
      s.vx *= bremse;
      s.vy = s.vy * bremse + 0.95 * hoehe * dt;
      s.x += (s.vx + 30 * Math.sin(t * 3 + s.kippen)) * dt;
      s.y += s.vy * dt;
      s.winkel += s.drehung * dt;
      c.save();
      c.translate(s.x, s.y);
      c.rotate(s.winkel);
      c.scale(1, Math.cos(t * s.kippen));
      c.fillStyle = s.farbe;
      c.fillRect(-s.breite / 2, -s.hoehe / 2, s.breite, s.hoehe);
      c.restore();
    }
    bild = requestAnimationFrame(zeichne);
  };
  bild = requestAnimationFrame(zeichne);
  return () => {
    cancelAnimationFrame(bild);
    c.clearRect(0, 0, leinwand.width, leinwand.height);
  };
}
