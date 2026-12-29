# Pemento

*Prevento Demento.* Ein 365-Tage-Programm für Kopf, Körper und Alltag. Läuft lokal, auch offline.

> Kein Medizinprodukt, keine Diagnose. Pemento adressiert beeinflussbare Risikofaktoren für Demenz, eine Schutzwirkung der App selbst ist nicht nachgewiesen.

## Starten

Voraussetzungen: Go, CMake, Node 22.18+, [Emscripten](https://emscripten.org/docs/getting_started/downloads.html) (`source emsdk_env.sh`).

```sh
make run     # baut alles in ein Binary, dann http://localhost:8365
make test    # C++ (ASan/UBSan), TypeScript, Go
```

Im Heimnetz nur mit Token, sonst verweigert der Server den Start:

```sh
PEMENTO_TOKEN=$(openssl rand -hex 24) ./pemento -addr 0.0.0.0:8365
```

Das Token trägst du auf dem Gerät unter Profil ein. Ohne TLS geht es im Klartext durchs Netz, und Browser erlauben den Offline-Modus nur über HTTPS oder localhost. Also am besten einen Reverse Proxy mit TLS oder ein VPN davor.

## Aufbau

| Teil | Sprache | Aufgabe |
|---|---|---|
| `core/` | C++20 → WASM | Schätzer, Tagesplan, Sequenzen, Spaced Repetition |
| `server/` | Go | Event-Sync, SQLite, eingebettetes Frontend |
| `web/` | TypeScript | Darstellung und Eingabe, kein Framework |

- **Event-Log statt Zustand.** Alles ist ein unveränderliches Event mit Client-ID. Uploads sind dadurch idempotent, der Zustand ist eine reine Faltung (`web/src/state.ts`).
- **Deterministischer Plan.** `planDay(seed, day, mode, flags)` ist eine reine Funktion. Gespeichert wird nur, was erledigt wurde.
- **WASM ohne Imports.** Reine C-ABI, kein Emscripten-JS, Zahlen über einen statischen Buffer.

## Wie es sich anpasst

- **Schwierigkeit:** Bayes-Schätzer pro Bereich, zielt je nach Quartal auf 75 bis 85 % Treffer. Alter und IQ oder Bildungsjahre setzen nur den breiten Startwert. Die Gewichte sind Heuristik, keine Norm.
- **Modi:** *Prevent* (< 45), *Protect* (45–64), *Maintain* (65+), *Gentle* (bei kognitiven Problemen). Frei wählbar.
- **Status:** Risikofaktoren steuern die Alltagsaufgaben. Eingeschränkte Mobilität schaltet auf Übungen im Sitzen, Epilepsie nimmt Blitzblick heraus.
- **Messtage** (1, 91, 181, 271, 365): starten immer vom selben Prior, damit Training nicht in die Messung leckt. Ein Arzt-Hinweis kommt erst bei deutlichem Abfall in zwei Bereichen oder zweimal in Folge.

## Grenzen

- Ein Server ist für eine Person gedacht, es gibt keine Konten.
- Löschen wirkt auf Server und aktuelles Gerät. Andere Geräte behalten ihre lokale Kopie.
- Übungseffekte heben spätere Messwerte an und können einen leichten Abfall verdecken.
- Die Datenbank ist nicht verschlüsselt, dafür ist die Festplattenverschlüsselung zuständig.
