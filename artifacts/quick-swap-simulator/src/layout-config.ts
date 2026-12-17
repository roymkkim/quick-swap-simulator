import { TOKENS, type TokenId } from '@/tokens';

export type Theme = 'dark' | 'light';
export type IconSet = 'material' | 'phosphor';
export type HeaderMode = 'demo' | 'condensed';
/** How content meets the fixed header and footer while scrolling. */
export type EdgeStyle = 'solid' | 'scrim';
/**
 * switch: arrows beside the price swap it for market cap.
 * side: market cap sits on the right and taps through to 24h volume.
 * inline: market cap and volume follow the price change on its row.
 * inline-switch: the same row, and arrows swap the price with each of them.
 */
export type PriceReadout =
  'price' | 'switch' | 'side' | 'inline' | 'inline-switch';
/** Where technical indicators are chosen: a row over the chart, or a sheet. */
export type IndicatorPicker = 'off' | 'row' | 'icon';
/** The current price on the chart's scale: in a filled tag, or just text. */
export type PriceLabel = 'filled' | 'text';
export type TimeRangeColor = 'green' | 'muted';
/** Full stacks every section; tabs groups those below the chart. */
export type ContentLayout = 'full' | 'tabs';
/** sections: a heading per position. list: one list, labeled by network. */
export type PositionsLayout = 'sections' | 'list';
export type ChartHeight = 'short' | 'standard' | 'tall';
export type FooterLayout =
  'full' | 'swap-buy' | 'buy-flash' | 'buy' | 'transfer-trade';
/** How Transfer and Trade show their actions: one per line, or sideways. */
export type FooterActions = 'stack' | 'carousel';
export type SheetLayout =
  'slider' | 'slider-card' | 'keypad' | 'keypad-large' | 'row';
export type QuoteStyle = 'page' | 'inline';
export type SubpageHeader = 'standard' | 'compact';
export type BlockId =
  | 'chart'
  | 'actions'
  | 'insights'
  | 'position'
  | 'perps'
  | 'earnings'
  | 'social'
  | 'security'
  | 'stats'
  | 'about'
  | 'activity';

export interface Block {
  id: BlockId;
  visible: boolean;
}

export interface LayoutConfig {
  token: TokenId;
  sheet: SheetLayout;
  quote: QuoteStyle;
  sheetHeaderDetail: boolean;
  subpageHeader: SubpageHeader;
  theme: Theme;
  icons: IconSet;
  header: HeaderMode;
  edges: EdgeStyle;
  price: PriceReadout;
  priceLabel: PriceLabel;
  timeRange: TimeRangeColor;
  indicators: IndicatorPicker;
  content: ContentLayout;
  positions: PositionsLayout;
  chartHeight: ChartHeight;
  footer: FooterLayout;
  footerActions: FooterActions;
  blocks: Block[];
  highPriceImpact: boolean;
  continuousHaptics: boolean;
  animateFlash: boolean;
}

/** Marks the token page elements that belong to each movable block. */
export const LAYOUT_BLOCK_ATTRIBUTE = 'data-layout-block';

export const CHART_HEIGHTS: Record<ChartHeight, number> = {
  short: 160,
  standard: 240,
  tall: 320,
};

export const BLOCK_LABELS: Record<BlockId, string> = {
  chart: 'Chart',
  actions: 'Action buttons',
  insights: 'Market insights',
  position: 'Your position',
  perps: 'Perps position',
  earnings: 'Earnings',
  social: 'Social',
  security: 'Security and trust',
  stats: 'Stats',
  about: 'About',
  activity: 'Activity',
};

/** The blocks that the single positions list stands in for. */
export const POSITION_BLOCKS: BlockId[] = ['position', 'perps', 'earnings'];
export const POSITIONS_LIST_ID = 'layout-positions-list';
export const POSITION_ROW_ATTRIBUTE = 'data-position-row';

export type TabId = 'positions' | 'social' | 'info' | 'activity';

