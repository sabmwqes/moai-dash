import { column, panel, row, type LayoutNode } from './layoutTree'

/** 用意してある配置。保存した配置がないときは、画面の大きさに合わせてどれかを使う。 */
export const LAYOUT_PRESETS = {
  /** ふだん用。左右の上段と下段の境目をそろえる */
  standard: {
    label: 'STANDARD',
    layout: row(1,
      column(1, panel('battle', 14), panel('actions', 11)),
      column(1,
        panel('dice', 14),
        column(11,
          row(1, panel('hp_trend'), panel('damage')),
          panel('log'),
        ),
      ),
    ),
  },
  /** グラフを全部出す */
  monitor: {
    label: 'MONITOR',
    layout: row(1,
      column(9, panel('battle', 12), panel('actions', 18), panel('log', 12)),
      column(11,
        panel('dice', 18),
        row(12, panel('forecast'), panel('hp_trend')),
        row(12, panel('damage'), panel('rolls')),
      ),
    ),
  },
  /** 必要な3枚だけを大きく出す。スマホなど小さい画面用 */
  focus: {
    label: 'FOCUS',
    layout: row(1,
      column(11, panel('battle', 7), panel('actions', 12)),
      panel('dice', 9),
    ),
  },
} satisfies Record<string, { label: string; layout: LayoutNode }>

export type LayoutPresetId = keyof typeof LAYOUT_PRESETS

export const LAYOUT_PRESET_IDS = Object.keys(LAYOUT_PRESETS) as LayoutPresetId[]
