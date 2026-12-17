import { useState, type ReactNode } from 'react';
import { Reorder, useDragControls } from 'framer-motion';
import {
  ChevronDown,
  ChevronRight,
  ExternalLink,
  GripVertical,
  PanelRightClose,
  RefreshCw,
  X,
} from 'lucide-react';
import {
  BLOCK_LABELS,
  PAGE_PRESETS,
  POSITION_BLOCKS,
  contentTabsFor,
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
  type SheetLayout,
} from '@/layout-config';
import type { TokenId } from '@/tokens';
import { cn } from '@/lib/utils';

const FOCUS =
  'focus:outline-none focus-visible:ring-2 focus-visible:ring-white/70';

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
    <div
      className={cn(
        'simulator-panel flex h-full min-h-0 flex-col border-white/10 bg-[#0a0a0a] text-white',
        docked
          ? 'border-l'
          : 'rounded-t-2xl border-t sm:rounded-none sm:border-l',
      )}
    >
      <div className="flex shrink-0 items-center justify-between pb-2 pl-6 pr-4 pt-4">
        <h1 className="text-[13px] font-semibold">Simulator</h1>
        <div className="flex items-center">
          <IconButton label="Restart" onClick={onRestart}>
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
          </IconButton>
          <IconButton label="Open in new tab" onClick={onOpenExternal}>
            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
          </IconButton>
          <IconButton label="Hide panel" onClick={onClose}>
            {docked ? (
              <PanelRightClose className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            )}
          </IconButton>
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-6 pb-6">
        <Choice
          label="Token"
          value={config.token}
          options={[
            ['eth', 'Ethereum'],
            ['moonboy', 'MoonBoy'],
          ]}
          onChange={onTokenChange}
        />

        <div className="mt-4">
          <Choice
            label="Appearance"
            value={config.theme}
            options={[
              ['dark', 'Dark'],
              ['light', 'Light'],
            ]}
            onChange={(theme) => onChange({ theme }, 'keep')}
          />
          <Choice
            label="Icons"
            value={config.icons}
            options={[
              ['material', 'Material'],
              ['phosphor', 'Phosphor'],
            ]}
            onChange={(icons) => onChange({ icons }, 'keep')}
          />
          <Choice
            label="Header"
            value={config.header}
            options={[
              ['condensed', 'Condensed'],
              ['demo', 'Token Details'],
            ]}
            onChange={(header) => onChange({ header }, 'page')}
          />
          <Choice
            label="Edges"
            description="Header and footer edges"
            value={config.edges}
            options={[
              ['solid', 'Solid'],
              ['scrim', 'Scrim'],
            ]}
            onChange={(edges) => onChange({ edges }, 'page')}
          />
          <Menu
            label="Price"
            value={config.price}
            options={[
              ['price', 'Price only'],
              ['switch', 'Swap arrows'],
              ['side', 'Two columns'],
              ['inline', 'One row'],
              ['inline-switch', 'One row, swap arrows'],
            ]}
            onChange={(price) => onChange({ price }, 'page')}
          />
          <Choice
            label="Chart"
            description="Chart height"
            value={config.chartHeight}
            options={[
              ['short', 'Short'],
              ['standard', 'Standard'],
              ['tall', 'Tall'],
            ]}
            onChange={(chartHeight) => onChange({ chartHeight }, 'page')}
          />
          <Choice
            label="Price label"
            description="Current price on the chart"
            value={config.priceLabel}
            options={[
              ['filled', 'Filled'],
              ['text', 'Text'],
            ]}
            onChange={(priceLabel) => onChange({ priceLabel }, 'page')}
          />
          <Choice
            label="Time range"
            description="Time range buttons"
            value={config.timeRange}
            options={[
              ['green', 'Green'],
              ['muted', 'Muted'],
            ]}
            onChange={(timeRange) => onChange({ timeRange }, 'page')}
          />
          <Choice
            label="Indicators"
            description="Technical indicators"
            value={config.indicators}
            options={[
              ['off', 'Off'],
              ['row', 'Row'],
              ['icon', 'Settings icon'],
            ]}
            onChange={(indicators) => onChange({ indicators }, 'page')}
          />
          <Choice
            label="Content"
            description="Content below the chart"
            value={config.content}
            options={[
              ['full', 'Full'],
              ['tabs', 'Tabs'],
            ]}
            onChange={(content) => onChange({ content }, 'page')}
          />
          <Choice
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
                  isBlockAvailable(block.id, config),
              );
              if (first) onReveal(first.id);
            }}
          />
          <Menu
            label="Footer"
            description="Footer buttons"
            value={config.footer}
            options={FOOTER_OPTIONS}
            onChange={(footer) => onChange({ footer }, 'page')}
          />
          {config.footer === 'transfer-trade' && (
            <Choice
              label="Actions"
              description="Transfer and Trade actions"
              value={config.footerActions}
              options={[
                ['stack', 'Stacked'],
                ['carousel', 'Carousel'],
              ]}
              onChange={(footerActions) => onChange({ footerActions }, 'page')}
            />
          )}
          <Toggle
            label="Animate flash button"
            checked={config.animateFlash}
            onChange={(animateFlash) => onChange({ animateFlash }, 'page')}
          />
        </div>

        <Group title="Swap sheet">
          <Choice
            label="Sheet"
            description="Swap sheet on the phone"
            value={sheetOpen ? 'open' : 'closed'}
            options={[
              ['closed', 'Closed'],
              ['open', 'Open'],
            ]}
            onChange={(state) => onSheetOpenChange(state === 'open')}
          />
          <Menu
            label="Amount entry"
            value={config.sheet}
            options={SHEET_OPTIONS}
            onChange={(sheet) => onChange({ sheet }, 'sheet')}
          />
          {/* The slider layout always opens a page. */}
          <Choice
            label="Quote details"
            disabled={!inlineQuote}
            value={inlineQuote ? config.quote : 'page'}
            options={[
              ['page', 'Page'],
              ['inline', 'Inline'],
            ]}
            onChange={(quote) => onChange({ quote }, 'sheet')}
          />
          <Choice
            label="Page header"
            description="Quote and payment page header"
            value={config.subpageHeader}
            options={[
              ['standard', 'Standard'],
              ['compact', 'Compact'],
            ]}
            onChange={(subpageHeader) => onChange({ subpageHeader }, 'sheet')}
          />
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
        </Group>

        <Group title="Sections">
          <SectionOrder
            blocks={config.blocks}
            token={config.token}
            footer={config.footer}
            tabbed={config.content === 'tabs'}
            onChange={(blocks) => onChange({ blocks }, 'page')}
            onReveal={onReveal}
          />
        </Group>
      </div>

      <div className="flex shrink-0 items-center justify-between gap-4 px-6 pb-2 pt-3">
        <CopyLinkButton />
        <button
          type="button"
          onClick={onReset}
          disabled={isDefault}
          className={cn(TEXT_BUTTON, 'disabled:opacity-40')}
        >
          Reset
        </button>
      </div>
      <p className="shrink-0 px-6 pb-4 text-[11px] leading-4 text-[#858585]">
        {config.token === 'moonboy' &&
          'Live price, trades and posts are simulated. '}
        Charts by{' '}
        <a
          href="https://www.tradingview.com/"
          target="_blank"
          rel="noreferrer"
          className={cn('rounded-sm underline hover:text-white', FOCUS)}
        >
          TradingView Lightweight Charts™
        </a>
        . Copyright © 2025 TradingView, Inc.
      </p>
    </div>
  );
}

