// ============================================================
// Status effect types and registry
// ============================================================

/** Display template for a status effect. Instance state is in ActiveStatusEffect. */
export type StatusEffectDef = {
  name: string
  icon: string
  color: string
  description: string
  /** value の意味。amount: 効果量 / turns: 残りターン数 */
  valueType: 'amount' | 'turns'
}

/** Single source of truth for all status effect definitions */
export const STATUS_REGISTRY = {
  // ターン終了時に value ダメージ．自然には減らない
  burn: {
    name: 'Burn',
    icon: '🔥',
    color: '#F60',
    description: 'Deals damage equal to its value at the end of every turn.',
    valueType: 'amount',
  },
  // 次のターンだけ有効．プレイヤー：value 個のランダムな出目（2〜8）が凍り，そこへの攻撃が不発になる / 敵：行動個数が value 減る
  freeze: {
    name: 'Freeze',
    icon: '❄️',
    color: '#4FF',
    description: 'Next turn only: freezes that many random sums so your attacks on them fail, or removes that many enemy actions.',
    valueType: 'amount',
  },
  // value × 1%のダメージ増加
  strength: {
    name: 'Strength',
    icon: '⚔️',
    color: '#D44',
    description: 'Increases outgoing damage by 1% per value.',
    valueType: 'amount',
  },
  // value × 1%のダメージ減少（100%まで）
  shield: {
    name: 'Shield',
    icon: '🛡️',
    color: '#33D',
    description: 'Reduces incoming damage by 1% per value, up to 100%.',
    valueType: 'amount',
  },
  // ターン終了時に value 回復． value は半減（切り捨て）して減少．
  regen: {
    name: 'Regen',
    icon: '🌿',
    color: '#8F8',
    description: 'Heals at the end of every turn, then halves its value (rounded down).',
    valueType: 'amount',
  },
  // ターン終了時に value 回復．
  regen_plus: {
    name: 'Regen+',
    icon: '🍏',
    color: '#0B0',
    description: 'Heals at the end of every turn.',
    valueType: 'amount',
  },
  // value が 100 以上でHPが0になる
  radioactive: {
    name: 'Radioactive',
    icon: '☢️',
    color: '#FB4',
    description: 'Causes HP to drop to 0 when its value reaches 100 or more.',
    valueType: 'amount',
  },
  // value ターンの間, 与えるダメージと受けるダメージが2倍
  garlic: {
    name: 'Garlic',
    icon: '🧄',
    color: '#F0F',
    description: 'Doubles both dealt and received damage while active.',
    valueType: 'turns',
  },
  // value ターンの間，受けるダメージが1になる
  carat: {
    name: 'Carat',
    icon: '💎',
    color: '#09F',
    description: 'Limits each hit taken to 1 damage while active.',
    valueType: 'turns',
  },
  // value ターンの間，受けるダメージが0になり，状態異常を受けない
  invincible: {
    name: 'Invincible',
    icon: '⭐',
    color: '#FFD700',
    description: 'Takes no damage and blocks all new status effects while active.',
    valueType: 'turns',
  },
  // ???
  void: {
    name: 'Void',
    icon: '👁️‍🗨️',
    color: '#444',
    description: '???',
    valueType: 'amount',
  },
} satisfies Record<string, StatusEffectDef>

export type StatusEffectId = keyof typeof STATUS_REGISTRY

/** A status effect currently active on a combatant */
export type ActiveStatusEffect = {
  id: StatusEffectId
  value: number
  /**
   * 残りターン型の効果が最初に付いたターン。付いたターンは残りターンを減らさないために使う。
   * 戦闘開始時から持つ効果には付けず、1ターン目から減らす。
   */
  appliedTurn?: number
}
