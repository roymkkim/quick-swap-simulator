import type { PriceLabel } from '@/layout-config';
import type { LiveMarket, Trade } from '@/live-market';

/** Seconds of price history from the edge of the screen to the live dot. */
const WINDOW_SECONDS = 40;
const SCREEN_EDGE = 16;
/** Room right of the dot for the direction arrows. */
const ARROW_SPACE = 40;
const FEED_WIDTH = 60;
const FEED_ROW = 20;
const FEED_MAX = 40;
const AXIS_HEIGHT = 26;
const TIME_STEP = 10;
const FONT = 'Geist, Inter, sans-serif';

interface LiveChartColors {
  bg: string;
  up: string;
  down: string;
  inverse: string;
  text: string;
  textAlt: string;
  textMuted: string;
  tag: string;
}

interface LiveChartOptions {
  frameDocument: Document;
  host: HTMLElement;
  market: LiveMarket;
  readColors: () => LiveChartColors;
  formatPrice: (price: number) => string;
  /** The price under the finger, or null once it lifts. */
  onScrub: (price: number | null) => void;
}

interface FeedRow extends Trade {
  /** Distance scrolled since it appeared. */
  travel: number;
}

const clamp = (value: number, low = 0, high = 1) =>
  Math.min(high, Math.max(low, value));
/** Moves a value toward a target at a rate that ignores the frame rate. */
const approach = (from: number, to: number, seconds: number, time: number) =>
  from + (to - from) * (1 - Math.exp(-seconds / time));

const channels = (hex: string) =>
  [1, 3, 5].map((start) => Number.parseInt(hex.slice(start, start + 2), 16));
const mixColors = (from: string, to: string, share: number) => {
  const a = channels(from);
  const b = channels(to);
  return `rgb(${a.map((value, i) => Math.round(value + (b[i] - value) * share)).join()})`;
};

function niceStep(span: number, count: number) {
  const rough = span / count;
  const power = 10 ** Math.floor(Math.log10(rough));
  const lead = rough / power;
  return (lead > 5 ? 10 : lead > 2 ? 5 : lead > 1 ? 2 : 1) * power;
}

