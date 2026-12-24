# Galápagos Field Guide – PWA

Deutschsprachiger, installierbarer Tierführer mit persönlicher Sichtungs-Checkliste. Version 1.8.0, Stand 23.12.2026.

## Inhalt dieser Ausgabe

- **394 Einträge:** Tier-Steckbriefe aus dem *Galapagos Atlas*, 2. Auflage (2026), ergänzt um Arten und ausdrücklich benannte Artengruppen aus *Wildlife of the Galápagos* (Fitter, Fitter & Hosking, 2016), auffällige ergänzte Arten sowie dokumentierte Tiere aus Panama-Stadt/Gamboa und den San-Blas-Inseln. Überlappende Arten sind zusammengeführt.
- Die Panama-Ergänzung enthält die 30 Säugetierarten einer aktuellen Gamboa-Beobachtungsliste, häufige Stadt- und Waldvögel sowie ausgewählte Riff-, Küsten-, Amphibien- und Wirbellosenarten.
- 243 zusätzliche, eigenständige Arten- bzw. Artengruppen-Einträge aus dem Naturführer, neben den vorhandenen 56 Einträgen.
- Deutsche, englische, spanische (soweit in der Quelle angegeben) und wissenschaftliche Namen.
- Tiergruppe, Herkunft/Status, Lebensraum, Verbreitung, Inselvorkommen, Beschreibung, Nahrung und Beobachtungshinweise, soweit die Quelle diese Angaben hergibt.
- 53 Atlas-Fotos und Verbreitungskarten sowie lokal eingebundene, quellenbelegte Commons-, iNaturalist-, Smithsonian- und Naturalis-Bilder.
- Sieben zusätzliche Bildausschnitte aus *Wildlife of the Galápagos* sind den passenden Einträgen zugeordnet.
- Für die 27 Arten ohne gespeichertes Foto ist eine gezielte Wikimedia-Commons-Suche verlinkt. Dort gefundene Bilder müssen vor einer Nutzung anhand ihrer Dateiseite und Lizenz geprüft werden.
- Suche über Namen, wissenschaftliche Namen, Gruppen, Lebensraum und Inseln.
- Filter nach Tiergruppe, Herkunft/Status, Insel oder Gebiet (darunter „Panama“ und „San Blas“) und bereits gesehen/nicht gesehen.
- Interaktive Verbreitungskarte: Klick auf einen Ort zeigt die dort dokumentierten Tiere; die 53 Atlas-Karten liefern zusätzlich ihre farbigen Verbreitungskategorien.
- Persönliche Sichtungen mit Datum, Standort, Foto und Notizen; Speicherung lokal im Browser. Der Gerätestandort wird vorausgewählt, ein Punkt lässt sich auf einer OpenStreetMap-Karte wählen. GPS-Koordinaten aus Foto-EXIF überschreiben die Standortwahl.
- JSON-Export/Import der Sichtungsliste.
- Service Worker: App-Shell, Arten-Datenbank, Atlas-Fotos, Verbreitungskarten und extrahierte Kartenebenen werden beim ersten Online-Aufruf zwischengespeichert.

## Umfang und Grenzen

Die 394 Einträge umfassen die im *Wildlife of the Galápagos* einzeln beschriebenen bzw. ausdrücklich benannten Tiere sowie klar gekennzeichnete Artengruppen, tierbezogene Atlas-Steckbriefe, ergänzte Arten wie *Octopus oculifer* und ausgewählte regional dokumentierte Tiere aus Panama-Stadt/Gamboa und San Blas. Für die Panama-Gebiete liegt eine konkrete Säugetier-Beobachtungsliste aus Gamboa zugrunde; bei Vögeln und Meeresfauna wurden regionale Beobachtungs- und Habitatquellen ergänzt. Das ist keine vollständige Liste aller Tiere in diesen Gebieten: Die bekannten Artenzahlen übersteigen den hier erfassten Umfang deutlich, besonders bei Vögeln und Wirbellosen. Pflanzen wurden bewusst nicht aufgenommen. Taxonomische Namen und Verbreitungsangaben können sich ändern; deshalb stehen Quellen und Hinweise zur Prüfung in den Steckbriefen.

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

### Veröffentlichung mit GitHub Pages

Der Workflow unter `.github/workflows/pages.yml` veröffentlicht den Inhalt von `src/` als statische Website bei jedem Push auf `main`. Er kann außerdem manuell über **Actions → Publish to GitHub Pages → Run workflow** gestartet werden. In den Repository-Einstellungen muss **Pages → Source** auf **GitHub Actions** stehen.

### Offline-Nutzung

