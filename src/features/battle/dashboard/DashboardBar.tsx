import type { ReactNode } from 'react'
import { DashIcon, LayoutIcon } from './DashIcon'
import { LAYOUT_PRESETS, LAYOUT_PRESET_IDS } from './layoutPresets'
import { listPanelIds, type LayoutNode } from './layoutTree'
import { PANEL_IDS, getPanelDef, type PanelId } from './panelRegistry'
import { getToggleId } from './toggleId'

type Props = {
  isEditing: boolean
  status: ReactNode
  layout: LayoutNode
  /** 今の配置に、読める大きさで追加できるか */
  canAdd: (id: PanelId) => boolean
  onTogglePanel: (id: PanelId) => void
  onSelectPreset: (layout: LayoutNode) => void
  onToggleEditing: () => void
}

/** 画面上部のバー。ふだんは進行状況、編集中はパネルの出し入れと配置の選択に切り替わる。 */
export function DashboardBar({
  isEditing,
  status,
  layout,
  canAdd,
  onTogglePanel,
  onSelectPreset,
  onToggleEditing,
}: Props) {
  const visibleIds = listPanelIds(layout)

  return (
    <div className="dash-bar">
      {isEditing ? (
        <div className="dash-bar__tools">
          <div className="dash-bar__group" role="group" aria-label="Panels">
            {PANEL_IDS.filter((id) => !getPanelDef(id).isRequired).map((id) => {
              const { title, icon } = getPanelDef(id)
              const isVisible = visibleIds.includes(id)
              const isDisabled = !isVisible && !canAdd(id)
              return (
                <button
                  type="button"
                  className={`dash-bar__button${isVisible ? ' dash-bar__button--on' : ''}`}
                  id={getToggleId(id)}
                  aria-label={title}
                  aria-pressed={isVisible}
                  disabled={isDisabled}
                  title={isDisabled ? `${title}: No space left. Remove another panel first.` : title}
                  onClick={() => onTogglePanel(id)}
                  key={id}
                >
                  {icon && <DashIcon name={icon} />}
                  <span className="dash-bar__label">{title}</span>
                </button>
              )
            })}
          </div>
          <div className="dash-bar__group" role="group" aria-label="Presets">
            {LAYOUT_PRESET_IDS.map((id) => {
              const preset = LAYOUT_PRESETS[id]
              const isCurrent = JSON.stringify(layout) === JSON.stringify(preset.layout)
              return (
                <button
                  type="button"
                  className={`dash-bar__button${isCurrent ? ' dash-bar__button--on' : ''}`}
                  aria-label={preset.label}
                  aria-pressed={isCurrent}
                  title={preset.label}
                  onClick={() => onSelectPreset(preset.layout)}
                  key={id}
                >
                  <LayoutIcon layout={preset.layout} />
                  <span className="dash-bar__label">{preset.label}</span>
                </button>
              )
            })}
          </div>
        </div>
      ) : status}
      <button
        type="button"
        className={`dash-bar__edit${isEditing ? ' dash-bar__edit--on' : ''}`}
        aria-pressed={isEditing}
        onClick={onToggleEditing}
      >
        <DashIcon name={isEditing ? 'done' : 'edit'} />
        {isEditing ? 'DONE' : 'EDIT'}
      </button>
    </div>
  )
}
