# So funktioniert die Schach-KI

## In 30 Sekunden

Die KI spielt im Kopf Züge durch: ihren Zug, deine Antwort, ihre Antwort darauf und so weiter. Am Ende jeder Zugfolge schätzt sie, wer besser steht. Sie wählt den Zug, der auch dann noch gut ist, wenn du immer am besten antwortest. Der Trick ist, dabei fast alles wegzulassen, ohne etwas Wichtiges zu übersehen.

## Aufbau

| Datei | Aufgabe |
|---|---|
| `src/schach/stellung.ts` | Brett und Regeln: Züge finden, ausführen, zurücknehmen |
| `src/schach/notation.ts` | Schreibt Züge als Text, zum Beispiel `Sf3` |
| `src/schach/partie.ts` | Verlauf einer Partie, Matt und Remis, PGN-Ausgabe |
| `src/schach/bewertung.ts` | Schätzt, wer besser steht |
| `src/schach/suche.ts` | Denkt voraus und findet den besten Zug |
| `src/schach/eroeffnungen.ts` | Bekannte Eröffnungen |
| `src/schach/stufen.ts` | Spielstärken mit absichtlichen Fehlern |
| `src/schach/rueckblick.ts` | Findet und erklärt Fehler nach der Partie |
| `src/schach/kommentar.ts` | Beschreibt in einem Satz, was ein Zug tut |
| `src/schach/rueckblick-arbeiter.ts` | Führt den Rückblick in einem eigenen Faden aus |
| `src/schach/arbeiter.ts` | Führt die Suche in einem eigenen Faden aus |
| `src/denker.ts` | Verbindet die Seite mit diesem Faden |
| `src/brett.ts` | Zeichnet das Brett, verarbeitet Maus, Finger und Tastatur |
| `src/figuren.ts` | Die gezeichneten Figuren |
| `src/rueckblick.ts` | Zeichnet die Kurve und lässt dich durch die Partie blättern |
| `src/urteil.ts` | Macht aus einer Bewertung einen Satz |
| `src/endfenster.ts` | Fenster mit Sieg, Niederlage oder Remis |
| `src/konfetti.ts` | Das Konfetti beim Sieg |
| `src/main.ts` | Ablauf der Partie und alle Anzeigen |

Der Ordner `src/schach` weiß nichts von der Webseite. Deshalb lässt er sich ohne Browser testen.

## Das Brett

Das Brett ist eine Liste mit 128 Plätzen, 16 pro Reihe. Nur die linken 8 gehören zum Brett, die rechten 8 sind ein unsichtbarer Rand. Ein Zug nach rechts ist `+1`, einer nach oben `+16`.

Ob ein Zug vom Brett führt, verrät `feld & 0x88`. Diese Rechnung prüft zwei bestimmte Bits, die nur bei Plätzen neben dem Brett gesetzt sind. Eine einzige Rechnung ersetzt so vier Vergleiche.

### Züge finden

`kandidaten()` sammelt Züge nach der Gangart der Figuren. Ob der eigene König danach im Schach steht, prüft erst `ziehe()`. Ist das so, nimmt es den Zug zurück und meldet `false`. Das ist einfacher und schneller, als Fesselungen vorher zu berechnen.

### Woher weiß man, dass die Regeln stimmen?

Durch Zählen. `perft` zählt alle Zugfolgen einer bestimmten Länge. Aus der Grundstellung gibt es nach vier Halbzügen genau 197.281. Für schwierige Stellungen mit Rochaden, Fesselungen und en passant sind die Werte ebenfalls bekannt. Schon ein einziger falscher Zug würde die Summe verändern. Die Tests vergleichen sechs Stellungen, darunter eine mit 674.624 Zugfolgen.

## Die Suche

### Minimax: Rechne mit dem besten Gegner

Ich suche den Zug mit dem höchsten Wert, du suchst den mit dem niedrigsten. Weil ein Vorteil für mich ein Nachteil für dich ist, reicht eine Funktion für beide Seiten. Sie dreht bei jedem Schritt nur das Vorzeichen um. Diese Form heißt Negamax.

### Alpha-Beta: Hör auf, wenn es sich nicht mehr lohnt

Angenommen, ich habe schon einen Zug gefunden, der mir einen Bauern einbringt. Beim nächsten Zug sehe ich, dass du mir sofort die Dame wegnehmen kannst. Dann ist egal, was du sonst noch könntest: Dieser Zug ist schlechter. Ich höre hier auf. Genau das zählt die Anzeige „Äste abgeschnitten“.

Das Ergebnis bleibt dabei exakt gleich. Ein Test vergleicht beide Verfahren und prüft auch das.

### Was die Kniffe bringen

So viele Stellungen untersucht die KI in derselben Mittelspielstellung:

| Verfahren | 4 Halbzüge | 5 Halbzüge |
|---|---|---|
| Alles durchrechnen | 3.189.237 | nicht gemessen |
| Mit Alpha-Beta | 25.262 | 1.613.294 |
| Dazu gute Züge zuerst | 9.422 | 155.916 |
| Dazu Gedächtnis | 8.641 | 113.046 |
| Dazu Aussichtsloses abkürzen | 7.693 | 17.607 |

