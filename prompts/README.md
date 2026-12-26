# Alle Prompts der Agents

[← Startseite](../README.md)

Hier liegt der vollständige Auftrag jedes der 88 Agents, die Retrievarr geprüft oder dafür recherchiert haben. Das Programm selbst schrieb eine Hauptsitzung im Gespräch mit dem Auftraggeber. Dieses Gespräch ist nicht enthalten, weil es private Angaben enthält. Auch Arbeitsunterlagen, die manche Aufträge nennen, fehlen hier: der Entwurf von Version 0.2, Faktenlisten und Listen der Änderungen.

- **Unverändert im Wortlaut.** Nur Zeilen sind umgebrochen. Ersetzt sind Pfade, Keys, die Versionen der eigenen Apps, Angaben zur echten Bibliothek und einzelne Angaben zum Computer, jeweils sichtbar, zum Beispiel als `<arbeitsordner>` oder `<Zahl>`.
- **Sprache:** So, wie die Agents sie bekommen haben, meist Englisch.
- **Modell:** Alle liefen mit Claude Opus 5.6. Das Reasoning-Level steht bei jedem Agent.

## Runde 1: erste Sicherheitsprüfung

Ein Agent, der das Programm nicht geschrieben hat, greift es im laufenden Betrieb an: Anmeldung, Keys, Speicher, Netzwerk.

| Agent | Level | Laufzeit | Denkzeit | Werkzeugaufrufe |
|---|---|--:|--:|--:|
| [Sicherheitsprüfung](runde-01/01-sicherheitspruefung.md) | `max` | 23 min | 11 min | 59 |

## Runde 2: Kern, Plan, Seite, Dokumente

Vier Prüfer mit je einem Gebiet. Vier weitere versuchen, jeden Befund zu widerlegen.

| Agent | Level | Laufzeit | Denkzeit | Werkzeugaufrufe |
|---|---|--:|--:|--:|
| [Prüfen: Kern](runde-02/01-pruefen-kern.md) | `max` | 16 min | 9 min | 56 |
| [Prüfen: Plan](runde-02/02-pruefen-plan.md) | `max` | 16 min | 8 min | 56 |
| [Prüfen: Seite](runde-02/03-pruefen-seite.md) | `max` | 20 min | 12 min | 33 |
| [Prüfen: Dokumente](runde-02/04-pruefen-dokumente.md) | `max` | 22 min | 9 min | 64 |
| [Anzweifeln: Kern](runde-02/05-anzweifeln-kern.md) | `max` | 15 min | 7 min | 65 |
| [Anzweifeln: Plan](runde-02/06-anzweifeln-plan.md) | `max` | 15 min | 8 min | 61 |
| [Anzweifeln: Seite](runde-02/07-anzweifeln-seite.md) | `max` | 29 min | 11 min | 94 |
| [Anzweifeln: Dokumente](runde-02/08-anzweifeln-dokumente.md) | `max` | 27 min | 13 min | 77 |

## Runde 3: Angriffe auf Anmeldung, Keys und Lesezugriff

Drei Angreifer, drei Zweifler.

| Agent | Level | Laufzeit | Denkzeit | Werkzeugaufrufe |
|---|---|--:|--:|--:|
| [Angreifen: Anmeldung](runde-03/01-angreifen-anmeldung.md) | `max` | 22 min | 9 min | 37 |
| [Angreifen: Keys](runde-03/02-angreifen-keys.md) | `max` | 19 min | 9 min | 48 |
| [Angreifen: Zugriff auf die Apps](runde-03/03-angreifen-zugriff-auf-die-apps.md) | `max` | 23 min | 8 min | 54 |
| [Anzweifeln: Keys](runde-03/04-anzweifeln-keys.md) | `max` | 20 min | 8 min | 67 |
| [Anzweifeln: Anmeldung](runde-03/05-anzweifeln-anmeldung.md) | `max` | 27 min | 9 min | 59 |
| [Anzweifeln: Zugriff auf die Apps](runde-03/06-anzweifeln-zugriff-auf-die-app.md) | `max` | 23 min | 6 min | 72 |

## Runde 4: Angriffe auf den verbesserten Stand

Wie Runde 3, dazu die Dokumente. Der Prüfer für die Anmeldung wurde vorzeitig beendet.

