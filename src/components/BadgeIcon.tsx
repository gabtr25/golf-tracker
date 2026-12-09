import type { BadgeIconKey } from '../lib/badges'

/** Icônes des badges : traits simples (stroke), 24×24. */
const PATHS: Record<BadgeIconKey, React.ReactNode> = {
  card: (
    <>
      <rect x="4" y="3" width="16" height="18" rx="2" />
      <path d="M8 8h8M8 12h8M8 16h4m4 0 1 1 2-2" />
    </>
  ),
  target: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <circle cx="12" cy="12" r="4.5" />
      <circle cx="12" cy="12" r="1" />
    </>
  ),
  bird: <path d="M3 13c3 0 5-2 6-5 1 3 3 4 6 4l6-3-3 5c-1 3-4 5-8 5-3 0-6-2-7-6Zm12-4h.01" />,
  eagle: <path d="M2 9c4 0 6 1 8 3 1-4 4-7 9-7-1 3-2 5-4 6l5 1-5 3c-1 3-4 5-8 5l2-4c-3 0-5-2-7-7Z" />,
  ace: (
    <>
      <path d="M8 21V4l9 4-9 4" />
      <circle cx="17" cy="19" r="2" />
      <path d="M3 21h10" />
    </>
  ),
  shield: <path d="M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6l-8-3Zm-3.5 9 2.5 2.5 4.5-5" />,
  heart: <path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10Z" />,
  trophy: (
    <path d="M8 4h8v5a4 4 0 0 1-8 0V4Zm0 2H4v2a3 3 0 0 0 4 2.8M16 6h4v2a3 3 0 0 1-4 2.8M12 13v4m-4 4h8m-6-4h4" />
  ),
  trend: <path d="M3 17l6-6 4 4 8-8m0 0h-6m6 0v6" />,
  compass: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="m15.5 8.5-2 5-5 2 2-5 5-2Z" />
    </>
  ),
  home: <path d="M3 10.5 12 3l9 7.5M5 9v11h14V9M10 20v-5h4v5" />,
  umbrella: <path d="M12 3a9 9 0 0 1 9 9H3a9 9 0 0 1 9-9Zm0 9v7a2 2 0 0 1-4 0" />,
  shoe: <path d="M3 16V8l4 1 2 3 5 1c4 .7 7 2 7 4v1H3Zm0 0v2h18M10 12l1-2m2 2.5 1-2" />,
  ghost: <path d="M6 20V10a6 6 0 0 1 12 0v10l-2-1.5L14 20l-2-1.5L10 20l-2-1.5L6 20Zm3.5-9.5h.01m5 0h.01" />,
  putter: (
    <>
      <path d="M16 3 9 17h-4v3h7l1-3" />
      <circle cx="18" cy="19" r="2" />
    </>
  ),
  clock: (
    <>
      <circle cx="12" cy="13" r="8" />
      <path d="M12 9v4l3 2M9 2h6" />
    </>
  ),
  sprout: <path d="M12 21v-8m0 0c0-4 3-7 8-7 0 4-3 7-8 7Zm0 0c0-3-2-5-6-5 0 3 2 5 6 5ZM6 21h12" />,
}

export function BadgeIcon({
  icon,
  size = 32,
  className = '',
}: {
  icon: BadgeIconKey
  size?: number
  className?: string
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.7}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      className={className}
    >
      {PATHS[icon]}
    </svg>
  )
}

/** Médaillon rond : couleur pleine si débloqué, grisé sinon. */
export function BadgeMedal({
  icon,
  unlocked,
  size = 'md',
}: {
  icon: BadgeIconKey
  unlocked: boolean
  size?: 'sm' | 'md' | 'lg'
}) {
  const dim = size === 'lg' ? 'h-24 w-24' : size === 'sm' ? 'h-12 w-12' : 'h-16 w-16'
  const iconSize = size === 'lg' ? 52 : size === 'sm' ? 26 : 34
  return (
    <span
      className={`flex shrink-0 items-center justify-center rounded-full border-2 ${dim} ${
        unlocked ? 'border-yellow-dark bg-yellow text-green-dark' : 'border-dashed border-line bg-page text-ink-2/60'
      }`}
    >
      <BadgeIcon icon={icon} size={iconSize} />
    </span>
  )
}
