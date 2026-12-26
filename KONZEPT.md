# Retrievarr: Funktionskonzept

Stand: 26.12.2026. „Retrievarr“ ist ein Arbeitsname. Gebaut ist Version 0.2. Wie man sie startet, steht in [ANLEITUNG.md](ANLEITUNG.md). Die Regeln zur Sicherheit stehen in [SICHERHEITSKONZEPT.md](SICHERHEITSKONZEPT.md).

## 1. Aufgabe in einem Satz

Retrievarr löst in Radarr und Sonarr Suchen aus für alles, was fehlt oder laut Profil noch nicht gut genug ist, und zwar schonend, nachvollziehbar und sicher.

**Warum das nötig ist:** Radarr und Sonarr beobachten nach der ersten Suche nur, was neu bei den Indexern erscheint. Ältere Filme und Folgen bleiben deshalb liegen.

## 2. Wer macht was

| Radarr und Sonarr | Retrievarr |
|---|---|
| Profile, Punkte und Sprache festlegen | liest die Profile und richtet sich danach |
| Releases bewerten, auswählen, laden, importieren, ersetzen | entscheidet nur, **wonach**, **wann** und **wie oft** gesucht wird |

**Retrievarr tut ausdrücklich nicht:** Releases auswählen, herunterladen, Dateien löschen oder ersetzen, Profile ändern, Warteschlangen aufräumen, Anfragen annehmen oder Indexer direkt ansprechen.

## 3. Was gesucht wird

Alle Klassen ergeben sich nur aus dem Profil in Radarr oder Sonarr. Gesucht wird nur, was dort überwacht ist.

| Klasse | Bedingung |
|---|---|
| A. Verstößt gegen das Profil | Datei liegt unter dem Mindest-Score, zum Beispiel falsche Sprache |
| B. Fehlt | überwacht, erschienen, keine Datei |
| C. Qualität zu niedrig | Datei liegt unter dem Qualitäts-Cutoff, auch wenn dieser eine Gruppe ist |
| D. Score zu niedrig | Datei liegt unter dem Ziel-Score |

- **Was die App ohnehin ablehnt, wird nicht gesucht.** Hat eine Datei Qualitäts-Cutoff und Ziel-Score erreicht, ist sie fertig, auch wenn der Mindest-Score höher liegt.
- **Kein Upgrade möglich** ist, wenn Upgrades im Profil abgeschaltet sind, oder wenn die vorhandene Qualität über dem Cutoff steht, im Profil aber nicht erlaubt ist. Solche Dateien zählt die Übersicht getrennt und erklärt sie unter „Hinweise“.
- „Erschienen“ richtet sich bei Filmen nach dem Erscheinungsdatum, das Radarr nennt. Sonst gälte mit der Einstellung „Angekündigt“ jeder geplante Film als fehlend. Nennt Radarr kein Datum, zählt das Jahr.
- Jede Klasse lässt sich einzeln abschalten und hat einen **eigenen Anteil am Suchbudget**. So verdrängen viele fehlende Folgen nie die Upgrades. Voreinstellung: 4 zu 3 zu 2 zu 1 für A bis D.
- Frisch Erschienenes überlässt Retrievarr zunächst Radarr und Sonarr. Voreinstellung: 14 Tage.

**Probe an einer echten Bibliothek:** Version 0.1 fand dort 195 Dateien ohne deutschen Ton, die gegen das Profil verstoßen. Newtarr sah davon 3, denn es prüft nur, ob eine Datei fehlt oder ob ihre Qualität unter dem Cutoff liegt.

## 4. Wie gesucht wird

