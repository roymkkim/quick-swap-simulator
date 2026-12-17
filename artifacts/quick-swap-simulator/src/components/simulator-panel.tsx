import { useState, type ReactNode } from 'react';
import { Reorder, useDragControls } from 'framer-motion';
import {
  Check,
  ExternalLink,
  GripVertical,
  Link2,
  PanelRightClose,
  RefreshCw,
  X,
} from 'lucide-react';
import {
  BLOCK_LABELS,
  CONTENT_TABS,
  PAGE_PRESETS,
  POSITION_BLOCKS,
  isBlockAvailable,
  layoutToSearch,
  sameBlocks,
  supportsHeaderDetail,
  supportsInlineQuote,
  tabOf,
  type Block,
  type BlockId,
  type FooterLayout,
  type LayoutConfig,
  type PriceReadout,
  type SheetLayout,
} from '@/layout-config';
import type { TokenId } from '@/tokens';
import { cn } from '@/lib/utils';

const FOCUS =
  'focus:outline-none focus-visible:ring-2 focus-visible:ring-white/70';

const PRICE_HINTS: Record<PriceReadout, string | undefined> = {
  price: undefined,
  switch: 'Tap the arrows on the phone to switch to market cap.',
  side: 'Tap market cap on the phone to show 24h volume.',
  inline: undefined,
};

/** Which screen a setting affects, so the phone can show it. */
export type Screen = 'sheet' | 'page' | 'keep';

interface SimulatorPanelProps {
  config: LayoutConfig;
  onChange: (patch: Partial<LayoutConfig>, screen: Screen) => void;
  onTokenChange: (token: TokenId) => void;
  onReveal: (id: BlockId) => void;
  onReset: () => void;
  sheetOpen: boolean;
  onSheetOpenChange: (open: boolean) => void;
  onRestart: () => void;
  onOpenExternal: () => void;
  onClose: () => void;
  docked: boolean;
}

