/** Bild und kurzer Text aus der deutschen Wikipedia und Wikimedia Commons, immer mit Urheber und Lizenz. */
import type { Photo } from '../shared/types.ts'
import { load, query, UpstreamError } from './http.ts'
import { clean } from './motis.ts'

type Meta = Record<string, { value: string } | undefined>
interface Info { descriptionurl?: string; thumburl?: string; thumbwidth?: number; thumbheight?: number; width?: number; height?: number; mime?: string; extmetadata?: Meta }
interface Page { title: string; index?: number; missing?: boolean; extract?: string; pageimage?: string; fullurl?: string; pageprops?: { disambiguation?: string }; imageinfo?: Info[] }
type Reply = { query?: { pages?: Page[] } }
const FIELDS = { prop: 'imageinfo', iiprop: 'extmetadata|url|mime|size', iiurlwidth: 960, iiextmetadatafilter: 'Artist|LicenseShortName|LicenseUrl' }
const ask = (host: string, params: Parameters<typeof query>[0]) => load<Reply>(`https://${host}/w/api.php?${query({ action: 'query', format: 'json', formatversion: 2, ...params })}`, { ttl: 86_400, timeout: 6000 })

/** Ohne Lizenz kein Bild. Karten und Logos sind meist PNG oder SVG, Fotos sind JPEG. */
export function toPicture(i?: Info): Partial<Photo> | undefined {
  const license = i?.extmetadata?.LicenseShortName?.value
  if (!i?.thumburl || !license || i.mime !== 'image/jpeg' || (i.width ?? 0) < 700 || (i.width ?? 0) < (i.height ?? 0) * 1.1) return undefined
  const url = i.extmetadata?.LicenseUrl?.value
  return {
    image: i.thumburl, width: i.thumbwidth, height: i.thumbheight, author: i.extmetadata?.Artist ? clean(i.extmetadata.Artist.value).split('\n')[0].slice(0, 80) : undefined,
    license: clean(license), licenseUrl: url && /^https?:/.test(url) ? url : undefined, file: i.descriptionurl,
  }
}

export async function photo(title: string, pic: string | undefined, lang: string): Promise<Photo> {
  const [text, found] = await Promise.all([
    ask('de.wikipedia.org', { redirects: 1, titles: title, prop: 'pageimages|extracts|info|pageprops', piprop: 'name', ppprop: 'disambiguation', exintro: 1, explaintext: 1, exsentences: 2, inprop: 'url' }),
    pic ? ask('commons.wikimedia.org', { ...FIELDS, generator: 'search', gsrnamespace: 6, gsrsearch: `${pic} filetype:bitmap`, gsrlimit: 12, iiextmetadatalanguage: lang }).catch(() => undefined) : undefined,
  ])
  const page = text.query?.pages?.[0]
  const real = page && !page.missing && page.pageprops?.disambiguation === undefined ? page : undefined
  let picture = found?.query?.pages?.sort((a, b) => (a.index ?? 0) - (b.index ?? 0)).map((p) => toPicture(p.imageinfo?.[0])).find(Boolean)
  if (!picture && real?.pageimage) {
    const i = await ask('de.wikipedia.org', { ...FIELDS, titles: `File:${real.pageimage}`, iiextmetadatalanguage: lang }).catch(() => undefined)
    picture = toPicture(i?.query?.pages?.[0]?.imageinfo?.[0])
  }
  if (!real && !picture) throw new UpstreamError('not_found', 'Kein Artikel')
  return { title: real?.title ?? title, page: real?.fullurl, text: real?.extract ? clean(real.extract).slice(0, 420) : undefined, ...picture }
}
