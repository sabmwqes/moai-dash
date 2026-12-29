import { useEffect, useRef } from 'react'
import type { LogEntry } from '../../../types/game'
import { ENEMY_MARKERS } from '../../../types/game'
import { OverlayScrollArea } from './OverlayScrollArea'

type Props = {
  log: LogEntry[]
  isVerbose: boolean
}

/** 戦闘ログ。新しいものを上に表示する。 */
export function BattleLog({ log, isVerbose }: Props) {
  const topRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    topRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
  }, [log.length])

  const entries = log
    .map((entry, index) => ({ entry, index }))
    .filter(({ entry }) => isVerbose || !entry.isDetail)
    .reverse()

  return (
    <div className="battle-log">
      <OverlayScrollArea className="battle-log__entries" orientation="vertical">
        <div ref={topRef} />
        {entries.map(({ entry, index }) => (
          <div className={`log-entry${entry.isDetail ? ' log-entry--detail' : ''}`} key={index}>
            <span className="log-entry__turn">T{entry.turn}</span>
            <span>
              {entry.segments.map((seg, j) => {
                if (seg.kind === 'text') return <span key={j}>{seg.text}</span>
                const marker = ENEMY_MARKERS[seg.enemyIndex % ENEMY_MARKERS.length]
                return (
                  <span key={j} className="log-entry__enemy" style={{ color: marker.color }}>
                    <span className="log-entry__marker">{marker.symbol}</span>
                    {seg.name}
                  </span>
                )
              })}
            </span>
          </div>
        ))}
      </OverlayScrollArea>
    </div>
  )
}

type VerboseToggleProps = {
  isVerbose: boolean
  onToggle: () => void
}

/** 詳細表示の切り替え。パネルの見出しの右に置く。 */
export function VerboseToggle({ isVerbose, onToggle }: VerboseToggleProps) {
  return (
    <button
      type="button"
      className={`battle-log__toggle${isVerbose ? ' battle-log__toggle--on' : ''}`}
      aria-pressed={isVerbose}
      onClick={onToggle}
    >
      VERBOSE
    </button>
  )
}
