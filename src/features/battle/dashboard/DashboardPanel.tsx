import { useState, type CSSProperties, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react'
import { DashIcon } from './DashIcon'
import type { PanelFit } from './panelFit'

type Props = {
  title: string
  aside: ReactNode
  fit: PanelFit
  style: CSSProperties
  isEditing: boolean
  isDragging: boolean
  /** 外せないパネルでは null */
  onRemove: (() => void) | null
  onDrag: (event: PointerEvent) => void
  onDrop: () => void
  onCancel: () => void
  onKeyDown: (event: KeyboardEvent) => void
  children: ReactNode
}

/** パネル1枚分の枠と見出し。編集中は中身の操作を止め、全体をつかんで動かせるようにする。 */
export function DashboardPanel({
  title,
  aside,
  fit,
  style,
  isEditing,
  isDragging,
  onRemove,
  onDrag,
  onDrop,
  onCancel,
  onKeyDown,
  children,
}: Props) {
  const [isGrabbed, setIsGrabbed] = useState(false)

  return (
    <section
      className={`battle-panel${isDragging ? ' battle-panel--dragging' : ''}`}
      style={style}
      aria-label={title}
    >
      <header className="battle-panel__header">
        <h2 className="battle-panel__title">{title}</h2>
        {!isEditing && aside}
      </header>
      {/* 見出しの大きさは全パネルで共通にし、中身だけを拡大する */}
      <div
        className="battle-panel__body"
        data-density={fit.density}
        style={{
          zoom: fit.scale,
          // 拡大しても左右の余白は変えず、中身の端を見出しの端にそろえる
          '--battle-panel-padding': `${1 / fit.scale}rem`,
        } as CSSProperties}
        inert={isEditing}
      >
        {children}
      </div>

      {isEditing && (
        <>
          <button
            type="button"
            className="battle-panel__grip"
            aria-label={`Move ${title}`}
            onPointerDown={(event) => {
              if (event.button !== 0) return
              event.currentTarget.setPointerCapture(event.pointerId)
              setIsGrabbed(true)
            }}
            onPointerMove={(event) => isGrabbed && onDrag(event)}
            onPointerUp={() => {
              setIsGrabbed(false)
              onDrop()
            }}
            onPointerCancel={() => {
              setIsGrabbed(false)
              onCancel()
            }}
            onKeyDown={onKeyDown}
          />
          {onRemove && (
            <button
              type="button"
              className="battle-panel__remove"
              aria-label={`Remove ${title}`}
              onClick={onRemove}
            >
              <DashIcon name="close" />
            </button>
          )}
        </>
      )}
    </section>
  )
}