export function SimulatorPanel({
  config,
  onChange,
  onTokenChange,
  onReveal,
  onReset,
  sheetOpen,
  onSheetOpenChange,
  onRestart,
  onOpenExternal,
  onClose,
  docked,
}: SimulatorPanelProps) {
  const changes = layoutToSearch(config);
  // The token is what is being tested, so Reset keeps it.
  changes.delete('token');
  const isDefault = changes.size === 0;
  const inlineQuote = supportsInlineQuote(config.sheet);

  return (
    <div className="simulator-panel flex h-full min-h-0 flex-col bg-[#18181B] text-white">
      <div className="flex shrink-0 items-center justify-between py-3 pl-5 pr-3">
        <h1 className="text-[15px] font-semibold">Simulator</h1>
        <div className="flex items-center gap-1">
          <IconButton label="Restart" onClick={onRestart}>
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
          </IconButton>
          <IconButton label="Open in new tab" onClick={onOpenExternal}>
            <ExternalLink className="h-4 w-4" aria-hidden="true" />
          </IconButton>
          <IconButton label="Hide panel" onClick={onClose}>
            {docked ? (
              <PanelRightClose className="h-4 w-4" aria-hidden="true" />
            ) : (
              <X className="h-4 w-4" aria-hidden="true" />
            )}
          </IconButton>
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        <div className="flex flex-col gap-5 border-t border-white/10 px-5 pb-5 pt-4">
          <Segmented
            label="Token"
            hint={
              config.token === 'moonboy'
                ? 'The live price, trades and posts are simulated.'
                : undefined
            }
            value={config.token}
            options={[
              ['eth', 'Ethereum'],
              ['moonboy', 'MoonBoy'],
            ]}
            onChange={onTokenChange}
          />
          <Segmented
            label="Appearance"
            value={config.theme}
            options={[
              ['dark', 'Dark'],
              ['light', 'Light'],
            ]}
            onChange={(theme) => onChange({ theme }, 'keep')}
          />
          <Segmented
            label="Icons"
            value={config.icons}
            options={[
              ['material', 'Material'],
              ['phosphor', 'Phosphor'],
            ]}
            onChange={(icons) => onChange({ icons }, 'keep')}
          />
          <Segmented
            label="Header"
            value={config.header}
            options={[
              ['demo', 'Token Details'],
              ['condensed', 'Condensed'],
            ]}
            onChange={(header) => onChange({ header }, 'page')}
          />
          <Segmented
            label="Header and footer edges"
            value={config.edges}
            options={[
              ['solid', 'Solid'],
              ['scrim', 'Scrim'],
            ]}
            onChange={(edges) => onChange({ edges }, 'page')}
          />
          <Segmented
            label="Price"
            hint={PRICE_HINTS[config.price]}
            value={config.price}
            options={[
              ['price', 'Price only'],
              ['switch', 'Swap arrows'],
              ['side', 'Two columns'],
              ['inline', 'One row'],
            ]}
            onChange={(price) => onChange({ price }, 'page')}
          />
          <Segmented
            label="Time range buttons"
            value={config.timeRange}
            options={[
              ['green', 'Green'],
              ['muted', 'Muted'],
            ]}
            onChange={(timeRange) => onChange({ timeRange }, 'page')}
          />
          <Segmented
            label="Content below the chart"
            value={config.content}
            options={[
              ['full', 'Full'],
              ['tabs', 'Tabs'],
            ]}
            onChange={(content) => onChange({ content }, 'page')}
          />
          <Segmented
            label="Positions"
            value={config.positions}
            options={[
              ['sections', 'Sections'],
              ['list', 'One list'],
            ]}
            onChange={(positions) => {
              onChange({ positions }, 'page');
              const first = config.blocks.find(
                (block) =>
                  block.visible &&
                  POSITION_BLOCKS.includes(block.id) &&
                  isBlockAvailable(block.id, config.token),
              );
              if (first) onReveal(first.id);
            }}
          />
        </div>

        <Section
          title="Swap sheet"
          action={
            <button
              type="button"
              onClick={() => onSheetOpenChange(!sheetOpen)}
              className={cn(
                'h-8 rounded-lg bg-white/10 px-3 text-xs font-semibold transition-colors hover:bg-white/15',
                FOCUS,
              )}
            >
              {sheetOpen ? 'Close sheet' : 'Open sheet'}
            </button>
          }
        >
          <ThumbnailChoice
            label="Amount entry"
            columns="grid-cols-3"
            value={config.sheet}
            options={SHEET_OPTIONS}
            onChange={(sheet) => onChange({ sheet }, 'sheet')}
            hint={
              config.sheet.startsWith('slider')
                ? undefined
                : 'Tap the amount on the phone to open the keypad.'
            }
          />
          <Segmented
            label="Quote details"
            hint={
              inlineQuote ? undefined : 'The slider layout always opens a page.'
            }
            disabled={!inlineQuote}
            value={inlineQuote ? config.quote : 'page'}
            options={[
              ['page', 'Separate page'],
              ['inline', 'Inline'],
            ]}
            onChange={(quote) => onChange({ quote }, 'sheet')}
          />
          <Segmented
            label="Quote and payment page header"
            value={config.subpageHeader}
            options={[
              ['standard', 'Standard'],
              ['compact', 'Compact'],
            ]}
            onChange={(subpageHeader) => onChange({ subpageHeader }, 'sheet')}
          />
          <div className="-my-1">
            <Toggle
              label="Token and rate in header"
              disabled={!supportsHeaderDetail(config.sheet)}
              checked={
                supportsHeaderDetail(config.sheet) && config.sheetHeaderDetail
              }
              onChange={(sheetHeaderDetail) =>
                onChange({ sheetHeaderDetail }, 'sheet')
              }
            />
            <Toggle
              label="High price impact"
              checked={config.highPriceImpact}
              onChange={(highPriceImpact) =>
                onChange({ highPriceImpact }, 'sheet')
              }
            />
            <Toggle
              label="Haptic on every slider step"
              checked={config.continuousHaptics}
              onChange={(continuousHaptics) =>
                onChange({ continuousHaptics }, 'sheet')
              }
            />
          </div>
        </Section>

        <Section title="Token page">
          <Segmented
            label="Chart height"
            value={config.chartHeight}
            options={[
              ['short', 'Short'],
              ['standard', 'Standard'],
              ['tall', 'Tall'],
            ]}
            onChange={(chartHeight) => onChange({ chartHeight }, 'page')}
          />
          <ThumbnailChoice
            label="Footer buttons"
            columns="grid-cols-2"
            value={config.footer}
            options={FOOTER_OPTIONS}
            onChange={(footer) => onChange({ footer }, 'page')}
          />
          <div className="-my-1">
            <Toggle
              label="Animate flash button"
              checked={config.animateFlash}
              onChange={(animateFlash) => onChange({ animateFlash }, 'page')}
            />
          </div>
          <SectionOrder
            blocks={config.blocks}
            token={config.token}
            tabbed={config.content === 'tabs'}
            onChange={(blocks) => onChange({ blocks }, 'page')}
            onReveal={onReveal}
          />
        </Section>

        <p className="border-t border-white/10 px-5 py-4 text-xs text-neutral-400">
          Charts by{' '}
          <a
            href="https://www.tradingview.com/"
            target="_blank"
            rel="noreferrer"
            className={cn(
              'rounded-sm underline underline-offset-2 hover:text-white',
              FOCUS,
            )}
          >
            TradingView Lightweight Charts™
          </a>
          . Copyright © 2025 TradingView, Inc.
        </p>
      </div>

      <div className="flex shrink-0 gap-2 border-t border-white/10 px-5 py-3">
        <CopyLinkButton />
        <button
          type="button"
          onClick={onReset}
          disabled={isDefault}
          className={cn(
            'h-10 flex-1 rounded-xl bg-white/10 text-[13px] font-semibold transition-colors hover:bg-white/15 disabled:text-white/40 disabled:hover:bg-white/10',
            FOCUS,
          )}
        >
          Reset
        </button>
      </div>
    </div>
  );
}

