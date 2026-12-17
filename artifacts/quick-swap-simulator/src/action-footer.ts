import type { FooterActions } from '@/layout-config';
import type { IconName } from '@/phosphor-icons';

export const ACTION_FOOTER_ID = 'layout-action-footer';

interface ActionFooterOptions {
  frameDocument: Document;
  color: Record<'text' | 'textAlt' | 'section' | 'success' | 'inverse', string>;
  makeIcon: (
    name: IconName,
    size: number,
    color: string,
    phosphorSize?: number,
  ) => HTMLElement;
  onBuy: () => void;
  onSwap: () => void;
}

interface Action {
  label: string;
  icon: IconName;
  onSelect?: () => void;
}

const EASE = 'cubic-bezier(0.32, 0.72, 0, 1)';

/**
 * Two footer buttons, Transfer and Trade. Each opens its actions in the space
 * above, one set at a time.
 */
export function makeActionFooter({
  frameDocument,
  color,
  makeIcon,
  onBuy,
  onSwap,
}: ActionFooterOptions) {
  const groups: { label: string; isPrimary: boolean; actions: Action[] }[] = [
    {
      label: 'Transfer',
      isPrimary: false,
      actions: [
        { label: 'Send', icon: 'north_east' },
        { label: 'Receive', icon: 'qr_code' },
      ],
    },
    {
      label: 'Trade',
      isPrimary: true,
      actions: [
        { label: 'Buy', icon: 'add', onSelect: onBuy },
        { label: 'Swap', icon: 'swap_vert', onSelect: onSwap },
        { label: 'Earn', icon: 'percent' },
      ],
    },
  ];
  const reduceMotion = frameDocument.defaultView?.matchMedia(
    '(prefers-reduced-motion: reduce)',
  ).matches;
  const transition = (value: string) => (reduceMotion ? 'none' : value);

  const element = frameDocument.createElement('div');
  element.id = ACTION_FOOTER_ID;
  Object.assign(element.style, {
    display: 'none',
    fontFamily: 'Geist, sans-serif',
  });

  const drawer = frameDocument.createElement('div');
  drawer.id = `${ACTION_FOOTER_ID}-actions`;
  Object.assign(drawer.style, {
    height: '0',
    // Reaches the screen edges, where the carousel scrolls off.
    margin: '0 -16px',
    overflow: 'hidden',
    transition: transition(`height 300ms ${EASE}`),
  });
  const list = frameDocument.createElement('div');
  Object.assign(list.style, {
    display: 'flex',
    gap: '8px',
    padding: '0 16px 12px',
    opacity: '0',
    scrollbarWidth: 'none',
    transition: transition('opacity 200ms ease'),
  });
  list.setAttribute('role', 'group');
  drawer.append(list);

  let layout: FooterActions | undefined;
  let openIndex: number | null = null;

  const makeAction = ({ label, icon, onSelect }: Action) => {
    const isCarousel = layout === 'carousel';
    const action = frameDocument.createElement('button');
    action.type = 'button';
    Object.assign(action.style, {
      display: 'flex',
      // Two fill the width; a third runs off the edge, so it invites a swipe.
      flex: isCarousel ? '1 0 148px' : '0 0 auto',
      alignItems: 'center',
      justifyContent: 'center',
      gap: '8px',
      height: isCarousel ? '48px' : '56px',
      borderRadius: '16px',
      background: color.section,
      color: color.text,
      fontSize: '16px',
      fontWeight: '500',
      lineHeight: '24px',
      letterSpacing: '-0.01em',
    });
    action.append(makeIcon(icon, 20, color.text), label);
    action.addEventListener('click', () => {
      if (dragged) return;
      setOpen(null);
      onSelect?.();
    });
    return action;
  };

  // Touch scrolls the carousel by itself; a mouse needs to drag it.
  let dragged = false;
  let dragFrom: { x: number; scroll: number } | null = null;
  list.addEventListener('pointerdown', (event) => {
    dragged = false;
    if (event.pointerType !== 'mouse') return;
    dragFrom = { x: event.clientX, scroll: list.scrollLeft };
  });
  const drag = (event: PointerEvent) => {
    if (!dragFrom) return;
    const distance = event.clientX - dragFrom.x;
    if (Math.abs(distance) > 4) dragged = true;
    if (dragged) list.scrollLeft = dragFrom.scroll - distance;
  };
  const endDrag = () => {
    dragFrom = null;
  };

  const renderActions = (index: number) => {
    const isCarousel = layout === 'carousel';
    list.style.flexDirection = isCarousel ? 'row' : 'column';
    list.style.overflowX = isCarousel ? 'auto' : 'visible';
    list.replaceChildren(...groups[index].actions.map(makeAction));
    list.setAttribute('aria-label', groups[index].label);
    list.scrollLeft = 0;
  };

  const buttons = groups.map(({ label, isPrimary }, index) => {
    const button = frameDocument.createElement('button');
    button.type = 'button';
    button.setAttribute('aria-controls', drawer.id);
    Object.assign(button.style, {
      display: 'flex',
      flex: '1',
      alignItems: 'center',
      justifyContent: 'center',
      gap: '4px',
      height: '56px',
      borderRadius: '16px',
      border: `1px solid ${color.success}`,
      background: isPrimary ? color.success : 'transparent',
      color: isPrimary ? color.inverse : color.success,
      fontSize: '16px',
      fontWeight: '500',
      lineHeight: '24px',
      letterSpacing: '-0.01em',
    });
    // Points up, where the actions appear, and flips once they are open.
    const arrow = makeIcon('chevron_right', 20, 'currentColor', 14);
    arrow.style.transition = transition(`transform 300ms ${EASE}`);
    button.append(label, arrow);
    button.addEventListener('click', () =>
      setOpen(openIndex === index ? null : index),
    );
    return { button, arrow };
  });
  const row = frameDocument.createElement('div');
  Object.assign(row.style, { display: 'flex', gap: '12px' });
  row.append(...buttons.map(({ button }) => button));
  element.append(drawer, row);

  function setOpen(next: number | null) {
    const wasOpen = openIndex !== null;
    const changed = next !== openIndex;
    openIndex = next;
    buttons.forEach(({ button, arrow }, index) => {
      const isOpen = index === next;
      button.setAttribute('aria-expanded', String(isOpen));
      arrow.style.transform = `rotate(${isOpen ? 90 : -90}deg)`;
    });
    if (next !== null && changed) {
      renderActions(next);
      // Moving between the two keeps the space open and swaps what is in it.
      if (wasOpen && !reduceMotion) {
        list.animate([{ opacity: 0 }, { opacity: 1 }], {
          duration: 220,
          easing: 'ease',
        });
      }
    }
    drawer.style.height = next === null ? '0' : `${list.offsetHeight}px`;
    list.style.opacity = next === null ? '0' : '1';
    drawer.inert = next === null;
  }
  setOpen(null);

  const closeOutside = (event: Event) => {
    if (openIndex !== null && !element.contains(event.target as Node)) {
      setOpen(null);
    }
  };
  const closeOnEscape = (event: KeyboardEvent) => {
    if (event.key !== 'Escape' || openIndex === null) return;
    buttons[openIndex].button.focus();
    setOpen(null);
  };
  const handleLayoutMessage = (event: MessageEvent) => {
    if (event.data?.type !== 'quick-swap-footer-actions') return;
    const next = event.data.layout as FooterActions;
    if (next === layout) return;
    const isFirst = layout === undefined;
    layout = next;
    // Opens on a change, so the new layout can be seen.
    if (isFirst || element.style.display === 'none') return;
    const index = openIndex ?? groups.length - 1;
    openIndex = null;
    setOpen(index);
  };
  const frameWindow = frameDocument.defaultView;
  frameWindow?.addEventListener('message', handleLayoutMessage);
  frameDocument.addEventListener('pointermove', drag);
  frameDocument.addEventListener('pointerup', endDrag);
  frameDocument.addEventListener('pointerdown', closeOutside);
  frameDocument.addEventListener('keydown', closeOnEscape);

  return {
    element,
    destroy() {
      frameWindow?.removeEventListener('message', handleLayoutMessage);
      frameDocument.removeEventListener('pointermove', drag);
      frameDocument.removeEventListener('pointerup', endDrag);
      frameDocument.removeEventListener('pointerdown', closeOutside);
      frameDocument.removeEventListener('keydown', closeOnEscape);
      element.remove();
    },
  };
}
