# Entwicklung

[← Startseite](../README.md)

Retrievarr entstand zwischen dem 25.12. 21:34 und dem 26.12. 19:47 Uhr (deutsche Zeit, Dezember 2026). Ein Mensch gab Ziel, Regeln und Freigaben vor. Geplant, geschrieben und getestet hat Claude, geprüft haben 88 weitere Agents.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../docs/bilder/zeitstrahl-dunkel.svg">
  <img alt="Zeitstrahl vom 25.12. 21:34 bis 26.12. 19:47 Uhr." src="../docs/bilder/zeitstrahl-hell.svg" width="100%">
</picture>

## Gesamtzahlen

|  | Hauptsitzung | 88 Agents | Zusammen |
|---|--:|--:|--:|
| Laufzeit | 11:20 h | 21:49 h | **33:08 h** |
| davon Denkzeit (Reasoning) | 2:55 h | 8:24 h | **11:20 h** |
| Antworten des Modells | 1.077 | 2.132 | 3.209 |
| Werkzeugaufrufe | 1.724 | 4.604 | 6.328 |
| Tokens zum Denken | 1,24 Mio. | 3,62 Mio. | 4,86 Mio. |
| Tokens der Ausgabe, mit Denken | 2,67 Mio. | 6,18 Mio. | 8,84 Mio. |
| Tokens der Eingabe, mit Zwischenspeicher | 295 Mio. | 460 Mio. | 756 Mio. |

**Nach der Uhr** vergingen 22:13 h. Zieht man Pausen ab, in denen niemand arbeitete, bleiben 14:32 h. Die Laufzeiten oben sind länger, weil mehrere Agents gleichzeitig liefen.

## Modell und Reasoning-Level

Alles entstand mit einem einzigen Modell, **Claude Opus 5.6** (`claude-opus-5-6`). Das Reasoning-Level bestimmt, wie gründlich es nachdenkt. `max` ist die höchste Stufe, `xhigh` die zweithöchste. In der Hauptsitzung wechselte es so:

| Zeitraum | Level | Antworten | Arbeit in dieser Zeit |
|---|---|--:|---|
| 25.12. 21:34 bis 25.12. 21:48 | `xhigh` | 20 | Konzept |
| 25.12. 21:54 bis 26.12. 11:43 | `max` | 616 | Version 0.1, ihre fünf Prüfrunden, Recherche, Entwurf und Bau von Version 0.2 |
| 26.12. 11:43 bis 26.12. 19:47 | `xhigh` | 441 | Prüfrunden 6 bis 13, Korrekturen, Tests und diese Dokumentation |

Agents übernahmen das Level, das in der Sitzung eingestellt war. Es steht bei jedem einzelnen dabei. An einer Stelle überschneiden sich die Aufzeichnungen: Die ersten vier Agents von Runde 6 liefen ab 11:38 Uhr schon mit `xhigh`, die Hauptsitzung meldet noch bis 11:43 Uhr `max`. Vermutlich galt die Umstellung für ihre laufende Antwort noch nicht.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../docs/bilder/denkzeit-dunkel.svg">
  <img alt="Laufzeit und Denkzeit von Hauptsitzung und Prüfrunden." src="../docs/bilder/denkzeit-hell.svg" width="100%">
</picture>

## Jeder Agent

Ein Klick auf den Namen öffnet den vollständigen Auftrag.

<details>
<summary><b>Runde 1: erste Sicherheitsprüfung</b>: 1 Agent, 0:23 h</summary>

| Agent | Level | Beginn | Laufzeit | Denkzeit | Antworten | Werkzeuge | Tokens Ausgabe |
|---|---|---|--:|--:|--:|--:|--:|
| [Sicherheitsprüfung](../prompts/runde-01/01-sicherheitspruefung.md) | `max` | 25.12. 22:43 | 23 min | 11 min | 27 | 59 | 107.804 |

</details>

<details>
<summary><b>Runde 2: Kern, Plan, Seite, Dokumente</b>: 8 Agents, 2:40 h</summary>

