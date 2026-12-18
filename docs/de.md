# Neato Botvac (Vacuula)

Steuern Sie Ihre Neato-Botvac-Saugroboter aus Gladys: Start, Pause, Rückkehr zur Station und Akkustand.

## Vor dem Start: Vacuula

Neato (von Vorwerk übernommen) hat seine Cloud Ende 2025 abgeschaltet: Die Neato-App und die bisherigen Integrationen funktionieren nicht mehr. Diese Integration nutzt jetzt [Vacuula](https://github.com/vacuula/vacuula), einen freien, von der Community gepflegten Server, der die Neato-Cloud **bei Ihnen zu Hause, in Ihrem lokalen Netzwerk** ersetzt. Sie benötigen:

1. **Den Vacuula-Server**, der dauerhaft läuft: mit Docker Compose, als Home-Assistant-Add-on oder in LXC (siehe sein README). Er nutzt die Ports 8050 (Weboberfläche und API), 335 (Roboter D3 bis D7) und 3443 (Roboter D8 bis D10).
2. **Ihre Roboter mit Vacuula verbunden**, ein für alle Mal, mit dem [Vacuula-Installer](https://github.com/vacuula/installer) (Windows, Linux, macOS; der Roboter wird per USB angeschlossen). Nichts muss zerlegt werden.
3. Zu prüfen, dass Ihre Roboter in der Vacuula-Weboberfläche erscheinen (`http://<Adresse>:8050`).

Von Vacuula unterstützte Roboter: Botvac D3, D4, D5, D6, D7 (Generation 3) und D8, D9, D10, D800 (Generation 4). Der ursprüngliche Botvac Connected wird von Vacuula noch nicht unterstützt.

## Installation

Öffnen Sie in Gladys **Integrationen**, dann den Store der externen Integrationen, suchen Sie **Neato Botvac (Vacuula)** und klicken Sie auf **Installieren**. Warten Sie, bis der Container gestartet ist.

## Konfiguration

Öffnen Sie den Reiter **Konfiguration**, geben Sie die **Adresse des Vacuula-Servers** mit Port ein, zum Beispiel `http://192.168.1.20:8050`, und speichern Sie. Verwenden Sie die IP-Adresse des Rechners: Der Name `vacuula.local` wird im Container der Integration nicht aufgelöst. Die Vacuula bekannten Roboter werden automatisch gefunden; die Schaltfläche **Verbindung testen** zeigt, wie viele es sind und wie viele online sind. Das Aktualisierungsintervall (mindestens 60 s) legt fest, wie oft die Roboter gelesen werden.

Alles bleibt in Ihrem lokalen Netzwerk: kein Konto, kein Passwort. Die Vacuula-API hat keine Authentifizierung: Machen Sie sie nicht aus dem Internet erreichbar.

Wenn Sie diese Integration bereits mit der Neato-Cloud genutzt haben, sollten Ihre Roboter D3 bis D7 ihre bestehenden Gladys-Geräte wiederfinden (gleiche Seriennummer).

## Verwendung

Jeder Roboter erscheint als Gerät mit drei Funktionen: **Akku** (Prozent), **Reinigung** (an: startet oder setzt eine Reinigung des ganzen Hauses fort, aus: pausiert sie) und **Zur Station** (pausiert einen reinigenden Roboter zuerst). Fügen Sie sie über die Geräteseite Ihren Dashboards hinzu.

Karten, Zonen, Zeitpläne und der Reinigungsverlauf werden in der Vacuula-Weboberfläche verwaltet.

## Szenen und Dashboards

**Auslöser**: _Reinigung beendet_ und _Roboterfehler_ (festgefahren, Behälter voll...), mit Roboterfilter und den Variablen `robot` und `error`; _Wartung fällig_ (D3 bis D7), wenn die Schätzung für Staubbehälter, Filter oder Bürste ihr Intervall erreicht, mit Roboter- und Teilefilter und den Variablen `robot` und `part`. Er wird einmal gesendet, bis die Wartung als erledigt gemeldet wird.

**Aktionen**: _Reinigung starten_ (Leistung Eco oder Normal, Navigation normal, extra sorgfältig oder gründlich, ganzes Haus oder ein Punkt von 1 bis 4 m Seitenlänge, Länge und Breite wählbar; setzt eine pausierte Reinigung fort), _Reinigung pausieren_, _Reinigung stoppen_, _Zur Station fahren_ und _Roboter orten_ (er spielt einen Ton ab).

**Widgets**: vier zur Auswahl, jeweils für den in den Einstellungen gewählten Roboter.

- _Neato-Roboter_: eine farbige Statuskachel mit dem Namen des Roboters (grün in der Station oder beim Laden, blau beim Reinigen, orange pausiert, rot bei Fehler oder offline) neben dem Akku, Karte der letzten Reinigung (Einstellung „Karte“: letzte Reinigung oder keine Karte), aktuelle Einstellungen (Bereich, Leistung, Navigation, je eine Zeile), „Lädt“ während der Roboter lädt, Zusammenfassung der letzten Reinigung (Dauer · Fläche · Akku), Hinweis und vier Tasten, die dem Status folgen: _Starten_, _Reinigen…_ (Formular Bereich, Leistung, Navigation; der Bereich bietet das ganze Haus und Punkte von 1 × 1 m bis 4 × 4 m sowie die im Widget eingestellte Größe; Ihre Wahl wird die von _Starten_), _Station_, _Orten_ im Ruhezustand; _Pause_ oder _Fortsetzen_, _Stopp_, _Station_, _Orten_ während der Reinigung.
- _Neato-Wartung_ (D3 bis D7): Anzeigen für Staubbehälter, Filter und Bürste als **geschätzte** Restzeit: Der Roboter liefert nur seine Erinnerungsintervalle, daher zählt die Integration die Reinigungsminuten seit dem letzten Leeren des Behälters und die Zeit seit dem letzten Wechsel von Filter und Bürste. Die Zählung beginnt bei der Installation: Melden Sie jede Wartung mit _Wartung erledigt…_. Das Widget zeigt auch Modell, Firmware, Akkuzyklen und Herstellungsdatum und erlaubt, die Töne des Roboters abzuschalten und die Intervalle zu ändern (_Intervalle…_).
- _Neato-Reinigungen_ (D3 bis D7): die letzten 8 von Vacuula aufgezeichneten Reinigungen mit Karte, Status und Details (Akku, Pausen, Fehler...).
- _Neato-Schnellreinigung_: vier Tasten, deren Reinigung Sie in den Einstellungen wählen (Haus normal, Eco, sorgfältig oder gründlich, Punkt in der im Widget eingestellten Größe), für ein Wandtablet.

Die Botvac D8 bis D10 werden teilweise unterstützt: Befehle, Status, Akku und die Widgets _Roboter_ und _Schnellreinigung_, ohne Karte, Verlauf oder Wartung.

## Fehlerbehebung

- **„Vacuula-Server nicht erreichbar“**: Prüfen Sie Adresse und Port, dass der Server läuft und dass der Gladys-Rechner ihn erreicht (`curl http://<Adresse>:8050/api/robots`).
- **Keine Taste „Station“**: Ein Botvac D3 bis D7 fährt nur während einer Reinigung oder pausiert zur Station, nicht wenn er anderswo steht (Grenze des Roboters, die Vacuula-Seite macht es genauso). Die Taste erscheint nur, wenn der Roboter sie annimmt.
- **Der Staubbehälter ändert sich nicht**: Er zählt die Reinigungsminuten seit der Installation (oder seit dem letzten „Wartung erledigt…“). Ältere Reinigungen zählen nicht; die Anzeige sinkt mit der nächsten Reinigung.
- **Keine Karte**: Das Widget zeigt nur Karten, die Vacuula liefern kann. Fehlt eine, nennt das Protokoll der Integration den Grund („Map of run ... unavailable“).
- **Roboter „Offline“**: Er ist ausgeschaltet, nicht im WLAN oder nicht mit Vacuula verbunden. Prüfen Sie ihn in der Vacuula-Weboberfläche; ein Neustart des Roboters hilft oft.

## Hilfe

Eine Frage oder ein Problem? Fragen Sie im [Forum der Gladys-Community](https://community.gladysassistant.com) oder eröffnen Sie ein Ticket im [GitHub-Repository](https://github.com/gboulvin/gladys-neato-botvac/issues). Probleme des Vacuula-Servers selbst gehören in [sein Repository](https://github.com/vacuula/vacuula/issues).
