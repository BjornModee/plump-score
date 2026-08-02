export type PlayerId = string;

export type MissScoring = 'plump' | 'minus';

/** How a made bid pays: 10 + tricks, or 10 per trick (bid 3 → 30). */
export type ExactScoring = 'plus' | 'times';

/** How the card ladder is built from the starting card count. */
export type LadderMode = 'down' | 'downUp';

/**
 * The house default: down to a single card and back up again. One constant so
 * the setup screen and createGame cannot drift into disagreeing about it.
 */
export const DEFAULT_LADDER_MODE: LadderMode = 'downUp';

export type Variant = {
  /** How a made bid above zero is paid. */
  exactScoring: ExactScoring;
  /** Points for a successful zero bid. */
  zeroBidPoints: number;
  /** What happens when a bid is missed. */
  missScoring: MissScoring;
  /** Points deducted per trick off, when missScoring = 'minus'. */
  minusPerTrick: number;
  /** Card count per round, e.g. [10, 9, ..., 1]. */
  ladder: number[];
  /** Warn (never block) when the bids sum to the round's card count. */
  dealerRuleWarning: boolean;
};

export type Player = { id: PlayerId; name: string };

export type Entry = { bid: number | null; tricks: number | null };

export type Round = {
  cardCount: number;
  dealerIndex: number;
  entries: Record<PlayerId, Entry>;
};

export type Phase = 'setup' | 'bidding' | 'result' | 'finished';

export type Game = {
  id: string;
  createdAt: number;
  updatedAt: number;
  players: Player[];
  variant: Variant;
  rounds: Round[];
  currentRound: number;
  phase: Phase;
};

export const DEFAULT_VARIANT: Omit<Variant, 'ladder'> = {
  exactScoring: 'plus',
  zeroBidPoints: 10,
  missScoring: 'plump',
  minusPerTrick: 3,
  dealerRuleWarning: false,
};
