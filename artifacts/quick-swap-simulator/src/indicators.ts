export type IndicatorId = 'ma' | 'bol' | 'rsi' | 'macd' | 'volume';
export type OptionValue = number | boolean | string;
export type IndicatorOptions = Record<string, OptionValue>;
export type IndicatorState = Record<
  IndicatorId,
  { on: boolean; options: IndicatorOptions }
>;

/** One line of an indicator's settings. */
export type OptionField =
  | {
      kind: 'number';
      key: string;
      label: string;
      min: number;
      max: number;
      step?: number;
      /** Another option that turns this line on and off. */
      toggle?: string;
      /** Which of the indicator colors the line is drawn in. */
      color?: number;
    }
  | { kind: 'toggle'; key: string; label: string }
  | { kind: 'choice'; key: string; label: string; choices: [string, string][] };

export interface Indicator {
  id: IndicatorId;
  short: string;
  name: string;
  description: string;
  /** Drawn over the price, or in a pane of its own below it. */
  placement: 'price' | 'pane';
  on: boolean;
  options: IndicatorOptions;
  fields: OptionField[];
}

const period = (key = 'period', label = 'Period'): OptionField => ({
  kind: 'number',
  key,
  label,
  min: 2,
  max: 200,
});

export const INDICATORS: Indicator[] = [
  {
    id: 'ma',
    short: 'MA',
    name: 'Moving average',
    description: 'The average price, to show the trend',
    placement: 'price',
    on: true,
    options: {
      type: 'sma',
      line1: true,
      period1: 7,
      line2: true,
      period2: 25,
      line3: false,
      period3: 50,
    },
    fields: [
      {
        kind: 'choice',
        key: 'type',
        label: 'Type',
        choices: [
          ['sma', 'Simple'],
          ['ema', 'Exponential'],
        ],
      },
      ...[1, 2, 3].map((line) => ({
        ...(period(`period${line}`, `Line ${line}`) as OptionField & {
          kind: 'number';
        }),
        toggle: `line${line}`,
        color: line - 1,
      })),
    ],
  },
  {
    id: 'bol',
    short: 'BOL',
    name: 'Bollinger Bands',
    description: 'How far the price strays from its average',
    placement: 'price',
    on: false,
    options: { period: 20, deviation: 2, middle: true },
    fields: [
      period(),
      {
        kind: 'number',
        key: 'deviation',
        label: 'Standard deviations',
        min: 0.5,
        max: 5,
        step: 0.5,
      },
      { kind: 'toggle', key: 'middle', label: 'Middle line' },
    ],
  },
  {
    id: 'rsi',
    short: 'RSI',
    name: 'Relative strength',
    description: 'Whether buying or selling has gone far',
    placement: 'pane',
    on: false,
    options: { period: 14, upper: 70, lower: 30 },
    fields: [
      period(),
      { kind: 'number', key: 'upper', label: 'Overbought', min: 50, max: 95 },
      { kind: 'number', key: 'lower', label: 'Oversold', min: 5, max: 50 },
    ],
  },
  {
    id: 'macd',
    short: 'MACD',
    name: 'MACD',
    description: 'Momentum, from two moving averages',
    placement: 'pane',
    on: true,
    options: { fast: 12, slow: 26, signal: 9, histogram: true },
    fields: [
      period('fast', 'Fast period'),
      period('slow', 'Slow period'),
      period('signal', 'Signal period'),
      { kind: 'toggle', key: 'histogram', label: 'Histogram' },
    ],
  },
  {
    id: 'volume',
    short: 'Volume',
    name: 'Volume',
    description: 'How much was traded in each bar',
    placement: 'pane',
    on: false,
    options: { average: true, period: 20 },
    fields: [
      {
        ...period('period', 'Average'),
        toggle: 'average',
        color: 1,
      } as OptionField,
    ],
  },
];

export const indicatorOf = (id: IndicatorId) =>
  INDICATORS.find((indicator) => indicator.id === id) as Indicator;

export const defaultIndicators = () =>
  Object.fromEntries(
    INDICATORS.map(({ id, on, options }) => [
      id,
      { on, options: { ...options } },
    ]),
  ) as IndicatorState;

export interface Bar {
  open: number;
  close: number;
  volume: number;
}

/** Bars of history before the chart, so every line starts at its left edge. */
const WARM_UP = 420;

export interface Plot {
  kind: 'line' | 'bars';
  /** Names the plot in the legend; unnamed plots are left out of it. */
  label?: string;
  color: 'first' | 'second' | 'third' | 'neutral';
  /** Per bar, for bars that are green or red. */
  rising?: boolean[];
  values: number[];
}