| Agent | Level | Laufzeit | Denkzeit | Werkzeugaufrufe |
|---|---|--:|--:|--:|
| [Angreifen: Anmeldung](runde-04/01-angreifen-anmeldung.md) | `max` | 6 min | 4 min | 22 |
| [Angreifen: Keys](runde-04/02-angreifen-keys.md) | `max` | 24 min | 10 min | 68 |
| [Angreifen: Zugriff auf die Apps](runde-04/03-angreifen-zugriff-auf-die-apps.md) | `max` | 16 min | 7 min | 50 |
| [Angreifen: Dokumente](runde-04/04-angreifen-dokumente.md) | `max` | 27 min | 9 min | 83 |
| [Anzweifeln: Zugriff auf die Apps](runde-04/05-anzweifeln-zugriff-auf-die-app.md) | `max` | 20 min | 7 min | 85 |
| [Anzweifeln: Keys](runde-04/06-anzweifeln-keys.md) | `max` | 18 min | 8 min | 64 |
| [Anzweifeln: Dokumente](runde-04/07-anzweifeln-dokumente.md) | `max` | 21 min | 11 min | 80 |

## Runde 5: Nachprüfung aller Korrekturen

Sind die Fehler aus Runde 4 wirklich behoben, und sind dabei neue entstanden?

| Agent | Level | Laufzeit | Denkzeit | Werkzeugaufrufe |
|---|---|--:|--:|--:|
| [Prüfen: Keys](runde-05/01-pruefen-keys.md) | `max` | 25 min | 9 min | 70 |
| [Prüfen: Zugriff auf die Apps](runde-05/02-pruefen-zugriff-auf-die-apps.md) | `max` | 12 min | 6 min | 44 |
| [Prüfen: Dokumente](runde-05/03-pruefen-dokumente.md) | `max` | 15 min | 8 min | 54 |
| [Anzweifeln: Zugriff auf die Apps](runde-05/04-anzweifeln-zugriff-auf-die-app.md) | `max` | 10 min | 4 min | 45 |
| [Anzweifeln: Dokumente](runde-05/05-anzweifeln-dokumente.md) | `max` | 9 min | 4 min | 44 |
| [Anzweifeln: Keys](runde-05/06-anzweifeln-keys.md) | `max` | 20 min | 5 min | 43 |

## Recherche: Wie Radarr und Sonarr Suchbefehle ausführen

Vier Agents lesen den öffentlichen Quellcode von Radarr und Sonarr, vier weitere prüfen jede Aussage nach.

| Agent | Level | Laufzeit | Denkzeit | Werkzeugaufrufe |
|---|---|--:|--:|--:|
| [Lesen: Suchbefehl in Radarr](recherche/01-lesen-suchbefehl-in-radarr.md) | `max` | 18 min | 8 min | 63 |
| [Lesen: Suchbefehl in Sonarr](recherche/02-lesen-suchbefehl-in-sonarr.md) | `max` | 22 min | 8 min | 59 |
| [Lesen: Entscheidungen der Apps](recherche/03-lesen-entscheidungen-der-apps.md) | `max` | 28 min | 7 min | 127 |
| [Lesen: Zustand der Apps](recherche/04-lesen-zustand-der-apps.md) | `max` | 21 min | 7 min | 118 |
| [Nachprüfen: Suchbefehl in Radarr](recherche/05-nachpruefen-suchbefehl-in-rada.md) | `max` | 28 min | 14 min | 133 |
| [Nachprüfen: Zustand der Apps](recherche/06-nachpruefen-zustand-der-apps.md) | `max` | 36 min | 13 min | 180 |
| [Nachprüfen: Suchbefehl in Sonarr](recherche/07-nachpruefen-suchbefehl-in-sona.md) | `max` | 25 min | 11 min | 125 |
| [Nachprüfen: Entscheidungen der Apps](recherche/08-nachpruefen-entscheidungen-der.md) | `max` | 39 min | 11 min | 189 |

## Kritik am Entwurf von Version 0.2

Bevor eine Zeile Code entsteht, suchen drei Kritiker Fehler im Entwurf: Sicherheit, Verhalten, Nutzen.

| Agent | Level | Laufzeit | Denkzeit | Werkzeugaufrufe |
|---|---|--:|--:|--:|
| [Kritik: Sicherheit](entwurf/01-kritik-sicherheit.md) | `max` | 21 min | 17 min | 68 |
| [Kritik: Verhalten](entwurf/02-kritik-verhalten.md) | `max` | 23 min | 18 min | 59 |
| [Kritik: Nutzen](entwurf/03-kritik-nutzen.md) | `max` | 20 min | 17 min | 56 |

## Runde 6: Version 0.2

Vier Prüfer, vier Gegenprüfer und ein Agent, der nur fragt: Was hat niemand geprüft?

