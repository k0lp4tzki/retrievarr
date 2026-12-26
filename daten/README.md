# Rohdaten

[← Startseite](../README.md)

Aus diesen Dateien sind die meisten Zahlen und alle Grafiken berechnet. Zeiten stehen in UTC. Nur wenige Angaben stammen aus anderen Quellen:

- die Zeilenzahlen: gezählt im Quellcode dieses Repositorys
- die Prüfungen von Hand und die Langzeitsimulation: aus deren Ausgabe, siehe [Tests](../docs/tests.md)
- die Zahl der geprüften Pakete: aus der Ausgabe von `bun audit`
- Recherche und Entwurf: aus den [Berichten](../docs/pruefrunden.md#die-runden)

| Datei | Inhalt |
|---|---|
| [laufzeiten.json](laufzeiten.json) | Laufzeit, Denkzeit, Level und Tokens der Hauptsitzung und jedes Agents |
| [tests.json](tests.json) | Jeder Test des letzten vollständigen Laufs mit Ergebnis. Die Gesamtzahl der Prüfungen ist um eins höher als die Summe der Tests, weil `states` eine Prüfung außerhalb der einzelnen Tests enthält |
| [testlaeufe.json](testlaeufe.json) | Alle aufgezeichneten Testläufe während der Entwicklung. `null` steht, wo die Ausgabe abgeschnitten war. Die Zahl der Prüfungen schwankt von Lauf zu Lauf um wenige, weil einige Tests so lange nachsehen, bis etwas eintritt |
| [fehlerprobe.json](fehlerprobe.json) | Alle eingebauten Fehler, und welcher Test sie bemerkt hat |
| [befunde.json](befunde.json) | Alle Befunde der Prüfrunden mit Schwere und Urteil |
