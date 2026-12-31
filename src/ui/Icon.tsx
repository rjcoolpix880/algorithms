const paths = {
  play: <path d="M4 2.5v11l9.5-5.5z" fill="currentColor" />,
  pause: <path d="M4 2.5h3v11H4zM9 2.5h3v11H9z" fill="currentColor" />,
  step: <path d="M3 2.5v11l7.5-5.5zM11.5 2.5H13v11h-1.5z" fill="currentColor" />,
  end: <path d="M1.5 3v10l5.5-5zM7 3v10l5.5-5zM12.5 3H14v10h-1.5z" fill="currentColor" />,
  restart: <path d="M3 2.5V6h3.5M3.3 6A5.5 5.5 0 1 1 2.6 9" />,
  dice: (
    <>
      <rect x="2" y="2" width="12" height="12" rx="2" />
      <path d="M5.2 5.2h.01M10.8 10.8h.01M8 8h.01" strokeWidth="2" strokeLinecap="round" />
    </>
  ),
  up: <path d="M8 13.5v-11M3.5 7 8 2.5 12.5 7" />,
  down: <path d="M8 2.5v11M3.5 9 8 13.5 12.5 9" />,
  left: <path d="M13.5 8h-11M7 3.5 2.5 8 7 12.5" />,
  right: <path d="M2.5 8h11M9 3.5 13.5 8 9 12.5" />,
  chevron: <path d="m4 6 4 4 4-4" />,
  external: <path d="M6 3H3v10h10v-3M9 2.5h4.5V7M13.5 2.5 7.5 8.5" />,
}
export type IconName = keyof typeof paths

export function Icon({ name }: { name: IconName }) {
  return (
    <svg className="icon" viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" aria-hidden="true">
      {paths[name]}
    </svg>
  )
}