| Agent | Level | Laufzeit | Denkzeit | Werkzeugaufrufe |
|---|---|--:|--:|--:|
| [Prüfen: Suche](runde-06/01-pruefen-suche.md) | `xhigh` | 14 min | 6 min | 37 |
| [Prüfen: Regeln](runde-06/02-pruefen-regeln.md) | `xhigh` | 12 min | 8 min | 56 |
| [Prüfen: Schutz](runde-06/03-pruefen-schutz.md) | `xhigh` | 18 min | 5 min | 52 |
| [Prüfen: Seite](runde-06/04-pruefen-seite.md) | `xhigh` | 8 min | 4 min | 32 |
| [Gegenprüfen: Seite](runde-06/05-gegenpruefen-seite.md) | `xhigh` | 8 min | 2 min | 20 |
| [Gegenprüfen: Regeln](runde-06/06-gegenpruefen-regeln.md) | `xhigh` | 5 min | 3 min | 19 |
| [Gegenprüfen: Suche](runde-06/07-gegenpruefen-suche.md) | `xhigh` | 8 min | 2 min | 27 |
| [Gegenprüfen: Schutz](runde-06/08-gegenpruefen-schutz.md) | `xhigh` | 18 min | 3 min | 42 |
| [Was fehlt noch?](runde-06/09-was-fehlt-noch.md) | `xhigh` | 15 min | 7 min | 43 |

## Runde 7: Korrekturen aus Runde 6

Drei Prüfer, drei Zweitmeinungen.

| Agent | Level | Laufzeit | Denkzeit | Werkzeugaufrufe |
|---|---|--:|--:|--:|
| [Prüfen: Suchen](runde-07/01-pruefen-suchen.md) | `xhigh` | 9 min | 5 min | 31 |
| [Prüfen: Betrieb](runde-07/02-pruefen-betrieb.md) | `xhigh` | 11 min | 4 min | 38 |
| [Prüfen: Seite und Texte](runde-07/03-pruefen-seite-und-texte.md) | `xhigh` | 8 min | 5 min | 30 |
| [Zweitmeinung: Seite und Texte](runde-07/04-zweitmeinung-seite-und-texte.md) | `xhigh` | 5 min | 2 min | 21 |
| [Zweitmeinung: Suchen](runde-07/05-zweitmeinung-suchen.md) | `xhigh` | 7 min | 1 min | 26 |
| [Zweitmeinung: Betrieb](runde-07/06-zweitmeinung-betrieb.md) | `xhigh` | 8 min | 1 min | 23 |

## Runde 8: Korrekturen aus Runde 7

Drei Prüfer, drei Zweitmeinungen.

| Agent | Level | Laufzeit | Denkzeit | Werkzeugaufrufe |
|---|---|--:|--:|--:|
| [Prüfen: Suchen](runde-08/01-pruefen-suchen.md) | `xhigh` | 14 min | 6 min | 31 |
| [Prüfen: Betrieb](runde-08/02-pruefen-betrieb.md) | `xhigh` | 8 min | 4 min | 27 |
| [Prüfen: Seite und Texte](runde-08/03-pruefen-seite-und-texte.md) | `xhigh` | 7 min | 4 min | 35 |
| [Zweitmeinung: Seite und Texte](runde-08/04-zweitmeinung-seite-und-texte.md) | `xhigh` | 6 min | 1 min | 25 |
| [Zweitmeinung: Betrieb](runde-08/05-zweitmeinung-betrieb.md) | `xhigh` | 4 min | 1 min | 9 |
| [Zweitmeinung: Suchen](runde-08/06-zweitmeinung-suchen.md) | `xhigh` | 7 min | 1 min | 19 |

## Runde 9: Korrekturen aus Runde 8

Zwei Prüfer, zwei Zweitmeinungen.

| Agent | Level | Laufzeit | Denkzeit | Werkzeugaufrufe |
|---|---|--:|--:|--:|
| [Prüfen: Verschwundene Dateien](runde-09/01-pruefen-verschwundene-dateien.md) | `xhigh` | 8 min | 4 min | 16 |
| [Prüfen: Log, Seite und Texte](runde-09/02-pruefen-log-seite-und-texte.md) | `xhigh` | 6 min | 3 min | 26 |
| [Zweitmeinung: Log, Seite und Texte](runde-09/03-zweitmeinung-log-seite-und-tex.md) | `xhigh` | 5 min | 1 min | 13 |
| [Zweitmeinung: Verschwundene Dateien](runde-09/04-zweitmeinung-verschwundene-dat.md) | `xhigh` | 4 min | 1 min | 14 |

## Runde 10: letzte Korrekturen und dieses Repository

Vier Prüfer, vier Zweitmeinungen: letzte Korrekturen am Kern, CI/CD, Zahlen der Dokumentation, Datenschutz und Lesbarkeit.

