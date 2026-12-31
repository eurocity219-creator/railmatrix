/** Bild und kurzer Text aus der deutschen Wikipedia und Wikimedia Commons, immer mit Urheber und Lizenz. */
import type { Photo, Shot } from '../shared/types.ts'
import { load, query, UpstreamError } from './http.ts'
import { clean } from './motis.ts'

type Meta = Record<string, { value: string } | undefined>
interface Info { descriptionurl?: string; thumburl?: string; thumbwidth?: number; thumbheight?: number; width?: number; height?: number; mime?: string; extmetadata?: Meta }
interface Page { title: string; index?: number; missing?: boolean; extract?: string; pageimage?: string; fullurl?: string; pageprops?: { disambiguation?: string }; imageinfo?: Info[] }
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
  const flat = text.replace(/\s+/g, ' ').trim()
  let end = 0
  for (const m of flat.matchAll(/[a-zäöüß\d)“"]{4}[.!?](?= [A-ZÄÖÜ„]|$)/g)) {
    const at = (m.index ?? 0) + m[0].length
    if (end && at > max) break
    end = at
    if (end > max * 0.6) break
  }
  return end && end < max * 1.7 ? flat.slice(0, end) : `${flat.slice(0, max).replace(/\s+\S*$/, '')} …`
}

export async function photo(title: string, files: string[], lang: string): Promise<Photo> {
  const info = (host: string, names: string[]) => ask(host, { ...FIELDS, redirects: 1, titles: names.map((f) => `File:${f}`).join('|'), iiextmetadatalanguage: lang }).catch(() => undefined)
  const [text, found] = await Promise.all([
    ask('de.wikipedia.org', { redirects: 1, titles: title, prop: 'pageimages|extracts|info|pageprops', piprop: 'name', ppprop: 'disambiguation', exintro: 1, explaintext: 1, inprop: 'url' }),
    files.length ? info('commons.wikimedia.org', files) : undefined,
  ])
  const page = text.query?.pages?.[0]
  const real = page && !page.missing && page.pageprops?.disambiguation === undefined ? page : undefined
  const alias = new Map([...(found?.query?.normalized ?? []), ...(found?.query?.redirects ?? [])].map((x) => [x.from, x.to]))
  const follow = (name: string) => alias.get(alias.get(name) ?? name) ?? alias.get(name) ?? name
  let shots = files.map((f) => toShot(found?.query?.pages?.find((p) => p.title === follow(`File:${f}`))?.imageinfo?.[0]))
  if (!shots.some(Boolean) && real?.pageimage) shots = [toShot((await info('de.wikipedia.org', [real.pageimage]))?.query?.pages?.[0]?.imageinfo?.[0])]
  if (!real && !shots.some(Boolean)) throw new UpstreamError('not_found', 'Kein Artikel')
  return { title: real?.title ?? title, page: real?.fullurl, text: real?.extract ? brief(clean(real.extract)) : undefined, shots }
}