const sma = (values: number[], length: number) => {
  let sum = 0;
  return values.map((value, index) => {
    sum += value;
    if (index >= length) sum -= values[index - length];
    return sum / Math.min(index + 1, length);
  });
};

const ema = (values: number[], length: number) => {
  const weight = 2 / (length + 1);
  let last = values[0];
  return values.map((value) => (last += (value - last) * weight));
};

const deviation = (values: number[], averages: number[], length: number) =>
  values.map((_, index) => {
    const window = values.slice(Math.max(0, index - length + 1), index + 1);
    const total = window.reduce(
      (sum, value) => sum + (value - averages[index]) ** 2,
      0,
    );
    return Math.sqrt(total / window.length);
  });

const rsi = (values: number[], length: number) => {
  let gain = 0;
  let loss = 0;
  return values.map((value, index) => {
    const change = index === 0 ? 0 : value - values[index - 1];
    gain += (Math.max(change, 0) - gain) / length;
    loss += (Math.max(-change, 0) - loss) / length;
    return gain + loss === 0 ? 50 : (100 * gain) / (gain + loss);
  });
};

/** Works out what an indicator draws, one value for each bar on the chart. */
export function plotsFor(
  id: IndicatorId,
  options: IndicatorOptions,
  bars: Bar[],
): Plot[] {
  // The sample data starts at the edge of the chart. Reading it back and forth
  // stands in for the history before it.
  const lap = 2 * (bars.length - 1);
  const history = Array.from({ length: WARM_UP }, (_, index) => {
    const step = (WARM_UP - index) % lap;
    return bars[step < bars.length ? step : lap - step];
  });
  const all = [...history, ...bars];
  const closes = all.map((bar) => bar.close);
  const shown = (values: number[]) => values.slice(WARM_UP);
  const number = (key: string) => options[key] as number;

  if (id === 'ma') {
    const average = options.type === 'ema' ? ema : sma;
    const name = options.type === 'ema' ? 'EMA' : 'MA';
    return (['first', 'second', 'third'] as const).flatMap((color, index) =>
      options[`line${index + 1}`]
        ? [
            {
              kind: 'line' as const,
              label: `${name}${number(`period${index + 1}`)}`,
              color,
              values: shown(average(closes, number(`period${index + 1}`))),
            },
          ]
        : [],
    );
  }
  if (id === 'bol') {
    const middle = sma(closes, number('period'));
    const spread = deviation(closes, middle, number('period'));
    const band = (side: number) =>
      shown(
        middle.map(
          (value, index) => value + side * number('deviation') * spread[index],
        ),
      );
    return [
      { kind: 'line', label: 'Upper', color: 'neutral', values: band(1) },
      ...(options.middle
        ? [
            {
              kind: 'line' as const,
              label: 'Mid',
              color: 'neutral' as const,
              values: shown(middle),
            },
          ]
        : []),
      { kind: 'line', label: 'Lower', color: 'neutral', values: band(-1) },
    ];
  }
  if (id === 'rsi') {
    return [
      {
        kind: 'line',
        label: `RSI${number('period')}`,
        color: 'first',
        values: shown(rsi(closes, number('period'))),
      },
    ];
  }
  if (id === 'macd') {
    const fast = ema(closes, number('fast'));
    const slow = ema(closes, number('slow'));
    const line = fast.map((value, index) => value - slow[index]);
    const signal = ema(line, number('signal'));
    const gap = shown(line.map((value, index) => value - signal[index]));
    return [
      ...(options.histogram
        ? [
            {
              kind: 'bars' as const,
              color: 'neutral' as const,
              rising: gap.map((value) => value >= 0),
              values: gap,
            },
          ]
        : []),
      { kind: 'line', label: 'MACD', color: 'first', values: shown(line) },
      { kind: 'line', label: 'Signal', color: 'second', values: shown(signal) },
    ];
  }
  const volumes = all.map((bar) => bar.volume);
  return [
    {
      kind: 'bars',
      label: 'Volume',
      color: 'neutral',
      rising: bars.map((bar) => bar.close >= bar.open),
      values: shown(volumes),
    },
    ...(options.average
      ? [
          {
            kind: 'line' as const,
            label: `Avg${number('period')}`,
            color: 'second' as const,
            values: shown(sma(volumes, number('period'))),
          },
        ]
      : []),
  ];
}