function CopyLinkButton() {
  const [status, setStatus] = useState<'idle' | 'copied' | 'failed'>('idle');

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setStatus('copied');
    } catch {
      setStatus('failed');
    }
    window.setTimeout(() => setStatus('idle'), 2400);
  };

  return (
    <button
      type="button"
      onClick={copy}
      className={cn(
        'flex h-10 flex-1 items-center justify-center gap-2 rounded-xl bg-white text-[13px] font-semibold text-[#131416] transition-colors hover:bg-neutral-200',
        FOCUS,
      )}
    >
      {status === 'copied' ? (
        <Check className="h-4 w-4" aria-hidden="true" />
      ) : (
        <Link2 className="h-4 w-4" aria-hidden="true" />
      )}
      <span aria-live="polite">
        {status === 'copied'
          ? 'Link copied'
          : status === 'failed'
            ? 'Copy from address bar'
            : 'Copy link'}
      </span>
    </button>
  );
}

function IconButton({
  label,
  onClick,
  children,
}: {
  label: string;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      className={cn(
        'flex h-9 w-9 items-center justify-center rounded-lg text-neutral-400 transition-colors hover:bg-white/10 hover:text-white',
        FOCUS,
      )}
    >
      {children}
    </button>
  );
}

function Section({
  title,
  action,
  children,
}: {
  title: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="border-t border-white/10 px-5 pb-6 pt-4">
      <div className="flex h-8 items-center justify-between">
        <h2 className="text-[15px] font-semibold">{title}</h2>
        {action}
      </div>
      <div className="mt-3 flex flex-col gap-5">{children}</div>
    </section>
  );
}

function FieldLabel({ children }: { children: ReactNode }) {
  return <p className="text-[13px] text-neutral-400">{children}</p>;
}

function Segmented<T extends string>({
  label,
  hint,
  value,
  options,
  onChange,
  disabled = false,
}: {
  label: string;
  hint?: string;
  value: T;
  options: [T, string][];
  onChange: (value: T) => void;
  disabled?: boolean;
}) {
  return (
    <div>
      <FieldLabel>{label}</FieldLabel>
      <div
        role="group"
        aria-label={label}
        className={cn(
          'mt-2 rounded-xl bg-black/40 p-1',
          // Four labels do not fit side by side.
          options.length > 3 ? 'grid grid-cols-2 gap-1' : 'flex',
        )}
      >
        {options.map(([option, text]) => (
          <button
            key={option}
            type="button"
            aria-pressed={value === option}
            disabled={disabled}
            onClick={() => onChange(option)}
            className={cn(
              'h-8 flex-1 rounded-lg px-2 text-xs font-medium transition-colors disabled:opacity-50',
              value === option
                ? 'bg-[#3A3A40] text-white'
                : 'text-neutral-400 enabled:hover:text-white',
              FOCUS,
            )}
          >
            {text}
          </button>
        ))}
      </div>
      {hint && <p className="mt-2 text-xs text-neutral-400">{hint}</p>}
    </div>
  );
}

