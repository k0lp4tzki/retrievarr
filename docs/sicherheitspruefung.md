# Sicherheitsprüfung

[← Startseite](../README.md)

Auslöser für dieses Projekt waren die Sicherheitslücken in Huntarr. Deshalb stand das [Sicherheitskonzept](../SICHERHEITSKONZEPT.md) vor der ersten Zeile Code. Diese Seite zeigt, wie es geprüft wurde und was dabei herauskam.

## Ergebnis

| Frage | Antwort |
|---|---|
| Sind schwere Lücken offen? | Bekannt ist keine. Die Prüfrunden fanden 2 Fehler mit hoher und 55 mit mittlerer Schwere. Alle sind behoben oder, wo das nicht geht, als [Grenze](../SICHERHEITSKONZEPT.md#11-stand-von-version-02) beschrieben. |
| Kommt jemand ohne Anmeldung hinein? | Weder die Tests noch die Agents fanden einen Weg. |
| Lässt sich ein API-Key auslesen? | Heute ist kein Weg über Seite, Schnittstelle, Log oder Fehlermeldung bekannt. Eine Korrektur nach Runde 3 machte ihn vorübergehend erratbar: mit einer gestohlenen Anmeldung und praktisch nur, wenn man schon einige Zeichen des Keys kannte. Runde 4 fand das, es ist [behoben](pruefrunden.md#runde-4). Wer Datenbank **und** Geheimnis hat, kann ihn lesen. Ohne HTTPS ist er außerdem im Netzwerk lesbar: beim Eintippen auf der Seite und bei jeder Anfrage an eine App auf einem anderen Gerät, siehe [Speicherung der Keys](../SICHERHEITSKONZEPT.md#6-speicherung-der-keys). |
| Liegt ein API-Key im Klartext? | Nein. Gespeichert wird er nur verschlüsselt (AES-256-GCM), und ein Test sucht ihn in jeder Datei und Ausgabe des laufenden Programms. |
| Bekannte Lücken in Abhängigkeiten? | Keine, laut `bun audit` (26 Pakete, alle nur für die Entwicklung). |
| Hat ein Mensch das geprüft? | **Nein.** Das steht vor Version 1.0 noch aus. |

## Fünf Ebenen der Prüfung

1. **Regeln im Quellcode.** Tests durchsuchen das Programm selbst: keine Laufzeit-Abhängigkeiten, kein fremder Server, nur drei Suchbefehle, kein Code zum Entschlüsseln im Webprozess.
2. **Angriffe als Tests.** Viele der [453 Tests](tests.md) spielen einen Angreifer. Auf GitHub sollen sie bei jeder Änderung laufen.
3. **Der Test der Tests.** Die [Fehlerprobe](fehlerprobe.md) baut 397 Fehler ein, darunter viele Sicherheitslücken, und erwartet, dass jeder auffällt.
4. **Prüfung durch weitere Agents.** In [13 Runden](pruefrunden.md) suchten Agents, die das Programm nicht geschrieben hatten, nach Fehlern und griffen es im laufenden Betrieb an. Ab Runde 2 versuchten andere, fast jeden Befund zu widerlegen.
5. **CI/CD.** [Vorbereitet](ci.md) sind Suche nach Zugangsdaten, statische Analyse mit CodeQL und Prüfung der Workflows selbst. Gelaufen sind sie noch nicht.

## Die Huntarr-Befunde

Der [öffentliche Bericht zu Huntarr 9.4.2](https://github.com/rfsbraz/huntarr-security-review) führt 20 Befunde einzeln auf. Jeder wurde hier zu einer Regel, und was sich heute schon testen lässt, hat einen Test.

✅ erledigt und getestet · ⚠️ teilweise · ⏳ kommt mit dem Docker-Image

| Nr. | Befund bei Huntarr |  | Bei Retrievarr |
|---|---|---|---|
| 1 | Einstellungen ohne Anmeldung änderbar | ✅ | `routes` ruft jede Adresse ohne Sitzung auf |
| 2, 3 | Plex-Konto ohne Anmeldung verknüpfbar und trennbar | ✅ | Gibt es nicht, `routes` |
| 4 | Zweiter Faktor fremder Konten einrichtbar | ✅ | Gibt es noch nicht, `routes` |
| 5 | Client behauptet „Einrichtungsmodus“ | ✅ | `login` |
| 6 | Präparierte ZIP-Datei schreibt beliebige Dateien | ✅ | Nichts nimmt Dateien an, `websites` |
| 7 | Einrichtung ohne Anmeldung neu startbar | ✅ | `login`, `races`, `sessions` |
| 8 | Gefälschter `X-Forwarded-For` umgeht die Anmeldung | ✅ | `guessing`, `routes` |
| 9 | Installer gibt allen Vollzugriff | ⚠️ | `start`, unter Linux nur mit nachgestellten Rechten geprüft |
| 10 | Zugangsdaten im Quellcode | ✅ | `source`, dazu Gitleaks in der CI |
| 11 | Antwort enthält Keys aller Apps | ✅ | `secrets`, `start` |
| 12 | Pfadangriff löscht Ordner | ✅ | `routes` |
| 13 | Ausnahmen über Teilstrings | ✅ | `routes` |
| 14 | Schwacher Passwort-Hash | ✅ | Argon2id, `login` |
| 15 | Schwacher Wiederherstellungsschlüssel | ✅ | Gibt es nicht, `routes` |
| 16 | Netzwerkaufrufe ohne Zeitlimit | ✅ | `arr` |
| 17 | Unsicheres XML | ✅ | Nur JSON mit fester Form, `arr`, `robust` |
| 18 | Verwundbare Abhängigkeit | ⚠️ | Keine zur Laufzeit. Der tägliche Scan ist vorbereitet, läuft aber erst auf GitHub |
| 19 | Ungesicherte Build-Kette | ⏳ | CI vorbereitet, signierte Images kommen mit Docker |
| 20 | Container läuft als Root | ⏳ | Der Start als Root wird abgelehnt, den Container gibt es noch nicht |

## Die schwersten Fehler, die wir selbst gemacht haben

Beide betrafen den Schutz der Mediathek, nicht die Anmeldung oder die Keys. Alle weiteren stehen unter [Prüfrunden](pruefrunden.md#was-gefunden-wurde).

| Runde | Fehler | Heute |
|---|---|---|
| 6 | Bei voller Festplatte scheiterte der Notstopp. | Er wirkt sofort im Arbeitsspeicher und wird gespeichert, sobald das wieder geht. |
| 7 | Verschwundene Dateien wurden bis zu sechs Stunden lang gesucht, bevor es auffiel. | Fehlt eine Datei beim letzten Blick vor einer Suche, wird zuerst die ganze Bibliothek geprüft. |

## Was die Agents versucht haben

Drei Punkte gelangen zuerst teilweise. Zwei davon sind behoben, der dritte ist begrenzt. Sie sind gekennzeichnet, alles andere gelang nie:

- Einen gespeicherten Key auf einen fremden Server umleiten, über die Seite und direkt in der Datenbank.
- Den Key in Antworten, Fehlermeldungen, Log und Dateien finden, auch in anderer Schreibweise. *In Runde 4 gelang das teilweise über eine Fehlermeldung, siehe oben.*
- Die Einrichtung wiederholen, auch mit vielen Anfragen im selben Moment.
- Mit gefälschten Headern, ähnlichen Pfaden, falschen Methoden und kaputten Anfragen an der Anmeldung vorbeikommen.
- Eine fremde Webseite für einen angemeldeten Nutzer handeln lassen.
- Über präparierte Filmtitel Code auf der Seite ausführen.
- Gesperrte Adressen verschleiern: dezimal, hexadezimal, oktal oder in IPv6 verpackt. *In Runde 1 war eine IPv6-Form noch offen.*
- Den Speicher mit endlosen Antworten, Uploads oder Verbindungen füllen. *In den Runden 1, 3 und 4 gelang das mit riesigen Antworten. Heute ist der Verbrauch je App begrenzt: dauerhaft auf etwa ein halbes, kurz auf gut ein Gigabyte.*
- Den Notstopp im Moment des Sendens überholen.

Die Einzelheiten stehen am Ende jedes [Berichts](pruefrunden.md#die-runden).

## Was nicht geprüft wurde

- **Betrieb unter Linux und in Containern.** Dateirechte, Benutzertrennung und Signale sind dort nur mit nachgestellten Werten getestet.
- **Ein echter Angriff von außen**, etwa durch einen Menschen mit Erfahrung in Penetrationstests.
- **Eine echte Suche.** In echten Apps wurde nur gelesen.
- **Die Anmeldung seit Runde 3.** Ein Sicherheitsfilter des KI-Anbieters beendete in Runde 4 den Agent, der sie angreifen sollte. Das ist [offen dokumentiert](pruefberichte/runde-04.md#abgebrochen). Auch die Runden 5 bis 13 ließen sie bis auf Teile der Sitzungen aus. Die Korrekturen aus Runde 3 sind dort nur durch eigene Tests abgedeckt.

Welche Schwächen bekannt sind und bleiben, steht im [Sicherheitskonzept](../SICHERHEITSKONZEPT.md#11-stand-von-version-02) unter „Bekannte Grenzen“.