/** A price line that never stops moving, beside the trades that move it. */
export function createLiveChart({
  frameDocument,
  host,
  market,
  readColors,
  formatPrice,
  onScrub,
}: LiveChartOptions) {
  const canvas = frameDocument.createElement('canvas');
  canvas.dataset.liveChart = '';
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', 'Live price chart with recent trades');
  Object.assign(canvas.style, {
    position: 'absolute',
    inset: '0',
    width: '100%',
    height: '100%',
    display: 'none',
    touchAction: 'pan-y',
  });
  host.append(canvas);
  const context = canvas.getContext('2d') as CanvasRenderingContext2D;
  const frameWindow = frameDocument.defaultView as Window;
  const calm = frameWindow.matchMedia('(prefers-reduced-motion: reduce)');

  let colors = readColors();
  let visible = false;
  /** The scale on screen, and the one it is settling on. */
  let low = 0;
  let high = 0;
  let nextLow = 0;
  let nextHigh = 0;
  /** 1 while the window shows a gain, 0 for a loss, and between as it turns. */
  let gain = 1;
  let isGain = true;
  /** Fades between -1 for down and 1 for up, and keeps the last direction. */
  let heading = 1;
  let direction = 1;
  let energy = 0;
  let arrowPhase = 0;
  let sinceDraw = Infinity;
  let scrubX: number | null = null;
  let priceLabel: PriceLabel = 'filled';
  const labels = new Map<number, number>();
  const feed: FeedRow[] = [];
  const waiting: Trade[] = [];

  market.onTrade = (trade) => {
    waiting.push(trade);
    // When trades outrun the feed, the smallest ones are left out.
    if (waiting.length > 4) {
      const smallest = waiting.reduce((a, b) => (b.usd < a.usd ? b : a));
      waiting.splice(waiting.indexOf(smallest), 1);
    }
  };

  const moveFeed = (seconds: number) => {
    // Fast trading scrolls faster.
    const speed = 24 + waiting.length * 10;
    feed.forEach((row) => {
      row.travel += speed * seconds;
    });
    // Slow frames scroll several rows at once, so this fills all of them.
    for (;;) {
      const last = feed[feed.length - 1];
      if (waiting.length === 0 || (last && last.travel < FEED_ROW)) return;
      const trade = waiting.shift() as Trade;
      feed.push({ ...trade, travel: last ? last.travel - FEED_ROW : 0 });
      if (feed.length > FEED_MAX) feed.shift();
    }
  };

  const draw = (seconds: number) => {
    const width = host.clientWidth;
    const height = host.clientHeight;
    if (width === 0 || height === 0) return;
    const ratio = frameWindow.devicePixelRatio || 1;
    if (
      canvas.width !== Math.round(width * ratio) ||
      canvas.height !== Math.round(height * ratio)
    ) {
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
    }
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    context.clearRect(0, 0, width, height);
    context.font = `400 12px ${FONT}`;
    context.textBaseline = 'middle';

    const plotTop = 18;
    const plotBottom = height - AXIS_HEIGHT - 10;
    const priceWidth = context.measureText(formatPrice(market.price)).width;
    const tipX = width - SCREEN_EDGE - priceWidth - ARROW_SPACE;
    const startX = 0;
    // The line stays faint behind the trades and is solid well past them.
    const feedEnd = SCREEN_EDGE + FEED_WIDTH;
    const strengthAt = (x: number) => {
      const behind = 0.1 + 0.22 * clamp(x / feedEnd);
      const beyond = clamp((x - feedEnd) / ((tipX - feedEnd) * 0.6));
      return behind + (1 - behind) * beyond * beyond * (3 - 2 * beyond);
    };
    const perSecond = (tipX - startX) / WINDOW_SECONDS;
    const xOf = (time: number) => tipX - (market.now - time) * perSecond;
    const points = market.history.filter((point) => xOf(point.time) >= startX);

    // The scale holds still, so only the price can reshape the line. It makes
    // room when the price nears an edge, and closes in once a move has left.
    let min = market.price;
    let max = market.price;
    points.forEach(({ price }) => {
      min = Math.min(min, price);
      max = Math.max(max, price);
    });
    const fitLow = min - market.price * 0.05;
    const fitHigh = Math.max(max + market.price * 0.02, market.price * 1.12);
    const isResting = Math.abs(market.momentum) < 0.004;
    const nextSpan = nextHigh - nextLow;
    if (
      nextSpan === 0 ||
      market.price > nextHigh - nextSpan * 0.06 ||
      market.price < nextLow + nextSpan * 0.06 ||
      (isResting && fitHigh - fitLow < nextSpan * 0.72)
    ) {
      [nextLow, nextHigh] = [fitLow, fitHigh];
    }
    if (high === 0) [low, high] = [nextLow, nextHigh];
    low = approach(low, nextLow, seconds, 0.28);
    high = approach(high, nextHigh, seconds, 0.28);
    const yOf = (price: number) =>
      plotBottom - ((price - low) / (high - low)) * (plotBottom - plotTop);

    const openingPrice = points[0]?.price ?? market.price;
    const change = market.price / openingPrice - 1;
    // Small wobbles around the start don't switch the color.
    if (Math.abs(change) > 0.01) isGain = change > 0;
    gain = approach(gain, isGain ? 1 : 0, seconds, 0.2);
    const lineColor = mixColors(colors.down, colors.up, gain);
    const tipY = yOf(market.price);

    // Price labels
    const step = niceStep(high - low, height < 200 ? 2 : 4);
    const wanted = new Set<number>();
    for (let n = Math.ceil(low / step); n * step <= high; n += 1) {
      wanted.add(Number((n * step).toPrecision(10)));
    }
    wanted.forEach((value) => {
      if (!labels.has(value)) labels.set(value, 0);
    });
    context.textAlign = 'right';
    labels.forEach((alpha, value) => {
      const y = yOf(value);
      const next = approach(alpha, wanted.has(value) ? 1 : 0, seconds, 0.2);
      if (next < 0.01 && !wanted.has(value)) {
        labels.delete(value);
        return;
      }
      labels.set(value, next);
      // Labels step aside for the live price tag.
      context.globalAlpha =
        next *
        clamp((Math.abs(y - tipY) - 16) / 8) *
        clamp((y - 4) / 10) *
        clamp((height - AXIS_HEIGHT - y) / 8);
      context.fillStyle = colors.textAlt;
      context.fillText(formatPrice(value), width - SCREEN_EDGE, y);
    });

    // Time labels
    context.textAlign = 'center';
    context.fillStyle = colors.textAlt;
    const firstTick =
      Math.floor((market.now - WINDOW_SECONDS) / TIME_STEP) * TIME_STEP;
    for (let time = firstTick; time <= market.now; time += TIME_STEP) {
      const x = xOf(time);
      context.globalAlpha = clamp((x - 30) / 24) * clamp((tipX + 12 - x) / 24);
      context.fillText(
        new Date(time * 1000).toLocaleTimeString('en-US', {
          hourCycle: 'h23',
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
        }),
        x,
        height - AXIS_HEIGHT / 2,
      );
    }

    // Live price level
    context.globalAlpha = 0.45;
    context.strokeStyle = lineColor;
    context.lineWidth = 1;
    context.setLineDash([3, 4]);
    context.beginPath();
    context.moveTo(feedEnd + 16, tipY);
    context.lineTo(tipX - 8, tipY);
    context.stroke();
    context.setLineDash([]);
    context.globalAlpha = 1;

    // The line reaches the edge of the screen, under the trades.
    const path = new Path2D();
    points.forEach((point, index) => {
      const x = xOf(point.time);
      if (index === 0) path.moveTo(x, yOf(point.price));
      else path.lineTo(x, yOf(point.price));
    });
    path.lineTo(tipX, tipY);
    const fadeIn = () => {
      const gradient = context.createLinearGradient(startX, 0, tipX, 0);
      for (let stop = 0; stop <= 1; stop += 0.05) {
        const strength = strengthAt(stop * tipX);
        gradient.addColorStop(
          stop,
          lineColor.replace('rgb(', 'rgba(').replace(')', `,${strength})`),
        );
      }
      return gradient;
    };
    if (points.length > 1) {
      const area = new Path2D(path);
      area.lineTo(tipX, height - AXIS_HEIGHT);
      area.lineTo(xOf(points[0].time), height - AXIS_HEIGHT);
      area.closePath();
      context.save();
      context.clip(area);
      // Strips let the fill fade to the left and to the bottom at once.
      const strips = 24;
      const stripWidth = (tipX - startX) / strips;
      for (let index = 0; index < strips; index += 1) {
        const fill = context.createLinearGradient(
          0,
          Math.min(tipY, plotTop),
          0,
          height - AXIS_HEIGHT,
        );
        fill.addColorStop(0, lineColor);
        fill.addColorStop(
          1,
          lineColor.replace('rgb(', 'rgba(').replace(')', ',0)'),
        );
        context.globalAlpha = 0.2 * strengthAt(index * stripWidth) ** 1.5;
        context.fillStyle = fill;
        context.fillRect(
          startX + index * stripWidth,
          0,
          stripWidth,
          height - AXIS_HEIGHT,
        );
      }
      context.restore();
      context.strokeStyle = fadeIn();
      context.lineWidth = 2;
      context.lineJoin = 'round';
      context.lineCap = 'round';
      context.stroke(path);
    }

    // Trades
    const feedBottom = height - AXIS_HEIGHT - 2;
    context.textAlign = 'left';
    feed.forEach((row) => {
      const y = feedBottom - row.travel;
      const alpha =
        clamp((y - 8) / (feedBottom * 0.4)) * clamp((feedBottom - y) / 14);
      if (alpha <= 0) return;
      const isLarge = row.usd >= 250;
      context.globalAlpha = alpha * (isLarge ? 1 : 0.8);
      context.font = `${isLarge ? 600 : 400} 12px ${FONT}`;
      context.fillStyle = row.side === 'buy' ? colors.up : colors.down;
      context.fillText(
        `${row.side === 'buy' ? '+' : '−'}$${Math.round(row.usd).toLocaleString('en-US')}`,
        SCREEN_EDGE,
        y,
      );
    });
    context.font = `400 12px ${FONT}`;
    context.globalAlpha = 1;

    // Arrows drift the way the price last moved: gently at rest, and more
    // clearly during a move.
    if (Math.abs(market.momentum) > 0.015) {
      direction = Math.sign(market.momentum);
    }
    heading = approach(heading, direction, seconds, 0.18);
    energy = approach(
      energy,
      clamp(Math.abs(market.momentum) / 0.05),
      seconds,
      0.3,
    );
    if (!calm.matches) arrowPhase += seconds * (0.7 + energy * 1.1);
    const arrowX = tipX + 20;
    const drawArrows = (way: 1 | -1, strength: number) => {
      if (strength < 0.02) return;
      context.strokeStyle = colors.textAlt;
      context.lineWidth = 2;
      context.lineCap = 'round';
      context.lineJoin = 'round';
      for (let index = 0; index < 3; index += 1) {
        const progress = calm.matches
          ? (index + 0.5) / 3
          : (arrowPhase / 2 + index / 3) % 1;
        const y = tipY + way * (12 - progress * 24);
        context.globalAlpha = strength * Math.sin(progress * Math.PI) ** 1.4;
        context.beginPath();
        context.moveTo(arrowX - 4.5, y + way * 2.25);
        context.lineTo(arrowX, y - way * 2.25);
        context.lineTo(arrowX + 4.5, y + way * 2.25);
        context.stroke();
      }
    };
    const arrowStrength = 0.6 + energy * 0.4;
    drawArrows(1, heading * arrowStrength);
    drawArrows(-1, -heading * arrowStrength);

    // Live dot
    const pulse = (market.now % 2) / 2;
    if (!calm.matches) {
      context.globalAlpha = 0.5 * (1 - pulse);
      context.strokeStyle = lineColor;
      context.lineWidth = 1.5;
      context.beginPath();
      context.arc(tipX, tipY, 5 + pulse * 9, 0, Math.PI * 2);
      context.stroke();
    }
    context.globalAlpha = 1;
    const drawDot = (x: number, y: number) => {
      context.fillStyle = colors.bg;
      context.beginPath();
      context.arc(x, y, 6, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = lineColor;
      context.beginPath();
      context.arc(x, y, 4, 0, Math.PI * 2);
      context.fill();
    };
    drawDot(tipX, tipY);

    const drawTag = (
      text: string,
      x: number,
      y: number,
      background: string,
      color: string,
    ) => {
      const tagWidth = context.measureText(text).width + 8;
      const left = clamp(x - tagWidth, 0, width - tagWidth);
      context.fillStyle = background;
      context.beginPath();
      context.roundRect(left, y - 8, tagWidth, 16, 4);
      context.fill();
      context.fillStyle = color;
      context.textAlign = 'left';
      context.fillText(text, left + 4, y + 0.5);
    };
    if (priceLabel === 'text') {
      context.font = `600 12px ${FONT}`;
      context.fillStyle = lineColor;
      context.textAlign = 'right';
      context.fillText(
        formatPrice(market.price),
        width - SCREEN_EDGE,
        tipY + 0.5,
      );
      context.font = `400 12px ${FONT}`;
    } else {
      drawTag(
        formatPrice(market.price),
        width - SCREEN_EDGE + 4,
        tipY,
        lineColor,
        colors.inverse,
      );
    }

    if (scrubX === null) return;
    const x = clamp(scrubX, startX, tipX);
    const time = market.now - (tipX - x) / perSecond;
    const point =
      points.find((item) => item.time >= time) ?? points[points.length - 1];
    if (!point) return;
    const y = yOf(point.price);
    context.strokeStyle = colors.textMuted;
    context.lineWidth = 1;
    context.setLineDash([3, 3]);
    context.beginPath();
    context.moveTo(x, 0);
    context.lineTo(x, height - AXIS_HEIGHT);
    context.stroke();
    context.setLineDash([]);
    drawDot(x, y);
    const label = new Date(time * 1000).toLocaleTimeString('en-US', {
      hourCycle: 'h23',
    });
    drawTag(
      label,
      x + context.measureText(label).width / 2 + 4,
      height - AXIS_HEIGHT / 2,
      colors.tag,
      colors.text,
    );
    onScrub(point.price);
  };

  const scrub = (event: PointerEvent) => {
    const bounds = canvas.getBoundingClientRect();
    scrubX = ((event.clientX - bounds.left) / bounds.width) * host.clientWidth;
  };
  const endScrub = () => {
    if (scrubX === null) return;
    scrubX = null;
    onScrub(null);
  };
  canvas.addEventListener('pointerdown', scrub);
  canvas.addEventListener('pointermove', scrub);
  canvas.addEventListener('pointerup', (event) => {
    if (event.pointerType !== 'mouse') endScrub();
  });
  canvas.addEventListener('pointerleave', endScrub);
  canvas.addEventListener('pointercancel', endScrub);

  // Start with a full feed.
  for (let index = 14; index >= 0; index -= 1) {
    const isBuy = Math.random() < 0.55;
    feed.push({
      side: isBuy ? 'buy' : 'sell',
      usd: 8 + Math.random() ** 3 * 420,
      travel: (index + 0.4) * FEED_ROW,
    });
  }

  return {
    get scrubbing() {
      return scrubX !== null;
    },
    setVisible(next: boolean) {
      visible = next;
      canvas.style.display = next ? 'block' : 'none';
      if (!next) endScrub();
      sinceDraw = Infinity;
    },
    setPriceLabel(next: PriceLabel) {
      priceLabel = next;
      sinceDraw = Infinity;
    },
    refreshColors() {
      colors = readColors();
      sinceDraw = Infinity;
    },
    frame(seconds: number) {
      // Reduced motion gets the same data as a still picture each second.
      sinceDraw += seconds;
      if (!visible || (calm.matches && scrubX === null && sinceDraw < 1)) {
        return;
      }
      const elapsed = Number.isFinite(sinceDraw) ? sinceDraw : seconds;
      sinceDraw = 0;
      moveFeed(Math.min(elapsed, 1));
      draw(elapsed);
    },
    destroy() {
      market.onTrade = undefined;
      canvas.remove();
    },
  };
}
