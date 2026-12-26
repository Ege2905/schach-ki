# Schach-KI

Spiel Schach gegen eine selbst geschriebene KI und sieh ihr beim Denken zu. Pfeile auf dem Brett zeigen, welche Züge sie gerade prüft und wie viel Arbeit sie in jeden steckt.

![Eine Partie gegen die KI, Pfeile zeigen die untersuchten Züge](docs/vorschau.gif)

Regeln, Suche und Bewertung sind selbst geschrieben, ohne Schachbibliothek und ohne Server. Alles läuft in deinem Browser.

## Das kann sie

- Alle Regeln: Rochade, en passant, Umwandlung, Patt, dreifache Wiederholung, 50-Züge-Regel und zu wenig Material
- Fünf Spielstärken, vom Anfänger bis zu einer KI, die über eine Million Stellungen pro Sekunde prüfen kann
- 27 Eröffnungen, die sie aus dem Gedächtnis spielt und beim Namen nennt
- Eine Spielanalyse nach jeder Partie: Eine Kurve zeigt, wer wann besser stand, jeder Zug bekommt eine Note und einen Kommentar
- Der beste Ablauf zu jeder Stelle: der beste Zug und die fünf danach, zum Abspielen und mit Kommentaren
- Ab jeder Stelle der Partie neu weiterspielen, zum Beispiel vor dem eigenen Fehler
- Konfetti beim Sieg
- Tipps, Zurücknehmen, Brett drehen und die Partie als PGN kopieren, um sie in anderen Schachprogrammen zu öffnen

## Bedienung

| Eingabe | Wirkung |
|---|---|
| Figur ziehen | Zug ausführen |
| Figur antippen, dann das Ziel | Zug ausführen |
| Pfeiltasten und Enter | Feld wählen, Figur nehmen und setzen |
| Escape | Auswahl aufheben |
| Im Rückblick auf die Kurve klicken oder ziehen | Zu dieser Stellung springen |
| Im Rückblick Pfeil links und rechts | Einen Zug zurück oder vor |

## Lokal starten

Du brauchst Node.js 22 oder neuer.

```sh
npm install
npm run dev
```

| Befehl | Zweck |
|---|---|
| `npm test` | Tests ausführen |
| `npm run lint` | Code auf typische Fehler prüfen |
| `npm run typecheck` | Typen prüfen |
| `npm run build` | Fertige Seite in `dist` bauen |

Wie das Programm funktioniert, steht in [`docs/ERKLAERUNG.md`](docs/ERKLAERUNG.md).

## Grenzen

- Die KI hat keine offizielle Wertungszahl. Gegen Programme wie Stockfish verliert sie klar.
- Auf einem langsamen Gerät rechnet sie in derselben Zeit weniger tief und spielt dadurch schwächer.
- Remis durch Wiederholung und nach 50 Zügen gilt sofort, ohne dass es jemand beantragen muss.
- Der Rückblick rechnet nur kurz pro Stellung. Sehr tiefe Ideen erkennt er nicht.
- Beim Neuladen der Seite beginnt eine neue Partie.

## Quellen

- Die Feldtabellen der Bewertung stammen aus der [Simplified Evaluation Function](https://www.chessprogramming.org/Simplified_Evaluation_Function) von Tomasz Michniewski.
- Die Vergleichswerte für die Zugzählung stehen im [Chess Programming Wiki](https://www.chessprogramming.org/Perft_Results).

## Lizenz

MIT
