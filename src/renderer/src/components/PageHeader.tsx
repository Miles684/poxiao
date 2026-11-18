import React from 'react'

export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
  compact
}: {
  eyebrow?: string
  title: string
  description?: string
  actions?: React.ReactNode
  compact?: boolean
}): React.ReactElement {
  return (
    <header className={compact ? 'page-header page-header-compact' : 'page-header'}>
      <div className="page-header-copy">
        {eyebrow ? <span className="eyebrow">{eyebrow}</span> : null}
        <h1>{title}</h1>
        {description ? <p>{description}</p> : null}
      </div>
      {actions ? <div className="page-actions">{actions}</div> : null}
    </header>
  )
}
