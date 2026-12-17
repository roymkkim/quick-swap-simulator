import {
  contentTabsFor,
  LAYOUT_BLOCK_ATTRIBUTE,
  POSITIONS_LIST_ID,
  POSITION_BLOCKS,
  POSITION_ROW_ATTRIBUTE,
  tabOf,
  isBlockAvailable,
  toPrototypeProps,
  type BlockId,
  type EdgeStyle,
  type FooterLayout,
  type LayoutConfig,
  type TabId,
} from '@/layout-config';
import { ACTION_FOOTER_ID } from '@/action-footer';
import { INDICATOR_ROW_ID } from '@/indicator-controls';
import { SOCIAL_HEADING_ID } from '@/social-feed';

const SCROLLER = '.flex-1.overflow-y-auto.overflow-x-hidden';
const FOOTER = '.absolute.bottom-0.left-0.right-0.z-20';

/** Blocks that stack directly; every other block sits under a divider. */
const UNDIVIDED: BlockId[] = ['chart', 'actions', 'insights'];

const TAB_BAR_ID = 'layout-tabs';
/** Above every block in the header area, below every tabbed block. */
const TAB_BAR_ORDER = 500;

/** The prototype's own Swap, Buy and flash buttons. */
const FOOTER_BUTTONS: Record<FooterLayout, [boolean, boolean, boolean]> = {
  full: [true, true, true],
  'swap-buy': [true, true, false],
  'buy-flash': [false, true, true],
  buy: [false, true, false],
  'transfer-trade': [false, false, false],
};

export interface SheetCommand {
  open: boolean;
  /** Increments per command, so repeating a command still takes effect. */
  n: number;
}

type LayoutWindow = Window & { __quickSwapLayout?: unknown };

/** Sends swap sheet settings. Safe to call before the prototype has mounted. */
export function sendSheetLayout(
  frame: HTMLIFrameElement,
  config: LayoutConfig,
  sheet: SheetCommand,
) {
  const frameWindow = frame.contentWindow as LayoutWindow | null;
  if (!frameWindow) return;
  const props = { ...toPrototypeProps(config), qsSheet: sheet };
  if (frame.contentDocument) {
    frame.contentDocument.documentElement.dataset.theme = config.theme;
    frame.contentDocument.documentElement.dataset.icons = config.icons;
  }
  frameWindow.__quickSwapLayout = props;
  frameWindow.postMessage({ type: 'quick-swap-layout', config: props }, '*');
}

function blockElements(scroller: HTMLElement, id: BlockId) {
  return Array.from(scroller.children).filter(
    (child): child is HTMLElement =>
      child.getAttribute(LAYOUT_BLOCK_ATTRIBUTE) === id,
  );
}

/** Orders and filters the rows of the single positions list. */
function arrangePositionsList(
  scroller: HTMLElement,
  blocks: LayoutConfig['blocks'],
  isTabbed: boolean,
) {
  const list = scroller.querySelector<HTMLElement>(`#${POSITIONS_LIST_ID}`);
  if (!list) return;
  list.style.display = 'none';
  // The Positions tab already names the list.
  const heading = list.firstElementChild as HTMLElement;
  heading.style.display = isTabbed ? 'none' : '';
  list
    .querySelectorAll<HTMLElement>(`[${POSITION_ROW_ATTRIBUTE}]`)
    .forEach((row) => {
      const index = blocks.findIndex(
        (block) => block.id === row.getAttribute(POSITION_ROW_ATTRIBUTE),
      );
      row.style.display = index < 0 ? 'none' : 'flex';
      row.style.order = String(index + 1);
    });
}

