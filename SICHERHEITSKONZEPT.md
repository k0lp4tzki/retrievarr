# Retrievarr: Sicherheitskonzept

Stand: 26.12.2026. „Retrievarr“ ist ein Arbeitsname. Dieses Dokument gilt vor jeder Zeile Code: Eine Funktion, die eine Regel verletzt, wird nicht gebaut.

## 1. Was wir schützen

| Schutzgut | Warum |
|---|---|
| API-Keys von Radarr und Sonarr | Sie erlauben vollen Zugriff. Eine Variante nur zum Lesen gibt es nicht. |
| Mediathek | Ausgelöste Suchen können dazu führen, dass Radarr oder Sonarr Dateien ersetzen. |
| Zugang zu Retrievarr | Wer ihn hat, kann Suchen auslösen und den Bestand einsehen. |
| Lieferkette | Ein manipuliertes Image träfe alle Nutzer gleichzeitig. |

**Angreifer, mit denen wir rechnen:** fremde oder befallene Geräte im Heimnetz, das offene Internet bei falscher Portfreigabe, bösartige Webseiten im Browser des Nutzers, präparierte Release-Namen aus Indexern und kompromittierte Abhängigkeiten.

**Wovor wir nicht schützen können:** Wer Root-Rechte auf dem Docker-Host hat, kommt auch an die Keys. Bisher läuft Retrievarr ohne Container. Dort kann das jedes Programm, das unter demselben Benutzer läuft, denn es kann Datenbank und Geheimnis lesen.

## 2. Grundregeln

1. **Ohne Anmeldung geht nichts.** Jede Route ist gesperrt, solange sie nicht ausdrücklich als öffentlich eingetragen ist. Öffentlich sind nur Anmeldeseite, Anmeldung, deren statische Dateien und ein Health-Check ohne Details.
2. **Es gibt keinen Schalter, der die Anmeldung abschaltet.** Auch nicht für das lokale Netz oder hinter einem Proxy.
3. **Keys gehen hinein, aber nie wieder heraus.** Keine Schnittstelle, kein Log, keine Fehlermeldung und kein Export enthält sie. Angezeigt wird nur „hinterlegt“.
4. **Dem Client wird nichts geglaubt.** Zustand und Rechte bestimmt allein der Server.
5. **Weniger Funktionen, weniger Angriffsfläche.** Was nicht zum Kern gehört, kommt nicht hinein.
6. **Die einzige schreibende Aktion ist „Suche auslösen“.** Alles andere ist lesend. Sie wird je App bewusst eingeschaltet.

## 3. Aufbau

```
Browser ──► Weboberfläche ──feste Befehle──► Worker ──erlaubte Aufrufe──► Radarr / Sonarr
            (kann gespeicherte Keys          (öffnet die Keys,
             nicht öffnen)                    kein offener Port)
```

- **Zwei getrennte Prozesse mit eigenen Benutzern.** Die Weboberfläche kann gespeicherte Keys nicht lesen. Eine Lücke dort verrät sie deshalb nicht direkt. Dafür laufen beide in eigenen Containern aus demselben Image. Ohne Container haben sie denselben Benutzer, dann fehlt diese Trennung.
- **Feste Befehlsliste.** Die Oberfläche kann nur Befehle wie „Prüfung starten“ senden, keine freien Aufrufe. Eine Adresse nimmt der Worker nur beim Anlegen oder Ändern einer Verbindung an, in den Grenzen von Abschnitt 5.
- **Erlaubnisliste zu Radarr und Sonarr.** Der Worker darf nur einzeln eingetragene Lesezugriffe (GET) und genau einen Schreibzugriff: `POST /api/v3/command` mit den Befehlen `MoviesSearch`, `EpisodeSearch` und `SeasonSearch`. Jeder nennt genau einen Film, eine Folge oder eine Staffel. Andere Befehle, auch solche, die alles auf einmal suchen, gibt es im Code nicht.
- **Letzte Frage vor dem Senden.** Unmittelbar bevor eine Suche hinausgeht, prüft der Worker noch einmal Notstopp, Schalter, Limits, Wartezeit und ob inzwischen viele Dateien verschwunden sind, und schreibt sie im selben Schritt in die Datenbank. Lässt sie sich nicht aufschreiben, geht sie nicht hinaus.
- **Die Oberfläche kann keine Suche benennen.** Sie kann das Suchen nur ein- und ausschalten. Was gesucht wird, bestimmt der Worker aus Bibliothek und Profil.
- **Kein Zugriff auf Mediendateien und kein Docker-Socket.** Tonspuren liefern Radarr und Sonarr über ihre Schnittstelle.