Alle Zahlen sind ohne Ruhesuche gemessen und enthalten die flacheren Runden davor.

- **Gute Züge zuerst:** Je früher der beste Zug drankommt, desto mehr lässt sich danach abschneiden. Zuerst kommen Schlagzüge, bei denen eine billige Figur eine wertvolle nimmt. Dann folgen ruhige Züge, die an anderer Stelle schon geholfen haben.
- **Gedächtnis:** Verschiedene Zugfolgen führen oft zur selben Stellung. Jede Stellung bekommt einen Fingerabdruck aus Zufallszahlen (Zobrist-Hash), unter dem ihr Ergebnis gespeichert wird.
- **Abkürzen:** Späte, ruhige Züge werden erst flacher geprüft. Und steht die KI selbst dann noch zu gut, wenn sie einen Zug aussetzt, verwirft sie den Ast. Das ist nicht mehr garantiert exakt, erlaubt aber deutlich mehr Tiefe.

### Erst flach, dann tief

Die KI sucht erst einen Halbzug tief, dann zwei, dann drei. Das wirkt doppelt, spart aber Zeit: Jede Runde verrät, welche Züge gut sind, und die nächste prüft sie zuerst. Außerdem gibt es immer eine Antwort, wenn die Bedenkzeit endet.

### Ruhesuche: Nicht mitten im Tausch aufhören

Würde die KI genau nach „Dame schlägt Bauer“ aufhören, sähe das wie ein Gewinn aus, auch wenn die Dame im nächsten Zug verloren geht. Deshalb rechnet sie am Ende alle Schlagzüge weiter, bis Ruhe herrscht.

## Die Bewertung

Gerechnet wird in Hundertstel Bauern. Ein Springer zählt 320, eine Dame 900. Dazu kommen:

- **Standort:** Ein Springer in der Mitte ist mehr wert als am Rand.
- **Bauern:** Freibauern geben Punkte, doppelte und einzelne kosten welche.
- **König:** Im Mittelspiel braucht er Bauern vor sich, im Endspiel soll er in die Mitte. Je weniger Figuren übrig sind, desto mehr zählt der Endspielwert.
- **Mattführung:** Gegen einen einsamen König gibt es Punkte dafür, ihn an den Rand zu drängen. Sonst zieht die KI im gewonnenen Endspiel nur hin und her.

## Die Spielstärken

Stufe 4 und 5 suchen so tief, wie die Zeit reicht. Die Stufen darunter schauen nur ein bis drei Halbzüge voraus. Zusätzlich bekommt jeder Zug einen zufälligen Aufschlag auf seinen Wert. Liegen zwei Züge nah beieinander, gewinnt dadurch auch mal der schlechtere. Grobe Fehler bleiben auf Stufe 3 trotzdem selten.

Gemessen in Partien gegeneinander, ein Remis zählt halb. Für die Messung hatte Stufe 4 nur 0,12 Sekunden pro Zug:

| Paarung | Punkte |
|---|---|
| Stufe 2 gegen Stufe 1 | 15,5 von 16 |
| Stufe 3 gegen Stufe 2 | 15 von 15 |
| Stufe 4 gegen Stufe 3 | 8 von 8 |

## Der Rückblick

Nach der Partie bewertet die KI jede Stellung noch einmal. Daraus entsteht die Kurve: Oben stehst du besser, unten die KI.

Ein Fehler ist ein Zug, nach dem es deutlich schlechter aussieht als davor. Dabei gibt es drei Schwierigkeiten:

- **Ein Turm ist nicht immer gleich viel wert.** Steht es ausgeglichen, entscheidet er die Partie. Hast du schon eine Dame mehr, ist er fast egal. Deshalb rechnet der Rückblick jede Bewertung erst in eine Gewinnchance um. Ein Fehler kostet mindestens zehn Prozentpunkte davon, ein Schlüsselmoment mindestens fünfzehn.
- **Kurzes Rechnen täuscht sich.** Für jede Stellung sind nur 40 bis 150 Millisekunden Zeit, sonst müsstest du lange warten. Die acht verdächtigsten Züge prüft die KI danach gründlicher, mit bis zu 0,25 Sekunden pro Stellung.
- **Der beste Zug ist nie ein Fehler.** Nach jedem Zug sieht die Suche einen Schritt weiter und bewertet etwas anders. Hast du gespielt, was sie selbst empfohlen hätte, zählt der Unterschied nicht.

Der Schlüsselmoment ist der schwerste Fehler des Verlierers. Die Erklärung dazu kommt aus festen Regeln: Wurde ein Matt verpasst oder erlaubt? Schlägt die beste Antwort eine Figur, und passt der Verlust zu deren Wert? Sonst bleibt es bei „war ein Fehler“, statt etwas zu erfinden.

### Noten