/** Market insights is a banner on the page, and a plain section in a tab. */
function styleInsights(scroller: HTMLElement, isSection: boolean) {
  const [insights] = blockElements(scroller, 'insights');
  const heading = insights?.firstElementChild?.firstElementChild;
  const body = insights?.children[1];
  if (!insights || !heading || !body) return;
  Object.assign(insights.style, {
    marginInline: isSection ? '0' : '16px',
    padding: isSection ? '0 16px' : '16px',
    borderRadius: isSection ? '0' : '12px',
    background: isSection ? 'transparent' : 'var(--qs-section)',
  });
  Object.assign((heading as HTMLElement).style, {
    fontSize: isSection ? '20px' : '16px',
    lineHeight: isSection ? '24px' : '22px',
  });
  (body as HTMLElement).style.marginTop = isSection ? '12px' : '8px';
}

/**
 * Draws the tab bar, or removes it when there are no tabs. The chosen tab is
 * kept on the element, so other layout changes leave it selected.
 */
function renderTabBar(
  frame: HTMLIFrameElement,
  scroller: HTMLElement,
  tabs: ReturnType<typeof contentTabsFor>,
  config: LayoutConfig,
) {
  const frameDocument = scroller.ownerDocument;
  let bar = frameDocument.getElementById(TAB_BAR_ID);
  if (tabs.length === 0) {
    bar?.remove();
    return null;
  }
  if (!bar) {
    bar = frameDocument.createElement('div');
    bar.id = TAB_BAR_ID;
    bar.setAttribute('role', 'tablist');
    bar.setAttribute('aria-label', 'Token details');
    Object.assign(bar.style, {
      position: 'sticky',
      top: '-1px',
      zIndex: '10',
      display: 'flex',
      flexShrink: '0',
      gap: '24px',
      marginTop: '16px',
      padding: '0 16px',
      background: 'var(--qs-bg)',
      borderBottom: '1px solid var(--qs-border)',
      // The phone is scaled to fit, which can leave a sliver above the bar.
      boxShadow: '0 -4px 0 var(--qs-bg)',
      fontFamily: 'Geist, sans-serif',
    });
    scroller.append(bar);
  }
  const tabBar = bar;
  const active =
    tabs.find((tab) => tab.id === tabBar.dataset.activeTab) ?? tabs[0];
  tabBar.dataset.activeTab = active.id;

  const select = (id: TabId, focus = false) => {
    // Once the bar is pinned, a new tab starts from its first section.
    const pinned =
      tabBar.getBoundingClientRect().top <=
      scroller.getBoundingClientRect().top + 1;
    tabBar.dataset.activeTab = id;
    applyPageLayout(frame, config);
    if (pinned) {
      tabBar.style.position = 'static';
      const top =
        tabBar.getBoundingClientRect().top -
        scroller.getBoundingClientRect().top;
      scroller.scrollTop += top;
      tabBar.style.position = 'sticky';
    }
    if (focus) {
      tabBar.querySelector<HTMLElement>('[aria-selected="true"]')?.focus();
    }
  };

  tabBar.replaceChildren(
    ...tabs.map((tab, index) => {
      const selected = tab.id === active.id;
      const button = frameDocument.createElement('button');
      button.type = 'button';
      button.textContent = tab.label;
      button.dataset.tab = tab.id;
      button.setAttribute('role', 'tab');
      button.setAttribute('aria-selected', String(selected));
      button.tabIndex = selected ? 0 : -1;
      Object.assign(button.style, {
        height: '48px',
        marginBottom: '-1px',
        padding: '0',
        borderBottom: `2px solid ${selected ? 'var(--qs-text)' : 'transparent'}`,
        color: selected ? 'var(--qs-text)' : 'var(--qs-text-alt)',
        fontSize: '16px',
        fontWeight: '500',
        lineHeight: '24px',
      });
      button.addEventListener('click', () => select(tab.id));
      button.addEventListener('keydown', (event) => {
        const step = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
        if (!step) return;
        event.preventDefault();
        select(tabs[(index + step + tabs.length) % tabs.length].id, true);
      });
      return button;
    }),
  );
  return tabBar;
}

/**
 * Arranges the token page. Blocks move with CSS order rather than in the DOM,
 * because the prototype's React tree still owns these elements.
 */