- **Eine Suche nach der anderen:** In jeder App läuft höchstens eine Suche von Retrievarr, immer für genau einen Film, eine Folge oder eine Staffel. Kurz vorher liest es den Titel noch einmal. Ist er inzwischen am Ziel, nicht mehr überwacht oder lädt er schon, wird er nicht gesucht.
- **Staffel statt Einzelfolge:** Sind in einer Staffel mindestens 4 Folgen offen, wird sie mit einer Suche abgedeckt. Ist an ihr alles offen, genügen schon 2: Ein Paket mit der ganzen Staffel nimmt Sonarr nur bei einer Staffelsuche an. Ist eine ihrer Folgen nicht überwacht, bleibt es bei 4, denn dann lehnt Sonarr solche Pakete ab. Was noch zu neu ist, zählt nicht als offen. Eine Datei mit mehreren Folgen zählt dabei einmal. Specials und Anime bleiben einzeln, weil Sonarr dort ohnehin jede Folge abfragt.
- **Wann keine ganze Staffel gesucht wird:** Sonarr darf dabei jede überwachte Folge laden oder ersetzen. Lädt eine davon schon, oder ist ihr Grund abgeschaltet, sucht Retrievarr die übrigen deshalb einzeln. Wurde eine offene Folge in den letzten 7 Tagen gesucht oder geladen, wartet die Staffel so lange.
- **Nebenwirkung einer Staffelsuche:** Zieht Sonarr PROPER und REPACK vor, und das ist voreingestellt, kann es dabei auch fertige Folgen durch eine korrigierte Fassung in derselben Qualität ersetzen. Steht „Propers und Repacks“ in Sonarr auf „Nicht bevorzugen“, geschieht das nicht.
- **Limits:** Obergrenze pro Stunde und für 24 Stunden, je App. Voreinstellung 5 und 50, höchstens einstellbar 20 und 200. Die Suchen einer Stunde sind gleichmäßig verteilt, bei 5 also alle 12 Minuten eine.
- **Reihenfolge:** Zuerst, was noch nie gesucht wurde, dann die am längsten zurückliegende Suche.
- **Wartezeit nach Misserfolg:** 7, 14, 30, dann 90 Tage. Ändern sich die Regeln im Profil oder der Grund, beginnt die Zählung neu. Früher als nach 7 Tagen wird nie dasselbe gesucht. Suchen, die nicht von Retrievarr stammen, zählen mit, ebenso alles, was in der Warteschlange stand. Kommt ein Indexer dazu, lassen sich alle Wartezeiten auf 7 Tage verkürzen. Es gilt die Uhr des Servers: Stellt sie jemand im laufenden Betrieb um Tage vor, kann noch einmal gesucht werden, was gerade erst an der Reihe war.
- **Rücksicht:** Keine neuen Suchen in diesen Fällen:
  - In der App stehen 20 Downloads aus. Gezählt werden die eigenen immer, fremde nur, solange sie laden oder an der Reihe sind.
  - Auf dem Laufwerk der Bibliothek blieben nach allen Downloads, die noch kommen, weniger als 50 GB frei, oder die App kommt nicht an den Ordner. Das gilt nur für Titel in diesem Ordner.
  - Laut App ist kein Indexer oder kein Download-Client bereit, die App antwortet nicht, oder dort läuft gerade eine andere Suche.
  - Mehr als 20 Dateien sind innerhalb von 24 Stunden verschwunden. Dann fehlt vielleicht nur ein Laufwerk, und es geht erst weiter, wenn die App sie wieder findet oder du sagst, dass sie wirklich weg sind. Fehlt eine Datei erst beim letzten Blick vor einer Suche, prüft Retrievarr zuerst die ganze Bibliothek.
- **Ab 0.3:** Einstellbare Ruhezeiten und ein Schleifenschutz: Wird derselbe Titel innerhalb von 30 Tagen dreimal ersetzt, pausiert Retrievarr ihn und meldet das.

## 5. Was der Nutzer sieht

