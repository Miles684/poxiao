import React from 'react'

export function DawnMark({ size = 28 }: { size?: number }): React.ReactElement {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" fill="none" aria-hidden="true">
      <rect x="1" y="1" width="46" height="46" rx="11" fill="#111C24" stroke="rgba(210,164,101,.45)" />
      <circle cx="24" cy="30" r="10.5" fill="#C45632" />
      <rect x="9" y="30" width="30" height="10" fill="#111C24" />
      <path d="M12 30H36" stroke="#E7D3AE" strokeWidth="1.3" strokeLinecap="round" />
      <path d="M24 12.5V8" stroke="#D9A15D" strokeWidth="1.4" strokeLinecap="round" />
      <path d="M17.5 16.6L15 13.6" stroke="#D9A15D" strokeWidth="1.3" strokeLinecap="round" />
      <path d="M30.5 16.6L33 13.6" stroke="#D9A15D" strokeWidth="1.3" strokeLinecap="round" />
      <path d="M10 36.5C16 41 32 41 38 36.5" stroke="rgba(210,164,101,.35)" strokeWidth="1" />
    </svg>
  )
}
