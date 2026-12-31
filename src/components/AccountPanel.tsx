import { type FormEvent, useState, useSyncExternalStore } from 'react'
import { account, create, login, remove, sync } from '../lib/account.ts'
import { clock } from '../lib/format.ts'
import { type Key, useT } from '../lib/i18n.ts'
import { settings } from '../lib/store.ts'
import { tap } from '../lib/touch.ts'
import { Icon } from './icons.tsx'
import { Sheet } from './ui.tsx'

export function AccountPanel() {
  const t = useT()
  const { a } = useSyncExternalStore(account.subscribe, account.get)
  const { demo } = useSyncExternalStore(settings.subscribe, settings.get)
  const [sheet, setSheet] = useState<'new' | 'in' | 'key' | 'mine'>()
  const [name, setName] = useState('')
  const [key, setKey] = useState('')
  const [note, setNote] = useState<Key>()
  const [busy, setBusy] = useState(false)
  const [sure, setSure] = useState<'out' | 'delete'>()
  const [copied, setCopied] = useState(false)
  if (demo) return null
  const close = () => { setSheet(undefined); setNote(undefined); setSure(undefined); setKey('') }
  const run = async (job: () => Promise<void>) => { setBusy(true); setNote(undefined); await job(); setBusy(false) }
  const submitNew = (e: FormEvent) => {
    e.preventDefault()
    void run(async () => { if (await create(name.trim() || 'RailMatrix')) { tap(true); setSheet('key') } else setNote('accountBusy') })
  }
  const submitIn = (e: FormEvent) => {
    e.preventDefault()
    void run(async () => {
      const r = await login(key)
      if (r === 'ok') { tap(true); close() } else setNote(r === 'none' ? 'accountNone' : r === 'bad' ? 'accountBad' : 'accountBusy')
    })
  }
  const copy = async () => {
    try { await navigator.clipboard.writeText(a!.key); setCopied(true); setTimeout(() => setCopied(false), 2000) } catch { /* dann eben von Hand */ }
  }
  return (
    <section className="account">
      <h2 className="list-title">{t('account')}</h2>
      {a ? (
        <button type="button" className="account-row" onClick={() => setSheet('mine')}><i className="avatar" aria-hidden="true">{a.name.slice(0, 1).toUpperCase()}</i><span><b>{a.name}</b><small className={a.error ? 'is-bad' : ''}>{t(a.error === 'gone' ? 'accountGone' : a.error === 'offline' ? 'errOffline' : a.error ? 'accountBusy' : a.synced ? 'accountSynced' : 'accountSyncing', { t: a.synced ? clock(a.synced) : '' })}</small></span><Icon name="next" size={18} /></button>
      ) : (
        <>
          <p className="block-sub">{t('accountHint')}</p>
          <div className="row-gap"><button type="button" className="button is-main" onClick={() => setSheet('new')}>{t('accountNew')}</button><button type="button" className="button is-quiet" onClick={() => setSheet('in')}>{t('accountHave')}</button></div>
        </>
      )}
      {sheet === 'new' ? (
        <Sheet title={t('accountNew')} onClose={close}>
          <form className="account-form" onSubmit={submitNew}>
            <label className="pick"><span>{t('accountName')}</span><input value={name} maxLength={40} autoComplete="nickname" onChange={(e) => setName(e.target.value)} /></label>
            <p className="block-sub">{t('accountSafe')}</p>
            {note ? <p className="stale" role="alert">{t(note)}</p> : null}
            <button className="button is-main" disabled={busy}>{t('accountNew')}</button>
          </form>
        </Sheet>
      ) : null}
      {sheet === 'in' ? (
        <Sheet title={t('accountLogin')} onClose={close}>
          <form className="account-form" onSubmit={submitIn}>
            <label className="pick"><span>{t('accountKey')}</span><input value={key} autoComplete="current-password" autoCapitalize="characters" spellCheck={false} placeholder="XXXX-XXXX-XXXX-XXXX-XXXX-XXXX" onChange={(e) => setKey(e.target.value)} /></label>
            {note ? <p className="stale" role="alert">{t(note)}</p> : null}
            <button className="button is-main" disabled={busy || !key.trim()}>{t('accountLogin')}</button>
          </form>
        </Sheet>
      ) : null}
      {(sheet === 'key' || sheet === 'mine') && a ? (
        <Sheet title={sheet === 'key' ? t('accountKey') : a.name} onClose={close}>
          <div className="account-form">
            {sheet === 'mine' && sure !== undefined ? null : <>
              <p className="block-sub">{t('accountKeyHint')}</p>
              <details className="key-box" open={sheet === 'key'}><summary>{t('accountShow')}</summary><code>{a.key}</code></details>
              <button type="button" className="button" onClick={copy}><Icon name={copied ? 'check' : 'share'} size={18} />{t(copied ? 'accountCopied' : 'accountCopy')}</button>
            </>}
            {sheet === 'key' ? <button type="button" className="button is-main" onClick={close}>{t('accountSaved')}</button> : (
              <>
                {sure ? <p>{t(sure === 'out' ? 'accountOutHint' : 'accountDeleteHint')}</p> : <button type="button" className="button is-quiet" onClick={() => void sync()}><Icon name="reload" size={18} />{t('accountSynced', { t: a.synced ? clock(a.synced) : '–' })}</button>}
                {note ? <p className="stale" role="alert">{t(note)}</p> : null}
                <div className="row-gap">
                  {sure !== 'delete' ? <button type="button" className="button is-quiet" onClick={() => (sure === 'out' ? (account.set({ a: undefined }), close()) : setSure('out'))}>{t('accountOut')}{sure ? ` – ${t('really')}` : ''}</button> : null}
                  {sure !== 'out' ? <button type="button" className="button is-quiet is-bad" disabled={busy} onClick={() => (sure === 'delete' ? void run(async () => { if (await remove()) close(); else setNote('accountBusy') }) : setSure('delete'))}>{t('accountDelete')}{sure ? ` – ${t('really')}` : ''}</button> : null}
                  {sure ? <button type="button" className="button is-quiet" onClick={() => setSure(undefined)}>{t('back')}</button> : null}
                </div>
              </>
            )}
          </div>
        </Sheet>
      ) : null}
    </section>
  )
}