const TEXT_BUTTON = cn(
  'h-8 rounded-md text-[13px] text-neutral-400 transition-colors enabled:hover:text-white',
  FOCUS,
);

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
    <button type="button" onClick={copy} className={TEXT_BUTTON}>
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
        'flex h-8 w-8 items-center justify-center rounded-md text-[#858585] transition-colors hover:text-white',
        FOCUS,
      )}
    >
      {children}
    </button>
  );
}

/** Settings that stay folded away until they are needed. */
function Group({ title, children }: { title: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <section className="mt-4">
      <h2>
        <button
          type="button"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
          className={cn(
            'flex h-9 w-full items-center justify-between rounded-md text-[13px] font-medium',
            FOCUS,
          )}
        >
          {title}
          <ChevronRight
            className={cn(
              'h-3.5 w-3.5 text-[#858585] transition-transform',
              open && 'rotate-90',
            )}
            aria-hidden="true"
          />
        </button>
      </h2>
      {open && children}
    </section>
  );
}

interface FieldProps<T extends string> {
  label: string;
  /** Says more than the short label does, for tooltips and screen readers. */
  description?: string;
  value: T;
  options: [T, string][];
  onChange: (value: T) => void;
}

/** One line: the label, then every option, with the current one in white. */
function Choice<T extends string>({
  label,
  description,
  value,
  options,
  onChange,
  disabled = false,
}: FieldProps<T> & { disabled?: boolean }) {
  return (
    <div
      className={cn(
        'flex h-9 items-center justify-between gap-3',
        disabled && 'opacity-40',
      )}
    >
      <span className="text-[13px] text-[#858585]" title={description}>
        {label}
      </span>
      <div
        role="group"
        aria-label={description ?? label}
        className="-mr-1.5 flex gap-1"
      >
        {options.map(([option, text]) => (
          <button
            key={option}
            type="button"
            aria-pressed={value === option}
            disabled={disabled}
            onClick={() => onChange(option)}
            className={cn(
              'h-7 rounded-md px-1.5 text-[13px] transition-colors',
              value === option
                ? 'font-medium text-white'
                : 'text-[#858585] enabled:hover:text-neutral-300',
              FOCUS,
            )}
          >
            {text}
          </button>
        ))}
      </div>
    </div>
  );
}