## 4. Huntarr-Befunde und unsere Antwort

Grundlage ist der öffentliche Bericht zu Huntarr 9.4.2. Er führt 20 Befunde einzeln auf, seine Zusammenfassung nennt 21.

| Nr. | Befund bei Huntarr | Regel bei Retrievarr | Pflichttest |
|---|---|---|---|
| 1 | Einstellungen ohne Anmeldung änderbar | Alles gesperrt, was nicht als öffentlich eingetragen ist | Alle Routen werden automatisch ohne Sitzung aufgerufen und müssen 401 liefern |
| 2, 3 | Plex-Konto ohne Anmeldung verknüpfbar und trennbar | Keine Plex-Anbindung | Route existiert nicht |
| 4 | 2FA fremder Konten einrichtbar | 2FA nur mit Sitzung und erneuter Passworteingabe | Aufruf ohne Sitzung oder Passwort scheitert |
| 5 | Client behauptet „Einrichtungsmodus“ | Einrichtungsstatus liegt nur auf dem Server | Mitgeschickte Statusfelder bleiben wirkungslos |
| 6 | Präparierte ZIP-Datei schreibt beliebige Dateien | Kein Hochladen von Archiven | Kein Endpunkt nimmt Dateien an |
| 7 | Einrichtung ohne Anmeldung neu startbar | Einrichtung nur einmal, mit Einmalcode aus dem Container-Log. Zurücksetzen nur per Befehl im Container | Zweite Einrichtung scheitert |
| 8 | Gefälschter `X-Forwarded-For` umgeht die Anmeldung | Header zählt nur von eingetragenen Proxys und nie für Rechte | Gefälschter Header ändert nichts |
| 9 | Windows-Installer gibt allen Vollzugriff | Nur Container, Konfiguration nur für den eigenen Benutzer lesbar | Rechte werden beim Start geprüft |
| 10 | Zugangsdaten im Quellcode | Keine Geheimnisse im Repository | Secret-Scan blockiert den Merge |
| 11 | Antwort enthält Keys aller Apps | Antworten haben feste Schemas ohne Geheimnisfelder | Test-Keys dürfen in keiner Antwort und keinem Log auftauchen |
| 12 | Pfadangriff löscht Ordner | Keine Eingabe wird zu einem Dateipfad | `../` wird aufgelöst, bevor eine Adresse geprüft wird, und führt zu keiner Datei |
| 13 | Ausnahmen über Teilstrings | Exakte Routen statt Textvergleich | Ähnlich aussehende Pfade liefern 401 oder 404 |
| 14 | Schwacher Passwort-Hash | Argon2id | Hash-Format und Parameter |
| 15 | Schwacher Wiederherstellungsschlüssel | Keine Wiederherstellung über die Oberfläche | Route existiert nicht |
| 16 | Netzwerkaufrufe ohne Zeitlimit | Zeitlimit und Größenlimit für jeden Aufruf | Hängender Testserver blockiert nichts |
| 17 | Unsicheres XML | Nur JSON mit Schemaprüfung | Ungültige Daten werden abgelehnt |
| 18 | Verwundbare Abhängigkeit | Wenige, festgeschriebene Abhängigkeiten, täglicher Scan | Bekannte kritische Lücke stoppt den Build |
| 19 | Ungesicherte Build-Kette | Actions auf Commit-SHA festgelegt, Images signiert, SBOM beigelegt | Prüfung in der CI |
| 20 | Container läuft als Root | Fester Benutzer ohne Root-Rechte | Start als Root wird verweigert |

