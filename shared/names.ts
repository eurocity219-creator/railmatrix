/** Bahnhofsnamen vergleichbar machen: "St. Pölten Hauptbahnhof" ~ "St.Pölten Hbf" */
export function plain(s: string): string {
  return s
    .toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/ß/g, 'ss')
    .replace(/hauptbahnhof|hbf\.?|\bhb\b|centraal|centrale|central|bahnhof|\bbf\b|station/g, '')
    .replace(/\bsankt\b|\bst\b\.?/g, 'st').replace(/\([^)]*\)/g, '').replace(/[^a-z0-9а-яα-ω]/g, '')
}
export const sameStop = (a: string, b: string): boolean => {
  // Zweisprachige Namen: "Brugge / Bruges"
  if (a.includes(' / ')) return a.split(' / ').some((p) => sameStop(p, b))
  if (b.includes(' / ')) return sameStop(b, a)
  const x = plain(a)
  const y = plain(b)
  return !!x && !!y && (x === y || (Math.min(x.length, y.length) >= 4 && (x.startsWith(y) || y.startsWith(x))))
}

/** "8A-B", "12 C-F" → Gleis 8, Sektor A–B. Ein einzelner Buchstabe bleibt dran, denn "21A" ist oft ein eigenes Gleis. */
export function berth(t?: string): { track?: string; sector?: string } {
  const m = t?.trim().match(/^(\d{1,3}[a-z]?)\s*([A-H])\s*[-–]\s*([A-H])$/)
  return m ? { track: m[1], sector: m[2] === m[3] ? m[2] : `${m[2]}–${m[3]}` } : { track: t }
}