1. **Übersicht:** Was fehlt je Klasse, was läuft gerade, warum gerade nichts läuft und wie viel Budget verbraucht ist. Sobald für eine App die Suche eingeschaltet ist, steht der Notstopp auf jeder Seite.
2. **Als Nächstes:** Die geplanten Suchen mit Begründung, zum Beispiel „Score -33500, verlangt sind mindestens 7000“. Danach, was schon in der Warteschlange steht und was noch warten muss.
3. **Verlauf:** Zu jeder Suche Zeit, Grund und ob sofort ein Download startete. Ob er importiert wurde und das Ziel erreicht ist, kommt mit 0.3 dazu.
4. **Offen:** Alles, was dem Profil nicht entspricht und gesucht werden kann, nach Titel sortiert. Es lässt sich auf eine Klasse eingrenzen.
5. **Hinweise:** Auffälligkeiten, die Upgrades verhindern, nur als Hinweis und ohne Änderung:
   - Upgrades im Profil abgeschaltet
   - vorhandene Qualität im Profil nicht erlaubt
   - PROPER und REPACK zählen in der App mehr als der Score
   - Tonspur und eingetragene Sprache widersprechen sich
   - Dateianalyse ausgeschaltet
   - kein Papierkorb eingerichtet
6. **Verbindungen:** Die Apps mit Adresse und Key. Der Key wird nie wieder angezeigt.
7. **Einstellungen:** Grenzen und Anteile, ab 0.3 auch Ruhezeiten.
8. **Konto:** Passwort, Abmelden auf allen Geräten und Protokoll.

Oberfläche auf Deutsch und Englisch.

## 6. Betriebsarten

- **Probelauf (Voreinstellung):** zeigt, was gesucht würde, löst aber nichts aus.
- **Aktiv:** löst Suchen aus. Wird je App bewusst und mit dem Passwort eingeschaltet. Bekommt eine Verbindung eine neue Adresse, steht sie wieder im Probelauf.
- **Notstopp:** hält alle Apps sofort an und bleibt auch nach einem Neustart. Auch er endet nur mit dem Passwort. Was eine App schon übernommen hat, sucht und lädt sie noch zu Ende.

## 7. Bewusste Grenze

Das Profil hat immer das letzte Wort. Beispiel: Steht 1080p im Profil über 720p, ersetzt Sonarr eine englische 1080p-Folge nicht durch eine deutsche in 720p. Retrievarr umgeht das nicht, sondern sucht weiter nach einer passenden Fassung.

Auch wie gesucht wird, bestimmt die App. Bei einer Staffelsuche liest Sonarr je Anfrage an einen Indexer nur etwa die ersten 1000 Treffer. Gibt es zu einer Serie mehr, kann eine einzelne Folge dabei untergehen. Ist bei einem Indexer in Sonarr ein „Maximales Alter einer einzelnen Episode“ eingestellt, nimmt Sonarr von ihm für ältere Staffeln nur noch ganze Pakete. Wer auch einzelne Folgen will, stellt es dort auf 0.

## 8. Ausbaustufen

| Version | Inhalt |
|---|---|
| 0.1 | Anmeldung, Verbindungen, Einteilung in Klassen, Probelauf, Hinweise. Nur lesend |
| 0.2 | Suchen auslösen mit Limits, Wartezeiten, Staffelsuche, Notstopp und Verlauf |
| 0.3 | Ergebnisse nachverfolgen, Schleifenschutz, Ruhezeiten |
| 1.0 | Docker-Image, Dokumentation, unabhängige Sicherheitsprüfung |
| später | weitere Apps, Benachrichtigungen, Anmeldung über OIDC |

## 9. Annahmen, die noch bestätigt werden müssen

- Bis 1.0 nur Radarr und Sonarr, jeweils mit mehreren Instanzen.
- Start immer im Probelauf.
- TypeScript mit Bun, SQLite, Lizenz AGPL-3.0.
- Zwei Container aus demselben Image statt einem. Nur so bekommen Weboberfläche und Worker wirklich getrennte Benutzer.