| Agent | Level | Beginn | Laufzeit | Denkzeit | Antworten | Werkzeuge | Tokens Ausgabe |
|---|---|---|--:|--:|--:|--:|--:|
| [Prüfen: Kern](../prompts/runde-02/01-pruefen-kern.md) | `max` | 25.12. 22:56 | 16 min | 9 min | 17 | 56 | 106.558 |
| [Prüfen: Plan](../prompts/runde-02/02-pruefen-plan.md) | `max` | 25.12. 22:56 | 16 min | 8 min | 22 | 56 | 105.261 |
| [Prüfen: Seite](../prompts/runde-02/03-pruefen-seite.md) | `max` | 25.12. 22:56 | 20 min | 12 min | 15 | 33 | 119.419 |
| [Prüfen: Dokumente](../prompts/runde-02/04-pruefen-dokumente.md) | `max` | 25.12. 22:56 | 22 min | 9 min | 26 | 64 | 111.205 |
| [Anzweifeln: Kern](../prompts/runde-02/05-anzweifeln-kern.md) | `max` | 25.12. 23:12 | 15 min | 7 min | 25 | 65 | 87.515 |
| [Anzweifeln: Plan](../prompts/runde-02/06-anzweifeln-plan.md) | `max` | 25.12. 23:12 | 15 min | 8 min | 34 | 61 | 95.727 |
| [Anzweifeln: Seite](../prompts/runde-02/07-anzweifeln-seite.md) | `max` | 25.12. 23:16 | 29 min | 11 min | 54 | 94 | 149.419 |
| [Anzweifeln: Dokumente](../prompts/runde-02/08-anzweifeln-dokumente.md) | `max` | 25.12. 23:18 | 27 min | 13 min | 41 | 77 | 143.651 |

</details>

<details>
<summary><b>Runde 3: Angriffe auf Anmeldung, Keys und Lesezugriff</b>: 6 Agents, 2:13 h</summary>

| Agent | Level | Beginn | Laufzeit | Denkzeit | Antworten | Werkzeuge | Tokens Ausgabe |
|---|---|---|--:|--:|--:|--:|--:|
| [Angreifen: Anmeldung](../prompts/runde-03/01-angreifen-anmeldung.md) | `max` | 25.12. 23:23 | 22 min | 9 min | 18 | 37 | 100.141 |
| [Angreifen: Keys](../prompts/runde-03/02-angreifen-keys.md) | `max` | 25.12. 23:23 | 19 min | 9 min | 25 | 48 | 108.938 |
| [Angreifen: Zugriff auf die Apps](../prompts/runde-03/03-angreifen-zugriff-auf-die-apps.md) | `max` | 25.12. 23:23 | 23 min | 8 min | 26 | 54 | 102.081 |
| [Anzweifeln: Keys](../prompts/runde-03/04-anzweifeln-keys.md) | `max` | 25.12. 23:42 | 20 min | 8 min | 33 | 67 | 97.686 |
| [Anzweifeln: Anmeldung](../prompts/runde-03/05-anzweifeln-anmeldung.md) | `max` | 25.12. 23:46 | 27 min | 9 min | 24 | 59 | 94.122 |
| [Anzweifeln: Zugriff auf die Apps](../prompts/runde-03/06-anzweifeln-zugriff-auf-die-app.md) | `max` | 25.12. 23:46 | 23 min | 6 min | 38 | 72 | 82.129 |

</details>

<details>
<summary><b>Runde 4: Angriffe auf den verbesserten Stand</b>: 7 Agents, 2:13 h</summary>

| Agent | Level | Beginn | Laufzeit | Denkzeit | Antworten | Werkzeuge | Tokens Ausgabe |
|---|---|---|--:|--:|--:|--:|--:|
| [Angreifen: Anmeldung](../prompts/runde-04/01-angreifen-anmeldung.md) | `max` | 26.12. 00:38 | 6 min | 4 min | 7 | 22 | 32.775 |
| [Angreifen: Keys](../prompts/runde-04/02-angreifen-keys.md) | `max` | 26.12. 00:38 | 24 min | 10 min | 30 | 68 | 117.800 |
| [Angreifen: Zugriff auf die Apps](../prompts/runde-04/03-angreifen-zugriff-auf-die-apps.md) | `max` | 26.12. 00:38 | 16 min | 7 min | 22 | 50 | 84.448 |
| [Angreifen: Dokumente](../prompts/runde-04/04-angreifen-dokumente.md) | `max` | 26.12. 00:38 | 27 min | 9 min | 36 | 83 | 116.248 |
| [Anzweifeln: Zugriff auf die Apps](../prompts/runde-04/05-anzweifeln-zugriff-auf-die-app.md) | `max` | 26.12. 00:54 | 20 min | 7 min | 36 | 85 | 92.090 |
| [Anzweifeln: Keys](../prompts/runde-04/06-anzweifeln-keys.md) | `max` | 26.12. 01:02 | 18 min | 8 min | 33 | 64 | 90.667 |
| [Anzweifeln: Dokumente](../prompts/runde-04/07-anzweifeln-dokumente.md) | `max` | 26.12. 01:06 | 21 min | 11 min | 42 | 80 | 122.923 |

