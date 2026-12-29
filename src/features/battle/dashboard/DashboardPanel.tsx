import type { CSSProperties, KeyboardEvent, PointerEvent, ReactNode } from 'react'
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
  /** 離した後にも呼ばれる。指が画面の外に出たときなど、離さずに終わった場合の後始末 */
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
              if (event.button !== 0 || !event.isPrimary) return
              event.currentTarget.setPointerCapture(event.pointerId)
            }}
            onPointerMove={(event) => {
              if (event.currentTarget.hasPointerCapture(event.pointerId)) onDrag(event)
            }}
            onPointerUp={onDrop}
            onLostPointerCapture={onCancel}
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
