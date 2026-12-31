import type { PanelId } from './panelRegistry'

/** 上のバーにある、パネルを出し入れするボタンの id */
export function getToggleId(id: PanelId): string {
  return `dash-toggle-${id}`
}