</details>

<details>
<summary><b>Runde 5: Nachprüfung aller Korrekturen</b>: 6 Agents, 1:31 h</summary>

| Agent | Level | Beginn | Laufzeit | Denkzeit | Antworten | Werkzeuge | Tokens Ausgabe |
|---|---|---|--:|--:|--:|--:|--:|
| [Prüfen: Keys](../prompts/runde-05/01-pruefen-keys.md) | `max` | 26.12. 01:53 | 25 min | 9 min | 40 | 70 | 107.223 |
| [Prüfen: Zugriff auf die Apps](../prompts/runde-05/02-pruefen-zugriff-auf-die-apps.md) | `max` | 26.12. 01:53 | 12 min | 6 min | 21 | 44 | 71.077 |
| [Prüfen: Dokumente](../prompts/runde-05/03-pruefen-dokumente.md) | `max` | 26.12. 01:53 | 15 min | 8 min | 26 | 54 | 93.305 |
| [Anzweifeln: Zugriff auf die Apps](../prompts/runde-05/04-anzweifeln-zugriff-auf-die-app.md) | `max` | 26.12. 02:05 | 10 min | 4 min | 19 | 45 | 46.915 |
| [Anzweifeln: Dokumente](../prompts/runde-05/05-anzweifeln-dokumente.md) | `max` | 26.12. 02:08 | 9 min | 4 min | 24 | 44 | 58.727 |
| [Anzweifeln: Keys](../prompts/runde-05/06-anzweifeln-keys.md) | `max` | 26.12. 02:18 | 20 min | 5 min | 27 | 43 | 64.595 |

</details>

<details>
<summary><b>Recherche: Wie Radarr und Sonarr Suchbefehle ausführen</b>: 8 Agents, 3:37 h</summary>

| Agent | Level | Beginn | Laufzeit | Denkzeit | Antworten | Werkzeuge | Tokens Ausgabe |
|---|---|---|--:|--:|--:|--:|--:|
| [Lesen: Suchbefehl in Radarr](../prompts/recherche/01-lesen-suchbefehl-in-radarr.md) | `max` | 26.12. 09:39 | 18 min | 8 min | 42 | 63 | 106.638 |
| [Lesen: Suchbefehl in Sonarr](../prompts/recherche/02-lesen-suchbefehl-in-sonarr.md) | `max` | 26.12. 09:40 | 22 min | 8 min | 30 | 59 | 109.355 |
| [Lesen: Entscheidungen der Apps](../prompts/recherche/03-lesen-entscheidungen-der-apps.md) | `max` | 26.12. 09:40 | 28 min | 7 min | 51 | 127 | 143.419 |
| [Lesen: Zustand der Apps](../prompts/recherche/04-lesen-zustand-der-apps.md) | `max` | 26.12. 09:40 | 21 min | 7 min | 43 | 118 | 125.860 |
| [Nachprüfen: Suchbefehl in Radarr](../prompts/recherche/05-nachpruefen-suchbefehl-in-rada.md) | `max` | 26.12. 09:57 | 28 min | 14 min | 51 | 133 | 164.192 |
| [Nachprüfen: Zustand der Apps](../prompts/recherche/06-nachpruefen-zustand-der-apps.md) | `max` | 26.12. 10:01 | 36 min | 13 min | 80 | 180 | 196.367 |
| [Nachprüfen: Suchbefehl in Sonarr](../prompts/recherche/07-nachpruefen-suchbefehl-in-sona.md) | `max` | 26.12. 10:02 | 25 min | 11 min | 39 | 125 | 145.945 |
| [Nachprüfen: Entscheidungen der Apps](../prompts/recherche/08-nachpruefen-entscheidungen-der.md) | `max` | 26.12. 10:07 | 39 min | 11 min | 81 | 189 | 178.195 |

