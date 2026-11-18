import React, { useEffect, useState } from 'react'
import { Minus, Square, X } from 'lucide-react'
import { DawnMark } from './DawnMark'

export function TitleBar({ section }: { section: string }): React.ReactElement {
  const [maximized, setMaximized] = useState(false)

  useEffect(() => window.dawn.onMaximized(setMaximized), [])

  return (
    <div className="titlebar">
      <div className="titlebar-brand">
        <DawnMark size={26} />
        <div>
          <span className="brand-name">破晓</span>
          <span className="brand-en">DAWN STUDIO</span>
        </div>
      </div>
      <div className="titlebar-center">
        <span className="titlebar-divider" />
        <span className="titlebar-section">{section}</span>
      </div>
      <div className="window-controls">
        <button className="window-btn" onClick={() => window.dawn.minimize()} title="最小化" aria-label="最小化">
          <Minus size={15} />
        </button>
        <button
          className="window-btn"
          onClick={async () => setMaximized(await window.dawn.toggleMaximize())}
          title={maximized ? '还原' : '最大化'}
          aria-label={maximized ? '还原' : '最大化'}
        >
          <Square size={12} />
        </button>
        <button className="window-btn window-close" onClick={() => window.dawn.close()} title="关闭" aria-label="关闭">
          <X size={16} />
        </button>
      </div>
    </div>
  )
}