## 5. Weitere Punkte aus dem Newtarr-Bericht

- **Fremde Texte sind immer Text.** Release-Namen und Fehlermeldungen werden nie als HTML eingefügt. Eine strenge Content-Security-Policy verbietet Inline-Skripte und fremde Quellen.
- **Schutz vor fremden Webseiten:** kein CORS, `SameSite=Strict`, Prüfung der Herkunft und ein Token bei jeder Abfrage und Änderung.
- **Sitzungen:** zwei zufällige Hälften, ein Cookie mit `HttpOnly` (bei HTTPS auch `Secure`) und das Token. Browser schicken Cookies an jeden Port eines Servers, ein Cookie allein genügt deshalb nicht. Gespeichert sind nur Prüfsummen. Ablauf nach 7 Tagen oder 24 Stunden ohne Nutzung, Abmeldung auf allen Geräten.
- **Anmeldung:** höchstens fünf Versuche je Netzwerkadresse und 30 für alle unbekannten Adressen zusammen, jeweils in 15 Minuten. Abgewiesene Versuche zählen nicht mit. Eine Adresse, von der sich in den letzten 30 Tagen jemand angemeldet hat, behält ihre eigenen Versuche. Sonst könnten Fremde den Besitzer aussperren. Dieselben Grenzen gelten für falsche Einrichtungscodes, der richtige wird nie aufgehalten. Gezählt wird im Arbeitsspeicher, ein Neustart auf dem Server beginnt also von vorn. Gleiche Fehlermeldung bei falschem Namen und falschem Passwort, 12 bis 200 Zeichen.
- **Neues Passwort:** nur mit dem bisherigen und höchstens fünf Versuchen je Sitzung in 15 Minuten. Danach enden alle Sitzungen, auch eine gestohlene Kopie der eigenen. Nur das Gerät, das die Änderung geschickt hat, bekommt sofort eine neue. Beides wird in einem Schritt gespeichert. Geht das nicht, bleibt alles, wie es war.
- **Bestätigen mit Passwort:** Suche einschalten, Notstopp aufheben und verschwundene Dateien bestätigen gehen nur mit dem Passwort. Eine gestohlene Sitzung genügt dafür nicht. Es gelten dieselben fünf Versuche wie beim neuen Passwort. Ausschalten und Notstopp gehen immer sofort und ohne Passwort.
- **Zurücksetzen auf dem Server** entfernt Konto und Sitzungen und vergisst die bekannten Adressen, denn vielleicht hatte sich dort jemand anderes angemeldet.
- **Verbindungstest:** nur für angemeldete Nutzer und nur zusammen mit dem Speichern. Keine Weiterleitungen, feste Pfade, bei jedem Fehler dieselbe Antwort und höchstens zehn Fehlversuche in zehn Minuten. Jeder Fehlversuch steht im Protokoll, aber ohne das Eingetippte: Dort könnte versehentlich ein Key stehen. Metadaten-Adressen wie `169.254.169.254` sind gesperrt.
- **Protokoll:** Anmeldungen, Änderungen und ausgelöste Suchen werden ohne Geheimnisse festgehalten, auf der Seite und im Log. Falsche Passwörter, falsche Einrichtungscodes und Rateversuche in einer offenen Sitzung sind eigene Einträge. Ein Zurücksetzen auf dem Server steht auf der Seite und in der Ausgabe des Befehls. Die Seite zeigt von jeder Art die neuesten Einträge, damit eine Flut der einen Art die anderen nicht verdrängt. Aus dem Log kann über die Seite niemand etwas entfernen.
- **Keine Telemetrie** und keine Verbindungen außer zu den eingetragenen Apps.