</details>

<details>
<summary><b>Kritik am Entwurf von Version 0.2</b>: 3 Agents, 1:04 h</summary>

| Agent | Level | Beginn | Laufzeit | Denkzeit | Antworten | Werkzeuge | Tokens Ausgabe |
|---|---|---|--:|--:|--:|--:|--:|
| [Kritik: Sicherheit](../prompts/entwurf/01-kritik-sicherheit.md) | `max` | 26.12. 09:59 | 21 min | 17 min | 29 | 68 | 135.836 |
| [Kritik: Verhalten](../prompts/entwurf/02-kritik-verhalten.md) | `max` | 26.12. 09:59 | 23 min | 18 min | 24 | 59 | 151.951 |
| [Kritik: Nutzen](../prompts/entwurf/03-kritik-nutzen.md) | `max` | 26.12. 09:59 | 20 min | 17 min | 21 | 56 | 140.077 |

</details>

<details>
<summary><b>Runde 6: Version 0.2</b>: 9 Agents, 1:46 h</summary>

| Agent | Level | Beginn | Laufzeit | Denkzeit | Antworten | Werkzeuge | Tokens Ausgabe |
|---|---|---|--:|--:|--:|--:|--:|
| [Prüfen: Suche](../prompts/runde-06/01-pruefen-suche.md) | `xhigh` | 26.12. 11:38 | 14 min | 6 min | 18 | 37 | 62.805 |
| [Prüfen: Regeln](../prompts/runde-06/02-pruefen-regeln.md) | `xhigh` | 26.12. 11:38 | 12 min | 8 min | 23 | 56 | 76.313 |
| [Prüfen: Schutz](../prompts/runde-06/03-pruefen-schutz.md) | `xhigh` | 26.12. 11:38 | 18 min | 5 min | 32 | 52 | 62.700 |
| [Prüfen: Seite](../prompts/runde-06/04-pruefen-seite.md) | `xhigh` | 26.12. 11:38 | 8 min | 4 min | 11 | 32 | 47.881 |
| [Gegenprüfen: Seite](../prompts/runde-06/05-gegenpruefen-seite.md) | `xhigh` | 26.12. 11:46 | 8 min | 2 min | 9 | 20 | 35.728 |
| [Gegenprüfen: Regeln](../prompts/runde-06/06-gegenpruefen-regeln.md) | `xhigh` | 26.12. 11:50 | 5 min | 3 min | 9 | 19 | 32.533 |
| [Gegenprüfen: Suche](../prompts/runde-06/07-gegenpruefen-suche.md) | `xhigh` | 26.12. 11:52 | 8 min | 2 min | 14 | 27 | 29.542 |
| [Gegenprüfen: Schutz](../prompts/runde-06/08-gegenpruefen-schutz.md) | `xhigh` | 26.12. 11:56 | 18 min | 3 min | 15 | 42 | 43.518 |
| [Was fehlt noch?](../prompts/runde-06/09-was-fehlt-noch.md) | `xhigh` | 26.12. 12:15 | 15 min | 7 min | 21 | 43 | 69.229 |

</details>

<details>
<summary><b>Runde 7: Korrekturen aus Runde 6</b>: 6 Agents, 0:48 h</summary>

| Agent | Level | Beginn | Laufzeit | Denkzeit | Antworten | Werkzeuge | Tokens Ausgabe |
|---|---|---|--:|--:|--:|--:|--:|
| [Prüfen: Suchen](../prompts/runde-07/01-pruefen-suchen.md) | `xhigh` | 26.12. 13:07 | 9 min | 5 min | 13 | 31 | 46.330 |
| [Prüfen: Betrieb](../prompts/runde-07/02-pruefen-betrieb.md) | `xhigh` | 26.12. 13:07 | 11 min | 4 min | 19 | 38 | 46.917 |
| [Prüfen: Seite und Texte](../prompts/runde-07/03-pruefen-seite-und-texte.md) | `xhigh` | 26.12. 13:07 | 8 min | 5 min | 12 | 30 | 54.904 |
| [Zweitmeinung: Seite und Texte](../prompts/runde-07/04-zweitmeinung-seite-und-texte.md) | `xhigh` | 26.12. 13:15 | 5 min | 2 min | 10 | 21 | 26.008 |
| [Zweitmeinung: Suchen](../prompts/runde-07/05-zweitmeinung-suchen.md) | `xhigh` | 26.12. 13:16 | 7 min | 1 min | 15 | 26 | 21.010 |
| [Zweitmeinung: Betrieb](../prompts/runde-07/06-zweitmeinung-betrieb.md) | `xhigh` | 26.12. 13:18 | 8 min | 1 min | 15 | 23 | 23.862 |

