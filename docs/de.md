# OpenSnow / Bergfex

Die Schneelage der Skigebiete in Gladys: Schneehöhe am Berg und im Tal, Neuschnee der letzten 24 Stunden, offene Lifte und Pisten, Schneezustand und Lawinengefahr. Die Berichte stammen von [bergfex](https://www.bergfex.at) (Alpen und Mitteleuropa, ohne Konto) und von der [OpenSnow-API](https://opensnow.com/api/) (weltweit, API-Schlüssel nur für Partner von OpenSnow).

## Installation

1. Öffnen Sie in Gladys **Integrationen**, dann den Store der externen Integrationen.
2. Suchen Sie **OpenSnow / Bergfex** und klicken Sie auf **Installieren**.
3. Warten Sie, bis der Container gestartet ist: Die Integration erscheint in der Liste.

## Konfiguration

Öffnen Sie den Reiter **Konfiguration** der Integration:

- **bergfex-Skigebiete**: die zu verfolgenden Skigebiete auf bergfex, durch Kommas getrennt. Öffnen Sie die Seite des Skigebiets auf [bergfex](https://www.bergfex.at/schneebericht/) und kopieren Sie ihre Adresse (`https://www.bergfex.at/serfaus-fiss-ladis/schneebericht/`) oder nur den Pfad nach der Domain (`serfaus-fiss-ladis`).
- **OpenSnow-API-Schlüssel** (optional): der Schlüssel, den OpenSnow seinen Geschäftspartnern vergibt. Ohne ihn werden die OpenSnow-Skigebiete ignoriert.
- **OpenSnow-Skigebiete**: OpenSnow-Kennungen (`alta`) oder Nummern, durch Kommas getrennt.
- **Aktualisierungsintervall**: Minuten zwischen zwei Abrufen, von 15 bis 1440 (Standard 30). Die Skigebiete veröffentlichen ihren Bericht ein- bis zweimal am Tag.

Speichern Sie und klicken Sie auf **Skigebiete prüfen**: Die Integration liest alle Skigebiete sofort und meldet für jedes, ob sein Bericht gelesen werden konnte.

> bergfex hat keine öffentliche API: Wie die Home-Assistant-Integration liest diese die öffentlichen Seiten der Skigebiete. bergfex schützt seine Seite gegen Bots (Cloudflare) und kann Anfragen ablehnen; die Integration meldet das („von der Quelle abgelehnt“) und versucht nie, den Schutz zu umgehen.

## Geräte

Gehen Sie zu **Entdeckung**: Jedes Skigebiet erscheint als Gerät; fügen Sie die gewünschten hinzu. Jedes Gerät hat diese Funktionen:

| Funktion               | Einheit | Quelle   |
| ---------------------- | ------- | -------- |
| Status (open, closed)  | Text    | beide    |
| Schneehöhe (Berg)      | cm      | beide    |
| Schneehöhe (Tal)       | cm      | beide    |
| Neuschnee (24 h)       | cm      | beide    |
| Offene Lifte           | -       | beide    |
| Schneezustand          | Text    | beide    |
| Offene Pisten          | km      | bergfex  |
| Lawinenwarnstufe       | 1-5     | bergfex  |
| Offene Pisten (Anzahl) | -       | OpenSnow |

Ein Wert, den das Skigebiet nicht veröffentlicht, bleibt leer (nie null). Bei OpenSnow sind Berg und Tal das obere und untere Ende der Schneehöhenspanne, oder die Basisschneehöhe ohne Spanne.

## Szenen und Dashboards

**Szenenauslöser** (im Szeneneditor, unter der Integration):

- **Neuschnee in einem Skigebiet**: Ein Bericht meldet Neuschnee. Variablen: Name des Skigebiets, Neuschnee, Schneehöhen Berg und Tal.
- **Skigebiet geöffnet oder geschlossen**: Filter auf den neuen Status. Variablen: Name, offene Lifte.
- **Neuer Schneebericht**: Ein Skigebiet hat einen neuen Bericht veröffentlicht. Variablen: Name, Status, Schneehöhen, Neuschnee, offene Lifte.
- **Schneebericht nicht verfügbar**: Der Bericht kann nicht mehr gelesen werden (abgelehnt, Skigebiet nicht gefunden, API-Schlüssel abgelehnt, Quelle nicht erreichbar, kein Bericht). Löst einmal aus, bis die Quelle wieder antwortet.

Jeder Auslöser kann auf ein Skigebiet beschränkt werden. Die Ereignisse werden von den geplanten Aktualisierungen berechnet: Ein Neustart der Integration wiederholt nichts.

**Szenenaktionen**:

- **Schneebericht abrufen**: liest ein Skigebiet sofort und gibt seine Werte an die nächsten Aktionen der Szene weiter (Bericht gelesen, Name, Status, Schneehöhen, Neuschnee, offene Lifte, Schneezustand).
- **Schneeberichte aktualisieren**: liest alle Skigebiete sofort (Ausgaben: gelesene und fehlgeschlagene Skigebiete).

Diese Aktionen lösen selbst nie einen Auslöser aus; das übernimmt die nächste geplante Aktualisierung.

**Dashboard-Widget** **Schneebericht**: Wählen Sie in seinen Einstellungen ein Skigebiet (sonst das erste). Es zeigt die Schneehöhen am Berg und im Tal, den Neuschnee und die offenen Lifte, dann Status, Schneezustand, offene Pisten, Lawinengefahr und Zeit des Berichts, mit einer Schaltfläche **Aktualisieren** und einem Link zur Seite des Skigebiets.

## Länder

bergfex deckt Österreich, Deutschland, die Schweiz, Italien, Frankreich, Slowenien, Tschechien, Polen und die Slowakei ab; OpenSnow vor allem Nordamerika, mit Skigebieten auf der ganzen Welt.

## Hilfe

Eine Frage oder ein Problem? Fragen Sie im [Forum der Gladys-Community](https://community.gladysassistant.com) oder öffnen Sie ein Issue im [GitHub-Repository](https://github.com/prohand/gladys-opensnow-bergfex/issues).