export function applyPageLayout(
  frame: HTMLIFrameElement,
  config: LayoutConfig,
) {
  const frameDocument = frame.contentDocument;
  const scroller = frameDocument?.querySelector<HTMLElement>(SCROLLER);
  if (!frameDocument || !scroller) return;

  frameDocument.documentElement.dataset.theme = config.theme;
  frameDocument.documentElement.dataset.header = config.header;
  if (scroller.dataset.theme !== config.theme) {
    // Redraws the chart, so only when the theme really changes.
    scroller.dataset.theme = config.theme;
    frame.contentWindow?.postMessage({ type: 'quick-swap-theme' }, '*');
  }
  frame.contentWindow?.postMessage(
    { type: 'quick-swap-header-mode', mode: config.header },
    '*',
  );
  frame.contentWindow?.postMessage(
    { type: 'quick-swap-price-readout', mode: config.price },
    '*',
  );
  frame.contentWindow?.postMessage(
    { type: 'quick-swap-time-range-color', color: config.timeRange },
    '*',
  );
  frame.contentWindow?.postMessage(
    { type: 'quick-swap-chart-height', height: config.chartHeight },
    '*',
  );

  // The row joins the chart's elements only while it shows.
  const indicatorRow = frameDocument.getElementById(INDICATOR_ROW_ID);
  if (config.indicators === 'row') {
    indicatorRow?.setAttribute(LAYOUT_BLOCK_ATTRIBUTE, 'chart');
  } else if (indicatorRow) {
    indicatorRow.removeAttribute(LAYOUT_BLOCK_ATTRIBUTE);
    indicatorRow.style.display = 'none';
  }
  frame.contentWindow?.postMessage(
    { type: 'quick-swap-price-label', style: config.priceLabel },
    '*',
  );
  frame.contentWindow?.postMessage(
    { type: 'quick-swap-indicators', picker: config.indicators },
    '*',
  );

  scroller.style.display = 'flex';
  scroller.style.flexDirection = 'column';
  const children = Array.from(scroller.children) as HTMLElement[];
  children.forEach((child) => {
    child.style.flexShrink = '0';
  });
  // The trailing spacer stays last so the footer never covers content.
  const spacer = children.find((child) => child.style.height === '640px');
  if (spacer) spacer.style.order = '1000';

  const dividers = children.filter(
    (child) =>
      !child.hasAttribute(LAYOUT_BLOCK_ATTRIBUTE) &&
      child.style.borderTop.includes('--qs-border'),
  );
  dividers.forEach((divider) => {
    divider.style.display = 'none';
  });
  let usedDividers = 0;
  const placeDivider = (order: number) => {
    let divider = dividers[usedDividers];
    if (!divider) {
      if (!dividers[0]) return;
      divider = dividers[0].cloneNode(true) as HTMLElement;
      dividers.push(divider);
      scroller.append(divider);
    }
    usedDividers += 1;
    divider.style.display = '';
    divider.style.order = String(order);
  };

  const blocks = config.blocks.map((block) => ({
    ...block,
    visible: block.visible && isBlockAvailable(block.id, config),
  }));
  const visibleBlocks = blocks.filter((block) => block.visible);
  const tabs =
    config.content === 'tabs'
      ? contentTabsFor(config.token).filter((tab) =>
          visibleBlocks.some((block) => tab.blocks.includes(block.id)),
        )
      : [];
  const tabBar = renderTabBar(frame, scroller, tabs, config);
  const activeTab = tabBar?.dataset.activeTab;
  if (tabBar) tabBar.style.order = String(TAB_BAR_ORDER);

  const positionsList =
    config.positions === 'list'
      ? scroller.querySelector<HTMLElement>(`#${POSITIONS_LIST_ID}`)
      : null;
  const listedBlocks = positionsList
    ? visibleBlocks.filter((block) => POSITION_BLOCKS.includes(block.id))
    : [];
  arrangePositionsList(scroller, listedBlocks, tabs.length > 0);
  styleInsights(scroller, tabs.length > 0);
  // The Social tab already names the feed.
  const socialHeading = scroller.querySelector<HTMLElement>(
    `#${SOCIAL_HEADING_ID}`,
  );
  if (socialHeading) {
    socialHeading.style.display = tabs.length > 0 ? 'none' : '';
  }

  let previous: BlockId | undefined;
  let firstInTab = true;
  blocks.forEach(({ id, visible }, index) => {
    let elements = blockElements(scroller, id);
    if (positionsList && POSITION_BLOCKS.includes(id)) {
      // The list takes the place of the first position block that is on.
      elements.forEach((element) => {
        element.style.display = 'none';
      });
      elements = listedBlocks[0]?.id === id ? [positionsList] : [];
    }
    const tab = tabs.length > 0 ? tabOf(id) : undefined;
    const shown = visible && (!tab || tab === activeTab);
    const order = (index + 1) * 10 + (tab ? TAB_BAR_ORDER : 0);
    const stacked =
      !tab &&
      UNDIVIDED.includes(id) &&
      (tabs.length > 0 || !previous || UNDIVIDED.includes(previous));
    elements.forEach((element, elementIndex) => {
      const display =
        element === positionsList || element === indicatorRow ? 'flex' : '';
      element.style.display = shown ? display : 'none';
      element.style.order = String(order + 1 + elementIndex);
      // A divider already brings its own space below.
      if (elementIndex === 0) element.style.marginTop = stacked ? '16px' : '0';
    });
    if (!shown || elements.length === 0) return;
    if (tab) {
      if (firstInTab) elements[0].style.marginTop = '24px';
      else placeDivider(order);
      firstInTab = false;
      return;
    }
    if (id === 'chart' && !previous) elements[0].style.marginTop = '12px';
    if (!stacked) placeDivider(order);
    previous = id;
  });

  const buttons = frameDocument.querySelectorAll<HTMLElement>(
    `${FOOTER} button`,
  );
  FOOTER_BUTTONS[config.footer].forEach((shown, index) => {
    if (buttons[index]) buttons[index].style.display = shown ? '' : 'none';
  });
  const actionFooter = frameDocument.getElementById(ACTION_FOOTER_ID);
  if (actionFooter) {
    actionFooter.style.display =
      config.footer === 'transfer-trade' ? 'block' : 'none';
  }
  frame.contentWindow?.postMessage(
    { type: 'quick-swap-footer-actions', layout: config.footerActions },
    '*',
  );

  applyEdges(frameDocument, scroller, config.edges);
}

