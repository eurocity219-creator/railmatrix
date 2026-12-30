import '@fontsource-variable/sofia-sans'
import '@fontsource-variable/sofia-sans-condensed'
import './split.css'
import { StrictMode, useEffect, useMemo, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import type { Journey, JourneyList, Station, Trip, TripLeg } from '../../shared/types.ts'
import { localDate, localTime, localToUtc } from '../../server/time.ts'
import { inland, promising, rides, split, type Stop, stopsOf, type Ticket, worst } from './plan.ts'
import { SHOPS } from './rules.ts'

const demo = () => new URLSearchParams(location.search).get('demo') === '1'
async function api<T>(path: string, params: Record<string, string | undefined>): Promise<T> {
  const q = new URLSearchParams(Object.entries(params).filter((e): e is [string, string] => !!e[1]))
  if (demo()) q.set('demo', '1')
  const r = await fetch(`/api/${path}?${q}`)
  if (!r.ok) throw new Error(String(r.status))
  return r.json() as Promise<T>
}
/** Nur Züge: Ein Ticket für die U-Bahn hilft beim Teilen nicht */
const TRAINS = 'fast,long,regional,suburban'
const HERE = Intl.DateTimeFormat().resolvedOptions().timeZone
const hm = (t: string, tz?: string) => localTime(Date.parse(t), tz ?? HERE)
const best = (m: { plan: string; live?: string }) => m.live ?? m.plan
const euro = (n: number) => n.toLocaleString('de-AT', { style: 'currency', currency: 'EUR' })
const amount = (s?: string) => {
  const n = Number((s ?? '').replace(/[^\d.,]/g, '').replace(',', '.'))
  return s && Number.isFinite(n) && n > 0 ? n : undefined
}
const at = (s: Station) => (s.lat ? `${s.lat.toFixed(4)},${s.lon.toFixed(4)}` : undefined)
const P = (name: string, lat: number, lon: number, country: string): Station => ({ id: `stop:${lat.toFixed(4)},${lon.toFixed(4)}`, name, lat, lon, country, kind: 'stop' })
const SAMPLES: [Station, Station][] = [
  [P('Wien Hbf', 48.1851, 16.3778, 'AT'), P('Budapest-Keleti', 47.5002, 19.0839, 'HU')],
  [P('Wien Hbf', 48.1851, 16.3778, 'AT'), P('Praha hl.n.', 50.083, 14.4354, 'CZ')],
  [P('London Euston', 51.5282, -0.1337, 'GB'), P('Manchester Piccadilly', 53.4774, -2.2309, 'GB')],
]

function Field({ label, value, onPick }: { label: string; value?: Station; onPick(s: Station): void }) {
  const [text, setText] = useState(value?.name ?? '')
  const [list, setList] = useState<Station[]>([])
  const [state, setState] = useState<'idle' | 'busy' | 'none' | 'fail'>('idle')
  const box = useRef<HTMLDivElement>(null)
  const typed = useRef(false)
  useEffect(() => { setText(value?.name ?? ''); typed.current = false; setList([]) }, [value])
  useEffect(() => {
    const term = text.trim()
    if (!typed.current || term.length < 2) return setList([])
    let live = true
    const i = setTimeout(() => {
      setState('busy')
      api<Station[]>('stations', { q: term, type: 'stop' }).then((r) => { if (live) { setList(r.slice(0, 6)); setState(r.length ? 'idle' : 'none') } }, () => live && setState('fail'))
    }, 200)
    return () => { live = false; clearTimeout(i) }
  }, [text])
  return (
    <div className="field" ref={box} onBlur={(e) => { if (!box.current?.contains(e.relatedTarget)) { setList([]); if (value) setText(value.name) } }}>
      <label><span>{label}</span><input value={text} placeholder="Bahnhof" autoComplete="off" autoCorrect="off" spellCheck={false} onChange={(e) => { typed.current = true; setText(e.target.value) }} onFocus={(e) => e.target.select()} onKeyDown={(e) => { if (e.key === 'Enter' && list[0]) { e.preventDefault(); onPick(list[0]) } }} /></label>
      {list.length ? <ul className="hits">{list.map((s) => <li key={s.id}><button type="button" onClick={() => onPick(s)}><b>{s.name}</b><small>{[s.region !== s.name && s.region, s.country].filter(Boolean).join(', ')}</small></button></li>)}</ul>
        : typed.current && text.trim().length > 1 && (state === 'none' || state === 'fail') ? <p className="hits is-note">{state === 'none' ? 'Nichts gefunden' : 'Die Fahrplanquelle antwortet gerade nicht'}</p> : null}
    </div>
  )
}

function App() {
  const [from, setFrom] = useState<Station>()
  const [to, setTo] = useState<Station>()
  const [date, setDate] = useState(() => localDate(Date.now() + 14 * 86_400_000, HERE))
  const [time, setTime] = useState('08:00')
  const [found, setFound] = useState<{ list?: Journey[]; busy?: boolean; fail?: string }>({})
  const [pick, setPick] = useState<string>()
  const result = useRef<HTMLElement>(null)
  const search = async (a = from, b = to) => {
    if (!a || !b) return setFound({ fail: 'Wähle Start und Ziel aus der Liste.' })
    setFound({ busy: true })
    setPick(undefined)
    const [y, m, d] = date.split('-').map(Number)
    const [h, mi] = time.split(':').map(Number)
    try {
      const r = await api<JourneyList>('journeys', { from: a.id, fromName: a.name, fromAt: at(a), to: b.id, toName: b.name, toAt: at(b), time: new Date(localToUtc(y, m, d, h, mi, HERE)).toISOString(), modes: TRAINS, lang: 'de' })
      setFound({ list: r.journeys, fail: r.journeys.length ? undefined : 'Keine Verbindung gefunden. Versuch eine andere Zeit.' })
      setTimeout(() => result.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60)
    } catch {
      setFound({ fail: 'Die Fahrplanquelle antwortet gerade nicht. Versuch es gleich nochmal.' })
    }
  }
  const chosen = found.list?.find((j) => j.id === pick)
  return (
    <>
      <header className="top">
        <div className="wrap">
          <h1>Teilstrecke</h1>
          <p>Eine Bahnfahrt, mehrere Tickets: wo sich teilen lässt, was erlaubt ist und was du riskierst.</p>
          <form className="search" onSubmit={(e) => { e.preventDefault(); void search() }}>
            <Field label="Von" value={from} onPick={setFrom} />
            <Field label="Nach" value={to} onPick={setTo} />
            <div className="field"><label><span>Datum</span><input type="date" value={date} onChange={(e) => e.target.value && setDate(e.target.value)} /></label></div>
            <div className="field"><label><span>Ab</span><input type="time" value={time} onChange={(e) => e.target.value && setTime(e.target.value)} /></label></div>
            <button type="submit" disabled={found.busy}>{found.busy ? 'Sucht' : 'Züge zeigen'}</button>
          </form>
          <p className="samples">Beispiele: {SAMPLES.map(([a, b]) => <button key={b.name} type="button" onClick={() => { setFrom(a); setTo(b); void search(a, b) }}>{a.name} – {b.name}</button>)}</p>
          {found.fail ? <p className="fail" role="alert">{found.fail}</p> : null}
        </div>
      </header>
      <main className="wrap" ref={result}>
        {found.list?.length ? (
          <section>
            <h2>Welcher Zug?</h2>
            <ul className="trains">
              {found.list.map((j) => {
                const r = rides(j)
                return (
                  <li key={j.id}>
                    <button type="button" aria-pressed={pick === j.id} onClick={() => setPick(j.id)}>
                      <b>{hm(best(j.dep), r[0]?.calls[0].tz)} – {hm(best(j.arr), r.at(-1)?.calls.at(-1)?.tz)}</b>
                      <span>{r.map((l) => l.line.name).join(', ')}</span>
                      <small>{Math.floor(j.minutes / 60)} h {String(j.minutes % 60).padStart(2, '0')}{r.length > 1 ? `, ${r.length - 1}× umsteigen` : ', direkt'}</small>
                    </button>
                  </li>
                )
              })}
            </ul>
          </section>
        ) : null}
        {chosen ? <Planner key={chosen.id} j={chosen} dest={to!} /> : null}
        <Facts />
      </main>
    </>
  )
}

function Planner({ j, dest }: { j: Journey; dest: Station }) {
  const stops = useMemo(() => stopsOf(j), [j])
  const good = useMemo(() => promising(stops), [stops])
  const [cuts, setCuts] = useState<string[]>(() => {
    const first = stops.find((s) => s.border && !s.change) ?? stops.find((s) => s.change) ?? good[0]
    return first ? [first.key] : []
  })
  const [all, setAll] = useState(false)
  const [prices, setPrices] = useState<Record<string, string>>({})
  const tickets = useMemo(() => split(j, cuts), [j, cuts])
  const state = worst(tickets)
  const whole = amount(prices.whole)
  const parts = tickets.map((t) => amount(prices[`${t.from.name}>${t.to.name}`]))
  const sum = parts.every((p) => p !== undefined) ? parts.reduce<number>((a, b) => a + b!, 0) : undefined
  const list = all || !good.length ? stops : good
  // Der Schnitt, an dem das unzulässige Ticket beginnt oder endet
  const banned = new Set(tickets.flatMap((t) => t.verdicts.filter((v) => v.rule.verdict === 'no').map((v) => v.country)))
  const bad = stops.find((s) => cuts.includes(s.key) && !s.change && !!s.call.country && banned.has(s.call.country))
  const toggle = (k: string) => setCuts((o) => (o.includes(k) ? o.filter((x) => x !== k) : [...o, k]))
  if (!stops.length) return <section><h2>Hier teilen</h2><p>Der Zug hält unterwegs nicht. Diese Fahrt lässt sich nicht teilen.</p></section>
  return (
    <section>
      <h2>Wo teilen?</h2>
      <p className="hint">Tippe auf einen Bahnhof, um das Ticket dort zu trennen.</p>
      <ul className="cuts">
        {list.map((s) => (
          <li key={s.key}><button type="button" aria-pressed={cuts.includes(s.key)} onClick={() => toggle(s.key)}><b>{s.call.name}</b><small>{hm(s.at, s.call.tz)}{s.change ? ', hier steigst du um' : s.border ? ', nächster Halt an der Grenze' : ''}</small></button></li>
        ))}
      </ul>
      {good.length && stops.length > good.length ? <button type="button" className="link" onClick={() => setAll(!all)}>{all ? 'Nur sinnvolle Stellen zeigen' : `Alle ${stops.length} Halte zeigen`}</button> : null}

      <h2>{tickets.length === 1 ? 'Ein Ticket' : `Deine ${tickets.length} Tickets`}</h2>
      <Judgement state={state} count={tickets.length} />
      <ol className="tickets">
        {tickets.map((t, i) => <TicketCard key={t.from.id + t.to.id + i} t={t} n={i + 1} price={prices[`${t.from.name}>${t.to.name}`] ?? ''} onPrice={(v) => setPrices((o) => ({ ...o, [`${t.from.name}>${t.to.name}`]: v }))} />)}
      </ol>
      {state === 'no' && bad ? <RealChange key={bad.key} j={j} stop={bad} dest={dest} /> : null}

      <h2>Lohnt es sich?</h2>
      <p className="hint">Bahnen geben Preise nicht offen weiter. Trag ein, was du in den Shops siehst, wir rechnen.</p>
      <label className="price is-whole"><span>Ein Ticket für die ganze Fahrt</span><input inputMode="decimal" placeholder="0,00" value={prices.whole ?? ''} onChange={(e) => setPrices((o) => ({ ...o, whole: e.target.value }))} /><i>€</i></label>
      {tickets.length > 1 ? <p className="sum"><span>{tickets.length} Tickets zusammen</span><b>{sum === undefined ? 'Preise fehlen' : euro(sum)}</b></p> : null}
      {whole !== undefined && sum !== undefined && tickets.length > 1 ? (
        <p className={`saving ${state === 'no' ? 'is-more' : sum < whole ? 'is-less' : 'is-more'}`}>{state === 'no' ? 'Der Vergleich zählt nicht: Eines der Tickets wäre im selben Zug ungültig.' : sum < whole ? `${euro(whole - sum)} gespart, dafür getrennte Verträge.` : sum === whole ? 'Gleich teuer. Nimm das durchgehende Ticket, es schützt dich besser.' : `${euro(sum - whole)} teurer. Nimm das durchgehende Ticket.`}</p>
      ) : null}
    </section>
  )
}

function Judgement({ state, count }: { state: ReturnType<typeof worst>; count: number }) {
  if (count === 1) return <p className="verdict is-free"><b>Durchgehend geschützt.</b> Verpasst du einen Anschluss, muss die Bahn dich weiterbringen, solange das Ticket ein einziger Vertrag ist.</p>
  if (state === 'no') return <p className="verdict is-no"><b>So nicht.</b> Eines dieser Tickets gilt im selben Zug nicht. Unten stehen Wege, die funktionieren.</p>
  if (state === 'unknown') return <p className="verdict is-unknown"><b>Nicht geprüft.</b> Frag vor dem Kauf nach, ob zwei Tickets im selben Zug gelten.</p>
  if (state === 'yes') return <p className="verdict is-yes"><b>Geht.</b> Bleib sitzen und zeig beide Tickets. Jedes ist ein eigener Vertrag.</p>
  return <p className="verdict is-yes"><b>Geht.</b> Du steigst dort ohnehin um. Verpasst du den Anschluss, musst du das zweite Ticket womöglich neu kaufen.</p>
}

function TicketCard({ t, n, price, onPrice }: { t: Ticket; n: number; price: string; onPrice(v: string): void }) {
  const shops = [...new Map(t.countries.flatMap((c) => SHOPS[c] ?? []).map((s) => [s.name, s])).values()].slice(0, 5)
  return (
    <li className="ticket">
      <div className="ticket-main">
        <p className="ticket-no">Ticket {n}</p>
        <p className="ticket-ends"><b>{t.from.name}</b><b>{t.to.name}</b></p>
        <p className="ticket-train">{hm(t.dep, t.from.tz)} – {hm(t.arr, t.to.tz)}, {t.trains.join(', ')}{t.seated ? ', du sitzt schon im Zug' : ''}</p>
        {t.verdicts.map((v) => (
          <details key={v.country} className={`rule is-${v.rule.verdict}`} open={v.rule.verdict === 'no'}>
            <summary><abbr>{v.country}</abbr>{v.rule.short}</summary>
            <p>{v.rule.text}</p>
            {v.rule.source ? <p><a href={v.rule.source.url} target="_blank" rel="noreferrer">{v.rule.source.name}</a>, gelesen am {v.rule.checked}</p> : null}
          </details>
        ))}
      </div>
      <div className="ticket-stub">
        <label className="price"><span>Preis</span><input inputMode="decimal" placeholder="0,00" value={price} onChange={(e) => onPrice(e.target.value)} aria-label={`Preis für Ticket ${n}`} /><i>€</i></label>
        <p className="shops">{shops.map((s) => <a key={s.name} href={s.url} target="_blank" rel="noreferrer">{s.name}</a>)}</p>
      </div>
    </li>
  )
}

interface Way { j: Journey; at: Stop; trains: TripLeg[]; wait: number; /** Alle Züge bleiben im Land. Nur dann ist ein Inlandsticket sicher gültig. */ inland?: boolean }
/** Der saubere Weg: wirklich aussteigen und nur mit Inlandszügen weiter. An der Grenze fahren oft nur internationale Züge, darum zählen auch die Halte danach. */
function RealChange({ j, stop, dest }: { j: Journey; stop: Stop; dest: Station }) {
  const [s, set] = useState<{ ways?: Way[]; busy?: boolean; fail?: boolean }>({})
  const now = rides(j)[stop.leg]
  const places = stopsOf(j).filter((x) => x.leg === stop.leg && !x.change && x.call.country === stop.call.country && x.at >= stop.at).slice(0, 3)
  const find = async () => {
    set({ busy: true })
    try {
      const land = stop.call.country
      const gates = now.calls.filter((c, i) => c.country === land && (now.calls[i - 1]?.country ?? land) !== land || c.country === land && (now.calls[i + 1]?.country ?? land) !== land).map((c) => c.name)
      const runs = new Map<string, Promise<boolean | undefined>>()
      const check = (l: TripLeg) => {
        // Was schon an der Gattung als international erkennbar ist, braucht keine Abfrage
        if (inland(l, gates) === false) return Promise.resolve(false)
        if (!runs.has(l.tripId)) runs.set(l.tripId, api<Trip>('run', { id: l.tripId }).then((r) => inland(r, gates), () => undefined))
        return runs.get(l.tripId)!
      }
      const all = await Promise.all(places.map(async (p): Promise<Way[]> => {
        const c = p.call
        const ask = (modes: string) => api<JourneyList>('journeys', { from: c.id, fromName: c.name, fromAt: `${c.lat.toFixed(4)},${c.lon.toFixed(4)}`, to: dest.id, toName: dest.name, toAt: at(dest), time: new Date(Date.parse(p.at) + 3 * 60_000).toISOString(), modes, lang: 'de' })
        const judge = (r: JourneyList) => Promise.all(r.journeys.filter((x) => rides(x).length && rides(x).every((l) => l.tripId !== now.tripId && (!l.line.number || l.line.number !== now.line.number))).map(async (x): Promise<Way> => {
          const trains = rides(x)
          const known = await Promise.all(trains.map(check))
          return { j: x, at: p, trains, wait: Math.round((Date.parse(best(trains[0].calls[0].dep!)) - Date.parse(p.at)) / 60_000), inland: known.includes(false) ? false : known.includes(undefined) ? undefined : true }
        }))
        const fast = await judge(await ask(TRAINS))
        // Die schnellsten Verbindungen nutzen oft nur internationale Züge. Dann hilft die Suche im Regionalverkehr.
        return fast.some((w) => w.inland) ? fast : [...fast, ...await judge(await ask('regional,suburban'))]
      }))
      const ways = all.flat().sort((a, b) => Number(b.inland ?? false) - Number(a.inland ?? false) || best(a.j.arr).localeCompare(best(b.j.arr)))
      const seen = new Set<string>()
      const once = ways.filter((w) => { const k = w.at.key + w.trains.map((l) => l.tripId).join(); return w.inland !== false && !seen.has(k) && !!seen.add(k) })
      set({ ways: once.some((w) => w.inland) ? once.filter((w) => w.inland).slice(0, 4) : once.slice(0, 3) })
    } catch {
      set({ fail: true })
    }
  }
  return (
    <div className="ways">
      <h3>So geht es trotzdem</h3>
      <ol>
        <li><b>Internationales Ticket direkt bei der MÁV vergleichen.</b> Die MÁV hat eigene Preise für denselben Zug. Ein Vertrag für die ganze Fahrt. <a href="https://jegy.mav.hu/" target="_blank" rel="noreferrer">Zum MÁV-Shop</a></li>
        <li><b>Unterwegs wirklich umsteigen.</b> Ein ungarisches Inlandsticket gilt im Inlandszug. Bis zum Umstieg brauchst du ein internationales Ticket, und der Anschluss ist dein Risiko.
          {s.ways ? (s.ways.length ? (
            <ul className="onward">{s.ways.map((w) => (
              <li key={w.at.key + w.j.id}><b>{w.at.call.name}, {hm(best(w.trains[0].calls[0].dep!), w.trains[0].calls[0].tz)}</b><span>an {hm(best(w.j.arr), w.trains.at(-1)?.calls.at(-1)?.tz)}, {w.wait} min zum Umsteigen</span><small className={w.inland ? 'is-good' : ''}>{w.trains.map((l) => l.line.name).join(', ')}: {w.inland ? 'Inlandszüge laut Fahrplan' : 'nicht sicher, ob nur Inlandszüge. Frag vor dem Kauf nach.'}</small></li>
            ))}</ul>
          ) : <p>Wir finden dort in den nächsten Stunden keinen reinen Inlandszug ans Ziel. Ein RJX oder EC hilft nicht, dort gilt dieselbe Regel.</p>) : <p><button type="button" className="link" onClick={find} disabled={s.busy}>{s.busy ? 'Sucht' : 'Inlandszüge suchen'}</button>{s.fail ? ' Die Quelle antwortet gerade nicht.' : ''}</p>}
        </li>
      </ol>
    </div>
  )
}

function Facts() {
  return (
    <section className="facts">
      <h2>Was du riskierst</h2>
      <ul>
        <li><b>Zwei Tickets sind meist zwei Verträge.</b> Kommt der erste Zug zu spät und du verpasst den zweiten, muss dich niemand kostenlos weiterbringen. Bleib deshalb im selben Zug, wo das Teilen dort erlaubt ist, oder plane viel Zeit ein.</li>
        <li><b>Der Zug muss am Teilungsbahnhof halten.</b> Hier stehen deshalb nur echte Halte.</li>
        <li><b>Spartickets gelten nur im gebuchten Zug.</b> Buch beide Abschnitte für denselben Zug.</li>
        <li><b>Die EU will das ändern.</b> Seit Mai 2026 liegt ein Vorschlag vor, der Tickets aus einem gemeinsamen Kauf wie ein einziges schützt. Er ist noch nicht beschlossen. <a href="https://transport.ec.europa.eu/news-events/news/one-journey-one-ticket-full-rights-commission-simplifies-europe-wide-travel-booking-and-train-travel-2026-05-13_en" target="_blank" rel="noreferrer">EU-Kommission</a></li>
      </ul>
      <p className="small">Eigenes, nicht kommerzielles Projekt. Keine Rechtsberatung: Es zählen die Bedingungen der jeweiligen Bahn. Fahrpläne von <a href="https://transitous.org/sources/" target="_blank" rel="noreferrer">Transitous</a>.</p>
    </section>
  )
}
createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>)
