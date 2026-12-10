/** Small stroke icons used on the keypad and display. Decorative: always aria-hidden. */
const base = {
  xmlns: 'http://www.w3.org/2000/svg',
  fill: 'none',
  stroke: 'currentColor',
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
  'aria-hidden': true,
  focusable: false,
} as const

export function BackspaceIcon() {
  return (
    <svg {...base} viewBox="0 0 24 24" width="22" height="22" strokeWidth="1.8">
      <path d="M9 5h10a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H9l-6-7z" />
      <path d="M12.5 9.5l5 5M17.5 9.5l-5 5" />
    </svg>
  )
}

export function CopyIcon() {
  return (
    <svg {...base} viewBox="0 0 24 24" width="16" height="16" strokeWidth="2">
      <rect x="9" y="9" width="11" height="11" rx="2" />
      <path d="M5 15V6a2 2 0 0 1 2-2h8" />
    </svg>
  )
}

export function CheckIcon() {
  return (
    <svg {...base} viewBox="0 0 24 24" width="16" height="16" strokeWidth="2.2">
      <path d="M5 12.5l4.5 4.5L19 7.5" />
    </svg>
  )
}

export function WarningIcon() {
  return (
    <svg {...base} viewBox="0 0 24 24" width="20" height="20" strokeWidth="2">
      <path d="M12 3.5L2.5 20h19z" />
      <path d="M12 10v4.5M12 17.5v.01" />
    </svg>
  )
}