Die App einmal bei bestehender Internetverbindung öffnen. Der Service Worker legt App-Dateien, Datenbank, Atlas-Fotos, Commons- und iNaturalist-Bilder sowie Verbreitungskarten im Cache ab. Die eingebundenen Fotos sind lokal im Projekt gespeichert; nur externe Bildersuchen und die OSM-Karte zur Standortwahl benötigen Internetzugang. Gespeicherte Sichtungen lassen sich offline weiter öffnen und bearbeiten.

## Datenquellen

1. Charles Darwin Foundation, *Galapagos Atlas*, 2nd edition, 2026, ISBN 978-9978-53-077-1. PDF-Seiten, gedruckte Seitenzahlen und Bildnachweise sind pro Atlas-Art hinterlegt.
2. Julian Fitter, Daniel Fitter & David Hosking, *Wildlife of the Galápagos*, 2nd edition, 2016, ISBN 978-0-691-17042-8. Die Ergänzungen beruhen auf den im Buch enthaltenen Tier-Steckbriefen und ausdrücklich benannten Arten bzw. Artengruppen. Die jeweilige gedruckte Buchseite steht im Datenfeld `fieldGuidePages`.
3. Charles Darwin Foundation, [Galapagos Species Database](https://datazone.darwinfoundation.org/en/checklist/) für zusätzliche Prüfung von Taxonomie, Ökologie und Verbreitung.
4. Wikimedia Commons: Ergänzende Bilder sind mit Urheber, Lizenz und Dateiseite am jeweiligen Steckbrief belegt. Für Arten ohne Bild ist eine gezielte Suche verlinkt.
5. iNaturalist: lizenzierte CC0- und CC-BY-Beobachtungsfotos; Urheber, Lizenz und direkte Beobachtungsseite sind pro Bild angegeben.
6. GBIF: Metadaten zur Lizenzprüfung weiterer CC0- und CC-BY-Bildmedien. Die jeweilige Originalquelle (iNaturalist, Smithsonian Institution oder Naturalis) ist pro Bild verlinkt.
7. PacaPIX, [Säugetierbeobachtungen im Raum Gamboa](https://www.pacapix.com/panama-gamboa/), direkte Artenliste aus Gamboa und dem Soberanía-Gebiet, mit taxonomischen Aktualisierungen bis 2025.
8. Visit Panamá, [Vogelbeobachtung in Panama-Stadt und Gamboa](https://www.tourismpanama.com/places-to-visit/panama-city/things-to-do/outdoors-and-nature/birdwatching/), regionale Vögel und Beobachtungsorte.
9. Audubon Americas, [Küstenvögel in Panama](https://www.audubon.org/news/discovering-panamas-shorebirds-haven-fascinating-species), Arten und Zugzeiten an Küsten und Ästuaren.
10. Smithsonian Tropical Research Institute, [Forschung zu den San-Blas-Riffen](https://stri-apps.si.edu/docs/publications/pdfs/STRI-W_ODea_Ross_etal_2009_STRIreview.pdf), Riff-Fauna und marine Forschung.
11. [Important Shark and Ray Areas – Guna Yala](https://sharkrayareas.org/portfolio-item/guna-yala-isra/), Nachweise und Aufwuchsgebiet des Atlantischen Chupare-Rochens.

## OCR des gescannten Feldführers

Das PDF *Wildlife of the Galápagos* wurde seitenweise mit Tesseract OCR (Englisch, 180 dpi) verarbeitet. Die durchsuchbare OCR-Fassung umfasst alle 292 Seiten. Sie diente als Arbeitsgrundlage für die Extraktion und ist nicht Bestandteil des App-Projekts.

## Interaktive Verbreitungskarte

Die Kartenabfrage kombiniert die für alle Tiere hinterlegten Inselvorkommen mit den farbigen Kategorien aus den 53 Atlas-Verbreitungskarten. Die Farbkategorie wird aus der jeweiligen Kartenlegende übernommen; die Atlas-Karten weisen nicht durchgehend vergleichbare oder exakte Tierzahlen aus. Die Detailansicht eines Tieres zeigt weiterhin seine Originalkarte samt Legende. Für Arten ohne Atlas-Karte beruhen die Treffer auf den dokumentierten Inselangaben und sind daher nicht punktgenau.

Die extrahierten Kartenebenen lassen sich nach einer Änderung der Atlas-Karten mit `python3 scripts/extract_map_layers.py` neu erzeugen. Das Skript benötigt Pillow und NumPy.

## Daten und Datenschutz

Sichtungen werden ausschließlich im lokalen Browser-Speicher deines Geräts abgelegt. Es gibt keine Konten, keine Synchronisierung und keinen Server-Upload. Sichere die Sichtungsliste über **Exportieren** regelmäßig als JSON-Datei. Mit **Importieren** kannst du sie auf ein anderes Gerät übertragen.
