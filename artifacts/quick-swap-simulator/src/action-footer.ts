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

  // Grid rows can animate to the height of whatever is inside.
  const drawer = frameDocument.createElement('div');
  drawer.id = `${ACTION_FOOTER_ID}-actions`;
  Object.assign(drawer.style, {
    display: 'grid',
    gridTemplateRows: '0fr',
    transition: transition(`grid-template-rows 300ms ${EASE}`),
  });
  const clip = frameDocument.createElement('div');
  Object.assign(clip.style, { minHeight: '0', overflow: 'hidden' });
  const tiles = frameDocument.createElement('div');
  Object.assign(tiles.style, {
    display: 'grid',
    gridAutoFlow: 'column',
    gridAutoColumns: '1fr',
    gap: '8px',
    paddingBottom: '12px',
    opacity: '0',
    transition: transition('opacity 200ms ease'),
  });
  tiles.setAttribute('role', 'group');
  clip.append(tiles);
  drawer.append(clip);

  let openIndex: number | null = null;

  const makeTile = ({ label, icon, onSelect }: Action) => {
    const tile = frameDocument.createElement('button');
    tile.type = 'button';
    Object.assign(tile.style, {
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      gap: '4px',
      height: '72px',
      borderRadius: '12px',
      background: color.section,
      color: color.textAlt,
      fontSize: '14px',
      lineHeight: '22px',
    });
    tile.append(makeIcon(icon, 24, color.text), label);
    tile.addEventListener('click', () => {
      setOpen(null);
      onSelect?.();
    });
    return tile;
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
      tiles.replaceChildren(...groups[next].actions.map(makeTile));
      tiles.setAttribute('aria-label', groups[next].label);
      // Moving between the two keeps the space open and swaps what is in it.
      if (wasOpen && !reduceMotion) {
        tiles.animate([{ opacity: 0 }, { opacity: 1 }], {
          duration: 220,
          easing: 'ease',
        });
      }
    }
    drawer.style.gridTemplateRows = next === null ? '0fr' : '1fr';
    tiles.style.opacity = next === null ? '0' : '1';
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
  frameDocument.addEventListener('pointerdown', closeOutside);
  frameDocument.addEventListener('keydown', closeOnEscape);

  return {
    element,
    destroy() {
      frameDocument.removeEventListener('pointerdown', closeOutside);
      frameDocument.removeEventListener('keydown', closeOnEscape);
      element.remove();
    },
  };
}
