# Prüfrunden

[← Startseite](../README.md)

13 Runden, 77 Agents, **310 Befunde**. 296 davon waren berechtigt: 2 schwer, 55 mittel, 239 leicht. 14 hat die Zweitprüfung verworfen. Zwei mittlere Befunde aus Runde 6 und die 12 aus Runde 1 hat kein zweiter Agent geprüft, sie wurden als berechtigt übernommen.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../docs/bilder/befunde-dunkel.svg">
  <img alt="Runde 1: 12 Befunde, Runde 2: 73 Befunde, Runde 3: 33 Befunde, Runde 4: 32 Befunde, Runde 5: 13 Befunde, Runde 6: 26 Befunde, Runde 7: 18 Befunde, Runde 8: 10 Befunde, Runde 9: 6 Befunde, Runde 10: 38 Befunde, Runde 11: 17 Befunde, Runde 12: 17 Befunde, Runde 13: 15 Befunde" src="../docs/bilder/befunde-hell.svg" width="100%">
</picture>

## So lief eine Runde ab

1. **Frische Augen.** Jeder Agent beginnt ohne Erinnerung an die Entwicklung. Er bekommt eine Kopie des Programms und einen [Auftrag](../prompts/README.md), ab Runde 4 oft auch die Liste der Änderungen oder Korrekturen. Ab Runde 8 kamen Befunde früherer Runden dazu, und der letzte Agent von Runde 6 kannte die Ergebnisse der anderen.
2. **Beweisen statt behaupten.** Er soll jeden Verdacht belegen, möglichst am laufenden Programm, sonst am Quellcode, und notieren, was er sonst noch ohne Ergebnis versucht hat.
3. **Zweifeln.** Ab Runde 2 versucht ein zweiter Agent, fast jeden Befund zu widerlegen.
4. **Beheben.** Die Hauptsitzung behebt, was berechtigt ist. Bei Programmfehlern kommen in der Regel ein Test und ein Eintrag in der [Fehlerprobe](fehlerprobe.md) dazu.
5. **Von vorn.** Die nächste Runde prüft die Korrekturen, denn auch sie enthalten Fehler. Zwei Ausnahmen: die [Anmeldung](sicherheitspruefung.md#was-nicht-geprüft-wurde), und die Korrekturen aus Runde 13, die nur die Tests und die Hauptsitzung geprüft haben.

Jeder berechtigte Befund wurde behoben oder, wo das nicht geht, als [bekannte Grenze](../SICHERHEITSKONZEPT.md#11-stand-von-version-02) dokumentiert.

## Die Runden

| Runde | Version | Agents | Befunde | berechtigt | Dauer | Bericht |
|---|---|--:|--:|--:|--:|---|
| **1** Sicherheitsprüfung | 0.1 | 1 | 12 | 12 | 23 min | [lesen](pruefberichte/runde-01.md) |
| **2** Kern, Plan, Seite, Dokumente | 0.1 | 8 | 73 | 68 | 49 min | [lesen](pruefberichte/runde-02.md) |
| **3** Angriffe auf Anmeldung, Keys, Zugriff | 0.1 | 6 | 33 | 30 | 49 min | [lesen](pruefberichte/runde-03.md) |
| **4** Angriffe auf den verbesserten Stand | 0.1 | 7 | 32 | 32 | 48 min | [lesen](pruefberichte/runde-04.md) |
| **5** Nachprüfung der Korrekturen | 0.1 | 6 | 13 | 12 | 45 min | [lesen](pruefberichte/runde-05.md) |
| *Recherche zu den Suchbefehlen* | 0.2 | 8 | 146 Aussagen | – | 1:06 h | [lesen](pruefberichte/recherche.md) |
| *Kritik am Entwurf von 0.2* | 0.2 | 3 | 36 Einwände | – | 23 min | [lesen](pruefberichte/entwurf.md) |
| **6** Version 0.2 | 0.2 | 9 | 26 | 26 | 51 min | [lesen](pruefberichte/runde-06.md) |
| **7** Korrekturen aus Runde 6 | 0.2 | 6 | 18 | 18 | 19 min | [lesen](pruefberichte/runde-07.md) |
| **8** Korrekturen aus Runde 7 | 0.2 | 6 | 10 | 10 | 21 min | [lesen](pruefberichte/runde-08.md) |
| **9** Korrekturen aus Runde 8 | 0.2 | 4 | 6 | 6 | 12 min | [lesen](pruefberichte/runde-09.md) |
| **10** Letzte Korrekturen, Repository | 0.2 | 8 | 38 | 36 | 18 min | [lesen](pruefberichte/runde-10.md) |
| **11** Korrekturen aus Runde 10 | 0.2 | 6 | 17 | 17 | 23 min | [lesen](pruefberichte/runde-11.md) |
| **12** Vor dem Hochladen | 0.2 | 6 | 17 | 14 | 43 min | [lesen](pruefberichte/runde-12.md) |
| **13** Korrekturen aus Runde 12 | 0.2 | 4 | 15 | 15 | 1:16 h | [lesen](pruefberichte/runde-13.md) |

Recherche und Entwurf sind keine Prüfrunden im engeren Sinn: Die Recherche klärte, wie Radarr und Sonarr Suchbefehle ausführen, der Entwurf wurde vor dem Programmieren kritisiert.

## Was gefunden wurde

Alle 57 schweren und mittleren Fehler auf Deutsch. Die 239 leichten stehen in den Berichten.

### Runde 1

| Schwere | Was war | Wie es heute ist |
|---|---|---|
| mittel | Eine Eingabe, die beim Speichern durchging, passte nicht in die Antwort. Danach war die Seite dauerhaft unbrauchbar. | Ein- und Ausgabe benutzen dieselbe Prüfung. |
| mittel | Eine präparierte Mediendatei legte die Startseite für alle Apps lahm. | Listen werden auf die erlaubte Länge gekürzt, ein Fehler trifft nur die betroffene App. |
| mittel | Eine bösartige App legte den Worker lahm und ließ sich auf der Seite nicht mehr entfernen. | Feste Obergrenzen für Einträge, Bytes und Zeit. |
| mittel | Nach dem Löschen einer Verbindung lief ihre Prüfung weiter und schickte den alten Key. | Löschen beendet eine laufende Prüfung sofort. |
| mittel | Ein Fremder konnte den Besitzer mit falschen Passwörtern aussperren. | Bekannte Adressen behalten ihre eigenen Versuche, der Einrichtungscode wird nie aufgehalten. |
| mittel | Das Protokoll ließ sich durch eine Flut von Einträgen leeren. | Jede Art von Eintrag hat ihren eigenen Platz, und alles steht zusätzlich im Log. |
| mittel | Mit einer gestohlenen Sitzung ließ sich das Heimnetz auskundschaften. | Höchstens zehn Fehlversuche in zehn Minuten, jeder steht im Protokoll. |

### Runde 2

| Schwere | Was war | Wie es heute ist |
|---|---|---|
| mittel | Ein Hinweis behauptete eine fehlende Tonspur, obwohl nur ihre Sprachangabe fehlte. | Ohne Sprachangabe wird nichts behauptet. |
| mittel | Ältere Versionen der Apps lassen Dateien in ihren Antworten weg. Die Seite meldete dann „Alles am Ziel“. | Es gibt Mindestversionen, ältere werden abgelehnt. |
| mittel | Dateien, für die keine App je Ersatz annimmt, blieben für immer eingeplant. | Sie gelten als „Kein Upgrade möglich“ und werden unter „Hinweise“ erklärt. |
| mittel | Dieselbe Ursache, unabhängig davon im Plan gefunden. | Mindestversionen. |
| mittel | Specials waren als eine Suche geplant, Sonarr macht daraus aber eine je Folge. | Sie werden einzeln geplant und gezählt. |
| mittel | Das Formular empfahl eine Key-Datei als „sicherer“, ohne zu sagen, dass der Key dort im Klartext liegt. | Diesen Weg gibt es nicht mehr. |
| mittel | Nach dem Verbinden der ersten App schien nichts zu passieren. | Sie erscheint sofort. |
| mittel | Eine nie geprüfte App bekam „Keine Auffälligkeiten“. | Ohne Ergebnis wird auch keines behauptet. |
| mittel | Seiten blieben nach der Prüfung auf „Noch kein Ergebnis“ stehen. | Sie aktualisieren sich selbst. |
| mittel | Die Bezeichnung „Auflösung zu niedrig“ war oft falsch. | Sie heißt jetzt „Qualität zu niedrig“. |
| mittel | Der Befehl zum Zurücksetzen konnte den falschen Ordner treffen und trotzdem Erfolg melden. | Er nennt den Ordner und bricht ab, wenn dort nie ein Konto war. |
| mittel | Die Anleitung für HTTPS scheiterte an der Voreinstellung von nginx. | Die Anleitung nennt die nötigen Zeilen, die Fehlermeldung die richtige Ursache. |

### Runde 3

| Schwere | Was war | Wie es heute ist |
|---|---|---|
| mittel | Anfragen von anderen Adressen hoben die Sperre einer Adresse auf. | Abgewiesene Versuche zählen nicht mit und verdrängen keine Sperre. |
| mittel | Abgebrochene Anmeldungen füllten das Log ohne Grenze. | Eine abgebrochene Anfrage schreibt keine Zeile mehr ins Log. |
| mittel | Eine gestohlene Kopie der Sitzung überlebte ein neues Passwort. | Ein neues Passwort beendet alle Sitzungen, auch Kopien der eigenen. |
| mittel | Nirgends stand, dass der Key bei `http://` unverschlüsselt durchs Netzwerk läuft. | Anleitung und Sicherheitskonzept sagen es deutlich. |
| mittel | Titel, die sich nur langsam vergleichen lassen, hielten den Worker minutenlang auf. | Titel werden für das Sortieren vorher begrenzt und vereinfacht. |
| mittel | Gekürzte Texte hielten das ganze Original im Speicher. | Es bleibt nur der gekürzte Teil. |

### Runde 4

| Schwere | Was war | Wie es heute ist |
|---|---|---|
| mittel | Eine Korrektur aus Runde 3 verriet in einer Fehlermeldung, ob ein Teil des gespeicherten Keys stimmt. Mit einer gestohlenen Anmeldung und einigen bekannten Zeichen ließ er sich so weiter erraten. | Der gespeicherte Key wird nur noch im Ganzen erkannt. |
| mittel | Ein zweiter Start auf demselben Port wurde nicht abgelehnt. Die Demo konnte so das echte Programm zeigen. | Der zweite Start bricht ab. |
| mittel | Ein bösartiges Sonarr konnte mehrere Gigabyte Speicher belegen. | Jede Folge wird beim Lesen ausgewertet, und eine Obergrenze gilt für alle Listen zusammen. |
| mittel | Die Anleitung empfahl HTTPS, verschwieg aber, dass eigene Zertifikate abgelehnt werden. | Sie erklärt, wie eigene Zertifikate eingetragen werden. |

### Runde 6

| Schwere | Was war | Wie es heute ist |
|---|---|---|
| mittel | Ein einziger misslungener Lesezugriff auf die Datenbank beendete das ganze Programm. | Daraus wird eine Pause. |
| mittel | Kurze Staffeln, die ganz fehlen, wurden Folge für Folge gesucht. Staffelpakete lehnt Sonarr dabei ab. | Fehlt alles, wird ab zwei Folgen die ganze Staffel gesucht. |
| mittel | Nach einer anderen Sprache im Profil begannen die Wartezeiten nicht neu. | Jede Änderung am Profil, die andere Releases zulässt, zählt. |
| **hoch** | Bei voller Festplatte scheiterte der Notstopp. | Er wirkt sofort im Arbeitsspeicher und wird gespeichert, sobald das wieder geht. |
| mittel | Die Meldung „Der Notstopp ist nicht angekommen“ verschwand nach Sekunden von selbst. | Sie bleibt stehen, sogar über eine neue Anmeldung hinweg. |
| mittel | Nach einem fehlenden Laufwerk riet die Seite zu etwas, das noch nicht helfen konnte. | Sie nennt zuerst den Schritt in Radarr oder Sonarr. |
| mittel | Die Seite behauptete, es gebe keinen Papierkorb, obwohl er gerade eingerichtet war. | Seite und Anleitung nennen den nötigen Klick auf „Jetzt prüfen“. |
| mittel | Eine offen stehende Übersicht hörte auf nachzusehen und zeigte Veraltetes. | Sie sieht regelmäßig nach, solange sie sichtbar ist. |
| mittel | Wurde der Ordner für temporäre Dateien aufgeräumt, erreichte der Notstopp den Worker nicht mehr. | Die Verbindung stellt sich innerhalb einer Minute selbst wieder her. |
| mittel | Markierter Text im Konsolenfenster hielt unter Windows das ganze Programm an. | Nur noch der Startprozess schreibt ins Fenster. Seite und Suche laufen weiter. |

### Runde 7

| Schwere | Was war | Wie es heute ist |
|---|---|---|
| **hoch** | Verschwundene Dateien wurden bis zu sechs Stunden lang gesucht, bevor es auffiel. | Fehlt eine Datei beim letzten Blick vor einer Suche, wird zuerst die ganze Bibliothek geprüft. |
| mittel | Dasselbe trat nach 64 KB Log noch einmal auf. | Überzählige Zeilen werden ausgelassen und gemeldet. Gemessen: 1500 von 1500 Anfragen beantwortet, vorher 992. |
| mittel | Jede beliebige Antwort mit Status 200 galt als Erfolg des Notstopps, auch die eines Proxys. | Nur Retrievarr selbst kann ihn bestätigen. |

### Runde 8

| Schwere | Was war | Wie es heute ist |
|---|---|---|
| mittel | Bei voller Festplatte lobte die Anmeldeseite einen Notstopp, den dort niemand erreicht. | Sie sagt, dass man das Programm beenden muss. |

### Runde 10

| Schwere | Was war | Wie es heute ist |
|---|---|---|
| mittel | Die vorbereitete Prüfung der Workflows wäre auf GitHub immer an einer Zeile gescheitert, die `actionlint` beanstandet. | Die Zeile ist umgeschrieben. Gelaufen ist die Prüfung noch nicht. |
| mittel | Dieselbe Prüfung wäre auch an `zizmor` immer gescheitert, das jeden eigenen Baustein des Projekts meldete. | Diese eine Regel ist mit Begründung ausgeschaltet. |
| mittel | Die Dokumentation versprach für jedes geladene Programm eine Prüfsumme. Ausgerechnet Bun wurde ohne geladen. | Auch Bun wird mit fester Version und Prüfsumme geladen. |
| mittel | Eine Liste erfolgloser Angriffe enthielt drei, die zuerst teilweise gelungen waren. | Sie sind gekennzeichnet. |
| mittel | Die Dokumentation behauptete, jeder Agent bekomme nur eine Kopie des Programms und einen Auftrag. Viele bekamen mehr. | Es steht dabei, was sie außerdem bekamen. |
| mittel | Ein Bericht enthielt noch Zahlen aus der echten Bibliothek des Auftraggebers. | Sie sind entfernt und die Stellen gekennzeichnet. Auch die Zahl, die ein Test verwendete, ist heute erfunden. |
| mittel | Die Startseite versprach, jeder Prompt sei offen. Das Gespräch mit der Hauptsitzung ist es nicht. | Sie sagt, was nicht veröffentlicht ist, und warum. |

### Runde 11

| Schwere | Was war | Wie es heute ist |
|---|---|---|
| mittel | Unter Windows wäre die Prüfung auf GitHub immer gescheitert: Dort fehlt zurzeit das Programm `unzip`, das Bun auspacken sollte. | Unter Windows übernimmt das dessen eigenes `tar`. |
| mittel | Die Startseite nannte als nicht veröffentlicht nur das Gespräch mit der Hauptsitzung. Es fehlen aber auch der Entwurf von 0.2 und andere Arbeitsunterlagen. | Sie nennt beides. |

### Runde 12

| Schwere | Was war | Wie es heute ist |
|---|---|---|
| mittel | In einem privaten Repository wird die Prüfung bei kostenlosen Konten nie ganz grün, weil GitHub dort CodeQL nicht zulässt. Das stand nirgends. | Die Anleitung nennt die drei Jobs, die dann rot bleiben. |
| mittel | Niemand warnte davor, dass beim Umstellen auf öffentlich auch alte Commits, Protokolle und die E-Mail-Adresse im Commit sichtbar werden. | Die Anleitung sagt es vor dem ersten Commit und vor dem Umstellen. |
| mittel | Mehrere Tests hatten so knappe Zeitgrenzen, dass sie auf einem kleinen Rechner mit zwei Prozessoren zufällig scheitern konnten, obwohl das Programm richtig arbeitet. | Die Grenzen sind weiter, und zwei Tests warten auf den Zustand statt auf die Uhr. |
| mittel | Das Sicherheitskonzept versprach die Merge-Sperre, sobald das Repository auf GitHub liegt. Sie braucht aber erst die Einrichtung. | Der Satz ist berichtigt. Die zwei wichtigsten Aussagen über den ersten Lauf tragen ein Datum, die übrigen werden nach diesem Lauf berichtigt. |

### Runde 13

| Schwere | Was war | Wie es heute ist |
|---|---|---|
| mittel | Die Anleitung zum Hochladen nannte die Befehle für den Absender, bevor es ein lokales Repository gab. Nach einem Neuanfang hätte unbemerkt die echte E-Mail-Adresse im Commit stehen können. | Alle Befehle stehen in der richtigen Reihenfolge, der Absender wird vor dem Hochladen angezeigt. |

## Was verworfen wurde

Auch Prüfer irren sich. Diese Befunde hielten der Zweitprüfung nicht stand:

| Runde | Befund, im Wortlaut |
|---|---|
| 2 | [After one reason runs out, the shares of the remaining ones are off for up to 11 searches](pruefberichte/runde-02.md) |
| 2 | [A season with more than 2000 open episodes shows two different numbers in one row](pruefberichte/runde-02.md) |
| 2 | ['Öffentlich sind nur …' leaves out the setup](pruefberichte/runde-02.md) |
| 2 | [The list 'Bekannte Grenzen' omits that version 0.1 has no containers and no separate users](pruefberichte/runde-02.md) |
| 2 | [Some later functions are described as present and assigned to no version](pruefberichte/runde-02.md) |
| 3 | [If the worker is started directly, BUN\_CONFIG\_VERBOSE\_FETCH writes the key readably into its output](pruefberichte/runde-03.md) |
| 3 | [A new name given in the meantime is overwritten by a late answer](pruefberichte/runde-03.md) |
| 3 | [Whoever is signed in can blank words in the worker's log by entering them as an API key](pruefberichte/runde-03.md) |
| 5 | [Closing the window can still cut the worker off: the 1.5 seconds only work for Ctrl+C](pruefberichte/runde-05.md) |
| 10 | [The timeline and the raw data show when the owner slept and, to the millisecond, when they wrote.](pruefberichte/runde-10.md) |
| 10 | [A few remarks about the owner and their computer have remained in prompts and reports.](pruefberichte/runde-10.md) |
| 12 | [The project's own condition for a public beta cannot be met before the repository is public.](pruefberichte/runde-12.md) |
| 12 | [package.json allows version 3 of the AGPL only, while three pages just say "AGPL-3.0".](pruefberichte/runde-12.md) |
| 12 | [No page says that Retrievarr does not belong to Radarr, Sonarr or Huntarr.](pruefberichte/runde-12.md) |