/** One line for settings with too many options to list side by side. */
function Menu<T extends string>({
  label,
  description,
  value,
  options,
  onChange,
}: FieldProps<T>) {
  return (
    <label className="flex h-9 items-center justify-between gap-3">
      <span className="text-[13px] text-[#858585]" title={description}>
        {label}
      </span>
      <span className="relative -mr-1.5 flex items-center">
        <select
          aria-label={description ?? label}
          value={value}
          onChange={(event) => onChange(event.target.value as T)}
          className={cn(
            'h-7 appearance-none rounded-md bg-transparent pl-1.5 pr-6 text-right text-[13px] font-medium text-white',
            FOCUS,
          )}
        >
          {options.map(([option, text]) => (
            <option key={option} value={option} className="bg-[#18181B]">
              {text}
            </option>
          ))}
        </select>
        <ChevronDown
          className="pointer-events-none absolute right-1.5 h-3.5 w-3.5 text-[#858585]"
          aria-hidden="true"
        />
      </span>
    </label>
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
      {!hideLabel && <span className="text-[#858585]">{label}</span>}
      <span
        aria-hidden="true"
        className={cn(
          'flex h-4 w-7 shrink-0 items-center rounded-full p-0.5 transition-colors',
          checked ? 'bg-white' : 'bg-white/20',
        )}
      >
        <span
          className={cn(
            'h-3 w-3 rounded-full transition-transform',
            checked ? 'translate-x-3 bg-[#0a0a0a]' : 'bg-neutral-400',
          )}
        />
      </span>
    </button>
  );
}

const SHEET_OPTIONS: [SheetLayout, string][] = [
  ['slider', 'Slider'],
  ['slider-card', 'Slider and quote card'],
  ['keypad', 'Keypad'],
  ['keypad-large', 'Keypad, large amount'],
  ['row', 'Keypad, amount in a row'],
];

const FOOTER_OPTIONS: [FooterLayout, string][] = [
  ['full', 'Swap, Buy, flash'],
  ['swap-buy', 'Swap, Buy'],
  ['buy-flash', 'Buy, flash'],
  ['buy', 'Buy only'],
  ['transfer-trade', 'Transfer, Trade'],
];

function SectionOrder({
  blocks,
  token,
  footer,
  tabbed,
  onChange,
  onReveal,
}: {
  blocks: Block[];
  token: TokenId;
  footer: FooterLayout;
  /** Sections then move within their tab only. */
  tabbed: boolean;
  onChange: (blocks: Block[]) => void;
  onReveal: (id: BlockId) => void;
}) {
  const available = blocks.filter((block) =>
    isBlockAvailable(block.id, { token, footer }),
  );
  const groups: { label?: string; items: Block[] }[] = tabbed
    ? [
        {
          label: 'Above the tabs',
          items: available.filter((b) => !tabOf(b.id)),
        },
        ...contentTabsFor(token)
          .map((tab) => ({
            label: `${tab.label} tab`,
            items: available.filter((b) => tabOf(b.id) === tab.id),
          }))
          .filter(({ items }) => items.length > 0),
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
      {!tabbed && (
        <div
          role="group"
          aria-label="Section presets"
          className="-mx-1.5 mb-1 flex gap-1"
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
                  'h-7 rounded-md px-1.5 text-[13px] transition-colors',
                  selected
                    ? 'font-medium text-white'
                    : 'text-[#858585] hover:text-neutral-300',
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
        <div key={label ?? 'all'} className={cn(label && 'mt-3 first:mt-1')}>
          {label && <p className="text-[11px] text-[#858585]">{label}</p>}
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
      className="relative flex h-9 items-center gap-1 bg-[#0a0a0a]"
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
          'simulator-grab -ml-2 flex h-8 w-7 touch-none items-center justify-center rounded-md text-neutral-600 hover:text-white',
          FOCUS,
        )}
      >
        <GripVertical className="h-3.5 w-3.5" aria-hidden="true" />
      </button>
      <span
        className={cn(
          'flex-1 select-none text-[13px]',
          !block.visible && 'text-neutral-600',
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
