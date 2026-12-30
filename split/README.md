# Teilstrecke

Eigenständiges Werkzeug neben RailMatrix: Es zerlegt eine Bahnfahrt in mehrere Tickets, sagt je Land, ob das im selben Zug erlaubt ist, und rechnet mit selbst eingetragenen Preisen aus, ob es sich lohnt.

- **Warum getrennt:** RailMatrix ist eine neutrale Auskunft. Ein Spartrick mit getrennten Verträgen passt nicht zu einer App, die durchgehenden Schutz für Fahrgäste will.
- **Regeln:** `src/rules.ts`, jede Aussage mit Quelle und Lesedatum. Länder ohne Quelle gelten als ungeprüft.
- **Preise:** Keine Bahn gibt sie offen und erlaubt weiter. Deshalb trägt man sie selbst ein.
- **Bauen:** `npm run build:split`, legt ein Paket für Vercel an. Nutzt dieselbe Schnittstelle wie RailMatrix (`server/`).