## 6. Speicherung der Keys

- **Jeder gespeicherte Key ist verschlüsselt** (AES-256-GCM) und an seine Verbindung und Adresse gebunden: Wird die Adresse in der Datenbank ausgetauscht, lässt er sich nicht mehr öffnen.
- **Lesbar gespeichert** sind Name und Adresse der Verbindungen, der Name des Kontos, die Einstellungen und das Protokoll mit Netzwerkadressen. Dazu kommt der Verlauf mit den Titeln von allem, was gesucht wurde. Vom Rest der Bibliothek stehen dort nur Nummern. Passwort, Sitzungen und Einrichtungscode liegen nur als Prüfsumme vor.
- Das Geheimnis zum Entschlüsseln liegt in einer eigenen Datei, voreingestellt im Benutzerordner und damit außerhalb von Daten- und Projektordner. Liegt es im Datenordner, startet das Programm nicht. Im Projektordner liegt es nur, wenn jemand das ausdrücklich einstellt.
- Eine neue Adresse verlangt den Key erneut.
- Steht in Name oder Adresse einer Verbindung versehentlich ein Key, lehnt Retrievarr die Eingabe ab, bevor es die Adresse nachschlägt. Erkannt werden der gerade eingetippte Key, auch in Teilen ab zwölf Zeichen, und was wie ein Key aussieht: im Namen jede Folge aus 0 bis 9 und a bis f ab 20 Zeichen, in der Adresse eine mit den üblichen 32, wenn sie dort für sich allein steht, also als ganzer Servername oder als ganzer Abschnitt des Pfads. Den schon gespeicherten Key erkennt es nur im Ganzen, bei langen genügen die ersten 40 Zeichen. Sonst könnte jemand mit einer gestohlenen Sitzung ihn Stück für Stück erraten.
- **Eingabe nur über die Oberfläche.** Der Key läuft dabei einmal durch den Webprozess und wird dort nicht gespeichert. Ohne HTTPS ist er in diesem Moment im Netzwerk lesbar.
- **Auf dem Weg zur App** ist der Key nur mit HTTPS geschützt. Beginnt ihre Adresse mit `http://` und läuft sie auf einem anderen Gerät, ist er bei jeder Anfrage an die App im Netzwerk lesbar. Das betrifft jedes Programm, das die Schnittstelle so benutzt, und lässt sich nur an der App selbst ändern.
- **Gelöscht heißt gelöscht:** Eine entfernte Verbindung verschwindet mit ihrem Verlauf sofort aus den Dateien des Programms, ein ersetzter Key ebenso. Es bleiben nur der Name der Verbindung im Protokoll und die Uhrzeiten ihrer letzten Suchen, damit die Limits weiter gelten. Frühere Sicherungen und die Ausgabe des Programms, die auch Titel nennt, enthalten alles natürlich weiter.
- **Keine Übergabe als Variable oder Datei.** Dort stünde er dauerhaft im Klartext. Der ursprünglich vorgesehene Weg über Docker-Secrets entfällt deshalb. Er kann zurückkommen, wenn der Key daraus nur einmal eingelesen und dann verschlüsselt gespeichert wird.
- **Grenze:** Das schützt eine kopierte Datenbank oder ein Backup des Datenordners. Es schützt nicht, wenn jemand Datenbank und Geheimnis zusammen erbeutet.

## 7. Schutz der Mediathek und der Indexer

