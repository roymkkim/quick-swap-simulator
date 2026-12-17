export interface Trade {
  side: 'buy' | 'sell';
  usd: number;
}

export interface PricePoint {
  /** Seconds since the epoch. */
  time: number;
  price: number;
}

/**
 * A stretch of trading. The price rests while quiet, and moves in one quick
 * push when buyers or sellers pile in.
 */
interface Phase {
  seconds: number;
  /** Total change over the phase, as a share of the price. */
  move: number;
}

const QUIET_TRADES = 2.6;
const RUSH_TRADES = 11;
/** Quiet trades at least this large still nudge the price a little. */
const NUDGE_USD = 300;
const NUDGE = 0.0012;

const quiet = (seconds: number): Phase => ({ seconds, move: 0 });
const rush = (seconds: number, move: number): Phase => ({ seconds, move });

/** Opens with a climb, so the chart shows what it is for right away. */
const OPENING: Phase[] = [
  quiet(3.5),
  rush(1.6, 0.2),
  quiet(8),
  rush(1.1, -0.06),
  quiet(7),
  rush(1.9, 0.3),
  quiet(10),
  rush(1.3, -0.13),
  quiet(8),
];

const SAMPLE_SECONDS = 0.05;
export const HISTORY_SECONDS = 45;

const gaussian = () =>
  Math.sqrt(-2 * Math.log(1 - Math.random())) *
  Math.cos(2 * Math.PI * Math.random());

const ease = (value: number) => {
  const share = Math.min(1, Math.max(0, value));
  return share * share * (3 - 2 * share);
};
/** A push comes in two waves, the second one larger. */
const push = (share: number) =>
  0.35 * ease(share / 0.42) + 0.65 * ease((share - 0.4) / 0.6);
/** How far a push runs past where it settles, as a share of the push. */
const OVERSHOOT = 0.14;

/** A made-up market. Its trades and its price come from the same phases. */
export class LiveMarket {
  price: number;
  now = Date.now() / 1000;
  /** Smoothed change per second, as a share of the price. */
  momentum = 0;
  history: PricePoint[] = [];
  onTrade?: (trade: Trade) => void;

  /** The price, in logs, before this phase's own move. */
  private base: number;
  /** What is left of the last push's overshoot. */
  private excess = 0;
  private phase: Phase = quiet(Infinity);
  private elapsed = 0;
  private script = [...OPENING];
  private untilTrade = 0;
  private sinceSample = 0;

  constructor(
    startPrice: number,
    private floor: number,
    private ceiling: number,
  ) {
    this.price = startPrice;
    this.base = Math.log(startPrice);
    this.now -= HISTORY_SECONDS;
    for (let time = 0; time < HISTORY_SECONDS; time += SAMPLE_SECONDS) {
      this.advance(SAMPLE_SECONDS);
    }
    // The quiet past ends exactly at the starting price.
    const scale = startPrice / this.price;
    this.history.forEach((point) => {
      point.price *= scale;
    });
    this.price = startPrice;
    this.base = Math.log(startPrice);
    this.momentum = 0;
    this.phase = this.nextPhase();
    this.elapsed = 0;
  }

  /** Moves time forward. Long gaps, such as a hidden tab, are filled in. */
  step(seconds: number) {
    let left = Math.min(seconds, HISTORY_SECONDS);
    this.now += seconds - left;
    while (left > 0) {
      const slice = Math.min(left, SAMPLE_SECONDS);
      this.advance(slice);
      left -= slice;
    }
  }

  private nextPhase(): Phase {
    const next = this.script.shift();
    if (next) return next;
    if (this.phase.move !== 0) return quiet(6 + Math.random() * 7);
    const low = Math.log(this.floor);
    const height = (this.base - low) / (Math.log(this.ceiling) - low);
    // The higher it has gone, the likelier a drop.
    const move =
      Math.random() > height
        ? 0.12 + Math.random() * 0.2
        : -(0.06 + Math.random() * 0.16);
    return rush(1.1 + Math.random() * 0.9, move);
  }

  private trade() {
    const { move } = this.phase;
    const buyShare = move === 0 ? 0.52 : move > 0 ? 0.94 : 0.08;
    const isBuy = Math.random() < buyShare;
    const median = move === 0 ? 55 : 210;
    const usd = Math.min(
      2400,
      Math.max(3, median * Math.exp(gaussian() * 0.95)),
    );
    if (move === 0 && usd >= NUDGE_USD) this.base += isBuy ? NUDGE : -NUDGE;
    this.onTrade?.({ side: isBuy ? 'buy' : 'sell', usd });
  }

  private advance(seconds: number) {
    this.now += seconds;
    this.elapsed += seconds;
    if (this.elapsed >= this.phase.seconds) {
      const moved = Math.log(1 + this.phase.move);
      this.base += moved;
      this.excess += moved * OVERSHOOT;
      this.phase = this.nextPhase();
      this.elapsed = 0;
    }
    this.untilTrade -= seconds;
    while (this.untilTrade <= 0) {
      this.trade();
      this.untilTrade +=
        -Math.log(1 - Math.random()) /
        (this.phase.move === 0 ? QUIET_TRADES : RUSH_TRADES);
    }

    this.excess *= Math.exp(-seconds / 0.9);
    const pushed =
      this.phase.move === 0
        ? 0
        : Math.log(1 + this.phase.move) *
          (1 + OVERSHOOT) *
          push(this.elapsed / this.phase.seconds);
    const target = this.base + this.excess + pushed;
    const before = Math.log(this.price);
    const after = before + (target - before) * (1 - Math.exp(-seconds / 0.12));
    this.price = Math.exp(after);
    this.momentum +=
      ((after - before) / seconds - this.momentum) *
      (1 - Math.exp(-seconds / 0.25));

    this.sinceSample += seconds;
    if (this.sinceSample < SAMPLE_SECONDS * 0.99) return;
    this.sinceSample = 0;
    this.history.push({ time: this.now, price: this.price });
    while (this.history[0].time < this.now - HISTORY_SECONDS) {
      this.history.shift();
    }
  }
}