</details>

<details>
<summary><b>Runde 8: Korrekturen aus Runde 7</b>: 6 Agents, 0:47 h</summary>

| Agent | Level | Beginn | Laufzeit | Denkzeit | Antworten | Werkzeuge | Tokens Ausgabe |
|---|---|---|--:|--:|--:|--:|--:|
| [Prüfen: Suchen](../prompts/runde-08/01-pruefen-suchen.md) | `xhigh` | 26.12. 13:48 | 14 min | 6 min | 17 | 31 | 42.300 |
| [Prüfen: Betrieb](../prompts/runde-08/02-pruefen-betrieb.md) | `xhigh` | 26.12. 13:48 | 8 min | 4 min | 14 | 27 | 38.274 |
| [Prüfen: Seite und Texte](../prompts/runde-08/03-pruefen-seite-und-texte.md) | `xhigh` | 26.12. 13:48 | 7 min | 4 min | 13 | 35 | 43.811 |
| [Zweitmeinung: Seite und Texte](../prompts/runde-08/04-zweitmeinung-seite-und-texte.md) | `xhigh` | 26.12. 13:55 | 6 min | 1 min | 11 | 25 | 19.029 |
| [Zweitmeinung: Betrieb](../prompts/runde-08/05-zweitmeinung-betrieb.md) | `xhigh` | 26.12. 13:56 | 4 min | 1 min | 7 | 9 | 7.157 |
| [Zweitmeinung: Suchen](../prompts/runde-08/06-zweitmeinung-suchen.md) | `xhigh` | 26.12. 14:02 | 7 min | 1 min | 11 | 19 | 13.729 |

</details>

<details>
<summary><b>Runde 9: Korrekturen aus Runde 8</b>: 4 Agents, 0:22 h</summary>

| Agent | Level | Beginn | Laufzeit | Denkzeit | Antworten | Werkzeuge | Tokens Ausgabe |
|---|---|---|--:|--:|--:|--:|--:|
| [Prüfen: Verschwundene Dateien](../prompts/runde-09/01-pruefen-verschwundene-dateien.md) | `xhigh` | 26.12. 14:17 | 8 min | 4 min | 9 | 16 | 35.718 |
| [Prüfen: Log, Seite und Texte](../prompts/runde-09/02-pruefen-log-seite-und-texte.md) | `xhigh` | 26.12. 14:17 | 6 min | 3 min | 11 | 26 | 30.204 |
| [Zweitmeinung: Log, Seite und Texte](../prompts/runde-09/03-zweitmeinung-log-seite-und-tex.md) | `xhigh` | 26.12. 14:23 | 5 min | 1 min | 8 | 13 | 19.896 |
| [Zweitmeinung: Verschwundene Dateien](../prompts/runde-09/04-zweitmeinung-verschwundene-dat.md) | `xhigh` | 26.12. 14:24 | 4 min | 1 min | 10 | 14 | 12.742 |

</details>

<details>
<summary><b>Runde 10: letzte Korrekturen und dieses Repository</b>: 8 Agents, 0:59 h</summary>