function Toggle({
  label,
  checked,
  onChange,
  disabled = false,
  hideLabel = false,
}: {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
  hideLabel?: boolean;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cn(
        'flex h-9 items-center justify-between gap-3 rounded-lg text-[13px] disabled:opacity-40',
        !hideLabel && 'w-full',
        FOCUS,
      )}
    >
      {!hideLabel && <span>{label}</span>}
      <span
        aria-hidden="true"
        className={cn(
          'flex h-5 w-9 shrink-0 items-center rounded-full p-0.5 transition-colors',
          checked ? 'bg-white' : 'bg-white/20',
        )}
      >
        <span
          className={cn(
            'h-4 w-4 rounded-full transition-transform',
            checked ? 'translate-x-4 bg-[#18181B]' : 'bg-white',
          )}
        />
      </span>
    </button>
  );
}

function ThumbnailChoice<T extends string>({
  label,
  columns,
  value,
  options,
  onChange,
  hint,
}: {
  label: string;
  hint?: string;
  columns: string;
  value: T;
  options: { value: T; label: string; drawing: ReactNode }[];
  onChange: (value: T) => void;
}) {
  return (
    <div>
      <FieldLabel>{label}</FieldLabel>
      <div
        role="group"
        aria-label={label}
        className={cn('mt-2 grid items-start gap-x-2 gap-y-3', columns)}
      >
        {options.map((option) => {
          const selected = value === option.value;
          return (
            <button
              key={option.value}
              type="button"
              aria-pressed={selected}
              onClick={() => onChange(option.value)}
              className={cn('group rounded-xl text-left', FOCUS)}
            >
              <span
                className={cn(
                  'block overflow-hidden rounded-xl bg-black/40 transition-shadow',
                  selected
                    ? 'shadow-[inset_0_0_0_2px_#fff]'
                    : 'shadow-[inset_0_0_0_1px_rgba(255,255,255,0.1)] group-hover:shadow-[inset_0_0_0_1px_rgba(255,255,255,0.35)]',
                )}
              >
                {option.drawing}
              </span>
              <span
                className={cn(
                  'mt-1.5 block text-xs leading-4',
                  selected ? 'text-white' : 'text-neutral-400',
                )}
              >
                {option.label}
              </span>
            </button>
          );
        })}
      </div>
      {hint && <p className="mt-2 text-xs text-neutral-400">{hint}</p>}
    </div>
  );
}

const INK = '#F4F4F5';
const DIM = '#63636B';

function SheetDrawing({ children }: { children: ReactNode }) {
  return (
    <svg viewBox="0 0 96 84" className="block w-full" aria-hidden="true">
      <path d="M10 84V16a6 6 0 0 1 6-6h64a6 6 0 0 1 6 6v68Z" fill="#29292E" />
      {children}
    </svg>
  );
}

function Amount({ size = 14, x = 48, y = 34 }) {
  return (
    <text
      x={x}
      y={y}
      fill={INK}
      fontSize={size}
      fontWeight="700"
      textAnchor="middle"
    >
      $0
    </text>
  );
}

const Slider = ({ y }: { y: number }) => (
  <>
    <rect x="18" y={y} width="60" height="2" rx="1" fill={DIM} />
    <rect x="18" y={y} width="26" height="2" rx="1" fill={INK} />
    <circle cx="44" cy={y + 1} r="4" fill={INK} />
  </>
);

const Confirm = ({ y = 68 }) => (
  <rect x="18" y={y} width="60" height="9" rx="3" fill={INK} />
);

const Presets = ({ y }: { y: number }) => (
  <>
    {[0, 1, 2, 3].map((column) => (
      <rect
        key={column}
        x={18 + column * 15.5}
        y={y}
        width="13.5"
        height="8"
        rx="2.5"
        fill={DIM}
      />
    ))}
  </>
);

