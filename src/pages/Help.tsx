/** Zugfahren in neun Schritten, für alle, die es noch nie gemacht haben */
import { Icon, type IconName } from '../components/icons.tsx'
import { BackButton } from '../components/ui.tsx'
import { type Key, useT } from '../lib/i18n.ts'

const STEPS: [IconName, Key, Key][] = [['tag', 'hp6', 'hp6t'], ['board', 'hp1', 'hp1t'], ['pin', 'hp2', 'hp2t'], ['split', 'hp3', 'hp3t'], ['train', 'hp4', 'hp4t'], ['seat', 'hp5', 'hp5t'], ['bag', 'hp7', 'hp7t'], ['swap', 'hp8', 'hp8t'], ['clock', 'hp9', 'hp9t']]
export function HelpPage() {
  const t = useT()
  return (
    <div className="page help-page">
      <header className="bar is-blue"><BackButton /><h1 className="bar-title"><b>{t('stHelp')}</b></h1></header>
      <div className="gutter">
        <p className="help-lead">{t('stHelpText')}</p>
        <ol className="help">{STEPS.map(([icon, a, b]) => <li key={a}><i><Icon name={icon} size={24} /></i><div><h2>{t(a)}</h2><p>{t(b)}</p></div></li>)}</ol>
        <a className="button is-main" href="#/">{t('search')}</a>
      </div>
    </div>
  )
}
