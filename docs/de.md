# Neato Botvac

Steuern Sie Ihre Neato-Saugroboter von Gladys aus: Start, Pause, Rückkehr zur Station und Akkustand.

## Installation

Öffnen Sie in Gladys **Integrationen** und den Store der externen Integrationen, suchen Sie **Neato Botvac** und klicken Sie auf **Installieren**. Warten Sie, bis der Container gestartet ist.

## Konfiguration

Öffnen Sie den Reiter **Konfiguration**, geben Sie E-Mail und Passwort Ihres Neato-Kontos ein (wie in der Neato-App) und speichern Sie. Die Roboter des Kontos werden automatisch gefunden; mit **Verbindung testen** prüfen Sie das. Das Aktualisierungsintervall (mindestens 60 s) legt fest, wie oft die Roboter gelesen werden.

Die Integration nutzt die Neato-**Cloud** (keine lokale Verbindung): Die Roboter müssen in der Neato-App online sein. Das Passwort wird nur an Neato gesendet und nie in die Logs geschrieben.

## Verwendung

Jeder Roboter erscheint als Gerät mit drei Funktionen: **Akku** (Prozent), **Reinigung** (an: startet oder setzt fort, aus: pausiert) und **Zur Station fahren**. Fügen Sie sie über die Geräteseite Ihren Dashboards hinzu.

Die Reinigungskarte der Neato-App ist in Gladys noch nicht verfügbar.

## Szenen und Dashboards

**Auslöser**: _Reinigung beendet_ und _Roboterfehler_ (festgefahren, Behälter voll...), mit Roboterfilter und den Variablen `robot` und `error`.

**Aktionen**: _Reinigung starten_ (Eco- oder Turbo-Modus, setzt eine pausierte Reinigung fort), _Reinigung pausieren_ und _Zur Station fahren_.

**Widget** _Neato-Roboter_: Akku, Status sowie Start-, Pause- und Stationstasten des in den Widget-Einstellungen gewählten Roboters.

## Hilfe

Eine Frage oder ein Problem? Fragen Sie im [Gladys-Community-Forum](https://community.gladysassistant.com) oder eröffnen Sie ein Issue im [GitHub-Repository](https://github.com/gboulvin/gladys-neato-botvac/issues).