const CONTENT_TABS: { id: TabId; label: string; blocks: BlockId[] }[] = [
  {
    id: 'positions',
    label: 'Positions',
    blocks: POSITION_BLOCKS,
  },
  { id: 'social', label: 'Social', blocks: ['social'] },
  {
    id: 'info',
    label: 'Info',
    blocks: ['insights', 'security', 'stats', 'about'],
  },
  { id: 'activity', label: 'Activity', blocks: ['activity'] },
];

/** Meme coins are about the conversation, so Social comes first for them. */
export const contentTabsFor = (token: TokenId) =>
  token === 'moonboy'
    ? [...CONTENT_TABS].sort(
        (a, b) => Number(b.id === 'social') - Number(a.id === 'social'),
      )
    : CONTENT_TABS;

/** The tab that holds a block, or undefined for blocks above the tabs. */
export const tabOf = (id: BlockId) =>
  CONTENT_TABS.find((tab) => tab.blocks.includes(id))?.id;

/** Whether a section has a place on this page at all. */
export const isBlockAvailable = (
  id: BlockId,
  { token, footer }: Pick<LayoutConfig, 'token' | 'footer'>,
) =>
  !TOKENS[token].hiddenBlocks.includes(id) &&
  // Transfer and Trade hold these actions themselves.
  !(id === 'actions' && footer === 'transfer-trade');

const BLOCK_IDS = Object.keys(BLOCK_LABELS) as BlockId[];

/** Lists the given blocks first, in order; the rest follow, hidden. */
export function blocksFrom(visible: BlockId[]): Block[] {
  const shown = [...new Set(visible)].filter((id) => BLOCK_IDS.includes(id));
  return [
    ...shown.map((id) => ({ id, visible: true })),
    ...BLOCK_IDS.filter((id) => !shown.includes(id)).map((id) => ({
      id,
      visible: false,
    })),
  ];
}

const DEFAULT_LAYOUT: LayoutConfig = {
  token: 'eth',
  sheet: 'slider',
  quote: 'page',
  sheetHeaderDetail: false,
  subpageHeader: 'standard',
  theme: 'dark',
  icons: 'material',
  header: 'condensed',
  edges: 'solid',
  price: 'price',
  priceLabel: 'filled',
  timeRange: 'green',
  indicators: 'off',
  content: 'full',
  positions: 'sections',
  chartHeight: 'standard',
  footer: 'full',
  footerActions: 'stack',
  blocks: blocksFrom(BLOCK_IDS),
  highPriceImpact: false,
  continuousHaptics: true,
  animateFlash: true,
};

/**
 * Reset returns here, and links only store differences. MoonBoy opens with
 * tabs, which put Social right under the chart.
 */
export const defaultLayoutFor = (token: TokenId): LayoutConfig => ({
  ...DEFAULT_LAYOUT,
  token,
  content: token === 'moonboy' ? 'tabs' : 'full',
});

export const PAGE_PRESETS: { label: string; blocks: Block[] }[] = [
  { label: 'Default', blocks: DEFAULT_LAYOUT.blocks },
  {
    label: 'Position first',
    blocks: blocksFrom([
      'position',
      'perps',
      'earnings',
      'chart',
      'actions',
      'insights',
      'social',
      'activity',
      'security',
      'stats',
      'about',
    ]),
  },
  {
    label: 'Research',
    blocks: blocksFrom([
      'chart',
      'insights',
      'social',
      'stats',
      'security',
      'about',
      'position',
    ]),
  },
  { label: 'Minimal', blocks: blocksFrom(['chart', 'position']) },
];

export function sameBlocks(a: Block[], b: Block[]) {
  const visible = (blocks: Block[]) =>
    blocks
      .filter((block) => block.visible)
      .map((block) => block.id)
      .join();
  return visible(a) === visible(b);
}

