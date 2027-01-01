/** Bild und kurzer Text aus der deutschen Wikipedia und Wikimedia Commons, immer mit Urheber und Lizenz. */
import type { Photo, Shot } from '../shared/types.ts'
import { load, query, UpstreamError } from './http.ts'
import { clean } from './motis.ts'

type Meta = Record<string, { value: string } | undefined>
interface Info { descriptionurl?: string; thumburl?: string; thumbwidth?: number; thumbheight?: number; width?: number; height?: number; mime?: string; extmetadata?: Meta }
interface Page { title: string; index?: number; missing?: boolean; extract?: string; pageimage?: string; fullurl?: string; langlinks?: { lang: string; title: string }[]; pageprops?: { disambiguation?: string }; imageinfo?: Info[] }
type Reply = { query?: { pages?: Page[]; normalized?: { from: string; to: string }[]; redirects?: { from: string; to: string }[] } }
const FIELDS = { prop: 'imageinfo', iiprop: 'extmetadata|url|mime|size', iiurlwidth: 960, iiextmetadatafilter: 'Artist|LicenseShortName|LicenseUrl' }
const ask = (host: string, params: Parameters<typeof query>[0]) => load<Reply>(`https://${host}/w/api.php?${query({ action: 'query', format: 'json', formatversion: 2, ...params })}`, { ttl: 86_400, timeout: 6000 })

/** Ohne Lizenz kein Bild. Karten und Logos sind meist PNG oder SVG, Fotos sind JPEG. */
export function toShot(i?: Info): Shot | null {
  const license = i?.extmetadata?.LicenseShortName?.value
  if (!i?.thumburl || !license || i.mime !== 'image/jpeg' || (i.width ?? 0) < 700) return null
  const url = i.extmetadata?.LicenseUrl?.value
  return {
    image: i.thumburl.split('?')[0], width: i.thumbwidth, height: i.thumbheight, author: i.extmetadata?.Artist ? clean(i.extmetadata.Artist.value).split('\n')[0].slice(0, 80) : undefined,
    license: clean(license), licenseUrl: url && /^https?:/.test(url) ? url : undefined, file: i.descriptionurl,
  }
}

/** Die ersten Sätze eines Artikels. Ein Punkt nach einer Abkürzung wie „St.“ beendet keinen Satz. */
export function brief(text: string, max = 340): string {
  // Die Klammer nach dem Namen enthält meist Lautschrift und alte Namen. Am Handy stört sie nur.
  const flat = text.replace(/\s+/g, ' ').trim().replace(/^([^().]{2,70}?)\s*\((?:[^()]|\([^()]*\))*\)/, '$1').replace(/\s+([,;])/g, '$1')
  let end = 0
  for (const m of flat.matchAll(/[\p{Ll}\d)“"]{4}[.!?](?= [\p{Lu}„]|$)/gu)) {
    const at = (m.index ?? 0) + m[0].length
    if (end && at > max) break
    end = at
    if (end > max * 0.6) break
  }
  return end && end < max * 1.7 ? flat.slice(0, end) : `${flat.slice(0, max).replace(/\s+\S*$/, '')} …`
}

/** Bestes anderes Foto eines Artikels. Karten, Wappen und Pläne zählen nicht. */
export function other(title: string, pages: Page[]): Shot | null {
  // „Stift“ oder „Burg“ allein sagt nichts, „Melk“ schon
  const words = title.replace(/\s*\(.*/, '').toLowerCase().split(/[\s-]+/).filter((w) => w.length > 3)
  const own = words.filter((w) => !/^(stift|burg|schloss|festung|kloster|bahnhof|hauptbahnhof|viadukt|brücke|kathedrale|basilika|tunnel|zitadelle|nationalpark|insel)$/.test(w))
  const named = (p: Page) => Number((own.length ? own : words).some((w) => p.title.toLowerCase().includes(w)))
  const list = pages.filter((p) => !/karte|map\b|wappen|logo|plan\b|signature|portrait|coat of arms/i.test(p.title)).sort((a, b) => named(b) - named(a))
  for (const p of list) { const s = named(p) ? toShot(p.imageinfo?.[0]) : null; if (s) return s }
  return null
}

export async function photo(title: string, files: string[], lang: string): Promise<Photo> {
  const info = (host: string, names: string[]) => ask(host, { ...FIELDS, redirects: 1, titles: names.map((f) => `File:${f}`).join('|'), iiextmetadatalanguage: lang }).catch(() => undefined)
  // "en:Lille" fragt gleich in der englischen Wikipedia
  const [, own, name] = title.match(/^(?:([a-z]{2}):)?(.+)$/) ?? [undefined, undefined, title]
  const home = `${own ?? 'de'}.wikipedia.org`
  const [text, found] = await Promise.all([
    ask(home, { redirects: 1, titles: name, prop: 'pageimages|extracts|info|pageprops|langlinks', lllang: lang === (own ?? 'de') ? undefined : lang, lllimit: 1, piprop: 'name', ppprop: 'disambiguation', exintro: 1, explaintext: 1, inprop: 'url' }),
    files.length ? info('commons.wikimedia.org', files) : undefined,
  ])
  const page = text.query?.pages?.[0]
  const real = page && !page.missing && page.pageprops?.disambiguation === undefined ? page : undefined
  const alias = new Map([...(found?.query?.normalized ?? []), ...(found?.query?.redirects ?? [])].map((x) => [x.from, x.to]))
  const follow = (name: string) => alias.get(alias.get(name) ?? name) ?? alias.get(name) ?? name
  let shots = files.map((f) => toShot(found?.query?.pages?.find((p) => p.title === follow(`File:${f}`))?.imageinfo?.[0]))
  if (!shots.some(Boolean) && real?.pageimage) shots = [toShot((await info(home, [real.pageimage]))?.query?.pages?.[0]?.imageinfo?.[0])]
  // Ist das Titelbild kein brauchbares Foto, nehmen wir ein anderes aus dem Artikel, am liebsten eines, das den Namen trägt
  if (!shots.some(Boolean) && real) shots = [other(real.title, (await ask(home, { ...FIELDS, redirects: 1, titles: name, generator: 'images', gimlimit: 50, iiextmetadatalanguage: lang }).catch(() => undefined))?.query?.pages ?? [])]
  if (!real && !shots.some(Boolean)) throw new UpstreamError('not_found', 'Kein Artikel')
  // Gibt es den Artikel in der Sprache des Lesers, nehmen wir den
  const there = lang === (own ?? 'de') ? undefined : real?.langlinks?.[0]?.title
  const local = there ? (await ask(`${lang}.wikipedia.org`, { redirects: 1, titles: there, prop: 'extracts|info', exintro: 1, explaintext: 1, inprop: 'url' }).catch(() => undefined))?.query?.pages?.[0] : undefined
  const best = local?.extract ? local : real
  return { title: best?.title ?? title, page: best?.fullurl, text: best?.extract ? brief(clean(best.extract)) : undefined, shots, lang: best ? (best === local ? lang : own ?? 'de') : undefined }
}