- Retrievarr hat **keine Funktion zum Löschen, Ersetzen, Herunterladen oder Ändern von Profilen**. Auswahl und Import bleiben bei Radarr und Sonarr.
- Voreingestellt ist der Probelauf. Hinter einer neuen Adresse kann eine andere App stehen, deshalb beginnt auch sie wieder im Probelauf.
- Ist in Radarr oder Sonarr kein Papierkorb eingerichtet, lässt sich die Suche nur einschalten, wenn man das eigens bestätigt.
- **Obergrenzen** pro Stunde und für 24 Stunden gelten auch nach einem Neustart, bei verstellter Uhr und für eine Verbindung, die gelöscht und neu angelegt wurde. Höchstwerte im Code verhindern, dass Indexer durch falsche Einstellungen überlastet werden. Dieselbe App lässt sich nicht unter zwei Adressen verbinden.
- **Der Notstopp** greift vor jeder einzelnen Suche, auch wenn sie schon vorbereitet ist, und bleibt nach einem Neustart bestehen. Er wirkt auch, wenn die Festplatte voll ist. Dann sagt die Seite, dass er sich nicht speichern ließ. Neu anmelden kann sich in diesem Fall aber niemand mehr. Wer dann nicht schon angemeldet ist, beendet das Programm. Das hält die Suchen genauso an. Als angekommen gilt er nur, wenn Retrievarr selbst das bestätigt, nicht irgendeine Antwort eines Proxys davor.
- **Verschwinden mehr als 20 Dateien** innerhalb von 24 Stunden, sucht Retrievarr in dieser App nichts mehr, bis sie die Dateien wieder findet oder jemand mit dem Passwort bestätigt, dass sie weg sind. Bestätigt sind nur so viele, wie die Seite gezeigt hat. Fehlt eine Datei erst beim letzten Blick kurz vor einer Suche, prüft es zuerst die ganze Bibliothek. Sonst würde es nach einem ausgefallenen Laufwerk nach und nach alles neu laden lassen.
- **Im Zweifel nicht suchen:** Antwortet eine App nicht richtig, sind die Einstellungen unlesbar oder ist unklar, ob eine Suche ankam, wird nichts wiederholt. Ihre Titel warten dann so, als wären sie gesucht worden.

## 8. Container

Kein Root, schreibgeschütztes Dateisystem, `cap_drop: ALL`, `no-new-privileges`, nur ein kleines Datenverzeichnis beschreibbar. Der Port ist in der Beispielkonfiguration nur lokal gebunden. Für Zugriff von außen ist ein VPN oder ein Reverse-Proxy mit HTTPS vorgesehen.

## 9. Umgang mit Sicherheitsmeldungen

- Private Meldung über GitHub ab dem ersten öffentlichen Tag, mit `SECURITY.md`.
- Zielwerte: Antwort innerhalb von 3 Tagen, kritische Lücke innerhalb von 7 Tagen behoben oder Funktion abgeschaltet.
- Berechtigte Meldungen werden nie gelöscht, sondern nach der Behebung veröffentlicht.
- KI-geschriebener Code wird wie fremder Code behandelt: Kein Merge ohne Prüfung und bestandene Sicherheitstests.

## 10. Freigabe

| Version | Bedingung |
|---|---|
| 0.1 | Nur lesend. Alle Pflichttests aus Abschnitt 4 bestanden, soweit die Funktion existiert |
| 0.2 | Zusätzlich Tests für Erlaubnisliste, Limits, Notstopp und Probelauf |
| Öffentliche Beta | Secret-Scan, Abhängigkeits-Scan und statische Analyse ohne offene kritische Befunde |
| 1.0 | Prüfung durch eine unabhängige Person, nicht nur durch den Autor oder eine KI |

Absolute Sicherheit kann niemand versprechen. Diese Regeln sorgen dafür, dass die bekannten Fehler automatisch auffallen und ein neuer Fehler möglichst wenig Schaden anrichtet.

## 11. Stand von Version 0.2

