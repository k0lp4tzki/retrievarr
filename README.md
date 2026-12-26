<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/bilder/banner-dunkel.svg">
  <img alt="Retrievarr: Lässt Radarr und Sonarr noch einmal suchen, wo sie längst aufgehört haben." src="docs/bilder/banner-hell.svg" width="100%">
</picture>

**Version 0.2** · Vorabversion · Lizenz [AGPL-3.0](LICENSE) · läuft mit [Bun](https://bun.sh), ohne weitere Pakete

Radarr und Sonarr suchen einen Titel einmal gründlich und achten danach nur noch auf Neues. Ältere Lücken bleiben liegen. Retrievarr findet sie und lässt die Apps noch einmal suchen: nach allem, was fehlt, und nach Ersatz für Dateien, die nicht deinem Profil entsprechen.

> [!IMPORTANT]
> Dieses Programm hat eine KI geschrieben (Claude Opus 5.6), im Auftrag und nach den Vorgaben eines Menschen. Geprüft haben es Tests und weitere KI-Agents, **aber noch kein unabhängiger Mensch**. Bis dahin gehört es nicht ins Internet. Damit du dir selbst ein Bild machen kannst, liegt hier alles offen: jeder Test, jeder gefundene Fehler, jede Arbeitsstunde und jeder Auftrag an die 88 Agents. Nicht veröffentlicht sind das Gespräch mit der Hauptsitzung, weil es private Angaben enthält, und einige Arbeitsunterlagen der Agents, etwa der Entwurf von Version 0.2.

## Was es tut

- **Es sucht nur, was dein Profil verlangt.** Was fehlt oder gegen das Profil verstößt, zum Beispiel die falsche Sprache hat, kommt der Reihe nach dran.
- **Es hält sich zurück.** Limits pro Stunde und Tag, wachsende Wartezeiten, Pausen bei voller Warteschlange oder wenig Platz.
- **Es lässt sich anhalten.** Sobald eine Suche eingeschaltet ist, steht der Notstopp auf jeder Seite. Er übersteht einen Neustart und wirkt auch bei voller Festplatte, lässt sich dann aber erst speichern, wenn wieder Platz ist.
- **Es lädt, löscht und ändert nichts selbst.** Die einzige schreibende Aktion ist „Suche auslösen“, und die schaltest du für jede App bewusst ein.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/bilder/aufbau-dunkel.svg">
  <img alt="Der Browser spricht nur mit dem Prozess web, dieser nur mit dem Prozess worker, und nur der spricht mit Radarr und Sonarr." src="docs/bilder/aufbau-hell.svg" width="100%">
</picture>

## Wie es aussieht

<img src="docs/bilder/oberflaeche.jpg" alt="Die Übersicht der Demo: Was gerade gesucht wird, wie viele Filme noch nicht am Ziel sind und warum. Links der Notstopp." width="900">

*Die Übersicht der Demo, mit erfundenen Filmen.*

## Auf einen Blick

| Thema | Stand |
|---|---|
| **Automatische Tests** | 453, davon 451 bestanden, 0 fehlgeschlagen, 2 unter Windows nicht ausführbar · [Übersicht](docs/tests.md) |
| **Fehlerprobe** | 397 von 397 absichtlich eingebauten Fehlern bemerkt · [Liste](docs/fehlerprobe.md) |
| **Prüfung durch KI-Agents** | 13 Runden mit 77 Agents, 310 Befunde, davon 296 berechtigt · [Prüfrunden](docs/pruefrunden.md) |
| **Sicherheit** | 16 der 20 einzelnen Huntarr-Befunde erledigt, 2 teilweise, 2 folgen mit dem Docker-Image · [Sicherheitsprüfung](docs/sicherheitspruefung.md) |
| **Arbeitszeit der KI** | 11:20 h Hauptsitzung und 21:49 h Agents · [Entwicklung](docs/entwicklung.md) |
| **Umfang** | 8.278 Zeilen Programm, 8.455 Zeilen Tests, keine Laufzeit-Abhängigkeiten |

## Ausprobieren

Installiere [Bun](https://bun.sh) ab Version 1.4, öffne ein Terminal im heruntergeladenen Ordner und starte die Demo. Sie läuft mit erfundenen Filmen und Serien, ohne echtes Radarr oder Sonarr:

```
bun run demo
```

Mit deinen eigenen Apps geht es mit `bun run start`. Unterstützt werden Radarr ab 5.10.4 und Sonarr ab 4.0.10. Wie du sie verbindest, die Suche einschaltest und den Zugriff absicherst, steht in der [Anleitung](ANLEITUNG.md).

## Wie es getestet wurde

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/bilder/testwachstum-dunkel.svg">
  <img alt="Die Zahl der Tests wuchs von 127 auf 453." src="docs/bilder/testwachstum-hell.svg" width="100%">
</picture>

Neue Tests kamen mit jeder neuen Funktion und mit gefundenen Fehlern dazu. Zusätzlich prüft die [Fehlerprobe](docs/fehlerprobe.md) die Tests selbst: Sie baut typische Fehler ein und meldet jeden, den kein Test bemerkt. Für Pull Requests ist eine [automatische Prüfung](docs/ci.md) vorbereitet. Bis zum 26.12.2026 ist sie noch nie gelaufen. Was seitdem lief, zeigt der Reiter „Actions“. Erst nach der Einrichtung auf GitHub sperrt sie das Übernehmen, bis alles bestanden ist.

## Wie es entstanden ist

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/bilder/zeitstrahl-dunkel.svg">
  <img alt="Zeitstrahl vom 25.12. 21:34 bis 26.12. 19:47 Uhr: Hauptsitzung und Agents." src="docs/bilder/zeitstrahl-hell.svg" width="100%">
</picture>

Kein einzelner Prompt und kein Nachmittag: Zwischen dem ersten Konzept und diesem Stand liegen 22:13 h, in 14:32 h davon hat die KI gearbeitet. Modell, Reasoning-Level, Denkzeit und Tokens jedes Agents stehen unter [Entwicklung](docs/entwicklung.md), ihre Aufträge im Wortlaut unter [Prompts](prompts/README.md).

## Was noch fehlt

- Eine Prüfung durch einen unabhängigen Menschen.
- Erfahrung mit echten Apps: Suchen ausgelöst wurden bisher nur in nachgebauten, gelesen wurde auch aus echten.
- Ein Docker-Image, der Betrieb unter Linux, eine Anmeldung mit zweitem Faktor.
- Ruhezeiten, die Kontrolle, ob ein Download importiert wurde, und ein Schutz vor endlosem Ersetzen.

„Retrievarr“ ist ein Arbeitsname. Das Projekt ist eigenständig und gehört nicht zu Radarr, Sonarr, Huntarr oder Newtarr.

## Alle Dokumente

| Dokument | Inhalt |
|---|---|
| [Anleitung](ANLEITUNG.md) | Starten, verbinden, suchen lassen, absichern |
| [Konzept](KONZEPT.md) | Was Retrievarr tun soll, und was nicht |
| [Sicherheitskonzept](SICHERHEITSKONZEPT.md) | Regeln, Huntarr-Befunde, bekannte Grenzen |
| [Sicherheitsprüfung](docs/sicherheitspruefung.md) | Was angegriffen wurde und was dabei herauskam |
| [Tests](docs/tests.md) | Alle Tests mit Zweck und Ergebnis |
| [Fehlerprobe](docs/fehlerprobe.md) | Der Test der Tests |
| [Prüfrunden](docs/pruefrunden.md) | Alle Befunde der Agents, mit vollständigen Berichten |
| [Entwicklung](docs/entwicklung.md) | Ablauf, Laufzeiten, Modell und Reasoning |
| [Prompts](prompts/README.md) | Die Aufträge aller 88 Agents |
| [CI/CD](docs/ci.md) | Was bei jedem Pull Request geprüft wird |
| [Sicherheitslücke melden](SECURITY.md) | Bitte privat, nicht als Issue |
