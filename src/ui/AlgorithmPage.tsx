import type { ReactNode } from 'react'
import { AlgorithmIcon } from './AlgorithmIcon.tsx'
import { Icon } from './Icon.tsx'

export type ReadingLink = { title: string; source: string; url: string }

/** Everything the shared page template needs to describe one algorithm. */
export type AlgorithmInfo = {
  slug: string
  name: string
  summary: string
  steps: { title: string; text: string }[]
  /** Things to look for, each tied to a setting on the page. */
  tryThis: { title: string; text: string }[]
  wikipedia: ReadingLink
  links: ReadingLink[]
}

type Props = {
  info: AlgorithmInfo
  stage: ReactNode
  /** Playback buttons or captions under the visual. */
  transport: ReactNode
  controls: ReactNode
}

export function AlgorithmPage({ info, stage, transport, controls }: Props) {
  return (
    <main>
      <div className="workbench">
        <section className="stage" aria-label="Visualization">
          {stage}
          <div className="transport">{transport}</div>
        </section>
        <aside className="panel" aria-label="Settings">
          <header>
            <h1><AlgorithmIcon slug={info.slug} size={27} />{info.name}</h1>
            <p>{info.summary}</p>
          </header>
          {controls}
        </aside>
      </div>
      <div className="notes">
        <section>
          <h2>How it works</h2>
          <ol className="steps">
            {info.steps.map((s) => <li key={s.title}><h3>{s.title}</h3><p>{s.text}</p></li>)}
          </ol>
        </section>
        <section>
          <h2>Try this</h2>
          <ul className="tries">
            {info.tryThis.map((t) => <li key={t.title}><h3>{t.title}</h3><p>{t.text}</p></li>)}
          </ul>
        </section>
        <section>
          <h2>Read more</h2>
          <ul className="links">
            {[info.wikipedia, ...info.links].map((l) => (
              <li key={l.url}>
                <a href={l.url} target="_blank" rel="noreferrer">
                  <span>{l.title}</span>
                  <small>{l.source}</small>
                  <Icon name="external" />
                </a>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </main>
  )
}
