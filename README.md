# Galápagos Field Guide – PWA

Deutschsprachiger, installierbarer Tierführer mit persönlicher Sichtungs-Checkliste. Version 1.2.0, Stand 22.12.2026.

## Inhalt dieser Ausgabe

- **299 Einträge:** 53 Tier-Steckbriefe aus dem *Galapagos Atlas*, 2. Auflage (2026), und 279 Einträge mit Seitenverweisen auf *Wildlife of the Galápagos* (Fitter, Fitter & Hosking, 2016). Überlappende Arten sind zusammengeführt.
- 243 zusätzliche, eigenständige Arten- bzw. Artengruppen-Einträge aus dem Naturführer, neben den vorhandenen 56 Einträgen.
- Deutsche, englische, spanische (soweit in der Quelle angegeben) und wissenschaftliche Namen.
- Tiergruppe, Herkunft/Status, Lebensraum, Verbreitung, Inselvorkommen, Beschreibung, Nahrung und Beobachtungshinweise, soweit die Quelle diese Angaben hergibt.
- 53 Atlas-Fotos und Verbreitungskarten lokal im Paket. Drei weitere Fotos aus Wikimedia Commons mit Dateiseiten und Lizenzhinweisen.
- Für die neu ergänzten Arten sind gezielte Wikimedia-Commons-Bildersuchen verlinkt. Die App lädt diese Suchseiten nicht automatisch als Fotos herunter; vor einer Weiterverwendung muss die Lizenz der jeweiligen Bilddatei geprüft werden.
- Suche über Namen, wissenschaftliche Namen, Gruppen, Lebensraum und Inseln.
- Filter nach Tiergruppe, Herkunft/Status, Insel und bereits gesehen/nicht gesehen.
- Persönliche Sichtungen mit Datum, Ort und Notizen; Speicherung lokal im Browser.
- JSON-Export/Import der Sichtungsliste.
- Service Worker: App-Shell, Arten-Datenbank, Atlas-Fotos und Verbreitungskarten werden beim ersten Online-Aufruf zwischengespeichert.

## Umfang und Grenzen

Die 299 Einträge umfassen die im *Wildlife of the Galápagos* einzeln beschriebenen bzw. ausdrücklich benannten Tiere sowie einige klar gekennzeichnete Artengruppen, zusätzlich zu den tierbezogenen Atlas-Steckbriefen. Das ist keine vollständige Liste aller auf Galápagos vorkommenden Tiere: Der Naturführer erklärt selbst, dass er bei terrestrischen und Süßwasser-Wirbellosen nur einen kleinen Teil der bekannten Arten abbildet. Pflanzen wurden bewusst nicht aufgenommen. Der Naturführer stammt aus 2016; taxonomische Namen und Verbreitungsangaben können inzwischen aktualisiert worden sein. Deshalb stehen Seitenbezüge und Hinweise zur Datenprüfung in den Steckbriefen.

Die Charles Darwin Foundation führt eine umfangreichere, regelmäßig aktualisierte [Galapagos Species Database](https://datazone.darwinfoundation.org/en/checklist/). Diese dient als weiterführende Quelle für die spätere Taxonomie- und Verbreitungsprüfung.

## Starten

Service Worker funktionieren nur über `https://` oder `localhost`.

### Lokal am Rechner

1. Projektordner entpacken.
2. Im entpackten Ordner ein Terminal öffnen.
3. Starten: `python3 -m http.server 8080`
4. Im Browser `http://localhost:8080` öffnen.

### Installation auf dem Smartphone

Die App auf einen Webserver mit HTTPS laden (z. B. GitHub Pages oder eigener Webspace). Die Seite auf dem Smartphone öffnen und über das Browser-Menü „Zum Startbildschirm“ / „Installieren“ hinzufügen. Für iOS Safari: Teilen → Zum Home-Bildschirm.

### Offline-Nutzung

Die App einmal bei bestehender Internetverbindung öffnen. Der Service Worker legt App-Dateien, Datenbank, Atlas-Fotos und Verbreitungskarten im Cache ab. Die drei eingebetteten Commons-Fotos werden – soweit erreichbar – ebenfalls gecacht. Für die übrigen Arten sind externe Bildersuchen verlinkt; diese benötigen Internetzugang. Lexikon, Texte, Atlas-Bilder, Karten und Checkliste funktionieren nach dem ersten Laden offline.

## Datenquellen

1. Charles Darwin Foundation, *Galapagos Atlas*, 2nd edition, 2026, ISBN 978-9978-53-077-1. PDF-Seiten, gedruckte Seitenzahlen und Bildnachweise sind pro Atlas-Art hinterlegt.
2. Julian Fitter, Daniel Fitter & David Hosking, *Wildlife of the Galápagos*, 2nd edition, 2016, ISBN 978-0-691-17042-8. Die Ergänzungen beruhen auf den im Buch enthaltenen Tier-Steckbriefen und ausdrücklich benannten Arten bzw. Artengruppen. Die jeweilige gedruckte Buchseite steht im Datenfeld `fieldGuidePages`.
3. Charles Darwin Foundation, [Galapagos Species Database](https://datazone.darwinfoundation.org/en/checklist/) für zusätzliche Prüfung von Taxonomie, Ökologie und Verbreitung.
4. Wikimedia Commons: Bildersuchen sind je Art verlinkt. Für jedes einzelne Bild müssen Urheber, Lizenz und gegebenenfalls Namensnennung separat geprüft werden.

## OCR des gescannten Feldführers

Das PDF *Wildlife of the Galápagos* wurde seitenweise mit Tesseract OCR (Englisch, 180 dpi) verarbeitet. Die durchsuchbare OCR-Fassung umfasst alle 292 Seiten. Sie diente als Arbeitsgrundlage für die Extraktion und ist nicht Bestandteil des App-Projekts.

## Bildrechte

Die 53 Atlas-Fotos und Verbreitungskarten wurden aus dem vom Nutzer bereitgestellten *Galapagos Atlas* extrahiert. Die jeweiligen Bildnachweise aus dem Atlas stehen in den Steckbriefen. Urheber- und Nutzungsrechte verbleiben bei den jeweiligen Fotografen bzw. der Charles Darwin Foundation. Dieses Paket ist als private persönliche Reisehilfe gedacht. Vor einer öffentlichen Veröffentlichung, Weitergabe oder kommerziellen Nutzung müssen die Bildrechte direkt mit den Rechteinhabern geklärt werden.

Drei ergänzende Fotos stammen von Wikimedia Commons und haben eigene CC-Lizenzhinweise am jeweiligen Steckbrief: Flugunfähiger Kormoran, Galápagos-Sturmtaucher und Prachtfregattvogel. Für die neu ergänzten Arten sind lediglich gezielte Bildersuchen verlinkt; es wurden keine Bilder aus dem urheberrechtlich geschützten Fitter-Buch extrahiert.

## Daten und Datenschutz

Sichtungen werden ausschließlich im lokalen Browser-Speicher deines Geräts abgelegt. Es gibt keine Konten, keine Synchronisierung und keinen Server-Upload. Sichere die Sichtungsliste über **Exportieren** regelmäßig als JSON-Datei. Mit **Importieren** kannst du sie auf ein anderes Gerät übertragen.