| Nr. | Test in `test/` | Was er zeigt |
|---|---|---|
| 1 | `routes` | Jede Adresse außer den wenigen öffentlichen antwortet ohne Anmeldung mit 401, auch bevor es ein Konto gibt |
| 2, 3, 4, 15 | `routes` | Plex, zweiter Faktor und Wiederherstellung gibt es nicht, auch nicht mit Anmeldung |
| 5, 7 | `login`, `sessions`, `races`, `lockout` | Einrichtung nur einmal und nur mit Code, Zurücksetzen nur auf dem Server, kein Aussperren des Besitzers |
| 6 | `routes`, `websites` | Nichts nimmt Dateien an |
| 8 | `routes`, `guessing` | Gefälschte Header öffnen nichts und umgehen keine Sperre |
| 9, 20 | `start` | Datenordner, Datenbanken und Geheimnis werden für andere geschlossen, sonst startet nichts. Gehört das Geheimnis einem anderen Benutzer, wie bei Docker-Secrets, bleiben seine Rechte unverändert und ungeprüft. Root wird abgelehnt. Bisher nur mit nachgestellten Rechten geprüft, nicht unter Linux |
| 10 | `source` | Kein Geheimnis im Quellcode. Zusätzlich durchsucht die CI auf GitHub jeden Commit. Den Merge sperrt sie erst nach der Einrichtung |
| 11 | `secrets`, `start` | Kein Key in Antworten, Log und Dateien, auch nicht verschleiert |
| 12, 13 | `routes`, `arr` | Ähnliche Pfade und `../` führen zu nichts |
| 14 | `login` | Argon2id mit 64 MiB und drei Durchgängen |
| 16, 17 | `arr`, `robust` | Hängende, endlose und falsche Antworten werden abgebrochen. Riesige oder absichtlich ungünstige Listen machen keine Seite unbrauchbar und belegen nur begrenzt Speicher |
| 18 | `source` | Keine Laufzeit-Abhängigkeiten, feste Versionen. Bekannte Lücken sucht `bun run check` von Hand. Die CI ist dafür vorbereitet, bei jedem Pull Request und täglich, und greift, sobald das Repository auf GitHub liegt |
| 19 | `.github/workflows` | Vorbereitet, aber noch nie gelaufen: Actions sind auf Commits festgelegt, die Workflows werden selbst geprüft, und Archive bekommen einen Herkunftsnachweis. Signierte Images und SBOM kommen mit dem Docker-Image |

**Zusätzlich für 0.2:**

| Regel | Test in `test/` | Was er zeigt |
|---|---|---|
| Erlaubnisliste | `searcher`, `source` | Hinaus gehen nur die drei Suchbefehle, mit genau einer gültigen Nummer und nur an die passende App |
| Probelauf | `searcher`, `switches`, `controls` | Ohne Einschalten wird nie etwas gesendet, und einschalten lässt es sich nur mit Passwort |
| Limits | `plan`, `searcher`, `trouble`, `half-year` | Sie halten über Neustarts, gelöschte Verbindungen, verstellte Uhren und zwei gleichzeitig laufende Programme hinweg, auch in simulierten Wochen und Monaten mit zufälligen Störungen |
| Notstopp | `searcher`, `switches`, `controls`, `states`, `unwritable` | Er hält auch eine Suche auf, die gerade hinausgehen soll, wirkt auch bei voller Festplatte und übersteht einen Neustart, sobald er gespeichert ist. Kommt er nicht an, bleibt die Meldung darüber stehen, auch über eine abgelaufene Anmeldung hinweg |
| Rücksicht | `condition`, `searcher` | Bei voller Warteschlange, zu wenig Platz, fehlenden Indexern oder verschwundenen Dateien geht nichts hinaus |

Die Tests selbst werden mit `dev/prove-tests.ts` geprüft: Es baut typische Fehler ein und meldet jeden, den kein Test bemerkt.

**Bekannte Grenzen:**