const SCRIM_ID = 'layout-header-scrim';
const SCRIM_HEIGHT = 40;
/** Eased stops; a plain two-stop fade shows a visible band. */
const scrimGradient = (direction: string, size: string) =>
  `linear-gradient(${direction}, transparent 0, color-mix(in srgb, var(--qs-bg) 35%, transparent) calc(${size} * 0.35), color-mix(in srgb, var(--qs-bg) 78%, transparent) calc(${size} * 0.65), var(--qs-bg) ${size})`;

const edgeListeners = new WeakMap<HTMLElement, () => void>();

function onScroll(element: HTMLElement, update: (() => void) | null) {
  const current = edgeListeners.get(element);
  if (current) element.removeEventListener('scroll', current);
  edgeListeners.delete(element);
  if (!update) return;
  element.addEventListener('scroll', update, { passive: true });
  edgeListeners.set(element, update);
  update();
}

/** Fades content under the header and footer, or restores the solid edges. */
function applyEdges(
  frameDocument: Document,
  scroller: HTMLElement,
  edges: EdgeStyle,
) {
  const isScrim = edges === 'scrim';

  const footer = frameDocument.querySelector<HTMLElement>(FOOTER);
  if (footer) {
    footer.style.background = isScrim
      ? scrimGradient('to bottom', '48px')
      : 'var(--qs-bg)';
    footer.style.paddingTop = isScrim ? '48px' : '';
    // The faded area sits over content, which must stay tappable.
    footer.style.pointerEvents = isScrim ? 'none' : '';
    footer.querySelectorAll('button').forEach((button) => {
      button.style.pointerEvents = isScrim ? 'auto' : '';
    });
  }

  let scrim = frameDocument.getElementById(SCRIM_ID);
  if (!isScrim) {
    scrim?.remove();
    onScroll(scroller, null);
  } else {
    if (!scrim) {
      scrim = frameDocument.createElement('div');
      scrim.id = SCRIM_ID;
      scrim.setAttribute('aria-hidden', 'true');
      Object.assign(scrim.style, {
        position: 'absolute',
        left: '0',
        right: '0',
        zIndex: '15',
        height: `${SCRIM_HEIGHT}px`,
        pointerEvents: 'none',
        background: scrimGradient('to top', '100%'),
      });
      scroller.after(scrim);
    }
    const headerScrim = scrim;
    onScroll(scroller, () => {
      const tabBar = frameDocument.getElementById(TAB_BAR_ID);
      const toTabs = tabBar
        ? tabBar.getBoundingClientRect().top -
          scroller.getBoundingClientRect().top
        : Infinity;
      const pinned = toTabs <= 1;
      // Below the tabs once they pin, so the tab labels never fade.
      headerScrim.style.top = `${
        scroller.offsetTop + (pinned && tabBar ? tabBar.offsetHeight : 0)
      }px`;
      const strength = pinned
        ? 1
        : Math.min(scroller.scrollTop / 24, toTabs / SCRIM_HEIGHT, 1);
      headerScrim.style.opacity = String(Math.max(0, strength));
    });
  }

  // Insights and Security are separate pages: header, content, footer.
  frameDocument
    .querySelectorAll<HTMLElement>('[data-slide-page]')
    .forEach((page) => {
      const content = page.children[1] as HTMLElement | undefined;
      if (!content) return;
      content.style.maskImage = isScrim
        ? 'linear-gradient(to bottom, transparent, #000 var(--fade-top), #000 calc(100% - var(--fade-bottom)), transparent)'
        : '';
      onScroll(
        content,
        isScrim
          ? () => {
              const below =
                content.scrollHeight - content.clientHeight - content.scrollTop;
              const fade = (distance: number) =>
                `${Math.max(0, Math.min(distance, SCRIM_HEIGHT))}px`;
              content.style.setProperty('--fade-top', fade(content.scrollTop));
              // Hidden pages measure zero, so they start fully faded.
              content.style.setProperty(
                '--fade-bottom',
                content.clientHeight ? fade(below) : `${SCRIM_HEIGHT}px`,
              );
            }
          : null,
      );
    });
}

