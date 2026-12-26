# Automatische Prüfung (CI/CD)

[← Startseite](../README.md)

Bei jedem Pull Request prüft GitHub Actions, ob das Programm funktioniert und ob es sicher bleibt. Nach der Einrichtung auf GitHub lässt er sich erst übernehmen, wenn **alles** bestanden ist.

> [!WARNING]
> Stand 26.12.2026, vor dem Hochladen: Diese Workflows sind geschrieben, aber noch nie gelaufen, denn sie brauchen GitHub. Auch die Tests liefen noch nie unter Linux. Was seitdem lief, zeigt der Reiter „Actions“. Die Sperre beim Merge greift erst nach der [Einrichtung](#einmal-einrichten).

## Der Weg eines Pull Requests

```mermaid
flowchart LR
  PR[Pull Request] --> F & S
  subgraph F [Funktioniert es?]
    direction TB
    T1[Typen und Dokumente]
    T2[Alle Tests<br>Linux und Windows]
    T3[Fehlerprobe<br>in 4 Teilen]
    T4[Langzeitsimulation<br>neue Zufallswerte]
  end
  subgraph S [Ist es sicher?]
    direction TB
    S1[Zugangsdaten<br>in allen Commits]
    S2[Bekannte Lücken<br>in Abhängigkeiten]
    S3[Statische Analyse<br>CodeQL]
    S4[Prüfung<br>der Workflows]
  end
  F & S --> G{Freigabe}
  G -->|alles bestanden| M[Merge möglich]
  G -->|ein Fehler| X[Merge gesperrt]
```

## Was geprüft wird

### Funktion

| Prüfung | Was sie tut |
|---|---|
| Typen und Dokumente | Typprüfung des ganzen Programms. Jeder Verweis innerhalb des Projekts muss ein Ziel haben. Fremde Adressen werden nicht geöffnet. |
| Alle Tests | Die ganze [Testsammlung](tests.md), unter Linux und Windows. Unter Linux zusätzlich: Als Root darf das Programm nicht starten. |
| Fehlerprobe | Baut alle [bekannten Fehler](fehlerprobe.md) ein. Bleibt einer unbemerkt, sind die Tests schlechter geworden. |
| Langzeitsimulation | Je vier Durchgänge über 90 Tage für Radarr und Sonarr, bei jedem Lauf mit anderen Zufallswerten. Die Werte stehen im Ergebnis, damit sich ein Fehler wiederholen lässt. |

### Sicherheit

| Prüfung | Was sie tut |
|---|---|
| Zugangsdaten | Gitleaks durchsucht jeden Commit, auch alte. Zusätzlich verbietet ein eigener Test Keys, Tokens und Passwörter im Quellcode. |
| Abhängigkeiten | `bun audit` vergleicht die Entwicklungspakete mit bekannten Lücken. Zur Laufzeit gibt es keine Abhängigkeiten. |
| Statische Analyse | CodeQL sucht mit erweiterten Sicherheitsregeln im Programm und in den Workflows. |
| Workflows | Actionlint und zizmor prüfen die Prüfung selbst, etwa auf zu viele Rechte oder eingeschleuste Befehle. |

### Freigabe

Der letzte Schritt sammelt alle Ergebnisse. Nur „bestanden“ zählt. Übersprungen oder abgebrochen gilt als Fehler.

## Einmal einrichten

Ein kostenloses GitHub-Konto genügt. Die Schritte 5 bis 9 gehen damit aber erst, wenn das Repository öffentlich ist.

### Hochladen

1. **Absender festlegen.** Name und E-Mail-Adresse stehen für immer in jedem Commit. Wer seine Adresse nicht zeigen will, schaltet in den Einstellungen des Kontos unter „Emails“ zwei Optionen ein: „Keep my email addresses private“ und „Block command line pushes that expose my email“. Dort steht auch die noreply-Adresse, die man stattdessen verwendet.
2. **Leeres, privates Repository anlegen und hochladen.** Ohne README, `.gitignore` und Lizenz, die liegen schon hier. Dann im Ordner des Projekts, mit den Angaben aus Schritt 1:

   ```
   git init -b main
   git config user.name "NAME"
   git config user.email "NOREPLY-ADRESSE"
   git add .
   git commit -m "Version 0.2"
   git log --format="%an %ae %cn %ce"
   git remote add origin ADRESSE-DES-REPOSITORYS
   git push -u origin main
   ```

   `git log` nennt den Absender, der gleich für alle sichtbar wird. Stimmt er nicht, lösche den Ordner `.git` und beginne von vorn. Der Hauptzweig muss `main` heißen, denn nur dafür startet die Prüfung.
3. **Ersten Lauf ansehen,** unter „Actions“. Solange das Repository privat ist, sind die beiden Jobs „Statische Analyse“ und deshalb auch „Freigabe“ immer rot: Bei kostenlosen Konten nimmt GitHub Ergebnisse von CodeQL nur in öffentlichen Repositorys an. Alle anderen Jobs müssen grün sein. Private Läufe verbrauchen das monatliche Freikontingent, auch die tägliche Prüfung.
4. **Öffentlich schalten.** Sieh vorher alles durch, denn danach sieht jeder alle Commits, auch ältere Fassungen, alle Pull Requests und alle Protokolle unter „Actions“, und jeder kann sie kopieren. Ist in der privaten Zeit etwas Privates hineingeraten, lösche das Repository und den Ordner `.git` und beginne wieder bei Schritt 2, statt es nur zu korrigieren. Erst wenn alles stimmt: Settings → General → Danger Zone → Change visibility.

### Absichern

5. **Private Meldungen erlauben,** am besten sofort. Settings → Advanced Security → Private vulnerability reporting einschalten. Darauf verweist [SECURITY.md](../SECURITY.md). Beim Umstellen auf öffentlich löscht GitHub alle Beobachter, auch dich. Wähle deshalb oben im Repository Watch → All Activity, sonst erreicht dich keine Meldung. „CodeQL analysis“ auf derselben Seite **nicht** einrichten: Das übernimmt schon die eigene Prüfung, und beides zusammen sperrt jeden Merge.
6. **Einmal ganz bestehen.** Actions → Prüfung → Run workflow. Jetzt muss auch „Freigabe“ grün werden, vorher kennt GitHub für den Hauptzweig kein Ergebnis von CodeQL.
7. **Merge sperren.** Settings → Rulesets → New ruleset → Import a ruleset, dann [`.github/rulesets/main.json`](../.github/rulesets/main.json) auswählen und unten mit „Create“ bestätigen. Ab dann gilt auf dem Hauptzweig: Änderungen nur über einen Pull Request, nur nach bestandener „Freigabe“, ohne offene Diskussion und ohne neuen Fund von CodeQL ab mittlerer Schwere. Das gilt auch für den Besitzer. Der Pull Request muss außerdem auf dem neuesten Stand von `main` sein. Nach jeder Übernahme brauchen die übrigen deshalb „Update branch“ und einen neuen Durchlauf.
8. **Ausprobieren.** Einen Pull Request mit einem absichtlichen Fehler öffnen, etwa einem Verweis auf eine Datei, die es nicht gibt. Warte, bis „Freigabe“ rot ist: Der Knopf zum Übernehmen muss gesperrt bleiben. Schließe ihn. Danach einen harmlosen öffnen: Sobald „Freigabe“ grün ist, muss er sich übernehmen lassen.
9. **Veröffentlichungen absichern.** Settings → Environments → `veroeffentlichung` anlegen, dich als „Required reviewer“ eintragen und mit „Save protection rules“ speichern.

Schritt 7 geht auch auf der Kommandozeile. `BESITZER/NAME` ist dabei dein Repository:

```
gh api repos/BESITZER/NAME/rulesets --method POST --input .github/rulesets/main.json
```

## Was sonst noch läuft

| Wann | Was |
|---|---|
| Jeden Tag | Dieselbe Prüfung noch einmal, denn Lücken werden auch ohne Codeänderung bekannt. Bei einem Fehler schickt GitHub eine E-Mail. Passiert im Repository 60 Tage lang nichts, schaltet GitHub diese Prüfung ab. Unter „Actions“ lässt sie sich wieder einschalten. |
| Jede Woche | Dependabot schlägt neue Versionen vor, frühestens sieben Tage nach deren Erscheinen. Auch diese Pull Requests müssen bestehen. Das gilt für die Actions und die Entwicklungspakete. Bun, Gitleaks und Actionlint stehen mit Version und Prüfsumme fest in den Workflows und müssen von Hand erneuert werden. |
| Bei einem Tag wie `v0.2.0` | Alles prüfen, Archiv mit Prüfsumme und Herkunftsnachweis bauen, **Entwurf** einer Veröffentlichung anlegen. Freigeben muss ihn ein Mensch. |

## Wie sich die Prüfung selbst schützt

- **Festgelegte Versionen.** Fremde Actions sind auf einen Commit festgelegt. Bun, Gitleaks, Actionlint und zizmor werden zusätzlich mit einer Prüfsumme verglichen, ein nachträglich ausgetauschtes Release fällt dort auf. Nur das Analyseprogramm von CodeQL lädt GitHub ohne diesen Vergleich.
- **Kaum Rechte.** Jeder Job darf nur lesen. Ausnahmen sind CodeQL für seine Funde und das Anlegen einer Veröffentlichung.
- **Keine Geheimnisse.** Die Prüfung braucht keine Zugangsdaten. Ein fremder Pull Request kann also keine stehlen.

## Grenzen

- **Ein Pull Request kann die Prüfung selbst ändern.** Wer Änderungen unter `.github`, in `test`, in `dev` oder an Einstellungsdateien im Hauptordner übernimmt (etwa `package.json`, `bunfig.toml` oder eine neue `.gitleaks.toml`), muss sie besonders genau lesen. Auch der Kommentar `gitleaks:allow` schaltet die Suche für seine Zeile ab. Dagegen hilft kein Automat.
- **Bei Fremden wartet die Prüfung.** Solange von jemandem noch nichts übernommen wurde, startet sie erst, wenn du sie auf der Seite seines Pull Requests freigibst. Lies vorher, was er unter `.github`, in `test` und in `dev` ändert.
- **Wer das Repository verwaltet**, kann die Sperre wieder abschalten.
- **Grün heißt nicht fehlerfrei.** Die Prüfung findet, wonach sie sucht. Eine unabhängige Prüfung durch einen Menschen ersetzt sie nicht.
