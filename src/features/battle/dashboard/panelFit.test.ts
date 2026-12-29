import { describe, expect, it } from 'vitest'
import { fitPanel, getMinPanelSize } from './panelFit'
import { PANEL_IDS, getPanelDef } from './panelRegistry'

describe('パネルの大きさと中身', () => {
  it('小さいと簡略表示になり、大きいと中身ごと拡大する', () => {
    expect(fitPanel('battle', { width: 32, height: 24 })).toEqual({ density: 'full', scale: 1 })
    expect(fitPanel('battle', { width: 32, height: 12 }).density).toBe('compact')
    expect(fitPanel('battle', { width: 60, height: 44 }).scale).toBeGreaterThan(1.5)
  })

  it('グラフとログは、広げてもしばらくは文字の大きさを変えない', () => {
    const { full, roomy } = getPanelDef('log')
    expect(fitPanel('log', { width: full.width * 1.5, height: full.height * 1.5 + 2 }).scale).toBe(1)
    expect(fitPanel('log', { width: roomy!.width * 1.5 + 1, height: roomy!.height * 1.5 + 3 }).scale).toBe(1.5)
  })

  it('最小の大きさなら下限の拡大率になり、それより小さいと中身が入るまで縮む', () => {
    for (const id of PANEL_IDS) {
      const { width, height } = getMinPanelSize(id)
      expect(fitPanel(id, { width: width + 0.01, height: height + 0.01 }).scale).toBe(0.85)
      expect(fitPanel(id, { width: width * 0.7, height }).scale).toBeLessThan(0.7)
    }
  })
})