const Keys = ({ y, rows }: { y: number; rows: number }) => (
  <>
    {Array.from({ length: rows * 3 }, (_, index) => (
      <circle
        key={index}
        cx={28 + (index % 3) * 20}
        cy={y + Math.floor(index / 3) * 8}
        r="1.6"
        fill={INK}
      />
    ))}
  </>
);

const SHEET_OPTIONS: {
  value: SheetLayout;
  label: string;
  drawing: ReactNode;
}[] = [
  {
    value: 'slider',
    label: 'Slider',
    drawing: (
      <SheetDrawing>
        <Amount />
        <Slider y={44} />
        <rect x="18" y="56" width="22" height="3" rx="1.5" fill={DIM} />
        <rect x="62" y="56" width="16" height="3" rx="1.5" fill={DIM} />
        <Confirm />
      </SheetDrawing>
    ),
  },
  {
    value: 'slider-card',
    label: 'Slider and quote card',
    drawing: (
      <SheetDrawing>
        <Amount y={29} />
        <Slider y={36} />
        <rect x="18" y="47" width="60" height="15" rx="3" fill="#3F3F46" />
        <rect x="23" y="51" width="24" height="3" rx="1.5" fill={INK} />
        <rect x="23" y="56" width="34" height="2" rx="1" fill={DIM} />
        <Confirm />
      </SheetDrawing>
    ),
  },
  {
    value: 'keypad',
    label: 'Keypad',
    drawing: (
      <SheetDrawing>
        <Amount y={31} />
        <Presets y={39} />
        <Keys y={56} rows={3} />
      </SheetDrawing>
    ),
  },
  {
    value: 'keypad-large',
    label: 'Keypad, large amount',
    drawing: (
      <SheetDrawing>
        <Amount size={26} y={42} />
        <Presets y={51} />
        <Keys y={67} rows={2} />
      </SheetDrawing>
    ),
  },
  {
    value: 'row',
    label: 'Keypad, amount in a row',
    drawing: (
      <SheetDrawing>
        <rect x="18" y="24" width="20" height="3" rx="1.5" fill={DIM} />
        <Amount x={70} y={30} />
        <rect x="18" y="38" width="60" height="1" fill={DIM} />
        <Presets y={45} />
        <Keys y={61} rows={2} />
      </SheetDrawing>
    ),
  },
];

function FooterDrawing({
  buttons,
}: {
  buttons: ('outline' | 'filled' | 'round')[];
}) {
  const round = buttons.includes('round');
  const wide = buttons.filter((button) => button !== 'round').length;
  const gap = 6;
  const available = 112 - (round ? 18 + gap : 0) - gap * (wide - 1);
  const width = available / wide;
  let x = 12;
  return (
    <svg viewBox="0 0 136 42" className="block w-full" aria-hidden="true">
      {buttons.map((button, index) => {
        const size = button === 'round' ? 18 : width;
        const left = x;
        x += size + gap;
        return (
          <rect
            key={index}
            x={left + 0.5}
            y="12.5"
            width={size - 1}
            height="17"
            rx={button === 'round' ? 8.5 : 5}
            fill={button === 'filled' ? INK : 'none'}
            stroke={INK}
          />
        );
      })}
    </svg>
  );
}

const FOOTER_OPTIONS: {
  value: FooterLayout;
  label: string;
  drawing: ReactNode;
}[] = [
  {
    value: 'full',
    label: 'Swap, Buy, flash',
    drawing: <FooterDrawing buttons={['outline', 'filled', 'round']} />,
  },
  {
    value: 'swap-buy',
    label: 'Swap, Buy',
    drawing: <FooterDrawing buttons={['outline', 'filled']} />,
  },
  {
    value: 'buy-flash',
    label: 'Buy, flash',
    drawing: <FooterDrawing buttons={['filled', 'round']} />,
  },
  {
    value: 'buy',
    label: 'Buy only',
    drawing: <FooterDrawing buttons={['filled']} />,
  },
];