| Note | Zeichen | Bedeutung |
|---|---|---|
| Beste | | Genau der Zug, den die KI empfiehlt, ein bekannter Eröffnungszug oder der einzige erlaubte |
| Gut | | Kostet weniger als 5 Prozentpunkte Gewinnchance |
| Ungenau | ?! | Kostet 5 bis 10 Prozentpunkte |
| Fehler | ? | Kostet 10 bis 20 Prozentpunkte |
| Patzer | ?? | Kostet mindestens 20 Prozentpunkte |

### Der beste Ablauf

Die Suche merkt sich nicht nur den besten Zug, sondern auch, wie es danach weitergeht. Diese Zugfolge heißt Hauptvariante. „Bester Ablauf“ zeigt davon sechs Halbzüge: den besten Zug und die fünf danach. Kennt die Suche weniger, denkt sie vom Ende der Folge aus weiter. Je weiter hinten ein Zug steht, desto unsicherer ist er, denn für ihn blieb weniger Rechentiefe übrig.

### Die Kommentare

Die Sätze stammen nicht von einem Sprachmodell. `kommentar.ts` führt den Zug aus und stellt dem Brett Fragen: Wurde etwas geschlagen? War die Figur gedeckt? Was greift sie jetzt an, was sie vorher nicht angriff? War eine eigene Figur in Gefahr und ist es nicht mehr?

Um zu sehen, was eine Figur angreift, setzt der Gegner in Gedanken einmal aus. Das ist derselbe Trick wie in der Suche. Findet sich nichts, steht dort „Ein ruhiger Zug“. Pläne über mehrere Züge erkennt der Kommentar nicht.

## Ein eigener Faden für die Suche

Ein Browser-Tab macht normalerweise alles nacheinander. Vier Sekunden Rechnen hieße vier Sekunden Stillstand. Deshalb läuft die Suche in einem Web Worker, also in einem zweiten Faden. Er schickt laufend Zwischenstände, die Seite zeichnet daraus die Pfeile.

Ein rechnender Worker bekommt keine Nachrichten mit. Nimmst du mitten im Denken einen Zug zurück, wird er deshalb beendet und später neu gestartet.

## Entscheidungen

- **Züge als Zahlen:** Start, Ziel und Umwandlung stecken in einer einzigen Zahl. Objekte wären lesbarer, aber die Suche erzeugt Millionen davon.
- **Zurücknehmen statt Kopieren:** Es gibt nur ein Brett. Jeder Zug merkt sich auf einem Stapel, was er zerstört.
- **Eigene Figuren:** Die Figuren sind selbst gezeichnet. So gibt es keine Lizenzfragen, und sie sehen auf jedem Gerät gleich aus.
- **Kniffe abschaltbar:** Jede Verbesserung hat einen Schalter. Nur deshalb gibt es die Messtabelle oben und den Vergleichstest.

## Was ich dabei gelernt habe

**Immer unter gleichen Bedingungen messen.** Ich hatte das Zurücknehmen eines Zuges umgebaut: sieben einzelne `pop()` statt eines `splice()`, das jedes Mal eine neue Liste anlegt. Danach zeigte der Browser 1,1 Millionen Stellungen pro Sekunde statt vorher 0,3 Millionen. Das sah nach dreifachem Tempo aus.

Der Vergleich war aber falsch, denn der alte Wert stammte aus der Testumgebung, die den Code stark bremst. Im direkten Vergleich mit fertig gebautem Code lagen beide Varianten bei rund 1,1 Millionen. Der Umbau bringt nur wenige Prozent.

## Mögliche Fragen im Gespräch

**Ist das künstliche Intelligenz?**
Ja, im klassischen Sinn: Suche plus Bewertung. Die KI lernt nichts, es gibt kein neuronales Netz. Alle Regeln, nach denen sie bewertet, habe ich festgelegt.

**Verfälscht Alpha-Beta das Ergebnis?**
Nein. Es lässt nur Äste weg, die nichts mehr ändern können. Die Abkürzungen für späte Züge und das Aussetzen können dagegen etwas übersehen.

**Können zwei Stellungen denselben Fingerabdruck haben?**
Theoretisch ja. Er hat 64 Bit, von denen das Gedächtnis 52 vergleicht. Ein Zusammenstoß ist also sehr selten. Er könnte einen schlechten Zug auslösen, aber nie einen verbotenen, denn gemerkte Züge dienen nur zum Sortieren.

**Was würdest du als Nächstes verbessern?**
Die Bewertung. Beweglichkeit der Figuren und Angriffe auf den König fehlen noch. Danach käme ein kleines neuronales Netz als Bewertung infrage.

## Zum Üben

1. Ändere in `bewertung.ts` den Wert des Läufers und lass die Tests laufen.
2. Füge in `eroeffnungen.ts` deine Lieblingseröffnung hinzu. Ein Test prüft, ob alle Züge erlaubt sind.
3. Baue in `stufen.ts` eine sechste Stufe mit zehn Sekunden Bedenkzeit.
