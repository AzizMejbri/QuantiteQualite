import type { PuzzleVariant } from './puzzle'

export interface WagerOdds {
  readonly multiplier: number
}

export interface WagerResolution {
  readonly won: boolean
  readonly payoutChips: number
}

const VARIANT_ODDS_RANGE: Record<PuzzleVariant, { min: number; max: number }> = {
  classic: { min: 1.5, max: 2 },
  rotate: { min: 1.6, max: 2.3 },
  swap: { min: 1.8, max: 2.6 },
  final: { min: 2, max: 3 },
}

/**
 * The player's historical rate of needing the hint/reset safety net
 * (null with no wager history yet). Feeds the AI dealer's odds below.
 */
export function hintRateFrom(
  wagerWins: number,
  wagerAttempts: number,
): number | null {
  if (wagerAttempts <= 0) {
    return null
  }

  return 1 - wagerWins / wagerAttempts
}

/**
 * The AI dealer's odds for "solve this portal without a hint or a reset".
 * A player who rarely needs help (low hintRate) is a likely winner, so the
 * payout stays modest; a player who often needs help is a long shot, so the
 * multiplier climbs toward the variant's ceiling to compensate - the same
 * way real betting odds reward the less likely outcome. With no history yet
 * the dealer offers the midpoint of the variant's range.
 */
export function computeWagerOdds(
  variant: PuzzleVariant,
  hintRate: number | null,
): WagerOdds {
  const { min, max } = VARIANT_ODDS_RANGE[variant]
  const rate = hintRate ?? 0.5
  return { multiplier: roundToTenth(min + (max - min) * rate) }
}

/**
 * Resolves a wager placed before a puzzle attempt. Losing only costs chips:
 * the puzzle keeps its no-fail-state design, this never blocks progress.
 */
export function resolveWager(
  bet: number,
  usedHint: boolean,
  odds: WagerOdds,
): WagerResolution {
  if (!Number.isInteger(bet) || bet <= 0) {
    throw new Error('A wager must be a positive integer number of chips.')
  }

  if (!usedHint) {
    return { won: true, payoutChips: Math.round(bet * (odds.multiplier - 1)) }
  }

  return { won: false, payoutChips: -bet }
}

function roundToTenth(value: number): number {
  return Math.round(value * 10) / 10
}