function SectionOrder({
  blocks,
  token,
  tabbed,
  onChange,
  onReveal,
}: {
  blocks: Block[];
  token: TokenId;
  /** Sections then move within their tab only. */
  tabbed: boolean;
  onChange: (blocks: Block[]) => void;
  onReveal: (id: BlockId) => void;
}) {
  const available = blocks.filter((block) => isBlockAvailable(block.id, token));
  const groups: { label?: string; items: Block[] }[] = tabbed
    ? [
        {
          label: 'Above the tabs',
          items: available.filter((b) => !tabOf(b.id)),
        },
        ...CONTENT_TABS.map((tab) => ({
          label: `${tab.label} tab`,
          items: available.filter((b) => tabOf(b.id) === tab.id),
        })).filter(({ items }) => items.length > 0),
      ]
    : [{ items: available }];

  /** Puts one group in a new order without moving the other groups. */
  const reorder = (ids: BlockId[]) => {
    const queue = ids.map(
      (id) => blocks.find((block) => block.id === id) as Block,
    );
    onChange(
      blocks.map((block) =>
        ids.includes(block.id) ? (queue.shift() as Block) : block,
      ),
    );
  };

  const move = (items: Block[], id: BlockId, step: -1 | 1) => {
    const ids = items.map((block) => block.id);
    const from = ids.indexOf(id);
    const to = from + step;
    if (to < 0 || to >= ids.length) return;
    [ids[from], ids[to]] = [ids[to], ids[from]];
    reorder(ids);
    onReveal(id);
  };

  return (
    <div>
      <FieldLabel>Sections</FieldLabel>
      {!tabbed && (
        <div
          role="group"
          aria-label="Section presets"
          className="mt-2 flex flex-wrap gap-1.5"
        >
          {PAGE_PRESETS.map((preset) => {
            const selected = sameBlocks(preset.blocks, blocks);
            return (
              <button
                key={preset.label}
                type="button"
                aria-pressed={selected}
                onClick={() => onChange(preset.blocks)}
                className={cn(
                  'h-8 rounded-full px-3 text-xs font-medium transition-colors',
                  selected
                    ? 'bg-white text-[#131416]'
                    : 'bg-white/10 text-neutral-300 hover:bg-white/15 hover:text-white',
                  FOCUS,
                )}
              >
                {preset.label}
              </button>
            );
          })}
        </div>
      )}
      {groups.map(({ label, items }) => (
        <div key={label ?? 'all'} className="mt-3">
          {label && <p className="text-xs text-neutral-400">{label}</p>}
          <Reorder.Group
            axis="y"
            values={items.map((block) => block.id)}
            onReorder={reorder}
          >
            {items.map((block) => (
              <SectionRow
                key={block.id}
                block={block}
                onMove={(step) => move(items, block.id, step)}
                onDrop={() => onReveal(block.id)}
                onToggle={(visible) => {
                  onChange(
                    blocks.map((item) =>
                      item.id === block.id ? { ...item, visible } : item,
                    ),
                  );
                  if (visible) onReveal(block.id);
                }}
              />
            ))}
          </Reorder.Group>
        </div>
      ))}
    </div>
  );
}

function SectionRow({
  block,
  onMove,
  onDrop,
  onToggle,
}: {
  block: Block;
  onMove: (step: -1 | 1) => void;
  onDrop: () => void;
  onToggle: (visible: boolean) => void;
}) {
  const dragControls = useDragControls();
  const label = BLOCK_LABELS[block.id];

  return (
    <Reorder.Item
      value={block.id}
      dragListener={false}
      dragControls={dragControls}
      onDragEnd={onDrop}
      className="relative flex h-10 items-center gap-2 bg-[#18181B]"
    >
      <button
        type="button"
        aria-label={`Move ${label}. Use the up and down arrow keys.`}
        onPointerDown={(event) => dragControls.start(event)}
        onKeyDown={(event) => {
          if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return;
          event.preventDefault();
          onMove(event.key === 'ArrowUp' ? -1 : 1);
        }}
        className={cn(
          'simulator-grab -ml-2 flex h-8 w-8 touch-none items-center justify-center rounded-lg text-neutral-500 hover:text-white',
          FOCUS,
        )}
      >
        <GripVertical className="h-4 w-4" aria-hidden="true" />
      </button>
      <span
        className={cn(
          'flex-1 select-none text-[13px]',
          !block.visible && 'text-neutral-500',
        )}
      >
        {label}
      </span>
      <Toggle
        label={`Show ${label}`}
        hideLabel
        checked={block.visible}
        onChange={onToggle}
      />
    </Reorder.Item>
  );
}
