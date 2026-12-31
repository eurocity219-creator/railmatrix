# Teilstrecke

Eigenständiges Werkzeug neben RailMatrix: Es zerlegt eine Bahnfahrt in mehrere Tickets, sagt je Land, ob das im selben Zug erlaubt ist, und rechnet mit selbst eingetragenen Preisen aus, ob es sich lohnt.

- **Warum getrennt:** RailMatrix ist eine neutrale Auskunft. Ein Spartrick mit getrennten Verträgen passt nicht zu einer App, die durchgehenden Schutz für Fahrgäste will.
- **Regeln:** `src/rules.ts`, jede Aussage mit Quelle und Lesedatum. Länder ohne Quelle gelten als ungeprüft.
- **Karten:** `src/passes.ts` kennt KlimaTicket Ö, Deutschland-Ticket und GA: welcher Teil abgedeckt ist, bis zu welchem Grenzbahnhof, und was für den Rest passt (zum Beispiel START KlimaTicket Mix der MÁV für 20 €). Auch hier hat jede Aussage eine Quelle.
- **Über Sopron:** Sopron gehört zum österreichischen Tarif, ab dort fahren ungarische Inlandszüge. Das Werkzeug prüft am ganzen Zuglauf, ob wirklich nur Inlandszüge dabei sind.
- **Link:** „Plan teilen“ packt Start, Ziel, Zug, Karten und Teilung in die Adresse. Preise bleiben auf dem Gerät.
- **Preise:** Keine Bahn gibt sie offen und erlaubt weiter. Deshalb trägt man sie selbst ein.
- **Bauen:** `npm run build:split`, legt ein Paket für Vercel an. Nutzt dieselbe Schnittstelle wie RailMatrix (`server/`).