| Agent | Level | Beginn | Laufzeit | Denkzeit | Antworten | Werkzeuge | Tokens Ausgabe |
|---|---|---|--:|--:|--:|--:|--:|
| [Prüfen: Kern](../prompts/runde-10/01-pruefen-kern.md) | `xhigh` | 26.12. 15:12 | 11 min | 4 min | 20 | 38 | 48.609 |
| [Prüfen: CI/CD](../prompts/runde-10/02-pruefen-ci-cd.md) | `xhigh` | 26.12. 15:12 | 15 min | 6 min | 34 | 64 | 72.789 |
| [Prüfen: Datenschutz und Lesbarkeit](../prompts/runde-10/03-pruefen-datenschutz-und-lesbar.md) | `xhigh` | 26.12. 15:12 | 8 min | 3 min | 26 | 58 | 48.150 |
| [Prüfen: Zahlen](../prompts/runde-10/04-pruefen-zahlen.md) | `xhigh` | 26.12. 15:12 | 9 min | 3 min | 33 | 82 | 54.254 |
| [Zweitmeinung: Datenschutz und Lesbarkeit](../prompts/runde-10/05-zweitmeinung-datenschutz-und-l.md) | `xhigh` | 26.12. 15:21 | 3 min | 2 min | 8 | 21 | 21.183 |
| [Zweitmeinung: Zahlen](../prompts/runde-10/06-zweitmeinung-zahlen.md) | `xhigh` | 26.12. 15:21 | 4 min | 1 min | 12 | 28 | 25.854 |
| [Zweitmeinung: Kern](../prompts/runde-10/07-zweitmeinung-kern.md) | `xhigh` | 26.12. 15:24 | 5 min | 1 min | 15 | 24 | 21.635 |
| [Zweitmeinung: CI/CD](../prompts/runde-10/08-zweitmeinung-ci-cd.md) | `xhigh` | 26.12. 15:27 | 4 min | 1 min | 11 | 26 | 20.514 |

</details>

<details>
<summary><b>Runde 11: Korrekturen aus Runde 10</b>: 6 Agents, 0:44 h</summary>

| Agent | Level | Beginn | Laufzeit | Denkzeit | Antworten | Werkzeuge | Tokens Ausgabe |
|---|---|---|--:|--:|--:|--:|--:|
| [Prüfen: Kern](../prompts/runde-11/01-pruefen-kern.md) | `xhigh` | 26.12. 15:59 | 17 min | 4 min | 30 | 52 | 51.753 |
| [Prüfen: Zahlen](../prompts/runde-11/02-pruefen-zahlen.md) | `xhigh` | 26.12. 15:59 | 7 min | 3 min | 15 | 40 | 47.457 |
| [Prüfen: Datenschutz und Lesbarkeit](../prompts/runde-11/03-pruefen-datenschutz-und-lesbar.md) | `xhigh` | 26.12. 15:59 | 8 min | 3 min | 32 | 64 | 47.909 |
| [Zweitmeinung: Zahlen](../prompts/runde-11/04-zweitmeinung-zahlen.md) | `xhigh` | 26.12. 16:06 | 4 min | 2 min | 12 | 27 | 25.251 |
| [Zweitmeinung: Datenschutz und Lesbarkeit](../prompts/runde-11/05-zweitmeinung-datenschutz-und-l.md) | `xhigh` | 26.12. 16:07 | 3 min | 1 min | 7 | 18 | 18.019 |
| [Zweitmeinung: Kern](../prompts/runde-11/06-zweitmeinung-kern.md) | `xhigh` | 26.12. 16:16 | 6 min | 1 min | 14 | 24 | 14.218 |

</details>

<details>
<summary><b>Runde 12: letzter Blick vor dem Hochladen</b>: 6 Agents, 1:12 h</summary>

| Agent | Level | Beginn | Laufzeit | Denkzeit | Antworten | Werkzeuge | Tokens Ausgabe |
|---|---|---|--:|--:|--:|--:|--:|
| [Prüfen: Einrichtung auf GitHub](../prompts/runde-12/01-pruefen-einrichtung-auf-github.md) | `xhigh` | 26.12. 16:54 | 11 min | 3 min | 23 | 51 | 52.093 |
| [Prüfen: Betrieb unter Linux](../prompts/runde-12/02-pruefen-betrieb-unter-linux.md) | `xhigh` | 26.12. 16:54 | 35 min | 5 min | 50 | 96 | 71.470 |
| [Prüfen: Datenschutz und Lesbarkeit](../prompts/runde-12/03-pruefen-datenschutz-und-lesbar.md) | `xhigh` | 26.12. 16:54 | 10 min | 2 min | 31 | 72 | 48.964 |
| [Zweitmeinung: Datenschutz und Lesbarkeit](../prompts/runde-12/04-zweitmeinung-datenschutz-und-l.md) | `xhigh` | 26.12. 17:04 | 4 min | 1 min | 9 | 25 | 20.080 |
| [Zweitmeinung: Einrichtung auf GitHub](../prompts/runde-12/05-zweitmeinung-einrichtung-auf-g.md) | `xhigh` | 26.12. 17:05 | 4 min | 2 min | 9 | 24 | 27.242 |
| [Zweitmeinung: Betrieb unter Linux](../prompts/runde-12/06-zweitmeinung-betrieb-unter-lin.md) | `xhigh` | 26.12. 17:29 | 9 min | 1 min | 12 | 20 | 12.071 |