/** Brings a block into view after it is shown or moved. */
export function revealBlock(frame: HTMLIFrameElement, id: BlockId) {
  const scroller = frame.contentDocument?.querySelector<HTMLElement>(SCROLLER);
  const tab = tabOf(id);
  const tabBar = scroller?.querySelector<HTMLElement>(`#${TAB_BAR_ID}`);
  if (tab && tabBar && tabBar.dataset.activeTab !== tab) {
    tabBar.querySelector<HTMLElement>(`[data-tab="${tab}"]`)?.click();
  }
  let block: HTMLElement | null | undefined =
    scroller && blockElements(scroller, id)[0];
  if (block?.style.display === 'none' && POSITION_BLOCKS.includes(id)) {
    block = scroller?.querySelector<HTMLElement>(`#${POSITIONS_LIST_ID}`);
  }
  if (!scroller || !block) return;
  const top =
    block.getBoundingClientRect().top - scroller.getBoundingClientRect().top;
  const reduceMotion = window.matchMedia(
    '(prefers-reduced-motion: reduce)',
  ).matches;
  scroller.scrollBy({
    // Leaves room for the pinned tab bar, or a divider.
    top: top - (tab && tabBar ? 72 : 48),
    behavior: reduceMotion ? 'auto' : 'smooth',
  });
}
