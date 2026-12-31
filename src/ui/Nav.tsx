import { useEffect, useRef, useState } from 'react'
import { groups } from '../algorithms/index.ts'
import { AlgorithmIcon } from './AlgorithmIcon.tsx'
import { Icon } from './Icon.tsx'

function Menu({ name, algorithms, current }: (typeof groups)[number] & { current: string }) {
  const button = useRef<HTMLButtonElement>(null)
  const list = useRef<HTMLDivElement>(null)
  const [open, setOpen] = useState(false)
  const id = `menu-${name.toLowerCase().replaceAll(' ', '-')}`

  // A native popover handles outside clicks and Escape. It only needs placing.
  const place = () => {
    const box = button.current!.getBoundingClientRect()
    const width = list.current!.offsetWidth
    list.current!.style.left = `${Math.max(8, Math.min(box.left, window.innerWidth - width - 8))}px`
    list.current!.style.top = `${box.bottom + 4}px`
  }
  useEffect(() => list.current?.hidePopover(), [current])

  return (
    <>
      <button
        ref={button} type="button" popoverTarget={id} aria-expanded={open}
        className={algorithms.some((a) => a.info.slug === current) ? 'current' : undefined}
      >
        {name}
        <Icon name="chevron" />
      </button>
      <div ref={list} id={id} popover="auto" className="menu" onToggle={(e) => { setOpen(e.newState === 'open'); if (e.newState === 'open') place() }}>
        {algorithms.map(({ info: { slug, name } }) => (
          <a key={slug} href={`#/${slug}`} aria-current={slug === current ? 'page' : undefined} onClick={() => list.current?.hidePopover()}><AlgorithmIcon slug={slug} />{name}</a>
        ))}
      </div>
    </>
  )
}

export function Nav({ current }: { current: string }) {
  return (
    <header className="nav">
      <a className="home" href="#/"><img src="./favicon.svg" alt="" /><span>Algorithms</span></a>
      <nav aria-label="Algorithms">
        {groups.map((group) => <Menu key={group.name} {...group} current={current} />)}
      </nav>
    </header>
  )
}