</details>

<details>
<summary><b>Runde 13: Korrekturen aus Runde 12</b>: 4 Agents, 1:28 h</summary>

| Agent | Level | Beginn | Laufzeit | Denkzeit | Antworten | Werkzeuge | Tokens Ausgabe |
|---|---|---|--:|--:|--:|--:|--:|
| [Prüfen: Anleitung und Texte](../prompts/runde-13/01-pruefen-anleitung-und-texte.md) | `xhigh` | 26.12. 18:19 | 8 min | 4 min | 21 | 57 | 51.118 |
| [Prüfen: Tests](../prompts/runde-13/02-pruefen-tests.md) | `xhigh` | 26.12. 18:19 | 1:08 h | 5 min | 60 | 92 | 78.935 |
| [Zweitmeinung: Anleitung und Texte](../prompts/runde-13/03-zweitmeinung-anleitung-und-tex.md) | `xhigh` | 26.12. 18:28 | 4 min | 2 min | 8 | 27 | 22.932 |
| [Zweitmeinung: Tests](../prompts/runde-13/04-zweitmeinung-tests.md) | `xhigh` | 26.12. 19:27 | 8 min | 1 min | 14 | 31 | 22.082 |

</details>

## Der Ablauf

1. **Konzept.** Ziel, Regeln und Grenzen, noch ohne Code. Das [Sicherheitskonzept](../SICHERHEITSKONZEPT.md) entstand vor dem Programm.
2. **Version 0.1, nur lesend** (1:15 h Denkzeit der Hauptsitzung). Zwei Prozesse, Anmeldung, verschlüsselte Keys, Auswertung der Bibliothek. Fünf Prüfrunden.
3. **Recherche und Entwurf für 0.2.** Wie führen Radarr und Sonarr Suchbefehle wirklich aus? 146 Aussagen aus deren Quellcode, jede von einem zweiten Agent nachgeprüft: 85 stimmten, 53 waren unvollständig, 8 falsch. Die Berichtigungen stehen im [Bericht](pruefberichte/recherche.md) dabei. Danach 36 Einwände gegen den Entwurf, bevor eine Zeile entstand.
4. **Version 0.2, sucht** (1:38 h Denkzeit der Hauptsitzung). Suchbefehle, Limits, Wartezeiten, Notstopp. 8 weitere Prüfrunden und die Langzeitsimulation.

## Was der Mensch entschieden hat

- Ein neues Projekt von Grund auf, kein Fork von Huntarr oder Newtarr.
- Sicherheit vor Funktionen, und API-Keys nur verschlüsselt.
- Retrievarr löst nur Suchen aus. Es wird kein weiterer Downloader.
- Erst eine Version, die nur liest, dann eine, die sucht. Docker kommt später.
- Alles wird offengelegt, auch Prompts, Laufzeiten und Fehler.

Das Gespräch zwischen Mensch und Hauptsitzung ist nicht veröffentlicht, weil es private Angaben enthält.

## Wie gemessen wurde

Alle Werte stammen aus den Aufzeichnungen der Sitzung, die zu jeder Antwort Zeitpunkt, Modell, Level, Denkzeit und Tokens festhalten. Geschätzt ist nichts.

- **Laufzeit eines Agents:** vom Eingang seines Auftrags bis zu seiner letzten Antwort, einschließlich der Zeit, in der er auf Tests wartete.
- **Laufzeit der Hauptsitzung:** vom Eingang einer Nachricht bis zur letzten Antwort darauf. Wartezeiten auf den Menschen zählen nicht mit.
- **Denkzeit:** die Dauer, die das Modell selbst für sein Reasoning meldet.
- **Tokens der Eingabe:** bei jeder Antwort zählt der ganze bisherige Verlauf mit, der größte Teil kommt aus dem Zwischenspeicher. Deshalb ist die Zahl so groß.
- **Beginn:** gezählt wird ab der Idee zu diesem Projekt. Die Arbeit an dieser Dokumentation zählt bis zum Zeitpunkt ihrer Erstellung mit.

Die Rohdaten liegen als JSON im Ordner [`daten`](../daten/README.md).
