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
