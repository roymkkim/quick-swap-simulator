export interface Trade {
  side: 'buy' | 'sell';
  usd: number;
}

export interface PricePoint {
  /** Seconds since the epoch. */
  time: number;
  price: number;
}

/** How a stretch of trading behaves: how often, which way, how hard. */
interface Mood {
  tradesPerSecond: number;
  buyShare: number;
  impact: number;
}

const MOODS = {
  calm: { tradesPerSecond: 2.4, buyShare: 0.52, impact: 0.0024 },
  pump: { tradesPerSecond: 6, buyShare: 0.85, impact: 0.0078 },
  cool: { tradesPerSecond: 4, buyShare: 0.34, impact: 0.0042 },
  dump: { tradesPerSecond: 5, buyShare: 0.2, impact: 0.0062 },
} satisfies Record<string, Mood>;
type MoodName = keyof typeof MOODS;

/** Opens with a climb, so the chart shows what it is for right away. */
const OPENING: [MoodName, number][] = [
  ['calm', 3],
  ['pump', 9],
  ['cool', 4],
  ['calm', 5],
  ['pump', 9],
  ['dump', 4],
  ['calm', 5],
];

const SAMPLE_SECONDS = 0.05;
export const HISTORY_SECONDS = 45;

const gaussian = () =>
  Math.sqrt(-2 * Math.log(1 - Math.random())) *
  Math.cos(2 * Math.PI * Math.random());

/**
 * A made-up market. Every price move comes from a trade, so the chart and the
 * trade feed always agree.
 */
export class LiveMarket {
  price: number;
  now = Date.now() / 1000;
  /** Smoothed change per second, as a share of the price. */
  momentum = 0;
  history: PricePoint[] = [];
  onTrade?: (trade: Trade) => void;

  private target: number;
  private mood: MoodName = 'calm';
  private moodLeft = 0;
  private script = [...OPENING];
  private untilTrade = 0;
  private sinceSample = 0;

  constructor(
    startPrice: number,
    private floor: number,
    private ceiling: number,
  ) {
    this.price = startPrice;
    this.target = Math.log(startPrice);
    // Trade calmly for a while, then rescale so the history ends at the start.
    this.moodLeft = Infinity;
    for (let time = 0; time < HISTORY_SECONDS; time += SAMPLE_SECONDS) {
      this.advance(SAMPLE_SECONDS);
    }
    const scale = startPrice / this.price;
    const end = Date.now() / 1000;
    const shift = end - this.now;
    this.history.forEach((point) => {
      point.price *= scale;
      point.time += shift;
    });
    this.now = end;
    this.price = startPrice;
    this.target = Math.log(startPrice);
    this.momentum = 0;
    this.moodLeft = 0;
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

  private nextMood() {
    const next = this.script.shift();
    if (next) {
      [this.mood, this.moodLeft] = next;
      return;
    }
    const low = Math.log(this.floor);
    const high = Math.log(this.ceiling);
    const height = (this.target - low) / (high - low);
    const roll = Math.random();
    if (this.mood !== 'calm' && roll < 0.35) this.mood = 'calm';
    else if (Math.random() > height) this.mood = 'pump';
    else this.mood = roll < 0.6 ? 'cool' : 'dump';
    this.moodLeft = 3.5 + Math.random() * (this.mood === 'pump' ? 6 : 4);
  }

  private trade() {
    const { buyShare, impact } = MOODS[this.mood];
    const isBuy = Math.random() < buyShare;
    const median = this.mood === 'pump' ? 95 : 60;
    const usd = Math.min(
      2400,
      Math.max(3, median * Math.exp(gaussian() * 1.05)),
    );
    const size = Math.min(2, Math.max(0.4, (usd / median) ** 0.35));
    const next = this.target + (isBuy ? 1 : -1) * impact * size;
    this.target = Math.min(
      Math.log(this.ceiling),
      Math.max(Math.log(this.floor), next),
    );
    this.onTrade?.({ side: isBuy ? 'buy' : 'sell', usd });
  }

  private advance(seconds: number) {
    this.now += seconds;
    this.moodLeft -= seconds;
    if (this.moodLeft <= 0) this.nextMood();
    this.untilTrade -= seconds;
    while (this.untilTrade <= 0) {
      this.trade();
      this.untilTrade +=
        -Math.log(1 - Math.random()) / MOODS[this.mood].tradesPerSecond;
    }

    const before = Math.log(this.price);
    const after =
      before + (this.target - before) * (1 - Math.exp(-seconds / 0.22));
    this.price = Math.exp(after);
    this.momentum +=
      ((after - before) / seconds - this.momentum) *
      (1 - Math.exp(-seconds / 0.8));

    this.sinceSample += seconds;
    if (this.sinceSample < SAMPLE_SECONDS * 0.99) return;
    this.sinceSample = 0;
    this.history.push({ time: this.now, price: this.price });
    while (this.history[0].time < this.now - HISTORY_SECONDS) {
      this.history.shift();
    }
  }
}
