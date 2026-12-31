/** Alle Sprachen der App, jede in ihrer eigenen Schreibweise. Die 24 Amtssprachen der EU, dazu Norwegisch und Ukrainisch. */
export interface Tongue { code: string; name: string; /** Für Datum, Zahl und Ländernamen */ locale: string; /** Das Wort für Zug */ train: string }
export const TONGUES: Tongue[] = [
  { code: 'bg', name: 'Български', locale: 'bg-BG', train: 'влак' }, { code: 'cs', name: 'Čeština', locale: 'cs-CZ', train: 'vlak' }, { code: 'da', name: 'Dansk', locale: 'da-DK', train: 'tog' }, { code: 'de', name: 'Deutsch', locale: 'de-AT', train: 'Zug' },
  { code: 'et', name: 'Eesti', locale: 'et-EE', train: 'rong' }, { code: 'el', name: 'Ελληνικά', locale: 'el-GR', train: 'τρένο' }, { code: 'en', name: 'English', locale: 'en-GB', train: 'train' }, { code: 'es', name: 'Español', locale: 'es-ES', train: 'tren' },
  { code: 'fr', name: 'Français', locale: 'fr-FR', train: 'train' }, { code: 'ga', name: 'Gaeilge', locale: 'ga-IE', train: 'traein' }, { code: 'hr', name: 'Hrvatski', locale: 'hr-HR', train: 'vlak' }, { code: 'it', name: 'Italiano', locale: 'it-IT', train: 'treno' },
  { code: 'lv', name: 'Latviešu', locale: 'lv-LV', train: 'vilciens' }, { code: 'lt', name: 'Lietuvių', locale: 'lt-LT', train: 'traukinys' }, { code: 'hu', name: 'Magyar', locale: 'hu-HU', train: 'vonat' }, { code: 'mt', name: 'Malti', locale: 'mt-MT', train: 'ferrovija' },
  { code: 'nl', name: 'Nederlands', locale: 'nl-NL', train: 'trein' }, { code: 'nb', name: 'Norsk', locale: 'nb-NO', train: 'tog' }, { code: 'pl', name: 'Polski', locale: 'pl-PL', train: 'pociąg' }, { code: 'pt', name: 'Português', locale: 'pt-PT', train: 'comboio' },
  { code: 'ro', name: 'Română', locale: 'ro-RO', train: 'tren' }, { code: 'sk', name: 'Slovenčina', locale: 'sk-SK', train: 'vlak' }, { code: 'sl', name: 'Slovenščina', locale: 'sl-SI', train: 'vlak' }, { code: 'fi', name: 'Suomi', locale: 'fi-FI', train: 'juna' },
  { code: 'sv', name: 'Svenska', locale: 'sv-SE', train: 'tåg' }, { code: 'uk', name: 'Українська', locale: 'uk-UA', train: 'поїзд' },
]
export const tongue = (code: string) => TONGUES.find((t) => t.code === code)
/** Die erste Sprache des Geräts, die wir können */
export function guess(wants: readonly string[] = []): string {
  for (const w of wants) {
    const c = w.toLowerCase().split('-')[0]
    const hit = tongue(c === 'no' || c === 'nn' ? 'nb' : c)
    if (hit) return hit.code
  }
  return 'en'
}
