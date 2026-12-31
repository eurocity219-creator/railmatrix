# Die echte App (für später)

Beide Ordner sind eine Hülle um die Web-App und bringen dazu, was ein Browser nicht darf:

| | iPhone (`ios`) | Android (`android`) |
|---|---|---|
| Sperrbildschirm mit Fortschritt | Live Activity | Live-Update (ab Android 16), sonst Dauer-Benachrichtigung |
| Oben am Rand | Dynamic Island | kurzer Text in der Statusleiste |
| Startbildschirm | Widget in drei Größen, auch am Sperrbildschirm | Widget |

**Stand: geschrieben, aber noch nie übersetzt oder auf einem Gerät gelaufen.** Dafür braucht es Xcode auf einem Mac und Android Studio. Mit kleinen Korrekturen ist zu rechnen.

## Woher die Daten kommen
Alles zeigt dieselbe Karte aus `GET /api/live?id=…&ab=…&an=…` (`shared/live.ts`). Die Web-App startet die Anzeige über eine Brücke (`src/lib/native.ts`).

## iPhone
1. Apple Developer Program: 99 $ im Jahr, `brew install xcodegen`, dann in `ios`: `xcodegen` und `RailMatrix.xcodeproj` öffnen.
2. Team eintragen, App-Gruppe `group.app.railmatrix` und Push einschalten.
3. Damit die Anzeige bei geschlossener App weiterläuft: Im Apple-Konto einen APNs-Schlüssel anlegen und bei Vercel als `APNS_KEY` (Inhalt der .p8-Datei), `APNS_KEY_ID`, `APNS_TEAM_ID` und `APNS_TOPIC` (`app.railmatrix.RailMatrix`) hinterlegen. Der Server schickt dann selbst Aktualisierungen (`server/apns.ts`).

## Android
Ordner `android` in Android Studio öffnen und starten. Google Play kostet einmalig 25 $.
Der Dienst fragt die Karte selbst ab, solange die Fahrt läuft. Google prüft Dienste vom Typ „specialUse“ vor der Freigabe.
