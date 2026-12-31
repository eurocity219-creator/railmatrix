/** Bild und kurzer Text aus der deutschen Wikipedia, mit Urheber und Lizenz. */
import type { Photo } from '../shared/types.ts'
import { clean } from './motis.ts'
import { load, query, UpstreamError } from './http.ts'

interface Page { title: string; missing?: boolean; extract?: string; thumbnail?: { source: string; width: number; height: number }; pageimage?: string; fullurl?: string }
interface Info { imageinfo?: { descriptionurl?: string; extmetadata?: Record<string, { value: string } | undefined> }[]; missing?: boolean }

export async function photo(title: string, lang: string): Promise<Photo> {
  const wiki = 'https://de.wikipedia.org/w/api.php'
  const r = await load<{ query?: { pages?: Page[] } }>(`${wiki}?${query({
    action: 'query', format: 'json', formatversion: 2, redirects: 1, titles: title, prop: 'pageimages|extracts|info', piprop: 'thumbnail|name', pithumbsize: 960, exintro: 1, explaintext: 1, exsentences: 2, inprop: 'url',
  })}`, { ttl: 86_400, timeout: 6000 })
  const page = r.query?.pages?.[0]
  if (!page || page.missing) throw new UpstreamError('not_found', 'Kein Artikel')
  const out: Photo = { title: page.title, page: page.fullurl ?? `https://de.wikipedia.org/wiki/${encodeURIComponent(page.title)}`, text: page.extract ? clean(page.extract).slice(0, 420) : undefined }
  if (!page.thumbnail || !page.pageimage || /\.svg$/i.test(page.pageimage)) return out
  // Ohne Urheber und Lizenz wird kein Bild gezeigt
  const i = await load<{ query?: { pages?: Info[] } }>(`${wiki}?${query({ action: 'query', format: 'json', formatversion: 2, titles: `File:${page.pageimage}`, prop: 'imageinfo', iiprop: 'extmetadata|url', iiextmetadatafilter: 'Artist|LicenseShortName|LicenseUrl|Credit', iiextmetadatalanguage: lang })}`, { ttl: 86_400, timeout: 6000 }).catch(() => undefined)
  const info = i?.query?.pages?.[0]?.imageinfo?.[0]
  const meta = info?.extmetadata
  const license = meta?.LicenseShortName?.value
  if (!license) return out
  return { ...out, image: page.thumbnail.source, width: page.thumbnail.width, height: page.thumbnail.height, author: meta?.Artist ? clean(meta.Artist.value).split('\n')[0].slice(0, 80) : undefined, license: clean(license), licenseUrl: meta?.LicenseUrl?.value?.startsWith('http') ? meta.LicenseUrl.value : undefined, file: info?.descriptionurl }
}