| Agent | Level | Laufzeit | Denkzeit | Werkzeugaufrufe |
|---|---|--:|--:|--:|
| [Prüfen: Kern](runde-10/01-pruefen-kern.md) | `xhigh` | 11 min | 4 min | 38 |
| [Prüfen: CI/CD](runde-10/02-pruefen-ci-cd.md) | `xhigh` | 15 min | 6 min | 64 |
| [Prüfen: Datenschutz und Lesbarkeit](runde-10/03-pruefen-datenschutz-und-lesbar.md) | `xhigh` | 8 min | 3 min | 58 |
| [Prüfen: Zahlen](runde-10/04-pruefen-zahlen.md) | `xhigh` | 9 min | 3 min | 82 |
| [Zweitmeinung: Datenschutz und Lesbarkeit](runde-10/05-zweitmeinung-datenschutz-und-l.md) | `xhigh` | 3 min | 2 min | 21 |
| [Zweitmeinung: Zahlen](runde-10/06-zweitmeinung-zahlen.md) | `xhigh` | 4 min | 1 min | 28 |
| [Zweitmeinung: Kern](runde-10/07-zweitmeinung-kern.md) | `xhigh` | 5 min | 1 min | 24 |
| [Zweitmeinung: CI/CD](runde-10/08-zweitmeinung-ci-cd.md) | `xhigh` | 4 min | 1 min | 26 |

## Runde 11: Korrekturen aus Runde 10

Drei Prüfer, drei Zweitmeinungen: Programm und CI/CD, Zahlen und Aussagen, Datenschutz.

| Agent | Level | Laufzeit | Denkzeit | Werkzeugaufrufe |
|---|---|--:|--:|--:|
| [Prüfen: Kern](runde-11/01-pruefen-kern.md) | `xhigh` | 17 min | 4 min | 52 |
| [Prüfen: Zahlen](runde-11/02-pruefen-zahlen.md) | `xhigh` | 7 min | 3 min | 40 |
| [Prüfen: Datenschutz und Lesbarkeit](runde-11/03-pruefen-datenschutz-und-lesbar.md) | `xhigh` | 8 min | 3 min | 64 |
| [Zweitmeinung: Zahlen](runde-11/04-zweitmeinung-zahlen.md) | `xhigh` | 4 min | 2 min | 27 |
| [Zweitmeinung: Datenschutz und Lesbarkeit](runde-11/05-zweitmeinung-datenschutz-und-l.md) | `xhigh` | 3 min | 1 min | 18 |
| [Zweitmeinung: Kern](runde-11/06-zweitmeinung-kern.md) | `xhigh` | 6 min | 1 min | 24 |

## Runde 12: letzter Blick vor dem Hochladen

Drei Prüfer, drei Zweitmeinungen: Einrichtung auf GitHub, erster Lauf unter Linux, Datenschutz und Rechte anderer.

| Agent | Level | Laufzeit | Denkzeit | Werkzeugaufrufe |
|---|---|--:|--:|--:|
| [Prüfen: Einrichtung auf GitHub](runde-12/01-pruefen-einrichtung-auf-github.md) | `xhigh` | 11 min | 3 min | 51 |
| [Prüfen: Betrieb unter Linux](runde-12/02-pruefen-betrieb-unter-linux.md) | `xhigh` | 35 min | 5 min | 96 |
| [Prüfen: Datenschutz und Lesbarkeit](runde-12/03-pruefen-datenschutz-und-lesbar.md) | `xhigh` | 10 min | 2 min | 72 |
| [Zweitmeinung: Datenschutz und Lesbarkeit](runde-12/04-zweitmeinung-datenschutz-und-l.md) | `xhigh` | 4 min | 1 min | 25 |
| [Zweitmeinung: Einrichtung auf GitHub](runde-12/05-zweitmeinung-einrichtung-auf-g.md) | `xhigh` | 4 min | 2 min | 24 |
| [Zweitmeinung: Betrieb unter Linux](runde-12/06-zweitmeinung-betrieb-unter-lin.md) | `xhigh` | 9 min | 1 min | 20 |

## Runde 13: Korrekturen aus Runde 12

Zwei Prüfer, zwei Zweitmeinungen: Anleitung und Texte, berichtigte Tests.

| Agent | Level | Laufzeit | Denkzeit | Werkzeugaufrufe |
|---|---|--:|--:|--:|
| [Prüfen: Anleitung und Texte](runde-13/01-pruefen-anleitung-und-texte.md) | `xhigh` | 8 min | 4 min | 57 |
| [Prüfen: Tests](runde-13/02-pruefen-tests.md) | `xhigh` | 1:08 h | 5 min | 92 |
| [Zweitmeinung: Anleitung und Texte](runde-13/03-zweitmeinung-anleitung-und-tex.md) | `xhigh` | 4 min | 2 min | 27 |
| [Zweitmeinung: Tests](runde-13/04-zweitmeinung-tests.md) | `xhigh` | 8 min | 1 min | 31 |
