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

**Auslöser**: _Reinigung beendet_ und _Roboterfehler_ (festgefahren, Behälter voll...), mit Roboterfilter und den Variablen `robot` und `error`.

**Aktionen**: _Reinigung starten_ (Modus Eco oder Turbo, setzt eine pausierte Reinigung fort), _Reinigung pausieren_ und _Zur Station fahren_.

**Widget** _Neato-Roboter_: Akku, Status (auch „Offline“, wenn der Roboter nicht mit Vacuula verbunden ist) sowie Start-, Pause- und Stationstasten des in den Widget-Einstellungen gewählten Roboters.

## Fehlerbehebung

- **„Vacuula-Server nicht erreichbar“**: Prüfen Sie Adresse und Port, dass der Server läuft und dass der Gladys-Rechner ihn erreicht (`curl http://<Adresse>:8050/api/robots`).
- **Roboter „Offline“**: Er ist ausgeschaltet, nicht im WLAN oder nicht mit Vacuula verbunden. Prüfen Sie ihn in der Vacuula-Weboberfläche; ein Neustart des Roboters hilft oft.

## Hilfe

Eine Frage oder ein Problem? Fragen Sie im [Forum der Gladys-Community](https://community.gladysassistant.com) oder eröffnen Sie ein Ticket im [GitHub-Repository](https://github.com/gboulvin/gladys-neato-botvac/issues). Probleme des Vacuula-Servers selbst gehören in [sein Repository](https://github.com/vacuula/vacuula/issues).