/** The slider layout has no room for an inline quote; it always opens a page. */
export const supportsInlineQuote = (sheet: SheetLayout) => sheet !== 'slider';
export const supportsHeaderDetail = (sheet: SheetLayout) =>
  sheet === 'slider' || sheet === 'keypad';

/** Props understood by the compiled prototype in quick-swap-simulator.html. */
export function toPrototypeProps(config: LayoutConfig) {
  const inline = supportsInlineQuote(config.sheet) && config.quote === 'inline';
  const hasSlider = config.sheet === 'slider' || config.sheet === 'slider-card';
  const inputVariant = {
    slider: 'fixed-panel',
    'slider-card': 'slider',
    keypad: 'fixed-panel',
    'keypad-large': 'keypad',
    row: 'form',
  }[config.sheet];

  return {
    variant: inline && !hasSlider ? 'v1' : 'v2',
    inputVariant,
    fixedPanelSlider: config.sheet === 'slider',
    quoteCardBottomSheet: config.sheet === 'slider-card' && !inline,
    noQuoteDetails: !(
      supportsHeaderDetail(config.sheet) && config.sheetHeaderDetail
    ),
    subPageVariant: config.subpageHeader,
    highPriceImpact: config.highPriceImpact,
    continuousHaptics: config.continuousHaptics,
    animateFlashIcon: config.animateFlash,
  };
}

const CHOICES = {
  sheet: ['slider', 'slider-card', 'keypad', 'keypad-large', 'row'],
  quote: ['page', 'inline'],
  subpageHeader: ['standard', 'compact'],
  theme: ['dark', 'light'],
  icons: ['material', 'phosphor'],
  header: ['condensed', 'demo'],
  edges: ['solid', 'scrim'],
  price: ['price', 'switch', 'side', 'inline', 'inline-switch'],
  priceLabel: ['filled', 'text'],
  timeRange: ['green', 'muted'],
  indicators: ['off', 'row', 'icon'],
  content: ['full', 'tabs'],
  positions: ['sections', 'list'],
  chartHeight: ['short', 'standard', 'tall'],
  footer: ['full', 'swap-buy', 'buy-flash', 'buy', 'transfer-trade'],
  footerActions: ['stack', 'carousel'],
} as const satisfies Partial<Record<keyof LayoutConfig, readonly string[]>>;

const FLAGS = [
  'sheetHeaderDetail',
  'highPriceImpact',
  'continuousHaptics',
  'animateFlash',
] as const;

export function layoutToSearch(config: LayoutConfig) {
  const params = new URLSearchParams();
  const defaults = defaultLayoutFor(config.token);
  if (config.token !== DEFAULT_LAYOUT.token) params.set('token', config.token);
  (Object.keys(CHOICES) as (keyof typeof CHOICES)[]).forEach((key) => {
    if (config[key] !== defaults[key]) params.set(key, config[key]);
  });
  FLAGS.forEach((key) => {
    if (config[key] !== defaults[key]) params.set(key, config[key] ? '1' : '0');
  });
  if (!sameBlocks(config.blocks, defaults.blocks)) {
    params.set(
      'sections',
      config.blocks
        .filter((block) => block.visible)
        .map((block) => block.id)
        .join('.'),
    );
  }
  return params;
}

export function layoutFromSearch(search: string): LayoutConfig {
  const params = new URLSearchParams(search);
  const config = defaultLayoutFor(
    params.get('token') === 'moonboy' ? 'moonboy' : 'eth',
  );
  (Object.keys(CHOICES) as (keyof typeof CHOICES)[]).forEach((key) => {
    const value = params.get(key);
    if (value && (CHOICES[key] as readonly string[]).includes(value)) {
      Object.assign(config, { [key]: value });
    }
  });
  FLAGS.forEach((key) => {
    const value = params.get(key);
    if (value === '1' || value === '0') config[key] = value === '1';
  });
  const sections = params.get('sections');
  if (sections !== null) {
    config.blocks = blocksFrom(sections.split('.') as BlockId[]);
  }
  return config;
}
