import { useEffect, useState } from 'react'
import { algorithms } from './algorithms/index.ts'
import { Nav } from './ui/Nav.tsx'

const currentSlug = () => location.hash.replace(/^#\/?/, '')

export function App() {
  const [slug, setSlug] = useState(currentSlug)
  useEffect(() => {
    const update = () => {
      setSlug(currentSlug())
      window.scrollTo(0, 0)
    }
    window.addEventListener('hashchange', update)
    return () => window.removeEventListener('hashchange', update)
  }, [])

  const { info, Page } = algorithms.find((a) => a.info.slug === slug) ?? algorithms[0]
  useEffect(() => {
    document.title = `${info.name} · Algorithms`
  }, [info])

  return (
    <>
      <Nav current={info.slug} />
      <Page key={info.slug} />
    </>
  )
}