- Unter Windows gibt es die geprüften Dateirechte nicht, dort schützt das Benutzerprofil. Der Betrieb unter Linux wurde bisher nicht ausprobiert.
- Wer falsche Passwörter schickt, kann neue Anmeldungen sperren, solange er weitermacht. Das trifft nur seine eigene Netzwerkadresse und Adressen, von denen sich in den letzten 30 Tagen niemand angemeldet hat. Hinter einem Proxy, der nicht eingetragen ist, haben alle dieselbe Adresse. Bestehende Sitzungen und der Einrichtungscode sind davon nie betroffen.
- Wer eine Sitzung gestohlen hat, kann die Suche nicht einschalten. Läuft sie schon, kann er aber alle Einstellungen ändern: Limits bis zu den festen Höchstwerten anheben, die Prüfung auf freien Platz abschalten, mehr ausstehende Downloads zulassen und abgeschaltete Gründe einschalten. Außerdem kann er Wartezeiten verkürzen und Verbindungen löschen. Alles davon steht im Protokoll, bei den Einstellungen allerdings nur, dass sie geändert wurden, nicht welche. Dagegen hilft „Überall abmelden“.
- Wartezeiten und Limits richten sich nach der Uhr des Servers. Die Limits halten auch, wenn sie jemand verstellt. Wird sie im laufenden Betrieb um Tage vorgestellt, kann aber noch einmal gesucht werden, was gerade erst an der Reihe war.
- Eine Sitzung gilt als benutzt, solange die Übersicht sichtbar offen steht, denn sie fragt regelmäßig nach. Dann endet sie erst nach 7 Tagen.
- Ist die Festplatte voll, lassen sich auch Anmeldungen und Einträge ins Protokoll nicht speichern. Die Einträge stehen dann nur im Log, also in der Ausgabe des Programms. Andere Änderungen, auch Abmelden und ein neues Passwort, lehnt die Seite ab und nennt den Grund.
- Räumt jemand den Ordner für temporäre Dateien auf, verlieren die beiden Prozesse ihre Verbindung. Sie stellen sie innerhalb einer Minute selbst wieder her. So lange kommt auch der Notstopp nicht an, und die Seite sagt das. Hat in der Zwischenzeit ein anderer Benutzer des Servers dort einen Ordner mit demselben Namen angelegt, benutzen sie ihn nicht. Dann hilft nur ein Neustart.
- Eine Suche, die eine App übernommen hat, lässt sich nicht zurückholen. Der Notstopp verhindert nur neue.
- Retrievarr verlässt sich auf das, was die Apps melden. Lädt eine ganz neue Folge gerade, während die App ihren Download-Client nicht erreicht, kann eine Staffelsuche sie ein zweites Mal laden.
- Bei gespeicherten Verbindungen nennt die Seite den genauen Fehlergrund. Wer eine Sitzung gestohlen hat und einen eigenen Domainnamen besitzt, kann daran erkennen, ob an einer Adresse im Heimnetz etwas antwortet.
- Ein Name wird einmal zum Prüfen und einmal zum Verbinden aufgelöst. Wer den Namensdienst beherrscht, kann den Worker so zu einer gesperrten Adresse schicken. Den Inhalt der Antwort erfährt niemand, nur die grobe Art des Fehlers. Bei einer gespeicherten Verbindung geht dabei ihr Key dorthin.
- Beginnt die Adresse einer App mit `http://`, bekommt ihren Key auch, wer sich im Netzwerk für sie ausgibt. Dafür genügt es, den Namensdienst zu beherrschen oder die IP-Adresse zu übernehmen, während die App ausgeschaltet ist. HTTPS verhindert das, weil Retrievarr das Zertifikat prüft. Ein eigenes zählt nur, wenn beim Start seine Datei oder das Stammzertifikat seiner Zertifizierungsstelle genannt wird.
- Eine übernommene App kann den Worker mit erfundenen Einträgen dazu bringen, dauerhaft etwa ein halbes Gigabyte Speicher zu belegen und während einer Prüfung kurz gut ein Gigabyte. Gemessen ist das mit 200.000 Einträgen, mehr nimmt Retrievarr je App nicht an.

## Quellen

- Huntarr 9.4.2, Sicherheitsbericht: https://github.com/rfsbraz/huntarr-security-review
- Newtarr, eigener Prüfbericht: https://github.com/elfhosted/newtarr/blob/main/SECURITY-AUDIT.md
