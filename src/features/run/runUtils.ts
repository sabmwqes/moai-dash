import type { Encounter, EnemyData, StatusEffectId } from '../../types/game'

/** その編成に勝ったときに得られる報酬の合計 */
export function sumRewards({ enemies }: Encounter): { gold: number; exp: number } {
  return {
    gold: enemies.reduce((total, enemy) => total + enemy.gold, 0),
    exp: enemies.reduce((total, enemy) => total + enemy.exp, 0),
  }
}

/** 敵を選ぶときの目安。いちばん強い攻撃の威力と、プレイヤーに付けてくる状態異常 */
export function getThreats(enemy: EnemyData): { maxDamage: number; statusIds: StatusEffectId[] } {
  const effects = enemy.actions.flat().flatMap(({ actions }) => actions)
  const damages = effects.map((effect) => (effect.kind === 'damage' ? effect.value : 0))
  const statusIds = effects.flatMap((effect) =>
    effect.kind === 'status' && effect.target !== 'self' ? [effect.statusId] : []
  )
  return { maxDamage: Math.max(0, ...damages), statusIds: [...new Set(statusIds)] }
}
