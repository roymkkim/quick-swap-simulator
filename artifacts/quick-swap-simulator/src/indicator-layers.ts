import {
  HistogramSeries,
  LineSeries,
  type CandlestickData,
  type IChartApi,
  type ISeriesApi,
  type SeriesType,
  type UTCTimestamp,
} from 'lightweight-charts';
import {
  INDICATORS,
  plotsFor,
  type IndicatorId,
  type IndicatorState,
  type Plot,
} from '@/indicators';

/** Height of each pane below the price. */
export const PANE_HEIGHT = 76;
const PANE_GAP = 1;
/** The time labels, which sit below every pane. */
const AXIS_HEIGHT = 28;
const LEGEND_LINE = 14;

type ChartBar = CandlestickData<UTCTimestamp> & { volume: number };

interface LayerOptions {
  chart: IChartApi;
  host: HTMLElement;
  readColors: () => Record<Plot['color'] | 'up' | 'down' | 'guide', string>;
  formatPrice: (price: number) => string;
}

interface Layer {
  id: IndicatorId;
  pane: number;
  plots: Plot[];
  series: ISeriesApi<SeriesType>[];
  legend: HTMLElement;
}

const compact = (value: number) => {
  const size = Math.abs(value);
  if (size >= 1e6) return `${(value / 1e6).toFixed(1)}M`;
  if (size >= 1e3) return `${(value / 1e3).toFixed(1)}K`;
  return value.toFixed(0);
};

/** Draws the chosen indicators on the price chart and in panes below it. */
export function createIndicatorLayers({
  chart,
  host,
  readColors,
  formatPrice,
}: LayerOptions) {
  let layers: Layer[] = [];
  let bars: ChartBar[] = [];
  let state: IndicatorState | undefined;

  const formatterFor = (id: IndicatorId) =>
    ({
      ma: formatPrice,
      bol: formatPrice,
      rsi: (value: number) => value.toFixed(0),
      // The gap between two averages is small next to the price.
      macd: formatPrice,
      volume: compact,
    })[id];

  const pointsOf = (plot: Plot, colors: ReturnType<typeof readColors>) =>
    plot.values.map((value, index) => ({
      time: bars[index].time,
      value,
      ...(plot.rising
        ? { color: `${plot.rising[index] ? colors.up : colors.down}80` }
        : {}),
    }));

  const writeLegend = (layer: Layer, index: number) => {
    const colors = readColors();
    const format = formatterFor(layer.id);
    layer.legend.replaceChildren(
      ...layer.plots.flatMap((plot) => {
        if (!plot.label) return [];
        const item = host.ownerDocument.createElement('span');
        item.textContent = `${plot.label} ${format(plot.values[index])}`;
        Object.assign(item.style, {
          marginRight: '8px',
          color: plot.rising
            ? plot.rising[index]
              ? colors.up
              : colors.down
            : colors[plot.color],
        });
        return [item];
      }),
    );
  };

  const clear = () => {
    layers.forEach((layer) => {
      layer.series.forEach((series) => chart.removeSeries(series));
      layer.legend.remove();
    });
    layers = [];
  };

  return {
    clear,
    /** Panes that these indicators need below the price. */
    paneCount: (next: IndicatorState) =>
      INDICATORS.filter(
        ({ id, placement }) => placement === 'pane' && next[id].on,
      ).length,
    draw(
      price: ISeriesApi<SeriesType>,
      nextBars: ChartBar[],
      nextState: IndicatorState,
      priceHeight: number,
    ) {
      clear();
      bars = nextBars;
      state = nextState;
      const colors = readColors();
      let pane = 0;
      let overlays = 0;
      INDICATORS.forEach(({ id, placement }) => {
        const { on, options } = nextState[id];
        if (!on) return;
        const onPrice = placement === 'price';
        if (!onPrice) pane += 1;
        const paneIndex = onPrice ? 0 : pane;
        const plots = plotsFor(id, options, nextBars);
        const format = formatterFor(id);
        const series = plots.map((plot) => {
          const shared = {
            priceLineVisible: false,
            lastValueVisible: false,
            priceFormat: {
              type: 'custom' as const,
              formatter: format,
              minMove: 1e-9,
            },
          };
          const added =
            plot.kind === 'bars'
              ? chart.addSeries(HistogramSeries, shared, paneIndex)
              : chart.addSeries(
                  LineSeries,
                  {
                    ...shared,
                    color: colors[plot.color],
                    lineWidth: 1,
                    crosshairMarkerVisible: false,
                    ...(id === 'rsi'
                      ? {
                          // Keeps both guides in view.
                          autoscaleInfoProvider: () => ({
                            priceRange: {
                              minValue: Math.min(
                                ...plot.values,
                                (options.lower as number) - 5,
                              ),
                              maxValue: Math.max(
                                ...plot.values,
                                (options.upper as number) + 5,
                              ),
                            },
                          }),
                        }
                      : {}),
                  },
                  paneIndex,
                );
          added.setData(pointsOf(plot, colors));
          return added as ISeriesApi<SeriesType>;
        });
        if (id === 'rsi') {
          [options.upper, options.lower].forEach((level) =>
            series[0].createPriceLine({
              price: level as number,
              color: colors.guide,
              lineWidth: 1,
              lineStyle: 2,
              axisLabelVisible: false,
            }),
          );
        }
        if (!onPrice) {
          series[0]?.priceScale().applyOptions({
            scaleMargins: { top: 0.3, bottom: 0.08 },
            entireTextOnly: true,
          });
        }

        const legend = host.ownerDocument.createElement('div');
        legend.dataset.indicatorLegend = id;
        Object.assign(legend.style, {
          position: 'absolute',
          zIndex: '3',
          left: '16px',
          top: `${
            onPrice
              ? 4 + overlays * LEGEND_LINE
              : priceHeight -
                AXIS_HEIGHT +
                (pane - 1) * (PANE_HEIGHT + PANE_GAP) +
                PANE_GAP +
                5
          }px`,
          fontFamily: 'Geist, Inter, sans-serif',
          fontSize: '11px',
          lineHeight: `${LEGEND_LINE}px`,
          whiteSpace: 'nowrap',
          pointerEvents: 'none',
        });
        host.append(legend);
        if (onPrice && plots.length > 0) overlays += 1;
        const layer = { id, pane: paneIndex, plots, series, legend };
        writeLegend(layer, nextBars.length - 1);
        layers.push(layer);
      });

      // The price keeps its own height, and each pane adds its own.
      chart.panes().forEach((item, index) => {
        item.setStretchFactor(
          index === 0 ? priceHeight - AXIS_HEIGHT : PANE_HEIGHT,
        );
      });
      price.priceScale().applyOptions({
        scaleMargins: {
          top: Math.max(0.12, (12 + overlays * LEGEND_LINE) / priceHeight),
          bottom: 0.12,
        },
      });
    },
    /** Follows a change to the last bar. */
    update() {
      if (!state) return;
      const current = state;
      const colors = readColors();
      layers.forEach((layer) => {
        layer.plots = plotsFor(layer.id, current[layer.id].options, bars);
        layer.plots.forEach((plot, index) => {
          const points = pointsOf(plot, colors);
          layer.series[index].update(points[points.length - 1]);
        });
        writeLegend(layer, bars.length - 1);
      });
    },
    /** Shows the values under the finger, or the latest ones. */
    hover(time?: UTCTimestamp) {
      const found = bars.findIndex((bar) => bar.time === time);
      layers.forEach((layer) =>
        writeLegend(layer, found < 0 ? bars.length - 1 : found),
      );
    },
  };
}
