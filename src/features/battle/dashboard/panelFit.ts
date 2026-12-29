import { getPanelDef, type PanelId, type Size } from './panelRegistry'

/** 見出しの高さと枠線の分。中身の大きさは、パネル全体からこれを引いたもの（rem） */
export const PANEL_HEADER_HEIGHT = 1.75
const PANEL_FRAME = { width: 0.25, height: PANEL_HEADER_HEIGHT + 0.25 }

/**
 * 中身の拡大率。段階を決めておき、隣り合うパネルの文字が
 * 「ちょっとだけ違う大きさ」にならないようにする。
 */
const SCALE_STEPS = [0.85, 1, 1.15, 1.3, 1.5, 1.75, 2]
const MIN_SCALE = SCALE_STEPS[0]

export type PanelFit = { density: 'full' | 'compact'; scale: number }

/** パネルの大きさ（rem）から、簡略表示にするかどうかと、中身の拡大率を決める。 */
export function fitPanel(id: PanelId, size: Size): PanelFit {
  const { full, compact, roomy } = getPanelDef(id)
  const isCompact = compact !== undefined && getScale(size, full) < 1
  const scale = getScale(size, isCompact ? compact : full)
  return {
    density: isCompact ? 'compact' : 'full',
    scale: snapScale(roomy && scale > 1 ? Math.max(1, getScale(size, roomy)) : scale),
  }
}

/** これより小さくすると中身が読めなくなる大きさ（rem） */
export function getMinPanelSize(id: PanelId): Size {
  const { full, compact } = getPanelDef(id)
  const base = compact ?? full
  return {
    width: base.width * MIN_SCALE + PANEL_FRAME.width,
    height: base.height * MIN_SCALE + PANEL_FRAME.height,
  }
}

function getScale(size: Size, content: Size): number {
  return Math.min(
    (size.width - PANEL_FRAME.width) / content.width,
    (size.height - PANEL_FRAME.height) / content.height,
  )
}

function snapScale(scale: number): number {
  // 画面が小さすぎて下限を割るときは、文字が切れないことを優先し、入る大きさまで縮める
  return SCALE_STEPS.findLast((step) => step <= scale) ?? Math.max(0.1, scale)
}
