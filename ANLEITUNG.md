# Anleitung

[← Startseite](README.md)

Radarr und Sonarr suchen einen Titel einmal gründlich und achten danach nur noch auf Neues. Ältere Lücken bleiben deshalb liegen. Retrievarr findet sie und lässt die Apps noch einmal suchen: nach allem, was fehlt, und nach Ersatz für Dateien, die noch nicht deinem Profil entsprechen.

Was dabei geladen wird, entscheiden Radarr und Sonarr nach deinem Profil. Retrievarr bestimmt nur, wonach, wann und wie oft sie suchen. **Von selbst sucht es nichts.** Am Anfang steht der Probelauf: Er zeigt, was gesucht würde, in welcher Reihenfolge und warum. Einschalten musst du die Suche für jede App einzeln.

## Starten

Du brauchst nur [Bun](https://bun.sh) ab Version 1.4. Andere Pakete benötigt das Programm nicht. Verbinden lassen sich Radarr ab 5.10.4 und Sonarr ab 4.0.10. Ältere Versionen lassen in ihren Antworten Angaben weg, ohne das zu melden.

Zum Ausprobieren gibt es eine Demo mit erfundenen Filmen und Serien, ohne echtes Radarr oder Sonarr. Das nachgebaute Radarr sucht dort schon seit ein paar Tagen, Sonarr steht noch im Probelauf. Am Ende wird alles gelöscht, auch das Konto:

```
bun run demo
```

Mit deinen eigenen Apps:

```
bun run start
```

1. Beim ersten Start erscheinen die Adresse der Seite und ein Einrichtungscode. Der Code gilt, bis das Konto angelegt ist, längstens bis zum nächsten Start.
2. Lege auf der Seite mit dem Code dein Konto an. Das Passwort braucht 12 bis 200 Zeichen.
3. Verbinde Radarr und Sonarr. Den API-Key findest du dort unter Einstellungen, Allgemein, Sicherheit.
4. Sieh dir unter „Als Nächstes“ an, was gesucht würde.

Geprüft wird bei jedem Start, danach alle sechs Stunden und wenn du auf „Jetzt prüfen“ klickst.

Das Programm läuft, solange das Fenster offen ist. Was darin erscheint, ist das Log, eine Logdatei gibt es nicht. Beenden kannst du es mit Strg+C. Markierst du dort unter Windows Text, etwa den Einrichtungscode, bleibt die Ausgabe stehen, bis du Esc oder die Eingabetaste drückst. Retrievarr selbst läuft dabei weiter, und das Log wird danach nachgetragen. Für den Dauerbetrieb unter Linux richtest du einen Dienst ein, etwa mit systemd. Auch mit `nohup` endet es zusammen mit dem Terminal.

Die Demo und das richtige Programm benutzen denselben Port. Läuft eines davon, startet das andere nicht. Beides zugleich geht mit einem anderen `RETRIEVARR_PORT` und in zwei verschiedenen Browsern, denn in einem meldet dich das eine beim anderen ab.

## Suchen lassen

Passt der Plan, klickst du in der Übersicht bei einer App auf „Suche einschalten“ und bestätigst das mit deinem Passwort. Vorher sind zwei Dinge wichtig:

- **Schalte Newtarr, Huntarr und Ähnliches ab.** Sonst wird alles doppelt gesucht.
- **Richte in Radarr und Sonarr einen Papierkorb ein.** Ohne ihn ist jede Datei, die eine App durch eine bessere ersetzt, sofort und endgültig weg. Hast du ihn gerade erst eingerichtet, klicke in der Übersicht zuerst auf „Jetzt prüfen“, damit Retrievarr davon erfährt. Willst du trotzdem ohne ihn suchen, musst du das eigens bestätigen.

Danach geht es von allein weiter, eine Suche nach der anderen:

- **Limits:** Voreingestellt sind für jede App höchstens 5 Suchen pro Stunde, also alle 12 Minuten eine, und 50 in 24 Stunden. Sind die 50 verbraucht, geht es weiter, sobald die erste davon 24 Stunden her ist. Mehr als 20 und 200 lassen sich nicht einstellen. Weder ein Neustart noch eine neu angelegte Verbindung setzt die Zählung zurück.
- **Wartezeiten:** Was gesucht wurde und noch offen ist, kommt erst nach 7 Tagen wieder an die Reihe, beim nächsten Mal nach 14, dann nach 30 und schließlich alle 90 Tage. Suchen, die nicht von Retrievarr stammen, zählen mit.
- **Pausen:** Stehen in einer App schon 20 Downloads aus, bleiben auf ihrem Laufwerk weniger als 50 GB frei, ist laut App kein Indexer oder kein Download-Client bereit, oder sucht dort gerade jemand anderes, dann wartet Retrievarr. Die Übersicht nennt den Grund.
- **Verschwundene Dateien:** Fehlen in einer App plötzlich mehr als 20 Dateien, ist vielleicht nur ein Laufwerk nicht angeschlossen. Dann sucht Retrievarr dort nichts, bis die App sie wieder findet oder du sagst, dass sie wirklich weg sind.
- **Notstopp:** Sobald eine Suche eingeschaltet ist, steht er auf jeder Seite. Er gilt für alle Apps und bleibt auch nach einem Neustart bestehen. Aufheben lässt er sich nur mit deinem Passwort. Eine Suche, die eine App schon übernommen hat, kann Retrievarr nicht zurückholen, und auch ihre Downloads laufen weiter. Kommt der Notstopp nicht an, sagt die Seite das. Dann beende das Programm, auch damit hört das Suchen auf.

Was gesucht wurde und ob dabei sofort ein Download startete, steht unter „Verlauf“.

## Wo der API-Key liegt

Du gibst den Key nur auf der Seite ein. **Gespeichert wird er ausschließlich verschlüsselt** (AES-256-GCM), in der Datenbank `data/worker/worker.db`. Einen Weg über Variablen oder Dateien gibt es absichtlich nicht, denn dort stünde er im Klartext.

- Zum Entschlüsseln dient ein zufälliges Geheimnis. Es liegt in deinem Benutzerordner unter `.retrievarr/master.key`, also weder im Datenordner noch im Projektordner. Eine Kopie davon genügt deshalb nicht, um die Keys zu lesen.
- **Sichere den Datenordner und das Geheimnis nie gemeinsam an einem Ort.** Wer beides hat, kann die Keys lesen. Das lässt sich nicht vermeiden, weil das Programm auch ohne dich starten soll. Achtung bei einer Sicherung des ganzen Benutzerordners: Liegt das Projekt darin, enthält sie beides. Nimm dann `.retrievarr` aus.
- Geht das Geheimnis verloren, trägst du die Keys einfach neu ein.
- Log, Protokoll, Fehlermeldungen und die Seite selbst enthalten den Key nie. Ein Test startet das ganze Programm und sucht ihn in jeder Datei und Ausgabe, auch in verschleierter Form.
- Eine neue Adresse verlangt den Key erneut. So kann niemand über die Seite einen gespeicherten Key an einen fremden Server umleiten.
- **Unterwegs** schützt ihn nur HTTPS. Beginnt die Adresse einer App mit `http://` und läuft die App auf einem anderen Gerät, ist der Key bei jeder Anfrage an die App im Netzwerk lesbar, bei eingeschalteter Suche also mehrmals pro Stunde. Das kann Retrievarr nicht verhindern. Abhilfe schafft HTTPS an der App selbst, mit einem Zertifikat einer öffentlichen Zertifizierungsstelle wie Let’s Encrypt, das zur eingetragenen Adresse passt. Andere lehnt Retrievarr ab, auch wenn dein Browser ihnen vertraut. Sie zählen nur, wenn du ihre Datei in `NODE_EXTRA_CA_CERTS` nennst. Stammen sie von einer eigenen Zertifizierungsstelle, nenne dort deren Stammzertifikat.

## Einstellungen

Alles Alltägliche stellst du auf der Seite ein. Beim Start zählen diese Umgebungsvariablen. Ein unbekannter Name, der mit `RETRIEVARR_` beginnt, stoppt den Start, damit kein Tippfehler unbemerkt bleibt. Ordner und Dateien gibst du mit vollständigem Pfad an. Kürzel wie `~` ersetzt das Programm nicht, auch dann stoppt der Start.

| Variable | Bedeutung | Ohne Angabe |
|---|---|---|
| `RETRIEVARR_HOST` | IP-Adresse, an der die Seite erreichbar ist | `127.0.0.1`, also nur dieser Computer |
| `RETRIEVARR_PORT` | Port der Seite | `7387` |
| `RETRIEVARR_PUBLIC_URL` | Adresse hinter einem Reverse-Proxy, etwa `https://retrievarr.example.org` | keine |
| `RETRIEVARR_TRUSTED_PROXIES` | IP-Adressen dieser Proxys, mit Komma getrennt | keine |
| `RETRIEVARR_DATA` | Datenordner | `data` im Projektordner |
| `RETRIEVARR_SECRET_FILE` | Datei mit dem Geheimnis zum Entschlüsseln, außerhalb des Datenordners | `.retrievarr/master.key` im Benutzerordner |
| `RETRIEVARR_SOCKET` | Verbindung zwischen den beiden Prozessen | setzt `bun run start` selbst |
| `NODE_EXTRA_CA_CERTS` | PEM-Datei mit einem selbst ausgestellten Zertifikat von Radarr oder Sonarr oder mit dem Stammzertifikat der eigenen Zertifizierungsstelle | keine |

## Zugriff von anderen Geräten

Voreingestellt erreicht nur dieser Computer die Seite. Für andere Geräte gibt es zwei Wege:

- **Mit HTTPS (empfohlen):** Ein Reverse-Proxy auf demselben Computer nimmt die Verbindung an. Setze `RETRIEVARR_PUBLIC_URL` auf die Adresse, die du im Browser öffnest, und `RETRIEVARR_TRUSTED_PROXIES` auf `127.0.0.1`. Der Proxy muss den Header `Host` unverändert weitergeben und `X-Forwarded-For` selbst setzen. Bei nginx geht das so:

  ```
  proxy_set_header Host $http_host;
  proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
  ```

  Läuft der Proxy auf einem anderen Gerät, ist der Weg zwischen ihm und Retrievarr nicht verschlüsselt, obwohl der Browser HTTPS anzeigt.
- **Ohne HTTPS:** Setze `RETRIEVARR_HOST` auf die IP-Adresse des Servers und öffne die Seite mit dieser Adresse. Unter einem Namen wie `http://nas:7387` antwortet Retrievarr nur, wenn genau das in `RETRIEVARR_PUBLIC_URL` steht. Im eigenen Netzwerk ist dann alles mitlesbar: Passwort und API-Key beim Eingeben und deine Anmeldung bei jedem Klick. Wer nur einen Klick mitliest, kann die Seite bis zu sieben Tage lang bedienen wie du, es sei denn, du meldest dich vorher ab. Wer das Passwort mitliest, kann sich jederzeit selbst anmelden. Dagegen helfen erst HTTPS und danach ein neues Passwort. Gespeicherte Keys bekommt auf diese Weise niemand zu sehen.

Gib den Port nie direkt ins Internet frei. Einen Schalter, der die Anmeldung abschaltet, gibt es nicht.

## Passwort vergessen

```
bun run reset-login
```

Das entfernt Konto und Anmeldungen und nennt einen neuen Einrichtungscode. Verbindungen und Einstellungen bleiben. Über die Seite geht das absichtlich nicht. Läuft Retrievarr mit `RETRIEVARR_DATA`, setze die Variable auch hier. Der Befehl nennt den Ordner, in dem er zurückgesetzt hat, und bricht ab, wenn dort nie ein Konto angelegt wurde.

## Grenzen von Version 0.2

- **Suchen ausgelöst hat diese Version bisher nur in nachgebauten Apps, nie in einem echten Radarr oder Sonarr.** Fang deshalb mit einer App und kleinen Limits an, und sieh dir die ersten Ergebnisse an.
- Ob ein Download auch importiert wurde, prüft Retrievarr noch nicht. Auch Ruhezeiten fehlen noch, ebenso ein Schutz davor, dass eine App denselben Titel immer wieder ersetzt.
- Beide Prozesse laufen beim Start mit `bun run start` unter deinem Benutzer. **Jedes Programm, das unter deinem Benutzer läuft, kann deshalb Datenbank und Geheimnis lesen und damit die Keys.** Erst mit getrennten Containern kommt nur noch heran, wer Root-Rechte auf dem Server hat. Dann kann auch der Prozess mit der Seite die gespeicherten Keys nicht lesen, selbst wenn ihn jemand übernimmt.
- Unter Windows prüft das Programm keine Dateirechte. Lege den Ordner in dein Benutzerprofil.
- Unter Linux wurde Retrievarr noch nicht ausprobiert.
- Ein Docker-Image und eine Anmeldung mit zweitem Faktor gibt es noch nicht.
- Eine unabhängige Prüfung durch einen Menschen steht aus. Bis dahin gehört Retrievarr nicht ins Internet.

## Entwicklung

```
bun install
bun run check
bun dev/prove-tests.ts
```

`check` prüft Typen, die Links in den Dokumenten, alle Tests und bekannte Lücken in den zwei Entwicklungspaketen. Die Tests starten das ganze Programm und bedienen auch die Seite, allerdings in einem winzigen nachgebauten Browser. Ob sie gut aussieht, muss jemand ansehen. `prove-tests` prüft die Tests selbst: Es baut in eigenen Kopien typische Fehler ein, mehrere gleichzeitig, und meldet jeden, den die Tests nicht bemerken.

| Ordner | Inhalt |
|---|---|
| `src/web` | Seite, Konto und Sitzungen. Kann gespeicherte Keys nicht öffnen, ein eingegebener Key läuft einmal durch |
| `src/worker` | Verbindungen, Verschlüsselung, Zugriff auf Radarr und Sonarr, Plan und Suchen. Kein Netzwerkport |
| `src/shared` | Befehlsliste zwischen beiden und gemeinsame Prüfungen |
| `test`, `dev` | Tests, Demo mit erfundenen Daten, Prüfung der Tests |

Was Retrievarr tun soll, steht in [KONZEPT.md](KONZEPT.md), die Regeln zur Sicherheit in [SICHERHEITSKONZEPT.md](SICHERHEITSKONZEPT.md). Lizenz: [AGPL-3.0](LICENSE).
