# Stunden-Tagebuch

Eine einfache Web-App fürs iPhone, mit der man Arbeitsstunden bei mehreren Arbeitgebern festhält. Aufbau und Bedienung wie beim Blutdruck-Tagebuch.

- **Heute:** Die geplanten Einsätze des Tages. Nach der Arbeit auf «Einsatz erledigt» tippen und eintragen, wie lange es gedauert hat: mit der Endzeit oder in Stunden und Minuten. Das jeweils andere Feld füllt sich von selbst aus. Mit «Bearbeiten» lässt sich die Eingabe danach korrigieren. Unbestätigte Einsätze der letzten Zeit bleiben darunter stehen.
- **Plan:** Wochenplan mit allen Arbeitgebern. Einsätze einmalig, jede Woche, alle 2 Wochen oder individuell: Dann steht der Tag als Vorschlag im Plan und wird mit einem Tipp für diese Woche eingeplant. Geplant wird nur die Startzeit, die Dauer steht erst nach dem Einsatz fest.
- **Stunden:** Stunden und Beträge in CHF pro Woche und Monat. Es zählen nur erledigte Einsätze.
- **Bericht:** Pro Arbeitgeber und Zeitraum als PDF, über das Teilen-Menü per Mail, WhatsApp oder zum Drucken.
- **Arbeitgeber:** Adresse (öffnet die Route in Karten), Stundensatz, feste Tage.
- Alle Daten bleiben **nur auf dem iPhone**. Es gibt keinen Server und kein Konto. Unter *Einstellungen* lässt sich eine Sicherung erstellen und wieder einlesen.

## Auf dem iPhone installieren

1. Die Adresse der App in **Safari** öffnen.
2. Auf das Teilen-Symbol (Quadrat mit Pfeil) tippen.
3. **«Zum Home-Bildschirm»** wählen und dann auf **«Hinzufügen»** tippen.
4. Die App ab jetzt immer über das grüne Symbol mit der Uhr öffnen, nicht über Safari. Nur so bleiben die Einträge im App-Speicher.

## Gut zu wissen

- Ändern sich feste Tage oder Zeiten, bleibt die Vergangenheit unverändert.
- Ein neuer Stundensatz gilt ab jetzt. Beim Speichern lässt sich wählen, ob er auch für bisherige Einsätze gilt.
- Beträge sind Stunden × Stundensatz, ohne Zuschläge und Abzüge.

## Technik

Reines HTML/CSS/JavaScript ohne Build-Schritt. Gespeichert wird in `localStorage`, ein Service Worker macht die App offline-fähig. Wenn sich die App-Dateien ändern, die Versionsnummer `CACHE` in `sw.js` erhöhen.
